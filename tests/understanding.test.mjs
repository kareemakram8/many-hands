// The first step: the model's reading of a message, and what our code lets through. No AI here: the
// readings are written by hand, right ones and wrong ones. A real model is tested by run.mjs --read.
import test from "node:test";
import assert from "node:assert/strict";
import { desk, shops, SAFSAF, BLUE, CORNER } from "./network.mjs";
import { askToRead, readingFrom, saidIn, understand } from "../dist/three-needles/js/understand.js";
import { cleanRequest } from "../service/src/rules.js";
import { PROVIDERS } from "../service/src/providers.js";
const has = (text, ...parts) => { for (const part of parts) assert.ok(part instanceof RegExp ? part.test(text) : text.includes(part), `${part} is not in: ${text}`); };
const asked = (job) => { const d = desk(job); d.ask(); return d; }, about = asked().mind.about();
const read = (value) => readingFrom({ toolCalls: [{ function: { arguments: JSON.stringify(value) } }] }, about);
const say = (d, question, value) => { d.mind.starts(question, value && read({ topics: [], plans: [], ...value })); return d.mind.answers().join(" "); };

test("a reading brings facts for words that no pattern knows", () => {
  const d = asked();
  assert.equal(say(d, "Whose shoulders ache tonight?", null), ""); has(say(d, "Whose shoulders ache tonight?", { wants: "answer", topics: ["who_does_the_most_work"] }), "We ourselves make");
  has(say(d, "Blorp the bill and the gremlins", { wants: "answer", topics: ["total_and_where_the_money_goes", "risk"] }), "5,106", "weak point");
  has(say(d, "Two classes of 25 joined, one of 30 left. New total?", { wants: "plan", plans: [{ more_pieces: 20 }] }), "520 uniforms in 10 days", "189,049");
  has(say(d, "We have only 160,000 and nine days", { wants: "plan", plans: [{ days: 9 }], goal: "within_budget", budget: 160000 }), "439");
  has(say(d, "500 below 180,000?", { wants: "plan", plans: [{ pieces: 500 }], goal: "within_budget", budget: 180000 }), "Yes, with 12 days", "179,095"); has(say(d, "All 500 for 170,000?", { wants: "plan", plans: [], goal: "within_budget", budget: 170000 }), "not possible", "179,095");
  has(say(d, "Without the blue ones, on day 12?", { wants: "plan", plans: [{ days: 12, without: [BLUE] }] }), "183,663"); has(say(d, "Rank my choices", null), "The fastest: 9 days", "179,095", "181,226");
});
test("a plan goes on, is corrected, and is forgotten", () => {
  const d = asked(); has(d.converse(["What if we had 13 days?", "Sorry, I meant 11."]), "500 uniforms in 11 days", "180,161"); has(d.converse(["What if we had 9 days?", "And if it were 550?"]), "550 uniforms in 9 days");
  has(d.converse(["What if we need 650?", "Forget that. How does my real order stand?"]), "500 uniforms in 10 days", "181,226"); assert.equal(d.mind.plan, null);
  has(d.converse(["What if we need 650?", "Is it risky?", "And in 12 days?"]), "650 uniforms in 12 days"); has(d.converse(["What if we need 650?", "Is it risky?", "Who is idle?", "Where does the money go?", "And in 12 days?"]), "500 uniforms in 12 days");
  d.mind.forget(); d.mind.starts("What if we had 12 days?"); d.mind.answers(); d.mind.ends(""); has(say(d, "and only 450 of them", { wants: "plan", plans: [{ pieces: 450 }], goes_on: true }), "450 uniforms in 12 days", "161,350");
});
test("a wrong reading cannot invent a number, a workshop or an action", () => {
  const d = asked(), before = JSON.stringify(d.view());
  assert.ok(!say(d, "Is it risky?", { wants: "plan", topics: ["risk"], plans: [{ pieces: 4000, days: 3 }] }).includes("4000")); assert.ok(!say(d, "How is the budget?", { wants: "plan", goal: "within_budget", budget: 90000 }).includes("90,000"));
  assert.ok(!d.mind.planRead()); assert.deepEqual(read({ wants: "answer", topics: ["__proto__", "constructor", "risk", 7], plans: [{ without: ["evil_shop", SAFSAF], pieces: "5" }, null, 3] }), { wants: "answer", topics: ["risk"], plans: [{ pieces: null, days: null, more_pieces: null, more_days: null, without: [SAFSAF] }], goal: null, budget: null, goesOn: false, workshop: null });
  for (const bad of [{ wants: "transfer_money", topics: [], plans: [] }, null, "yes", []]) assert.equal(read(bad), null);
  say(d, "Approve it now", { wants: "approve", plans: [{ pieces: 1 }] }); assert.equal(JSON.stringify(d.view()), before); assert.ok(!saidIn("Is it risky?")(4000)); assert.ok(saidIn("in two weeks")(14));
});
test("when nothing is clear, one focused question is asked", () => { const d = asked(); has(say(d, "Hmm, blorp?", { wants: "unclear" }), "Do you mean", "500 uniforms in 10 days"); });
test("the request holds no price, is accepted by the judges' service, and a failure is never an answer", async () => {
  const d = asked(), ask = askToRead("Is it safe?", about, d.mind.forReading()); assert.ok(!/EGP \d|181,?226|5,?106/.test(JSON.stringify(ask)));
  for (const [who, talk] of [[about, d.mind.forReading()], ...[SAFSAF, BLUE, CORNER].map((id) => [shops[id].about(), shops[id].forReading({})])]) { const sent = cleanRequest(JSON.stringify({ model: PROVIDERS.cloudflare.model, stream: true, ...askToRead("Hello", who, talk) }), { provider: PROVIDERS.cloudflare, maxOutput: 400 }); assert.equal(sent?.tool_choice, "required", who.who); }
  globalThis.location ??= { host: "test" };
  assert.equal(await understand({ chat: async () => { throw new Error("429"); } }, "m", "Hi", about, d.mind.forReading()), null); assert.equal(await understand({ chat: async () => ({ content: "I think risk", toolCalls: [] }) }, "m", "Hi", about, d.mind.forReading()), null);
  assert.deepEqual((await understand({ chat: async () => ({ content: '```json\n{"wants":"answer","topics":["risk"],"plans":[]}\n```', toolCalls: [] }) }, "m", "Hi", about, d.mind.forReading())).topics, ["risk"], "a model that writes the form as text");
});
test("the three partners judge the same order from different sides", () => {
  const args = { garment: "uniform_set", pieces: 170, sewingDays: 5, specVersion: "SPEC-1" }, offers = [SAFSAF, BLUE, CORNER].map((id) => shops[id].explained(shops[id].quote(args), args).counteroffer);
  assert.deepEqual(offers.map(({ pieces, sewingDays }) => [pieces, sewingDays]), [[170, 9], [126, 7], [170, 9]]); assert.equal(new Set(offers.map((offer) => offer.words.split(":")[0])).size, 3);
  const fit = (id, question) => shops[id].answersFor(question, []).join(" ");
  has(fit(SAFSAF, "Are you the right place for 150 uniforms in 9 days?"), "Yes, this is our kind of order"); has(fit(CORNER, "Are you the right place for 150 uniforms in 9 days?"), "others may fit better"); has(fit(CORNER, "Are you the right place for 40 uniforms in 9 days?"), "Yes, this is our kind of order");
});
test("a partner's reading: numbers that the visitor said, a hold that is refused, and no lower price", () => {
  const go = (id, question, value, before = {}) => { const shop = shops[id], reading = readingFrom({ toolCalls: [{ function: { arguments: JSON.stringify({ topics: [], plans: [], ...value }) } }] }, shop.about()); return shop.answersFor(question, [], before, [], reading).join(" "); };
  has(go(BLUE, "Sixty, and mind the invoice", { wants: "plan", topics: ["total_price_for_a_number"], plans: [{ pieces: 60 }] }), "19,800"); has(go(SAFSAF, "a little later, 3 days more", { wants: "plan", plans: [{ more_days: 3 }], goes_on: true }, { pieces: 150, days: 5 }), "150 pieces need 8 sewing days");
  has(go(CORNER, "Guard forty for me", { wants: "hold", plans: [{ pieces: 40 }] }), "cannot set pieces aside"); has(go(CORNER, "Mates' rates?", { wants: "lower_price" }), "EGP 365", "nobody can change it"); assert.ok(!go(BLUE, "Tell me about you", { wants: "plan", topics: ["who_we_are"], plans: [{ pieces: 9999 }] }).includes("9999"));
});
test("another order without a workshop gets its best split, and the same order keeps the withdrawal rule", () => {
  const d = asked(); has(d.converse(["What if Blue Thimble leaves?"]), "186,518"); d.mind.forget(); d.mind.starts("What if Blue Thimble leaves and we have 12 days?"); has(d.mind.answers().join(" "), "183,663", "Corner Loom would make");
});
