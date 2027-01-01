// "What if we need 600?" The same rules that make the real offer work it out, on an order that
// is never saved. There is no second price or split engine here: LeadOrder does every step.
//
// A partner gave a quote for the real order only. For another order we use the limits that its
// own code sent with that quote: its pace, its most at once, its minimum and its price. So the
// result is an estimate, and the partners must answer again before it can be an offer.
import { LeadOrder } from "./lead-order.js";
import { digits } from "./garments.js";
const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
const memory = () => { const map = new Map(); return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) }; };
export const LABEL = "This is only a what-if. Your order has not changed.";

// What a partner could make of another order, from its own limits. null: we do not know.
export function estimate(partner, limits, job, terms) {
  const same = terms.pieces === job.pieces && terms.sewingDays === job.sewingDays;
  if (same) return { canMake: partner.canMake, minimumPieces: partner.minimumPieces, pricePerPiece: partner.pricePerPiece };
  const { piecesPerDay: pace, mostAtOnce: most } = limits ?? {};
  // Limits that do not explain the partner's own quote are not used.
  if (!pace || !most || Math.min(pace * job.sewingDays, most, job.pieces) !== partner.canMake) return null;
  const canMake = Math.min(pace * terms.sewingDays, most, terms.pieces);
  return { canMake, minimumPieces: partner.minimumPieces, pricePerPiece: partner.pricePerPiece };
}

export function run(view, { lead, partners, config, ownQuote, limits }, { pieces, days, without }) {
  const trial = new LeadOrder({ lead, partners, config, ownQuote, storage: memory() });
  const started = trial.startOrder({ pieces, days });
  if (!started.ok) return { ok: false, reason: started.reason };
  const terms = trial.askTerms(), unknown = [], tooSmall = [], leaving = [];
  for (const partner of view.partners) {
    if (partner.answer !== "offered") { if (partner.answer !== "left") unknown.push(partner.name); continue; }
    const offer = estimate(partner, limits[partner.id], view.job, terms), origin = trial.partner(partner.id).origin;
    if (!offer) { unknown.push(partner.name); continue; }
    if (offer.canMake < offer.minimumPieces) { tooSmall.push(partner.name); if (without.includes(partner.id)) leaving.push(partner.id); continue; }
    // Another order has no standing offer that the others would keep. So we look for its best split.
    if (without.includes(partner.id) && (!partner.share || pieces !== view.job.pieces || days !== view.job.days)) continue;
    trial.acceptQuote({ origin, name: "get_quote", args: terms, status: "succeeded", ticket: trial.ticket(), result: { ok: true, workshop: partner.id, ...terms, askedFor: terms.pieces, ...offer } });
    if (without.includes(partner.id)) leaving.push(partner.id);
  }
  // The same step as a real withdrawal: the others keep their pieces where they can.
  if (leaving.length && pieces === view.job.pieces && days === view.job.days && !view.offer.missing) trial.s.offer = { ...trial.s.offer, shares: view.offer.shares.map((share) => ({ ...share })) };
  for (const id of leaving) if (trial.s.partners[id].answer === "offered") trial.partnerLeft(id);
  return { ok: true, trial: trial.view(), unknown, tooSmall };
}

// changes: { pieces, days, without: [partner ids] }. Everything that is left out stays as it is.
export function whatIf(view, setup, changes) {
  const { job, offer } = view, pieces = changes.pieces ?? job.pieces, days = changes.days ?? job.days, without = changes.without ?? [];
  const nameOf = (id) => (id === setup.lead.id ? "we" : view.partners.find((partner) => partner.id === id).name);
  const gone = list(without.map(nameOf)), scenario = `${pieces} uniforms in ${days} days${without.length ? `, without ${gone}` : ""}`;
  const done = run(view, setup, { pieces, days, without });
  if (!done.ok) return { hypothetical: true, scenario, possible: false, words: `${scenario}: not possible. ${done.reason} ${LABEL}`, label: LABEL };
  const { trial, unknown, tooSmall } = done, made = pieces - trial.offer.missing, possible = !trial.offer.missing;
  const shares = trial.offer.shares.map((share) => ({ workshop: share.workshop, name: nameOf(share.workshop), pieces: share.pieces, pricePerPiece: share.pricePerPiece }));
  const makes = list(shares.map((share) => `${share.name} would make ${share.pieces}`)), asked = view.partners.some((partner) => partner.answer === "offered");
  const words = [`${scenario}:`];
  let help = null;
  if (possible) {
    const now = offer.missing ? null : trial.offer.total - offer.total;
    words.push(`possible. ${makes.replace(/^./, (letter) => letter.toUpperCase())}.`, `The total would be about ${money(trial.offer.total)}${now === null ? "" : now ? `, ${money(Math.abs(now))} ${now > 0 ? "more" : "less"} than now` : ", the same as now"}.`);
  } else {
    words.push(`not enough. Together we could make ${made} of ${pieces}, so ${trial.offer.missing} would have no workshop.`);
    help = asked ? wayOut(view, setup, { pieces, days, without }) : null;
    if (help) words.push(help.words);
    else if (!asked) words.push("Our partners have not given a quote yet, so this counts only our own work.");
  }
  const freed = view.partners.filter((partner) => without.includes(partner.id) && partner.share).reduce((sum, partner) => sum + partner.share, 0), other = pieces !== job.pieces || days !== job.days;
  if (freed && !other) words.push(possible ? `The others would take over its ${freed} pieces, and you would have to approve the new offer.`.replace("its", without.length > 1 ? "their" : "its") : `The others could not take over all of ${without.length > 1 ? "their" : "its"} ${freed} pieces.`);
  if (tooSmall.length) words.push(`${list(tooSmall)} would refuse: ${tooSmall.length > 1 ? "what they could make is below their smallest order" : "what it could make is below its smallest order"}.`);
  if (unknown.length && asked) words.push(`We have no quote from ${list(unknown)}, so ${unknown.length > 1 ? "they are" : "it is"} not counted.`);
  if (other && asked) words.push("It uses the limits that our partners gave. They must answer again before it is an offer.");
  words.push(LABEL);
  return { hypothetical: true, scenario, order: { pieces, days }, without, possible, couldMake: made, missing: trial.offer.missing, shares, total: possible ? trial.offer.total : null, difference: possible && !offer.missing ? trial.offer.total - offer.total : null, help, estimate: other, words: words.join(" "), label: LABEL };
}

// The smallest change that would make an impossible order possible: more days, or fewer pieces.
export function wayOut(view, setup, { pieces, days, without = [] }) {
  const fits = (changes) => { const done = run(view, setup, { pieces, days, without, ...changes }); return done.ok && !done.trial.offer.missing; };
  let more = null, fewer = null;
  for (let day = days + 1; day <= Math.min(days + 60, 365) && !more; day += 1) if (fits({ days: day })) more = day;
  const best = run(view, setup, { pieces, days, without });
  for (let count = best.ok ? pieces - best.trial.offer.missing : 0; count > 0 && !fewer; count -= 1) if (count < pieces && fits({ pieces: count })) fewer = count;
  if (!more && !fewer) return null;
  return { days: more, pieces: fewer, words: more && fewer ? `It would work with ${more} days, or with ${fewer} uniforms in ${days} days.` : more ? `It would work with ${more} days.` : `More days would not help. ${fewer} uniforms in ${days} days would work.` };
}

// ---- what the buyer's own words ask for ----
// The model fills in the tool. This reads the same question in code, so that a wrong number from
// the model never reaches the buyer. null: this is not a what-if.
const ASKS_IF = /\bwhat (if|happens? if|would happen if|about)\b|\bsuppose\b|\bimagine\b|\bif (we|i|they|you|it|the)\b|\b(could|would|can) (you|we|they|it) (still )?(do|make|manage|handle|finish|deliver|work)\b|\bshow me what happens\b|\bhow much (would|for)\b/i;
const LEAVES = /\b(leav\w*|left|withdr\w*|quits?|cancels?|drops? out|without|remove\w*|says? no|not use|exclud\w*|vanish\w*|disappear\w*|bails?|fails?|closes?|gone)\b/i;
// Which workshop is "the most expensive" or "the cheapest"? From their quotes, among those in the offer.
function dearest(words, view) {
  const used = view.partners.filter((partner) => partner.share).sort((a, b) => b.pricePerPiece - a.pricePerPiece);
  if (!used.length) return null;
  if (/\b(most|more|too|highest|worst)\b[^.]*\b(expensive|price|cost\w*|dear)\b|\b(price|cost\w*)\b[^.]*\b(most|highest|worst)\b/i.test(words)) return [used[0].id];
  return /\bcheapest\b/i.test(words) ? [used.at(-1).id] : null;
}
const GOES_ON = /^\s*(and|also|or|same|then|sorry|no,? i meant|i meant|i mean|actually|rather|make (it|that)|ok(ay)?,? (and|then)|what about|how about)\b/i;
const UNIT = /\b(days?|weeks?|months?|uniforms?|pieces|sets?|students?|pupils|children|kids|EGP|pounds?|percent)\b|%/i;
const PEOPLE = "uniforms?|pieces|sets?|students?|pupils|children|kids|boys|girls";
const FEWER = new RegExp(`\\b\\d+ (fewer|less)\\b|\\b\\d+ (${PEOPLE}) (\\w+ )?(leav\\w*|left|drop\\w*|go(ing)? away)\\b`, "i");
// trial: the what-if of the last answer, so that "And in 12 days?" goes on from it.
export function readScenario(question, view, { last = null, trial = null } = {}) {
  const more = trial?.order && GOES_ON.test(question) ? trial.order : null;
  // "Sorry, I meant 11": a number without a unit takes the place of the number that changed last.
  const bare = more && !UNIT.test(question) && !view.partners.some((partner) => new RegExp(`\\b${partner.name.split(" ")[0]}\\b`, "i").test(question)) ? Number(question.match(/\b(\d{1,4})\b/)?.[1]) || null : null;
  if (bare) { const fixes = /^\s*(sorry|no,? i mean\w*|i mean\w*|actually|rather)\b/i.test(question), other = !fixes || bare > 365 ? (bare < 60 ? "days" : "pieces") : more.days !== view.job.days && more.pieces === view.job.pieces ? "days" : more.pieces !== view.job.pieces && more.days === view.job.days ? "pieces" : bare < 60 ? "days" : "pieces"; return { pieces: more.pieces, days: more.days, without: trial.without ?? [], [other]: bare }; }
  const found = readOne(more ? `What if ${question.replace(/^\s*(what|how) about\b/i, "")}` : question, view, { last });
  if (!found || !more) return found;
  return { pieces: found.pieces ?? more.pieces, days: found.days ?? more.days, without: found.without.length ? found.without : trial.without ?? [] };
}
function readOne(question, view, { last }) {
  const words = digits(question), named = view.partners.filter((partner) => new RegExp(`\\b${partner.name.split(" ")[0]}\\b`, "i").test(words)).map((partner) => partner.id);
  const days = Number(words.match(/\b(\d+)[- ]?(?:more |extra )?days?\b/i)?.[1] ?? 0) || null;
  const counts = [...words.replace(/\bEGP\s*\d+|\b\d+\s*(EGP|pounds?|percent|minutes?|hours?)\b|\d+\s*%|\bnot \d+\b/gi, " ").replace(/\b\d+[- ]?(?:more |extra )?days?\b/gi, " ").matchAll(/\b(\d{1,5})\b/g)].map((item) => Number(item[1])).filter((value) => value > 0);
  const theirs = /\b(it|they|them|that one|this one)\b/i.test(words) && !named.length && last ? [last] : named;
  // "The most expensive one": the words say which workshop, so nobody has to guess.
  const outOf = named.length > 0 && /\b(drop\w*|los(e|t|ing)|skip\w*|remove\w*|kick\w* out)\b/i.test(words);
  const without = outOf || LEAVES.test(words) || /\bdrop (it|them|him|that|this)\b/i.test(words) ? (named.length ? named : dearest(words, view) ?? theirs) : [];
  // "We need 280 uniforms in 12 days. Can you do it?" is an order, not a what-if.
  if (/^\s*(hi|hello|hey)?[,!. ]*(we|i)('d| would)? (need|want|like)\b/i.test(words) && !/\bif\b/i.test(words)) return null;
  // "We might get 50 more students": not sure, so it is no change. A plain question that names
  // another number is a what-if too. Trying it changes nothing.
  const unsure = /\b(might|may|maybe|perhaps|possibly|probably|not sure)\b/i.test(words) && (counts.length || days);
  const other = /\?\s*$/.test(words) && !/\b(change|make it|set|approv\w*|quotes?)\b/i.test(words) && ((days && days !== view.job.days) || (new RegExp(`\\b\\d+ (more |extra |new |additional )?(${PEOPLE})\\b`, "i").test(words) && counts[0] !== view.job.pieces));
  if (!ASKS_IF.test(words) && !(outOf && !view.partners.some((partner) => named.includes(partner.id) && partner.answer === "left")) && !(without.length && /\bwithout\b|\bdrop (it|them|him|that|this)\b/i.test(words)) && !unsure && !other) return null;
  // "Could Safsaf make 180?" is about one workshop's part, and not about another order.
  if (named.length && !without.length) return null;
  const added = (unit) => new RegExp(`\\b\\d+ (more|extra|new|additional)${unit}\\b`, "i").test(words);
  const pieces = counts.length ? (added("( uniforms?| pieces| sets)?(?! days?)") ? view.job.pieces + counts[0] : FEWER.test(words) ? Math.max(1, view.job.pieces - counts[0]) : counts[0]) : null;
  const scenario = { pieces, days: days ? (added(" days?") ? view.job.days + days : days) : null, without };
  return scenario.pieces || scenario.days || without.length ? scenario : null;
}
