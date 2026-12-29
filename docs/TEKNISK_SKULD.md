# Teknisk skuld

Kända svagheter som inte hör till någon pågående ändring. Varje post säger vad
som är fel, hur det visar sig och vad som skulle lösa det. Inget här rör
verifierad data eller akutflödet.

## GA4-samtyckestestet är flaxigt (upptäckt 2026-12-29)

`npm run test:analytics` (`scripts/test-ga4-browser.mjs`) faller ibland i CI på
scenariot "grant, repeated activation, reload, navigation, revoke across tabs"
med `4 !== 6`: det räknar hur många gånger GA4-laddaren begärs över flera
flikar och ser färre förfrågningar än väntat. Samma commit blev grön vid
omkörning utan någon ändring, och felet har inte gått att framkalla lokalt.

Troligen en kapplöpning: testet räknar nätverksförfrågningar efter en
navigering utan att invänta att laddaren hunnit begäras i den nya fliken.
Räkningen är alltså en ögonblicksbild av något som fortfarande pågår.

Konsekvensen är att ett grönt bygge ibland kräver en omkörning, och att en
verklig regression i samtyckesflödet riskerar att avfärdas som "den där
flaxiga testen". Det senare är det allvarliga.

Åtgärden är att låta testet vänta in laddaren per flik i stället för att
räkna direkt efter navigeringen, eller att räkna per flik i stället för
totalt. Ingen ändring av GA4-koden behövs; GA4 är fortsatt avaktiverat i
produktion och den statusen ska inte röras här.
