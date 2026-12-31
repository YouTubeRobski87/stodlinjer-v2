// Full HTTP regression against the built production entry, without deployment.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const base = "http://127.0.0.1:4397";
const env = { ...process.env, HOST: "127.0.0.1", PORT: "4397" };
delete env.OPENAI_API_KEY;
const server = spawn(process.execPath, ["server/start.mjs"], { env, stdio: "ignore" });
try {
  for (let attempt = 0; ; attempt++) {
    assert(server.exitCode === null && attempt < 100, "local SEO server did not start");
    if (await fetch(base + "/robots.txt").then(response => response.ok, () => false)) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  for (const command of [
    ["scripts/verify-gsc-404-redirects.mjs"],
    ["scripts/audit-legacy-urls.mjs", "--base-url", base, "--expect-migrations", "--output", ".astro/seo-local-audit.json"],
  ]) {
    const run = spawn(process.execPath, command, { env: { ...env, BASE_URL: base }, stdio: "inherit" });
    const code = await new Promise((resolve, reject) => { run.on("exit", resolve); run.on("error", reject); });
    assert.equal(code, 0, "HTTP SEO regression failed");
  }
} finally { server.kill(); }
