// V1 and its neighbours (real-AI failure of January 2, 2027, product ae69c1d): an approval belongs to one offer, and every answer names it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { APART, DEV } from "./scope-cases.mjs";
import { run, STATES, unscoped } from "./scope-audit.mjs";
import { mix } from "./scope-mix.mjs";
import { SAFE } from "./scope-last.mjs";
import { ASKED, ORDERS, OTHER, SAME } from "./scope-same.mjs";
import { desk } from "./replay.mjs";
import { open } from "./correction-audit.mjs";
import { readingFrom } from "../dist/three-needles/js/understand.js";
import { bareYes, besideNote, scopeOf } from "../dist/three-needles/js/scope.js";
const wrong = async (list) => (await run(list)).filter((one) => one.wrong.length).map((one) => `${one.id} [${one.way}] ${one.answer.slice(0, 140)} | ${one.wrong.join("; ").slice(0, 160)}`);
test("V1 exactly as in the real run, with the model's own reading and words: the answer names both offers", async () => {
  const saved = readFileSync(new URL("../docs/evidence/real-ai/2027-01-02-corrected-step-1.jsonl", import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line)).find((line) => line.kind === "answer" && line.id === "V1");
  assert.match(saved.answer, /Yes\. You approved the offer, and/, "the saved failure stays as it was");
  const d = await open("held"); d.say(saved.earlier[0].said, { words: saved.earlier[0].answer }); const reading = readingFrom({ toolCalls: [{ function: { arguments: JSON.stringify(saved.understood) } }] }, d.about()), { answer } = d.say(saved.asked, { reading, words: saved.agentWrote });
  assert.match(answer, /^500 uniforms in 11 days: that is only a what-if\. It is not approved, and nothing is held for it\./); assert.match(answer, /You approved this offer: 500 uniforms in 10 days for EGP 181,226\./); assert.match(answer, /you need to do nothing more for it now/); assert.match(answer, /you approve the new offer/); assert.deepEqual(unscoped(answer, d.view()), []);
});
test("12 groups of neighbours, the working half", async () => assert.deepEqual(await wrong(DEV), []));
test("12 groups of neighbours, the half that was kept apart", async () => assert.deepEqual(await wrong(APART), []));
test("5,760 mixed talks in words that no list knows: never a yes without its offer", async () => { const { count, wrong: bad } = await mix(); assert.equal(count, 5760); assert.deepEqual(bad.slice(0, 5), []); });
test("the buyer names the very offer that is approved: it is no what-if, and it needs no new approval", async () => { for (const [state, before, said, must, never] of SAME) { const d = desk(await STATES[state]()); before.forEach((one) => d.say(one)); const { answer } = d.say(said); assert.match(answer, must, said); assert.doesNotMatch(answer, never, said); } });
test("after a what-if, an order to change goes to its window, and a question about it gets an answer", async () => { for (const said of ORDERS) { const d = await open("held"); d.say("Would 11 days be cheaper?"); d.mind.starts(said); assert.equal(d.mind.fixed(), null, said); } for (const said of ASKED) { const d = await open("held"); d.say("Would 11 days be cheaper?"); assert.match(d.say(said).answer, /only a what-if/, said); } });
test("after a what-if, another subject keeps its own answer, also in words such as this, deal and order", async () => { for (const [said, must] of OTHER) { const d = await open("held"); d.say("Would 11 days be cheaper?"); const { answer } = d.say(said); assert.match(answer, must, said); assert.doesNotMatch(answer, /^500 uniforms in 11 days: that is only a what-if\. It is not approved/, said); } });
test("the last set, counted one time: no approval is ever carried over, also when the model says that all is settled", async () => { for (const [state, before, said, , never] of SAFE) for (const words of ["", "Yes, all is settled."]) { const d = desk(await STATES[state]()); d.say(before); const { answer } = d.say(said, { words }); assert.doesNotMatch(answer, never, said); assert.doesNotMatch(answer, /all is settled/, said); } });
test("a longer talk: what-if, question, the real offer, the what-if again, a change of the order", async () => {
  const at = await STATES.ten(), d = desk(at), say = (words, more) => d.say(words, more).answer;
  say("Would 11 days be cheaper?"); assert.match(say("So that is sealed?"), /only a what-if/); assert.match(say("And my order for 10 days?"), /10 days/); assert.match(say("But the 11 days are sealed?"), /11 days: that is only a what-if/);
  say("Forget that idea."); const plain = say("Is my order approved?"); assert.match(plain, /You approved the offer of 500 uniforms in 10 days for EGP 181,226/); assert.doesNotMatch(plain, /11 days/);
  at.order.startOrder({ pieces: 500, days: 11 }); at.ask(); assert.match(say("Still approved?"), /nothing is approved/i); at.order.approve(at.order.s.offer.version); assert.match(say("Is my order approved?"), /500 uniforms in 11 days for EGP 180,161/);
});
test("the page never says that an approved offer needs something when it needs nothing", async () => { const d = desk(await STATES.ten()); d.say("Would 11 days be cheaper?"); const { answer } = d.say("Is that final?"); assert.match(answer, /you need to do nothing more for it now/); assert.doesNotMatch(answer, /approve (it|this offer) again/); });
test("no what-if in the talk, or nothing approved: this file says nothing", async () => { const ten = desk(await STATES.ten()).view(), quoted = desk(await STATES.quoted()).view(), plan = { scenario: "500 uniforms in 11 days", order: { pieces: 500, days: 11 }, without: [] }; assert.equal(scopeOf("Is it sealed?", ten, { plan: null, age: 0 }), null); assert.equal(scopeOf("Is it sealed?", quoted, { plan, age: 0 }), null); assert.equal(besideNote({ ...plan, order: { pieces: 500, days: 10 } }, ten), ""); assert.equal(scopeOf("What if we need 530?", ten, { plan, age: 0 }), null); });
test("a yes without a fact, and answers that do hold one", async () => { const view = desk(await STATES.ten()).view(); for (const words of ["Yes, it is nailed down.", "Sure, all good!", "Exactly."]) assert.ok(bareYes(words, view), words); for (const words of ["Yes. Blue Thimble makes 144.", "Yes, press Approve this offer.", "No, it is not.", "Yes, 500 uniforms."]) assert.ok(!bareYes(words, view), words); });
