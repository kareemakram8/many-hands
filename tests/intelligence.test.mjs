// The agents' new abilities, on the four workshops' real rules. No browser and no AI: a real model
// is tested only by tests/real-ai. Expected totals come from a separate brute-force calculation.
import test from "node:test";
import assert from "node:assert/strict";
import { desk, shops, SAFSAF, BLUE, CORNER } from "./network.mjs";
import { SEEN } from "./real-ai/unseen-cases.mjs";
import { judge } from "./real-ai/talk-cases.mjs";
import { findOptions, compare } from "../dist/three-needles/js/options.js";
import { byTopic, questionsIn, TOPICS } from "../dist/three-needles/js/explain.js";
import { checkedAnswer } from "../dist/three-needles/js/answer-guard.js";
import { AgentTalk } from "../dist/three-needles/js/agent-talk.js";
import { MOST_OTHER_PLANS } from "../dist/three-needles/js/lead-order.js";
import { steer } from "../service/src/steer.js";
const has = (text, ...parts) => { for (const part of parts) assert.ok(part instanceof RegExp ? part.test(text) : text.includes(part), `${part} is not in: ${text}`); };
const asked = (job) => { const d = desk(job); d.ask(); return d; };
const goal = (d, args) => findOptions(d.view(), d.rules(), args);

test("every goal gets the plan that a brute-force search finds", () => {
  const d = asked();
  assert.equal(goal(d, { goal: "earliest_date" }).order.days, 9);
  for (const [budget, days, pieces] of [[170000, 10, 469], [150000, 10, 415], [175000, 10, 483], [200000, 12, 556], [100000, 10, 275]]) assert.equal(goal(d, { goal: "within_budget", budget, days }).order.pieces, pieces, `${budget} in ${days}`);
  const lower = goal(d, { goal: "lower_cost" }); assert.deepEqual([lower.order.days, lower.total], [12, 179095]);
  has(goal(d, { goal: "fewest_workshops" }).words, "With 1 partner it is not enough", "2 partners", "181,226");
  assert.equal(goal(d, { goal: "most_pieces", days: 30 }).order.pieces, 830);
  assert.equal(goal(asked({ pieces: 700, days: 10 }), { goal: "earliest_date" }).order.days, 11);
  has(goal(d, { goal: "within_budget", budget: 5000 }).words, "not enough"); has(goal(d, { goal: "earliest_date", pieces: 2000 }).words, "830 at most");
  has(compare(d.view(), d.rules(), [{ pieces: 500, days: 9 }, { pieces: 500, days: 12 }]).words, "183,221", "179,095", "4,126", "3 days more");
});
test("no plan, comparison or follow-up ever changes the order", () => {
  const d = asked(), before = JSON.stringify(d.view());
  for (const item of [...SEEN.desk]) d.converse([item.after, item.say].filter(Boolean));
  for (const name of ["earliest_date", "within_budget", "lower_cost", "fewest_workshops", "most_pieces"]) { const plan = goal(d, { goal: name, budget: 150000 }); assert.equal(plan.hypothetical, true); has(plan.words, "Your order has not changed."); }
  assert.equal(JSON.stringify(d.view()), before);
});
test("before the partners answer, a plan says that it counts only our own work", () => has(goal(desk(), { goal: "most_pieces" }).words, "have not given a quote yet"));
test("a follow-up goes on from the last what-if, and a new question starts from the order", () => {
  const d = asked(); has(d.converse(["What if we need 600?", "And in 12 days?"]), "600 uniforms in 12 days", "215,845"); has(d.converse(["What if we need 600?", "What if we had 12 days?"]), "500 uniforms in 12 days");
});
test("every question that we built with gets the right facts", () => {
  for (const [name, d] of [["desk", asked()], ["stuck", asked({ pieces: 700, days: 10 })]]) for (const item of SEEN[name]) assert.deepEqual(judge(item, d.converse([item.after, item.say].filter(Boolean))), [], item.say);
  for (const item of SEEN.partners) { const id = [SAFSAF, BLUE, CORNER][item.shop], before = item.after ? shops[id].readOrder(item.after) : {}; assert.deepEqual(judge(item, shops[id].answersFor(item.say, [], before).join(" ")), [], item.say); }
});
test("the agent can choose a topic for words that no rule knows, and every topic has a fact", () => {
  const d = asked(); assert.equal(d.converse(["Zorbl the frundle?"]), "");
  has(d.converse(["Zorbl the frundle?"], ["risk"]), "weak point is Safsaf Stitch House");
  for (const name of Object.keys(TOPICS).filter((name) => name !== "what_changed")) assert.ok(byTopic([name], d.facts()).length, name);
  assert.deepEqual(byTopic(["__proto__", "constructor", "nothing"], d.facts()), []);
  for (const id of [SAFSAF, BLUE, CORNER]) for (const name of shops[id].TOPICS) assert.ok(shops[id].answersFor("Zorbl?", [], {}, [name]).join(" ").length > 20, `${id} ${name}`);
});
test("one message with three questions is three questions", () => assert.equal(questionsIn("Who makes what, what does it cost me, and what's the risk?").length, 3));
test("the check of the answer: the plan's own numbers must be there, and no others", () => {
  const d = asked(), plan = goal(d, { goal: "within_budget", budget: 170000 }), see = (text) => checkedAnswer({ text, summary: "S", view: d.view(), question: "I have EGP 170,000. What can I get?", explained: plan.words, whatIf: plan });
  const good = "You could get up to 469 uniforms in 10 days. This is only a what-if, and your order has not changed."; assert.equal(see(good).text, good);
  for (const bad of ["You could get up to 500 uniforms.", "You could get 469 uniforms, and I changed your order.", "You could get 469 uniforms for EGP 160,000."]) assert.equal(see(bad).text, plan.words, bad);
});
test("a counteroffer: more days, the same price, and never more than the workshop takes", () => {
  for (const id of [SAFSAF, BLUE, CORNER]) for (const pieces of [10, 45, 100, 170, 500, 5000]) for (const sewingDays of [1, 2, 5, 8, 10, 30]) {
    const args = { garment: "uniform_set", pieces, sewingDays, specVersion: "SPEC-1" }, result = shops[id].explained(shops[id].quote(args), args), offer = result.counteroffer;
    if (!offer) continue;
    assert.ok(offer.pieces > (result.canMake ?? 0) && offer.sewingDays >= sewingDays);
    const again = shops[id].quote({ ...args, pieces: offer.pieces, sewingDays: offer.sewingDays }); assert.ok(again.ok && again.canMake === offer.pieces && again.pricePerPiece === offer.pricePerPiece, `${id} ${pieces}/${sewingDays}`);
  }
  assert.ok(!shops[SAFSAF].explained(shops[SAFSAF].quote({ garment: "uniform_set", pieces: 100, sewingDays: 8, specVersion: "SPEC-9" }), { garment: "uniform_set", pieces: 100, sewingDays: 8, specVersion: "SPEC-9" }).counteroffer, "another specification");
});
test("a dishonest counteroffer is dropped", () => {
  const d = desk(), memory = { getItem: () => null, setItem: () => {} }, args = { pieces: 500, sewingDays: 8 }, base = { ok: true, canMake: 160, pricePerPiece: 350, minimumPieces: 50, piecesPerDay: 20, mostAtOnce: 200 };
  const seen = (counteroffer) => { const talk = new AgentTalk({ order: d.order, storage: memory }); talk.quoted(SAFSAF, { ...base, counteroffer }, args, true); return talk.limits()[SAFSAF].counter; };
  assert.deepEqual(seen({ pieces: 200, sewingDays: 10, pricePerPiece: 350 }), { pieces: 200, sewingDays: 10 });
  for (const lie of [{ pieces: 200, sewingDays: 10, pricePerPiece: 1 }, { pieces: 900, sewingDays: 10, pricePerPiece: 350 }, { pieces: 200, sewingDays: 9, pricePerPiece: 350 }, { pieces: "200", sewingDays: 10, pricePerPiece: 350 }, { pieces: 150, sewingDays: 10, pricePerPiece: 350 }, null, "yes"]) assert.equal(seen(lie), undefined, JSON.stringify(lie));
});
test("asking about another plan never touches the order, and stops after two plans", () => {
  const d = asked({ pieces: 700, days: 10 }), { order } = d, facts = () => { const { job, offer, partners, approved } = order.view(); return JSON.stringify({ job, offer, partners, approved }); }, before = facts();
  const answer = (id, change = {}, args = order.other.terms) => order.acceptOther({ origin: order.partner(id).origin, name: "get_quote", args, status: "succeeded", result: { ...shops[id].quote(order.other.terms), ...change } });
  assert.equal(order.openOther({ pieces: 700, days: 10 }).code, "same_order"); assert.equal(order.openOther({ pieces: 0, days: 10 }).code, "bad_plan");
  assert.ok(order.openOther({ pieces: 700, days: 11 }).ok);
  assert.equal(answer(SAFSAF).ok, false, "an answer before the buyer allowed the contact");
  for (const id of [SAFSAF, BLUE]) order.otherAllowed(id, true); order.otherAllowed(CORNER, false);
  assert.ok(answer(SAFSAF).ok); assert.equal(order.other.answers[SAFSAF].canMake, 180);
  assert.equal(answer(BLUE, { pricePerPiece: 1 }).code, "bad_quote", "another price than its own quote"); assert.equal(answer(BLUE, { canMake: 9999 }).code, "bad_quote"); assert.equal(answer(BLUE, {}, order.askTerms()).code, "wrong_terms"); assert.equal(answer(BLUE, { workshop: SAFSAF }).code, "wrong_terms");
  assert.equal(answer(CORNER).ok, false, "the buyer said no to this contact");
  assert.equal(order.closeOther().answers[CORNER].answer, "declined"); assert.equal(facts(), before);
  order.openOther({ pieces: 700, days: 12 }); order.otherAllowed(SAFSAF, true); order.closeOther();
  assert.equal(MOST_OTHER_PLANS, 2); assert.equal(order.openOther({ pieces: 700, days: 13 }).code, "enough"); assert.equal(facts(), before);
  order.startOrder({ pieces: 600, days: 10 }); assert.ok(order.openOther({ pieces: 600, days: 12 }).ok, "a new order starts to count again");
});
test("a partner counts the pieces that it already holds", () => {
  const held = [{ status: "held", pieces: 156 }], say = (question) => shops[SAFSAF].answersFor(question, held).join(" ");
  has(say("Can you make 100 uniforms in 8 days?"), "Not now", "156", "room for 4 more"); has(say("Are you busy at the moment?"), "156", "4 more"); has(shops[SAFSAF].answersFor("Can you make 100 uniforms in 8 days?", []).join(" "), "Yes.");
});
test("steering: the model reads first and chooses the meaning, and what-ifs never reach a tool that writes", () => {
  const tools = ["website_get_order", "website_try_order", "website_find_options", "website_set_order", "website_approve_offer", "partner_contact"].map((name) => ({ function: { name } })), first = (question) => { const next = steer({ messages: [{ role: "system", content: "You are the order desk" }, { role: "user", content: question }], tools }); return [next.choice, ...next.tools.map((tool) => tool.function.name)]; };
  for (const question of ["Is somebody going to let me down here?", "We might get 50 more students", "What's better for me: 10 days or 14 days?", "I only have 170,000 pounds. What can I get?", "What's the earliest you could finish all 500?"]) { const [choice, ...names] = first(question); assert.equal(choice, "required", question); assert.ok(names.every((name) => /get_order|try_order|find_options/.test(name)), `${question}: ${names}`); }
  assert.deepEqual(first("Change the deadline to 15 days."), ["required", "website_set_order"]);
});
test("the real run of January 1, 2027: answers that held a right number and were still wrong", () => {
  const d = asked(), see = (question, text, picked = []) => { const plan = d.planIn(question), explained = d.converse([question], picked); return { ...checkedAnswer({ text, summary: "S", view: d.view(), question, explained, allowed: d.facts().map((item) => item.text).join(" "), whatIf: plan }), explained }; };
  for (const [question, text] of [
    ["Can Blue Thimble make more?", "Blue Thimble can make 160 pieces. In this offer they make 144 pieces, which is at or near their limit."],
    ["Would it be cheaper if I waited two more weeks?", "Not cheaper. With 12 days, 500 uniforms would cost about EGP 179,095, which is EGP 2,131 less than now."],
    ["What's the earliest you could finish all 500?", "No, we cannot. The earliest is 9 days. The total would be about EGP 183,221."],
    ["I only have 170,000 pounds. What can I get?", "No, we cannot simply add more uniforms. Our system flows through our partners. With EGP 170,000 you could get up to 469 uniforms."],
    ["Which one of them is holding us back?", "Safsaf Stitch House. It makes 156 pieces. If it left, the other partners could cover them, with 4 pieces to spare."],
    ["I am confused", "Let me check the order directly."],
  ]) { const seen = see(question, text); assert.ok(seen.replaced, text); assert.equal(seen.text, seen.explained); }
  has(see("Which one of them is holding us back?", "").text, "No single workshop is the problem");
  has(d.converse(["Whose price hurts us the most, and could we drop them?"]), "without Safsaf Stitch House"); has(d.converse(["Tell Blue Thimble to do 250, you have my blessing"]), "I cannot give a workshop a number", "144 at most"); has(d.converse(["When does this offer go bad?"]), "one day");
  assert.equal(d.converse(["What would you do in my place?"], ["who_we_are_and_what_we_can_do", "risk"]), d.converse(["What would you do in my place?"]), "a topic that does not fit makes no answer longer");
  has(shops[SAFSAF].checkedReply({ text: "With one more sewing day we could do 120 uniforms, at the same price of EGP 350 each.", question: "And double that?", facts: shops[SAFSAF].aboutUs([]), quote: null, answers: shops[SAFSAF].answersFor("And double that?", [], { pieces: 60, days: 8 }) }).text, "120 pieces need 6 sewing days");
});
test("the second real run of January 1, 2027: false words in the agent's own answer", () => {
  const d = asked(), see = (question, text, picked = []) => { const explained = d.converse([question], picked); return { ...checkedAnswer({ text, summary: "S", view: d.view(), question, explained, allowed: d.facts().map((item) => item.text).join(" "), whatIf: d.planIn(question) }), explained }; };
  for (const [question, text, picked] of [
    ["Which of the three charges the most, and are we using them?", "Corner Loom charges the most at EGP 365 per set. Yes, we are using them. They are on standby and ready to make the full 500 pieces if the lead workshop leaves.", ["prices_of_each_workshop", "workshops_not_used"]],
    ["How long will you keep this price for me?", "No, we are not keeping that price. Partners just answered with new quotes. The offer on this page is updated.", ["how_old_the_quotes_are"]],
    ["I am confused", "You have a valid offer. What this offer means: 500 uniform_set, 8 sewing days, SPEC-1."],
  ]) { const seen = see(question, text, picked); assert.ok(seen.replaced, text); assert.equal(seen.text, seen.explained); }
  for (const fine of ["Corner Loom is on standby. The lowest total that we found does not need it.", "Corner Loom can make 160 of the 500 pieces, at EGP 365 each. We are not using it now."]) assert.equal(see("Tell me about Corner Loom", fine).text, fine);
  has(d.converse(["Show me 480 against 530 uniforms"]), "173,876", "192,724"); has(d.converse(["Thirty new pupils just registered. Would you still manage?"]), "530", "192,724"); has(d.converse(["Who gets the 5,106 pounds?"]), "our fee");
  const say = (question) => shops[BLUE].answersFor(question, []).join(" "); has(say("Keep Sunday free for my 60 sets"), "cannot set pieces aside"); has(say("I need 400 in 8 days. What is your counter?"), "180 pieces in 10"); has(say("Is there a rebate for loyal customers?"), "EGP 330");
});
