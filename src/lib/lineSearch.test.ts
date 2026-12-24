// Runs against the real catalogue: a synonym that points at a topic nobody
// covers must fail here, not in front of someone looking for help.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { searchLines, SYNONYMS } from "./lineSearch.ts";
import { facetLabel } from "./labels.ts";
import { foldSwedish } from "./searchText.ts";

const dir = new URL("../content/support-lines/", import.meta.url);
const categories = JSON.parse(readFileSync(new URL("../content/categories.json", import.meta.url), "utf8"));
const lines = readdirSync(dir)
  .map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")))
  .filter((l) => l.status === "active");
// Same text as SupportLineCard.astro puts in data-search.
const texts = lines.map((l) => {
  const c = categories.find((c: { id: string }) => c.id === (l.category.id ?? l.category));
  return [l.name, l.shortDescription, c.label, ...c.keywords, ...l.helpsWith, ...l.helpsWith.map(facetLabel)].join(" ").toLowerCase();
});
const search = (q: string): string[] => {
  const hits = searchLines(texts, q);
  return lines.filter((_, i) => hits[i]).map((l) => l.slug);
};

const EXPECTED: [query: string, ...slugs: string[]][] = [
  ["misshandel", "kvinnofridslinjen", "brottsofferjouren", "bris"],
  ["misshandlad", "kvinnofridslinjen"],
  ["blir slagen", "kvinnofridslinjen"],
  ["min pojkvän slår mig", "kvinnofridslinjen"],
  ["spelmissbruk", "stodlinjen", "spelberoendes-riksforbund"],
  ["casino", "stodlinjen"],
  ["mobbad", "bris"],
  ["mobbning", "bris", "killar-se"],
  ["deprimerad", "mansjouren", "jourhavande-medmanniska"],
  ["depression", "jourhavande-medmanniska"],
  ["självmord", "sjalvmordslinjen"],
  ["vill dö", "sjalvmordslinjen"],
  ["suicid", "sjalvmordslinjen", "spes"],
  ["panikattack", "angestforbundet"],
  ["anorexi", "atstorningslinjen"],
  ["bulimi", "atstorningslinjen"],
  ["skär mig", "shedo"],
  ["alkoholist", "anonyma-alkoholister", "alkoholhjalpen"],
  ["pappa dricker", "al-anon-familjegrupper"],
  ["knark", "droghjalpen"],
  ["narkotika", "droghjalpen"],
  ["våldtagen", "storasyster"],
  ["ensam", "jourhavande-medmanniska"],
  ["överdos", "giftinformationscentralen", "112-sos-alarm"],
  ["hedersförtryck", "somaya"],
  ["homosexuell", "rfsl-stodmottagning"],
  ["rasism", "diskrimineringsombudsmannen"],
  ["rånad", "brottsofferjouren"],
  ["jag är orolig för min son", "foraldralinjen", "sjalvmordslinjen"],
  // Stavfel
  ["missandel", "kvinnofridslinjen"],
  ["sjelvmord", "sjalvmordslinjen"],
  ["ångäst", "angestforbundet"],
  ["ätstörnigar", "atstorningslinjen"],
  // Fungerade redan och ska fortsätta göra det
  ["ångest", "angestforbundet"],
  ["angest", "angestforbundet"],
  ["bris", "bris"],
  ["våld", "kvinnofridslinjen"],
];
for (const [query, ...slugs] of EXPECTED) {
  test(`"${query}" hittar ${slugs.join(", ")}`, () => {
    const found = search(query);
    for (const slug of slugs) assert(found.includes(slug), `${slug} saknas i: ${found.join(", ") || "inga träffar"}`);
  });
}

test("ämnen som saknas i katalogen ger inga påhittade träffar", () => {
  for (const q of ["skulder", "kronofogden", "xyzzy", "asdfgh", "pizza"]) assert.deepEqual(search(q), [], q);
});

test("en sökning ska inte visa nästan allt", () => {
  for (const [q] of EXPECTED) assert(search(q).length <= 25, `${q}: ${search(q).length}`);
});

test("ingen träff som fanns med den gamla sökningen försvinner", () => {
  const words = new Set(texts.flatMap((t) => t.split(/\s+/)).filter((w) => w.length > 2));
  for (const w of words) {
    const hits = searchLines(texts, w);
    texts.forEach((t, i) => assert(!t.includes(w) || hits[i], `${w} → ${lines[i].slug}`));
  }
});

test("orelaterade linjer följer inte med", () => {
  for (const q of ["misshandel", "min pojkvän slår mig"]) assert(!search(q).includes("preventell"), q);
  for (const slug of ["gamblers-anonymous-sverige", "anonyma-alkoholister"]) assert(!search("jag vill dö").includes(slug), slug);
});

test("tom sökning visar allt", () => {
  assert(searchLines(texts, "  ").every(Boolean));
});

test("alla synonymer pekar på ämnen som finns i katalogen", () => {
  const facets = new Set(lines.flatMap((l) => l.helpsWith.map(foldSwedish)));
  for (const { words, topics } of SYNONYMS) {
    for (const t of topics) assert(facets.has(t), `${t} (${words[0]}) finns inte`);
    for (const w of words) assert.equal(w, foldSwedish(w), `${w} ska vara utan prickar`);
  }
});
