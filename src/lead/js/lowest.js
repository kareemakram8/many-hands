// "Cheapest", "lowest", "nothing is cheaper": may we say it? Only this file decides, and no AI.
// A total may be called the lowest only when every plan for the same pieces and the same days was counted:
//   every workshop that the buyer could still use, on its newest terms: also one that changed its terms, and one that the buyer left out
//   no quote is missing. Then nobody can know the lowest total, and nobody here says it
// Real failure, January 2, 2027: after Blue Thimble changed its terms the page called EGP 183,663 the lowest, beside a plan for EGP 182,780.
import { planOrder } from "./planner.js";
import { changeWords } from "./journey.js";
const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

// What the buyer can use of one workshop for these days. out: known, and it takes no part. open: we do not know.
export function termsOf(partner, sewingDays) {
  if (partner.answer === "offered") return partner;
  if (partner.answer === "left_out" && partner.quote) return partner.quote;
  if (partner.answer === "changed" && partner.change) return partner.change.now.sewingDays <= sewingDays ? partner.change.now : "out";
  return ["left", "refused"].includes(partner.answer) ? "out" : "open";
}
// The workshops that the plans for these pieces and days must count beside the quotes in the offer.
// Same shape as an answer about another order, so the rules of what-if.js take them like every other quote.
export const beside = (view, { pieces, sewingDays }, estimate) => view.partners.filter((partner) => ["changed", "left_out"].includes(partner.answer)).map((partner) => {
  const terms = termsOf(partner, sewingDays), known = typeof terms === "string" ? null : partner.answer === "left_out" ? estimate({ ...partner, ...terms, answer: "offered" }) : terms;
  return known && { id: partner.id, name: partner.name, pieces, sewingDays, canMake: Math.min(known.canMake, pieces), minimumPieces: known.minimumPieces, pricePerPiece: known.pricePerPiece };
}).filter((item) => item && item.canMake >= item.minimumPieces);

// The lowest total for the order on the page. guests: quotes of outside workshops for exactly this order.
export function lowestNow(view, { lead, feeRate }, guests = []) {
  const { job, offer } = view, open = [], offers = view.leadCanMake ? [{ workshop: lead.id, canMake: view.leadCanMake, minimumPieces: Math.min(lead.minimum ?? 1, view.leadCanMake), pricePerPiece: view.leadPrice ?? lead.price }] : [];
  const add = (id, terms) => { if (terms.canMake >= terms.minimumPieces) offers.push({ workshop: id, canMake: Math.min(terms.canMake, job.pieces), minimumPieces: terms.minimumPieces, pricePerPiece: terms.pricePerPiece, fee: feeRate }); };
  for (const partner of view.partners) { const terms = termsOf(partner, job.sewingDays); if (terms === "open") open.push(partner.name); else if (terms !== "out") add(partner.id, terms); }
  for (const guest of guests) if (guest.pieces === job.pieces && guest.sewingDays === job.sewingDays && !view.partners.some((partner) => partner.id === guest.id)) add(guest.id, guest);
  const plan = planOrder(job.pieces, offers), fee = Math.round(plan.shares.filter((share) => share.workshop !== lead.id).reduce((sum, share) => sum + share.pieces * share.pricePerPiece, 0) * feeRate);
  const total = plan.pieces === job.pieces ? plan.sewing + fee + offer.logistics : null, used = plan.shares.map((share) => view.partners.find((partner) => partner.id === share.workshop) ?? guests.find((guest) => guest.id === share.workshop)).filter(Boolean);
  return { complete: !open.length, open, total, shares: plan.shares, here: !open.length && !offer.missing && total === offer.total, news: newsOf(used, view) };
}
// The same from the order alone, when nobody worked it out before: the lead's own part and the fee are read from the offer.
export function lowestIn(view) {
  const own = view.offer.shares.find((share) => !view.partners.some((partner) => partner.id === share.workshop)), work = view.offer.shares.filter((share) => share !== own).reduce((sum, share) => sum + share.pieces * share.pricePerPiece, 0);
  return lowestNow(view, { lead: { id: own?.workshop ?? "lead", minimum: 1 }, feeRate: work ? view.offer.fee / work : 0 });
}
// What the buyer would have to accept for a plan: new terms, or a workshop that is not in the plan now.
export const newsOf = (used, view) => used.map((item) => view.partners.find((partner) => partner.id === item.id) ?? item).map((partner) => (partner.answer === "changed" ? `It keeps ${partner.name} on its new terms: ${changeWords(partner.change.was, partner.change.now)}.` : partner.answer === "left_out" ? `It takes ${partner.name} back.` : !partner.answer ? `It takes in ${partner.name}, from outside.` : "")).filter(Boolean).join(" ");
export const noQuote = (names) => `We have no quote from ${list(names)}, so we cannot say which plan is the cheapest.`;
// The one sentence about the lowest total of this order.
export function lowestWords(view, low) {
  const { job, offer } = view, order = `${job.pieces} uniforms in ${job.days} days`;
  if (!low.complete) return `${offer.missing ? "" : `The offer on the page costs ${money(offer.total)}. `}${noQuote(low.open)}`;
  if (low.total === null) return `No plan that we have makes all ${order}.`;
  if (low.here) return `For ${order}, ${money(low.total)} is already the lowest total that we find: our code counted every split of every quote.`;
  return `For ${order}, the lowest total that we find is ${money(low.total)}${offer.missing ? "" : `, ${money(offer.total - low.total)} less than the offer on the page`}. ${low.news} You choose a plan on the page, and then you approve the new offer.`.replace(/ {2,}/g, " ");
}

// ---- the same rule for the words of an agent ----
const SAYS = /\b(cheapest|lowest|least expensive|best (price|deal|offer|total)|minimum (price|total|cost)|costs? the least|least (money|extra|you can pay))\b|\b(nothing|nobody|none|no (other )?(plan|option|offer|split|way)|not any\w*|isn.t any\w*|no one)\b[^.?!]*\b(cheaper|less expensive|costs? less)\b|\b(cannot|can.t|could not|couldn.t|impossible to)\b[^.?!]*\b(get|go|be|find|pay|any)\b[^.?!]*\b(cheaper|lower|less)\b|\bno cheaper\b/i;
const OPEN = /\b(cannot|can.t|could not|do not|don.t) (say|know|tell|promise)\b|\b(may|might|could) (not )?be\b|\bnot (the|necessarily the|always the) (cheapest|lowest)\b|\bif\b|\?\s*$/i, PLAN = /\b(totals?|offers?|plans?|options?|split|order|overall|altogether|way|costs? the least|least (money|extra|you can pay)|now|possible)\b/i, OTHER = /\b(?:uses?|using|with|takes?) (?:every|all|each|both|no|one|two)\b|\b(without|going with|waiting|longer|later|more days|drop\w*|another)\b/i;
const big = (text) => (String(text).replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\b\d{5,}\b/g) ?? []).map(Number), small = (text) => (String(text).match(/\b\d{2,4}\b/g) ?? []).map(Number);
// One sentence of an agent that calls something the cheapest, and that our numbers do not show. low: from lowestNow. also: totals that a plan of our own just proved.
export function falseLowest(parts, view, low, also = [], question = "") {
  // "That is the cheapest", about a plan in the question: our proof is only about the offer on the page.
  const elsewhere = OTHER.test(question) || small(question).some((value) => ![view.job.pieces, view.job.days].includes(value)) || /\b(\d+) days?\b/i.test(question) && !new RegExp(`\\b${view.job.days} days?\\b`).test(question);
  return parts.find((part) => {
    if (!SAYS.test(part) || OPEN.test(part)) return false;
    const named = view.partners.filter((partner) => part.includes(partner.name) || part.includes(partner.name.split(" ")[0])), sums = big(part);
    if (!low?.complete) return true;
    if (sums.length) return !sums.some((sum) => sum === low.total || also.includes(sum));
    if ((!PLAN.test(part) && (named.length > 0 || /\b(sets?|pieces?|uniforms?|each|workshops?|partners?|prices?|one)\b/i.test(part))) || (named.length === 1 && !/\btotals?\b/i.test(part))) { // one set at one workshop
      const prices = [view.leadPrice, ...view.partners.filter((partner) => partner.answer === "offered").map((partner) => partner.pricePerPiece)].filter(Boolean), least = Math.min(...prices);
      if (/\bwithout\b/i.test(part)) return true;
      if (named.length) return !named.some((partner) => partner.pricePerPiece === Math.min(...prices.slice(view.leadPrice ? 1 : 0)));
      const said = small(part).filter((value) => value > 100); return said.length > 0 && !said.includes(least) && !said.includes(Math.min(...prices.slice(1)));
    }
    return !low.here || OTHER.test(part) || named.length > 0 || elsewhere;
  }) ?? null;
}
