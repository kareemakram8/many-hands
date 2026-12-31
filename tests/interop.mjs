// Can each of the four sites really use the public agent files of the other three, in a browser?
// Published addresses only. It reads public files and changes nothing.
//   node tests/interop.mjs node_modules
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
const { chromium } = createRequire(`${resolve(process.argv[2])}/`)("playwright");
const config = JSON.parse(readFileSync("sites.config.json", "utf8")), sites = [config.lead, ...config.partners].map((site) => ({ id: site.id, name: site.name, origin: new URL(site.live).origin }));
let passed = 0, failed = 0;
const check = (name, ok, detail = "") => { ok ? passed += 1 : failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${JSON.stringify(detail).slice(0, 700)}`}`); };
const browser = await chromium.launch({ channel: "chrome", args: ["--no-sandbox"] }), read = {};
console.log(`${browser.version()}, ${new Date().toISOString()}\n`);
for (const from of sites) {
  const page = await (await browser.newContext()).newPage(), errors = [];
  page.on("pageerror", (error) => errors.push(error.message)); await page.goto(`${from.origin}/`, { waitUntil: "load" }); await page.waitForTimeout(1500);
  for (const to of sites.filter((site) => site !== from)) {
    const seen = await page.evaluate(async ([base, id]) => {
      const get = async (path) => { try { const reply = await fetch(`${base}/${path}`, { cache: "no-store" }); return { status: reply.status, body: await reply.text() }; } catch (error) { return { status: 0, body: String(error) }; } };
      const manifest = await get("agent-manifest.json"), entry = (() => { try { return JSON.parse(manifest.body).networks[0]; } catch { return null; } })();
      return { manifest, network: entry ? await get(new URL(entry.hocon, `${base}/`).pathname.slice(1)) : null, links: await get("links.json"), mcp: await get("agent-mcp.json"), control: await fetch(`${base}/agent-manifest.json`, { headers: { "X-Many-Hands": "1" } }).then((reply) => reply.status, () => 0), here: location.origin, id };
    }, [to.origin, to.id]);
    const json = (item) => { try { return JSON.parse(item.body); } catch { return null; } }, manifest = json(seen.manifest), network = seen.network && json(seen.network);
    read[to.id] = { manifest, network };
    check(`${from.name} finds ${to.name}: manifest, front agent and network file`, seen.manifest.status === 200 && manifest?.networks?.[0]?.name === to.id && Boolean(manifest.networks[0].front_man) && seen.network?.status === 200 && network?.tools?.some((tool) => tool.name === manifest.networks[0].front_man), [seen.manifest.status, manifest?.networks, seen.network?.status]);
    check(`${from.name} may read ${to.name}'s links.json and MCP file`, seen.links.status === 200 && json(seen.links) && seen.mcp.status === 200 && json(seen.mcp), [seen.links.status, seen.mcp.status]);
    // The control: a request that needs more permission than "read a public file" must be refused, or
    // this test would not prove that the browser applies its cross-origin rules here.
    check(`the browser applies its cross-origin rules between ${from.name} and ${to.name}`, seen.here === from.origin && seen.here !== to.origin && seen.control === 0, [seen.here, seen.control]);
  }
  check(`${from.name}: no page error`, !errors.length, errors); await page.context().close();
}
const lead = read[sites[0].id], partners = sites.slice(1), refs = (lead.network.tools ?? []).flatMap((tool) => tool.tools ?? []).filter((name) => /^https:/.test(name));
check("the lead's network names exactly the three partners, by their public network addresses", refs.sort().join() === partners.map((site) => `${site.origin}/${site.id}`).sort().join(), refs);
check("the lead's manifest allows exactly these three origins", [...lead.manifest.allowed_peers].sort().join() === partners.map((site) => site.origin).sort().join(), lead.manifest.allowed_peers);
for (const site of partners) check(`${site.name} calls nobody`, (read[site.id].manifest.allowed_peers ?? []).length === 0 && !(read[site.id].network.tools ?? []).some((tool) => (tool.tools ?? []).some((name) => /^https?:/.test(name))));
await browser.close();
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
