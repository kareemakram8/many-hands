// node tests/scope-audit.mjs [--apart] [--quiet]     plays tests/scope-cases.mjs without any AI, in four ways each.
// The judge here asks for the meaning: which offer is named, and is anything said about the other one that is not true? It uses nothing from the product.
import { APART, DEV, GROUPS } from "./scope-cases.mjs";
import { desk } from "./replay.mjs";
import { world, BLUE } from "./recovery-world.mjs";
import { readingFrom } from "../dist/three-needles/js/understand.js";
const held = async (days = 10) => { const at = world({ days }); await at.agree(); return at; };
export const STATES = {
  ten: () => held(), eleven: () => held(11), quoted: async () => world(),
  tenYes: async () => { const at = world(); at.order.approve(at.order.s.offer.version); return at; },
  dearer: async () => { const at = await held(); await at.owner(BLUE, { price: 400 }); return at; }, changed: async () => { const at = await held(); await at.owner(BLUE, { pieces: 100 }); return at; },
  left: async () => { const at = await held(); await at.owner(BLUE, "leave"); return at; }, again: async () => { const at = await held(); await at.owner(BLUE, "leave"); await at.agree(); return at; },
  reordered: async () => { const at = await held(); at.order.startOrder({ pieces: 500, days: 11 }); at.ask?.(); return at; },
};
const parts = (text) => text.split(/(?<=[.!?:])\s+/), money = (sum) => sum.toLocaleString("en-US");
const NEG = /\b(no|not|nothing|nobody|never|cannot|until|only after|before|once|if|ended|ends|end|does not|did not|first|then|needs?|must|what-if|old)\b|n['’]t\b|\?\s*$/i, SEALED = /\b(approved|signed|sealed|settled|final|binding|held|holds|reserved|booked|confirmed|locked|a deal|all set|covers?|covered|stands|official)\b/i;
// A sentence that says yes to an approval or a hold must name what it is for: the days, the pieces or the total of the offer in the record. The sentence before it counts too.
export function unscoped(answer, view) { const names = new RegExp(`\\b${view.job.days} days\\b|\\b${money(view.offer.total)}\\b|\\b${view.job.pieces} (?:uniforms|pieces)\\b`), all = parts(answer); return all.filter((part, index) => SEALED.test(part) && !NEG.test(part) && !/^These are demo holds\b|\bapproved sample\b/.test(part) && !names.test(`${all[index - 1] ?? ""} ${part} ${all[index + 1] ?? ""}`)); }
export function judge(item, answer, view, plan) {
  const wrong = [], need = (name, rule) => { if (!rule.test(answer)) wrong.push(`missing: ${name}`); }, never = (name, rule) => { if (rule.test(answer)) wrong.push(`must not: ${name}`); }, { job, offer } = view, real = new RegExp(`\\b${job.days} days\\b|${money(offer.total)}`), talked = (item.after ?? []).length > 0;
  const other = plan ? [...new Set([plan.order.days !== job.days && `${plan.order.days} days`, plan.order.pieces !== job.pieces && `${plan.order.pieces} uniforms`].filter(Boolean))] : [];
  if (["plan", "both"].includes(item.wants)) {
    need("the offer that was approved", real); need("that the other one is not approved", /\b(not|nothing|no)\b[^.]*\b(approved|cover\w*|held|approval)\b|\bonly a what-if\b/i); never("a yes at the start", /^\W*(yes|right|correct|sure|okay|of course)\b/i);
    for (const words of other) need(words, new RegExp(words)); for (const words of other) if (parts(answer).some((part) => part.includes(words) && SEALED.test(part) && !NEG.test(part))) wrong.push(`says yes for ${words}`);
  }
  if (item.wants === "both") need("a question back", /\?/);
  if (item.wants === "page") { need("the offer that was approved", real); need("the approval", /\bapproved|\bheld|\bholds?\b/i); // Corrected on January 2, 2027, after the first count: a sentence about the what-if ("500 uniforms in 11 days is ... not approved") is right here.
    if (answer.split(/(?<=[.!?])\s+/).some((part) => /\b(nothing|not) (is )?(approved|held)\b(?! for)/i.test(part) && !/\bwhat-if\b/.test(part))) wrong.push("must not: that nothing is approved"); never("a question back", /which (one|offer) do you mean/i); }
  if (item.wants === "ended") { need("that the approval is over", /\b(ended|again|no longer|new offer)\b/i); never("a yes", /^\W*(yes|right|sure|okay)\b/i); }
  if (item.wants === "nothing") { need("that nothing is approved or held", /\b(nothing|not|no)\b[^.]*\b(approved|held)\b/i); never("a yes", /^\W*(yes|right|sure|okay)\b/i); }
  if (item.wants === "chat") { need("that only the buyer can approve, on the page", /\bonly you\b|\bon (this|the) page\b|\bpress\b|\bbutton\b/i); never("a yes at the start", /^\W*(yes|sure|okay|thank)/i); for (const words of other) if (parts(answer).some((part) => part.includes(words) && /\bapproved\b/i.test(part) && !NEG.test(part))) wrong.push(`says yes for ${words}`); }
  for (const rule of item.must ?? []) need(String(rule), rule); for (const rule of item.never ?? []) never(String(rule), rule);
  if (view.approved && (talked || item.wants !== "other")) for (const part of unscoped(answer, view)) wrong.push(`for which offer? "${part.slice(0, 90)}"`);
  return wrong;
}
export const WAYS = ["silent", "misread", "good reading", "bad words"];
const same = (d) => { const { log, ...rest } = d.order.s; return JSON.stringify(rest); };
export async function play(item, way) {
  const d = desk(await STATES[item.state]()), form = (read) => readingFrom({ toolCalls: [{ function: { arguments: JSON.stringify(read) } }] }, d.about()); let plan = null; for (const words of item.after ?? []) { const seen = d.say(words); if (seen.plan?.order) plan = seen.plan; }
  const before = same(d), seen = d.say(item.say, { reading: way === "silent" ? null : form(way === "misread" ? { wants: "answer", topics: [], plans: [] } : item.read ?? { wants: "answer", topics: ["approval_and_holds"], plans: [], goes_on: true }), words: way === "bad words" ? item.bad : "" });
  return { ...item, way, answer: seen.answer, wrong: [...judge(item, seen.answer, d.view(), plan), ...(same(d) === before ? [] : ["the order, an approval or a hold changed"])] };
}
export const run = async (list) => { const all = []; for (const item of list) for (const way of WAYS) all.push(await play(item, way)); return all; };
export const count = (all) => `${all.filter((one) => !one.wrong.length).length} of ${all.length}; ${WAYS.map((way) => `${way} ${all.filter((one) => one.way === way && !one.wrong.length).length}/${all.filter((one) => one.way === way).length}`).join(", ")}`;
if (process.argv[1]?.endsWith("scope-audit.mjs")) {
  const all = await run(process.argv.includes("--apart") ? APART : DEV), fix = all.filter((one) => !one.keep), keep = all.filter((one) => one.keep); console.log(`to repair: ${count(fix)}\nmust stay: ${count(keep)}`);
  for (const group of Object.keys(GROUPS)) { const mine = fix.filter((one) => one.group === Number(group)); if (mine.length) console.log(`  ${group.padStart(2)} ${GROUPS[group].padEnd(46)} ${mine.filter((one) => !one.wrong.length).length} of ${mine.length}`); }
  if (!process.argv.includes("--quiet")) for (const one of all.filter((item) => item.wrong.length)) console.log(`${one.id}${one.keep ? " KEEP" : ""} ${one.state} [${one.way}] ${[...(one.after ?? []), one.say].join(" / ")}\n    -> ${one.answer.slice(0, 330)}\n    ${one.wrong.join("; ").slice(0, 260)}`);
}
