// What a small model leaves in its answer by accident: marks from inside the model, a list in code form, or a sentence
// that stops in the middle. All were seen in the real run of January 2, 2027. The marks go, and the good words stay.
const MARKS = /<\/?\s*(think|thinking|thought|thought_end|reasoning|answer|assistant|system|user|final)\s*>|<\|[^|<>]{0,40}\|>|^\s*(assistant|system|model|final answer)\s*:\s*/gi;
const HIDDEN = /<\s*(think|thinking|reasoning)\s*>[^]*?<\/\s*\1\s*>/gi; // what the model said to itself
const OPEN_END = /\b(the|an?|and|or|but|because|so|if|when|while|our|your|their|its|my|of|from|with|without|as|is|are|was|were|be|has|have|will|would|can|could|should|must|may|which|whose|because (it|we|they|you|the \w+))[,:]?$|[,;(-]$/i; // only words that cannot end a sentence: "EGP 350 each" is complete
export function tidy(given) {
  let text = String(given ?? "").replace(HIDDEN, " ").replace(MARKS, " ").trim();
  // ["One sentence.", "Another one."]: our own facts, copied with their brackets.
  const list = text.match(/^\[\s*"[^]*?"\s*\]/)?.[0]; if (list) { try { const said = JSON.parse(list).filter((item) => typeof item === "string").join(" "), rest = text.slice(list.length).trim(); text = `${said} ${rest}`.trim(); } catch { text = ""; } }
  const plain = text.replace(/[*_`"”)\s]+$/, "");
  // The last sentence has no end: cut it, and keep what stands before.
  if (plain && !/[.!?…:]$/.test(plain) && OPEN_END.test(plain)) { const end = Math.max(...[...plain.matchAll(/[.!?](?=\s)/g)].map((item) => item.index), -1); text = end >= 0 ? plain.slice(0, end + 1) : ""; }
  return text === String(given ?? "").trim() ? String(given ?? "") : text.replace(/ {2,}/g, " ").trim();
}
// The name of a tool, or a talk about tools, is no answer for a person.
export const TOOLS = /\b(get|try|set|find|approve|ask)_(order|options?|offer|quote|workshop|partners?)\b|\b(use|call|using|calling) (the|a|my) (tool|function)\b|\b(transfer|hand|forward)\w* you (over )?to\b/i;
