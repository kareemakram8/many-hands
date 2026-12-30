// Keeps a small AI model on the path. One press of "Ask our partners" needs about ten right
// steps in a row, and in real runs GLM sometimes left one out: it asked nobody, or answered
// without the quote. So before each step our service offers only the tools that make sense
// now, and says when one of them must be used. The model still understands the request, fills
// in the details and writes the words. No price, quantity or approval is decided here.
const ASK_WORDS = "Please ask your partner workshops for quotes:"; // the page's button
const isPartner = (name) => !name.startsWith("website_") && name !== "render_cruse" && name !== "partner_contact";

// A step needs few words: a tool call about 100 tokens, a report about 60. A small model
// sometimes goes on and on, and one real run took 79 seconds. These limits stop that.
export const MOST = { tool: 500, talk: 160, free: 900 };

export function steer(request) { const next = choose(request); return { ...next, most: next.choice === "required" ? MOST.tool : next.choice === "none" ? MOST.talk : MOST.free }; }

function choose({ messages, tools = [] }) {
  const free = { tools, choice: "auto" };
  if (!tools.length) return free;
  const system = String(messages[0].content), from = messages.findLastIndex((item) => item.role === "user");
  const question = String(messages[from]?.content ?? ""), since = messages.slice(from + 1);
  const used = since.flatMap((item) => item.tool_calls ?? []).map((call) => call.function.name);
  const only = (test, choice = "required") => { const list = tools.filter((tool) => test(tool.function.name)); return list.length ? { tools: list, choice } : free; };
  const talk = { tools: [], choice: "none" };

  if (system.startsWith("You contact partner workshops")) { // every partner one time, then report
    const open = tools.map((tool) => tool.function.name).filter((name) => isPartner(name) && !used.includes(name));
    return open.length ? only((name) => open.includes(name)) : talk;
  }
  if (system.startsWith("You are the assistant of") && /\buniform_set\b/.test(question)) // a request for a quote
    return used.includes("website_get_quote") ? talk : only((name) => name === "website_get_quote");
  if (system.startsWith("You are the order desk")) {
    if (question.startsWith(ASK_WORDS)) return used.includes("partner_contact") ? talk : only((name) => name === "partner_contact");
    // The same request in the buyer's own words. It has no numbers, so first read the order.
    if (!used.includes("partner_contact") && /\bpartners?\b/i.test(question) && /\bquotes?\b/i.test(question)) return only((name) => name === (used.includes("website_get_order") ? "partner_contact" : "website_get_order"));
    // "We need 280 uniforms in 12 days": the browser shows the change and asks the buyer.
    if (!used.length && /\b\d[\d,]*\s+(uniforms?|sets?|pieces)\b[^.?!]*\b\d+\s+days?\b/i.test(question) && !/\bquotes?\b/i.test(question)) return only((name) => name === "website_set_order");
    // Partners are contacted only when the buyer speaks of them.
    if (used.includes("partner_contact") || !/\b(quotes?|partners?|workshops?|ask)\b/i.test(question)) return only((name) => name !== "partner_contact", "auto");
  }
  return free;
}
