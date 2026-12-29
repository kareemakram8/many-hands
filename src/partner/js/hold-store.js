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
      const old = list.findLast((hold) => hold.caller === caller && hold.orderRef === request.orderRef);
      if (old?.status === "withdrawn") return { value: refuse("left_order", `${DATA.name} has left this order.`) };
      if (old && sameTerms(old, request)) return { value: { ok: true, repeated: true, hold: { ...old } } };
      // Other terms may replace a hold only when they come from a newer offer.
      if (old && request.offerVersion <= old.offerVersion) return { value: refuse("old_offer", `${DATA.name} already holds ${old.pieces} pieces for a newer offer.`) };
      const offer = quote({ ...request, garment: request.garment ?? GARMENT });
      if (!offer.ok) return { value: refuse("not_offered", offer.reason) };
      if (offer.pricePerPiece !== request.pricePerPiece) return { value: refuse("price_changed", "Our price is different from the one in this offer.") };
      if (request.pieces > offer.canMake) return { value: refuse("too_many", `We can make only ${offer.canMake} pieces in that time.`) };
      const held = list.filter((hold) => hold.status === "held" && hold !== old).reduce((sum, hold) => sum + hold.pieces, 0);
      const left = Math.max(0, capacity(request.sewingDays) - held);
      if (request.pieces > left) return { value: refuse("no_capacity", `Only ${left} pieces are free. Other demo orders in this browser hold ${held}.`, { left }) };
      const { orderRef, offerVersion, garment, pieces, sewingDays, specVersion, pricePerPiece } = request;
      // New terms are a new hold. The old record stays, marked as replaced.
      if (old) old.status = "replaced";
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

  clear() {
    return this.exclusive((list) => { list.length = 0; return { save: true, value: true }; });
  }
}
export const validOrderRef = (value) => typeof value === "string" && /^[0-9a-f-]{36}$/.test(value);
export const validVersion = (value) => isWhole(value, 1, 1000000);
