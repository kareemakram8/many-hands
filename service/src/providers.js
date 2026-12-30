// The AI providers that the judges' service and the real-AI trials know. There is no
// default: someone must choose one by name. The model is the same in both.
// Prices are US dollars for one million tokens, read on December 30, 2026.
export const PROVIDERS = {
  anthropic: {
    company: "Anthropic, the maker of the AI model",
    url: "https://api.anthropic.com/v1/chat/completions",
    model: "claude-sonnet-5-6",
    price: { input: 2, output: 10 },
    keyName: "ANTHROPIC_API_KEY",
    extra: {},
    // Some Anthropic keys belong to a person or a service account. They need this header.
    headers: (workspace) => (workspace ? { "anthropic-workspace-id": workspace } : {}),
  },
  openrouter: {
    company: "OpenRouter, which passes them to Anthropic, the maker of the AI model",
    url: "https://openrouter.ai/api/v1/chat/completions",
    model: "anthropic/claude-sonnet-5.6",
    price: { input: 2, output: 10 },
    keyName: "OPENROUTER_API_KEY",
    // Anthropic only, and never another company or model by itself.
    extra: { provider: { only: ["anthropic"], allow_fallbacks: false, data_collection: "deny" } },
    headers: () => ({}),
  },
};
