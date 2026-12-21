// Unit tests for the social-metadata builder. Run: npm run test

import { absoluteHttps, buildSocialMeta, DEFAULT_OG_IMAGE } from "./socialMeta.ts";

let pass = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) pass++;
  else failures.push(`  ✗ ${name}${detail ? `\n      ${detail}` : ""}`);
};
const eq = <T>(name: string, a: T, b: T) => check(name, Object.is(a, b), `förväntade: ${String(b)}\n      fick: ${String(a)}`);

const tags = buildSocialMeta({
  title: "Självmordslinjen | Stödlinjer",
  description: "Stöd för dig som har självmordstankar.",
  url: "https://www.stodlinjer.se/stodlinjer/sjalvmordslinjen/",
});
const get = (key: string) => tags.find((t) => t.key === key)?.content;

for (const key of [
  "og:type", "og:site_name", "og:locale", "og:url", "og:title", "og:description",
  "og:image", "og:image:alt", "twitter:card", "twitter:title", "twitter:description", "twitter:image",
]) {
  check(`has ${key}`, typeof get(key) === "string" && get(key)!.length > 0);
}
eq("og:type defaults to website", get("og:type"), "website");
eq("og:locale is Swedish", get("og:locale"), "sv_SE");
eq("og:title mirrors the title", get("og:title"), "Självmordslinjen | Stödlinjer");
eq("twitter:title mirrors the title", get("twitter:title"), "Självmordslinjen | Stödlinjer");
eq("twitter:description mirrors the description", get("twitter:description"), "Stöd för dig som har självmordstankar.");
eq("twitter:card is a large image card", get("twitter:card"), "summary_large_image");
eq("default image is absolute https", get("og:image"), `https://www.stodlinjer.se${DEFAULT_OG_IMAGE}`);
eq("twitter:image equals og:image", get("twitter:image"), get("og:image"));
check("image alt text is Swedish prose", /Stödlinjer/.test(get("og:image:alt") ?? ""));
check("every url-valued tag is https", tags.filter((t) => /(url|image)$/.test(t.key)).every((t) => t.content.startsWith("https://")));

eq("article type passes through", buildSocialMeta({ title: "a", description: "b", url: "https://www.stodlinjer.se/x/", type: "article" })
  .find((t) => t.key === "og:type")?.content, "article");
eq("relative image resolves onto the site host", absoluteHttps("/og.png"), "https://www.stodlinjer.se/og.png");
let threw = false;
try { absoluteHttps("http://www.stodlinjer.se/og.png"); } catch { threw = true; }
check("http image is refused", threw);
threw = false;
try { buildSocialMeta({ title: "a", description: "b", url: "http://localhost:4321/" }); } catch { threw = true; }
check("non-https page url is refused", threw);

console.log(`\nSocial metadata: ${pass} passed, ${failures.length} failed (${pass + failures.length} total)\n`);
if (failures.length) {
  console.log(failures.join("\n\n"));
  process.exit(1);
}
console.log("All social-metadata cases passed.\n");
