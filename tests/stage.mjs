// The shared stage for tests that can run on local addresses or on published ones.
//
//   (nothing)               the four sites on this computer, started here
//   --published             the https addresses in sites.config.json
//   --published=file.json   the https addresses in another file of the same shape
//
// On published addresses nothing on the sites is changed. A changed or missing file is
// played inside the test's own browser only, so nobody else can see it.
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const wait = (ms) => new Promise((done) => setTimeout(done, ms));
// Google Chrome's usual places on Linux, Windows and macOS. CHROME names another one.
const { env } = process;
export const CHROME = env.CHROME ?? ["/usr/bin/google-chrome", ...[env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA].filter(Boolean).map((base) => join(base, "Google/Chrome/Application/chrome.exe")), "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((path) => existsSync(path)) ?? "/usr/bin/google-chrome";
// Chrome starts in about a second here, and in much more on a busy computer. Ask it.
export async function chromeIsReady(port, ms = 60000) {
  for (const end = Date.now() + ms; ;) {
    try { if ((await fetch(`http://127.0.0.1:${port}/json/version`)).ok) return; } catch { /* not yet */ }
    if (Date.now() > end) throw new Error(`Chrome did not start in ${ms / 1000} seconds.`);
    await new Promise((done) => setTimeout(done, 200));
  }
}
export const option = (name) => { const item = process.argv.find((word) => word === `--${name}` || word.startsWith(`--${name}=`)); return item === undefined ? null : item.slice(name.length + 3) || true; };
const words = process.argv.slice(2).filter((item) => !item.startsWith("--"));

export function addresses() {
  const published = option("published");
  const config = JSON.parse(readFileSync(published && published !== true ? published : "sites.config.json", "utf8"));
  const sites = Object.fromEntries([config.lead, ...config.partners].map((site) => {
    const origin = published ? site.live : site.local;
    if (published && !/^https:\/\/[^/]+\/?$/.test(origin)) throw new Error(`${site.name} has no published https address yet.`);
    return [site.id, [site.folder, new URL(origin).origin]];
  }));
  if (new Set(Object.values(sites).map(([, origin]) => origin)).size !== 4) throw new Error("The four sites need four different addresses.");
  return { published: Boolean(published), sites, judges: (published ? config.judges?.live : option("judges")) || null };
}

// The page shows one part at a time. A visitor closes the agents' panel to see the offer, and
// opens the order from its link. These two helpers do exactly that, with real clicks.
export const toOffer = async (page) => { if (await page.isVisible("#dock-close")) await page.click("#dock-close"); };
export const toOrder = async (page) => { if (await page.isHidden("#order-form")) await page.click("#change-order"); };

// The words of every part, also the ones that are closed now: a lie may not hide in a closed part.
export const everyPart = (page) => page.evaluate(() => { const parts = [...document.querySelectorAll(".view")], was = parts.map((part) => part.hidden); for (const part of parts) part.hidden = false; const words = `${document.querySelector(".hero").innerText} ${document.querySelector(".work").innerText}`; parts.forEach((part, index) => { part.hidden = was[index]; }); return words; });

export async function openStage({ debugPort }) {
  const [kit, tools] = words;
  if (!kit || !tools) throw new Error("Give the agentic-web folder and the node_modules folder first, such as: node tests/recovery-page.mjs ../agentic-web node_modules (after npm install)");
  const need = createRequire(`${tools}/`);
  const { chromium } = need("playwright");
  const { published, sites, judges } = addresses();
  const work = mkdtempSync(join(tmpdir(), "many-hands-"));
  const children = [];
  process.on("exit", () => { for (const child of children) child.kill(); try { rmSync(work, { recursive: true, force: true, maxRetries: 3 }); } catch { /* Chrome is still closing: a temporary folder stays */ } });
  if (!published) {
    cpSync("dist", join(work, "dist"), { recursive: true });
    for (const [folder, origin] of Object.values(sites)) {
      if (!existsSync(join(work, "dist", folder, "index.html"))) throw new Error("Build all four sites first: node build.mjs KIT");
      const { port, hostname } = new URL(origin);
      children.push(spawn(process.execPath, [join(kit, "skills/agentify-website/scripts/serve_site.mjs"), join(work, "dist", folder), "--port", port, "--open-as", hostname], { stdio: "ignore" }));
    }
  }
  // --browser=firefox or webkit: the browser that Playwright brings. Without it: Google Chrome, started plainly,
  // because Playwright's own launch of Chrome switches off the storage separation that we depend on.
  const other = option("browser"), named = other === "firefox" || other === "webkit";
  let browser, context;
  if (named) { browser = await need("playwright")[other].launch(); context = await browser.newContext(); console.log(`${other} ${browser.version()}`); } else {
    children.push(spawn(CHROME, ["--headless=new", "--no-sandbox", `--remote-debugging-port=${debugPort}`, `--user-data-dir=${join(work, "profile")}`, ...(process.env.CHROME_EXTRA?.split(";") ?? []), "about:blank"], { stdio: "ignore" }));
    await wait(3500);
    await chromeIsReady(debugPort);
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${debugPort}`); context = browser.contexts()[0];
  }
  const score = { passed: 0, failed: 0 };
  const check = (name, ok, detail = "") => { ok ? score.passed += 1 : score.failed += 1; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  -> ${JSON.stringify(detail)?.slice(0, 900)}`}`); };
  const requests = [];
  // Google's Chrome brings extensions of its own (Google Docs Offline and others). Their workers live in the same browser,
  // so their requests stand in this list too. In job 164591117135 one of ours was counted that nobody here had sent.
  const senderOf = (item) => { try { return item.serviceWorker?.()?.url() || item.frame().url() || "a page without an address"; } catch { return "unknown"; } };
  const sentByUs = (item) => !/^chrome(-extension|-untrusted)?:/.test(senderOf(item));
  context.on("request", (request) => requests.push(request));
  const LEAD = sites.three_needles[1], PARTNERS = Object.keys(sites).slice(1);
  const newPage = async (url) => { const tab = await context.newPage(); await tab.setViewportSize({ width: 1400, height: 1000 }); tab.on("pageerror", (error) => check("no page error", false, error.message)); await tab.goto(url); return tab; };
  const view = (page) => page.evaluate(async () => (await import("/script.js")).App.page.getState());
  const card = (page) => page.locator(".ns-consent:has(.ns-consent-actions)").first();
  const allowAll = async (page, count = 3, timeout = 30000) => { const seen = []; for (let turn = 0; turn < count; turn += 1) { await card(page).waitFor({ timeout }); seen.push(await card(page).innerText()); await card(page).locator("button", { hasText: /^Allow$/ }).click(); } return seen; };
  const status = (page, word) => page.waitForFunction((text) => document.querySelector("#assistant-status").textContent.includes(text), word, { timeout: 20000 });
  const untilView = async (page, test, ms = 30000) => { const end = Date.now() + ms; for (;;) { const now = await view(page); if (test(now)) return now; if (Date.now() > end) throw new Error(`not true after ${ms} ms: ${test}`); await wait(200); } };
  const settled = (page, id) => untilView(page, (now) => !now.partners.find((item) => item.id === id).waiting, 60000);
  const press = async (page, id, kind) => { const next = context.waitForEvent("page"); next.catch(() => {}); await page.locator(`.shop[data-shop=${id}] button[data-kind=${kind}]`).click(); return next; };
  const hold = async (page, id) => { const win = await press(page, id, "hold"); await win.getByRole("button", { name: /^Hold \d+ pieces/ }).click(); await settled(page, id); };
  const recordsAt = async (id) => { const tab = await newPage(`${sites[id][1]}/`); const list = await tab.evaluate(() => JSON.parse(localStorage.getItem("many-hands-holds-v1") || "[]")); await tab.close(); return list; };
  const clean = async () => { for (const [, origin] of Object.values(sites)) { const tab = await newPage(`${origin}/`); await tab.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await tab.close(); } };
  const finish = async () => { console.log(`${score.passed} passed, ${score.failed} failed`); console.log(score.failed ? "FAILED" : "ALL PASSED"); process.exit(score.failed ? 1 : 0); };
  const run = async (work) => { try { await work(); } catch (error) { score.failed += 1; console.log("STOPPED", error.stack.slice(0, 1200)); } await finish(); };
  return { published, sites, judges, LEAD, PARTNERS, browser, context, need, requests, senderOf, sentByUs, check, newPage, view, allowAll, status, untilView, settled, press, hold, recordsAt, clean, run };
}

// Gives the page another answer for one file, in this browser only. Returns an undo.
export async function replaceFile(context, page, url, change) {
  const text = await page.evaluate(async (address) => (await fetch(address, { cache: "no-store" })).text(), url).catch(async () => {
    const tab = await context.newPage(); await tab.goto(new URL("/", url).href); const own = await tab.evaluate(async (address) => (await fetch(address, { cache: "no-store" })).text(), url); await tab.close(); return own;
  });
  const next = change(text);
  if (next === text) throw new Error(`Nothing to change in ${url}`);
  const type = url.endsWith(".js") ? "text/javascript" : url.endsWith(".json") ? "application/json" : "text/html";
  const isIt = (address) => address.origin + address.pathname === url;
  const answer = (route) => route.fulfill({ status: 200, contentType: type, headers: { "Access-Control-Allow-Origin": "*" }, body: next });
  await context.route(isIt, answer);
  return () => context.unroute(isIt, answer);
}

// Answers every AI request that `isIt` matches from a scripted function, without any network.
export const scriptAI = (context, isIt, reply) => context.route(isIt, async (route) => {
  const request = route.request();
  const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
  if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
  if (request.method() === "GET") return route.fulfill({ status: 404, headers, body: "{}" });
  const answer = await reply(request.postDataJSON(), request);
  return route.fulfill({ status: 200, headers, contentType: "text/event-stream", body: answer });
});

// The same scripted model as in the other tests, through its own small server.
// A model that never answers is part of the story. After five minutes Node gives up by itself:
// that must stay "no answer", and not end the whole test.
const never = (error) => { if (error.cause?.code === "UND_ERR_HEADERS_TIMEOUT") return new Promise(() => {}); throw error; };
export const fromServer = (port) => async (body) => (await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, { method: "POST", body: JSON.stringify(body) }).catch(never)).text();

// One scripted answer in the shape that AI providers stream.
export const stream = ({ text, calls }) => {
  const line = (choice) => `data: ${JSON.stringify({ id: "x", object: "chat.completion.chunk", model: "scripted", choices: [choice] })}\n\n`;
  const delta = calls?.length ? { role: "assistant", tool_calls: calls.map(([name, args], index) => ({ index, id: `c${Date.now()}${index}`, type: "function", function: { name, arguments: JSON.stringify(args) } })) } : { role: "assistant", content: text };
  return `${line({ index: 0, delta, finish_reason: null })}${line({ index: 0, delta: {}, finish_reason: calls?.length ? "tool_calls" : "stop" })}data: [DONE]\n\n`;
};
