// A question in this site's own window. Resolves with run()'s result, or null for "no".
import { DATA } from "../js/workshop-data.js";
const make = (tag, content, className) => Object.assign(document.createElement(tag), { textContent: content ?? "", className: className ?? "" });

// choices: [{ id, label, yes, field: { label, unit, min, max, value } }]. run() gets the chosen id and its number.
export function askInWindow({ title, lines, yes, no, run, offerClear, choices = [] }) {
  const sheet = make("link");
  sheet.rel = "stylesheet";
  sheet.href = new URL("../styles.css", import.meta.url).href;
  document.head.append(sheet);
  document.title = DATA.name;
  const header = make("header", "", "top");
  header.append(make("p", DATA.name, "brand"));
  const main = make("main", "", "ask");
  const note = make("p", "", "note notice");
  note.setAttribute("role", "status");
  const confirm = make("button", yes);
  const decline = make("button", no, "plain");
  const row = make("div", "", "buttons");
  row.append(confirm, decline);
  document.body.className = "window";
  const picks = make("fieldset", "", "picks"), chosen = () => choices.find((item) => item.radio.checked), show = () => { for (const item of choices) { if (item.box) item.box.hidden = !item.radio.checked; } confirm.textContent = chosen().yes; note.textContent = ""; delete note.dataset.tone; };
  if (choices.length) {
    picks.append(make("legend", "What happened?"));
    for (const item of choices) {
      const line = make("label", "", "pick"); item.radio = Object.assign(make("input"), { type: "radio", name: "pick", value: item.id, checked: item === choices[0] }); line.append(item.radio, make("span", item.label)); picks.append(line); item.radio.addEventListener("change", show);
      if (item.field) { item.input = Object.assign(make("input"), { type: "number", inputMode: "numeric", min: item.field.min, max: item.field.max, value: item.field.value, required: true }); item.box = make("label", `${item.field.label} `, "field"); item.box.append(item.input, make("small", `From ${item.field.min} to ${item.field.max} ${item.field.unit}`)); picks.append(item.box); }
    }
    show();
  }
  main.append(make("h1", title), ...lines.map((line) => make("p", line)), ...(choices.length ? [picks] : []), row, note);
  document.body.replaceChildren(header, main);
  return new Promise((resolve) => {
    let busy = false;
    confirm.addEventListener("click", async () => {
      if (busy) return;
      const pick = chosen(), number = pick?.input ? Number(pick.input.value) : undefined;
      if (pick?.input && !pick.input.reportValidity()) return;
      busy = true;
      confirm.disabled = decline.disabled = true;
      note.textContent = "One moment…";
      const result = await run(pick?.id, number);
      if (result?.ok === false && choices.length) { note.textContent = result.reason; note.dataset.tone = "bad"; busy = confirm.disabled = decline.disabled = false; return; }
      if (result?.code === "no_capacity" && offerClear) {
        // Leftover demo orders must not trap a visitor.
        note.textContent = result.reason;
        const clear = make("button", "Clear old demo holds and try again", "plain");
        clear.addEventListener("click", async () => { clear.disabled = true; await offerClear(); resolve(await run()); }, { once: true });
        note.dataset.tone = "bad";
        decline.disabled = false;
        row.replaceChildren(clear, decline);
        return;
      }
      resolve(result);
    });
    decline.addEventListener("click", () => resolve(null), { once: true });
  });
}
