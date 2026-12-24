// Astro lägger till två interna adresser som sajten inte använder. De ska svara
// 404, medan sidor och /api/chat fungerar som vanligt. Kräver ett färdigt bygge.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const port = 4397;
const origin = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ["dist/server/entry.mjs"], {
  env: { ...process.env, HOST: "127.0.0.1", PORT: String(port), OPENAI_API_KEY: "" },
  stdio: "ignore",
});

try {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await fetch(`${origin}/robots.txt`);
      break;
    } catch (error) {
      if (attempt === 50) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  const unused = [
    "/_server-islands/x",
    "/_server-islands/x/",
    "/%5Fserver-islands/x",
    "//_server-islands/x",
    "/_image",
    "/_image?href=%2Ffavicon.svg&f=svg",
    "/%5Fimage",
  ];

  for (const path of unused) {
    for (const init of [{}, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }]) {
      const response = await fetch(origin + path, { redirect: "manual", ...init });
      assert.equal(response.status, 404, `${init.method ?? "GET"} ${path}`);
    }
  }

  for (const path of ["/", "/chatt/", "/stodlinjer/sjalvmordslinjen/"]) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), /112/, path);
  }

  const chat = await fetch(`${origin}/api/chat`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  assert.notEqual(chat.status, 404, "/api/chat");
  console.log("ok: oanvända adresser svarar 404, sidor och chatt fungerar");
} finally {
  server.kill();
}
