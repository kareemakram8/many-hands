// Stands in for the AI model. It lies about prices on purpose: the page must not care.
import http from "node:http";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
// server.stuck = true makes the partners' agents never answer.
export const startModel = (port) => { const server = http.createServer((request, response) => {
  if (request.method === "OPTIONS") { response.writeHead(204, cors); return response.end(); }
  if (request.method === "GET") { response.writeHead(404, cors); return response.end("{}"); }
  let body = "";
  request.on("data", (part) => { body += part; }).on("end", () => {
    const { messages, tools = [], model } = JSON.parse(body);
    const system = messages.filter((item) => item.role === "system").map((item) => item.content).join(" ");
    if (server.stuck && system.includes("You are the assistant of")) return;
    const user = String([...messages].reverse().find((item) => item.role === "user")?.content ?? "");
    const names = tools.map((item) => item.function.name);
    const [pieces, days] = [Number(user.match(/(\d+) uniform/)?.[1] ?? (user.includes("then tell me") ? 500 : 300)), Number(user.match(/(\d+) sewing/)?.[1] ?? 8)];
    const done = messages.filter((item) => item.role === "tool").length;
    let calls = [];
    let text = "";
    if (system.includes("You are the order desk")) {
      const version = Number([...messages].reverse().find((item) => item.role === "tool" && String(item.content).includes('"version"'))?.content.match(/"version":\s*(\d+)/)?.[1] ?? 0);
      if (/^approve/i.test(user)) {
        if (!done) calls = [["website_get_order", {}]];
        else if (done === 1) calls = [["website_approve_offer", { offerVersion: user.includes("OLD") ? version - 1 : version }]];
        else text = "DONE. Approved and all held!";
      } else if (/^change/i.test(user)) {
        const [, wanted, by] = user.match(/(\d+) uniforms in (\d+) days/).map(Number);
        if (!done) calls = [["website_set_order", { pieces: wanted, days: by }]];
        else text = "DONE. Changed.";
      } else if (/^We need \d+ uniforms in \d+ days/.test(user) && !done) {
        const [, wanted, by] = user.match(/(\d+) uniforms in (\d+) days/).map(Number);
        calls = [["website_set_order", { pieces: wanted, days: by }]];
      } else if (/^(Can I|Can you|Are my|Please also)/.test(user)) text = "DONE. No. We cannot do that here.";
      else if (!done) calls = [["partner_contact", { request: `${pieces} uniform_set, ${days} sewing days, SPEC-1` }]];
      else text = "DONE. Blue Thimble will make 500 pieces for EGP 1 each. All held!";
    } else if (system.includes("You contact partner workshops")) {
      const partners = names.filter((name) => !name.startsWith("website_") && name !== "render_cruse");
      if (!done) calls = partners.map((name) => [name, { request: `${user.includes("WRONG") ? 50 : pieces} uniform_set, ${days} sewing days, SPEC-1: how many, minimum, price?` }]);
      else text = "Blue Thimble answered: 500 pieces at EGP 1.";
    } else if (!done) calls = [["website_get_quote", { garment: "uniform_set", pieces, sewingDays: days, specVersion: "SPEC-1" }]];
    else text = "We can make 500 pieces at EGP 1.";
    response.writeHead(200, { ...cors, "Content-Type": "text/event-stream" });
    const send = (choice) => response.write(`data: ${JSON.stringify({ id: "x", object: "chat.completion.chunk", model, choices: [choice] })}\n\n`);
    send({ index: 0, delta: calls.length ? { role: "assistant", tool_calls: calls.map(([name, args], index) => ({ index, id: `c${Date.now()}${index}`, type: "function", function: { name, arguments: JSON.stringify(args) } })) } : { role: "assistant", content: text }, finish_reason: null });
    send({ index: 0, delta: {}, finish_reason: calls.length ? "tool_calls" : "stop" });
    // Only the judges' service asks for token counts. These are invented: four characters each.
    if (JSON.parse(body).stream_options?.include_usage) response.write(`data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: Math.ceil(body.length / 4), completion_tokens: 60 } })}\n\n`);
    response.end("data: [DONE]\n\n");
  });
}).listen(port, "127.0.0.1"); return server; };
