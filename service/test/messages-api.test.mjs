// The translation between the pages and Anthropic's Messages API, without a network.
import test from "node:test";
import assert from "node:assert/strict";
import { AnswerReader, ENDINGS, toMessagesApi } from "../src/messages-api.js";
import { cleanRequest, costOf, highestCost } from "../src/rules.js";
import { PROVIDERS } from "../src/providers.js";
const provider = PROVIDERS.anthropic, set = { model: provider.model, effort: provider.effort, maxOutput: 4096 };
const tool = (name) => ({ type: "function", function: { name, description: `Does ${name}.`, parameters: { type: "object", properties: { request: { type: "string" } }, required: ["request"] } } });
const line = (type, data = {}) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
const started = line("message_start", { message: { id: "msg_9", model: "claude-sonnet-5-6", usage: { input_tokens: 100, output_tokens: 1 } } });
const ended = (stop, output = 50) => line("message_delta", { delta: { stop_reason: stop }, usage: { output_tokens: output, output_tokens_details: { thinking_tokens: 20 } } }) + line("message_stop");
const use = (index, id, name, json) => line("content_block_start", { index, content_block: { type: "tool_use", id, name, input: {} } }) + [json.slice(0, 4), json.slice(4)].map((part) => line("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: part } })).join("") + line("content_block_stop", { index });
const think = (index, signature) => line("content_block_start", { index, content_block: { type: "thinking", thinking: "", signature: "" } }) + line("content_block_delta", { index, delta: { type: "thinking_delta", thinking: "" } }) + line("content_block_delta", { index, delta: { type: "signature_delta", signature } }) + line("content_block_stop", { index });
const say = (index, text) => line("content_block_start", { index, content_block: { type: "text", text: "" } }) + line("content_block_delta", { index, delta: { type: "text_delta", text } }) + line("content_block_stop", { index });
const readAll = (stream, size = 7) => { const reader = new AnswerReader(), bytes = new TextEncoder().encode(stream); let out = ""; for (let from = 0; from < bytes.length; from += size) out += reader.read(bytes.slice(from, from + size)); out += reader.end(); return { reader, out, chunks: out.split("\n\n").filter((item) => item.startsWith("data: {")).map((item) => JSON.parse(item.slice(6))) }; };

// Puts the chunks together exactly as the kit does (runtime/llm.js).
const likeTheKit = (chunks) => { let content = ""; const calls = []; for (const chunk of chunks) { const delta = chunk.choices[0]?.delta ?? {}; content += delta.content ?? ""; for (const piece of delta.tool_calls ?? []) { const call = (calls[piece.index] ??= { id: piece.id, type: "function", function: { name: "", arguments: "" } }); if (piece.id) call.id = piece.id; call.function.name += piece.function?.name ?? ""; call.function.arguments += piece.function?.arguments ?? ""; if (piece.extra_content) call.extra_content = piece.extra_content; } } return { role: "assistant", content: content || null, tool_calls: calls }; };

test("a whole turn: thinking, words and three calls go out and come back unchanged, in the same order", () => {
  const stream = started + line("ping") + think(0, "SIG-é-1") + say(1, "I ask them. ✂") + use(2, "toolu_a", "safsaf", '{"request":"500"}') + think(3, "SIG-2") + use(4, "toolu_b", "blue", '{"request":"500"}') + use(5, "toolu_c", "corner", "{}") + ended("tool_use");
  for (const size of [1, 7, 100000]) {
    const { reader, chunks } = readAll(stream, size);
    const back = likeTheKit(chunks);
    assert.deepEqual(back.tool_calls.map((call) => [call.id, call.function.name, call.function.arguments]), [["toolu_a", "safsaf", '{"request":"500"}'], ["toolu_b", "blue", '{"request":"500"}'], ["toolu_c", "corner", "{}"]]);
    assert.equal(chunks.find((chunk) => chunk.choices[0]?.finish_reason).choices[0].finish_reason, "tool_calls");
    assert.deepEqual([reader.usage, reader.stop, reader.model, reader.thinkingTokens, reader.finished, reader.failed], [{ input: 100, cacheWrite: 0, cacheRead: 0, output: 50 }, "tool_use", "claude-sonnet-5-6", 20, true, null]);
    const next = toMessagesApi({ messages: [{ role: "system", content: "S" }, { role: "user", content: "U" }, JSON.parse(JSON.stringify(back)), ...["toolu_a", "toolu_b", "toolu_c"].map((id) => ({ role: "tool", tool_call_id: id, name: "x", content: id === "toolu_c" ? "" : `answer ${id}` }))], tools: [tool("safsaf")] }, set);
    assert.deepEqual(next.messages, [
      { role: "user", content: [{ type: "text", text: "U" }] },
      { role: "assistant", content: [{ type: "thinking", thinking: "", signature: "SIG-é-1" }, { type: "text", text: "I ask them. ✂" }, { type: "tool_use", id: "toolu_a", name: "safsaf", input: { request: "500" } }, { type: "thinking", thinking: "", signature: "SIG-2" }, { type: "tool_use", id: "toolu_b", name: "blue", input: { request: "500" } }, { type: "tool_use", id: "toolu_c", name: "corner", input: {} }] },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "toolu_a", content: "answer toolu_a" }, { type: "tool_result", tool_use_id: "toolu_b", content: "answer toolu_b" }, { type: "tool_result", tool_use_id: "toolu_c" }] },
    ]);
  }
});

test("the request has Anthropic's shape: system apart, roles that alternate, tools with a schema", () => {
  const body = toMessagesApi({ messages: [{ role: "system", content: "S" }, { role: "user", content: "One" }, { role: "assistant", content: "Two" }, { role: "assistant", content: "" }, { role: "user", content: "Three" }, { role: "user", content: "Four" }, { role: "user", content: "  " }], tools: [tool("a")] }, set);
  assert.deepEqual(body, { model: "claude-sonnet-5-6", max_tokens: 4096, stream: true, output_config: { effort: "medium" }, system: "S", messages: [{ role: "user", content: [{ type: "text", text: "One" }] }, { role: "assistant", content: [{ type: "text", text: "Two" }] }, { role: "user", content: [{ type: "text", text: "Three" }, { type: "text", text: "Four" }] }], tools: [{ name: "a", description: "Does a.", input_schema: tool("a").function.parameters }], tool_choice: { type: "auto" } });
  assert.ok(!("tools" in toMessagesApi({ messages: [{ role: "system", content: "S" }, { role: "user", content: "U" }] }, set)));
});

test("a changed or strange thinking field from a browser is not sent on", () => {
  for (const anthropic of ["text", [{ type: "image", source: {} }], [{ call: 5 }], [{ type: "thinking", thinking: 1, signature: "x" }], Array(50).fill({ call: 0 })]) {
    const { messages } = toMessagesApi({ messages: [{ role: "user", content: "U" }, { role: "assistant", content: null, tool_calls: [{ id: "t", function: { name: "a", arguments: "{}" }, extra_content: { anthropic } }] }, { role: "tool", tool_call_id: "t", content: "r" }] }, set);
    assert.deepEqual(messages[1].content, [{ type: "tool_use", id: "t", name: "a", input: {} }]);
  }
});

test("a tool call that was cut off never runs, and an empty end is explained", () => {
  const cut = started + line("content_block_start", { index: 0, content_block: { type: "tool_use", id: "t", name: "set_order", input: {} } }) + line("content_block_delta", { index: 0, delta: { type: "input_json_delta", partial_json: '{"pieces": 5' } }) + line("content_block_stop", { index: 0 }) + ended("max_tokens");
  const { reader, out, chunks } = readAll(cut);
  assert.deepEqual([reader.tools, likeTheKit(chunks).tool_calls, out.includes(ENDINGS.max_tokens)], [[], [], true]);
  assert.ok(readAll(started + ended("refusal", 3)).out.includes(ENDINGS.refusal));
  assert.ok(readAll(started + ended("end_turn", 1)).out.includes("empty answer"));
});

test("an error after a good start, a broken line or an early end makes the answer fail", () => {
  const half = started + say(0, "Hello");
  for (const [stream, why] of [[half + line("error", { error: { type: "overloaded_error", message: "x" } }), "overloaded_error"], [half + "data: {broken\n\n", "could not be read"], [half, "too early"], ["", "too early"]]) {
    const { reader, out } = readAll(stream);
    assert.ok(reader.failed.includes(why), why);
    assert.ok(!out.includes("[DONE]"));
  }
});

test("money: every kind of token has its own price, and the reservation is never too low", () => {
  assert.equal(costOf(provider.price, { input: 1_000_000 }), 2_000_000);
  assert.equal(costOf(provider.price, { cacheWrite: 1_000_000 }), 2_500_000);
  assert.equal(costOf(provider.price, { cacheRead: 1_000_000 }), 100_000);
  assert.equal(costOf(provider.price, { output: 1_000_000 }), 10_000_000);
  const clean = cleanRequest(JSON.stringify({ model: provider.model, stream: true, messages: [{ role: "system", content: "You are the order desk of Three Needles Cooperative, a" }, { role: "user", content: "أريد ٥٠٠ زي مدرسي" }] }), { provider, maxOutput: 4096 });
  const sent = JSON.stringify(clean);
  assert.ok(highestCost(provider.price, sent, 4096) >= costOf(provider.price, { cacheWrite: new TextEncoder().encode(sent).length, output: 4096 }));
});

// ---- the chat format, for GLM on Cloudflare ----
import { ChatReader, toChatApi } from "../src/chat-api.js";
const chatLine = (delta, finish = null, more = {}) => `data: ${JSON.stringify({ id: "c", model: "glm", choices: [{ index: 0, delta, finish_reason: finish }], ...more })}\n\n`;
const readChat = (stream, size = 9) => { const reader = new ChatReader(), bytes = new TextEncoder().encode(stream); let out = ""; for (let from = 0; from < bytes.length; from += size) out += reader.read(bytes.slice(from, from + size)); out += reader.end(); return { reader, out, chunks: out.split("\n\n").filter((item) => item.startsWith("data: {")).map((item) => JSON.parse(item.slice(6))) }; };
const done = `data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 10, completion_tokens: 5 } })}\n\ndata: [DONE]\n\n`;

test("chat format: tool calls arrive whole, in every way that providers number them", () => {
  const cases = {
    "with numbers, in pieces": chatLine({ tool_calls: [{ index: 0, id: "a", function: { name: "one", arguments: '{"x"' } }] }) + chatLine({ tool_calls: [{ index: 1, id: "b", function: { name: "two", arguments: "" } }] }) + chatLine({ tool_calls: [{ index: 0, function: { arguments: ":1}" } }] }),
    "without numbers": chatLine({ tool_calls: [{ id: "a", function: { name: "one", arguments: '{"x":1}' } }] }) + chatLine({ tool_calls: [{ id: "b", function: { name: "two", arguments: "{}" } }] }),
    "with an object": chatLine({ tool_calls: [{ index: 0, id: "a", function: { name: "one", arguments: { x: 1 } } }, { index: 1, id: "b", function: { name: "two" } }] }),
  };
  for (const [name, stream] of Object.entries(cases)) {
    const { reader, chunks } = readChat(chatLine({ reasoning_content: "hidden" }) + stream + chatLine({}, "tool_calls") + done);
    const calls = likeTheKit(chunks).tool_calls;
    assert.deepEqual([calls.map((call) => [call.id, call.function.name, call.function.arguments]), reader.usage.input, reader.finished], [[["a", "one", '{"x":1}'], ["b", "two", "{}"]], 10, true], name);
  }
});
test("chat format: hidden reasoning, cut calls, errors and early ends never look like an answer", () => {
  assert.ok(!readChat(chatLine({ reasoning_content: "hidden" }) + chatLine({ content: "Yes" }, "stop") + done).out.includes("hidden"));
  const cut = readChat(chatLine({ tool_calls: [{ index: 0, id: "a", function: { name: "one", arguments: '{"x"' } }] }) + chatLine({}, "length") + done);
  assert.ok(cut.reader.tools.length === 0 && cut.out.includes(ENDINGS.max_tokens));
  for (const stream of [chatLine({ content: "Hel" }), `${chatLine({ content: "Hel" })}data: {"errors":[{"code":1}]}\n\n`, "data: {bad\n\n"]) assert.ok(readChat(stream).reader.failed);
});
test("chat format: the request keeps only what we allow", () => {
  const body = toChatApi({ messages: [{ role: "system", content: "S" }, { role: "user", content: "U", name: "x" }, { role: "assistant", content: null, tool_calls: [{ id: "t", type: "function", function: { name: "a", arguments: "" }, extra_content: { anthropic: [] } }] }, { role: "tool", tool_call_id: "t", name: "a", content: "r" }, { role: "assistant", content: "" }] }, { model: "m", maxOutput: 5, extra: {} });
  assert.deepEqual(body.messages, [{ role: "system", content: "S" }, { role: "user", content: "U" }, { role: "assistant", content: null, tool_calls: [{ id: "t", type: "function", function: { name: "a", arguments: "{}" } }] }, { role: "tool", content: "r", tool_call_id: "t" }]);
});
