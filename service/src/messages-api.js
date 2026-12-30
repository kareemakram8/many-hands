// Translates between the pages and Anthropic's Messages API.
//
// The agents run in the browser with the starter kit, which speaks the OpenAI chat format.
// We may not change the kit, so the translation happens here, on the server side.
//
// Claude thinks before it uses a tool. Its thinking arrives as signed blocks, and Anthropic
// wants them back unchanged with the tool's result. The kit returns one field of a tool call
// exactly as it came, `extra_content`. The blocks travel there and back in it. The signature
// is encrypted and the text is empty, so nobody can read Claude's thinking on the way.

const parsed = (text) => { try { const value = JSON.parse(text || "{}"); return value && typeof value === "object" && !Array.isArray(value) ? value : { request: String(text) }; } catch { return { request: String(text) }; } };
const isLayout = (value) => Array.isArray(value) && value.length <= 40 && value.every((item) => item && (Number.isInteger(item.call) || (item.type === "text" && typeof item.text === "string") || (item.type === "thinking" && typeof item.thinking === "string" && typeof item.signature === "string") || (item.type === "redacted_thinking" && typeof item.data === "string")));

function assistantBlocks({ content, tool_calls: calls = [] }) {
  const tools = calls.map((call) => ({ type: "tool_use", id: call.id, name: call.function?.name, input: parsed(call.function?.arguments) }));
  const layout = calls[0]?.extra_content?.anthropic;
  if (isLayout(layout) && layout.filter((item) => Number.isInteger(item.call)).map((item) => item.call).join() === tools.map((_, index) => index).join()) {
    return layout.map((item) => (Number.isInteger(item.call) ? tools[item.call] : item.type === "text" ? { type: "text", text: item.text } : item.type === "thinking" ? { type: "thinking", thinking: item.thinking, signature: item.signature } : { type: "redacted_thinking", data: item.data }));
  }
  return [...(content?.trim() ? [{ type: "text", text: content }] : []), ...tools];
}

// chat: { messages, tools } in the kit's format. Returns the body for POST /v1/messages.
export function toMessagesApi({ messages, tools }, { model, effort, maxOutput }) {
  const list = [];
  const add = (role, blocks) => { if (!blocks.length) return; if (list.at(-1)?.role === role) list.at(-1).content.push(...blocks); else list.push({ role, content: blocks }); };
  for (const item of messages) {
    if (item.role === "user" && item.content?.trim()) add("user", [{ type: "text", text: item.content }]);
    if (item.role === "assistant") add("assistant", assistantBlocks(item));
    if (item.role === "tool") add("user", [{ type: "tool_result", tool_use_id: item.tool_call_id, ...(item.content ? { content: item.content } : {}) }]);
  }
  return {
    model, max_tokens: maxOutput, stream: true, output_config: { effort },
    system: messages.filter((item) => item.role === "system").map((item) => item.content).join("\n\n"),
    messages: list,
    ...(tools?.length ? { tools: tools.map(({ function: tool }) => ({ name: tool.name, description: tool.description ?? "", input_schema: tool.parameters ?? { type: "object", properties: {} } })), tool_choice: { type: "auto" } } : {}),
  };
}

// The words a visitor sees when Claude ends without an answer.
export const ENDINGS = { refusal: "The AI declined to answer this. Nothing on this page changed.", max_tokens: "The AI's answer became too long and was stopped. Nothing on this page changed. Please ask again.", model_context_window_exceeded: "This chat has become too long. Start a new chat, then ask again." };
const FINISH = { end_turn: "stop", stop_sequence: "stop", tool_use: "tool_calls", max_tokens: "length", model_context_window_exceeded: "length", refusal: "content_filter" };

// Reads Anthropic's stream and gives back the kit's stream, piece by piece.
// `failed` means the answer cannot be trusted: the caller must cut the stream, not end it.
export class AnswerReader {
  #rest = ""; #decoder = new TextDecoder(); #blocks = new Map(); #layout = []; #calls = 0; #said = false; #id = "";
  usage = null; model = null; stop = null; finished = false; failed = null; text = ""; tools = []; thinkingTokens = null;

  read(bytes) {
    this.#rest += this.#decoder.decode(bytes, { stream: true });
    const lines = this.#rest.split("\n");
    this.#rest = lines.pop();
    return lines.map((line) => this.#line(line.trim())).join("");
  }
  end() { const last = this.#line(this.#rest.trim()); this.#rest = ""; if (!this.finished) this.failed ??= "the stream ended too early"; return last; }

  #chunk(delta, finish = null) { return `data: ${JSON.stringify({ id: this.#id, object: "chat.completion.chunk", model: this.model, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`; }
  #count(usage) {
    if (!usage) return;
    const now = this.usage ?? { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };
    const take = (value, old) => (Number.isInteger(value) && value >= 0 ? value : old);
    this.usage = { input: take(usage.input_tokens, now.input), cacheWrite: take(usage.cache_creation_input_tokens, now.cacheWrite), cacheRead: take(usage.cache_read_input_tokens, now.cacheRead), output: take(usage.output_tokens, now.output) };
    this.thinkingTokens = take(usage.output_tokens_details?.thinking_tokens, this.thinkingTokens);
  }
  #line(line) {
    if (!line.startsWith("data:") || this.failed || this.finished) return "";
    let data;
    try { data = JSON.parse(line.slice(5)); } catch { this.failed = "a part of the stream could not be read"; return ""; }
    const block = this.#blocks.get(data.index);
    switch (data.type) {
      case "message_start":
        this.#id = data.message.id; this.model = data.message.model; this.#count(data.message.usage);
        return this.#chunk({ role: "assistant", content: "" });
      case "content_block_start":
        this.#blocks.set(data.index, { ...data.content_block, json: "" });
        return "";
      case "content_block_delta": {
        const { delta } = data;
        if (!block) return "";
        if (delta.type === "text_delta") { block.text += delta.text; this.text += delta.text; this.#said ||= delta.text.trim() !== ""; return this.#chunk({ content: delta.text }); }
        if (delta.type === "input_json_delta") block.json += delta.partial_json;
        if (delta.type === "thinking_delta") block.thinking += delta.thinking;
        if (delta.type === "signature_delta") block.signature = (block.signature ?? "") + delta.signature;
        return "";
      }
      case "content_block_stop": {
        if (block?.type === "text" && block.text) this.#layout.push({ type: "text", text: block.text });
        if (block?.type === "thinking") this.#layout.push({ type: "thinking", thinking: block.thinking, signature: block.signature });
        if (block?.type === "redacted_thinking") this.#layout.push({ type: "redacted_thinking", data: block.data });
        if (block?.type !== "tool_use") return "";
        // A tool call is passed on only when it is complete. One that was cut off never runs.
        const input = block.json || "{}";
        try { JSON.parse(input); } catch { return ""; }
        const index = this.#calls++;
        this.#layout.push({ call: index });
        this.tools.push({ name: block.name, arguments: input });
        return this.#chunk({ tool_calls: [{ index, id: block.id, type: "function", function: { name: block.name, arguments: input } }] });
      }
      case "message_delta":
        this.stop = data.delta?.stop_reason ?? this.stop; this.#count(data.usage);
        return "";
      case "message_stop": {
        this.finished = true;
        let out = "";
        if (this.#calls) out += this.#chunk({ tool_calls: [{ index: 0, extra_content: { anthropic: this.#layout } }] });
        else if (!this.#said) { const words = ENDINGS[this.stop] ?? "The AI gave an empty answer. Please ask again."; this.text += words; out += this.#chunk({ content: words }); }
        out += this.#chunk({}, this.#calls ? "tool_calls" : FINISH[this.stop] ?? "stop");
        if (this.usage) out += `data: ${JSON.stringify({ id: this.#id, object: "chat.completion.chunk", model: this.model, choices: [], usage: { prompt_tokens: this.usage.input + this.usage.cacheWrite + this.usage.cacheRead, completion_tokens: this.usage.output } })}\n\n`;
        return `${out}data: [DONE]\n\n`;
      }
      case "error":
        this.failed = data.error?.type ?? "error"; // For example overloaded_error, after a good start.
        return "";
      default: return ""; // ping, and anything new
    }
  }
}
