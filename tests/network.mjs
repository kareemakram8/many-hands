// The four workshops' real rules in Node, without a browser or an AI, for the tests.
import { LeadOrder } from "../dist/three-needles/js/lead-order.js";
import { CONFIG, LEAD, PARTNERS } from "../dist/three-needles/js/partners.js";
import { quote as ownQuote } from "../dist/three-needles/js/workshop.js";
import { DATA } from "../dist/three-needles/js/workshop-data.js";
import { explainFor, explanations, questionsIn, relevant, resolve } from "../dist/three-needles/js/explain.js";
import { compare, findOptions, readCompare, readGoal } from "../dist/three-needles/js/options.js";
import { readScenario, wayOut, whatIf } from "../dist/three-needles/js/what-if.js";
const FOLDERS = { safsaf_stitch_house: "safsaf-stitch-house", blue_thimble: "blue-thimble", corner_loom: "corner-loom" };
export const [SAFSAF, BLUE, CORNER] = PARTNERS.map((partner) => partner.id);
export const shops = Object.fromEntries(await Promise.all(PARTNERS.map(async ({ id }) => { const at = `../dist/${FOLDERS[id]}/js`; return [id, { ...(await import(`${at}/workshop.js`)), ...(await import(`${at}/quote-words.js`)), ...(await import(`${at}/about-us.js`)), ...(await import(`${at}/partner-answers.js`)) }]; })));
const memory = () => { const map = new Map(); return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }; };
export function desk(job = { pieces: 500, days: 10 }) {
  const order = new LeadOrder({ lead: LEAD, partners: PARTNERS, config: CONFIG, ownQuote, storage: memory() }), limits = {};
  order.startOrder(job);
  const ask = (...ids) => { for (const id of ids.length ? ids : [SAFSAF, BLUE, CORNER]) { const args = order.askTerms(), result = shops[id].explained(shops[id].quote(args), args); limits[id] = { ...result, counter: result.counteroffer }; order.consentGiven(id, true); order.acceptQuote({ origin: order.partner(id).origin, name: "get_quote", args, status: "succeeded", ticket: order.ticket(), result }); } order.turnEnded(); };
  const rules = () => ({ lead: LEAD, partners: PARTNERS, config: CONFIG, ownQuote, limits });
  const all = () => { const view = order.view(); return explanations(view, { lead: DATA, feeRate: CONFIG.feeRate, spec: CONFIG.spec, talks: limits, wayOut: view.offer.missing && view.partners.some((item) => item.answer === "offered") ? wayOut(view, rules(), view.job)?.words : "" }); };
  const say = (question, last = null) => { const scenario = readScenario(question, order.view(), { last }); return scenario ? whatIf(order.view(), rules(), scenario).words : explainFor(resolve(question, order.view(), last), all()); };
  // The same steps as the page in script.js, for a whole conversation.
  const planIn = (question, trial = null, last = null) => { const view = order.view(), several = readCompare(question, view), goal = !several && readGoal(question, view); if (several) return compare(view, rules(), several); if (goal) return findOptions(view, rules(), goal); const one = readScenario(question, view, { last, trial }); return one ? whatIf(view, rules(), one) : null; };
  const lower = () => { const view = order.view(); if (view.offer.missing) return ""; const best = findOptions(view, rules(), { goal: "lower_cost" }); return best.order?.days > view.job.days ? `With ${best.order.days} days it would be about EGP ${best.total.toLocaleString("en-US")}.` : ""; };
  const facts = () => { const view = order.view(); return explanations(view, { lead: DATA, feeRate: CONFIG.feeRate, spec: CONFIG.spec, talks: limits, options: { lower: lower() }, wayOut: view.offer.missing && view.partners.some((item) => item.answer === "offered") ? wayOut(view, rules(), view.job)?.words : "" }); };
  const converse = (questions, picked = []) => { let trial = null, last = null, said = ""; for (const question of questions) { const plan = planIn(question, trial, last) ?? questionsIn(question).map((part) => planIn(part, trial, last)).find(Boolean) ?? null; const rest = questionsIn(question).filter((part) => !/\d/.test(part) && !planIn(part, trial, last) && /^(what|who|whose|which|why|how|where|does|do|tell|explain)\b/i.test(part)); said = plan ? [...(rest.length && questionsIn(question).length > 1 ? relevant(resolve(rest.join(" "), order.view(), last), facts()).map((item) => item.text).slice(0, 3) : []), plan.words].join(" ") : explainFor(resolve(question, order.view(), last), facts(), picked); trial = plan; } return said; };
  const hold = (id) => { const { request, args } = order.beginRequest(id, "hold"), hold = { ...args, holdRef: `${id}-1` }; order.acceptAnswer(id, request, order.partner(id).origin, { ...args, workshop: id, ok: true, status: "held", hold }); const check = order.beginRequest(id, "check"); order.acceptAnswer(id, check.request, order.partner(id).origin, { ...check.args, workshop: id, ok: true, status: "held", hold }); };
  return { order, ask, say, converse, facts, planIn, hold, rules, view: () => order.view(), limits };
}
