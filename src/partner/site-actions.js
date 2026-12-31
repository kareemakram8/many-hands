import { App } from "./script.js";
import { TOPICS } from "./js/about-us.js";
import { quoteAction } from "./actions-shared.js";
export function registerActions(actions) {
  actions.register({ name: "get_workshop", description: "Read this workshop: who we are, price, limits and why, what we refuse, specification, and the holds we keep now. In about, choose the topics that the visitor means, also when the words are unusual, and one for each part of the message. answers then has true sentences for them. Call it before answering about them.", effect: "read", inputSchema: { type: "object", additionalProperties: false, required: [], properties: { about: { type: "array", maxItems: 4, items: { type: "string", enum: TOPICS }, description: "What the visitor wants to know." } } }, execute: ({ about } = {}) => { App.page.talk.picked = about ?? []; return App.page.getState(); } });
  actions.register(quoteAction);
}
