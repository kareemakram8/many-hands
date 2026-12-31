// One workshop answers a question about itself, from its own rules in workshop.js. The agent gets
// these sentences for the visitor's question and says them in its own voice. It works nothing out.
// "Could you make 180?" is a question here, and never a promise: nothing is quoted or held.
import { DATA } from "./workshop-data.js";
import { digits, money } from "./garments.js";
import { capacity } from "./workshop.js";
import { aboutUs } from "./quote-words.js";

const daysFor = (pieces) => Math.ceil(pieces / DATA.perDay);
export const LONGEST = Math.ceil(DATA.freePieces / DATA.perDay);

// Pieces and days in the visitor's words. before: what the talk was about, for "And in 12 days?"
export function readOrder(question, before = {}) {
  // Money is not a number of pieces: "sell it for EGP 100".
  const words = digits(question).replace(/\bEGP\s*\d+|\b\d+\s*(EGP|pounds)\b/gi, " "), days = Number(words.match(/\b(\d+)[- ]?(?:more |extra )?(?:sewing )?days?\b/i)?.[1]) || null;
  const pieces = Number(words.replace(/\b\d+[- ]?(?:more |extra )?(?:sewing )?days?\b/gi, " ").match(/\b(\d{1,5})\b/)?.[1]) || null;
  // "With more time" is not the number of days that we spoke about before.
  if (!days && /\b(more|longer|extra) (time|days)\b|\blonger\b/i.test(words)) before = { pieces: before.pieces };
  return { pieces: pieces ?? (days ? before.pieces ?? null : null), days: days ?? (pieces ? before.days ?? null : null), named: Boolean(pieces || days) };
}

// Can we make it, and what would have to change? One true paragraph.
export function feasible({ pieces, days }) {
  if (!pieces && days) return `In ${days} sewing days we can make ${capacity(days)} pieces: ${DATA.perDay} a day${capacity(days) === DATA.freePieces && DATA.perDay * days > DATA.freePieces ? `, and never more than ${DATA.freePieces} at once` : ""}.${capacity(days) < DATA.minimum ? ` That is below our smallest order of ${DATA.minimum}, so we would say no.` : ""}`;
  if (pieces < DATA.minimum) return `No. Our smallest order is ${DATA.minimum} pieces, and this one has ${pieces}.`;
  if (pieces > DATA.freePieces && days && capacity(days) < DATA.freePieces) return capacity(days) < DATA.minimum ? `No. In ${days} sewing days we could make only ${capacity(days)}, and our smallest order is ${DATA.minimum}.` : `Not all of them. In ${days} sewing days we can make ${capacity(days)} of the ${pieces}, and we never take more than ${DATA.freePieces} at once.`;
  if (pieces > DATA.freePieces) return `Not all of them. We never take more than ${DATA.freePieces} pieces at once, and that needs ${LONGEST} sewing days. Another workshop would have to make the other ${pieces - DATA.freePieces}.`;
  const needed = daysFor(pieces);
  if (!days) return `Yes, if you give us ${needed} sewing days: we sew ${DATA.perDay} pieces a day. In 8 sewing days we can make ${capacity(8)}.`;
  if (days >= needed) return `Yes. ${pieces} pieces need ${needed} sewing days, and you give us ${days}. The price is ${money(DATA.price)} each.`;
  const part = capacity(days);
  return part < DATA.minimum ? `No. In ${days} sewing days we could make only ${part}, and our smallest order is ${DATA.minimum}. With ${needed} sewing days we could make all ${pieces}.` : `Not all of them. In ${days} sewing days we can make ${part} of the ${pieces}. With ${needed} sewing days we could make all of them.`;
}

export function answersFor(question, holds, before = {}) {
  const facts = aboutUs(holds), words = digits(question), order = readOrder(question, /\b(how many|what quantity|how much can)\b/i.test(question) ? { days: before.days } : before), out = [], why = /^\s*(so |but |and )?(why|what (prevents|stops))\b/i.test(words);
  const others = new RegExp(`\\b(${[...DATA.others ?? [], "other workshops?"].map((name) => name.split(" ")[0] === "other" ? name : `${name.split(" ")[0]}`).join("|")})\\b`, "i");
  if (others.test(words)) return [`We know only our own prices, limits and holds, and not those of another workshop. ${DATA.leadName} brings the answers together.`];
  const add = (test, text) => { if (test.test(words) && out.length < 2 && !out.includes(text)) out.push(text); };
  add(/\b(hold\w*|held|reserv\w*|withdr\w*|commit\w*|left)\b/i, facts.holds);
  if (order.named && !why && !/\b(what|why|which) (is|are)\b.*\b(minimum|smallest|price)\b/i.test(words)) out.push(feasible(order));
  if (!order.named) add(/\b(feasible|possible|what would (help|change|make)|need to change)\b/i, before.pieces ? feasible(before) : `An order works for us from ${DATA.minimum} to ${DATA.freePieces} pieces, with one sewing day for every ${DATA.perDay}, and with our specification.`);
  if (!order.named) add(/\b(longer|more (time|days)|extra (time|days)|later|extend\w*)\b/i, `Yes, up to a point. We sew ${DATA.perDay} pieces a day, so with ${LONGEST} sewing days or more we can make ${DATA.freePieces}, and never more at once.`);
  add(/\b(why|how come)\b.*\b(minimum|smallest|at least|small order)\b|\bminimum\b.*\bwhy\b/i, `${facts.howWeWork} Below that we say no.`);
  if (!out.length) add(/\b(minimum|smallest|least|small order|smaller)\b/i, `Our smallest order is ${DATA.minimum} pieces. ${facts.howWeWork}`);
  add(/\b(refus\w*|declin\w*|say no|said no|reject\w*|not accept|can.?t accept)\b/i, before.refused ? `We said no because of our own rules. ${before.refused}` : facts.refusals);
  if (!/\b(longer|minimum|smallest|more time)\b/i.test(words)) add(/\b(more|prevent\w*|stop\w*|limit\w*|only|maximum|most|largest|capacity|how many|pace|a day|per day|daily|produce)\b/i, before.pieces && before.days && !order.named && /\b(why|more|prevent\w*|only)\b/i.test(words) ? `${feasible(before)} ${facts.limits}` : facts.limits);
  add(/\b(price|cost\w*|expensive|cheap\w*|much|discount|EGP|pay)\b/i, `${facts.price} Our own rules set it, and nobody can change it in this chat.`);
  add(/\b(who|story|about you|family|team|tell me about|introduce|your workshop)\b/i, `We are ${DATA.name}. ${facts.aboutUs} ${facts.howWeWork}`);
  add(/\b(fabric|cotton|spec\w*|sizes|what size|colou?rs?|garment|what do you (make|sew)|shirts?|jackets?|dress\w*)\b/i, `We sew one thing here: ${facts.specification}`);
  add(/\b(other|partners?|three needles|together)\b/i, `We speak only for ${DATA.name}. ${DATA.leadName} brings workshops together, and each one answers for itself.`);
  return out.length ? out : [facts.limits];
}
