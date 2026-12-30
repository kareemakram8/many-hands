// The dress rehearsal for publishing, on this computer: four https addresses in Cloudflare's
// own local Pages server, and the judges' service in Cloudflare's own local runtime, with
// the scripted AI model. It publishes nothing, and it does not prove that the real
// published sites work.
//   cd service && npm install && cd ..
//   node tests/rehearsal.mjs KIT MODULES [--only=hosting,story,hosted,limits,byok,hostile]
import https from "node:https";
import http from "node:http";
import { spawn, execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { startCloudflare } from "./scripted-cloudflare.mjs";
import { startService } from "../service/test/helpers.mjs";
const [kit, tools] = process.argv.slice(2).filter((item) => !item.startsWith("--")).map((item) => resolve(item));
const only = process.argv.find((item) => item.startsWith("--only="))?.slice(7).split(",");
const wants = (name) => !only || only.includes(name);
const work = mkdtempSync(join(tmpdir(), "rehearsal-")), PORT = "8443", ZONE = "many-hands.test";
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const children = [];
const close = () => { for (const child of children) { try { process.kill(-child.pid, "SIGTERM"); } catch { /* stopped */ } } rmSync(work, { recursive: true, force: true }); };
process.on("exit", close);

const config = JSON.parse(readFileSync("sites.config.json", "utf8"));
const sites = [config.lead, ...config.partners];
for (const site of sites) site.live = `https://${site.folder}.${ZONE}`;
config.judges = { live: `https://judges.${ZONE}`, provider: "cloudflare" };
const file = join(work, "sites.json");
writeFileSync(file, JSON.stringify(config));
execFileSync(process.execPath, ["build.mjs", kit, "--live", `--config=${file}`], { stdio: ["ignore", "ignore", "inherit"] });

// ---- four Pages servers ----
const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/proxy/i.test(name)));
const ports = {};
const startPages = async (site, port, folder) => {
  const child = spawn(process.execPath, [resolve("service/node_modules/wrangler/bin/wrangler.js"), "pages", "dev", folder, "--port", String(port), "--ip", "127.0.0.1", "--inspector-port", "0", "--compatibility-date", "2026-12-01", "--persist-to", join(work, `state-${port}`)], { cwd: work, stdio: "ignore", detached: true, env: { ...clean, CI: "1", WRANGLER_SEND_METRICS: "false" } });
  children.push(child);
  for (let turn = 0; turn < 150; turn += 1) { try { await fetch(`http://127.0.0.1:${port}/agent-manifest.json`); return child; } catch { await wait(200); } }
  throw new Error(`Pages did not start for ${site.name}`);
};
await Promise.all(sites.map((site, index) => { ports[`${site.folder}.${ZONE}`] = 8810 + index; return startPages(site, 8810 + index, resolve("dist", site.folder)); }));
ports[`judges.${ZONE}`] = 8820;

// ---- one https front door, like Cloudflare's ----
execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", join(work, "key"), "-out", join(work, "cert"), "-days", "2", "-subj", "/CN=rehearsal"], { stdio: "ignore" });
let extra = {}, dropPolicy = false;
https.createServer({ key: readFileSync(join(work, "key")), cert: readFileSync(join(work, "cert")) }, (request, response) => {
  const host = String(request.headers.host).split(":")[0], port = ports[host];
  if (!port) { response.writeHead(404); return response.end(); }
  const inner = http.request({ host: "127.0.0.1", port, method: request.method, path: request.url, headers: { ...request.headers, host: `127.0.0.1:${port}` } }, (reply) => {
    const headers = { ...reply.headers, ...(host.startsWith("judges") ? {} : extra) };
    if (dropPolicy) delete headers["content-security-policy"];
    response.writeHead(reply.statusCode, headers); reply.pipe(response);
  });
  inner.on("error", () => { if (!response.headersSent) response.writeHead(502); response.end(); });
  response.on("close", () => inner.destroy());
  request.pipe(inner);
}).listen(Number(PORT), "127.0.0.1");

// ---- the judges' service ----
const model = startCloudflare(9100);
let service;
const useService = async (vars = {}) => { await service?.stop(); await wait(300); service = await startService({ port: 8820, vars: { PROVIDER: "cloudflare", PROVIDER_ACCOUNT: "0123456789abcdef0123456789abcdef", ALLOWED_ORIGINS: sites.map((site) => site.live).join(","), ...vars } }); };
await useService();

const env = { ...clean, REHEARSAL_PORT: PORT, CHROME_EXTRA: `--no-proxy-server;--ignore-certificate-errors;--host-resolver-rules=MAP *.${ZONE}:443 127.0.0.1:${PORT}` };
const results = [];
// Started apart, because this program must keep serving while a test runs.
const run = (name, args, { fails = false } = {}) => new Promise((done) => {
  const child = spawn(process.execPath, args, { env });
  let text = "";
  for (const part of [child.stdout, child.stderr]) part.on("data", (words) => { text += words; });
  child.on("exit", (code) => {
    const ok = fails ? code === 1 && fails.test(text) : code === 0;
    results.push(ok);
    console.log(`\n==== ${ok ? "PASS" : "FAIL"}  ${name}${fails ? " (it must fail here, and it did" + (ok ? ")" : " NOT)") : ""}`);
    console.log(text.split("\n").filter((line) => (fails ? /^FAIL/.test(line) : /^(PASS|FAIL|STOPPED|NOTE|\s{6}|\d+ passed|\d{4}-)/.test(line))).slice(0, fails ? 3 : 200).join("\n").slice(0, 14000));
    done();
  });
});
const at = `--published=${file}`;
if (wants("hosting")) {
  await run("hosting check", ["deploy/check-hosting.mjs", at]);
  await run("uptime check", ["deploy/check-hosting.mjs", at, "--quick"]);
  extra = { "X-Frame-Options": "SAMEORIGIN" };
  await run("hosting check with X-Frame-Options", ["deploy/check-hosting.mjs", at], { fails: /X-Frame-Options breaks quotes/ });
  extra = { "Cross-Origin-Opener-Policy": "same-origin" };
  await run("hosting check with Cross-Origin-Opener-Policy", ["deploy/check-hosting.mjs", at], { fails: /FAIL .*breaks holds/ });
  extra = {}; dropPolicy = true;
  await run("hosting check without the _headers file", ["deploy/check-hosting.mjs", at], { fails: /FAIL .*_headers file works/ });
  dropPolicy = false;
  const keep = ports[`corner-loom.${ZONE}`]; delete ports[`corner-loom.${ZONE}`];
  await run("uptime check with one site down", ["deploy/check-hosting.mjs", at, "--quick"], { fails: /FAIL .*Corner Loom/ });
  ports[`corner-loom.${ZONE}`] = ports[`blue-thimble.${ZONE}`];
  await run("uptime check with the wrong site at one address", ["deploy/check-hosting.mjs", at, "--quick"], { fails: /FAIL .*Corner Loom/ });
  ports[`corner-loom.${ZONE}`] = keep;
}
if (wants("hosted")) await run("hosted AI access, no key", ["tests/hosted-access.mjs", kit, tools, at]);
if (wants("limits")) for (const [name, vars] of [["off", { SERVICE_ON: "no" }], ["cap", { SPENDING_CAP_USD: "0.001" }], ["visitor", { VISITOR_WORKFLOWS_PER_DAY: "0.01" }], ["ledger", { TEST_BREAK: "reserve" }], ["provider", { TEST_PROVIDER_URL: "http://127.0.0.1:9199/v1/messages" }]]) {
  await useService(vars);
  await run(`hosted AI access when it cannot answer: ${name}`, ["tests/hosted-access.mjs", kit, tools, at, `--expect=${name}`]);
  if (name === "cap") await run("uptime check at the spending limit", ["deploy/check-hosting.mjs", at, "--quick"], { fails: /spending limit reached/ });
}
if (wants("byok")) { await useService({ SERVICE_ON: "no" }); await run("own key, while the judges' service is off", ["tests/byok.mjs", kit, tools, at]); await useService(); }
if (wants("hostile")) await run("hostile partner", ["tests/hostile-partner.mjs", kit, tools, at]);
if (wants("story")) await run("the full story", ["tests/story.mjs", kit, tools, join(work, "shots"), at]);
console.log(`\nREHEARSAL: ${results.filter(Boolean).length} of ${results.length} parts passed. Nothing was published.`);
await service.stop(); model.close();
// Leave the local build behind, as every other test expects it.
spawnSync(process.execPath, ["build.mjs", kit], { stdio: "ignore" });
process.exit(results.every(Boolean) ? 0 : 1);
