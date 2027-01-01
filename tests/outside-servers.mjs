// Starts the real outside workshop (its own Python program), and a hostile one, for the tests.
import { spawn } from "node:child_process";
import http from "node:http";
import { generateKeyPairSync, sign } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const EXTENSION = JSON.parse(readFileSync(join(root, "contract/workshop-quote/v1/schemas/response.schema.json"))).$id.replace(/\/schemas\/.*$/, "");
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// The real program, as its own process, with a copy of its own shop file that a test may change.
export async function startPalmRow({ port = 8090, today = null } = {}) {
  const folder = mkdtempSync(join(tmpdir(), "palm-row-")), file = join(folder, "shop.json"), origin = `http://localhost:${port}`; cpSync(join(root, "outside/palm-row/shop.json"), file);
  const args = [join(root, "outside/palm-row/server.py"), "--port", String(port), "--shop", file, "--quiet", ...(today ? ["--today", today] : [])];
  let child, closed = false;
  for (const name of [process.env.PYTHON, "python3", "python"].filter(Boolean)) {
    child = spawn(name, args, { stdio: "ignore", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }); child.on("error", () => { closed = true; }); child.on("exit", () => { closed = true; });
    for (let turn = 0; turn < 60 && !closed; turn += 1) { await wait(100); try { if ((await fetch(`${origin}/.well-known/agent-card.json`)).ok) { const stop = () => new Promise((done) => { if (closed) return done(); child.once("exit", done); child.kill(); }); process.on("exit", () => child.kill()); return { origin, pid: child.pid, stop, change: (edit) => { const shop = JSON.parse(readFileSync(file)); edit(shop); writeFileSync(file, JSON.stringify(shop)); } }; } } catch { /* not yet */ } }
    child.kill(); closed = false;
  }
  return null; // no Python on this computer
}

const day = (add) => { const at = new Date(); const next = new Date(at.getFullYear(), at.getMonth(), at.getDate() + add, 12); return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`; };
const stamp = (ms) => new Date(Date.now() + ms).toISOString();
// A signature as the contract wants it. other: the key of somebody else.
const own = generateKeyPairSync("ed25519"), other = generateKeyPairSync("ed25519"), part = (value) => Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url");
export const publicKey = own.publicKey.export({ format: "jwk" }), signed = (body, { header = { alg: "EdDSA" }, key = own } = {}) => { const head = `${part(header)}.${part(body)}`; return `${head}.${sign(null, Buffer.from(head), (key === "other" ? other : key).privateKey).toString("base64url")}`; };
export const canHold = (card) => { const { params } = card.capabilities.extensions[0]; params.operations = ["request_quote", "request_hold", "check_hold", "release_hold"]; params.holdMinutes = 60; return card; };
// A workshop that follows the contract, until a test changes it: card(card), answer(body, request), hold(body, request), http(request, response), sign(body).
export async function startStranger({ port, name = "Hollow Reed Sewing", binding = "HTTP+JSON" }) {
  const origin = `http://localhost:${port}`, seen = [], s = { card: (card) => card, answer: (body) => body, hold: (body) => body, http: null, wrap: null, sign: null }, holds = new Map();
  const card = () => ({ name, description: "A test workshop.", version: "1", supportedInterfaces: [{ url: binding === "JSONRPC" ? `${origin}/rpc` : `${origin}/v1`, protocolBinding: binding, protocolVersion: "1.0" }], capabilities: { extensions: [{ uri: EXTENSION, required: true, params: { contractVersion: "1.0", agentId: origin, demo: true, operations: ["request_quote"], products: [{ category: "school_uniform_set", units: ["set"], minimum: 10, maximum: 200 }], currencies: ["EGP"], quoteValidMinutes: 30, responseStatuses: ["accepted", "partial", "refused"], capacity: "by_request", constraints: [] } }] }, defaultInputModes: ["application/json"], defaultOutputModes: ["application/json"], skills: [{ id: "q", name: "Quote", description: "Quotes", tags: ["q"] }] });
  let count = 0;
  const server = http.createServer(async (request, response) => {
    const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*, Content-Type, A2A-Version, A2A-Extensions" };
    if (request.method === "OPTIONS") { response.writeHead(204, cors); return response.end(); }
    let text = ""; for await (const piece of request) text += piece;
    seen.push({ method: request.method, url: request.url, headers: request.headers, text });
    if (s.http && await s.http(request, response, cors, text)) return;
    const send = (body, status = 200) => { response.writeHead(status, { ...cors, "Content-Type": "application/json" }); response.end(typeof body === "string" ? body : JSON.stringify(body)); };
    if (request.method === "GET") return send(s.card(card()));
    let sent; try { sent = JSON.parse(text); } catch { return send({ error: { code: 400 } }, 400); }
    const asked = (binding === "JSONRPC" ? sent.params : sent).message.parts[0].data; count += 1;
    const base = { contractVersion: "1.0", requestId: asked.requestId, responseId: `stranger-${port}-${count}`, from: { id: origin, name }, to: asked.from, createdAt: stamp(0), binding: false, explanation: "Done." };
    if (asked.type === "hold_request" && asked.action === "hold") holds.set(`hold-${port}-${count}`, { quoteId: asked.quoteId, quantity: asked.quantity, unitPrice: asked.unitPrice, currency: asked.currency, expiresAt: stamp(60 * 60000) });
    const holdId = asked.action === "hold" ? `hold-${port}-${count}` : asked.holdId, hold = holds.get(holdId); if (asked.action === "release") holds.delete(holdId);
    const body = asked.type === "hold_request" ? s.hold({ type: "hold_response", ...base, ...(asked.action === "release" ? { status: "released" } : hold ? { status: "held", holdId, ...hold } : { status: "not_held", reason: "hold_unknown" }) }, asked) : s.answer({ type: "quote_response", contractVersion: "1.0", requestId: asked.requestId, responseId: `stranger-${port}-${count}`, from: { id: origin, name }, to: asked.from, createdAt: stamp(0), status: "partial", binding: false, offer: { quantity: { amount: 60, unit: "set" }, minimum: 10, unitPrice: 320, currency: "EGP", deliverOn: day(7) }, expiresAt: stamp(30 * 60000), constraints: [], explanation: "We have room for 60 sets." }, asked);
    const result = s.wrap ? s.wrap(body) : { message: { messageId: body?.responseId ?? "x", role: "ROLE_AGENT", parts: [{ text: "Here is our answer." }, { data: body }], ...(s.sign ? { metadata: { [`${EXTENSION}/jws`]: s.sign(body) } } : {}) } };
    send(binding === "JSONRPC" ? { jsonrpc: "2.0", id: sent.id, result } : result);
  });
  await new Promise((done) => server.listen(port, "127.0.0.1", done));
  return { origin, seen, set: (changes) => Object.assign(s, { card: (one) => one, answer: (one) => one, hold: (one) => one, http: null, wrap: null, sign: null }, changes), stop: () => new Promise((done) => { server.closeAllConnections(); server.close(done); }), day, stamp };
}
