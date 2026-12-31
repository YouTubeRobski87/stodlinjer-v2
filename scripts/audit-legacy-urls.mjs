// Read-only HTTP audit. Only known article paths and public sitemap links are
// requested; no search text, analytics events or AI calls are sent.
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const args = process.argv.slice(2);
const option = (name, fallback) => args.includes(name) ? args[args.indexOf(name) + 1] : fallback;
const base = new URL(option("--base-url", "https://www.stodlinjer.se"));
const inventory = JSON.parse(await readFile(new URL("../docs/SEO_LEGACY_URL_INVENTORY.json", import.meta.url), "utf8"));
const report = { auditedAt: new Date().toISOString(), base: base.origin, legacy: [], queryAliases: [], pages: [], internalLinks: [], errors: [] };
async function batch(items, run) {
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (;;) { const index = next++; if (index >= items.length) break; await run(items[index]); }
  }));
}
async function get(path) {
  try {
    const response = await fetch(new URL(path, base), { redirect: "manual", signal: AbortSignal.timeout(20_000) });
    return { path, status: response.status, location: response.headers.get("location"), type: response.headers.get("content-type"), body: await response.text() };
  } catch { return { path, status: null, error: "network_error", body: "" }; }
}
await batch(inventory.articles, async ({ path, target }) => {
  const { body: _body, type: _type, ...result } = await get(path);
  report.legacy.push({ ...result, proposedTarget: target });
  if (args.includes("--expect-migrations")) {
    if (target && (result.status !== 301 || result.location !== `https://www.stodlinjer.se${target}`)) report.errors.push(`missing_migration: ${path}`);
    if (!target && result.status !== 404) report.errors.push(`unmatched_article_must_be_404: ${path}`);
  }
});
await batch(inventory.queryAliases ?? [], async ({ path }) => {
  const result = await get(path);
  report.queryAliases.push({ path, status: result.status, canonical: result.body.match(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/i)?.[1] ?? null });
});
const sitemap = await get("/sitemap.xml"), robots = await get("/robots.txt");
report.sitemapStatus = sitemap.status; report.robotsStatus = robots.status;
if (sitemap.status !== 200 || robots.status !== 200) report.errors.push("sitemap_or_robots_not_200");
if (!robots.body.includes("https://www.stodlinjer.se/sitemap.xml")) report.errors.push("robots_missing_sitemap");
const locations = [...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1].replace(/&amp;/g, "&"));
report.sitemapCount = locations.length;
if (!locations.length || new Set(locations).size !== locations.length) report.errors.push("empty_or_duplicate_sitemap");
const visited = new Map(), links = new Set();
await batch(locations, async (location) => {
  const url = new URL(location);
  if (url.origin !== "https://www.stodlinjer.se") { report.errors.push(`noncanonical_sitemap_host: ${location}`); return; }
  const page = await get(url.pathname);
  visited.set(url.pathname, page);
  const canonical = page.body.match(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/i)?.[1];
  const noindex = /<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(page.body);
  report.pages.push({ path: url.pathname, status: page.status, canonical: canonical ?? null, noindex });
  if (page.status !== 200 || canonical !== location || noindex) report.errors.push(`sitemap_page: ${url.pathname}`);
  for (const match of page.body.matchAll(/<a\b[^>]*\bhref="([^"#]+)"/gi)) {
    const href = match[1].replace(/&amp;/g, "&");
    if (!href.startsWith("/") && !href.startsWith("https://www.stodlinjer.se/")) continue;
    const link = new URL(href, base);
    if (link.origin === base.origin || link.origin === "https://www.stodlinjer.se") {
      if (!/^\/(?:api|_astro)\//.test(link.pathname)) links.add(link.pathname);
    }
  }
});
await batch([...links], async (path) => {
  const page = visited.get(path) ?? await get(path);
  report.internalLinks.push({ path, status: page.status, location: page.location ?? null });
  if (page.status !== 200) report.errors.push(`internal_link: ${path} (${page.status})`);
});
for (const key of ["legacy", "pages", "internalLinks"]) report[key].sort((a, b) => a.path.localeCompare(b.path));
report.legacyStatuses = report.legacy.reduce((counts, row) => ({ ...counts, [row.status ?? "network_error"]: (counts[row.status ?? "network_error"] ?? 0) + 1 }), {});
const output = option("--output", null);
if (output) { await mkdir(dirname(output), { recursive: true }); await writeFile(output, JSON.stringify(report, null, 2) + "\n"); }
console.log(JSON.stringify({ base: report.base, legacyStatuses: report.legacyStatuses, queryAliases: report.queryAliases, sitemapCount: report.sitemapCount, pagesChecked: report.pages.length, internalLinks: report.internalLinks.length, errors: report.errors }, null, 2));
if (report.errors.length) process.exitCode = 1;
