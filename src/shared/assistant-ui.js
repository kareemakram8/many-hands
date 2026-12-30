// The parts around the kit's chat that are ours: a clear state in plain words, a way out if
// the chat never loads, and questions to start with. It reads the kit's page, and never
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
export function watchAssistant(questions, onChange = () => {}) {
  const status = document.querySelector("#assistant-status"), list = document.querySelector("#questions"), retry = document.querySelector("#assistant-retry");
  if (!status) return;
  retry.addEventListener("click", () => location.reload());
  list.replaceChildren(...questions.map((words) => {
    const item = document.createElement("li"), button = document.createElement("button");
    button.type = "button";
    button.textContent = words;
    button.addEventListener("click", () => sayInChat(words));
    item.append(button);
    return item;
  }));
  const update = () => {
    const loaded = Boolean(sendButton() || isWorking()), failed = /could not load|did not start/.test(status.textContent), key = needsKey();
    const state = failed ? "failed" : !loaded ? "loading" : key ? "key" : "ready";
    if (status.dataset.state !== state) status.dataset.state = state;
    retry.hidden = !failed;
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
}
