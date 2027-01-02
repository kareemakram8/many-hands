// Starts the four built sites on this computer. Usage: node start.mjs <path to agentic-web>
// Stop them with Ctrl+C.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const fail = (line) => { console.error(line); process.exit(1); };
if (!process.argv[2]) fail("Say where the starter kit is: node start.mjs ../agentic-web");
const server = join(resolve(process.argv[2]), "skills/agentify-website/scripts/serve_site.mjs");
if (!existsSync(server)) fail(`This is not the agentic-web folder: ${process.argv[2]}`);
const config = JSON.parse(readFileSync(join(here, "sites.config.json"), "utf8"));
const sites = [config.lead, ...config.partners];
const missing = sites.filter((site) => !existsSync(join(here, "dist", site.folder, "index.html")));
if (missing.length) fail(`Build the sites first: node build.mjs ${process.argv[2]}`);
const running = sites.map((site) => {
  const { port, hostname } = new URL(site.local);
  const child = spawn(process.execPath, [server, join(here, "dist", site.folder), "--port", port, "--open-as", hostname], { stdio: ["ignore", "ignore", "inherit"] });
  child.on("exit", (code) => { if (code) { console.error(`${site.name} stopped. Is port ${port} already in use?`); process.exit(1); } });
  console.log(`${site.name}: ${site.local}/`);
  return child;
});
console.log(`\nStart here: ${config.lead.local}/   Use exactly these addresses. Stop with Ctrl+C.`);
const stop = () => { for (const child of running) child.kill(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
