// Checks published sites from outside, without a browser, an AI model or any cost.
//   node deploy/check-hosting.mjs [--published=file.json] [--quick]
// Full check, after publishing: compares every published file with dist/, and checks the
// headers, the redirects, the four addresses and the judges' service.
// --quick is the uptime check: is every site up, is it the right site, does the service answer?
import https from "node:https";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
const option = (name) => { const item = process.argv.find((word) => word === `--${name}` || word.startsWith(`--${name}=`)); return item === undefined ? null : item.slice(name.length + 3) || true; };
const file = option("published"), quick = option("quick");
const config = JSON.parse(readFileSync(typeof file === "string" ? file : "sites.config.json", "utf8"));
const sites = [config.lead, ...config.partners];
// For the rehearsal on this computer only: send every address to one local port.
const local = process.env.REHEARSAL_PORT;
const get = (url, { method = "GET", headers = {} } = {}) => new Promise((done, failed) => {
  const { hostname, pathname, search } = new URL(url);
  const request = https.request({ method, path: pathname + search, headers: { Host: hostname, "User-Agent": "many-hands-check", ...headers }, servername: hostname, timeout: 15000, ...(local ? { host: "127.0.0.1", port: local, rejectUnauthorized: false } : { host: hostname }) }, (reply) => {
    const parts = [];
    reply.on("data", (part) => parts.push(part)).on("end", () => done({ status: reply.statusCode, headers: reply.headers, body: Buffer.concat(parts) }));
  });
  request.on("timeout", () => request.destroy(new Error("no answer in 15 seconds"))).on("error", failed).end();
});
let failed = 0, passed = 0;
const check = (name, ok, detail = "") => { ok ? passed += 1 : failed += 1; if (!ok || !quick) console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${typeof detail === "string" ? detail : JSON.stringify(detail)}`}`); };
const tryIt = async (name, work) => { try { await work(); } catch (error) { check(name, false, error.message); } };
const isJson = (reply) => { try { JSON.parse(reply.body); return /json/.test(reply.headers["content-type"] ?? ""); } catch { return false; } };

const origins = sites.map((site) => { try { return new URL(site.live).origin; } catch { return null; } });
if (origins.includes(null)) { console.error("Fill in the four https addresses first."); process.exit(2); }
check("four different https addresses", new Set(origins).size === 4 && origins.every((origin) => origin.startsWith("https://")), origins);

for (const [index, site] of sites.entries()) {
  const origin = origins[index], others = origins.filter((item) => item !== origin);
  await tryIt(`${site.name} answers`, async () => {
    const home = await get(`${origin}/`);
    check(`${site.name}: the page is up, and it is the right site`, home.status === 200 && home.body.includes(site.name) && home.body.includes(origin), home.status);
    // An unknown path answers with the home page on Cloudflare Pages, so look at the content.
    const manifest = await get(`${origin}/agent-manifest.json`, { headers: { Origin: others[0] } });
    check(`${site.name}: other sites can read its agent file`, manifest.status === 200 && isJson(manifest) && JSON.parse(manifest.body).networks[0].name === site.id && ["*", others[0]].includes(manifest.headers["access-control-allow-origin"]), [manifest.status, manifest.headers["access-control-allow-origin"]]);
    if (quick) return;
    const peers = JSON.parse(manifest.body).allowed_peers;
    check(`${site.name}: its list of partners has the published addresses`, index ? peers.length === 0 : JSON.stringify([...peers].sort()) === JSON.stringify([...others].sort()), peers);

    const folder = join("dist", site.folder), wrong = [], blocked = [], closed = [];
    const list = (path) => readdirSync(path, { withFileTypes: true }).flatMap((item) => (item.isDirectory() ? list(join(path, item.name)) : [join(path, item.name)]));
    for (const path of list(folder).map((item) => relative(folder, item).replaceAll("\\", "/")).filter((item) => item !== "_headers")) {
      const address = `${origin}/${path}`;
      let reply = await get(address, { headers: { Origin: others[0] } }), moved = false;
      if ([301, 302, 307, 308].includes(reply.status)) { const next = new URL(reply.headers.location, address); moved = true; if (next.origin === origin) reply = await get(next.href, { headers: { Origin: others[0] } }); }
      if (reply.status !== 200 || !reply.body.equals(readFileSync(join(folder, path)))) wrong.push(`${path} (${reply.status}${moved ? ", moved" : ""})`);
      const { "x-frame-options": frame, "cross-origin-opener-policy": opener, "cross-origin-resource-policy": resource, "content-security-policy": policy } = reply.headers;
      if (frame || /frame-ancestors/.test(policy ?? "")) blocked.push(`${path}: ${frame ?? policy}`);
      if (opener && opener !== "unsafe-none") closed.push(`${path}: ${opener}`);
      if (resource && resource !== "cross-origin") blocked.push(`${path}: ${resource}`);
    }
    check(`${site.name}: every published file is exactly the built file`, wrong.length === 0, wrong.slice(0, 8));
    check(`${site.name}: no header stops other sites from using its hidden frame (X-Frame-Options breaks quotes)`, blocked.length === 0, blocked.slice(0, 3));
    check(`${site.name}: no header cuts the partner window off (Cross-Origin-Opener-Policy breaks holds)`, closed.length === 0, closed.slice(0, 3));
    const worker = await get(`${origin}/runtime/sandbox-worker.js`);
    check(`${site.name}: the _headers file works`, (worker.headers["content-security-policy"] ?? "").includes("connect-src 'none'"), worker.headers["content-security-policy"] ?? "no policy");
    for (const path of ["agent-manifest.json", `${site.id}.network.json`, "links.json", "agent-mcp.json", ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json"]) {
      const reply = await get(`${origin}/${path}`, { headers: { Origin: others[0] } });
      if (reply.status !== 200 || !isJson(reply) || reply.headers["access-control-allow-origin"] !== "*") check(`${site.name}: ${path} is public JSON`, false, [reply.status, reply.headers["content-type"], reply.headers["access-control-allow-origin"]]);
    }
  });
}

if (config.judges?.live) await tryIt("the judges' service answers", async () => {
  const service = new URL(config.judges.live).origin;
  const health = await get(`${service}/health`);
  check("the judges' service is ready", health.status === 200 && JSON.parse(health.body).state === "ready", health.body.toString().slice(0, 200));
  if (quick) return;
  check("the judges' service has its own address", !origins.includes(service), service);
  for (const [index, origin] of [...origins, "https://another-site.example"].entries()) {
    const reply = await get(`${service}/v1/chat/completions`, { method: "OPTIONS", headers: { Origin: origin, "Access-Control-Request-Method": "POST" } });
    check(index < 4 ? `the service answers ${origin}` : "the service refuses another site", index < 4 ? reply.headers["access-control-allow-origin"] === origin : !reply.headers["access-control-allow-origin"], reply.headers["access-control-allow-origin"] ?? "no permission");
  }
  const manifest = JSON.parse((await get(`${origins[0]}/agent-manifest.json`)).body);
  check("the lead site uses this service", manifest.llm_router.base_url === `${service}/v1` && manifest.llm_router.publisher_funded === true, manifest.llm_router);
});
else if (!quick) console.log("NOTE  No judges' service in this file: visitors need their own AI key.");
console.log(`${new Date().toISOString()}  ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
