// The AI providers that the judges' service and the real-AI trials know. There is no default
// and no fallback: the owner chooses one by name. Prices are US dollars for one million
// tokens, read on December 30, 2026.
export const PROVIDERS = {
  // The open model GLM-4.7-Flash, run by Cloudflare. On Cloudflare's free plan, 10,000
  // "neurons" a day cost nothing. After that, requests fail until midnight UTC: no bill.
  cloudflare: {
    format: "chat",
    company: "Cloudflare, which runs the open AI model GLM-4.7-Flash",
    url: (account) => (/^[0-9a-f]{32}$/.test(account ?? "") ? `https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1/chat/completions` : null),
    model: "@cf/zai-org/glm-4.7-flash",
    price: { input: 0.0605, cacheWrite: 0.0605, cacheRead: 0.0605, output: 0.4 },
    free: { input: 5500, output: 36400, perDay: 10000 }, // neurons for one million tokens
    keyName: "CLOUDFLARE_API_TOKEN", accountName: "CLOUDFLARE_ACCOUNT_ID",
    // Without hidden reasoning it answered twice as fast in the pilots, and not worse.
    extra: { chat_template_kwargs: { enable_thinking: false } },
    headers: (key) => ({ "Content-Type": "application/json", Authorization: `Bearer ${key}` }),
  },
  // Claude, directly from Anthropic, with its own Messages API. This one costs money.
  anthropic: {
    format: "messages",
    company: "Anthropic, the maker of the AI model",
    url: () => "https://api.anthropic.com/v1/messages",
    model: "claude-sonnet-5-6",
    effort: "medium", // the model's own default, written down so that every run is the same
    price: { input: 2, cacheWrite: 2.5, cacheRead: 0.1, output: 10 },
    keyName: "ANTHROPIC_API_KEY", accountName: "ANTHROPIC_WORKSPACE_ID",
    // Some keys belong to a person or a service account. They also need the workspace.
    headers: (key, workspace) => ({ "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", ...(workspace ? { "anthropic-workspace-id": workspace } : {}) }),
  },
};
