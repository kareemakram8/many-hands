// Shows where a visitor's own AI key goes when all three partners are really contacted.
// It uses an invented key and the scripted model, so it needs no real key. Build all four
// sites first.
//   node build.mjs KIT && node tests/key-isolation.mjs KIT <node_modules folder>
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { startModel } from "./mock-model.mjs";
const [kit, tools] = process.argv.slice(2);
const { chromium } = createRequire(`${tools}/`)("playwright");
const KEY = "INVENTED-visitor-key-123456";
const PROVIDER = "127.0.0.1:9000";
const SITES = { "three-needles": "http://127.0.0.1:8080", "safsaf-stitch-house": "http://localhost:8081", "blue-thimble": "http://localhost:8082", "corner-loom": "http://localhost:8084" };
const PARTNERS = Object.values(SITES).slice(1).map((origin) => new URL(origin).host);
const work = "/tmp/many-hands-key";
rmSync(work, { recursive: true, force: true });
cpSync("dist", work, { recursive: true });
const children = [];
process.on("exit", () => { for (const child of children) child.kill(); });
for (const [folder, origin] of Object.entries(SITES)) {
  const file = `${work}/${folder}/agent-manifest.json`;
  const manifest = JSON.parse(readFileSync(file));
  manifest.llm_router = { base_url: `http://${PROVIDER}/v1`, mock: false, byok_router: `http://${PROVIDER}/v1` };
  writeFileSync(file, JSON.stringify(manifest));
  const url = new URL(origin);
  children.push(spawn("node", [`${kit}/skills/agentify-website/scripts/serve_site.mjs`, `${work}/${folder}`, "--port", url.port, "--open-as", url.hostname], { stdio: "ignore" }));
}
const model = startModel(9000);
await new Promise((resolve) => setTimeout(resolve, 2500));
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
let failed = 0, passed = 0;
const check = (name, ok, detail = "") => { ok ? passed += 1 : failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${JSON.stringify(detail)}`}`); };
try {
  const context = await browser.newContext();
  const requests = [];
  context.on("request", (request) => requests.push(request));
  const page = await context.newPage();
  await page.goto(`${SITES["three-needles"]}/`);
  await page.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("key"));
  await page.evaluate(() => document.querySelectorAll("#agent-app details").forEach((item) => { item.open = true; }));
  await page.locator("#agent-app input[type=password]").first().fill(KEY);
  await page.locator("#agent-app button", { hasText: "Save and start" }).click();
  await page.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("connected"));
  await page.click("#ask");
  for (let i = 0; i < 3; i += 1) {
    const card = page.locator(".ns-consent:has(.ns-consent-actions)").first();
    await card.waitFor({ timeout: 15000 });
    await card.locator("button", { hasText: /^Allow$/ }).click();
  }
  const state = () => page.evaluate(async () => (await import("/script.js")).App.page.getState());
  for (let i = 0; i < 100 && (await state()).offer.missing; i += 1) await page.waitForTimeout(200);
  await page.waitForTimeout(1500);
  check("all three partners were really asked, on the visitor's key", (await state()).partners.every((partner) => partner.answer === "offered"));
  const seen = {};
  for (const request of requests) {
    const url = new URL(request.url());
    const headers = await request.allHeaders().catch(() => ({}));
    const entry = (seen[url.host] ??= { requests: 0, places: new Set() });
    entry.requests += 1;
    for (const [place, value] of [["address", decodeURIComponent(request.url())], ["body", request.postData() ?? ""], ...Object.entries(headers)]) if (String(value).includes(KEY)) entry.places.add(place);
  }
  const count = PARTNERS.reduce((sum, host) => sum + (seen[host]?.requests ?? 0), 0);
  console.log(`      requests to partners: ${count}`);
  check("every partner was contacted", PARTNERS.every((host) => seen[host]?.requests > 0), Object.keys(seen));
  check("no request to a partner carried the key: not in the address, body, cookies or any header", PARTNERS.every((host) => seen[host].places.size === 0), PARTNERS.map((host) => [host, [...seen[host].places]]));
  check("the AI provider received it, only as its authorization", [...seen[PROVIDER].places].join() === "authorization", [...seen[PROVIDER].places]);
  // On local addresses only, the kit mirrors the key in a cookie, so our own server sees it.
  const others = Object.keys(seen).filter((host) => host !== PROVIDER && seen[host].places.size);
  check("nothing else received it, except the lead's own local server through the kit's local cookie", others.every((host) => host === "127.0.0.1:8080" && [...seen[host].places].join() === "cookie"), others);
  await page.evaluate(() => document.querySelectorAll("#agent-app details").forEach((item) => { item.open = true; }));
  await page.locator("#ns-delete-profile").click();
  await page.waitForTimeout(500);
  check("Delete setup removes the saved key and the cookie", !(await page.evaluate(() => JSON.stringify({ ...localStorage }) + document.cookie)).includes(KEY));
  // The kit keeps the key for the open tab until the tab closes. The README says so.
  await page.close();
  const next = await context.newPage();
  await next.goto(`${SITES["three-needles"]}/`);
  await next.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("needs"));
  check("after closing the tab, nothing remains and the page asks for a key again", !(await next.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie)).includes(KEY));
  const files = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((item) => (item.isDirectory() ? files(`${folder}/${item.name}`) : [`${folder}/${item.name}`]));
  check("no published file contains it", files(work).every((file) => !readFileSync(file).includes(KEY)));
} catch (error) { failed += 1; console.log("STOPPED", error.stack.slice(0, 900)); }
console.log(`${passed} passed, ${failed} failed`);
console.log(failed ? "FAILED" : "ALL PASSED");
await browser.close();
model.close();
process.exit(failed ? 1 : 0);
