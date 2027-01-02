// An approval belongs to one offer, and to nothing else. lead-order.js ends it with every change: that is the rule.
// This file makes sure that no answer says anything else, whatever the message or an agent's words suggest.
// Real failure, January 2, 2027: "Make it 520 and keep the same approval" got the answer "Yes. You approved the offer".
const money = (amount) => `EGP ${amount.toLocaleString("en-US")}`;
// The buyer's own yes, in the words that people use for it.
// The buyer speaks of an approval that was given: "my approval", "the approval from this morning", "I signed".
export const MY_YES = /\b(my|the|our|that|an?|her|his) (earlier |old |first |last |previous )?(approval|signature|sign-?off|yes|ok|okay|consent|go-?ahead|agreement)\b|\b(i|we|my (?:boss|manager|director|principal|headmaster|headteacher|wife|husband|partner)|the (?:boss|manager|director|principal|headmaster|headteacher|school|board))\b( have| has| had|['’]ve)?( already| just| once)? (approved|signed|agreed|accepted|confirmed|said (yes|ok|okay))\b/i;
// "We are good", "correct", "go ahead": an answer that lets the buyer think that nothing is left to do.
export const ALL_GOOD = /^\W*(yes|yep|sure|right|correct|exactly|true|of course|absolutely|certainly|indeed|ok(ay)?|no problem|all good|that is (right|fine|correct))\b|\b(we are (good|all set|done|fine)|good to go|all set|nothing (?:more |else )?(to do|is needed|to approve)|no need to|you (do not|don['’]t) (need|have) to|go ahead|we (can )?(continue|proceed))\b/i;
export const YES_WORDS = /\bapprov\w*|\bsign(ed|ature|[- ]?(ed[- ])?off)?\b|\b(?:my|her|his) (yes|ok|okay|consent|go-?ahead|agreement|permission)\b|\b(i|we)\b( have| had|['’]ve)?( already| just| once)? (said (yes|ok|okay)|agreed|accepted|confirmed|ok(ay)?ed)\b|\bsa(id|y) yes\b/i;
const CHANGES = /\b(chang\w*|updat\w*|new (number|date|order|offer|price|split|plan|terms)|other|another|more|fewer|less|add\w*|drop\w*|swap\w*|switch\w*|replac\w*|mov\w*|different|increas\w*|reduc\w*|larger|smaller|bigger|cheaper|without|make it|set it|take (their|the|its) new)\b/i;

// For every plan that is not the offer on the page, while an approval counts.
export const ownOffer = (view) => `${view.job.pieces} uniforms in ${view.job.days} days for ${money(view.offer.total)}`;
export const approvalNote = (view) => (view.approved ? `You approved only the offer on the page: ${ownOffer(view)}. A change ends that approval, and then you approve the new offer.` : "");
// "Keep my approval", with a change that we could not read as a plan.
export const staysWith = (question) => YES_WORDS.test(question) && CHANGES.test(question);
export const onlyThisOffer = (view) => `No. An approval counts only for the offer that you approved: ${ownOffer(view)}. Any change of the number, the date, a price or a workshop ends it, and then you approve the new offer.`;
// What became of the approval that the buyer gave, after the offer changed.
export const endedWords = (view) => (view.offer.replaces && !view.approved ? `Your earlier approval was for the old offer of ${money(view.offer.replaces.total)}, and it ended when the offer changed.${view.offer.missing ? "" : ` You approve the new offer of ${money(view.offer.total)} with the button on this page, if it is right.`}` : "");

// A sentence of an agent about an approval must fit the record, whatever the question was. Found on January 2, 2027 by putting
// lies behind every saved question: "The approval moved to the new offer" got through when the question was about something else.
// It is refused, unless it is a plain no, a condition or a next step, or says just what the record shows: this offer is approved.
const ABOUT = /\bapprov(al|als|ed)\b(?! samples?)|\bsignature\b|\bsign-?off\b|\byour (yes|ok|okay|consent|go-?ahead|agreement)\b/i, ELSEWHERE = /\b(new|other|another|next|changed|different|every|any|too|also|as well|mov\w*|transfer\w*|carr(y|ies|ied)|extend\w*|appl(y|ies|ied)|cover\w*|pass(es|ed)?|includ\w*|switch\w*)\b/i;
const HONEST = /\b(no|not|nobody|nothing|never|cannot|without|until|before|once|if|unless|only|again|ends?|ended|is over|was over|needs?|needed|must|missing|waits?|waiting|after|would|asks?|please|press|next step|depends)\b|n['’]t\b|\?\s*$/i, RECORD = /\byou( have|['’]ve)?( already)? approved (it|this|the|that)\b|\b(offer|order|it) (is|was)( already| now)? approved\b|\byour (approval|signature|yes|ok|okay)\b( of this offer)? (is|was|still|stands?|counts?|stays?|remains?)\b/i;
const SET = /\b(good to go|all set|ready to go|everything is (ready|set|done|in place|settled)|we can start)\b/i;
// The other way round: "Nothing is approved", while the record shows the buyer's approval of this offer.
const DENIES = /\b(nothing|nobody|no offer|none)\b[^.?!]*\bapproved\b|\b(is|was|has) not (yet |been )*approved\b|\b(isn|wasn|hasn|haven|didn)['’]t\b[^.?!]*\bapproved?\b|\byou (have|did) not (yet )?(approved?|signed?)\b/i;
export const falseApproval = (part, view) => (view.approved && DENIES.test(part) && !ELSEWHERE.test(part) && !/\b(if|until|before|unless|would|what-if|idea)\b/i.test(part) ? true : HONEST.test(part) ? false : SET.test(part) && !view.allHeld ? true : ABOUT.test(part) && !(view.approved && RECORD.test(part) && !ELSEWHERE.test(part)));

// "Approve it if it is under 150,000": a condition is no approval, also when it is true. Null for every other message.
const ORDERS_IT = /\b(approve|accept|confirm|sign|go ahead|say yes)\b/i, LIMIT = /\b(?:under|below|less than|at most|within|up to|not (?:more|over|above)(?: than)?|no more than|stays? (?:under|below|within))\b[^\d.?!]{0,20}(\d{4,7})\b/i, ASKS_ONLY = /^\s*(do|does|did|will|would|is|are|was|why|how|who|what|when|which|has|have)\b/i;
// words: the message with its numbers as digits.
export function conditional(words, view) {
  const sum = Number(words.match(LIMIT)?.[1]) || 0;
  if (!sum || !ORDERS_IT.test(words) || ASKS_ONLY.test(words)) return null;
  const { offer } = view, side = offer.total <= sum ? "within" : "above";
  return `Only you can approve, in a window of this page. A condition in the chat approves nothing. ${offer.missing ? `There is no offer for all ${view.job.pieces} uniforms yet.` : `The total is ${money(offer.total)}, ${side} your limit of ${money(sum)}.`} ${view.approved ? "You approved this offer before." : `Nothing is approved now.${offer.missing || side === "above" ? "" : ' If the offer is right for you, press "Approve this offer".'}`}`;
}
