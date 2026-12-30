import http from "node:http";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
const here = resolve(import.meta.dirname, "..");
export const ORIGIN = "http://127.0.0.1:8080";
export const KEY = "INVENTED-provider-key-987654";
export const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// A scripted AI provider. `mode` says how it behaves for the next requests.
export async function startProvider(port) {
  const provider = { calls: [], mode: "good", delay: 0, usage: { prompt_tokens: 1000, completion_tokens: 200 } };
  provider.server = http.createServer(async (request, response) => {
    let text = "";
    for await (const part of request) text += part;
    const call = { headers: request.headers, body: JSON.parse(text), closed: false };
    provider.calls.push(call);
    response.on("close", () => { call.closed = !response.writableEnded; });
    const { mode, usage } = provider;
    await wait(provider.delay);
    if (mode === "drop") return request.socket.destroy();
    if (mode === "hang") return;
    if (Number(mode)) { response.writeHead(Number(mode), { "Content-Type": "application/json" }); return response.end(`{"error":{"message":"secret detail ${KEY}"}}`); }
    response.writeHead(200, { "Content-Type": "text/event-stream" });
    const send = (data) => response.write(`data: ${JSON.stringify(data)}\n\n`);
    send({ model: "scripted", choices: [{ index: 0, delta: { role: "assistant", content: "Hello " } }] });
    if (mode === "cut") { await wait(50); return request.socket.destroy(); }
    if (mode === "endless") { const timer = setInterval(() => send({ choices: [{ index: 0, delta: { content: "more " } }] }), 30); response.on("close", () => clearInterval(timer)); return; }
    send({ choices: [{ index: 0, delta: { content: "there." }, finish_reason: "stop" }] });
    if (mode === "no usage") return response.end("data: [DONE]\n\n");
    if (mode === "ends early") { send({ choices: [], usage }); return response.end(); }
    // The counts arrive in two pieces, as they can on a real network.
    const last = `data: ${JSON.stringify({ choices: [], usage })}\n\ndata: [DONE]\n\n`;
    response.write(last.slice(0, 25)); await wait(20); response.end(last.slice(25));
  });
  await new Promise((ready) => provider.server.listen(port, "127.0.0.1", ready));
  return provider;
}

// Runs the service in Cloudflare's own local runtime.
export async function startService({ port, vars = {}, folder = mkdtempSync(join(tmpdir(), "judges-")), entry = "test/entry.js" }) {
  const config = join(folder, "wrangler.json");
  writeFileSync(config, JSON.stringify({
    name: "judges-test", main: join(here, entry), compatibility_date: "2026-12-01",
    durable_objects: { bindings: [{ name: "LEDGER", class_name: "SpendingLedger" }] }, migrations: [{ tag: "v1", new_sqlite_classes: ["SpendingLedger"] }],
    vars: { SERVICE_ON: "yes", PROVIDER: "anthropic", SPENDING_CAP_USD: "100", ALLOWED_ORIGINS: `${ORIGIN},http://localhost:8082`, VISITOR_WORKFLOWS_PER_DAY: "1000", REQUESTS_PER_WORKFLOW: "12", VISITOR_REQUESTS_PER_MINUTE: "1000", MAX_OUTPUT_TOKENS: "4096", PROVIDER_SECONDS: "95", TEST_PROVIDER_URL: "http://127.0.0.1:9100/v1/chat/completions", ...vars },
  }));
  // Secrets live apart from the settings, as in real use, and wrangler does not print them.
  writeFileSync(join(folder, ".dev.vars"), `PROVIDER_KEY=${KEY}\nVISITOR_SALT=salt\n`);
  const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/proxy/i.test(name)));
  const child = spawn(process.execPath, [join(here, "node_modules/wrangler/bin/wrangler.js"), "dev", "--local", "--config", config, "--port", String(port), "--ip", "127.0.0.1", "--inspector-port", "0", "--persist-to", join(folder, "state"), "--show-interactive-dev-session=false"], { cwd: folder, env: { ...clean, WRANGLER_SEND_METRICS: "false", CI: "1" }, detached: true });
  const service = { url: `http://127.0.0.1:${port}`, folder, log: "" };
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (part) => { service.log += part; });
  service.stop = async ({ keep = false } = {}) => { try { process.kill(-child.pid, "SIGTERM"); } catch { /* already stopped */ } await Promise.race([new Promise((done) => child.on("exit", done)), wait(5000)]); if (!keep) rmSync(folder, { recursive: true, force: true }); };
  service.state = async (later = 0) => (await fetch(`${service.url}/test/state?later=${later}`)).json();
  service.notes = () => service.log.split("\n").filter((line) => line.startsWith("{")).map((line) => { try { return JSON.parse(line); } catch { return {}; } });
  for (let turn = 0; turn < 150; turn += 1) { try { await fetch(`${service.url}/health`); return service; } catch { await wait(200); } }
  await service.stop();
  throw new Error(`The service did not start:\n${service.log.slice(-2000)}`);
}

export const bodyOf = (words = "Hello", more = {}) => JSON.stringify({ model: "claude-sonnet-5-6", stream: true, messages: [{ role: "system", content: "You are the order desk of Three Needles Cooperative, a small workshop." }, { role: "user", content: words }], ...more });
export const ask = (service, body = bodyOf(), headers = {}, init = {}) => fetch(`${service.url}/v1/chat/completions`, { method: "POST", body, headers: { Origin: ORIGIN, "Content-Type": "application/json", ...headers }, ...init });
export const until = async (test, ms = 8000) => { const end = Date.now() + ms; for (;;) { const value = await test(); if (value) return value; if (Date.now() > end) throw new Error(`not true after ${ms} ms: ${test}`); await wait(50); } };
