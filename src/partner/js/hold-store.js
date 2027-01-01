// This workshop's holds, kept by its own code under its own web address.
//
// Each browser has its own copy: this is a demo record, not a reservation that other
// people or devices can see. Only this site's own pages and windows can read it. A hidden
// frame inside another site gets separate storage and sees nothing.
import { GARMENT, sameTerms, isWhole } from "./garments.js";
import { quote, capacity } from "./workshop.js";
import { DATA } from "./workshop-data.js";

const KEY = "many-hands-holds-v1";
const DAY = 24 * 60 * 60 * 1000;
export const MOST_CHANGES = 3; // after that the owner can only stay or leave
const refuse = (code, reason, extra = {}) => ({ ok: false, code, reason, ...extra });

export class HoldStore {
  // locks makes each read-then-write a single step across every tab of this browser.
  constructor({ storage = localStorage, locks = navigator.locks, now = Date.now, id = () => crypto.randomUUID() } = {}) {
    Object.assign(this, { storage, locks, now, id });
  }

  all() {
    let list = [];
    try { list = JSON.parse(this.storage.getItem(KEY) || "[]"); } catch { /* unreadable: treat as empty */ }
    return (Array.isArray(list) ? list : []).filter((hold) => this.now() - hold.createdAt < DAY);
  }

  exclusive(work) {
    return this.locks.request(KEY, async () => {
      const list = this.all();
      const result = work(list);
      if (result.save) this.storage.setItem(KEY, JSON.stringify(list));
      return result.value;
    });
  }

  find(caller, orderRef) {
    return this.all().findLast((hold) => hold.caller === caller && hold.orderRef === orderRef) ?? null;
  }

  // The same terms always give the same hold, unchanged: it keeps its reference and the offer
  // version it was made for. Capacity is checked inside the lock.
  place(caller, request) {
    return this.exclusive((list) => {
      const mine = list.filter((hold) => hold.caller === caller && hold.orderRef === request.orderRef), old = mine.at(-1);
      if (old?.status === "withdrawn") return { value: refuse("left_order", `${DATA.name} has left this order.`) };
      if (old?.status === "held" && sameTerms(old, request)) return { value: { ok: true, repeated: true, hold: { ...old } } };
      // Other terms may replace a hold only when they come from a newer offer.
      if (old && old.status !== "released" && request.offerVersion <= old.offerVersion) return { value: refuse("old_offer", `${DATA.name} already holds ${old.pieces} pieces for a newer offer.`) };
      // For this order the owner's last word counts, and not the usual quote.
      const offer = quote({ ...request, garment: request.garment ?? GARMENT }), change = mine.findLast((hold) => hold.change)?.change;
      if (offer.ok && change) { if (request.sewingDays < change.sewingDays) return { value: refuse("too_soon", `We need ${change.sewingDays} sewing days for this order now.`) }; Object.assign(offer, { canMake: Math.min(offer.canMake, change.canMake), pricePerPiece: change.pricePerPiece }); }
      if (!offer.ok) return { value: refuse("not_offered", offer.reason) };
      if (offer.pricePerPiece !== request.pricePerPiece) return { value: refuse("price_changed", "Our price is different from the one in this offer.") };
      if (request.pieces > offer.canMake) return { value: refuse("too_many", `We can make only ${offer.canMake} pieces${change ? " for this order now" : " in that time"}.`) };
      const held = list.filter((hold) => hold.status === "held" && hold !== old).reduce((sum, hold) => sum + hold.pieces, 0);
      const left = Math.max(0, capacity(request.sewingDays) - held);
      if (request.pieces > left) return { value: refuse("no_capacity", `Only ${left} pieces are free. Other demo orders in this browser hold ${held}.`, { left }) };
      const { orderRef, offerVersion, garment, pieces, sewingDays, specVersion, pricePerPiece } = request;
      // New terms are a new hold. The old record stays, marked as replaced.
      if (old?.status === "held") old.status = "replaced";
      const hold = { holdRef: `${DATA.id}-${this.id()}`, caller, orderRef, offerVersion, garment, pieces, sewingDays, specVersion, pricePerPiece, status: "held", createdAt: this.now() };
      list.push(hold);
      return { save: true, value: { ok: true, repeated: false, hold: { ...hold } } };
    });
  }

  withdraw(holdRef) {
    return this.exclusive((list) => {
      const hold = list.find((item) => item.holdRef === holdRef);
      if (!hold) return { value: null };
      hold.status = "withdrawn";
      return { save: true, value: { ...hold } };
    });
  }

  // ---- the owner changes what this workshop can do for one order. Its own decision, inside its own limits ----
  // what: { pieces } fewer pieces, { price } another price for each, or { days } more sewing days. One at a time.
  limitsFor(hold) {
    const before = this.termsOf(hold);
    return { before, left: MOST_CHANGES - this.all().filter((item) => item.caller === hold.caller && item.orderRef === hold.orderRef && item.change).length,
      pieces: hold.pieces > DATA.minimum ? { min: DATA.minimum, max: hold.pieces - 1, value: Math.max(DATA.minimum, Math.round((hold.pieces * 0.7) / 10) * 10) } : null,
      price: { min: before.pricePerPiece + 1, max: Math.round(DATA.price * 1.25), value: Math.min(before.pricePerPiece + 15, Math.round(DATA.price * 1.25)) },
      days: { min: 1, max: 10, value: 2 } };
  }
  termsOf(hold) { const last = this.all().findLast((item) => item.caller === hold.caller && item.orderRef === hold.orderRef && item.change)?.change; return last ?? { canMake: Math.min(capacity(hold.sewingDays), DATA.freePieces), minimumPieces: DATA.minimum, pricePerPiece: hold.pricePerPiece, sewingDays: hold.sewingDays }; }
  change(holdRef, what) {
    return this.exclusive((list) => {
      const hold = list.find((item) => item.holdRef === holdRef), [kind, value] = Object.entries(what)[0] ?? [], limits = hold && this.limitsFor(hold);
      if (hold?.status !== "held") return { value: refuse("no_hold", "There is no hold to change.") };
      if (limits.left < 1) return { value: refuse("enough", `We changed this order ${MOST_CHANGES} times already. Now we stay, or we leave.`) };
      if (!limits[kind] || !isWhole(value, limits[kind].min, limits[kind].max)) return { value: refuse("bad_number", limits[kind] ? `Give a whole number from ${limits[kind].min} to ${limits[kind].max}.` : "This cannot be changed.") };
      const { before } = limits;
      // The hold ends here: it was for terms that no longer count. The buyer decides about the new ones.
      hold.status = "changed"; hold.change = { ...before, ...(kind === "pieces" ? { canMake: value } : kind === "price" ? { pricePerPiece: value } : { sewingDays: before.sewingDays + value }), at: this.now() };
      return { save: true, value: { ok: true, hold: { ...hold } } };
    });
  }
  // The lead says that an order needs our pieces no more. Only the order's own caller can say that.
  release(caller, orderRef) {
    return this.exclusive((list) => {
      const hold = list.findLast((item) => item.caller === caller && item.orderRef === orderRef);
      if (hold?.status !== "held") return { value: hold ? { ...hold } : null };
      hold.status = "released"; return { save: true, value: { ...hold } };
    });
  }

  clear() {
    return this.exclusive((list) => { list.length = 0; return { save: true, value: true }; });
  }
}
export const validOrderRef = (value) => typeof value === "string" && /^[0-9a-f-]{36}$/.test(value);
export const validVersion = (value) => isWhole(value, 1, 1000000);
