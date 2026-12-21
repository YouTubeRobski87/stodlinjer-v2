// Title + description for a support line's own page, built only from verified
// record fields. A property that is unknown, or that does not hold for every
// contact path the text names, is left out: silence is the safe default.
//
// Pure and framework-free so the rules can be tested without a build.

import { is247, type Hours } from "./hours.ts";

export type ChatStaffing = "human" | "automated" | "mixed" | "unknown" | "none";

export interface MetaContact {
  channel: "phone" | "chat" | "sms" | "email" | "web";
  value?: string;
  url?: string;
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

/** Channel value wins over the line value; absent means the line value applies. */
const effective = (line: MetaLine, c: MetaContact, key: "anonymous" | "free") => c[key] ?? line.accessibility[key];

/** True only if the property holds for every live path the text mentions. */
const holdsForAll = (line: MetaLine, key: "anonymous" | "free") => {
  const paths = live(line);
  return paths.length > 0 && paths.every((c) => effective(line, c, key) === true);
};

const join = (a: string[]) => (a.length <= 1 ? a.join("") : `${a.slice(0, -1).join(", ")} och ${a[a.length - 1]}`);
const sentence = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

export function lineTitle(line: MetaLine): string {
  const phone = line.contactMethods.find((c) => c.channel === "phone" && c.value);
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
  const mentions = (re: RegExp) => re.test(base);
  const phone = line.contactMethods.find((c) => c.channel === "phone" && c.value);

  // Each fragment, in the order it is dropped last-first when too long.
  const extra: string[] = [];
  if (phone) {
    const around = phone.openingHours && phone.openingHours.length > 0 && is247(phone.openingHours);
    extra.push(around && !mentions(/dygnet[- ]runt/i) ? `Ring ${phone.value} dygnet runt.` : `Ring ${phone.value}.`);
  }
  const chats = line.contactMethods.filter((c) => c.channel === "chat" && reachable(c));
  if (chats.length > 0 && chatStaffing(line) === "human") extra.push("Chatten bemannas av människor.");
  const flags = [
    holdsForAll(line, "anonymous") && !mentions(/anonym/i) && "anonymt",
    holdsForAll(line, "free") && !mentions(/kostnadsfri|gratis/i) && "kostnadsfritt",
  ].filter(Boolean) as string[];
  if (flags.length) extra.push(`${flags.join(" och ").replace(/^./, (c) => c.toUpperCase())}.`);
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
