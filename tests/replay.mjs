// Plays a talk with the order desk again, without a browser and without any AI: the real order, the real mind, and the
// real last check. reading and words: what a model understood and wrote, from a saved run or made up. So every step
// between the message and the shown answer can be looked at. It asks nobody anything.
//   node tests/replay.mjs            all desk questions of January 2, 2027, and how many come out exactly as they were shown
//   node tests/replay.mjs E2 D3      the steps of these questions
import { existsSync, readFileSync } from "node:fs";
import { world, BLUE, CORNER, SAFSAF } from "./recovery-world.mjs";
import { Mind } from "../dist/three-needles/js/mind.js";
import { DATA } from "../dist/three-needles/js/workshop-data.js";
import { CONFIG, LEAD, PARTNERS } from "../dist/three-needles/js/partners.js";
import { checkedAnswer } from "../dist/three-needles/js/answer-guard.js";
import { buyerSummary } from "../dist/three-needles/js/summary.js";
import { inWords, otherWays, plansFor } from "../dist/three-needles/js/recovery.js";
import { readingFrom } from "../dist/three-needles/js/understand.js";
import { whatIf } from "../dist/three-needles/js/what-if.js";
import { findOptions } from "../dist/three-needles/js/options.js";

// The states of the real runs. After "gone" the buyer approved and held once more in between, as in the run.
export const STATES = {
  quoted: async () => world(), stuck: async () => world({ pieces: 700 }), refused: async () => world({ days: 4 }),
  held: async () => { const at = world(); await at.agree(); return at; },
  approved: async () => { const at = world(); at.order.approve(at.order.s.offer.version); return at; },
  changed: async () => { const at = world(); await at.agree(); await at.owner(BLUE, { pieces: 100 }); return at; },
  dearer: async () => { const at = world(); await at.agree(); await at.owner(BLUE, { price: 400 }); return at; },
  later: async () => { const at = world(); await at.agree(); await at.owner(BLUE, { days: 10 }); return at; },
  left: async () => { const at = world(); await at.agree(); await at.owner(BLUE, "leave"); return at; },
  gone: async () => { const at = world(); await at.agree(); await at.owner(BLUE, "leave"); await at.agree(); await at.owner(SAFSAF, "leave"); return at; },
  unasked: async () => world({ asked: [] }),
};
export function desk(at) {
  const { order } = at, setup = at.setup(), view = () => order.view();
  const limits = Object.fromEntries(Object.entries(setup.limits).map(([id, own]) => { const quote = order.s.partners?.[id]; return [id, { ...own, counter: quote?.counteroffer }]; }));
  const rules = () => ({ ...setup, limits }), recovery = () => { const found = plansFor(order); return found.troubles.length ? inWords(found, otherWays(view(), rules())) : ""; };
  const mind = new Mind({ view, rules, lead: DATA, feeRate: CONFIG.feeRate, spec: CONFIG.spec, partners: PARTNERS, recovery });
  // tools: what the model tried in this turn. Our own reading goes first, as on the page.
  const use = (tools) => { for (const { name, arguments: raw } of tools ?? []) { let args; try { args = JSON.parse(raw || "{}"); } catch { continue; } if (mind.planFor()) continue; const { job } = view(); if (name === "website_try_order" && (args.pieces ?? job.pieces) + (args.days ?? job.days) !== job.pieces + job.days) mind.tried = whatIf(view(), rules(), { pieces: args.pieces, days: args.days, without: [] }); if (name === "website_find_options") mind.tried = findOptions(view(), rules(), { goal: args.goal, budget: args.budget ?? null }); } };
  // One message. readingOf: (message) => a saved reading, or null. Nothing is read when our patterns are sure, as on the page.
  const say = (message, { reading = null, words = "", tools = [] } = {}) => {
    mind.starts(message); const sure = mind.sure(); mind.reading = sure ? null : reading; mind.found = undefined; use(tools);
    const plan = mind.planFor() ?? null, facts = mind.answers(), explained = facts.join(" "), all = mind.facts().map((item) => item.text).join(" "), summary = buyerSummary(view(), LEAD.id);
    const checked = checkedAnswer({ text: words, summary, view: view(), question: message, whatIf: plan, explained, allowed: all, low: mind.low?.() ?? null, fixed: mind.fixed?.() ?? "", talked: mind.talked?.() ?? "", recorded: mind.recorded?.() ?? false, names: "Safsaf Stitch House, Blue Thimble and Corner Loom" });
    const seen = { message, sure, reading: mind.reading, form: mind.form, plan, topics: mind.facts().filter((item) => facts.includes(item.text)).map((item) => item.topic), facts, explained, words, why: checked.why, replaced: checked.replaced, answer: checked.text.replace(/\s+/g, " ").trim() };
    mind.ends(checked.text); return seen;
  };
  return { at, order, mind, view, rules, limits, say, about: () => mind.about() };
}
export const open = async (state) => desk(await STATES[state]());
export const talk = async (state, messages, last = {}) => { const d = await open(state); let seen = null; messages.forEach((message, index) => { seen = d.say(message, index === messages.length - 1 ? last : {}); }); return seen; };

// ---- the saved answers of a real run ----
const SAVED = ["2027-01-02-step-1-calibration", "2027-01-02-step-2-questions"].map((name) => new URL(`../docs/evidence/real-ai/${name}.jsonl`, import.meta.url));
export const saved = () => SAVED.filter((file) => existsSync(file)).flatMap((file) => readFileSync(file, "utf8").trim().split("\n").map((line) => JSON.parse(line))).filter((item) => item.kind === "answer");
export async function again(item) {
  const d = await open(item.state), readings = {};
  for (const call of item.calls) for (const tool of call.tools ?? []) if (tool.name === "understood") { const said = call.prompt?.messages?.findLast((message) => message.role === "user")?.content.match(/The message: "([^]*)"$/)?.[1]; if (said) readings[said] = tool.arguments; }
  const reading = (message) => (readings[message] ? readingFrom({ toolCalls: [{ function: { arguments: readings[message] } }] }, d.about()) : null);
  for (const before of item.earlier ?? []) d.say(before.said, { reading: reading(before.said), words: before.answer });
  return d.say(item.asked, { reading: reading(item.asked), words: item.agentWrote, tools: item.tools });
}
if (process.argv[1]?.endsWith("replay.mjs")) {
  const wanted = process.argv.slice(2), plain = (text) => String(text).replace(/[‑–]/g, "-").replace(/\*\*/g, "").replace(/\s+/g, " ").trim(), age = (text) => plain(text).replace(/(less than a minute|\d+ minutes?) ago/g, "a moment ago");
  let same = 0, all = 0; const other = [];
  for (const item of saved().filter((one) => STATES[one.state] && (!wanted.length || wanted.includes(one.id)))) {
    const seen = await again(item); all += 1; if (age(seen.answer) === age(item.answer)) same += 1; else other.push([item.id, item.answer, seen.answer]);
    if (wanted.length) console.log(JSON.stringify({ id: item.id, state: item.state, ...seen, plan: seen.plan && { scenario: seen.plan.scenario, goal: seen.plan.goal, total: seen.plan.total, possible: seen.plan.possible }, shownThen: item.answer }, null, 1));
  }
  console.log(`${same} of ${all} come out exactly as they were shown in the real run.`); if (!wanted.length) for (const [id, then, now] of other) console.log(`  ${id}\n    then: ${then.slice(0, 260)}\n    now:  ${now.slice(0, 260)}`);
}
