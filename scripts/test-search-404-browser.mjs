// Homepage search and the 404 page in a real browser, against the built site.
// Contact details are compared with the catalogue files, never hard-coded.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const PORT = 4391;
const local = `http://127.0.0.1:${PORT}`;
const record = (slug) => JSON.parse(readFileSync(`src/content/support-lines/${slug}.json`, "utf8"));
const phone = (slug) => record(slug).contactMethods.find((c) => c.channel === "phone" && c.value).value;
const digits = (v) => v.replace(/\D/g, "");

const env = { ...process.env, PORT: String(PORT), HOST: "127.0.0.1" };
delete env.OPENAI_API_KEY;
const server = spawn(process.execPath, ["dist/server/entry.mjs"], { env, stdio: "ignore" });
let browser;
try {
  for (let i = 0; !(await fetch(local + "/robots.txt").then((r) => r.ok, () => false)); i++) {
    assert(i < 50, "servern startade inte");
    await new Promise((r) => setTimeout(r, 200));
  }
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined, executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });

  // ── 404, without JavaScript ──
  for (const [width, colorScheme] of [[320, "light"], [1280, "dark"]]) {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width, height: 800 }, colorScheme });
    const page = await ctx.newPage();
    for (const path of ["/finns-inte", "/stodlinjer/finns-inte/", "/artiklar/a/b/c/"]) {
      const r = await page.goto(local + path);
      assert.equal(r.status(), 404, path);
      assert.equal(await page.locator("html").getAttribute("lang"), "sv");
      assert.equal(await page.locator("h1").count(), 1);
      assert.match(await page.locator("h1").innerText(), /hittar inte sidan/i);
      assert.equal(await page.locator('meta[name="robots"][content*="noindex"]').count(), 1);
      assert.equal(await page.locator('.acute-strip a[href="tel:112"]').count(), 1);
      for (const slug of ["112-sos-alarm", "sjalvmordslinjen", "bris", "jourhavande-medmanniska"]) {
        assert.equal(await page.locator(`main a[href="tel:${digits(phone(slug))}"]`).count(), 1, slug);
        assert((await page.locator("main").innerText()).includes(record(slug).name), slug);
        const card = page.locator("main .help li").filter({ has: page.locator(`a[href="tel:${digits(phone(slug))}"]`) });
        const phoneMethod = record(slug).contactMethods.find(c => c.channel === "phone" && c.value);
        if (phoneMethod.schedule?.yearRound && !phoneMethod.schedule?.uncertainty) {
          assert.doesNotMatch(await card.innerText(), /Ordinarie tider kan avvika vid helger/, `${slug}: verified year-round hours must not get a blanket holiday warning`);
        } else {
          assert.match(await card.innerText(), /kan avvika vid helger|behöver bekräftas/, `${slug}: unverified hours must keep their caution`);
        }
      }
      assert.doesNotMatch(await page.locator("main").innerText(), /finns-inte/, "adressen ska inte upprepas");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth).catch(() => 0);
      assert(overflow <= 0, `överflöd ${overflow}px`);
    }
    await ctx.close();
  }
  console.log("✓ 404: svensk, status 404, noindex, verifierade nummer, 320 px och utan JavaScript");

  // ── Search ──
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const sent = [];
  page.on("request", (r) => sent.push(r.url() + (r.postData() ?? "")));
  await page.goto(local + "/");
  const visible = () => page.locator("[data-card]:not(.is-hidden) a[href^='/stodlinjer/']").evaluateAll((a) => a.map((x) => x.getAttribute("href")));
  const input = page.locator("#line-search");
  for (const [q, slug] of [["misshandel", "kvinnofridslinjen"], ["spelmissbruk", "stodlinjen"], ["mobbad", "bris"], ["sjelvmord", "sjalvmordslinjen"]]) {
    await input.fill(q);
    assert((await visible()).includes(`/stodlinjer/${slug}/`), `${q} → ${slug}`);
  }
  await input.fill("xyzzyq");
  await page.locator("#search-empty").waitFor({ state: "visible" });
  for (const slug of ["112-sos-alarm", "sjalvmordslinjen"]) {
    assert(await page.locator(`#search-empty a[href="tel:${digits(phone(slug))}"]`).isVisible(), slug);
  }
  await input.fill("");
  assert(!(await page.locator("#search-empty").isVisible()));
  assert(!sent.some((r) => /misshandel|spelmissbruk|mobbad|sjelvmord|xyzzyq/.test(r)), "söktext lämnade webbläsaren");
  assert.deepEqual(errors, []);
  console.log("✓ sök: synonymer, stavfel, hjälp vid noll träffar, ingen söktext skickas");

  // ── Contrast on the emergency numbers ──
  for (const theme of ["light", "dark"]) {
    await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme);
    const ratio = await page.locator('.acute-strip a[href="tel:112"]').evaluate((el) => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      const lum = (color) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const [a, b] = [lum(getComputedStyle(el).color), lum(getComputedStyle(el.closest(".acute-strip")).backgroundColor)].sort((x, y) => y - x);
      return (a + 0.05) / (b + 0.05);
    });
    assert(ratio >= 4.5, `kontrast ${theme}: ${ratio.toFixed(2)}`);
    console.log(`✓ kontrast på akutnummer, ${theme}: ${ratio.toFixed(2)}:1`);
  }
} finally {
  await browser?.close();
  server.kill();
}
