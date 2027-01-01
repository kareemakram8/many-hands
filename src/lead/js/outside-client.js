// Speaks A2A 1.0 with one outside workshop, straight from the buyer's browser. No server of ours stands between,
// so there is no secret here, and no request can be made from inside our network. Each call is small and short.
import { A2A, readCard } from "./outside-rules.js";
import { EXTENSION } from "./workshop-quote.js";
export const LIMITS = { wait: 8000, card: 65536, answer: 65536, pause: 400 };
const no = (code, reason, more = {}) => ({ ok: false, code, reason, ...more });

// One request. No cookie, no redirect to another place, a fixed time, and a fixed size.
async function call(url, { method = "GET", headers = {}, body, most, fetcher, wait }) {
  const stop = new AbortController(), clock = setTimeout(() => stop.abort(), wait);
  try {
    const reply = await fetcher(url, { method, headers, body, signal: stop.signal, mode: "cors", credentials: "omit", redirect: "error", cache: "no-store", referrerPolicy: "no-referrer" });
    const reader = reply.body?.getReader(), pieces = []; let size = 0;
    while (reader) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > most) { stop.abort(); return no("too_large", "It sent far too much."); } pieces.push(value); }
    const all = new Uint8Array(size); let at = 0; for (const piece of pieces) { all.set(piece, at); at += piece.length; }
    let json = null; try { json = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(all)); } catch { /* judged below */ }
    return { ok: true, status: reply.status, json };
  } catch { return stop.signal.aborted ? no("slow", `It did not answer within ${Math.round(wait / 1000)} seconds.`) : no("offline", "It could not be reached. It may be offline, or it does not let other websites ask."); } finally { clearTimeout(clock); }
}
// One more try, and only when nothing was answered. The body is the same, so the workshop sees the same question.
async function twice(url, options, pause) {
  const first = await call(url, options);
  if (first.ok ? ![502, 503, 504].includes(first.status) : first.code !== "offline") return first;
  await new Promise((next) => setTimeout(next, pause));
  return call(url, options);
}
const set = (options) => ({ fetcher: options.fetcher ?? ((...args) => fetch(...args)), wait: options.wait ?? LIMITS.wait, pause: options.pause ?? LIMITS.pause });

export async function discover(origin, rules, options = {}) {
  const { fetcher, wait, pause } = set(options), reply = await twice(`${origin}/.well-known/agent-card.json`, { headers: { Accept: "application/json" }, most: LIMITS.card, fetcher, wait }, pause);
  if (!reply.ok) return reply;
  if (reply.status !== 200) return no("no_card", `There is no agent card at this address (answer ${reply.status}).`);
  if (reply.json === null) return no("bad_card", "Its agent card is not readable.");
  return readCard(reply.json, origin, rules);
}

// ---- signed answers ----
// A workshop may put a public key on its card. Then every answer must carry a signature (a JWS, with Ed25519), and we
// read the signed text itself and not the copy beside it. This proves: the same key as on the card. Not: who owns it.
const bytes = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (letter) => letter.charCodeAt(0));
export async function openSigned(jws, key) {
  const wrong = no("bad_signature", "Its answer is not signed with the key on its card, so we do not use it.");
  if (typeof jws !== "string" || jws.length > LIMITS.answer || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(jws)) return wrong;
  const [head, body, mark] = jws.split(".");
  try {
    const read = (part) => JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes(part))), header = read(head);
    if (!["EdDSA", "Ed25519"].includes(header.alg) || header.crit !== undefined) return wrong;
    let known; try { known = await crypto.subtle.importKey("raw", bytes(key), { name: "Ed25519" }, false, ["verify"]); } catch { return { ok: true, body: read(body), signed: "unchecked" }; } // an old browser without this kind of key
    return await crypto.subtle.verify({ name: "Ed25519" }, known, bytes(mark), new TextEncoder().encode(`${head}.${body}`)) ? { ok: true, body: read(body), signed: "yes" } : wrong;
  } catch { return wrong; }
}

// Finds the one structured answer, in a message or in a finished task. Words outside it are not read.
function dataOf(result, type) {
  const task = result?.task, parts = result?.message?.parts ?? [...(Array.isArray(task?.artifacts) ? task.artifacts.flatMap((item) => item?.parts ?? []) : []), ...(task?.status?.message?.parts ?? [])];
  const found = (Array.isArray(parts) ? parts : []).slice(0, 50).map((part) => part?.data).filter((data) => data?.type === type);
  return found.length === 1 ? found[0] : null;
}
const KNOWN = { VERSION_NOT_SUPPORTED: "It does not speak our version of A2A.", EXTENSION_SUPPORT_REQUIRED: "It needs another contract than ours.", CONTENT_TYPE_NOT_SUPPORTED: "It does not read our kind of message." };
export async function ask(workshop, request, options = {}) {
  const { fetcher, wait, pause } = set(options), { endpoint } = workshop, rpc = endpoint.binding === "JSONRPC";
  const params = { ...(endpoint.tenant === undefined ? {} : { tenant: endpoint.tenant }), message: { messageId: request.requestId, role: "ROLE_USER", parts: [{ data: request, mediaType: "application/json" }], extensions: [EXTENSION] }, configuration: { acceptedOutputModes: ["application/json"] } };
  const reply = await twice(rpc ? endpoint.url : `${endpoint.url}/message:send`, { method: "POST", headers: { "Content-Type": rpc ? "application/json" : "application/a2a+json", "A2A-Version": A2A, "A2A-Extensions": EXTENSION }, body: JSON.stringify(rpc ? { jsonrpc: "2.0", id: request.requestId, method: "SendMessage", params } : params), most: LIMITS.answer, fetcher, wait }, pause);
  if (!reply.ok) return reply;
  const error = reply.json?.error, why = (error?.details ?? error?.data ?? []);
  if (error || reply.status !== 200) { const code = (Array.isArray(why) ? why : []).map((item) => item?.reason).find((reason) => Object.hasOwn(KNOWN, reason)) ?? { "-32009": "VERSION_NOT_SUPPORTED", "-32008": "EXTENSION_SUPPORT_REQUIRED", "-32005": "CONTENT_TYPE_NOT_SUPPORTED" }[error?.code]; return no(code ? "not_compatible" : reply.status === 429 ? "busy" : "failed", KNOWN[code] ?? (reply.status === 429 ? "It gets too many questions now. Ask again in a minute." : `Its program reported an error (answer ${reply.status}).`)); }
  if (rpc && reply.json?.id !== request.requestId) return no("wrong_request", "Its answer belongs to another question.");
  const result = rpc ? reply.json?.result : reply.json, type = request.type === "hold_request" ? "hold_response" : "quote_response";
  if (workshop.key) { const open = await openSigned((result?.message ?? result?.task)?.metadata?.[`${EXTENSION}/jws`], workshop.key); return !open.ok || open.body?.type === type ? open : no("bad_response", "Its signed answer is about something else."); }
  const body = dataOf(result, type);
  return body ? { ok: true, body, signed: null } : no("bad_response", "Its answer holds nothing that we can check, so we do not use it.");
}
