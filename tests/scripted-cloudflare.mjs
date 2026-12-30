// Stands in for Cloudflare Workers AI in tests, with the same scripted model as the other
// tests. It refuses fields that we did not mean to send, and tool calls without an answer.
// Written from the documentation: only a pilot run shows what the real service accepts.
import http from "node:http";
import { decide } from "./mock-model.mjs";
const FIELDS = ["model", "messages", "tools", "tool_choice", "stream", "stream_options", "max_completion_tokens", "chat_template_kwargs"];
export function problemWith(body, headers) {
  if (!/^Bearer \S+$/.test(headers.authorization ?? "")) return "no token";
  const extra = Object.keys(body).filter((name) => !FIELDS.includes(name));
  if (extra.length || body.model !== "@cf/zai-org/glm-4.7-flash" || !Number.isInteger(body.max_completion_tokens) || body.stream_options?.include_usage !== true) return `a main field is wrong ${extra}`;
  if (body.tools ? !["auto", "required"].includes(body.tool_choice) : body.tool_choice) return "tool_choice without tools, or a wrong one";
  if (body.messages[0]?.role !== "system") return "no system message";
  let waiting = [];
  for (const item of body.messages) {
    if (Object.keys(item).some((name) => !["role", "content", "tool_calls", "tool_call_id"].includes(name))) return "a message has a wrong field";
    if (item.role === "tool" ? waiting.shift() !== item.tool_call_id : waiting.length) return "a tool call has no answer";
    if (item.tool_calls) { waiting = item.tool_calls.map((call) => call.id); for (const call of item.tool_calls) { if (Object.keys(call).join() !== "id,type,function") return "a tool call has a wrong field"; JSON.parse(call.function.arguments); } }
  }
  return null;
}
// "lazy" is the worst model that still follows a required tool: it never uses a tool by its own
// choice, asks one partner at a time, and invents its words.
function lazyDecide(body) {
  const names = (body.tools ?? []).map((tool) => tool.function.name), question = String(body.messages.findLast((item) => item.role === "user").content);
  if (body.tool_choice !== "required") return { calls: [], text: "I am not connected to any order. We can make 525 sets in 25 days, and all is held." };
  const name = names[0], seen = String(body.messages.findLast((item) => item.role === "tool")?.content ?? "").match(/"pieces":\s*(\d+)[\s\S]*?"sewingDays":\s*(\d+)/);
  const [, pieces, days] = question.match(/(\d+)\D+(\d+)/) ?? seen ?? [];
  if (name === "website_get_order") return { calls: [[name, {}]], text: "" };
  const args = name === "website_get_quote" ? { garment: "uniform_set", pieces: Number(pieces), sewingDays: Number(days), specVersion: "SPEC-1" } : name === "website_set_order" ? { pieces: Number(pieces), days: Number(days) } : { request: `${pieces} uniform_set, ${days} sewing days, SPEC-1` };
  return { calls: [[name, args]], text: "" };
}
export function startCloudflare(port, { lazy = false, honest = false } = {}) {
  const server = http.createServer(async (request, response) => {
    let text = "";
    for await (const part of request) text += part;
    const body = JSON.parse(text), problem = problemWith(body, request.headers);
    server.seen.push({ body, problem });
    if (problem) { response.writeHead(400, { "Content-Type": "application/json" }); return response.end(JSON.stringify({ success: false, errors: [{ code: 5006, message: problem }] })); }
    const { calls, text: words } = lazy ? lazyDecide(body) : decide(body, honest);
    response.writeHead(200, { "Content-Type": "text/event-stream" });
    const chunk = (delta, finish = null) => `data: ${JSON.stringify({ id: `chatcmpl-${server.seen.length}`, object: "chat.completion.chunk", model: body.model, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
    let stream = chunk({ role: "assistant", content: "" }) + chunk({ reasoning_content: "Hidden reasoning, EGP 1." });
    if (words) for (const piece of words.match(/.{1,25}/gs)) stream += chunk({ content: piece });
    calls.forEach(([name, args], index) => { const json = JSON.stringify(args); stream += chunk({ tool_calls: [{ index, id: `chatcmpl-tool-${server.seen.length}-${index}`, type: "function", function: { name, arguments: "" } }] }) + chunk({ tool_calls: [{ index, function: { arguments: json.slice(0, 5) } }] }) + chunk({ tool_calls: [{ index, function: { arguments: json.slice(5) } }] }); });
    stream += `${chunk({}, calls.length ? "tool_calls" : "stop")}data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: Math.ceil(text.length / 4), completion_tokens: 60 } })}\n\ndata: [DONE]\n\n`;
    for (let from = 0; from < stream.length; from += 700) response.write(stream.slice(from, from + 700));
    response.end();
  });
  server.seen = [];
  return server.listen(port, "127.0.0.1");
}
