import { App } from "./script.js";
import { quoteAction } from "./actions-shared.js";
export function registerActions(actions) {
  actions.register({ name: "get_workshop", description: "Read this workshop: who we are, price, limits and why, what we refuse, specification, and the holds we keep now. Each is a true sentence in our words. Call it before answering about them.", effect: "read", inputSchema: { type: "object", additionalProperties: false, properties: {} }, execute: () => App.page.getState() });
  actions.register(quoteAction);
}
