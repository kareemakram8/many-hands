// What a message asks for, as one form: pieces, days, money, workshops, a goal. Our patterns and the
// AI model's reading fill the same form, and one planner answers it. So a message with several limits
// keeps all of them, and a mistake of one reader does not replace what the other read right.
//   from the words    our own patterns. A field that they fill stays
//   from the reading  the model. It fills only empty fields, and only with what the person said
import { compare, findOptions, readCompare, readGoal } from "./options.js";
import { readScenario, whatIf } from "./what-if.js";
import { amountsIn } from "./words.js";
import { cleanPlans, saidIn } from "./understand.js";
import { digits } from "./garments.js";
const SAME_MONEY = /\b(price|cost|costs|money|total|bill|budget)\b[^.?!]*\b(not|never|n['’]t|no)\b[^.?!]*\b(go up|rise|increase|more|higher|change)\b|\b(can(no|['’])t|cannot|not) (spend|pay|afford)[^.?!]* more\b|\b(same|no more|no extra|without (more|extra)|without (paying|spending) (more|extra)) ?(money|price|cost|budget|total)?\b(?=[^a-z]*$|[^.?!]*\b(money|price|cost|budget|total)\b)/i;
const SOONER = /\b(sooner|earlier|faster|quicker|less time|hurry|speed (it|this) up)\b/i, LESS = /\b(cheaper|cheapest|less money|costs? less|lower (the )?(price|cost|total)|save money)\b/i;
const SAME_DAY = /\bwithout (being late|(a |any )?delay\w*|waiting|moving the (date|deadline))\b|\b(same|keep the|keep my) (date|day|deadline)\b|\bnot be late\b/i;
const EACH_DAY = /\b(each|every|per) (extra |more |additional |single )?days?\b(?! we| you| they)/i;
const ITS = /\b(it|that|this|them|those)\b|^\s*(and|but|only|just|then|also)\b/i; // the message goes on from the plan
const KEPT = 2; // with so few days the order form itself says why it is not possible
const MEANT = /^\s*(no|wait|sorry|actually|rather|i (meant|mean))\b/i;
const numbersIn = (text) => (digits(text).match(/\d+/g) ?? []).map(Number);

export function fromWords(question, view, { workshop, plan }) {
  const words = digits(question), several = readCompare(question, view);
  if (EACH_DAY.test(words) && /\b(does|do|money|cost\w*|save\w*|price|cheap\w*|worth|buy\w*|get)\b/i.test(words)) return { goal: "day_by_day" };
  if (SOONER.test(words) && SAME_MONEY.test(words)) return { goal: "sooner_same_money" };
  if (SOONER.test(words) && LESS.test(words)) return { goal: "less_of_both" };
  if (LESS.test(words) && SAME_DAY.test(words)) return { goal: "cheapest_same_day" };
  if (several) return { compare: several };
  const goal = readGoal(question, view), scenario = readScenario(question, view, { last: workshop, trial: plan }), amounts = amountsIn(question);
  // "Sorry, I meant 165,000": another sum for the plan that we just spoke about.
  const sum = MEANT.test(words) && plan?.form?.budget ? numbersIn(question).find((value) => value >= 10000) : null;
  if (sum) return { ...plan.form, budget: sum };
  // "And if I had 10,000 more?" after a plan for a sum of money
  const change = plan?.form?.budget && words.match(/\b(\d{3,7})\b(?: EGP| pounds?)? (more|extra|less|fewer)\b/i);
  if (change && !/\b(uniforms?|pieces|sets?|days?)\b/i.test(words)) return { ...plan.form, budget: plan.form.budget + (/more|extra/i.test(change[2]) ? 1 : -1) * change[1] };
  const form = { ...(scenario ?? {}), ...(goal ? Object.fromEntries(Object.entries(goal).filter(([, value]) => value !== null && value !== undefined)) : {}) };
  // A budget is not a number of uniforms, and a number for the goal is not another scenario.
  if (goal?.budget && scenario?.pieces && !goal.pieces && !/\b(uniforms?|pieces|sets?|all|whole)\b/i.test(words)) form.pieces = null;
  if (scenario?.without?.length) form.without = scenario.without;
  if (amounts?.delta) form.pieces = (plan?.order && /^\s*(and|then|also)\b/i.test(question) ? plan.order.pieces : view.job.pieces) + amounts.delta;
  // "Only 170,000 to spend on it" goes on from the plan: the same pieces and days.
  if (form.budget && plan?.order && !form.pieces && !form.days && ITS.test(question)) { if (plan.order.pieces !== view.job.pieces) form.pieces = plan.order.pieces; form.days = plan.order.days; if (!form.without?.length) form.without = plan.without; }
  return Object.values(form).some((value) => (Array.isArray(value) ? value.length : value && typeof value === "object" ? Object.keys(value).length : value)) ? form : null;
}

// "Make it 470", "move the deadline to 12 days", "add 30 pieces": the buyer orders a change of the order. Only the
// sentence that says so is read. { pieces, days }, or null. Nothing is changed by this: our window asks first.
const POLITE = "(?:please|ok(?:ay)?|so|and|now|then|but|just|wait|no|yes|actually|sorry|well|can you|could you|i want you to|let['’]?s)", CHANGE = new RegExp(`^\\W*(?:${POLITE}\\b[,.! ]*)*(?:(?:make|set|change|update|move|switch|raise|cut|reduce|increase|lower|extend|shorten|bring|push|take) (?:it|that|this|(?:the|our|my) (?:whole )?(?:order|number|quantity|deadline|date|delivery)|up|down)\\b|add \\d|cut \\d|(?:give (?:me|us)|keep)\\b|(?:i|we)(?: only| just| now)? (?:need|want)\\b|it has to be\\b)`, "i");
export function fromChange(question, view) {
  const names = new RegExp(`\\b(?:${view.partners.map((partner) => partner.name.split(" ")[0]).join("|")})\\b`, "i"), form = {};
  for (const part of digits(question).split(/[.;!?]+(?=\s|$)|,\s+|\s+(?:but|and)\s+/i)) {
    if (!/\d/.test(part) || !CHANGE.test(part) || names.test(part) || /\bEGP\b|\bpounds?\b|%|\b(price|budget|total|cost)\b/i.test(part)) continue;
    const read = readScenario(`What if ${part}`, view); if (!read || (read.days && read.days <= KEPT)) continue;
    if (read.pieces) form.pieces = read.pieces; if (read.days) form.days = read.days;
  }
  return (form.pieces && form.pieces !== view.job.pieces) || (form.days && form.days !== view.job.days) ? form : null;
}

// The model's reading as the same form. A number that the person did not say never gets in.
export function fromReading(question, reading, view, { plan }) {
  if (!reading || ["approve", "not_our_service"].includes(reading.wants)) return null;
  const { job } = view, literal = numbersIn(question), said = saidIn(question), last = reading.goesOn ? plan : null, from = last?.order ?? job, fine = (value, now) => value === null || value === now || said(value);
  const budget = reading.budget && literal.includes(reading.budget) ? reading.budget : null;
  // When it goes on from the last plan, the numbers of the order now were only repeated.
  const spoken = reading.plans.map((item) => (last ? { ...item, pieces: item.pieces === job.pieces && !literal.includes(item.pieces) ? null : item.pieces, days: item.days === job.days && !literal.includes(item.days) ? null : item.days } : item));
  const plans = cleanPlans(question, spoken.filter((item) => fine(item.pieces, job.pieces) && fine(item.days, job.days) && fine(item.more_pieces) && fine(item.more_days)), from)
    .map((item) => ({ ...item, without: item.without.length ? [...new Set([...item.without, ...(last?.without ?? [])])] : last?.without ?? [] })).filter((item) => item.pieces >= 1 && item.pieces <= 5000 && item.days >= 1 && item.days <= 365);
  if (!budget && plans.length > 1) return { compare: plans };
  const one = plans[0] ?? null, form = { pieces: one && one.pieces !== job.pieces ? one.pieces : null, days: one && one.days !== job.days ? one.days : null, without: one?.without ?? [], budget, goal: budget ? "within_budget" : one && reading.goal !== "most_pieces" ? null : ["my_choices", "within_budget"].includes(reading.goal) ? null : reading.goal };
  return form.pieces || form.days || form.without.length || form.goal ? form : null;
}

// Both forms in one. What the words say stays. The reading adds a field only when the message really
// holds it: a number that our patterns did not use, or a workshop that is named.
export function join(words, reading, question, view) {
  if (!words || words.compare || !reading || reading.compare) return words ?? reading;
  if (["sooner_same_money", "less_of_both", "cheapest_same_day", "day_by_day"].includes(words.goal)) return words;
  const used = new Set([words.pieces, words.days, words.budget].filter(Boolean)), literal = numbersIn(question), named = (id) => new RegExp(`\\b${view.partners.find((partner) => partner.id === id).name.split(" ")[0]}\\b`, "i").test(question);
  const add = (name) => words[name] ?? (reading[name] && literal.includes(reading[name]) && !used.has(reading[name]) ? reading[name] : null), budget = add("budget");
  return { ...words, pieces: add("pieces"), days: add("days"), budget, goal: words.goal ?? (budget ? "within_budget" : null), without: words.without?.length ? words.without : (reading.without ?? []).filter(named) };
}

// One planner for every form. Nothing here changes the order.
export function solve(form, question, view, rules, { plan } = {}) {
  if (!form) return null;
  if (form.compare) return compare(view, rules, form.compare);
  const { pieces = null, days = null, budget = null, without = [], goal = null, caps = {} } = form;
  const all = pieces ?? (/\b(all|whole|everything|every uniform)\b|\b(stay|keep|remain)\b[^.?!]{0,12}\b(under|below|within)\b/i.test(question) || numbersIn(question).includes(view.job.pieces) ? view.job.pieces : null);
  if (budget) return findOptions(view, rules, { goal: "within_budget", budget, pieces: all, days, without });
  // "And the cheapest way for that?": the goal is about the plan that we just spoke about.
  const about = goal && !pieces && !days && plan?.order && /\b(that|this plan|it)\b/i.test(question) ? plan.order : null;
  if (goal) return findOptions(view, rules, { goal, pieces: pieces ?? (about && about.pieces !== view.job.pieces ? about.pieces : null), days: days ?? (about && about.days !== view.job.days ? about.days : null), without });
  return pieces || days || without.length || Object.keys(caps).length ? whatIf(view, rules, { pieces: pieces ?? null, days: days ?? null, without, caps }) : null;
}
