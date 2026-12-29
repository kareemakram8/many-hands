// The order, the workshops' offers and the plan. No page code here, so tests can use it.
import { planOrder } from "./planner.js";
import { GARMENTS, money, isWhole } from "./garments.js";

const refuse = (reason, field) => ({ ok: false, reason, field });

export class Order {
  constructor(workshops) {
    this.workshops = workshops;
    this.version = 0;
    this.job = { garment: "uniform_set", pieces: 500, days: 10 };
    this.clear();
  }

  clear() {
    this.offers = new Map();
    this.out = new Map();
    this.approved = null;
    this.before = null;
    this.version += 1;
  }

  setJob(job) {
    if (!Object.hasOwn(GARMENTS, job.garment)) return refuse("Choose a garment from the list.", "garment");
    if (!isWhole(job.pieces, 1, 5000)) return refuse("Pieces must be a whole number from 1 to 5,000.", "pieces");
    if (!isWhole(job.days, 1, 365)) return refuse("Days must be a whole number from 1 to 365.", "days");
    this.job = { garment: job.garment, pieces: job.pieces, days: job.days };
    this.clear();
    return this.state();
  }

  recordOffers(offers) {
    // Check every offer before changing anything.
    const seen = new Set();
    for (const offer of offers) {
      const shop = this.workshops.find((item) => item.id === offer.workshop);
      if (!shop) return refuse("That workshop is not in this group.", "workshop");
      if (seen.has(offer.workshop)) return refuse(`${shop.name} is listed twice.`, "workshop");
      seen.add(offer.workshop);
      if (!isWhole(offer.canMake, 1, this.job.pieces)) return refuse(`${shop.name}'s offer must be from 1 to ${this.job.pieces} pieces.`, "canMake");
      if (!isWhole(offer.minimumPieces, 1, offer.canMake)) return refuse(`${shop.name}'s minimum must not be above its offer.`, "minimumPieces");
      if (!(offer.pricePerPiece > 0 && offer.pricePerPiece < 100000)) return refuse(`${shop.name}'s price is not valid.`, "pricePerPiece");
    }
    for (const offer of offers) {
      this.offers.set(offer.workshop, { ...offer });
      this.out.delete(offer.workshop);
    }
    this.approved = null;
    this.version += 1;
    return this.state();
  }

  dropOut(workshop, reason) {
    const shop = this.workshops.find((item) => item.id === workshop);
    if (!shop) return refuse("That workshop is not in this group.", "workshop");
    const plan = this.plan();
    if (this.offers.has(workshop) && plan.complete) this.before = plan;
    this.offers.delete(workshop);
    this.out.set(workshop, String(reason || "Cannot take part").slice(0, 120));
    this.approved = null;
    this.version += 1;
    return this.state();
  }

  plan() {
    return planOrder(this.job.pieces, [...this.offers.values()]);
  }

  // The one read-only check, used by the page's button and the assistant.
  checkApproval(expectedVersion) {
    if (expectedVersion !== this.version) return refuse("The plan has changed. Look at the new one first.", "expectedVersion");
    if (this.approved) return refuse("This plan is already approved.", "expectedVersion");
    const plan = this.plan();
    if (!this.offers.size) return refuse("There are no offers yet. Ask the workshops first.", "expectedVersion");
    if (!plan.complete) return refuse(`${plan.missing} pieces still have no workshop, so the plan cannot be approved.`, "expectedVersion");
    return { ok: true, plan };
  }

  approve(expectedVersion) {
    const check = this.checkApproval(expectedVersion);
    if (!check.ok) return check;
    this.approved = { total: check.plan.total };
    this.version += 1;
    return this.state();
  }

  nameOf(id) {
    return this.workshops.find((item) => item.id === id).name;
  }

  state() {
    const plan = this.plan();
    return {
      ok: true, version: this.version,
      order: { ...this.job, garmentName: GARMENTS[this.job.garment] },
      workshops: this.workshops.map((shop) => ({
        id: shop.id, name: shop.name, page: shop.page,
        offer: this.offers.get(shop.id) ?? null, droppedOut: this.out.get(shop.id) ?? null,
      })),
      plan: {
        complete: plan.complete, piecesCovered: plan.pieces, piecesMissing: plan.missing,
        shares: plan.shares.map((share) => ({ ...share, name: this.nameOf(share.workshop), costShown: money(share.cost) })),
        total: plan.total, totalShown: money(plan.total),
        averagePerPiece: plan.pieces ? money(Math.round((plan.total / plan.pieces) * 100) / 100) : null,
      },
      changeSinceLastFullPlan: this.before && plan.complete ? { before: money(this.before.total), now: money(plan.total), difference: plan.total - this.before.total } : null,
      approved: Boolean(this.approved),
      note: "Approving saves the plan on this page. It does not book any workshop.",
    };
  }
}
