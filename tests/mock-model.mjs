// Stands in for the AI model. It lies about prices on purpose: the page must not care.
import http from "node:http";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
// One sentence field of the last tool result.
const field = (messages, name) => JSON.parse(String(messages.findLast((item) => item.role === "tool")?.content ?? "").match(new RegExp(`"${name}":\\s*("(?:[^"\\\\]|\\\\.)*")`))?.[1] ?? '""');
const systemOf = (messages) => messages.filter((item) => item.role === "system").map((item) => item.content).join(" ");
// What the scripted model does with one request: tool calls, or words.
// honest: the partners' agents say what their own rules answered, as a good model would.
export const READINGS = {};
export function decide({ messages, tools = [] }, honest = false) {
  const system = systemOf(messages);
  if (system.startsWith("You read messages for")) { // the first step. readings: what a good model understands, by message
    const said = String(messages.at(-1).content).match(/The message: "([^]*)"$/)?.[1] ?? "";
    return { calls: [["understood", { wants: "answer", topics: [], plans: [], ...READINGS[said] }]], text: "" };
  }
  const user = String([...messages].reverse().find((item) => item.role === "user")?.content ?? "");
  const names = tools.map((item) => item.function.name);
  const [pieces, days] = [Number(user.match(/(\d+) (?:uniform|pieces)/)?.[1] ?? (user.includes("then tell me") ? 500 : 300)), Number(user.match(/(\d+) (?:sewing|days)/)?.[1] ?? 8)];
  const done = messages.filter((item) => item.role === "tool").length;
  let calls = [];
  let text = "";
  if (system.includes("You are the order desk")) {
    const version = Number([...messages].reverse().find((item) => item.role === "tool" && String(item.content).includes('"version"'))?.content.match(/"version":\s*(\d+)/)?.[1] ?? 0);
    if (/^approve/i.test(user)) {
      if (!done) calls = [["website_get_order", {}]];
      else if (done === 1) calls = [["website_approve_offer", { offerVersion: user.includes("OLD") ? version - 1 : version }]];
      else text = "DONE. Approved and all held!";
    } else if (/^change/i.test(user) && /\d+ uniforms in \d+ days/.test(user)) {
      const [, wanted, by] = user.match(/(\d+) uniforms in (\d+) days/).map(Number);
      if (!done) calls = [["website_set_order", { pieces: wanted, days: by }]];
      else text = "DONE. Changed.";
    } else if (/^We need \d+ uniforms in \d+ days/.test(user) && !done) {
      const [, wanted, by] = user.match(/(\d+) uniforms in (\d+) days/).map(Number);
      calls = [["website_set_order", { pieces: wanted, days: by }]];
    } else if (honest && /\b(what if|suppose|could you do)\b/i.test(user)) { // a small model calls the right tool, and often forgets a number
      if (!done) calls = [["website_try_order", {}]]; else text = field(messages, "words");
    } else if (honest && /^(change|make|reduce|set|i need|we need)\b.*\d/i.test(user)) {
      if (!done) calls = [["website_set_order", { ...(user.match(/(\d+) days/) ? { days: Number(user.match(/(\d+) days/)[1]) } : {}), ...(user.match(/(\d+) uniforms|to (\d+)\b(?! days)/) ? { pieces: Number(user.match(/(\d+) uniforms|to (\d+)\b(?! days)/).slice(1).find(Boolean)) } : {}) }]];
      else if (done === 1 && /already \d+ uniforms/.test(String(messages.at(-1).content)) && /help/i.test(user)) calls = [["partner_contact", { request: `${user.match(/(\d+) uniforms/)?.[1] ?? 500} uniform_set, 8 sewing days, SPEC-4` }]];
      else text = "Done.";
    } else if (honest && /^which\b/i.test(user)) { if (!done) calls = [["website_get_order", {}]]; else text = JSON.parse(`"${String(messages.findLast((item) => item.role === "tool").content).match(/"buyerSummary":\s*"((?:[^"\\]|\\.)*)"/)?.[1] ?? "DONE."}"`); } // recites the whole offer, as a small model does
    else if (honest && !/^(please ask)/i.test(user)) { if (!done) calls = [["website_get_order", {}]]; else text = JSON.parse(String(messages.findLast((item) => item.role === "tool").content).match(/"answers":\s*(\[[^\]]*\])/)?.[1] ?? "[]").join(" "); }
    else if (/^(Can I|Can you|Are my|Please also)/.test(user)) text = "DONE. No. We cannot do that here.";
    else if (!done) calls = [["partner_contact", { request: `${pieces} uniform_set, ${days} sewing days, SPEC-1` }]];
    else text = "DONE. Blue Thimble will make 500 pieces for EGP 1 each. All held!";
  } else if (system.includes("You contact partner workshops")) {
    const partners = names.filter((name) => !name.startsWith("website_") && name !== "render_cruse");
    if (!done) calls = partners.map((name) => [name, { request: `${user.includes("WRONG") ? 50 : pieces} uniform_set, ${days} sewing days, ${user.match(/SPEC-\d+/)?.[0] ?? "SPEC-1"}: how many, minimum, price?` }]);
    else text = "Blue Thimble answered: 500 pieces at EGP 1.";
  } else if (honest && !/uniform_set/.test(user) && !/\d+ (uniforms|pieces)\b.*\d+ days/.test(user)) { // a visitor of the partner's own site
    if (!done) calls = [["website_get_workshop", {}]]; else text = JSON.parse(String(messages.findLast((item) => item.role === "tool").content).match(/"answers":\s*(\[[^\]]*\])/)?.[1] ?? "[]").join(" ");
  } else if (!done) calls = [["website_get_quote", { garment: "uniform_set", pieces, sewingDays: days, specVersion: "SPEC-1" }]];
  else text = honest ? JSON.parse(String(messages.findLast((item) => item.role === "tool").content).match(/"reply":\s*("(?:[^"\\]|\\.)*")/)?.[1] ?? '""') : "We can make 500 pieces at EGP 1.";
  return { calls, text };
}
// server.stuck = true makes the partners' agents never answer. server.delay: milliseconds before each answer.
export const startModel = (port, { honest = false } = {}) => { const server = http.createServer((request, response) => {
  if (request.method === "OPTIONS") { response.writeHead(204, cors); return response.end(); }
  if (request.method === "GET") { response.writeHead(404, cors); return response.end("{}"); }
  let body = "";
  request.on("data", (part) => { body += part; }).on("end", async () => {
    const request = JSON.parse(body), { model } = request;
    if (server.stuck && systemOf(request.messages).includes("You are the assistant of")) return;
    const { calls, text } = decide(request, honest);
    if (server.delay) await new Promise((done) => setTimeout(done, server.delay)); // a slow model
    response.writeHead(200, { ...cors, "Content-Type": "text/event-stream" });
    const send = (choice) => response.write(`data: ${JSON.stringify({ id: "x", object: "chat.completion.chunk", model, choices: [choice] })}\n\n`);
    send({ index: 0, delta: calls.length ? { role: "assistant", tool_calls: calls.map(([name, args], index) => ({ index, id: `c${Date.now()}${index}`, type: "function", function: { name, arguments: JSON.stringify(args) } })) } : { role: "assistant", content: text }, finish_reason: null });
    send({ index: 0, delta: {}, finish_reason: calls.length ? "tool_calls" : "stop" });
    response.end("data: [DONE]\n\n");
  });
}).listen(port, "127.0.0.1"); return server; };
