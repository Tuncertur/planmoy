// OpenAI bağdaştırıcısı — HAZIR ama KAPALI: EXPLAIN_PROVIDERS boş olduğu için hiçbir yerden kurulmaz.
// Bu turda gerçek anahtar ve gerçek API çağrısı YOK; testler sahte `fetchImpl` ile çalışır.
import type { ChatMessage, ExplainProvider } from "./logic.ts";

export const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

export function makeOpenAiProvider(cfg: { apiKey: string; model: string; fetchImpl: typeof fetch }): ExplainProvider {
  return {
    async explain(messages: ChatMessage[], signal: AbortSignal): Promise<string> {
      const res = await cfg.fetchImpl(OPENAI_URL, {
        method: "POST",
        signal,
        headers: { Authorization: `Bearer ${cfg.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: cfg.model, messages, max_tokens: 200, temperature: 0.2, store: false }),
      });
      if (!res.ok) throw new Error(`http-${res.status}`);
      const j = (await res.json()) as { choices?: Array<{ message?: { content?: unknown } }> };
      const c = j.choices?.[0]?.message?.content;
      if (typeof c !== "string") throw new Error("bad-response");
      return c;
    },
  };
}
