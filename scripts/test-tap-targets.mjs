// Local build only. No external traffic and no AI request.
//
// WCAG 2.2 AA, 2.5.8: a control needs 24x24 CSS pixels, unless it sits inline
// in running text. Phone numbers and chat links are what someone reaches for
// first, so they are measured on phone widths where the thumb is the pointer.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { chromium } from "playwright";

const socket = createServer();
await new Promise(resolve => socket.listen(0, "127.0.0.1", resolve));
const port = socket.address().port;
await new Promise(resolve => socket.close(resolve));
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["./dist/server/entry.mjs"], {
  env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), ASTRO_TELEMETRY_DISABLED: "1" },
  stdio: "ignore",
});

const MIN = 24;
const PATHS = ["/", "/stodlinjer/sjalvmordslinjen/", "/chatt/"];
const WIDTHS = [320, 390, 430];

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE_PATH || undefined });
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    try { ready = (await fetch(origin)).ok; } catch {}
    if (!ready) await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, "Local build failed to start");

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);

  for (const path of PATHS) {
    await page.goto(origin + path);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 844 });
      const small = await page.evaluate(min => {
        const selector = "a,button,input:not([type=hidden]),select,textarea,summary,[role=button]";
        // A link inside a sentence is exempt. Everything the visitor taps as a
        // control — phone numbers, chat links, filters, footer links — is not.
        const inRunningText = element =>
          element.tagName === "A" &&
          getComputedStyle(element).display.startsWith("inline") &&
          !!element.closest("p, li, figcaption, .prose");
        return [...document.querySelectorAll(selector)]
          .filter(element => {
            const box = element.getBoundingClientRect();
            if (box.width === 0 && box.height === 0) return false;
            if (inRunningText(element)) return false;
            return box.width < min || box.height < min;
          })
          .map(element => {
            const box = element.getBoundingClientRect();
            const name = (element.textContent || element.getAttribute("aria-label") || "").trim().slice(0, 24);
            return `${element.tagName.toLowerCase()}.${String(element.className).trim().split(/\s+/)[0] || "-"} "${name}" ${Math.round(box.width)}x${Math.round(box.height)}`;
          });
      }, MIN);
      assert.deepEqual(
        [...new Set(small)],
        [],
        `${path} at ${width} px: controls under ${MIN}x${MIN} CSS pixels`,
      );
    }
  }

  // The search field has no outline of its own; its frame lights up instead.
  // Someone tabbing to it must still see where the focus went.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/");
  await page.locator("#line-search").focus();
  const focusVisible = await page.evaluate(() => {
    const input = document.querySelector("#line-search");
    const frame = input.closest(".hero-search");
    const style = getComputedStyle(frame);
    const own = getComputedStyle(input);
    const ring = s => (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== "none";
    return ring(style) || ring(own);
  });
  assert.ok(focusVisible, "The search field must show where the keyboard focus is");

  console.log(`✓ klickytor minst ${MIN}x${MIN} på ${PATHS.length} sidor i ${WIDTHS.join(", ")} px`);
  console.log("✓ sökfältet visar var tangentbordsfokus står");
} finally {
  await browser?.close();
  server.kill();
}
