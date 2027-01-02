// The first step of every message: what does this person mean? One short request to the same AI model
// that the agents use, with the same key and the same limits, so it works for a visitor's own key and
// for the judges' service. The model only says what it understood, in a fixed form. It sees no price
// and decides nothing: our code checks each number against the message and works out every fact.
// No answer, or a wrong form: null, and the page reads the message with its own patterns, as before.
import { digits } from "./garments.js";
const SLOW = 7000;
const text = (value, most) => String(value ?? "").replace(/\s+/g, " ").slice(0, most);

// about: { who, topics: "name (meaning); ...", goals, partners: [{ id, name }], examples: [[context, words, reading]] }
export function askToRead(message, about, talk) {
  const plan = { type: "object", properties: { pieces: { type: "integer", description: "New number of uniforms, only if said." }, days: { type: "integer", description: "New number of days, only if said." }, more_pieces: { type: "integer", description: "Added uniforms. Negative for fewer." }, more_days: { type: "integer", description: "Added days. Negative for fewer." }, ...(about.partners.length ? { without: { type: "array", items: { type: "string", enum: about.partners.map((partner) => partner.id) }, description: "Workshops that are gone or left out." } } : {}) } };
  const properties = {
    wants: { type: "string", enum: about.wants, description: about.wantsMean },
    topics: { type: "array", items: { type: "string" }, description: "Facts that answer it, one for each question in the message, the best first. At most 3." },
    plans: { type: "array", items: plan, description: "Other orders that the message speaks of. Two or three to compare them. Empty when it is only about the order now." },
    ...(about.goals ? { goal: { type: "string", enum: [...about.goals, "none"], description: about.goalsMean }, budget: { type: "integer", description: "Money in EGP that must not be passed, only if said." } } : {}),
    goes_on: { type: "boolean", description: "true if it continues or corrects the last plan, false if it starts again from the order now." },
    ...(about.partners.length ? { workshop: { type: "string", enum: [...about.partners.map((partner) => partner.id), "none"], description: "The workshop that it speaks about, also as they or it." } } : {}),
  };
  const system = `You read messages for ${about.who}. You do not answer them. Call the tool understood one time and say what the person means. Think about the meaning, not the words. Never guess a number that was not said. In plans, write only what is different from the order now. "12 days" is days: 12. more_days and more_pieces are only for added or taken away: new, more, extra, later, joined, left.\nTopics: ${about.topics}.\nExamples:\n${about.examples.map(([before, words, reading]) => `${before ? `(${before}) ` : ""}"${words}" -> ${JSON.stringify(reading)}`).join("\n")}`;
  const user = `The order now: ${talk.order}\n${talk.last ? `Before this message: ${text(talk.last, 300)}\n` : ""}The message: "${text(message, 500)}"`;
  return { messages: [{ role: "system", content: system }, { role: "user", content: user }], tools: [{ type: "function", function: { name: "understood", description: "What the person means.", parameters: { type: "object", properties, required: ["wants", "topics", "plans"] } } }] };
}

// The form, cleaned. Every field is optional for the rest of our code.
export function readingFrom({ content, toolCalls }, about) {
  let value = null;
  try { value = JSON.parse(toolCalls?.[0]?.function?.arguments || String(content ?? "").match(/\{[^]*\}/)?.[0] || "null"); } catch { return null; }
  if (!value || typeof value !== "object" || !about.wants.includes(value.wants)) return null;
  const whole = (number, least, most) => (Number.isInteger(number) && number >= least && number <= most ? number : null), ids = about.partners.map((partner) => partner.id);
  const list = (items) => (Array.isArray(items) ? items : []);
  // Real models put the goal or the budget inside a plan. It means the same there.
  const inside = (name) => value[name] ?? list(value.plans).find((plan) => plan?.[name] !== undefined)?.[name];
  return {
    wants: value.wants, topics: [...new Set(list(value.topics).map(String).filter((name) => about.names.includes(name)))].slice(0, 3),
    plans: list(value.plans).filter((plan) => plan && typeof plan === "object").map((plan) => ({ pieces: whole(plan.pieces, 1, 5000), days: whole(plan.days, 1, 365), more_pieces: whole(plan.more_pieces, -5000, 5000), more_days: whole(plan.more_days, -365, 365), without: [...new Set(list(plan.without).filter((id) => ids.includes(id)))] })).filter((plan) => plan.pieces || plan.days || plan.more_pieces || plan.more_days || plan.without.length).slice(0, 3),
    goal: about.goals?.includes(inside("goal")) ? inside("goal") : null, budget: whole(inside("budget"), 100, 1e8), goesOn: value.goes_on === true, workshop: ids.includes(value.workshop) ? value.workshop : null,
  };
}

// A number of the model counts only when the person said it. "Two weeks", "a dozen" or a sum of two
// classes are numbers too, so words for numbers and time allow it, and digits must match.
const NUMBER_WORDS = /\b(week|fortnight|month|dozen|couple|half|double|twice|triple|third|quarter|hundred|thousand|class(es)?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|another|tomorrow)s?\b/i;
export function saidIn(message) {
  const said = (digits(message).match(/\d+/g) ?? []).map(Number), words = NUMBER_WORDS.test(String(message)) || said.length > 1;
  return (value) => said.includes(Math.abs(value)) || words;
}

// The model often mixes "12 days" with "12 days more", and repeats the order that is already there.
// Our code knows which one the words say. base: the order that the plan starts from.
const ADDS = /\b(more|extra|additional|new|another|later|longer|added?|plus|on top|in addition|over and above|besides|join\w*|regist\w*|came|come|coming|fewer|less|earlier|sooner|left|leav\w*|gone|moved|lost|minus|off|double|twice|half)\b/i;
export function cleanPlans(message, plans, base) {
  const said = (digits(message).match(/\d+/g) ?? []).map(Number), adds = ADDS.test(message), seen = new Set();
  const amount = (whole, more, now) => {
    if (more && !adds && said.includes(Math.abs(more))) return Math.abs(more); // "12 days", read as 12 more
    if (more) return (whole && whole !== now && !said.includes(more) ? whole : now) + more;
    return whole ?? now;
  };
  return plans.map((plan) => ({ pieces: amount(plan.pieces, plan.more_pieces, base.pieces), days: amount(plan.days, plan.more_days, base.days), without: plan.without })).filter((plan) => (plan.pieces !== base.pieces || plan.days !== base.days || plan.without.length) && !seen.has(JSON.stringify(plan)) && seen.add(JSON.stringify(plan)));
}

export async function understand(client, model, message, about, talk) {
  if (!client || client.mock || typeof client.chat !== "function") return null;
  const stop = new AbortController(), clock = setTimeout(() => stop.abort(), SLOW);
  try { return readingFrom(await client.chat({ ...askToRead(message, about, talk), model, origin: location.host, signal: stop.signal }), about); }
  catch { return null; } finally { clearTimeout(clock); }
}
