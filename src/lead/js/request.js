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
import { ofWorkshop, readWorkshop } from "./one-workshop.js";
import { MY_YES } from "./approval.js";
import { withoutPast, withoutUnit } from "./asks.js";
import { sizeOf } from "./size.js";
const SAME_MONEY = /\b(price|cost|costs|money|total|bill|budget)\b[^.?!]*\b(not|never|n['’]t|no)\b[^.?!]*\b(go up|rise|increase|more|higher|change)\b|\b(can(no|['’])t|cannot|not) (spend|pay|afford)[^.?!]* more\b|\b(same|no more|no extra|without (more|extra)|without (paying|spending) (more|extra)) ?(money|price|cost|budget|total)?\b(?=[^a-z]*$|[^.?!]*\b(money|price|cost|budget|total)\b)/i;
const SOONER = /\b(sooner|earlier|faster|quicker|less time|hurry|speed (it|this) up)\b/i, LESS = /\b(cheaper|cheapest|less money|costs? less|lower (the )?(price|cost|total)|save money)\b/i;
const SAME_DAY = /\bwithout (being late|(a |any )?delay\w*|waiting|moving the (date|deadline))\b|\b(same|keep the|keep my) (date|day|deadline)\b|\bnot be late\b/i;
const EACH_DAY = /\b(each|every|per) (extra |more |additional |single )?days?\b(?! we| you| they)/i;
const ITS = /\b(it|that|this|them|those)\b|^\s*(and|but|only|just|then|also)\b/i; // the message goes on from the plan
const KEPT = 2; // with so few days the order form itself says why it is not possible
const MEANT = /^\s*(no|wait|sorry|actually|rather|i (meant|mean))\b/i;
const numbersIn = (text) => (digits(text).match(/\d+/g) ?? []).map(Number);

export function fromWords(said, view, { workshop, plan }) {
  const question = withoutUnit(withoutPast(said));
  // The limit or the price of one workshop first, so that its number is not taken for the order.
  const one = readWorkshop(question, view, workshop);
  if (one?.ask) return null;
  if (one) { const others = /\d|\b(without|leav\w*|drops? out)\b/i.test(one.rest) ? readScenario(`What if ${one.rest.replace(/^\W*(what|and) if\b/i, "")}`, view) : null, days = Number(digits(question).match(/\b(\d+) days?\b/i)?.[1]) || null; return { pieces: others?.pieces ?? null, days: others?.days ?? (days && days !== view.job.days ? days : null), without: (others?.without ?? []).filter((id) => !(id in one.caps) && !(id in one.prices)), caps: one.caps, prices: one.prices }; }
  const size = sizeOf(question, view, plan); if (size) return size;
  const people = groupsIn(question, view) ?? partOf(question, view); if (people) return people;
  const either = eitherOf(question, view); if (either) return either;
  const words = digits(question), several = readCompare(question, view);
  if (EACH_DAY.test(words) && /\b(does|do|money|cost\w*|save\w*|price|cheap\w*|worth|buy\w*|get)\b/i.test(words)) return { goal: "day_by_day" };
  if (SOONER.test(words) && SAME_MONEY.test(words)) return { goal: "sooner_same_money" };
  if (SOONER.test(words) && LESS.test(words)) return { goal: "less_of_both" };
  if (LESS.test(words) && SAME_DAY.test(words)) return { goal: "cheapest_same_day" };
  if (several) return { compare: several };
  const each = eachOf(words, view); if (each) return each;
  // "Does my approval cover 13 days?" The approval and another number: that other order is worked out too.
  if (view.approved && MY_YES.test(words)) { const other = readScenario(`What if ${words.replace(/\bapprov\w*/gi, " ")}`, view, { last: workshop }); if (other && ((other.pieces >= 20 && other.pieces !== view.job.pieces) || (other.days && other.days !== view.job.days) || other.without.length)) return other; }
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

// "Two schools, 210 and 320 pupils": the sum. A list of numbers counts only when the message speaks of groups.
function groupsIn(question, view) {
  const words = digits(question), groups = /\b(schools?|class(es)?|groups?|grades?|branches|teams?|campuses)\b/i; if (!groups.test(words) || /\b(or|versus|vs)\b/i.test(words)) return null;
  const found = words.match(/\b(\d{1,4}(?:(?:,| and| plus|, and) \d{1,4})+) (?:more )?(?:uniforms?|pupils?|students?|children|kids|sets?|boys|girls)\b/i); if (!found) return null;
  const sum = numbersIn(found[1]).reduce((total, value) => total + value, 0), days = Number(words.match(/\b(\d+) days?\b/i)?.[1]) || null;
  return sum && sum <= 5000 ? { pieces: /\bmore (pupils|students|children|kids|uniforms)\b|\b(joined|extra|additional|new)\b/i.test(words) ? view.job.pieces + sum : sum, days: days !== view.job.days ? days : null, without: [] } : null;
}
// "Cut the order by a quarter", "20 percent fewer uniforms": a part of the order now. Not a part of the price.
const PART = { half: 1 / 2, third: 1 / 3, quarter: 1 / 4, fifth: 1 / 5, sixth: 1 / 6, tenth: 1 / 10 };
function partOf(question, view) {
  const words = digits(question), PIECES = "(?:uniforms?|pieces|sets?|pupils|students|kids|children)";
  if (new RegExp(`\\b(\\d{2,4}) ${PIECES}\\b`, "i").test(words) || /\b(cheaper|discount|(price|cost|total|bill|fee|budget)s? (by|down|up))\b|\b(cut|lower|reduce|raise|increase|drop)\w* (the |its |their |your )?(price|cost|total|bill|fee)/i.test(words)) return null;
  const share = words.match(/\bby (?:an? |one )?(half|third|quarter|fifth|sixth|tenth|\d{1,2} ?(?:%|percent))/i), part = words.match(new RegExp(`\\b(\\d{1,2}) ?(?:%|percent) (fewer|less|more|extra) (?:of (?:the |our )?)?${PIECES}\\b`, "i")), found = share ?? part; if (!found) return null;
  const size = PART[found[1].toLowerCase()] ?? parseInt(found[1], 10) / 100, down = part ? /fewer|less/i.test(part[2]) : /\b(cut\w*|down|reduc\w*|shrink\w*|fewer|less|smaller|lower\w*|drop\w*|trim\w*|decreas\w*)\b/i.test(words), up = part ? !down : /\b(up|increas\w*|rais\w*|more|bigger|larger|grow\w*|add\w*|expand\w*)\b/i.test(words);
  if (down === up || view.partners.some((partner) => new RegExp(`\\b${partner.name.split(" ")[0]}\\b`, "i").test(words))) return null;
  return { pieces: Math.round(view.job.pieces * (down ? 1 - size : 1 + size)), days: null, without: [] };
}
// "Dropping Safsaf or dropping Corner Loom?" are two ideas. "Corner Loom and you, between yourselves": nobody else.
function eitherOf(question, view) {
  const words = digits(question), at = view.partners.map((partner) => ({ id: partner.id, at: words.search(new RegExp(`\\b${partner.name.split(" ")[0]}\\b`, "i")) })).filter((item) => item.at >= 0).sort((a, b) => a.at - b.at);
  if (/\d/.test(words)) return null;
  if (at.length === 2 && /\bor\b/i.test(words.slice(at[0].at, at[1].at)) && /\b(drop\w*|los(e|ing)|without|leav\w*|remov\w*|skip\w*)\b/i.test(words)) return { compare: at.map(({ id }) => ({ without: [id] })) };
  return at.length && /\b(you|yourselves)\b/i.test(words) && /\b(between (the two of )?(you|yourselves)|by yourselves|(only|just) the two of you|(only|just) you and)\b/i.test(words) ? { pieces: null, days: null, without: view.partners.map((partner) => partner.id).filter((id) => !at.some((item) => item.id === id)) } : null;
}
// "Not more than 360 a piece": a limit for one set, so a budget for all of them.
function eachOf(words, view) {
  const each = words.match(/\b(\d{3,4})(?: EGP| pounds?)? (?:a|per|for (?:a|one|each)|each|for every) ?(?:piece|set|uniform)?\b/i); if (!each || !/\b(pay|spend|budget|afford|more than|at most|max\w*|limit|up to|under|below)\b/i.test(words)) return null;
  const pieces = Number(words.replace(each[0], " ").match(/\b(\d{2,4}) (?:uniforms?|pieces|sets?)\b/i)?.[1]) || view.job.pieces, days = Number(words.match(/\b(\d+) days?\b/i)?.[1]) || null;
  return { goal: "within_budget", budget: each[1] * pieces, pieces, days };
}

// "Make it 470", "move the deadline to 12 days", "add 30 pieces": the buyer orders a change of the order. Only the
// sentence that says so is read. { pieces, days }, or null. Nothing is changed by this: our window asks first.
const POLITE = "(?:please|ok(?:ay)?|so|and|now|then|but|just|wait|no|yes|actually|sorry|well|can you|could you|i want you to|let['’]?s)", CHANGE = new RegExp(`^\\W*(?:${POLITE}\\b[,.! ]*)*(?:(?:make|set|change|update|move|switch|raise|cut|reduce|increase|lower|extend|shorten|bring|push|take) (?:it|that|this|(?:the|our|my) (?:whole )?(?:order|number|quantity|deadline|date|delivery)|up|down)\\b|(?:bump|scale) (?:it|this|that|the order) (?:up|down)|go (?:for|with|to|up to|down to)\\b|add \\d|cut \\d|(?:give (?:me|us)|keep)\\b|(?:i|we)(?: only| just| now)? (?:need|want)\\b|it has to be\\b)`, "i");
export function fromChange(said, view) {
  const question = withoutPast(said), size = sizeOf(question, view); if (size) return CHANGE.test(digits(question)) ? { pieces: size.pieces, ...(size.days ? { days: size.days } : {}) } : null;
  const names = new RegExp(`\\b(?:${view.partners.map((partner) => partner.name.split(" ")[0]).join("|")})\\b`, "i"), form = {};
  for (const part of digits(question).split(/[.;!?]+(?=\s|$)|,\s+|\s+(?:but|and)\s+/i)) {
    if (!/\d/.test(part) || !CHANGE.test(part) || names.test(part) || /\bEGP\b|\bpounds?\b|%|\b(price|budget|total|cost)\b/i.test(part.replace(/\bin total\b/i, ""))) continue;
    const read = readScenario(`What if ${part}`, view); if (!read || (read.days && read.days <= KEPT)) continue;
    if (read.pieces) form.pieces = read.pieces; if (read.days) form.days = read.days;
  }
  return (form.pieces && form.pieces !== view.job.pieces) || (form.days && form.days !== view.job.days) ? form : null;
}

// The model's reading as the same form. A number that the person did not say never gets in.
export function fromReading(message, reading, view, { plan, workshop = null }) {
  const question = withoutUnit(withoutPast(message));
  if (!reading || ["approve", "not_our_service"].includes(reading.wants)) return null;
  const { job } = view, literal = numbersIn(question), said = saidIn(question), last = reading.goesOn ? plan : null, from = last?.order ?? job, fine = (value, now) => value === null || value === now || said(value);
  const budget = reading.budget && literal.includes(reading.budget) ? reading.budget : null;
  // When it goes on from the last plan, the numbers of the order now were only repeated.
  // Two halves of one plan, "500" and "9 days", and no word that compares them: one plan.
  const halves = reading.plans.length === 2 && !/\b(or|versus|vs|compare\w*|better|between|both)\b/i.test(question) && reading.plans.some((item) => item.pieces && !item.days && !item.more_days) && reading.plans.some((item) => item.days && !item.pieces && !item.more_pieces), asked = halves ? [{ ...reading.plans[0], ...Object.fromEntries(reading.plans.flatMap((item) => Object.entries(item).filter(([name, value]) => value && name !== "without"))), without: reading.plans.flatMap((item) => item.without) }] : reading.plans;
  // A number of one workshop is never the number of uniforms.
  const spoken = asked.map((item) => ({ ...item, pieces: item.pieces && ofWorkshop(question, view, workshop, item.pieces) ? null : item.pieces, more_pieces: item.more_pieces && ofWorkshop(question, view, workshop, Math.abs(item.more_pieces)) ? null : item.more_pieces })).map((item) => (last ? { ...item, pieces: item.pieces === job.pieces && !literal.includes(item.pieces) ? null : item.pieces, days: item.days === job.days && !literal.includes(item.days) ? null : item.days } : item));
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
  const { pieces = null, days = null, budget = null, without = [], goal = null, caps = {}, prices = {} } = form;
  const all = pieces ?? (/\b(all|whole|everything|every uniform)\b|\b(stay|keep|remain)\b[^.?!]{0,12}\b(under|below|within)\b/i.test(question) || numbersIn(question).includes(view.job.pieces) ? view.job.pieces : null);
  if (budget) return findOptions(view, rules, { goal: "within_budget", budget, pieces: all, days, without });
  // "And the cheapest way for that?": the goal is about the plan that we just spoke about.
  const about = goal && !pieces && !days && plan?.order && /\b(that|this plan|it)\b/i.test(question) ? plan.order : null;
  if (goal) return findOptions(view, rules, { goal, pieces: pieces ?? (about && about.pieces !== view.job.pieces ? about.pieces : null), days: days ?? (about && about.days !== view.job.days ? about.days : null), without });
  return pieces || days || without.length || Object.keys(caps).length || Object.keys(prices).length ? whatIf(view, rules, { pieces: pieces ?? null, days: days ?? null, without, caps, prices }) : null;
}
