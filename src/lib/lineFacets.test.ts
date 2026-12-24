// Guards the quick-filter facets against the real catalogue: every targetGroups
// slug that looks like a youth group must have been decided one way or the other.
// Run:  npm run test

import { readdirSync, readFileSync } from "node:fs";
import {
  lineFacets,
  YOUTH_GROUPS,
  YOUTH_LOOKALIKES_NOT_YOUTH,
} from "./lineFacets.ts";

let pass = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) pass++;
  else failures.push(`  ✗ ${name}${detail ? `\n      ${detail}` : ""}`);
};

check("youth: children_youth category counts", lineFacets([], "children_youth").youth);
check("youth: 'unga' target group counts", lineFacets(["unga"], "mental_health").youth);
check("youth: adults only does not", !lineFacets(["vuxna"], "mental_health").youth);
check("youth: 'från 12 år' is not a youth line", !lineFacets(["personer-fran-12-ar"], "mental_health").youth);
check("relative: 'anhoriga' counts", lineFacets(["anhoriga"], "mental_health").relative);
check("relative: professionals do not", !lineFacets(["yrkesverksamma"], "mental_health").relative);

const DIR = new URL("../content/support-lines/", import.meta.url);
const seen = new Set<string>();
let youthLines = 0;
let relativeLines = 0;
for (const f of readdirSync(DIR).filter((x) => x.endsWith(".json"))) {
  const r = JSON.parse(readFileSync(new URL(f, DIR), "utf8"));
  if (r.status !== "active") continue;
  const groups: string[] = r.targetGroups ?? [];
  groups.forEach((g) => seen.add(g));
  const facets = lineFacets(groups, r.category);
  if (facets.youth) youthLines++;
  if (facets.relative) relativeLines++;
}
for (const slug of seen) {
  if (/^(barn|unga)/.test(slug) || /(^|-)(unga|barn)(-|$)/.test(slug)) {
    check(
      `catalogue: '${slug}' looks like a youth group and is decided`,
      YOUTH_GROUPS.has(slug) || YOUTH_LOOKALIKES_NOT_YOUTH.has(slug),
      "lägg slug i YOUTH_GROUPS eller YOUTH_LOOKALIKES_NOT_YOUTH i lineFacets.ts",
    );
  }
}
check("catalogue: some youth lines are found", youthLines >= 5, `fick ${youthLines}`);
check("catalogue: some relative lines are found", relativeLines >= 5, `fick ${relativeLines}`);

console.log(`\nLine facets: ${pass} passed, ${failures.length} failed (${pass + failures.length} total)\n`);
if (failures.length) {
  console.log(failures.join("\n\n"));
  process.exit(1);
}
console.log("All line-facet cases passed.\n");
