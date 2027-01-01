// Why this quote is what it is, in one workshop's own words. The numbers come from workshop.js.
// The agent may say it differently, but it does not have to work anything out.
import { DATA } from "./workshop-data.js";
import { money } from "./garments.js";

export const whyNotMore = (days) => (DATA.perDay * days <= DATA.freePieces ? `We sew ${DATA.perDay} pieces a day, so ${days} sewing days give ${DATA.perDay * days}.` : `We never take more than ${DATA.freePieces} pieces at once.`);

// What we could do instead: more of the pieces with more days, or our smallest order. Always at our
// own price, and always inside our own limits. A proposal, so nothing is quoted or held by it.
export function counteroffer(result, { garment, specVersion, pieces, sewingDays }) {
  if (garment !== "uniform_set" || specVersion !== DATA.specVersion) return {};
  // Each workshop has its own way to help. One offers its full batch and needs the time for it. One keeps
  // the date, and moves it by two days at most. One takes a part that others leave.
  const most = Math.min(Math.max(pieces, DATA.minimum), DATA.freePieces), soon = Math.min(most, DATA.perDay * (sewingDays + 2));
  const target = DATA.view.looksAt === "date" && result.ok && soon > result.canMake ? soon : most, days = Math.max(sewingDays, Math.ceil(target / DATA.perDay));
  if (days > 365 || target <= (result.canMake ?? 0) || (result.ok && days === sewingDays)) return {};
  return { counteroffer: { pieces: target, sewingDays: days, pricePerPiece: DATA.price, words: `${{ batch: "We would rather sew one full batch", date: "If the date can move a little", rest: "We are glad to take what the others leave" }[DATA.view.looksAt]}: with ${days} sewing days we could make ${target} pieces, at the same price.` } };
}

export function explained(result, asked) {
  const { sewingDays } = asked;
  const limits = { piecesPerDay: DATA.perDay, mostAtOnce: DATA.freePieces };
  if (!result.ok) return { ...result, ...limits, ...counteroffer(result, asked), reply: `No, we cannot take this order. ${result.reason}` };
  const { canMake, askedFor, pricePerPiece, minimumPieces } = result, all = canMake === askedFor;
  const why = all ? "" : ` ${whyNotMore(sewingDays)}`;
  // What would change the answer, for "What would make it possible?" Not a quote and not a promise.
  const forAll = Math.ceil(askedFor / DATA.perDay), help = all ? "" : askedFor > DATA.freePieces ? `We never take more than ${DATA.freePieces} at once, so more days would not cover all ${askedFor}.` : `With ${forAll} sewing days we could make all ${askedFor}.`;
  return { ...result, ...limits, ...(help ? { whatWouldHelp: help } : {}), ...counteroffer(result, asked), reply: `${all ? `Yes, we can make all ${askedFor} pieces` : `We can make ${canMake} of the ${askedFor} pieces`}, at ${money(pricePerPiece)} each.${why} Our smallest order is ${minimumPieces} pieces.` };
}

// For questions about the workshop itself. holds: this site's own records in this browser.
export function aboutUs(holds) {
  const held = holds.filter((hold) => hold.status === "held"), left = holds.filter((hold) => hold.status === "withdrawn");
  const sum = (list) => list.reduce((total, hold) => total + hold.pieces, 0);
  return {
    aboutUs: DATA.about, howWeWork: DATA.rule,
    price: `One uniform set costs ${money(DATA.price)}.`,
    limits: `We sew ${DATA.perDay} pieces a day. In 8 sewing days we can make ${Math.min(DATA.perDay * 8, DATA.freePieces)}. We never take more than ${DATA.freePieces} at once, and our smallest order is ${DATA.minimum} pieces.`,
    refusals: `We say no to fewer than ${DATA.minimum} pieces, to any other garment or specification than our ${DATA.spec.split(",")[0].toLowerCase()}, and to more than we can sew in the time.`,
    holds: held.length ? `In this browser we hold ${sum(held)} pieces for ${DATA.leadName}'s order. It is a demo record, and it ends after 24 hours.` : left.length ? `We withdrew from ${DATA.leadName}'s order, so we hold nothing for it now.` : `We hold nothing in this browser. A hold starts on ${DATA.leadName}'s page, after the buyer approves an offer.`,
    specification: `${DATA.spec} (${DATA.specVersion}).`,
  };
}
