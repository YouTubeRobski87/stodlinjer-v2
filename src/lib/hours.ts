// Opening-hours formatting + live "open now" status for support lines,
// evaluated in Europe/Stockholm. Shared by the card grid (index.astro) and
// any future surface that needs to show when a line is reachable.

import type { Hours } from "./schedule.ts";
export type { Hours, LiveStatus, Schedule } from "./schedule.ts";
export { scheduleStatus as liveStatus } from "./schedule.ts";

const DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const DAY_LABEL: Record<string, string> = {
  mon: "Mån",
  tue: "Tis",
  wed: "Ons",
  thu: "Tor",
  fri: "Fre",
  sat: "Lör",
  sun: "Sön",
};

const fmtTime = (t: string) =>
  t === "24:00" ? "24" : t.endsWith(":00") ? t.slice(0, 2) : t;
const fmtRange = (open: string, close: string) =>
  open === "00:00" && close === "24:00"
    ? "Dygnet runt"
    : `${fmtTime(open)}–${fmtTime(close)}`;

export function groupDays(days: string[]): string {
  const idx = days
    .map((d) => DAY_ORDER.indexOf(d as (typeof DAY_ORDER)[number]))
    .filter((i) => i >= 0)
    .sort((a, b) => a - b);
  if (!idx.length) return "";
  const runs: [number, number][] = [];
  let start = idx[0];
  let prev = idx[0];
  for (let k = 1; k < idx.length; k++) {
    if (idx[k] === prev + 1) {
      prev = idx[k];
      continue;
    }
    runs.push([start, prev]);
    start = idx[k];
    prev = idx[k];
  }
  runs.push([start, prev]);
  return runs
    .map(([a, b]) =>
      a === b
        ? DAY_LABEL[DAY_ORDER[a]]
        : `${DAY_LABEL[DAY_ORDER[a]]}–${DAY_LABEL[DAY_ORDER[b]]}`,
    )
    .join(", ");
}

export const is247 = (entries: Hours[]) => {
  const all = new Set<string>();
  let allFull = true;
  for (const e of entries) {
    for (const d of e.days) all.add(d);
    if (!(e.open === "00:00" && e.close === "24:00")) allFull = false;
  }
  return allFull && all.size === 7;
};

export const detailHours = (entries: Hours[]) =>
  entries.map((e) => ({ dayRange: groupDays(e.days), time: fmtRange(e.open, e.close) + (e.note ? ` (${e.note})` : "") }));

export function closedDays(entries: Hours[]): string | null {
  const covered = new Set<string>();
  for (const e of entries) for (const d of e.days) covered.add(d);
  const off = DAY_ORDER.filter((d) => !covered.has(d));
  return off.length ? groupDays(off as unknown as string[]) : null;
}
