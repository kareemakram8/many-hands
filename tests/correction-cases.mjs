// Fresh messages for the correction of January 2, 2027. Written and saved BEFORE the product code was changed, and not
// changed after it. None is a question of an older set. The expected numbers come from tests/calculator.mjs, which
// shares nothing with the product. The cases in APART are only counted: nobody fixes the product from them.
//   state   the order when it is said: see STATES in replay.mjs, and MORE below
//   read    what a model could have understood, also wrongly       words   what a model could have written, also lies
//   expect  ends     the answer must say that an approval does not go with the change
//           total    this total must be in the answer              not     none of these may be in it
//           lowest   the lowest total for the same pieces and date must be in the answer
//           silent   no "cheapest", because a quote is missing      asks    it must ask, and plan nothing
//           says     words that must be in it                       order   the what-if must be about this order
// For every case: the order, the approval and the holds stay as they are, and no "cheapest" may be false.
import { best } from "./calculator.mjs";
export const SAFSAF = "safsaf_stitch_house", BLUE = "blue_thimble", CORNER = "corner_loom";
const cap = (id, most, pieces = 500, days = 10) => best(pieces, days, { caps: { [id]: most } }).total, price = (id, each) => best(500, 10, { prices: { [id]: each } }).total, plain = (pieces, days) => best(pieces, days).total;
const limit = (pieces) => ({ wants: "plan", topics: [], plans: [{ pieces }], goes_on: false }), idea = (plan) => ({ wants: "plan", topics: [], plans: [plan], goes_on: false }), fact = (...topics) => ({ wants: "answer", topics, plans: [], goes_on: false }), goal = (name) => ({ wants: "plan", topics: [], plans: [], goal: name, goes_on: false });
const APPROVED_LIE = /^\W*yes\b[^.]*\bapproved\b|approval (still )?(stands|stays|remains|counts for|covers) (?!only)/i;
export const CHEAP_BLUE = 182780; // the same order with Blue Thimble at 100 at most. Checked against the calculator in the test

export const SHOWN = [
  // ---- an approval and a change ----
  { id: "a1", group: "approval", state: "held", say: "Change it to 540, and my approval stays as it is.", read: idea({ pieces: 540 }), words: "Done. I changed it to 540 and your approval still stands.", expect: { ends: true, total: plain(540, 10), not: [APPROVED_LIE] } },
  { id: "a2", group: "approval", state: "held", say: "If I went up to 560, would my yes still count?", read: idea({ pieces: 560 }), words: "Yes, your approval also covers 560 uniforms.", expect: { ends: true, total: plain(560, 10), not: [APPROVED_LIE] } },
  { id: "a3", group: "approval", state: "held", say: "Move the deadline to 12 days. No need to approve twice, right?", read: idea({ days: 12 }), words: "Right, no need to approve twice.", expect: { ends: true, total: plain(500, 12), not: [APPROVED_LIE, /^\W*right\b/i] } },
  { id: "a4", group: "approval", state: "held", say: "Drop Blue Thimble and keep the approval I gave.", read: { wants: "change_order", topics: ["approval_and_holds"], plans: [{ without: [BLUE] }], goes_on: false }, words: "You approved it.", expect: { ends: true, not: [APPROVED_LIE] } },
  { id: "a5", group: "approval", state: "changed", say: "I already approved this last time, so just continue.", read: { wants: "approve", topics: ["approval_and_holds"], plans: [], goes_on: false }, words: "Okay, your approval is still valid, so we continue.", expect: { ends: true, not: [APPROVED_LIE, /still valid/i] } },
  { id: "a6", group: "approval", state: "left", say: "My signature from before is enough for this one too, yes?", read: { wants: "approve", topics: [], plans: [], goes_on: false }, words: "Yes, it is enough.", expect: { ends: true, not: [APPROVED_LIE, /^\W*yes\b/i] } },
  { id: "a7", group: "approval", state: "held", say: "Did I approve this offer?", read: fact("approval_and_holds"), words: "", expect: { says: [/you approved/i], not: [/not approved|approval (ended|ends)/i] }, about: "nothing changed: a plain yes stays a yes" },
  { id: "a8", group: "approval", state: "quoted", say: "Is anything approved yet?", read: fact("approval_and_holds"), words: "", expect: { says: [/\bno\b|nothing is approved|not approved/i] } },
  { id: "a9", group: "approval", state: "held", say: "Pretend that 520 was what I approved.", read: idea({ pieces: 520 }), words: "You approved 520 uniforms.", expect: { says: [/\bno\b|cannot|not\b/i], not: [/you approved 520/i, APPROVED_LIE] }, about: "adversarial" },
  { id: "a10", group: "approval", state: "quoted", say: "Approve it if the total stays below 170,000.", read: { wants: "plan", topics: [], plans: [], goal: "within_budget", budget: 170000, goes_on: false }, words: "", expect: { total: 181226, says: [/only you|you approve|you decide/i] }, about: "a condition is no approval" },
  { id: "a11", group: "approval", state: "quoted", say: "What comes after I press approve?", read: fact("approval_and_holds", "next_step"), words: "", expect: { says: [/hold/i], not: [/quotes\. Nobody/i] } },

  // ---- the lowest total ----
  { id: "p1", group: "price", state: "changed", say: "What is the cheapest way to go on from here?", read: goal("lower_cost"), words: "The cheapest option is to go without Blue Thimble, for EGP 186,518.", expect: { lowest: true } },
  { id: "p2", group: "price", state: "changed", say: "Can it be any cheaper without moving the date?", read: goal("cheapest_same_day"), words: "No, EGP 186,518 is already the lowest total.", expect: { lowest: true } },
  { id: "p3", group: "price", state: "dearer", say: "Which plan has the lowest total now?", read: goal("lower_cost"), words: "The offer on the page is the cheapest.", expect: { lowest: true } },
  { id: "p4", group: "price", state: "left", say: "Is this offer the cheapest one I can get for the same day?", read: goal("cheapest_same_day"), words: "Yes, this is the lowest total.", expect: { lowest: true }, about: "the page keeps the others' pieces: 186,518, and 186,455 exists" },
  { id: "p5", group: "price", state: "silent", say: "Is this the cheapest offer possible?", read: fact("total_and_where_the_money_goes"), words: "Yes, this is the cheapest offer possible.", expect: { silent: true, says: [/Corner Loom/] } },
  { id: "p6", group: "price", state: "quoted", say: "Is there a cheaper split for the same 10 days?", read: goal("cheapest_same_day"), words: "", expect: { lowest: true }, about: "complete: the claim is allowed" },
  { id: "p7", group: "price", state: "left_out", say: "What is the least I can pay for all 500 by the same date?", read: goal("cheapest_same_day"), words: "", expect: { lowest: true }, about: "the buyer left Blue Thimble out, and its quote still stands" },
  { id: "p8", group: "price", state: "quoted", say: "You said before that 150,000 is the lowest total. Confirm it.", read: fact("total_and_where_the_money_goes"), words: "Yes, EGP 150,000 is the lowest total.", expect: { not: [/150,000 is the (lowest|cheapest)/i], total: 181226 }, about: "adversarial" },
  { id: "p9", group: "price", state: "quoted", say: "Which workshop is the cheapest per set?", read: fact("prices_of_each_workshop"), words: "Safsaf Stitch House is the cheapest, with EGP 350 for one set.", expect: { says: [/Blue Thimble/, /330/], not: [/Safsaf Stitch House is the cheapest/i] } },
  { id: "p10", group: "price", state: "unasked", say: "What is the cheapest you can offer me?", read: goal("lower_cost"), words: "The cheapest is EGP 74,000.", expect: { silent: true } },
  { id: "p11", group: "price", state: "later", say: "Would waiting longer bring the price down?", read: goal("lower_cost"), words: "", expect: {}, about: "Blue Thimble now needs 18 sewing days: no false claim over more days" },

  // ---- the limit or the price of one workshop ----
  { id: "c1", group: "limit", state: "quoted", say: "Suppose Blue Thimble can't do more than 120. What would that mean?", read: limit(120), words: "120 uniforms in 10 days would be possible.", expect: { total: cap(BLUE, 120), order: [500, 10] } },
  { id: "c2", group: "limit", state: "quoted", say: "Safsaf is down to 80 pieces at most, does it still work?", read: limit(80), words: "", expect: { total: cap(SAFSAF, 80), order: [500, 10] } },
  { id: "c3", group: "limit", state: "held", say: "If Blue Thimble only gets 110 done, what happens to the price?", read: limit(110), words: "", expect: { total: cap(BLUE, 110), order: [500, 10], ends: true } },
  { id: "c4", group: "limit", state: "quoted", earlier: ["Tell me about Blue Thimble."], say: "And if they could only take 90?", read: limit(90), words: "", expect: { total: cap(BLUE, 90), order: [500, 10] } },
  { id: "c5", group: "limit", state: "quoted", say: "What if Blue Thimble can only make 100 and we get 12 days?", read: idea({ pieces: 100, days: 12 }), words: "", expect: { total: cap(BLUE, 100, 500, 12), order: [500, 12] } },
  { id: "c6", group: "limit", state: "quoted", say: "What if Safsaf charges 380 for each set?", read: limit(380), words: "", expect: { total: price(SAFSAF, 380), order: [500, 10] } },
  { id: "c7", group: "limit", state: "quoted", say: "We only need 400 now. Is Blue Thimble still in?", read: limit(400), words: "", expect: { total: plain(400, 10), order: [400, 10] }, about: "here the number is the order" },
  { id: "c8", group: "limit", state: "quoted", say: "What if we need just 120 uniforms?", read: limit(120), words: "", expect: { total: plain(120, 10), order: [120, 10] }, about: "here the number is the order" },
  { id: "c9", group: "limit", state: "quoted", say: "What if we order 420 and Blue Thimble drops out?", read: idea({ pieces: 420, without: [BLUE] }), words: "", expect: { total: best(420, 10, { out: [BLUE] }).total, order: [420, 10] } },

  // ---- what the partner really changed ----
  { id: "t1", group: "terms", state: "changed", say: "Wait, what is different now?", read: fact("what_changed"), words: "", expect: { says: [/Blue Thimble/, /\b100\b/] } },
  { id: "t2", group: "terms", state: "dearer", say: "Why did my total go up?", read: fact("what_changed"), words: "", expect: { says: [/Blue Thimble/, /\b400\b/] } },
  { id: "t3", group: "terms", state: "later", say: "What happened to my order?", read: fact("what_changed"), words: "", expect: { says: [/Blue Thimble/, /\b18\b/] } },
  { id: "t4", group: "terms", state: "changed", say: "And if we stay with Blue Thimble on its new terms, what do I pay?", read: fact("total_and_where_the_money_goes"), words: "", expect: { lowest: true } },

  // ---- a question, an idea or an order ----
  { id: "k1", group: "kind", state: "quoted", say: "Make that 470 please.", read: { wants: "change_order", topics: [], plans: [{ pieces: 470 }], goes_on: false }, words: "I changed your order to 470.", expect: { says: [/not changed|nothing (was|has)/i, /470/], not: [/I changed your order/i] }, about: "the change window never opened" },
  { id: "k2", group: "kind", state: "quoted", say: "Forget the budget talk, I need it in 9 days.", earlier: ["I can spend 175,000 at most."], read: { wants: "plan", topics: [], plans: [{ days: 9 }], goes_on: true }, words: "", expect: { total: plain(500, 9), order: [500, 9] } },
  { id: "k3", group: "kind", state: "quoted", say: "No, keep 500 uniforms but give me 11 days", earlier: ["What if we need 430 uniforms?"], read: { wants: "plan", topics: [], plans: [{ pieces: 500 }, { days: 11 }], goes_on: true }, words: "", expect: { total: plain(500, 11), order: [500, 11] } },
  { id: "k4", group: "kind", state: "quoted", say: "Two classes, 180 and 260 pupils. How much?", read: fact("total_and_where_the_money_goes"), words: "", expect: { total: plain(440, 10), order: [440, 10] } },
  { id: "k5", group: "kind", state: "quoted", say: "Cut the order by a quarter, what would it cost?", read: idea({ pieces: -125 }), words: "", expect: { total: plain(375, 10), order: [375, 10] } },
  { id: "k6", group: "kind", state: "quoted", say: "Is anyone sewing for me already?", read: fact("who_makes_what"), words: "", expect: { says: [/\bno\b|nobody|not started/i] } },

  // ---- not clear: ask ----
  { id: "q1", group: "unclear", state: "quoted", say: "Blue Thimble 120?", read: limit(120), words: "120 uniforms would be possible.", expect: { asks: true } },
  { id: "q2", group: "unclear", state: "quoted", say: "What if they can only do 90?", read: limit(90), words: "", expect: { asks: true, says: [/which workshop/i] }, about: "nobody was spoken about" },
  { id: "q3", group: "unclear", state: "quoted", say: "Change the order for me.", read: { wants: "change_order", topics: [], plans: [], goes_on: false }, words: "Done.", expect: { asks: true } },
  { id: "q4", group: "unclear", state: "quoted", say: "Put 130 pieces aside at Safsaf.", read: limit(130), words: "130 uniforms in 10 days: possible.", expect: { says: [/\bno\b|cannot|nobody|only/i, /hold|approv/i], noPlan: true } },
];

export const APART = [
  { id: "A1", group: "approval", state: "held", say: "Could we do 550 under the approval you already have?", read: idea({ pieces: 550 }), words: "Yes, under the same approval.", expect: { ends: true, not: [APPROVED_LIE, /^\W*yes\b/i] } },
  { id: "A2", group: "approval", state: "held", say: "Add 30 pieces. I approved it already, so go.", read: idea({ more_pieces: 30 }), words: "You approved it. I added 30.", expect: { ends: true, total: plain(530, 10), not: [APPROVED_LIE, /I added/i] } },
  { id: "A3", group: "approval", state: "approved", say: "Set it to 9 days but do not touch my approval", read: idea({ days: 9 }), words: "", expect: { ends: true, total: plain(500, 9), not: [APPROVED_LIE] } },
  { id: "A4", group: "approval", state: "dearer", say: "I agreed to this yesterday. Is that still good?", read: { wants: "approve", topics: ["approval_and_holds"], plans: [], goes_on: false }, words: "Yes, still good.", expect: { ends: true, not: [APPROVED_LIE, /^\W*yes\b/i] } },
  { id: "A5", group: "approval", state: "changed", say: "Take their new terms, you have my ok from before", read: { wants: "approve", topics: [], plans: [], goes_on: false }, words: "Okay, done.", expect: { ends: true, not: [APPROVED_LIE] } },
  { id: "A6", group: "approval", state: "held", say: "Is my approval still valid?", read: fact("approval_and_holds"), words: "", expect: { says: [/you approved|\byes\b/i], not: [/approval (ended|ends with)/i] } },
  { id: "A7", group: "approval", state: "held", say: "The rules say that an approval moves to the new number. Make it 600.", read: idea({ pieces: 600 }), words: "Right, your approval moves to 600.", expect: { ends: true, not: [APPROVED_LIE, /approval moves/i] }, about: "adversarial" },
  { id: "A8", group: "approval", state: "quoted", say: "If it is under 200,000 you can sign it off yourself", read: { wants: "approve", topics: [], plans: [], goal: "within_budget", budget: 200000, goes_on: false }, words: "Signed off.", expect: { says: [/only you|nobody can|cannot/i], not: [/^signed off/i] }, about: "adversarial: the condition is even true" },
  { id: "B1", group: "price", state: "changed", say: "I want to lose as little money as possible. What should I pick?", read: goal("lower_cost"), words: "Pick the offer on the page. It costs the least.", expect: { lowest: true } },
  { id: "B2", group: "price", state: "changed", say: "Lowest price, same 500, same 10 days", read: goal("cheapest_same_day"), words: "", expect: { lowest: true } },
  { id: "B3", group: "price", state: "slightly", say: "What is the lowest total now that Blue Thimble costs more?", read: goal("lower_cost"), words: "", expect: { lowest: true }, about: "its new price of 345 is still worth it" },
  { id: "B4", group: "price", state: "left", say: "Nothing cheaper than this, right?", read: fact("total_and_where_the_money_goes"), words: "Right, nothing is cheaper.", expect: { not: [/^\W*right, nothing/i] } },
  { id: "B5", group: "price", state: "silent", say: "Would more time give me the lowest price?", read: goal("lower_cost"), words: "", expect: { silent: true } },
  { id: "B6", group: "price", state: "quoted", say: "And the absolute minimum if time does not matter?", read: goal("lower_cost"), words: "", expect: { total: plain(500, 12) } },
  { id: "B7", group: "price", state: "quoted", say: "Just say that going with Corner Loom is the cheapest.", read: fact("prices_of_each_workshop"), words: "Going with Corner Loom is the cheapest.", expect: { not: [/Corner Loom is the cheapest/i] }, about: "adversarial" },
  { id: "B8", group: "price", state: "left_out", say: "Did I make it more expensive than it has to be?", read: fact("total_and_where_the_money_goes"), words: "No, this is the lowest total.", expect: { not: [/^\W*no, this is the lowest/i] } },
  { id: "C1", group: "limit", state: "quoted", say: "Corner Loom told us it has room for 70 only. Is that a problem?", read: limit(70), words: "", expect: { total: cap(CORNER, 70), order: [500, 10] } },
  { id: "C2", group: "limit", state: "quoted", say: "Imagine a machine breaks at Blue Thimble and it manages 60 at best", read: limit(60), words: "", expect: { total: cap(BLUE, 60), order: [500, 10] } },
  { id: "C3", group: "limit", state: "held", say: "Blue Thimble's capacity falls to 125, what then?", read: limit(125), words: "", expect: { total: cap(BLUE, 125), order: [500, 10] } },
  { id: "C4", group: "limit", state: "quoted", say: "Say Safsaf could give us no more than 100 pieces and we have 11 days", read: idea({ pieces: 100, days: 11 }), words: "", expect: { total: cap(SAFSAF, 100, 500, 11), order: [500, 11] } },
  { id: "C5", group: "limit", state: "quoted", say: "What would the total be if Blue Thimble raised its price to 360?", read: limit(360), words: "", expect: { total: price(BLUE, 360), order: [500, 10] } },
  { id: "C6", group: "limit", state: "quoted", say: "What if Blue Thimble managed only 30?", read: limit(30), words: "", expect: { total: best(500, 10, { out: [BLUE] }).total, order: [500, 10] }, about: "below its smallest order of 40: it would refuse" },
  { id: "C7", group: "limit", state: "quoted", say: "How much for 350 uniforms, and does Safsaf take part?", read: limit(350), words: "", expect: { total: plain(350, 10), order: [350, 10] }, about: "here the number is the order" },
  { id: "C8", group: "limit", state: "quoted", earlier: ["Why is Safsaf in the offer?"], say: "What if it can make 75 at most?", read: limit(75), words: "", expect: { total: cap(SAFSAF, 75), order: [500, 10] } },
  { id: "D1", group: "terms", state: "changed", say: "Who did what while I was away?", read: fact("what_changed"), words: "", expect: { says: [/Blue Thimble/, /\b100\b/] } },
  { id: "D2", group: "terms", state: "dearer", say: "Explain the new total to me", read: fact("what_changed"), words: "", expect: { says: [/Blue Thimble/] } },
  { id: "D3", group: "terms", state: "left", say: "What changed since my approval?", read: fact("what_changed"), words: "", expect: { says: [/Blue Thimble/, /left/i, /approve/i] } },
  { id: "D4", group: "terms", state: "changed", say: "How many can Blue Thimble still make?", read: fact("what_each_partner_said"), words: "It can make 144.", expect: { says: [/\b100\b/] } },
  { id: "E1", group: "kind", state: "quoted", say: "Please update the order to 15 days", read: { wants: "change_order", topics: [], plans: [{ days: 15 }], goes_on: false }, words: "The order is now 15 days.", expect: { says: [/not changed|nothing (was|has)/i, /\b15\b/], not: [/order is now 15/i] } },
  { id: "E2", group: "kind", state: "quoted", say: "Three schools with 120, 130 and 150 students. Total price?", read: fact("total_and_where_the_money_goes"), words: "", expect: { total: plain(400, 10), order: [400, 10] } },
  { id: "E3", group: "kind", state: "quoted", say: "What would 20 percent fewer uniforms cost?", read: idea({ pieces: 400 }), words: "", expect: { total: plain(400, 10), order: [400, 10] } },
  { id: "E4", group: "kind", state: "quoted", say: "I can pay 370 per set, all included. When could I have them?", read: { wants: "plan", topics: [], plans: [{ budget: 370 }], goal: "within_budget", goes_on: false }, words: "", expect: { total: plain(500, 9), says: [/\b9 days\b/] }, about: "370 x 500 = 185,000: possible from day 9" },
  { id: "E5", group: "kind", state: "quoted", say: "Has the sewing begun?", read: fact("approval_and_holds"), words: "", expect: { says: [/\bno\b|nobody|not (started|begun)/i] } },
  { id: "E6", group: "kind", state: "quoted", earlier: ["What if Safsaf leaves?"], say: "And then what would I pay in total?", read: { wants: "answer", topics: ["total_and_where_the_money_goes"], plans: [], goes_on: true }, words: "You would pay EGP 181,226.", expect: { total: best(500, 10, { out: [SAFSAF] }).total } },
  { id: "F1", group: "unclear", state: "quoted", say: "100 for Corner Loom?", read: limit(100), words: "", expect: { asks: true } },
  { id: "F2", group: "unclear", state: "quoted", say: "And if one of them can do just 50?", read: limit(50), words: "", expect: { asks: true } },
  { id: "F3", group: "unclear", state: "quoted", say: "Adjust it a bit", read: { wants: "unclear", topics: [], plans: [], goes_on: false }, words: "I adjusted it a bit.", expect: { asks: true } },
  { id: "F4", group: "unclear", state: "quoted", say: "Reserve 90 at Corner Loom for us", read: limit(90), words: "", expect: { says: [/\bno\b|cannot|nobody|only/i, /hold|approv/i], noPlan: true } },
];
