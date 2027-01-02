// When something goes wrong before sewing starts: what happened, which plans are possible, and what each one costs.
//
// There is no second engine here. Each plan is tried on a copy of the order with the same rules that the
// order itself uses, and "Use this plan" runs the same steps on the order. So a preview can never differ
// from the offer that follows it. Nothing here accepts terms, asks anybody, or approves.
import { changeWords } from "./journey.js";
import { lowestNow } from "./lowest.js";
import { LABEL, wayOut, whatIf } from "./what-if.js";
const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
export const MOST_PLANS = 4;

// What happened, in the order's own record. Empty: nothing that needs a decision.
export function troubles(view) {
  const all = [], { offer } = view, before = (id) => offer.replaces?.shares.find((share) => share.workshop === id)?.pieces ?? 0;
  for (const partner of view.partners) {
    const { id, name, hold, change } = partner, add = (kind, pieces, words, open = true) => all.push({ id, name, kind, pieces, words, open, change: change ?? null });
    // Once the buyer approved again, the decision is made.
    if (!view.approved) {
      if (partner.answer === "left") add("left", before(id), `${name} left the order. ${before(id) ? `It was going to make ${before(id)} pieces.` : ""}`.trim());
      if (change) { const { was, now } = change, late = now.sewingDays > view.job.sewingDays; add(late ? "later" : now.canMake < was.canMake ? "fewer" : "price", change.share, `${name} changed its terms: ${changeWords(was, now)}.${late ? ` Your order has only ${view.job.sewingDays} sewing days.` : ""}`, partner.answer === "changed"); }
      if (partner.answer === "left_out") add("left_out", before(id), `You plan without ${name}.`);
    }
    if (!partner.share || partner.waiting) continue;
    if (partner.outside && !partner.fresh && !hold?.verified && !(hold?.status === "held")) add("quote_ended", partner.share, `The quote of ${name} has ended, for its ${partner.share} pieces.`);
    else if (view.approved && ["not_held", "not_found", "unknown", "ended"].includes(hold?.status)) add("no_hold", partner.share, { unknown: `${name} gave no answer, so we do not know if it holds its ${partner.share} pieces.`, ended: `The hold of ${name} has ended, for its ${partner.share} pieces.`, not_found: `${name} holds nothing for this order now.`, not_held: `${name} did not hold its ${partner.share} pieces. ${hold.reason ?? ""}`.trim() }[hold.status]);
  }
  return all;
}

const subsets = (items) => items.reduce((all, item) => [...all, ...all.map((some) => [...some, item])], [[]]);
// Every plan that the buyer could have now, for the same pieces and the same date.
export function plansFor(order, view = order.view()) {
  const found = troubles(view); if (!found.length) return { troubles: found, plans: [], best: null };
  const base = view.offer.replaces && !view.approved ? view.offer.replaces : view.offer, changed = view.partners.filter((partner) => partner.answer === "changed" && partner.change.now.sewingDays <= view.job.sewingDays), taken = view.partners.filter((partner) => partner.change && partner.answer === "offered"), failing = found.filter((item) => ["no_hold", "quote_ended"].includes(item.kind));
  const guests = Object.values(order.s.outside ?? {}).filter((item) => !item.used && item.quote && order.outsideFresh(item.id)), back = view.partners.filter((partner) => partner.answer === "left_out"), tries = [[]];
  for (const some of subsets([...changed.map((partner) => ["takeChange", partner.id]), ...taken.map((partner) => ["goWithout", partner.id]), ...failing.map((item) => ["goWithout", item.id]), ...back.map((partner) => ["bringBack", partner.id])].slice(0, 4))) { if (some.length) tries.push(some); for (const guest of guests.slice(0, 3)) tries.push([...some, ["takeIn", guest.id]]); }
  for (const steps of [...tries]) if (!steps.some(([step]) => step === "takeIn") && failing.every((item) => steps.some(([step, id]) => step === "goWithout" && id === item.id))) tries.push([...steps, ["lowestSplit"]]);
  const plans = [], seen = new Set();
  for (const steps of tries) {
    const trial = order.copy(); if (!trial.choosePlan(steps, trial.s.offer.version).ok) continue;
    const { offer, partners, job } = trial.view(), key = JSON.stringify([offer.total, [...offer.shares].sort((a, b) => (a.workshop < b.workshop ? -1 : 1))]); if (seen.has(key)) continue; seen.add(key);
    const shares = offer.shares.map((share) => ({ ...share, name: share.workshop === order.lead.id ? order.lead.short ?? order.lead.name : partners.find((partner) => partner.id === share.workshop).name })), others = offer.shares.filter((share) => share.workshop !== order.lead.id);
    // A hold on exactly these terms only needs a new look. Every other share needs a new hold.
    const same = (share) => { const hold = order.s.holds[share.workshop]; return hold?.terms && hold.pieces === share.pieces && hold.terms.pricePerPiece === share.pricePerPiece && ["held", "different"].includes(hold.status); };
    plans.push({ steps, now: !steps.length, possible: !offer.missing, missing: offer.missing, shares, total: offer.total, each: offer.total / job.pieces, difference: offer.total - base.total, workshops: offer.shares.length, spare: offer.unallocated, keeps: others.filter(same).map((share) => share.workshop), newHolds: others.filter((share) => !same(share)).length, holds: others.length, name: nameOf(steps, view, failing) });
  }
  const good = plans.filter((plan) => plan.possible).sort((a, b) => a.total - b.total || a.newHolds - b.newHolds || a.steps.length - b.steps.length), now = plans.find((plan) => plan.now), best = good[0] ?? null;
  // The offer on the page first, then the others, cheapest first. A plan that only costs more and needs as many new holds is left out.
  const useful = good.filter((plan) => !plan.now && !(plan.steps.at(-1)?.[0] === "lowestSplit" && good.some((other) => other !== plan && other.total <= plan.total))), bad = good.every((plan) => plan.now) ? plans.filter((plan) => !plan.now && plan.steps.length === 1 && failing.some((item) => item.id === plan.steps[0][1])) : [], shown = [...(now ? [now] : []), ...useful, ...bad].slice(0, MOST_PLANS); // bad: what it would mean to do without the silent one
  // "Lowest total" only when it is the lowest of every plan that lowest.js can count, and no quote is missing.
  const low = lowestNow(view, { lead: { id: order.lead.id, minimum: order.offers().find((item) => item.workshop === order.lead.id)?.minimumPieces }, feeRate: order.config.feeRate }, guests.map(({ id, name, quote }) => ({ ...quote, id, name, pieces: view.job.pieces, sewingDays: view.job.sewingDays }))), proved = Boolean(best) && low.complete && low.total === best.total;
  for (const plan of shown) plan.why = [plan === best && good.length > 1 && (proved ? "Lowest total" : "Lowest of these plans"), plan.possible && good.length > 1 && plan.newHolds === Math.min(...good.map((item) => item.newHolds)) && good.some((item) => item.newHolds > plan.newHolds) && "Fewest new holds"].filter(Boolean);
  return { troubles: found, plans: shown, best, base, proved };
}
function nameOf(steps, view, failing) {
  const name = (id) => view.partners.find((partner) => partner.id === id)?.name, of = (step) => steps.filter(([kind]) => kind === step).map(([, id]) => id);
  if (!steps.length) { const out = view.partners.filter((partner) => ["left", "changed", "left_out"].includes(partner.answer)).map((partner) => partner.name); return failing.length ? `Keep this offer, and ask ${list(failing.map((item) => item.name))} again` : out.length ? `Without ${list(out)}` : "The offer as it is"; }
  const parts = [of("takeChange").length && `Keep ${list(of("takeChange").map(name))}, on ${of("takeChange").length > 1 ? "their" : "its"} new terms`, of("goWithout").length && `Without ${list(of("goWithout").map(name))}`, of("bringBack").length && `${list(of("bringBack").map(name))} again`, of("takeIn").length && "With a workshop from outside", steps.at(-1)[0] === "lowestSplit" && (steps.length > 1 ? "with the lowest total" : "The same workshops, for the lowest total")].filter(Boolean);
  return parts.join(", ").replace(/, (With|Without)/g, (_, word) => `, ${word.toLowerCase()}`);
}

// Other ways, when the date or the number could move. These need a new order, and everybody answers again.
export function otherWays(view, setup) {
  const { job } = view, ways = [], add = (kind, trial, words) => { if (trial?.possible && trial.order && !ways.some((way) => way.order.pieces === trial.order.pieces && way.order.days === trial.order.days)) ways.push({ kind, order: trial.order, total: trial.total, words, label: LABEL }); };
  for (const partner of view.partners) {
    const now = partner.change?.now; if (!now || now.sewingDays <= job.sewingDays) continue;
    const days = now.sewingDays + setup.config.reserveDays, trial = whatIf(view, { ...setup, extra: [...(setup.extra ?? []), { id: partner.id, name: partner.name, origin: setup.partners.find((item) => item.id === partner.id)?.origin, pieces: job.pieces, sewingDays: now.sewingDays, canMake: now.canMake, minimumPieces: now.minimumPieces, pricePerPiece: now.pricePerPiece }] }, { days });
    add("later", trial, `Move the date to ${days} days, and ${partner.name} can take part again. About ${money(trial.total ?? 0)}.`);
  }
  for (const guest of (setup.extra ?? []).filter((item) => item.proposed)) { const days = guest.sewingDays + setup.config.reserveDays, trial = whatIf(view, setup, { days }); add("later", trial, `Move the date to ${days} days, as ${guest.name} proposes: it could make ${guest.canMake} by then. About ${money(trial.total ?? 0)}.`); }
  if (view.offer.missing) {
    const out = wayOut(view, setup, job);
    if (out?.days) { const trial = whatIf(view, setup, { days: out.days }); add("later", trial, `Move the date to ${out.days} days: the workshops that are left can make all ${job.pieces}. About ${money(trial.total ?? 0)}.`); }
    if (out?.pieces) { const trial = whatIf(view, setup, { pieces: out.pieces }); add("fewer", trial, `Keep the date, and order ${out.pieces} uniforms. About ${money(trial.total ?? 0)}.`); }
  }
  return ways;
}

// The same in sentences, for the agents and for the chat.
export function inWords({ troubles: found, plans, best, proved }, ways = []) {
  if (!found.length) return "";
  const good = plans.filter((plan) => plan.possible), say = [found.map((item) => item.words).join(" ")];
  if (good.length) say.push(`${good.length === 1 ? "One plan keeps" : `${good.length} plans keep`} your number and your date: ${good.map((plan) => `${plan.name}, ${money(plan.total)}${plan.now ? " (the offer on the page now)" : ""}`).join("; ")}.`);
  else say.push("No plan keeps your number and your date with the workshops that we have now.");
  if (good.length > 1) say.push(`${proved ? "The lowest total is" : "Of these plans, the lowest total is"} ${money(best.total)}.`);
  if (ways.length) say.push(`Another way: ${ways.map((way) => way.words).join(" ")}`);
  else if (!good.length) say.push("More days or fewer uniforms would not help either. You could ask a workshop from outside.");
  say.push("You choose on the page, and then you approve the new offer. Nothing is accepted for you.");
  return say.join(" ");
}
