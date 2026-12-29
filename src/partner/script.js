import { facts, quote } from "./js/workshop.js";
import { DATA } from "./js/workshop-data.js";
import { GARMENT, money } from "./js/garments.js";
import { HoldStore } from "./js/hold-store.js";
const $ = (selector) => document.querySelector(selector);

class WorkshopPage {
  constructor() {
    this.store = new HoldStore();
    $("#price").textContent = money(DATA.price);
    $("#quote-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const result = quote({ garment: GARMENT, specVersion: DATA.specVersion, pieces: Number($("#pieces").value), sewingDays: Number($("#days").value) });
      $("#answer").textContent = result.ok ? `We can make ${result.canMake} of ${result.askedFor} pieces, at ${money(result.pricePerPiece)} each.` : result.reason;
    });
    $("#clear").addEventListener("click", async () => { await this.store.clear(); this.showHolds(); });
    window.addEventListener("storage", () => this.showHolds());
    this.showHolds();
  }
  getState() { return facts(); }
  showHolds() {
    const holds = this.store.all();
    $("#holds").replaceChildren(...holds.map((hold) => Object.assign(document.createElement("li"), { textContent: `${hold.pieces} pieces, ${hold.status}, order ${hold.orderRef.slice(0, 8)}` })));
    $("#no-holds").hidden = holds.length > 0;
    $("#clear").hidden = holds.length === 0;
  }
}
export class App { static page = new WorkshopPage(); }
