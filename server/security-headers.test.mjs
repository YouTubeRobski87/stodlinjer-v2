import test from "node:test";
import assert from "node:assert/strict";
import { securityHeaders } from "./security-headers.mjs";

const csp = (url) => securityHeaders(url)["Content-Security-Policy"];

test("vanliga sidor får grundskyddet", () => {
  const h = securityHeaders("/stodlinjer/bris/");
  assert.equal(h["X-Content-Type-Options"], "nosniff");
  assert.equal(h["X-Frame-Options"], "SAMEORIGIN");
  assert.equal(h["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.match(h["Permissions-Policy"], /camera=\(\).*microphone=\(\).*geolocation=\(\)/);
});

test("CSP släpper bara in statistikramen från det andra ursprunget", () => {
  assert.match(csp("/"), /default-src 'self'/);
  assert.match(csp("/"), /object-src 'none'/);
  assert.match(csp("/"), /base-uri 'self'/);
  assert.match(csp("/"), /frame-ancestors 'self'/);
  assert.match(csp("/"), /frame-src https:\/\/stodlinjer-v2-e9ei\.onrender\.com(;|$)/);
  assert.doesNotMatch(csp("/"), /google|jsdelivr|unsafe-eval/);
});

test("statistikramen får bara bäddas in av sajten och behåller sin egen CSP", () => {
  for (const url of ["/analytics-frame.html", "/analytics-frame.html?x=1", "/%61nalytics-frame.html"]) {
    const h = securityHeaders(url);
    assert.equal(h["X-Frame-Options"], undefined, url);
    assert.equal(h["Content-Security-Policy"], "frame-ancestors https://www.stodlinjer.se", url);
  }
});

test("HSTS skickas bara bakom https", () => {
  assert.equal(securityHeaders("/")["Strict-Transport-Security"], undefined);
  assert.equal(securityHeaders("/", "https")["Strict-Transport-Security"], "max-age=2592000");
});

test("trasiga adresser kraschar inte", () => {
  assert.equal(securityHeaders("/%E0%A4%A")["X-Content-Type-Options"], "nosniff");
  assert.equal(securityHeaders(undefined)["X-Content-Type-Options"], "nosniff");
});
