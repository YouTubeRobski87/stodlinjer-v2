// Opening-hours formatting + "open now" status for support lines, evaluated in
// Europe/Stockholm. Pure and deterministic: every status function takes the
// instant to evaluate as an argument, so it can be tested on fixed dates and
// run in the browser. Never call it at build time to produce a status — the
// pages are prerendered, and a status computed then would be wrong for every
// visitor but the one who happened to arrive at that minute.

export type Hours = {
  days: string[];
  open: string;
  close: string;
  /** Season the entry applies in, "MM-DD" inclusive; from > to wraps the year. */
  validFrom?: string;
  validTo?: string;
  /** What the source says about röda dagar. Absent = the source is silent. */
  holidays?: "open" | "closed";
};
/** The channels where someone answers live; mail and forms are always "open". */
export const LIVE_CHANNELS = ["phone", "chat", "sms"] as const;
export type StatusTone = "open" | "soon" | "closed" | "unsure";
export type LiveStatus = { tone: StatusTone; label: string };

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
const MONTH_LABEL = [
  "jan", "feb", "mars", "apr", "maj", "juni", "juli", "aug", "sep", "okt", "nov", "dec",
];

const fmtTime = (t: string) =>
  t === "24:00" ? "24" : t.endsWith(":00") ? t.slice(0, 2) : t;
const fmtRange = (open: string, close: string) =>
  open === "00:00" && close === "24:00"
    ? "Dygnet runt"
    : `${fmtTime(open)}–${fmtTime(close)}`;

const fmtMonthDay = (md: string) => {
  const [m, d] = md.split("-").map(Number);
  return `${d} ${MONTH_LABEL[m - 1]}`;
};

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

// A season or a holiday rule changes what a row means, so it travels with the
// row's text — also into the Stödkompassen cards, which render these rows.
const qualifier = (e: Hours) => {
  const parts: string[] = [];
  if (e.validFrom && e.validTo) {
    parts.push(`${fmtMonthDay(e.validFrom)}–${fmtMonthDay(e.validTo)}`);
  }
  if (e.holidays === "closed") parts.push("ej helgdagar");
  if (e.holidays === "open") parts.push("även helgdagar");
  return parts.length ? ` (${parts.join(", ")})` : "";
};

export const detailHours = (entries: Hours[]) =>
  entries.map((e) => ({
    dayRange: groupDays(e.days) + qualifier(e),
    time: fmtRange(e.open, e.close),
  }));

export function closedDays(entries: Hours[]): string | null {
  const covered = new Set<string>();
  for (const e of entries) for (const d of e.days) covered.add(d);
  const off = DAY_ORDER.filter((d) => !covered.has(d));
  return off.length ? groupDays(off as unknown as string[]) : null;
}

// ── Calendar ────────────────────────────────────────────────────────

const TZ = "Europe/Stockholm";

/** Days since 1970-01-01 for a calendar date; weekday is (n + 3) % 7, Mon = 0. */
const dayNumber = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / 86_400_000;
const weekdayOf = (n: number) => (((n + 3) % 7) + 7) % 7;
const monthDayOf = (n: number) => {
  const dt = new Date(n * 86_400_000);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
};

function easterDay(y: number): number {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return dayNumber(y, month, day);
}

/** The first Saturday on or after the given date. */
const saturdayFrom = (y: number, m: number, d: number) => {
  const n = dayNumber(y, m, d);
  return n + ((5 - weekdayOf(n) + 7) % 7);
};

export type HolidayKind = "red" | "eve";
const holidayCache = new Map<number, Map<number, HolidayKind>>();

/**
 * Swedish public holidays (röda dagar) plus the days that are treated as
 * holidays in practice without being one (påsk-, midsommar-, jul- and
 * nyårsafton). Sundays are not listed: the weekday already says Sunday.
 */
function holidaysOf(y: number): Map<number, HolidayKind> {
  const hit = holidayCache.get(y);
  if (hit) return hit;
  const map = new Map<number, HolidayKind>();
  const red = (n: number) => map.set(n, "red");
  const eve = (n: number) => map.set(n, "eve");
  const easter = easterDay(y);
  const midsummer = saturdayFrom(y, 6, 20);

  red(dayNumber(y, 1, 1)); // Nyårsdagen
  red(dayNumber(y, 1, 6)); // Trettondedag jul
  red(easter - 2); // Långfredagen
  red(easter); // Påskdagen
  red(easter + 1); // Annandag påsk
  red(dayNumber(y, 5, 1)); // Första maj
  red(easter + 39); // Kristi himmelsfärdsdag
  red(easter + 49); // Pingstdagen
  red(dayNumber(y, 6, 6)); // Nationaldagen
  red(midsummer); // Midsommardagen
  red(saturdayFrom(y, 10, 31)); // Alla helgons dag
  red(dayNumber(y, 12, 25)); // Juldagen
  red(dayNumber(y, 12, 26)); // Annandag jul
  eve(easter - 1); // Påskafton
  eve(easter + 48); // Pingstafton
  eve(midsummer - 1); // Midsommarafton
  eve(dayNumber(y, 12, 24)); // Julafton
  eve(dayNumber(y, 12, 31)); // Nyårsafton
  holidayCache.set(y, map);
  return map;
}

export const holidayKindOn = (n: number): HolidayKind | null =>
  holidaysOf(monthDayOf(n).y).get(n) ?? null;

const inSeason = (e: Hours, n: number) => {
  if (!e.validFrom || !e.validTo) return true;
  const { m, d } = monthDayOf(n);
  const md = `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return e.validFrom <= e.validTo
    ? md >= e.validFrom && md <= e.validTo
    : md >= e.validFrom || md <= e.validTo;
};

// ── Status ──────────────────────────────────────────────────────────

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const clock = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

type Interval = {
  start: number;
  end: number;
  /** Holiday rule unknown for this day: the interval might not hold. */
  unsure: boolean;
  /** Tail of a pass that began the evening before — not an opening. */
  spill: boolean;
};

/** Intervals during which the entries claim to be open on one calendar day. */
function intervalsOn(entries: Hours[], n: number): Interval[] {
  const out: Interval[] = [];
  const kind = holidayKindOn(n);
  const prev = n - 1;
  const prevKind = holidayKindOn(prev);

  const applies = (e: Hours, day: number, dayKind: HolidayKind | null) => {
    if (!e.days.includes(DAY_ORDER[weekdayOf(day)]) || !inSeason(e, day)) return null;
    if (dayKind === "red") {
      if (e.holidays === "closed") return null;
      return { unsure: e.holidays !== "open" };
    }
    if (dayKind === "eve") return { unsure: e.holidays !== "open" };
    return { unsure: false };
  };

  for (const e of entries) {
    const open = toMin(e.open);
    const close = toMin(e.close);
    const crosses = close <= open;

    const today = applies(e, n, kind);
    if (today) {
      out.push({
        start: open,
        end: crosses ? 1440 : close,
        unsure: today.unsure,
        spill: false,
      });
    }
    // A pass that crossed midnight continues into this day.
    if (crosses) {
      const yesterday = applies(e, prev, prevKind);
      if (yesterday) {
        out.push({ start: 0, end: close, unsure: yesterday.unsure, spill: true });
      }
    }
  }
  return out;
}

function stockholmNow(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? "0", 10);
  return {
    n: dayNumber(get("year"), get("month"), get("day")),
    minute: (get("hour") % 24) * 60 + get("minute"),
  };
}

const UNSURE_NOW = "Helgdag – kontrollera tider";

/**
 * Status of a set of opening hours at one instant. null = no hours to judge by.
 *
 *  - open:   inside a pass the source gives for today.
 *  - soon:   closed now, opens later today.
 *  - closed: closed now, next opening on a later day.
 *  - unsure: a röda dag or an eve where the source says nothing about
 *            holidays — better to say so than to show a confident wrong answer.
 */
export function statusAt(entries: Hours[], now: Date): LiveStatus | null {
  if (!entries.length) return null;
  if (is247(entries)) return { tone: "open", label: "Dygnet runt" };

  const { n: today, minute } = stockholmNow(now);

  const current = intervalsOn(entries, today).filter(
    (iv) => minute >= iv.start && minute < iv.end,
  );
  if (current.some((iv) => !iv.unsure)) return { tone: "open", label: "Öppet nu" };
  if (current.length) return { tone: "unsure", label: UNSURE_NOW };

  // Closed now: the next real opening within the coming fortnight (long enough
  // to cross a season gap).
  for (let ahead = 0; ahead < 14; ahead++) {
    const day = today + ahead;
    const next = intervalsOn(entries, day)
      .filter((iv) => !iv.spill && (ahead > 0 || iv.start > minute))
      .sort((a, b) => a.start - b.start)[0];
    if (!next) continue;

    const when =
      ahead === 0
        ? clock(next.start)
        : `${DAY_LABEL[DAY_ORDER[weekdayOf(day)]].toLowerCase()} ${clock(next.start)}`;
    if (next.unsure) {
      return { tone: "unsure", label: `Öppnar ${when}? Helgdag – kontrollera` };
    }
    return { tone: ahead === 0 ? "soon" : "closed", label: `Öppnar ${when}` };
  }
  return { tone: "closed", label: "Stängt" };
}

/** Open at this instant with no caveat — what the "Öppet nu" filter keeps. */
export const isOpenAt = (entries: Hours[], now: Date) =>
  statusAt(entries, now)?.tone === "open";
