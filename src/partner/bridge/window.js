// A question in this site's own window. Resolves with run()'s result, or null for "no".
import { DATA } from "../js/workshop-data.js";
const make = (tag, content, className) => Object.assign(document.createElement(tag), { textContent: content ?? "", className: className ?? "" });

export function askInWindow({ title, lines, yes, no, run, offerClear }) {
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
  main.append(make("h1", title), ...lines.map((line) => make("p", line)), row, note);
  document.body.replaceChildren(header, main);
  return new Promise((resolve) => {
    let busy = false;
    confirm.addEventListener("click", async () => {
      if (busy) return;
      busy = true;
      confirm.disabled = decline.disabled = true;
      note.textContent = "One moment…";
      const result = await run();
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
