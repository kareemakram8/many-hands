// What the service accepts, what it costs and what it says. No network and no storage here.
import { PROVIDERS } from "./providers.js";

// A request from our sites is about 10,000 characters. Long chats grow, so leave room.
export const MOST_BYTES = 120_000;
export const MOST_MESSAGES = 80;
// Providers add their own words around tools. Counted in the highest possible cost.
const EXTRA_TOKENS = 2_000;
const MICRO = 1; // dollars for a million tokens = millionths of a dollar for one token

export const SAY = {
  off: "The free AI access for this demo is switched off. The order form, the guide and each workshop's own page still work.",
  setup: "The free AI access for this demo is not ready. The order form, the guide and each workshop's own page still work.",
  cap: "The free AI access for this demo has reached its spending limit. You can go on with your own key, under AI model settings.",
  visitor: "You have used today's free AI allowance for this demo. You can go on with your own key, under AI model settings, or come back tomorrow.",
  fast: "Too many AI requests in one minute. Wait a minute, then try again.",
  twice: "The same question is already being answered. Wait for that answer first.",
  ledger: "The free AI access cannot check its spending limit now, so it asked nothing and spent nothing. Try again in a minute.",
  provider: "The AI provider did not answer. Nothing on this page changed. Try again in a minute.",
  key: "This address never takes a key. Your own key goes only to your own AI provider.",
  wrong: "This service only answers the Many Hands demo.",
};

const number = (value) => (value === undefined || value === null || String(value).trim() === "" ? NaN : Number(value));
const above = (value) => Number.isFinite(value) && value > 0;

// Reads the settings. Anything missing or wrong means "not ready", never a guess.
export function settings(env) {
  const provider = Object.hasOwn(PROVIDERS, env.PROVIDER ?? "") ? PROVIDERS[env.PROVIDER] : null;
  const limits = {
    capUsd: number(env.SPENDING_CAP_USD), workflowsPerDay: number(env.VISITOR_WORKFLOWS_PER_DAY),
    requestsPerWorkflow: number(env.REQUESTS_PER_WORKFLOW), perMinute: number(env.VISITOR_REQUESTS_PER_MINUTE),
    maxOutput: number(env.MAX_OUTPUT_TOKENS), seconds: number(env.PROVIDER_SECONDS),
  };
  const origins = String(env.ALLOWED_ORIGINS ?? "").split(",").map((item) => item.trim()).filter(Boolean);
  const problems = [
    !provider && "PROVIDER", !env.PROVIDER_KEY && "PROVIDER_KEY", !env.VISITOR_SALT && "VISITOR_SALT", !origins.length && "ALLOWED_ORIGINS",
    ...Object.entries(limits).map(([name, value]) => !above(value) && name),
  ].filter(Boolean);
  // Only a test on this computer may use another address, so a real key cannot be sent elsewhere.
  const local = /^http:\/\/127\.0\.0\.1:\d+\//.test(env.TEST_PROVIDER_URL ?? "") ? env.TEST_PROVIDER_URL : null;
  return { on: env.SERVICE_ON === "yes", ready: problems.length === 0, problems, origins, provider: provider && { ...provider, url: local ?? provider.url }, ...limits };
}

const OUR_AGENTS = /^(You are the order desk of Three Needles Cooperative,|You contact partner workshops for Three Needles Cooperative's order desk\.|You are the assistant of (Three Needles Cooperative|Safsaf Stitch House|Blue Thimble|Corner Loom), a small workshop)/;
const isText = (value) => value === null || value === undefined || typeof value === "string";

// Returns the request to send on, built again from the parts we allow, or null.
export function cleanRequest(text, { provider, maxOutput }) {
  let body;
  try { body = JSON.parse(text); } catch { return null; }
  if (!body || typeof body !== "object" || body.model !== provider.model || body.stream !== true) return null;
  const { messages, tools } = body;
  if (!Array.isArray(messages) || !messages.length || messages.length > MOST_MESSAGES) return null;
  if (messages[0]?.role !== "system" || !OUR_AGENTS.test(String(messages[0].content))) return null;
  if (!messages.every((item) => item && ["system", "user", "assistant", "tool"].includes(item.role) && isText(item.content))) return null;
  if (tools !== undefined && (!Array.isArray(tools) || tools.length > 12)) return null;
  return {
    model: provider.model,
    messages: messages.map(({ role, content, tool_calls, tool_call_id, name }) => ({ role, content, ...(tool_calls ? { tool_calls } : {}), ...(tool_call_id ? { tool_call_id } : {}), ...(name ? { name } : {}) })),
    ...(tools?.length ? { tools, tool_choice: "auto" } : {}),
    max_tokens: maxOutput, stream: true, stream_options: { include_usage: true }, ...provider.extra,
  };
}

// All money is in whole millionths of a dollar.
export const costOf = (price, input, output) => Math.ceil((input * price.input + output * price.output) * MICRO);
// One token is at least one byte, so the number of bytes is never too low.
export const highestCost = (price, sent, maxOutput) => costOf(price, new TextEncoder().encode(sent).length + EXTRA_TOKENS, maxOutput);

// Reads the token counts from the provider's stream as it passes, and nothing else.
export class UsageReader {
  #rest = ""; #decoder = new TextDecoder(); usage = null; finished = false;
  read(bytes) {
    this.#rest += this.#decoder.decode(bytes, { stream: true });
    const lines = this.#rest.split("\n");
    this.#rest = lines.pop();
    for (const line of lines) this.#line(line.trim());
  }
  end() { this.#line(this.#rest.trim()); this.#rest = ""; }
  #line(line) {
    if (line === "data: [DONE]") { this.finished = true; return; }
    if (!line.startsWith("data:") || !line.includes('"usage"')) return;
    try {
      const { usage } = JSON.parse(line.slice(5));
      if (Number.isInteger(usage?.prompt_tokens) && Number.isInteger(usage?.completion_tokens)) this.usage = { input: usage.prompt_tokens, output: usage.completion_tokens };
    } catch { /* not a full line of JSON: no usage in it */ }
  }
}
