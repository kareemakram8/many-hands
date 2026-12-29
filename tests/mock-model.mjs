// Stands in for the AI model. It lies about prices on purpose: the page must not care.
import http from "node:http";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
export const startModel = (port) => http.createServer((request, response) => {
  if (request.method === "OPTIONS") { response.writeHead(204, cors); return response.end(); }
  if (request.method === "GET") { response.writeHead(404, cors); return response.end("{}"); }
  let body = "";
  request.on("data", (part) => { body += part; }).on("end", () => {
    const { messages, tools = [], model } = JSON.parse(body);
    const system = messages.filter((item) => item.role === "system").map((item) => item.content).join(" ");
    const last = messages.at(-1);
    const user = String([...messages].reverse().find((item) => item.role === "user")?.content ?? "");
    const names = tools.map((item) => item.function.name);
    const [pieces, days] = [Number(user.match(/(\d+) uniform/)?.[1] ?? 300), Number(user.match(/(\d+) sewing/)?.[1] ?? 8)];
    const done = messages.filter((item) => item.role === "tool").length;
    let calls = [];
    let text = "";
    if (system.includes("You are the order desk")) {
      if (!done) calls = [["partner_contact", { request: `${pieces} uniform_set, ${days} sewing days, SPEC-1` }]];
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
    response.end("data: [DONE]\n\n");
  });
}).listen(port, "127.0.0.1");
