import { App } from "./script.js";
import { quoteAction } from "./actions-shared.js";
export function registerActions(actions) {
  actions.register({ name: "get_workshop", description: "Read this workshop's price, minimum, daily pace, specification and demo note. Call it before answering about them.", effect: "read", inputSchema: { type: "object", additionalProperties: false, properties: {} }, execute: () => App.page.getState() });
  actions.register(quoteAction);
}
