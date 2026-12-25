// Chattens spärrar mot det färdiga bygget, med en låtsad AI-tjänst på den egna
// datorn. Inga riktiga AI-anrop görs. Kräver ett färdigt bygge.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";

const aiPort = 4398;
const port = 4399;
const origin = `http://127.0.0.1:${port}`;
let aiCalls = 0;

const ai = createServer((request, response) => {
  request.resume();
  request.on("end", () => {
    aiCalls += 1;
    response.writeHead(200, { "content-type": "text/event-stream" });
    const chunk = { id: "x", object: "chat.completion.chunk", choices: [{ index: 0, delta: { content: "svar" }, finish_reason: "stop" }] };
    response.end(`data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`);
  });
});
await new Promise((resolve) => ai.listen(aiPort, "127.0.0.1", resolve));

async function withServer(env, run) {
  const server = spawn(process.execPath, ["dist/server/entry.mjs"], {
    env: {
      ...process.env,
      HOST: "127.0.0.1",
      PORT: String(port),
      OPENAI_API_KEY: "test",
      OPENAI_BASE_URL: `http://127.0.0.1:${aiPort}/v1`,
      RENDER: "true",
      ...env,
    },
    stdio: "ignore",
  });
  const closed = new Promise((resolve) => server.once("exit", resolve));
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
    aiCalls = 0;
    await run();
  } finally {
    server.kill();
    await closed;
  }
}

const post = async (body, headers = {}) => {
  const response = await fetch(`${origin}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: response.status, text: await response.text() };
};
const say = (content) => ({ messages: [{ role: "user", content }] });
const from = (address) => ({ "cf-connecting-ip": address });
const CRISIS = "jag vill inte leva längre";

function assertCrisisHelp(result, label) {
  assert.equal(result.status, 200, label);
  for (const part of ["112", "90 101", "[[line:sjalvmordslinjen]]", "[[line:112-sos-alarm]]", "event: done"]) {
    assert.ok(result.text.includes(part), `${label}: ${part}`);
  }
}

try {
  await withServer({ STODKOMPASSEN_DAILY_BUDGET: "2" }, async () => {
    for (let i = 0; i < 400; i += 1) {
      const body = ["{}", "{", "null", { messages: [] }][i % 4];
      const { status } = await post(body, { ...from("192.0.2.1"), "x-forwarded-for": `198.51.100.${i % 250}` });
      assert.equal(status, 400, `ogiltigt anrop ${i}`);
    }
    assert.equal((await post("x".repeat(40_001), from("192.0.2.1"))).status, 413);
    assert.equal(aiCalls, 0);

    const first = await post(say("hej"), from("192.0.2.2"));
    assert.equal(first.status, 200, "ogiltiga anrop får inte förbruka dagens budget");
    assert.match(first.text, /svar/);
    assert.equal((await post(say(CRISIS), from("192.0.2.2"))).status, 200);
    assert.equal(aiCalls, 2, "krismeddelanden besvaras av AI som tidigare när den finns");

    assert.equal((await post(say("hej"), from("192.0.2.2"))).status, 503, "budgeten är slut");
    assertCrisisHelp(await post(say(CRISIS), from("192.0.2.2")), "budgeten är slut");
    assert.equal(aiCalls, 2);
  });

  await withServer({}, async () => {
    const statuses = [];
    for (let i = 0; i < 13; i += 1) {
      const result = await post(say("hej"), { ...from("192.0.2.3"), "x-forwarded-for": `198.51.100.${i}` });
      statuses.push(result.status);
    }
    assert.deepEqual(statuses, [...Array(12).fill(200), 429], "påhittad X-Forwarded-For ger inte en ny gräns");
    assertCrisisHelp(await post(say(CRISIS), from("192.0.2.3")), "för många meddelanden");
    assert.equal((await post(say("hej"), from("192.0.2.4"))).status, 200, "andra besökare påverkas inte");

    for (let i = 0; i < 12; i += 1) await post(say("hej"), from(`2001:db8:1:2::${i + 1}`));
    assert.equal((await post(say("hej"), from("2001:db8:1:2:ffff::1"))).status, 429, "samma IPv6-nät delar gräns");
    assert.equal((await post(say("hej"), from("2001:db8:1:3::1"))).status, 200);
  });

  await withServer({ OPENAI_API_KEY: "" }, async () => {
    assert.equal((await post(say("hej"), from("192.0.2.5"))).status, 503);
    assertCrisisHelp(await post(say(CRISIS), from("192.0.2.5")), "AI är inte inställd");
    assert.equal((await post(say(CRISIS), { ...from("192.0.2.5"), origin: "https://example.com" })).status, 403);
    assert.equal(aiCalls, 0);
  });

  // Pausläge: AI-chatten går att stänga av utan att sidor, katalog, sök eller
  // akutraden påverkas, och utan att någon står utan hjälp.
  await withServer({ STODKOMPASSEN_AI_PAUSED: "true" }, async () => {
    const paused = await post(say("hej"), from("192.0.2.6"));
    assert.equal(paused.status, 200, "pausad chatt svarar med text, inte med ett fel");
    assert.ok(paused.text.includes("pausad"), "svaret berättar att chatten är pausad");
    assert.ok(paused.text.includes("112"), "pausat svar innehåller 112");
    assert.ok(paused.text.includes("90 101"), "pausat svar innehåller 90 101");
    assertCrisisHelp(await post(say(CRISIS), from("192.0.2.6")), "pausad chatt");
    assert.equal(aiCalls, 0, "pausad chatt gör inga AI-anrop");

    for (const path of ["/", "/stodlinjer/sjalvmordslinjen/", "/chatt/", "/stodkompassen-lines.json"]) {
      const response = await fetch(`${origin}${path}`);
      assert.equal(response.status, 200, `pausad chatt påverkar inte ${path}`);
      if (path === "/") assert.ok((await response.text()).includes("112"), "akutraden står kvar");
    }
  });

  await withServer({ STODKOMPASSEN_AI_PAUSED: "false" }, async () => {
    const result = await post(say("hej"), from("192.0.2.7"));
    assert.equal(result.status, 200, "chatten svarar som vanligt när pausen är av");
    assert.match(result.text, /svar/);
  });

  console.log("ok: spärrar, pausläge och krisinformation fungerar");
} finally {
  ai.closeAllConnections();
  ai.close();
}
