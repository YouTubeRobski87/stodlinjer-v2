// Title + description for a support line's own page, built only from verified
// record fields. A property that is unknown, or that does not hold for every
// contact path the text names, is left out: silence is the safe default.
//
// Pure and framework-free so the rules can be tested without a build.

import { is247, type Hours } from "./hours.ts";
import type { Schedule } from "./schedule.ts";

export type ChatStaffing = "human" | "automated" | "mixed" | "unknown" | "none";

export interface MetaContact {
  channel: "phone" | "chat" | "sms" | "email" | "web";
  label?: string;
  note?: string;
  value?: string;
  url?: string;
  schedule?: Schedule;
  openingHours?: Hours[];
  anonymous?: boolean;
  free?: boolean;
  staffing?: { value: "human" | "automated" | "mixed" | "unknown"; sourceUrl?: string; verifiedAt?: string };
}

export interface MetaLine {
  name: string;
  shortDescription: string;
  accessibility: { anonymous: boolean; free: boolean; languages: string[] };
  contactMethods: MetaContact[];
}

export const TITLE_BRAND = "Stödlinjer.se";
export const TITLE_SOFT_LIMIT = 65;
export const DESC_SOFT_LIMIT = 160;

const LIVE = ["phone", "chat", "sms"] as const;
const reachable = (c: MetaContact) => Boolean(c.value || c.url);
const live = (l: MetaLine) => l.contactMethods.filter((c) => (LIVE as readonly string[]).includes(c.channel) && reachable(c));

/** A staffing claim counts only when it carries its source and date. */
const verifiedStaffing = (c: MetaContact) =>
  c.staffing && c.staffing.value !== "unknown" && c.staffing.sourceUrl && c.staffing.verifiedAt ? c.staffing.value : "unknown";

export function chatStaffing(line: MetaLine): ChatStaffing {
  const chats = line.contactMethods.filter((c) => c.channel === "chat" && reachable(c));
  if (chats.length === 0) return "none";
  const kinds = new Set(chats.map(verifiedStaffing));
  if (kinds.has("unknown")) return "unknown";
  if (kinds.size === 1) return [...kinds][0] as ChatStaffing;
  return "mixed";
}

/**
 * A number is quoted only when the record presents it as a plain phone line.
 * A note or a special label means routing ("ring 112 och be att få …"), a limit
 * or a narrower audience that a one-line description would silently drop.
 */
const plainPhone = (line: MetaLine) =>
  line.contactMethods.find(
    (c) => c.channel === "phone" && c.value && !c.note && (/^telefon(jour)?$/i.test(c.label ?? "") || c.label === line.name),
  );

/** "Dygnet runt" only when the schedule is verified to hold all year, holidays included. */
const verifiedAllDay = (c: MetaContact) => {
  const s = c.schedule;
  return Boolean(
    s?.yearRound && !s.uncertainty && !s.holidays && !s.seasons?.length && !s.exceptions?.length &&
      c.openingHours && c.openingHours.length > 0 && is247(c.openingHours),
  );
};

/**
 * Anonymity and cost are stated per contact method, and only where the record
 * says so for that method. The line-wide flags are never repeated here.
 */
const CHANNEL_NAME = { phone: "Telefonen", chat: "Chatten", sms: "Sms" } as const;
const channelClaims = (line: MetaLine) =>
  LIVE.flatMap((channel) => {
    const methods = live(line).filter((c) => c.channel === channel);
    const all = (key: "anonymous" | "free") => methods.length > 0 && methods.every((c) => c[key] === true);
    const words = [all("anonymous") && "anonym", all("free") && "kostnadsfri"].filter(Boolean) as string[];
    return words.length ? [`${CHANNEL_NAME[channel]} är ${words.join(" och ")}.`] : [];
  });

const join = (a: string[]) => (a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} och ${a[a.length - 1]}`);
const sentence = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

export function lineTitle(line: MetaLine): string {
  const phone = plainPhone(line);
  const hasHours = live(line).some((c) => (c.openingHours ?? []).length > 0);
  const has = (ch: string) => line.contactMethods.some((c) => c.channel === ch && reachable(c));
  const parts = [hasHours && "öppettider", has("chat") && "chatt", has("sms") && "sms"].filter(Boolean) as string[];
  const build = (withNumber: boolean, withParts: boolean) =>
    `${line.name}${withNumber && phone ? ` ${phone.value}` : ""}${withParts && parts.length ? ` – ${join(parts)}` : ""} | ${TITLE_BRAND}`;
  for (const [n, p] of [[true, true], [false, true], [false, false]] as const) {
    const t = build(n, p);
    if (t.length <= TITLE_SOFT_LIMIT) return t;
  }
  return build(false, false);
}

export function lineDescription(line: MetaLine): string {
  const base = sentence(line.shortDescription);
  const phone = plainPhone(line);

  // Each fragment, in the order it is dropped last-first when too long.
  const extra: string[] = [];
  if (phone) {
    const around = verifiedAllDay(phone) && !/dygnet[- ]runt/i.test(base);
    extra.push(around ? `Ring ${phone.value} dygnet runt.` : `Ring ${phone.value}.`);
  }
  const chats = line.contactMethods.filter((c) => c.channel === "chat" && reachable(c));
  if (chats.length > 0 && chatStaffing(line) === "human") extra.push("Chatten bemannas av människor.");
  extra.push(...channelClaims(line));
  const langs = line.accessibility.languages.filter((l) => !["svenska", "tolk", "flera språk"].includes(l));
  if (langs.length) extra.push(`Även på ${join(langs)}.`);

  const parts = [base, ...extra];
  let out = parts.join(" ");
  while (out.length > DESC_SOFT_LIMIT && parts.length > 2) {
    parts.pop();
    out = parts.join(" ");
  }
  return out;
}

export const lineMeta = (line: MetaLine) => ({ title: lineTitle(line), description: lineDescription(line) });

/**
 * The catalogue's own classification: a record is a support line unless it says
 * `metadata.supportLine: false` (authorities, knowledge organisations, public
 * services). Counts come from the records, never from a typed number.
 */
export const isSupportLine = (r: { metadata?: { supportLine?: boolean } }) => r.metadata?.supportLine !== false;

export function catalogueCounts(records: { metadata?: { supportLine?: boolean } }[]) {
  const supportLines = records.filter(isSupportLine).length;
  return { supportLines, otherResources: records.length - supportLines };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Visible label, e.g. "42 stödlinjer och 10 andra stödresurser". */
export function countsLabel({ supportLines, otherResources }: { supportLines: number; otherResources: number }): string {
  const lines = plural(supportLines, "stödlinje", "stödlinjer");
  return otherResources > 0 ? `${lines} och ${plural(otherResources, "annan stödresurs", "andra stödresurser")}` : lines;
}

/**
 * Start page description. "Stödlinje" is reserved for records the catalogue
 * classes as lines; authorities and knowledge organisations are "andra
 * stödresurser".
 */
export function homeDescription(counts: { supportLines: number; otherResources: number }): string {
  return `${countsLabel(counts)} samlade på ett ställe: telefon, chatt och öppettider. Välj kategori eller sök efter det du behöver. Vid akut fara ring 112.`;
}
