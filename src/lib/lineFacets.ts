// Quick-filter facets derived from verified catalogue fields. Kept as data, not
// as string tricks in the page script, so the rule is testable and a new slug
// in the catalogue cannot silently fall outside a filter (see lineFacets.test.ts).

/** targetGroups slugs that mean children or young people specifically. */
export const YOUTH_GROUPS: ReadonlySet<string> = new Set([
  "barn",
  "barn-och-unga",
  "unga",
  "unga-under-18",
  "unga-upp-till-25",
  "unga-upp-till-30",
  "unga-12-25",
  "unga-16-25",
  "unga-med-npf",
  "killar-10-25",
  "tjejer-10-25",
]);

/**
 * Slugs that start like a youth group but are not one (or are open to all
 * ages from a given age). Listed so the test can tell "decided" from "missed".
 */
export const YOUTH_LOOKALIKES_NOT_YOUTH: ReadonlySet<string> = new Set([
  "personer-fran-12-ar",
  "utsatta-fran-13-ar",
]);

export const RELATIVE_GROUPS: ReadonlySet<string> = new Set(["anhoriga"]);

export type LineFacets = {
  youth: boolean;
  relative: boolean;
};

export function lineFacets(targetGroups: readonly string[], categoryId: string): LineFacets {
  return {
    youth: categoryId === "children_youth" || targetGroups.some((g) => YOUTH_GROUPS.has(g)),
    relative: targetGroups.some((g) => RELATIVE_GROUPS.has(g)),
  };
}
