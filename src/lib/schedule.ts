// Civil dates and wall-clock intervals in Sweden. No server-local timezone,
// guessed holiday closures, provider calls or build-time "open now" values.
export type Hours = { days: string[]; open: string; close: string; timezone?: string; note?: string };
export type Evidence = { sourceUrl: string; verifiedAt: string };
export type Schedule = {
  evidence?: Evidence;
  kind?: "staffed" | "message";
  uncertainty?: string;
  yearRound?: Evidence;
  holidays?: { hours: Hours[]; evidence: Evidence };
  seasons?: { from: string; through: string; hours: Hours[]; evidence: Evidence; note: string }[];
  exceptions?: { from: string; through: string; hours: Hours[] | null; evidence: Evidence; note: string }[];
  lastAdmission?: string;
};
export type LiveStatus = { tone: "open" | "soon" | "closed" | "unknown"; label: string };
export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export const UNKNOWN_HOLIDAYS = "Avvikande tider ej verifierade";

const formatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
export function swedishClock(now: Date) {
  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find(p => p.type === type)!.value;
  return { date: `${get("year")}-${get("month")}-${get("day")}`, minute: Number(get("hour")) * 60 + Number(get("minute")) };
}
const civil = (date: string) => new Date(`${date}T12:00:00Z`);
export function shiftDate(date: string, days: number) {
  const d = civil(date); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10);
}
const weekday = (date: string) => DAYS[(civil(date).getUTCDay() + 6) % 7];
const minute = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
function easter(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  return `${year}-${String(month).padStart(2, "0")}-${String((h + l - 7 * m + 114) % 31 + 1).padStart(2, "0")}`;
}
/** Named public holidays, whatever weekday they fall on. Plain Sundays are not included. */
function isNamedHoliday(date: string): boolean {
  const year = Number(date.slice(0, 4)), md = date.slice(5);
  if (["01-01", "01-06", "05-01", "06-06", "12-25", "12-26"].includes(md)) return true;
  const sunday = easter(year);
  if ([-2, 0, 1, 39, 49].some(n => shiftDate(sunday, n) === date)) return true;
  if (weekday(date) === "sat" && ((md >= "06-20" && md <= "06-26") || (md >= "10-31" && md <= "11-06"))) return true;
  return false;
}
export const isSwedishHoliday = (date: string): boolean => isNamedHoliday(date) || weekday(date) === "sun";
// Extra caution around holidays is uncertainty, never an invented closure.
export function needsHolidayVerification(date: string): boolean {
  const md = date.slice(5);
  const eve = [-1, 48].some(n => shiftDate(easter(Number(date.slice(0, 4))), n) === date); // påsk- och pingstafton
  return isNamedHoliday(date) || eve || md >= "12-23" || md <= "01-06" ||
    (weekday(date) === "fri" && md >= "06-19" && md <= "06-25") || md === "04-30";
}
function inSeason(md: string, from: string, through: string) {
  return from <= through ? md >= from && md <= through : md >= from || md <= through;
}
export function hoursForDate(entries: Hours[], schedule: Schedule | undefined, date: string): { hours: Hours[] | null; override: boolean } {
  if (schedule?.uncertainty) return { hours: null, override: true };
  const exceptions = schedule?.exceptions?.filter(p => date >= p.from && date <= p.through) ?? [];
  if (exceptions.length > 1) return { hours: null, override: true };
  if (exceptions.length) return { hours: exceptions[0].hours, override: true };
  if (isSwedishHoliday(date) && schedule?.holidays) return { hours: schedule.holidays.hours, override: true };
  if (needsHolidayVerification(date) && !schedule?.yearRound) return { hours: null, override: false };
  const seasons = schedule?.seasons?.filter(p => inSeason(date.slice(5), p.from, p.through)) ?? [];
  if (seasons.length > 1) return { hours: null, override: true };
  return { hours: seasons[0]?.hours ?? entries, override: seasons.length > 0 };
}
function intervals(entries: Hours[], date: string) {
  return entries.filter(e => e.days.includes(weekday(date))).map(e => ({
    open: minute(e.open), close: minute(e.close) <= minute(e.open) ? minute(e.close) + 1440 : minute(e.close),
  }));
}
export function scheduleStatus(entries: Hours[], schedule?: Schedule, now = new Date()): LiveStatus {
  const { date, minute: current } = swedishClock(now);
  if (schedule?.uncertainty) return { tone: "unknown", label: "Tiderna behöver bekräftas" };
  if (schedule?.kind === "message") return { tone: "unknown", label: "Meddelande – svar ges senare" };
  const today = hoursForDate(entries, schedule, date);
  if (today.hours === null) return { tone: "unknown", label: UNKNOWN_HOLIDAYS };
  if (!entries.length && !today.override) return { tone: "unknown", label: "Öppettider saknas" };
  if ([...entries, ...today.hours].some(e => e.timezone && e.timezone !== "Europe/Stockholm")) {
    return { tone: "unknown", label: "Tidszon behöver bekräftas" };
  }
  const ivals = intervals(today.hours, date);
  // An explicit calendar-day closure also cancels spillover from yesterday.
  const datedOverride = schedule?.exceptions?.some(p => date >= p.from && date <= p.through);
  if (!datedOverride && !(today.override && today.hours.length === 0)) {
    const previousDate = shiftDate(date, -1), previous = hoursForDate(entries, schedule, previousDate);
    if (previous.hours) for (const p of intervals(previous.hours, previousDate)) {
      if (p.close > 1440) ivals.push({ open: 0, close: p.close - 1440 });
    }
  }
  if (ivals.some(i => current >= i.open && current < i.close)) {
    if (schedule?.lastAdmission && current >= minute(schedule.lastAdmission)) return { tone: "closed", label: "Stängt för nya samtal" };
    return { tone: "open", label: "Öppet enligt schema" };
  }
  const next = ivals.filter(i => i.open > current).sort((a, b) => a.open - b.open)[0];
  if (next) return { tone: "soon", label: `Öppnar ${String(Math.floor(next.open / 60)).padStart(2, "0")}:${String(next.open % 60).padStart(2, "0")} enligt schema` };
  return { tone: "closed", label: "Stängt enligt schema" };
}
/**
 * "Öppnar fre 10:00" when the next opening is on a later day. Null when it is
 * open, opens later today (the status already says so) or cannot be known: a day
 * without verified hours on the way ends the search instead of being skipped.
 */
export function nextOpening(entries: Hours[], schedule?: Schedule, now = new Date()): string | null {
  if (scheduleStatus(entries, schedule, now).tone !== "closed") return null;
  const labels: Record<string, string> = { mon: "mån", tue: "tis", wed: "ons", thu: "tors", fri: "fre", sat: "lör", sun: "sön" };
  const { date } = swedishClock(now);
  for (let ahead = 1; ahead <= 14; ahead++) {
    const day = shiftDate(date, ahead), { hours } = hoursForDate(entries, schedule, day);
    if (hours === null) return null;
    const first = intervals(hours, day).sort((a, b) => a.open - b.open)[0];
    if (!first) continue;
    const time = `${String(Math.floor(first.open / 60)).padStart(2, "0")}:${String(first.open % 60).padStart(2, "0")}`;
    // A bare weekday would be read as the coming one.
    return `Öppnar ${labels[weekday(day)]}${ahead > 6 ? ` ${Number(day.slice(8))}/${Number(day.slice(5, 7))}` : ""} ${time} enligt schema`;
  }
  return null;
}
export function isMessageChannel(channel: string, schedule?: Schedule) {
  return channel === "email" || channel === "web" || schedule?.kind === "message";
}
function describeHours(hours: Hours[] | null): string {
  if (hours === null) return "Tiderna är inte verifierade";
  if (!hours.length) return "Stängt";
  const labels: Record<string, string> = { mon: "mån", tue: "tis", wed: "ons", thu: "tors", fri: "fre", sat: "lör", sun: "sön" };
  return hours.map(h => `${h.days.map(d => labels[d] ?? d).join(", ")} ${h.open}–${h.close}`).join("; ");
}
export function scheduleNotes(schedule?: Schedule): string[] {
  if (!schedule) return [];
  return [
    ...(schedule.uncertainty ? [schedule.uncertainty] : []),
    ...(schedule.seasons ?? []).map(s => `${s.from}–${s.through}: ${s.note}. Ersätter ordinarie tider: ${describeHours(s.hours)}`),
    ...(schedule.exceptions ?? []).map(s => `${s.from}–${s.through}: ${s.note} ${describeHours(s.hours)}`),
    ...(schedule.holidays ? [`Röda dagar: ${describeHours(schedule.holidays.hours)}`] : []),
    ...(schedule.lastAdmission ? [`Stängt för nya samtal från ${schedule.lastAdmission}.`] : []),
  ];
}
