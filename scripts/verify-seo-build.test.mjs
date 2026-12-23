// Regression tests for the build verifier itself, on small throw-away trees.
// Run: node scripts/verify-seo-build.test.mjs  (part of `npm test`)

import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { verifySeo } from "./verify-seo-build.mjs";

const SITE = "https://www.stodlinjer.se";
const page = ({ path, title = `Sida ${path}`, desc = `Beskrivning ${path}`, body = "", drop = [], canonical }) => {
  const meta = [
    ["property", "og:type", "website"], ["property", "og:site_name", "Stödlinjer"], ["property", "og:locale", "sv_SE"],
    ["property", "og:url", SITE + path], ["property", "og:title", title], ["property", "og:description", desc],
    ["property", "og:image", SITE + "/og-stodlinjer.png"], ["property", "og:image:alt", "alt"],
    ["name", "twitter:card", "summary_large_image"], ["name", "twitter:title", title],
    ["name", "twitter:description", desc], ["name", "twitter:image", SITE + "/og-stodlinjer.png"],
  ].filter(([, k]) => !drop.includes(k)).map(([a, k, v]) => `<meta ${a}="${k}" content="${v}">`).join("");
  return `<!doctype html><html lang="sv"><head><title>${title}</title><meta name="description" content="${desc}">` +
    `<link rel="canonical" href="${canonical ?? SITE + path}">${meta}</head><body>${body}</body></html>`;
};

const build = (pages) => {
  const root = mkdtempSync(join(tmpdir(), "seo-verify-"));
  writeFileSync(join(root, "og-stodlinjer.png"), "x");
  for (const p of pages) {
    const dir = join(root, p.path);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), page(p));
  }
  return root;
};

let pass = 0;
const failures = [];
const check = (name, ok, detail = "") => (ok ? pass++ : failures.push(`  ✗ ${name}${detail ? `\n      ${detail}` : ""}`));
const run = (pages) => {
  const root = build(pages);
  try {
    return verifySeo(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};
const has = (r, re) => r.errors.some((e) => re.test(e));

let r = run([{ path: "/" }, { path: "/chatt/" }, { path: "/a/", body: '<a href="/chatt/">chatt</a><a href="/">hem</a>' }]);
check("clean tree passes", r.errors.length === 0, r.errors.join("\n"));
check("clean tree counts pages", r.checked === 3);

// The /chatt/ case from review: a link to an existing prerendered /chatt/ is fine…
r = run([{ path: "/", body: '<a href="/chatt/">Chatt</a>' }, { path: "/chatt/" }]);
check("/chatt/ link resolves when the page exists", r.errors.length === 0, r.errors.join("\n"));
// …and a missing one is reported, with a message, without crashing.
let threw = false;
try {
  r = run([{ path: "/", body: '<a href="/chatt/">Chatt</a>' }]);
} catch {
  threw = true;
}
check("a broken /chatt/ link does not crash the verifier", !threw);
check("a broken /chatt/ link is reported clearly", has(r, /^\/: trasig intern länk: \/chatt\//), r.errors.join("\n"));
r = run([{ path: "/", body: '<a href="/finns-inte/">x</a><a href="/api/chat">api</a><a href="/_astro/x.js">a</a>' }]);
check("broken link reported once, api and _astro ignored", r.errors.length === 1 && has(r, /finns-inte/), r.errors.join("\n"));

r = run([{ path: "/", canonical: SITE + "/annat/" }]);
check("canonical mismatch reported", has(r, /canonical/));
r = run([{ path: "/", drop: ["og:image"] }]);
check("missing social tag reported", has(r, /saknar og:image\b/));
r = run([{ path: "/", desc: "Anonymt, kostnadsfritt och tillgängligt." }]);
check("forbidden blanket claim reported", has(r, /förbjudet påstående/));
r = run([{ path: "/", body: "<p>Vi garanterar svar.</p>" }]);
check("a guarantee is reported", has(r, /garanterar/));
r = run([{ path: "/", body: "<p>Öppet enligt schema garanterar inte ledig kö.</p>" }]);
check("a 'garanterar inte' disclaimer passes", r.errors.length === 0, r.errors.join("\n"));
r = run([{ path: "/a/", title: "Samma", desc: "A" }, { path: "/b/", title: "Samma", desc: "B" }]);
check("duplicate title reported", has(r, /dubblett av titel/));
r = run([{ path: "/a/", title: "A", desc: "Samma" }, { path: "/b/", title: "B", desc: "Samma" }]);
check("duplicate description reported", has(r, /dubblett av metabeskrivning/));
{
  const root = build([{ path: "/" }, { path: "/stodlinjer/a/" }]);
  r = verifySeo(root, { expectedSlugs: ["a", "myndighet"] });
  rmSync(root, { recursive: true, force: true });
  check("a record without a built page is reported", r.errors.length === 1 && /stodlinjer\/myndighet.*saknar sida/.test(r.errors[0]), r.errors.join("\n"));
}
r = verifySeo(join(tmpdir(), "finns-inte-" + Date.now()));
check("missing build dir is an error, not a crash", r.errors.length === 1 && /byggkatalogen finns inte/.test(r.errors[0]));

console.log(`\nSEO verifier: ${pass} passed, ${failures.length} failed (${pass + failures.length} total)\n`);
if (failures.length) {
  console.log(failures.join("\n\n"));
  process.exit(1);
}
console.log("All SEO-verifier cases passed.\n");
