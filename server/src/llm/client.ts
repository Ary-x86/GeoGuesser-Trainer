import { getSettings, type Settings } from "../config.js";
import { recordLlm } from "../services/usage.js";

export type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string; detail?: "low" | "high" | "auto" } };

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string | ContentPart[];
}

export interface ChatResult {
  content: string;
  reasoning?: string;
  model: string;
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  finishReason?: string;
}

export class LlmError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

function endpoint(base: string) {
  return base.replace(/\/+$/, "") + "/chat/completions";
}

export async function chat(
  messages: ChatMessage[],
  opts: { json?: boolean; maxTokens?: number; timeoutMs?: number; settings?: Settings["llm"]; purpose?: string; caseId?: string | null } = {},
): Promise<ChatResult> {
  const s = opts.settings || getSettings().llm;
  if (!s.apiKey && s.provider !== "custom") throw new LlmError("No API key set. Add one under Settings → AI model.");
  const body: Record<string, unknown> = {
    model: s.model,
    messages,
    max_tokens: opts.maxTokens ?? 16000,
    stream: false,
  };
  if (opts.json) body.response_format = { type: "json_object" };
  if (s.provider === "deepseek") {
    body.thinking = { type: s.thinking ? "enabled" : "disabled" };
    if (s.thinking && s.reasoningEffort) body.reasoning_effort = s.reasoningEffort === "medium" ? "high" : s.reasoningEffort;
    if (!s.thinking) body.temperature = s.temperature;
  } else {
    body.temperature = s.temperature;
    if (s.reasoningEffort) {
      if (s.provider === "openrouter") body.reasoning = { effort: s.reasoningEffort };
      else body.reasoning_effort = s.reasoningEffort;
    }
  }
  if (s.provider === "openai") {
    // Newer OpenAI models reject max_tokens/temperature in favour of max_completion_tokens.
    body.max_completion_tokens = body.max_tokens;
    delete body.max_tokens;
    delete body.temperature;
  }
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (s.apiKey) headers.Authorization = `Bearer ${s.apiKey}`;
  if (s.provider === "openrouter") {
    headers["HTTP-Referer"] = "http://localhost";
    headers["X-Title"] = "GeoTrainer";
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 6 * 60_000);
  let res: Response;
  try {
    res = await fetch(endpoint(s.baseUrl), { method: "POST", headers, body: JSON.stringify(body), signal: ctrl.signal });
  } catch (e: any) {
    throw new LlmError(e?.name === "AbortError" ? "The model took too long to answer (timed out)." : `Could not reach ${s.baseUrl}: ${e?.message || e}`);
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  if (!res.ok) {
    let msg = text.slice(0, 600);
    try {
      const j = JSON.parse(text);
      msg = j?.error?.message || j?.message || msg;
    } catch {
      /* keep raw */
    }
    throw new LlmError(`${s.provider} answered ${res.status}: ${msg}`, res.status);
  }
  let j: any;
  try {
    j = JSON.parse(text);
  } catch {
    throw new LlmError("The provider returned something that is not JSON.");
  }
  const choice = j?.choices?.[0];
  const content = choice?.message?.content;
  try {
    recordLlm({ provider: s.provider, model: j?.model || s.model, purpose: opts.purpose || "other", caseId: opts.caseId, usage: j?.usage });
  } catch (e) {
    console.warn("[usage] could not record LLM call:", (e as Error).message);
  }
  return {
    content: typeof content === "string" ? content : Array.isArray(content) ? content.map((p: any) => p.text || "").join("") : "",
    reasoning: choice?.message?.reasoning_content || choice?.message?.reasoning || undefined,
    model: j?.model || s.model,
    usage: j?.usage,
    finishReason: choice?.finish_reason,
  };
}

/** Pull the first JSON object out of a model reply, tolerating code fences and trailing commas. */
export function extractJson(raw: string): any {
  let s = raw.trim();
  s = s.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "");
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start < 0 || end <= start) throw new LlmError("The model reply contained no JSON object.");
  const slice = s.slice(start, end + 1);
  try {
    return JSON.parse(slice);
  } catch {
    const repaired = slice.replace(/,\s*([}\]])/g, "$1").replace(/[\u0000-\u0019]+/g, " ");
    return JSON.parse(repaired);
  }
}
