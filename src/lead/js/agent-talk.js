// Follows what the agents really do, for the board "Our agent asks theirs". It only listens: to
// the permission cards, to the kit's own record of each call, and to the quotes. Nothing here is
// guessed, and nothing here changes the order. Kept for the open order, in this browser.
import { changeWords } from "./journey.js";
import { sortWords, tidy } from "./partner-words.js";
const KEY = "many-hands-talk-v1";
const isCount = (value) => (Number.isInteger(value) && value > 0 && value < 1e6 ? value : null);

export class AgentTalk {
  constructor({ order, onChange = () => {}, storage = localStorage, now = Date.now }) {
    Object.assign(this, { order, onChange, storage, now });
    try { this.s = JSON.parse(storage.getItem(KEY)); } catch { this.s = null; }
    if (this.s?.format !== 1) this.s = null;
    this.lane("");
    // A call that was open when the page closed has no answer.
    for (const lane of Object.values(this.s.lanes)) if (lane.stage && lane.stage !== "done") lane.stage = "stopped";
  }
  // Another order starts an empty board.
  lane(id) {
    const ref = this.order.s.orderRef;
    if (this.s?.orderRef !== ref) this.s = { format: 1, orderRef: ref, lanes: {} };
    return id ? (this.s.lanes[id] ??= {}) : null;
  }
  set(id, changes) { const lane = Object.assign(this.lane(id), changes); if (changes.stage) (lane.times ??= {})[changes.stage] ??= this.now(); try { this.storage.setItem(KEY, JSON.stringify(this.s)); } catch { /* full or closed: the board still works now */ } this.onChange(); }
  idOf(host) { return this.order.partners.find((partner) => new URL(partner.origin).host === host)?.id; }

  // The permission card holds the exact words of the question.
  asks(id, question) { this.s.lanes[id] = {}; this.set(id, { question: String(question ?? "").replace(/\buniform_set\b/g, "uniform sets").slice(0, 200), stage: "permission", started: null }); }
  decided(id, allowed) { this.set(id, allowed ? { stage: "contact", started: this.now() } : { stage: "done" }); }
  // The partner's own code answered. Its limits are shown only as numbers.
  quoted(id, result, args, used) {
    const quote = { ok: result?.ok === true && used, asked: args.pieces, days: args.sewingDays, askedFor: args.pieces, sewingDays: args.sewingDays };
    for (const name of ["canMake", "pricePerPiece", "minimumPieces", "piecesPerDay", "mostAtOnce"]) quote[name] = isCount(result?.[name]);
    // What it could do with more days. Only at the price of its own quote, and within its own limits.
    const offer = result?.counteroffer, fair = used && offer && isCount(offer.pieces) && isCount(offer.sewingDays) && offer.sewingDays <= 365 && offer.pricePerPiece === (result.pricePerPiece ?? offer.pricePerPiece) && offer.sewingDays >= args.sewingDays && offer.pieces > (quote.canMake ?? 0) && offer.pieces <= (quote.mostAtOnce ?? 0) && offer.pieces <= (quote.piecesPerDay ?? 0) * offer.sewingDays;
    if (fair) quote.counter = { pieces: offer.pieces, sewingDays: offer.sewingDays };
    this.set(id, { quote, refused: result?.ok === false && used, stage: "answer" });
  }
  // The kit reports every step of every agent. We keep the steps between two workshops.
  listen(trace) {
    trace?.addEventListener("event", ({ detail: event }) => {
      if (this.order.other) return; // a question about another plan is not a step of this order
      if (event.kind === "remote_fetch" || event.kind === "remote_call") {
        const id = this.idOf(event.peerOrigin);
        if (!id || !this.s.lanes[id] || this.s.orderRef !== this.order.s.orderRef) return;
        if (event.kind === "remote_fetch" && event.phase === "start") this.set(id, { stage: "contact" });
        if (event.kind === "remote_call" && event.phase === "start") this.set(id, { stage: "reads" });
        if (event.phase === "end" && event.status === "error") this.set(id, { stage: "done", failed: true });
        if (event.kind === "remote_call" && event.phase === "end" && event.status !== "error") this.heard(id, event.responsePreview ?? "");
      } else if (event.kind === "tool" && event.phase === "start" && event.tool === "website_get_quote") {
        const id = this.idOf(event.origin);
        if (id && this.s.lanes[id]) this.set(id, { stage: "rules" });
      }
    });
  }
  heard(id, text) {
    const lane = this.lane(id), whole = text.length >= 300 ? text.replace(/[^.!?\n]*$/, "") : text, words = tidy(whole);
    const { problem, backed, own, left } = lane.quote ? sortWords(words, lane.quote) : { problem: "no quote", backed: "", own: "", left: 0 };
    this.set(id, { stage: "done", words: backed, own, left, problem, took: lane.started ? this.now() - lane.started : null });
  }
  // What the partners' own code said about their limits, for the lead agent's explanations.
  limits() { return Object.fromEntries(Object.entries(this.lanes()).filter(([, lane]) => lane.quote).map(([id, lane]) => [id, { ...lane.quote, conflict: Boolean(lane.problem) && !["no words", "no quote"].includes(lane.problem) }])); }
  lanes() { this.lane(""); return this.s.lanes; }
}

const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
const STEPS = { permission: "Waits for your permission", window: "Waits for you: see the question in the chat", contact: "Opening their website's agent", reads: "Their agent reads our question", rules: "Their agent asks its own website's rules", answer: "Their agent writes its answer" };
// One partner's place on the board, in words. Quotes and shares come from the order, not from chat.
export function laneView(partner, lane = {}, view) {
  const { answer } = partner, open = answer === "asking" || (lane.stage && !["done", "stopped"].includes(lane.stage) && ["not_asked", "asking", "no_answer", "declined", "refused"].includes(answer));
  const facts = answer === "offered" ? { "Can make": `${partner.canMake} of ${view.job.pieces}`, "For one set": money(partner.pricePerPiece), "Smallest order": `${partner.minimumPieces}` } : null;
  const words = ["offered", "refused", "left", "left_out"].includes(answer) ? lane.words ?? "" : "";
  // What its agent said about itself. Nobody checked it, so the board never mixes it with the quote.
  const own = answer === "offered" || answer === "refused" ? lane.own ?? "" : "", gone = ["left", "left_out"].includes(answer);
  const left = answer === "offered" && lane.left ? ` We left out ${lane.left === 1 ? "one sentence" : `${lane.left} sentences`} of its agent about your order: only its quote and our own records count for that.` : "";
  const checked = answer === "offered" ? (lane.problem && lane.problem !== "no words" ? "Its agent's words did not agree with its own quote, so we show only the quote." : `Our code checked only the numbers, against the quote from its own website.${left}`) : gone && words ? "These words are from before. They no longer count." : "";
  // Only what stands in our own record of this order.
  const record = answer !== "offered" ? "" : partner.hold?.verified ? `Our record: it holds ${partner.hold.pieces} pieces` : "Our record: nothing is held here";
  const [state, label] = open ? ["busy", lane.direct ? "Asking its own website's rules" : STEPS[lane.stage] ?? "Waiting for an answer"]
    : { not_asked: ["idle", "Not asked yet"], offered: ["good", "Answered with a quote"], refused: ["bad", "Refused this order"], declined: ["idle", "You chose not to ask"], no_answer: ["bad", lane.failed ? "Could not be reached" : lane.quote && !lane.refused ? "Answered, but its quote was not valid" : "No usable answer"], left: ["bad", "Left this order"], changed: ["bad", "Changed its terms later"], left_out: ["idle", "Not in your plan"], asking: ["busy", "Waiting for an answer"] }[answer];
  const adds = partner.share ? `${partner.share} pieces in this offer` : answer === "offered" ? (view.offer.missing ? "Adds what it can" : "On standby. Nothing assigned") : ["left", "changed", "left_out"].includes(answer) ? "Nothing in this offer" : ["refused", "no_answer"].includes(answer) ? "We plan without it" : "";
  return { state, label, facts, words, own, checked, record, adds, reason: answer === "refused" ? partner.reason : answer === "no_answer" && !open ? "You can ask again." : "", took: answer === "offered" && lane.took ? `${(lane.took / 1000).toFixed(1)} seconds` : "" };
}

// What really happened with one partner, in order, with the times that this page recorded.
// A step that did not happen is not in the list.
export function trail(partner, lane = {}, view) {
  const times = lane.times ?? {}, steps = [], add = (who, name, at, detail = "") => steps.push({ who, name, at: at ?? null, detail });
  if (!times.permission) return steps;
  add(lane.direct ? "code" : "agent", lane.direct ? "Our code wanted to ask, without AI" : "Our agent wanted to ask", times.permission);
  if (lane.started) add("you", "You allowed it", lane.started); else if (times.done) return add("you", "You said no, so nothing was sent", times.done), steps;
  if (times.reads) add("partner", "The question reached its website's agent", times.reads);
  if (times.answer) add("partner", lane.refused ? "Its own rules refused" : "Its own rules gave a quote", times.answer);
  if (lane.failed) add("code", "The contact failed", times.done);
  else if (times.done && lane.problem !== undefined) add("partner", "Its agent answered in its own words", times.done, lane.problem ? "We do not show them" : lane.left ? "We show only a part" : "");
  if (["offered", "left", "changed", "left_out"].includes(partner.answer)) {
    // After it left, the order no longer keeps its quote. The recorded answer still has the numbers.
    const pieces = (partner.change ? null : partner.canMake) ?? lane.quote?.canMake, price = (partner.change ? null : partner.pricePerPiece) ?? lane.quote?.pricePerPiece;
    add("code", "Our code accepted the quote", times.answer, pieces && price ? `${pieces} pieces at ${money(price)}` : "");
  } else if (partner.answer === "refused") add("code", "Our code left it out of the offer", times.answer);
  else if (partner.answer === "no_answer") add("code", "Our code found no quote that it can use", times.done);
  if (partner.change) add("partner", "Its owner changed its terms", partner.change.at, changeWords(partner.change.was, partner.change.now));
  if (partner.answer === "left") add("partner", "It left the order later");
  else if (partner.answer === "left_out") add("you", "You plan without it");
  else if (partner.answer === "offered" && !view.offer.missing) add("code", partner.share ? `In the offer with ${partner.share} pieces` : "On standby, not in the offer");
  return steps;
}
