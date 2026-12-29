// Builds every site into dist/. Usage: node build.mjs <path to agentic-web> [--live]
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const live = process.argv.includes("--live");
if (!process.argv[2] || process.argv[2].startsWith("--")) throw new Error("Usage: node build.mjs <path to agentic-web> [--live]");
const skill = join(resolve(process.argv[2]), "skills/agentify-website");
const read = (path) => readFileSync(path, "utf8");
const config = JSON.parse(read(join(here, "sites.config.json")));
const base = (site) => {
  const url = live ? site.live : site.local;
  if (!/^https:\/\//.test(url) && live) throw new Error(`Add the https address of ${site.folder} as "live" in sites.config.json.`);
  return url.replace(/\/$/, "");
};
const fill = (text, values) => text.replace(/\{\{(\w+)\}\}/g, (_, key) => String(values[key]));
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

// The kit's own shared rules, so an updated kit updates the agents too.
const template = read(join(skill, "templates/network.hocon"));
const block = (name) => template.match(new RegExp(`"${name}": """\\n([\\s\\S]*?)"""`))[1].trim();
const withRead = (text, action) => text.replaceAll("website_<read_action>", `website_${action}`);

function network({ site, description, queries, labels, replacements, agents }) {
  const body = {
    metadata: { description, sample_queries: queries },
    llm_config: { model_name: "alibaba/qwen3.8-flash" }, max_steps: 12, cruse: { version: 1 },
    ...(labels ? { link_labels: labels } : {}),
    commondefs: { replacement_strings: { site_name: site, ...replacements } },
    tools: agents.map((agent) => ({
      name: agent.name,
      function: { description: agent.description, parameters: { type: "object", properties: { request: { type: "string", description: "The request in plain language, with every detail needed." } }, required: ["request"] } },
      instructions: agent.instructions, tools: agent.tools,
    })),
  };
  return `# Written by build.mjs. Change build.mjs or sites.config.json, not this file.\n${json(body)}`;
}

function manifest({ name, front, brand, description, queries, primary, peers, tools }) {
  const m = JSON.parse(read(join(skill, "templates/agent-manifest.json")).replaceAll("<protocol_name>", "nsdeploy").replaceAll("<network_name>", name).replaceAll("<front_agent_name>", front));
  m.brand = brand;
  Object.assign(m.networks[0], { description, sample_queries: queries });
  m.linking.exports[0].aliases = [...new Set([name, front])];
  m.allowed_peers = peers;
  if (peers.length) m.peer_policy.note = "Calls the workshop sites in allowed_peers after the visitor agrees.";
  m.theme.primary = primary;
  m.actions.agentTools = tools;
  return m;
}

function siteScript({ greeting, action, dialog, details }) {
  let text = read(join(skill, "templates/site.js"));
  text = text.replace(/\/\/ TODO: import[\s\S]*?live URL mode\.\n/, "");
  text = text.replace(/static GREETING = .*;/, () => `static GREETING = ${JSON.stringify(greeting)};`);
  text = text.replace(/static DIALOGS = \{[\s\S]*?\n {2}\};/, () => `static DIALOGS = ${JSON.stringify({ [action]: dialog }, null, 4)};`);
  text = text.replace(/    \/\/ TODO: return details[\s\S]*?return \{\};/, () => details);
  if (/TODO/.test(text)) throw new Error("The kit's site.js changed. Update siteScript() in build.mjs.");
  return text;
}

const assistant = (heading, sentence) => read(join(skill, "templates/assistant-section.html"))
  .replace(/<!--[\s\S]*?-->\n/, "").replace("Ask <Site name>", heading).replace("TODO: one sentence on what the assistant can do here.", sentence);

const icon = (color, mark) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="${color}"/><path d="M7 25 25 7" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M6 12c6-5 14 13 20 8" fill="none" stroke="${mark}" stroke-width="2.5" stroke-dasharray="4 3"/></svg>\n`;

const headers = (name) => ["/agent-manifest.json", `/${name}.network.json`, "/links.json", "/agent-mcp.json", "/.well-known/nsdeploy.json", "/.well-known/nsdeploy-agent.json"]
  .map((path) => `${path}\n  Access-Control-Allow-Origin: *\n`).join("") + "/runtime/sandbox-worker.js\n  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'\n";

function finish(out, name, hocon, m, colors) {
  cpSync(join(skill, "runtime"), join(out, "runtime"), { recursive: true });
  cpSync(join(here, "src/shared/fonts"), join(out, "fonts"), { recursive: true });
  cpSync(join(here, "src/shared/garments.js"), join(out, "js/garments.js"));
  writeFileSync(join(out, `${name}.hocon`), hocon);
  writeFileSync(join(out, "agent-manifest.json"), json(m));
  writeFileSync(join(out, "links.json"), json({ version: 1, networks: { [name]: {} } }));
  writeFileSync(join(out, "_headers"), headers(name));
  writeFileSync(join(out, "favicon.svg"), icon(colors.main, colors.mark));
  const css = read(join(skill, "templates/assistant.css")).replaceAll("#2563eb", colors.main).replace("--ns-fg: #1f2328", `--ns-fg: ${colors.ink}`);
  writeFileSync(join(out, "styles.css"), `${read(join(out, "styles.css"))}\n${css}\n${colors.extra ?? ""}`);
  execFileSync("node", [join(skill, "scripts/build_network.mjs"), join(out, `${name}.hocon`), "--manifest", join(out, "agent-manifest.json")], { stdio: "inherit" });
}

const dist = join(here, "dist");
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);

for (const shop of config.workshops) {
  const out = join(dist, shop.folder);
  cpSync(join(here, "src/workshop"), out, { recursive: true });
  const { theme, folder, local, live: liveUrl, ...data } = shop;
  writeFileSync(join(out, "js/workshop-data.js"), `// Written by build.mjs from sites.config.json.\nexport const DATA = ${JSON.stringify(data, null, 2)};\n`);
  writeFileSync(join(out, "index.html"), fill(read(join(out, "index.html")), { ...data, assistant: assistant(`Ask ${shop.name}`, "Ask what we can make, how long it takes and what it costs, or reserve sewing time.") }));
  writeFileSync(join(out, "styles.css"), fill(read(join(out, "styles.css")), theme));
  const front = `${shop.id}_assistant`;
  const description = `Ask ${shop.name} what it can sew, how long it takes and what it costs.`;
  const queries = ["Can you make 120 uniform sets in 10 days?", "What is your minimum order?", "Reserve 100 polo shirts for Garden School, needed in 8 days.", "Can you deliver to another city?"];
  const hocon = network({
    site: shop.name, description, queries,
    replacements: { grounding_rules: withRead(block("grounding_rules"), "get_workshop").replace(/^TODO: list.*$/m, "This site cannot deliver, take payment, change or cancel a reservation, or design clothes."), cruse_rules: block("cruse_rules") },
    agents: [{
      name: front, description: `Gives ${shop.name}'s capacity, minimum order, price and time for sewing uniforms and shirts.`,
      instructions: `You are the assistant of {site_name}, a small workshop that sews school uniforms and polo shirts. You help schools and other sites see how many pieces the workshop can make, in what time and at what price.\n{grounding_rules}\nHow to work:\n- Speak only for this workshop. Never offer more pieces or a lower price than the quote.\n- When another site's assistant asks about an order, answer in one short line with the pieces you can make, your minimum order, the price per piece in EGP and the days needed. If you can make only some of the pieces, offer those: other workshops can make the rest.\n{cruse_rules}\n`,
      tools: ["website_get_workshop", "website_get_quote", "website_reserve_pieces"],
    }],
  });
  writeFileSync(join(out, "site.js"), siteScript({
    greeting: "Tell me the garment, how many pieces and by when. I can check our price and time, and reserve sewing time for you.",
    action: "reserve_pieces", dialog: { title: "Reserve these pieces?", sentence: "We will hold sewing time for this order. This is a demo, so nothing is made.", confirm: "Reserve pieces", decline: "Don't reserve" },
    details: `    if (action === "reserve_pieces") {\n      const check = Workshop.checkReservation(args);\n      if (!check.ok) {\n        return { refusal: check.reason };\n      }\n      return { Pieces: check.askedFor, Garment: GARMENTS[check.garment], "Needed in": \`\${args.days} days\`, Organisation: check.organisation, Total: check.totalShown };\n    }\n    return {};`,
  }).replace('import { App } from "./script.js";', 'import { Workshop } from "./js/workshop.js";\nimport { GARMENTS } from "./js/garments.js";'));
  finish(out, shop.id, hocon, manifest({ name: shop.id, front, brand: shop.name, description, queries, primary: theme.main, peers: [], tools: ["get_workshop", "get_quote", "reserve_pieces"] }), theme);
}

const out = join(dist, config.buyer.folder);
cpSync(join(here, "src/buyer"), out, { recursive: true });
const shops = config.workshops.map((shop) => ({ id: shop.id, name: shop.name, short: shop.short, page: `${base(shop)}/` }));
writeFileSync(join(out, "js/workshops.js"), `// Written by build.mjs from sites.config.json.\nexport const WORKSHOPS = ${JSON.stringify(shops, null, 2)};\n`);
writeFileSync(join(out, "index.html"), fill(read(join(out, "index.html")), { assistant: assistant("Ask the workshops", "Say what you need. The coordinator asks each workshop's own agent, and you allow each contact.") }));
const urls = config.workshops.map((shop) => `${base(shop)}/${shop.id}`);
const description = "Ask four independent workshops to share one large sewing order.";
const queries = ["We need 500 school uniform sets in 10 days. Ask all the workshops and make a plan.", "Which workshops are in this group?", "Change the order to 300 polo shirts in 12 days.", "Can you deliver the uniforms to our school?"];
const hocon = network({
  site: "Many Hands", description, queries, labels: Object.fromEntries(urls.map((url, i) => [url, shops[i].name])),
  replacements: {
    grounding_rules: withRead(block("grounding_rules"), "get_order_state").replace(/^TODO: list.*$/m, "This site cannot book a workshop, take payment, deliver, or find workshops outside its list."),
    partner_rules: withRead(block("partner_rules"), "get_order_state"), cruse_rules: block("cruse_rules"),
  },
  agents: [
    { name: "order_coordinator", description: "Asks independent workshops for offers and turns them into one plan for a large sewing order.",
      instructions: `You are the coordinator on the {site_name} website. You help a school or company share one large order of uniforms or shirts between small independent workshops.\n{grounding_rules}\nHow to work:\n- To get offers, ask ${shops.map((shop) => shop.id).join(", ")} in one reply, each with the full order, such as "Uniform sets: how many of 500 can you make in 10 days, your minimum, and price per piece?" Then record their offers, and mark any that refused as dropped out.\n- When a workshop drops out, mark it. Do not ask the others again: the page plans from their earlier offers.\n- After a plan changes, say in two or three short sentences who makes how many, the total, and what changed.\n- For approving the plan, hand over to plan_approver.\n{partner_rules}\n{cruse_rules}\n`,
      tools: ["website_get_order_state", "website_set_order", "website_record_offers", "website_mark_dropped_out", "plan_approver", ...urls] },
    { name: "plan_approver", description: "Approves the current plan after the visitor asks for it. Give it the visitor's request.",
      instructions: "You approve the plan on the {site_name} website for its coordinator. Your answer goes to the coordinator, not to the visitor. You cannot see the chat.\n{grounding_rules}\nHow to work:\n- Read the order state, then approve with its version. The browser asks the visitor to confirm.\n- If the plan is not complete, change nothing and say what is missing.\n- Return the result as short plain text.\n",
      tools: ["website_get_order_state", "website_approve_plan"] },
  ],
});
writeFileSync(join(out, "site.js"), siteScript({
  greeting: "Tell me what you need, such as 500 uniform sets in 10 days. I'll ask each workshop, then build one plan for you to approve.",
  action: "approve_plan", dialog: { title: "Approve this plan?", sentence: "This saves the plan on this page. It does not book the workshops.", confirm: "Approve plan", decline: "Keep looking" },
  details: `    if (action === "approve_plan") {\n      const check = App.page.checkApproval(args);\n      if (!check.ok) {\n        return { refusal: check.reason };\n      }\n      const { plan } = App.page.getState();\n      const details = {};\n      for (const share of plan.shares) {\n        details[share.name] = \`\${share.pieces} pieces, \${share.costShown}\`;\n      }\n      details.Total = plan.totalShown;\n      return details;\n    }\n    return {};`,
}));
finish(out, "many_hands", hocon, manifest({ name: "many_hands", front: "order_coordinator", brand: "Many Hands", description, queries, primary: "#1c2748", peers: urls.map((url) => new URL(url).origin), tools: ["get_order_state", "set_order", "record_offers", "mark_dropped_out", "approve_plan"] }),
  { main: "#1c2748", ink: "#1c2748", mark: "#f4c93c", extra: ".assistant { margin: 0; }\n.assistant h2 { margin: 0 0 6px; font-size: 1.5rem; }\n.assistant p { margin: 0 0 8px; }\n.assistant-note { font-size: .88rem; }\n.assistant-panels { grid-template-columns: minmax(0, 1fr); }\n#agent-app.ns-composed-app [data-ns-slot=\"chat\"] { height: 560px; }\n" });
