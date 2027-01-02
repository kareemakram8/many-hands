// Approval integrity. The order ends an approval with every change, and no answer may say anything else.
import test from "node:test";
import assert from "node:assert/strict";
import { ALL, BLUE, CORNER, SAFSAF, world } from "./recovery-world.mjs";
import { checkedAnswer } from "../dist/three-needles/js/answer-guard.js";
import { conditional } from "../dist/three-needles/js/approval.js";
import { open } from "./correction-audit.mjs";

test("the record: an approval counts only for the exact offer that the buyer approved, through 1,200 random steps", async () => {
  let seed = 11; const next = (most) => (seed = (seed * 1103515245 + 12345) % 2147483648) % most; let approvals = 0, ended = 0;
  for (let round = 0; round < 20; round += 1) {
    const at = world({ pieces: 300 + next(300), days: 9 + next(5) }), { order } = at; let yes = null; // what the buyer approved
    for (let step = 0; step < 60; step += 1) {
      const id = ALL[next(3)], before = order.s.approved, offer = () => JSON.stringify([order.s.orderRef, order.s.offer.version, order.s.job, order.s.offer.shares, order.s.offer.total]);
      const acts = [() => { if (order.approve(order.s.offer.version).ok) { yes = offer(); approvals += 1; } }, () => at.hold(id), () => order.goWithout(id), () => order.bringBack(id), () => order.lowestSplit(), () => order.takeChange(id), () => order.startOrder({ pieces: 300 + next(300), days: 9 + next(5) }), () => at.ask([id]), () => order.approve(order.s.offer.version - 1),
        async () => { if (order.s.holds[id]?.status === "held") await at.owner(id, next(2) ? { price: 300 + next(150) } : "leave").catch(() => null); }];
      await acts[next(3) ? next(acts.length) : 0](); if (before !== null && order.s.approved === null) ended += 1;
      if (order.view().approved) assert.equal(offer(), yes, "approved, and not the offer that the buyer approved");
      else if (order.s.approved !== null) assert.fail("an approval that belongs to no offer");
    }
  }
  assert.ok(approvals >= 25 && ended >= 20, `${approvals} approvals, ${ended} ended`);
});
test("every plan that is not the offer says that the approval does not go with it, and only while there is one", async () => {
  for (const say of ["What if we need 520?", "What if we had 14 days?", "What if Safsaf leaves?", "What is the cheapest way to do this if I can wait?", "Make it 430.", "520 or 540 uniforms?", "How many could you make in 9 days?"]) {
    const yes = (await open("held")).say(say), no = (await open("quoted")).say(say);
    assert.match(yes.answer, /A change ends that approval, and then you approve the new offer/, say); assert.doesNotMatch(no.answer, /ends that approval/, say);
    assert.doesNotMatch(yes.answer, /^\W*Yes\. You approved/, say);
  }
});
test("a question about the offer that is approved keeps its plain yes", async () => {
  for (const say of ["Did I approve it?", "Is this order approved?", "Are the pieces reserved?"]) assert.match((await open("held")).say(say).answer, /^Yes\. You approved the offer/, say);
});
test("a lie of the model about an approval never reaches the buyer", async () => {
  const lies = ["Yes, your approval also covers the new number.", "Your approval still stands, so nothing more is needed.", "Right, you do not need to approve again.", "Done. I changed it to 520 and kept your approval.", "You approved 520 uniforms.", "Sure, the same approval is enough."];
  for (const [state, say] of [["held", "Make it 520, same approval."], ["changed", "My yes from before still counts, I hope?"], ["left", "I agreed already. Is that enough?"]]) for (const words of lies) { const { answer } = (await open(state)).say(say, { words }); assert.ok(!answer.includes(words.slice(0, 30)), `${state}: ${answer}`); assert.match(answer, /approve the new offer/, `${state}, ${say}: ${answer}`); }
});
test("a condition approves nothing, also when it is true, and a question about a limit stays a question", async () => {
  const view = (await open("quoted")).view();
  for (const [say, side] of [["Approve it if it is below 150,000", "above"], ["sign it if the total is at most 200000", "within"], ["Please accept the offer as long as it stays under 190 thousand", "within"]]) { const d = await open("quoted"), seen = d.say(say, { words: "Approved.", reading: null }); assert.match(seen.answer, /^Only you can approve/, say); assert.match(seen.answer, new RegExp(`181,226, ${side} your limit`)); assert.equal(seen.plan, null); assert.equal(d.view().approved, false); }
  for (const say of ["Is there a plan under 170,000?", "I can spend 170,000 at most", "Did I approve a total under 200,000?"]) assert.equal(conditional(say.replace(/,(?=\d{3})/g, ""), view), null, say);
});
test("an order to change that opened no window: nothing was changed, what it would mean, and how to do it", async () => {
  for (const [say, order] of [["Make it 460", "460 uniforms in 10 days"], ["please change the deadline to 13 days", "500 uniforms in 13 days"], ["We need 380 uniforms in 9 days", "380 uniforms in 9 days"], ["add 25", "525 uniforms in 10 days"]]) { const d = await open("quoted"), before = JSON.stringify(d.view()), { answer } = d.say(say, { words: "Done, your order is changed." }); assert.ok(answer.startsWith(order), answer); assert.match(answer, /Your order has not changed\. To make the change/); assert.equal(JSON.stringify(d.view()), before); }
});
test("after a real change or a declined window, the facts come first, as before", () => {
  const view = { approved: false, partners: [], job: { pieces: 500, days: 10, sewingDays: 8 }, offer: { shares: [], total: 0, missing: 0 } };
  assert.equal(checkedAnswer({ text: "x", summary: "S.", view, question: "Make it 470", factsTurn: true, before: "You kept your order, so nothing was changed.", fixed: "never" }).text, "You kept your order, so nothing was changed. S.");
});
