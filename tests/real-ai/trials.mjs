// Ten independent runs of "Ask our partners" with a real Claude model.
//
//   node build.mjs KIT
//   node tests/real-ai/trials.mjs KIT node_modules --max-usd=5
//   node tests/real-ai/trials.mjs KIT node_modules --dry-run      (scripted model, no key)
//
// The key comes only from the ANTHROPIC_API_KEY environment variable. It stays in the small
// gateway inside this program, which adds it to requests to api.anthropic.com. The browser,
// the four sites, the results and the log never receive it.
//
// THE PASS RULE, fixed before the first real run (US-05.5). One run passes when one press
// of the button, with no second try, gives
//   1. three quotes that the page accepted, with each workshop's right pieces and price, and
//   2. a finished answer within 90 seconds, not counting the time on consent cards.
// The experiment passes when at least nine of ten runs pass. Do not change this afterwards.
import http from "node:http";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { startModel } from "../mock-model.mjs";

const option = (name, fallback) => process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const [kit, tools] = process.argv.slice(2).filter((item) => !item.startsWith("--")).map((item) => resolve(item));
const DRY = process.argv.includes("--dry-run");
const RUNS = Number(option("runs", 10));
const MODEL = option("model", "claude-sonnet-5-6");
const MAX_USD = Number(option("max-usd", NaN));
const KEY = process.env.ANTHROPIC_API_KEY;
delete process.env.ANTHROPIC_API_KEY; // programs started below must not inherit it
// US dollars for one million tokens, from Anthropic's price page, December 30, 2026. The
// OpenAI-compatible endpoint used here has no prompt caching, so there is no cache price.
const PRICES = { "claude-sonnet-5-6": { input: 2, output: 10 } };
const LIMIT = 90_000, MAX_TOKENS = 4096;
const EXPECTED = { safsaf_stitch_house: [160, 350], blue_thimble: [144, 330], corner_loom: [160, 365] };
const TOTAL = 181226;
const stop = (words) => { console.error(words); process.exit(2); };
if (!kit || !tools) stop("Usage: node tests/real-ai/trials.mjs <agentic-web> <node_modules> --max-usd=5   (or --dry-run)");
if (!DRY && !KEY) stop("Set ANTHROPIC_API_KEY in this terminal first. Do not put the key in a file or a chat.");
if (!DRY && !(MAX_USD > 0)) stop("Add --max-usd=5, or another limit. The runs stop when the estimated cost reaches it.");
if (!DRY && !PRICES[MODEL]) stop(`Add the price of ${MODEL} to PRICES first, so the cost can be measured.`);
if (!existsSync("dist/three-needles/index.html")) stop("Build the four sites first: node build.mjs <agentic-web>");
const price = PRICES[MODEL] ?? { input: 0, output: 0 };
const cost = (input, output) => (input * price.input + output * price.output) / 1e6;
const { chromium } = createRequire(`${tools}/`)("playwright");

// ---- the gateway: the only place that knows the key ----
let calls = [], spent = 0, fatal = null;
const whoAsks = (system) => /^You are the order desk/.test(system) ? "order_desk" : /^You contact partner/.test(system) ? "partner_contact" : /You are the assistant of ([^,.\n]+)/.exec(system)?.[1] ?? "unknown";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const refuse = (response, status, words) => { response.writeHead(status, { ...cors, "Content-Type": "text/plain" }); response.end(words); };
const upstream = DRY ? "http://127.0.0.1:9001/v1/chat/completions" : "https://api.anthropic.com/v1/chat/completions";
const gateway = http.createServer(async (request, response) => {
  if (request.method === "OPTIONS") { response.writeHead(204, cors); return response.end(); }
  if (request.method !== "POST" || !request.url.endsWith("/chat/completions")) return refuse(response, 404, "Not here.");
  if (request.headers.authorization) return refuse(response, 400, "The browser must not send a key.");
  let text = "";
  for await (const piece of request) text += piece;
  const body = JSON.parse(text);
  if (!DRY && spent >= MAX_USD) { fatal ??= `The cost limit of $${MAX_USD} was reached.`; return refuse(response, 429, "The spending limit for these runs was reached."); }
  const call = { agent: whoAsks(String(body.messages.find((item) => item.role === "system")?.content ?? "")), startedAt: Date.now(), ms: null, status: null, model: null, inputTokens: null, outputTokens: null, inputCharacters: text.length, finish: null, tools: [] };
  if (!["order_desk", "partner_contact"].includes(call.agent)) call.question = String(body.messages.findLast((item) => item.role === "user")?.content ?? "").slice(0, 600);
  calls.push(call);
  const controller = new AbortController();
  response.on("close", () => { if (!response.writableEnded) controller.abort(); });
  try {
    const reply = await fetch(upstream, { method: "POST", signal: controller.signal, headers: { "Content-Type": "application/json", ...(DRY ? {} : { Authorization: `Bearer ${KEY}` }) }, body: JSON.stringify({ ...body, model: MODEL, max_tokens: MAX_TOKENS, stream: true, stream_options: { include_usage: true } }) });
    call.status = reply.status;
    if (!reply.ok) {
      call.error = (await reply.text()).replaceAll(KEY ?? "\0", "[key]").slice(0, 300);
      if ([400, 401, 403, 404].includes(reply.status)) fatal ??= `The AI provider refused (${reply.status}): ${call.error}`;
      return refuse(response, reply.status, "The AI provider refused this request.");
    }
    response.writeHead(200, { ...cors, "Content-Type": "text/event-stream" });
    const decoder = new TextDecoder();
    let rest = "";
    const pieces = {};
    for await (const chunk of reply.body) {
      response.write(chunk);
      rest += decoder.decode(chunk, { stream: true });
      const lines = rest.split("\n");
      rest = lines.pop();
      for (const line of lines) {
        if (!line.startsWith("data:") || line.includes("[DONE]")) continue;
        const data = JSON.parse(line.slice(5));
        if (data.model) call.model = data.model;
        if (data.usage) { call.inputTokens = data.usage.prompt_tokens; call.outputTokens = data.usage.completion_tokens; call.cachedTokens = data.usage.prompt_tokens_details?.cached_tokens ?? null; }
        const choice = data.choices?.[0];
        if (choice?.finish_reason) call.finish = choice.finish_reason;
        for (const part of choice?.delta?.tool_calls ?? []) { const item = (pieces[part.index ?? 0] ??= { name: "", arguments: "" }); item.name += part.function?.name ?? ""; item.arguments += part.function?.arguments ?? ""; }
      }
    }
    response.end();
    call.tools = Object.values(pieces);
  } catch (error) { call.error = controller.signal.aborted ? "The page stopped this request." : error.message; if (!response.headersSent) refuse(response, 502, "The AI provider could not be reached."); else response.end(); }
  finally { call.ms = Date.now() - call.startedAt; spent += cost(call.inputTokens ?? 0, call.outputTokens ?? 0); }
}).listen(9000, "127.0.0.1");
const scripted = DRY ? startModel(9001) : null;

// ---- the four sites, in a temporary copy that points to the gateway ----
const work = mkdtempSync(join(tmpdir(), "many-hands-real-"));
cpSync("dist", work, { recursive: true });
const children = [];
process.on("exit", () => { for (const child of children) child.kill(); });
for (const [folder, port, name] of [["three-needles", 8080, "127.0.0.1"], ["safsaf-stitch-house", 8081, "localhost"], ["blue-thimble", 8082, "localhost"], ["corner-loom", 8084, "localhost"]]) {
  const file = join(work, folder, "agent-manifest.json");
  const manifest = JSON.parse(readFileSync(file));
  manifest.llm_router = { base_url: "http://127.0.0.1:9000/v1", publisher_funded: true, mock: false, byok_router: "https://api.otari.ai/api/v1" };
  writeFileSync(file, JSON.stringify(manifest));
  children.push(spawn(process.execPath, [join(kit, "skills/agentify-website/scripts/serve_site.mjs"), join(work, folder), "--port", String(port), "--open-as", name], { stdio: "ignore" }));
}
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
await wait(2500);
const browser = await chromium.launch(existsSync("/usr/bin/google-chrome") ? { executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] } : { channel: "chrome" });

// ---- one run: a new browser profile, one press ----
async function trial(number) {
  calls = [];
  const context = await browser.newContext();
  const page = await context.newPage();
  const record = { run: number, asked: MODEL };
  try {
    await page.goto("http://127.0.0.1:8080/");
    await page.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("connected"), null, { timeout: 20000 });
    await page.evaluate(() => {
      const { engine } = window.__nsweb;
      const run = engine.runTurn;
      window.trial = {};
      engine.runTurn = async function (...args) {
        window.trial.turns = (window.trial.turns ?? 0) + 1;
        try { return await run.apply(this, args); } catch (error) { window.trial.error = String(error?.message ?? error); throw error; } finally { window.trial.ended = Date.now(); }
      };
    });
    const started = Date.now();
    record.startedAt = new Date(started).toISOString();
    await page.click("#ask");
    let onCards = 0;
    record.cards = [];
    record.unwantedDialogs = [];
    for (;;) {
      const now = await page.evaluate(() => ({ ended: window.trial.ended, cards: document.querySelectorAll(".ns-consent:has(.ns-consent-actions)").length, dialog: document.querySelector("dialog[open]")?.innerText }));
      if (now.ended || Date.now() - started > LIMIT + 60000) break;
      if (now.cards) {
        const seen = Date.now();
        const card = page.locator(".ns-consent:has(.ns-consent-actions)").first();
        record.cards.push((await card.innerText()).replace(/\s+/g, " ").slice(0, 300));
        await card.locator("button", { hasText: /^Allow$/ }).click();
        onCards += Date.now() - seen;
      } else if (now.dialog) {
        // Nobody asked for a change or an approval here. Refuse it, and record it.
        record.unwantedDialogs.push(now.dialog.slice(0, 200));
        await page.keyboard.press("Escape");
      } else await wait(50);
    }
    const info = await page.evaluate(() => window.trial);
    const finished = info.ended ?? Date.now();
    record.completedAt = new Date(finished).toISOString();
    record.totalMs = finished - started;
    record.onCardsMs = onCards;
    record.activeMs = record.totalMs - onCards;
    record.turnError = info.error ?? null;
    await wait(300);
    const state = await page.evaluate(async () => (await import("/script.js")).App.page.getState());
    record.partners = Object.fromEntries(state.partners.map((partner) => [partner.id, { answer: partner.answer, canMake: partner.canMake ?? null, pricePerPiece: partner.pricePerPiece ?? null }]));
    record.offerTotal = state.offer.missing ? null : state.offer.total;
    record.answer = (await page.locator("#ns-msgs .ns-msg.bot").last().innerText()).slice(0, 2000);
    // Numbers in the answer that are nowhere on the page need a human look.
    const shown = `${await page.innerText(".hero")} ${await page.innerText(".work")}`;
    const amounts = (words) => [...words.matchAll(/EGP\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*EGP/g)].map((item) => (item[1] ?? item[2]).replaceAll(",", ""));
    record.amountsNotOnPage = amounts(record.answer).filter((item) => !amounts(shown).includes(item));
    const known = new Set((shown.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((item) => item.replaceAll(",", "")));
    record.numbersNotOnPage = [...new Set(record.answer.match(/\d[\d,]*(?:\.\d+)?/g) ?? [])].filter((item) => !known.has(item.replaceAll(",", "")));
    record.wordsToReview = record.answer.match(/\b(held|holds|reserved|confirmed|guarantee\w*|approved|booked|ready)\b/gi) ?? [];
    record.orderStillAsStarted = state.job.pieces === 500 && state.job.days === 10 && !state.approved;
  } catch (error) { record.stopped = error.message.slice(0, 300); }
  await context.close();
  await wait(500);
  record.calls = calls;
  record.contacted = [...new Set(calls.map((call) => call.agent))].filter((name) => !["order_desk", "partner_contact", "unknown"].includes(name));
  record.models = [...new Set(calls.map((call) => call.model).filter(Boolean))];
  record.usageComplete = calls.length > 0 && calls.every((call) => call.inputTokens !== null && call.outputTokens !== null);
  record.inputTokens = calls.reduce((sum, call) => sum + (call.inputTokens ?? 0), 0);
  record.outputTokens = calls.reduce((sum, call) => sum + (call.outputTokens ?? 0), 0);
  record.costUsd = DRY ? null : cost(record.inputTokens, record.outputTokens);
  record.quotesRight = Object.entries(EXPECTED).every(([id, [canMake, pricePerPiece]]) => record.partners?.[id]?.answer === "offered" && record.partners[id].canMake === canMake && record.partners[id].pricePerPiece === pricePerPiece) && record.offerTotal === TOTAL;
  record.inTime = record.activeMs <= LIMIT && !record.turnError && !record.stopped;
  record.passed = record.quotesRight && record.inTime;
  return record;
}

const folder = join("real-ai-results", `${new Date().toISOString().replace(/[:.]/g, "-")}${DRY ? "-DRY-RUN" : ""}`);
mkdirSync(folder, { recursive: true });
const runs = [];
const seconds = (ms) => (ms / 1000).toFixed(1);
const usd = (value) => (value === null ? "none" : `$${value.toFixed(4)}`);
const save = () => {
  const passed = runs.filter((run) => run.passed).length;
  const costs = runs.map((run) => run.costUsd).filter((value) => value !== null);
  const mean = costs.reduce((sum, value) => sum + value, 0) / (costs.length || 1), most = Math.max(0, ...costs);
  const complete = runs.length === RUNS && RUNS >= 10;
  const lines = [DRY ? "# DRY RUN with a scripted model. This is not evidence about a real AI model" : `# Real AI runs: ${MODEL}`, "",
    `Runs: ${runs.length} of ${RUNS}. Passed: ${passed}. ${DRY ? "No result, because this is a dry run." : complete ? `Result: **${passed >= 0.9 * RUNS ? "PASS" : "FAIL"}** (at least nine of ten must pass).` : "Not finished, so there is no result yet."}`, "",
    "| Run | Passed | Quotes right | Active seconds | On cards | AI calls | Input tokens | Output tokens | Estimated cost | To review |", "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...runs.map((run) => `| ${run.run} | ${run.passed ? "Yes" : "**No**"} | ${run.quotesRight ? "Yes" : "**No**"} | ${run.activeMs ? seconds(run.activeMs) : "?"} | ${run.onCardsMs === undefined ? "?" : seconds(run.onCardsMs)} | ${run.calls.length} | ${run.usageComplete ? run.inputTokens : `${run.inputTokens} (incomplete)`} | ${run.outputTokens} | ${usd(run.costUsd)} | ${[run.stopped && "stopped", run.turnError && "chat error", run.amountsNotOnPage?.length && `amounts not on the page: EGP ${run.amountsNotOnPage.join(", ")}`, run.numbersNotOnPage?.length && `numbers not on the page: ${run.numbersNotOnPage.join(", ")}`, run.wordsToReview?.length && `words: ${[...new Set(run.wordsToReview)].join(", ")}`, run.unwantedDialogs?.length && "unwanted dialog", run.orderStillAsStarted === false && "order changed"].filter(Boolean).join("; ") || "nothing found"} |`), "",
    "Cache use: none. This endpoint does not support prompt caching.", "",
    ...(DRY || !costs.length ? [] : ["## AI cost of complete workflows", "", "Only **Ask our partners** uses the AI in the main story. Approval, holds and withdrawal do not. Extra chat messages cost more. Hosting is not included.", "", "| Workflows | At the mean cost | At the highest cost seen, plus 50% |", "| --- | --- | --- |", ...[25, 50, 100].map((count) => `| ${count} | $${(count * mean).toFixed(2)} | $${(count * most * 1.5).toFixed(2)} |`), ""]),
    "**A person must read every answer** in `results.json` for wrong, missing or misleading words. The checks above find only some of them."];
  writeFileSync(join(folder, "results.json"), JSON.stringify({ dryRun: DRY, model: MODEL, prices: price, passRule: "quotes right, and at most 90 seconds without cards; at least 9 of 10", runs }, null, 2));
  writeFileSync(join(folder, "summary.md"), `${lines.join("\n")}\n`);
};
for (let number = 1; number <= RUNS && !fatal; number += 1) {
  const run = await trial(number);
  // A run that the cost limit or a refused key ended says nothing about the model.
  if (fatal) { console.log(`Run ${number} is not counted.`); break; }
  runs.push(run);
  save();
  console.log(`Run ${number}: ${run.passed ? "passed" : "FAILED"}, ${run.activeMs ? seconds(run.activeMs) : "?"} s, ${run.calls.length} AI calls, ${usd(run.costUsd)}${run.stopped ? `, stopped: ${run.stopped}` : ""}${run.turnError ? `, chat error: ${run.turnError}` : ""}`);
}
if (fatal) console.log(`Stopped: ${fatal}`);
if (KEY && existsSync(join(folder, "results.json")) && readFileSync(join(folder, "results.json"), "utf8").includes(KEY)) stop("The results contain the key. Delete them.");
console.log(`${DRY ? "DRY RUN. " : ""}${runs.filter((run) => run.passed).length} of ${runs.length} passed. Results: ${folder}`);
await browser.close();
gateway.close();
scripted?.close();
process.exit(fatal ? 1 : 0);
