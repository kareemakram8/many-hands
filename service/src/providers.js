// The AI provider that the judges' service and the real-AI trials use: Anthropic, directly,
// with its own Messages API. The owner chose it. There is no other provider and no fallback.
// Prices are US dollars for one million tokens, read on December 30, 2026.
export const PROVIDERS = {
  anthropic: {
    company: "Anthropic, the maker of the AI model",
    url: "https://api.anthropic.com/v1/messages",
    model: "claude-sonnet-5-6",
    effort: "medium", // the model's own default, written down so that every run is the same
    price: { input: 2, cacheWrite: 2.5, cacheRead: 0.1, output: 10 },
    keyName: "ANTHROPIC_API_KEY",
    // Some keys belong to a person or a service account. They also need the workspace.
    headers: (key, workspace) => ({ "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", ...(workspace ? { "anthropic-workspace-id": workspace } : {}) }),
  },
};
