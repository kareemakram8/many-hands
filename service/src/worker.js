// The judges' service: it lets a visitor of the four Many Hands sites use the AI agents
// without a key. It holds the key, and it stops at a fixed amount of money.
//
//   browser -> this service -> the spending ledger says yes -> the AI provider
//
// Rule: if anything is unclear, it asks nothing and spends nothing.
import { MOST_BYTES, SAY, cleanRequest, costOf, highestCost, readerFor, settings, usedUpToday } from "./rules.js";
export { SpendingLedger } from "./ledger.js";

const LEDGER_WAIT = 3_000;
const hex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
async function scramble(secret, words) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(words))).slice(0, 24);
}
const inTime = (work, ms) => { let timer; return Promise.race([work, new Promise((_, no) => { timer = setTimeout(() => no(new Error("too slow")), ms); })]).finally(() => clearTimeout(timer)); };
const ledgerOf = (env) => env.LEDGER.get(env.LEDGER.idFromName("one"));
// Only facts for the owner: never a message, an address or a key.
const note = (facts) => console.log(JSON.stringify(facts));

async function readText(request) {
  if (Number(request.headers.get("Content-Length")) > MOST_BYTES || !request.body) return null;
  const reader = request.body.getReader(), decoder = new TextDecoder();
  let size = 0, text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.length;
    if (size > MOST_BYTES) { await reader.cancel(); return null; }
    text += decoder.decode(value, { stream: true });
  }
}

export default {
  async fetch(request, env, context) {
    const config = settings(env);
    const origin = request.headers.get("Origin");
    const ours = config.origins.includes(origin);
    const cors = { ...(ours ? { "Access-Control-Allow-Origin": origin } : {}), Vary: "Origin", "Cache-Control": "no-store" };
    const answer = (status, words, extra = {}) => new Response(words, { status, headers: { ...cors, "Content-Type": "text/plain; charset=utf-8", ...extra } });
    const { pathname } = new URL(request.url);

    if (pathname === "/health" && request.method === "GET") return health(env, config);
    if (pathname !== "/v1/chat/completions") return answer(404, SAY.wrong);
    if (!ours) return answer(403, SAY.wrong);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600" } });
    if (request.method !== "POST") return answer(405, SAY.wrong);
    if (request.headers.has("Authorization") || request.headers.has("x-api-key")) return answer(400, SAY.key);
    if (!config.on) return answer(503, SAY.off);
    if (!config.ready) { note({ event: "not ready", missing: config.problems }); return answer(503, SAY.setup); }

    const text = await readText(request).catch(() => null);
    const clean = text === null ? null : cleanRequest(text, config);
    if (!clean) return answer(400, SAY.wrong);
    const sending = JSON.stringify(clean);

    // 1. Reserve the highest possible cost, or stop here.
    const id = crypto.randomUUID(), { price } = config.provider;
    const visitor = await scramble(env.VISITOR_SALT, `visitor ${request.headers.get("CF-Connecting-IP") ?? "unknown"}`);
    const fingerprint = await scramble(env.VISITOR_SALT, `request ${visitor} ${request.headers.get("User-Agent")} ${sending}`);
    let reserved;
    try {
      reserved = await inTime(ledgerOf(env).reserve({ id, visitor, fingerprint, micros: highestCost(price, sending, config.maxOutput), capMicros: Math.floor(config.capUsd * 1e6), perDay: config.workflowsPerDay * config.requestsPerWorkflow, perMinute: config.perMinute }), LEDGER_WAIT);
    } catch { reserved = { ok: false, why: "ledger" }; }
    if (reserved?.ok !== true) {
      const why = SAY[reserved?.why] ? reserved.why : "ledger";
      note({ event: "refused", why, visitor: visitor.slice(0, 8) });
      return answer(why === "ledger" ? 503 : why === "twice" ? 409 : 429, SAY[why], why === "fast" ? { "Retry-After": "60" } : {});
    }

    // 2. Ask the provider. Whatever happens, the reservation is settled once.
    const started = Date.now();
    const settle = (micros, facts) => context.waitUntil((async () => {
      note({ event: "answered", visitor: visitor.slice(0, 8), ms: Date.now() - started, micros, ...facts });
      for (let turn = 0; turn < 3; turn += 1) {
        try { await inTime(ledgerOf(env).settle({ id, micros }), LEDGER_WAIT); return; } catch { await new Promise((next) => setTimeout(next, 200 * (turn + 1))); }
      }
      // The ledger still holds the reservation, and counts it as spent after ten minutes.
      note({ event: "not settled", id });
    })());
    const stop = new AbortController();
    const clock = setTimeout(() => stop.abort(), config.seconds * 1000);
    let reply;
    try {
      reply = await fetch(config.provider.url, { method: "POST", redirect: "manual", signal: stop.signal, body: sending, headers: config.provider.headers(env.PROVIDER_KEY, config.provider.account) });
    } catch {
      clearTimeout(clock);
      settle(null, { result: "no answer" }); // It may have started to work, so count it all.
      return answer(502, SAY.provider);
    }
    if (reply.status !== 200 || !reply.body) {
      clearTimeout(clock);
      // Only the kind of error and the request number go into the notes, never the words.
      const body = await reply.json().catch(() => null), daily = usedUpToday(reply.status, body);
      const kind = daily ? "daily free amount used up" : String(body?.error?.type ?? body?.errors?.[0]?.code ?? body?.error?.code ?? "").slice(0, 40);
      // A refusal costs nothing. After a server error, nobody knows.
      settle(reply.status >= 300 && reply.status < 500 ? 0 : null, { result: "refused", status: reply.status, kind, request: reply.headers.get("request-id") ?? reply.headers.get("cf-ray") });
      if (daily) return answer(429, SAY.daily);
      return answer(reply.status === 429 || reply.status === 529 ? 503 : 502, SAY.provider);
    }

    // 3. Translate the answer piece by piece, and count its tokens.
    const { readable, writable } = new TransformStream();
    context.waitUntil((async () => {
      const from = reply.body.getReader(), to = writable.getWriter(), reader = readerFor(config.provider), encoder = new TextEncoder();
      let result = "complete";
      try {
        for (;;) {
          const { done, value } = await from.read();
          if (done) break;
          const words = reader.read(value);
          if (words) await to.write(encoder.encode(words));
          // An error can come after a good start. Cut the stream, so that the page does not
          // take half an answer for a whole one.
          if (reader.failed) throw new Error(reader.failed);
        }
        const last = reader.end();
        if (reader.failed) throw new Error(reader.failed);
        if (last) await to.write(encoder.encode(last));
        await to.close();
      } catch {
        result = "cut short";
        stop.abort();
        from.cancel().catch(() => {});
        to.abort().catch(() => {});
      }
      clearTimeout(clock);
      const { usage, stop: ending, model } = reader;
      settle(usage && reader.finished && result === "complete" ? costOf(price, usage) : null, { result, ending, model, why: reader.failed ?? undefined, ...(usage ?? { input: null, output: null }) });
    })());
    return new Response(readable, { headers: { ...cors, "Content-Type": "text/event-stream" } });
  },
};

// For the uptime check. Says if a visitor would get an answer, and never how much is left.
async function health(env, config) {
  let state = !config.on ? "off" : !config.ready ? "not ready" : "";
  if (!state) {
    try { state = (await inTime(ledgerOf(env).state({ capMicros: Math.floor(config.capUsd * 1e6), micros: highestCost(config.provider.price, "x".repeat(12_000), config.maxOutput) }), LEDGER_WAIT)).room ? "ready" : "spending limit reached"; } catch { state = "ledger unavailable"; }
  }
  return Response.json({ service: "many-hands-judges", state }, { status: state === "ready" ? 200 : 503, headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" } });
}
