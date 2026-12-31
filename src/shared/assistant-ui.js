// The parts around the kit's chat that are ours: a clear state in plain words, a way out if
// the chat never loads, what it is doing now, one more try after a failure, and questions. It reads the kit's page, and never
// changes how the kit runs, what an agent may do or what the visitor must confirm.
const LOADS_IN = 15000;
const app = () => document.querySelector("#agent-app");
export const sendButton = () => [...document.querySelectorAll("#agent-app button")].find((button) => button.textContent.trim() === "Send");
export const isWorking = () => document.querySelector("#agent-app .ns-inputbar")?.dataset.turnActive === "true";

// Types into the same chat box that a visitor uses, and presses the same button.
export function sayInChat(words) {
  const box = document.querySelector("#ns-input"), button = sendButton();
  if (!box || !button) return false;
  box.value = words;
  box.dispatchEvent(new Event("input", { bubbles: true }));
  button.click();
  return true;
}

export const needsKey = () => {
  const engine = window.__nsweb?.engine;
  return Boolean(engine) && !engine.byokKey && !engine.publisherFundedLLM && !engine.mockLLM;
};

// Calls onChange when the assistant's state may have changed: it loaded, it needs a key, it
// starts or stops working, or it waits for a permission.
// again(words) sends the last message one more time after a failure.
const ACTIVITY = {
  loading: "This takes a moment. The rest of the page already works.",
  failed: "Everything else on this page still works.",
  key: "Without a key, everything else on this page still works.",
  ready: "Ready. Ask your own question, or start with one of these.",
  working: "Working on your request…",
  permission: "Waiting for your permission. Answer the question in the chat.",
  answered: "Answered. You can ask something else.",
  error: "That request did not finish. The chat says why.",
};
// Folded parts open from a link to them. The kit's own developer view belongs to the part for developers.
export function setUpFolds() {
  const unfold = (hash) => { const part = hash && document.getElementById(hash.slice(1)); if (part?.tagName === "DETAILS") { part.open = true; part.scrollIntoView({ block: "start" }); } };
  for (const link of document.querySelectorAll('.top a[href^="#"]')) link.addEventListener("click", () => setTimeout(() => unfold(link.hash)));
  unfold(location.hash);
  const developers = document.querySelector("#network");
  developers?.addEventListener("toggle", () => document.querySelector("#assistant").classList.toggle("dev", developers.open));
}
export function watchAssistant(questions, onChange = () => {}, again = sayInChat) {
  const status = document.querySelector("#assistant-status"), list = document.querySelector("#questions"), activity = document.querySelector("#assistant-activity"), tries = document.querySelector("#assistant-tries");
  if (!status) return;
  // The page's file says that the assistant needs JavaScript. This is JavaScript, so now it starts.
  status.textContent = "Connecting the assistant…";
  const button = (words, work) => { const item = Object.assign(document.createElement("button"), { type: "button", className: "quiet", textContent: words, hidden: true }); item.addEventListener("click", work); tries.append(item); return item; };
  const said = (who) => [...document.querySelectorAll(`#ns-msgs .ns-msg.${who}`)].at(-1)?.textContent ?? "";
  const reload = button("Load the page again", () => location.reload()), retry = button("Try again", () => again(said("user")));
  // questions: a list, or a function when good questions depend on what is on the page.
  let shown = "";
  const offerQuestions = () => {
    const now = typeof questions === "function" ? questions() : questions;
    if (now.join("|") === shown) return;
    shown = now.join("|");
    list.replaceChildren(...now.map((words) => {
      const item = document.createElement("li"), button = document.createElement("button");
      button.type = "button";
      button.textContent = words;
      button.addEventListener("click", () => sayInChat(words));
      item.append(button);
      return item;
    }));
  };
  const update = () => {
    const loaded = Boolean(sendButton() || isWorking()), failed = /could not load|did not start/.test(status.textContent), key = needsKey();
    const state = failed ? "failed" : !loaded ? "loading" : key ? "key" : "ready";
    const doing = state !== "ready" ? state : document.querySelector("#ns-msgs .ns-consent-actions, #ns-msgs .ns-action-window button") ? "permission" : isWorking() ? "working" : !said("user") ? "ready" : said("bot").startsWith("⚠️") ? "error" : "answered";
    if (status.dataset.state !== state) status.dataset.state = state;
    if (activity.dataset.state !== doing) { activity.dataset.state = doing; activity.textContent = ACTIVITY[doing]; }
    reload.hidden = !failed;
    retry.hidden = doing !== "error";
    offerQuestions();
    list.hidden = state !== "ready";
    for (const button of list.querySelectorAll("button")) button.disabled = isWorking();
    onChange();
  };
  let planned = false;
  const soon = () => { if (!planned) { planned = true; setTimeout(() => { planned = false; update(); }, 30); } };
  new MutationObserver(soon).observe(status, { childList: true, characterData: true, subtree: true });
  new MutationObserver(soon).observe(app(), { childList: true, subtree: true, attributes: true, attributeFilter: ["data-turn-active"] });
  // The kit reports a failed start by itself. This is for a start that never ends.
  setTimeout(() => { if (status.textContent.startsWith("Connecting")) status.textContent = "The assistant did not start. Everything else on this page still works."; }, LOADS_IN);
  update();
  return soon;
}
