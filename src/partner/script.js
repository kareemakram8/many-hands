import { capacity, facts, quote } from "./js/workshop.js";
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
    const dialog = $("#clear-dialog");
    $("#clear").addEventListener("click", () => dialog.showModal());
    $("#clear-no").addEventListener("click", () => dialog.close());
    $("#clear-yes").addEventListener("click", async () => { dialog.close(); await this.store.clear(); this.showHolds(); $("#holds-title").scrollIntoView({ block: "nearest" }); });
    window.addEventListener("storage", () => this.showHolds());
    setInterval(() => this.showHolds(), 60000);
    this.showHolds();
  }
  getState() { return facts(); }
  showHolds() {
    const holds = this.store.all();
    const time = (at) => new Date(at).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    $("#holds").replaceChildren(...holds.map((hold) => {
      const line = document.createElement("tr");
      line.append(...[hold.pieces, hold.status, hold.orderRef.slice(0, 8), `Offer ${hold.offerVersion}`, time(hold.createdAt), hold.status === "held" ? time(hold.createdAt + 24 * 60 * 60 * 1000) : "No longer counts"].map((text) => Object.assign(document.createElement("td"), { textContent: text })));
      return line;
    }));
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
