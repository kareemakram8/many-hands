// A provider that fails on purpose, and made-up questions. Only for campaign-check.mjs: none of the real questions is
// in here, and nothing here says anything about a real AI.
import http from "node:http";
import { appendFileSync } from "node:fs";
import { decide } from "../mock-model.mjs";
const any = { must: [/./], never: [] };
export const QUESTIONS = [
  { id: "check-1", set: "CHECK", state: "quoted", say: "How many pieces does each workshop make?", ...any },
  { id: "check-2", set: "CHECK", state: "quoted", after: ["Who is the cheapest partner?", "Who is the dearest one?"], say: "And the one in the middle?", ...any },
  { id: "check-3", set: "CHECK", state: "quoted", say: "Explain the logistics line to me.", ...any },
  { id: "check-4", set: "CHECK", state: "partners", shop: 1, say: "How many people work with you?", ...any },
  { id: "check-5", set: "CHECK", state: "quoted", say: "Is there a better colour for the shirts?", ...any },
];
// FAULTS: "3:busy 5:no-report 7:broken 9:quota 4:slow". The number is the place of the call at the provider.
// Every served call is written to SERVED with the tokens that we reported, so the check can compare both books.
export function startProvider(port) {
  const faults = Object.fromEntries((process.env.FAULTS ?? "").split(/\s+/).filter(Boolean).map((item) => item.split(":"))); let count = 0;
  const book = (line) => process.env.SERVED && appendFileSync(process.env.SERVED, `${JSON.stringify(line)}\n`);
  const server = http.createServer(async (request, response) => {
    let text = ""; for await (const part of request) text += part;
    const body = JSON.parse(text), call = (count += 1), fault = faults[call], earlier = body.messages.filter((item) => item.role === "user").length;
    const json = (status, value) => { book({ call, fault, status, in: 0, out: 0, earlier }); response.writeHead(status, { "Content-Type": "application/json", "cf-ray": `check-${call}` }); response.end(JSON.stringify(value)); };
    if (fault === "busy") return json(503, { errors: [{ code: 3040, message: "Out of capacity" }] });
    if (fault === "quota") return json(429, { errors: [{ code: 3036, message: "You have used up your daily free allocation of 10,000 neurons" }] });
    if (fault === "slow") await new Promise((done) => setTimeout(done, 9000)); // longer than the page waits for a reading
    const { calls, text: words } = decide(body, true), usage = { prompt_tokens: 1000 + call, completion_tokens: 50 + call };
    const chunk = (delta, finish = null, more = {}) => `data: ${JSON.stringify({ id: `check-${call}`, object: "chat.completion.chunk", model: body.model, choices: [{ index: 0, delta, finish_reason: finish }], ...more })}\n\n`;
    response.writeHead(200, { "Content-Type": "text/event-stream", "cf-ray": `check-${call}` });
    // The token report comes three times in one answer, as some providers do. It is one report, and not three.
    const report = fault === "no-report" || fault === "broken" ? {} : { usage };
    let stream = chunk({ role: "assistant", content: words ?? "" }, null, report);
    calls.forEach(([name, args], index) => { stream += chunk({ tool_calls: [{ index, id: `t-${call}-${index}`, type: "function", function: { name, arguments: JSON.stringify(args) } }] }, null, report); });
    book({ call, fault, status: 200, in: report.usage?.prompt_tokens ?? null, out: report.usage?.completion_tokens ?? null, earlier });
    if (fault === "broken") { response.write(stream); return response.destroy(); }
    response.end(`${stream}${chunk({}, calls.length ? "tool_calls" : "stop")}data: ${JSON.stringify({ choices: [], ...report })}\n\ndata: [DONE]\n\n`);
  });
  return server.listen(port, "127.0.0.1");
}
