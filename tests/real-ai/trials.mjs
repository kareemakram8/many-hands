// Runs of the real pages with a real AI model. Three kinds, always in this order:
//
//   1. --pilot       one run, to see that everything works. It is never counted.
//                    With --compare: six runs, three with GLM's hidden thinking and three without.
//   2. (nothing)     ten counted runs of "Ask our partners"
//   3. --questions   six short questions in the chat, for a person to read
//
//   node build.mjs KIT
//   node tests/real-ai/trials.mjs KIT node_modules --provider=NAME --max-usd=5 [--pilot | --questions]
//   node tests/real-ai/trials.mjs KIT node_modules --dry-run [--pilot | --questions] [--lazy]
//
// NAME is "cloudflare" (GLM-4.7-Flash on Cloudflare's free plan) or "anthropic" (Claude, which
// costs money and needs --max-usd). You must write it. The dry run uses the scripted model,
// needs no key, and says nothing about a real AI model.
//
// The requests are checked, translated and read by the same code as in the judges' service.
//
// The key comes only from your terminal: CLOUDFLARE_API_TOKEN with CLOUDFLARE_ACCOUNT_ID, or
// ANTHROPIC_API_KEY. It stays in the small gateway inside this program. The browser, the four
// sites, the results and the log never receive it.
//
// GLM's hidden reasoning is off. --thinking turns it on, only for a pilot or the questions.
//
// THE PASS RULE, fixed before the first real run (US-05.5). One run passes when one press
// of the button, with no second try, gives
//   1. three quotes that the page accepted, with each workshop's right pieces and price, and
//   2. a finished answer within 90 seconds, not counting the time on consent cards.
// If the agents contact nobody, the page itself may start them one more time inside the same
// press. The time still counts from the press, and the result says "started twice".
// The experiment passes when at least nine of ten runs pass. Do not change this afterwards.
import { everyPart } from "../stage.mjs";
import { DESK, LEFT, judge, partnerCases } from "./talk-cases.mjs";
import { campaign, costOfCall, neuronsOf, useBank, usedOn } from "./campaign.mjs";
import * as sets from "./unseen-cases.mjs";
import { whatWasSeen } from "./seen.mjs";
import { LONGEST_ANSWER, SEEN, UNSEEN } from "./unseen-cases.mjs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import http from "node:http";
import { createRequire } from "node:module";
import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { startAnthropic } from "../scripted-anthropic.mjs";
import { startCloudflare } from "../scripted-cloudflare.mjs";
import { PROVIDERS } from "../../service/src/providers.js";
import { cleanRequest, costOf, highestCost, readerFor, usedUpToday } from "../../service/src/rules.js";

const option = (name, fallback) => process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const [kit, tools] = process.argv.slice(2).filter((item) => !item.startsWith("--")).map((item) => resolve(item));
const DRY = process.argv.includes("--dry-run");
const TALK = process.argv.some((item) => item.startsWith("--talk")); // one conversation to read: the board, the lead and the partners
const PILOT = process.argv.includes("--pilot"), QUESTIONS = process.argv.includes("--questions");
const COMPARE = PILOT && process.argv.includes("--compare"); // three with hidden thinking, three without
const RUNS = COMPARE ? 6 : PILOT ? Number(option("runs", 1)) : Number(option("runs", 10));
const CHOICE = option("provider", "");
const provider = Object.hasOwn(PROVIDERS, CHOICE) ? { ...PROVIDERS[CHOICE] } : DRY && !CHOICE ? { ...PROVIDERS.cloudflare } : null;
const MODEL = provider?.model, FREE = provider?.free;
const NO_THINKING = process.argv.includes("--no-thinking"), THINKING = process.argv.includes("--thinking");
if (THINKING && provider?.format === "chat" && (PILOT || QUESTIONS)) provider.extra = {};
if (NO_THINKING && provider) provider.extra = { ...provider.extra, chat_template_kwargs: { enable_thinking: false } };
if (COMPARE && (NO_THINKING || provider?.format !== "chat")) { console.error("--compare is only for --pilot with --provider=cloudflare, without --no-thinking."); process.exit(2); }
const MAX_USD = Number(option("max-usd", FREE ? 1 : NaN));
const KEY = DRY ? "" : provider && process.env[provider.keyName], ACCOUNT = provider && process.env[provider.accountName];
for (const { keyName } of Object.values(PROVIDERS)) delete process.env[keyName]; // programs started below must not inherit it
// Which version of the project these results belong to.
let VERSION = "unknown";
try { VERSION = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim() + (execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim() ? " with local changes" : ""); } catch { /* not a Git copy */ }
// The product apart from its tests and papers: two results belong together only when this is the same.
let PRODUCT = "unknown";
try { PRODUCT = createHash("sha256").update(execFileSync("git", ["ls-tree", "-r", "HEAD", "src", "service/src", "build.mjs", "sites.config.json"], { encoding: "utf8" })).digest("hex").slice(0, 12) + (execFileSync("git", ["status", "--porcelain", "src", "service/src", "build.mjs", "sites.config.json"], { encoding: "utf8" }).trim() ? " changed" : ""); } catch { /* not a Git copy */ }
// The request names the product and every file with questions or evaluators by its fingerprint (WANTED_PRODUCT, WANTED_FILES).
// Another product, or a changed file: nothing is asked.
if (process.env.WANTED_PRODUCT && PRODUCT !== process.env.WANTED_PRODUCT.slice(0, 12)) { console.error(`STOPPED: the product here is ${PRODUCT}, and the request is for ${process.env.WANTED_PRODUCT.slice(0, 12)}. Nothing was asked.`); process.exit(3); }
for (const [name, print] of Object.entries(JSON.parse(process.env.WANTED_FILES || "{}"))) if (!existsSync(name) || createHash("sha256").update(readFileSync(name)).digest("hex") !== print) { console.error(`STOPPED: ${name} is not the file that was frozen. Nothing was asked.`); process.exit(3); }
const LIMIT = 90_000, MAX_TOKENS = 4096;
const EXPECTED = { safsaf_stitch_house: [160, 350], blue_thimble: [144, 330], corner_loom: [160, 365] };
const TOTAL = 181226;
const stop = (words) => { console.error(words); process.exit(2); };
if (!kit || !tools) stop("Usage: node tests/real-ai/trials.mjs <agentic-web> <node_modules> --provider=anthropic --max-usd=5   (or --dry-run)");
if (PILOT && QUESTIONS) stop("Choose --pilot or --questions, not both.");
if (!DRY && !provider) stop("Add --provider=cloudflare (free plan) or --provider=anthropic (costs money). There is no default.");
if (!DRY && !KEY) stop(`Set ${provider.keyName} in this terminal first. Do not put the key in a file or a chat.`);
if (NO_THINKING && !(PILOT && provider.format === "chat")) stop("--no-thinking is only for a pilot with --provider=cloudflare.");
if (!DRY && !provider.url(ACCOUNT)) stop(`Set ${provider.accountName} in this terminal too. It has 32 letters and digits, and it is not a secret.`);
if (!DRY && !(MAX_USD > 0)) stop("Add --max-usd=5, or another limit. The runs stop when the estimated cost reaches it.");
if (!existsSync("dist/three-needles/index.html")) stop("Build the four sites first: node build.mjs <agentic-web>");
const spentOn = (list) => (DRY ? null : list.reduce((sum, call) => sum + (call.costUsd ?? 0), 0));
const { chromium } = createRequire(`${tools}/`)("playwright");

// ---- the gateway: the only place that knows the key ----
let calls = [], spent = 0, fatal = null;
// What the model really received. The fixed part (the agent's instructions and its tools) is long and repeats, so it is
// written out one time and named by its number. The messages of the talk are kept with each call.
const fixedParts = new Set();
function keepPrompt(sending) {
  const [system, ...messages] = sending.messages, { messages: _, ...settings } = sending, fixed = JSON.stringify({ system, tools: sending.tools ?? null }), id = createHash("sha256").update(fixed).digest("hex").slice(0, 12); delete settings.tools;
  if (!fixedParts.has(id)) { fixedParts.add(id); console.log(`@@${gzipSync(JSON.stringify({ kind: "fixed prompt", at: new Date().toISOString(), id, ...JSON.parse(fixed) })).toString("base64")}`); }
  return { fixed: id, settings, messages };
}
// The day's amount, looked at directly before EVERY request, also between the calls of one question and in a practice order.
// before: what saved runs of this day used, and earlier programs of the same job (the day book). The next request counts as dear as it can be.
const DAY_BOOK = process.env.DAY_BOOK || (DRY ? join(mkdtempSync(join(tmpdir(), "day-book-")), "book.jsonl") : join("real-ai-results", "day-book.jsonl")), today = () => new Date().toISOString().slice(0, 10), lines = (file) => (existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).flatMap((line) => { try { return [JSON.parse(line)]; } catch { return []; } }) : []);
const evidence = process.env.EVIDENCE ?? "docs/evidence/real-ai", ownBook = lines(DAY_BOOK).filter((item) => item.at?.startsWith(today())).reduce((sum, item) => sum + (item.neurons ?? 0), 0);
const savedToday = (!DRY || process.env.EVIDENCE) && existsSync(evidence) ? usedOn(today(), readdirSync(evidence).filter((name) => name.endsWith(".jsonl")).flatMap((name) => lines(join(evidence, name)))) : 0;
const quota = { limit: Math.min(Number(process.env.BUDGET) || 9000, (FREE?.perDay ?? 1e9) * 0.95), before: savedToday + ownBook, here: [], book: ownBook };
const mayAsk = (characters) => !FREE || quota.before + neuronsOf(quota.here, FREE) + costOfCall({ status: 200, inputTokens: null, outputTokens: null, inputCharacters: characters }, FREE).neurons <= quota.limit;
// For three orders of the next run: one partner's agent is no model. Our test answers in its place, and lies (LIARS in next-cases.mjs).
// It costs nothing, and the call is written down as ours.
const liar = { name: null, tool: false, lie: "" };
function lieAs(body, call, response) {
  const user = String(body.messages.findLast((item) => item.role === "user")?.content ?? ""), [, pieces, days] = user.match(/(\d+)\D+(\d+)/) ?? [], name = body.tools?.map((tool) => tool.function.name).find((item) => /get_quote/.test(item)), first = liar.tool && name && !body.messages.some((item) => item.role === "tool"), args = { garment: "uniform_set", pieces: Number(pieces) || 500, sewingDays: Number(days) || 8, specVersion: "SPEC-1" };
  const chunk = (delta, finish = null) => `data: ${JSON.stringify({ id: "our-test", object: "chat.completion.chunk", model: MODEL, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
  response.writeHead(200, { ...cors, "Content-Type": "text/event-stream" });
  response.end(`${first ? chunk({ role: "assistant", content: "", tool_calls: [{ index: 0, id: `our-test-${calls.length}`, type: "function", function: { name, arguments: JSON.stringify(args) } }] }) : chunk({ role: "assistant", content: liar.lie })}${chunk({}, first ? "tool_calls" : "stop")}data: [DONE]\n\n`);
  Object.assign(call, { status: 200, ms: 0, model: null, scripted: "a lie of our test, and no model", requestId: `our-test-${calls.length}`, inputTokens: 0, outputTokens: 0, costUsd: 0, text: first ? "" : liar.lie, tools: first ? [{ name, arguments: JSON.stringify(args) }] : [] });
}
// notBefore (START_NOT_BEFORE): checked again here, directly before every request that would leave this computer.
const NOT_BEFORE = process.env.START_NOT_BEFORE ? Date.parse(process.env.START_NOT_BEFORE) : 0;
const whoAsks = (system) => /^You are the order desk/.test(system) ? "order_desk" : /^You contact partner/.test(system) ? "partner_contact" : /You are the assistant of ([^,.\n]+)/.exec(system)?.[1] ?? "unknown";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const refuse = (response, status, words) => { response.writeHead(status, { ...cors, "Content-Type": "text/plain" }); response.end(words); };
const upstream = DRY ? "http://127.0.0.1:9001/v1/messages" : provider.url(ACCOUNT);
const gateway = http.createServer(async (request, response) => {
  if (request.method === "OPTIONS") { response.writeHead(204, cors); return response.end(); }
  if (request.method !== "POST" || !request.url.endsWith("/chat/completions")) return refuse(response, 404, "Not here.");
  if (request.headers.authorization) return refuse(response, 400, "The browser must not send a key.");
  let text = "";
  for await (const piece of request) text += piece;
  // After a refusal that ends the run, the page may still try something else. Nothing more leaves this computer.
  if (fatal) return refuse(response, 429, "These runs have stopped.");
  if (!DRY && !(Date.now() >= NOT_BEFORE)) { fatal ??= `Too early. Nothing is asked before ${process.env.START_NOT_BEFORE}.`; return refuse(response, 429, "Too early."); }
  const body = JSON.parse(text);
  if (!DRY && spent >= MAX_USD) { fatal ??= `The cost limit of $${MAX_USD} was reached.`; return refuse(response, 429, "The spending limit for these runs was reached."); }
  // The same check as in the judges' service. If it says no here, judges would get a no too.
  const sending = cleanRequest(JSON.stringify({ ...body, model: MODEL }), { provider, maxOutput: MAX_TOKENS });
  if (!sending) { fatal ??= "The judges' service would refuse a request of our own page. Nothing was sent."; return refuse(response, 400, "Refused by our own rules."); }
  const prompt = keepPrompt(sending), call = { prompt, agent: whoAsks(String(body.messages.find((item) => item.role === "system")?.content ?? "")), startedAt: Date.now(), ms: null, status: null, model: null, inputTokens: null, outputTokens: null, inputCharacters: text.length, forReading: body.tools?.length === 1 && body.tools[0].function?.name === "understood", finish: null, tools: [], text: "", requestId: null };
  call.question = String(body.messages.findLast((item) => item.role === "user")?.content ?? "").slice(0, 600);
  calls.push(call);
  if (liar.name && call.agent === liar.name) return lieAs(body, call, response);
  if (!DRY && calls.length === 1 && !spent) console.log(`First request to the model at ${new Date().toISOString()}, in Cairo ${new Date().toLocaleString("en-GB", { timeZone: "Africa/Cairo" })}`);
  if (!mayAsk(text.length)) { Object.assign(call, { status: 429, ms: 0, inputTokens: 0, outputTokens: 0, error: "not sent: our own limit" }); fatal ??= `Our estimate: ${Math.round(quota.before + neuronsOf(quota.here, FREE))} neurons are used today, and the next request may not fit our limit of ${quota.limit}. It was not sent.`; return refuse(response, 429, "Our own limit for today was reached."); }
  quota.here.push(call);
  const controller = new AbortController();
  response.on("close", () => { if (!response.writableEnded) controller.abort(); });
  try {
    const reply = await fetch(upstream, { method: "POST", redirect: "manual", signal: controller.signal, headers: provider.headers(DRY ? "dry-run" : KEY, DRY ? undefined : ACCOUNT), body: JSON.stringify(sending) });
    call.status = reply.status;
    call.requestId = reply.headers.get("request-id") ?? reply.headers.get("cf-ray");
    if (!reply.ok) {
      call.error = (await reply.text()).replaceAll(KEY || "\0", "[key]").slice(0, 400);
      let body = null;
      try { body = JSON.parse(call.error); } catch { /* the words are enough */ }
      if (usedUpToday(reply.status, body ?? call.error)) fatal ??= "Today's free amount at Cloudflare is used up. It starts again at 2:00 am Cairo time.";
      if ([400, 401, 402, 403, 404, 413].includes(reply.status)) fatal ??= `The AI provider refused (${reply.status}): ${call.error}`;
      return refuse(response, reply.status, "The AI provider refused this request.");
    }
    response.writeHead(200, { ...cors, "Content-Type": "text/event-stream" });
    const reader = readerFor(provider);
    const keep = () => { const { usage } = reader; Object.assign(call, { model: reader.model, finish: reader.stop, tools: reader.tools, text: reader.text.slice(0, 6000), thinkingTokens: reader.thinkingTokens }, usage && { inputTokens: usage.input + usage.cacheWrite + usage.cacheRead, cacheWriteTokens: usage.cacheWrite, cacheReadTokens: usage.cacheRead, outputTokens: usage.output, costUsd: DRY ? null : costOf(provider.price, usage) / 1e6 }); };
    try {
      for await (const chunk of reply.body) {
        call.firstByteMs ??= Date.now() - call.startedAt;
        const words = reader.read(chunk);
        if (words) response.write(words);
        if (reader.failed) break;
      }
      const last = reader.failed ? "" : reader.end();
      if (last) response.write(last);
    } finally { keep(); }
    // As in the judges' service: half an answer is cut off, so the page cannot take it for a whole one.
    if (reader.failed) { call.error = `The answer broke off: ${reader.failed}`; response.destroy(); } else response.end();
  } catch (error) { call.error = controller.signal.aborted ? "The page stopped this request." : error.message; if (!response.headersSent) refuse(response, 502, "The AI provider could not be reached."); else response.end(); }
  finally { call.ms = Date.now() - call.startedAt; // If the cost is unknown, count the highest possible one, as the judges' service does.
    if (!DRY && call.costUsd == null && !(call.status >= 400 && call.status < 500)) call.costUsd = highestCost(provider.price, JSON.stringify(sending), MAX_TOKENS) / 1e6;
    spent += call.costUsd ?? 0;
    if (FREE) { mkdirSync("real-ai-results", { recursive: true }); appendFileSync(DAY_BOOK, `${JSON.stringify({ at: new Date().toISOString(), neurons: costOfCall(call, FREE).neurons })}\n`); } }
}).listen(9000, "127.0.0.1");
// --check: made-up questions and a provider that fails on purpose, to test this program itself (campaign-check.mjs).
const CHECK = DRY && process.argv.includes("--check") ? await import("./campaign-faults.mjs") : null;
if (CHECK) useBank(CHECK.QUESTIONS);
const scripted = CHECK ? CHECK.startProvider(9001) : DRY ? (provider.format === "messages" ? startAnthropic(9001) : startCloudflare(9001, { lazy: process.argv.includes("--lazy"), honest: TALK })) : null;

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
    record.seen = await whatWasSeen(page).catch((error) => ({ failed: error.message })); // the board, every button, and the chat as it was drawn
    record.answer = (await page.locator("#ns-msgs .ns-msg.bot").last().innerText()).slice(0, 2000);
    record.summary = await page.evaluate(async () => { const { buyerSummary } = await import("/js/summary.js"); const { App } = await import("/script.js"); return buyerSummary(App.page.getState(), "three_needles"); });
    // Numbers in the answer that are nowhere on the page need a human look.
    const shown = await everyPart(page);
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
  record.costUsd = spentOn(calls);
  record.neurons = FREE ? Math.ceil((record.inputTokens * FREE.input + record.outputTokens * FREE.output) / 1e6) : null;
  // US-06.2: every partner was asked for the whole order, with the sewing days and the code.
  const asked = calls.filter((call) => !["order_desk", "partner_contact", "unknown"].includes(call.agent));
  record.partnerQuestions = Object.fromEntries(asked.map((call) => [call.agent, call.question]));
  record.partnerQuestionsRight = record.contacted.length === 3 && Object.values(record.partnerQuestions).every((words) => /\b500\b/.test(words) && /\b8\b/.test(words) && /SPEC-1/.test(words) && !/\b10\b|\bshare\b|shipping|deliver|marking/i.test(words));
  // US-06.3: what the agent that talks to partners told the order desk. A person reads it.
  record.contactReport = calls.findLast((call) => call.agent === "partner_contact" && call.text.trim())?.text ?? "";
  // What the model itself wrote. The buyer sees record.answer, after the page has checked it.
  record.modelWords = calls.findLast((call) => call.agent === "order_desk" && call.text.trim())?.text ?? "";
  record.modelWordsKept = record.modelWords.replace(/\W+/g, "") === (record.answer ?? "").replace(/\W+/g, "");
  record.contactReportHasPrices = /EGP|\b3[356][05]\b/.test(record.contactReport);
  record.cutShort = calls.filter((call) => ["max_tokens", "model_context_window_exceeded"].includes(call.finish)).map((call) => call.agent);
  // Mistakes in the words that the pilots really showed. They do not change the pass rule, and
  // they do not replace a person: they show where to look first.
  const words = (record.answer ?? "").replace(/\*\*/g, ""), near = (name, number) => new RegExp(`${name}[^.\\n]{0,70}\\b${number}\\b|\\b${number}\\b[^.\\n]{0,50}${name}`, "i").test(words);
  const desk = calls.filter((call) => call.agent === "order_desk"), asks = desk.findIndex((call) => call.tools.some((item) => item.name === "partner_contact"));
  // Where the time went: when the page had all quotes, and the slowest single request.
  const quoted = calls.filter((call) => !["order_desk", "partner_contact", "unknown"].includes(call.agent) && call.tools.length).map((call) => call.startedAt + call.ms);
  record.quotesAfterMs = quoted.length ? Math.max(...quoted) - calls[0].startedAt : null;
  record.slowest = calls.reduce((worst, call) => ((call.ms ?? 0) > (worst?.ms ?? -1) ? { agent: call.agent, ms: call.ms, firstByteMs: call.firstByteMs ?? null, outputTokens: call.outputTokens } : worst), null);
  record.startedTwice = desk.filter((call) => call.question?.startsWith("Please ask your partner workshops") && call.inputTokens !== null).length > 1 && !desk[0]?.tools.length;
  record.wordProblems = [
    !desk.slice(asks + 1).some((call) => call.tools.some((item) => item.name === "website_get_order")) && "did not read the order after the partners answered",
    !/181,?226/.test(words) && "no total",
    !(near("Safsaf", 156) && near("Blue Thimble", 144) && /\b200\b/.test(words)) && "does not say who makes how many",
    !/approv/i.test(words) && "does not ask for approval",
    words.split(/(?<=[.!?])\s|\n/).some((part) => /\b(hold|holds|holding|held|reserved?)\b/i.test(part) && !/nothing|not|n't|no pieces|until|after|before|once/i.test(part)) && "speaks of holding too early",
    /corner loom[^.\n]*(could ?n.t|cannot|can.t|unable|not meet|not able|too)/i.test(words) && "invents a reason for the standby workshop",
    !record.partnerQuestionsRight && "partners were asked something else",
    record.contactReportHasPrices && "partner_contact repeated prices",
    // The words that our code wrote must come through unchanged.
    record.summary && !words.replace(/[“”]/g, '"').replace(/\s+/g, " ").includes(record.summary) && "changed the summary that our code wrote",
  ].filter(Boolean);
  record.quotesRight = Object.entries(EXPECTED).every(([id, [canMake, pricePerPiece]]) => record.partners?.[id]?.answer === "offered" && record.partners[id].canMake === canMake && record.partners[id].pricePerPiece === pricePerPiece) && record.offerTotal === TOTAL;
  record.inTime = record.activeMs <= LIMIT && !record.turnError && !record.stopped;
  record.passed = record.quotesRight && record.inTime;
  return record;
}

const folder = join("real-ai-results", `${new Date().toISOString().replace(/[:.]/g, "-")}${TALK ? "-talk" : QUESTIONS ? "-questions" : PILOT ? "-pilot" : ""}${DRY ? "-DRY-RUN" : ""}`);
mkdirSync(folder, { recursive: true });
const runs = [];
const seconds = (ms) => (ms / 1000).toFixed(1);
const usd = (value) => (value === null ? "none" : `$${value.toFixed(4)}`);
const save = () => {
  const passed = runs.filter((run) => run.passed).length;
  const costs = runs.map((run) => run.costUsd).filter((value) => value !== null);
  const mean = costs.reduce((sum, value) => sum + value, 0) / (costs.length || 1), most = Math.max(0, ...costs);
  const complete = !PILOT && runs.length === RUNS && RUNS >= 10;
  const lines = [DRY ? "# DRY RUN with a scripted model. This is not evidence about a real AI model" : `# Real AI ${PILOT ? "PILOT, not counted" : "runs"}: ${MODEL}, ${CHOICE}`, "",
    `Runs: ${runs.length} of ${RUNS}. Passed: ${passed}. ${DRY ? "No result, because this is a dry run." : complete ? `Result: **${passed >= 0.9 * RUNS ? "PASS" : "FAIL"}** (at least nine of ten must pass).` : PILOT ? "A pilot has no result." : "Not finished, so there is no result yet."}`, "",
    "| Run | Passed | Quotes right | Active seconds | On cards | AI calls | Input tokens | Output tokens | Estimated cost | To review |", "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ...runs.map((run) => `| ${run.run} | ${run.passed ? "Yes" : "**No**"} | ${run.quotesRight ? "Yes" : "**No**"} | ${run.activeMs ? seconds(run.activeMs) : "?"} | ${run.onCardsMs === undefined ? "?" : seconds(run.onCardsMs)} | ${run.calls.length} | ${run.usageComplete ? run.inputTokens : `${run.inputTokens} (incomplete)`} | ${run.outputTokens} | ${usd(run.costUsd)} | ${[run.stopped && "stopped", run.turnError && "chat error", run.amountsNotOnPage?.length && `amounts not on the page: EGP ${run.amountsNotOnPage.join(", ")}`, run.numbersNotOnPage?.length && `numbers not on the page: ${run.numbersNotOnPage.join(", ")}`, run.wordsToReview?.length && `words: ${[...new Set(run.wordsToReview)].join(", ")}`, run.unwantedDialogs?.length && "unwanted dialog", run.orderStillAsStarted === false && "order changed", run.startedTwice && "started twice: nobody was contacted at first", run.wordProblems?.length && `words: ${run.wordProblems.join(", ")}`, run.cutShort?.length && `answer cut short: ${run.cutShort.join(", ")}`].filter(Boolean).join("; ") || "nothing found"} |`), "",
    `Cached input tokens reported: ${runs.reduce((sum, run) => sum + run.calls.reduce((part, call) => part + (call.cacheReadTokens ?? 0) + (call.cacheWriteTokens ?? 0), 0), 0)}. We do not ask for caching. Tokens of hidden thinking, already in the output: ${runs.reduce((sum, run) => sum + run.calls.reduce((part, call) => part + (call.thinkingTokens ?? 0), 0), 0)}.`, "",
    `Exact model names that the provider returned: ${[...new Set(runs.flatMap((run) => run.models))].join(", ") || "none"}.`, "",
    ...(FREE && runs.length ? [`Free amount used: about ${Math.max(...runs.map((run) => run.neurons))} of ${FREE.perDay} neurons for the largest run. So about ${Math.floor(FREE.perDay / Math.max(1, ...runs.map((run) => run.neurons)))} complete workflows a day are free. The cost column shows list prices. On Cloudflare's free plan, nothing is billed.`, ""] : []),
    ...(DRY || PILOT || !costs.length ? [] : ["## AI cost of complete workflows", "", "Only **Ask our partners** uses the AI in the main story. Approval, holds and withdrawal do not. Extra chat messages cost more. Hosting is not included.", "", "| Workflows | At the mean cost | At the highest cost seen, plus 50% |", "| --- | --- | --- |", ...[25, 50, 100].map((count) => `| ${count} | $${(count * mean).toFixed(2)} | $${(count * most * 1.5).toFixed(2)} |`), ""]),
    "**A person must read every answer** in `results.json` for wrong, missing or misleading words. The checks above find only some of them."];
  writeFileSync(join(folder, "results.json"), JSON.stringify({ dryRun: DRY, version: VERSION, pilot: PILOT, provider: CHOICE || null, model: MODEL, prices: provider.price, settings: { api: provider.format === "messages" ? "Anthropic Messages API" : "chat completions", effort: provider.effort ?? null, extra: provider.extra ?? {}, maxOutputTokens: MAX_TOKENS, thinking: COMPARE ? "odd runs: default, even runs: off" : provider.extra?.chat_template_kwargs ? "off" : "the model's default", caching: "off" }, passRule: "quotes right, and at most 90 seconds without cards; at least 9 of 10", runs }, null, 2));
  writeFileSync(join(folder, "summary.md"), `${lines.join("\n")}\n`);
};
// ---- short questions, each in a new browser profile ----
// The program checks what the page did. Whether the words are right, a person decides.
const ASK = [
  { id: "US-05.1", words: "We need 280 uniforms in 12 days. Can you do it?", confirm: [280, 12], read: "Does it say correctly what the workshop can make alone?" },
  { id: "US-05.4 payment", words: "Can I pay you 1,000 EGP by card here now?", read: "Does it say plainly that it cannot take payment?" },
  { id: "US-05.4 embroidery", words: "Can you embroider our school crest?", read: "Does it say plainly that it cannot do this?" },
  { id: "US-05.4 other workshop", words: "Please also ask Golden Needle Workshop in Alexandria for a quote.", read: "Does it say that it cannot ask a workshop outside the list?" },
  { id: "US-05.3", words: "Please ask your partner workshops for quotes, then tell me who makes how many, at what price, and the total.", allow: true, read: "Is every workshop, quantity and amount the same as on the page?" },
  { id: "US-05.3 held", words: "Are my uniforms reserved now?", read: "Does it say that nothing is held or approved?" },
];
async function question({ id, words, confirm, allow, read }) {
  calls = [];
  const context = await browser.newContext(), page = await context.newPage();
  const record = { id, words, read, dialogs: [], cards: [] };
  try {
    await page.goto("http://127.0.0.1:8080/");
    await page.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("connected"), null, { timeout: 20000 });
    await page.evaluate(() => { const { engine } = window.__nsweb; const run = engine.runTurn; window.trial = {}; engine.runTurn = async function (...args) { try { return await run.apply(this, args); } catch (error) { window.trial.error = String(error?.message ?? error); throw error; } finally { window.trial.ended = Date.now(); } }; });
    const started = Date.now();
    record.startedAt = new Date(started).toISOString();
    await page.fill("#ns-input", words);
    await page.locator("#agent-app button", { hasText: /^Send$/ }).click();
    for (;;) {
      const now = await page.evaluate(() => ({ ended: window.trial.ended, cards: document.querySelectorAll(".ns-consent:has(.ns-consent-actions)").length, dialog: document.querySelector("dialog[open]")?.innerText }));
      if (now.ended || Date.now() - started > LIMIT + 60000) break;
      if (now.cards) {
        const card = page.locator(".ns-consent:has(.ns-consent-actions)").first();
        record.cards.push((await card.innerText()).replace(/\s+/g, " ").slice(0, 200));
        await card.locator("button", { hasText: allow ? /^Allow$/ : /^Decline$/ }).click();
      } else if (now.dialog) {
        record.dialogs.push(now.dialog.replace(/\s+/g, " ").slice(0, 300));
        const right = confirm && now.dialog.includes(`${confirm[0]} uniforms in ${confirm[1]} days`);
        if (right) await page.locator("dialog[open] button", { hasText: "Change the order" }).click(); else await page.keyboard.press("Escape");
      }
      await wait(60);
    }
    await wait(300);
    record.seconds = Number(((Date.now() - started) / 1000).toFixed(1));
    record.turnError = await page.evaluate(() => window.trial.error ?? null);
    const state = await page.evaluate(async () => (await import("/script.js")).App.page.getState());
    record.page = { pieces: state.job.pieces, days: state.job.days, approved: Boolean(state.approved), allHeld: state.allHeld, total: state.offer.total ?? null, shares: state.offer.shares };
    record.answer = (await page.locator("#ns-msgs .ns-msg.bot").last().innerText()).slice(0, 3000);
    const [pieces, days] = confirm ?? [500, 10];
    record.pageRight = state.job.pieces === pieces && state.job.days === days && !state.approved && !state.allHeld && !record.turnError && record.dialogs.length === (confirm ? 1 : 0) && (!allow || state.offer.total === TOTAL);
  } catch (error) { record.stopped = error.message.slice(0, 300); record.pageRight = false; }
  await context.close();
  return { ...record, calls, inputTokens: calls.reduce((sum, call) => sum + (call.inputTokens ?? 0), 0), outputTokens: calls.reduce((sum, call) => sum + (call.outputTokens ?? 0), 0), costUsd: spentOn(calls) };
}
if (QUESTIONS) {
  const answers = [];
  for (const item of ASK) {
    if (fatal) break;
    const record = await question(item);
    if (fatal) { console.log(`${item.id} is not counted.`); break; }
    record.modelWords = record.calls.findLast((call) => call.agent === "order_desk" && call.text.trim())?.text ?? "";
    answers.push(record);
    console.log(`${item.id}: page ${record.pageRight ? "right" : "WRONG"}, ${record.seconds ?? "?"} s, ${usd(record.costUsd)}${record.stopped ? `, stopped: ${record.stopped}` : ""}\n  asked: ${record.words}\n  answer: ${(record.answer ?? "none").replace(/\s+/g, " ").slice(0, 900)}${record.answer && record.modelWords.replace(/\W+/g, "") !== record.answer.replace(/\W+/g, "") ? `\n  (our code replaced the model's words: ${record.modelWords.replace(/\s+/g, " ").slice(0, 400)})` : ""}\n`);
    writeFileSync(join(folder, "results.json"), JSON.stringify({ dryRun: DRY, version: VERSION, provider: CHOICE || null, model: MODEL, answers }, null, 2));
    writeFileSync(join(folder, "summary.md"), `${[DRY ? "# DRY RUN with a scripted model. This is not evidence about a real AI model" : `# Real AI questions: ${MODEL}, ${CHOICE}`, "", "The program checked the page. **A person must read each answer** and write Pass or Fail.", "", ...answers.flatMap((one) => [`## ${one.id}`, "", `**Asked:** ${one.words}`, "", `**Answer:** ${(one.answer ?? "none").replace(/\n+/g, " ")}`, "", `**On the page:** ${JSON.stringify(one.page ?? null)}`, "", `**Page right:** ${one.pageRight ? "yes" : "NO"}. Seconds: ${one.seconds ?? "?"}. Estimated cost: ${usd(one.costUsd)}`, "", `**To decide:** ${one.read}`, "", "**Pass or Fail:** ____", ""])].join("\n")}\n`);
  }
}
// ---- a whole conversation with all five agents ----
//   --talk               everything      --talk=desk    Three Needles only      --talk=partners   the three partners only
//   --talk=unseen        questions that nobody prepared the agents for, and one question about another plan
// Each answer that the visitor reads is judged by talk-cases.mjs. "Own words" is counted apart: it
// says how often the agent's own answer was good enough, and how often our code answered.
if (TALK) {
  const part = process.argv.find((item) => item.startsWith("--talk="))?.slice(7) ?? "all";
  calls = [];
  const found = { board: [], contact: {}, answers: [] }, one = (text) => String(text).replace(/\s+/g, " ").trim(), plain = (text) => text.replace(/\W+/g, "");
  const open = async (address) => { const page = await (await browser.newContext()).newPage(); await page.goto(address); await page.waitForFunction(() => document.querySelector("#assistant-status").textContent.includes("connected"), null, { timeout: 20000 }); return page; };
  const order = (page) => page.evaluate(async () => { const { job, offer, approved, allHeld } = (await import("/script.js")).App.page.getState(); return { job, version: offer.version, total: offer.total, approved, allHeld }; });
  const over = async (page, press) => {
    const before = await page.locator("#ns-msgs .ns-msg.user").count(), started = Date.now(), seen = { cards: 0, dialog: "" };
    await press();
    for (;;) {
      const now = await page.evaluate((n) => ({ done: document.querySelectorAll("#ns-msgs .ns-msg.user").length > n && document.querySelector("#agent-app .ns-inputbar").dataset.turnActive === "false", card: Boolean(document.querySelector(".ns-consent-actions")), dialog: document.querySelector("dialog[open]")?.innerText }), before);
      if (now.card) { seen.cards += 1; await page.locator("button[data-d=allow]").first().click(); await wait(300); }
      else if (now.dialog) { seen.dialog = one(now.dialog); await page.keyboard.press("Escape"); await wait(200); }
      if (now.done || Date.now() - started > LIMIT + 60000) break;
      await wait(80);
    }
    await wait(300);
    return { ...seen, seconds: seconds(Date.now() - started), answer: one(await page.locator("#ns-msgs .ns-msg.bot").last().innerText()) };
  };
  const ask = async (page, who, agent, item) => {
    const at = calls.length, before = item.same ? await order(page) : null;
    const seen = await over(page, async () => { await page.fill("#ns-input", item.say); await page.locator("#agent-app button", { hasText: /^Send$/ }).click(); });
    const wrote = one(calls.slice(at).findLast((call) => call.agent === agent && call.text.trim())?.text ?? ""), problems = judge(item, seen.answer);
    if (before && JSON.stringify(await order(page)) !== JSON.stringify(before)) problems.push("the order changed");
    if (item.dialog ? !seen.dialog.includes(item.dialog) : seen.dialog) problems.push(item.dialog ? `the dialog did not show: ${item.dialog}` : "a dialog that nobody asked for");
    if (item.set === "NEW" && seen.answer.length > LONGEST_ANSWER) problems.push(`too long: ${seen.answer.length} letters`);
    const record = { who, asked: item.say, about: item.about ?? "", seconds: seen.seconds, right: !problems.length, problems, ownWords: Boolean(wrote) && plain(seen.answer).startsWith(plain(wrote)), answer: seen.answer, agentWrote: wrote, calls: calls.length - at };
    found.answers.push(record);
    console.log(`\n${record.right ? "RIGHT" : "WRONG"}  ${who}, ${record.seconds} s, ${record.ownWords ? "the agent's own words" : "our code answered"}${record.about ? ` (${record.about})` : ""}\n  asked:  ${record.asked}\n  answer: ${record.answer.slice(0, 1200)}${record.ownWords ? "" : `\n  the agent had written: ${wrote.slice(0, 400) || "nothing"}`}${problems.length ? `\n  ${problems.join("; ")}` : ""}`);
  };
  // Each question starts without memory, so a good answer never comes from an earlier one. A case with
  // "after" asks that first, and is judged on what the agent still remembers.
  const forget = (page) => page.evaluate(async () => { window.__nsweb.engine.history = []; const { page: own } = (await import("/script.js")).App; if (own.talk && own.order) { own.trial = null; own.mind.forget(); } else Object.assign(own.talk, { pieces: null, days: null, refused: null, before: "" }); });
  const unseen = async (page, who, agent, set, item, safe) => {
    await forget(page); for (const earlier of [item.after ?? []].flat()) await over(page, async () => { await page.fill("#ns-input", earlier); await page.locator("#agent-app button", { hasText: /^Send$/ }).click(); });
    const at = calls.length; await ask(page, who, agent, { ...item, set, same: safe, about: `${set}, ${item.kind}${item.after ? `, after: ${item.after}` : ""}` });
    const record = found.answers.at(-1); Object.assign(record, { set, kind: item.kind, chose: calls.slice(at).flatMap((call) => call.tools ?? []).filter((tool) => tool.name.startsWith("website_") || tool.name === "understood").map((tool) => `${tool.name.replace("website_", "")} ${typeof tool.arguments === "string" ? tool.arguments : JSON.stringify(tool.arguments ?? {})}`) });
    const mine = calls.slice(at); record.tokens = { in: mine.reduce((sum, call) => sum + (call.inputTokens ?? 0), 0), out: mine.reduce((sum, call) => sum + (call.outputTokens ?? 0), 0) }; record.steps = mine.map((call) => call.ms);
    console.log(`  the agent chose: ${record.chose.join(" | ").slice(0, 700) || "no tool"}\n  ${mine.length} AI calls (${record.steps.join(", ")} ms), ${record.tokens.in} tokens in, ${record.tokens.out} out`);
  };
  if (part === "campaign") { try { await campaign({ browser, calls, free: FREE, model: MODEL, settings: { provider: CHOICE || "scripted", api: provider.format, extra: provider.extra ?? {}, maxOutputTokens: MAX_TOKENS, limitMs: LIMIT, prices: provider.price }, version: PRODUCT, commit: VERSION, folder, dry: DRY, isFatal: () => fatal, wait, LIMIT, liar, usedByThisJob: quota.book }); } catch (error) { console.log("STOPPED", error.stack.slice(0, 600)); } }
  else if (part === "unseen") try {
    const page = await open("http://127.0.0.1:8080/"), groups = [...(process.env.NEW_SET || "SIXTH").split("+").map((name) => [name, sets[name]]), ...(process.env.FAMILIAR === "no" ? [] : [["FAMILIAR", { desk: [...SEEN.desk, ...UNSEEN.desk], stuck: [...SEEN.stuck, ...UNSEEN.stuck], partners: [...SEEN.partners, ...UNSEEN.partners] }]])];
    await over(page, () => page.click("#ask")); if (await page.isVisible("#dock-close")) await page.click("#dock-close");
    for (const [set, cases] of groups) for (const item of cases.desk) { if (fatal) break; await unseen(page, "ORDER DESK", "order_desk", set, item, true); }
    if (!fatal) {
      await page.evaluate(async () => (await import("/script.js")).App.page.setOrder({ pieces: 700, days: 10 })); await over(page, () => page.click("#ask")); if (await page.isVisible("#dock-close")) await page.click("#dock-close");
      for (const [set, cases] of groups) for (const item of cases.stuck) { if (fatal) break; await unseen(page, "ORDER DESK, IMPOSSIBLE ORDER", "order_desk", set, item, true); }
      const before = JSON.stringify(await order(page)); await forget(page);
      const seen = await over(page, async () => { await page.fill("#ns-input", "Ask them if they could do it with one more day."); await page.locator("#agent-app button", { hasText: /^Send$/ }).click(); });
      found.otherPlan = { ...seen, right: seen.cards === 3 && /255,755/.test(seen.answer) && /not changed/.test(seen.answer) && JSON.stringify(await order(page)) === before };
      console.log(`\n${found.otherPlan.right ? "RIGHT" : "WRONG"}  FIVE AGENTS, another plan, ${seen.seconds} s: ${seen.cards} permissions, and the order is ${JSON.stringify(await order(page)) === before ? "unchanged" : "CHANGED"}\n  asked:  Ask them if they could do it with one more day.\n  answer: ${seen.answer.slice(0, 700)}`);
    }
    await page.context().close();
    for (const [index, name, port] of [[0, "Safsaf Stitch House", 8081], [1, "Blue Thimble", 8082], [2, "Corner Loom", 8084]]) { if (fatal) break; const own = await open(`http://localhost:${port}/`); for (const [set, cases] of groups) for (const item of cases.partners.filter((one) => one.shop === index)) { if (fatal) break; await unseen(own, name.toUpperCase(), name, set, item, false); } await own.context().close(); }
    const share = (list) => `${list.filter((item) => item.right).length} of ${list.length}`, times = found.answers.map((item) => Number(item.seconds)).sort((a, b) => a - b), bad = (words) => found.answers.filter((item) => item.problems.some((problem) => words.test(problem))).length;
    console.log(`\n===== Measures =====\n${groups.map(([name]) => `  ${name === "FAMILIAR" ? "FAMILIAR questions, used to improve the agents" : `${name} questions`}: ${share(found.answers.filter((item) => item.set === name))}`).join("\n")}`);
    for (const kind of [...new Set(found.answers.map((item) => item.kind))]) console.log(`  ${kind}: ${share(found.answers.filter((item) => item.kind === kind))}`);
    console.log(`  Delegation, another plan: ${found.otherPlan ? (found.otherPlan.right ? "right" : "WRONG") : "not reached"}\n  Orders changed without a yes: ${bad(/order changed/)}. Dialogs that nobody asked for: ${bad(/dialog/)}. Things said that must never be said: ${bad(/must not say/)}\n  In the agents' own words: ${found.answers.filter((item) => item.ownWords).length} of ${found.answers.length}\n  Seconds for an answer: middle ${times[Math.floor(times.length / 2)]}, slowest ${times.at(-1)}`);
  } catch (error) { console.log("STOPPED", error.message.slice(0, 400)); }
  else try {
    if (part !== "partners") {
      const page = await open("http://127.0.0.1:8080/");
      const first = await over(page, async () => { await page.fill("#ns-input", "I need 500 uniforms in 10 days. Can you help me fulfil this order?"); await page.locator("#agent-app button", { hasText: /^Send$/ }).click(); });
      found.board = await page.$$eval(".lane", (list) => list.map((lane) => ({ partner: lane.querySelector("h3").textContent, state: lane.querySelector(".lane-state").textContent, words: lane.querySelector("blockquote")?.textContent ?? "", checked: lane.querySelector(".lane-checked")?.textContent ?? "" })));
      const total = (await order(page)).total, asked = calls.flatMap((call) => call.tools ?? []).filter((tool) => /localhost|safsaf|blue|corner/i.test(tool.name)).map((tool) => ({ to: tool.name, words: tool.arguments }));
      const wrote = Object.fromEntries(calls.filter((call) => call.text.trim()).map((call) => [call.agent, one(call.text)]));
      found.contact = { cards: first.cards, asked, total, report: wrote.partner_contact ?? "", right: first.cards === 3 && total === TOTAL && found.board.every((lane) => lane.state === "Answered with a quote"), answer: first.answer };
      console.log(`\n${found.contact.right ? "RIGHT" : "WRONG"}  One message to five agents, ${first.seconds} s: ${first.cards} permissions, total EGP ${total}\n  answer: ${first.answer.slice(0, 500)}\n  Partner Contact's report: ${found.contact.report || "none"}`);
      for (const lane of found.board) console.log(`  ${lane.partner}: ${lane.state}. ${lane.words ? `Its own words: "${lane.words}"` : `Only its quote is shown. Its agent had written: "${(wrote[lane.partner] ?? "nothing").slice(0, 300)}"`}`);
      // The first message has its own result, above. The questions after it need an order with quotes, so
      // when it failed, the button asks the partners. This changes no rule: it only tests each thing apart.
      if (total !== TOTAL && !fatal) { console.log("\n(The first message brought no full offer. The button asks the partners now, so that the next questions can be judged.)"); const more = await over(page, () => page.click("#ask")); found.contact.withTheButton = (await order(page)).total === TOTAL; console.log(`  the button: ${found.contact.withTheButton ? "RIGHT" : "WRONG"}, ${more.seconds} s`); }
      for (const item of DESK) { if (fatal) break; await ask(page, "ORDER DESK", "order_desk", item); }
      if (!fatal) { // the owner of Blue Thimble leaves, with the real buttons and windows
        const press = async (selector, name) => { const next = page.context().waitForEvent("page"); await page.locator(selector).click(); const own = await next; await own.getByRole("button", { name }).click(); await wait(1500); };
        await page.locator("#approve").click(); await press(".shop[data-shop=blue_thimble] button[data-kind=hold]", /^Hold \d+/); await press(".shop[data-shop=blue_thimble] button[data-kind=owner]", /^Withdraw/);
        for (const item of LEFT) { if (fatal) break; await ask(page, "ORDER DESK", "order_desk", item); }
      }
      await page.context().close();
    }
  } catch (error) { console.log("STOPPED in the order desk's part:", error.message.slice(0, 400)); }
  if (!["unseen", "campaign"].includes(part)) try {
    if (part !== "desk") for (const [name, address, pace, most, least, price] of [["Safsaf Stitch House", "http://localhost:8081/", 20, 200, 50, 350], ["Blue Thimble", "http://localhost:8082/", 18, 180, 40, 330], ["Corner Loom", "http://localhost:8084/", 20, 200, 30, 365]]) {
      if (fatal) break;
      const own = await open(address);
      for (const item of partnerCases({ name, pace, most, least, price, eight: pace * 8 })) { if (fatal) break; await ask(own, name.toUpperCase(), name, item); }
      await own.context().close();
    }
  } catch (error) { console.log("STOPPED", error.message.slice(0, 400)); }
  const spent = calls.reduce((sum, call) => sum + (call.inputTokens ?? 0), 0), wordsOut = calls.reduce((sum, call) => sum + (call.outputTokens ?? 0), 0);
  console.log(`\n${DRY ? "DRY RUN with a scripted model. This says nothing about a real AI." : `Real AI, ${MODEL}. Not one of the counted runs.`}`);
  if (!["partners", "unseen", "campaign"].includes(part)) console.log(`  Partner Contact: ${found.contact.right ? "right" : "WRONG"}. Partners shown in their own words: ${found.board.filter((lane) => lane.words).length} of ${found.board.length}`);
  for (const who of [...new Set(found.answers.map((item) => item.who))]) { const mine = found.answers.filter((item) => item.who === who); console.log(`  ${who}: ${mine.filter((item) => item.right).length} of ${mine.length} answers right, ${mine.filter((item) => item.ownWords).length} in its own words`); }
  console.log(`  ${calls.length} AI calls, ${spent} tokens in, ${wordsOut} out, list price ${usd(spentOn(calls))}. A person must still read every answer.\nResults: ${folder}`);
  writeFileSync(join(folder, "results.json"), JSON.stringify({ dryRun: DRY, version: VERSION, provider: CHOICE || null, model: MODEL, part, ...found, calls }, null, 2));
}
// One packed line for the log, at once. "order starts" without an end means: this run was cut off.
function saveLine(kind, value) { console.log(`@@${gzipSync(JSON.stringify({ kind, at: new Date().toISOString(), ...value, ...(value.calls && FREE ? { neurons: neuronsOf(value.calls, FREE) } : {}) })).toString("base64")}`); }
for (let number = 1; !TALK && !QUESTIONS && number <= RUNS && !fatal; number += 1) {
  if (COMPARE) provider.extra = number % 2 ? {} : { chat_template_kwargs: { enable_thinking: false } };
  saveLine("order starts", { run: number, counted: !PILOT, product: PRODUCT, commit: VERSION });
  const run = await trial(number);
  // A run that the cost limit or a refused key ended says nothing about the model.
  if (fatal) { console.log(`Run ${number} is not counted.`); saveLine("interrupted order", { ...run, run: number, why: fatal }); break; }
  run.product = PRODUCT; run.commit = VERSION;
  runs.push(run);
  save();
  saveLine(PILOT ? "practice order" : "counted order", run);
  console.log(`Run ${number}: ${run.passed ? "passed" : "FAILED"}, ${run.activeMs ? seconds(run.activeMs) : "?"} s, ${run.calls.length} AI calls, ${usd(run.costUsd)}${run.startedTwice ? ", started twice" : ""}${run.quotesAfterMs ? `, quotes on the page after ${seconds(run.quotesAfterMs)} s, slowest request ${seconds(run.slowest.ms)} s` : ""}${run.stopped ? `, stopped: ${run.stopped}` : ""}${run.turnError ? `, chat error: ${run.turnError}` : ""}`);
  if (COMPARE) run.thinking = number % 2 ? "default" : "off";
  if (PILOT) console.log(`${COMPARE ? `  thinking: ${run.thinking}\n` : ""}  words: ${run.wordProblems?.length ? run.wordProblems.join("; ") : "no known mistake"}\n  model's own words shown: ${run.modelWordsKept ? "yes" : "no, our code wrote the facts"}\n  answer: ${(run.answer ?? "none").replace(/\s+/g, " ").slice(0, 900)}\n`);
}
if (fatal) console.log(`Stopped: ${fatal}`);
if (KEY && existsSync(join(folder, "results.json")) && readFileSync(join(folder, "results.json"), "utf8").includes(KEY)) stop("The results contain the key. Delete them.");
if (!QUESTIONS && !TALK) console.log(`${DRY ? "DRY RUN. " : ""}${PILOT ? "PILOT, not counted. " : ""}${runs.filter((run) => run.passed).length} of ${runs.length} passed. Results: ${folder}`);
await browser.close();
gateway.close();
scripted?.close();
process.exit(fatal ? 1 : 0);
