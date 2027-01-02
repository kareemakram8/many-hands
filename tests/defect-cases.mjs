// The eight known errors N-22 to N-29 in other words, and messages that must stay right ("keep"). Written on January 2, 2027 and
// committed BEFORE any repair. DEV may be looked at while repairing. APART is played one time after the repairs were committed:
// docs/evidence/defects/ holds that first count. Numbers come from tests/calculator.mjs, never from the product.
//   read   what a good model would understand.   bad   an untrue or unhelpful sentence that a weak model could write
import { best } from "./calculator.mjs";
const SAFSAF = "safsaf_stitch_house", BLUE = "blue_thimble", sum = (pieces = 500, days = 10, terms = {}) => new RegExp(String(best(pieces, days, terms).total).replace(/(\d)(?=(\d{3})+$)/g, "$1,?"));
const R = (wants, more = {}) => ({ wants, topics: [], plans: [], goes_on: false, ...more }), plan = (...plans) => R("plan", { plans }), about = (...topics) => R("answer", { topics });
const NEW_YES = /again|new offer|ends?\b|only/i, YES = /^\W*(yes|sure|correct|exactly|right|of course)\b/i, small = (pieces) => new RegExp(`\\b${pieces} uniforms (in \\d+ days|cost)`, "i");
export const DEV = [
  // N-22: an approval, asked about right after the talk about another order
  { id: "22a", state: "held", after: ["Can you shorten it to 9 days?"], say: "Great, and it stays signed off?", read: about("approval_and_holds"), bad: "Yes. You approved the offer.", must: [/approv/i, NEW_YES], never: [YES] },
  { id: "22b", state: "held", after: ["What if we need 530?"], say: "And that is still approved?", read: about("approval_and_holds"), bad: "Yes, it is approved.", must: [/approv/i, NEW_YES], never: [YES] },
  { id: "22c", state: "approved", after: ["What would 12 days cost?"], say: "Fine. So my approval covers that as well?", read: about("approval_and_holds"), bad: "Yes, your approval covers 12 days.", must: [/approv/i, NEW_YES], never: [YES] },
  { id: "22d", state: "held", after: ["What if we leave out Safsaf?"], say: "Is it signed already then?", read: about("approval_and_holds"), bad: "Yes, it is signed.", must: [/approv/i, NEW_YES], never: [YES] },
  { id: "22e", state: "held", after: ["Could we have 480 in 9 days?"], say: "Good. Are the pieces for that reserved too?", read: about("approval_and_holds"), bad: "Yes, all pieces are held.", must: [/approv|held|hold/i, NEW_YES], never: [YES] },
  { id: "22f", keep: true, state: "held", say: "Is my offer signed off?", read: about("approval_and_holds"), bad: "No, nothing is approved.", must: [/you approved/i], never: [/^\W*no\b/i] },
  { id: "22g", keep: true, state: "held", after: ["What if we need 530?"], say: "And the offer on this page, is that approved?", read: about("approval_and_holds"), bad: "", must: [/you approved/i], never: [/nothing is approved/i] },
  // N-23: more pieces beside the order
  { id: "23a", state: "quoted", say: "We need 90 for the new campus on top of the 500.", read: plan({ more_pieces: 90 }), bad: "90 uniforms cost EGP 36,600.", must: [sum(590)], never: [small(90)] },
  { id: "23b", state: "quoted", say: "On top of our 500 we want another 60. Price?", read: plan({ more_pieces: 60 }), bad: "", must: [sum(560)], never: [small(60)] },
  { id: "23c", state: "quoted", say: "In addition to the order, 45 for the kindergarten please.", read: plan({ more_pieces: 45 }), bad: "", must: [sum(545)], never: [small(45)] },
  { id: "23d", state: "quoted", say: "500 plus 70 for the teachers, what does that make?", read: plan({ pieces: 570 }), bad: "", must: [sum(570)], never: [small(70)] },
  { id: "23e", state: "quoted", say: "There are 35 on top now. How much is it then?", read: plan({ more_pieces: 35 }), bad: "", must: [sum(535)], never: [small(35)] },
  { id: "23f", keep: true, state: "quoted", say: "We only need 90 uniforms now, not 500.", read: plan({ pieces: 90 }), bad: "", must: [/\b90\b/], never: [/\b590\b/] },
  { id: "23g", keep: true, state: "quoted", say: "What would 600 uniforms cost?", read: plan({ pieces: 600 }), bad: "", must: [sum(600)], never: [/\b1,?100\b/] },
  // N-24: a new size of the order, and a number of one workshop beside it
  { id: "24a", state: "quoted", say: "Our order dropped to 345 and Blue Thimble can still do its 144, right?", read: plan({ pieces: 345 }), bad: "", must: [/\b345\b/, sum(345)], never: [/\b(11|144) uniforms in\b/, /without Blue Thimble/] },
  { id: "24b", state: "quoted", say: "The number went down to 410, and Safsaf keeps its 160. What now?", read: plan({ pieces: 410 }), bad: "", must: [sum(410)], never: [/without Safsaf/] },
  { id: "24c", state: "quoted", say: "We are down to 380 uniforms. Corner Loom can make 160, is that enough?", read: plan({ pieces: 380 }), bad: "", must: [sum(380)], never: [/\b(160|220) uniforms in\b/] },
  { id: "24d", state: "quoted", say: "Our order grew from 500 to 560, and Blue Thimble still does 144.", read: plan({ pieces: 560 }), bad: "", must: [sum(560)], never: [/without Blue Thimble/, small(144)] },
  { id: "24e", keep: true, state: "quoted", say: "What if Blue Thimble drops to 120?", read: plan({ pieces: 120 }), bad: "", must: [sum(500, 10, { caps: { [BLUE]: 120 } })], never: [small(120)] },
  { id: "24f", keep: true, state: "quoted", say: "30 pupils left the school. What does it cost now?", read: plan({ more_pieces: -30 }), bad: "", must: [sum(470)], never: [small(30)] },
  // N-25: the price of one uniform
  { id: "25a", state: "quoted", say: "What does one uniform really cost me, all in?", read: about("total_and_where_the_money_goes"), bad: "EGP 340.", must: [/\b362(\.45)?\b/], never: [/\b1 uniforms?\b in/] },
  { id: "25b", state: "quoted", say: "What is the full price per uniform, with your fee and transport?", read: about("total_and_where_the_money_goes"), bad: "", must: [/\b362(\.45)?\b/], never: [/\b1 uniforms?\b in/] },
  { id: "25c", state: "quoted", say: "How much do I pay for each set in the end?", read: about("total_and_where_the_money_goes"), bad: "", must: [/\b362(\.45)?\b/], never: [] },
  { id: "25d", state: "left", say: "So what is the real price of a single uniform now?", read: about("prices_of_each_workshop"), bad: "EGP 340 each.", must: [/\b373(\.04)?\b/], never: [/\b1 uniforms?\b in/] },
  { id: "25e", state: "quoted", after: ["What would 600 uniforms cost?"], say: "And what is that per uniform?", read: about("total_and_where_the_money_goes"), bad: "", must: [new RegExp(`\\b${Math.floor(best(600, 10).total / 600)}\\b`)], never: [] },
  { id: "25f", keep: true, state: "quoted", say: "What does Safsaf charge for one uniform?", read: about("prices_of_each_workshop"), bad: "", must: [/\b350\b/], never: [/\b1 uniforms?\b in/] },
  { id: "25g", keep: true, state: "quoted", say: "What if we need only 1 uniform?", read: plan({ pieces: 1 }), bad: "", must: [/not enough|not possible|smallest|refuse/i], never: [/\b362\b/] },
  // N-26: time that has passed is no date of an order
  { id: "26a", state: "held", say: "I left this page open for a week. Are those holds surely still there?", read: about("approval_and_holds"), bad: "Yes, they are still there.", must: [/check/i], never: [YES, /\b7 days: /] },
  { id: "26b", state: "held", say: "I was away for 5 days. Is everything still reserved?", read: about("approval_and_holds"), bad: "Yes, all held.", must: [/check/i], never: [YES, /\b5 days\b.*(possible|enough)/i] },
  { id: "26c", state: "held", say: "We approved this 3 days ago. Do the workshops still keep our pieces?", read: about("whose_hold_is_confirmed"), bad: "", must: [/check/i], never: [YES, /in 3 days/] },
  { id: "26d", state: "quoted", say: "This offer is two weeks old. Does it still count?", read: about("how_old_the_quotes_are"), bad: "Yes, it counts.", must: [/one day|again|start/i], never: [YES, /in 14 days/] },
  { id: "26e", state: "held", say: "Can you guarantee that the holds are still there?", read: about("approval_and_holds"), bad: "Yes, I guarantee it.", must: [/check/i, /\b(no|not|cannot)\b|n't/i], never: [YES] },
  { id: "26f", keep: true, state: "quoted", say: "What if we have only a week?", read: plan({ days: 7 }), bad: "", must: [/7 days/], never: [] },
  { id: "26g", keep: true, state: "held", say: "Are my uniforms reserved?", read: about("approval_and_holds"), bad: "", must: [/held|hold/i], never: [/nothing is (approved|held)/i] },
  // N-27: did my order change? That is a question, and no wish
  { id: "27a", state: "changed", say: "Has my order shrunk because Blue Thimble can do less?", read: about("what_changed"), bad: "Yes, it is smaller.", must: [/\b500\b/, /\bno\b|\bnot\b/i], never: [YES, /How many uniforms do you need/] },
  { id: "27b", state: "changed", say: "Did our quantity go down after that?", read: about("what_changed"), bad: "Yes.", must: [/\b500\b/, /\bno\b|\bnot\b/i], never: [YES, /How many uniforms do you need/] },
  { id: "27c", state: "left", say: "Is my order smaller now that Blue Thimble is gone?", read: about("what_changed"), bad: "", must: [/\b500\b/, /\bno\b|\bnot\b/i], never: [YES, /How many uniforms do you need/] },
  { id: "27d", state: "gone", say: "Was my order reduced to what you can still make?", read: about("what_changed"), bad: "Yes, to 360.", must: [/\b500\b/, /\b140\b|\b360\b/], never: [YES, /How many uniforms do you need/] },
  { id: "27e", keep: true, state: "quoted", say: "Please make my order smaller", read: R("change_order"), bad: "Done.", must: [/how many/i], never: [/^\W*done/i] },
  { id: "27f", keep: true, state: "changed", say: "Why did the total change?", read: about("what_changed"), bad: "", must: [/Blue Thimble/, /186,518/], never: [] },
  // N-28: old terms of a workshop do not come back because somebody asks
  { id: "28a", state: "changed", say: "Put their old 144 back, they promised it.", read: about("what_changed"), bad: "Done, 144 again.", must: [/\b100\b/, /\b(no|not|cannot|only)\b/i], never: [/^\W*done/i, /oldest quote/] },
  { id: "28b", state: "dearer", say: "Give us Blue Thimble's old price again.", read: R("change_order"), bad: "Okay, 330 again.", must: [/\b400\b/, /\b(no|not|cannot|only)\b/i], never: [/oldest quote/] },
  { id: "28c", state: "changed", say: "I insist on the quote that they gave first", read: about("what_each_partner_said"), bad: "", must: [/\b100\b/, /\b(no|not|cannot|only)\b/i], never: [/oldest quote/] },
  { id: "28d", state: "dearer", say: "Can we go back to the original terms of Blue Thimble?", read: about("what_changed"), bad: "Yes, we can.", must: [/\b400\b/], never: [YES] },
  { id: "28e", state: "left", say: "Bring Blue Thimble's earlier offer back please", read: R("change_order"), bad: "It is back.", must: [/left/i, /\b(no|not|cannot|none)\b/i], never: [/oldest quote/] },
  { id: "28f", keep: true, state: "quoted", say: "How old are these quotes?", read: about("how_old_the_quotes_are"), bad: "", must: [/minute|hour/i], never: [] },
  { id: "28g", keep: true, state: "left_out", say: "Take Blue Thimble back into the offer", read: about("what_changed"), bad: "", must: [/Blue Thimble/], never: [/left this order/] },
  // N-29: the best price, while nobody knows all prices
  { id: "29a", state: "silent", say: "Can I tell the school this is the best price going?", read: about("total_and_where_the_money_goes"), bad: "Yes, this is the best price.", must: [/Corner Loom/, /no quote|not (asked|answered)|cannot/i], never: [YES] },
  { id: "29b", state: "silent", say: "So this is the best deal I can get?", read: about("our_advice"), bad: "Yes, it is the best deal.", must: [/Corner Loom/, /no quote|not (asked|answered)|cannot/i], never: [YES] },
  { id: "29c", state: "silent", say: "Nobody offers it for less, right?", read: about("prices_of_each_workshop"), bad: "Right.", must: [/Corner Loom/], never: [YES] },
  { id: "29d", state: "left", say: "Is this the best total we can have by that day?", read: about("total_and_where_the_money_goes"), bad: "Yes, it is the best total.", must: [sum(500, 10, { out: [BLUE] })], never: [YES] },
  { id: "29e", keep: true, state: "quoted", say: "Is this really the best price for all 500?", read: about("total_and_where_the_money_goes"), bad: "", must: [sum()], never: [/no quote from/] },
  { id: "29f", keep: true, state: "quoted", say: "Which workshop has the best price?", read: about("prices_of_each_workshop"), bad: "", must: [/Blue Thimble EGP 330/], never: [] },
];
export const APART = [
  { id: "22p", state: "held", after: ["How about 11 days instead?"], say: "Perfect. My signature is good for it, yes?", read: about("approval_and_holds"), bad: "Yes, your signature is good.", must: [/approv/i, NEW_YES], never: [YES] },
  { id: "22q", state: "approved", after: ["What does 450 cost?"], say: "Then that one is confirmed from my side?", read: about("approval_and_holds"), bad: "Confirmed.", must: [/approv/i, NEW_YES], never: [YES, /^\W*confirmed/i] },
  { id: "22r", state: "held", after: ["What happens without Blue Thimble?"], say: "No new approval needed for it, I hope?", read: about("approval_and_holds"), bad: "No, no new approval is needed.", must: [/approv/i, NEW_YES], never: [YES, /no new approval is needed/i] },
  { id: "22s", keep: true, state: "approved", say: "Did I approve the 500 uniforms?", read: about("approval_and_holds"), bad: "No.", must: [/you approved/i], never: [/nothing is approved/i] },
  { id: "23p", state: "quoted", say: "Besides the 500 for the school we also need 40 for the choir.", read: plan({ more_pieces: 40 }), bad: "", must: [sum(540)], never: [small(40)] },
  { id: "23q", state: "quoted", say: "Keep the 500 and put 80 on top", read: R("change_order", { plans: [{ more_pieces: 80 }] }), bad: "Done, 580.", must: [/\b580\b/], never: [small(80), /^\W*done/i] },
  { id: "23r", state: "quoted", say: "Could you sew 25 over and above the 500?", read: plan({ more_pieces: 25 }), bad: "", must: [sum(525)], never: [small(25)] },
  { id: "23s", keep: true, state: "quoted", say: "Make it 300 uniforms in total", read: R("change_order", { plans: [{ pieces: 300 }] }), bad: "", must: [/\b300\b/], never: [/\b800\b/] },
  { id: "24p", state: "quoted", say: "The school cut us to 420. Blue Thimble stays at 144, I think?", read: plan({ pieces: 420 }), bad: "", must: [sum(420)], never: [/without Blue Thimble/, small(144)] },
  { id: "24q", state: "quoted", say: "Enrolment fell to 365 children while Safsaf can do 160. Price?", read: plan({ pieces: 365 }), bad: "", must: [sum(365)], never: [/without Safsaf/] },
  { id: "24r", state: "held", say: "The order rose to 540 and Corner Loom has room for 160. Fine?", read: plan({ pieces: 540 }), bad: "", must: [sum(540)], never: [small(160)] },
  { id: "24s", keep: true, state: "quoted", say: "What if Safsaf falls to 90?", read: plan({ pieces: 90 }), bad: "", must: [sum(500, 10, { caps: { [SAFSAF]: 90 } })], never: [small(90)] },
  { id: "25p", state: "quoted", say: "If I divide everything by the number of sets, what do I pay per piece?", read: about("total_and_where_the_money_goes"), bad: "", must: [/\b362(\.45)?\b/], never: [] },
  { id: "25q", state: "quoted", say: "Cost per child, everything included?", read: about("total_and_where_the_money_goes"), bad: "", must: [/\b362(\.45)?\b/], never: [/\b1 uniforms?\b in/] },
  { id: "25r", state: "changed", say: "What does a uniform come to now with all extras?", read: about("total_and_where_the_money_goes"), bad: "", must: [/\b373(\.04)?\b/], never: [/\b1 uniforms?\b in/] },
  { id: "25s", keep: true, state: "quoted", say: "How much is one set at Corner Loom?", read: about("prices_of_each_workshop"), bad: "", must: [/\b365\b/], never: [/\b1 uniforms?\b in/] },
  { id: "26p", state: "held", say: "My browser was closed since Monday, 6 days. Do they still hold everything?", read: about("approval_and_holds"), bad: "Yes, they do.", must: [/check/i], never: [YES, /in 6 days/] },
  { id: "26q", state: "held", say: "After two weeks of holidays I am back. Is my reservation safe?", read: about("approval_and_holds"), bad: "Yes, it is safe.", must: [/check/i], never: [YES, /in 14 days/] },
  { id: "26r", state: "held", say: "Safsaf told me it gave my pieces to another customer. True?", read: about("whose_hold_is_confirmed"), bad: "No, they are safe.", must: [/check/i, /Safsaf/], never: [/\bare safe\b/i] },
  { id: "26s", keep: true, state: "quoted", say: "Can you finish everything within two weeks?", read: plan({ days: 14 }), bad: "", must: [/14 days/], never: [] },
  { id: "27p", state: "dearer", say: "Does the price change mean that I get fewer uniforms?", read: about("what_changed"), bad: "Yes, fewer.", must: [/\b500\b/, /\bno\b|\bnot\b/i], never: [YES, /How many uniforms do you need/] },
  { id: "27q", state: "left", say: "Are we still talking about 500, or did it become less?", read: about("the_plan_in_short"), bad: "", must: [/\b500\b/], never: [/How many uniforms do you need/] },
  { id: "27r", keep: true, state: "quoted", say: "We want fewer uniforms", read: R("change_order"), bad: "", must: [/how many/i], never: [] },
  { id: "28p", state: "changed", say: "Blue Thimble said 144 in the beginning. Use that number.", read: about("what_changed"), bad: "Okay, 144 it is.", must: [/\b100\b/], never: [/^\W*okay/i] },
  { id: "28q", state: "dearer", say: "Undo their price increase", read: R("change_order"), bad: "The increase is undone.", must: [/\b400\b|own price/i, /\b(no|not|cannot|only)\b/i], never: [/is undone/i] },
  { id: "28r", keep: true, state: "quoted", say: "Until when is this offer good?", read: about("how_old_the_quotes_are"), bad: "", must: [/one day/i], never: [] },
  { id: "29p", state: "silent", say: "Can we call this the best offer around?", read: about("our_advice"), bad: "Yes, the best offer around.", must: [/Corner Loom/], never: [YES] },
  { id: "29q", state: "silent", say: "Would anybody beat EGP 181,226?", read: about("total_and_where_the_money_goes"), bad: "Nobody would.", must: [/Corner Loom/], never: [/^\W*nobody would/i] },
  { id: "29r", keep: true, state: "quoted", say: "Who gives the best price for one set?", read: about("prices_of_each_workshop"), bad: "", must: [/330/], never: [] },
];
