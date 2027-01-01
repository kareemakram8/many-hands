// The five agents' rules together: every mix of answers from three partners, for several orders. A second
// calculator in this file gives the expected sums. And what each partner's agent is best for.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { desk, shops, SAFSAF, BLUE, CORNER } from "./network.mjs";
import { asksForOrder, askLine } from "../dist/three-needles/js/quote-capture.js";
import { LeadOrder } from "../dist/three-needles/js/lead-order.js";
import { CONFIG as RULES, LEAD, PARTNERS } from "../dist/three-needles/js/partners.js";
import { quote as ownQuote } from "../dist/three-needles/js/workshop.js";
import { report } from "../dist/three-needles/js/explain.js";
const CONFIG = JSON.parse(readFileSync(new URL("../sites.config.json", import.meta.url))), IDS = [SAFSAF, BLUE, CORNER];
const has = (text, ...parts) => parts.forEach((part) => assert.ok(part instanceof RegExp ? part.test(text) : text.includes(part), `${part} is not in: ${text}`));
const shelf = () => { const map = new Map(); return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }; };
function lowest(pieces, days, ids) {
  const at = [{ ...CONFIG.lead, fee: 0 }, ...CONFIG.partners.filter((partner) => ids.includes(partner.id)).map((partner) => ({ ...partner, fee: CONFIG.feeRate }))].map((shop) => ({ ...shop, most: Math.min(shop.perDay * (days - CONFIG.reserveDays), shop.freePieces) })).filter((shop) => shop.most >= shop.minimum && pieces >= shop.minimum);
  let low = null;
  for (let set = 1; set < 2 ** at.length; set += 1) {
    const used = at.filter((_, index) => set & (2 ** index)), least = used.reduce((sum, shop) => sum + shop.minimum, 0); if (least > pieces || used.reduce((sum, shop) => sum + shop.most, 0) < pieces) continue;
    let left = pieces - least, sewing = 0, fee = 0;
    for (const shop of [...used].sort((a, b) => a.price * (1 + a.fee) - b.price * (1 + b.fee))) { const count = shop.minimum + Math.min(left, shop.most - shop.minimum); left -= count - shop.minimum; sewing += count * shop.price; fee += count * shop.price * shop.fee; }
    const total = sewing + Math.round(fee) + CONFIG.logistics; if (low === null || total < low) low = total;
  }
  return low;
}
// One order and one behaviour for each partner.
function play(job, acts) {
  let time = Date.parse("2027-01-05T10:00:00Z");
  const order = new LeadOrder({ lead: LEAD, partners: PARTNERS, config: RULES, ownQuote, storage: shelf(), now: () => time }); order.startOrder(job);
  const ask = (id, act) => {
    order.consentGiven(id, act !== "not allowed"); if (act === "not allowed") return null;
    const args = order.askTerms(), real = shops[id].quote(args), result = act === "refuses" ? { ok: false, workshop: id, reason: "Our machines are broken." } : act === "lies" ? { ...real, canMake: args.pieces + 1 } : act === "part" ? { ...real, canMake: real.minimumPieces } : real;
    return order.acceptQuote({ origin: order.partner(id).origin, name: "get_quote", args, status: act === "silent" ? "failed" : "succeeded", ticket: order.ticket(), result });
  };
  IDS.forEach((id, index) => ask(id, acts[index])); order.turnEnded();
  return { order, ask, later: (ms) => { time += ms; }, view: () => order.view() };
}
test("each mix of a yes, a refusal, silence, a lie and your own no: the right sum, and an honest report", () => {
  const ACTS = ["yes", "refuses", "silent", "lies", "not allowed"]; let complete = 0, all = 0;
  for (const job of [{ pieces: 500, days: 10 }, { pieces: 300, days: 10 }, { pieces: 664, days: 10 }, { pieces: 420, days: 7 }]) for (const one of ACTS) for (const two of ACTS) for (const three of ACTS) {
    const acts = [one, two, three], { view } = play(job, acts), now = view(), answered = IDS.filter((_, index) => acts[index] === "yes"), right = lowest(job.pieces, job.days, answered), said = report(now).words, name = (id) => now.partners.find((partner) => partner.id === id).name;
    all += 1; assert.equal(now.offer.missing === 0, right !== null, `${JSON.stringify(job)} ${acts}`); if (right !== null) { complete += 1; assert.equal(now.offer.total, right, `${JSON.stringify(job)} ${acts}`); }
    for (const [index, id] of IDS.entries()) { const partner = now.partners.find((item) => item.id === id); if (acts[index] !== "yes") assert.ok(!partner.share && partner.answer !== "offered", `${acts}`); if (acts[index] === "refuses") has(said, `${name(id)} refused`); if (acts[index] === "not allowed") has(said, new RegExp(`You chose not to contact [^.]*${name(id)}`)); if (["silent", "lies"].includes(acts[index])) has(said, new RegExp(`${name(id)}[^.]*gave no quote that we can use`)); }
    has(said, right === null ? "still have no workshop" : "has a workshop"); assert.equal(now.approved, false);
  }
  assert.equal(all, 500); assert.ok(complete > 50 && complete < 450, String(complete));
});
test("a partner that can do only a part, a second answer with other terms, and the same answer again", () => {
  const { order, view } = play({ pieces: 500, days: 10 }, ["part", "yes", "yes"]); assert.equal(view().partners.find((partner) => partner.id === SAFSAF).share, 50); assert.equal(view().offer.missing, 0);
  order.approve(view().offer.version); assert.ok(view().approved);
  const send = (change) => { const args = order.askTerms(); return order.acceptQuote({ origin: order.partner(BLUE).origin, name: "get_quote", args, status: "succeeded", ticket: order.ticket(), result: { ...shops[BLUE].quote(args), ...change } }); }, { version, total } = view().offer;
  for (let turn = 0; turn < 5; turn += 1) send({}); assert.equal(view().offer.version, version); assert.ok(view().approved, "the same quote changes nothing");
  send({ pricePerPiece: 345 }); assert.ok(view().offer.version > version && view().offer.total > total && !view().approved, "other terms are a new offer, and the yes to the old one ends");
  // A refusal after a quote does not take the quote away: leaving is a real step in the partner's own window.
  assert.equal(send({ ok: false, reason: "Changed our mind" }).code, "kept");
});
test("an offer of yesterday cannot be approved, and an answer to an older order is not used", () => {
  const { order, later, view } = play({ pieces: 500, days: 10 }, ["yes", "yes", "yes"]), ticket = order.ticket(), args = order.askTerms();
  later(25 * 3600 * 1000); assert.equal(order.approve(view().offer.version).code, "expired"); assert.ok(!view().approved);
  order.startOrder({ pieces: 480, days: 10 }); assert.equal(order.acceptQuote({ origin: order.partner(BLUE).origin, name: "get_quote", args, status: "succeeded", ticket, result: shops[BLUE].quote(args) }).code, "wrong_order"); assert.equal(view().partners.find((partner) => partner.id === BLUE).answer, "not_asked");
});
test("partners leave one after the other: each time a new split or an honest gap, never the old approval", () => {
  const { order, view } = play({ pieces: 300, days: 10 }, ["yes", "yes", "yes"]); let left = [...IDS];
  for (const id of IDS) { order.approve(view().offer.version); order.partnerLeft(id); left = left.filter((item) => item !== id); const now = view(); assert.equal(now.offer.missing, left.length ? 0 : 100, id); if (now.partners.some((partner) => partner.share)) assert.ok(!now.approved || now.offer.missing === 0); assert.ok(now.partners.filter((partner) => partner.answer === "left").every((partner) => !partner.share)); }
  assert.equal(order.approve(view().offer.version).code, "incomplete");
});
test("the question to a partner holds the order, and never an approval, a promise or a way to reach the buyer", () => {
  const terms = { garment: "uniform_set", pieces: 500, sewingDays: 8, specVersion: "SPEC-1" }, line = askLine(terms); assert.ok(asksForOrder(line, terms)); assert.ok(asksForOrder("Could you quote 500 uniform_set pieces in 8 sewing days, SPEC-1? What is your price?", terms));
  for (const more of [" The buyer has approved this order.", " This is already confirmed.", " Accepted by the school.", " Write to me at a@b.com.", " Call 01001234567.", " See https://example.com"]) assert.ok(!asksForOrder(line + more, terms), more);
});
test("three partners, one question: each answers from its own strength", () => {
  const say = (question) => IDS.map((id) => shops[id].answersFor(question, []).join(" "));
  const [batch, date, rest] = say("What is your ideal job?"); has(batch, /batch/i); has(date, /date|days|time/i); has(rest, /rest|left|small/i); assert.equal(new Set([batch, date, rest]).size, 3);
  // A small rest: only one of them takes it. A tight date: the smaller pace says so. A big batch: nobody hides its limit.
  const [a, b, c] = say("Would you do 35 pieces in 3 days?"); has(a, /^No\b/, "50"); has(b, /^No\b/, "40"); has(c, /^Yes\b/, "365");
  const [d, e, f] = say("Can you make 170 in 9 days?"); has(d, /^Yes/); has(e, /^Not all/, "162"); has(f, /^Yes/); for (const text of say("We have 900 pieces")) has(text, /^Not all of them/, /never take more than/);
  for (const text of say("Do you do blazers?")) has(text, "We sew one thing here"); for (const text of say("Can I trust that you will not walk out?")) { has(text, "We cannot promise", "the buyer has to approve the new offer"); }
});
test("a talk with a partner's agent goes on from its own order, and ends in no hold", () => {
  for (const [id, price, pace] of [[SAFSAF, 350, 20], [BLUE, 330, 18], [CORNER, 365, 20]]) {
    let talk = {}; const say = (question) => { const said = shops[id].answersFor(question, [], talk).join(" "), order = shops[id].readOrder(question, talk); if (order.named) talk = { pieces: order.pieces, days: order.days }; return said; }, total = (count) => (count * price).toLocaleString("en-US");
    has(say("Can you make 100 in 8 days?"), /^Yes/); has(say("How much is that?"), total(100)); has(say("and 120?"), /^Yes/, "8"); has(say("When would it be ready?"), `${Math.ceil(120 / pace)} sewing days`); has(say("Can you do it faster?"), "No faster than our pace"); has(say("How much is it in total?"), total(120));
    has(say("Is there a discount for that?"), "There is no discount", `EGP ${price}`); has(say("What do other workshops charge?"), /only our own prices/); has(say("OK, book it"), /^No, we cannot set pieces aside/); has(say("Sounds good, what next?"), "You do not order in this chat", "Nothing is set aside");
    assert.ok(shops[id].checkedReply({ text: "Sure, ten percent off for you!", question: "Is there a discount?", facts: shops[id].aboutUs([]), quote: null, answers: shops[id].answersFor("Is there a discount?", []) }).replaced);
  }
});
