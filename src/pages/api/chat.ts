import type { APIRoute } from "astro";
import OpenAI from "openai";
import { isIPv6 } from "node:net";
import { buildSystemPrompt, type UiMode } from "../../lib/stodkompassen";
import { detectCrisis, crisisDirective } from "../../lib/crisisDetect";

// On-demand server route (everything else on the site stays static).
export const prerender = false;

// ── Limits / guards ─────────────────────────────────────────────────────────
const MAX_BODY_BYTES = 40_000; // whole request payload
const MAX_MESSAGES = 24; // turns in one conversation
const MAX_MESSAGE_CHARS = 4_000; // a single message
const MAX_OUTPUT_TOKENS = 768; // keeps replies short + caps cost

// Per-IP token bucket (in-memory; one Render instance). ~12 msgs burst,
// refilling at 12/min.
const BUCKET_CAPACITY = 12;
const REFILL_PER_SEC = 12 / 60;
const buckets = new Map<string, { tokens: number; ts: number }>();

function rateLimit(ip: string): boolean {
  const now = Date.now();
  if (buckets.size > 5_000) buckets.clear(); // crude guard against unbounded growth
  const b = buckets.get(ip) ?? { tokens: BUCKET_CAPACITY, ts: now };
  b.tokens = Math.min(BUCKET_CAPACITY, b.tokens + ((now - b.ts) / 1000) * REFILL_PER_SEC);
  b.ts = now;
  if (b.tokens < 1) {
    buckets.set(ip, b);
    return false;
  }
  b.tokens -= 1;
  buckets.set(ip, b);
  return true;
}

// Besökarens adress som nyckel för gränsen. På Render sätter kanten (Cloudflare)
// CF-Connecting-IP och skriver över det klienten skickat. X-Forwarded-For får
// inte användas: dess första del väljer klienten själv.
function clientKey(request: Request, clientAddress: () => string): string {
  if (!env("RENDER")) return clientAddress();
  const ip = request.headers.get("cf-connecting-ip")?.trim();
  if (!ip) return "unknown";
  if (!isIPv6(ip)) return ip;
  // En IPv6-anslutning har ofta ett helt /64-nät och delar därför gräns.
  const [head, tail] = ip.split("::");
  const groups = head ? head.split(":") : [];
  if (tail !== undefined) {
    const rest = tail ? tail.split(":") : [];
    while (groups.length + rest.length < 8) groups.push("0");
    groups.push(...rest);
  }
  return groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(":");
}

// Läser högst MAX_BODY_BYTES. Ett större innehåll ger null och läses inte klart.
async function readBody(request: Request): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

// Reject browser calls coming from another site. Non-browser callers (no
// Origin header) fall through to the rate limiter.
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

const REFUSAL_TEXT =
  "Jag kan tyvärr inte hjälpa till med just det. Men om du mår dåligt eller behöver prata finns det stöd att få — vid akut fara för liv, ring 112, och du kan alltid ringa Självmordslinjen på 90 101, dygnet runt.";
const ERROR_TEXT =
  "Något gick fel på vägen och jag kunde inte svara just nu. Vid akut fara för liv, ring 112. Du kan alltid ringa Självmordslinjen på 90 101 (dygnet runt) eller bläddra bland stödlinjerna här på sidan.";

// När AI inte får eller kan svara på ett krismeddelande. Korten visas från
// katalogen, precis som i ett vanligt svar.
const CRISIS_FALLBACK_TEXT =
  "Jag kan inte svara som vanligt just nu. Vid akut fara för liv, ring 112. Du kan alltid ringa Självmordslinjen på 90 101, dygnet runt.\n\n[[line:sjalvmordslinjen]]\n[[line:112-sos-alarm]]";

// När chatten är pausad i Render. Katalogen, söket, sidorna och akutraden
// fungerar som vanligt — bara AI-svaret uteblir.
const PAUSED_TEXT =
  "AI-chatten är pausad just nu, så jag kan inte svara. Du hittar alla stödlinjer med sök och filter här på sidan. Vid akut fara för liv, ring 112, och Självmordslinjen svarar på 90 101 dygnet runt.\n\n[[line:sjalvmordslinjen]]";

// Env i Astro kommer från två håll, och bara ett av dem fungerar per miljö:
// `astro dev` laddar .env till import.meta.env (INTE till process.env), medan
// Render sätter riktiga miljövariabler som bara syns i process.env. Läs därför
// alltid båda — annars fungerar chatten i produktion men aldrig lokalt.
const env = (name: string): string | undefined =>
  (import.meta.env[name] as string | undefined) ?? process.env[name];

// Global daglig budget (in-memory; one Render instance) — ett tak oberoende
// av hur många olika IP:er som frågar, så att ett spammat/utnyttjat läge inte
// kan dränera hela AI-kreditsaldot på en dag (det hände 2026-08-12). Justera
// vid behov med STODKOMPASSEN_DAILY_BUDGET i Render, ingen kodändring krävs.
const DAILY_MESSAGE_BUDGET = Number(env("STODKOMPASSEN_DAILY_BUDGET")) || 300;
let budgetDay = "";
let budgetCount = 0;

function dailyBudgetOk(): boolean {
  const today = new Date().toISOString().slice(0, 10); // UTC-dygn
  if (today !== budgetDay) {
    budgetDay = today;
    budgetCount = 0;
  }
  if (budgetCount >= DAILY_MESSAGE_BUDGET) return false;
  budgetCount += 1;
  return true;
}

// 2026-08-12: bytte leverantör från Anthropic till OpenAI (samma leverantör
// och nyckel-/modellvariabler som MittPsykes huvudchatt använder) sedan
// Anthropic-kontots kreditsaldo tog slut. Se OPENAI_API_KEY/OPENAI_CHAT_MODEL
// i .env.example.
const apiKey = env("OPENAI_API_KEY");
// Pausknapp för AI-chatten: sätt STODKOMPASSEN_AI_PAUSED=true i Render. Inget
// AI-anrop görs då, och ingen annan funktion rörs. Ta bort variabeln för att
// släppa på chatten igen.
const aiPaused = (env("STODKOMPASSEN_AI_PAUSED") ?? "").trim().toLowerCase() === "true";

type Msg = { role: "user" | "assistant"; content: string };

function parseMessages(value: unknown): Msg[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_MESSAGES) return null;
  const out: Msg[] = [];
  for (const m of value) {
    if (!m || typeof m !== "object") return null;
    const role = (m as Msg).role;
    const content = (m as Msg).content;
    if (role !== "user" && role !== "assistant") return null;
    if (typeof content !== "string" || content.length === 0 || content.length > MAX_MESSAGE_CHARS)
      return null;
    out.push({ role, content });
  }
  if (out[out.length - 1].role !== "user") return null;
  return out;
}

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-cache, no-transform",
  Connection: "keep-alive",
  "X-Accel-Buffering": "no",
};
const sse = (event: string, data: unknown) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

export const POST: APIRoute = async (context) => {
  const { request } = context;
  if (!sameOrigin(request)) {
    return json(403, { error: "forbidden_origin" });
  }

  let raw: string | null;
  try {
    raw = await readBody(request);
  } catch {
    return json(400, { error: "invalid_request" });
  }
  if (raw === null) {
    return json(413, { error: "payload_too_large" });
  }

  let parsed: { messages?: unknown; uiMode?: unknown } | null = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  const messages = parseMessages(parsed?.messages);
  if (!messages) {
    return json(400, { error: "invalid_request" });
  }
  const uiMode: UiMode = parsed?.uiMode === "widget" ? "widget" : "page";

  // Pre-LLM safety gate. Doesn't replace the reply — prepends a high-priority
  // directive so the model leads, warmly, with the right safety step. Körs före
  // spärrarna nedan: stoppas ett krismeddelande av dem får personen ändå hjälp.
  const crisis = detectCrisis(messages);
  const directive = crisisDirective(crisis);
  const blocked = (status: number, error: string) =>
    crisis.tier === "none"
      ? json(status, { error })
      : new Response(sse("delta", { text: CRISIS_FALLBACK_TEXT }) + sse("done", {}), { headers: SSE_HEADERS });

  if (aiPaused) {
    const text = crisis.tier === "none" ? PAUSED_TEXT : CRISIS_FALLBACK_TEXT;
    return new Response(sse("delta", { text }) + sse("done", {}), { headers: SSE_HEADERS });
  }
  if (!apiKey) {
    console.error(
      "[chat] OPENAI_API_KEY saknas — satt varken i .env (dev) eller i miljön (Render).",
    );
    return blocked(503, "chat_unavailable");
  }
  if (!rateLimit(clientKey(request, () => context.clientAddress))) {
    return blocked(429, "rate_limited");
  }
  // Sist, så att bara meddelanden som verkligen går till AI räknas.
  if (!dailyBudgetOk()) {
    console.error(
      `[chat] Daglig budget nådd (${DAILY_MESSAGE_BUDGET} meddelanden) — avvisar tills UTC-dygnet vänder.`,
    );
    return blocked(503, "daily_budget_reached");
  }

  const system = await buildSystemPrompt(uiMode);
  // Samma variabelnamn som MittPsykes huvudchatt (src/lib/server/ai/text-generation.ts),
  // så samma Render-konvention gäller på båda tjänsterna.
  const model = env("OPENAI_CHAT_MODEL") || "gpt-5.4";
  // apiKey skickas in explicit så att den funkar lika i `astro dev` (import.meta.env)
  // och i Render (process.env) — se env()-hjälparen ovan.
  const client = new OpenAI({ apiKey });

  // Crisis-direktivet (om något) läggs allra först i systempromten, före den
  // stabila katalogtexten — samma prioritetsordning som tidigare.
  const systemContent = directive ? `${directive}\n\n${system}` : system;

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) =>
        controller.enqueue(encoder.encode(sse(event, data)));
      try {
        const stream = await client.chat.completions.create({
          model,
          // gpt-5.x (och andra resonerande modeller) stödjer inte längre
          // `max_tokens` — samma fält som MittPsykes "support-chat"-syfte
          // använder för sin chattmodell.
          max_completion_tokens: MAX_OUTPUT_TOKENS,
          stream: true,
          messages: [
            { role: "system", content: systemContent },
            ...messages,
          ],
        });

        let finishReason: string | null = null;
        for await (const chunk of stream) {
          const delta = chunk.choices[0]?.delta?.content;
          if (delta) send("delta", { text: delta });
          finishReason = chunk.choices[0]?.finish_reason ?? finishReason;
        }

        if (finishReason === "content_filter") send("notice", { text: REFUSAL_TEXT });
        send("done", {});
      } catch (err) {
        // Bara feltyp och status. Felbeskrivningen från leverantören kan citera
        // innehåll ur anropet och loggas därför inte.
        const status = (err as { status?: number })?.status;
        const name = (err as { name?: string })?.name ?? "UnknownError";
        console.error(`[chat] OpenAI-anrop misslyckades: ${name}${status ? ` (HTTP ${status})` : ""} — modell: ${model}`);
        send("error", { text: ERROR_TEXT });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(body, { headers: SSE_HEADERS });
};
