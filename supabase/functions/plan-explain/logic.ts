// Planmoy — Akıllı Plan açıklama katmanı (Y-G6, Tuncer 04.12.2026). KAPALI hazırlanır.
// Planı PLANMOY hesaplar (src/lib/smartPlan.ts); dış model YALNIZ o seçenekleri açıklar.
// Dış çağrı ŞARTLARI (hepsi birden): sunucu kaydına göre DOĞRULANMIŞ 18+ (beyan yetmez),
// kullanıcının açık tercihi, sağlayıcı bu dosyada kayıtlı VE şartları doğrulanmış, anahtar tanımlı.
// Şu an kayıtlı sağlayıcı YOK → kimse için dış çağrı yapılmaz. Kayıt yalnız incelenen PR ile değişir.
// Gönderilen veri: yalnız sayılar ve sabit kodlar. İsim, görev/randevu başlığı, serbest not, sağlık bilgisi YOK.
import { PROVIDER_TERMS_VERIFIED, type AgeStatus } from "../ai-suggest/adult.ts";

export const EXPLAIN_PROVIDERS: readonly string[] = Object.freeze([]);

export type ExplainOption = {
  kind: "slot" | "no-slot";
  durationMin: number;
  startsInMin?: number;
  dueInMin: number;
  urgent?: boolean;
  movedPastConflict?: boolean;
  freeMinBeforeDue?: number;
  searchedUntilInMin?: number;
};
export type ExplainRequest = { lang: "tr" | "en"; options: ExplainOption[] };

const OPT_KEYS = new Set(["kind", "durationMin", "startsInMin", "dueInMin", "urgent", "movedPastConflict", "freeMinBeforeDue", "searchedUntilInMin"]);
const int = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
const WEEK = 60 * 24 * 14;

/** Katı doğrulama: bilinmeyen alan (ör. title, name, note) içeren istek REDDEDİLİR, sağlayıcıya ulaşmaz. */
export function parseExplainRequest(body: unknown): ExplainRequest | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  if (Object.keys(b).some((k) => k !== "lang" && k !== "options")) return null;
  const lang = b.lang === "en" ? "en" : b.lang === "tr" ? "tr" : null;
  if (!lang || !Array.isArray(b.options) || b.options.length < 1 || b.options.length > 3) return null;
  const options: ExplainOption[] = [];
  for (const o of b.options) {
    if (!o || typeof o !== "object" || Array.isArray(o)) return null;
    const r = o as Record<string, unknown>;
    if (Object.keys(r).some((k) => !OPT_KEYS.has(k))) return null;
    if (r.kind !== "slot" && r.kind !== "no-slot") return null;
    if (!int(r.durationMin, 5, 720) || !int(r.dueInMin, -WEEK, WEEK)) return null;
    if (r.startsInMin !== undefined && !int(r.startsInMin, 0, WEEK)) return null;
    if (r.freeMinBeforeDue !== undefined && !int(r.freeMinBeforeDue, 0, 720)) return null;
    if (r.searchedUntilInMin !== undefined && (r.kind !== "no-slot" || !int(r.searchedUntilInMin, 0, WEEK))) return null;
    for (const k of ["urgent", "movedPastConflict"]) if (r[k] !== undefined && typeof r[k] !== "boolean") return null;
    if (r.kind === "slot" && r.startsInMin === undefined) return null;
    options.push({ ...(r as ExplainOption) });
  }
  return { lang, options };
}

export type ExplainGate =
  | { open: false; reason: "age-unknown" | "under18" | "adult-not-verified" | "no-opt-in" | "no-provider" | "provider-terms-unverified" | "no-key" }
  | { open: true; provider: string };

export function explainGate(
  p: { age: AgeStatus; optIn: boolean; provider?: string | null; hasKey: boolean },
  registered: readonly string[] = EXPLAIN_PROVIDERS,
  termsVerified: Readonly<Record<string, true>> = PROVIDER_TERMS_VERIFIED,
): ExplainGate {
  if (p.age === "unknown") return { open: false, reason: "age-unknown" };
  if (p.age === "under18") return { open: false, reason: "under18" };
  if (p.age !== "verified-adult") return { open: false, reason: "adult-not-verified" };
  if (p.optIn !== true) return { open: false, reason: "no-opt-in" };
  const prov = (p.provider ?? "").trim().toLowerCase();
  if (!prov || !registered.includes(prov)) return { open: false, reason: "no-provider" };
  if (termsVerified[prov] !== true) return { open: false, reason: "provider-terms-unverified" };
  if (!p.hasKey) return { open: false, reason: "no-key" };
  return { open: true, provider: prov };
}

export type ChatMessage = { role: "system" | "user"; content: string };

/** Modele giden metin: yalnız seçeneklerin sayısal özeti. Yeni saat/görev uydurması yasak. */
export function buildMessages(req: ExplainRequest): ChatMessage[] {
  const sys =
    req.lang === "tr"
      ? "Sen PLANMOY'un plan açıklayıcısısın. Sana verilen seçenekleri PLANMOY hesapladı. Yalnız bunları kısa ve sade Türkçe ile açıkla; yeni saat, görev ya da tavsiye ekleme; searchedUntilInMin varsa boşluk yalnız o ana kadar arandı, son tarihe kadar boşluk olmadığını söyleme; tıbbi, hukuki veya finansal yorum yapma. En fazla 3 cümle."
      : "You explain plans computed by PLANMOY. Explain only the given options in short, plain English; do not add new times, tasks or advice; if searchedUntilInMin is present the search only reached that point, so do not say there is no gap before the deadline; no medical, legal or financial commentary. At most 3 sentences.";
  return [
    { role: "system", content: sys },
    { role: "user", content: JSON.stringify({ options: req.options }) },
  ];
}

export interface ExplainProvider {
  explain(messages: ChatMessage[], signal: AbortSignal): Promise<string>;
}

/** Sağlayıcı hata/zaman aşımı/boş/aşırı uzun yanıtında PLANMOY'un kendi önerisi gösterilir (source:"own"). */
export async function explainWith(provider: ExplainProvider, req: ExplainRequest, timeoutMs = 8000): Promise<{ source: "provider"; text: string } | { source: "own"; reason: string }> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const text = (await Promise.race([
      provider.explain(buildMessages(req), ac.signal),
      new Promise<never>((_, rej) => ac.signal.addEventListener("abort", () => rej(new Error("timeout")))),
    ])).trim();
    if (!text) return { source: "own", reason: "empty" };
    if (text.length > 600) return { source: "own", reason: "too-long" };
    return { source: "provider", text };
  } catch (e) {
    return { source: "own", reason: (e as Error)?.message === "timeout" ? "timeout" : "provider-error" };
  } finally {
    clearTimeout(timer);
  }
}
