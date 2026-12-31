// "What is the earliest?", "I have 170,000", "10 days or 14?" The same rules as the real offer try
// many plans and give the best one for the buyer's goal. Nothing here changes the order, and nothing
// here sets a price: every plan comes from what-if.js, which runs the rules of lead-order.js.
import { LABEL, run, whatIf } from "./what-if.js";
import { digits } from "./garments.js";
const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
export const GOALS = ["earliest_date", "within_budget", "lower_cost", "fewest_workshops", "most_pieces"];
const LATER = 60; // we look at most this many days ahead
const ESTIMATE = "It uses the limits that our partners gave. They must answer again before it is an offer.";

function plans(view, setup) {
  const memory = new Map();
  return (pieces, days, without = []) => {
    const key = `${pieces}/${days}/${without}`;
    if (!memory.has(key)) { const done = run(view, setup, { pieces, days, without }); memory.set(key, done.ok ? { made: pieces - done.trial.offer.missing, all: !done.trial.offer.missing, total: done.trial.offer.missing ? null : done.trial.offer.total, partners: done.trial.partners.filter((partner) => partner.share) } : { made: 0, all: false, total: null, partners: [] }); }
    return memory.get(key);
  };
}

// The best plan for one goal. Its shape is the shape of a what-if, so the same card and the same
// check of the agent's words work for both. key: the numbers that an answer must have.
export function findOptions(view, setup, { goal, pieces = null, days = null, budget = null }) {
  const { job, offer } = view, wanted = pieces ?? job.pieces, by = days ?? job.days, plan = plans(view, setup), asked = view.partners.some((partner) => partner.answer === "offered");
  const now = plan(job.pieces, job.days), notAsked = asked ? "" : "Our partners have not given a quote yet, so this counts only our own work. ";
  const answer = (best, words, key) => ({ ...(best ? whatIf(view, setup, best) : { hypothetical: true, scenario: `${wanted} uniforms in ${by} days`, possible: false, order: null, without: [] }), goal, key: key.filter((value) => value !== null), words: `${notAsked}${words} ${asked ? `${ESTIMATE} ` : ""}${LABEL}`, label: LABEL, possible: null, scenario: best ? `${best.pieces} uniforms in ${best.days} days` : `${wanted} uniforms in ${by} days` });
  const against = (total) => (now.total === null || total === now.total ? "" : `, ${money(Math.abs(total - now.total))} ${total > now.total ? "more" : "less"} than now`);
  if (goal === "earliest_date") {
    for (let day = 1; day <= by + LATER; day += 1) if (plan(wanted, day).all) { const best = plan(wanted, day); return answer({ pieces: wanted, days: day }, `The earliest for ${wanted} uniforms is ${day} days${day - 1 > setup.config.reserveDays ? `: in ${day - 1} days we could make only ${plan(wanted, day - 1).made}` : ""}. The total would be about ${money(best.total)}${against(best.total)}.`, [day]); }
    return answer(null, `More days would not be enough for ${wanted} uniforms: together we could make ${plan(wanted, by + LATER).made} at most.`, [plan(wanted, by + LATER).made]);
  }
  if (goal === "within_budget") {
    const most = (day) => { for (let count = Math.min(plan(5000, day).made, Math.floor((budget - setup.config.logistics) / Math.min(...[view.leadPrice, ...view.partners.map((partner) => partner.pricePerPiece)].filter(Boolean)))); count > 0; count -= 1) if (plan(count, day).all && plan(count, day).total <= budget) return count; return 0; };
    const count = most(by), later = by + 5 <= 365 ? most(by + 5) : count;
    if (!count) return answer(null, `${money(budget)} is not enough for an order in ${by} days.`, [budget]);
    return answer({ pieces: count, days: by }, `With ${money(budget)} you could get up to ${count} uniforms in ${by} days, for about ${money(plan(count, by).total)}.${later > count ? ` With ${by + 5} days it could be ${later}.` : ""}`, [count]);
  }
  if (goal === "lower_cost") {
    const here = plan(wanted, by); let best = { day: by, total: here.total ?? Infinity };
    for (let day = by + 1; day <= Math.min(by + LATER, 365); day += 1) { const { total } = plan(wanted, day); if (total !== null && total < best.total) best = { day, total }; }
    if (best.total === Infinity) return answer(null, `We cannot make ${wanted} uniforms, also with more days.`, [wanted]);
    if (best.day === by) return answer({ pieces: wanted, days: by }, `More days would not make it cheaper: ${money(best.total)} is the lowest total for ${wanted} uniforms with these workshops. Only fewer uniforms would cost less.`, [best.total]);
    return answer({ pieces: wanted, days: best.day }, `With ${best.day} days, ${wanted} uniforms would cost about ${money(best.total)}${against(best.total)}. That is the lowest total we find: waiting longer saves nothing more. No workshop lowers its price; the split changes.`, [best.day, best.total]);
  }
  if (goal === "fewest_workshops") {
    const ids = view.partners.filter((partner) => partner.answer === "offered").map((partner) => partner.id), nameOf = (id) => view.partners.find((partner) => partner.id === id).name;
    let before = "";
    for (let size = 0; size <= ids.length; size += 1) {
      const groups = [...Array(2 ** ids.length).keys()].map((mask) => ids.filter((_, index) => mask & (1 << index))).filter((group) => group.length === size);
      const tried = groups.map((group) => ({ group, ...plan(wanted, by, ids.filter((id) => !group.includes(id))) })), good = tried.filter((item) => item.all).sort((a, b) => a.total - b.total)[0];
      if (good) { const same = !pieces && !days && offer.total === good.total; return answer({ pieces: wanted, days: by, without: ids.filter((id) => !good.group.includes(id)) }, `${before}The fewest is ${size} partner${size === 1 ? "" : "s"}${size ? ` (${list(good.group.map(nameOf))})` : ""} beside us, for about ${money(good.total)}${same ? ". This offer already does that" : against(good.total)}.`, [good.total]); }
      before = size === 0 ? "Not alone: we could make only " + `${Math.max(...tried.map((item) => item.made))} of ${wanted}. ` : `With ${size} partner${size === 1 ? "" : "s"} it is not enough: at most ${Math.max(...tried.map((item) => item.made))} of ${wanted}. `;
    }
    return answer(null, `${before}It is not possible in ${by} days.`, [wanted]);
  }
  const most = plan(5000, by).made; // most_pieces
  return answer(most ? { pieces: most, days: by } : null, most ? `In ${by} days we could make ${most} uniforms at most, for about ${money(plan(most, by).total)}.` : `In ${by} days we could make nothing.`, [most]);
}

// Two or three plans side by side.
export function compare(view, setup, scenarios) {
  const all = scenarios.slice(0, 3).map((scenario) => whatIf(view, setup, scenario)), fine = all.filter((item) => item.possible), cheap = [...fine].sort((a, b) => a.total - b.total)[0];
  const words = all.map((item) => `${item.scenario}: ${item.possible ? `about ${money(item.total)}` : `not enough, ${item.missing ?? "some"} pieces would have no workshop`}.`);
  if (fine.length > 1) { const dear = [...fine].sort((a, b) => b.total - a.total)[0]; words.push(cheap.total === dear.total ? "They cost the same, so the earlier date is better." : fine.every((item) => item.order.pieces === cheap.order.pieces) ? `${cheap.order.days} days ${cheap.order.days > dear.order.days ? "costs" : "is earlier and costs"} ${money(dear.total - cheap.total)} less${cheap.order.days > dear.order.days ? `, but you wait ${cheap.order.days - dear.order.days} days more` : ""}.` : `The difference is ${money(dear.total - cheap.total)}.`); }
  return { ...(cheap ?? all[0]), goal: "compare", possible: null, scenario: all.map((item) => item.scenario).join(" or "), key: all.map((item) => (item.possible ? item.total : item.missing)).filter((value) => value !== null && value !== undefined), words: `${words.join(" ")} ${LABEL}` };
}

// ---- the same goals, read in code from the buyer's own words, as a safety net ----
const amountIn = (words) => Number(words.match(/\bEGP\s*(\d{4,7})\b/i)?.[1] ?? words.match(/\b(\d{4,7})\s*(EGP|pounds?|budget)\b/i)?.[1] ?? words.match(/\b(?:budget|spend|afford)\b\D{0,20}(\d{4,7})\b/i)?.[1] ?? 0) || null;
export function readGoal(question, view) {
  const words = digits(question), days = Number(words.match(/\b(\d+) ?days?\b/i)?.[1]) || null, budget = amountIn(words), count = Number(words.match(/\b(\d+) (?:uniforms?|pieces|sets?)\b/i)?.[1]) || null;
  const pieces = count !== view.job.pieces ? count : null;
  if (/\bapprov\w*\b/i.test(words)) return null;
  if (budget && /\b(have|budget|afford|spend|limit\w*|ceiling|maximum|at most|up to|under|within|below|gave|get)\b/i.test(words)) return { goal: "within_budget", budget, days };
  if (/\b(earliest|soonest|fastest|quickest|how (soon|quickly|fast)|as soon as)\b/i.test(words)) return { goal: "earliest_date", pieces };
  if (/\b(simpler|enough|manage)\b[^?]*\b(partners?|workshops?)\b|\b(partners?|workshops?)\b[^?]*\b(simpler|enough)\b|\b((one|1|single|fewer|fewest|less) (partners?|workshops?)|(fewer|fewest) (people|companies|shops))\b/i.test(words)) return { goal: "fewest_workshops", days };
  if (/\b(cheaper|save|saving|saves|cost less|lower (the )?(cost|price|total))\b/i.test(words) && /\b(wait\w*|later|longer|more (time|days)|patien\w*|no hurry)\b/i.test(words) && !days) return { goal: "lower_cost", pieces };
  if (/\bhow many\b.*\b(can|could)\b/i.test(words) && (days || /\bby then\b|\bin (that|this) time\b/i.test(words)) && !count) return { goal: "most_pieces", days };
  return null;
}
export function readCompare(question, view) {
  const words = digits(question).replace(/\b(\d+)( ?(?:and|or|vs\.?|versus|to|with) ?)(?=\d+ days)/gi, "$1 days$2"), days = [...new Set([...words.matchAll(/\b(\d+)[- ]?days?\b/gi)].map((item) => Number(item[1])))], counts = [...new Set([...words.matchAll(/\b(\d+) (?:uniforms?|pieces|sets?)\b/gi)].map((item) => Number(item[1])))];
  const both = words.match(/\b(\d{2,4}) (?:against|or|and|versus|vs\.?|to|with) (\d{2,4}) (?:uniforms?|pieces|sets?)\b/i);
  if (both && both[1] !== both[2]) counts.splice(0, counts.length, Number(both[1]), Number(both[2]));
  if (!both && !/\b(or|compare\w*|versus|vs|against|better|side by side|difference|between)\b/i.test(words)) return null;
  if (days.length > 1) return days.slice(0, 3).map((value) => ({ pieces: counts.length === 1 ? counts[0] : null, days: value }));
  return counts.length > 1 ? counts.slice(0, 3).map((value) => ({ pieces: value, days: days[0] ?? null })) : null;
}
