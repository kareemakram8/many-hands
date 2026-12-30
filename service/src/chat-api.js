// For providers that speak the same chat format as the starter kit. The request is built again
// from the parts we allow. The answer is read and written again, so that hidden reasoning,
// unknown fields and half answers never reach the page.
import { ENDINGS } from "./messages-api.js";

export function toChatApi({ messages, tools, choice = "auto" }, { model, maxOutput, extra }) {
  return {
    model, stream: true, stream_options: { include_usage: true }, max_completion_tokens: maxOutput, ...extra,
    messages: messages.filter((item) => item.role !== "assistant" || item.content?.trim() || item.tool_calls?.length).map(({ role, content, tool_calls: calls, tool_call_id: id }) => ({ role, content: content ?? (role === "assistant" ? null : ""), ...(calls?.length ? { tool_calls: calls.map((call) => ({ id: call.id, type: "function", function: { name: call.function.name, arguments: call.function.arguments || "{}" } })) } : {}), ...(role === "tool" ? { tool_call_id: id } : {}) })),
    ...(tools?.length ? { tools: tools.map(({ function: tool }) => ({ type: "function", function: { name: tool.name, description: tool.description ?? "", parameters: tool.parameters ?? { type: "object", properties: {} } } })), tool_choice: choice } : {}),
  };
}

const ENDS = { length: "max_tokens", content_filter: "refusal" };
// The same shape as AnswerReader in messages-api.js.
export class ChatReader {
  #rest = ""; #decoder = new TextDecoder(); #calls = []; #said = false; #id = "";
  usage = null; model = null; stop = null; finished = false; failed = null; text = ""; tools = []; thinkingTokens = null;

  read(bytes) {
    this.#rest += this.#decoder.decode(bytes, { stream: true });
    const lines = this.#rest.split("\n");
    this.#rest = lines.pop();
    return lines.map((line) => this.#line(line.trim())).join("");
  }
  end() { const last = this.#line(this.#rest.trim()); this.#rest = ""; if (!this.finished) this.failed ??= "the stream ended too early"; return last; }

  #chunk(delta, finish = null) { return `data: ${JSON.stringify({ id: this.#id, object: "chat.completion.chunk", model: this.model, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`; }
  #line(line) {
    if (!line.startsWith("data:") || this.failed || this.finished) return "";
    if (line.slice(5).trim() === "[DONE]") return this.#close();
    let data;
    try { data = JSON.parse(line.slice(5)); } catch { this.failed = "a part of the stream could not be read"; return ""; }
    if (data.error || data.errors?.length) { this.failed = "the provider reported an error"; return ""; }
    this.#id ||= data.id ?? ""; this.model ??= data.model ?? null;
    const { usage } = data;
    if (Number.isInteger(usage?.prompt_tokens) && Number.isInteger(usage?.completion_tokens)) {
      this.usage = { input: usage.prompt_tokens, cacheWrite: 0, cacheRead: 0, output: usage.completion_tokens };
      this.thinkingTokens = usage.completion_tokens_details?.reasoning_tokens ?? this.thinkingTokens;
    }
    const choice = data.choices?.[0];
    if (!choice) return "";
    if (choice.finish_reason) this.stop = ENDS[choice.finish_reason] ?? choice.finish_reason;
    // Tool calls wait until the end, because one that was cut off must never run.
    for (const piece of choice.delta?.tool_calls ?? []) {
      const known = Number.isInteger(piece.index) ? this.#calls.find((call) => call.index === piece.index) : piece.id ? this.#calls.find((call) => call.id === piece.id) : piece.function?.name ? undefined : this.#calls.at(-1);
      const call = known ?? this.#calls[this.#calls.push({ index: Number.isInteger(piece.index) ? piece.index : null, id: "", name: "", json: "" }) - 1];
      call.id ||= piece.id ?? ""; call.name ||= piece.function?.name ?? "";
      const part = piece.function?.arguments;
      call.json += typeof part === "string" ? part : part && typeof part === "object" ? JSON.stringify(part) : "";
    }
    const words = choice.delta?.content;
    if (typeof words !== "string" || !words) return "";
    this.text += words; this.#said ||= words.trim() !== "";
    return this.#chunk({ role: "assistant", content: words });
  }
  #close() {
    this.finished = true;
    const whole = this.#calls.filter((call) => { try { const value = JSON.parse(call.json || "{}"); return call.name && value && typeof value === "object" && !Array.isArray(value); } catch { return false; } });
    this.tools = whole.map((call) => ({ name: call.name, arguments: call.json || "{}" }));
    let out = "";
    if (whole.length) out += this.#chunk({ role: "assistant", tool_calls: whole.map((call, index) => ({ index, id: call.id || `call_${crypto.randomUUID().slice(0, 12)}`, type: "function", function: { name: call.name, arguments: call.json || "{}" } })) });
    else if (!this.#said) { const words = ENDINGS[this.stop] ?? "The AI gave an empty answer. Please ask again."; this.text += words; out += this.#chunk({ role: "assistant", content: words }); }
    out += this.#chunk({}, whole.length ? "tool_calls" : this.stop === "max_tokens" ? "length" : this.stop === "refusal" ? "content_filter" : "stop");
    if (this.usage) out += `data: ${JSON.stringify({ id: this.#id, object: "chat.completion.chunk", model: this.model, choices: [], usage: { prompt_tokens: this.usage.input, completion_tokens: this.usage.output } })}\n\n`;
    return `${out}data: [DONE]\n\n`;
  }
}
