// Runs the built site through server/start.mjs and checks that the security
// headers are sent and break nothing. No request leaves the machine: the site's
// two hostnames are routed to the local server and Google is replaced.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { chromium } from "playwright";

const PORT = 4390;
const local = `http://127.0.0.1:${PORT}`;
const site = "https://www.stodlinjer.se";
const statistics = "https://stodlinjer-v2-e9ei.onrender.com";

const env = { ...process.env, PORT: String(PORT), HOST: "127.0.0.1" };
delete env.OPENAI_API_KEY; // The chat must answer without ever calling a provider.
const server = spawn(process.execPath, ["server/start.mjs"], { env, stdio: "pipe" });
let output = "";
server.stdout.on("data", (d) => (output += d));
server.stderr.on("data", (d) => (output += d));

let browser;
try {
  for (let i = 0; ; i++) {
    if (await fetch(local + "/robots.txt").then((r) => r.ok, () => false)) break;
    assert(i < 50, `servern startade inte: ${output}`);
    await new Promise((r) => setTimeout(r, 200));
  }

  // 1. Every kind of response carries the headers.
  const kinds = [["/", 200], ["/robots.txt", 200], ["/finns-inte/", 404], ["/sidor/cookiepolicy", 301], ["/imgs/web", 410], ["/%E0%A4%A", 400]];
  for (const [path, status] of kinds) {
    const r = await fetch(local + path, { redirect: "manual" });
    assert.equal(r.status, status, path);
    assert.equal(r.headers.get("x-content-type-options"), "nosniff", path);
    assert(r.headers.get("content-security-policy"), path);
  }
  const chat = await fetch(local + "/api/chat", { method: "POST", body: "{}", headers: { "Content-Type": "application/json" } });
  assert([400, 503].includes(chat.status)); // Invalid body and no key: never a provider call.
  assert.equal(chat.headers.get("x-content-type-options"), "nosniff");
  const asset = readdirSync("dist/client/_astro").find((f) => f.endsWith(".js"));
  const cached = await fetch(`${local}/_astro/${asset}`);
  assert.match(cached.headers.get("cache-control"), /immutable/);
  console.log("✓ headers på alla svarstyper");

  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined, executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 900 } });
  const violations = [];
  const google = [];
  await context.exposeFunction("reportViolation", (v) => violations.push(v));
  await context.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      window.reportViolation?.(`${location.href} ${e.effectiveDirective} ${e.blockedURI}`);
    });
  });
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === site || url.origin === statistics) {
      const headers = { ...route.request().headers(), "x-forwarded-proto": "https", host: url.host };
      const response = await route.fetch({ url: local + url.pathname + url.search, headers, maxRedirects: 0 });
      return route.fulfill({ response });
    }
    if (url.hostname === "www.googletagmanager.com") {
      google.push(url.href);
      return route.fulfill({ contentType: "text/javascript", body: `
        fetch("https://region1.google-analytics.com/g/collect?en=page_view").then(() => {
          for (const a of dataLayer) if (a[0] === "event") a[2].event_callback();
        });` });
    }
    if (url.hostname.endsWith("google-analytics.com")) {
      google.push(url.href);
      return route.fulfill({ status: 204, headers: { "Access-Control-Allow-Origin": "*" } });
    }
    return route.abort();
  });

  // 2. Every generated page, looking for anything the policy blocks.
  const pages = readdirSync("dist/client", { recursive: true })
    .filter((f) => f.endsWith("index.html"))
    .map((f) => "/" + relative(".", join(".", f)).split(sep).join("/").replace(/index\.html$/, ""));
  const queue = [...pages];
  const errors = [];
  await Promise.all(Array.from({ length: 4 }, async () => {
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(`${page.url()} ${e.message}`));
    for (let path; (path = queue.shift()); ) {
      await page.goto(site + path, { waitUntil: "load" });
      assert.equal(await page.locator('.acute-strip a[href="tel:112"]').count() > 0, true, path);
    }
    await page.close();
  }));
  // jsDelivr is only a preconnect hint; it is not a resource load.
  assert.deepEqual(violations, []);
  assert.deepEqual(errors, []);
  assert.deepEqual(google, [], "statistik utan samtycke");
  console.log(`✓ ${pages.length} sidor utan CSP-stopp eller skriptfel, ingen statistik före samtycke`);

  // 3. Functions that a policy could break.
  const page = await context.newPage();
  await page.goto(site + "/");
  await page.locator("#line-search").fill("ångest");
  await page.waitForFunction(() => document.querySelectorAll("#article-results > *").length > 0);
  console.log("✓ sök med artikelindex");

  await page.goto(site + "/chatt/");
  await page.locator("textarea").first().fill("hej");
  const reply = page.waitForResponse((r) => r.url().endsWith("/api/chat"));
  await page.keyboard.press("Enter");
  assert([200, 503].includes((await reply).status())); // 200: fixed help without AI.
  console.log("✓ chatten når servern");

  await page.goto(site + "/om/");
  assert.equal(google.length, 0);
  await page.locator('[data-consent="granted"]').click();
  await page.waitForFunction(() => document.querySelector('iframe[title="Statistik"]'));
  await page.waitForTimeout(1500);
  assert(google.some((u) => u.includes("/g/collect")), "statistikramen fungerar efter samtycke");
  await page.locator("#analytics-settings").click();
  await page.waitForFunction(() => !document.querySelector('iframe[title="Statistik"]'));
  console.log("✓ samtycke, statistikram och återkallelse (Google ersatt)");
  assert.deepEqual(violations, []);

  // 4. Another site must not be able to frame the pages.
  const hostile = await context.newPage();
  const blocked = hostile.waitForEvent("console", (m) => /frame-ancestors|X-Frame-Options/i.test(m.text()));
  await hostile.goto("about:blank");
  await hostile.setContent(`<iframe src="${site}/"></iframe>`);
  await blocked;
  console.log("✓ andra sajter kan inte bädda in sidorna");
} finally {
  await browser?.close();
  server.kill();
}
