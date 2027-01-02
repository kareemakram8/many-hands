// What a person could see on the page at this moment, for the record of a real-AI run. Step 1 of January 2, 2027 did not keep the board of its
// practice order, so nobody can say if an invented button was shown there. From now on each record keeps:
//   step      the part of the page that is open        buttons   every button and link that can be seen, with its words, and if it can be pressed
//   board     each partner's place: what can be read there, its buttons, and what our page stored (words kept, words left out and why)
//   chat      the last messages, as they are drawn, with every button, form, table or picture in them
// It only reads. The hidden board is opened for a moment to read it, and closed again.
export const whatWasSeen = (page) => page.evaluate(async () => {
  const one = (text) => String(text ?? "").replace(/\s+/g, " ").trim(), visible = (item) => { if (!item.checkVisibility?.({ visibilityProperty: true, opacityProperty: true })) return false; const box = item.getBoundingClientRect(); return box.width > 0 && box.height > 0; };
  const pressable = (root) => [...root.querySelectorAll("button, a[href], summary, input, select, [role=button]")].filter(visible).map((item) => ({ words: one(item.innerText || item.value || item.getAttribute("aria-label")).slice(0, 120), kind: item.tagName.toLowerCase(), ...(item.id ? { id: item.id } : {}), ...(item.disabled ? { off: true } : {}), ...(item.dataset.kind ? { does: item.dataset.kind } : {}) }));
  const chat = document.querySelector("#ns-msgs"), messages = [...(chat?.querySelectorAll(".ns-msg") ?? [])].slice(-4).map((item) => ({ who: item.classList.contains("user") ? "buyer" : "agent", words: one(item.innerText).slice(0, 4000), buttons: pressable(item), parts: [...item.querySelectorAll("form, table, img, svg, iframe, canvas")].map((part) => part.tagName.toLowerCase()) }));
  const out = { at: new Date().toISOString(), address: location.href, size: [innerWidth, innerHeight], buttons: pressable(document.body), chat: messages };
  const board = document.querySelector("#talk"); if (!board) return out;
  const view = board.closest(".view"), was = view?.hidden; out.step = [...document.querySelectorAll(".view")].find((item) => !item.hidden)?.dataset.view ?? null; out.boardOpen = visible(board);
  if (view) view.hidden = false; let lanes = {}; try { lanes = (await import("/script.js")).App.page.talk.lanes(); } catch { /* another page */ }
  const places = [...document.querySelectorAll("#lanes > *")].map((item) => ({ words: one(item.innerText).slice(0, 3000), buttons: pressable(item) })); out.board = { words: one(board.innerText).slice(0, 8000), buttons: pressable(board), places, stored: JSON.parse(JSON.stringify(lanes)) }; if (view) view.hidden = was;
  return out;
});
