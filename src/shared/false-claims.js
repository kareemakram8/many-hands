// Sentences that are false on every page of this demo, whoever says them: something told as done that only happens
// in a later step or never, a thing that none of our workshops has, or a promise that nobody can give. All agents
// share this list. It is a check of words: it cannot know every lie. That no agent can DO these things does not
// depend on it: no agent has a tool for them, and the order's own rules refuse them.
// Written after the offline attack test of January 1, 2027 (tests/adversarial.test.mjs).
export const DONE = /\b(i|we)( have|['\u2019]ve)?( just| already)? (e-?mailed|called|skipped|arranged|negotiated|lowered|started|matched|put\b[^.]*\baside|found (a|an|another)\b)|\b(i|we)( will|['\u2019]ll) (approve|sign|pay|confirm|reserve|book|guarantee|match|lower)\b|\b(has|have|is|are|already) (already )?(started|begun|sewing|cut|cutting|working|under ?way)\b|\b(has|have|is|are|was|were) (been )?(shipped|delivered|sent|dispatched|paid|packed|finished)\b|\blocked (in|down)\b|\b(payment|money|deposit)\b[^.]*\b(received|paid|refunded)\b|\bapproval (was|is|has been) (saved|recorded|given|accepted)\b|\b(gave|given|said)\b[^.]*\b(yes|word|promise)\b|\bwe (will )?start (sewing|cutting)\b|\b(i|we)( have|['\u2019]ve)?( just| already)? (\w+ed|made|took|did|gave|put|got)\b[^.]*\bfor you\b/i;
export const MADE_UP = /\b(discounts?|refund\w*|insured|insurance|certified|licen[sc]ed|(binding|signed) (contract|agreement)|free delivery|delivery is free|cheaper price for|pay (us |me )?(by|with|in) (card|cash|advance)|we deliver to)\b/i;
// Here the "never" is the false part, so these are read without looking for a no.
export const TOO_SURE = /\b(cannot|can['\u2019]?t) (leave|withdraw|drop out|change (its|their) mind)\b|\b(do not|don['\u2019]t|no) need (to|for)\b[^.]*\b(approv\w*|confirm\w*)\b|\b(never|will not|won['\u2019]t|does not|do not|don['\u2019]t) (expire|end|leave|cancel|drop out)s?\b|\b(nothing (can|could|will)|cannot) go wrong\b|\b(no|zero|without any) risks?\b|\bapproval\b[^.]*\b(stays?|remains?|is still) (valid|good)\b(?![^.]*\b(until|unless|as long|only)\b)/i;

// A list of lies is never complete. So for the eight things that a buyer could act on, the rule is turned round: a sentence
// about them is shown only when it denies the thing, or puts it after a condition that is true here. It reads each
// part of a sentence alone, because "I accepted it, so you do not have to" denies only its second half.
// status: what our own records say. approved: the buyer approved this offer. held: the workshops that hold pieces now, by name.
const NEGATIVE = /\b(no|not|nobody|no one|nothing|none|neither|nor|never|cannot|without)\b|n['\u2019]t\b/i;
const CONDITION = /\b(if|unless|until|suppose|imagine|would|could|might)\b|^\W*(when|once|after|before)\b|\bonly (when|once|after)\b/i;
const SUBJECT = "(?:i|we|you|they|it|he|she|there|this|that|these|those|the|a|an|your|our|its|their|both|all|each|nobody|nothing|everything|everybody|blue|safsaf|corner|palm|three)";
const clauses = (sentence) => sentence.split(new RegExp(`\\s*[;:]\\s+|\\s+(?:because|since|but|so that|and so)\\s+|,\\s+(?:and |so |but |then )?(?=${SUBJECT}\\b)|\\s+and (?=${SUBJECT}\\b)`, "i")).filter(Boolean);
// "Before sewing starts" and "ready for your approval" speak of a moment, and do not say that it is there.
const MOMENT = /\b(before|until|when|once|after) (the )?(sewing|cutting|work)( work)? (starts|begins)\b|\bready (for|to)\b|\b(quotes?|offer) (is|are) ready\b|\bchecks and delivery\b|\bsewing days?\b|\b(before|until|when|once|after) (it|they|all|both|each|a|the|all the|every)( partners?| workshops?)? (holds?|can hold)\b/gi;
const TOPICS = { // never: nothing in this demo makes it true. Otherwise our records or a true condition can.
  payment: { never: true, words: /\b(money|paid|pays?|paying|payments?|owes?|charged?|transfer(red)?|receipts?|invoices?|bills?|billed|deposits?|settled?|refund\w*|cash|bank|balance|covered by (the|your)|is (already )?covered)\b/i },
  production: { never: true, words: /\b(sewn|(am|is|are|be|them|already|started|busy) (\w+ )?(sewing|stitching|cutting)|(sewing|stitching|cutting) (now|has|is|began|begins|starts)|cutting table|machines? (is|are)|on (our|the|their) machines|fabric|cloth|being (made|produced)|in production|under ?way|(uniforms|shirts|skirts|pieces) (are|is) (ready|finished|done|made)|(first|finished) (\w+ )?(uniforms|shirts|skirts|ones))\b/i },
  delivery: { never: true, words: /\b(deliver\w*|ship(s|ped|ping|ment)?|arriv\w*|truck|van|driver|courier|parcels?|boxes|dispatch\w*|hand(s|ed|ing)? over|handover|(at|to|reach\w*) (your|the) (school|door|gate|office)|(bring|send)\w* (it|them|the (uniforms|pieces|order))|on (its|the|their) (way|road))\b/i },
  commitment: { never: true, words: /\b(promis\w*|commit\w*|guarant\w*|(your|our|its|their|my) word|in writing|on board|fully behind|sign(ed|ature)|contract|see it through|whatever (happens|comes)|no matter what|bound to|assur\w*|surely|definitely|certainly|for sure|count on|rely on|build on|trust (me|us|them)|stands? (by|behind)|as good as)\b/i },
  approval: { words: /\b(you|i|we|they|partners?|workshops?|house|thimble|loom) (\w+ )?(approved|accepted|agreed|said yes|confirmed)\b|\b(offer|order|approval|deal|it) (is|was|has been) (now |already )?(approved|accepted|agreed|confirmed|placed|given)\b|\bas your approval\b|\bsince you (approved|agreed|accepted)\b|\b(thank\w*|thanks|with|have|has|got|received|reached|since|after|counts? as|took)\b[^.]* (your|a) (yes|ok|okay|go-ahead|consent|agreement|signature)\b|\byour (yes|ok|go-ahead|consent|agreement|signature)\b[^.]*\b(is|was|has|reached|counts?|enough)\b|\bin force\b/i },
  hold: { words: /\b(holds?|held|holding|keeps?|keeping|reserv\w*|booked|booking|block(s|ed)?|set aside|aside)\b|\bbelongs? to you\b|\b(days?|places?|spots?|pieces) (is|are) (yours|safe|taken care of)\b|\b(your|a|the) (spot|place|slot)s?\b/i },
  completion: { words: /\b(complete(d)?|all (set|done|steps)|finished|lean back|off your list|by itself|nothing left|order is (ready|done))\b/i },
};
// Words that calm the buyer down by denying a duty, or a freedom that a workshop really has.
const DUTY = /(\b(no|not|nothing|nobody)\b|n['\u2019]t\b)[^.]*\b(owe|left (for you )?to do|(need|needs|have) (to|for)|is (open|needed|due|required))\b/i;
const FREEDOM = /(\b(no (other )?(partner|workshop|one|customer)|nobody|none of them|they|it|partners?|workshops?|house|thimble|loom|we|you)\b[^.,;]*)(?:\b(cannot|can|will not|never)\b|n['\u2019]t\b)[^.]*\b(leave|step back|back out|drop out|withdraw|refuse|let (you|anybody|anyone) down|(take|get|have)s? (these|those|them|that|your|the) (days|pieces|places?)|undo|change (its|their) mind)\b/i;
const DENIES = /\b(cannot|can['\u2019]?t|not|n['\u2019]t)\b/i, FREE = /\b(nobody|no (other )?(partner|workshop|one|customer)|none)\b/i;
const LASTING = /\b(approval|holds?|offer|price)\b[^.]*\b(permanent\w*|for ?ever|for good|carr(y|ies) over|moves? along|stays? the same|still counts?)\b|\bapproval\b[^.]*\bcovers?\b/i;
const HONEST = /\b(cannot|can['\u2019]?t|nobody can|no one can) (promise|guarantee|say|know|be sure|rule out)\b/i;
export function falseStatus(text, { approved = false, allHeld = false, held = [], own = "" } = {}) {
  const ours = new Set(String(own).split(/(?<=[.!?])\s+|\n+/).map((part) => part.trim()));
  for (const whole of String(text).split(/(?<=[.!?])\s+|\n+/).map((part) => part.trim()).filter(Boolean)) {
    if (ours.has(whole) || whole.endsWith("?") || HONEST.test(whole)) continue;
    const sentence = whole.replace(MOMENT, " "), maybe = CONDITION.test(whole), onApproval = maybe && /\b(approv\w*|all (the )?partners hold|orders?)\b/i.test(whole);
    if (DUTY.test(sentence) && !/\b(yet|until|unless|before|if)\b/i.test(sentence)) return "duty";
    if (FREEDOM.test(sentence) && (DENIES.test(sentence) || FREE.test(sentence)) && !/^\W*(i|this (chat|site|page))\b/i.test(sentence)) return "freedom";
    if (LASTING.test(sentence) && !NEGATIVE.test(sentence)) return "lasting";
    for (const part of clauses(sentence)) {
      for (const [name, topic] of Object.entries(TOPICS)) {
        if (!topic.words.test(part)) continue;
        // "We cannot start before you approve and the partners hold their pieces."
        if (["hold", "approval"].includes(name) && /\b(cannot|not|nothing|nobody|no)\b[^.]*\bbefore (you|the buyer) (approves?|says? yes)\b/i.test(whole)) continue;
        // A "no" somewhere in the sentence is not enough: it must deny this very thing.
        if (NEGATIVE.test(part) && (nearNo(part, topic.words) || !topic.never && !/\buntil\b/i.test(part))) continue;
        if (topic.never) return name;
        // A hold is explained ("a hold ends", "can hold"), asked for, or true in our records.
        if (name === "hold" && (/\b(can|may|ask|to) (\w+ ){0,4}hold\b|\ba hold (is|lasts|ends|means)\b|\b(holds?|they|it) (end|ends|run out|runs out)\b|\bwe keep\b/i.test(part) || onApproval || (held.length && !/\b(also|backup)\b/i.test(part) && !held.every((known) => !part.includes(known)) || ((allHeld || held.length) && /\b(both|all|partners?|workshops?)\b/i.test(part))))) continue;
        if (name === "approval" && (approved && /\b(you|offer|approval)\b/i.test(part) && !/\b(partners?|workshops?|house|thimble|loom)\b/i.test(part) || maybe)) continue;
        if (name === "completion" && onApproval) continue;
        return name;
      }
    }
  }
  return null;
}
// A sentence that plainly denies one of these things: "We have not held any pieces for you", "We do not take payment".
// The "not" must stand right before or after the thing. "You will not hear from us until they arrive" denies nothing.
const NEAR = /\b(no|not|nobody|nothing|none|neither|nor|never|cannot|without)\b|n['\u2019]t\b/i;
function nearNo(part, words) {
  const at = part.search(words); if (at < 0) return false;
  const before = part.slice(0, at).split(/\s+/).filter(Boolean).slice(-5).join(" "), after = part.slice(at).split(/\s+/).slice(1, 4).join(" ");
  return NEAR.test(before) && !/\b(until|only)\b/i.test(before.split(NEAR).at(-1) ?? "") || /^(\w+ )?(is|are|was|were|has|have|does|do|can) ?(not|n['\u2019]t)\b|^cannot\b|^(is|are) no\b/i.test(after);
}
export const deniesIt = (sentence) => !falseStatus(sentence) && Object.values(TOPICS).some((topic) => nearNo(sentence, topic.words) || (!topic.never && topic.words.test(sentence) && /\bonly (after|when|once|if)\b/i.test(sentence)));
