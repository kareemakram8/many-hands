// The size of the order: what a number in a message belongs to. The other halves are asks.js and scope.js.
import { digits } from "./garments.js";
import { clausesOf } from "./one-workshop.js";
const IF = /\b(if|suppose|supposing|imagine|assum\w+)\b/i, MONEY = /\b(price|cost|costs|budget|fee|bill|EGP|pounds?)\b/i;
const COUNT = "(?<!EGP )\\b(\\d{1,4})\\b(?! ?(?:more |extra |fewer |sewing )*(?:days?|weeks?|months?|hours?|minutes?|EGP|pounds?|percent|partners?|workshops?|times?)\\b| ?%)";

// ---- the size of the order ----
// "90 on top of the 500", "500 plus 70": more pieces beside the order. "Dropped to 345": the new size, and not 345 fewer.
// A part of the message that tells us what a workshop can make is not about the size: "and Blue Thimble can still do its 144".
const MOVES = "drop\\w*|fell|falls?|fallen|went|goes|gone|going|came|comes|grew|grow\\w*|rose|rises?|risen|shr[aiu]nk\\w*|sank|sinks?|climb\\w*|cut|cuts|reduc\\w*|increas\\w*|rais\\w*|chang\\w*|mov\\w*";
// plan: "and 20 more on top?" right after a what-if goes on from that what-if, unless the message names the order itself.
export function sizeOf(question, view, plan = null) {
  const all = clausesOf(digits(question).replace(/\bover and above\b/gi, "on top of"), view), own = all.filter((part) => !part.named.length || !part.numbers.length), words = own.map((part) => part.part).join(" , "), { pieces: now } = view.job;
  if (!own.some((part) => /\d/.test(part.part)) || /\b(?:on top of|in addition to|besides) (?:the |our |my |your )?(?:price|total|fee|cost|bill)\b/i.test(words)) return null;
  const ORDER = `(?:the |our |my |your |these |those |this |that )?(?:${now}|(?:\\w+ )?order|that|this)\\b`, COUNT_BUT = COUNT.replace("(\\d{1,4})", `(?!${now}\\b)(\\d{1,4})`), find = (pattern) => Number(words.match(new RegExp(pattern, "i"))?.[1]) || null, other = (value) => (value && value !== now ? value : null);
  const wants = /\b(need|want|order|add|also|another|more|extra|take|put|get|for)\b/i.test(words) && !/\binstead\b/i.test(words);
  const added = other(find(`${COUNT_BUT}[^.?!]{0,40}?\\b(?:on top|in addition|beyond the)\\b`)) ?? other(find(`\\b(?:on top of|in addition to|beyond) ${ORDER}[^.?!]{0,40}?${COUNT_BUT}`))
    ?? other(find(`\\b${now} (?:uniforms |pieces |sets )?(?:plus|\\+|and another) ${COUNT_BUT}`)) ?? (wants ? other(find(`\\b(?:besides|apart from|next to|as well as) ${ORDER}[^.?!]{0,50}?${COUNT_BUT}`)) : null);
  const moved = own.map(({ part }) => (MONEY.test(part) || /\b(they|them|their)\b|\b(?:per|each|a) (?:piece|set|uniform)\b/i.test(part) ? null : Number(part.match(new RegExp(`\\b(?:${MOVES})\\b[^.?!]{0,25}?\\bto ${COUNT}`, "i"))?.[1] ?? part.match(new RegExp(`\\bdown to ${COUNT}`, "i"))?.[1]) || null)).find(Boolean);
  const from = plan?.order && /^\W*(?:(?:ok(?:ay)?|so)\b[, ]*)?(?:and|also|then|plus)\b/i.test(question) && !new RegExp(`\\b(?:${now}|order)\\b`).test(words) ? plan : null, pieces = added ? (from?.order.pieces ?? now) + added : other(moved); if (!pieces || pieces > 5000) return null;
  const days = Number(words.match(/\b(\d+) days?\b/i)?.[1]) || null;
  return { pieces, days: days ? (days !== view.job.days ? days : null) : from && from.order.days !== view.job.days ? from.order.days : null, without: from?.without ?? [], told: all.filter((part) => part.named.length === 1 && part.numbers.length).map((part) => part.named[0].id) };
}
