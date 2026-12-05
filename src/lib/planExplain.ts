// Akıllı Plan açıklaması (istemci). Varsayılan: PLANMOY'un kendi metni. Dış açıklama YALNIZ kullanıcı açıkça
// tercih ettiyse istenir; sunucu ayrıca doğrulanmış 18+ ve kayıtlı sağlayıcı şartını uygular.
// Herhangi bir hata/kapalı kapıda kendi öneri metni AYNEN gösterilir. Gönderilen: yalnız sayılar (toExplainOptions).
import { describe, toExplainOptions, type NoSlot, type Suggestion } from "./smartPlan.ts";

type Invoke = (name: string, opts: { body: unknown }) => Promise<{ data: unknown; error: unknown }>;

export async function explainOrOwn(
  items: Array<Suggestion | NoSlot>,
  now: Date,
  lang: "tr" | "en",
  deps: { optIn: boolean; invoke: Invoke },
): Promise<{ texts: string[]; source: "own" | "provider"; explanation?: string }> {
  const own = items.map((i) => describe(i, now, lang));
  if (!deps.optIn || !items.length) return { texts: own, source: "own" };
  try {
    const { data, error } = await deps.invoke("plan-explain", { body: { lang, options: toExplainOptions(items, now) } });
    const d = data as { ok?: unknown; source?: unknown; text?: unknown } | null;
    if (error || !d || d.ok !== true || d.source !== "provider" || typeof d.text !== "string" || !d.text.trim()) return { texts: own, source: "own" };
    return { texts: own, source: "provider", explanation: d.text.trim() };
  } catch {
    return { texts: own, source: "own" };
  }
}
