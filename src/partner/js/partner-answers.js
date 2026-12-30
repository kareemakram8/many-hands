// Checks what this workshop's agent says to a visitor of this site. The agent chooses the words.
// A number that is not in our own rules, or a hold that we do not keep, never reaches the visitor.
const numbers = (text) => (String(text).replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const NOT = /\b(no|not|nothing|none|never|cannot|without|until|after|before|once|if)\b|n['’]t\b/i;
const claims = (text, words) => text.split(/(?<=[.!?])\s+|\n+/).some((part) => words.test(part) && !NOT.test(part));

export function checkedReply({ text, question, facts, quote }) {
  const known = new Set([...numbers(JSON.stringify(facts)), ...numbers(question), ...numbers(JSON.stringify(quote ?? {}))]);
  if (quote?.ok) known.add(quote.canMake * quote.pricePerPiece).add(quote.askedFor - quote.canMake);
  const holding = /we hold \d+/.test(facts.holds);
  const why = !text.trim() ? "no words" : numbers(text).some((value) => value > 9 && !known.has(value)) || (quote?.ok && [...text.matchAll(/EGP\s*([\d,]+)|([\d,]+)\s*EGP/g)].some((item) => ![quote.pricePerPiece, quote.canMake * quote.pricePerPiece].includes(numbers(item[1] ?? item[2])[0]))) ? "a number that is not ours"
    : !holding && claims(text, /\b(held|reserved|booked|guarante\w*|secured|confirmed)\b/i) ? "a hold that is not there" : null;
  if (!why) return { text, replaced: false, why };
  // Say something useful instead: the part of our facts that the question is about.
  const about = /\bhold|held|reserv|withdr/i.test(question) ? facts.holds : /\bwho|story|about you|family|team\b/i.test(question) ? `${facts.aboutUs} ${facts.howWeWork}` : quote ? quote.reply : /\bprice|cost|much\b.*\b(is|for)|EGP/i.test(question) ? facts.price : facts.limits;
  return { text: about, replaced: true, why };
}

export function checkAnswers(engine, facts) {
  let quote = null;
  const run = engine.actions.execute.bind(engine.actions);
  engine.actions.execute = async (plan, ...rest) => {
    const receipts = await run(plan, ...rest);
    (receipts ?? []).forEach((receipt, index) => { if (plan[index].entry.name === "get_quote" && receipt.status === "succeeded") quote = receipt.result; });
    return receipts;
  };
  const turn = engine.runTurn.bind(engine);
  engine.runTurn = async (...args) => {
    quote = null;
    const result = await turn(...args), checked = checkedReply({ text: result.text ?? "", question: String(args[0]), facts: facts(), quote });
    if (checked.replaced) {
      console.info("Answer replaced by our own facts:", checked.why);
      result.text = checked.text;
      delete result.presentation;
      const last = engine.history?.at(-1);
      if (last?.role === "assistant") last.content = checked.text;
    }
    return result;
  };
}
