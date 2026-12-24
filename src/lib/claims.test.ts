// Guards the site's own wording. Per-line facts come from the records; the
// pages around them must not promise anonymity or link nowhere.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL("../", import.meta.url));
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
const files = ["pages", "components", "layouts"]
  .flatMap((dir) => walk(join(SRC, dir)))
  .filter((f) => /\.(astro|ts)$/.test(f) && !f.includes("mockups"));
const text = files.map((f) => [f, readFileSync(f, "utf8").replace(/\s+/g, " ")] as const);

const find = (pattern: RegExp) => text.filter(([, t]) => pattern.test(t)).map(([f]) => f);

test("no blanket anonymity promise in the site's own copy", () => {
  // Case-sensitive "Du": "det betyder inte att du är helt anonym" is allowed.
  assert.deepEqual(find(/Du (kan vara|är) helt anonym|[Aa]nonymt,? (och )?kostnadsfri/), []);
});

test("no placeholder links in link lists", () => {
  // href="#" in markup templates is filled in by script; a list entry is not.
  assert.deepEqual(find(/href: "#"/), []);
});

test("the About page states funding and listing as the current situation", () => {
  const [, about] = text.find(([f]) => f.endsWith("om.astro"))!;
  assert.match(about, /för närvarande kostnadsfritt för verksamheter att listas/);
  assert.match(about, /skyddar inte mot digital spårning/);
});

test("fonts come from the site itself, and the policy does not say otherwise", () => {
  assert.deepEqual(find(/jsdelivr/i), []);
  const css = walk(join(SRC, "styles")).map((f) => readFileSync(f, "utf8")).join("\n");
  const sources = [...css.matchAll(/url\(\s*["']?([^"')]+)/g)].map((m) => m[1]);
  assert(sources.some((s) => s.startsWith("/fonts/")));
  assert.deepEqual(sources.filter((s) => /^(https?:)?\/\//.test(s)), []);
  assert.doesNotMatch(css, /@import\s+(url\()?["']?https?:/);
});
