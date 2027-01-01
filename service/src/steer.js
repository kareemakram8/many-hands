// Keeps a small AI model on the path. One press of "Ask our partners" needs about ten right
// steps in a row, and in real runs GLM sometimes left one out: it asked nobody, or answered
// without the quote. So before each step our service offers only the tools that make sense
// now, and says when one of them must be used. The model still understands the request, fills
// in the details and writes the words. No price, quantity or approval is decided here.
const ASK_WORDS = "Please ask your partner workshops for quotes:"; // the page's button
const ABOUT_ORDER = /^\s*(why|which|who|what|how|when|is|are|do|does|did|will|would|explain|tell me)\b[^]*\b(order|partners?|workshops?|uniforms?|pieces|make|makes|cheap\w*|price\w*|total|cost\w*|fee|offer|approv\w*|reserv\w*|held|hold\w*|leav\w*|withdr\w*|chang\w*|split|days?|deadline|spec\w*|safsaf|blue thimble|corner loom)\b/i;
// Follow-ups and questions about the whole order: "And which one has more room?", "Is anything in the way?"
const FOLLOW_UP = /^\s*(and|but|so|then|ok(ay)?|compare|show|can|could|should|i('m| am) (worried|not sure)|what about)\b[^]*\b(they|them|their|it|its|one|ones|more|most|less|cheap\w*|expensive|compare|partners?|workshops?|order|offer|risk|problem|next|next step|way)\b/i;
const WHAT_IF = /\b(what if|suppose|imagine|show me what happens|(could|would) (you|we|they) (still )?(do|make|manage|handle|finish))\b/i;
// A change without its number, or a wish that our rules cannot fulfil: read the order, ask, change nothing.
const UNCLEAR = /\b(cheaper|discount|smaller|bigger|larger|(give|move|assign|shift) (more|less|some)|more work|less work)\b/i;
const CHANGE = /\b(change|reduce|increase|cut|raise|lower|make|set|extend|shorten|move)\b[^.?!]*\b(order|quantity|deadline|uniforms?|pieces|sets|it|days?)\b[^.?!]*\b\d+|\b(change|make|set) (it|the order|the deadline)?\s*(to )?\d+/i;
const NOT_OURS = /\b(card|embroider\w*|deliver\w*|ship\w*|phone|e-?mail)\b/i;
const isPartner = (name) => !name.startsWith("website_") && name !== "render_cruse" && name !== "partner_contact";

// A goal, not a plan: our code looks for the plan.
const GOAL = /\b(earliest|soonest|fastest|how (soon|quickly|fast)|budget|afford|ceiling)\b|\bonly have\b[^.?!]*\d/i;
// The buyer wants something done, and not only an answer.
const DO = /\b(approv\w*|change|set|start|cancel|ask|contact|order|reserve|book|hold)\b/i;
const READS = ["website_get_order", "website_try_order", "website_find_options"];
const several = (text) => (text.match(/\?/g) ?? []).length > 1 || /\b(and|but|also)\b,?\s+(what|who|which|why|how|when|where|is|can|could|would|then)\b/i.test(text);
// A step needs few words: a tool call about 100 tokens, a report about 60. A small model
// sometimes goes on and on, and one real run took 79 seconds. These limits stop that.
export const MOST = { tool: 500, talk: 160, free: 900 };

export function steer(request) { const next = choose(request); return { ...next, most: next.choice === "required" ? MOST.tool : next.choice === "none" ? MOST.talk : MOST.free }; }

function choose({ messages, tools = [] }) {
  const free = { tools, choice: "auto" };
  if (!tools.length) return free;
  if (tools.length === 1 && tools[0].function.name === "understood") return { tools, choice: "required" };
  const system = String(messages[0].content), from = messages.findLastIndex((item) => item.role === "user");
  const question = String(messages[from]?.content ?? ""), since = messages.slice(from + 1);
  const used = since.flatMap((item) => item.tool_calls ?? []).map((call) => call.function.name);
  const only = (test, choice = "required") => { const list = tools.filter((tool) => test(tool.function.name)); return list.length ? { tools: list, choice } : free; };
  const talk = { tools: [], choice: "none" }, has = (name) => tools.some((tool) => tool.function.name === name);

  if (system.startsWith("You contact partner workshops")) { // every partner one time, then report
    const open = tools.map((tool) => tool.function.name).filter((name) => isPartner(name) && !used.includes(name));
    return open.length ? only((name) => open.includes(name)) : talk;
  }
  if (system.startsWith("You are the assistant of") && /\buniform_set\b/.test(question)) // a request for a quote
    return used.includes("website_get_quote") ? talk : only((name) => name === "website_get_quote");
  // A visitor of a partner's own site asks about an order in numbers: its own quote comes first.
  // Any other question about the workshop is answered from its own facts.
  if (system.startsWith("You are the assistant of") && !NOT_OURS.test(question)) {
    if (used.length) return talk;
    if (/\b\d+\s+(uniforms?|sets?|pieces)\b[^.?!]*\b\d+\s+(sewing )?days?\b|\b\d+\s+days?\b[^.?!]*\b\d+\s+(uniforms?|sets?|pieces)\b/i.test(question)) return only((name) => name === "website_get_quote");
    if (/\w{2,}|[\u0621-\u064A]{2,}/.test(question)) return only((name) => name === "website_get_workshop");
  }
  if (system.startsWith("You are the order desk")) {
    if (question.startsWith(ASK_WORDS)) return used.includes("partner_contact") ? talk : only((name) => name === "partner_contact");
    // The same request in the buyer's own words. It has no numbers, so first read the order.
    if (!used.includes("partner_contact") && /\bpartners?\b/i.test(question) && /\bquotes?\b/i.test(question)) return only((name) => name === (used.includes("website_get_order") ? "partner_contact" : "website_get_order"));
    // The buyer gave the order that is already on the page, and wants help with it: ask the partners.
    // The buyer still allows each contact.
    if (used.join() === "website_set_order" && /\balready \d+ uniforms\b/.test(String(since.at(-1)?.content)) && /\b(help|fulfil\w*|can you|could you|possible|arrange|organi[sz]e)\b/i.test(question)) return only((name) => name === "partner_contact");
    // The what-if came back empty, because its number was left out. One more try.
    if (used.length === 1 && /Nothing to try/.test(String(since.at(-1)?.content))) return only((name) => name === used[0], "auto");
    // A message with two questions may need two reads. A third step is the answer.
    if (used.length === 1 && READS.includes(used[0]) && several(question) && has("website_find_options") && !CHANGE.test(question)) return only((name) => READS.includes(name) && name !== used[0], "auto");
    if (!used.length && GOAL.test(question) && has("website_find_options") && !NOT_OURS.test(question) && !DO.test(question)) return only((name) => name === "website_find_options");
    if (used.length && used.every((name) => READS.includes(name)) && used.includes("website_find_options")) return talk;
    // A what-if reads and changes nothing. After it, only the answer is left.
    if (WHAT_IF.test(question) && has("website_try_order") && !NOT_OURS.test(question)) return used.length ? talk : /\d|\b(without|leav\w*|left|withdr\w*|remove\w*|quits?|week)\b/i.test(question) ? only((name) => name === "website_try_order") : only((name) => name === "website_get_order");
    if (used.join() === "website_try_order") return talk;
    if (UNCLEAR.test(question) && !/\d/.test(question) && !NOT_OURS.test(question)) return used.length ? talk : only((name) => name === "website_get_order");
    if (!used.length && CHANGE.test(question)) return only((name) => name === "website_set_order");
    // "We need 280 uniforms in 12 days": the browser shows the change and asks the buyer.
    if (!used.length && /\b\d[\d,]*\s+(uniforms?|sets?|pieces)\b[^.?!]*\b\d+\s+days?\b/i.test(question) && !/\bquotes?\b/i.test(question)) return only((name) => name === "website_set_order");
    // A question about this order: read the order first, so that the answer is about this order.
    const about = (ABOUT_ORDER.test(question) || FOLLOW_UP.test(question) || /\b(problem|risk\w*|weak\w*|in the way|on track|next step|do now|do next|who are you|what can you do)\b/i.test(question)) && !NOT_OURS.test(question);
    if (!used.length && about) return only((name) => name === "website_get_order");
    // It has been read, and nothing has to be done: answer, and start nothing.
    if (used.join() === "website_get_order" && about && !/\b(change (it|the order)|ask (your|the)|get (me )?(a )?quotes?)\b/i.test(question)) return talk;
    // Words that no rule knows: the model decides what they mean, and which of our facts fit. It must
    // read something first, so that it never answers from nothing.
    if (!used.length && has("website_find_options") && !NOT_OURS.test(question) && !DO.test(question) && (/\w{3,}[^]*\s[^]*\w{2,}/.test(question) || /[\u0621-\u064A]{3,}/.test(question))) return only((name) => READS.includes(name));
    if (used.length === 1 && READS.includes(used[0]) && !DO.test(question)) return talk;
    // Partners are contacted only when the buyer speaks of them.
    if (used.includes("partner_contact") || !/\b(quotes?|partners?|workshops?|ask)\b/i.test(question)) return only((name) => name !== "partner_contact", "auto");
  }
  return free;
}
