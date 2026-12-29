import { Order } from "./js/order.js";
import { WORKSHOPS } from "./js/workshops.js";
import { GARMENTS, money } from "./js/garments.js";

const $ = (selector) => document.querySelector(selector);
const make = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

// The page object. Buttons and the assistant call the same methods.
class BuyerPage {
  constructor() {
    this.order = new Order(WORKSHOPS);
    for (const [id, name] of Object.entries(GARMENTS)) {
      const option = make("option", "", name);
      option.value = id;
      $("#garment").append(option);
    }
    $("#order-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const result = this.setOrder({ garment: $("#garment").value, pieces: Number($("#pieces").value), days: Number($("#days").value) });
      if (!result.ok) $("#order-note").textContent = result.reason;
    });
    $("#approve").addEventListener("click", () => this.askToApprove());
    $("#approve-yes").addEventListener("click", () => {
      $("#approve-dialog").close();
      this.approve({ expectedVersion: this.askedVersion });
    });
    $("#approve-no").addEventListener("click", () => $("#approve-dialog").close());
    this.render();
  }

  getState() { return this.order.state(); }
  setOrder(args) { return this.after(this.order.setJob(args)); }
  recordOffers(args) { return this.after(this.order.recordOffers(args.offers)); }
  markDroppedOut(args) { return this.after(this.order.dropOut(args.workshop, args.reason)); }
  checkApproval(args) { return this.order.checkApproval(args.expectedVersion); }
  approve(args) { return this.after(this.order.approve(args.expectedVersion)); }

  after(result) {
    if (result.ok) this.render();
    return result;
  }

  askToApprove() {
    const check = this.order.checkApproval(this.order.version);
    if (!check.ok) return;
    this.askedVersion = this.order.version;
    $("#approve-text").textContent = `${check.plan.pieces} pieces from ${check.plan.shares.length} workshops for ${money(check.plan.total)}.`;
    $("#approve-dialog").showModal();
  }

  render() {
    const state = this.order.state();
    const { order, plan } = state;
    $("#garment").value = order.garment;
    $("#pieces").value = order.pieces;
    $("#days").value = order.days;
    $("#order-note").textContent = "";
    $("#plan-title").textContent = plan.complete ? `All ${order.pieces} pieces have a workshop`
      : plan.piecesCovered ? `${plan.piecesMissing} pieces still need a workshop`
      : `${order.pieces} pieces, no workshop yet`;
    this.renderTape(order, plan);
    this.renderShops(state);
    $("#total").textContent = plan.piecesCovered ? plan.totalShown : "–";
    $("#average").textContent = plan.averagePerPiece ? `${plan.averagePerPiece} a piece on average` : "Ask the workshops to see a price";
    const change = state.changeSinceLastFullPlan;
    $("#change").hidden = !change;
    if (change) $("#change").textContent = `Order saved. The new plan costs ${money(Math.abs(change.difference))} ${change.difference >= 0 ? "more" : "less"} than before.`;
    $("#approve").disabled = !plan.complete || state.approved;
    $("#approve").textContent = state.approved ? "Plan approved" : "Approve this plan";
    $("#approved-note").hidden = !state.approved;
  }

  renderTape(order, plan) {
    const tape = $("#tape");
    tape.replaceChildren();
    tape.setAttribute("aria-label", `${plan.piecesCovered} of ${order.pieces} pieces covered`);
    for (const share of plan.shares) {
      const part = make("div", "share");
      part.style.width = `${(share.pieces / order.pieces) * 100}%`;
      part.dataset.shop = String(WORKSHOPS.findIndex((shop) => shop.id === share.workshop));
      part.append(make("strong", "", String(share.pieces)), make("span", "", WORKSHOPS.find((shop) => shop.id === share.workshop).short));
      tape.append(part);
    }
    const ruler = $("#ruler");
    ruler.replaceChildren();
    for (let step = 0; step <= 5; step += 1) ruler.append(make("span", "", String(Math.round((order.pieces / 5) * step))));
  }

  renderShops(state) {
    const list = $("#shops");
    list.replaceChildren();
    state.workshops.forEach((shop, index) => {
      const share = state.plan.shares.find((item) => item.workshop === shop.id);
      const row = make("li", shop.droppedOut ? "shop out" : "shop");
      row.dataset.shop = String(index);
      const who = make("div", "who");
      const link = make("a", "", shop.name);
      link.href = shop.page;
      link.target = "_blank";
      link.rel = "noopener";
      who.append(link, make("span", "", shop.droppedOut ? shop.droppedOut
        : shop.offer ? `Can make ${shop.offer.canMake} at ${money(shop.offer.pricePerPiece)}, from ${shop.offer.minimumPieces} pieces`
        : "Not asked yet"));
      const part = make("div", "part");
      part.append(make("strong", "", share ? `${share.pieces} pieces` : shop.offer ? "On standby" : ""), make("span", "", share ? share.costShown : ""));
      row.append(who, part);
      if (shop.offer) {
        const button = make("button", "quiet", "Dropped out");
        button.type = "button";
        button.setAttribute("aria-label", `${shop.name} dropped out`);
        button.addEventListener("click", () => this.markDroppedOut({ workshop: shop.id, reason: "Dropped out of this order" }));
        row.append(button);
      }
      list.append(row);
    });
  }
}

export class App {
  static page = new BuyerPage();
}
