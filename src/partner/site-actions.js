import { App } from "./script.js";
import { TOPICS, topicList } from "./js/about-us.js";
import { quoteAction } from "./actions-shared.js";
export function registerActions(actions) {
  actions.register({ name: "get_workshop", description: "Read this workshop: who we are, price, limits and why, what we refuse, specification, and the holds we keep now. In about, choose the topics that the visitor means, also when the words are unusual, and one for each part of the message. answers then has true sentences for them. Call it before answering about them.", effect: "read", inputSchema: { type: "object", additionalProperties: false, required: [], properties: { about: { type: "array", items: { type: "string" }, description: `What the visitor wants to know. One topic for each question, the best one first, and never more than 3. Choose from: ${topicList()}.` } } }, execute: ({ about } = {}) => { App.page.talk.picked = (about ?? []).filter((name) => TOPICS.includes(name)).slice(0, 3); return App.page.getState(); } });
  actions.register(quoteAction);
}
