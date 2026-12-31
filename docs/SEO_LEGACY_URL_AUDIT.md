# SEO-inventering: äldre artiklar och 301

Granskad 2026-12-31. Prioritet P1. Repository: `YouTubeRobski87/stodlinjer-v2`.
Bas: `b7d29c109291ceac7527690a7d7b49a1fc365c31` (origin/main).
Arbetsbranch: `codex/seo-legacy-redirects`. Ändringen är inte driftsatt.

## Den rapporterade adressen

`/artiklar/samtalsstod/vad-sager-jag-nar-en-man-berattar-att-han-sjalv-ar-utsatt-for-vald-i-en-nara-relation/`

Produktionen svarade 404. Den äldre artikeln finns i arkivet som
`src/artiklar/samtalsstod/2025-11-13-vad-sager-jag-nar-en-man-berattar-att-han-sjalv-ar-utsatt-for-vald-i-en-nara-relation.md`.
Det är inte samma text under en identisk titel i v2. Motsvarande publicerade
ämnesartikel är **Män som utsätts för våld i nära relationer – tystnaden få bryter**:

`/artiklar/mans-halsa/man-som-utsatts-for-vald-i-nara-relationer/`

En explicit 301 leder direkt dit, med eller utan avslutande snedstreck. Målet
ger 200, finns i sitemap och har en canonical till sig självt. Artikeltext och
kontaktuppgifter ändras inte. Ingen generell startsidesomdirigering införs.

## Underlag och avgränsning

- Arkiv: [YouTubeRobski87/stodlinjer vid 5149cac](https://github.com/YouTubeRobski87/stodlinjer/tree/5149cac60cc84474d8217353f66c581d59904148).
  Träd: `c7f5cbfa81240019e1250a65c500a16543c28381`.
- Samtliga 96 Markdown-filer under arkivets `src/artiklar/` har lästs för
  titel, beskrivning och innehåll. De 58 äldre kopiorna under rotens `artiklar/`
  tillför inga unika artikeladresser.
- URL-regeln kontrollerades i arkivets `src/artiklar/artiklar.json`,
  `eleventy.config.js` och `scripts/generate-content-index.js`: datum-prefixet
  i filnamnet ingår inte i artikeladressen. Ingen generell datum-/slugregel gissas.
- Artikelvägar i v2:s historik på origin/main kontrollerades; inga ytterligare
  borttagna Markdown-vägar identifierades där.
- Befintliga middleware-/GSC-alias är också kvar. Ett äldre artikelalias,
  `/artiklar/fordjupning/nar-ska-jag-ringa-90101`, finns i den tidigare
  omdirigeringslistan men inte bland de 96 arkivfilerna; det bevaras.
- [Maskinläsbar inventering](SEO_LEGACY_URL_INVENTORY.json) innehåller varje
  arkivadress, källfil, titel, valt mål eller uttrycklig avsaknad av ersättare,
  samt uppmätt produktionsstatus före ändringen.

Gamla kontaktuppgifter eller medicinska påståenden har inte återpublicerats.
Ett ämnesmässigt granskat mål är inte ett påstående att texterna är identiska.
Detta är en full inventering av det angivna arkivunderlaget, inte ett bevis för
alla URL:er som någonsin funnits i Googles index. GSC-export/serverloggar från
tidigare publiceringar har inte varit tillgängliga och ingen trafikeffekt mäts här.

## Resultat före och efter lokalt

| Kontroll | Produktion före ändring | Lokal byggd server med ändringen |
| --- | --- | --- |
| De 96 arkivadresserna | 22 med 301, 74 med 404 | 62 med 301, 34 med 404 |
| Nya 301 till motsvarande artiklar | Saknas för 40 adresser | 40, inklusive det rapporterade felet |
| Hela explicita omdirigeringslistan | 29 alias | 69 alias, befintliga mål bevarade |
| Sitemap | 233 unika URL:er | 233 unika URL:er |
| Sitemap-sidornas HTTP/canonical/indexerbarhet | Alla 233: 200, canonical till rätt www-adress, inte noindex | Alla 233: samma godkända kontroller |
| Unika interna länkvägar i sitemap-sidornas HTML | 231, alla 200 | 231, alla 200 |
| robots.txt och sitemap.xml | 200, rätt sitemapreferens | 200, rätt sitemapreferens |

Buildens befintliga SEO-kontroll granskar dessutom 235 HTML-sidor, inklusive
interna länkar, metabeskrivningar, canonical och social metadata. GA4-kontrollen
omfattar 236 genererade sidor. Dessa mängder skiljer sig från sitemapens avsiktligt
indexerbara URL:er; skillnaden är inte saknade sitemap-poster.

Omdirigeringarna är exakta och går direkt till publicerade mål, utan kedjor för
de normala adresserna med/utan slutstreck. Tekniska 410-svar, äldre
stödlinjeredirects och riktiga 404-svar bevaras. Astro normaliserar upprepade
snedstreck före middleware; en sådan felbildad variant kan därför få ett extra
normaliseringshopp. Detta ändrar inte de inventerade adressernas direkta 301.

## Återstående redaktionella luckor

34 arkivadresser saknar tillräckligt nära ersättare och får fortsatt riktig 404
med noindex och tillgängliga mänskliga kontaktvägar. Det gäller bland annat
specifika frågor om stödlinjernas anonymitet, samtalslängd, kostnad och
telefonnummerpresentation, samt vissa texter om empati, anknytning och sorg.
En generell omdirigering skulle ge fel svar eller skapa en soft 404. Se alla
poster med `decision: no-close-replacement` i inventeringen.

Tre äldre query-adresser identifierades även i offentliga sökresultat:

- `/artiklar/?post=anonymt-stod-vs-vardkontakt`
- `/artiklar/?post=forsta-steget-till-psykiskt-stod`
- `/artiklar/?post=satta-granser`

De ger 200 men canonical till `/artiklar/`, utan återställd artikelväljare.
Ursprunglig ID-till-artikel-koppling är inte belagd i det lästa arkivet. Ingen
301 har gissats från enbart query-ID:t. De ligger uttryckligen som
`needs-original-id-map` i inventeringen för uppföljning med äldre export/GSC.
De ingår inte i de 96 filbaserade adressernas statusräkning.

Ett befintligt mål behöver också redaktionell granskning:
`/artiklar/faq/sparas-samtalet-nagonstans-efterat/` leder redan till
`/integritetspolicy/`. Arkivtexten handlar om stödorganisationers samtal medan
målet beskriver själva webbplatsens behandling av data. Den befintliga 301:an
bevaras i denna PR; en korrekt specifik ersättare bör beslutas utan att lova
att alla stödorganisationer har samma lagringsvillkor.

Rekommenderad uppföljning: jämför GSC:s indexerade/404-URL:er och inkommande
länkar med inventeringen, prioritera de 34 luckorna efter faktisk trafik och
ta fram specifika ersättningsartiklar där behov finns. Inga trafikvärden hittas på.

## Helgdagsvarningen på felsidor och tomma sökresultat

`HelpContacts.astro` använder den verifierade katalogens `availabilityNote`.
Adaptern lade tidigare till samma helgdagsvarning på varje post och kontakt,
även när just kontaktvägen hade verifierat `schedule.yearRound`.

Nu bedöms varningen per kontaktmetod:

- Ett verifierat året om-schema får inte den missvisande generella varningen.
- En annan kontakt hos samma organisation ärver inte detta belägg.
- Motstridig källa får fortsatt varning; daterade undantag följer fortfarande med.
- Kontaktvägar utan året om-belägg behåller osäkerhetstexten.
- Meddelandekanaler behandlas inte som garanterat bemannat stöd.

Inga telefonnummer, tider, källor, granskningsdatum eller schemabeslut ändras.
Kalenderlogik och den skärpta nattspillsregeln är oförändrade. Testerna täcker
verifierad telefon, blandade kanaler och källkonflikt. Felsidans webbläsartest
kontrollerar varningen mot de faktiska posterna utan JavaScript, även vid 320 px.

## Reproduktion och verifiering

Node 24. Befintliga lokala beroenden återanvändes via en ignorerad node_modules-
junction; inga beroenden eller låsfiler ändrades. Den ursprungliga arbetskopians
SL0.4-arbete har inte inkluderats. Rapport och inventering har egna gitignore-
undantag; övriga docs-regler är kvar.

```powershell
npm run check
npm run test
npm run build
npm run test:redirects
npm run test:search:browser
npm run test:hours:browser
$env:TEST_REAL_GTAG='0'
npm run test:analytics
git diff --check
```

Samtliga kommandon ovan passerade lokalt. Check: 108 filer, 0 fel/varningar.
Katalog/sök: 64 fall; därutöver passerade befintliga tester och fyra nya
redirectgrupper. HTTP-testet startar egen lokal produktionsserver på port 4397,
kontrollerar alla 69 alias med och utan slutstreck och kräver 200 utan följdredirect
på målen. Det kör också hela inventeringen, sitemap och interna länkar mot
lokal server. Öppettidernas browserkontroll passerade 5/5 fall; GA4 passerade
utan omkörning. Kontrollerna skickar inga betalda AI-anrop eller analyticsmätningar.

PR-workflow kör nu även HTTP-redirectkontrollen och det befintliga sök-/404-
webbläsartestet. Därmed testas middleware och felsidan, inte bara aliasobjektet.

För ny skrivskyddad produktionsinventering:

```powershell
npm run audit:legacy-urls -- --output .astro/seo-live-audit.json
```

Skriptet använder fyra samtidiga GET-anrop och följer inte omdirigeringar.
`--base-url http://127.0.0.1:4397 --expect-migrations` kräver i stället den
nya mappningen lokalt. Genererade rårapporter ligger i ignorerad `.astro/`.
Inga fel ska beskrivas som rättade i produktion innan PR:n granskats, mergats
och driftsättningen verifierats separat. Ingen automatisk merge eller deploy ingår.

## Redaktionell backlog inför merge av PR 30

Status: öppna redaktionella uppgifter. Ansvar: redaktionen; teknisk uppföljning
när ett innehållsbeslut och ett verifierat mål finns. Ingen av posterna nedan
markeras som återställd genom denna PR. Inga trafikvärden eller prioriteringar
mellan enskilda adresser är belagda utan GSC/export.

### E01–E34: arkivadresser som fortsatt ger 404

Varje rad är ett separat återpublicerings-/ersättningsbeslut. Hämta GSC-data om
visningar, klick och inkommande länkar; kontrollera originalets målgrupp och
sökavsikt; besluta om en uppdaterad egen artikel, en belagd nära ersättare med
specifik 301 eller fortsatt riktig 404. Återpublicera inte äldre kontaktuppgifter
eller sakpåståenden utan aktuell granskning. Klart först när redaktionen har
godkänt innehållet och eventuell 301 har ett direkt 200-mål med rätt canonical,
sitemap och interna länkar. Ingen generell startsidesredirect.

| ID | Ursprunglig titel | Äldre adress (404) |
| --- | --- | --- |
| E01 | Stress vs. Ångest – Skillnader och Likheter i Kropp och Sinne | `/artiklar/fakta-myter/stress-vs-angest-skillnader-och-likheter-i-kropp-och-sinne/` |
| E02 | Myten ”Barn förstår inte sånt här.” – Sanningen om Barns Känslighet | `/artiklar/fakta-myter/myt-barn-forstar-inte-sant-har/` |
| E03 | Myten ”Våld sker bara i vissa typer av relationer.” – Sanningen om Våldets Verkliga Omfång | `/artiklar/fakta-myter/myt-vald-sker-bara-i-vissa-relationer/` |
| E04 | Myten ”Man måste vara ‘tillräckligt dålig’ för att ringa en stödlinje.” | `/artiklar/fakta-myter/myt-man-maste-vara-tillrackligt-dalig-for-att-ringa-en-stodlinje/` |
| E05 | Myten att naturliga droger är ofarliga - Sanningen om cannabis, kratom och andra substanser | `/artiklar/fakta-myter/myten-naturliga-droger-ar-ofarliga-sanningen-om-cannabis-kratom-och-andra-substanser/` |
| E06 | Är stödlinjerna professionella eller volontärer? | `/artiklar/faq/ar-stodlinjerna-professionella-eller-volontarer/` |
| E07 | Vad händer om jag inte vågar prata? (tystnadsrätten i samtal) | `/artiklar/faq/vad-hander-om-jag-inte-vagar-prata/` |
| E08 | Kostar det något att ringa? | `/artiklar/faq/kostar-det-nagot-att-ringa/` |
| E09 | Kan jag ringa om jag bara är ”lite” orolig? | `/artiklar/faq/kan-jag-ringa-om-jag-bara-ar-lite-orolig/` |
| E10 | Kan jag ringa anonymt om brott, hot eller våld? | `/artiklar/faq/kan-jag-ringa-anonymt-aven-om-jag-pratar-om-brott/` |
| E11 | Vad händer om jag börjar gråta under samtalet? | `/artiklar/faq/vad-hander-om-jag-borjar-grata-under-samtalet/` |
| E12 | Kan jag ringa fast jag inte vet vad jag ska säga? | `/artiklar/faq/kan-jag-ringa-fast-jag-inte-vet-vad-jag-ska-saga/` |
| E13 | Ser stödlinjen mitt nummer? | `/artiklar/faq/ser-stodlinjen-mitt-nummer/` |
| E14 | Vad händer efter att jag lagt på? | `/artiklar/faq/vad-hander-efter-att-jag-lagt-pa/` |
| E15 | Vilken stödlinje ska jag ringa om jag inte vet vad jag känner? | `/artiklar/faq/vilken-stodlinje-ska-jag-ringa-om-jag-inte-vet-vad-jag-kanner/` |
| E16 | Kan stödlinjen kontakta polisen utan att jag vet om det? | `/artiklar/faq/kan-stodlinjen-kontakta-polisen-utan-att-jag-vet-om-det/` |
| E17 | Finns det en gräns för hur många gånger jag får ringa? | `/artiklar/faq/finns-det-en-grans-for-hur-manga-ganger-jag-far-ringa/` |
| E18 | Hur länge får jag prata – finns det en tidsgräns? | `/artiklar/faq/hur-lange-far-jag-prata-finns-det-en-tidsgrans/` |
| E19 | Måste jag berätta mitt namn när jag ringer? | `/artiklar/faq/maste-jag-beratta-mitt-namn-nar-jag-ringer/` |
| E20 | Kan de som svarar se mitt nummer? | `/artiklar/faq/kan-de-som-svarar-se-mitt-nummer/` |
| E21 | Kan mina föräldrar få reda på att jag ringt om jag är under 18? | `/artiklar/faq/kan-mina-foraldrar-fa-reda-pa-att-jag-ringt-om-jag-ar-under-18/` |
| E22 | Är Samtalen anonyma när jag söker stöd? | `/artiklar/faq/ar-samtalen-anonyma-nar-du-soker-stod/` |
| E23 | Empatins anatomi - Så fungerar förmågan att känna med andra och varför den tystnar vid utmattning | `/artiklar/fordjupning/empatins-anatomi-sa-fungerar-formagan-att-kanna-med-andra/` |
| E24 | Trygghet, Anknytning och Hjärnans Resiliens - Varför relationer är en biologisk nödvändighet | `/artiklar/fordjupning/trygghet-anknytning-och-hjarnans-resiliens-varfor-relationer-ar-en-biologisk-nodvandighet/` |
| E25 | Ensamhetens Fysiologi - Hur hjärnan reagerar på brist på social anknytning | `/artiklar/fordjupning/ensamhetens-fysiologi-hur-hjarnan-reagerar-pa-brist-pa-social-anknytning/` |
| E26 | Ensamhetens psykologi - Varför det gör så ont och dess funktion som varningssignal | `/artiklar/fordjupning/ensamhetens-psykologi-varfor-det-gor-sa-ont-och-dess-funktion-som-varningssignal/` |
| E27 | Hur gör jag när jag är ensam och dagarna flyter ihop? | `/artiklar/handlingsguider/nar-ensamheten-far-dagarna-att-flyta-ihop/` |
| E28 | När du behöver avsluta en osund relation — en praktisk väg genom processen | `/artiklar/handlingsguider/nar-du-behover-avsluta-en-osund-relation-en-praktisk-vag-genom-processen/` |
| E29 | Sekretess, tystnadsplikt och anonymitet – vad gäller när jag söker hjälp? | `/artiklar/rattigheter-skydd/sekretess,-tystnadsplikt-och-anonymitet-vad-galler-nar-jag-soker-hjalp/` |
| E30 | Vad får personalen säga vidare – och till vem? | `/artiklar/rattigheter-skydd/vad-far-personalen-saga-vidare-och-till-vem/` |
| E31 | Vad säger jag när någon blir arg eller drar sig undan? | `/artiklar/samtalsstod/vad-sager-jag-nar-nagon-blir-arg-eller-drar-sig-undan/` |
| E32 | Vad säger jag när jag måste avsluta ett svårt samtal? | `/artiklar/samtalsstod/vad-sager-jag-nar-jag-maste-avsluta-ett-svart-samtal/` |
| E33 | Vad säger man till någon i sorg efter ett dödsfall? | `/artiklar/samtalsstod/vad-sager-jag-nar-nagon-ar-i-djup-sorg-efter-ett-dodsfall/` |
| E34 | Vad säger jag till en man som är rädd för att han ska skada någon han älskar? | `/artiklar/samtalsstod/vad-sager-jag-till-en-man-som-ar-radd-for-att-han-ska-skada-nagon-han-alskar/` |

### Q01–Q03: äldre query-adresser

| ID | Adress | Verifierat nuläge | Nästa steg |
| --- | --- | --- | --- |
| Q01 | `/artiklar/?post=anonymt-stod-vs-vardkontakt` | 200, canonical till artikelöversikten | Belägg originalets ID/artikel-koppling i äldre export eller GSC och jämför innehåll/målgrupp. |
| Q02 | `/artiklar/?post=forsta-steget-till-psykiskt-stod` | 200, canonical till artikelöversikten | Samma krav; gissa inte ett mål utifrån query-ID. |
| Q03 | `/artiklar/?post=satta-granser` | 200, canonical till artikelöversikten | Samma krav; rätt artikel är ännu inte styrkt. |

Klart när varje ursprunglig artikel är identifierad och fått ett dokumenterat
beslut: specifik 301 till motsvarande publicerade artikel eller uttryckligen
kvarstående lucka. Att översikten svarar 200 betyder inte att artikeln återställts.

### M01–M07: målgrupp, perspektiv och innehållstäckning

Ämneslikhet innebär inte identisk text eller sökavsikt. Följande skillnader är
identifierade i arkivtexter och v2-texter; dessa är öppna granskningspunkter,
inte påståenden om att alla behov redan täcks. Samtliga exakta källa–mål-par
finns i inventeringen och `src/data/legacyRedirects.json`.

| ID | Äldre artikel/alias och nuvarande mål | Skillnad att besluta om |
| --- | --- | --- |
| M01 | `/artiklar/samtalsstod/vad-sager-jag-nar-en-man-berattar-att-han-sjalv-ar-utsatt-for-vald-i-en-nara-relation/` → `/artiklar/mans-halsa/man-som-utsatts-for-vald-i-nara-relationer/` | Originalet vägleder den som lyssnar; målet talar främst till den utsatta mannen. Granska behovet av ett särskilt avsnitt för den som tar emot berättelsen. |
| M02 | `/artiklar/samtalsstod/vad-sager-jag-nar-en-man-tycker-att-det-ar-svagt-att-be-om-hjalp/` → `/artiklar/mans-halsa/far-man-ma-daligt/` | Bemötandestöd för någon annan blir stöd till mannen själv. Bedöm om konkreta samtalsråd behöver egen text. |
| M03 | `/artiklar/fordjupning/valdets-cykel-hur-kontroll-och-hopp-skapar-normalisering/` och `/artiklar/fordjupning/varfor-lamnar-man-inte-bara-psykologin-bakom-att-stanna/` → `/artiklar/kvinnors-halsa/varfor-lamnar-man-inte-bara/` | Generella våldsperspektiv leder till kvinnors hälsa och en text som inleder med ”hon”. Bedöm täckning för män, andra kön och närstående; ämnet överlappar men målgruppen är inte identisk. |
| M04 | `/artiklar/handlingsguider/hur-du-forbereder-dig-infor-svara-samtal-checklista-och-mall/` och `/artiklar/handlingsguider/handbok-for-svara-samtal-konsten-att-forbereda-sig-for-kansliga-amnen/` → `/artiklar/att-vara-anhorig/att-stotta-utan-att-fixa/` | Bred samtalsförberedelse/checklista blir anhörigstöd med fokus på närvaro. Granska om mall och förberedelsesteg behöver återställas separat. |
| M05 | `/artiklar/fakta-myter/myt-det-ar-meningslost-att-hjalpa-nagon-som-inte-vill-ha-hjalp/` → `/artiklar/att-vara-anhorig/att-inte-kunna-radda-nagon/` | Mytbemötande om att erbjuda hjälp blir en text om hjälparens gränser och kontroll. Bedöm att uppmuntran till stöd och hjälparens begränsningar får rätt balans. |
| M06 | `/artiklar/faq/sparas-samtalet-nagonstans-efterat/` → `/integritetspolicy/` (befintlig 301) | Originalet gäller stödorganisationernas samtal, målet webbplatsens egen databehandling. Ta fram en specifik ersättare eller ompröva redirecten; lova inte en gemensam lagringspolicy för olika organisationer. |
| M07 | Övriga par i inventeringen med `target` | Genomför redaktionell kontroll av läsarens roll, ålders-/könsperspektiv och specifik frågetäckning även där ingen särskild skillnad listats ovan. Den tekniska 301-kontrollen avgör inte redaktionell likvärdighet. |

Klart när redaktionen har dokumenterat beslut per granskat par och eventuell
innehållskomplettering eller ändrad specifik redirect har testats separat.
Inga artikeltexter eller redirectmål ändras genom denna dokumentationskomplettering.
