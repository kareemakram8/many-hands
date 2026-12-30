// Click through the whole demo by hand, on this computer, with no AI key and no cost.
//   node build.mjs KIT && node tests/preview.mjs KIT
// A scripted AI answers in place of a real one, so this shows the pages and not how an AI
// behaves. It works on a temporary copy: dist/ and the published sites do not change.
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { startModel } from "./mock-model.mjs";
const kit = resolve(process.argv[2] ?? "../agentic-web"), config = JSON.parse(readFileSync("sites.config.json", "utf8")), sites = [config.lead, ...config.partners];
const server = join(kit, "skills/agentify-website/scripts/serve_site.mjs");
if (!existsSync(server) || !existsSync(join("dist", config.lead.folder, "index.html"))) { console.error("Build first: node build.mjs ../agentic-web\nThen: node tests/preview.mjs ../agentic-web"); process.exit(2); }
const work = mkdtempSync(join(tmpdir(), "many-hands-preview-")), children = [];
cpSync("dist", work, { recursive: true });
for (const site of sites) {
  const file = join(work, site.folder, "agent-manifest.json"), manifest = JSON.parse(readFileSync(file, "utf8"));
  Object.assign(manifest.llm_router, { base_url: "http://127.0.0.1:9000/v1", publisher_funded: true, mock: false });
  writeFileSync(file, JSON.stringify(manifest));
  const { port, hostname } = new URL(site.local);
  children.push(spawn(process.execPath, [server, join(work, site.folder), "--port", port, "--open-as", hostname], { stdio: "ignore" }));
}
startModel(9000, { honest: true });
process.on("exit", () => children.forEach((child) => child.kill()));
for (const name of ["SIGINT", "SIGTERM"]) process.on(name, () => process.exit(0));
console.log(`The AI here is scripted. Start with ${config.lead.name}.\n\n${sites.map((site) => `  ${site.name.padEnd(26)}${site.local}`).join("\n")}\n\nPress Ctrl+C to stop.`);
