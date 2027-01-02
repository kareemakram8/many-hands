// Why can the buyer believe what this page says, and what can nobody here know? Worked out from the order's own
// record, in plain sentences. It proves nothing by itself, and it never says more than what was really checked.
//   checked   our own code compared it
//   word      somebody says it, and nobody checked if it is true
//   open      it did not happen, or it no longer counts
import { changeWords } from "./journey.js";
const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
export const GRADE = { checked: "Our code checked it", word: "Its own word", open: "Not settled" };
// Something that is only a later step is not a fault. It has the same grade, and its own word.
export const gradeWord = (line) => (line.later ? "Not yet" : GRADE[line.grade]);

// One workshop: each thing that it said, who said it, where it came from, and what we did with it.
// entry: the record of a workshop from outside, or null. lane: what the agents' board knows about a partner.
export function about(partner, view, { entry = null, lane = null, clock = String } = {}) {
  const host = new URL(partner.page).host, rows = [], add = (what, says, from, grade, how, later = false) => rows.push({ what, says, from, grade, how, ...(later ? { later } : {}) }), { job } = view, hold = partner.hold;
  if (entry) {
    add("Who it is", `It calls itself ${partner.name}.`, `Its card, at ${host}`, "word", "You gave this address. We know the address, and not who runs it.");
    const signed = entry.newKey ? ["open", "Its key is not the one that this browser saw before. Ask the workshop before you count on it."] : !entry.key ? ["word", "It does not sign its answers. Only the address shows where they came from."] : entry.answer?.signed === "yes" ? ["checked", "The signature fits the key on its card, so nobody changed the answer on the way. It does not show who owns the key."] : entry.answer?.signed === "unchecked" ? ["open", "It signs its answers, but this browser cannot check that kind of signature."] : ["open", "It promises a signature, and we have no signed answer yet."];
    add("Its signature", entry.key ? "It signs each answer." : "No signature.", host, ...signed);
  } else add("Who it is", `${partner.name}, one of our partners.`, host, "checked", "Its address is in our own fixed list. Only that address can answer for it. We did not check a real company: the workshop is invented.");
  if (partner.answer === "offered" || partner.change) {
    const terms = partner.change && partner.answer !== "offered" ? partner.change.now : partner, at = partner.change?.at ?? partner.at;
    add(partner.change ? "Its new terms" : "Its quote", partner.change ? `${changeWords(partner.change.was, partner.change.now)}.` : `Up to ${terms.canMake} pieces at ${money(terms.pricePerPiece)} each, from ${terms.minimumPieces}.`, partner.change ? `Its owner, in its own window, at ${clock(at)}` : `${entry ? "Its own program" : "The rules on its own site"}, at ${clock(at)}`, "checked",
      `It answers our question: ${job.pieces} uniforms, ${job.sewingDays} sewing days, ${job.specVersion}. The numbers are whole and fit together. That it can really sew them is its own word.${entry && partner.expiresAt ? ` This quote ${partner.fresh ? "ends" : "ended"} at ${clock(partner.expiresAt)}.` : ""}`);
    if (lane?.problem && !["no words", "no quote"].includes(lane.problem)) add("Its agent's words", "They did not agree with its own quote.", `Its agent, at ${host}`, "open", "We do not show them, and we use only the quote.");
    else if (lane?.words || lane?.own || lane?.left) add("Its agent's words", lane.own ? `About itself it said: “${lane.own}”` : "They only repeat its quote.", `Its agent, at ${host}`, "word", `An agent wrote them. Our code compared only the numbers with the quote.${lane.left ? " Sentences about your order are left out." : ""} No hold, approval, payment or date follows from them.`);
  } else add("Its quote", { refused: `It refused. ${partner.reason ?? ""}`.trim(), declined: "You chose not to ask.", no_answer: "No answer that we can use.", left: "It left the order.", left_out: "You plan without it.", asking: "Still answering.", not_asked: "Not asked yet." }[partner.answer], host, "open", "Nothing of it is in the offer.", ["asking", "not_asked"].includes(partner.answer));
  if (partner.share || hold) {
    const ends = hold?.expiresAt ? ` It ends at ${clock(hold.expiresAt)}.` : "";
    if (!hold) add("Its hold", "Nothing is held.", host, "open", view.approved ? "You approved, and it did not hold yet." : "A hold can only start after your approval.", true);
    else if (hold.verified) add("Its hold", `${hold.pieces} pieces.${ends}`, `Its own record, at ${clock(hold.checkedAt)}`, "checked", "We asked twice: first to hold, and then to show its record. The record has the pieces and the price of this offer. It counts here for ten minutes, and then we must look again. That real cloth is set aside is its own word, and here it is only a demo.");
    else add("Its hold", { held: `Our last record says ${hold.pieces}.${ends}`, unknown: "We got no answer, so we do not know.", different: `It holds ${hold.pieces}, on other terms than this offer.`, not_held: "It did not hold.", not_found: "It holds nothing for this order.", ended: "It ended by itself.", withdrawn: "It ended when the workshop left.", changed: "It ended when the terms changed." }[hold.status], host, "open", "We do not count it for this offer.");
  }
  return rows;
}

// The total once more, step by step, from the shares alone. It must give the same number as the offer.
export function sums(view, { lead, feeRate }) {
  const { offer } = view, named = (id) => (id === lead.id ? lead.name : view.partners.find((partner) => partner.id === id)?.name ?? id), lines = offer.shares.map((share) => ({ name: named(share.workshop), how: `${share.pieces} × ${money(share.pricePerPiece)}`, amount: share.pieces * share.pricePerPiece }));
  const partners = offer.shares.filter((share) => share.workshop !== lead.id).reduce((sum, share) => sum + share.pieces * share.pricePerPiece, 0), fee = Math.round(partners * feeRate);
  lines.push({ name: "Our coordination fee", how: `${feeRate * 100}% of the partners' ${money(partners)}`, amount: fee }, { name: "Inspection and transport", how: "a fixed sum", amount: offer.logistics });
  const total = lines.reduce((sum, line) => sum + line.amount, 0); return { lines, total, same: total === offer.total };
}

// Why is each workshop in the offer, or not?
export function reasons(view, { lead, low = null }) {
  const { offer, job } = view, say = [], several = offer.shares.length > 1;
  if (!offer.missing && several) say.push(offer.replaces ? "After a change, the others keep their pieces where they can, so that fewer holds must be made again. You can also choose the lowest total." : !low || low.here ? "The split has the lowest total that our code found for these quotes, within each workshop's limit and smallest order." : low.complete ? "Another split would cost less, because you plan without one of the workshops." : "Our code compared every split of the quotes that we have, within each workshop's limit and smallest order. A quote is missing, so we do not call it the lowest total.");
  if (view.leadCanMake) say.push(`${lead.name} makes its own part first when that is cheaper: its work carries no fee.`);
  for (const partner of view.partners) {
    if (partner.share) say.push(`${partner.name} is in, with ${partner.share} of the ${partner.canMake} that it could make${partner.share === partner.canMake ? ": all of it" : ""}.`);
    else say.push(`${partner.name} is not in: ${{ offered: `this offer does not need it at ${money(partner.pricePerPiece ?? 0)} each`, refused: `it refused. ${partner.reason ?? ""}`, declined: "you chose not to ask it", no_answer: "it gave no answer that we can use", left: "it left the order", changed: "its terms changed, and you did not take the new ones", left_out: "you plan without it", asking: "it is still answering", not_asked: "nobody asked it yet" }[partner.answer]}.`.replace("..", "."));
  }
  if (offer.replaces && !view.approved) say.push(`The earlier offer no longer counts, because something in it changed. It was ${money(offer.replaces.total)} for ${job.pieces} uniforms.`);
  return say;
}

// Under the offer: a workshop that gave a quote and is not in. Without this line a buyer wonders what happened to it.
export function standby(view, nameOf, low = null) {
  const idle = view.partners.filter((partner) => partner.answer === "offered" && !partner.share); if (view.offer.missing || !idle.length) return "";
  return `Not in this offer: ${list(idle.map((partner) => `${nameOf(partner.id)}, with ${partner.canMake} at ${money(partner.pricePerPiece)} each`))}. ${view.offer.replaces || (low && !low.here) ? "This plan does not need" : "The lowest total that our code found does not need"} ${idle.length > 1 ? "them" : "it"}.`;
}
// Why does a changed offer cost more or less? The pieces first, then our fee on them. The two together are the whole difference.
export function priceReason(view, nameOf, feeRate) {
  const { offer } = view, old = offer.replaces; if (!old || offer.missing || old.total === offer.total) return "";
  const work = (shares) => shares.reduce((sum, share) => sum + share.pieces * share.pricePerPiece, 0), pieces = work(offer.shares) - work(old.shares), fee = offer.fee - old.fee, more = (sum) => `${money(Math.abs(sum))} ${sum > 0 ? "more" : "less"}`, was = (id) => old.shares.find((share) => share.workshop === id), now = (id) => offer.shares.find((share) => share.workshop === id);
  if (pieces + fee !== offer.total - old.total) return "";
  const lost = old.shares.filter((share) => (now(share.workshop)?.pieces ?? 0) < share.pieces), gained = offer.shares.filter((share) => (was(share.workshop)?.pieces ?? 0) < share.pieces);
  const because = lost.length === 1 && gained.length === 1 && lost[0].pricePerPiece !== gained[0].pricePerPiece ? `: ${nameOf(gained[0].workshop)} takes ${money(gained[0].pricePerPiece)} for one, and ${nameOf(lost[0].workshop)} took ${money(lost[0].pricePerPiece)}` : "";
  return [pieces && `The pieces cost ${more(pieces)}${because}.`, fee && `Our ${feeRate * 100}% fee on the partners' work is ${more(fee)}.`].filter(Boolean).join(" ");
}
// Is the spare room enough, if one partner leaves? Only a count: its smallest order and its days still have to fit.
export function spareWords(view, nameOf) {
  const used = view.partners.filter((partner) => partner.share), spare = (partner) => (partner.answer === "offered" ? partner.canMake - partner.share : 0), all = view.partners.reduce((sum, partner) => sum + spare(partner), 0) + Math.max(0, (view.leadCanMake ?? 0) - (view.offer.shares.find((share) => !view.partners.some((partner) => partner.id === share.workshop))?.pieces ?? 0));
  const short = used.filter((partner) => all - spare(partner) < partner.share); if (!used.length) return "";
  return short.length ? `By number, that is not enough to replace ${list(short.map((partner) => nameOf(partner.id))).replace(" and ", " or ")}: then some pieces would have no workshop.` : `By number, that is enough to replace ${used.length > 1 ? "any one of them" : nameOf(used[0].id)}, at another price.`;
}

// Answers that came and were not used, newest first, with the reason that the log has.
const UNUSED = ["quote_not_used", "outside_refused", "not_held", "no_reply"];
export const excluded = (log, nameOf) => [...log].reverse().filter((item) => UNUSED.includes(item.event)).slice(0, 8).map((item) => ({ at: item.at, who: nameOf(item.by), why: item.result }));

// What stays open, whatever our code checks.
export function unknowns(view) {
  const used = view.partners.filter((partner) => partner.share), outside = used.filter((partner) => partner.outside).map((partner) => partner.name), unsure = used.filter((partner) => !partner.hold?.verified).map((partner) => partner.name);
  return [
    ...(view.approved && unsure.length ? [`If ${list(unsure)} ${unsure.length > 1 ? "hold" : "holds"} the pieces now.`] : []),
    ...(outside.length ? [`Who really runs ${list(outside)}, and if its words are true. A right signature does not show that.`] : []),
    "If a workshop really has the people and the cloth. Each one speaks only for itself.",
    "If everything arrives on time. A quote is no promise of delivery.",
    "What happens after a check. We do not watch the holds, and a workshop can still leave.",
    "Every workshop, price and order here is invented. A demo hold sets no real cloth aside.",
  ];
}

// ---- the history ----
// How far each kind of entry can be believed.
const PROOF = { order: "Your own act", contact_allowed: "Your own act", contact_declined: "Your own act", approved: "Your own act", change_taken: "Your own act", without: "Your own act", brought_back: "Your own act", lowest_split: "Your own act", outside_in: "Your own act", outside_out: "Your own act", outside_asked: "Your own act",
  offer: "Worked out by our code", approval_ended: "Worked out by our code", quote: "Checked against our question", other_plan: "Checked against our question", outside_found: "Read from its address", outside_answer: "Checked against our question", hold_checked: "Read from its own record", hold_answer: "Its word only", quote_refused: "Its own word",
  left: "Said in its own window", changed: "Said in its own window", hold_released: "Its own word", quote_not_used: "Failed our check", outside_refused: "Failed our check", not_held: "Nothing proved", no_answer: "Nothing proved", no_reply: "Nothing proved" };
export const proofOf = (event) => PROOF[event] ?? "Recorded by this page";
// "Offer 2, EGP 181,226, approved": the state after an entry. Only what changed is shown.
export const stateWords = (state) => (!state ? "" : `Offer ${state.offer}, ${state.missing ? `${state.missing} pieces missing` : money(state.total)}, ${state.approved ? "approved" : "not approved"}`);
// The whole history as a file, for a reviewer. No secret, no key, and nothing about the buyer is in it.
export function history(view, log, nameOf) {
  return { about: "Many Hands demo. Every workshop, price and order is invented. This is what one browser recorded, and no proof for anybody else.", order: { reference: view.orderRef.slice(0, 8), uniforms: view.job.pieces, days: view.job.days, specification: view.job.specVersion }, offerNow: { number: view.offer.version, total: view.offer.total, missing: view.offer.missing, approved: view.approved, allHeldAtLastChecks: view.allHeld, shares: view.offer.shares.map((share) => ({ workshop: nameOf(share.workshop), pieces: share.pieces, priceEach: share.pricePerPiece })) },
    events: log.map((item) => ({ at: new Date(item.at).toISOString(), event: item.event, by: nameOf(item.by), offer: item.version, result: item.result, howSure: proofOf(item.event), ...(item.state ? { stateAfter: item.state } : {}) })) };
}
