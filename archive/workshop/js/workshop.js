// This workshop's own rules. The page, its assistant and other sites' agents all use them.
import { GARMENTS, money, isWhole } from "./garments.js";
import { DATA } from "./workshop-data.js";

const refuse = (reason, field) => ({ ok: false, reason, field });

export class Workshop {
  // What the workshop can take on, before anyone asks for a quote.
  static facts() {
    const prices = {};
    for (const [id, price] of Object.entries(DATA.prices)) {
      prices[id] = { garment: GARMENTS[id], pricePerPiece: price, shown: money(price) };
    }
    return {
      name: DATA.name, about: DATA.about, houseRule: DATA.rule,
      piecesPerDay: DATA.perDay, freePieces: DATA.freePieces, minimumPieces: DATA.minimum,
      prices, currency: "EGP", demo: "This is a demo workshop. No real clothes are made.",
    };
  }

  // Say how many of the pieces this workshop can make in the time, and the price.
  static quote({ garment, pieces, days }) {
    if (!Object.hasOwn(DATA.prices, garment)) return refuse("We do not make that garment.", "garment");
    if (!isWhole(pieces, 1, 100000)) return refuse("Give the number of pieces as a whole number.", "pieces");
    if (!isWhole(days, 1, 365)) return refuse("Give the number of days as a whole number, from 1 to 365.", "days");
    if (pieces < DATA.minimum) return refuse(`Our minimum order is ${DATA.minimum} pieces.`, "pieces");
    const canMake = Math.min(pieces, DATA.perDay * days, DATA.freePieces);
    if (canMake < DATA.minimum) {
      return refuse(`In ${days} days we can make only ${canMake} pieces, and our minimum order is ${DATA.minimum}.`, "days");
    }
    const price = DATA.prices[garment];
    return {
      ok: true, workshop: DATA.id, name: DATA.name, garment, askedFor: pieces, canMake,
      minimumPieces: DATA.minimum, pricePerPiece: price, daysNeeded: Math.ceil(canMake / DATA.perDay),
      shown: `${canMake} pieces at ${money(price)} each`,
    };
  }

  // The single read-only check that a reservation passes before anything changes.
  static checkReservation({ garment, pieces, days, organisation }) {
    const buyer = String(organisation ?? "").trim();
    if (!buyer) return refuse("Tell us which organisation the pieces are for.", "organisation");
    const quote = Workshop.quote({ garment, pieces, days });
    if (!quote.ok) return quote;
    if (quote.canMake < pieces) return refuse(`We can make only ${quote.canMake} pieces in ${days} days.`, "pieces");
    return { ...quote, organisation: buyer, total: pieces * quote.pricePerPiece, totalShown: money(pieces * quote.pricePerPiece) };
  }
}
