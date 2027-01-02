// The lead's record of one order. No page code and no AI here.
//
// Two kinds of truth are kept apart:
//   saved     what this site last knew. It survives a reload and proves nothing.
//   verified  what a partner's own window confirmed since this page opened, for the offer
//             on screen. Memory only. A new offer needs a new check, even of an old hold.
import { planOrder, replaceShares } from "./planner.js";
import { changeWords } from "./journey.js";
import { reasonOf } from "./partner-words.js";
import { GARMENT, sameTerms, isWhole } from "./garments.js";

const KEY = "many-hands-order-v1";
export const FRESH_FOR = 10 * 60 * 1000;
const OFFER_LASTS = 24 * 60 * 60 * 1000;
const LOG_KEEPS = 80;
export const MOST_OTHER_PLANS = 2;
// Does this quote fit the question, in form and in size? The same rule for the order and for another plan.
const fits = (result, terms) => result?.ok === true && sameTerms(result, terms, ["garment", "sewingDays", "specVersion"]) && result.askedFor === terms.pieces
  && isWhole(result.canMake, 1, terms.pieces) && isWhole(result.minimumPieces, 1, result.canMake) && isWhole(result.pricePerPiece, 1, 100000);
// These partners gave their last word for this order. Asking them again in the chat changes nothing.
//   offered   its quote counts       left      it left the order
//   changed   its owner gave other terms, and the buyer has not taken them
//   left_out  the buyer plans without it
export const SETTLED = ["offered", "left", "changed", "left_out"];
const HOLD_MAY_EXIST = ["held", "different", "unknown"];
const no = (reason, code = "refused") => ({ ok: false, code, reason });

// Earlier shares, as far as the offers of now allow them.
const standing = (shares, offers) => shares.map((share) => { const offer = offers.find((item) => item.workshop === share.workshop), pieces = Math.min(share.pieces, offer?.canMake ?? 0); return offer && pieces >= offer.minimumPieces ? { workshop: share.workshop, pieces, pricePerPiece: offer.pricePerPiece } : null; }).filter(Boolean);

export class LeadOrder {
  constructor({ lead, partners, config, ownQuote, storage = localStorage, now = Date.now, id = () => crypto.randomUUID() }) {
    Object.assign(this, { lead, known: partners, config, ownQuote, storage, now, id });
    this.verified = new Map();
    this.pending = new Map();
    this.load();
    if (!this.s) this.startOrder(config.example);
    // A question that was still open when the page closed will never be answered.
    for (const entry of Object.values(this.s.partners)) if (entry.answer === "asking") entry.answer = "no_answer";
  }

  load() {
    this.s = null;
    try { this.seen = this.storage.getItem(KEY); this.s = JSON.parse(this.seen); if (!this.isSound(this.s)) this.s = null; } catch { this.s = null; /* unreadable: start again */ }
  }
  // Is a saved record whole, and do its sums fit? A browser can lose a part of it, and a person can change it. Such a record
  // once stopped the whole page. It starts again instead. This protects the page, and not one person from another.
  isSound(s) {
    const { job, offer, partners } = s ?? {}; if (s?.format !== 3 || typeof s.orderRef !== "string" || !Array.isArray(s.log) || !s.holds || typeof s.holds !== "object") return false;
    if (!isWhole(job?.pieces, 1, 5000) || !isWhole(job.days, this.config.reserveDays + 1, 365) || job.sewingDays !== job.days - this.config.reserveDays) return false;
    for (const { id } of this.known) { const entry = partners?.[id]; if (!entry || typeof entry.answer !== "string") return false; }
    for (const entry of Object.values(partners)) if (entry.answer === "offered" && !(isWhole(entry.canMake, 1, 100000) && isWhole(entry.minimumPieces, 1, entry.canMake) && isWhole(entry.pricePerPiece, 1, 100000)) || entry.answer === "changed" && !entry.change?.now) return false;
    if (!isWhole(offer?.version, 1, 1e9) || !Array.isArray(offer.shares) || offer.shares.some((share) => !isWhole(share?.pieces, 1, 5000) || !isWhole(share.pricePerPiece, 1, 100000) || (share.workshop !== this.lead.id && partners[share.workshop]?.answer !== "offered"))) return false;
    const made = offer.shares.reduce((sum, share) => sum + share.pieces, 0), sewing = offer.shares.reduce((sum, share) => sum + share.pieces * share.pricePerPiece, 0), others = offer.shares.filter((share) => share.workshop !== this.lead.id).reduce((sum, share) => sum + share.pieces * share.pricePerPiece, 0);
    return made + offer.missing === job.pieces && offer.missing >= 0 && offer.total === sewing + Math.round(others * this.config.feeRate) + this.config.logistics;
  }
  // Another tab of this site may have written since we last read. Then nothing is approved or held here before the buyer saw the new record.
  behind() { const now = this.storage.getItem(KEY); if (now === this.seen || now === null) return false; this.reload(); return true; }
  // The activity log. Written only here, by the rules below, when something really happened.
  // by: "buyer", the lead's id or a partner's id.
  note(event, by, result) {
    this.s.log.push({ at: this.now(), event, by, version: this.s.offer?.version ?? null, result: String(result).slice(0, 200), ...(this.s.offer ? { state: { offer: this.s.offer.version, total: this.s.offer.total, missing: this.s.offer.missing, approved: this.s.approved === this.s.offer.version } } : {}) });
    if (this.s.log.length > LOG_KEEPS) this.s.log.splice(0, this.s.log.length - LOG_KEEPS);
  }
  save() { this.seen = JSON.stringify(this.s); this.storage.setItem(KEY, this.seen); }
  // Another tab of this site changed the order: follow it and trust no earlier check.
  reload() { this.load(); this.verified.clear(); this.pending.clear(); if (!this.s) this.startOrder(this.config.example); }

  startOrder(job) {
    if (!isWhole(job.pieces, 1, 5000)) return no("Pieces must be a whole number from 1 to 5,000.");
    if (!isWhole(job.days, this.config.reserveDays + 1, 365)) return no(`We need at least ${this.config.reserveDays + 1} days, because we keep ${this.config.reserveDays} for checks and delivery.`);
    this.verified.clear();
    this.pending.clear();
    this.other = null;
    // The workshops from outside that the buyer found stay. Their quotes were for the old order, so they go, and a hold is given back.
    for (const id of Object.keys(this.s?.outside ?? {})) this.outsideFree(id);
    const oldHolds = this.s ? [...(this.s.oldHolds ?? []), ...this.known.filter(({ id }) => HOLD_MAY_EXIST.includes(this.s.holds[id]?.status)).map(({ id }) => ({ workshop: id, orderRef: this.s.orderRef, pieces: this.s.holds[id].pieces ?? null, at: this.s.holds[id].at }))].slice(-12) : [];
    const found = Object.fromEntries(Object.entries(this.s?.outside ?? {}).map(([id, { quote, proposal, answer, asked, problem, other, ...card }]) => [id, { ...card, stage: "found", questions: 0, used: false }]));
    this.s = { ...(Object.keys(found).length ? { outside: found, outsideSeen: this.s.outsideSeen, outsideFree: this.s.outsideFree } : {}), ...(oldHolds.length ? { oldHolds } : {}), format: 3, orderRef: this.id(), job: { garment: GARMENT, pieces: job.pieces, days: job.days, sewingDays: job.days - this.config.reserveDays, specVersion: this.config.specVersion },
      partners: Object.fromEntries(this.known.map((partner) => [partner.id, { answer: "not_asked" }])), holds: {}, offer: null, versions: 0, approved: null, log: [] };
    this.note("order", "buyer", `${job.pieces} uniforms in ${job.days} days`);
    this.makeOffer((offers) => planOrder(job.pieces, offers));
    return { ok: true };
  }

  // Our partners, and the outside workshops that the buyer took into this offer. An outside workshop is never
  // one of our partners: it speaks the open contract (outside-rules.js), and nothing else.
  get partners() { return [...this.known, ...Object.values(this.s?.outside ?? {}).filter((item) => item.used).map(({ id, name, origin, canHold }) => ({ id, name, short: name, origin, outside: true, canHold: Boolean(canHold) }))]; }
  partner(id) { return this.partners.find((item) => item.id === id); }
  askTerms() { const { garment, pieces, sewingDays, specVersion } = this.s.job; return { garment, pieces, sewingDays, specVersion }; }

  // ---- quotes: only from a partner's own code, never from chat text ----
  // ticket: which order was open when the request left.
  ticket() { return this.s.orderRef; }
  acceptQuote(answer) {
    const before = this.s.offer?.version;
    const outcome = this.readQuote(answer);
    const partner = this.partners.find((item) => item.origin === answer.origin);
    if (partner && !outcome.ok && !["wrong_order", "no_answer", "kept"].includes(outcome.code)) { this.note("quote_not_used", partner.id, outcome.reason); this.save(); }
    if (outcome.ok && before === this.s.offer.version && this.s.partners[partner.id].answer === "offered") { this.note("quote", partner.id, "The same quote again. Nothing changed"); this.save(); }
    return outcome;
  }
  readQuote({ origin, name, args, status, result, ticket }) {
    const partner = this.partners.find((item) => item.origin === origin);
    if (!partner || name !== "get_quote") return no("Not a quote from a listed partner.", "wrong_origin");
    if (partner.outside) return no("An outside workshop has no place in our agents' network.", "wrong_origin");
    if (ticket !== this.s.orderRef) return no("The order changed while the partner was answering.", "wrong_order");
    if (status !== "succeeded") return this.partnerSilent(partner.id);
    if (!sameTerms(args, this.askTerms(), ["garment", "pieces", "sewingDays", "specVersion"])) return no("The partner was asked about a different order.", "wrong_terms");
    if (result?.workshop !== partner.id) return no("The answer names another workshop.", "wrong_workshop");
    const entry = this.s.partners[partner.id];
    if (entry.answer === "left") return no("This workshop has left the order.", "left");
    if (entry.answer === "changed" || entry.answer === "left_out" || entry.change) return no("Its owner's last word for this order counts.", "kept");
    if (result.ok === false) {
      if (entry.answer === "offered") return no("Kept the earlier quote.", "kept");
      const reason = this.reasonFrom(partner.id, result.reason);
      this.s.partners[partner.id] = { answer: "refused", reason };
      this.note("quote_refused", partner.id, reason);
      this.save();
      return { ok: true };
    }
    if (!fits(result, this.askTerms())) return no("The quote does not fit the order.", "bad_quote");
    const { canMake, minimumPieces, pricePerPiece } = result;
    const same = entry.answer === "offered" && entry.canMake === canMake && entry.minimumPieces === minimumPieces && entry.pricePerPiece === pricePerPiece;
    this.s.partners[partner.id] = { answer: "offered", canMake, minimumPieces, pricePerPiece, at: this.now() };
    if (same) this.save();
    else this.note("quote", partner.id, `Can make ${canMake}, from ${minimumPieces}, at EGP ${pricePerPiece} each`);
    if (!same) this.makeOffer((offers) => planOrder(this.s.job.pieces, offers));
    return { ok: true };
  }
  // ---- one other plan ----
  // The buyer lets us ask the partners about other days or pieces. It is a question and no change:
  // the answers are kept apart from the order, and at most two plans are asked for each order.
  openOther({ pieces, days, only = null }) {
    const { job } = this.s;
    if (pieces === job.pieces && days === job.days) return no("That is the order on this page.", "same_order");
    if (!isWhole(pieces, 1, 5000) || !isWhole(days, this.config.reserveDays + 1, 365)) return no(`We need 1 to 5,000 pieces and at least ${this.config.reserveDays + 1} days.`, "bad_plan");
    if ((this.s.otherPlans ?? 0) >= MOST_OTHER_PLANS) return no(`We already asked the partners about ${MOST_OTHER_PLANS} other plans for this order. Choose one, and change the order to it.`, "enough");
    this.other = { orderRef: this.s.orderRef, job: { pieces, days }, terms: { ...this.askTerms(), pieces, sewingDays: days - this.config.reserveDays }, only, answers: {} };
    return { ok: true, terms: this.other.terms };
  }
  otherAllowed(id, allowed) {
    if (!this.other) return;
    if (!Object.keys(this.other.answers).length) this.s.otherPlans = (this.s.otherPlans ?? 0) + 1;
    this.other.answers[id] = { answer: allowed ? "no_answer" : "declined" };
    this.note(allowed ? "contact_allowed" : "contact_declined", "buyer", `${this.partner(id).name}, about ${this.other.job.pieces} uniforms in ${this.other.job.days} days`);
    this.save();
  }
  acceptOther({ origin, name, args, status, result }) {
    const partner = this.partners.find((item) => item.origin === origin), other = this.other;
    if (!other || other.orderRef !== this.s.orderRef) return no("No other plan is open.", "wrong_order");
    if (!partner || name !== "get_quote" || !other.answers[partner.id] || other.answers[partner.id].answer === "declined") return no("Not a quote from a partner that we asked.", "wrong_origin");
    if (status !== "succeeded" || !sameTerms(args, other.terms, ["garment", "pieces", "sewingDays", "specVersion"]) || result?.workshop !== partner.id) return no("Not an answer about this plan.", "wrong_terms");
    if (result.ok === false) { const reason = this.reasonFrom(partner.id, result.reason); other.answers[partner.id] = { answer: "refused", reason }; this.note("other_plan", partner.id, `Said no: ${reason}`); this.save(); return { ok: true }; }
    const now = this.s.partners[partner.id];
    if (!fits(result, other.terms) || (now.answer === "offered" && now.pricePerPiece !== result.pricePerPiece)) { other.answers[partner.id] = { answer: "not_valid" }; this.note("quote_not_used", partner.id, "Its answer about the other plan does not fit"); this.save(); return no("The answer does not fit the plan, or its own earlier price.", "bad_quote"); }
    const { canMake, minimumPieces, pricePerPiece } = result;
    other.answers[partner.id] = { answer: "offered", canMake, minimumPieces, pricePerPiece };
    this.note("other_plan", partner.id, `Could make ${canMake} of ${other.job.pieces} in ${other.job.days} days. The order did not change`);
    this.save();
    return { ok: true };
  }
  closeOther() { const { other } = this; this.other = null; return other?.orderRef === this.s.orderRef ? other : null; }
  // The buyer's choice on the consent card, and what is left when the chat turn ends.
  consentGiven(id, allowed, how = "") {
    if (SETTLED.includes(this.s.partners[id]?.answer)) return;
    this.s.partners[id] = { answer: allowed ? "asking" : "declined" };
    this.note(allowed ? "contact_allowed" : "contact_declined", "buyer", `${this.partner(id).name}${how && allowed ? `, ${how}` : ""}`);
    this.save();
  }
  // A partner's own words for a no. They are free text from another site, so only a plain reason goes into our record.
  reasonFrom(id, text) { return reasonOf(text, this.partners.filter((partner) => partner.id !== id).map((partner) => partner.name)); }
  turnEnded() { for (const partner of this.partners) if (this.s.partners[partner.id].answer === "asking") this.partnerSilent(partner.id); }
  partnerSilent(id) {
    const entry = this.s.partners[id];
    if (entry && !SETTLED.includes(entry.answer)) { this.s.partners[id] = { answer: "no_answer" }; this.note("no_answer", id, "No quote. We plan without them"); this.save(); }
    return no("No answer.", "no_answer");
  }

  offers() {
    const own = this.ownQuote(this.askTerms());
    const list = own.ok ? [{ workshop: this.lead.id, canMake: own.canMake, minimumPieces: own.minimumPieces, pricePerPiece: own.pricePerPiece }] : [];
    for (const partner of this.partners) {
      const entry = this.s.partners[partner.id];
      if (entry.answer === "offered") list.push({ workshop: partner.id, canMake: entry.canMake, minimumPieces: entry.minimumPieces, pricePerPiece: entry.pricePerPiece, fee: this.config.feeRate });
    }
    return list;
  }

  // ---- a workshop from outside ----
  // Its quote was checked by outside-rules.js. It stands beside the order, and changes nothing, until the
  // buyer takes it into the offer. It counts only for this order, and only until its own end time.
  outside(id) { return this.s.outside?.[id] ?? null; }
  // entry: { id, origin, name, stage, ... }. Only the page's own code calls this.
  outsideSave(id, changes) { const all = (this.s.outside ??= {}); all[id] = { ...all[id], ...changes, id, used: all[id]?.used ?? false }; this.save(); return all[id]; }
  outsideNote(event, id, result) { this.note(event, id, result); this.save(); }
  outsideGone(id) { if (this.outside(id)?.used) return no("It is in the offer. Take it out first.", "in_offer"); delete this.s.outside?.[id]; this.save(); return { ok: true }; }
  outsideFresh(id) { const quote = this.outside(id)?.quote; return Boolean(quote) && quote.orderRef === this.s.orderRef && quote.expiresAt > this.now(); }
  // A new answer for the same order came while the workshop was in the offer. The same terms: only the end time moves.
  outsideRenew(id) {
    const entry = this.outside(id), { quote } = entry, now = this.s.partners[id];
    if (!quote || entry.stage !== "checked" || ["canMake", "minimumPieces", "pricePerPiece", "deliverOn"].some((name) => quote[name] !== now[name])) { this.outsideUse(id, false); return false; }
    now.expiresAt = quote.expiresAt; this.save(); return true;
  }
  // A hold that this order needs no more: the page tells the workshop to let it go.
  outsideFree(id) {
    const entry = this.outside(id), hold = this.s.holds[id]; if (!entry) return;
    if (hold?.holdId && !["withdrawn", "not_found"].includes(hold.status)) (this.s.outsideFree ??= []).push({ workshop: id, holdId: hold.holdId, orderRef: this.s.outsideRef });
    delete this.s.holds[id]; this.verified.delete(id); this.pending.delete(id);
  }
  // Can the buyer count on its terms now? Its quote still counts, or its own record just showed a hold on these terms.
  outsideGood(id) { const hold = this.s.holds[id]; return this.outsideFresh(id) || (hold?.status === "held" && this.isVerified(id) && sameTerms(hold.terms, this.termsFor(id))); }
  // Its answer about a hold, already checked by outside-rules.js, goes through the same door as a partner's answer.
  acceptOutside(id, request, read) {
    const origin = this.partner(id)?.origin, base = { nonce: request.nonce, orderRef: request.orderRef, workshop: id }, saved = this.s.holds[id];
    // An answer that we cannot use proves nothing in either way: a hold stays "unknown".
    if (!read.ok) { if (this.pending.get(id) === request) { this.pending.delete(id); this.note("not_held", id, read.reason); this.save(); } return read; }
    if (read.status !== "held") return this.acceptAnswer(id, request, origin, request.kind === "hold" ? { ...base, ok: false, code: "not_held", reason: read.reason } : { ...base, ok: true, status: "not_found" });
    return this.acceptAnswer(id, request, origin, { ...base, ok: true, status: "held", hold: { ...this.askTerms(), holdRef: `${id}-${read.holdId}`, holdId: read.holdId, quoteId: read.quoteId, expiresAt: read.expiresAt, offerVersion: request.kind === "hold" ? request.offerVersion : saved?.offerVersion, pieces: read.pieces, pricePerPiece: read.price } });
  }
  // What its quote would do: the same split and the same sums as for the real offer, and nothing is saved.
  outsideEffect(id) {
    const entry = this.outside(id), { quote } = entry ?? {}; if (!quote) return null;
    const others = this.offers().filter((item) => item.workshop !== id), sums = (offers) => this.price(planOrder(this.s.job.pieces, offers)), one = { workshop: id, canMake: quote.canMake, minimumPieces: quote.minimumPieces, pricePerPiece: quote.pricePerPiece, fee: this.config.feeRate };
    return { without: sums(others), with: sums([...others, one]) };
  }
  outsideUse(id, use) {
    const entry = this.outside(id);
    if (!entry) return no("No such workshop.", "unknown");
    if (!use) { if (!entry.used) return no("It is not in the offer.", "not_used"); entry.used = false; this.outsideFree(id); delete this.s.partners[id]; this.note("outside_out", id, "Taken out of the offer"); this.makeOffer((offers) => planOrder(this.s.job.pieces, offers)); return { ok: true }; }
    if (!entry.quote || entry.stage !== "checked") return no("It has no quote that we checked for this order.", "no_quote");
    if (!this.outsideFresh(id)) return no("Its quote has ended. Ask it again.", "expired");
    if (entry.used) return no("It is already in the offer.", "used");
    if (!this.outsideEffect(id).with.shares.some((share) => share.workshop === id)) return no("The best plan does not need it.", "not_needed");
    const { canMake, minimumPieces, pricePerPiece, expiresAt, deliverOn } = entry.quote;
    entry.used = true;
    this.s.partners[id] = { answer: "offered", canMake, minimumPieces, pricePerPiece, at: this.now(), expiresAt, deliverOn };
    this.note("outside_in", id, `Taken into the offer: ${canMake} at most, at EGP ${pricePerPiece} each. Nothing is reserved`);
    this.makeOffer((offers) => planOrder(this.s.job.pieces, offers));
    return { ok: true };
  }

  // Every new offer gets a new number and cancels the last approval.
  makeOffer(split) {
    const before = this.s.offer;
    const offers = this.offers();
    const plan = split(offers);
    const { fee } = this.price(plan);
    this.s.versions += 1;
    this.s.offer = { version: this.s.versions, shares: plan.shares, missing: this.s.job.pieces - plan.pieces, sewing: plan.sewing, fee, logistics: this.config.logistics, total: plan.sewing + fee + this.config.logistics,
      unallocated: offers.filter((offer) => offer.workshop !== this.lead.id).reduce((sum, offer) => sum + offer.canMake - (plan.shares.find((item) => item.workshop === offer.workshop)?.pieces ?? 0), 0), at: this.now(), replaces: this.s.approved ? { version: before.version, total: before.total, fee: before.fee, sewing: before.sewing, shares: before.shares } : before?.replaces ?? null };
    const ended = this.s.approved;
    this.s.approved = null;
    if (this.s.versions > 1) this.note("offer", this.lead.id, this.s.offer.missing ? `${this.s.offer.missing} pieces have no workshop` : `Total EGP ${this.s.offer.total.toLocaleString("en-US")}`);
    if (ended) this.note("approval_ended", this.lead.id, `The approval of offer ${ended} ended, with every earlier check`);
    for (const { id, outside } of this.partners) if (outside && !this.shareOf(id)) this.outsideFree(id);
    // An earlier hold can serve this offer only on exactly the same terms.
    for (const partner of this.partners) {
      const hold = this.s.holds[partner.id];
      if (hold?.status === "held" && this.shareOf(partner.id) && !sameTerms(hold.terms, this.termsFor(partner.id))) hold.status = "different";
    }
    this.save();
  }

  // The sums of one split: our fee on the others' work, and the fixed costs.
  price(plan) {
    const partnersWork = plan.shares.filter((item) => item.workshop !== this.lead.id).reduce((sum, item) => sum + item.pieces * item.pricePerPiece, 0), fee = Math.round(partnersWork * this.config.feeRate);
    return { shares: plan.shares, missing: this.s.job.pieces - plan.pieces, fee, total: plan.sewing + fee + this.config.logistics };
  }

  // ---- approval ----
  checkApproval(version) {
    const { offer } = this.s;
    if (version !== offer.version) return no("The offer has changed. Look at the new one first.", "old_offer");
    if (this.s.approved === offer.version) return no("This offer is already approved.", "already");
    if (offer.missing) return no(`${offer.missing} pieces still have no workshop.`, "incomplete");
    const ended = this.partners.find((partner) => partner.outside && this.shareOf(partner.id) && !this.outsideGood(partner.id));
    if (ended) return no(`The quote of ${ended.name} has ended. Ask it again, or take it out of the offer.`, "outside_expired");
    if (this.now() - offer.at > OFFER_LASTS) return no("This offer is more than a day old. Start a new order to get fresh quotes.", "expired");
    return { ok: true };
  }
  approve(version) {
    if (this.behind()) return no("This order changed in another tab. Look at it first.", "old_offer");
    const check = this.checkApproval(version);
    if (check.ok) { this.s.approved = version; this.note("approved", "buyer", `Total EGP ${this.s.offer.total.toLocaleString("en-US")}. Nothing held by this`); this.save(); }
    return check;
  }

  // ---- holds ----
  shareOf(id) { return this.s.offer.shares.find((item) => item.workshop === id && id !== this.lead.id); }
  termsFor(id) { return { ...this.askTerms(), pieces: this.shareOf(id)?.pieces, pricePerPiece: this.shareOf(id)?.pricePerPiece }; }

  // One request at a time for each partner. The nonce ties one answer to one request.
  // orderRef: only to give back a hold of an earlier order.
  beginRequest(id, kind, orderRef = null) {
    if (kind === "hold" && this.behind()) return no("This order changed in another tab. Look at it first.", "old_offer");
    if (this.pending.has(id)) return no("Already waiting for this workshop.", "busy");
    if (!this.partner(id)) return no("Not a partner.", "wrong_origin");
    if (this.partner(id).outside && !this.partner(id).canHold) return no("This outside workshop holds nothing through its agent.", "no_holds");
    if (kind === "release") {
      const old = orderRef && orderRef !== this.s.orderRef ? this.s.oldHolds?.find((item) => item.workshop === id && item.orderRef === orderRef) : null;
      if (this.partner(id).outside || !(old || (HOLD_MAY_EXIST.includes(this.s.holds[id]?.status) && !this.shareOf(id)))) return no("There is no hold to give back.", "no_hold");
      const request = { kind, nonce: this.id(), orderRef: old?.orderRef ?? this.s.orderRef, old: Boolean(old) };
      this.pending.set(id, request);
      return { ok: true, request, args: { nonce: request.nonce, orderRef: request.orderRef } };
    }
    if (this.partner(id).outside && !["hold", "check"].includes(kind)) return no("Only its own people can do this.", "no_holds");
    if (kind === "hold") {
      if (!this.shareOf(id)) return no("This workshop has no share in the offer.", "no_share");
      if (this.s.approved !== this.s.offer.version) return no("Approve the offer first.", "not_approved");
      if (this.partner(id).outside && !this.outsideFresh(id)) return no(`The quote of ${this.partner(id).name} has ended. Ask it again, and then ask it to hold.`, "outside_expired");
    }
    // Asking again ends the last check, so a failed check can never leave "held" behind.
    this.verified.delete(id);
    const request = { kind, nonce: this.id(), orderRef: this.s.orderRef, offerVersion: this.s.offer.version };
    this.pending.set(id, request);
    // Saved before the window opens: if we never hear back, the page says "unknown".
    if (kind === "hold") { this.s.holds[id] = { ...this.s.holds[id], status: "unknown", at: this.now() }; this.save(); }
    return { ok: true, request, args: kind === "hold" ? { nonce: request.nonce, orderRef: request.orderRef, offerVersion: request.offerVersion, ...this.termsFor(id) } : { nonce: request.nonce, orderRef: request.orderRef } };
  }
  // The window never opened, so nothing can have happened at the partner.
  blocked(id, request, reason) {
    if (this.pending.get(id) !== request) return;
    this.pending.delete(id);
    if (request.kind === "hold") this.s.holds[id] = { status: "not_held", reason, at: this.now() };
    this.note("not_held", id, "The browser blocked the window. Nothing was asked");
    this.save();
  }
  abandon(id, request) {
    if (this.pending.get(id) !== request) return;
    this.pending.delete(id);
    if (request.orderRef === this.s.orderRef || request.old) { this.note("no_reply", id, `No answer to our ${request.kind === "hold" ? "hold request. The result is unknown" : request.kind === "release" ? "request to give pieces back. The hold may still be there" : "check"}`); this.save(); }
  }

  // A partner's answer counts only for the request it belongs to, on the terms we hold now.
  acceptAnswer(id, request, origin, answer) {
    const mine = this.pending.get(id) === request;
    const outcome = this.readAnswer(id, request, origin, answer);
    // Leaving is noted where it is handled. An answer we were not waiting for changes nothing.
    if (outcome.left || outcome.changed || outcome.released || !mine) return outcome;
    if (outcome.ok) this.note(request.kind === "hold" ? "hold_answer" : "hold_checked", id, request.kind === "hold" ? `Says it holds ${outcome.hold.pieces}. Not checked yet` : `Its own record holds ${outcome.hold.pieces}, made for offer ${outcome.hold.offerVersion}`);
    else this.note("not_held", id, outcome.reason);
    this.save();
    return outcome;
  }
  readAnswer(id, request, origin, answer) {
    if (origin !== this.partner(id)?.origin) return no("The answer came from another site.", "wrong_origin");
    if (this.pending.get(id) !== request) return no("This answer was already used, or belongs to an earlier request.", "duplicate");
    if (answer?.nonce !== request.nonce) return no("The answer does not match the request.", "wrong_nonce");
    if (request.kind === "release") return this.readRelease(id, request, answer);
    if (answer.orderRef !== request.orderRef || request.orderRef !== this.s.orderRef) return no("The answer is for another order.", "wrong_order");
    if (answer.workshop !== id) return no("The answer names another workshop.", "wrong_workshop");
    if (request.kind === "hold" && request.offerVersion !== this.s.offer.version) return no("The offer changed while the window was open.", "old_offer");
    this.pending.delete(id);
    this.verified.delete(id);
    const hold = answer.hold;
    if (answer.ok !== true) {
      if (request.kind === "hold") { this.s.holds[id] = { status: "not_held", reason: this.reasonFrom(id, answer.reason ?? "Not held"), code: String(answer.code ?? "").slice(0, 40), at: this.now() }; this.save(); }
      return no(this.reasonFrom(id, answer.reason ?? "Not held"), String(answer.code ?? "refused").slice(0, 40));
    }
    if (answer.status === "withdrawn") return this.partnerLeft(id);
    if (answer.status === "changed") return this.partnerChanged(id, answer.change);
    if (answer.status === "released") { this.s.holds[id] = { status: "not_found", at: this.now() }; this.save(); return no("The workshop gave these pieces back. Ask it to hold them again.", "not_found"); }
    if (answer.status === "not_found") { this.s.holds[id] = { status: "not_found", at: this.now() }; this.save(); return no("The workshop has no hold for this order.", "not_found"); }
    if (answer.status !== "held" || typeof hold?.holdRef !== "string" || !hold.holdRef.startsWith(`${id}-`)) return no("The answer does not show a stored hold.", "no_proof");
    // A hold keeps the offer version it was made for. A new one must be for this offer; an
    // earlier one may serve this offer if its terms match, but never one from the future or
    // with a changed history.
    const current = this.s.offer.version;
    const saved = this.s.holds[id];
    if (!isWhole(hold.offerVersion, 1, current)) return no("The hold's offer version is not valid.", "bad_version");
    if (request.kind === "hold" && answer.repeated !== true && hold.offerVersion !== current) return no("The hold is for an older offer.", "old_offer");
    if (saved?.holdRef === hold.holdRef && saved.offerVersion !== hold.offerVersion) return no("The hold's original offer version has changed.", "bad_version");
    if (!sameTerms(hold, this.termsFor(id))) { this.s.holds[id] = this.saveHold("different", hold, request.kind); this.save(); return no("The workshop's hold differs from this offer.", "different_terms"); }
    this.s.holds[id] = this.saveHold("held", hold, request.kind);
    // A hold answer alone is not proof. Only a separate read of the partner's store is.
    if (request.kind !== "hold") this.verified.set(id, { at: this.now(), offerVersion: current });
    this.save();
    return { ok: true, hold };
  }
  // checkedAt only tells the visitor when we last read the partner's record. It proves nothing.
  saveHold(status, hold, kind) {
    const { holdRef, offerVersion, garment, pieces, sewingDays, specVersion, pricePerPiece } = hold;
    return { status, holdRef, offerVersion, pieces, terms: { garment, pieces, sewingDays, specVersion, pricePerPiece }, ...(hold.holdId ? { holdId: hold.holdId, quoteId: hold.quoteId } : {}), ...(Number.isInteger(hold.expiresAt) && hold.expiresAt > this.now() ? { expiresAt: hold.expiresAt } : {}), at: this.now(), checkedAt: kind === "hold" ? null : this.now() };
  }
  readRelease(id, request, answer) {
    if (answer.orderRef !== request.orderRef) return no("The answer is for another order.", "wrong_order");
    if (answer.workshop !== id) return no("The answer names another workshop.", "wrong_workshop");
    this.pending.delete(id);
    if (answer.ok !== true || answer.status === "held") return no(answer.status === "held" ? "You kept the hold." : this.reasonFrom(id, answer.reason ?? "Nothing was given back"), answer.status === "held" ? "cancelled" : "refused");
    if (request.old) this.s.oldHolds = (this.s.oldHolds ?? []).filter((item) => !(item.workshop === id && item.orderRef === request.orderRef));
    else delete this.s.holds[id];
    this.note("hold_released", id, answer.status === "released" ? "It gave the pieces back, in its own window" : "Its record shows no hold any more"); this.save();
    return { ok: true, released: true };
  }

  // ---- when something changes before sewing starts ----
  // Each rule here ends the approval and makes a new offer. None of them accepts anything for the buyer.
  partnerLeft(id) {
    this.s.partners[id] = { answer: "left" };
    this.s.holds[id] = { status: "withdrawn", at: this.now() };
    this.note("left", id, "Withdrew in its own window (demo owner)");
    this.without(id);
    return { ok: true, left: true };
  }
  // The others keep their pieces where they can, and the gap goes to workshops with room.
  without(id) { const kept = this.s.offer.shares.filter((item) => item.workshop !== id); this.makeOffer((offers) => replaceShares(this.s.job.pieces, offers, kept)); }
  // A partner's owner gave other terms for this order. We plan without it until the buyer takes them.
  partnerChanged(id, terms) {
    const entry = this.s.partners[id], now = terms && { canMake: terms.canMake, minimumPieces: terms.minimumPieces, pricePerPiece: terms.pricePerPiece, sewingDays: terms.sewingDays };
    if (!now || !isWhole(now.canMake, 1, 100000) || !isWhole(now.minimumPieces, 1, now.canMake) || !isWhole(now.pricePerPiece, 1, 100000) || !isWhole(now.sewingDays, 1, 365)) { this.s.holds[id] = { status: "not_found", at: this.now() }; this.save(); return no("It changed its terms, and we cannot read the new ones. Ask it again, or plan without it.", "bad_change"); }
    now.canMake = Math.min(now.canMake, this.s.job.pieces);
    const was = entry.change?.now ?? { canMake: entry.canMake, minimumPieces: entry.minimumPieces, pricePerPiece: entry.pricePerPiece, sewingDays: this.s.job.sewingDays };
    if (sameTerms(was, now, Object.keys(now))) { this.s.holds[id] = { status: "not_found", at: this.now() }; this.save(); return no("The workshop has no hold for this order now.", "not_found"); }
    const change = { was, now, share: this.shareOf(id)?.pieces ?? entry.change?.share ?? 0, base: this.s.offer.shares.map((share) => ({ ...share })), at: this.now() };
    this.s.partners[id] = { answer: "changed", change };
    this.s.holds[id] = { status: "changed", at: this.now() };
    this.note("changed", id, `Its owner's new terms: ${changeWords(was, now)}. Not taken into the offer`);
    this.without(id);
    return { ok: true, changed: true };
  }
  // The buyer's decisions. They only make another offer, which still needs an approval and new holds.
  takeChange(id) {
    const entry = this.s.partners[id], { change } = entry ?? {};
    if (entry?.answer !== "changed") return no("This workshop has no new terms to take.", "no_change");
    const { canMake, minimumPieces, pricePerPiece, sewingDays } = change.now;
    if (sewingDays > this.s.job.sewingDays) return no(`${this.partner(id).name} needs ${sewingDays} sewing days, and this order has ${this.s.job.sewingDays}.`, "too_late");
    this.s.partners[id] = { answer: "offered", canMake, minimumPieces, pricePerPiece, at: this.now(), change };
    this.note("change_taken", "buyer", `${this.partner(id).name}: ${canMake} at most, at EGP ${pricePerPiece} each. Still to approve`);
    // Everybody keeps the pieces from before the change, as far as the new terms allow.
    this.makeOffer((offers) => replaceShares(this.s.job.pieces, offers, standing(change.base, offers)));
    return { ok: true };
  }
  goWithout(id) {
    const entry = this.s.partners[id], partner = this.partner(id);
    if (partner?.outside) return this.outsideUse(id, false);
    if (entry?.answer !== "offered") return no("This workshop is not in the plan.", "not_used");
    if (entry.change) this.s.partners[id] = { answer: "changed", change: entry.change };
    else { const { answer, ...quote } = entry; this.s.partners[id] = { answer: "left_out", quote }; }
    this.verified.delete(id); this.pending.delete(id);
    this.note("without", "buyer", `${partner.name}: you plan without it`);
    this.without(id);
    return { ok: true };
  }
  bringBack(id) {
    const entry = this.s.partners[id]; if (entry?.answer !== "left_out") return no("This workshop is not left out.", "not_left_out");
    this.s.partners[id] = { answer: "offered", ...entry.quote };
    this.note("brought_back", "buyer", `${this.partner(id).name}: its quote counts again`);
    this.makeOffer((offers) => planOrder(this.s.job.pieces, offers));
    return { ok: true };
  }
  lowestSplit() { this.note("lowest_split", "buyer", "The lowest total for these quotes"); this.makeOffer((offers) => planOrder(this.s.job.pieces, offers)); return { ok: true }; }
  // One plan from recovery.js: the same steps that made its preview. Nothing is done on an offer that the buyer did not see.
  choosePlan(steps, version) {
    if (version !== this.s.offer.version) return no("The offer changed meanwhile. Look at your choices again.", "old_offer");
    for (const [step, id] of steps) { const done = { takeChange: () => this.takeChange(id), goWithout: () => this.goWithout(id), bringBack: () => this.bringBack(id), takeIn: () => this.outsideUse(id, true), lowestSplit: () => this.lowestSplit() }[step]?.() ?? no("No such step.", "unknown"); if (!done.ok) return done; }
    return { ok: true };
  }
  // The same order on paper, for a preview. What happens to the copy never reaches this order.
  copy() { const shelf = new Map([[KEY, JSON.stringify(this.s)]]); return new LeadOrder({ lead: this.lead, partners: this.known, config: this.config, ownQuote: this.ownQuote, now: this.now, id: this.id, storage: { getItem: (key) => shelf.get(key) ?? null, setItem: (key, value) => shelf.set(key, value) } }); }

  // A workshop says itself when its hold ends. After that moment it counts for nothing.
  holdOver(id) { const ends = this.s.holds[id]?.expiresAt; return Boolean(ends) && ends <= this.now(); }
  isVerified(id) {
    const last = this.verified.get(id);
    return Boolean(last) && last.offerVersion === this.s.offer.version && this.now() - last.at < FRESH_FOR && !this.holdOver(id);
  }
  allHeld() {
    const { offer, approved } = this.s;
    const needed = offer.shares.filter((item) => item.workshop !== this.lead.id);
    return !offer.missing && approved === offer.version && needed.length > 0 && needed.every((item) => this.isVerified(item.workshop) && this.s.holds[item.workshop]?.status === "held" && this.s.holds[item.workshop].pieces === item.pieces);
  }
  view() {
    const { job, offer, approved, orderRef } = this.s;
    const own = this.offers().find((item) => item.workshop === this.lead.id);
    const day = 24 * 60 * 60 * 1000;
    return { orderRef, oldHolds: (this.s.oldHolds ?? []).filter((item) => this.now() - item.at < day).map((item) => ({ ...item, name: this.partner(item.workshop)?.name ?? "A workshop", waiting: this.pending.has(item.workshop) })), job, offer, ...(offer?.at && this.now() - offer.at > OFFER_LASTS ? { expired: true } : {}), approved: approved === offer.version, allHeld: this.allHeld(), leadCanMake: own?.canMake ?? 0, leadPrice: own?.pricePerPiece ?? null, perUniform: Math.round((offer.total / job.pieces) * 100) / 100,
      partners: this.partners.map((partner) => ({ id: partner.id, name: partner.name, page: `${partner.origin}/`, ...(partner.outside ? { outside: true, canHold: partner.canHold, fresh: this.outsideFresh(partner.id) } : {}), ...this.s.partners[partner.id], share: this.shareOf(partner.id)?.pieces ?? 0,
        hold: this.s.holds[partner.id] ? { ...this.s.holds[partner.id], ...(this.s.holds[partner.id].status === "held" && this.holdOver(partner.id) ? { status: "ended" } : {}), verified: this.isVerified(partner.id), earlier: this.s.holds[partner.id].offerVersion < offer.version } : null, waiting: this.pending.has(partner.id) })) };
  }
}
