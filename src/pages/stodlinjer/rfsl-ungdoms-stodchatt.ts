// RFSL Ungdoms stödchatt är permanent stängd sedan hösten 2026, och posten
// (src/content/support-lines/rfsl-ungdoms-stodchatt.json) har därför
// `status: "retired"` och byggs inte längre av [slug]-routen. Den som följer
// en gammal länk eller ett sökresultat ska inte mötas av en 404 utan av RFSL
// Ungdoms stöd som faktiskt finns kvar.
//
// Samma mönster som frisk-fri.ts: en namngiven route slår [slug]-routen, och
// `prerender = false` låter Node-adaptern svara med en riktig 301 i stället
// för en meta-refresh-sida.
export const prerender = false;

const TARGET = "/stodlinjer/rfsl-ungdom-transammans/";

export const GET = () =>
  new Response(null, { status: 301, headers: { Location: TARGET } });
