// The real-AI tests in one command, for the owner. It asks for the Cloudflare account ID and the
// token (they stay in this program's memory, and only stars are shown), builds the sites, runs the
// conversation with all five agents and then three practice orders, and saves what it prints.
//   node tests/real-ai/run.mjs            conversation, then three practice orders. Not counted
//   node tests/real-ai/run.mjs --unseen   first the questions that nobody prepared the agents for, then the same
//   node tests/real-ai/run.mjs --read     only the first step: what the model understands. Short
//   node tests/real-ai/run.mjs --counted  the ten counted runs, on the final version
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../.."), dry = process.argv.includes("--dry-run");
process.chdir(root); // it works from any folder
const stop = (words) => { console.error(`\n${words}`); process.exit(2); };
const kit = resolve(process.argv.find((item) => item.startsWith("--kit="))?.slice(6) ?? "../agentic-web"), modules = resolve(process.argv.find((item) => item.startsWith("--modules="))?.slice(10) ?? "node_modules");
if (!existsSync(join(kit, "skills/agentify-website"))) stop(`The agentic-web folder is not at ${kit}.`);
if (!existsSync(join(modules, "playwright"))) stop(`Run "npm install" in ${root} first.`);

// Reads one secret line. Each character is shown as a star.
const secret = (name) => new Promise((done) => {
  const { stdin, stdout } = process; let value = "";
  if (!stdin.isTTY) stop("Open PowerShell and run this command there.");
  stdout.write(`${name}: `); stdin.setRawMode(true); stdin.resume(); stdin.setEncoding("utf8");
  const read = (text) => { for (const letter of text.replace(/\x1b\[20[01]~/g, "")) {
    if (letter === "\u0003") { stdin.setRawMode(false); stop("Stopped."); }
    if (letter === "\r" || letter === "\n") { if (!value) continue; stdin.off("data", read); stdin.setRawMode(false); stdin.pause(); stdout.write("\n"); return done(value.trim()); }
    if (letter === "\u007f" || letter === "\b") { if (value) { value = value.slice(0, -1); stdout.write("\b \b"); } } else if (letter >= " ") { value += letter; stdout.write("*"); }
  } };
  stdin.on("data", read);
});
const env = { ...process.env, NODE_NO_WARNINGS: "1" };
if (!dry) {
  env.CLOUDFLARE_ACCOUNT_ID ||= await secret("1 of 2. Paste your Cloudflare Account ID, then press Enter");
  if (!/^[0-9a-f]{32}$/i.test(env.CLOUDFLARE_ACCOUNT_ID)) stop("An Account ID has 32 letters and digits. This one does not. Nothing was sent. Run the command again.");
  env.CLOUDFLARE_API_TOKEN ||= await secret("2 of 2. Paste your Workers AI token, then press Enter");
  if (env.CLOUDFLARE_API_TOKEN.length < 30) stop("This token is too short. Nothing was sent. Run the command again.");
}
const version = spawnSync("git", ["log", "--oneline", "-1"], { encoding: "utf8" }).stdout?.trim() ?? "unknown";
console.log(`\nVersion: ${version}\nBuilding the four sites...`);
const built = spawnSync(process.execPath, ["build.mjs", kit], { env: { ...process.env, NODE_NO_WARNINGS: "1" }, encoding: "utf8" });
if (built.status) stop(`The build failed:\n${built.stderr.slice(-800)}`);

const lines = [`Version: ${version}`, `Started: ${new Date().toISOString()}${dry ? " DRY RUN" : ""}`], hide = [env.CLOUDFLARE_API_TOKEN, env.CLOUDFLARE_ACCOUNT_ID].filter(Boolean);
const clean = (text) => hide.reduce((now, value) => now.replaceAll(value, "[hidden]"), text);
const run = (title, ...options) => start(title, ["tests/real-ai/trials.mjs", kit, modules, "--provider=cloudflare", ...options]);
const start = (title, words) => new Promise((done) => {
  console.log(`\n===== ${title} =====`); lines.push(`\n===== ${title} =====`);
  const child = spawn(process.execPath, [...words, ...(dry ? ["--dry-run"] : [])], { env });
  for (const from of [child.stdout, child.stderr]) { from.setEncoding("utf8"); from.on("data", (text) => { const words = clean(text); process.stdout.write(words); lines.push(words.replace(/\n$/, "")); }); }
  child.on("close", done);
});
let status = 0;
if (process.argv.includes("--read")) status = await start("What the model understands", ["tests/real-ai/read.mjs"]);
else if (process.argv.includes("--counted")) status = await run("Ten counted runs");
else { if (process.argv.includes("--unseen")) status = await run("Questions that nobody prepared the agents for", "--talk=unseen"); if (!status) status = await run("A conversation with all five agents", "--talk"); if (!status) status = await run("Three practice orders", "--pilot", "--runs=3"); else console.log("\nThe conversation stopped early, so the practice orders were not started."); }
mkdirSync("real-ai-results", { recursive: true });
const file = resolve("real-ai-results", `SEND-THIS-${process.argv.includes("--counted") ? "counted" : process.argv.includes("--read") ? "read" : "talk"}.txt`);
writeFileSync(file, `${lines.join("\n")}\n`);
console.log(`\nFinished. Attach this file in the chat:\n  ${file}\nIt does not contain your token.`);
process.exit(status);
