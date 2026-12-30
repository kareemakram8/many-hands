import { App } from "./script.js";
import { LEAD } from "./js/partners.js";
import { buyerSummary } from "./js/summary.js";
// The agents get the order with its facts already in sentences.
const told = (result) => (result?.job && result?.offer ? { buyerSummary: buyerSummary(result, LEAD.id), explanations: App.page.explanations().map(({ topic, text }) => `${topic}: ${text}`), ...result } : result);
const input = (properties) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });
export function registerActions(actions) {
  actions.register({ name: "get_order", description: "Read the order: buyerSummary has the facts in sentences for the buyer. explanations has true answers to common questions, by topic. Also each partner's quote or state, the offer with its version and totals, and the holds. Call it before answering about them, and again after partners answer. Say \"held\" only for a hold with verified true.", effect: "read", inputSchema: input({}), execute: () => told(App.page.getState()) });
  actions.register({ name: "set_order", description: "Start a new order with other pieces or days. Call it only when the visitor gives numbers that differ from the page. It starts again without quotes or approval. The browser shows the old and new order and asks the visitor to confirm.", effect: "irreversible", inputSchema: input({ pieces: { type: "integer", minimum: 1, maximum: 5000, description: "Uniform sets the visitor wants." }, days: { type: "integer", minimum: 1, maximum: 365, description: "Days until they are needed, as the visitor said it." } }), execute: (args) => told(App.page.changeFromChat(args)) });
  actions.register({ name: "approve_offer", description: "Approve the current offer for the visitor. Call it only when they ask, after website_get_order in the same turn. The browser asks the visitor to confirm. It holds nothing at any workshop.", effect: "irreversible", inputSchema: input({ offerVersion: { type: "integer", minimum: 1, description: "offer.version from website_get_order in this turn." } }), execute: (args) => told(App.page.approve(args)) });
}
