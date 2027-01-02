// Fresh questions that are not fresh any more. fresh-cases.mjs stays as it was frozen: what happened to a question afterwards is written here.
export const EXPOSED_SINCE = Object.fromEntries(["V1", "V9", "V30", "V34", "V37"].map((id) => [id, "asked to the real AI in Step 1, January 2, 2027, on product ae69c1d. V1 failed, and the product was repaired with it"]));
export const labelOf = (item, labels) => (EXPOSED_SINCE[item.id] ? "exposed: used in Step 1" : labels[item.set] ?? "");
