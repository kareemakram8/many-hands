import test from "node:test";
import assert from "node:assert/strict";
import { MOST, steer } from "../src/steer.js";
const tools = (...names) => names.map((name) => ({ type: "function", function: { name } }));
const call = (...names) => ({ role: "assistant", content: null, tool_calls: names.map((name) => ({ id: name, function: { name, arguments: "{}" } })) });
const answer = { role: "tool", content: "x" };
const see = (system, list, ...more) => { const { tools: left, choice } = steer({ messages: [{ role: "system", content: system }, ...more], tools: tools(...list) }); return [left.map((tool) => tool.function.name), choice]; };
const user = (content) => ({ role: "user", content });

const DESK = "You are the order desk of Three Needles Cooperative, a", DESK_TOOLS = ["website_get_order", "website_set_order", "website_approve_offer", "partner_contact", "render_cruse"];
const BUTTON = user("Please ask your partner workshops for quotes: 500 uniform sets, 8 sewing days, specification SPEC-1.");
test("the button always reaches the agent that asks partners, one time", () => {
  assert.deepEqual(see(DESK, DESK_TOOLS, BUTTON), [["partner_contact"], "required"]);
  assert.deepEqual(see(DESK, DESK_TOOLS, BUTTON, call("partner_contact"), answer), [[], "none"]);
  // An older turn does not count for the new one.
  assert.deepEqual(see(DESK, DESK_TOOLS, BUTTON, call("partner_contact"), answer, { role: "assistant", content: "Done" }, BUTTON), [["partner_contact"], "required"]);
});
test("every partner is asked one time, also when the model asks them one by one", () => {
  const system = "You contact partner workshops for Three Needles Cooperative's order desk.", list = ["website_get_order", "safsaf", "blue", "corner", "render_cruse"], ask = user("500 uniform_set, 8 sewing days, SPEC-1");
  assert.deepEqual(see(system, list, ask), [["safsaf", "blue", "corner"], "required"]);
  assert.deepEqual(see(system, list, ask, call("blue"), answer), [["safsaf", "corner"], "required"]);
  assert.deepEqual(see(system, list, ask, call("blue", "safsaf"), answer, answer, call("corner"), answer), [[], "none"]);
});
test("a partner answers a request for a quote with its own quote", () => {
  const system = "You are the assistant of Blue Thimble, a small workshop", list = ["website_get_workshop", "website_get_quote", "render_cruse"];
  assert.deepEqual(see(system, list, user("500 uniform_set, 8 sewing days, SPEC-1: how many?")), [["website_get_quote"], "required"]);
  assert.deepEqual(see(system, list, user("500 uniform_set, 8 sewing days, SPEC-1: how many?"), call("website_get_quote"), answer), [[], "none"]);
  assert.deepEqual(see(system, list, user("What is your minimum order?")), [["website_get_workshop"], "required"]);
});
test("other questions: a new order opens the change, and partners are contacted only when the buyer speaks of them", () => {
  assert.deepEqual(see(DESK, DESK_TOOLS, user("We need 280 uniforms in 12 days. Can you do it?")), [["website_set_order"], "required"]);
  const without = DESK_TOOLS.filter((name) => name !== "partner_contact");
  for (const words of ["Can you embroider our school crest?", "Can I pay you 1,000 EGP by card here now?", "Approve the offer.", "Change it, please."]) assert.deepEqual(see(DESK, DESK_TOOLS, user(words)), [without, "auto"], words);
  assert.deepEqual(see(DESK, DESK_TOOLS, user("We need 280 uniforms in 12 days."), call("website_set_order"), answer), [without, "auto"]);
  const own = user("Please ask your partner workshops for quotes, then tell me who makes how many.");
  assert.deepEqual(see(DESK, DESK_TOOLS, own), [["website_get_order"], "required"]);
  assert.deepEqual(see(DESK, DESK_TOOLS, own, call("website_get_order"), answer), [["partner_contact"], "required"]);
  assert.deepEqual(see(DESK, DESK_TOOLS, own, call("website_get_order"), answer, call("partner_contact"), answer), [DESK_TOOLS.filter((name) => name !== "partner_contact"), "auto"]);
  assert.deepEqual(see(DESK, DESK_TOOLS, user("Please also ask Golden Needle Workshop in Alexandria for a quote.")), [DESK_TOOLS, "auto"]);
});
test("a question about the order reads the order first, then answers, and starts nothing", () => {
  for (const words of ["Are my uniforms reserved now?", "Why does it take 10 days?", "Why do you need partner workshops?", "Which partner is the cheapest?", "What happens if Blue Thimble leaves?", "Why can Safsaf Stitch House not make more?", "Do I have to approve again?"]) {
    assert.deepEqual(see(DESK, DESK_TOOLS, user(words)), [["website_get_order"], "required"], words);
    assert.deepEqual(see(DESK, DESK_TOOLS, user(words), call("website_get_order"), answer), [[], "none"], words);
  }
  for (const words of ["Can you change the order to 300 pieces?", "Approve the offer."]) assert.notEqual(see(DESK, DESK_TOOLS, user(words), call("website_get_order"), answer)[1], "none", words);
});
test("nothing new is ever offered, and nothing is required that is not there", () => {
  assert.deepEqual(see(DESK, ["website_get_order"], BUTTON), [["website_get_order"], "auto"]);
  assert.deepEqual(steer({ messages: [{ role: "system", content: DESK }, BUTTON], tools: [] }), { tools: [], choice: "auto", most: MOST.free });
});
test("each step has its own short limit", () => {
  const limit = (...more) => steer({ messages: [{ role: "system", content: DESK }, ...more], tools: tools(...DESK_TOOLS) }).most;
  assert.deepEqual([limit(BUTTON), limit(BUTTON, call("partner_contact"), answer), limit(user("Why?"))], [500, 160, 900]);
});
