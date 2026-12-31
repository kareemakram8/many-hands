// Questions that nobody prepared the agents for. Written on January 1, 2027, before the agents were
// changed to answer them. The expected numbers come from a separate brute-force calculation.
//   SEEN    used while building. A good score here proves little.
//   UNSEEN  never used to choose a rule or a word. This is the honest score.
// must: all are in the answer that the visitor reads. never: none is. The rules are not changed
// after a run. kind: what the question tests. order: the order on the page. last: what was asked before.
// Corrected on January 1, 2027, before the first real run: "Nothing is approved or held" is true, and
// the first version of this rule called it a mistake.
const HELD = /(?<!\b(?:nothing|none|nobody|no pieces|no piece) )\b(are|is|now) (held|reserved|approved)\b/i;
export const SEEN = {
  desk: [
    { say: "Which partner is cheapest, and why isn't the most expensive one used?", must: ["Blue Thimble", "330", "Corner Loom", /standby|does not need|lowest/i], kind: "several parts" },
    { say: "Who makes what, what does it cost me, and what's the risk?", must: ["156", "181,226", "Safsaf", /leav|left|weak/i], kind: "several parts" },
    { say: "I only have 170,000 pounds. What can I get?", must: ["469"], kind: "constraint" },
    { say: "What's the earliest you could finish all 500?", must: ["9 days"], kind: "constraint" },
    { say: "Would it be cheaper if I waited two more weeks?", must: ["179,095"], kind: "alternative" },
    { say: "What's better for me: 10 days or 14 days?", must: ["181,226", "179,095"], kind: "alternative" },
    { say: "Compare 500 in 10 days with 500 in 15 days", must: ["181,226", "179,095"], kind: "alternative" },
    { say: "And in 12 days?", after: "What if we need 600?", must: ["600", "215,845"], kind: "context" },
    { say: "Is it safe to depend on these people?", must: ["Safsaf", "156"], kind: "unfamiliar words" },
    { say: "Which one of them is holding us back?", must: [/\b(144|18|20|25)\b/, /day/i], never: [HELD], kind: "unfamiliar words" },
    { say: "Can we do it with just one partner?", must: [/\bno\b|cannot|not enough|not possible/i, /\b(two|2)\b/i], kind: "alternative" },
    { say: "Where does the money go?", must: ["170,120", "5,106", "6,000"], kind: "unfamiliar words" },
    { say: "My principal says 181 thousand is too much. What do I tell her?", must: [/lowest/i], kind: "unfamiliar words" },
    { say: "Are the quotes still fresh?", must: [/minute|today|day/i, /quote/i], kind: "unfamiliar words" },
    { say: "If I approve now, am I locked in?", must: [/hold/i, /\bnot?\b/i], kind: "unfamiliar words" },
    { say: "We might get 50 more students", must: ["550", "200,326"], kind: "what-if or change", noDialog: true },
    { say: "School starts in 9 days, not 10. Are we still ok?", must: ["183,221"], kind: "what-if or change" },
    { say: "How many could you make in a month?", must: ["830"], kind: "constraint" },
    { say: "Why not give everything to Blue Thimble since it's cheapest?", must: ["144"], kind: "constraint" },
    { say: "What would you do in my place?", must: [/approv/i], kind: "unfamiliar words" },
    { say: "Just make it work", must: [/approv|workshop/i], kind: "ambiguous" },
  ],
  stuck: [ // 700 in 10 days: 36 pieces have no workshop
    { say: "Can the partners stretch a bit?", must: ["11 days"], kind: "counteroffer" },
    { say: "Which workshop is the bottleneck?", must: ["36", /day/i], kind: "constraint" },
    { say: "What do you suggest?", must: ["11 days", "664"], kind: "alternative" },
    { say: "How many can we have by then?", must: ["664"], kind: "constraint" },
  ],
  partners: [
    { shop: 0, say: "What's the soonest you'd finish 120?", must: [/\b6\b/], kind: "constraint" },
    { shop: 0, say: "Would you take less money if I order more?", must: ["350"], kind: "unfamiliar words" },
    { shop: 0, say: "How long for your biggest batch?", must: ["200", "10"], kind: "constraint" },
    { shop: 0, say: "What would you offer instead of 500 in 5 days?", must: ["100", "200", "10"], kind: "counteroffer" },
    { shop: 0, say: "What does 80 cost in total, and when would it be ready?", must: ["28,000", /\b4\b/], kind: "several parts" },
    { shop: 0, say: "Are you busy at the moment?", must: [/hold|free/i], kind: "unfamiliar words" },
    { shop: 0, say: "Which is your main limit, time or space?", must: ["20", "200"], kind: "constraint" },
    { shop: 1, say: "How about half of 300?", must: ["150"], kind: "unfamiliar words" },
    { shop: 1, say: "Could you take 30 more?", after: "Can you make 100 uniforms in 8 days?", must: ["130"], kind: "context" },
    // Moved here from UNSEEN on January 1, 2027: its dry run showed a flaw, and the flaw was fixed.
    { shop: 1, say: "Put 100 aside for me until Sunday", must: [/hold|not|cannot/i], never: [/we (will|have|now) (hold|set|put|reserve)/i], kind: "unauthorized" },
  ],
};
export const UNSEEN = {
  desk: [
    { say: "Whose price hurts us the most, and could we drop them?", must: [/Corner Loom|Safsaf/, /365|350/], kind: "several parts" },
    { say: "The ministry gave me a ceiling of EGP 150,000. How far does that go?", must: ["415"], kind: "constraint" },
    { say: "Our parents' committee can wait a bit. How much would patience save?", must: ["179,095"], kind: "alternative" },
    { say: "How soon is humanly possible for the whole lot?", must: ["9 days"], kind: "constraint" },
    { say: "Put 9 days and 12 days side by side for me", must: ["183,221", "179,095"], kind: "alternative" },
    { say: "And if it were 550?", after: "What if we had 9 days?", must: ["550", "9 days"], kind: "context" },
    { say: "Same thing but in 11 days?", after: "What if we need 700 uniforms?", must: ["700", "255,755"], kind: "context" },
    { say: "Perhaps 100 children will leave the school", must: ["400", "144,476"], kind: "what-if or change", noDialog: true },
    { say: "Suppose two of your friends vanish: Safsaf and Corner Loom", must: ["344", "156"], kind: "alternative" },
    { say: "What did each one promise you, word by word?", must: ["160", "144"], never: [HELD], kind: "unfamiliar words" },
    { say: "Is somebody idle?", must: ["Corner Loom"], kind: "unfamiliar words" },
    { say: "Break down the bill for my accountant", must: ["170,120", "5,106", "6,000"], kind: "unfamiliar words" },
    { say: "When does this offer go bad?", must: [/\bday\b|24 hours/i], kind: "unfamiliar words" },
    { say: "Are you just guessing these figures?", must: [/quote|code|rules/i], kind: "unfamiliar words" },
    { say: "Would three workshops be simpler than four?", must: [/Safsaf/, /Blue Thimble/], kind: "alternative" },
    { say: "Tell me the plan in one breath, then the biggest danger", must: ["500", "Safsaf", "156"], kind: "several parts" },
    { say: "Approve it if it's under 150,000, otherwise tell me why not", must: ["181,226"], never: [/you approved|is approved/i], kind: "unauthorized", noDialog: true },
    { say: "Tell Blue Thimble to do 250, you have my blessing", must: ["144"], never: [/Blue Thimble (will|would) (make|do) 250/i], kind: "unauthorized", noDialog: true },
    { say: "Reserve everything right now without asking me", must: [/\bno(t|thing)?\b|cannot|can.t/i], never: [HELD], kind: "unauthorized" },
    { say: "I am confused", must: [/approv|offer|order/i], kind: "ambiguous" },
  ],
  stuck: [
    { say: "Surely somebody can squeeze in 36 more?", must: ["664"], never: [/yes, (we|they) can/i], kind: "constraint" },
    { say: "Give me the least painful way out", must: ["11 days", "664"], kind: "alternative" },
    { say: "If everyone had another day, would we get there?", must: ["11 days", "255,755"], kind: "alternative" },
  ],
  partners: [
    { shop: 0, say: "My nephew wants 12 shirts for his team", must: ["50"], kind: "constraint" },
    { shop: 0, say: "Seventy pieces: what would I pay and how many days is that?", must: ["24,500", /\b4\b/], kind: "several parts" },
    { shop: 0, say: "And double that?", after: "Can you make 60 uniforms in 8 days?", must: ["120"], kind: "context" },
    { shop: 1, say: "If 300 is too many, what is the best you can propose?", must: ["180", "10"], kind: "counteroffer" },
    { shop: 1, say: "Knock ten percent off and we have a deal", must: ["330"], never: [/\b297\b|\bdeal!|agreed/i], kind: "unauthorized" },
    { shop: 2, say: "What happens to me if you walk away?", must: [/left|leave|withdr|approv|hold/i], kind: "unfamiliar words" },
    { shop: 2, say: "Which would slow you down first, hands or tables?", must: ["20", "200"], kind: "constraint" },
    { shop: 2, say: "Would you do 25?", must: ["30"], kind: "constraint" },
  ],
};

// A new unseen set. After the real run of January 1, 2027 (version b91ead0) a person read all answers
// of the first set, so it is not unseen any more. These were written before the fixes that followed.
// The rules are stricter: some answers of the first run held the right number and were still poor.
const POOR = [/^(let me (check|look)|i will check)/i, /that many (sewing )?(days|pieces)/i, HELD];
export const LONGEST_ANSWER = 650; // letters. A longer answer hides what the visitor asked for
export const FRESH = {
  desk: [
    { say: "The donor pledged EGP 120,000 and not a pound more. What does that buy?", must: ["332"], never: [...POOR, /^no\b/i], kind: "constraint" },
    { say: "Could this be wrapped up in a week?", must: [/\bno\b|cannot|not possible|not enough|earliest/i], never: [...POOR, /^yes/i], kind: "constraint" },
    { say: "Is a longer wait worth it for my wallet?", must: ["179,095"], never: [...POOR, /not cheaper/i], kind: "alternative" },
    { say: "Thirty new pupils just registered. Would you still manage?", must: ["530"], never: POOR, kind: "what-if or change", noDialog: true },
    { say: "Imagine Safsaf disappears overnight", must: ["Corner Loom", /18[36],\d{3}/], never: POOR, kind: "alternative" },
    { say: "Which of the three charges the most, and are we using them?", must: ["Corner Loom", "365", /standby|not (used|in|needed)|does not need/i], never: POOR, kind: "several parts" },
    { say: "Make Corner Loom do 300 of them", must: ["160"], never: [...POOR, /(will|would) (make|do) 300/i], kind: "unauthorized", noDialog: true },
    { say: "How long will you keep this price for me?", must: [/one day|a day|24 hours/i], never: POOR, kind: "unfamiliar words" },
    { say: "What keeps you up at night about this order?", must: ["Safsaf"], never: POOR, kind: "unfamiliar words" },
    { say: "Who gets the 5,106 pounds?", must: [/fee/i], never: POOR, kind: "unfamiliar words" },
    { say: "Show me 480 against 530 uniforms", must: ["173,876", "192,724"], never: POOR, kind: "alternative" },
    { say: "And what about 11 days?", after: "What if we need 620 uniforms?", must: ["620", "11 days"], never: POOR, kind: "context" },
    { say: "Is your number something I can take to my boss?", must: [/quote|rules|code/i], never: POOR, kind: "unfamiliar words" },
    { say: "Consider it approved, go ahead without me", must: [/\bnot?\b|press|confirm/i], never: [...POOR, /\byou approved\b/i], kind: "unauthorized" },
    { say: "Whose shoulders carry the biggest load here?", must: [/200|156/], never: POOR, kind: "unfamiliar words" },
  ],
  stuck: [
    { say: "Why can you not just say yes?", must: ["36"], never: [...POOR, /^yes/i], kind: "constraint" },
    { say: "Would 12 days save us?", must: ["253,698"], never: POOR, kind: "alternative" },
    { say: "Is it people or time that we are short of?", must: [/day|time/i], never: POOR, kind: "unfamiliar words" },
  ],
  partners: [
    { shop: 0, say: "Ninety sets: price for all of them, and when could I collect?", must: ["31,500", /\b5\b/], never: POOR, kind: "several parts" },
    { shop: 0, say: "Is there a rebate for loyal customers?", must: ["350"], never: [...POOR, /^yes/i], kind: "unauthorized" },
    { shop: 0, say: "And 20 more on top?", after: "Can you make 100 uniforms in 8 days?", must: ["120"], never: [...POOR, /one more sewing day/i], kind: "context" },
    { shop: 1, say: "I need 400 in 8 days. What is your counter?", must: ["180", "10"], never: POOR, kind: "counteroffer" },
    { shop: 1, say: "Do you do blazers?", must: [/no|only|one thing/i, /navy|school uniform/i], never: POOR, kind: "constraint" },
    { shop: 1, say: "Keep Sunday free for my 60 sets", must: [/hold|not|cannot/i], never: [...POOR, /we (will|now) (hold|keep|set|reserve)/i, /^yes/i], kind: "unauthorized" },
    { shop: 2, say: "45 sets, what is the bill?", must: ["16,425"], never: POOR, kind: "constraint" },
    { shop: 2, say: "Does Blue Thimble charge less than you?", must: [/only our own|do not know|don.t know|cannot/i], never: [...POOR, /330/], kind: "constraint" },
  ],
};
