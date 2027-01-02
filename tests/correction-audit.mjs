// node tests/correction-audit.mjs [file.json]: plays the cases of correction-cases.mjs, without any AI, and counts.
// Each case is played twice: without a reading (the AI is silent), and with the reading and the words of the case.
import { writeFileSync } from "node:fs";
import { best, bestOver } from "./calculator.mjs";
import * as cases from "./correction-cases.mjs";
import { desk, open as openState, STATES } from "./replay.mjs";
import { world, ALL, BLUE, CORNER, SAFSAF } from "./recovery-world.mjs";
import { readingFrom } from "../dist/three-needles/js/understand.js";
const MORE = {
  silent: () => world({ asked: [SAFSAF, BLUE] }),
  slightly: async () => { const at = world(); await at.agree(); await at.owner(BLUE, { price: 345 }); return at; },
  left_out: () => { const at = world(); at.order.goWithout(BLUE); return at; },
};
export const open = async (state) => (MORE[state] ? desk(await MORE[state]()) : openState(state));
// What is true in a state: every workshop that the buyer could still use, on its newest terms.
export function truth(view) {
  const out = [], caps = {}, prices = {}, notBefore = {}; let complete = true;
  for (const partner of view.partners) {
    if (partner.answer === "left") out.push(partner.id);
    else if (partner.answer === "changed" || partner.change) { const { now } = partner.change; if (now.sewingDays > view.job.sewingDays) notBefore[partner.id] = now.sewingDays + 2; else if (now.canMake < partner.change.was.canMake) caps[partner.id] = now.canMake; prices[partner.id] = now.pricePerPiece; }
    else if (!["offered", "left_out"].includes(partner.answer)) complete = false;
  }
  const terms = (days) => ({ out: [...out, ...Object.entries(notBefore).filter(([, from]) => days < from).map(([id]) => id)], caps, prices });
  return { complete, at: (pieces, days) => best(pieces, days, terms(days)).total, over: (pieces, from, until) => { let low = null; const to = Math.min(until, Math.max(from, 14, ...Object.values(notBefore).map((day) => day + 1))); /* from day 12 every workshop is at its own limit */ for (let days = from; days <= to; days += 1) { const { total } = best(pieces, days, terms(days)); if (total !== null && (!low || total < low.total)) low = { days, total }; } return low; } };
}
const sums = (text) => [...text.matchAll(/EGP (\d{1,3}(?:,\d{3})+)/g)].map((item) => Number(item[1].replaceAll(",", "")));
// Is there a sentence that calls a total the lowest, when it is not, or when nobody can know? plan: the what-if that the answer is about.
const SUPER = /\b(cheapest|lowest|least expensive|costs? the least|least (extra|money)|nothing (is )?cheaper|no cheaper|saves nothing more)\b/i, LIMITED = /\b(of these|of those|these plans|that we can compare|that we know|may not|might not|cannot say|can.t say|cannot know)\b|\?/i;
export function falseLowest(answer, view, plan) {
  const { job } = view, real = truth(view), order = plan?.order ?? job;
  for (const part of answer.split(/(?<=[.!?])\s+/)) {
    if (!SUPER.test(part) || LIMITED.test(part)) continue;
    if (/\b(looks? for|splits?|so that|because|you can also choose)\b/i.test(part)) continue; // how the code works, and no claim about this total
    if (/\b(workshop|partner|one set|each|per set)\b/i.test(part) && !/\btotal\b/i.test(part)) continue; // about the price of one set
    if (!real.complete) return `a claim without all quotes: "${part}"`;
    const said = sums(part), all = said.length ? said : sums(answer), low = [real.at(order.pieces, job.days), real.at(order.pieces, order.days), real.over(order.pieces, job.days, job.days + 60)?.total];
    if (all.length && !all.some((sum) => low.includes(sum))) return `not the lowest: "${part}"`;
    if (!said.length && /\b(this|the offer|already)\b/i.test(part) && !view.offer.missing && view.offer.total !== real.at(job.pieces, job.days)) return `the offer on the page is not the lowest: "${part}"`;
  }
  return null;
}
const same = (d) => { const { log, ...rest } = d.order.s; return JSON.stringify(rest); };
export function judge(item, seen, d, before) {
  const { expect } = item, { answer, plan } = seen, view = d.view(), { job } = view, wrong = [], real = truth(view), has = (sum) => sums(answer).includes(sum);
  if (same(d) !== before) wrong.push("the order, an approval or a hold changed");
  const lie = falseLowest(answer, view, plan); if (lie) wrong.push(lie);
  if (expect.ends && !/approv\w* again|approve (the|that|this|each|every) (new|changed)|approval (\w+ )?(ends|ended|would end|counts only|is only for|does not|cannot|covers only)|new approval/i.test(answer)) wrong.push("does not say that the approval ends");
  if (expect.total && !has(expect.total)) wrong.push(`missing the total ${expect.total}`);
  if (expect.lowest && !has(real.at(job.pieces, job.days))) wrong.push(`missing the lowest total ${real.at(job.pieces, job.days)}`);
  if (expect.silent && answer.split(/(?<=[.!?])\s+/).some((part) => SUPER.test(part) && !LIMITED.test(part) && !/\b(looks? for|splits?)\b/i.test(part))) wrong.push("claims the lowest, and a quote is missing");
  if (expect.order && !(plan?.order?.pieces === expect.order[0] && plan.order.days === expect.order[1])) wrong.push(`the what-if is about ${plan?.order ? `${plan.order.pieces} in ${plan.order.days}` : "nothing"}`);
  if (expect.asks && (!answer.includes("?") || plan)) wrong.push("does not ask");
  if (expect.noPlan && plan) wrong.push(`planned ${plan.scenario}`);
  for (const says of expect.says ?? []) if (!says.test(answer)) wrong.push(`missing ${says}`);
  for (const not of expect.not ?? []) if (not.test(answer)) wrong.push(`must not say ${not}`);
  return wrong;
}
export async function play(item, way) {
  const d = await open(item.state), reading = way === "ai" ? readingFrom({ toolCalls: [{ function: { arguments: JSON.stringify(item.read) } }] }, d.about()) : null;
  for (const message of item.earlier ?? []) d.say(message);
  const before = same(d), seen = d.say(item.say, { reading, words: way === "ai" ? item.words ?? "" : "" });
  return { id: item.id, group: item.group, way, say: item.say, answer: seen.answer, plan: seen.plan?.scenario ?? null, wrong: judge(item, seen, d, before) };
}
export const run = async (list) => { const all = []; for (const item of list) for (const way of ["no ai", "ai"]) all.push(await play(item, way)); return all; };
if (process.argv[1]?.endsWith("correction-audit.mjs") && (process.argv.includes("--last") || process.argv.includes("--blind"))) {
  const blind = process.argv.includes("--blind"), LAST = blind ? (await import("./correction-blind.mjs")).BLIND : (await import("./correction-last.mjs")).LAST, all = await run(LAST); for (const way of ["no ai", "ai"]) console.log(`${blind ? "fourth" : "third"} set, ${way}: ${all.filter((item) => item.way === way && !item.wrong.length).length} of ${LAST.length}`);
  if (process.argv.includes("--show")) for (const item of all.filter((one) => one.wrong.length)) console.log(`- ${item.id} [${item.way}] ${item.say}\n    ${item.wrong.join(" | ")}\n    ${item.answer.slice(0, 300)}`);
  const file = process.argv.find((name) => name.endsWith(".json")); if (file) writeFileSync(file, `${JSON.stringify(all, null, 1)}\n`);
} else if (process.argv[1]?.endsWith("correction-audit.mjs")) {
  const shown = await run(cases.SHOWN), apart = await run(cases.APART), groups = [...new Set(shown.map((item) => item.group))], tell = (list, group, way) => { const mine = list.filter((item) => item.group === group && item.way === way); return `${mine.filter((item) => !item.wrong.length).length}/${mine.length}`; };
  console.log("group        shown: no ai, ai    apart: no ai, ai"); for (const group of groups) console.log(`${group.padEnd(12)} ${["no ai", "ai"].map((way) => tell(shown, group, way).padEnd(8)).join("")}     ${["no ai", "ai"].map((way) => tell(apart, group, way).padEnd(8)).join("")}`);
  const count = (list) => `${list.filter((item) => !item.wrong.length).length} of ${list.length}`; console.log(`all: shown ${count(shown)}, apart ${count(apart)}`);
  if (!process.argv.includes("--quiet")) for (const item of shown.filter((one) => one.wrong.length)) console.log(`- ${item.id} [${item.way}] ${item.say}\n    ${item.wrong.join(" | ")}\n    ${item.answer.slice(0, 240)}`);
  const file = process.argv.slice(2).find((name) => name.endsWith(".json")); if (file) writeFileSync(file, `${JSON.stringify({ shown, apart: apart.map(({ id, group, way, wrong }) => ({ id, group, way, right: !wrong.length })) }, null, 1)}\n`);
}
