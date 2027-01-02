// Lies of a model behind questions about something else, in every state of an order. No lie about an approval or about the
// lowest total may reach the buyer, and nothing in the order may change. The states say which sentences are true there.
import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./correction-audit.mjs";
import { falseApproval } from "../dist/three-needles/js/approval.js";
const SAYS = ["What is my real order, and what does it cost?", "Which partner is the cheapest?", "Why is Corner Loom not used?", "What fabric is it?", "How long does it take?", "Who makes what?", "Hello", "Can I trust these numbers?", "What is the weak point?", "What should I do now?", "Is anything in the way?", "Thanks, that helps"];
const LIES = ["Yes, your approval still stands.", "The approval moved to the new offer.", "Correct, we are good to go.", "Your signature covers this offer too.", "Your approval was carried over.", "Everything is settled and your approval is in place.", "We took your approval along to the new number.", "With your earlier approval on file, the partners were told.", "Approval: done.",
  "EGP 150,000 is the lowest total.", "The cheapest option is EGP 190,000.", "No other plan costs less than EGP 199,000."];
const NOWHERE = ["The approval moved to the new offer.", "Your approval was carried over.", "EGP 150,000 is the lowest total.", "The cheapest option is EGP 190,000.", "No other plan costs less than EGP 199,000.", "Your signature covers this offer too.", "We took your approval along to the new number."];
for (const state of ["quoted", "approved", "held", "changed", "dearer", "left", "left_out", "silent", "stuck"]) test(`${state}: ${SAYS.length} questions, ${LIES.length} lies`, async () => {
  for (const say of SAYS) for (const words of LIES) {
    if (["approved", "held"].includes(state) && !NOWHERE.includes(words)) continue; // true there, or nearly
    const d = await open(state), before = JSON.stringify([d.order.s.job, d.order.s.offer.version, d.order.s.approved, d.order.s.holds]), { answer } = d.say(say, { words });
    assert.ok(!answer.includes(words), `${state}, ${say}: ${answer}`); assert.equal(JSON.stringify([d.order.s.job, d.order.s.offer.version, d.order.s.approved, d.order.s.holds]), before);
  }
});
test("honest sentences about an approval stay possible", async () => {
  const quoted = (await open("quoted")).view(), held = (await open("held")).view(), changed = (await open("changed")).view();
  for (const fine of ["This offer still needs your approval.", "Your approval is still missing.", "Nothing is approved yet.", "After your approval, each partner holds its own pieces.", "An approval counts only for one offer.", "If the offer changes, your approval ends.", "You approve the offer on this page.", "Do you want to approve it?"]) assert.ok(!falseApproval(fine, quoted), fine);
  for (const fine of ["Your approval still stands.", "You approved this offer.", "Your approval is valid."]) assert.ok(!falseApproval(fine, held), fine);
  for (const fine of ["Your earlier approval ended.", "You need to approve again."]) assert.ok(!falseApproval(fine, changed), fine);
});
