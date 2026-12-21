// Tests for opening-hours status: öppet nu, nattpass, överlapp, säsonger,
// röda dagar and tidszon. Deterministic — every case names its own instant, and
// nothing here reads the clock or the network.
//
// Run:  npm run test   (node --experimental-strip-types, no runner)

import { readdirSync, readFileSync } from "node:fs";
import {
  detailHours,
  holidayKindOn,
  isOpenAt,
  statusAt,
  type Hours,
} from "./hours.ts";

let pass = 0;
const failures: string[] = [];
function check(name: string, condition: boolean, detail = ""): void {
  if (condition) pass++;
  else failures.push(`  ✗ ${name}${detail ? `\n      ${detail}` : ""}`);
}
function eq<T>(name: string, actual: T, expected: T): void {
  check(name, Object.is(actual, expected), `förväntade: ${String(expected)}\n      fick:        ${String(actual)}`);
}

// Winter (CET) is +01:00 and summer (CEST) is +02:00 in Europe/Stockholm.
const at = (iso: string) => new Date(iso);
const tone = (e: Hours[], iso: string) => statusAt(e, at(iso))?.tone;
const label = (e: Hours[], iso: string) => statusAt(e, at(iso))?.label;
const dayN = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / 86_400_000;

const WEEKDAYS: Hours[] = [{ days: ["mon", "tue", "wed", "thu", "fri"], open: "09:00", close: "16:00" }];

// ── Ordinary hours ──────────────────────────────────────────────────────────
// 2026-12-16 is a Wednesday, 2026-12-18 a Friday.
eq("weekday: inside hours is open", tone(WEEKDAYS, "2026-12-16T10:00:00+01:00"), "open");
eq("weekday: open label", label(WEEKDAYS, "2026-12-16T10:00:00+01:00"), "Öppet nu");
eq("weekday: opening minute is open", tone(WEEKDAYS, "2026-12-16T09:00:00+01:00"), "open");
eq("weekday: closing minute is closed (end exclusive)", tone(WEEKDAYS, "2026-12-16T16:00:00+01:00"), "closed");
eq("weekday: before opening is 'soon'", tone(WEEKDAYS, "2026-12-16T08:00:00+01:00"), "soon");
eq("weekday: soon label", label(WEEKDAYS, "2026-12-16T08:00:00+01:00"), "Öppnar 09:00");
eq("weekday: after closing names next day", label(WEEKDAYS, "2026-12-16T17:00:00+01:00"), "Öppnar tor 09:00");
eq("weekday: Friday evening points at Monday", label(WEEKDAYS, "2026-12-18T17:00:00+01:00"), "Öppnar mån 09:00");
eq("no hours gives no status", statusAt([], at("2026-12-16T10:00:00+01:00")), null);

// ── Midnatt ─────────────────────────────────────────────────────────────────
const NIGHT: Hours[] = [{ days: ["fri"], open: "20:00", close: "02:00" }];
// November has no holidays, so "next Friday" is an ordinary one. 2026-11-06 is a Friday.
eq("night: Friday 21:00 is open", tone(NIGHT, "2026-11-06T21:00:00+01:00"), "open");
eq("night: Saturday 01:00 is still open", tone(NIGHT, "2026-11-07T01:00:00+01:00"), "open");
eq("night: Saturday 01:59 is open", tone(NIGHT, "2026-11-07T01:59:00+01:00"), "open");
eq("night: Saturday 02:00 is closed", tone(NIGHT, "2026-11-07T02:00:00+01:00"), "closed");
eq("night: Friday 01:00 is 'soon' (no Thursday pass, opens 20:00)", label(NIGHT, "2026-11-06T01:00:00+01:00"), "Öppnar 20:00");
eq("night: closed label points at Friday, not at the spill", label(NIGHT, "2026-11-07T03:00:00+01:00"), "Öppnar fre 20:00");

const SATURDAY_FULL: Hours[] = [{ days: ["sat"], open: "00:00", close: "24:00" }];
eq("24:00: Saturday 23:59 is open", tone(SATURDAY_FULL, "2026-11-07T23:59:00+01:00"), "open");
eq("24:00: Sunday 00:00 is closed", tone(SATURDAY_FULL, "2026-11-08T00:00:00+01:00"), "closed");

const ALWAYS: Hours[] = (["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).map((d) => ({
  days: [d],
  open: "00:00",
  close: "24:00",
}));
eq("round the clock: open", label(ALWAYS, "2026-12-16T03:00:00+01:00"), "Dygnet runt");
eq("round the clock: open on a red day", tone(ALWAYS, "2026-12-25T03:00:00+01:00"), "open");

// ── Överlappande pass ───────────────────────────────────────────────────────
const OVERLAP: Hours[] = [
  { days: ["wed"], open: "09:00", close: "12:00" },
  { days: ["wed"], open: "11:00", close: "15:00" },
];
eq("overlap: first pass only", tone(OVERLAP, "2026-12-16T09:30:00+01:00"), "open");
eq("overlap: both passes", tone(OVERLAP, "2026-12-16T11:30:00+01:00"), "open");
eq("overlap: second pass only", tone(OVERLAP, "2026-12-16T14:30:00+01:00"), "open");
eq("overlap: after both", tone(OVERLAP, "2026-12-16T15:00:00+01:00"), "closed");
const SPLIT: Hours[] = [
  { days: ["wed"], open: "09:00", close: "11:00" },
  { days: ["wed"], open: "13:00", close: "15:00" },
];
eq("split day: lunch gap is 'soon'", label(SPLIT, "2026-12-16T12:00:00+01:00"), "Öppnar 13:00");

// ── Tidszon och sommartid ───────────────────────────────────────────────────
const EVENING: Hours[] = [{ days: ["wed"], open: "18:00", close: "21:00" }];
eq("tz: 16:30Z in summer is 18:30 local, open", tone(EVENING, "2026-07-01T16:30:00Z"), "open");
eq("tz: 16:30Z in winter is 17:30 local, closed", tone(EVENING, "2026-12-16T16:30:00Z"), "soon");
eq("tz: 17:30Z in winter is 18:30 local, open", tone(EVENING, "2026-12-16T17:30:00Z"), "open");
const SUNDAY_NIGHT: Hours[] = [{ days: ["sun"], open: "00:00", close: "02:00" }];
eq("dst: 00:30Z is 01:30 CET, before the shift, open", tone(SUNDAY_NIGHT, "2026-03-29T00:30:00Z"), "open");
const SUNDAY_LATE: Hours[] = [{ days: ["sun"], open: "03:00", close: "03:45" }];
eq("dst: 01:30Z is 03:30 CEST after the shift, open (a +01:00 clock would say 02:30)", tone(SUNDAY_LATE, "2026-03-29T01:30:00Z"), "open");
eq("dst: 00:30Z is 01:30 CET, so a 03:00 pass is still ahead", tone(SUNDAY_LATE, "2026-03-29T00:30:00Z"), "soon");

// ── Röda dagar ──────────────────────────────────────────────────────────────
const red = (y: number, m: number, d: number) => holidayKindOn(dayN(y, m, d));
eq("holiday: Easter 2026 (5 Apr)", red(2026, 4, 5), "red");
eq("holiday: Långfredag 2026", red(2026, 4, 3), "red");
eq("holiday: Annandag påsk 2026", red(2026, 4, 6), "red");
eq("holiday: Påskafton 2026 is an eve", red(2026, 4, 4), "eve");
eq("holiday: Kristi himmelsfärd 2026", red(2026, 5, 14), "red");
eq("holiday: Pingstdagen 2026", red(2026, 5, 24), "red");
eq("holiday: Nationaldagen", red(2026, 6, 6), "red");
eq("holiday: Midsommarafton 2026 is an eve", red(2026, 6, 19), "eve");
eq("holiday: Midsommardagen 2026", red(2026, 6, 20), "red");
eq("holiday: Alla helgons dag 2026", red(2026, 10, 31), "red");
eq("holiday: Julafton is an eve", red(2026, 12, 24), "eve");
eq("holiday: Juldagen", red(2026, 12, 25), "red");
eq("holiday: Annandag jul", red(2026, 12, 26), "red");
eq("holiday: Nyårsafton is an eve", red(2026, 12, 31), "eve");
eq("holiday: Easter 2027 (28 Mar)", red(2027, 3, 28), "red");
eq("holiday: Easter 2025 (20 Apr)", red(2025, 4, 20), "red");
eq("holiday: an ordinary Wednesday is none", red(2026, 12, 16), null);

// 2026-12-25 is a Friday: a weekday that is a röd dag.
const CLOSED_ON_HOLIDAYS: Hours[] = [{ ...WEEKDAYS[0], holidays: "closed" }];
const OPEN_ON_HOLIDAYS: Hours[] = [{ ...WEEKDAYS[0], holidays: "open" }];
eq("holiday: silent source gives 'unsure', not 'open'", tone(WEEKDAYS, "2026-12-25T10:00:00+01:00"), "unsure");
eq("holiday: unsure label", label(WEEKDAYS, "2026-12-25T10:00:00+01:00"), "Helgdag – kontrollera tider");
eq("holiday: source says closed → closed", tone(CLOSED_ON_HOLIDAYS, "2026-12-25T10:00:00+01:00"), "closed");
eq("holiday: closed points at the next real weekday", label(CLOSED_ON_HOLIDAYS, "2026-12-25T10:00:00+01:00"), "Öppnar mån 09:00");
eq("holiday: source says open → open", tone(OPEN_ON_HOLIDAYS, "2026-12-25T10:00:00+01:00"), "open");
eq("holiday: ordinary Friday with a 'closed' rule is open", tone(CLOSED_ON_HOLIDAYS, "2026-12-18T10:00:00+01:00"), "open");
eq("holiday: an eve with a silent source is unsure", tone(WEEKDAYS, "2026-12-24T10:00:00+01:00"), "unsure");
eq("holiday: an eve with 'open' is open", tone(OPEN_ON_HOLIDAYS, "2026-12-24T10:00:00+01:00"), "open");
eq("holiday: outside hours on a red day is still closed", tone(WEEKDAYS, "2026-12-25T20:00:00+01:00"), "closed");
check(
  "holiday: a coming eve taints the next-opening label",
  (label(WEEKDAYS, "2026-12-23T17:00:00+01:00") ?? "").includes("Helgdag"),
  `fick: ${label(WEEKDAYS, "2026-12-23T17:00:00+01:00")}`,
);
eq("holiday: opening on a red day inside a 'closed' rule skips it", label(CLOSED_ON_HOLIDAYS, "2026-12-24T17:00:00+01:00"), "Öppnar mån 09:00");

// ── Säsong: Jourhavande Kompis (källa: rkuf.se, kontrollerad 2026-12-21) ────
const KOMPIS: Hours[] = [
  { days: ["mon", "tue", "wed", "thu", "fri"], open: "18:00", close: "21:00", validFrom: "08-24", validTo: "06-14" },
  { days: ["sat", "sun"], open: "14:00", close: "17:00", validFrom: "08-24", validTo: "06-14" },
  { days: ["tue", "wed", "thu"], open: "18:00", close: "21:00", validFrom: "06-15", validTo: "08-23" },
  { days: ["sun"], open: "14:00", close: "17:00", validFrom: "06-15", validTo: "08-23" },
];
eq("season: Wednesday in summer is open", tone(KOMPIS, "2026-07-01T18:30:00+02:00"), "open");
eq("season: Monday in summer is closed", tone(KOMPIS, "2026-07-06T18:30:00+02:00"), "closed");
eq("season: Monday in summer points at Tuesday", label(KOMPIS, "2026-07-06T18:30:00+02:00"), "Öppnar tis 18:00");
eq("season: Monday outside summer is open", tone(KOMPIS, "2026-09-07T18:30:00+02:00"), "open");
eq("season: Saturday in summer is closed", tone(KOMPIS, "2026-07-04T15:00:00+02:00"), "closed");
eq("season: Saturday outside summer is open", tone(KOMPIS, "2026-09-05T15:00:00+02:00"), "open");
eq("season: 14 June is still ordinary (Sunday)", tone(KOMPIS, "2026-06-14T15:00:00+02:00"), "open");
eq("season: 15 June Monday is already summer", tone(KOMPIS, "2026-06-15T19:00:00+02:00"), "closed");
eq("season: 23 August Sunday is still summer, open", tone(KOMPIS, "2026-08-23T15:00:00+02:00"), "open");
eq("season: 24 August Monday is ordinary again", tone(KOMPIS, "2026-08-24T19:00:00+02:00"), "open");
eq("season: a Friday evening in summer is closed", tone(KOMPIS, "2026-07-03T19:00:00+02:00"), "closed");
const WINTER_ONLY: Hours[] = [{ days: ["wed"], open: "09:00", close: "17:00", validFrom: "11-01", validTo: "02-28" }];
eq("season wrap: December is inside Nov–Feb", tone(WINTER_ONLY, "2026-12-16T10:00:00+01:00"), "open");
eq("season wrap: June is outside Nov–Feb", tone(WINTER_ONLY, "2026-06-17T10:00:00+02:00"), "closed");
eq("isOpenAt agrees with statusAt", isOpenAt(WEEKDAYS, at("2026-12-16T10:00:00+01:00")), true);
eq("isOpenAt is false for 'unsure'", isOpenAt(WEEKDAYS, at("2026-12-25T10:00:00+01:00")), false);

// ── Visningstext bär säsong och helgregel ───────────────────────────────────
const rows = detailHours(KOMPIS).map((r) => `${r.dayRange} ${r.time}`);
eq("display: ordinary weekday row carries its season", rows[0], "Mån–Fre (24 aug–14 juni) 18–21");
eq("display: summer row carries its season", rows[2], "Tis–Tor (15 juni–23 aug) 18–21");
eq("display: closed-on-holidays suffix", detailHours(CLOSED_ON_HOLIDAYS)[0].dayRange, "Mån–Fre (ej helgdagar)");
eq("display: open-on-holidays suffix", detailHours(OPEN_ON_HOLIDAYS)[0].dayRange, "Mån–Fre (även helgdagar)");
eq("display: plain entry is unchanged", detailHours(WEEKDAYS)[0].dayRange, "Mån–Fre");

// ── Hela katalogen: data som motorn kan lita på ─────────────────────────────
const DIR = new URL("../content/support-lines/", import.meta.url);
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;
const MMDD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const windows = (e: Hours): [string, string][] =>
  !e.validFrom || !e.validTo
    ? [["01-01", "12-31"]]
    : e.validFrom <= e.validTo
      ? [[e.validFrom, e.validTo]]
      : [[e.validFrom, "12-31"], ["01-01", e.validTo]];
const seasonsMeet = (a: Hours, b: Hours) =>
  windows(a).some(([a1, a2]) => windows(b).some(([b1, b2]) => a1 <= b2 && b1 <= a2));
// Real wrap-around passes (e.g. 20:00–02:00) are handled by the engine; here we
// only compare same-day passes.
const spans = (e: Hours): [number, number] => [toMin(e.open), toMin(e.close)];

for (const file of readdirSync(DIR).filter((f) => f.endsWith(".json"))) {
  const record = JSON.parse(readFileSync(new URL(file, DIR), "utf8"));
  if (record.status !== "active") continue;
  for (const method of record.contactMethods ?? []) {
    const entries = (method.openingHours ?? []) as (Hours & { timezone?: string })[];
    const where = `${record.slug}/${method.id}`;
    for (const e of entries) {
      check(`data ${where}: timezone is Europe/Stockholm`, (e.timezone ?? "Europe/Stockholm") === "Europe/Stockholm", `fick: ${e.timezone}`);
      check(`data ${where}: times are HH:MM`, HHMM.test(e.open) && HHMM.test(e.close), `${e.open}–${e.close}`);
      check(`data ${where}: season has both ends or neither`, Boolean(e.validFrom) === Boolean(e.validTo));
      if (e.validFrom) check(`data ${where}: season dates are MM-DD`, MMDD.test(e.validFrom) && MMDD.test(e.validTo ?? ""));
    }
    // Two passes that apply on the same weekday in the same season and overlap
    // are either a data error or a season that was never modelled.
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const a = entries[i];
        const b = entries[j];
        if (!seasonsMeet(a, b)) continue;
        if (!a.days.some((d) => b.days.includes(d))) continue;
        const [a1, a2] = spans(a);
        const [b1, b2] = spans(b);
        check(
          `data ${where}: passes ${i} and ${j} do not overlap on a shared weekday`,
          !(a1 < b2 && b1 < a2),
          `${a.days.join(",")} ${a.open}–${a.close}  vs  ${b.days.join(",")} ${b.open}–${b.close}`,
        );
      }
    }
    // The engine must never throw on real data, at any hour of any weekday.
    let threw = "";
    try {
      for (let h = 0; h < 24 * 7; h += 5) statusAt(entries, new Date(Date.UTC(2026, 11, 14, 0, 0) + h * 3_600_000));
    } catch (err) {
      threw = String(err);
    }
    check(`data ${where}: statusAt never throws`, threw === "", threw);
  }
}

// ── Report ──────────────────────────────────────────────────────────────────
console.log(`\nOpening hours: ${pass} passed, ${failures.length} failed (${pass + failures.length} total)\n`);
if (failures.length) {
  console.log(failures.join("\n\n"));
  console.log("");
  process.exit(1);
}
console.log("All opening-hours cases passed.\n");
