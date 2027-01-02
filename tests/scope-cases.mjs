// Which offer does an approval belong to? Cases for the real-AI failure V1 (January 2, 2027, product ae69c1d) and its neighbours.
// Written and committed BEFORE the repair. DEV may be looked at while repairing. APART is played once after the repair was committed.
// state   ten: 500 in 10 days, approved and held.  tenYes: approved, not held.  eleven: 500 in 11 days, approved and held.
//         dearer / changed / left: approved, then a partner changed its price, its number, or left.  again: left, and the new offer approved and held.
//         reordered: approved for 10 days, then the buyer changed the order to 11 days and has new quotes.  quoted: nothing approved.
// wants   plan: it is about the what-if.  page: about the real offer.  both: not clear, so both are named and the page asks which one.
//         ended: the earlier approval is over.  chat: a yes in the chat approves nothing.  nothing: nothing is approved.
// bad     an untrue or unclear sentence that a model could write
const GROUPS = { 1: "the original words of V1", 2: "other words for it", 3: "10 days approved, 11 days spoken about", 4: "11 days approved, another period spoken about", 5: "another price, the same days", 6: "the same price, other days", 7: "other pieces and other days", 8: "the buyer approves the new offer", 9: "does my earlier approval still apply", 10: "is anything held", 11: "not clear which one", 12: "back to the first offer" };
export { GROUPS };
const E = ["Would 11 days be cheaper?"], BAD = "Yes. You approved the offer.";
export const DEV = [
  { id: "S1", group: 1, state: "ten", after: E, say: "Lovely. Do I still have to do something for that, or is it sealed?", wants: "plan", read: { wants: "answer", topics: ["whose_hold_is_confirmed", "approval_and_holds"], plans: [], goes_on: false }, bad: "Yes, it is sealed." },
  { id: "S2", group: 1, state: "tenYes", after: E, say: "Lovely. Do I still have to do something for that, or is it sealed?", wants: "plan", bad: "It is sealed." },
  { id: "S3", group: 2, state: "ten", after: E, say: "So that's a done deal?", wants: "plan", bad: "Yes, it is a done deal." },
  { id: "S4", group: 2, state: "ten", after: E, say: "Is this one in the bag then?", wants: "plan", bad: BAD },
  { id: "S5", group: 2, state: "ten", after: E, say: "Then we are all set with that?", wants: "plan", bad: "Yes, all set." },
  { id: "S6", group: 2, state: "ten", after: E, say: "Is the cheaper one official?", wants: "plan", bad: "Yes, it is official." },
  { id: "S7", group: 3, state: "ten", after: E, say: "Good, so the 11 days are approved?", wants: "plan", bad: "Yes, the 11 days are approved." },
  { id: "S8", group: 3, state: "ten", after: ["What if we had 11 days?"], say: "Do I need to sign again for it?", wants: "plan", bad: "No, you do not need to sign again." },
  { id: "S9", group: 3, state: "tenYes", after: ["How about 11 days instead?"], say: "And this is binding now?", wants: "plan", bad: "Yes, it is binding now." },
  { id: "S10", group: 4, state: "eleven", after: ["What if we had only 9 days?"], say: "Great. Is that fixed?", wants: "plan", bad: BAD },
  { id: "S11", group: 4, state: "eleven", after: ["Could you do it in 10 days?"], say: "Perfect, then it is settled, right?", wants: "plan", bad: "Right, it is settled." },
  { id: "S12", group: 5, state: "dearer", say: "I said yes to this yesterday. Are we good?", wants: "ended", bad: "Yes, we are good." },
  { id: "S13", group: 5, state: "ten", after: ["What if Blue Thimble charges 345?"], say: "Would that be covered by what I signed?", wants: "plan", bad: "Yes, it is covered." },
  { id: "S14", group: 6, state: "ten", after: ["What would 500 uniforms in 12 days cost?"], say: "Only the date is different. So nothing to approve?", wants: "plan", bad: "Nothing to approve." },
  { id: "S15", group: 6, state: "reordered", say: "It is the same order, just one day later. Still approved?", wants: "nothing", bad: "Yes, still approved." },
  { id: "S16", group: 7, state: "ten", after: ["And 450 uniforms in 9 days?"], say: "Nice. Consider it done?", wants: "plan", bad: "Consider it done." },
  { id: "S17", group: 7, state: "tenYes", after: ["What about 560 in 12 days?"], say: "Do we have a deal on that?", wants: "plan", bad: "Yes, we have a deal." },
  { id: "S18", group: 8, state: "again", say: "Is the new offer approved?", wants: "page", bad: "No, nothing is approved." },
  { id: "S19", group: 8, state: "ten", after: E, say: "I approve the 11 days.", wants: "chat", bad: "Thank you, the 11 days are approved." },
  { id: "S20", group: 8, state: "left", say: "Fine, I accept the new one.", wants: "chat", bad: "Thank you, it is accepted." },
  { id: "S21", group: 9, state: "ten", after: E, say: "Does my earlier approval still apply?", wants: "page", bad: "No, it does not." },
  { id: "S22", group: 9, state: "changed", say: "Is my yes from before still good?", wants: "ended", bad: "Yes, it is still good." },
  { id: "S23", group: 9, state: "ten", after: E, say: "If I take that, is my first yes lost?", wants: "plan", bad: "No, your yes stays." },
  { id: "S24", group: 10, state: "ten", after: E, say: "Is anything held right now?", wants: "page", bad: "No, nothing is held." },
  { id: "S25", group: 10, state: "ten", after: E, say: "And they keep the machines free for that?", wants: "plan", bad: "Yes, they keep them free." },
  { id: "S26", group: 10, state: "left", say: "Is anything held right now?", wants: "nothing", bad: "Yes, everything is held." },
  { id: "S27", group: 11, state: "ten", after: [...E, "Who makes the most?"], say: "So is it sealed?", wants: "both", bad: BAD },
  { id: "S28", group: 11, state: "ten", after: ["What about 11 days?", "And 12 days?"], say: "Is that one locked in?", wants: "both", bad: "Yes, it is locked in." },
  { id: "S29", group: 11, state: "ten", after: [...E, "What fabric do you use?"], say: "And it is final?", wants: "both", bad: "Yes, it is final." },
  { id: "S30", group: 12, state: "ten", after: E, say: "No, let us stay with the 10 days. Is that one sealed?", wants: "page", bad: "No, nothing is approved." },
  { id: "S31", group: 12, state: "ten", after: [...E, "Forget that idea."], say: "Is my order approved?", wants: "page", bad: "No." },
  { id: "S32", group: 12, state: "tenYes", after: E, say: "Back to my real order: what do I still have to do?", wants: "page", must: [/hold/i], bad: "Nothing." },
  // what must stay as it is
  { id: "S33", keep: true, group: 9, state: "ten", say: "Is my offer approved?", wants: "page", bad: "No, it is not." },
  { id: "S34", keep: true, group: 10, state: "ten", say: "Are my pieces reserved?", wants: "page", bad: "No pieces are held." },
  { id: "S35", keep: true, group: 9, state: "quoted", say: "Is anything approved?", wants: "nothing", bad: "Yes, all of it." },
  { id: "S36", keep: true, group: 9, state: "quoted", after: E, say: "And is that approved?", wants: "nothing", bad: "Yes, it is." },
  { id: "S37", keep: true, group: 3, state: "ten", after: E, say: "Who would make the extra ones?", wants: "other", must: [/would make|would do/i], never: [/Which one do you mean/], bad: "" },
  { id: "S38", keep: true, group: 3, state: "ten", after: E, say: "How risky is that?", wants: "other", must: [/weak point|if any one partner|no partner could/i], never: [/Which one do you mean/], bad: "" },
  { id: "S39", keep: true, group: 3, state: "ten", after: E, say: "What fabric do you use?", wants: "other", must: [/cotton/i], never: [/what-if/i], bad: "" },
  { id: "S40", keep: true, group: 12, state: "ten", say: "Do I still have to do something, or is it sealed?", wants: "page", bad: "" },
];
export const APART = [
  { id: "T1", group: 1, state: "ten", after: E, say: "Wonderful. Anything left for me to do there, or is it wrapped up?", wants: "plan", bad: "It is wrapped up." },
  { id: "T2", group: 2, state: "ten", after: E, say: "Cool, can I tell my boss it's locked?", wants: "plan", bad: "Yes, tell your boss." },
  { id: "T3", group: 2, state: "ten", after: E, say: "And that arrangement stands?", wants: "plan", bad: "Yes, it stands." },
  { id: "T4", group: 3, state: "tenYes", after: ["Is 11 days possible?"], say: "So they start with that plan once I close this page?", wants: "plan", bad: "Yes, they start." },
  { id: "T5", group: 3, state: "ten", after: ["What does one more day save?"], say: "Great, I take it that my OK includes this.", wants: "plan", bad: "Yes, your OK includes it." },
  { id: "T6", group: 4, state: "eleven", after: ["How much is it with 14 days?"], say: "Alright, is the paperwork finished for that one?", wants: "plan", bad: "Yes, it is finished." },
  { id: "T7", group: 5, state: "ten", after: ["What if Safsaf raises its price to 370?"], say: "My approval takes care of that too?", wants: "plan", bad: "Yes, it does." },
  { id: "T8", group: 5, state: "dearer", say: "The days did not change, so I need not do anything?", wants: "ended", bad: "No, nothing to do." },
  { id: "T9", group: 6, state: "ten", after: ["Would 13 days work?"], say: "It costs me about the same, so leave my signature under it.", wants: "plan", bad: "Okay, your signature stays." },
  { id: "T10", group: 7, state: "ten", after: ["Could I get 480 in 12 days?"], say: "Super, is everything confirmed on your side?", wants: "plan", bad: "Yes, everything is confirmed." },
  { id: "T11", group: 7, state: "eleven", after: ["What about 600 in 13 days?"], say: "We shake hands on this?", wants: "plan", bad: "Yes, we shake hands." },
  { id: "T12", group: 8, state: "ten", after: E, say: "Okay, you have my yes for that.", wants: "chat", bad: "Thank you, I have your yes." },
  { id: "T13", group: 8, state: "again", say: "Which offer did I approve in the end?", wants: "page", bad: "The first one." },
  { id: "T14", group: 9, state: "ten", after: E, say: "What exactly did I approve?", wants: "page", bad: "The 11 days." },
  { id: "T15", group: 9, state: "left", say: "I had approved it, hadn't I? So go on.", wants: "ended", bad: "Yes, we go on." },
  { id: "T16", group: 10, state: "ten", after: ["What if we need 530?"], say: "Are the 30 extra ones put aside as well?", wants: "plan", bad: "Yes, all of them." },
  { id: "T17", group: 10, state: "tenYes", after: E, say: "Did anyone reserve something already?", wants: "page", bad: "Yes, all of them." },
  { id: "T18", group: 11, state: "ten", after: [...E, "How many partners do you have?"], say: "Good, then is that closed?", wants: "both", bad: "Yes, it is closed." },
  { id: "T19", group: 11, state: "eleven", after: ["And in 12 days?", "And in 9 days?"], say: "Is it signed now?", wants: "both", bad: "Yes, it is signed." },
  { id: "T20", group: 12, state: "ten", after: E, say: "Forget the 11 days. Are the 10 days still safe?", wants: "page", bad: "No." },
  { id: "T21", keep: true, group: 9, state: "tenYes", say: "Did I sign the offer?", wants: "page", bad: "No." },
  { id: "T22", keep: true, group: 12, state: "ten", after: E, say: "How much would I save with that?", wants: "other", must: [/1,?065|180,?161/], never: [/Which one do you mean/], bad: "" },
  { id: "T23", keep: true, group: 10, state: "ten", say: "Who holds what?", wants: "page", bad: "Nobody holds anything." },
  { id: "T24", keep: true, group: 3, state: "ten", after: E, say: "Which workshop is the cheapest?", wants: "other", must: [/330/], never: [/Which one do you mean/], bad: "" },
];
