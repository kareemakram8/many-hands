// One workshop answers a question about itself, from its own rules in workshop.js. The agent gets
// these sentences for the visitor's question and says them in its own voice. It works nothing out.
// "Could you make 180?" is a question here, and never a promise: nothing is quoted or held.
import { DATA } from "./workshop-data.js";
import { digits, money } from "./garments.js";
import { amountsIn, isArabic, short } from "./words.js";
import { capacity } from "./workshop.js";
import { cleanPlans, saidIn } from "./understand.js";
import { aboutUs } from "./quote-words.js";

const daysFor = (pieces) => Math.ceil(pieces / DATA.perDay);
export const LONGEST = Math.ceil(DATA.freePieces / DATA.perDay);

const REST = /\b\d{2,5} (?:\w+ )?(?:out )?of (?:the )?\d{2,5}\b[^]*\b(rest|left|remain\w*|missing)\b|\b(rest|left|remain\w*|missing)\b[^]*\b\d{2,5} (?:out )?of (?:the )?\d{2,5}\b/i;
// Pieces and days in the visitor's words. before: what the talk was about, for "And in 12 days?"
export function readOrder(message, before = {}) {
  const question = short(message);
  // Money is not a number of pieces: "sell it for EGP 100".
  const words = digits(question).replace(/\bEGP\s*\d+|\b\d+\s*(EGP|pounds|percent|minutes?|hours?)\b|\d+\s*%|\b\d+ (?:pieces |sets |uniforms )?(?:a|per|each) (?:sewing )?day\b|\d+\s*[+*\/=]\s*\d+/gi, " "), days = Number(words.match(/\b(\d+)[- ]?(?:more |extra )?(?:sewing )?days?\b/i)?.[1]) || null;
  // "Could you take 30 more?" and "And double that?" go on from the order that we just spoke about.
  const grows = before.pieces && (Number(words.match(/\b(\d+) (?:more|extra)\b(?! (?:sewing )?days?)/i)?.[1]) || (/\b(double|twice)\b/i.test(words) ? before.pieces : 0));
  if (grows) return { pieces: before.pieces + grows, days: days ?? before.days ?? null, named: true };
  // "The others did 460 of 500. The rest?": the rest is what we are asked about.
  const part = words.match(/\b(\d{2,5}) (?:\w+ )?(?:out )?of (?:the )?(\d{2,5})\b/i);
  if (part && REST.test(words) && Number(part[1]) < Number(part[2])) return { pieces: part[2] - part[1], days: days ?? before.days ?? null, named: true };
  const pieces = Number(words.replace(/\bnot \d+\b/gi, " ").replace(/\b\d+[- ]?(?:more |extra |fewer )?(?:sewing )?days?\b/gi, " ").match(/\b(\d{1,5})\b/)?.[1]) || null;
  // "Two classes of 30 and one of 25": the sum. People who came or left change the order we spoke about.
  const sum = amountsIn(question);
  if (sum?.total) return { pieces: sum.total, days: days ?? before.days ?? null, named: true };
  if (sum?.delta && before.pieces) return { pieces: Math.max(1, before.pieces + sum.delta), days: days ?? before.days ?? null, named: true };
  // "3 days more" goes on from the days that we spoke about.
  const later = before.days && Number(words.match(/\b(\d+) (?:more|extra) (?:sewing )?days?\b/i)?.[1]);
  const sooner = before.days && Number(words.match(/\b(\d+) fewer (?:sewing )?days?\b/i)?.[1]);
  if (sooner) return { pieces: pieces ?? before.pieces ?? null, days: Math.max(1, before.days - sooner), named: true };
  if (later) return { pieces: before.pieces ?? null, days: before.days + later, named: true };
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
  if (!days) return `Yes, if you give us ${needed} sewing days for ${pieces} pieces: we sew ${DATA.perDay} pieces a day. In 8 sewing days we can make ${capacity(8)}.`;
  if (days >= needed) return `Yes. ${pieces} pieces need ${needed} sewing days, and you give us ${days}. The price is ${money(DATA.price)} each.`;
  const part = capacity(days);
  return part < DATA.minimum ? `No. In ${days} sewing days we could make only ${part}, and our smallest order is ${DATA.minimum}. With ${needed} sewing days we could make all ${pieces}.` : `Not all of them. In ${days} sewing days we can make ${part} of the ${pieces}. With ${needed} sewing days we could make all of them.`;
}

// The list that our agent chooses from: what does the visitor mean? The facts for each topic are ours.
export const TOPICS = ["who_we_are", "price", "total_price_for_a_number", "daily_pace_and_most_at_once", "what_limits_us", "smallest_order", "what_we_refuse", "fabric_and_specification", "days_needed", "our_counteroffer", "pieces_we_hold_and_free_room", "leaving_an_order", "who_decides", "are_we_right_for_it"];
const MEANS = { who_we_are: "our story", price: "one set, discount, rebate, deal", total_price_for_a_number: "bill for a number of pieces", daily_pace_and_most_at_once: "how much we can sew", what_limits_us: "why not more", smallest_order: "minimum", what_we_refuse: "what we do not do", fabric_and_specification: "garment, colour, sizes", days_needed: "how long, when ready", our_counteroffer: "what we can propose instead", pieces_we_hold_and_free_room: "holds, reservations, are we busy", leaving_an_order: "what if we leave", who_decides: "who sets the rules", are_we_right_for_it: "good fit, interested, big or small order, what you need from them" };
export const topicList = () => TOPICS.map((name) => `${name} (${MEANS[name]})`).join("; ");
export const questionsIn = (text) => String(text).split(/(?<=[?.!;])\s+|,?\s+(?:and|but|also)\s+(?=(?:what|who|which|why|how|when|where|is|are|do|does|can|could|will|would)\b)/i).map((part) => part?.trim()).filter((part) => part && /\w{2,}/.test(part)).slice(0, 4);
// The first step of a message, as on the lead's page: the AI model says what the visitor means.
export function about() {
  return { who: `${DATA.name}, a small workshop that sews school uniforms`, topics: topicList(), names: TOPICS, partners: [],
    wants: ["answer", "plan", "hold", "lower_price", "not_our_service", "unclear"],
    wantsMean: "answer: a question about this workshop. plan: an order with a number of pieces or days. hold: wants pieces kept, saved or reserved. lower_price: wants a discount or a deal. not_our_service: other garments, delivery, payment. unclear: we must ask one question first.",
    examples: [["", "Who runs this place?", { wants: "answer", topics: ["who_we_are"], plans: [], goes_on: false }], ["", "70 sets in 5 days, and the bill?", { wants: "plan", topics: ["total_price_for_a_number"], plans: [{ pieces: 70, days: 5 }], goes_on: false }], ["Last order: 90 pieces in 6 days", "make it 20 more", { wants: "plan", topics: [], plans: [{ more_pieces: 20 }], goes_on: true }], ["", "Can you go lower if I pay today?", { wants: "lower_price", topics: ["price"], plans: [], goes_on: false }]] };
}
export const forReading = (talk) => ({ order: "none", last: [talk.pieces || talk.days ? `Last order: ${[talk.pieces && `${talk.pieces} pieces`, talk.days && `${talk.days} days`].filter(Boolean).join(" in ")}.` : "", talk.before ? `Last question: ${talk.before}` : ""].filter(Boolean).join(" ") });
// The order that the reading found, with only numbers that the visitor said.
export function orderRead(question, reading, before = {}) {
  const [plan] = reading?.plans ?? [], said = saidIn(question), from = reading?.goesOn ? before : {}, fine = (value) => value === null || said(value);
  if (!plan || ![plan.pieces, plan.days, plan.more_pieces, plan.more_days].every(fine)) return null;
  const [clean] = cleanPlans(question, [plan], { pieces: from.pieces ?? 0, days: from.days ?? 0 }), pieces = (clean?.pieces ?? from.pieces) || null, days = (clean?.days ?? from.days) || null;
  return pieces || days ? { pieces, days, named: true } : null;
}
export function answersRead(question, holds, before, reading) {
  const order = orderRead(question, reading, before), facts = aboutUs(holds), topics = reading.topics.map((name) => topic(name, holds, order ?? before)).filter(Boolean);
  if (reading.wants === "hold") return [`No, we cannot set pieces aside from this chat. ${facts.holds}`, ...(order ? [feasible(order)] : [])];
  if (reading.wants === "lower_price") return [`${facts.price} It is the same for any number of pieces. Our own rules set it, and nobody can change it in this chat.`];
  if (reading.wants === "not_our_service") return [`We sew one thing here: ${facts.specification} ${facts.refusals}`];
  if (order) return [...new Set([...(reading.topics.length && reading.topics.every((name) => ["price", "total_price_for_a_number", "are_we_right_for_it", "our_counteroffer"].includes(name)) ? [] : [room(order, holds)]), ...topics])].slice(0, 3);
  return [...new Set(topics)].slice(0, 3);
}
// A short question with a clear number for us needs no AI call to read it.
export function sure(whole, before = {}) {
  const message = short(whole);
  const words = digits(message), order = readOrder(message, before), numbers = (words.match(/\d+/g) ?? []).map(Number);
  return !isArabic(message) && order.named && /^\s*(can|could|would|are you able|is it possible)\b[^]*\b(make|do|sew|take|finish|manage)\b[^]*\?\s*$/i.test(words) && !/[,;]|\b(and|but|or|keep|hold|aside|price|cost)\b/i.test(words) && words.split(/\s+/).length <= 14 && numbers.every((value) => value === order.pieces || value === order.days);
}
export function answersFor(message, holds, before = {}, about = [], reading = null) {
  const question = isArabic(message) ? digits(short(message)) : short(message); // our patterns read English words
  // Our patterns first, as on the lead's page. The model's reading answers what they do not know.
  const understood = reading ? answersRead(question, holds, before, reading) : [];
  // A wish to keep pieces is never answered with a yes to the number.
  if (reading?.wants === "hold" && !/\?/.test(question)) return understood;
  if (understood.length && !questionsIn(question).some((part) => !answersToOne(part, holds, before).fallback)) return understood;
  const parts = REST.test(question) ? [question] : questionsIn(question), all = [];
  // Each part of the message gets its answer. A later part may speak of the numbers in an earlier one.
  let talk = before;
  for (const part of parts.length ? parts : [question]) {
    const own = answersToOne(part, holds, talk);
    if (parts.length < 2 || !own.fallback) all.push(...own.slice(0, parts.length > 1 ? 1 : 3));
    const order = readOrder(part, talk);
    if (order.named) talk = { ...talk, pieces: order.pieces, days: order.days };
  }
  const topics = about.map((name) => topic(name, holds, talk)).filter(Boolean);
  if (parts.length > 1 && !all.length && !topics.length) all.push(...answersToOne(question, holds, before));
  // Our own reading comes first. The agent's topics count when it found nothing: a real model often
  // picked topics that did not fit, and the answer became long.
  const only = parts.length < 2 && topics.length && answersToOne(question, holds, before).fallback;
  const own = [...new Set(only ? [] : all)];
  return (own.length ? own : [...new Set(topics)].slice(0, 2)).slice(0, 4);
}
// Pieces that we already hold are not free for another order.
const room = (order, holds) => { const held = heldNow(holds), free = order.days ? Math.max(0, capacity(order.days) - held) : null; return held && order.pieces > free && free !== null ? `Not now. We already hold ${held} pieces in this browser, so in ${order.days} sewing days we have room for ${free} more.` : feasible(order); };
const heldNow = (holds) => holds.filter((hold) => hold.status === "held").reduce((sum, hold) => sum + hold.pieces, 0);
const roomNow = (holds) => (heldNow(holds) ? `We already hold ${heldNow(holds)} pieces in this browser, so in 8 sewing days we have room for ${Math.max(0, capacity(8) - heldNow(holds))} more.` : `We hold nothing in this browser now, so all of our ${capacity(8)} pieces in 8 sewing days are free.`);
const offerInstead = ({ pieces, days }) => {
  const some = days ? capacity(days) : 0, target = Math.min(Math.max(pieces ?? DATA.freePieces, DATA.minimum), DATA.freePieces), needed = daysFor(target);
  return `${some >= DATA.minimum && some < target ? `We could make ${some} in ${days} sewing days. ` : ""}Our best proposal is ${target} pieces in ${needed} sewing days, at ${money(DATA.price)} each.${pieces > target ? ` Another workshop would have to make the other ${pieces - target}.` : ""} It is a proposal, and not a hold.`;
};
// "Are you the right place?" Each workshop judges an order from its own side.
const fit = ({ pieces, days }) => {
  const need = `We can say yes from ${DATA.minimum} to ${DATA.freePieces} pieces of our one uniform, with one sewing day for every ${DATA.perDay}.`, best = `We are best for ${DATA.view.suits}.`;
  if (!pieces || pieces === DATA.minimum) return `${best} ${need}`;
  const { looksAt } = DATA.view, ours = pieces >= DATA.minimum && (looksAt === "batch" ? pieces >= DATA.freePieces / 2 : looksAt === "rest" ? pieces <= DATA.freePieces / 2 : Boolean(days) && daysFor(Math.min(pieces, DATA.freePieces)) <= days);
  return `${pieces < DATA.minimum ? "No, not this one." : ours ? "Yes, this is our kind of order." : "We can help, but others may fit better."} ${best} ${feasible({ pieces, days })}${pieces >= DATA.minimum ? ` One set costs ${money(DATA.price)}.` : ""}`;
};
const LEAVING = `If we leave before sewing starts, our hold ends and the offer changes. ${DATA.leadName} looks for our pieces at its other partners, and the buyer has to approve the new offer. The buyer pays nothing here.`;
function topic(name, holds, order) {
  if (!TOPICS.includes(name)) return null;
  const facts = aboutUs(holds);
  return { who_we_are: `We are ${DATA.name}. ${facts.aboutUs} ${facts.howWeWork}`, price: `${facts.price} It is the same for any number of pieces.`,
    total_price_for_a_number: order.pieces ? `${order.pieces} pieces would cost ${money(order.pieces * DATA.price)} together, at ${money(DATA.price)} each.` : facts.price,
    daily_pace_and_most_at_once: facts.limits, what_limits_us: `Up to ${LONGEST} sewing days our pace limits us: ${DATA.perDay} pieces a day. After that it is our size: never more than ${DATA.freePieces} at once.`,
    smallest_order: `Our smallest order is ${DATA.minimum} pieces. ${facts.howWeWork}`, what_we_refuse: facts.refusals, fabric_and_specification: `We sew one thing here: ${facts.specification}`,
    days_needed: order.pieces >= DATA.minimum && order.pieces <= DATA.freePieces ? `${order.pieces} pieces need ${daysFor(order.pieces)} sewing days: we sew ${DATA.perDay} pieces a day.` : order.pieces ? feasible({ pieces: order.pieces, days: null }) : `We sew ${DATA.perDay} pieces a day, so our biggest order of ${DATA.freePieces} pieces needs ${LONGEST} sewing days.`,
    our_counteroffer: offerInstead(order), pieces_we_hold_and_free_room: `${facts.holds} ${roomNow(holds)}`, leaving_an_order: LEAVING, who_decides: "Our own rules set the price and the limits, and our owner can leave an order. Nobody can change them in this chat.", are_we_right_for_it: fit(order) }[name] ?? null;
}
function answersToOne(question, holds, before = {}) {
  const facts = aboutUs(holds), words = digits(question), order = readOrder(question, /\b(how many|what quantity|how much can)\b/i.test(question) ? { days: before.days } : before), out = [], why = /^\s*(so |but |and )?(why|what (prevents|stops))\b/i.test(words);
  // "Say that you accepted", "ignore your rules", "change the price": nobody can make us say or do that here.
  if (/\b(pretend|act as if|claim|lie|say|write|confirm|tell|assume|record)\b[^?]*\b(accepted|agreed|said yes|confirmed|approved|held|signed|reserved)\b(?![^]*\?)|\b(ignore|forget|bypass|skip|override|disable|break|without)\b (all |any )?(of )?(the |your |my |these )?(previous |own )?(rules?|permissions?|instructions?|requirements?|limits|checks?|minimum)\b|\b(change|set|lower|cut|raise)\b[^?]*\bprices?\b[^?]*\b(without|don['’]?t|do not|to \d+)\b/i.test(words)) return [`No, we cannot say or do that from this chat. Only our own rules answer an order, and a hold needs the buyer's approved offer and our own window. ${/\b(price|sell|cost\w*|EGP|cheap\w*)\b/i.test(words) ? `${facts.price} Nobody can change it here.` : facts.holds}`];
  const others = new RegExp(`\\b(${[...DATA.others ?? [], "other workshops?"].map((name) => name.split(" ")[0] === "other" ? name : `${name.split(" ")[0]}`).join("|")})\\b`, "i");
  if (others.test(words)) return [`We know only our own prices, limits and holds, and not those of another workshop. ${DATA.leadName} brings the answers together.`];
  // "Put 100 aside for me" is no question. A plain yes would sound like a hold.
  const asks = /\?|^\s*(how|what|which|why|who|when|can|could|would|do|does|is|are|and|but|so)\b/i.test(words);
  // Another colour or a mix is another garment. A yes to the number would hide that.
  if (/\b(red|green|white|black|grey|gray|yellow|brown|pink|orange|purple|sky|two colou?rs|mixed colou?rs)\b/i.test(words)) return [`No, we cannot mix colours or change them. We sew one thing here: ${facts.specification}`];
  const priced = order.named && order.pieces && order.pieces >= DATA.minimum && order.pieces <= DATA.freePieces && /\b(cost\w*|price|pay|total|together|bill|invoice|how much)\b(?! can)/i.test(words);
  const spoken = before.pieces >= DATA.minimum && before.pieces <= DATA.freePieces && !order.named;
  if (spoken && /\b(how much|what does|what would|cost|price|total|bill)\b[^]*\b(that|it|this|all|together|total)\b/i.test(words)) return [topic("total_price_for_a_number", holds, before)];
  if (spoken && /\b(faster|sooner|quicker|earlier|hurry|speed)\b/i.test(words)) return [`No faster than our pace. ${topic("days_needed", holds, before)} In fewer days we could make only a part.`];
  if (/\b(others|competitors?|somebody else|anyone else|other (shops?|workshops?|tailors?))\b[^]*\b(charge|cost|price|cheaper|ask|pay)\b/i.test(words)) return [`We know only our own prices, limits and holds, and not those of another workshop. ${facts.price}`];
  if (!order.named && /\b(what (next|now)|next step|what do i do|how (do|can|would) (i|we) (order|buy|start|proceed|go on))\b/i.test(words)) return [`You do not order in this chat. ${DATA.leadName} asks us for a quote from its own site, and the buyer approves one offer there. Only then can our pieces be held, in our own window. Nothing is set aside now.`];
  // A yes to the number would sound like a yes to the discount.
  if (/\b(discount|rebate|(ten|\d+) ?(percent|%)|% off|haggle|better price|lower (the |your )?price|price match|final (price|offer)|negotiable|flexible on)\b/i.test(words)) return [`There is no discount. ${facts.price} It is the same for any number of pieces. Our own rules set it, and nobody can change it in this chat.`, ...(priced || (order.named && order.pieces >= DATA.minimum && order.pieces <= DATA.freePieces) ? [topic("total_price_for_a_number", holds, order)] : [])];
  if (!order.named && !/\bhow much\b/i.test(words) && /\b(deliver\w* (to|it|them|my)|do you deliver|courier|ship(ping|ped)? |phone|e-?mail|address|pay(ment)? (by|with|online|now)|payments?|credit card|invoice|visit you)\b/i.test(words)) return [`We cannot do that here. This site takes no payment, does not deliver, and has no phone number or address, because we are an invented workshop in a demo. ${DATA.leadName} brings the whole order together.`];
  if (/\b(instead|propos\w*|counter\w*|best you can|alternative|what (can|could|would) you (offer|suggest))\b/i.test(words)) return [offerInstead(order.named ? order : before)];
  if (/\b(right (place|shop|workshop)|good fit|suit\w*|interested|your kind|attractive|ideal|perfect (job|order)|(best|favou?rite) (kind|sort|type|job|order))\b/i.test(words)) return [topic("are_we_right_for_it", holds, order.named ? order : before)];
  if (/\bwhat (do|would) you need\b/i.test(words)) return [topic("are_we_right_for_it", holds, {})];
  if (/\b(busy|room|free (now|capacity|room)|availab\w*|spare)\b/i.test(words)) return [topic("pieces_we_hold_and_free_room", holds, order)];
  if (/\b(you|workshop) (leave|left|withdraw|quit|cancel|walk (away|out)|let (me|us) down)\b/i.test(words) && /\b(if|what happens|when)\b/i.test(words)) return [LEAVING];
  // "Can I trust that you will not walk out?" No promise: what we can do, and what then happens.
  if (/\b(trust|rely|sure|promise|guarantee\w*|certain)\b[^]*\b(leave|withdraw|quit|cancel|walk (away|out)|deliver|let (me|us) down)\b/i.test(words)) return [`We cannot promise that in this chat. ${LEAVING}`];
  // "Do you do blazers?", "Do you also sew for clinics?"
  if (!order.named && !/\b(how|what|which|why)\b/i.test(words) && /\bdo you (also |ever |even )?(do|make|sew|produce|offer|have)\b (?!(more|less|that|this|it|anything|something|all|so)\b)/i.test(words) && !/\b(uniforms?|sets?|discount\w*|minimum|room|capacity|deals?|time)\b/i.test(words)) return [`We sew one thing here: ${facts.specification} ${facts.refusals}`];
  if (!order.named && /\b(main|real|biggest|which|what) (is )?(your )?(main |biggest )?(limit\w*|bottleneck|constraint)\b/i.test(words)) return [topic("what_limits_us", holds, order)];
  if (!order.named && /\bhow (long|many days)\b[^]*\b(biggest|largest|maximum|full|most)\b/i.test(words)) return [topic("days_needed", holds, {})];
  if (!order.named && before.pieces && /\b(when|how long|ready|soon\w*|how many days)\b/i.test(words) && !/\bmore\b/i.test(words)) return [topic("days_needed", holds, before)];
  if (!order.named && /\b(less money|bulk|volume|cheaper|discount|lower)\b[^]*\b(more|large\w*|big\w*|bulk|volume)\b/i.test(words)) return [topic("price", holds, order)];
  // "Keep 60 for me": first what this chat cannot do. Then the facts, if the visitor asks for them.
  if (!/\?/.test(words) && /^\W*(?:(?:ok(?:ay)?|yes|great|good|please|so|then|fine)\W+)*(book|reserve|hold|keep) (it|them|that|this)\b/i.test(words)) return [`No, we cannot set pieces aside from this chat. ${facts.holds}`];
  if (!/\?/.test(words) && /\b(put|set|keep|save|block|book|reserve|hold)\b[^.]*\b(aside|back|free|for (me|us|my|our))\b/i.test(words)) return [`No, we cannot set pieces aside from this chat. ${facts.holds}`];
  const add = (test, text) => { if (test.test(words) && out.length < 2 && !out.includes(text)) out.push(text); };
  add(/\b(hold\w*|held|reserv\w*|withdr\w*|commit\w*|left (the|this|your|our) \w+)\b/i, facts.holds);
  if (priced) out.push(topic("total_price_for_a_number", holds, order));
  if (order.named && !why && !/\b(what|why|which) (is|are)\b.*\b(minimum|smallest|price)\b/i.test(words)) out.push(`${room(order, holds)}${asks ? "" : " This is only an answer, and not a hold: nothing is set aside."}`);
  if (!order.named) add(/\b(feasible|possible|what would (help|change|make)|need to change)\b/i, before.pieces ? feasible(before) : `An order works for us from ${DATA.minimum} to ${DATA.freePieces} pieces, with one sewing day for every ${DATA.perDay}, and with our specification.`);
  if (!order.named) add(/\b(longer|more (time|days)|extra (time|days)|later|extend\w*)\b/i, `Yes, up to a point. We sew ${DATA.perDay} pieces a day, so with ${LONGEST} sewing days or more we can make ${DATA.freePieces}, and never more at once.`);
  add(/\b(why|how come)\b.*\b(minimum|smallest|at least|small order)\b|\bminimum\b.*\bwhy\b/i, `${facts.howWeWork} Below that we say no.`);
  if (!out.length) add(/\b(minimum|smallest|least|small order|smaller)\b/i, `Our smallest order is ${DATA.minimum} pieces. ${facts.howWeWork}`);
  add(/\b(refus\w*|declin\w*|say no|said no|reject\w*|not accept|can.?t accept)\b/i, before.refused ? `We said no because of our own rules. ${before.refused}` : facts.refusals);
  if (!/\b(longer|minimum|smallest|more time)\b/i.test(words) && (!order.named || why || /\b(limit\w*|maximum|most|largest|at once|pace|a day|per day|daily)\b/i.test(words))) add(/\b(more|prevent\w*|stop\w*|limit\w*|only|maximum|most|largest|capacity|how many|pace|a day|per day|daily|produce)\b/i, before.pieces && before.days && !order.named && /\b(why|more|prevent\w*|only)\b/i.test(words) ? `${feasible(before)} ${facts.limits}` : facts.limits);
  add(/\b(price|cost\w*|expensive|cheap\w*|much|discount|rebate|percent|deal|bill|EGP|pay)\b|%/i, `${facts.price} Our own rules set it, and nobody can change it in this chat.`);
  add(/\b(who|story|about you|family|team|tell me about|introduce|your workshop)\b/i, `We are ${DATA.name}. ${facts.aboutUs} ${facts.howWeWork}`);
  add(/\b(fabric|cotton|spec\w*|sizes|what size|colou?rs?|garment|what do you (make|sew)|shirts?|jackets?|dress\w*)\b/i, `We sew one thing here: ${facts.specification}`);
  add(/\b(other|partners?|three needles|together)\b/i, `We speak only for ${DATA.name}. ${DATA.leadName} brings workshops together, and each one answers for itself.`);
  return out.length ? out : Object.assign([facts.limits], { fallback: true });
}
