// The part of the page where the buyer brings in a workshop from outside. It shows each step apart: found,
// asked, answered, checked, in the offer, approved, held. The rules are in outside-rules.js and lead-order.js.
import { CONFIG, LEAD, OUTSIDE, PARTNERS } from "./partners.js";
import { money } from "./garments.js";
import { clean, dayAfter, quoteRequest, readAddress, readResponse } from "./outside-rules.js";
import { ask, discover } from "./outside-client.js";
const $ = (selector) => document.querySelector(selector);
const make = (tag, className, content) => Object.assign(document.createElement(tag), { className: className ?? "", textContent: content ?? "" });
export const MOST_WORKSHOPS = 3, MOST_QUESTIONS = 3;
const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);
const day = (text) => new Date(`${text}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" }), clock = (at) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const upper = (text) => text.replace(/^./, (letter) => letter.toUpperCase());

// The seven steps, from the record of the order. Nothing is guessed: a step is done only when it happened.
export function steps(entry, view) {
  const partner = view.partners.find((item) => item.id === entry.id), inOffer = Boolean(partner?.share), asked = entry.questions > 0, answered = ["checked", "proposal", "said_no", "not_valid"].includes(entry.stage), valid = ["checked", "proposal", "said_no"].includes(entry.stage);
  const all = [["Found", true, "Its card is readable"], ["Asked", asked, asked ? "After your yes" : "Not yet"], ["Answered", answered, entry.stage === "asking" ? "Waiting" : answered ? "An answer came" : entry.stage === "no_answer" ? "No answer" : "Not yet"],
    ["Checked", valid, valid ? "The numbers fit" : entry.stage === "not_valid" ? "It failed" : "Not yet"], ["In the offer", inOffer, inOffer ? `${partner.share} pieces` : "No"], ["Approved by you", inOffer && view.approved, inOffer && view.approved ? "The whole offer" : "No"], ["Held", false, "Not possible here"]];
  return all.map(([name, done, detail]) => ({ name, done, detail }));
}
// What its quote does to this order, in words that a buyer can check. effect: from LeadOrder.outsideEffect.
export function effectWords(effect, id, name, pieces) {
  const before = effect.without, after = effect.with, takes = after.shares.find((share) => share.workshop === id)?.pieces ?? 0;
  if (!takes) return { takes, words: `Its quote is valid, but the best plan does not need it. ${before.missing ? "It cannot make the gap smaller." : `Without it, the total of ${money(before.total)} is already the lowest that we find.`}` };
  if (before.missing && after.missing) return { takes, words: `It would make ${takes} pieces. Then ${after.missing} of ${pieces} pieces still have no workshop, instead of ${before.missing}.` };
  if (before.missing) return { takes, words: `It closes the gap. Without it, ${before.missing} of ${pieces} pieces have no workshop. With it, every piece has one, for ${money(after.total)}.` };
  const less = before.total - after.total;
  return { takes, words: `It would make ${takes} pieces. The total would go from ${money(before.total)} to ${money(after.total)}, ${money(Math.abs(less))} ${less >= 0 ? "less" : "more"}.` };
}
const REASONS = { product_not_offered: "It does not make this product", specification_not_possible: "It cannot follow this specification", quantity_too_small: "The order is too small for it", quantity_too_large: "The order is too large for it", no_capacity: "It has no room", deadline_too_short: "The date is too early for it", currency_not_supported: "It does not quote in our currency", not_interested: "It does not want this work", other: "It gave no reason that we know" };

export class OutsidePage {
  constructor(page) {
    this.page = page; this.busy = ""; this.problem = "";
    $("#outside-address").value = OUTSIDE[0] ?? "";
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
  async look(input) {
    if (this.busy) return;
    const place = readAddress(input, location.origin), { order } = this, all = Object.values(order.s.outside ?? {});
    if (!place.ok) return this.say(place.reason);
    if (all.some((item) => item.origin === place.origin)) return this.say("This workshop is already in the list below.");
    if (all.length >= MOST_WORKSHOPS) return this.say(`At most ${MOST_WORKSHOPS} outside workshops for one order. Remove one first.`);
    const ticket = order.ticket(); this.problem = ""; this.busy = "look"; this.redraw();
    const { product } = CONFIG, card = await discover(place.origin, { ours: this.ours(), known: all, category: product.category, unit: product.unit, currency: product.currency });
    this.busy = ""; const host = new URL(place.origin).host;
    if (ticket !== order.ticket()) return this.say("The order changed while we looked. Look again.");
    if (!card.ok) { order.outsideNote("outside_refused", LEAD.id, `${host}: ${card.reason}`); return this.say(card.reason); }
    const id = `outside_${host.replace(/[^a-z0-9]+/g, "_")}`;
    order.outsideSave(id, { ...card.found, stage: "found", questions: 0 }); order.outsideNote("outside_found", id, `Read its card at ${host}. Nothing was sent about the order`);
    this.redraw(); document.querySelector(`[data-outside="${id}"] button`)?.focus();
  }

  // ---- ask it: one question, after the buyer saw exactly what is sent ----
  build(entry) {
    const { job } = this.order.s, ref = (this.order.s.outsideRef ??= `order-${crypto.randomUUID()}`); // not the name that our partners know
    return quoteRequest({ me: { id: location.origin, name: LEAD.name }, workshop: entry, job, orderRef: ref, product: CONFIG.product, now: Date.now(), id: crypto.randomUUID() });
  }
  allowed(entry, request) {
    const dialog = $("#outside-dialog"), { product, quantity, deliverBy } = request;
    $("#outside-ask-title").textContent = `Ask ${entry.name} for a quote?`;
    $("#outside-ask-who").textContent = `It is at ${new URL(entry.origin).host}. We do not know who runs it.`;
    $("#outside-ask-what").replaceChildren(...[`${quantity.amount} uniform sets, with us by ${day(deliverBy)}`, `${product.specification.text} (${product.specification.code})`, "A price in Egyptian pounds", "The name and address of Three Needles, and a random number for this order"].map((words) => make("li", "", words)));
    $("#outside-ask-raw").textContent = JSON.stringify(request, null, 2);
    return new Promise((answer) => { dialog.returnValue = ""; dialog.addEventListener("close", () => answer(dialog.returnValue === "yes"), { once: true }); dialog.showModal(); });
  }
  async ask(id) {
    const { order } = this, entry = order.outside(id);
    if (!entry || this.busy || entry.used || entry.questions >= MOST_QUESTIONS) return;
    const ticket = order.ticket();
    if (!await this.allowed(entry, this.build(entry))) return this.redraw();
    if (ticket !== order.ticket() || order.outside(id) !== entry) return this.say("The order changed, so nothing was sent.");
    const request = this.build(entry); this.busy = id; this.problem = "";
    order.outsideSave(id, { stage: "asking", questions: entry.questions + 1, asked: { pieces: request.quantity.amount, deliverBy: request.deliverBy, at: Date.now() }, quote: null, proposal: null, answer: null, problem: "" });
    order.outsideNote("outside_asked", id, `You allowed it. ${request.quantity.amount} sets by ${request.deliverBy}`); this.redraw();
    const reply = await ask(entry, request), seen = new Map(Object.entries(order.s.outsideSeen ?? {})); this.busy = "";
    if (ticket !== order.ticket()) return this.redraw(); // another order: this answer belongs to nothing any more
    if (!reply.ok && ["offline", "slow", "busy", "failed"].includes(reply.code)) { order.outsideSave(id, { stage: "no_answer", problem: reply.reason }); order.outsideNote("no_answer", id, reply.reason); return this.redraw(); }
    const read = reply.ok ? readResponse(reply.body, { request, workshop: entry, now: Date.now(), seen, ours: this.ours() }) : reply;
    if (!read.ok) { order.outsideSave(id, { stage: "not_valid", problem: read.reason }); order.outsideNote("outside_refused", id, read.reason); return this.redraw(); }
    order.s.outsideSeen = Object.fromEntries([...seen, [read.responseId, request.requestId]].slice(-60));
    const { quote = null, proposal = null, ok, ...answer } = read;
    order.outsideSave(id, { stage: quote ? "checked" : proposal ? "proposal" : "said_no", answer, quote: quote && { ...quote, orderRef: ticket }, proposal });
    order.outsideNote("outside_answer", id, quote ? `${quote.canMake} at EGP ${quote.pricePerPiece} each. A quote, and no reservation` : proposal ? "Another proposal. Not used for this order" : `It said: ${answer.status}`);
    this.redraw();
  }
  use(id, use) { const result = this.order.outsideUse(id, use); this.say(result.ok ? "" : result.reason); if (result.ok) document.querySelector(`[data-outside="${id}"] h3`)?.focus(); }

  // ---- show it ----
  render(view) {
    const entries = Object.values(this.order.s.outside ?? {}), { job, offer } = view;
    $("#outside-problem").textContent = this.problem; $("#outside-look").disabled = Boolean(this.busy); $("#outside-look").textContent = this.busy === "look" ? "Looking…" : "Read its card";
    const fresh = entries.map((entry) => this.order.outsideFresh(entry.id)), made = JSON.stringify([entries, fresh, offer.version, view.approved, this.busy]);
    if (made === this.shown) return;
    this.shown = made;
    // One short sentence for a screen reader, and not the whole list again.
    const news = entries.map((entry) => `${entry.name}: ${{ found: "found", asking: "asked, waiting", checked: "its quote is checked", proposal: "it proposes other terms", said_no: "it gave no quote", not_valid: "its answer is not used", no_answer: "no answer" }[entry.stage]}${entry.used ? ", in the offer" : ""}`).join(". ");
    if ($("#outside-news").textContent !== news) $("#outside-news").textContent = news;
    const focus = document.activeElement?.closest?.("[data-outside]")?.dataset.outside, label = document.activeElement?.textContent;
    $("#outside-list").replaceChildren(...entries.map((entry, index) => this.card(entry, fresh[index], view, job)));
    if (focus) { const card = document.querySelector(`[data-outside="${focus}"]`); ([...card?.querySelectorAll("button, summary") ?? []].find((item) => item.textContent === label) ?? card?.querySelector("h3"))?.focus(); }
  }
  card(entry, fresh, view, job) {
    const card = make("article", "stranger"), title = make("h3", "", entry.name), host = new URL(entry.origin).host; card.dataset.outside = entry.id; card.dataset.stage = entry.stage; title.tabIndex = -1;
    const top = make("header"), link = Object.assign(make("a", "", host), { href: `${entry.origin}/`, target: "_blank", rel: "noopener noreferrer" });
    top.append(title, make("p", "stranger-kind", "Independent workshop, not one of our partners"), link); card.append(top);
    const ladder = make("ol", "ladder"); ladder.setAttribute("aria-label", `Where ${entry.name} stands`);
    ladder.append(...steps(entry, view).map((step) => { const item = make("li"); item.dataset.done = step.done ? "yes" : "no"; item.append(make("b", "", step.name), make("span", "", step.detail)); return item; })); card.append(ladder);
    card.append(this.result(entry, fresh, view, job));
    const buttons = make("div", "row-buttons"), add = (words, act, main = false) => { const button = make("button", main ? "main-button" : "quiet", words); button.type = "button"; button.disabled = Boolean(this.busy); button.addEventListener("click", act); buttons.append(button); };
    const left = MOST_QUESTIONS - entry.questions, useful = entry.stage === "checked" && fresh && !entry.used && effectWords(this.order.outsideEffect(entry.id), entry.id, entry.name, job.pieces).takes > 0;
    if (useful) add("Take it into the offer", () => this.use(entry.id, true), !entry.answer.wordsHidden);
    if (entry.used) add("Take it out of the offer", () => this.use(entry.id, false));
    if (!entry.used && entry.stage !== "asking" && left > 0) add(entry.questions ? "Ask again" : "Ask for a quote", () => this.ask(entry.id), !entry.questions);
    if (!entry.used && entry.stage !== "asking") add("Remove", () => { this.order.outsideGone(entry.id); this.say(""); $("#outside-address").focus(); });
    card.append(buttons);
    const more = make("details"), facts = make("dl"); more.append(make("summary", "", "What it says about itself, and what we checked"), facts);
    const fact = (name, words) => { const box = make("div"); box.append(make("dt", "", name), make("dd", "", words)); facts.append(box); };
    fact("It says, and nobody checked", `${entry.description} It says that it takes ${entry.minimum} to ${entry.maximum} sets in one order.${entry.constraints.length ? ` Its rules: ${entry.constraints.join(" ")}` : ""}${entry.organization ? ` Run by: ${entry.organization}.` : ""}`);
    fact("We checked", `Its card and its endpoint are at ${host}. ${entry.answer ? "Its answer came from there, for this question, in time, and its numbers follow the contract." : "It speaks the same contract as we do."}`);
    fact("We cannot check", "Who runs it, and whether it really has the room. A quote is its own word.");
    if (entry.demo) fact("Demo", "It says that its data is invented.");
    if (entry.answer?.ignored?.length) fact("Not used", `Its answer held fields that the contract does not know. We ignored them: ${entry.answer.ignored.join(", ")}.`);
    card.append(more); return card;
  }
  result(entry, fresh, view, job) {
    const box = make("div", "stranger-result"), { answer, quote, proposal } = entry, say = (words, kind = "") => box.append(make("p", kind, words));
    if (entry.stage === "found") say("We read its public card. It knows nothing about your order yet.");
    if (entry.stage === "asking") say("It has your question and works out its own answer.");
    if (["no_answer", "not_valid"].includes(entry.stage)) { box.dataset.tone = "bad"; say(entry.stage === "no_answer" ? `No answer. ${entry.problem}` : `We do not use its answer. ${entry.problem}`, "stranger-main"); say("Your order and your offer did not change."); }
    if (entry.stage === "said_no") {
      const words = { refused: `It said no. ${REASONS[answer.reason] ?? ""}.`, unsupported: `It cannot answer this. ${REASONS[answer.reason] ?? ""}.`, clarification: answer.question ? `It has a question first: “${answer.question}”` : "It has a question first, and we do not show its words.", unavailable: `It cannot answer now.${answer.retryAfter ? ` Try again after ${clock(answer.retryAfter)}.` : ""}`, error: "Its program could not answer this question." }[answer.status];
      say(words, "stranger-main"); say("Your order and your offer did not change.");
    }
    if (proposal) {
      const days = Math.round((Date.parse(`${proposal.deliverOn}T12:00:00Z`) - Date.parse(`${dayAfter(Date.now(), 0)}T12:00:00Z`)) / 864e5) + CONFIG.reserveDays;
      say("It cannot do your order as it is. It proposes something else:", "stranger-main");
      const table = make("table"), head = make("tr"); head.append(...["", "You asked", "It proposes"].map((name) => Object.assign(make("th", "", name), { scope: "col" }))); table.append(head);
      for (const [name, one, two] of [["Pieces", entry.asked.pieces, proposal.canMake], ["With us by", day(entry.asked.deliverBy), day(proposal.deliverOn)], ["For one set", "", money(proposal.pricePerPiece)]]) { const row = make("tr"); row.append(Object.assign(make("th", "", name), { scope: "row" }), make("td", "", String(one)), make("td", "", String(two))); table.append(row); }
      box.append(table); say("This is not in your offer, and your order did not change. To use it, you change the date of your order yourself and ask again.");
      if (proposal.deliverOn > entry.asked.deliverBy && days <= 365) { const button = make("button", "quiet", `Put ${days} days in the order form`); button.type = "button"; button.addEventListener("click", () => { const { page } = this; page.openPart("order"); $("#days").value = days; page.typed = true; $("#order-form").scrollIntoView({ block: "center" }); $("#order-form button").focus(); }); box.append(button); }
    }
    if (quote) {
      const all = quote.canMake === entry.asked.pieces, effect = this.order.outsideEffect(entry.id), { words, takes } = effectWords(effect, entry.id, entry.name, job.pieces), share = view.partners.find((partner) => partner.id === entry.id)?.share ?? 0;
      say(`It offers ${all ? `all ${quote.canMake} sets` : `${quote.canMake} of the ${entry.asked.pieces} sets`} at ${money(quote.pricePerPiece)} each, with us by ${day(quote.deliverOn)}. Its smallest order is ${quote.minimumPieces}.`, "stranger-main");
      if (!fresh) { box.dataset.tone = "bad"; say(`This quote ended at ${clock(quote.expiresAt)}.${entry.used && view.approved && share ? " You approved the offer while it still counted, but nothing was ever reserved. Agree on the pieces with the workshop itself." : entry.used ? " You cannot approve the offer with it. Take it out of the offer, and ask again if you want." : " Ask again for a new one."}`); }
      else if (entry.used) say(share ? `In the offer with ${share} pieces. It is a quote and not a reservation: ${entry.name} has set nothing aside.` : "On standby: the offer does not need it now.");
      else { say(words); if (takes) box.append(this.compare(effect)); say("It is not in your offer. You decide. If you take it in, you approve the whole new offer yourself."); }
      if (fresh) say(`The quote counts until ${clock(quote.expiresAt)}.`, "quietly");
    }
    if (answer?.words) { const words = make("blockquote", "", answer.words); box.append(make("p", "quietly", "In its own words, which nobody checked:"), words); }
    if (answer?.wordsHidden) say("Its own words promise something that a quote cannot promise, or ask for something else. We do not show them.", "quietly");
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
