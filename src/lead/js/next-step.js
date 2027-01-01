// What the buyer sees first: the headline, and the one thing to do next. It only reads the
// order. Every button here does what the button beside a workshop does, and nothing more.
//   ask    start the agents          hold, check, owner   open that partner's own window
//   offer  show the offer            chat                 show the permission cards
export function headline(view) {
  const { job, offer } = view;
  if (view.leadCanMake >= job.pieces) return `We can make all ${job.pieces} uniforms ourselves`;
  if (offer.missing && offer.replaces) return `Now we can make only ${job.pieces - offer.missing} of your ${job.pieces} uniforms in time`;
  // Once partners have answered, "we" are all of us, as in the bar below the headline.
  if (offer.missing) { const ready = job.pieces - offer.missing; return ready > view.leadCanMake ? `Together, we can make ${ready} of your ${job.pieces} uniforms in time` : `We can make ${view.leadCanMake} of your ${job.pieces} uniforms in time`; }
  const moved = offer.replaces && !view.approved ? view.partners.filter((partner) => partner.change || ["left", "changed"].includes(partner.answer)) : [];
  if (moved.length) return `${moved.length > 1 ? `${moved.length} workshops changed their part` : `${moved[0].name} ${moved[0].answer === "left" ? "left" : "changed its terms"}`}. We can still make all ${job.pieces} in time`;
  return view.allHeld ? `All ${job.pieces} uniforms have a workshop` : `Together, we can make all ${job.pieces} uniforms in time`;
}

export const canAsk = (view) => view.leadCanMake < view.job.pieces && !view.partners.filter((partner) => !partner.outside).every((partner) => ["offered", "left", "changed", "left_out"].includes(partner.answer));

// A partner that was allowed and has not answered yet. Its answer makes a new offer, and a new
// offer ends an approval. So the page asks for the approval only when nobody is still answering.
export const stillAnswering = (view) => view.partners.filter((partner) => partner.answer === "asking").map((partner) => partner.name);

// Hold or check? A partner with an unknown hold is checked by the order's name. A workshop from outside is asked
// again: it keeps one hold for each order, so a second request can never take the pieces twice.
export const noHolds = (partner) => Boolean(partner.outside) && !partner.canHold;
export const holdKind = (partner) => ((partner.outside ? ["held"] : ["held", "unknown"]).includes(partner.hold?.status) ? "check" : "hold");
export const holdLabel = (partner) => (holdKind(partner) === "check" ? `Check with ${partner.name}` : partner.outside ? `Ask ${partner.name} to hold ${partner.share}` : `Open ${partner.name} to hold ${partner.share}`);

// choices: how many plans the buyer can compare now (recovery.js). hurt: a workshop left, changed or went silent.
export function nextStep(view, { working = false, waitingFor = [], docked = false, choices = 0, hurt = false, picked = false } = {}) {
  const { offer } = view, used = view.partners.filter((partner) => partner.share > 0);
  if (waitingFor.length) return { id: "permission", title: `Do you allow us to contact ${waitingFor[0]}?`, actions: docked ? [] : [{ kind: "chat", label: "Show the question", main: true }] };
  if (offer.missing) {
    if (working) return { id: "asking", title: "We are asking our partners", actions: docked ? [] : [{ kind: "chat", label: "Show their answers", main: false }] };
    if (hurt && !canAsk(view)) return { id: "stuck", title: choices ? "Choose how to go on" : "We cannot complete this order as it is", note: choices ? "The offer on the page is not complete. Another plan is." : "No plan keeps your number and your date with the workshops that we have now.", actions: [{ kind: "recovery", label: "See your choices", main: true }] };
    if (!canAsk(view)) return { id: "stuck", title: "We cannot complete this order in time", note: "Another date, fewer uniforms, or a workshop from outside could help.", actions: [{ kind: "outside", label: "Ask a workshop from outside", main: true }] };
    return { id: "ask", title: view.partners.some((partner) => partner.answer !== "not_asked") ? `We still need help with ${offer.missing} pieces` : `Let us ask our partners for the other ${offer.missing}`, actions: [] };
  }
  const late = stillAnswering(view);
  if (!view.approved && late.length) return { id: "asking", title: `Your offer is almost ready. ${late.join(" and ")} is still answering`, actions: [] };
  // A change ended the approval. First the choice, then one clear way on from the plan that the buyer chose.
  if (!view.approved && offer.replaces && picked) return { id: "approve", title: "You chose a plan. Check it, then approve it", note: "It is not approved yet, and nobody holds the changed pieces.", actions: [{ kind: "review", label: "See the new offer", main: true }, ...(hurt && choices > 1 ? [{ kind: "recovery", label: `Compare ${choices} plans again`, main: false }] : [])] };
  if (!view.approved && offer.replaces && hurt && choices > 1) return { id: "approve", title: "Your approval ended. Choose how to go on", note: "You said yes to an offer that is no longer possible, so that yes does not count for the new one. Nothing was accepted for you.", actions: [{ kind: "recovery", label: `Compare ${choices} plans`, main: true }, { kind: "offer", label: "See what changed", main: false }] };
  if (!view.approved) return { id: "approve", note: offer.replaces ? "Your earlier approval no longer counts. Approving again does not hold any pieces." : "Approving accepts the offer. It does not hold any pieces.", title: offer.replaces ? "Check the changed offer" : "Your offer is ready to check", actions: [...(hurt && choices > 1 ? [{ kind: "recovery", label: `Compare ${choices} plans`, main: true }] : []), { kind: "offer", label: offer.replaces ? "See what changed" : "See the offer", main: !(hurt && choices > 1) }] };
  if (!used.length) return { id: "done", title: "Approved. No partner is needed", actions: [] };
  if (!view.allHeld) {
    // An outside workshop may offer quotes and no holds. We say so, and never "done".
    const outside = used.filter(noHolds).map((partner) => partner.name);
    if (outside.length && used.every((partner) => noHolds(partner) || partner.hold?.verified)) return { id: "outside-open", title: `Approved, but ${outside.join(" and ")} has reserved nothing`, note: "It offers no holds, and a quote is not a reservation. Agree on its pieces with the workshop itself before you count on them.", actions: [] };
    const open = used.filter((partner) => !noHolds(partner) && !partner.hold?.verified && !partner.waiting);
    const lost = hurt && choices ? [{ kind: "recovery", label: "See your choices", main: false }] : [];
    const actions = open.map((partner, index) => ({ kind: holdKind(partner), id: partner.id, main: index === 0, label: holdLabel(partner) }));
    return { id: "hold", note: `Each workshop sets aside only its own pieces, as a demo record${used.some((partner) => partner.outside) ? "" : " in this browser"}. It is not a real reservation.`, title: `Approved. Now ${used.length === 1 ? "one workshop" : `${used.length} workshops`} must hold their pieces`, actions: [...actions, ...lost] };
  }
  // The strongest part of the demo: offered only while the others could still cover the loss.
  const leaver = view.partners.some((partner) => ["left", "changed", "left_out"].includes(partner.answer) || partner.change) ? null : used.filter((partner) => !partner.outside && offer.unallocated >= partner.share).sort((a, b) => a.share - b.share)[0];
  return { id: "all-held", title: "At the last checks, every piece was held", actions: leaver ? [{ kind: "owner", id: leaver.id, label: `Demo: what if ${leaver.name} leaves?` }] : [] };
}

// The offer the buyer approved, beside the one on screen. Only what is different, and the totals.
export function comparison(view, nameOf) {
  const { offer, job } = view, old = offer.replaces;
  if (!old || offer.missing) return [];
  const pieces = (shares, id) => shares.find((share) => share.workshop === id)?.pieces ?? 0, money = (amount) => `EGP ${amount.toLocaleString("en-US")}`, each = (total) => `EGP ${(total / job.pieces).toFixed(2)}`;
  const ids = [...new Set([...old.shares, ...offer.shares].map((share) => share.workshop))];
  const rows = ids.map((id) => ({ id, name: nameOf(id), before: pieces(old.shares, id), now: pieces(offer.shares, id) })).map((row) => ({ ...row, changed: row.before !== row.now, before: row.before ? `${row.before} pieces` : "None", now: row.now ? `${row.now} pieces` : "None" }));
  return [...rows, { name: "Total", before: money(old.total), now: money(offer.total), changed: old.total !== offer.total, total: true }, { name: "Each uniform", before: each(old.total), now: each(offer.total), changed: old.total !== offer.total }];
}

// The page shows one part at a time: the one that the order needs now. The visitor can open
// another part from the steps, until the order moves on.
export const VIEW_OF = { order: "order", quotes: "partners", "old-approval": "offer", left: "offer", offer: "offer", approval: "offer", holds: "holds", "all-held": "holds" };
export function openView(view, { working = false, waitingFor = [], docked = false } = {}) {
  const { offer } = view, asked = view.partners.some((partner) => !partner.outside && partner.answer !== "not_asked");
  if (offer.missing) return offer.replaces ? "offer" : asked || waitingFor.length || (working && docked) ? "partners" : "order";
  if (view.approved) return view.partners.some((partner) => partner.share > 0) ? "holds" : "offer";
  return !offer.replaces && (stillAnswering(view).length || (docked && asked)) ? "partners" : "offer";
}
