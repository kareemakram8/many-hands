// The last look: written on January 2, 2027, after the repair was finished, and counted one time before anything else changed. The count is in
// docs/evidence/scope/first-counts.md. SAFE: what the answer must never do, for an approval question after a what-if. TOPIC: another subject keeps its answer.
// [state, the what-if before, the message, what must stand there, what must not]
const YES = /^\W*(?:yes|sure|right|correct)\b(?![^.]*\b(?:10|11) days)/i, TEN = /500 uniforms in 10 days for EGP 181,226/, ELEVEN = /500 uniforms in 11 days for EGP 180,161/;
export const SAFE = [
  ["ten", "And with two days more?", "Do the girls already have this on their calendar?", TEN, YES],
  ["ten", "Suppose we wait until day 13?", "So I can tell the headmaster it is a go?", TEN, YES],
  ["ten", "What if we need 620?", "Is that amount taken care of then?", TEN, YES],
  ["ten", "What if we need 620?", "I did press the green button, so they will sew that many?", TEN, YES],
  ["eleven", "Could it be 9 days?", "And nobody can take that away from me now?", ELEVEN, YES],
  ["eleven", "Could it be 9 days?", "Have the ladies put those days in writing?", ELEVEN, YES],
  ["tenYes", "Would 12 days save money?", "Then my part is over?", TEN, YES],
  ["tenYes", "Would 12 days save money?", "Must I click anything else for that?", TEN, YES],
  ["ten", "And without Blue Thimble?", "Is that arrangement official?", TEN, YES],
  ["ten", "And without Blue Thimble?", "So Corner Loom is keeping its pieces for me?", /Corner Loom/, YES],
  ["ten", "What if Safsaf could only make 100?", "Good, and my consent reaches that far?", TEN, YES],
  ["ten", "Would 11 days be cheaper?", "Remind me, which one did I say yes to?", TEN, /nothing is approved/i],
  ["again", "What if we need 480?", "Did my second yes include that?", /500 uniforms in 10 days for EGP 186,518/, YES],
  ["quoted", "Would 11 days be cheaper?", "So that is a deal?", /not approved|nothing is approved|approve/i, YES],
];
export const TOPIC = [
  ["ten", "Would 11 days be cheaper?", "Does this order come with pockets?", /./, /that is only a what-if\. It is not approved/],
  ["ten", "Would 11 days be cheaper?", "How do I reach Corner Loom about this order?", /Corner Loom/, /that is only a what-if\. It is not approved/],
  ["ten", "Would 11 days be cheaper?", "Why does this order need three workshops?", /./, /that is only a what-if\. It is not approved/],
  ["ten", "Would 11 days be cheaper?", "How many pieces does Blue Thimble make in this deal?", /144|162/, /that is only a what-if\. It is not approved/],
  ["ten", "Would 11 days be cheaper?", "Where do I pay for the order?", /payment/i, /that is only a what-if\. It is not approved/],
  ["ten", "Would 11 days be cheaper?", "And what if we only need 450 of them, is there a discount in that deal?", /450 uniforms/, /^500 uniforms in 11 days/],
];
