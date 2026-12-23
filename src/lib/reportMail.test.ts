// Encoding tests for the report link. Run: npm run test

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { CONTACT_EMAIL, REPORT_NOTICE, reportMailto } from "./reportMail.ts";

const parse = (href: string) => {
  const m = /^mailto:([^?]+)\?subject=([^&]*)&body=([^&]*)$/.exec(href);
  assert.ok(m, `unexpected mailto shape: ${href}`);
  return { to: m[1], subject: decodeURIComponent(m[2]), body: decodeURIComponent(m[3]), raw: href };
};

test("å, ä, ö, & and ? survive encoding", () => {
  const r = parse(reportMailto({ name: "Frisk & Fri – vem hjälper? Åäö", slug: "frisk-fri" }));
  assert.equal(r.to, CONTACT_EMAIL);
  assert.equal(r.subject, "Fel uppgift: Frisk & Fri – vem hjälper? Åäö");
  assert.match(r.body, /Stödlinje: Frisk & Fri – vem hjälper\? Åäö \(\/stodlinjer\/frisk-fri\/\)/);
  assert.equal(r.raw.split("?").length, 2, "only the query separator may be a literal ?");
  assert.equal(r.raw.split("&").length, 2, "only the parameter separator may be a literal &");
  assert.ok(!/[åäöÅÄÖ\s]/.test(r.raw), "nothing unencoded");
  assert.ok(!r.raw.includes("+"), "spaces are %20, not +");
});

test("body asks for the field, the correct value and a source", () => {
  const { body } = parse(reportMailto({ name: "Testlinjen", slug: "test" }));
  for (const part of ["telefonnummer, öppettider, länk eller annat", "Vad är korrekt?", "Länk till källan"]) {
    assert.ok(body.includes(part), part);
  }
  assert.ok(body.includes("\r\n"), "CRLF line breaks");
});

test("without a line the subject is generic", () => {
  assert.equal(parse(reportMailto()).subject, "Fel uppgift på Stödlinjer.se");
});

test("the notice warns about the sender address and never promises anonymity", () => {
  assert.match(REPORT_NOTICE, /avsändaradress/);
  assert.match(REPORT_NOTICE, /112/);
  assert.doesNotMatch(REPORT_NOTICE, /anonym/i);
});

test("every catalogue record round-trips", () => {
  const dir = new URL("../content/support-lines/", import.meta.url);
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const { name, slug } = JSON.parse(readFileSync(new URL(file, dir), "utf8"));
    assert.equal(parse(reportMailto({ name, slug })).subject, `Fel uppgift: ${name}`, file);
  }
});
