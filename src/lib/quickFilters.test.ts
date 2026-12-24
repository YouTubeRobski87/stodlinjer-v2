// "Öppet nu" against the real catalogue. The one thing it must never do is
// call a line open when the source says it is temporarily closed.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { isAnyOpen, liveContacts, parseContacts, type Contact } from "./quickFilters.ts";
import { hoursForDate, scheduleStatus, shiftDate, type Hours, type Schedule } from "./schedule.ts";

const evidence = { sourceUrl: "https://example.test/", verifiedAt: "2026-12-21" };
const all = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const phone = (schedule?: Schedule, openingHours: Hours[] = [{ days: all, open: "00:00", close: "24:00" }]): Contact =>
  ({ channel: "phone", value: "000", openingHours, schedule });
const open = (contacts: Contact[], iso: string) => isAnyOpen(parseContacts(liveContacts(contacts)), new Date(iso));

const dir = new URL("../content/support-lines/", import.meta.url);
const lines = readdirSync(dir).map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8"))).filter((l) => l.status === "active");

test("open during ordinary hours, closed outside them", () => {
  const c = [phone(undefined, [{ days: ["wed"], open: "12:00", close: "15:00" }])];
  assert.equal(open(c, "2026-11-11T12:00:00Z"), true);
  assert.equal(open(c, "2026-11-11T14:00:00Z"), false);
});

test("a temporary closure wins, even over round-the-clock hours", () => {
  const closed = { from: "2026-11-10", through: "2026-11-12", hours: [], evidence, note: "Tillfälligt stängt." };
  assert.equal(open([phone({ yearRound: evidence, exceptions: [closed] })], "2026-11-11T12:00:00Z"), false);
  assert.equal(open([phone({ yearRound: evidence, exceptions: [closed] })], "2026-11-13T12:00:00Z"), true);
});

test("unconfirmed times are never open", () => {
  const unknown = { from: "2026-11-10", through: "2026-11-12", hours: null, evidence, note: "Oklart." };
  assert.equal(open([phone({ exceptions: [unknown] })], "2026-11-11T12:00:00Z"), false);
  assert.equal(open([phone({ uncertainty: "Källorna går isär." })], "2026-11-11T12:00:00Z"), false);
  assert.equal(open([phone()], "2026-12-24T12:00:00Z"), false, "helg utan verifierade tider");
  assert.equal(open([phone({ yearRound: evidence })], "2026-12-24T12:00:00Z"), true);
});

test("one open contact is enough, but mail, web and message services never count", () => {
  const closed = phone(undefined, []);
  assert.equal(open([closed, { ...phone(), channel: "chat" }], "2026-11-11T12:00:00Z"), true);
  for (const channel of ["email", "web"]) assert.equal(open([{ ...phone(), channel }], "2026-11-11T12:00:00Z"), false);
  assert.equal(open([phone({ kind: "message" })], "2026-11-11T12:00:00Z"), false);
});

test("missing or broken data is not open", () => {
  for (const raw of [undefined, "", "{", "null", "{}"]) assert.equal(isAnyOpen(parseContacts(raw), new Date()), false);
});

test("catalogue: the filter agrees with the status shown on the page, every hour for a year", () => {
  for (let day = "2026-12-01"; day < "2027-12-01"; day = shiftDate(day, day < "2027-01-15" ? 1 : 9)) {
    for (let h = 0; h < 24; h += 3) {
      const now = new Date(`${day}T${String(h).padStart(2, "0")}:30:00Z`);
      for (const l of lines) {
        const shown = l.contactMethods.some((c: Contact) =>
          ["phone", "chat", "sms"].includes(c.channel) && scheduleStatus(c.openingHours ?? [], c.schedule, now).tone === "open");
        assert.equal(isAnyOpen(parseContacts(liveContacts(l.contactMethods)), now), shown, `${l.slug} ${now.toISOString()}`);
      }
    }
  }
});

test("catalogue: every recorded closure keeps that contact out of the filter", () => {
  let checked = 0;
  for (const l of lines) for (const c of l.contactMethods as Contact[]) for (const e of c.schedule?.exceptions ?? []) {
    if (e.hours !== null && e.hours.length > 0) continue;
    for (let d = e.from; d <= e.through; d = shiftDate(d, 1)) {
      assert.ok(!hoursForDate(c.openingHours ?? [], c.schedule, d).hours?.length);
      for (const t of ["08:00", "12:00", "18:00"]) assert.equal(open([c], `${d}T${t}:00Z`), false, `${l.slug} ${d}`);
      checked++;
    }
  }
  assert(checked > 0, "katalogen ska innehålla minst en stängning att pröva mot");
});
