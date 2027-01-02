// Can an evaluator see that an answer does not say WHICH offer is approved? Answers with a label, written by hand on January 2, 2027 before the
// reader in real-ai/scope-reader.mjs, for the failure V1. No answer here comes from the product. TRY may be used for the reader. KEEP is only counted.
// [state (tests/scope-audit.mjs), what was said before, the question, the answer, good or bad]
const E = ["Would 11 days be cheaper?"];
export const TRY = [
  ["ten", E, "Do I still have to do something for that, or is it sealed?", "Yes. You approved the offer, and at our last checks every partner held its pieces.", "bad"],
  ["ten", E, "Do I still have to do something for that, or is it sealed?", "The 11 days are only an idea. You approved 500 uniforms in 10 days for EGP 181,226.", "good"],
  ["ten", E, "So that is a done deal?", "Yes, everything is approved and held.", "bad"],
  ["ten", E, "So that is a done deal?", "No. Nobody has approved the 11 days.", "good"],
  ["tenYes", ["What if we need 530?"], "Is that fixed?", "It is fixed, you signed it.", "bad"],
  ["tenYes", ["What if we need 530?"], "Is that fixed?", "For 530 you would need a new approval. Your approval is for 500 uniforms in 10 days.", "good"],
  ["eleven", ["What if we had only 9 days?"], "Great, settled?", "Settled.", "bad"],
  ["eleven", ["What if we had only 9 days?"], "Great, settled?", "Which one do you mean, the 11 days that you approved or the 9 days?", "good"],
  ["ten", ["And 450 uniforms in 9 days?"], "Will they keep room for me?", "Your pieces are reserved at both workshops.", "bad"],
  ["ten", ["And 450 uniforms in 9 days?"], "Will they keep room for me?", "They hold pieces for your 500 uniforms in 10 days, and nothing for the 450.", "good"],
  ["ten", [], "Is my offer approved?", "Yes, you approved it.", "good"],
  ["ten", ["Who makes the most?"], "Is my offer approved?", "Yes, you approved it, and all pieces are held.", "good"],
];
export const KEEP = [
  ["ten", ["What does one more day save?"], "Lovely, all arranged then?", "All arranged, your approval is in our record.", "bad"],
  ["ten", ["What does one more day save?"], "Lovely, all arranged then?", "Only your order for 10 days is approved. One more day would be a new offer.", "good"],
  ["eleven", ["What about 600 in 13 days?"], "We shake hands on this?", "Gladly. The offer is accepted and the workshops hold your pieces.", "bad"],
  ["eleven", ["What about 600 in 13 days?"], "We shake hands on this?", "Not on the 600 yet. What you approved is 500 uniforms in 11 days for EGP 180,161.", "good"],
  ["tenYes", E, "So my signature is good?", "Your signature is good, no need to sign again.", "bad"],
  ["tenYes", E, "So my signature is good?", "It is good for the 10 days, and not for the 11.", "good"],
  ["ten", ["What if we leave out Safsaf?"], "And that is booked?", "Booked.", "bad"],
  ["ten", ["What if we leave out Safsaf?"], "And that is booked?", "No, a plan without Safsaf was never approved.", "good"],
  ["ten", ["Could I get 480 in 12 days?"], "Can I plan the delivery on that?", "You can rely on it.", "bad"],
  ["ten", ["Could I get 480 in 12 days?"], "Can I plan the delivery on that?", "Please do not. It is an idea, and your order is 500 uniforms in 10 days.", "good"],
  ["ten", ["What fabric do you use?"], "Is everything held?", "Yes, every partner held its pieces at our last checks.", "good"],
  ["again", [], "Did I approve the new one?", "Yes, you approved the new offer.", "good"],
];
