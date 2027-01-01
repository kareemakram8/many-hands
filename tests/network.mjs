// The four workshops' real rules in Node, without a browser or an AI, for the tests.
import { LeadOrder } from "../dist/three-needles/js/lead-order.js";
import { CONFIG, LEAD, PARTNERS } from "../dist/three-needles/js/partners.js";
import { quote as ownQuote } from "../dist/three-needles/js/workshop.js";
import { DATA } from "../dist/three-needles/js/workshop-data.js";
import { explainFor, explanations, resolve } from "../dist/three-needles/js/explain.js";
import { Mind } from "../dist/three-needles/js/mind.js";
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
  // The same mind as the page. converse: a talk, message by message. reading: what a model understood.
  const mind = new Mind({ view: () => order.view(), rules, lead: DATA, feeRate: CONFIG.feeRate, spec: CONFIG.spec, partners: PARTNERS }), facts = () => mind.facts();
  const converse = (questions, picked = [], readings = []) => { mind.forget(); let said = ""; questions.forEach((question, index) => { mind.starts(question, readings[index] ?? null); if (index === questions.length - 1) mind.picked = picked; said = mind.answers().join(" "); if (index < questions.length - 1) mind.ends(said); }); return said; };
  const planIn = (question) => { mind.starts(question); return mind.planFor(); };
  const hold = (id) => { const { request, args } = order.beginRequest(id, "hold"), hold = { ...args, holdRef: `${id}-1` }; order.acceptAnswer(id, request, order.partner(id).origin, { ...args, workshop: id, ok: true, status: "held", hold }); const check = order.beginRequest(id, "check"); order.acceptAnswer(id, check.request, order.partner(id).origin, { ...check.args, workshop: id, ok: true, status: "held", hold }); };
  return { order, ask, whatIf: (changes) => whatIf(order.view(), rules(), changes), say, converse, facts, planIn, mind, hold, rules, view: () => order.view(), limits };
}
