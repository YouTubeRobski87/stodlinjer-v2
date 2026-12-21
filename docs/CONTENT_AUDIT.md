# Innehållsinventering och faktagranskning — Stödlinjer.se

**Granskningsdatum:** 2026-11-28
**Repo:** `E:\stodlinjer` (branch `main`, HEAD `8cbadd5`)
**Webbplats:** https://www.stodlinjer.se
**Omfattning:** 53 katalogposter, 163 artiklar, 17 sidor/routes, 418 unika externa länkar i artiklar
**Typ:** Endast inventering, faktagranskning och rapportering. Inga produktionsfiler ändrade, inga commits, inga deployer.

---

## 1. Sammanfattning

| Mått | Antal |
|---|---:|
| Inventerade organisationer (katalogposter) | 53 (52 aktiva, 1 retired) |
| Unika telefonnummer i katalogen | 50 |
| Aktiva poster med telefon / med chatt | 41 / 22 |
| Organisationer kontrollerade mot primärkälla denna omgång | 8 |
| 🟢 Verifierade utan avvikelse | 5 |
| 🔴 Felaktiga eller saknade uppgifter (P0/P1) | 4 |
| 🟡 Måttliga avvikelser (P2) | 15 |
| 🟡 Ej kontrollerade denna omgång | 36 |
| Externa länkar kontrollerade (katalog + artiklar) | 508 |
| Trasiga länkar funna | 53 |
| Artiklar berörda av trasiga källänkar | 80 av 163 |

**Allvarligaste fyndet:** Ett föråldrat telefonnummer till Kvinnofridslinjen står kvar i två publicerade artiklar. Numret är utbytt mot 116 016.

> **Komplettering 2026-11-28:** Tabellen ovan beskriver den första omgången, där 8
> organisationer hanns med. Samtliga 53 poster har därefter kontrollerats mot
> organisationernas egna sidor. Resultatet, inklusive en stödchatt som visade sig
> vara permanent stängd, finns i **avsnitt 11**.

---

## 2. 🔴 P0 — Kritiskt: felaktig akut kontaktväg

### P0-1. Kvinnofridslinjen anges med utgånget nummer i artikeltext

**Vad:** Två artiklar anger Kvinnofridslinjen som **020-50 50 50**. Numret är utbytt mot **116 016**.

**Primärkälla:** https://kvinnofridslinjen.se/ (hämtad 2026-11-28)

> "Nytt nummer — Kvinnofridslinjen nås på telefonnummer 116 016. Anledningen till bytet är att det ska vara samma nummer för stöd inom EU."

**Berörda filer (3 förekomster):**

- `src/content/articles/akut-och-kris/vad-raknas-som-akut.md:71`
- `src/content/articles/att-vara-anhorig/nar-du-maste-dra-en-grans.md:38`
- `src/content/articles/att-vara-anhorig/nar-du-maste-dra-en-grans.md:77`

**Varför P0:** Det gäller en dygnetrunt-linje för våld i nära relation, och texten står i artiklar om akuta situationer och om att lämna en farlig relation. Katalogposten `kvinnofridslinjen.json` är korrekt (116 016) — felet finns enbart i artikelprosan.

**Rekommenderad åtgärd:** Byt till 116 016 i samtliga tre förekomster. Katalogen behöver ingen ändring.

**Underliggande orsak:** Numren är hårdkodade i artikeltext i stället för att hämtas från `verifiedCatalog.ts`. Det bryter mot `AGENTS.md`: *"Telefonnummer ... måste komma från src/content/support-lines/\*.json"*.

---

## 3. 🟠 P1 — Allvarligt

### P1-1. Anonyma Narkomaner påstås öppen dygnet runt utan källstöd

**Vad:** `anonyma-narkomaner.json` anger `00:00-24:00` alla dagar, vilket renderas som dygnet runt.

**Primärkälla:** https://www.nasverige.org/kontakt/ (hämtad 2026-11-28)

> "Hjälptelefonen är bemannad alla dagar" — **inga klockslag anges.**

Postens egen anteckning erkänner problemet: *"Officiell sida anger bemannad alla dagar men inte exakta klockslag."* Den texten syns inte för läsaren; tidsangivelsen gör det.

**Varför P1:** Bryter direkt mot `AGENTS.md`: *"Påstå inte att något är anonymt, kostnadsfritt eller öppet dygnet runt om det inte uttryckligen står i posten."* En läsare kan ringa kl. 04 och inte få svar.

**Rekommenderad åtgärd:** Ta bort dygnetrunt-tiderna. Ange endast att telefonen är bemannad alla dagar, eller kontakta NA för exakta tider och uppdatera `lastVerified`.

### P1-2. Stödlinjen för män saknas i katalogen

**Vad:** 020-80 80 80, nationell linje som drivs av Nationellt centrum för kvinnofrid (NCK), Uppsala universitet. Nämns i artikeltext men har ingen katalogpost.

**Primärkälla:** https://stodlinjenforman.se/ (hämtad 2026-11-28) — telefon dygnet runt, gratis, anonymt, ingen åldersgräns; chatt mån 15–21, tis 8–13, tors 15–21, fre 9–16, sön 11–17.

**Berörd fil:** `src/content/articles/mans-halsa/man-som-utsatts-for-vald-i-nara-relationer.md:68`

Uppgifterna i artikeln är **korrekta** — men eftersom linjen saknas i katalogen kan Stödkompassen aldrig rekommendera den, den har ingen `/stodlinjer/`-sida, och numret kringgår admissionskontrollen.

**Rekommenderad åtgärd:** Lägg till katalogpost.

### P1-3. Rätt att välja saknas i katalogen

**Vad:** 020-57 70 70, nationell stödlinje mot hedersrelaterat våld och förtryck, även den NCK.

**Primärkälla:** https://rattattvalja.se/ (hämtad 2026-11-28) — telefon **dygnet runt**, gratis, anonymt, ingen åldersgräns; chatt samma tider som övriga NCK-linjer.

**Berörd fil:** `src/content/articles/hbtqi-och-identitet/heder-och-hbtqi.md:53`

Artikeln säger "öppen alla dagar", vilket är korrekt men underdriver — linjen är öppen dygnet runt. Observera att NCK:s eget pressmeddelande från juni 2024 anger "kl. 7–21"; det är inaktuellt och ska inte användas som källa.

**Rekommenderad åtgärd:** Lägg till katalogpost och skärp formuleringen i artikeln.

### P1-4. 51 trasiga källänkar i artiklarnas referenslistor

**Vad:** Av 418 unika externa länkar i artiklarna svarar 51 inte med 200. De flesta är 404. **80 av 163 artiklar** är berörda, med 95 förekomster totalt.

Kontrollerat två gånger — en gång med neutral user-agent och en gång med webbläsar-UA — och stickprov bekräftat med full rendering. Socialstyrelsen serverar en äkta *"Sidan kunde inte hittas (404)"*-sida. Det är alltså inte bot-blockering.

**Per domän:**

| Domän | Trasiga |
|---|---:|
| 1177.se | 14 |
| socialstyrelsen.se | 6 |
| folkhalsomyndigheten.se | 5 |
| ivo.se | 3 |
| rfsl.se, vardochinsats.se, forsakringskassan.se | 2 vardera |
| 17 övriga domäner | 1 vardera |

**Varför P1:** Referenslistan är det som gör påståendena kontrollerbara för läsaren. En död länk till Socialstyrelsen under en text om orosanmälan undergräver just det förtroendet. Det påverkar också SEO.

**Rekommenderad åtgärd:** Ersätt länkarna domän för domän, med störst volym först.

---

## 4. 🟡 P2 — Måttligt

| # | Post | Problem | Åtgärd |
|---|---|---|---|
| P2-1 | `diskrimineringsombudsmannen` | `source.primaryUrl` ger 404 | Byt till `do.se/diskriminerad` eller `do.se/anmal-diskriminering` (båda svarar 200) |
| P2-2 | `1177-vardguiden` | `source.primaryUrl` hamnar i oändlig redirect-loop (50 hopp) | Uppdatera till `/om-1177-vardguiden/nar-du-ringer-1177/...` |
| P2-3 | `frisk-fri` (retired) | Innehåller identiska telefonnummer, chattlänk och samtliga öppettider som `atstorningslinjen` | Töm kontaktuppgifterna; behåll posten som organisationsuppgift |
| P2-4 | `attention-npf-stod` | 08-642 12 34 listat två gånger | Ta bort dubbletten |
| P2-5 | `rfsl-stodmottagning` | 020-34 13 16 listat två gånger | Ta bort dubbletten |
| P2-6 | `giftinformationscentralen` | 010-456 67 00 listat två gånger | Ta bort dubbletten |
| P2-7 | `preventell` | 020-66 77 88 listat två gånger | Ta bort dubbletten |
| P2-8 | `barnombudsmannen` | Öppettiderna duplicerade | Ta bort dubbletten |
| P2-9 | `preventell` | `availabilityLabel` säger "gäller i nuläget året ut" — blir fel efter 2026-12-31 | Sätt uttryckligt datum eller ta bort meningen |
| P2-10 | `brottsofferjouren` | Tider märkta "Ordinarie öppettider 2026" plus hårdkodade juni/juli-tider | Generalisera; årsmärkningen blir fel 2027 |
| P2-11 | `jourhavande-kompis` | Sommartider hårdkodade till "15 juni–23 augusti" | Kräver årlig översyn |
| P2-12 | `wonsa` | `confidence: medium` och "ingen öppen stödlinje verifierad", men posten är **inte** märkt `supportLine: false` | Klassificera om eller verifiera |
| P2-13 | `sjalvmordslinjen` | Numret skrivs "90 101" i katalogen men "90101" i 34 artikelfiler | Enhetlig formatering |
| P2-14 | `bris` | Bris vuxentelefon 077-150 50 50 (vardagar 9–13) saknas som kontaktmetod | Överväg komplettering |

### P2-15. Verifieringsdatumen löper ut samtidigt

51 av 53 poster har `lastVerified` 2026-06-04 eller 2026-06-05 — knappt sex månader gamla. Endast `preventell` (2026-10-01) och `kyrkans-sos` (2026-11-14) är nyare.

Ingen post har passerat sitt `nextReview` ännu, men **samtliga förfaller mellan 2026-12-04 och 2026-12-15**. Hela katalogen blir alltså granskningsmogen inom två veckor, på en gång.

**Rekommenderad åtgärd:** Sprid ut `nextReview` över året så att översynen blir löpande i stället för en engångspuckel.

---

## 5. 🟢 Verifierat mot primärkälla

Följande kontrollerades mot organisationens egen webbplats 2026-11-28 och stämmer med katalogen.

| Organisation | Kontrollerat | Primärkälla |
|---|---|---|
| Kvinnofridslinjen | 116 016 dygnet runt; chattider; ingen åldersgräns; gratis och anonymt | kvinnofridslinjen.se |
| Stödlinjen för transpersoner | 020-55 00 00 dygnet runt; chattider | stodlinjenfortranspersoner.se |
| Hjälplinjen | 90390 och 0202-90390; dygnet runt året om; 18+; anonymt | hjalplinjen.se/telefon |
| Självmordslinjen | 90101; telefon och chatt dygnet runt; anonymt | mind.se |
| BRIS | 116 111; telefon/sms/chatt/mejl dygnet runt; upp till 18 år; gratis | bris.se |

**En iakttagelse värd att notera:** Kvinnofridslinjen, Stödlinjen för män, Stödlinjen för transpersoner och Rätt att välja har **exakt identiska chattider**. Det såg först ut som kopierad data mellan poster. Kontrollen visar att det är korrekt — alla fyra drivs av NCK vid Uppsala universitet och delar bemanning. Ingen åtgärd behövs.

---

## 6. Begränsningar i granskningen

Det här är en delgranskning, och det ska inte övertolkas.

- **36 av 53 poster är inte kontrollerade mot primärkälla denna omgång.** De är granskade internt — struktur, dubbletter, länkstatus, interna motsägelser — men ingen av dem får märkas som verifierad. De står som 🟡 i CSV:n.
- **Öppettider är den svagaste punkten.** De kräver manuell läsning av varje organisations sida och ändras ofta utan att dateras. Endast de 8 kontrollerade organisationernas tider är bekräftade.
- **Röda dagar och helgavvikelser har inte kunnat verifieras systematiskt.** Flera poster bär noteringar som "helgfria vardagar" och "röda dagar stängt", men ingen organisation publicerar en maskinläsbar helgkalender.
- **Länkkontrollen mäter HTTP-status, inte innehåll.** En länk som svarar 200 kan ändå peka på en omskriven sida där det citerade påståendet inte längre står.
- **Telefonnumren är inte uppringda.** Verifieringen bygger på vad organisationen publicerar, inte på att linjen faktiskt svarar.
- `docs/` är **gitignorerad** i det här repot. De två rapportfilerna är därför otrackade och följer inte med en commit utan att `.gitignore` ändras.
- `docs/` innehåller sedan tidigare dokumentation från Eleventy-versionen (`03-eleventy.md`, `08-netlify-backend.md` m.fl.) som inte längre beskriver projektet.

---

## 7. Rekommenderad åtgärdsordning

1. **P0-1 — Kvinnofridslinjens nummer i tre artikelrader.** Enradsändringar, direkt nytta för läsaren. Gör denna först.
2. **P1-1 — Ta bort Anonyma Narkomaners dygnetrunt-påstående.** Litet ingrepp, tar bort ett påstående som saknar källa.
3. **P1-2 och P1-3 — Lägg till Stödlinjen för män och Rätt att välja i katalogen.** Två nationella dygnetrunt-linjer som i dag är osynliga för Stödkompassen. Underlag finns färdigt i CSV:n.
4. **P2-1, P2-2 — Laga de två trasiga primärkällorna.** Krävs för att admissionskontrollen ska vila på något som faktiskt finns.
5. **P1-4 — Trasiga källänkar, domän för domän.** Börja med 1177 (14 st) och Socialstyrelsen (6 st).
6. **P2-3 till P2-8 — Rensa dubbletter.** Mekaniskt, låg risk.
7. **P2-9 till P2-11 — Avtidsätt texterna** innan årsskiftet, då `preventell` och `brottsofferjouren` annars blir felaktiga.
8. **P2-15 — Sprid ut `nextReview`** innan hela katalogen förfaller samtidigt i december.
9. **P2-12 till P2-14** — övrigt, när tid finns.

---

## 8. Förslag på automatiserad återkommande kvalitetskontroll

Flera av fynden ovan hade fångats av ett schemalagt jobb. Förslag i stigande ambition:

**A. Länkkontroll i CI (enkel, störst effekt).**
Ett skript som extraherar alla `source.primaryUrl`, `contactMethods[].url` och artiklarnas `references[]`, slår upp dem och felar på 404 eller redirect-loop. Hade fångat P1-4, P2-1 och P2-2. Kör veckovis, inte per commit, för att undvika flakighet.

**B. Nummerkonsistens mellan artiklar och katalog.**
Ett test som letar telefonnummermönster i `src/content/articles/**` och `src/pages/**` och felar om ett nummer inte finns i katalogen. Hade fångat P0-1 samt gjort P1-2 och P1-3 synliga direkt. Det är också den kontroll som gör `AGENTS.md`-regeln om verifierad data kontrollerbar i stället för enbart uppmanande.

**C. Schemalagd påminnelse om `nextReview`.**
Ett jobb som varje vecka listar poster vars `nextReview` passerats eller infaller inom 14 dagar. Billigt, och förhindrar att hela katalogen förfaller samtidigt.

**D. Schemavalidering av misstänkta mönster.**
Utöka de befintliga testerna med regler som: inget `00:00-24:00` utan uttryckligt källstöd i posten; inga identiska `contactMethods` inom samma post; ingen `availabilityLabel` som innehåller relativa tidsuttryck ("året ut", "i nuläget", "för närvarande"). Hade fångat P1-1 och P2-4 till P2-9.

**E. Halvårsvis mänsklig granskning av öppettider.**
Går inte att automatisera meningsfullt. Men A–D krymper den manuella insatsen till just det som kräver en människa.

---

## 9. Metod

1. Extraherade samtliga 53 katalogposter till strukturerad form och granskade fält för fält.
2. Sökte igenom `src/**` efter telefonnummermönster utanför katalogen och jämförde med den. Två falska träffar uteslöts manuellt (`0.90625rem` i CSS och ett DOI-suffix `90654`).
3. Kontrollerade 90 unika katalog-URL:er och 418 unika artikel-URL:er med HTTP-uppslag, följde omdirigeringar och mätte antal hopp.
4. Verifierade 8 organisationer mot deras egna webbplatser med renderad hämtning 2026-11-28.
5. Återtestade stickprov av 404-svar med webbläsar-user-agent och full rendering för att skilja äkta döda länkar från bot-blockering.

Inga AI-genererade uppgifter har använts som faktakälla. Där en uppgift inte kunnat styrkas mot en publicerad primärkälla är den märkt 🟡 och inte verifierad.

---

## 10. Leveranser

- `docs/CONTENT_AUDIT.md` — denna rapport
- `docs/SUPPORT_LINES_INVENTORY.csv` — 56 rader: 53 katalogposter plus 3 identifierade luckor, med organisation, telefon, chatt, öppettider, målgrupp, webbplats, primärkälla, verifieringsdatum, status, berörda filer och rekommenderad åtgärd

---

## 11. Fullständig nummer- och tidskontroll mot organisationernas egna sidor (2026-11-28)

Komplettering av avsnitt 5. Samtliga 53 katalogposter kontrollerades mot
organisationens egen webbplats samma dag. Till skillnad från första omgången,
där 8 organisationer hanns med, omfattar denna kontroll alla poster.

### 11.1 Telefonnummer

**Samtliga telefonnummer i katalogen återfinns på respektive organisations egen
webbplats. Inga felaktiga nummer.**

50 unika nummer över 53 poster. 32 poster bekräftades direkt i sidans HTML. 9
krävde renderad hämtning eller en undersida, eftersom numret ligger bakom
JavaScript eller på en annan sida än primärkällan. Ingen avvikelse hittades i
någon av dem.

Nummer som krävde extra steg: Attention (eget nummer på `/npf-linjen/`),
DO (primärkällan 404, numret bekräftat på `/om-do/kontakta-oss/fraga-do`),
Droghjälpen, Jourhavande Medmänniska, Kollegahjälpen, Kyrkans SOS (nummer på
undersidorna, inte på startsidan), RFSL Stödmottagning, Spelberoendes
Riksförbund (Stockholmsnumret skrivs med mellanslag runt bindestrecket),
Vi som förlorat barn.

### 11.2 Tjänst som upphört

**RFSL Ungdoms stödchatt är permanent stängd sedan hösten 2026.**

> "CHATTEN ÄR PERMANENT STÄNGD — Sedan hösten 2026 är vår stödchatt stängd."
> — https://rfslungdom.se/hbtqia/stod/chatten/ (sidan uppdaterad 2026-09-29, hämtad 2026-11-28)

Katalogen angav chatten som öppen måndagar 18–20 i två poster. En ung
hbtqia-person som följde den uppgiften mötte en stängd tjänst. Bedöms som det
allvarligaste fyndet i denna omgång.

Åtgärdat: `rfsl-ungdoms-stodchatt` satt till `status: "retired"` och
`metadata.supportLine: false`; den stängda chatten borttagen från
`rfsl-ungdom-transammans`, som behåller Transformering och Transammans.

`/stodlinjer/rfsl-ungdoms-stodchatt/` finns inte längre i bygget, eftersom
routen bara genererar poster med `status: "active"`. Gamla länkar och
sökresultat pekar därför på en sida som inte byggs. Åtgärdat 2026-11-29 med
`src/pages/stodlinjer/rfsl-ungdoms-stodchatt.ts`, som svarar 301 till
`/stodlinjer/rfsl-ungdom-transammans/` — samma organisation, samma målgrupp,
och det stöd från RFSL Ungdom som faktiskt finns kvar. Samma mönster som
`frisk-fri.ts`. Omdirigeringen kontrolleras av
`scripts/verify-gsc-404-redirects.mjs`, så den kan inte tas bort obemärkt.

### 11.3 Felaktiga öppettider — åtgärdade

| Post | Katalogen angav | Organisationens egen sida | Källa |
|---|---|---|---|
| Invidzonen | Chatt tors och sön **21–22** | "Varje torsdag och söndag är chatten öppen mellan klockan **19.00 och 21.00**" | invidzonen.se/vart-stod/chatt/ |
| Droghjälpen | Måndag **9–19**, torsdag 9–16 | "öppet helgfria måndagar och torsdagar **kl. 9-16**" | droghjalpen.se |
| SHEDO | Chatt mån, tis, **ons**, sön 20–22 | "måndag, tisdag och söndag kl. 20-22" | shedo.se/stod/ |
| Välj att sluta | Telefon **vardagar** 8:30–16 | "Monday to Thursday from 8:30 to 16:00 and **13:00 to 16:00 on Fridays**" | valjattsluta.se/eng/ |
| Attention NPF-linjen | Måndag **11–13** | "Måndagar : kl. **11.30-13.30**" | attention.se/npf-linjen/ |
| Ätstörningslinjen | Extra tider **fre 12:15–13:15** och **sön 20–21** | Finns inte på sidan | friskfri.se/fa-stod/telefonlinjer/ |
| Närståendelinjen | Saknade **tis 9–10** | "Tisdag: **9-10** och 19-20" | friskfri.se/fa-stod/narstaendelinjen/ |
| Frisk & Fri chatt | Saknade **tis 12–13** | "Tisdagar: **12-13** och 20-21" | friskfri.se/fa-stod/chatt/ |
| Brottsofferjouren | Sommartiderna (juni–juli, vardagar 9–19) låg kvar som året-runt-tider | Endast ordinarie tider för 2026 | brottsofferjouren.se/om-oss/kontakt/ |

Välj att sluta fick också chattens fredagstid 8:30–13 tillagd, och Frisk & Fri
noteringen att chatten är stängd alla helgdagar.

### 11.4 Påståenden utan källstöd — åtgärdade

- **Killar.se** angavs med chatt sön–tors 19–22. Killar.se publicerar inte
  längre fasta tider: *"Chatten är öppen flera kvällar i veckan. Du ser aktuella
  tider högst upp på sidan."* De fasta tiderna är borttagna och ersatta med
  organisationens egen formulering. Kontrollerat både med renderad hämtning och i
  webbläsare — inga klockslag publiceras på sajten.
- **Anonyma Narkomaner** angavs som öppen dygnet runt (P1-1 i avsnitt 3).
  Bekräftat igen: nasverige.org anger "bemannad alla dagar" utan klockslag.
  Tiderna är borttagna.
- **Attentions anhörigtelefon** fanns i katalogen med egna telefontider. Den
  kanalen finns inte längre på Attentions webbplats; anhörigstödet är i dag ett
  frågeformulär med svar inom 72 timmar. Telefonposten är borttagen och
  e-postkanalen ersatt med formuläret.
- **PrevenTell** angav "De utökade öppettiderna gäller i nuläget året ut", ett
  tidsbundet påstående som inte längre står på källan och som blir falskt efter
  2026-12-31. Borttaget. Dygnetrunt-posten på samma nummer är omdöpt till
  "Telefonsvarare" med organisationens egen formulering om återuppringning, så
  att den inte kan läsas som bemannad linje.

### 11.5 Trasiga primärkällor — åtgärdade

- **1177** — primärkällan satt i en **oändlig omdirigeringsslinga** mellan
  `/om-1177/...` och `/om-1177-vardguiden/...`. Verifierat med 50 hopp i curl och
  med renderad hämtning (`ERR_TOO_MANY_REDIRECTS`). Både numren och dygnet
  runt-tillgängligheten är korrekta; bara länken var död. Ersatt med
  `ring-1177--fa-sjukvardsradgivning-dygnet-runt/`.
- **DO** — primärkällan gav 404. Ersatt med `/om-do/kontakta-oss/fraga-do`, som
  bekräftar både nummer och tider. DO har även ett kostnadsfritt nummer,
  020-36 36 66, som saknas i katalogen. Inte tillagt här, eftersom posten är
  märkt som myndighet och inte stödlinje.
- **Attention**, **Kyrkans SOS**, **Välj att sluta** — primärkällorna pekade på
  sidor som inte innehåller uppgifterna (översiktssida, startsida utan nummer
  respektive den engelska sidan). Alla tre pekar nu på rätt sida, med den gamla
  som `secondaryUrl`.

### 11.6 Kvarstår — källan motsäger sig själv

**SPES stödchatt.** Organisationens egen webbplats anger två olika tider:

- Brödtexten på stödsidan: *"Spes Stödchatt, som har öppet onsdagar och söndagar 18:30-20:00"*
- Sidfotsmenyn på samma sida: *"Stödchatt (ons & sön 19–21)"*

Katalogen anger 19–21. Vilken uppgift som är aktuell går inte att avgöra ur
källan, och gissning är inte ett alternativ. Telefonlinjen är verifierad
(alla dagar 19–22). **Rekommendation:** fråga SPES direkt och uppdatera då
`lastVerified` i samma ändring.

### 11.7 Verifieringsdatum

28 poster där både nummer och angiven tillgänglighet bekräftats utan avvikelse
fick `lastVerified: 2026-11-28`. Poster där numret bekräftats men tillgängligheten
inte kunnat kontrolleras fullt ut behöll sitt tidigare datum med avsikt:
Socialstyrelsen, Folkhälsomyndigheten, Tryggare Sverige, Spelberoendes
Riksförbund, Gamblers Anonymous, SPES, Randiga Huset, Transformering och WONSA.

---

## 12. Backlog efter första lokala verksamheten (2026-12-16)

Behandlingsgruppen för drogproblem (Göteborgs Stad) lades till som katalogens
första lokala verksamhet. Posten fungerar, men den gör tre begränsningar i
plattformen synliga. Ingen av dem är åtgärdad — de ligger här som framtida
förbättringar, i den ordning de bör tas.

### 12.1 Geografisk filtrering för lokala stödverksamheter

**Problem:** Katalogen är byggd för rikstäckande resurser. Fram till nu hade
varje post `accessibility.region: "sweden"`. Startsidan sorterar på `featured`,
`display.priority` och namn — ingenstans på ort. En besökare i Malmö ser därför
en mottagning som bara tar emot folk som bor i Göteborg.

**Omfattning:** Med en enda lokal post är effekten försumbar. Vid fem till tio
blir den ett verkligt problem: lokala poster konkurrerar om samma utrymme som
de nationella jourerna utan att läsaren kan se skillnaden.

**Riktning:** `accessibility.region` finns redan i schemat och är rätt plats att
bygga på. Det som saknas är ett filter i gränssnittet, en gruppering som skiljer
"Hela Sverige" från en ort, och en signal på kortet i listan — inte bara på
detaljsidan. Rangordningen i `supportLineSearch.ts` bör samtidigt väga ner en
lokal post för en fråga som inte nämner orten.

### 12.2 Strukturerade adressfält och schema.org-markup

**Problem:** Schemat i `src/content.config.ts` har inget adressfält. En
mottagning med en dörr att gå in genom är inte samma sak som en telefonlinje.
Besöksadressen ligger i dag i `accessibility.notes` som löptext — läsbart, men
inte strukturerad data.

**Följd:** `StructuredData.astro` genererar `Service` utan adress. En lokal
verksamhet borde beskrivas som `LocalBusiness` eller `MedicalClinic` med
`address`, `geo` och `openingHoursSpecification`, vilket är det som gör den
synlig i lokal sökning och på karta.

**Riktning:** Ett valfritt `location`-objekt i schemat (gatuadress, postnummer,
ort, eventuellt koordinater), renderat i detaljsidan, och en utökning av den
strukturerade datan för poster som har det. Fältet ska vara valfritt — de allra
flesta posterna är telefonlinjer utan besöksadress.

### 12.3 Rubrikhierarkin hoppar H1 → H3

**Problem:** `SupportLineDetail.astro` inleder varje sektion med `<h3 class="section__h">`
direkt under sidans `<h1>`. Nivå 2 hoppas över på samtliga stödlinjesidor.

**Följd:** En skärmläsaranvändare som navigerar via rubriklistan får en nivå
som inte motsvarar innehållets struktur. WCAG 2.1 pekar ut detta under 1.3.1
Information och relationer.

**Riktning:** Byt `h3` mot `h2` i sektionsrubrikerna och kontrollera att
`.section__h` behåller sin typografi oberoende av taggen. Ändringen rör alla
stödlinjesidor samtidigt, vilket är skälet att den inte gjordes i samband med
den nya posten: den hör hemma i en egen ändring med egen visuell kontroll.

### 12.4 Startsidans kortfilter viker inte å, ä och ö — åtgärdat 2026-12-21

**Åtgärdat:** `data-search` och söksträngen viks nu båda genom `foldSwedish`. Mätt
lokalt efter ändringen: `självmord` och `sjalvmord` ger båda 11 kort. Texten
nedan beskriver läget före ändringen.

**Problem:** `src/pages/index.astro` filtrerar stödlinjekorten med en rak
delsträngsjämförelse (`(card.dataset.search ?? "").includes(query)`, rad ~816).
Söksträngen gemenomvandlas men viks inte. `foldSwedish` i
[`src/lib/searchText.ts`](../src/lib/searchText.ts) finns och används av både
artikelsökningen på samma sida och `supportLineSearch.ts`, men inte här.

**Följd:** Samma sökning ger olika resultat beroende på om läsaren skriver
svenska tecken eller inte. Uppmätt i produktion 2026-12-16, 52 kort:

| Sökord | Med å/ä/ö | Utan |
| --- | --- | --- |
| självmord | 11 | 3 |
| ångest | 12 | 4 |
| äldre | 1 | 0 |
| göteborg | 1 | 0 |

Den som skriver `sjalvmord` — för att tangentbordet saknar tecknen, för att
det går fortare, eller för att hen stavar på det sättet — ser åtta stödlinjer
färre än den som skriver `självmord`. På den här sajten är det skillnaden
mellan att hitta hjälp och att tro att den inte finns.

**Riktning:** Vik både `data-search`-strängen och söksträngen genom
`foldSwedish` innan jämförelsen, på samma sätt som artikelsökningen redan gör.
Ändringen är liten men rör sökvägen för hela startsidan och bör ha egna
testfall innan den släpps.

### 12.5 Den flytande knappen täcker kortyta under scroll

**Problem:** Stödkompassens knapp är `position: fixed`. När sidan rullar
passerar korten under den, och den täcker en 50×50-ruta av det kort som råkar
ligga där — ibland en korttitel eller en öppettidsknapp.

**Följd:** Begränsad. Ytan krymptes från 228×50 till 50×50 (från 49 % till
13 % av en telefons bredd) i 447b232, sökrutan ligger aldrig under knappen,
och vid sidans slut står ingenting under den. Länkarna som berörs sträcker sig
långt utanför knappen och går att träffa. Men överlappet finns.

**Riktning:** Det här är inneboende i en flytande knapp och går inte att mäta
bort — bara att designa bort. Alternativen är att dölja knappen under
nedåtscroll och ta fram den vid uppåtscroll, eller att flytta ingången till en
fast plats i sidfoten. Båda ändrar beteendet och hör hemma i ett eget beslut,
inte i en städning.

### 12.6 Åtgärdat i samma omgång

Två fynd från samma kontroll gick att laga direkt och ligger i 447b232:

- `--subtle` klarade inte WCAG AA (3,49:1 i ljust läge). Nu 4,62 mot
  bakgrunden och 4,81 mot kortytan i ljust, 4,91 respektive 4,53 i mörkt.
- Korten är grid-objekt med `min-width: auto`, så den bredaste obrytbara raden
  i ett kort dimensionerade hela grid-spåret. Dokumentet blev 461 px brett på
  en 375 px-telefon och hela startsidan scrollade i sidled med kapad
  korttext. `min-width: 0` på `.card` tog bort det; överskottet är nu 0 px vid
  320, 375 och 390 px.

### 12.7 Tre ekonomiposter från v1 som saknas i katalogen

**Problem:** Följande fanns i v1-katalogen men hittas inte bland v2:s poster
vid jämförelse på namn och webbdomän (2026-12-16):

- Kronofogdens kundservice
- Kommunal budget- och skuldrådgivning
- Konsumentverkets vägledning

**Följd:** Ekonomiskt stöd nämns i artiklarna men går inte att hitta som
egna poster i katalogen.

**Riktning:** Verifiera varje post mot aktuell officiell källa före
publicering, med `source.primaryUrl` och `metadata.lastVerified`. Återanvänd
inte kontaktuppgifter från v1 utan verifiering. Kontrollera dubbletter, och
sätt `metadata.supportLine: false` där det är en myndighet eller rådgivning
och inte en stödlinje. Den kommunala rådgivningen skiljer sig mellan
kommuner och har inget gemensamt nummer att utgå från utan källa.

v1 finns kvar som historiskt arkiv i GitHub-repot
`YouTubeRobski87/stodlinjer`.

### 12.8 Roadmappunkter från 2026-12-21

Kodpunkterna 2, 3, 4, 7 och 8 i listan över kvarstående arbete är gjorda: synlig
kontrolldatering och felrapportering, öppettidslogik (säsong, röda dagar,
midnatt), snabbutgång, öppen information om avsändaren och snabbval i
filtreringen. Det som återstår:

- **Fullständig kontroll av alla 52 poster mot officiella sidor** (källa,
  kontrolldatum, nästa kontroll). Ligger i roadmapens SL0.5. Vid
  genomgången 2026-12-21 hade nio aktiva poster `lastVerified` 2026-06-04 eller
  2026-06-05 och därmed passerat sitt planerade `nextReview` (sex månader).
- **SPES öppettider:** "första söndagen i månaden öppet till 22:00" finns bara
  som fritext och modelleras inte; statusen utgår från ordinarie tider. SPES
  chatt anger dessutom två olika tider (18:30–20:00 respektive 19–21) som måste
  avgöras mot källan.
- **Helgdagsregler saknas för poster där källan är tyst.** Statusen visas då som
  osäker ("Helgdag – kontrollera tider") i stället för öppet. Varje post som får
  ett uttryckligt `holidays: "open" | "closed"` från källan blir säkrare.
- **Finansiering** saknas på Om-sidan. Texten måste komma från ägaren; ingenting
  är påhittat i sidan.
- **MittPsyke (annan sajt, inte detta repo):** förtydliga formuleringen om
  anonymitet (punkt 5) och reglage för AI-minne (punkt 6).
