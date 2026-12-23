// Build-time regression check for page metadata. Runs after `astro build` (see
// the "build" script) so a bad title, canonical, social tag or broken internal
// link fails CI instead of reaching production. Reads the prerendered HTML in
// dist/client; needs no network and no browser.

import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = fileURLToPath(new URL("../dist/client/", import.meta.url));
const SITE = "https://www.stodlinjer.se";
// Pure: returns the list of problems (and the page count) for a built tree, so
// tests can feed it broken fixtures. Never throws on a bad page: a page that
// cannot be read becomes an error line instead of a crash.
export function verifySeo(ROOT = DEFAULT_ROOT, { expectedSlugs = [] } = {}) {
  const errors = [];
  const fail = (page, msg) => errors.push(`${page}: ${msg}`);
  if (!existsSync(ROOT)) return { errors: [`${ROOT}: byggkatalogen finns inte`], checked: 0 };
  const walk = (d) =>
    readdirSync(d).flatMap((n) => {
      const p = join(d, n);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
  const dec = (s) =>
    s
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
      .replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  const tag = (h, attr, key) => {
    const m = h.match(new RegExp(`<meta[^>]*${attr}="${key}"[^>]*>`, "i"));
    const c = m?.[0].match(/content="([^"]*)"/i);
    return c ? dec(c[1]) : null;
  };

  // Sentences that credit every line with a property only some have. Per-line
  // facts must come from the verified record, never from a page-wide string.
  const FORBIDDEN = [
    /Anonymt, kostnadsfritt och tillgängligt/i,
    // "garanterar inte ledig kö" is a disclaimer, not a promise.
    /\bgaranterar\b(?!\s+(?:inte|ej)\b)/i,
  ];

  const SOCIAL = [
    ["property", "og:type"], ["property", "og:site_name"], ["property", "og:locale"], ["property", "og:url"],
    ["property", "og:title"], ["property", "og:description"], ["property", "og:image"], ["property", "og:image:alt"],
    ["name", "twitter:card"], ["name", "twitter:title"], ["name", "twitter:description"], ["name", "twitter:image"],
  ];


  const pages = walk(ROOT).filter((f) => f.endsWith("index.html"));
  const titles = new Map();
  const descs = new Map();
  let checked = 0;

  for (const file of pages) {
    let html;
    try {
      html = readFileSync(file, "utf8");
    } catch (e) {
      fail(file, `kunde inte läsa sidan: ${e.code ?? e.message}`);
      continue;
    }
    const path = "/" + relative(ROOT, file).replace(/\\/g, "/").replace(/index\.html$/, "");
    const noindex = /<meta[^>]*name="robots"[^>]*noindex/i.test(html);
    // Redirect stubs and non-pages carry no <title>; they are not indexable pages.
    const title = dec((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] ?? "").trim();
    if (!title) continue;
    checked++;
    const desc = tag(html, "name", "description");
    const canonical = (html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/i) || [])[1];

    if (!desc) fail(path, "saknar meta description");
    if (canonical !== SITE + path) fail(path, `canonical ${canonical} ≠ ${SITE + path}`);
    for (const re of FORBIDDEN) if (re.test(html.replace(/<script[\s\S]*?<\/script>/g, ""))) fail(path, `förbjudet påstående ${re}`);

    for (const [attr, key] of SOCIAL) {
      const v = tag(html, attr, key);
      if (!v) fail(path, `saknar ${key}`);
      else if (/(url|image)$/.test(key) && !v.startsWith("https://")) fail(path, `${key} är inte absolut https: ${v}`);
    }
    if (tag(html, "property", "og:url") !== canonical) fail(path, "og:url ≠ canonical");
    if (tag(html, "property", "og:title") !== title) fail(path, "og:title ≠ title");
    if (tag(html, "name", "twitter:title") !== title) fail(path, "twitter:title ≠ title");
    if (tag(html, "property", "og:description") !== desc) fail(path, "og:description ≠ description");
    const img = tag(html, "property", "og:image");
    if (img?.startsWith(SITE + "/") && !existsSync(join(ROOT, img.slice(SITE.length)))) fail(path, `bildfilen saknas: ${img}`);

    if (!noindex) {
      (titles.get(title) ?? titles.set(title, []).get(title)).push(path);
      if (desc) (descs.get(desc) ?? descs.set(desc, []).get(desc)).push(path);
    }

    // Internal links must resolve to a prerendered page or a file.
    for (const m of html.matchAll(/<a[^>]*\shref="(\/[^"#?]*)/gi)) {
      const href = dec(m[1]);
      if (href.startsWith("//") || href.startsWith("/api/") || href.startsWith("/_astro/")) continue;
      const target = join(ROOT, decodeURIComponent(href));
      if (!(existsSync(join(target, "index.html")) || (existsSync(target) && statSync(target).isFile()))) {
        fail(path, `trasig intern länk: ${href}`);
      }
    }
  }
  for (const [t, p] of titles) if (p.length > 1) fail(p.join(", "), `dubblett av titel: ${t}`);
  for (const [d, p] of descs) if (p.length > 1) fail(p.join(", "), `dubblett av metabeskrivning: ${d.slice(0, 60)}…`);
  // Non-line resources (authorities etc.) must stay in the catalogue: every
  // active record keeps its own page.
  for (const slug of expectedSlugs) {
    if (!existsSync(join(ROOT, "stodlinjer", slug, "index.html"))) fail(`/stodlinjer/${slug}/`, "posten saknar sida i bygget");
  }
  return { errors, checked };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = fileURLToPath(new URL("../src/content/support-lines/", import.meta.url));
  const expectedSlugs = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")))
    .filter((r) => r.status === "active")
    .map((r) => r.slug);
  const { errors, checked } = verifySeo(DEFAULT_ROOT, { expectedSlugs });
  if (errors.length) {
    console.error(`SEO build verification failed (${errors.length}):\n` + errors.slice(0, 40).map((e) => "  ✗ " + e).join("\n"));
    process.exit(1);
  }
  console.log(`SEO build verification passed for ${checked} pages.`);
}
