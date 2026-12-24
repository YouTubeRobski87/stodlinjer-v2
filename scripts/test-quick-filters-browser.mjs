// Local build only, synthetic clocks, no external traffic or AI requests.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { chromium } from "playwright";
const socket = createServer();
await new Promise(resolve => socket.listen(0, "127.0.0.1", resolve));
const port = socket.address().port;
await new Promise(resolve => socket.close(resolve));
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["./dist/server/entry.mjs"], { env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), ASTRO_TELEMETRY_DISABLED: "1" }, stdio: ["ignore", "ignore", "ignore"] });
const ALK = '[data-card]:has(a[href="/stodlinjer/alkoholhjalpen/"])';
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    try { ready = (await fetch(origin)).ok; } catch {}
    if (!ready) await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, "Local build failed to start");
  for (const width of [320, 390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, timezoneId: "America/Los_Angeles" });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const external = [];
    await page.route("**/*", route => {
      if (route.request().url().startsWith(origin)) return route.continue();
      external.push(route.request().url()); return route.abort();
    });
    const at = async iso => { await page.clock.setSystemTime(new Date(iso)); await page.clock.runFor(30_100); };
    const chip = key => page.locator(`[data-quick="${key}"]`);
    const visible = () => page.locator("[data-card]:not(.is-hidden)");
    const strip = async () => {
      for (const n of ["112", "90101"]) assert.ok(await page.locator(`.acute-strip a[href='tel:${n}']`).isVisible(), `${n} hidden`);
    };
    // Alkoholhjälpen: open 11–16 on 23 December, closed 24–27 December.
    await page.clock.install({ time: new Date("2026-12-23T14:00:00Z") });
    await page.goto(origin);
    const total = await visible().count();
    await chip("open").click();
    assert.equal(await chip("open").getAttribute("aria-pressed"), "true");
    assert.ok(await page.locator(ALK).isVisible(), "open line is kept");
    assert.ok(await visible().count() < total);
    await strip();
    await at("2026-12-23T15:00:00Z");
    assert.ok(!(await page.locator(ALK).isVisible()), "leaves the list at closing time without a reload");
    for (const day of ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"]) {
      await at(`${day}T12:00:00Z`);
      assert.ok(!(await page.locator(ALK).isVisible()), `temporarily closed ${day}`);
    }
    // A closed line says when it opens next, but only when every day until then is verified.
    const next = page.locator('[data-card]:has(a[href="/stodlinjer/alkoholhjalpen/"]) [data-next-opening]');
    assert.equal(await next.textContent(), "Öppnar mån 11:00 enligt schema");
    await page.locator("#quick-clear").click();
    assert.ok(await next.isVisible());
    assert.equal(await visible().count(), total);
    assert.ok(await page.locator("#quick-count").isHidden());

    // Each facet keeps exactly the cards that carry it; two combine as AND.
    const facets = { phone: c => c.channels.split(" ").includes("phone"), chat: c => c.channels.split(" ").includes("chat"), anon: c => c.anon === "1", youth: c => c.youth === "1", relative: c => c.relative === "1" };
    const data = await page.locator("[data-card]").evaluateAll(els => els.map(e => ({ ...e.dataset })));
    for (const [key, test] of Object.entries(facets)) {
      await chip(key).click();
      const expected = data.filter(test).length;
      assert.ok(expected > 0 && expected < total, `${key}: ${expected}`);
      assert.equal(await visible().count(), expected, key);
      assert.equal(await page.locator("#quick-count").textContent(), `${expected} av ${total} stödresurser`);
      await chip(key).click();
    }
    await chip("chat").click(); await chip("youth").click();
    assert.equal(await visible().count(), data.filter(c => facets.chat(c) && facets.youth(c)).length);

    // Combined with category, then a miss: people to contact, never a dead end.
    await page.locator(".pill[data-filter='children_youth']").evaluate(e => e.click());
    assert.ok(await visible().count() > 0);
    await page.locator("#line-search").fill("SYNTHETIC-NO-MATCH-9876");
    assert.ok(await page.locator("#search-empty").isVisible());
    await strip();
    await page.locator("#line-search").fill("");
    await page.locator("#quick-clear").click();

    // Keyboard, touch size and layout.
    await chip("phone").focus(); await page.keyboard.press("Space");
    assert.equal(await page.locator('[data-quick][aria-pressed="true"]').count(), 1, "clear really cleared the others");
    assert.equal(await chip("phone").getAttribute("aria-pressed"), "true");
    assert.equal(await visible().count(), data.filter(c => c.cat === "children_youth" && facets.phone(c)).length);
    for (const b of await page.locator("[data-quick]").all()) assert.ok((await b.boundingBox()).height >= 44);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${width}: overflow`);
    if (process.env.FILTER_SCREENSHOT_DIR) await new Promise(r => setTimeout(r, 400)).then(() => page.screenshot({ path: `${process.env.FILTER_SCREENSHOT_DIR}/snabbval-${width}.png` }));
    assert.deepEqual(external, []);
    await context.close();
    console.log(`quick filters ${width}px: passed`);
  }
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
  await page.goto(origin);
  assert.ok(await page.locator("#quick-filters").isHidden(), "no dead buttons without JavaScript");
  assert.ok(await page.locator(".acute-strip a[href='tel:112']").isVisible());
  console.log("quick filters without JavaScript: passed");
} finally { await browser?.close(); server.kill(); }
