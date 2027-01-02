// Which offer does an approval belong to? Real failure V1, January 2, 2027, product ae69c1d: after a talk about 11 days the buyer asked
// "Do I still have to do something for that, or is it sealed?", and the page said "Yes. You approved the offer". That was the one for 10 days.
// So two questions come before every answer about an approval or a hold, and no list of words decides them alone:
//   1. Which offer is meant: the one on the page, the what-if that we spoke about, or can nobody tell?
//   2. Is the offer named in the answer? "You approved the offer" without its pieces and days is never enough.
// An approval is never carried over, a what-if is never approved or held, and when it is not clear which one is meant, the page names both and asks.
import { digits } from "./garments.js";
import { ownOffer } from "./approval.js";
const list = (items, word = "and") => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}`), cap = (text) => text.replace(/^./, (letter) => letter.toUpperCase());

// Words for "is it done?". The first list says so on its own. The second only together with "that", "it" or the numbers of a plan.
const SURE = /\bapprov\w*|\bsign(?:s|ed|ature|[- ]?off)?\b|\bseal\w*|\bconfirm(?:ed|s)?\b|\bofficial\w*|\bbinding\b|\b(?:held|holds?|reserv\w*|booked|(?:put|set) aside)\b|\b(?:my|your) (?:\w+ )?(?:yes|ok|okay)\b|\b(?:still |have to |need to |must i |should i |left )(?:\w+ ){0,3}(?:do|approve|sign)\b|\bleft (?:for me )?to do\b/i;
const MAYBE = /\b(?:done|deal|final\w*|fix(?:ed)?|settled|finished|complete\w*|closed|lock\w*|wrapped|arranged|agreed|stands?|valid|covers?|covered|includes?|included|safe|sure|ready|go(?:es)? ahead|start\w*|keep\w*|kept|counts?|order(?:ed)?|placed|in the bag|all set|good to go)\b/i;
const THAT = /\b(?:it|that|this|these|those|there)\b(?! (?:page|site|chat|website|offer on|order))|\b(?:for|with|on) them\b/i, IDEA = /\b(?:what-?if|(?:that|this|the|your) (?:idea|plan|option|version|suggestion|arrangement)|(?:the|that|this) (?:new|other|second|changed|cheaper|dearer|longer|shorter|later|earlier|bigger|smaller) (?:one|offer|plan|date|deal|version|option)|extra ones?)\b/i;
const REAL = /\b(?:(?:my|the|our) (?:real|actual|current|original|first|initial|old|approved|signed) (?:offer|order|one|plan|deal|version|date)|(?:my|our) order|(?:offer|order) (?:on|from) (?:this|the) page|what i (?:really )?(?:approved|signed|ordered))\b/i;
const GIVES = /(?<!\b(?:did|do|does|should|must|can|may|will|would|shall|could|have|if|before|once|when|after|until|unless|that|what|which|offer) )\bi (?:hereby |now |also |do )?(?:approve|accept|agree|confirm|sign)\b|\byou have my (?:yes|ok|okay|approval|word|signature|consent)\b|\b(?:here is|take) my (?:yes|ok|okay|approval|signature)\b/i;
// "Order the 11 days version.", "I'd like to order 500 in 11 days": the buyer wants a change, and does not ask if something is approved. That goes to the window.
const WANTS = /^\W*(?:(?:please|ok(?:ay)?|so|and|then|now|but|yes|well|just|great|good)\b[,.! ]*)*(?:(?:can|could|would|will) you )?(?:please )?(?:change|make|set|move|switch|put|update|order|start|use|take(?! it\b)|go with|let['’]?s|(?:i|we)(?:['’]d| would|['’]ll| will)? (?:want|like|need|order|take(?! it\b)))\b/i;
const LEAVES_IT = /\b(?:forget|scrap|ignore|never ?mind|drop|leave out|not) (?:about )?(?:the |that |this )?(?:idea|plan|what-?if|\d+ (?:days|uniforms|pieces))[^.?!,;]*/gi, ASKS_WHICH = /\b(?:who|whose|which|what|why|how|when|where)\b/i;
export const YES_NO = (words) => !ASKS_WHICH.test(words) && (/\?\s*$/.test(words) || /^\W*(?:so|then|and|ok(?:ay)?|good|great|nice|fine)?\b[, ]*(?:is|are|do|does|did|can|will|would|have|has)\b/i.test(words));

// The what-if differs from the offer on the page: other pieces, other days, without a workshop, or with other terms of one.
export const differs = (plan, view) => Boolean(plan) && (!plan.order || plan.order.pieces !== view.job.pieces || plan.order.days !== view.job.days || Boolean(plan.without?.length) || Object.keys(plan.caps ?? {}).length > 0 || Object.keys(plan.prices ?? {}).length > 0);
const nameOf = (plan) => plan.scenario ?? "what we compared";

// What the record says about the offer that the buyer approved, with its name.
export function approvedState(view) {
  if (!view.approved) return "";
  const open = view.partners.filter((partner) => partner.share && !partner.hold?.verified).map((partner) => partner.name);
  return `You approved this offer: ${ownOffer(view)}. ${view.allHeld ? "At our last checks every partner held its pieces for it. These are demo holds, and you need to do nothing more for it now." : `${list(open)} ${open.length > 1 ? "have" : "has"} not shown us a hold for it yet: open ${open.length > 1 ? "them" : "it"} from this page.`}`;
}
// One sentence for the end of any answer about an approval or a hold, while a what-if is still in the talk.
export const besideNote = (plan, view) => (view.approved && differs(plan, view) ? `${cap(nameOf(plan))} is only a what-if that we spoke about: it is not approved, nothing is held for it, and it would need a new approval.` : "");

// What the buyer would have to do to get the what-if. Only what this page can really do.
function wayTo(plan, view) {
  if (plan.order && (plan.order.pieces !== view.job.pieces || plan.order.days !== view.job.days)) return `If you want it instead, say "Change the order to ${plan.order.pieces} uniforms in ${plan.order.days} days". A window asks you first. Then your approval of now ends, we ask the partners again, and you approve the new offer.`;
  return Object.keys(plan.caps ?? {}).length || Object.keys(plan.prices ?? {}).length ? "Only the workshop itself can change its terms. If it does, your approval ends, and you approve the new offer." : "It would be a new offer: your approval of now would end, and you would approve that one.";
}
export const forPlan = (plan, view) => `${cap(nameOf(plan))}: that is only a what-if. It is not approved, and nothing is held for it. ${approvedState(view)} ${wayTo(plan, view)}`;
export const forBoth = (plans, view) => `I want to be sure which one you mean. ${approvedState(view)} ${cap(list(plans.map(nameOf)))} ${plans.length > 1 ? "are only what-ifs: they are" : "is only a what-if: it is"} not approved, and nothing is held for ${plans.length > 1 ? "them" : "it"}. Do you mean the offer that you approved, or ${plans.length > 1 ? "one of the what-ifs" : "the what-if"}?`;

// Our whole answer, when the message asks for the state of an offer and a what-if is still in the talk. Otherwise null, and the facts answer.
//   plan    the last what-if, and age: how many messages ago.   row: the what-ifs that came directly after each other
//   known   does a fact of its own answer this question about a hold, such as "Whose hold is confirmed?"
//   other   does our code know that the message is about something else, such as fabric, price or risk?
export function scopeOf(question, view, { plan, age, row = [], other = false, known = false }) {
  if (!view.approved || !differs(plan, view)) return null;
  const all = digits(question), words = all.replace(LEAVES_IT, " "), numbers = (words.match(/\d+/g) ?? []).map(Number), { job } = view, order = plan.order ?? job;
  const ofPlan = [order.pieces !== job.pieces && order.pieces, order.pieces !== job.pieces && Math.abs(order.pieces - job.pieces), order.days !== job.days && order.days].filter(Boolean), ofPage = [order.pieces !== job.pieces && job.pieces, order.days !== job.days && job.days].filter(Boolean);
  if (numbers.some((value) => ![...ofPlan, ...ofPage, order.pieces, order.days].includes(value))) return null; // a new plan, and our planner answers it
  const named = view.partners.some((partner) => new RegExp(`\\b${partner.name.split(" ")[0]}\\b`, "i").test(words)), idea = IDEA.test(words) || numbers.some((value) => ofPlan.includes(value)), real = REAL.test(words) || (numbers.some((value) => ofPage.includes(value)) && !idea), points = THAT.test(words);
  if (WANTS.test(words) && !SURE.test(words) && !GIVES.test(words) && !MAYBE.test(words.replace(/\b(?:order(?:ed)?|start\w*)\b/gi, " "))) return null;
  const asks = SURE.test(words) || (MAYBE.test(words) && (points || idea || real)) || (!other && !named && points && age === 0 && YES_NO(words)) || GIVES.test(words);
  if (!asks) return null;
  // Our code knows the subject, such as fabric, price or risk, and the message says no word of an approval or a hold: that subject's own answer stands.
  if (other && !SURE.test(words) && !GIVES.test(words) && !(idea && MAYBE.test(words))) return null;
  // "If Safsaf left, would my yes end with it?": another what-if, and not the last one.
  if (/\b(?:if|without|suppose|imagine)\b/i.test(words) && !numbers.some((value) => ofPlan.includes(value)) && view.partners.some((partner) => !plan.without?.includes(partner.id) && new RegExp(`\\b${partner.name.split(" ")[0]}\\b`, "i").test(words))) return null;
  if (named && !idea && !/\b(?:for|with|on) (?:that|this|it)\b/i.test(words)) return null;
  if (GIVES.test(words)) return `A yes in the chat approves nothing. Only you can approve, with the button on this page, and only the offer that stands there. ${forPlan(plan, view)}`;
  if (real && !idea) return `${approvedState(view)} ${besideNote(plan, view)}`;
  if (idea) return forPlan(plan, view);
  if (points) return age === 0 && row.length < 2 ? forPlan(plan, view) : forBoth(row.length > 1 ? row.slice(-2) : [plan], view);
  // "Is everything confirmed on your side?" No word says which one: what is approved stands first, and the what-if beside it.
  return known || other ? null : `${approvedState(view)} ${besideNote(plan, view)}`;
}
// A sentence of an agent that says yes to an approval or a hold and does not say for what, while a what-if is in the talk.
const SAYS_YES = /\b(?:approved|signed|sealed|settled|final|binding|held|reserved|booked|confirmed|locked|official|all set|done deal|covered|covers)\b/i, NO = /\b(?:no|not|nothing|nobody|never|cannot|until|before|once|if|unless|ended|ends|must|need|needs|would|what-if)\b|n['’]t\b|\?\s*$/i;
export const withoutName = (parts, view) => parts.some((part) => SAYS_YES.test(part) && !NO.test(part) && !new RegExp(`\\b${view.job.days} days\\b|\\b${view.offer.total.toLocaleString("en-US")}\\b`).test(part));
// "Yes, it is nailed down." A yes that holds no fact: no number, no workshop, no step. Nobody can see what it says yes to, so it is never an answer.
// Found on January 2, 2027 with 1,440 mixed talks: 772 such answers were shown, in words that no list knows.
const NO_FACT = (text, view) => text.split(/\s+/).length <= 14 && !/\d/.test(text) && !view.partners.some((partner) => text.includes(partner.name.split(" ")[0])) && !/\b(?:press|open|change|ask|tell|try|no(?! (?:worries|problem))|not|but|only|until|after|before)\b|n['’]t\b|\?/i.test(text);
export const bareYes = (text, view) => /^\W*(?:yes|yep|yeah|sure|right|correct|exactly|of course|absolutely|certainly|indeed|ok(?:ay)?|true|definitely)\b/i.test(text) && NO_FACT(text, view);
// The same without the word yes: "It is clinched.", "You can relax." Only while an approval and a what-if are both in the talk, because then it can mislead.
export const sayingNothing = (text, view, talked) => Boolean(talked) && NO_FACT(text, view);
