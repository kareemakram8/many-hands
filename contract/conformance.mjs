#!/usr/bin/env node
// Does an agent follow the workshop-quote contract? Run your agent, then:
//   node contract/conformance.mjs https://your-workshop.example [--product=product.json] [--json]
// --json prints one object for your own tools: { origin, follows, passed, failed, notes, results }. The exit code is 0 or 1.
// It needs Node.js 22 or newer and nothing else. It sends about a dozen quote requests and no order.
// If your card offers holds, it also holds a few pieces for a moment and gives them back. If your card has a key, it checks every signature.
// MUST: the contract demands it. SHOULD: a good idea, and no failure. It cannot test whether your numbers are true.
import { readFileSync } from "node:fs";
import { createPublicKey, verify } from "node:crypto";
import { problems } from "./schema-check.mjs";
const here = new URL("./workshop-quote/v1/", import.meta.url), load = (path) => JSON.parse(readFileSync(new URL(path, here))), schema = { profile: load("schemas/profile.schema.json"), request: load("schemas/request.schema.json"), response: load("schemas/response.schema.json"), hold: load("schemas/hold-response.schema.json") };
const EXTENSION = schema.request.$id.replace(/\/schemas\/.*$/, ""), given = process.argv.slice(2).find((item) => !item.startsWith("--")), own = process.argv.find((item) => item.startsWith("--product="))?.slice(10);
const signatures = { good: 0, bad: [] };
if (!given) { console.error("Usage: node contract/conformance.mjs https://your-workshop.example [--product=product.json]"); process.exit(2); }
const origin = new URL(given).origin, ME = { id: "https://conformance-test.example", name: "Conformance test" };
let passed = 0, failed = 0, advice = 0;
const asJson = process.argv.includes("--json"), results = [], say = (words) => { if (!asJson) console.log(words); };
const keep = (level, name, ok, detail) => results.push({ level, name, ok: Boolean(ok), ...(ok ? {} : { detail: String(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 500) }) });
const must = (name, ok, detail = "") => { ok ? passed += 1 : failed += 1; keep("MUST", name, ok, detail); say(`${ok ? "PASS" : "FAIL"}  MUST    ${name}${ok ? "" : `\n              ${String(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 500)}`}`); return Boolean(ok); };
const should = (name, ok, detail = "") => { if (ok) passed += 1; else advice += 1; keep("SHOULD", name, ok, detail); say(`${ok ? "PASS" : "NOTE"}  SHOULD  ${name}${ok ? "" : `\n              ${detail}`}`); };
const finish = (words) => { if (asJson) console.log(JSON.stringify({ origin, contract: "workshop-quote 1.0", follows: !failed, passed, failed, notes: advice, results }, null, 2)); say(`\n${words ? `${words}\n` : ""}${passed} passed, ${failed} failed, ${advice} notes\n${failed ? "This agent does not follow the contract yet." : "This agent follows the contract in these tests. They do not prove that its prices or its room are true."}`); process.exit(failed ? 1 : 0); };
const call = async (url, options = {}) => { try { const reply = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(8000), ...options, headers: { Origin: ME.id, ...options.headers } }), text = await reply.text(); let json = null; try { json = JSON.parse(text); } catch { /* judged below */ } return { status: reply.status, json, size: text.length, headers: reply.headers }; } catch (error) { return { status: 0, json: null, size: 0, headers: new Headers(), error: error.name === "TimeoutError" ? "no answer within 8 seconds" : String(error.cause?.code ?? error.message) }; } };

say(`Workshop-quote contract 1.0, on A2A 1.0\n${origin}\n`);
// ---- 1. the card ----
const found = await call(`${origin}/.well-known/agent-card.json`), card = found.json;
if (!must("the agent card is at /.well-known/agent-card.json", found.status === 200 && card, found.error ?? `answer ${found.status}`)) finish("Without a card nothing else can be tested.");
must("the card is smaller than 64 KB", found.size < 65536, `${found.size} characters`);
must("a web page may read the card: Access-Control-Allow-Origin", ["*", ME.id].includes(found.headers.get("access-control-allow-origin")), "The header is missing. The lead is a web page, so its browser would hide your card.");
must("the card has every field that A2A 1.0 requires", ["name", "description", "version"].every((name) => typeof card[name] === "string" && card[name]) && ["supportedInterfaces", "defaultInputModes", "defaultOutputModes", "skills"].every((name) => Array.isArray(card[name]) && card[name].length) && card.capabilities, Object.keys(card));
const extension = card.capabilities?.extensions?.find((item) => item?.uri === EXTENSION), profile = extension?.params;
if (!must("the card declares this contract as an extension", profile, `capabilities.extensions needs one entry with the uri ${EXTENSION}`)) finish();
const wrong = problems(schema.profile, profile); if (!must("the profile follows profile.schema.json", !wrong.length, wrong.join("\n              "))) finish();
must("agentId is the address of the card", profile.agentId === origin, `${profile.agentId} is not ${origin}`);
must("one operation is request_quote", profile.operations.includes("request_quote"), profile.operations);
const way = card.supportedInterfaces.find((item) => ["HTTP+JSON", "JSONRPC"].includes(item.protocolBinding) && item.protocolVersion === "1.0");
if (!must("it speaks A2A 1.0 over HTTP+JSON or JSON-RPC", way, card.supportedInterfaces)) finish();
if (!must("its endpoint is at the same address as the card", URL.canParse(way.url) && new URL(way.url).origin === origin, way.url)) finish();
const rpc = way.protocolBinding === "JSONRPC", target = rpc ? way.url : `${way.url.replace(/\/$/, "")}/message:send`;
const pre = await call(target, { method: "OPTIONS", headers: { Origin: ME.id, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "a2a-extensions,a2a-version,content-type" } }), allowed = (pre.headers.get("access-control-allow-headers") ?? "").toLowerCase();
must("a web page may send its question: the browser's OPTIONS request", pre.status >= 200 && pre.status < 300 && ["content-type", "a2a-version", "a2a-extensions"].every((name) => allowed.includes(name)) && ["*", ME.id].includes(pre.headers.get("access-control-allow-origin")), `answer ${pre.status}, allowed headers: ${allowed || "none"}`);

// ---- 2. questions ----
const stamp = (ms) => new Date(Date.now() + ms).toISOString().replace(/\.\d+Z$/, "Z"), day = (add) => new Date(Date.now() + add * 864e5).toISOString().slice(0, 10), product = profile.products[0], example = load("examples/request.json");
const question = (changes = {}) => ({ ...example, requestId: crypto.randomUUID(), from: ME, to: { id: origin, name: card.name }, createdAt: stamp(0), expiresAt: stamp(120000), product: own ? JSON.parse(readFileSync(own, "utf8")) : { ...example.product, category: product.category }, quantity: { amount: Math.max(product.minimum, Math.round(product.maximum / 2)), unit: product.units[0] }, deliverBy: day(30), pricing: { currency: profile.currencies[0], wholeUnits: true }, ...changes });
async function send(request, { headers = {}, raw } = {}) {
  const params = { ...(way.tenant === undefined ? {} : { tenant: way.tenant }), message: { messageId: request?.requestId ?? "m-12345678", role: "ROLE_USER", parts: [{ data: request, mediaType: "application/json" }], extensions: [EXTENSION] }, configuration: { acceptedOutputModes: ["application/json"] } };
  const reply = await call(target, { method: "POST", headers: { "Content-Type": rpc ? "application/json" : "application/a2a+json", "A2A-Version": "1.0", "A2A-Extensions": EXTENSION, ...headers }, body: raw ?? JSON.stringify(rpc ? { jsonrpc: "2.0", id: params.message.messageId, method: "SendMessage", params } : params) });
  const result = rpc ? reply.json?.result : reply.json, task = result?.task, parts = result?.message?.parts ?? [...(task?.artifacts ?? []).flatMap((item) => item.parts ?? []), ...(task?.status?.message?.parts ?? [])];
  const answers = parts.map((part) => part.data).filter((data) => ["quote_response", "hold_response"].includes(data?.type)), jws = (result?.message ?? task)?.metadata?.[`${EXTENSION}/jws`];
  if (profile.signingKey && answers.length) {
    const [head, body, mark] = String(jws).split("."), read = (part) => { try { return JSON.parse(Buffer.from(part, "base64url")); } catch { return null; } }; let ok = false;
    try { ok = ["EdDSA", "Ed25519"].includes(read(head)?.alg) && verify(null, Buffer.from(`${head}.${body}`), createPublicKey({ key: profile.signingKey, format: "jwk" }), Buffer.from(mark, "base64url")) && read(body)?.requestId === request?.requestId; } catch { /* no signature */ }
    if (ok) signatures.good += 1; else signatures.bad.push(jws ? "a wrong signature" : "no signature");
  }
  return { ...reply, failed: Boolean(reply.json?.error) || reply.status >= 400, answers: answers.filter((data) => data.type === (request?.type === "hold_request" ? "hold_response" : "quote_response")) };
}
function judge(name, request, reply) {
  if (!must(`${name}: exactly one structured answer`, reply.answers.length === 1, reply.error ?? reply.json?.error ?? `answer ${reply.status} with ${reply.answers.length} quote_response parts`)) return null;
  const [body] = reply.answers, bad = problems(schema.response, body); if (!must(`${name}: it follows response.schema.json`, !bad.length, bad.join("\n              "))) return null;
  must(`${name}: requestId, from and to are right`, body.requestId === request.requestId && body.from.id === origin && body.to.id === request.from.id, { requestId: body.requestId, from: body.from, to: body.to });
  must(`${name}: createdAt is now`, Math.abs(Date.parse(body.createdAt) - Date.now()) < 300000, body.createdAt); should(`${name}: the status is one that the card names`, profile.responseStatuses.includes(body.status), body.status);
  if (body.offer) {
    const { offer } = body, amount = offer.quantity.amount, asked = request.quantity.amount, inTime = offer.deliverOn <= request.deliverBy;
    must(`${name}: the numbers fit the question and the card`, amount <= asked && amount <= product.maximum && offer.minimum <= amount && offer.quantity.unit === request.quantity.unit && offer.currency === request.pricing.currency && (!request.pricing.wholeUnits || Number.isInteger(offer.unitPrice)), offer);
    must(`${name}: the status says what the numbers say`, { accepted: amount === asked && inTime, partial: amount < asked && inTime, counteroffer: !inTime || body.changes?.some((item) => item.field === "specification") }[body.status], { status: body.status, asked, by: request.deliverBy, offer });
    must(`${name}: the offer ends later than now`, Date.parse(body.expiresAt) > Date.now(), body.expiresAt);
  }
  return body;
}
const noOffer = (reply) => reply.status > 0 && !reply.answers.some((body) => ["accepted", "partial", "counteroffer"].includes(body.status)), what = (reply) => reply.error ?? reply.answers[0] ?? reply.json ?? reply.status;
const first = question(), reply = await send(first), body = judge("a normal question", first, reply);
if (body && !body.offer) say(`              (It answered "${body.status}". To test a real offer, give your own product with --product=product.json)`);
const again = await send(first); must("the same question twice gets the same answer", JSON.stringify(again.answers[0]) === JSON.stringify(reply.answers[0]), "An answer may get lost on its way. The same requestId must not become a second quote.");
const large = question({ quantity: { amount: 1000000, unit: product.units[0] } }); judge("far more than it can make", large, await send(large));
const soon = question({ deliverBy: day(1) }); judge("a date that is almost now", soon, await send(soon));
must("a product that it does not make gets no offer", noOffer(await send(question({ product: { category: "garden_furniture", specification: { code: "X-1", text: "A wooden bench" } } }))), "It offered a product that it does not have.");
const extra = question({ futureField: { a: 1 } }), ignored = await send(extra); must("a field that it does not know does no harm", ignored.answers.length === 1 && ignored.answers[0].status !== "error", what(ignored));
for (const [name, changes] of [["a question that has expired", { createdAt: stamp(-600000), expiresAt: stamp(-300000) }], ["a question for another agent", { to: { id: "https://somebody-else.example", name: "Somebody else" } }], ["version 2 of the contract", { contractVersion: "2.0" }], ["a question that wants more than a quote", { authorization: { scope: "place_order", contactAllowedBy: "buyer" } }]]) { const seen = await send(question(changes)); must(`${name} gets no offer`, noOffer(seen), what(seen)); }
const broken = question(); delete broken.quantity; const half = await send(broken); must("a question without a quantity gets no offer, and no crash", half.status > 0 && noOffer(half) && half.status !== 500, what(half));
const noise = await send(null, { raw: "{ this is not JSON" }); must("text that is no JSON gets an error", noise.status > 0 && noise.failed, what(noise));
const old = await send(question(), { headers: { "A2A-Version": "0.3" } }); should("another A2A version gets an A2A error", old.failed, "A2A asks for VersionNotSupportedError.");

// ---- 3. holds, when the card offers them ----
const HOLDS = ["request_hold", "check_hold", "release_hold"], offered = HOLDS.filter((name) => profile.operations.includes(name));
if (offered.length) {
  must("request_hold, check_hold and release_hold come together", offered.length === 3, offered);
  const asked = question({ orderRef: `order-${crypto.randomUUID()}` }), { answers: [quote] } = await send(asked), base = (action, more) => ({ type: "hold_request", contractVersion: "1.0", action, requestId: crypto.randomUUID(), from: ME, to: { id: origin, name: card.name }, createdAt: stamp(0), expiresAt: stamp(120000), orderRef: asked.orderRef, authorization: { scope: "hold_only", approvedBy: "buyer" }, ...more });
  if (!quote?.offer || quote.status === "counteroffer") say("              (No quote for a normal question, so holds were not tested. Give your own product with --product=product.json)");
  else {
    const { offer } = quote, terms = { quoteId: quote.responseId, quantity: offer.quantity, unitPrice: offer.unitPrice, currency: offer.currency, deliverBy: asked.deliverBy }, hold = async (action, more) => { const body = base(action, more); return [(await send(body)).answers[0], body]; };
    const [taken, sent] = await hold("hold", terms), bad = taken ? problems(schema.hold, taken) : ["there is no hold_response"];
    if (must("a hold: it follows hold-response.schema.json", !bad.length, bad.join("\n              ")) && must("a hold on its own quote is held, on exactly the terms that were asked", taken.status === "held" && taken.requestId === sent.requestId && taken.quoteId === terms.quoteId && taken.quantity.amount === offer.quantity.amount && taken.unitPrice === offer.unitPrice && taken.currency === offer.currency && Date.parse(taken.expiresAt) > Date.now(), taken)) {
      const { holdId } = taken, [seen] = await hold("check", { holdId }); must("check_hold shows the same hold", seen?.status === "held" && seen.holdId === holdId && seen.quantity.amount === offer.quantity.amount, seen);
      const [strange] = await hold("check", { holdId, orderRef: `order-${crypto.randomUUID()}` }); must("another order cannot see this hold", strange?.status !== "held", strange);
      const [twice] = await hold("hold", terms); must("a second hold for the same order does not take the pieces twice", twice?.status === "held", twice);
      const [old] = await hold("check", { holdId }); must("one order has one hold", twice.holdId === holdId || old?.status !== "held", old);
      const [gone] = await hold("release", { holdId: twice.holdId }); must("release_hold lets it go", gone?.status === "released", gone); const [after] = await hold("check", { holdId: twice.holdId }); must("after that it holds nothing", after?.status === "not_held", after);
    }
    for (const [name, more] of [["a hold on a quote that it never gave", { ...terms, quoteId: "quote-of-nobody" }], ["a hold at another price", { ...terms, unitPrice: 1 }], ["a hold on more than it offered", { ...terms, quantity: { ...offer.quantity, amount: offer.quantity.amount + 1 } }], ["a hold that wants to be an order", { ...terms, authorization: { scope: "place_order", approvedBy: "buyer" } }]]) { const [body] = await hold("hold", more); must(`${name} is not held`, body?.status !== "held", body); }
  }
} else say("              (Its card offers no holds, so they were not tested. They are optional.)");

const last = question(), alive = await send(last); must("after all this it still answers", alive.answers.length === 1, what(alive));
if (profile.signingKey) must(`every answer is signed with the key on the card (${signatures.good} answers)`, signatures.good > 0 && !signatures.bad.length, [...new Set(signatures.bad)].join(", "));
finish();
