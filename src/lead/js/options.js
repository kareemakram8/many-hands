// "What is the earliest?", "I have 170,000", "10 days or 14?" The same rules as the real offer try
// many plans and give the best one for the buyer's goal. Nothing here changes the order, and nothing
// here sets a price: every plan comes from what-if.js, which runs the rules of lead-order.js.
import { LABEL, estimate, run, whatIf } from "./what-if.js";
import { beside, newsOf, noQuote } from "./lowest.js";
import { approvalNote } from "./approval.js";
import { digits } from "./garments.js";
const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
export const GOALS = ["earliest_date", "within_budget", "lower_cost", "fewest_workshops", "most_pieces", "my_choices", "sooner_same_money", "less_of_both", "cheapest_same_day", "day_by_day"];
const LATER = 60; // we look at most this many days ahead
const ESTIMATE = "It uses the limits that our partners gave. They must answer again before it is an offer.";

// Every plan counts each workshop that the buyer could still use, on its newest terms: see lowest.js.
const whole = (view, setup, pieces, days) => { const terms = { pieces, sewingDays: days - setup.config.reserveDays }, now = setup.extra ?? []; return { ...setup, extra: [...now, ...beside(view, terms, (partner) => estimate(partner, setup.limits[partner.id], view.job, terms)).filter((item) => !now.some((other) => other.id === item.id && other.pieces === item.pieces && other.sewingDays === item.sewingDays))] }; };
function plans(view, setup) {
  const memory = new Map(), refused = new Set(view.partners.filter((partner) => partner.answer === "refused").map((partner) => partner.name));
  return (pieces, days, without = []) => {
    const key = `${pieces}/${days}/${without}`;
    if (!memory.has(key)) { const done = run(view, whole(view, setup, pieces, days), { pieces, days, without }), same = pieces === view.job.pieces && days === view.job.days; memory.set(key, done.ok ? { open: done.unknown.filter((name) => !(same && refused.has(name)) && !without.some((id) => view.partners.find((partner) => partner.id === id)?.name === name)), made: pieces - done.trial.offer.missing, all: !done.trial.offer.missing, total: done.trial.offer.missing ? null : done.trial.offer.total, partners: done.trial.partners.filter((partner) => partner.share) } : { open: [], made: 0, all: false, total: null, partners: [] }); }
    return memory.get(key);
  };
}

// The best plan for one goal. Its shape is the shape of a what-if, so the same card and the same
// check of the agent's words work for both. key: the numbers that an answer must have.
export function findOptions(view, setup, { goal, pieces = null, days = null, budget = null, without: gone = [] }) {
  const { job, offer } = view, wanted = pieces ?? job.pieces, by = days ?? job.days, every = plans(view, setup), plan = (count, day, without = []) => every(count, day, [...new Set([...gone, ...without])]), left = gone.length ? ` without ${list(gone.map((id) => view.partners.find((partner) => partner.id === id).name))}` : "", asked = view.partners.some((partner) => partner.answer === "offered");
  const now = offer.missing || gone.length ? plan(job.pieces, job.days) : { ...plan(job.pieces, job.days), all: true, total: offer.total }, // the offer on the page, also when a cheaper split exists
     notAsked = asked ? "" : "Our partners have not given a quote yet, so this counts only our own work. ";
  const answer = (best, words, key) => ({ ...(best ? whatIf(view, whole(view, setup, best.pieces, best.days), { without: gone, ...best }) : { hypothetical: true, scenario: `${wanted} uniforms in ${by} days`, possible: false, order: null, without: [] }), goal, key: key.filter((value) => value !== null), words: `${notAsked}${words} ${asked ? `${ESTIMATE} ` : ""}${view.approved ? `${approvalNote(view)} ` : ""}${LABEL}`, label: LABEL, possible: null, scenario: `${best ? `${best.pieces} uniforms in ${best.days} days` : `${wanted} uniforms in ${by} days`}${left}` });
  const news = (best) => { const words = newsOf(best.partners, view); return words ? ` ${words}` : ""; }, claimed = (result, claim) => ({ ...result, claim: Boolean(claim) }); // claim: it may be called the lowest
  const against = (total) => (now.total === null || total === now.total ? "" : `, ${money(Math.abs(total - now.total))} ${total > now.total ? "more" : "less"} than now`);
  if (goal === "earliest_date") {
    for (let day = 1; day <= by + LATER; day += 1) if (plan(wanted, day).all) { const best = plan(wanted, day); return answer({ pieces: wanted, days: day }, `The earliest for ${wanted} uniforms is ${day} days${day - 1 > setup.config.reserveDays ? `: in ${day - 1} days we could make only ${plan(wanted, day - 1).made}` : ""}. The total would be about ${money(best.total)}${against(best.total)}.`, [day]); }
    return answer(null, `More days would not be enough for ${wanted} uniforms: together we could make ${plan(wanted, by + LATER).made} at most.`, [plan(wanted, by + LATER).made]);
  }
  // "Sooner, but not more money", and "less time and less money". Each day less often costs more, so the
  // answer shows what is possible, and what would have to change.
  if (goal === "sooner_same_money" || goal === "less_of_both") {
    if (now.total === null) return findOptions(view, setup, { goal: "earliest_date", pieces, without: gone });
    const rows = []; for (let day = job.days - 1; day >= setup.config.reserveDays + 1 && rows.length < 2; day -= 1) { const all = every(job.pieces, day, gone); let count = job.pieces; while (count > 0 && !(every(count, day, gone).all && every(count, day, gone).total <= now.total)) count -= 1; if (count) rows.push({ day, total: all.total, count, price: every(count, day, gone).total }); }
    const hit = rows.find((row) => row.total !== null && row.total <= now.total && (goal === "sooner_same_money" || row.total < now.total));
    if (hit) return answer({ pieces: job.pieces, days: hit.day }, `Yes: ${job.pieces} uniforms in ${hit.day} days would cost about ${money(hit.total)}${against(hit.total)}.`, [hit.day, hit.total]);
    const first = rows[0], fewer = goal === "less_of_both" && first ? Math.max(...[...Array(first.count).keys()].map((step) => first.count - step).filter((count) => every(count, first.day, gone).all && every(count, first.day, gone).total < now.total).slice(0, 1)) : first?.count;
    if (!first) return answer(null, `No. ${job.days} days is already the earliest for ${money(now.total)}.`, [job.days]);
    return answer({ pieces: fewer, days: first.day }, `Not with all ${job.pieces} uniforms: ${first.total === null ? `${first.day} days is too short for them` : `${first.day} days would cost about ${money(first.total)}${against(first.total)}`}. Less time means that more work goes to the dearer workshops. For ${goal === "less_of_both" ? "less than" : "the same money as"} now, ${money(now.total)}, you could get up to ${fewer} uniforms in ${first.day} days. So you choose: the date, the price or the number.`, [first.day, fewer]);
  }
  if (goal === "cheapest_same_day") {
    const here = plan(wanted, by), less = now.total !== null && wanted === job.pieces && by === job.days && here.total !== null && here.total < now.total;
    return claimed(answer({ pieces: wanted, days: by }, here.total === null ? `In ${by} days we cannot make ${wanted} uniforms.` : here.open.length ? `For ${wanted} uniforms in ${by} days, the quotes that we have come to ${money(here.total)}. ${noQuote(here.open)}`
      : less ? `For ${wanted} uniforms in ${by} days, the lowest total that we find is ${money(here.total)}${against(here.total)}.${news(here)} You choose a plan on the page, and then you approve the new offer.` : `For ${wanted} uniforms in ${by} days, ${money(here.total)} is already the lowest total that we find.${news(here)} Without moving the date, only fewer uniforms would cost less.`, [here.total ?? wanted]), here.total !== null && !here.open.length);
  }
  // What one more day is worth, day by day, until nothing changes.
  if (goal === "day_by_day") {
    const rows = [], gaps = new Set(); for (let day = by; day <= Math.min(by + 12, 365) && rows.length < 5; day += 1) { const { total, open } = plan(wanted, day); for (const name of open) gaps.add(name); if (total !== null) { if (rows.length && rows.at(-1).total === total) break; rows.push({ day, total }); } }
    if (!rows.length) return answer(null, `More days would not be enough for ${wanted} uniforms.`, [wanted]);
    return answer({ pieces: wanted, days: rows.at(-1).day }, `${wanted} uniforms: ${list(rows.map((row) => `${row.day} days about ${money(row.total)}`))}. ${gaps.size ? noQuote([...gaps]) : `After ${rows.at(-1).day} days, waiting saves nothing more.`}`, rows.map((row) => row.total));
  }
  // Fastest, cheapest and the order now, side by side.
  if (goal === "my_choices") {
    const fast = findOptions(view, setup, { goal: "earliest_date", pieces, without: gone }), low = findOptions(view, setup, { goal: "lower_cost", pieces, without: gone }), rows = [["The fastest", fast.order], [low.claim ? "The cheapest" : "With more time", low.order], ["The order now", now.all ? job : null]].filter(([, order]) => order), seen = new Set();
    const said = rows.map(([name, order]) => `${name}: ${order.days} days, about ${money(order === job ? now.total : plan(order.pieces, order.days).total)}.`), key = rows.flatMap(([, order]) => [order.days, plan(order.pieces, order.days).total]).filter((value) => !seen.has(value) && seen.add(value));
    if (!rows.length) return answer(null, `We cannot make ${wanted} uniforms, also with more days.`, [wanted]);
    return answer(low.order ?? fast.order, `${wanted} uniforms${left}. ${said.join(" ")} ${now.all ? "" : `The order now, ${job.pieces} in ${job.days} days, is not possible. `}The price of one set stays the same: only the split between workshops changes.`, key);
  }
  const mostFor = (day) => { for (let count = Math.min(plan(5000, day).made, Math.floor((budget - setup.config.logistics) / Math.min(...[view.leadPrice, ...view.partners.map((partner) => partner.pricePerPiece)].filter(Boolean)))); count > 0; count -= 1) if (plan(count, day).all && plan(count, day).total <= budget) return count; return 0; };
  // A fixed date and a fixed budget that do not fit: would another date help?
  const more = (fixed) => { for (let day = fixed + 1; day <= Math.min(fixed + LATER, 365); day += 1) { const { total } = plan(pieces, day); if (total !== null && total <= budget) return ` With ${day} days it would work, for about ${money(total)}.`; } return " Another date would not help."; };
  // All the uniforms, and not more than this money: is there a day on which it works?
  if (goal === "within_budget" && pieces) {
    const from = days ?? 1, to = days ?? Math.min(by + LATER, 365); let fit = null, low = null; const gaps = new Set();
    for (let day = from; day <= to; day += 1) { const { total, open } = plan(pieces, day); for (const name of open) gaps.add(name); if (total === null) continue; if (!low || total < low.total) low = { day, total }; if (total <= budget && !fit) fit = { day, total }; }
    if (fit) return answer({ pieces, days: fit.day }, `Yes, with ${fit.day} days${left}: ${pieces} uniforms would cost about ${money(fit.total)}, below ${money(budget)}.${fit.day > 1 && plan(pieces, fit.day - 1).total ? ` With ${fit.day - 1} days it would be ${money(plan(pieces, fit.day - 1).total)}.` : ""}`, [fit.day, fit.total]);
    if (low) return answer({ pieces, days: low.day }, `No: ${pieces} uniforms${left} for ${money(budget)} is not possible${days ? ` in ${days} days` : ""}. ${gaps.size ? `With the quotes that we have it is ${money(low.total)}, with ${low.day} days. ${noQuote([...gaps])}` : `The lowest total is ${money(low.total)}, with ${low.day} days, because each workshop sets its own price.`} For ${money(budget)} you could get ${mostFor(low.day)} uniforms${days ? ` in ${days} days` : ""}.${days ? more(days) : ""}`, [low.total]);
    return answer(null, `No: we cannot make ${pieces} uniforms${left}${days ? ` in ${days} days` : ""}.`, [pieces]);
  }
  if (goal === "within_budget") {
    const most = mostFor;
    const count = most(by), later = by + 5 <= 365 ? most(by + 5) : count;
    if (!count) return answer(null, `${money(budget)} is not enough for an order in ${by} days.`, [budget]);
    return answer({ pieces: count, days: by }, `With ${money(budget)} you could get up to ${count} uniforms in ${by} days${left}, for about ${money(plan(count, by).total)}.${later > count ? ` With ${by + 5} days it could be ${later}.` : ""}`, [count]);
  }
  if (goal === "lower_cost") {
    const here = plan(wanted, by), gaps = new Set(here.open); let best = { day: by, total: here.total ?? Infinity };
    for (let day = by + 1; day <= Math.min(by + LATER, 365); day += 1) { const { total, open } = plan(wanted, day); for (const name of open) gaps.add(name); if (total !== null && total < best.total) best = { day, total }; }
    if (best.total === Infinity) return answer(null, `We cannot make ${wanted} uniforms, also with more days.`, [wanted]);
    // First a better plan for the same date, when the offer on the page is not the lowest. It needs no other date and no other number.
    const less = now.total !== null && wanted === job.pieces && by === job.days && here.total !== null && here.total < now.total, open = [...gaps], first = !less ? "" : `${here.open.length ? `Without moving the date you could pay ${money(here.total)}` : `Without moving the date, the lowest total that we find is ${money(here.total)}`}${against(here.total)}.${news(here)} You choose a plan on the page, and then you approve the new offer. `, key = less ? [here.total] : [];
    if (best.day === by) return claimed(answer({ pieces: wanted, days: by }, open.length ? `${first}With the quotes that we have, more days would not make it cheaper than ${money(best.total)}. ${noQuote(open)}` : `${first}More days would not make it cheaper: ${money(best.total)} is the lowest total for ${wanted} uniforms with these workshops. Only fewer uniforms would cost less.`, [best.total]), !open.length);
    return claimed(answer({ pieces: wanted, days: less ? by : best.day }, `${first}With ${best.day} days, ${wanted} uniforms would cost about ${money(best.total)}${against(best.total)}.${less ? "" : news(plan(wanted, best.day))} ${open.length ? noQuote(open) : "That is the lowest total we find: waiting longer saves nothing more."} No workshop lowers its price; the split changes.`, [...key, best.day, best.total]), !open.length);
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
  if (fine.length > 1) { const dear = [...fine].sort((a, b) => b.total - a.total)[0]; words.push(cheap.total === dear.total ? "They cost the same, so the earlier date is better." : fine.every((item) => item.order.pieces === cheap.order.pieces) ? cheap.order.days === dear.order.days ? `${cheap.withoutNames ? `Without ${cheap.withoutNames} it` : "The first"} costs ${money(dear.total - cheap.total)} less.` : `${cheap.order.days} days ${cheap.order.days > dear.order.days ? "costs" : "is earlier and costs"} ${money(dear.total - cheap.total)} less${cheap.order.days > dear.order.days ? `, but you wait ${cheap.order.days - dear.order.days} days more` : ""}.` : `The difference is ${money(dear.total - cheap.total)}.`); }
  return { ...(cheap ?? all[0]), goal: "compare", possible: null, scenario: all.map((item) => item.scenario).join(" or "), key: all.map((item) => (item.possible ? item.total : item.missing)).filter((value) => value !== null && value !== undefined), words: `${words.join(" ")} ${view.approved ? `${approvalNote(view)} ` : ""}${LABEL}` };
}

// ---- the same goals, read in code from the buyer's own words, as a safety net ----
const amountIn = (words) => Number(words.match(/\bEGP\s*(\d{4,7})\b/i)?.[1] ?? words.match(/\b(\d{4,7})\s*(EGP|pounds?|budget)\b/i)?.[1] ?? words.match(/\b(?:budget|spend|afford)\b\D{0,20}(\d{4,7})\b/i)?.[1] ?? words.match(/\b(?:over|under|below|above|exceed\w*|within|than|only|just|have|got|to|is)\b[^\d.?!]{0,12}?(\d{5,7})\b/i)?.[1] ?? words.match(/\b(\d{5,7}) (?:max\w*|at most|tops|or less|only)\b/i)?.[1] ?? 0) || null;
export function readGoal(question, view) {
  const words = digits(question), plus = Number(words.match(/\b(\d+) (?:more|extra) days?\b/i)?.[1]) || 0, days = plus ? view.job.days + plus : Number(words.match(/\b(\d+) ?days?\b/i)?.[1]) || null, budget = amountIn(words), count = Number(words.match(/\b(\d+) (?:uniforms?|pieces|sets?)\b/i)?.[1] ?? (budget ? words.match(/\b(?:all|need|make|get|of) (\d{2,4})\b(?! ?(?:EGP|pounds?|days?|percent|%|more|extra))/i)?.[1] : 0)) || null;
  const pieces = count !== view.job.pieces ? count : null;
  if (/\bapprov\w*\b/i.test(words)) return null;
  if (budget && /\b(have|budget|afford|spend|limit\w*|ceiling|max|maximum|tops|or less|at most|up to|under|within|below|gave|get|tight|for|over|exceed\w*|more than|only|pledged|donat\w*|no more)\b/i.test(words)) return { goal: "within_budget", budget, days, pieces: count ?? (/\ball\b|\bwhole\b/i.test(words) || new RegExp(`\\b${view.job.pieces}\\b`).test(words) ? view.job.pieces : null) };
  if (/\b(rank|list|show|give)\b[^?]*\b(choices|options|possibilities|alternatives)\b|\bwhat are my (choices|options)\b/i.test(words)) return { goal: "my_choices" };
  if (/\b(earliest|soonest|fastest|quickest|sooner|faster|quicker|how (soon|quickly|fast)|as soon as)\b/i.test(words)) return { goal: "earliest_date", pieces };
  if (/\b(simpler|enough|manage)\b[^?]*\b(partners?|workshops?)\b|\b(partners?|workshops?)\b[^?]*\b(simpler|enough)\b|\b((one|1|single|fewer|fewest|less) (partners?|workshops?)|(fewer|fewest) (people|companies|shops))\b/i.test(words)) return { goal: "fewest_workshops", days };
  if (/\b(cheapest|lowest) (way|plan|option|total) (to|for|of)\b/i.test(words) && !days) return { goal: "lower_cost", pieces };
  if (/\b(cheap\w*|low\w*|least|minimum|price|cost|pay)\b/i.test(words) && /\b(time|date|day|deadline) (does not|doesn['’]?t|is not|isn['’]?t) (matter|important)\b|\bno (hurry|rush)\b/i.test(words) && !days) return { goal: "lower_cost", pieces };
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
