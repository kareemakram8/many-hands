// Stands in for Anthropic's Messages API in tests. It uses the same scripted model as the
// other tests, and it is strict: a request that Anthropic's documentation does not allow gets
// an error here too. It is written from the documentation, so it is not proof that the real
// API accepts our requests. Only the pilot run can show that.
import http from "node:http";
import { createHash } from "node:crypto";
import { decide } from "./mock-model.mjs";
const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 40);
const FIELDS = ["model", "max_tokens", "stream", "output_config", "system", "messages", "tools", "tool_choice"];
const BLOCKS = { text: ["type", "text"], tool_use: ["type", "id", "name", "input"], tool_result: ["type", "tool_use_id", "content"], thinking: ["type", "thinking", "signature"] };
// A signature belongs to everything that came before its block, as in the real API.
const sign = (body, before) => `sig-${hash([body.system, body.tools ?? null, before])}`;

export function problemWith(body, headers) {
  if (!headers["x-api-key"]) return "x-api-key header is required";
  if (headers.authorization) return "authorization is not used here";
  if (headers["anthropic-version"] !== "2023-06-01") return "anthropic-version header is required";
  const extra = Object.keys(body).filter((name) => !FIELDS.includes(name));
  if (extra.length) return `${extra.join()}: Extra inputs are not permitted`;
  if (body.model !== "claude-sonnet-5-6" || !Number.isInteger(body.max_tokens) || body.stream !== true || typeof body.system !== "string" || !["low", "medium", "high"].includes(body.output_config?.effort)) return "a main field is wrong";
  for (const tool of body.tools ?? []) if (!/^[a-zA-Z0-9_-]{1,128}$/.test(tool.name) || tool.input_schema?.type !== "object" || Object.keys(tool).join() !== "name,description,input_schema") return `tools: ${tool.name} is wrong`;
  let waiting = [];
  for (const [index, { role, content, ...rest }] of body.messages.entries()) {
    const at = `messages.${index}`;
    if (Object.keys(rest).length || role !== (index % 2 ? "assistant" : "user")) return `${at}: roles must alternate, and the first is user`;
    if (!Array.isArray(content) || !content.length) return `${at}: content is empty`;
    for (const [place, block] of content.entries()) {
      if (!BLOCKS[block.type] || Object.keys(block).some((name) => !BLOCKS[block.type].includes(name))) return `${at}.content.${place}: ${block.type} has a wrong field`;
      if (block.type === "text" && !block.text.trim()) return `${at}: text content blocks must be non-empty`;
      if (block.type === "tool_use" && (role !== "assistant" || typeof block.input !== "object")) return `${at}: tool_use is wrong`;
      if (block.type === "thinking" && block.signature !== sign(body, body.messages.slice(0, index))) return `${at}.content.${place}: Invalid \`signature\` in \`thinking\` block`;
    }
    const results = content.filter((block) => block.type === "tool_result").map((block) => block.tool_use_id);
    if (results.join() !== waiting.join() || content.slice(0, results.length).some((block) => block.type !== "tool_result")) return `${at}: every tool_use needs its tool_result, first and directly after it`;
    waiting = content.filter((block) => block.type === "tool_use").map((block) => block.id);
    if (waiting.length && content[0].type !== "thinking") return `${at}: the thinking block did not come back`;
  }
  return body.messages.at(-1)?.role === "user" ? null : "the last message must be from the user";
}

// The kit's shape again, for the scripted model.
const asChat = (body) => ({ messages: [{ role: "system", content: body.system }, ...body.messages.flatMap(({ role, content }) => content.flatMap((block) => (block.type === "text" ? [{ role, content: block.text }] : block.type === "tool_result" ? [{ role: "tool", tool_call_id: block.tool_use_id, content: block.content ?? "" }] : [])))], tools: (body.tools ?? []).map((tool) => ({ function: { name: tool.name } })) });

export function startAnthropic(port) {
  const server = http.createServer(async (request, response) => {
    let text = "";
    for await (const part of request) text += part;
    const body = JSON.parse(text), problem = request.url !== "/v1/messages" ? "wrong address" : problemWith(body, request.headers);
    server.seen.push({ body, problem });
    response.setHeader("request-id", `req_scripted_${server.seen.length}`);
    if (problem) { response.writeHead(400, { "Content-Type": "application/json" }); return response.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: problem } })); }
    const { calls, text: words } = decide(asChat(body));
    response.writeHead(200, { "Content-Type": "text/event-stream" });
    const input = Math.ceil(text.length / 4);
    const events = [["message_start", { message: { id: `msg_${server.seen.length}`, type: "message", role: "assistant", content: [], model: body.model, stop_reason: null, usage: { input_tokens: input, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 1 } } }], ["ping", {}],
      ["content_block_start", { index: 0, content_block: { type: "thinking", thinking: "", signature: "" } }], ["content_block_delta", { index: 0, delta: { type: "thinking_delta", thinking: "" } }], ["content_block_delta", { index: 0, delta: { type: "signature_delta", signature: sign(body, body.messages) } }], ["content_block_stop", { index: 0 }]];
    let index = 1;
    if (words || calls.length) { events.push(["content_block_start", { index, content_block: { type: "text", text: "" } }]); for (const piece of (words || "Let me look.").match(/.{1,25}/gs)) events.push(["content_block_delta", { index, delta: { type: "text_delta", text: piece } }]); events.push(["content_block_stop", { index }]); index += 1; }
    for (const [name, args] of calls) {
      const json = JSON.stringify(args), half = Math.floor(json.length / 2);
      events.push(["content_block_start", { index, content_block: { type: "tool_use", id: `toolu_${server.seen.length}_${index}`, name, input: {} } }], ...(json === "{}" ? [["content_block_delta", { index, delta: { type: "input_json_delta", partial_json: "" } }]] : [json.slice(0, half), json.slice(half)].map((piece) => ["content_block_delta", { index, delta: { type: "input_json_delta", partial_json: piece } }])), ["content_block_stop", { index }]);
      index += 1;
    }
    events.push(["message_delta", { delta: { stop_reason: calls.length ? "tool_use" : "end_turn", stop_sequence: null }, usage: { output_tokens: 60, output_tokens_details: { thinking_tokens: 12 } } }], ["message_stop", {}]);
    const stream = events.map(([type, data]) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`).join("");
    // Cut in places that have nothing to do with the lines, as a real network does.
    for (let from = 0; from < stream.length; from += 700) response.write(stream.slice(from, from + 700));
    response.end();
  });
  server.seen = [];
  return server.listen(port, "127.0.0.1");
}
