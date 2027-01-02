// The part of the page where the buyer brings in a workshop from outside. It shows each step apart: found,
// asked, answered, checked, in the offer, approved, held. The rules are in outside-rules.js and lead-order.js.
import { CONFIG, LEAD, OUTSIDE, PARTNERS } from "./partners.js";
import { money } from "./garments.js";
import { clean, dayAfter, holdRequest, quoteRequest, readAddress, readHold, readResponse } from "./outside-rules.js";
import { ask, discover } from "./outside-client.js";
import { LABEL, whatIf } from "./what-if.js";
const $ = (selector) => document.querySelector(selector);
const make = (tag, className, content) => Object.assign(document.createElement(tag), { className: className ?? "", textContent: content ?? "" });
export const MOST_WORKSHOPS = 10, MOST_QUESTIONS = 10; // enough for any order, and it stops a page that runs wild
const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
const day = (text) => new Date(`${text}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" }), clock = (at) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const when = (at) => `${clock(at)} on ${new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`;

const heldWords = (entry, partner) => { const hold = partner?.hold; return !entry.canHold ? "It offers no holds" : hold?.verified ? `Checked at ${clock(hold.checkedAt)}` : !hold ? "Not yet" : { held: "Check it again", unknown: "We do not know", ended: "It ended", different: "Other terms" }[hold.status] ?? "No"; };
// The seven steps, from the record of the order. Nothing is guessed: a step is done only when it happened.
export function steps(entry, view) {
  const partner = view.partners.find((item) => item.id === entry.id), inOffer = Boolean(partner?.share), asked = entry.questions > 0, answered = ["checked", "proposal", "said_no", "not_valid"].includes(entry.stage), valid = ["checked", "proposal", "said_no"].includes(entry.stage);
  const all = [["Found", true, "Its card is readable"], ["Asked", asked, asked ? "After your yes" : "Not yet"], ["Answered", answered, entry.stage === "asking" ? "Waiting" : answered ? "An answer came" : entry.stage === "no_answer" ? "No answer" : "Not yet"],
    ["Checked", valid, valid ? "The numbers fit" : entry.stage === "not_valid" ? "It failed" : "Not yet"], ["In the offer", inOffer, inOffer ? `${partner.share} pieces` : "No"], ["Approved by you", inOffer && view.approved, inOffer && view.approved ? "The whole offer" : "No"], ["Held", Boolean(partner?.hold?.verified), heldWords(entry, partner)]];
  return all.map(([name, done, detail]) => ({ name, done, detail }));
}
// What its quote does to this order, in words that a buyer can check. effect: from LeadOrder.outsideEffect.
export function effectWords(effect, id, name, pieces) {
  const before = effect.without, after = effect.with, takes = after.shares.find((share) => share.workshop === id)?.pieces ?? 0;
  if (!takes) return { takes, words: `Its quote is valid, but the best plan does not need it. ${before.missing ? "It cannot make the gap smaller." : `Without it the total is ${money(before.total)}, and with it the total would not be lower.`}` };
  if (before.missing && after.missing) return { takes, words: `It would make ${takes} pieces. Then ${after.missing} of ${pieces} pieces still have no workshop, instead of ${before.missing}.` };
  if (before.missing) return { takes, words: `It closes the gap. Without it, ${before.missing} of ${pieces} pieces have no workshop. With it, every piece has one, for ${money(after.total)}.` };
  const less = before.total - after.total;
  return { takes, words: `It would make ${takes} pieces. The total would go from ${money(before.total)} to ${money(after.total)}, ${money(Math.abs(less))} ${less >= 0 ? "less" : "more"}.` };
}
const REASONS = { product_not_offered: "It does not make this product", specification_not_possible: "It cannot follow this specification", quantity_too_small: "The order is too small for it", quantity_too_large: "The order is too large for it", no_capacity: "It has no room", deadline_too_short: "The date is too early for it", currency_not_supported: "It does not quote in our currency", not_interested: "It does not want this work", other: "It gave no reason that we know" };

// ---- reading a chat message ----
// A web address: with https in front, or after a word such as "at". "In ten days.Can you" is no address.
export function whereIn(question) {
  const found = question.match(/\bhttps?:\/\/[^\s,;()<>"']+/i)?.[0] ?? question.match(/\blocalhost:\d+\b/i)?.[0] ?? question.match(/(?:^|\b(?:at|from|is|address|site|website|url|link|workshop|ask|try|check|called)\s*:?\s+)((?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s,;()<>"']*)?)(?=[\s,;?!.]|$)/i)?.[1];
  return found?.replace(/[.!?]+$/, "") ?? null;
}
// "Find another workshop", "a workshop from outside". Not: "the other workshops", or who takes over when one leaves.
export const wantsStranger = (question) => !/\b(leav\w*|left|withdr\w*|quits?|take over|drops? out|says? no|cancels?)\b/i.test(question)
  && (/\b(an?other|a new|an? outside|outside|external|independent|an extra)\b[^.?!]{0,12}\b(workshop|shop|supplier|factory|tailor|maker)s?\b/i.test(question) || /\b(workshops?|shops?|suppliers?|factory|factories|somebody|someone)\b[^.?!]{0,12}\bfrom (the )?outside\b/i.test(question) || /\b(find|look for|search for|know)\b[^.?!]{0,12}\b(more|other|new|different) (workshops?|shops?|suppliers?|factories)\b/i.test(question));

export class OutsidePage {
  constructor(page) {
    this.page = page; this.busy = ""; this.problem = "";
    $("#outside-address").value = OUTSIDE[0] ?? ""; $("#outside-hint").hidden = !OUTSIDE[0];
    $("#outside-form").addEventListener("submit", (event) => { event.preventDefault(); this.look($("#outside-address").value); });
    const dialog = $("#outside-dialog"); $("#outside-no").addEventListener("click", () => dialog.close("no")); $("#outside-yes").addEventListener("click", () => dialog.close("yes"));
    // A question that was open when the page closed has no answer.
    for (const entry of Object.values(this.order.s.outside ?? {})) if (entry.stage === "asking") this.order.outsideSave(entry.id, { stage: "no_answer", problem: "The page was closed before it answered." });
  }
  get order() { return this.page.order; }
  ours() { return [{ name: LEAD.name, origin: location.origin }, ...PARTNERS.map(({ name, origin }) => ({ name, origin })), ...PARTNERS.map(({ short, origin }) => ({ name: short, origin }))]; }
  redraw() { this.page.render(); }
  say(words) { this.problem = words; this.redraw(); }

  // ---- find it: read its public card, and send nothing about the order ----
  async look(input, again = false) {
    if (this.busy) return null;
    const place = readAddress(input, location.origin), { order } = this, all = Object.values(order.s.outside ?? {});
    if (!place.ok) return this.say(place.reason);
    const here = all.find((item) => item.origin === place.origin); if (here && !again) { this.say("This workshop is already in the list below."); return here.id; }
    if (all.length >= MOST_WORKSHOPS) return this.say(`At most ${MOST_WORKSHOPS} outside workshops at once. Remove one first.`);
    this.problem = ""; this.busy = "look"; this.redraw();
    const { product } = CONFIG, card = await discover(place.origin, { ours: this.ours(), known: all, category: product.category, unit: product.unit, currency: product.currency });
    this.busy = ""; const host = new URL(place.origin).host;
    if (!card.ok) { order.outsideNote("outside_refused", LEAD.id, `${host}: ${card.reason}`); return this.say(card.reason); }
    const id = `outside_${host.replace(/[^a-z0-9]+/g, "_")}`;
    order.outsideSave(id, { ...card.found, stage: "found", questions: 0, newKey: this.keyChanged(place.origin, card.found.key) }); order.outsideNote("outside_found", id, `Read its card at ${host}. Nothing was sent about the order`);
    this.redraw(); document.querySelector(`[data-outside="${id}"] button`)?.focus();
    return id;
  }
  // We remember the key of each address in this browser. Another key later can be normal, or somebody else runs it now.
  keyChanged(origin, key) {
    const shelf = "many-hands-outside-keys-v1"; let all = {}; try { all = JSON.parse(localStorage.getItem(shelf)) ?? {}; } catch { /* start again */ }
    const before = Object.hasOwn(all, origin) ? all[origin] : undefined; all[origin] = key;
    try { localStorage.setItem(shelf, JSON.stringify(Object.fromEntries(Object.entries(all).slice(-100)))); } catch { /* no room: then we only lose this warning */ }
    return before !== undefined && before !== null && before !== key;
  }

  // ---- ask it: one question, after the buyer saw exactly what is sent ----
  // plan: another order that the buyer wonders about, { pieces, days }. Without it: the order on this page.
  build(entry, plan = null) {
    const job = plan ? { ...this.order.s.job, pieces: plan.pieces, days: plan.days, sewingDays: plan.days - CONFIG.reserveDays } : this.order.s.job;
    return quoteRequest({ me: this.me(), workshop: entry, job, orderRef: plan ? `plan-${crypto.randomUUID()}` : this.ref(), product: CONFIG.product, now: Date.now(), id: crypto.randomUUID() });
  }
  me() { return { id: location.origin, name: LEAD.name }; }
  ref() { return (this.order.s.outsideRef ??= `order-${crypto.randomUUID()}`); } // not the name that our partners know
  // The buyer sees exactly what goes out, and decides.
  permission({ title, entry, what, effect, request, yes }) {
    const dialog = $("#outside-dialog"); if (dialog.open) return Promise.resolve(false);
    $("#outside-ask-title").textContent = title; $("#outside-ask-who").textContent = `It is at ${new URL(entry.origin).host}. We do not know who runs it.`;
    $("#outside-ask-what").replaceChildren(...what.map((words) => make("li", "", words))); $("#outside-ask-effect").textContent = effect; $("#outside-yes").textContent = yes;
    $("#outside-ask-raw").textContent = JSON.stringify(request, null, 2);
    return new Promise((answer) => { dialog.returnValue = ""; dialog.addEventListener("close", () => answer(dialog.returnValue === "yes"), { once: true }); dialog.showModal(); });
  }
  allowed(entry, request, plan) {
    const { product, quantity, deliverBy } = request;
    return this.permission({ title: plan ? `Ask ${entry.name} about ${plan.pieces} uniforms in ${plan.days} days?` : `Ask ${entry.name} for a quote?`, entry, request, yes: "Allow this question",
      what: [`${quantity.amount} uniform sets, with us by ${day(deliverBy)}`, `${product.specification.text} (${product.specification.code})`, "A price in Egyptian pounds", "The name and address of Three Needles, and a random number for this order"],
      effect: `It gets nothing about you. It can only answer: it cannot change your order, approve it or hold anything with this.${plan ? " This is only a what-if. Your order stays as it is." : ""}` });
  }
  mayAsk(entry) { const held = this.order.isVerified(entry?.id); return Boolean(entry) && !held && entry.stage !== "asking" && entry.questions < MOST_QUESTIONS && (!entry.used || !this.order.outsideFresh(entry.id)); }
  // Returns what happened in one word: "no" the buyer said no, "busy", "changed", or "answered".
  async ask(id) {
    const { order } = this, entry = order.outside(id);
    if (this.busy || !this.mayAsk(entry)) return "busy";
    const ticket = order.ticket(), used = entry.used;
    if (!await this.allowed(entry, this.build(entry))) { this.redraw(); return "no"; }
    if (ticket !== order.ticket() || order.outside(id) !== entry) { this.say("The order changed, so nothing was sent."); return "changed"; }
    const request = this.build(entry); this.busy = id; this.problem = "";
    order.outsideSave(id, { stage: "asking", questions: entry.questions + 1, asked: { pieces: request.quantity.amount, deliverBy: request.deliverBy, at: Date.now() }, ...(used ? {} : { quote: null, answer: null }), proposal: null, problem: "" });
    order.outsideNote("outside_asked", id, `You allowed it. ${request.quantity.amount} sets by ${request.deliverBy}`); this.redraw();
    const reply = await ask(entry, request); this.busy = "";
    if (ticket !== order.ticket()) { this.redraw(); return "changed"; } // another order: this answer belongs to nothing any more
    // In the offer already: the same terms move its end time, and anything else takes it out.
    const done = (changes) => { order.outsideSave(id, { quote: null, ...changes }); if (used && order.outside(id).used && !order.outsideRenew(id)) this.problem = `${entry.name} did not give the same quote again, so it is out of your offer now.`; this.redraw(); return "answered"; };
    if (!reply.ok && ["offline", "slow", "busy", "failed"].includes(reply.code)) { order.outsideNote("no_answer", id, reply.reason); if (used) { order.outsideSave(id, { stage: "checked" }); this.say(`${entry.name} gave no new answer. ${reply.reason}`); return "answered"; } return done({ stage: "no_answer", problem: reply.reason }); }
    const read = reply.ok ? readResponse(reply.body, { request, workshop: entry, now: Date.now(), seen: this.seen(), ours: this.ours() }) : reply;
    if (!read.ok) { order.outsideNote("outside_refused", id, read.reason); return done({ stage: "not_valid", problem: read.reason }); }
    this.remember(read, request);
    const { quote = null, proposal = null, ok, ...answer } = read;
    order.outsideNote("outside_answer", id, quote ? `${quote.canMake} at EGP ${quote.pricePerPiece} each. A quote, and no reservation` : proposal ? "Another proposal. Not used for this order" : `It said: ${answer.status}`);
    return done({ stage: quote ? "checked" : proposal ? "proposal" : "said_no", answer: { ...answer, signed: reply.signed }, quote: quote && { ...quote, orderRef: ticket }, proposal });
  }
  seen() { return new Map(Object.entries(this.order.s.outsideSeen ?? {})); }
  remember(read, request) { this.order.s.outsideSeen = Object.fromEntries([...this.seen(), [read.responseId, request.requestId]].slice(-60)); }

  // ---- a what-if: its answer about another order is kept apart, and never gets into the offer ----
  async askPlan(id, plan) {
    const { order, page } = this, entry = order.outside(id), ticket = order.ticket();
    if (this.busy || !entry || entry.stage === "asking" || entry.questions >= MOST_QUESTIONS) return "busy";
    if (!await this.allowed(entry, this.build(entry, plan), plan)) { this.redraw(); return "no"; }
    if (ticket !== order.ticket() || order.outside(id) !== entry) { this.say("The order changed, so nothing was sent."); return "changed"; }
    const request = this.build(entry, plan); this.busy = id; this.problem = "";
    order.outsideSave(id, { questions: entry.questions + 1 }); order.outsideNote("outside_asked", id, `You allowed it. What if: ${plan.pieces} uniforms in ${plan.days} days`); this.redraw();
    const reply = await ask(entry, request); this.busy = "";
    if (ticket !== order.ticket()) { this.redraw(); return "changed"; }
    const read = reply.ok ? readResponse(reply.body, { request, workshop: entry, now: Date.now(), seen: this.seen(), ours: this.ours() }) : reply;
    if (read.ok) this.remember(read, request);
    const scenario = `${plan.pieces} uniforms in ${plan.days} days`, { quote } = read, says = !read.ok ? `gave no answer that we can use. ${read.reason}` : quote ? `could make ${quote.canMake} at ${money(quote.pricePerPiece)} each` : read.proposal ? `cannot do it as it is. It could make ${read.proposal.canMake} by ${day(read.proposal.deliverOn)}` : read.status === "refused" || read.status === "unsupported" ? `said no. ${REASONS[read.reason] ?? ""}` : "gave no quote for it";
    order.outsideSave(id, { other: { ...plan, sewingDays: plan.days - CONFIG.reserveDays, words: `We asked ${entry.name} about ${scenario}. It ${says}.`, quote: quote ?? null } });
    order.outsideNote("outside_answer", id, `What if ${scenario}: ${quote ? `${quote.canMake} at EGP ${quote.pricePerPiece} each` : "no quote"}. The order did not change`);
    const view = page.getState(), trial = whatIf(view, page.rules(), plan); page.trial = { ...trial, words: `${trial.scenario}: ${order.outside(id).other.words} ${trial.words.slice(trial.scenario.length + 2).replace(/^./, (letter) => letter.toUpperCase())}`, version: view.offer.version, orderRef: view.orderRef };
    this.redraw(); return "answered";
  }
  // Its answers about exactly this other order, for what-if.js. They count only until their own end time.
  extra() {
    const facts = ({ id, name, origin, used }, { canMake, minimumPieces, pricePerPiece }, more) => ({ id, name, origin, used, canMake, minimumPieces, pricePerPiece, ...more }), all = Object.values(this.order.s.outside ?? {}), now = Date.now(), { job } = this.order.s;
    return [...all.filter((entry) => entry.other?.quote && entry.other.quote.expiresAt > now).map((entry) => facts(entry, entry.other.quote, { pieces: entry.other.pieces, sewingDays: entry.other.sewingDays })),
      // Its own proposal for a later day is an answer about that day.
      ...all.filter((entry) => entry.proposal && entry.proposal.expiresAt > now && this.proposedDays(entry) > job.days).map((entry) => facts(entry, entry.proposal, { pieces: job.pieces, sewingDays: this.proposedDays(entry) - CONFIG.reserveDays, proposed: true }))];
  }
  // The days that an order needs when it waits for this proposal.
  // Another garment than the order asks for is never planned with.
  proposedDays({ proposal, answer }) { return (answer?.changes ?? []).some((item) => item.field === "specification") ? 0 : Math.round((Date.parse(`${proposal.deliverOn}T12:00:00Z`) - Date.parse(`${dayAfter(Date.now(), 0)}T12:00:00Z`)) / 864e5) + CONFIG.reserveDays; }

  // ---- hold: after the approval, and only its own pieces ----
  async send(entry, more) {
    const request = holdRequest({ me: this.me(), workshop: entry, orderRef: this.ref(), now: Date.now(), id: crypto.randomUUID(), ...more }), reply = await ask(entry, request), saved = this.order.s.holds[entry.id];
    const known = saved?.terms && { pieces: saved.pieces, price: saved.terms.pricePerPiece, unit: CONFIG.product.unit, currency: CONFIG.product.currency, quoteId: saved.quoteId };
    const read = reply.ok ? readHold(reply.body, { request, workshop: entry, now: Date.now(), seen: this.seen(), ours: this.ours(), known }) : reply;
    if (read.ok) this.remember(read, request);
    return read;
  }
  async hold(id, kind) {
    const { order } = this, entry = order.outside(id), share = order.shareOf(id), ticket = order.ticket(), { version } = order.s.offer; let result;
    const say = (reason) => { this.page.message = reason; this.redraw(); return { ok: !reason, reason }; };
    if (kind === "hold") {
      if (!order.outsideFresh(id)) return say(`The quote of ${entry.name} has ended. Ask it again below, and then ask it to hold.`);
      const terms = { action: "hold", pieces: share.pieces, price: share.pricePerPiece, currency: CONFIG.product.currency, unit: CONFIG.product.unit, deliverBy: entry.asked.deliverBy, quoteId: entry.answer.responseId };
      const yes = await this.permission({ title: `Ask ${entry.name} to hold ${share.pieces} sets?`, entry, yes: "Allow this request", request: holdRequest({ me: this.me(), workshop: entry, orderRef: this.ref(), now: Date.now(), id: crypto.randomUUID(), ...terms }),
        what: [`Its own ${share.pieces} sets, at its own price of ${money(share.pricePerPiece)}`, `The date, ${day(entry.asked.deliverBy)}, and that you approved this offer`, "The name and address of Three Needles, and the same random number for this order as before"],
        effect: "It gets nothing about you. It can hold only its own pieces, for a time that it chooses. This is no contract and no payment." });
      if (!yes) return say("");
      if (ticket !== order.ticket() || version !== order.s.offer.version) return say("The offer changed, so nothing was sent.");
      const start = order.beginRequest(id, "hold"); if (!start.ok) return say(start.reason);
      order.outsideNote("outside_asked", id, `You allowed it. Please hold ${share.pieces} sets`); this.page.message = ""; this.redraw();
      const read = await this.send(entry, terms); result = order.acceptOutside(id, start.request, read); order.abandon(id, start.request);
      if (!result.ok && read.ok && read.status === "held") { order.s.outsideFree = [...(order.s.outsideFree ?? []), { workshop: id, holdId: read.holdId, orderRef: this.ref() }]; order.save(); } // the offer moved on meanwhile
      if (!result.ok) return say(result.reason);
    }
    // An "ok" is no proof. Read its own record with a second request, as with our partners.
    const start = order.beginRequest(id, "check"); if (!start.ok) return say(start.reason);
    this.redraw(); result = order.acceptOutside(id, start.request, await this.send(entry, { action: "check", holdId: order.s.holds[id]?.holdId })); order.abandon(id, start.request);
    return say(result.ok ? "" : result.reason);
  }
  // Holds that the order needs no more. One try each: if it does not hear us, its hold ends by itself.
  async giveBack() {
    const { order } = this, item = order.s.outsideFree?.[0]; if (!item || this.giving) return;
    this.giving = true; order.s.outsideFree = order.s.outsideFree.slice(1); order.save();
    const entry = order.outside(item.workshop) ?? this.gone?.[item.workshop], read = entry ? await this.send(entry, { action: "release", holdId: item.holdId, orderRef: item.orderRef }) : { ok: false };
    order.outsideNote("hold_released", item.workshop, read.status === "released" ? "It let the pieces go" : read.status === "not_held" ? "It held nothing any more" : "It did not hear us. Its hold ends by itself");
    this.giving = false; this.redraw();
  }
  forget() { this.gone = { ...this.order.s.outside }; delete this.order.s.outside; this.order.save(); this.problem = ""; this.redraw(); }

  // ---- in the chat ----
  // "Ask the workshop at palm.example for a quote." Code reads it, and no AI: the agents never speak to an outside
  // workshop. The buyer still sees the same permission question. Returns our answer in words, or null: not about this.
  async chat(question) {
    const { order, page } = this, all = () => Object.values(order.s.outside ?? {}), lower = question.toLowerCase();
    const address = whereIn(question), named = all().find((entry) => lower.includes(entry.name.toLowerCase()) || (entry.name.split(" ")[0].length > 3 && new RegExp(`\\b${entry.name.split(" ")[0].replace(/[^\p{L}\p{N}]/gu, "")}\\b`, "iu").test(question)));
    if (!address && !named && !wantsStranger(question)) return null;
    if (!address && !named && PARTNERS.some((partner) => lower.includes(partner.short.toLowerCase().split(" ")[0]))) return null;
    // In the offer already: then our own agents know it from the facts, like every other workshop of the order.
    if (named?.used && !address && !/\b(ask|contact|hold|reserve|book)\b/i.test(question)) return null;
    let id = named?.id ?? null;
    if (!id) {
      const where = address ?? (all().length ? null : OUTSIDE[0] ?? null);
      if (!where && !all().length) return "Yes, we can ask a workshop from outside. Write its web address here, such as workshop.example. We read its public card first, and we send nothing about your order before you allow it.";
      if (!where && all().length > 1) return `You found ${list(all().map((entry) => entry.name))}. Which one do you mean?`;
      id = where ? await this.look(where) : all()[0].id;
      if (!id) return `We looked at ${clean(where, 80)} and did not use it. ${this.problem} Your order has not changed.`;
    }
    const entry = order.outside(id), intro = named ? "" : `${entry.name} is an independent workshop, not one of our partners. `;
    if (/\b(hold|reserve|book|approve|take (it )?in|add it to)\b/i.test(question)) return `${intro}You do this yourself with the buttons on the page, and not in the chat. ${this.standing(entry)}`;
    const plan = /\d|what if/i.test(question.replace(address ?? "", "")) ? page.planIn(`What if ${question.replace(address ?? "", "").replaceAll(entry.name, "it")}`)?.order : null, { job } = order.s, other = plan && (plan.pieces !== job.pieces || plan.days !== job.days);
    if (other) { const done = await this.askPlan(id, plan); return done === "answered" ? page.trial.words : done === "no" ? `You did not allow it, so we sent nothing to ${entry.name}. Your order has not changed.` : `We could not ask ${entry.name} now. ${this.problem} Your order has not changed.`; }
    if (!order.outside(id).quote && (!named || /\b(ask|quote|price|contact|find|try|use|get|bring|invite|could|can|help)\b/i.test(question)) && this.mayAsk(order.outside(id)) && order.outside(id).stage !== "said_no" || /\bask\b.*\bagain\b/i.test(question) && this.mayAsk(order.outside(id))) { if (await this.ask(id) === "no") return `${intro}You did not allow the question, so we sent nothing about your order.`; }
    return `${intro}${this.standing(order.outside(id))}`;
  }
  // Where it stands, in sentences that code wrote from the record.
  standing(entry) {
    const view = this.page.getState(), { quote, proposal } = entry, partner = view.partners.find((item) => item.id === entry.id), { job } = view, still = "Your order has not changed.";
    if (entry.stage === "asking") return `${entry.name} is still answering.`;
    if (entry.stage === "found") return `We read the card of ${entry.name}. We did not ask it about your order yet.`;
    if (entry.stage === "no_answer") return `${entry.name} gave no answer. ${entry.problem} ${still}`;
    if (entry.stage === "not_valid") return `We do not use the answer of ${entry.name}. ${entry.problem} ${still}`;
    if (proposal) return `${entry.name} cannot do your order as it is. It could make ${proposal.canMake} sets by ${day(proposal.deliverOn)}, at ${money(proposal.pricePerPiece)} each. ${still}`;
    if (!quote) return `${entry.name} gave no quote${REASONS[entry.answer?.reason] ? `: ${REASONS[entry.answer.reason].replace(/^./, (letter) => letter.toLowerCase())}` : ""}. ${still}`;
    const says = `${entry.name} can make ${quote.canMake} sets at ${money(quote.pricePerPiece)} each, by ${day(quote.deliverOn)}.`;
    if (!this.order.outsideFresh(entry.id) && !partner?.hold?.verified) return `${says} But this quote ended at ${clock(quote.expiresAt)}. Ask it again.`;
    if (entry.used) return `${says} ${partner.share ? `It makes ${partner.share} in this offer.` : "It is on standby."} ${partner.hold?.verified ? `It holds them, checked at ${clock(partner.hold.checkedAt)}, until ${clock(partner.hold.expiresAt)}. This is a demo hold.` : "It holds nothing yet."}`;
    return `${says} ${effectWords(this.order.outsideEffect(entry.id), entry.id, entry.name, job.pieces).words} It is not in your offer. You decide that on the page, under "Ask a workshop from outside".`;
  }
  use(id, use) { const result = this.order.outsideUse(id, use); this.say(result.ok ? "" : result.reason); if (result.ok) document.querySelector(`[data-outside="${id}"] h3`)?.focus(); }

  // ---- show it ----
  render(view) {
    const entries = Object.values(this.order.s.outside ?? {}), { job, offer } = view;
    $("#outside-problem").textContent = this.problem; $("#outside-look").disabled = Boolean(this.busy); $("#outside-look").textContent = this.busy === "look" ? "Looking…" : "Look it up";
    const fresh = entries.map((entry) => this.order.outsideFresh(entry.id)), trial = this.page.trial?.order && !this.page.trial.without?.length && this.page.trial.version === offer.version && this.page.trial.orderRef === view.orderRef ? this.page.trial.order : null, holds = entries.map((entry) => { const partner = view.partners.find((item) => item.id === entry.id); return [partner?.hold, partner?.waiting]; }), made = JSON.stringify([entries, fresh, offer.version, view.approved, this.busy, trial, holds]);
    if (this.order.s.outsideFree?.length) this.giveBack();
    if (made === this.shown) return;
    this.shown = made;
    // One short sentence for a screen reader, and not the whole list again.
    const news = entries.map((entry) => `${entry.name}: ${{ found: "found", asking: "asked, waiting", checked: "its quote is checked", proposal: "it proposes other terms", said_no: "it gave no quote", not_valid: "its answer is not used", no_answer: "no answer" }[entry.stage]}${entry.used ? ", in the offer" : ""}`).join(". ");
    if ($("#outside-news").textContent !== news) $("#outside-news").textContent = news;
    const focus = document.activeElement?.closest?.("[data-outside]")?.dataset.outside, label = document.activeElement?.textContent;
    $("#outside-list").replaceChildren(...entries.map((entry, index) => this.card(entry, fresh[index], view, job, trial)));
    if (focus) { const card = document.querySelector(`[data-outside="${focus}"]`); ([...card?.querySelectorAll("button, summary") ?? []].find((item) => item.textContent === label) ?? card?.querySelector("h3"))?.focus(); }
  }
  card(entry, fresh, view, job, trial) {
    const card = make("article", "stranger"), title = make("h3", "", entry.name), host = new URL(entry.origin).host; card.dataset.outside = entry.id; card.dataset.stage = entry.stage; title.tabIndex = -1;
    const top = make("header"), link = Object.assign(make("a", "", host), { href: `${entry.origin}/`, target: "_blank", rel: "noopener noreferrer" });
    top.append(title, make("p", "stranger-kind", "Independent workshop, not one of our partners"), link); card.append(top);
    const ladder = make("ol", "ladder"); ladder.setAttribute("aria-label", `Where ${entry.name} stands`);
    ladder.append(...steps(entry, view).map((step) => { const item = make("li"); item.dataset.done = step.done ? "yes" : "no"; item.append(make("b", "", step.name), make("span", "", step.detail)); return item; })); card.append(ladder);
    card.append(this.result(entry, fresh, view, job));
    const buttons = make("div", "row-buttons"), add = (words, act, main = false) => { const button = make("button", main ? "main-button" : "quiet", words); button.type = "button"; button.disabled = Boolean(this.busy); button.addEventListener("click", act); buttons.append(button); };
    const partner = view.partners.find((item) => item.id === entry.id), useful = entry.stage === "checked" && fresh && !entry.used && effectWords(this.order.outsideEffect(entry.id), entry.id, entry.name, job.pieces).takes > 0;
    if (useful) add("Take it into the offer", () => this.use(entry.id, true), !entry.answer.wordsHidden);
    if (entry.used && !view.approved && !view.offer.missing) add("See the new offer", () => this.page.showOffer(), true);
    if (entry.used) add("Take it out of the offer", () => this.use(entry.id, false));
    if (this.mayAsk(entry)) add(entry.stage === "found" ? "Ask for a quote" : "Ask again", () => this.ask(entry.id), entry.stage === "found" || entry.used);
    if (trial && (trial.pieces !== job.pieces || trial.days !== job.days) && entry.stage !== "asking" && entry.questions < MOST_QUESTIONS && !(entry.other?.pieces === trial.pieces && entry.other.days === trial.days)) add(`Ask about ${trial.pieces} in ${trial.days} days`, () => this.askPlan(entry.id, trial));
    if (partner?.share && view.approved && partner.canHold && !partner.hold?.verified) { const kind = partner.hold?.status === "held" ? "check" : "hold"; add(kind === "check" ? "Check its hold" : `Ask it to hold ${partner.share}`, () => this.page.partnerWindow(entry.id, kind), true); buttons.lastChild.disabled ||= partner.waiting; }
    if (!entry.used && entry.stage !== "asking") add("Remove", () => { this.order.outsideGone(entry.id); this.say(""); $("#outside-address").focus(); });
    card.append(buttons);
    const more = make("details"), facts = make("dl"); more.append(make("summary", "", "What it says about itself, and what we checked"), facts);
    const fact = (name, words) => { const box = make("div"); box.append(make("dt", "", name), make("dd", "", words)); facts.append(box); };
    fact("It says, and nobody checked", `${entry.description} It says that it takes ${entry.minimum} to ${entry.maximum} sets in one order.${entry.constraints.length ? ` Its rules: ${entry.constraints.join(" ")}` : ""}${entry.organization ? ` Run by: ${entry.organization}.` : ""}`);
    fact("We checked", `Its card and its endpoint are at ${host}. ${entry.answer ? "Its answer came from there, for this question, in time, and its numbers follow the contract." : "It speaks the same contract as we do."}`);
    fact("We cannot check", "Who runs it, and whether it really has the room. Its quote and its hold are its own word.");
    fact("Its signature", entry.newKey ? "Its key is not the one that we saw here before. That can be normal, or somebody else runs this address now. Ask the workshop before you count on it." : !entry.key ? "It does not sign its answers." : entry.answer?.signed === "yes" ? "Its answer is signed with the key on its card, and our code checked it. This shows that the answer was not changed. It does not show who owns the key." : entry.answer?.signed === "unchecked" ? "It signs its answers, but this browser cannot check that kind of signature." : "It promises to sign its answers. We refuse one that is not signed with the key on its card.");
    if (entry.demo) fact("Demo", "It says that its data is invented.");
    if (entry.answer?.ignored?.length) fact("Not used", `Its answer held fields that the contract does not know. We ignored them: ${entry.answer.ignored.join(", ")}.`);
    card.append(more); return card;
  }
  result(entry, fresh, view, job) {
    const box = make("div", "stranger-result"), { answer, quote, proposal } = entry, hold = view.partners.find((partner) => partner.id === entry.id)?.hold, say = (words, kind = "") => box.append(make("p", kind, words));
    if (entry.stage === "found") say("We read its public card. It knows nothing about your order yet.");
    if (entry.stage === "asking") say("It has your question and works out its own answer.");
    if (["no_answer", "not_valid"].includes(entry.stage)) { box.dataset.tone = "bad"; say(entry.stage === "no_answer" ? `No answer. ${entry.problem}` : `We do not use its answer. ${entry.problem}`, "stranger-main"); say("Your order and your offer did not change."); }
    if (entry.stage === "said_no") {
      const words = { refused: `It said no. ${REASONS[answer.reason] ?? ""}.`, unsupported: `It cannot answer this. ${REASONS[answer.reason] ?? ""}.`, clarification: answer.question ? `It has a question first: “${answer.question}”` : "It has a question first, and we do not show its words.", unavailable: `It cannot answer now.${answer.retryAfter ? ` Try again after ${clock(answer.retryAfter)}.` : ""}`, error: "Its program could not answer this question." }[answer.status];
      say(words, "stranger-main"); say("Your order and your offer did not change.");
    }
    if (proposal) {
      const days = this.proposedDays(entry), later = proposal.deliverOn > entry.asked.deliverBy && days > job.days && days <= 365, trial = later && proposal.expiresAt > Date.now() && view.partners.some((item) => item.answer === "offered") ? whatIf(view, this.page.rules(), { days }) : null;
      say("It cannot do your order as it is. It proposes something else:", "stranger-main");
      const table = make("table"), head = make("tr"); head.append(...["", "You asked", "It proposes"].map((name) => Object.assign(make("th", "", name), { scope: "col" }))); table.append(head);
      for (const [name, one, two] of [["Pieces", entry.asked.pieces, proposal.canMake], ["With us by", day(entry.asked.deliverBy), day(proposal.deliverOn)], ["For one set", "", money(proposal.pricePerPiece)]]) { const row = make("tr"); row.append(Object.assign(make("th", "", name), { scope: "row" }), make("td", "", String(one)), make("td", "", String(two))); table.append(row); }
      box.append(table); say("This is not in your offer, and your order did not change. To use it, you change the date of your order yourself and ask again.");
      // What would it mean for the whole order? Worked out, and not accepted.
      if (trial) { say(trial.possible ? `With it, all ${job.pieces} uniforms would be possible in ${days} days, for about ${money(trial.total)}. Our partners must answer again for that date.` : `Also in ${days} days ${trial.missing} pieces would have no workshop.`); const look = make("button", "quiet", `Show ${days} days as a what-if`); look.type = "button"; look.addEventListener("click", () => { this.page.trial = { ...trial, version: view.offer.version, orderRef: view.orderRef }; this.page.render(); $("#what-if").scrollIntoView({ block: "center" }); }); box.append(look); }
      if (later) { const button = make("button", "quiet", `Put ${days} days in the order form`); button.type = "button"; button.addEventListener("click", () => { const { page } = this; page.openPart("order"); $("#days").value = days; page.typed = true; $("#order-form").scrollIntoView({ block: "center" }); $("#order-form button").focus(); }); box.append(button); }
    }
    if (quote) {
      const all = quote.canMake === entry.asked.pieces, effect = this.order.outsideEffect(entry.id), { words, takes } = effectWords(effect, entry.id, entry.name, job.pieces), share = view.partners.find((partner) => partner.id === entry.id)?.share ?? 0;
      say(`It offers ${all ? `all ${quote.canMake} sets` : `${quote.canMake} of the ${entry.asked.pieces} sets`} at ${money(quote.pricePerPiece)} each, with us by ${day(quote.deliverOn)}. Its smallest order is ${quote.minimumPieces}.`, "stranger-main");
      if (!fresh) {
        const next = !entry.used ? " Ask again for a new one." : hold?.verified ? " That does no harm now: it holds the pieces, on the same terms." : view.approved && share ? " You approved the offer while it still counted, but nothing is held that we know of. Ask it again, and then ask it to hold." : " You cannot approve the offer with it. Ask again, or take it out of the offer.";
        if (!hold?.verified) box.dataset.tone = "bad"; say(`This quote ended at ${clock(quote.expiresAt)}.${next}`);
      }
      if (entry.used) { if (fresh || hold?.verified) say(share ? hold?.verified ? `In the offer with ${share} pieces. ${entry.name} holds them in its own demo record until ${when(hold.expiresAt)}. We read that record at ${clock(hold.checkedAt)}.` : `In the offer with ${share} pieces. It is a quote and not a reservation: ${entry.name} has set nothing aside that we know of.` : "On standby: the offer does not need it now."); }
      else if (fresh) { say(words); if (takes) box.append(this.compare(effect)); say("It is not in your offer. You decide. If you take it in, you approve the whole new offer yourself."); }
      if (fresh && !hold?.verified) say(`The quote counts until ${clock(quote.expiresAt)}.`, "quietly");
    }
    if (entry.other) say(`What if: ${entry.other.words} Your order did not change.`);
    if (answer?.words) { const words = make("blockquote", "", answer.words); box.append(make("p", "quietly", "In its own words, which nobody checked:"), words); }
    if (answer?.wordsHidden) say("Some of its own words promise what a quote cannot promise, ask for something else, or do not agree with its own offer. We do not show them.", "quietly");
    return box;
  }
  compare({ without, with: after }) {
    const table = make("table", "compare"), nameOf = (id) => (id === LEAD.id ? LEAD.short : PARTNERS.find((partner) => partner.id === id)?.short ?? this.order.outside(id)?.name ?? "Another workshop"), head = make("tr");
    head.append(...["Pieces", "Without it", "With it"].map((name) => Object.assign(make("th", "", name), { scope: "col" }))); table.append(head);
    const pieces = (plan, id) => plan.shares.find((share) => share.workshop === id)?.pieces ?? 0, rows = [...new Set([...without.shares, ...after.shares].map((share) => share.workshop))].map((id) => [nameOf(id), pieces(without, id), pieces(after, id)]);
    if (without.missing || after.missing) rows.push(["No workshop", without.missing, after.missing]);
    rows.push(["Total", without.missing ? "Not complete" : money(without.total), after.missing ? "Not complete" : money(after.total)]);
    for (const [name, one, two] of rows) { const row = make("tr", name === "Total" ? "total" : ""); if (one !== two) row.dataset.changed = "yes"; row.append(Object.assign(make("th", "", clean(name, 60)), { scope: "row" }), make("td", "", String(one)), make("td", "", String(two))); table.append(row); }
    return table;
  }
}
