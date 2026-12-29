import { Workshop } from "./js/workshop.js";
import { GARMENTS, money } from "./js/garments.js";

const $ = (selector) => document.querySelector(selector);

// The page object. The form and the assistant call the same methods.
class WorkshopPage {
  constructor() {
    this.reservation = null;
    for (const [id, item] of Object.entries(Workshop.facts().prices)) {
      const row = document.createElement("div");
      const name = document.createElement("dt");
      name.textContent = GARMENTS[id];
      const price = document.createElement("dd");
      price.textContent = item.shown;
      row.append(name, price);
      $("#prices").append(row);
      const option = document.createElement("option");
      option.value = id;
      option.textContent = GARMENTS[id];
      $("#garment").append(option);
    }
    $("#quote-form").addEventListener("submit", (event) => {
      event.preventDefault();
      this.showQuote(this.formInput());
    });
    $("#reserve").addEventListener("click", () => this.askToReserve());
    $("#reserve-yes").addEventListener("click", () => {
      $("#reserve-dialog").close();
      this.reserve(this.formInput());
    });
    $("#reserve-no").addEventListener("click", () => $("#reserve-dialog").close());
  }

  formInput() {
    return {
      garment: $("#garment").value, pieces: Number($("#pieces").value), days: Number($("#days").value),
      organisation: $("#organisation").value,
    };
  }

  say(text, bad = false) {
    $("#answer").textContent = text;
    $("#answer").classList.toggle("bad", bad);
  }

  getState() {
    return { workshop: Workshop.facts(), reservation: this.reservation };
  }

  showQuote(input) {
    const quote = Workshop.quote(input);
    this.say(quote.ok
      ? `We can make ${quote.canMake} of ${quote.askedFor} pieces in ${quote.daysNeeded} days, at ${money(quote.pricePerPiece)} each.`
      : quote.reason, !quote.ok);
  }

  askToReserve() {
    const check = Workshop.checkReservation(this.formInput());
    if (!check.ok) return this.say(check.reason, true);
    $("#reserve-text").textContent = `${check.askedFor} pieces for ${check.organisation}, ${check.totalShown} in total.`;
    $("#reserve-dialog").showModal();
  }

  reserve(input) {
    const check = Workshop.checkReservation(input);
    if (!check.ok) {
      this.say(check.reason, true);
      return check;
    }
    this.reservation = {
      organisation: check.organisation, garment: GARMENTS[check.garment], pieces: check.askedFor,
      days: input.days, total: check.totalShown,
    };
    this.say(`Reserved: ${check.askedFor} pieces for ${check.organisation}, ${check.totalShown}. Demo only, kept until you close this page.`);
    return { ok: true, reservation: { ...this.reservation } };
  }
}

export class App {
  static page = new WorkshopPage();
}
