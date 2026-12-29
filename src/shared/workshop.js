// One workshop's own quote rules. Its page, its agent and its hold window all use them.
import { GARMENT, GARMENT_NAME, money, isWhole } from "./garments.js";
import { DATA } from "./workshop-data.js";

const refuse = (reason) => ({ ok: false, workshop: DATA.id, reason });
export const capacity = (sewingDays) => Math.min(DATA.perDay * sewingDays, DATA.freePieces);

export function quote({ garment, pieces, sewingDays, specVersion }) {
  if (garment !== GARMENT) return refuse("We do not make that garment.");
  if (specVersion !== DATA.specVersion) return refuse("We have not accepted that specification.");
  if (!isWhole(pieces, 1, 100000)) return refuse("Give the number of pieces as a whole number.");
  if (!isWhole(sewingDays, 1, 365)) return refuse("Give the sewing days as a whole number from 1.");
  const canMake = Math.min(pieces, capacity(sewingDays));
  if (canMake < DATA.minimum) return refuse(`Our minimum order is ${DATA.minimum} pieces, and this order gives us ${canMake}.`);
  return { ok: true, workshop: DATA.id, garment, askedFor: pieces, sewingDays, specVersion, canMake, minimumPieces: DATA.minimum, pricePerPiece: DATA.price };
}

export const facts = () => ({
  name: DATA.name, garment: GARMENT_NAME, pricePerPiece: money(DATA.price), piecesPerDay: DATA.perDay,
  mostAtOnce: DATA.freePieces, minimumPieces: DATA.minimum, specVersion: DATA.specVersion, specification: DATA.spec,
  demo: "This is an invented workshop. No real clothes are made.",
});
