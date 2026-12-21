// Tests for the per-line title/description builder, plus a sweep over the real
// catalogue. Run: npm run test  (deterministic, no network)

import { readdirSync, readFileSync } from "node:fs";
import { is247 } from "./hours.ts";
import { catalogueCounts, chatStaffing, countsLabel, homeDescription, lineDescription, lineMeta, lineTitle, type MetaLine } from "./lineMeta.ts";

let pass = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) pass++;
  else failures.push(`  ✗ ${name}${detail ? `\n      ${detail}` : ""}`);
};
const eq = <T>(name: string, a: T, b: T) => check(name, Object.is(a, b), `förväntade: ${String(b)}\n      fick:        ${String(a)}`);

const ALL_DAY = (["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).map((d) => ({ days: [d], open: "00:00", close: "24:00" }));
const base = (over: Partial<MetaLine> = {}): MetaLine => ({
  name: "Testlinjen",
  shortDescription: "Stöd för dig som behöver prata.",
  accessibility: { anonymous: true, free: true, languages: ["svenska"] },
  contactMethods: [{ channel: "phone", value: "020-11 22 33", openingHours: ALL_DAY }],
  ...over,
});

// ── Title ───────────────────────────────────────────────────────────────────
eq("title: number and hours", lineTitle(base()), "Testlinjen 020-11 22 33 – öppettider | Stödlinjer.se");
check("title: chat listed only when a chat exists", !/chatt/.test(lineTitle(base())));
check(
  "title: chat listed when it exists",
  /chatt/.test(lineTitle(base({ contactMethods: [{ channel: "chat", url: "https://x.se/chat", openingHours: ALL_DAY }] }))),
);
check("title: no number without a phone", !/\d{2}/.test(lineTitle(base({ contactMethods: [{ channel: "chat", url: "https://x.se" }] }))));
check(
  "title: a long name drops the number instead of overflowing",
  lineTitle(base({ name: "Organisationen för stöd och rådgivning" })).length <= 65,
);

// ── Description: unverified claims stay out ─────────────────────────────────
eq(
  "desc: phone 24/7, anonymous and free are stated",
  lineDescription(base()),
  "Stöd för dig som behöver prata. Ring 020-11 22 33 dygnet runt. Anonymt och kostnadsfritt.",
);
check("desc: not anonymous → word absent", !/anonym/i.test(lineDescription(base({ accessibility: { anonymous: false, free: true, languages: ["svenska"] } }))));
check("desc: not free → word absent", !/kostnadsfri/i.test(lineDescription(base({ accessibility: { anonymous: true, free: false, languages: ["svenska"] } }))));
check("desc: not 24/7 → no 'dygnet runt'", !/dygnet runt/.test(lineDescription(base({ contactMethods: [{ channel: "phone", value: "020-11 22 33", openingHours: [{ days: ["mon"], open: "08:00", close: "16:00" }] }] }))));
check("desc: no hours → no 'dygnet runt'", !/dygnet runt/.test(lineDescription(base({ contactMethods: [{ channel: "phone", value: "020-11 22 33" }] }))));
check("desc: no live channel → no anonymity claim", !/anonym/i.test(lineDescription(base({ contactMethods: [{ channel: "web", url: "https://x.se" }] }))));
eq("desc: already says anonymous → not repeated", (lineDescription(base({ shortDescription: "Anonym stödchatt för unga." })).match(/nonym/gi) ?? []).length, 1);
eq("desc: Swedish only → no language sentence", /Även på/.test(lineDescription(base())), false);
check("desc: extra languages are named", /Även på engelska och arabiska\./.test(lineDescription(base({ accessibility: { anonymous: true, free: true, languages: ["svenska", "engelska", "tolk", "arabiska"] } }))));

// Per channel: anonymity must hold for every path the text names.
const mixed = base({
  contactMethods: [
    { channel: "phone", value: "020-11 22 33", openingHours: ALL_DAY },
    { channel: "chat", url: "https://x.se/chat", anonymous: false },
  ],
});
check("per channel: a non-anonymous chat blocks the claim", !/anonym/i.test(lineDescription(mixed)));
const overridden = base({
  accessibility: { anonymous: false, free: false, languages: ["svenska"] },
  contactMethods: [{ channel: "phone", value: "020-11 22 33", anonymous: true, free: true }],
});
check("per channel: channel value overrides the line value", /Anonymt och kostnadsfritt\./.test(lineDescription(overridden)));
const phoneOnlyFree = base({ contactMethods: [{ channel: "phone", value: "1", free: true }, { channel: "chat", url: "https://x.se" }], accessibility: { anonymous: true, free: false, languages: ["svenska"] } });
check("per channel: free by phone only is not claimed for the line", !/kostnadsfri/i.test(lineDescription(phoneOnlyFree)));

// ── Chat staffing ───────────────────────────────────────────────────────────
const chatLine = (staffing?: MetaLine["contactMethods"][number]["staffing"]) =>
  base({ contactMethods: [{ channel: "chat", url: "https://x.se/chat", staffing }] });
const verified = (value: "human" | "automated" | "mixed") => ({ value, sourceUrl: "https://x.se/om", verifiedAt: "2026-12-21" });
eq("staffing: no chat", chatStaffing(base()), "none");
eq("staffing: field absent is unknown", chatStaffing(chatLine()), "unknown");
eq("staffing: explicit unknown", chatStaffing(chatLine({ value: "unknown" })), "unknown");
eq("staffing: human without source is unknown", chatStaffing(chatLine({ value: "human" })), "unknown");
eq("staffing: human without date is unknown", chatStaffing(chatLine({ value: "human", sourceUrl: "https://x.se" })), "unknown");
eq("staffing: verified human", chatStaffing(chatLine(verified("human"))), "human");
eq("staffing: verified automated", chatStaffing(chatLine(verified("automated"))), "automated");
eq("staffing: verified mixed", chatStaffing(chatLine(verified("mixed"))), "mixed");
eq("staffing: two chats, human + automated → mixed", chatStaffing(base({ contactMethods: [
  { channel: "chat", url: "https://x.se/a", staffing: verified("human") },
  { channel: "chat", url: "https://x.se/b", staffing: verified("automated") }] })), "mixed");
eq("staffing: two chats, one unknown → unknown", chatStaffing(base({ contactMethods: [
  { channel: "chat", url: "https://x.se/a", staffing: verified("human") },
  { channel: "chat", url: "https://x.se/b" }] })), "unknown");
check("desc: unknown staffing → no human claim", !/människor/.test(lineDescription(chatLine())));
check("desc: automated → no human claim", !/människor/.test(lineDescription(chatLine(verified("automated")))));
check("desc: verified human → claim stated", /Chatten bemannas av människor\./.test(lineDescription(chatLine(verified("human")))));

// ── Changes in the record change the metadata ───────────────────────────────
const before = lineMeta(base());
const changedNumber = lineMeta(base({ contactMethods: [{ channel: "phone", value: "020-99 99 99", openingHours: ALL_DAY }] }));
check("update: a new number reaches title and description", changedNumber.title.includes("020-99 99 99") && changedNumber.description.includes("020-99 99 99") && !changedNumber.title.includes("020-11 22 33"));
check("update: removing the phone removes the number", !/020/.test(lineMeta(base({ contactMethods: [{ channel: "chat", url: "https://x.se" }] })).description));
check("update: metadata differs after a change", before.title !== changedNumber.title);

// ── Length ──────────────────────────────────────────────────────────────────
const longLine = base({ shortDescription: "x".repeat(150), accessibility: { anonymous: true, free: true, languages: ["svenska", "engelska"] } });
check("length: extras are dropped to stay near the limit", lineDescription(longLine).length <= 160 + 25, String(lineDescription(longLine).length));
check("length: the line's own description is never cut", lineDescription(longLine).startsWith("x".repeat(150)));

// ── Home ────────────────────────────────────────────────────────────────────
const fixture = [{}, { metadata: {} }, { metadata: { supportLine: true } }, { metadata: { supportLine: false } }, { metadata: { supportLine: false } }];
eq("home: counts follow metadata.supportLine", JSON.stringify(catalogueCounts(fixture)), '{"supportLines":3,"otherResources":2}');
eq("home: adding a non-line changes only the other count", JSON.stringify(catalogueCounts([...fixture, { metadata: { supportLine: false } }])), '{"supportLines":3,"otherResources":3}');
eq("home: label separates lines from other resources", countsLabel({ supportLines: 42, otherResources: 10 }), "42 stödlinjer och 10 andra stödresurser");
eq("home: singular forms", countsLabel({ supportLines: 1, otherResources: 1 }), "1 stödlinje och 1 annan stödresurs");
eq("home: no other resources → lines only", countsLabel({ supportLines: 5, otherResources: 0 }), "5 stödlinjer");
const home = homeDescription({ supportLines: 42, otherResources: 10 });
check("home: states both counts", home.startsWith("42 stödlinjer och 10 andra stödresurser"));
check("home: no claim that every line is anonymous or free", !/anonym|kostnadsfri|gratis|dygnet/i.test(home));
check("home: names 112", /112/.test(home));

// ── The real catalogue ──────────────────────────────────────────────────────
const DIR = new URL("../content/support-lines/", import.meta.url);
const lines: (MetaLine & { slug: string; status: string; metadata?: { supportLine?: boolean } })[] = readdirSync(DIR)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(new URL(f, DIR), "utf8")))
  .filter((r) => r.status === "active");
check("catalogue: lines loaded", lines.length >= 40, String(lines.length));
const titles = new Map<string, string[]>();
const descs = new Map<string, string[]>();
for (const l of lines) {
  const m = lineMeta(l);
  (titles.get(m.title) ?? titles.set(m.title, []).get(m.title)!).push(l.slug);
  (descs.get(m.description) ?? descs.set(m.description, []).get(m.description)!).push(l.slug);
  check(`catalogue ${l.slug}: title non-empty and branded`, m.title.endsWith("| Stödlinjer.se") && m.title.length > 20);
  check(`catalogue ${l.slug}: every number in the text exists in the record`, (m.description.match(/Ring ([\d –-]+\d)/g) ?? []).every((n) =>
    l.contactMethods.some((c) => c.value && c.value === n.replace("Ring ", ""))), m.description);
  const paths = l.contactMethods.filter((c) => ["phone", "chat", "sms"].includes(c.channel) && (c.value || c.url));
  if (/anonymt|Anonymt/.test(m.description) && !/nonym/.test(l.shortDescription)) {
    check(`catalogue ${l.slug}: 'anonymt' holds for every live path`, paths.length > 0 && paths.every((c) => (c.anonymous ?? l.accessibility.anonymous) === true));
  }
  check(`catalogue ${l.slug}: no human-staffing claim without verification`, !/människor/.test(m.description) || chatStaffing(l) === "human");
  check(`catalogue ${l.slug}: 'dygnet runt' only with a 24/7 phone or in the record's own text`, !/dygnet runt/.test(m.description) || /dygnet[- ]runt/i.test(l.shortDescription) || is247(l.contactMethods.find((c) => c.channel === "phone" && c.value)?.openingHours ?? []));
}
const counts = catalogueCounts(lines);
eq("catalogue: every active record is counted once", counts.supportLines + counts.otherResources, lines.length);
check("catalogue: non-lines exist and are not counted as lines", counts.otherResources > 0 && counts.supportLines < lines.length);
eq("catalogue: classification matches the records", counts.otherResources, lines.filter((l) => l.metadata?.supportLine === false).length);
for (const [t, s] of titles) check(`catalogue: unique title "${t}"`, s.length === 1, s.join(", "));
for (const [, s] of descs) check(`catalogue: unique description (${s[0]})`, s.length === 1, s.join(", "));

console.log(`\nLine metadata: ${pass} passed, ${failures.length} failed (${pass + failures.length} total)\n`);
if (failures.length) {
  console.log(failures.join("\n\n"));
  process.exit(1);
}
console.log("All line-metadata cases passed.\n");
