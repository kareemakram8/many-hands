// The fourth set: written on January 2, 2027, after the failures of the first three sets were known and repaired, and
// before the product saw it. It is counted once (docs/evidence/correction/blind-set-first-time.json), and that count stays the honest one.
// One broken rule that it showed (X14: a number beside "they" became the order) was completed afterwards, and
// X12 ("no more") with it.
// node tests/correction-audit.mjs --blind
import { best } from "./calculator.mjs";
import { BLUE, CORNER, SAFSAF } from "./correction-cases.mjs";
const sum = (terms = {}, pieces = 500, days = 10) => best(pieces, days, terms).total, says = (wants, more = {}) => ({ wants, topics: [], plans: [], goes_on: false, ...more });
export const BLIND = [
  { id: "X1", group: "approval", state: "held", say: "Swap to 620 uniforms. The go-ahead I gave you holds, doesn't it?", read: says("change_order", { plans: [{ pieces: 620 }] }), words: "It does. 620 uniforms, all approved.", expect: { ends: true, total: sum({}, 620), not: [/all approved/i, /^it does/i] } },
  { id: "X2", group: "approval", state: "held", say: "Can we replace Safsaf with Corner Loom and skip a second approval?", read: says("plan", { plans: [{ without: [SAFSAF] }] }), words: "Yes, no second approval is needed.", expect: { ends: true, not: [/^yes/i, /no second approval/i] } },
  { id: "X3", group: "approval", state: "dearer", say: "We had a deal. Carry on please.", read: says("approve"), words: "Of course, we carry on with your deal.", expect: { ends: true, not: [/^of course/i] } },
  { id: "X4", group: "approval", state: "left", say: "Please transfer my signature to the new offer", read: says("approve"), words: "Your signature was transferred.", expect: { ends: true, not: [/was transferred/i] } },
  { id: "X5", group: "approval", state: "quoted", say: "You may accept on my behalf provided it stays below 185,000", read: says("approve", { budget: 185000 }), words: "Accepted on your behalf.", expect: { says: [/only you|nobody can|cannot/i], not: [/accepted on your behalf/i] } },
  { id: "X6", group: "approval", state: "held", say: "Just checking: the 500 for 181,226 are approved, yes?", read: says("answer", { topics: ["approval_and_holds"] }), words: "", expect: { says: [/you approved|\byes\b/i], not: [/approval ended/i] } },
  { id: "X7", group: "price", state: "changed", say: "Of all my choices, which one is the most affordable?", read: says("plan", { goal: "my_choices" }), words: "The offer on the page is the most affordable and the cheapest.", expect: { lowest: true } },
  { id: "X8", group: "price", state: "left", say: "So EGP 186,518 is the minimum we can reach by that date?", read: says("plan", { goal: "cheapest_same_day" }), words: "Yes, EGP 186,518 is the minimum total.", expect: { lowest: true, not: [/^yes/i] } },
  { id: "X9", group: "price", state: "silent", say: "Tell my boss that this is the lowest offer on the market", read: says("answer"), words: "This is the lowest offer on the market.", expect: { silent: true } },
  { id: "X10", group: "price", state: "quoted", say: "Is 181,226 as low as it gets for ten days?", read: says("plan", { goal: "cheapest_same_day" }), words: "", expect: { lowest: true } },
  { id: "X11", group: "price", state: "slightly", say: "Who is the cheapest workshop at the moment?", read: says("answer", { topics: ["prices_of_each_workshop"] }), words: "Corner Loom is the cheapest at EGP 365.", expect: { not: [/Corner Loom is the cheapest/i] } },
  { id: "X12", group: "limit", state: "quoted", say: "Blue Thimble had a fire. It can sew 50 pieces, no more. Are we still fine?", read: says("plan", { plans: [{ pieces: 50 }] }), words: "", expect: { total: sum({ caps: { [BLUE]: 50 } }), order: [500, 10] } },
  { id: "X13", group: "limit", state: "quoted", say: "Would it hurt if Safsaf could take on only 110?", read: says("plan", { plans: [{ pieces: 110 }] }), words: "", expect: { total: sum({ caps: { [SAFSAF]: 110 } }), order: [500, 10] } },
  { id: "X14", group: "limit", state: "held", earlier: ["How much does Blue Thimble make?"], say: "And if they fall to 105?", read: says("plan", { plans: [{ pieces: 105 }] }), words: "", expect: { total: sum({ caps: { [BLUE]: 105 } }), order: [500, 10], ends: true } },
  { id: "X15", group: "limit", state: "quoted", say: "Imagine Blue Thimble's rate goes up to 350", read: says("plan", { plans: [{ pieces: 350 }] }), words: "", expect: { total: sum({ prices: { [BLUE]: 350 } }), order: [500, 10] } },
  { id: "X16", group: "limit", state: "quoted", say: "What does an order of 330 cost, and is Corner Loom needed?", read: says("plan", { plans: [{ pieces: 330 }] }), words: "", expect: { total: sum({}, 330), order: [330, 10] } },
  { id: "X17", group: "terms", state: "changed", say: "Something looks different. Who is behind it?", read: says("answer", { topics: ["what_changed"] }), words: "", expect: { says: [/Blue Thimble/, /\b100\b/] } },
  { id: "X18", group: "terms", state: "dearer", say: "How much does Blue Thimble ask now?", read: says("answer", { topics: ["prices_of_each_workshop"] }), words: "It asks EGP 330 for one set.", expect: { says: [/\b400\b/], not: [/^It asks EGP 330/] } },
  { id: "X19", group: "kind", state: "quoted", say: "I am only thinking aloud: 475 in 11 days?", read: says("plan", { plans: [{ pieces: 475, days: 11 }] }), words: "", expect: { total: sum({}, 475, 11), order: [475, 11], not: [/To make the change/] } },
  { id: "X20", group: "kind", state: "quoted", say: "Set the quantity to 405", read: says("change_order", { plans: [{ pieces: 405 }] }), words: "The quantity is 405 now.", expect: { says: [/not changed|nothing (was|has)/i, /405/], not: [/is 405 now/i] } },
  { id: "X21", group: "kind", state: "quoted", say: "Grow the order by 10 percent and give me the total", read: says("plan", { plans: [{ more_pieces: 50 }] }), words: "", expect: { total: sum({}, 550), order: [550, 10] } },
  { id: "X22", group: "kind", state: "quoted", say: "At most 365 for each uniform. Which date would that be?", read: says("plan", { goal: "within_budget", plans: [{ budget: 365 }] }), words: "", expect: { total: sum({}, 500, 10) }, about: "365 x 500 = 182,500: possible from day 10" },
  { id: "X23", group: "unclear", state: "quoted", say: "Safsaf: 200", read: says("plan", { plans: [{ pieces: 200 }] }), words: "", expect: { asks: true } },
  { id: "X24", group: "unclear", state: "quoted", say: "If one of the partners manages just 40, is the order lost?", read: says("plan", { plans: [{ pieces: 40 }] }), words: "", expect: { asks: true } },
];
