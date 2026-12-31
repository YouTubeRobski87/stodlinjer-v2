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
