// What the service accepts, what it costs and what it says. No network and no storage here.
import { ChatReader, toChatApi } from "./chat-api.js";
import { AnswerReader, toMessagesApi } from "./messages-api.js";
import { PROVIDERS } from "./providers.js";
import { steer } from "./steer.js";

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
  daily: "Today's free AI for this demo is used up. It starts again at midnight UTC. You can go on with your own key, under AI model settings.",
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
  const url = provider?.url(env.PROVIDER_ACCOUNT);
  if (provider && !url) problems.push("PROVIDER_ACCOUNT");
  const local = /^http:\/\/127\.0\.0\.1:\d+\//.test(env.TEST_PROVIDER_URL ?? "") ? env.TEST_PROVIDER_URL : null;
  return { on: env.SERVICE_ON === "yes", ready: problems.length === 0, problems, origins, provider: provider && { ...provider, url: local ?? url, account: env.PROVIDER_ACCOUNT }, ...limits };
}

const OUR_AGENTS = /^(You read messages for (the order desk of a small workshop that sews school uniforms|Safsaf Stitch House|Blue Thimble|Corner Loom)|You are the order desk of Three Needles Cooperative,|You contact partner workshops for Three Needles Cooperative's order desk\.|You are the assistant of (Three Needles Cooperative|Safsaf Stitch House|Blue Thimble|Corner Loom), a small workshop)/;
const isText = (value) => value === null || value === undefined || typeof value === "string";

// Returns the request for the provider, built again from the parts we allow, or null.
export function cleanRequest(text, { provider, maxOutput }) {
  let body;
  try { body = JSON.parse(text); } catch { return null; }
  if (!body || typeof body !== "object" || body.model !== provider.model || body.stream !== true) return null;
  const { messages, tools } = body;
  if (!Array.isArray(messages) || !messages.length || messages.length > MOST_MESSAGES) return null;
  if (messages[0]?.role !== "system" || !OUR_AGENTS.test(String(messages[0].content))) return null;
  if (!messages.every((item) => item && ["system", "user", "assistant", "tool"].includes(item.role) && isText(item.content))) return null;
  if (tools !== undefined && (!Array.isArray(tools) || tools.length > 12 || !tools.every((tool) => /^[a-zA-Z0-9_-]{1,128}$/.test(tool?.function?.name ?? "")))) return null;
  if (!messages.every((item) => item.tool_calls === undefined || (Array.isArray(item.tool_calls) && item.tool_calls.every((call) => typeof call?.id === "string" && typeof call.function?.name === "string" && isText(call.function.arguments))))) return null;
  // Claude needs the same tools in every step, because its hidden thinking is signed with them.
  if (provider.format === "messages") return toMessagesApi({ messages, tools }, { model: provider.model, effort: provider.effort, maxOutput });
  const next = steer({ messages, tools });
  return toChatApi({ messages, tools: next.tools, choice: next.choice }, { model: provider.model, extra: provider.extra, maxOutput: Math.min(maxOutput, next.most) });
}
export const readerFor = (provider) => (provider.format === "messages" ? new AnswerReader() : new ChatReader());

// Cloudflare says 429 both for "too fast" and for "today's free amount is used up" (3036).
export const usedUpToday = (status, body) => status === 429 && (body?.errors?.some?.((item) => item?.code === 3036) || /\b3036\b|daily free allocation|neurons/i.test(JSON.stringify(body ?? "")));

// All money is in whole millionths of a dollar.
export const costOf = (price, { input = 0, cacheWrite = 0, cacheRead = 0, output = 0 }) => Math.ceil((input * price.input + cacheWrite * price.cacheWrite + cacheRead * price.cacheRead + output * price.output) * MICRO);
// One token is at least one byte, so the number of bytes is never too low. The dearest input
// price is used, although the service does not use the cache.
export const highestCost = (price, sent, maxOutput) => costOf(price, { cacheWrite: new TextEncoder().encode(sent).length + EXTRA_TOKENS, output: maxOutput });
