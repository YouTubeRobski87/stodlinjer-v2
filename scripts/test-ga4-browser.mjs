// Serve only local build artifacts. Never deliver a measurement to Google.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const origin = "https://www.stodlinjer.se";
const loader = "https://www.googletagmanager.com/gtag/js?id=G-333BFW1N0N";
const key = "cookie-consent";
const settings = "#analytics-settings";
const grant = '[data-consent="granted"]';
const deny = '[data-consent="denied"]';
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
const mock = `
  const commands = dataLayer.map(args => [...args]);
  const config = commands.find(row => row[0] === "config")[2];
  document.cookie = "_ga=test; Path=/; Domain=stodlinjer.se";
  document.cookie = "_ga_333BFW1N0N=test; Path=/";
  const send = () => fetch("https://region1.google-analytics.com/g/collect?" +
    new URLSearchParams({ en: "page_view", dl: config.page_location, dt: config.page_title, dr: config.page_referrer }));
  if (config.send_page_view !== false) send();
  for (const row of commands) if (row[0] === "event" && row[1] === "page_view") send();
  // A conversion pixel could disclose the parent URL. CSP must block it.
  fetch("https://region1.google-analytics.com/measurement/conversion").catch(() => {});
`;

async function scenario(name, run) {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 375, height: 812 } });
  const errors = [], requests = [];
  context.on("page", page => page.on("pageerror", e => errors.push(e.message)));
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin) {
      const file = url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname;
      try {
        return await route.fulfill({ path: "dist/client" + file });
      } catch {
        return route.abort();
      }
    }
    if (!/google|doubleclick/.test(url.hostname)) return route.abort();
    requests.push({ url, referrer: request.headers().referer, body: request.postData() || "" });
    if (url.href === loader) {
      return route.fulfill({ contentType: "text/javascript", body: mock });
    }
    return route.fulfill({ status: 204, headers: { "Access-Control-Allow-Origin": "*" } });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7500);
  const visit = async (target = page, path = "/cookiepolicy/") => {
    await target.goto(origin + path + "?q=synthetic-secret#test-secret");
    await target.waitForSelector(settings, { state: "attached" });
  };
  async function check(n) {
    for (let tries = 0; requests.length < n * 2 && tries < 40; ++tries) await page.waitForTimeout(50);
    await page.waitForTimeout(200);
    assert.deepEqual(errors, [], name);
    assert.equal(requests.filter(x => x.url.href === loader).length, n, name + " loaders");
    assert.equal(requests.length, n * 2, name + " total requests");
    for (const { url, referrer, body } of requests) {
      assert.equal(referrer, undefined);
      assert.doesNotMatch(url.href + body, /secret|cookiepolicy|integritetspolicy|chatt/);
      if (url.href === loader) continue;
      assert.equal(url.pathname, "/g/collect");
      assert.equal(url.searchParams.get("en"), "page_view");
      assert.equal(url.searchParams.get("dl"), origin + "/");
      assert.equal(url.searchParams.get("dr"), "");
      assert.equal(url.searchParams.get("dt"), "Stödlinjer");
    }
  }
  try {
    await run({ page, context, visit, check });
    console.log("OK", name);
  } finally { await context.close(); }
}

try {
  await scenario("first visit, refusal, reload and navigation", async ({ page, visit, check }) => {
    await visit();
    await check(0);
    await page.click(deny);
    await page.reload();
    await page.click('footer a[href="/integritetspolicy/"]');
    await page.waitForURL("**/integritetspolicy/");
    assert.equal(await page.locator("#consent-banner").isVisible(), false);
    await check(0);
  });
  for (const mode of ["blocked", "read-only", "write-failure", "invalid"]) {
    await scenario(mode, async ({ page, context, visit, check }) => {
      await context.addInitScript(({ key, mode }) => {
        if (mode === "blocked") Object.defineProperty(window, "localStorage", { get() { throw new Error(); } });
        if (mode === "invalid") localStorage.setItem(key, "unknown");
        if (mode === "read-only") localStorage.setItem(key, "granted");
        if (mode === "read-only" || mode === "write-failure") {
          const set = Storage.prototype.setItem;
          Storage.prototype.setItem = function(k, v) {
            if (k === key || mode === "read-only") throw new Error();
            set.call(this, k, v);
          };
        }
      }, { key, mode });
      await visit();
      if (mode === "write-failure") await page.click(grant);
      await page.reload();
      await check(0);
    });
  }
  await scenario("grant, repeated activation, reload, navigation, revoke across tabs", async ({ page, context, visit, check }) => {
    await visit();
    await page.click(grant);
    await check(1);
    await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    await check(1);
    await page.reload();
    await check(2);
    await visit(page, "/chatt/");
    await check(3);
    const second = await context.newPage();
    await visit(second);
    await check(4);
    assert.equal((await context.cookies()).filter(c => c.name.startsWith("_ga")).length, 2);
    await page.click(settings);
    await second.waitForSelector('iframe[src="/analytics-frame.html"]', { state: "detached" });
    assert.equal((await context.cookies()).filter(c => c.name.startsWith("_ga")).length, 0);
    await second.reload();
    await page.reload();
    await check(4);
    await page.click(settings);
    await page.click(grant);
    await check(6);
    await page.click(settings);
    await page.click(settings);
    await page.click(grant);
    await check(6);
  });
  await scenario("withdraw while frame is loading", async ({ page, context, visit, check }) => {
    await visit();
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await context.route("**/analytics-frame.html", async route => {
      await pending;
      await route.fulfill({ path: "dist/client/analytics-frame.html" });
    });
    const requested = page.waitForRequest("**/analytics-frame.html");
    await page.click(grant);
    await requested;
    await page.click(settings);
    release();
    await check(0);
    await page.reload();
    await check(0);
  });
  await scenario("clearing consent and navigating back", async ({ page, context, visit, check }) => {
    await visit();
    await page.click(grant);
    await check(1);
    const second = await context.newPage();
    await visit(second);
    await check(2);
    await second.evaluate(() => localStorage.clear());
    await page.waitForSelector("#consent-banner");
    await page.click(deny);
    await visit(page, "/integritetspolicy/");
    await page.goBack();
    await check(2);
  });
  await scenario("direct frame cannot track", async ({ page, check }) => {
    await page.goto(origin + "/analytics-frame.html");
    await check(0);
  });
} finally { await browser.close(); }
