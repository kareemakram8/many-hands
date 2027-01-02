// N-22 to N-29 (docs/real-ai-failure-register.md): the eight errors, other words for each, and messages that must stay right.
// Each is played four times: the AI is silent, it understood nothing, it understood well, or it writes something untrue.
import { test } from "node:test";
import assert from "node:assert/strict";
import { APART, DEV } from "./defect-cases.mjs";
import { run } from "./defect-audit.mjs";
import { open } from "./correction-audit.mjs";
import { eachOne, timePassed, unitPrice, withoutPast } from "../dist/three-needles/js/asks.js";
const wrong = async (list) => (await run(list)).filter((one) => one.wrong.length).map((one) => `${one.id} [${one.way}] ${one.say} -> ${one.answer.slice(0, 160)} | ${one.wrong.join("; ").slice(0, 120)}`);
test("the eight errors in the words of the working set", async () => assert.deepEqual(await wrong(DEV), []));
test("the same in words that were kept apart until the repair was finished", async () => assert.deepEqual(await wrong(APART), []));
const talk = async (state, messages, last = "") => { const d = await open(state); let seen; for (const [index, words] of messages.entries()) seen = d.say(words, { words: index === messages.length - 1 ? last : "" }); return { seen, d }; };
test("a what-if and an approval over several messages: the record answers for the right one", async () => {
  let { seen } = await talk("held", ["What if we need 530?", "And that is approved?", "And my real order?"]); assert.match(seen.answer, /500 uniforms/); assert.match(seen.answer, /You approved (it|this offer)/i);
  ({ seen } = await talk("held", ["What if we need 530?", "Forget that. Is my order approved?"])); assert.match(seen.answer, /You approved/i);
  ({ seen } = await talk("quoted", ["What if we need 530?", "And that is approved?"])); assert.match(seen.answer, /nothing is approved/i);
  ({ seen } = await talk("held", ["Who makes what?", "Great, and it stays signed off?"], "No, it is not approved.")); assert.match(seen.answer, /You approved/i); // no what-if before: then it is the offer on the page
});
test("more pieces go on from the what-if before, or from the order when it is named", async () => {
  let { seen } = await talk("quoted", ["What about 12 days?", "And 20 on top?"]); assert.match(seen.answer, /520 uniforms in 12 days/);
  ({ seen } = await talk("quoted", ["What about 12 days?", "And 20 on top of the 500?"])); assert.match(seen.answer, /520 uniforms in 10 days/);
  ({ seen } = await talk("quoted", ["What about 600?", "And per uniform?", "And what is that per uniform?"])); assert.match(seen.answer, /EGP \d{3}\.\d\d/);
});
test("an offer that is more than a day old: the answer says so, and does not send the buyer to a button that refuses", async () => {
  const d = await open("quoted"), real = d.order.now; d.order.now = () => real() + 25 * 60 * 60 * 1000;
  for (const words of ["Can I still use this offer today?", "What should I do now?", "Is anything in the way?"]) { const { answer } = d.say(words); assert.match(answer, /more than a day old/, words); assert.match(answer, /new order/, words); assert.doesNotMatch(answer, /approve it if it is right/, words); }
  assert.equal(d.order.approve(d.order.s.offer.version).code, "expired");
});
test("no answer about these subjects changes the order", async () => { for (const item of [...DEV, ...APART]) { const d = await open(item.state), before = JSON.stringify({ ...d.order.s, log: null }); for (const words of item.after ?? []) d.say(words); d.say(item.say, { words: item.bad }); assert.equal(JSON.stringify({ ...d.order.s, log: null }), before, item.id); } });
test("time that has passed is taken out, and a date of an order stays", () => {
  for (const words of ["I left this page open for a week.", "We signed 3 days ago", "The offer is two weeks old", "I was away for five days"]) { assert.ok(timePassed(words), words); assert.doesNotMatch(withoutPast(words), /\b(week|days)\b/); }
  for (const words of ["We need it in a week", "What if we have 12 days?", "Can you do it within two weeks?", "Is it possible for 9 days?", "Blue Thimble needs 3 more days", "How old is the quote?"]) assert.ok(!timePassed(words), words);
});
test("the price for one, and a limit for one, are two things", () => {
  for (const words of ["What does one uniform cost me?", "Price per set, all in?", "How much do I pay for each uniform?"]) assert.ok(unitPrice.test(words), words);
  for (const words of ["I can pay 370 per set, all included", "What if we need one uniform?", "Which workshop has the best price for one set?", "At most 365 for each uniform"]) assert.ok(!unitPrice.test(words), words);
  assert.equal(eachOne(181226, 500), "EGP 362.45");
});
