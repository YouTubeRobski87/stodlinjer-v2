import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { nextOpening, scheduleStatus, swedishClock, isSwedishHoliday, hoursForDate, shiftDate, DAYS, type Hours, type Schedule } from "./schedule.ts";
import { detailHours } from "./hours.ts";
const days = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const evidence = { sourceUrl: "https://example.test/official", verifiedAt: "2026-12-21" };
const all = (open: string, close: string): Hours[] => [{ days, open, close, timezone: "Europe/Stockholm" }];
const base = new URL("../content/support-lines/", import.meta.url);
const records = readdirSync(base).filter(p => p.endsWith(".json")).map(p => JSON.parse(readFileSync(new URL(p, base), "utf8"))).filter(d => d.status === "active");
function method(slug: string, id: string) { return records.find(d => d.slug === slug).contactMethods.find((m: { id: string }) => m.id === id); }
/**
 * Sant när gårdagens egen verifierade tid löper över midnatt och fortfarande
 * pågår vid den prövade minuten. Enbart ett daterat undantag i går räcker inte:
 * tiden måste gå över dygnsgränsen, som Jourhavande prästs 21-06.
 */
function spillsOver(
  method: { openingHours?: Hours[]; schedule?: Schedule },
  schedule: Schedule | undefined,
  date: string,
  probe: number,
) {
  const yesterday = shiftDate(date, -1);
  const dated = schedule?.exceptions?.some(p => yesterday >= p.from && yesterday <= p.through);
  if (!dated) return false;
  const { hours } = hoursForDate(method.openingHours ?? [], schedule, yesterday);
  if (!hours) return false;
  const day = DAYS[(new Date(`${yesterday}T12:00:00Z`).getUTCDay() + 6) % 7];
  const asMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  return hours.some(h =>
    h.days.includes(day) && asMinutes(h.close) <= asMinutes(h.open) && probe < asMinutes(h.close));
}

function at(slug: string, id: string, date: string, time: string) {
  const m = method(slug, id);
  // All requested Christmas/January dates have Sweden at UTC+1.
  return scheduleStatus(m.openingHours ?? [], m.schedule, new Date(`${date}T${time}:00+01:00`));
}

test("calendar: Stockholm clock ignores host timezone and switches UTC offsets", () => {
  assert.deepEqual(swedishClock(new Date("2026-12-23T23:30:00Z")), { date: "2026-12-24", minute: 30 });
  assert.deepEqual(swedishClock(new Date("2026-07-06T16:30:00Z")), { date: "2026-07-06", minute: 1110 });
  for (const date of ["2026-12-25", "2026-12-26", "2027-01-01", "2027-01-06", "2026-04-03", "2026-04-06", "2026-05-14", "2026-06-20", "2026-10-31"]) assert.equal(isSwedishHoliday(date), true, date);
  assert.equal(isSwedishHoliday("2026-12-24"), false, "eve is not invented as a statutory public holiday");
});
test("unknown holiday hours are neither an open nor a closed guarantee", () => {
  for (const date of ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-31", "2027-01-01"]) {
    assert.equal(scheduleStatus(all("00:00", "24:00"), undefined, new Date(`${date}T12:00:00+01:00`)).tone, "unknown");
  }
});
test("Jourhavande Kompis summer replaces regular hours including removed weekdays", () => {
  const m = method("jourhavande-kompis", "chat");
  for (const [iso, expected] of [
    ["2026-07-06T16:30:00Z", "closed"], // summer Monday
    ["2026-07-07T16:30:00Z", "open"],
    ["2026-07-11T13:00:00Z", "closed"], // summer Saturday
    ["2026-07-12T13:00:00Z", "open"],
    ["2026-06-14T13:00:00Z", "open"],
    ["2026-06-15T16:30:00Z", "closed"],
    ["2026-08-23T13:00:00Z", "open"],
    ["2026-08-24T16:30:00Z", "open"],
  ]) assert.equal(scheduleStatus(m.openingHours ?? [], m.schedule, new Date(iso)).tone, expected, iso);
});
test("Invidzonen summer also removes Thursday, not merely adds Sunday", () => {
  const m = method("invidzonen", "chat");
  assert.equal(scheduleStatus(m.openingHours ?? [], m.schedule, new Date("2026-07-09T17:30:00Z")).tone, "closed");
  assert.equal(scheduleStatus(m.openingHours ?? [], m.schedule, new Date("2026-07-12T17:30:00Z")).tone, "open");
  assert.equal(scheduleStatus(m.openingHours ?? [], m.schedule, new Date("2026-09-03T17:30:00Z")).tone, "open");
});
test("overnight intervals, week boundary, exact close and calendar-day override", () => {
  const hours: Hours[] = [{ days: ["sun"], open: "21:00", close: "06:00" }];
  assert.equal(scheduleStatus(hours, undefined, new Date("2026-07-05T20:00:00Z")).tone, "open");
  assert.equal(scheduleStatus(hours, undefined, new Date("2026-07-06T03:59:00Z")).tone, "open");
  assert.equal(scheduleStatus(hours, undefined, new Date("2026-07-06T04:00:00Z")).tone, "closed");
  const schedule: Schedule = { exceptions: [{ from: "2026-07-06", through: "2026-07-06", hours: [], evidence, note: "Closed calendar day" }] };
  assert.equal(scheduleStatus(hours, schedule, new Date("2026-07-06T03:00:00Z")).tone, "closed");
  assert.equal(scheduleStatus(all("00:00", "24:00"), undefined, new Date("2026-07-06T21:59:00Z")).tone, "open");
});
test("DST gap and repeated hour use local wall clock, not a fixed UTC offset", () => {
  const hours = all("02:00", "03:00");
  assert.equal(scheduleStatus(hours, undefined, new Date("2026-03-29T00:30:00Z")).tone, "soon");
  assert.equal(scheduleStatus(hours, undefined, new Date("2026-03-29T01:00:00Z")).tone, "closed");
  for (const iso of ["2026-10-25T00:30:00Z", "2026-10-25T01:30:00Z"]) assert.equal(scheduleStatus(hours, undefined, new Date(iso)).tone, "open");
  assert.equal(scheduleStatus(hours, undefined, new Date("2026-10-25T02:00:00Z")).tone, "closed");
});
test("23–26 Dec, Dec 31 and Jan 1: channel-specific verified replacements", () => {
  const dates = ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-31", "2027-01-01"];
  const cases: [string, string, string, string[]][] = [
    ["attention-npf-stod", "npf-line", "12:00", ["closed","closed","closed","closed","closed","closed"]],
    ["rfsl-stodmottagning", "phone", "10:00", ["closed","closed","closed","closed","closed","closed"]],
    ["alkoholhjalpen", "phone", "15:00", ["open","closed","closed","closed","closed","closed"]],
    ["atstorningslinjen", "atstorningslinjen", "13:30", ["unknown","closed","closed","closed","open","unknown"]],
    ["atstorningslinjen", "chat", "20:30", ["unknown","unknown","open","closed","closed","closed"]],
    ["shedo", "chat", "21:00", ["unknown","open","open","open","open","unknown"]],
    ["foraldralinjen", "phone", "12:00", ["unknown","closed","closed","closed","unknown","closed"]],
    ["diskrimineringsombudsmannen", "fraga-do-phone", "10:00", ["closed","closed","closed","closed","closed","closed"]],
    ["bris", "phone", "12:00", ["open","open","open","open","open","open"]],
    ["sjalvmordslinjen", "chat", "12:00", ["open","open","open","open","open","open"]],
    ["hjalplinjen", "phone", "12:00", ["open","open","open","open","open","open"]],
    ["kyrkans-sos", "sos-linjen-phone", "14:00", ["open","unknown","soon","soon","unknown","soon"]],
  ];
  for (const [slug, id, time, expected] of cases) dates.forEach((date, i) => assert.equal(at(slug,id,date,time).tone,expected[i],`${slug}/${id} ${date}`));
});
test("Närståendelinjen differs from main phone/chat through year change", () => {
  for (const [date,time] of [["2026-12-23","19:30"],["2026-12-24","09:30"],["2026-12-25","09:30"],["2026-12-31","19:30"],["2027-01-01","16:30"]]) assert.equal(at("atstorningslinjen","narstaendelinjen",date,time).tone,"open");
  assert.equal(at("atstorningslinjen","narstaendelinjen","2026-12-26","09:30").tone,"closed");
  assert.equal(at("atstorningslinjen","narstaendelinjen","2027-01-06","16:30").tone,"closed");
});
test("lines that state 'helgfria' days are closed on red days, but holiday eves stay unverified", () => {
  // Official pages say "helgfria"; neither mentions Christmas Eve or New Year's Eve.
  assert.equal(at("angestforbundet","gothenburg-support-phone","2026-12-25","14:00").tone,"closed");
  assert.equal(at("angestforbundet","gothenburg-support-phone","2027-01-06","14:00").tone,"closed");
  assert.equal(at("angestforbundet","gothenburg-support-phone","2027-01-07","14:00").tone,"open");
  assert.equal(at("angestforbundet","gothenburg-support-phone","2026-12-24","14:00").tone,"unknown");
  const droghjalpen = method("droghjalpen", "phone");
  // Ascension Day 2027 is a Thursday.
  assert.equal(scheduleStatus(droghjalpen.openingHours, droghjalpen.schedule, new Date("2027-05-06T10:00:00Z")).tone, "closed");
  assert.equal(at("droghjalpen","phone","2026-12-31","10:00").tone,"unknown");
  assert.equal(at("droghjalpen","phone","2027-01-07","10:00").tone,"open");
  // The national number has no published holiday hours: never shown as open or closed then.
  assert.equal(at("angestforbundet","national-phone","2026-12-25","14:00").tone,"unknown");
  assert.equal(method("angestforbundet","national-phone").schedule, undefined);
});
test("exception overrides holiday closure, and expiration restores normal schedule", () => {
  assert.equal(at("atstorningslinjen","chat","2026-12-25","20:00").tone,"open");
  assert.equal(at("attention-npf-stod","npf-line","2027-01-11","12:00").tone,"closed");
  assert.equal(at("attention-npf-stod","npf-line","2027-01-13","18:30").tone,"open");
  assert.equal(at("alkoholhjalpen","phone","2027-01-07","18:00").tone,"open");
});
test("first Sunday conflicting SPES source never silently picks a duration", () => {
  assert.equal(at("spes","chat","2027-02-07","21:30").tone,"unknown");
});
test("queue closes before existing conversations; message intake is not staffed support", () => {
  assert.equal(at("tjejzonen","chat","2026-12-21","21:44").tone,"open");
  assert.equal(at("tjejzonen","chat","2026-12-21","21:45").label,"Stängt för nya samtal");
  assert.equal(at("preventell","callback-voicemail","2026-12-25","12:00").label,"Meddelande – svar ges senare");
});
test("all 52 records: no mixed summer intervals, invalid timezone or hidden note", () => {
  assert.equal(records.length,52);
  for (const d of records) for (const m of d.contactMethods) {
    for (const h of m.openingHours ?? []) {
      assert.equal(h.timezone,"Europe/Stockholm",`${d.slug}/${m.id}`);
      assert.notEqual(h.note?.includes("Sommartid"),true,"summer rows moved to replacements");
      if(h.note) assert.ok(detailHours([h])[0].time.includes(h.note));
    }
    const sets = [m.openingHours ?? [], ...(m.schedule?.seasons ?? []).map((p: { hours: Hours[] }) => p.hours), ...(m.schedule?.exceptions ?? []).map((p: { hours: Hours[] | null }) => p.hours ?? [])];
    const minutes = (t: string) => Number(t.slice(0,2))*60+Number(t.slice(3));
    for (const set of sets) for (const day of days) {
      const ranges = set.filter((h: Hours) => h.days.includes(day));
      for (let i=0;i<ranges.length;i++) for(let j=i+1;j<ranges.length;j++) {
        const a=ranges[i], b=ranges[j];
        const end=(h: Hours)=>minutes(h.close)+(minutes(h.close)<=minutes(h.open)?1440:0);
        assert.ok(!(minutes(a.open)<end(b) && minutes(b.open)<end(a)),`${d.slug}/${m.id}: overlapping ${day} intervals`);
      }
    }
    for (const date of ["2026-12-23","2026-12-24","2026-12-25","2026-12-26","2026-12-31","2027-01-01"]) assert.ok(["open","soon","closed","unknown"].includes(at(d.slug,m.id,date,"12:00").tone));
    for (const e of m.schedule?.exceptions ?? []) { assert.match(e.evidence.sourceUrl,/^https:\/\//);assert.match(e.evidence.verifiedAt,/^\d{4}-\d{2}-\d{2}$/);assert.ok(e.evidence.verifiedAt>="2026-12-21","verifieringsdatum flyttas framåt, aldrig bakåt");assert.ok(e.from<=e.through); }
  }
});
test("ambiguity and unsupported timezone fail to unknown", () => {
  const p={from:"2026-07-06",through:"2026-07-06",hours:all("09:00","17:00"),evidence,note:"Synthetic"};
  assert.equal(hoursForDate([], { exceptions:[p,p] }, "2026-07-06").hours,null);
  assert.equal(scheduleStatus([{days,open:"00:00",close:"24:00",timezone:"America/New_York"}],undefined,new Date("2026-07-06T12:00:00Z")).tone,"unknown");
});
test("Easter, Pentecost and a red day on a Sunday need verified hours too", () => {
  const daily = [{ days, open: "00:00", close: "24:00" }];
  for (const date of ["2027-03-27", "2027-03-28", "2027-05-15", "2027-05-16", "2027-06-06"]) {
    assert.equal(scheduleStatus(daily, undefined, new Date(`${date}T10:00:00Z`)).tone, "unknown", date);
  }
  assert.equal(scheduleStatus(daily, undefined, new Date("2027-04-11T10:00:00Z")).tone, "open", "vanlig söndag");
});
test("next opening: names the day, crosses the week and stops at anything unverified", () => {
  const tueFri = [{ days: ["tue", "fri"], open: "10:00", close: "12:00" }];
  const next = (iso: string, schedule?: Schedule, h = tueFri) => nextOpening(h, schedule, new Date(iso));
  assert.equal(next("2026-11-10T12:00:00Z"), "Öppnar fre 10:00 enligt schema");
  assert.equal(next("2026-11-13T12:00:00Z"), "Öppnar tis 10:00 enligt schema");
  assert.equal(next("2026-11-10T09:30:00Z"), null, "öppet nu");
  assert.equal(next("2026-11-10T07:00:00Z"), null, "öppnar i dag: visas redan i statusen");
  assert.equal(next("2026-12-22T12:00:00Z"), null, "helg utan verifierade tider emellan");
  assert.equal(next("2026-11-10T12:00:00Z", { uncertainty: "Oklart." }), null);
  assert.equal(next("2026-11-10T12:00:00Z", { kind: "message" }), null);
  assert.equal(next("2026-11-10T12:00:00Z", undefined, []), null);
  const evidence = { sourceUrl: "https://example.test/", verifiedAt: "2026-12-21" };
  const closed = { exceptions: [{ from: "2026-11-13", through: "2026-11-13", hours: [], evidence, note: "Stängt." }] };
  assert.equal(next("2026-11-10T12:00:00Z", closed), "Öppnar tis 17/11 10:00 enligt schema", "hoppar över en tillfälligt stängd dag");
});
test("Brottsofferjourens nyår: verifierad telefontid, inget påhittat kring den", () => {
  // Källa: brottsofferjouren.se, nyhet 21 december 2026, läst 29 december 2026.
  // Nyårsafton 09–15, nyårsdagen ordinarie tid (fredag 09–19).
  assert.equal(at("brottsofferjouren","phone","2026-12-31","08:30").tone,"soon");
  assert.equal(at("brottsofferjouren","phone","2026-12-31","14:00").tone,"open");
  assert.equal(at("brottsofferjouren","phone","2026-12-31","15:30").tone,"closed");
  assert.equal(at("brottsofferjouren","phone","2027-01-01","10:00").tone,"open");
  assert.equal(at("brottsofferjouren","phone","2027-01-01","19:30").tone,"closed");
  // Dagar och kanaler utan egen verifierad uppgift får inte påstås vara öppna.
  assert.equal(at("brottsofferjouren","phone","2027-01-02","10:00").tone,"unknown");
  assert.equal(at("brottsofferjouren","chat","2026-12-31","14:00").tone,"unknown");
});
test("nyårsfönstret: ingen grön indikator utan en egen verifierad uppgift", () => {
  // Granskningen inför nyår 2026/2027: mellan 23 december och 6 januari får
  // ingen kontaktväg visas som öppen eller "öppnar snart" om inte posten
  // själv bär ett verifierat besked för dagen - ett datumundantag, en
  // helgdagsregel eller ett uttryckligt besked om att tiderna gäller året om.
  // Hela dygnet prövas, inte bara mitt på dagen, och varje öppnings- och
  // stängningsklockslag i posten prövas på minuten samt minuten före och efter.
  const dates: string[] = [];
  for (let d = 23; d <= 31; d++) dates.push(`2026-12-${d}`);
  for (let d = 1; d <= 6; d++) dates.push(`2027-01-0${d}`);
  const clock = (minute: number) =>
    `${String(Math.floor(minute / 60) % 24).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
  let probes = 0;
  for (const d of records) for (const m of d.contactMethods) {
    const schedule = m.schedule;
    const sets: Hours[][] = [
      m.openingHours ?? [],
      ...(schedule?.seasons ?? []).map((p: { hours: Hours[] }) => p.hours),
      ...(schedule?.exceptions ?? []).map((p: { hours: Hours[] | null }) => p.hours ?? []),
      schedule?.holidays?.hours ?? [],
    ];
    const minutes = new Set<number>();
    for (let t = 0; t < 1440; t += 30) minutes.add(t);
    for (const set of sets) for (const h of set) for (const edge of [h.open, h.close]) {
      const m0 = Number(edge.slice(0, 2)) * 60 + Number(edge.slice(3));
      for (const delta of [-1, 0, 1]) minutes.add((m0 + delta + 1440) % 1440);
    }
    for (const date of dates) for (const minute of [...minutes].sort((a, b) => a - b)) {
      probes++;
      const tone = at(d.slug, m.id, date, clock(minute)).tone;
      if (tone !== "open" && tone !== "soon") continue;
      const covered = Boolean(schedule?.yearRound)
        || Boolean(schedule?.exceptions?.some((p: { from: string; through: string }) => date >= p.from && date <= p.through))
        || (isSwedishHoliday(date) && Boolean(schedule?.holidays))
        // Ett dygn som öppnar kvällen innan spiller över på morgonen efter -
        // men bara om gårdagens verifierade tid faktiskt löper över midnatt
        // och fortfarande pågår. Ett undantag som slutar före midnatt
        // godkänner ingenting i dag.
        || spillsOver(m, schedule, date, minute);
      assert.ok(covered, `${d.slug}/${m.id} ${date} ${clock(minute)}: grön utan verifierat besked`);
    }
  }
  assert.ok(probes > 100000, `för få kontroller: ${probes}`);
});
test("dygnet runt-linjer bär nyårshelgen, var och en enligt sitt eget besked", () => {
  // Varje rad är verifierad mot organisationens egen sida 2026-12-29.
  const dates = ["2026-12-30","2026-12-31","2027-01-01","2027-01-02","2027-01-03","2027-01-05","2027-01-06"];
  const cases: [string, string, string, string][] = [
    ["bris","phone","03:00","open"],
    ["sjalvmordslinjen","chat","03:00","open"],
    ["hjalplinjen","phone","03:00","open"],
    ["anonyma-alkoholister","telejour","12:00","open"],
    ["spes","phone","20:00","open"],
    ["jourhavande-prast","phone","23:00","open"],
    ["jourhavande-prast","chat","21:00","open"],
    // Jourhavande präst är en nattjour: mitt på dagen visas den inte som öppen.
    ["jourhavande-prast","phone","12:00","soon"],
  ];
  for (const [slug,id,time,expected] of cases) for (const date of dates) {
    assert.equal(at(slug,id,date,time).tone,expected,`${slug}/${id} ${date} ${time}`);
  }
});
test("Brottsofferjourens etikett säger samma sak som posten och källan", () => {
  const label = records.find(d => d.slug === "brottsofferjouren").display.availabilityLabel;
  assert.match(label, /Telefon: mån-fre 9-19/);
  assert.equal(label.includes("ons-fre 9-17"), false, "etiketten motsade postens egna tider");
});

test("akutnumren bär helgen enligt sina egna besked", () => {
  // Kompletteringen 2026-12-29: fyra nummer som enligt sina egna sidor svarar
  // dygnet runt årets alla dagar. Prövas på nyårsafton, nyårsdagen och
  // trettondagen, på tider då ingen vardagsjour svarar.
  const table: [string, string, string, string][] = [
    ["kvinnofridslinjen", "phone", "2027-01-01", "04:00"],
    ["kvinnofridslinjen", "phone", "2026-12-31", "23:30"],
    ["giftinformationscentralen", "acute-phone", "2027-01-01", "03:00"],
    ["giftinformationscentralen", "less-urgent-phone", "2027-01-06", "02:00"],
    ["112-sos-alarm", "phone", "2027-01-01", "00:30"],
    ["1177-vardguiden", "phone", "2027-01-01", "05:00"],
  ];
  for (const [slug, id, date, time] of table) {
    assert.equal(at(slug, id, date, time).tone, "open", `${slug}/${id} ${date} ${time}`);
  }
  // Förebyggande frågor är kontorstid och har inget helgbesked. Den vägen ska
  // förbli obekräftad - inte ärva dygnet runt-beskedet från akutnumret.
  assert.equal(at("giftinformationscentralen", "general-questions-phone", "2027-01-01", "12:00").tone, "unknown");
});

test("oklara tider påstås inte i en statisk etikett", () => {
  // SPES chattider skiljer sig mellan källans egna sidor. Då får etiketten på
  // postens kort inte ange ett klockslag för den kanalen som om det vore känt.
  for (const d of records) {
    const uncertain = d.contactMethods.filter((m: { schedule?: Schedule }) => m.schedule?.uncertainty);
    if (uncertain.length === 0) continue;
    const label = d.display?.availabilityLabel;
    if (!label) continue;
    for (const m of uncertain) {
      const channel = m.channel === "chat" ? "Chatt" : m.channel === "phone" ? "Telefon" : null;
      if (!channel) continue;
      const claim = new RegExp(`${channel}:[^.]*\\d`, "i");
      assert.ok(!claim.test(label), `${d.slug}: etiketten anger tider för ${m.channel} trots att de är oklara: ${label}`);
    }
  }
});

test("gårdagens undantag godkänner bara tid som faktiskt löper över midnatt", () => {
  // Kontroll av själva granskningsregeln: ett undantag i går får inte räknas
  // som täckning i dag om gårdagens tid tog slut före midnatt.
  const evidence = { sourceUrl: "https://example.test/besked", verifiedAt: "2026-12-29" };
  const night: Schedule = {
    exceptions: [{ from: "2026-12-31", through: "2026-12-31", evidence, note: "nattjour",
      hours: [{ days: [...DAYS], open: "21:00", close: "06:00", timezone: "Europe/Stockholm" }] }],
  };
  const evening: Schedule = {
    exceptions: [{ from: "2026-12-31", through: "2026-12-31", evidence, note: "kvällsjour",
      hours: [{ days: [...DAYS], open: "18:00", close: "22:00", timezone: "Europe/Stockholm" }] }],
  };
  assert.equal(spillsOver({ schedule: night }, night, "2027-01-01", 3 * 60), true);
  assert.equal(spillsOver({ schedule: night }, night, "2027-01-01", 7 * 60), false);
  assert.equal(spillsOver({ schedule: evening }, evening, "2027-01-01", 3 * 60), false);
  // Ingen täckning alls när gårdagen saknar daterat undantag.
  assert.equal(spillsOver({ schedule: night }, night, "2026-12-31", 3 * 60), false);
});
