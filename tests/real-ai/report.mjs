// Turns the saved lines of the real-AI runs into one readable page. It adds no judgement of its own.
// node tests/real-ai/report.mjs LOG...     unpacks the "@@" lines of a run's log into docs/evidence/real-ai/<name>.jsonl
// node tests/real-ai/report.mjs --page     writes docs/real-ai-test-evidence.md from all saved lines
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { gunzipSync } from "node:zlib";
const HOME = "docs/evidence/real-ai", args = process.argv.slice(2);
const one = (text) => String(text ?? "").replace(/\s+/g, " ").replaceAll("|", "\\|").trim();
// No key may ever be in a saved file. The runs never write one. This stops the program if something looks like it.
const SECRET = /\b(Bearer\s+\S{12,}|cfut_\w+|sk-[\w-]{16,}|CLOUDFLARE_API_TOKEN=\S+)/;
const linesOf = (file) => readFileSync(file, "utf8").split("\n").filter(Boolean);
// A run that was cut off can end in half a line. It is left out, and said.
const whole = (file, lines) => lines.flatMap((line) => { try { return [JSON.parse(line)]; } catch { console.log(`A half line in ${file} was left out.`); return []; } });

if (args[0] !== "--page") for (const file of args) {
  const lines = linesOf(file).map((line) => line.match(/@@(H4sI[\w+/=]+)/)?.[1]).filter(Boolean).flatMap((text) => { try { return [gunzipSync(Buffer.from(text, "base64")).toString()]; } catch { console.log(`A half line in ${file} was left out.`); return []; } });
  if (lines.some((line) => SECRET.test(line))) throw new Error("This looks like a key. Nothing was saved.");
  const name = `${HOME}/${basename(file).replace(/\.\w+$/, "")}.jsonl`;
  writeFileSync(name, `${lines.join("\n")}\n`);
  console.log(`${name}: ${lines.length} lines`);
} else {
  const all = readdirSync(HOME).filter((name) => name.endsWith(".jsonl")).sort().flatMap((file) => whole(file, linesOf(`${HOME}/${file}`)).map((item) => ({ file, ...item })));
  const keyOf = (before, asked) => [...before, asked].join(" / ");
  const reading = new Map(all.filter((item) => item.kind === "reading").map((item) => [keyOf([item.after ?? []].flat(), item.asked), item]));
  const answers = all.filter((item) => item.kind === "answer" && item.real);
  const out = ["# What the real AI said", "", "Every question, with everything that came back. The full records, with each call of the model, are in `docs/evidence/real-ai/`.", "", "**Right** is the automatic check, with rules that were fixed before the run. A person must still read the answers. What was found that way is in `real-ai-failure-register.md`.", ""];
  for (const version of [...new Set(answers.map((item) => item.version))]) {
    const list = answers.filter((item) => item.version === version);
    out.push(`## Version ${version}: ${list.length} questions`, "");
    for (const set of [...new Set(list.map((item) => item.set))]) {
      const mine = list.filter((item) => item.set === set);
      out.push(`### ${set}`, "", `What the buyer sees is right in **${mine.filter((item) => item.right).length} of ${mine.length}**. The model's own words, before our check: **${mine.filter((item) => !item.agentWroteProblems?.length).length} of ${mine.length}**.`, "");
      for (const item of mine) {
        const before = (item.earlier ?? []).map((part) => part.said), read = reading.get(keyOf(before, item.asked));
        const rows = [["Talk", [...before, item.asked].map(one).join("<br>")], ["Expected", `has ${one(item.expected.must.join("  and  ")).slice(0, 300)}`], ["The model understood", one(JSON.stringify(item.understood))],
          ["Tools", one(item.tools?.map((tool) => `${tool.name} ${JSON.stringify(tool.arguments)}`).join("; ")).slice(0, 500)], ["The model wrote", one(item.agentWrote)], ["**The buyer sees**", one(item.answer)],
          ["Shown as", `${one(item.shownAs)} ${one(item.guard?.join(" "))}`], ["Order, approval, holds", item.orderAfter === "the same" ? "unchanged" : one(JSON.stringify(item.orderAfter))], ["Windows that it opened", one([...(item.cards ?? []), ...(item.dialogs ?? [])].join("; ")) || "none"],
          ...(read ? [["Right facts from", ["patterns", "alone", "reading"].map((name) => `${{ patterns: "patterns only", alone: "AI alone", reading: "both" }[name]}: ${read.wrong?.[name]?.length ? "no" : "yes"}`).join(", ")]] : []),
          ["Cost", `${item.tokens.calls} calls, ${item.tokens.in} tokens in, ${item.tokens.out} out, about ${item.neurons} neurons (estimate${item.tokens.guessed ? `, ${item.tokens.guessed} calls without a token report` : ""}), ${item.seconds} s`], ["Automatic check", one(item.problems.join("; ")) || "no problem"]];
        out.push(`<details><summary>${item.right ? "Right" : "<b>Wrong</b>"}: ${item.id}, ${one(item.asked)}</summary>`, "", "| | |", "| --- | --- |", ...rows.map(([name, value]) => `| ${name} | ${value} |`), "", "</details>", "");
      }
    }
  }
  writeFileSync("docs/real-ai-test-evidence.md", `${out.join("\n")}\n`);
  console.log(`${answers.length} answers written.`);
}
