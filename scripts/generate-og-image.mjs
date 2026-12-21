// Regenerates public/og-stodlinjer.png, the default social preview (1200x630).
// Run: node scripts/generate-og-image.mjs   (needs the Playwright chromium shell)
// The text is static on purpose: it makes no claim about any single support line.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";

const html = `<!doctype html><meta charset="utf-8"><style>
  html,body{margin:0}
  body{width:1200px;height:630px;box-sizing:border-box;padding:72px 84px;
    background:oklch(0.984 0.006 286);color:oklch(0.20 0.014 288);
    font-family:Georgia,"Times New Roman",serif;display:flex;flex-direction:column;justify-content:space-between;
    border-left:24px solid oklch(0.52 0.12 285)}
  .brand{font-size:40px;letter-spacing:-0.01em}
  h1{font-size:84px;line-height:1.04;font-weight:400;margin:0;letter-spacing:-0.02em;max-width:900px}
  p{font:30px/1.35 system-ui,"Segoe UI",sans-serif;margin:20px 0 0;color:oklch(0.40 0.014 288);max-width:900px}
  .foot{font:28px system-ui,"Segoe UI",sans-serif;color:oklch(0.44 0.11 285)}
  b{font-weight:600}
</style>
<div class="brand">Stödlinjer.se</div>
<div><h1>Hitta rätt stöd i Sverige</h1><p>Telefon, chatt och öppettider samlade på ett ställe.</p></div>
<div class="foot">Vid akut fara: ring <b>112</b></div>`;

const out = fileURLToPath(new URL("../public/og-stodlinjer.png", import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.screenshot({ path: out });
await browser.close();
console.log("wrote", out);
