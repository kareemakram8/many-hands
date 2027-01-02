// What a length of time, a price for one or a word such as "less" in a message is about. Eight known errors (N-22 to N-29 in the
// failure register) had one cause: a word or a number was read without asking what it belongs to. Numbers of the order are in size.js.
// No AI, no imports, and nothing here changes the order.
const IF = /\b(if|suppose|supposing|imagine|assum\w+)\b/i;

// ---- time that has passed ----
// "Open for a week", "3 days ago", "two weeks old": no date of an order.
const SPAN = "(?:\\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|a few|several|some|a couple of)[ -](?:days?|weeks?|months?|nights?)";
const PASSED = [`\\b(?:(?:about|over|almost|nearly|more than) )?${SPAN} (?:ago|old|back|passed|have passed|has passed|gone by)\\b`, `\\b(left|away|gone|open|opened|closed|waited|waiting|offline|absent|forgot\\w*|untouched|asleep|ill|sick|travel\\w*)\\b([^.?!;]{0,40}?)\\b(?:for|since|over)\\b(?: (?:the last|the past|about|over|almost|nearly|more than))? ${SPAN}\\b`,
  `\\b(since \\w+),? (?:about )?${SPAN}\\b`, `\\b(?:it has|it['’]s|has) been (?:(?:about|over|almost) )?${SPAN}\\b`, `\\bafter ${SPAN} (?=of\\b|away\\b|i\\b|we\\b|without\\b|offline\\b)`, `\\b(?:the last|the past) ${SPAN}\\b`].map((pattern) => new RegExp(pattern, "gi"));
export const withoutPast = (question) => { const rest = PASSED.reduce((left, pattern) => left.replace(pattern, (_, first, second) => (typeof first === "string" ? `${first}${typeof second === "string" ? second : ""}` : " ")), String(question)); return rest === String(question) ? question : rest.replace(/\s+/g, " ").trim(); };
export const timePassed = (question) => withoutPast(question) !== question;
// "Are those holds surely still there?" We know only what we saw at the last checks.
const HOLDS = /\b(hold|holds|holding|held|reserv\w*|set aside)\b|\bkeep\w* (?:our|my|the|these|those) (?:pieces|uniforms|place)\b|\b(?:my|our) pieces\b/i, DOUBT = /\b(surely|guarantee\w*|still there|for certain|someone else|somebody else|other (?:customers?|buyers?)|another (?:customer|buyer|client|order)|yesterday|last (?:night|week|month))\b|\b(?:gave|given|sold|giving)\b[^.?!]*\b(?:my|our|the) pieces\b/i;
export const doubtsHold = { test: (question) => HOLDS.test(question) && (DOUBT.test(question) || timePassed(question)) };

// ---- the price of one uniform ----
const ONE = "(?:uniform|set|piece|child|pupil|student|kid|head)", EACH = new RegExp(`\\b(?:per|(?:for |of )?(?:one|1|a|a single|each|every)) ${ONE}\\b|\\bapiece\\b`, "i"), COSTS = /\b(cost\w*|prices?|pay|much|comes? to|expensive)\b|\bwhat (?:is|was|would) (?:it|that|this)\b/i;
export const unitPrice = { test: (question) => EACH.test(question) && COSTS.test(question) && !IF.test(question) && !/\b\d{2,4}(?: EGP| pounds?)? (?:per|a|for (?:a|one|each)|each|apiece)\b/i.test(question) && !/\b(which|who|whose|compare|cheapest|lowest|at most|more than|budget|limit)\b/i.test(question) };
export const withoutUnit = (question) => (unitPrice.test(question) ? question.replace(new RegExp(EACH.source, "gi"), " ") : question);
export const eachOne = (total, pieces) => `EGP ${(total / pieces).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ---- did my order change? ----
// A question about the order, and no wish to change it.
const QUESTION = /^\W*(?:(?:so|and|but|wait|ok(?:ay)?)\b[, ]*)*(?:has|have|did|does|do|is|are|was|were|will)\b/i, CHANGED = /\b(shr[aiu]nk\w*|small\w*|less|fewer|reduc\w*|chang\w*|drop\w*|cut|down|lower\w*|grow\w*|grew|bigger|larger|still)\b/i;
export const orderChanged = (view) => ({ test: (question) => QUESTION.test(question) && !IF.test(question) && CHANGED.test(question) && (/\b(?:my|our|the) (?:\w+ )?(?:order|quantity|number(?: of (?:uniforms|pieces|sets))?)\b(?! (?:page|form|number))/i.test(question) || /\b(?:i|we) (?:will |still )?(?:get|receive|have)\b[^.?!]*\b(?:fewer|less|smaller)\b/i.test(question) || new RegExp(`\\bstill\\b[^.?!]*\\b${view.job.pieces}\\b`).test(question)) && !/\b(offer|total|price|approv\w*)\b(?! change)/i.test(question.replace(/\bprice change\b/gi, "")) });

// ---- old terms of a workshop ----
const BACK = /\b(put|bring|give|get|take|go|going|use|restore|return|undo|revert|reverse|insist|honou?r|stick|want)\b/i, OLD = /\b(old|earlier|original|first|previous|before|beginning|back|again|promised)\b|\b(?:undo|revert|reverse)\b/i, TERMS = /\b(quotes?|prices?|terms|offer|numbers?|conditions?|increase|promise\w*|\d{2,4})\b/i;
export const wantsOldTerms = { test: (question) => BACK.test(question) && OLD.test(question) && TERMS.test(question) && !/\bnew\b|\bwhat if\b|\bapprov\w*|\bdays?\b/i.test(question) && !/^\W*(why|what|which|who|when|how|where)\b/i.test(question) };

// ---- "the best price" ----
// The same question as "the lowest total", in the words that people use. The best price of one workshop is another question.
export const bestPrice = { test: (question) => !/\b(which|who|whose)\b/i.test(question) && !EACH.test(question) && (/\bbest (?:possible )?(?:price|deal|offer|total)\b/i.test(question) || /\b(nobody|no one|anybody|anyone|somebody|someone|nothing|anything)\b[^.?!]*\b(for less|beat|beats|cheaper|lower|under|below|undercut\w*)\b/i.test(question)) };


// Questions about holds, the order, old terms and prices that only our record can answer: no words of a model take the place of ours.
export const onlyOurs = (question, view) => doubtsHold.test(question) || timePassed(question) || unitPrice.test(question) || orderChanged(view).test(question) || bestPrice.test(question) || (view.partners.some((partner) => partner.change || partner.answer === "left") && wantsOldTerms.test(question));
