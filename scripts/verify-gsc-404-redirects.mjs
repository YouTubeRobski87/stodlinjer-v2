const baseUrl = process.env.BASE_URL ?? "http://localhost:4321";
const canonicalOrigin = "https://www.stodlinjer.se";

import redirects from "../src/data/legacyRedirects.json" with { type: "json" };

for (const [oldPath, newPath] of Object.entries(redirects)) {
  for (const suffix of ["", "/"]) {
    const response = await fetch(`${baseUrl}${oldPath}${suffix}?legacy=1`, { redirect: "manual" });
    const expectedLocation = `${canonicalOrigin}${newPath}`;
    if (response.status !== 301 || response.headers.get("location") !== expectedLocation) {
      throw new Error(`${oldPath}${suffix}: expected 301 to ${expectedLocation}, received ${response.status} to ${response.headers.get("location")}`);
    }
  }

  const destination = await fetch(`${baseUrl}${newPath}`, { redirect: "manual" });
  if (destination.status !== 200) throw new Error(`${newPath}: expected 200`);
}

for (const oldPath of ["/imgs/web", "/imgs/web/", "/.netlify/functions/chat"]) {
  const response = await fetch(`${baseUrl}${oldPath}`, { redirect: "manual" });
  if (response.status !== 410) throw new Error(`${oldPath}: expected 410`);
}

for (const path of ["/om/", "/sitemap.xml", "/robots.txt"]) {
  const response = await fetch(`${baseUrl}${path}`);
  if (response.status !== 200) throw new Error(`${path}: expected 200`);
}

const noindex = await fetch(`${baseUrl}/stodkompassen-lines.json`);
if (noindex.headers.get("x-robots-tag") !== "noindex, nofollow") {
  throw new Error("/stodkompassen-lines.json: missing noindex header");
}

const friskFri = await fetch(`${baseUrl}/stodlinjer/frisk-fri/`, { redirect: "manual" });
if (friskFri.status !== 301 || friskFri.headers.get("location") !== "/stodlinjer/atstorningslinjen/") {
  throw new Error("/stodlinjer/frisk-fri/: redirect changed");
}

const rfslChat = await fetch(`${baseUrl}/stodlinjer/rfsl-ungdoms-stodchatt/`, { redirect: "manual" });
if (rfslChat.status !== 301 || rfslChat.headers.get("location") !== "/stodlinjer/rfsl-ungdom-transammans/") {
  throw new Error("/stodlinjer/rfsl-ungdoms-stodchatt/: redirect changed");
}

for (const path of ["/artiklar/samtalsstod/unknown-seo-fixture/", "/artiklar/faq/kostar-det-nagot-att-ringa/"]) {
  const response = await fetch(`${baseUrl}${path}`, { redirect: "manual" });
  if (response.status !== 404 || response.headers.has("location")) throw new Error(`${path}: an unknown article must remain 404`);
  const html = await response.text();
  if (!/<meta[^>]*name="robots"[^>]*content="[^"]*noindex/.test(html)) throw new Error(`${path}: missing noindex`);
}

console.log(`Verified ${Object.keys(redirects).length} legacy redirects with and without trailing slash, technical 410s, and unaffected routes.`);
