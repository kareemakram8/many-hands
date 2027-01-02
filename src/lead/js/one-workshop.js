// "If Blue Thimble could only manage 100": a number of ONE workshop, and not the size of the order.
// Real failure, January 2, 2027: both our patterns and the model took such a number as the order, and the page
// answered about 100 uniforms. Now each number has an owner. When the words do not say who it is, the page asks.
import { digits } from "./garments.js";
const IF = /\b(if|suppose|supposing|imagine|assum\w+|say|let['’]?s say|what about)\b/i;
const MOST = /\b(only|just|at (?:the )?most|at best|max\w*|tops|up to|limit\w*|capacity|room for|(?:no|not) more than|(?:down|drop\w*|fall\w*|fell|cut|cuts|reduc\w*|shrink\w*|shrank|go\w*|sink\w*) (?:\w+ )?(?:down )?to)\b|(?:\b(?:cannot|unable|never)\b|n['’]?t\b|\bnot able\b)[^]*\bmore than\b/i;
const DOES = /\b(makes?|made|do|does|did|done|sew\w*|deliver\w*|manag\w*|takes?|took|gives?|gave|handle\w*|finish\w*|produc\w*|gets?|has|have|had|spares?)\b/i;
const PRICE = /\b(prices?|priced|charg\w*|costs?|rate|per (?:set|piece|uniform)|each|a (?:set|piece)|EGP|pounds?|dearer|cheaper|expensive)\b/i;
const OURS = /\b(?:we|i)\b(?:['’]\w+)?(?: \w+){0,2} (?:need|order|want|require|buy|have|get|got|ordered|needed)\b|\b(?:our|my|the) order\b|\b(?:how much|price|cost) (?:for|of) \d/i;
const NOW = /^\W*(?:why|who|which|when|does|do|did|is|are|was|has|how)\b/i, ORDERS = /^\W*(?:please |ok,? |so |then |and )*(?:tell|let|make|give|ask|order|get|put|move|assign|use|hold|reserve|book|keep|set|block|save|approve)\b/i;
const THEY = /\b(they|them|their|it|its|that (?:one|workshop|partner)|this (?:one|workshop|partner))\b/i, SOME = /\b(one|some|any|none) of (?:them|the|our|your)\b|\b(?:a|one|another|some) (?:partner|workshop|shop)\b|\b(?:somebody|someone)\b/i;
const list = (items, word) => `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}`;
const clauses = (text) => text.split(/[.;!?]+(?=\s|$)|,\s+|\s+(?:and|but|so|then|while)\s+/i).map((part) => part?.trim()).filter(Boolean);
// "130 instead of 160", "from 160 to 130": the new number counts.
const counts = (part) => [...part.replace(/\b(?:instead of|rather than|and not|not) \d+\b|\bfrom \d+(?= (?:\w+ ){0,2}to \d)/gi, " ").replace(/\b\d+[- ]?(?:more |extra |fewer |less )?(?:sewing )?days?\b/gi, " ").matchAll(/\b(\d{1,4})\b(?! ?(?:%|percent|hours?|minutes?|partners?|workshops?|schools?|classes|groups))/gi)].map((item) => Number(item[1]));
const namedIn = (part, view) => view.partners.filter((partner) => new RegExp(`\\b${partner.name.split(" ")[0]}\\b`, "i").test(part));
// Each part of the message, the workshops that it names and its numbers. For readers that ask what the order is about.
export const clausesOf = (text, view) => clauses(text).map((part) => ({ part, named: namedIn(part, view), numbers: counts(part) }));
const termsNow = (partner) => (partner.answer === "changed" ? partner.change.now : partner.answer === "left_out" ? partner.quote : partner);

// Each part of the message with the workshop that it speaks about. last: the workshop of the talk before.
function owners(question, view, last) {
  let who = null;
  return clauses(digits(question)).map((part) => {
    const named = namedIn(part, view); if (named.length) who = named.length === 1 ? named[0] : null;
    const partner = named.length === 1 ? named[0] : !named.length && (THEY.test(part) || (who && /^(?:can|could|will|would|only|now|does|makes?|has|have)\b/i.test(part))) && !SOME.test(part) ? who ?? view.partners.find((item) => item.id === last) ?? null : null;
    return { part, named, partner, numbers: counts(part), ours: OURS.test(part) && !new RegExp(`\\b(?:from|by|at|with) (?:${view.partners.map((item) => item.name.split(" ")[0]).join("|")}|them|it)\\b`, "i").test(part) };
  });
}
// Does this number belong to a workshop? Then no reader may use it as the number of uniforms of the order.
export const ofWorkshop = (question, view, last, value) => { const all = owners(question, view, last).filter((item) => item.numbers.includes(value)); return all.length > 0 && all.every((item) => !item.ours && (item.partner || item.named.length || (SOME.test(item.part) && (MOST.test(item.part) || DOES.test(item.part))))); };

// { caps, prices, rest }: what the message says about one workshop, and the parts that speak of the order. Or { ask }, or null.
export function readWorkshop(question, view, last) {
  const words = digits(question).replace(/,? (?:and )?(?:no|not) more\b(?! than)/gi, " at most"), idea = IF.test(words), caps = {}, prices = {}, rest = []; let unknown = null, unsure = null;
  if (ORDERS.test(words) && !idea) return null;
  for (const { part, partner, numbers, ours } of owners(words, view, last)) {
    const value = numbers[0], now = partner && termsNow(partner), known = now && Number.isInteger(now.canMake);
    if (!numbers.length || ours || numbers.length > 1) { rest.push(part); continue; }
    if (partner && known && PRICE.test(part) && !(MOST.test(part) && DOES.test(part) && !/\b(prices?|charg\w*|EGP|pounds?)\b/i.test(part))) {
      if (!idea && !/\b(rais\w*|drop\w*|lower\w*|chang\w*|went|goes|now)\b/i.test(part)) { rest.push(part); continue; }
      const by = /\bby \d/i.test(part) ? (/\b(drop\w*|lower\w*|reduc\w*|less|cut\w*|down|cheaper)\b/i.test(part) ? -1 : 1) : 0, price = by ? now.pricePerPiece + by * value : value;
      if (price >= 50 && price <= 5000) { prices[partner.id] = price; continue; }
    }
    const most = MOST.test(part), can = DOES.test(part);
    if (partner && known && !(NOW.test(words) && !idea) && (most ? idea || value !== now.canMake : idea && can && value < now.canMake) && !(THEY.test(part) && !namedIn(part, view).length && !can && !/\bcapacity\b|\b(?:they|them|their)\b/i.test(part)) && (value < now.canMake || (idea && most && namedIn(part, view).length))) { caps[partner.id] = value; continue; }
    if (!partner && !namedIn(part, view).length && idea && (most || can) && (SOME.test(part) || /\bthey\b/i.test(part)) && !/\b(uniforms?|pupils?|students?|kids|children)\b/i.test(part)) { unknown = value; continue; }
    if (partner && idea && /\b(?:they|them|their)\b/i.test(part) && !/\b(uniforms?|pupils?|students?|kids|children)\b/i.test(part)) { unsure = { partner, value }; continue; } // never silently the order
    rest.push(part);
  }
  if (unknown) return { ask: `Which workshop do you mean: ${list(view.partners.map((partner) => partner.name), "or")}? Then I can work out what it means if that one makes ${unknown} pieces at most. Your order has not changed.` };
  if (Object.keys(caps).length || Object.keys(prices).length) return { caps, prices, rest: rest.join(", ") };
  const ask = (name, value) => ({ ask: `I want to be sure that I understand you. Do you mean that ${name} makes ${value} pieces at most, or that you need ${value} uniforms in all? Your order has not changed.` });
  if (unsure) return ask(unsure.partner.name, unsure.value);
  // Only a name and a number, and no word that says what they have to do with each other.
  const named = namedIn(words, view), all = counts(words), bare = words.replace(new RegExp(view.partners.flatMap((partner) => partner.name.split(" ")).join("|"), "gi"), " ").replace(/\b(what|how|about|for|at|from|with|to|and|the|or|please|pieces?|uniforms?|sets?|ok(ay)?|maybe|then|so|is|it)\b|\d+|[^a-z]/gi, "");
  if (named.length === 1 && all.length === 1 && !bare && !/\bdays?\b/i.test(words) && ![named[0].canMake, named[0].share, named[0].pricePerPiece, named[0].minimumPieces].includes(all[0])) return ask(named[0].name, all[0]);
  return null;
}
