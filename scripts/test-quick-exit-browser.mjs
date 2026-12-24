// Local build only. smhi.se and /api/chat are answered by the test, so there is
// no external traffic and no AI request.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { chromium } from "playwright";

const socket = createServer();
await new Promise(resolve => socket.listen(0, "127.0.0.1", resolve));
const port = socket.address().port;
await new Promise(resolve => socket.close(resolve));
const origin = `http://127.0.0.1:${port}`;
const EXIT = "https://www.smhi.se/";
const KEY = "stodkompassen:messages";
const server = spawn(process.execPath, ["./dist/server/entry.mjs"], {
  env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), ASTRO_TELEMETRY_DISABLED: "1" },
  stdio: "ignore",
});
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    try { ready = (await fetch(origin)).ok; } catch {}
    if (!ready) await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, "Local build failed to start");

  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({ javaScriptEnabled });
    const open = async path => {
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      const referers = [];
      await page.route("**/*", route => {
        const request = route.request();
        if (request.url().startsWith(origin)) return route.continue();
        if (request.url() !== EXIT) return route.abort();
        referers.push(request.headers().referer ?? null);
        return route.fulfill({ contentType: "text/html", body: "<title>SMHI</title>" });
      });
      await page.goto(origin + path);
      const exit = async (scope = "") => {
        await page.locator(`${scope} a[data-quick-exit]:visible`).first().click();
        await page.waitForURL(EXIT);
        assert.deepEqual(referers, [null], `${path}: the destination must not learn where the visitor came from`);
      };
      return { page, exit };
    };

    for (const path of ["/", "/stodlinjer/sjalvmordslinjen/", "/chatt/"]) {
      const { page, exit } = await open(path);
      await exit();
      await page.close();
    }
    if (!javaScriptEnabled) continue;

    // The page that was left is replaced, so Back goes to the one before it.
    {
      const { page, exit } = await open("/om/");
      await page.goto(`${origin}/chatt/`);
      await page.evaluate(key => sessionStorage.setItem(key, JSON.stringify([{ role: "user", content: "hemligt" }])), KEY);
      await page.reload();
      await page.getByText("hemligt").waitFor();
      await exit();
      await page.goBack();
      assert.equal(page.url(), `${origin}/om/`);
      assert.equal(await page.evaluate(key => sessionStorage.getItem(key), KEY), null);
      await page.goto(`${origin}/chatt/`);
      assert.equal(await page.getByText("hemligt").count(), 0);
      await page.close();
    }
    // From the line dialog.
    {
      const { page, exit } = await open("/");
      await page.locator("[data-card] a[href^='/stodlinjer/']").first().click();
      await page.locator("dialog[open]").waitFor();
      await exit("dialog[open]");
      await page.goBack();
      assert.equal(page.url(), `${origin}/`);
      await page.close();
    }
    // A reply that is still streaming must not save the chat again.
    {
      const { page, exit } = await open("/chatt/");
      await page.route("**/api/chat", async route => {
        await new Promise(resolve => setTimeout(resolve, 800));
        await route.fulfill({ contentType: "text/event-stream", body: 'event: delta\ndata: {"text":"svar"}\n\nevent: done\ndata: {}\n\n' }).catch(() => {});
      });
      await page.locator("textarea").first().fill("hemligt");
      await page.keyboard.press("Enter");
      await page.getByText("hemligt").waitFor();
      await exit();
      await page.waitForTimeout(1000);
      await page.goto(`${origin}/om/`);
      assert.equal(await page.evaluate(key => sessionStorage.getItem(key), KEY), null);
      await page.close();
    }
    await context.close();
  }
  // Keyboard, screen reader and phone. Same page setup, without leaving first.
  const visit = async (options, path) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const referers = [];
    await page.route("**/*", route => {
      const request = route.request();
      if (request.url().startsWith(origin)) return route.continue();
      if (request.url() !== EXIT) return route.abort();
      referers.push(request.headers().referer ?? null);
      return route.fulfill({ contentType: "text/html", body: "<title>SMHI</title>" });
    });
    await page.goto(origin + path);
    return { context, page, referers };
  };
  const focused = page => page.evaluate(() => document.activeElement?.hasAttribute("data-quick-exit") ?? false);

  for (const path of ["/", "/stodlinjer/sjalvmordslinjen/", "/om/"]) {
    const { context, page, referers } = await visit({}, path);
    let stops = 0;
    while (!(await focused(page)) && stops < 30) { await page.keyboard.press("Tab"); stops++; }
    assert.ok(await focused(page), `${path}: the exit must be reachable with Tab`);
    assert.ok(stops <= 12, `${path}: ${stops} Tab presses before the exit`);
    const outline = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
    assert.notEqual(outline, "none", `${path}: keyboard focus must be visible`);
    await page.keyboard.press("Enter");
    await page.waitForURL(EXIT);
    assert.deepEqual(referers, [null], `${path}: keyboard exit must not send a referrer`);
    console.log(`Keyboard ${path}: ${stops} Tab presses`);
    await context.close();
  }

  // Name and description as the browser exposes them to a screen reader.
  for (const path of ["/", "/stodlinjer/sjalvmordslinjen/", "/chatt/"]) {
    const { context, page } = await visit({}, path);
    const cdp = await context.newCDPSession(page);
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    const exits = nodes.filter(node => !node.ignored && node.role?.value === "link" && node.name?.value === "Lämna sidan snabbt");
    assert.ok(exits.length >= 1, `${path}: the exit is missing for screen readers`);
    for (const node of exits) {
      assert.match(node.description?.value ?? "", /smhi\.se/);
      assert.match(node.description?.value ?? "", /Raderar inte webbläsarens historik/);
    }
    const ids = await page.evaluate(() => [...document.querySelectorAll("[id]")].map(el => el.id));
    assert.equal(new Set(ids).size, ids.length, `${path}: duplicate ids`);
    await context.close();
  }

  for (const width of [320, 375, 430]) {
    for (const path of ["/", "/stodlinjer/sjalvmordslinjen/", "/chatt/"]) {
      const { context, page, referers } = await visit({ viewport: { width, height: 700 }, hasTouch: true, isMobile: true }, path);
      await page.evaluate(() => window.scrollTo(0, 1200));
      await page.waitForTimeout(150);
      const exit = page.locator("a[data-quick-exit]:visible").first();
      const { box, onTop } = await exit.evaluate(el => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { box: { x: r.x, y: r.y, right: r.right, bottom: r.bottom, height: r.height }, onTop: el.contains(hit) };
      });
      const where = `${path} at ${width}px`;
      assert.ok(box.height >= 44, `${where}: touch target is ${box.height}px high`);
      assert.ok(box.x >= 0 && box.y >= 0 && box.right <= width && box.bottom <= 700, `${where}: outside the screen after scrolling`);
      assert.ok(onTop, `${where}: something covers the exit`);
      await exit.tap();
      await page.waitForURL(EXIT);
      assert.deepEqual(referers, [null], `${where}: referrer`);
      await context.close();
    }
  }
  console.log("Quick exit: passed");
} finally {
  await browser?.close();
  server.kill();
}
