// Only the first step: does the real AI model understand the messages? For each question one short
// call, about 1,000 tokens. Then our own code works out the facts, and talk-cases.mjs judges them.
// So this shows apart what the model understands, before any words are written.
//   node tests/real-ai/run.mjs --read
import { mkdirSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { BLUE, CORNER, SAFSAF, desk, shops } from "../network.mjs";
import { judge } from "./talk-cases.mjs";
import { PROVIDERS } from "../../service/src/providers.js";
import { cleanRequest, costOf, readerFor } from "../../service/src/rules.js";
import { askToRead, readingFrom } from "../../dist/three-needles/js/understand.js";
import { byTopic } from "../../dist/three-needles/js/explain.js";
import * as every from "./unseen-cases.mjs";
const DRY = process.argv.includes("--dry-run"), provider = PROVIDERS.cloudflare, KEY = process.env.CLOUDFLARE_API_TOKEN, ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID;
if (!DRY && (!KEY || !ACCOUNT)) { console.error("Start it with: node tests/real-ai/run.mjs --read"); process.exit(2); }
let sofar = { calls: 0, input: 0, output: 0 }; // what the questions before this one used
let calls = 0, input = 0, output = 0, times = [], failed = 0;
async function understand(message, about, talk) {
  if (DRY) return null;
  const asked = askToRead(message, about, talk), sending = cleanRequest(JSON.stringify({ model: provider.model, stream: true, ...asked }), { provider, maxOutput: 400 });
  if (!sending) throw new Error("The judges' service would refuse this request.");
  for (let turn = 0; turn < 3; turn += 1) {
    const started = Date.now(), reply = await fetch(provider.url(ACCOUNT), { method: "POST", headers: provider.headers(KEY), body: JSON.stringify(sending) });
    if (reply.status === 429 && !/3036|neurons/i.test(await reply.clone().text())) { await new Promise((next) => setTimeout(next, 4000)); continue; }
    if (!reply.ok) { console.error(`Stopped: the AI provider said ${reply.status}. ${(await reply.text()).replaceAll(KEY, "[key]").slice(0, 200)}`); process.exit(1); }
    const reader = readerFor(provider); for await (const chunk of reply.body) reader.read(chunk); reader.end();
    calls += 1; input += reader.usage?.input ?? 0; output += reader.usage?.output ?? 0; times.push(Date.now() - started);
    const reading = readingFrom({ content: reader.text, toolCalls: reader.tools.map((tool) => ({ function: { arguments: tool.arguments } })) }, about);
    if (!reading) { failed += 1; console.log(`   (no usable reading: ${JSON.stringify(reader.tools[0] ?? reader.text).slice(0, 200)})`); }
    return reading;
  }
  return null;
}
const score = {}, rows = [], short = (reading) => reading && JSON.stringify(Object.fromEntries(Object.entries({ ...reading, plans: reading.plans.map((plan) => Object.fromEntries(Object.entries(plan).filter(([, value]) => value !== null && (!Array.isArray(value) || value.length)))) }).filter(([, value]) => value && (!Array.isArray(value) || value.length))));
for (const [set, cases] of (process.argv.includes("--arabic") ? ["ARABIC"] : (process.env.READ_SETS?.trim() || "FIFTH FOURTH THIRD FRESH UNSEEN SEEN").split(/\s+/)).filter((name) => every[name]).map((name) => [name, every[name]])) for (const part of ["desk", "stuck", "partners"]) for (const item of cases[part]) {
  const before = [item.after ?? []].flat(), talk = [...before, item.say], answers = {};
  let reading = null, words = "";
  if (part === "partners") {
    const shop = shops[[SAFSAF, BLUE, CORNER][item.shop]]; let now = {}, plain = {};
    for (const message of talk) {
      reading = await understand(message, shop.about(), shop.forReading(now));
      if (message === item.say) { answers.patterns = shop.answersFor(message, [], plain).join(" "); answers.reading = words = shop.answersFor(message, [], now, [], reading).join(" "); answers.alone = reading && shop.answersRead ? shop.answersRead(message, [], now, reading).join(" ") : "";}
      const order = (reading && shop.orderRead(message, reading, now)) ?? shop.readOrder(message, now), other = shop.readOrder(message, plain);
      if (order.named) now = { pieces: order.pieces, days: order.days }; if (other.named) plain = { pieces: other.pieces, days: other.days }; now.before = message;
    }
  } else {
    const d = desk(part === "stuck" ? { pieces: 700, days: 10 } : undefined); d.ask(); answers.patterns = d.converse(talk); d.mind.forget();
    for (const message of talk) { reading = await understand(message, d.mind.about(), d.mind.forReading()); d.mind.starts(message, reading); answers.reading = words = d.mind.answers().join(" "); answers.alone = reading ? [...byTopic(reading.topics, d.mind.facts()).map((fact) => fact.text), d.mind.planRead()?.words].filter(Boolean).join(" ") : ""; if (message !== item.say) d.mind.ends(words); }
  }
  const wrong = Object.fromEntries(Object.entries(answers).map(([name, answer]) => [name, judge(item, answer)])), mine = (score[set] ??= { all: 0, patterns: 0, alone: 0, reading: 0 });
  mine.all += 1; for (const name of ["patterns", "alone", "reading"]) mine[name] += !wrong[name].length;
  rows.push({ set, part, ...item, reading, answers, wrong });
  console.log(`@@${gzipSync(JSON.stringify({ kind: "reading", at: new Date().toISOString(), neurons: provider.free ? ((input - sofar.input) * provider.free.input + (output - sofar.output) * provider.free.output) / 1e6 : 0, set, part, asked: item.say, after: item.after, reading, answers, wrong, model: DRY ? "none" : provider.model, calls: calls - sofar.calls, input: input - sofar.input, output: output - sofar.output })).toString("base64")}`); sofar = { calls, input, output };
  console.log(`${wrong.reading.length ? "WRONG" : "RIGHT"} (patterns ${wrong.patterns.length ? "wrong" : "right"}, AI alone ${wrong.alone.length ? "wrong" : "right"})  ${set} ${part}, ${item.kind}: ${before.length ? `[${before.join(" / ")}] ` : ""}${item.say}\n   read: ${short(reading) ?? "nothing"}\n   facts: ${words.slice(0, 700)}\n   patterns alone: ${answers.patterns.slice(0, 160)}${wrong.reading.length ? `\n   ${wrong.reading.map(String).join("; ")}` : ""}`);
}
times.sort((a, b) => a - b);
console.log(`\n===== What the model understood =====`);
for (const [set, item] of Object.entries(score)) console.log(`  ${set}: patterns alone ${item.patterns} of ${item.all}, the AI's reading alone ${item.alone} of ${item.all}, together ${item.reading} of ${item.all}`);
console.log(`  ${calls} calls, ${failed} without a usable reading, ${input} tokens in, ${output} out, middle ${times[Math.floor(times.length / 2)] ?? 0} ms, slowest ${times.at(-1) ?? 0} ms, list price $${(costOf(provider.price, { input, output }) / 1e6).toFixed(4)}${DRY ? "\n  DRY RUN: no AI was asked" : ""}`);
mkdirSync("real-ai-results", { recursive: true }); writeFileSync(`real-ai-results/read-${Date.now()}.json`, JSON.stringify({ score, rows }, null, 2));
