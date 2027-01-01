import { capacity, facts, quote } from "./js/workshop.js";
import { DATA } from "./js/workshop-data.js";
import { GARMENT, money } from "./js/garments.js";
import { HoldStore } from "./js/hold-store.js";
import { aboutUs } from "./js/quote-words.js";
import { answersFor } from "./js/about-us.js";
import { setUpFolds, watchAssistant } from "./js/assistant-ui.js";
const $ = (selector) => document.querySelector(selector);
const make = (tag, className, content = "") => Object.assign(document.createElement(tag), { className, textContent: content });
const QUESTIONS = ["How many of 500 uniforms can you sew in 8 days?", "Why can you not make more?", `Could you make ${DATA.freePieces} pieces?`, "Do you hold pieces for an order now?"];

const STATE = { held: "Held", withdrawn: "We left", changed: "Ended: our terms changed", released: "Given back", replaced: "Replaced by a newer hold" };

class WorkshopPage {
  constructor() {
    this.store = new HoldStore();
    this.talk = { question: null, pieces: null, days: null, refused: null, reading: null, before: "" };
    $("#quote-form").addEventListener("submit", (event) => {
      event.preventDefault();
      this.showAnswer(quote({ garment: GARMENT, specVersion: DATA.specVersion, pieces: Number($("#pieces").value), sewingDays: Number($("#days").value) }));
    });
    for (const button of document.querySelectorAll(".tries button")) button.addEventListener("click", () => { $("#pieces").value = button.dataset.pieces; $("#days").value = button.dataset.days; $("#quote-form").requestSubmit(); });
    watchAssistant(QUESTIONS);
    setUpFolds();
    const dialog = $("#clear-dialog");
    $("#clear").addEventListener("click", () => dialog.showModal());
    $("#clear-no").addEventListener("click", () => dialog.close());
    $("#clear-yes").addEventListener("click", async () => { dialog.close(); await this.store.clear(); this.showHolds(); $("#holds-title").scrollIntoView({ block: "nearest" }); });
    window.addEventListener("storage", () => this.showHolds());
    setInterval(() => this.showHolds(), 60000);
    this.showHolds();
    $("#quote-form").requestSubmit(); // an example answer, so the first look is not an empty box
  }
  // answers comes first: our own sentences for the question that the visitor just asked.
  getState() { return { ...(this.talk.question ? { answers: answersFor(this.talk.question, this.store.all(), this.talk, this.talk.picked, this.talk.reading) } : {}), ...facts(), ...aboutUs(this.store.all()) }; }
  // The rules in workshop.js decide. This only shows their answer: all, a part, or no.
  showAnswer(result) {
    const box = $("#answer");
    if (!result.ok) {
      box.dataset.tone = "bad";
      return box.replaceChildren(make("h3", "", "Not this order"), make("p", "answer-line", result.reason), make("p", "quietly", `We take orders from ${DATA.minimum} pieces, and sew ${DATA.perDay} a day.`));
    }
    const all = result.canMake === result.askedFor;
    box.dataset.tone = all ? "good" : "warn";
    const bar = make("div", "answer-bar"), part = make("div", "");
    part.style.width = `${(result.canMake / result.askedFor) * 100}%`;
    bar.append(part);
    bar.setAttribute("aria-hidden", "true");
    const list = make("dl", "facts");
    for (const [name, value] of [["Pieces", String(result.canMake)], ["Price for each", money(result.pricePerPiece)], ["Together", money(result.canMake * result.pricePerPiece)], ["Sewing days", String(result.sewingDays)]]) { const line = make("div", ""); line.append(make("dt", "", name), make("dd", "", value)); list.append(line); }
    box.replaceChildren(make("h3", "", all ? "Yes, all of them" : "Yes, a part of it"), make("p", "answer-line", `We can make ${result.canMake} of ${result.askedFor} pieces, at ${money(result.pricePerPiece)} each.`), bar, list,
      make("p", "quietly", all ? "This is a quote, not a hold. Nothing is set aside." : `${result.canMake === DATA.freePieces ? `${DATA.freePieces} is the most we take at once.` : `That is ${result.sewingDays} sewing days at ${DATA.perDay} a day.`} Another workshop would have to make the other ${result.askedFor - result.canMake}. This is a quote, not a hold.`));
  }
  showHolds() {
    const holds = this.store.all();
    const time = (at) => new Date(at).toLocaleString("en-GB", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    $("#holds").replaceChildren(...holds.map((hold) => {
      const line = document.createElement("tr");
      line.append(...[hold.pieces, STATE[hold.status] ?? hold.status, hold.orderRef.slice(0, 8), `Offer ${hold.offerVersion}`, time(hold.createdAt), hold.status === "held" ? time(hold.createdAt + 24 * 60 * 60 * 1000) : "No longer counts"].map((text, index) => { const cell = make("td", "", text); cell.dataset.label = ["Pieces", "State", "Order", "Made for", "Made at", "Ends"][index]; return cell; }));
      line.dataset.state = hold.status;
      return line;
    }));
    const last = holds.findLast((hold) => hold.status === "held") ?? holds.findLast((hold) => ["withdrawn", "changed"].includes(hold.status));
    $("#hold-now").hidden = !last;
    if (last) {
      const kept = last.status === "held";
      $("#hold-now").dataset.state = last.status;
      $("#hold-words").textContent = kept ? `We hold ${last.pieces} pieces for ${DATA.leadName}'s order.` : last.status === "changed" ? `Our terms for ${DATA.leadName}'s order changed. We hold nothing for it now.` : `We left ${DATA.leadName}'s order. We hold nothing for it.`;
      $("#hold-next").textContent = kept ? `This demo hold ends ${time(last.createdAt + 24 * 60 * 60 * 1000)}. To leave before that, press "Demo: play their owner" beside our name on ${DATA.leadName}'s page. It opens our own window.` : last.status === "changed" ? `Now we can make up to ${last.change.canMake} pieces at ${money(last.change.pricePerPiece)} each, in ${last.change.sewingDays} sewing days. The buyer decides, and then we can hold again.` : `The buyer has to approve a changed offer without us.`;
    }
    $("#no-holds").hidden = holds.length > 0;
    $("#clear").hidden = $("#holds-table").hidden = holds.length === 0;
    const all = capacity(8);
    const held = Math.min(all, holds.filter((hold) => hold.status === "held").reduce((sum, hold) => sum + hold.pieces, 0));
    const part = (kind, pieces, words) => { const box = Object.assign(document.createElement("div"), { className: kind }); box.style.width = `${(pieces / all) * 100}%`; box.append(Object.assign(document.createElement("strong"), { textContent: pieces }), Object.assign(document.createElement("span"), { textContent: words })); return box; };
    $("#capacity").replaceChildren(...(held ? [part("held", held, "held in this browser")] : []), ...(all - held ? [part("free", all - held, "free")] : []));
    $("#capacity").setAttribute("aria-label", `${held} pieces held in this browser, ${all - held} free, of ${all}`);
    $("#capacity-text").textContent = `${DATA.perDay} pieces a day for 8 days gives ${all}. ${held ? `Demo orders in this browser hold ${held}, so ${all - held} are free.` : "Nothing is held in this browser."}`;
  }
}
export class App { static page = new WorkshopPage(); }
