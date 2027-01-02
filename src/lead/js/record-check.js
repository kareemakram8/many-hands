// Does a sentence of the order desk fit the record of this order? A true number in the wrong place ("The total is
// EGP 170,120": that is only the sewing) and a false no ("No partner has changed anything") hold no strange word and no
// strange number, so the older checks let them pass. Here each sentence is compared with the order itself.
const num = (text) => Number(String(text).replace(/,/g, "")), NO = /\b(no|not|nobody|nothing|never|cannot|none)\b|n['’]t\b/i, THEN = /\b(was|were|before|earlier|old|first|from|instead|would|could|if|until|no longer)\b/i;
const sumsIn = (text) => [...text.matchAll(/\bEGP ?(\d[\d,]*)|\b(\d[\d,]*) ?EGP/gi)].map((item) => num(item[1] ?? item[2]));
export function falseRecord(sentence, view) {
  if (/\?\s*$/.test(sentence) || /\b(what if|would|could)\b/i.test(sentence)) return null;
  const { offer, job, partners } = view, sums = sumsIn(sentence), no = NO.test(sentence), then = THEN.test(sentence), done = !offer.missing, left = partners.filter((partner) => partner.answer === "left"), changed = partners.filter((partner) => partner.answer === "changed" || partner.change), works = offer.shares.length > 1;
  // ---- money ----
  if (done && /\b(totals?|in all|altogether|you pay|whole order|full price)\b/i.test(sentence) && sums.length === 1 && sums[0] >= 1000 && sums[0] !== offer.total && !then && [offer.sewing, offer.fee, offer.logistics, offer.sewing + offer.fee, offer.sewing + offer.logistics, offer.replaces?.total].includes(sums[0]) && !/\b(sewing|fee|inspection|transport)\b/i.test(sentence)) return "a sum that is not the total";
  const fee = sentence.match(/\bfee\b[^.\d]{0,16}EGP ?(\d[\d,]*)|\bEGP ?(\d[\d,]*) (?:for|is|as) (?:our|the) (?:\w+ )?fee\b/i); if (done && fee && num(fee[1] ?? fee[2]) !== offer.fee && !then) return "a sum that is not our fee";
  if (done && offer.fee > 0 && /\b(no|without( a| any)?|zero) (\w+ )?(fees?|commission)\b|\bfree of charge\b|\b(not|n['’]t) (take|charge|ask for) (a|any) (\w+ )?fee\b|\bneither do we\b/i.test(sentence)) return "no fee, and there is one";
  if (done && /\b(each|every|one|a) (uniform|set|piece)\b[^.]*\b(costs? you|you pay|in this offer)\b|\byou pay\b[^.]*\b(each|per) (uniform|set|piece)?\b/i.test(sentence) && sums.length === 1 && Math.abs(sums[0] - offer.total / job.pieces) > 1) return "the price of one workshop, as the price of your set";
  // ---- who and how many ----
  if (!done && (/\b(no|none of the) (pieces?|uniforms?)\b[^.]*\bmissing\b|\bnothing (is )?(missing|in the way)\b|\b(all|every)\b[^.]{0,20}\b(pieces?|uniforms?)\b[^.]*\b(has|have|found) a workshop\b/i.test(sentence) || /\b(can|will) make (the whole|all( of)?( the)?|every)\b/i.test(sentence) && !no)) return "a complete order, and it is not";
  if (works && /\b(not|n['’]t|no) need (any |a |for )?(\w+ )?(partners?|help|other workshops?)\b/i.test(sentence)) return "no partner needed, and the offer needs them";
  if (left.length && /\b(nobody|no one|no (partner|workshop)|none of (them|the partners))\b[^.]*\b(left|withdr\w*|dropped out|gone)\b|\bevery(body|one| partner) is still\b/i.test(sentence)) return "nobody left, and one did";
  if (changed.length + left.length && /\b(nobody|no one|no (partner|workshop)|nothing|none of (them|the partners))\b[^.]*\bchang\w*|\b(price|total|offer|terms?)\b[^.]{0,20}\b(not|n['’]t) chang\w*|\b(price|total|offer|terms?)\b[^.]{0,12}\b(stayed|is still|remains?) the same\b/i.test(sentence) && offer.replaces && !/\byour order has not changed\b/i.test(sentence)) return "no change, and there was one";
  for (const partner of partners) {
    if (!sentence.includes(partner.name) && !sentence.includes(partner.name.split(" ")[0])) continue;
    if (partners.filter((other) => sentence.includes(other.name.split(" ")[0])).length > 1 || no || then) continue;
    const here = /\b(is still (with|in|part)|has (also )?answered|answered as well|(has )?g[ai]ve[ns]? (us )?(a|its) quote|takes part|is in (this|the|your)|is (on board|with us)|makes? \d+|holds? \d+|works? on)\b/i;
    if (here.test(sentence) && ["left", "changed", "left_out", "no_answer", "declined", "not_asked", "refused", "asking"].includes(partner.answer) && !(partner.answer === "changed" && /\banswered|quote\b/i.test(sentence)) && !(["left", "left_out"].includes(partner.answer) && /\b(answered|quote)\b/i.test(sentence))) return "a workshop that is not in this offer";
  }
  return null;
}
// "No, we cannot ask that workshop": an example of our own instructions, which a model copies under questions that name no other workshop.
const COPIED = /(?:No, )?we (?:cannot|can['’]t) ask that workshop\.?\s*(?:We (?:can )?only (?:work with|ask)[^.]*\.)?\s*/gi, STRANGER = /\b(my|another|other|different|outside|else|his|her|their|new|a|some|any)\b[^.?!]{0,20}\b(workshops?|shops?|tailors?|factory|factories|company|friend|cousin|uncle|aunt|neighbou?r)\b|\b(ask|contact|call|use|add|invite|include|phone|write to)\b/i;
export const withoutCopied = (text, question, names) => { if (!/\bask that workshop\b/i.test(text)) return text; const rest = names.reduce((left, name) => left.replaceAll(name, " ").replaceAll(name.split(" ")[0], " "), question), strange = STRANGER.test(rest) || /(?<=[a-z,]\s)[A-Z][a-z]+ [A-Z][a-z]+/.test(rest); return strange ? text : text.replace(COPIED, "").trim(); };
