import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { LEGACY_REDIRECTS, legacyRedirect } from "./legacyRedirects.ts";
import inventory from "../../docs/SEO_LEGACY_URL_INVENTORY.json" with { type: "json" };

const reported = "/artiklar/samtalsstod/vad-sager-jag-nar-en-man-berattar-att-han-sjalv-ar-utsatt-for-vald-i-en-nara-relation";
test("reported old article resolves directly to the corresponding published article", () => {
  for (const suffix of ["", "/", "///"]) assert.equal(legacyRedirect(reported + suffix), "/artiklar/mans-halsa/man-som-utsatts-for-vald-i-nara-relationer/");
});
test("all reviewed aliases are exact, internal, permanent destinations without chains", () => {
  assert.ok(Object.isFrozen(LEGACY_REDIRECTS));
  for (const [source, target] of Object.entries(LEGACY_REDIRECTS)) {
    assert.ok(source.startsWith("/") && !source.endsWith("/"));
    assert.ok(target.startsWith("/") && !target.startsWith("//") && target.endsWith("/") && target !== "/");
    assert.equal(legacyRedirect(source + "/"), target);
    assert.equal(legacyRedirect(target), null, `redirect chain: ${source}`);
    if (/^\/artiklar\/[^/]+\/[^/]+\/$/.test(target)) {
      const file = new URL(`../content/articles/${target.slice("/artiklar/".length, -1)}.md`, import.meta.url);
      assert.ok(existsSync(file), target);
      assert.doesNotMatch(readFileSync(file, "utf8"), /^draft:\s*true\s*$/m);
    }
  }
});
test("every historical source is inventoried, including addresses without close replacements", () => {
  assert.equal(inventory.articles.length, 96);
  assert.equal(new Set(inventory.articles.map(row => row.path)).size, 96);
  for (const row of inventory.articles) assert.equal(legacyRedirect(row.path), row.target);
  assert.ok(inventory.articles.some(row => row.target === null));
});
test("unknown, malformed and prototype-like paths never redirect to the homepage", () => {
  for (const path of ["/", "/constructor", "/__proto__", "/artiklar/samtalsstod/unknown/", reported + "-unknown/", "/%ZZ", "//example.org/"]) assert.equal(legacyRedirect(path), null);
  assert.equal(legacyRedirect(reported.replace("samtalsstod", "%73amtalsstod")), LEGACY_REDIRECTS[reported]);
});
