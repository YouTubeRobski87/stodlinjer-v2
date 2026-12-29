// Local build only, synthetic clocks, no external traffic or AI requests.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
const socket = createServer();
await new Promise(resolve => socket.listen(0, "127.0.0.1", resolve));
const port = socket.address().port;
await new Promise(resolve => socket.close(resolve));
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["./dist/server/entry.mjs"], { env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), ASTRO_TELEMETRY_DISABLED: "1" }, stdio: ["ignore", "pipe", "pipe"] });
let output = "";
server.stderr.on("data", chunk => output += chunk);
let browser;
const evidence = [];
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
  let ready = false;
  for (let i=0;i<100;i++) {
    try { if ((await fetch(origin)).ok) { ready=true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve,100));
  }
  assert.ok(ready, `Local build failed to start: ${output}`);
  const staticHtml = await (await fetch(`${origin}/stodlinjer/alkoholhjalpen/`)).text();
  assert.ok(!/data-opening-status[^>]*>\s*Öppet enligt schema/.test(staticHtml), "No build-time live status in static HTML");
  assert.ok(staticHtml.includes("2026-12-24") && staticHtml.includes("2027-01-03"));
  for (const width of [320,390,1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, timezoneId: "America/Los_Angeles" });
    const page = await context.newPage();
    const external=[];
    await page.route("**/*", route => {
      if(route.request().url().startsWith(origin)) return route.continue();
      external.push(route.request().url());return route.abort();
    });
    await page.clock.install({ time:new Date("2026-12-23T14:00:00Z") });
    await page.goto(`${origin}/stodlinjer/alkoholhjalpen/`);
    await page.waitForFunction(() => document.querySelector("[data-opening-status]")?.textContent === "Öppet enligt schema");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${width}: detail overflow`);
    await page.getByText("Öppettider och avvikelser", {exact:true}).first().click();
    assert.ok(await page.locator("[data-exception]").first().isVisible());
    if(process.env.HOURS_SCREENSHOT_DIR) {
      await mkdir(process.env.HOURS_SCREENSHOT_DIR,{recursive:true});
      await page.screenshot({path:`${process.env.HOURS_SCREENSHOT_DIR}/detail-${width}.png`,fullPage:false});
    }
    // Same loaded document crosses a closing time without a rebuild.
    await page.clock.setSystemTime(new Date("2026-12-23T15:00:00Z"));
    await page.clock.runFor(30_100);
    assert.equal(await page.locator("[data-opening-status]").first().textContent(),"Stängt enligt schema");
    for (const date of ["2026-12-24","2026-12-25","2026-12-26","2026-12-31","2027-01-01"]) {
      await page.clock.setSystemTime(new Date(`${date}T12:00:00Z`));
      await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
      assert.equal(await page.locator("[data-opening-status]").first().textContent(),"Stängt enligt schema",date);
    }
    // Brottsofferjourens nyårstider: samma dokument, svensk väggklocka trots en webbläsare i Los Angeles.
    await page.goto(`${origin}/stodlinjer/brottsofferjouren/`);
    for (const [iso, expected] of [["2026-12-31T13:00:00Z","Öppet enligt schema"],["2026-12-31T14:30:00Z","Stängt enligt schema"],["2027-01-01T09:00:00Z","Öppet enligt schema"],["2027-01-01T18:30:00Z","Stängt enligt schema"]]) {
      await page.clock.setSystemTime(new Date(iso));
      await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
      assert.equal(await page.locator("[data-opening-status]").first().textContent(), expected, iso);
    }
    // SPES chattider skiljer sig mellan källans egna sidor. Sidan får inte
    // påstå dem, varken i etiketten eller i tidslistan utan varning.
    await page.goto(`${origin}/stodlinjer/spes/`);
    const spesText = await page.locator("main").innerText();
    assert.ok(!/Chatt:\s*ons och sön/i.test(spesText), "SPES-etiketten påstår chattider");
    assert.ok(/inte bekräftade|Kontrollera aktuella tider/i.test(spesText), "SPES saknar varning om oklara chattider");
    // Varningen ska också stå inne i den ihopfällda listan, intill klockslagen.
    const chatHours = page.locator(".opening-hours").filter({ has: page.locator("[data-uncertain-hours]") }).first();
    await chatHours.locator("summary").click();
    const caution = chatHours.locator("[data-uncertain-hours]");
    await caution.waitFor({ state: "visible" });
    assert.match(await caution.innerText(), /SPES anger/, "varningen i listan saknar källans ord");
    assert.match(await chatHours.locator(".heading").first().innerText(), /ej bekräftade/, "tidslistan rubriceras som bekräftad");
    await page.goto(origin);
    const card = page.locator('[data-card][data-search*="jourhavande kompis"]').first();
    await card.locator("summary").click();
    assert.equal(await card.locator("details").getAttribute("open"),"", "stretched card link must not intercept disclosure");
    assert.ok(await card.getByText("Ersätter ordinarie tider under perioden.").isVisible());
    await page.locator("#line-search").fill("SYNTHETIC-NO-MATCH-9876");
    assert.ok(await page.locator(".acute-strip a[href='tel:112']").isVisible());
    assert.ok(await page.locator(".acute-strip a[href='tel:90101']").isVisible());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${width}: grid overflow`);
    await page.locator("#line-search").fill("");
    // Native details and keyboard focus remain usable in the grid.
    const summary=card.locator("summary");await summary.focus();await page.keyboard.press("Enter");
    assert.equal(await card.locator("details").getAttribute("open"),null);
    await page.clock.setSystemTime(new Date("2026-07-06T16:30:00Z"));
    await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    assert.equal(await card.locator("[data-opening-status]").textContent(),"Stängt enligt schema");
    if(process.env.HOURS_SCREENSHOT_DIR) {
      await mkdir(process.env.HOURS_SCREENSHOT_DIR,{recursive:true});
      await page.screenshot({path:`${process.env.HOURS_SCREENSHOT_DIR}/hours-${width}.png`,fullPage:false});
    }
    assert.deepEqual(external,[],"No external scripts/analytics/AI used by synthetic test");
    evidence.push({width,js:true,clock:"Stockholm despite Los Angeles browser",result:"passed"});
    await context.close();
  }
  for (const width of [320,1280]) {
    const context = await browser.newContext({ javaScriptEnabled:false, viewport:{width,height:900} });
    const page = await context.newPage();
    await page.route("**/*", route=>route.request().url().startsWith(origin)?route.continue():route.abort());
    await page.goto(`${origin}/stodlinjer/atstorningslinjen/`);
    assert.ok(await page.locator(".acute-strip a[href='tel:112']").isVisible());
    await page.locator("summary").first().click();
    assert.ok(await page.locator("[data-exception]").first().isVisible());
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
    assert.ok((await page.locator("[data-opening-status]").allTextContents()).every(t => !t.includes("Öppet enligt schema")));
    evidence.push({width,js:false,result:"passed"});await context.close();
  }
  console.log(JSON.stringify({openingHoursBrowser:evidence},null,2));
} finally { await browser?.close();server.kill(); }
