// Planmoy — 18+ öneri alanı: erişim kararı SUNUCUDA (Y-G6, Tuncer 04.12.2026).
// SAF mantık (ağ/DB yok; Node ve Deno ile test edilir).
//
// Kurallar:
//  - Yaş bilinmiyor veya 18 altı → dış sağlayıcıya veri GİTMEZ, yalnız kural tabanlı öneri.
//  - Basit yaş BEYANI doğrulama sayılmaz → beyanlı yetişkin de kural tabanlı öneri alır.
//  - Doğrulanmış yetişkin bile, sağlayıcının şartları (yaş sınırı, veri kullanımı) bu dosyada
//    doğrulanmış olarak işaretlenmeden dış AI'ya erişemez. İşaret yalnız inceleme gören PR ile değişir;
//    ortam değişkeniyle açılamaz.
import { aiGate, REGISTERED_PROVIDERS } from "./logic.ts";

export type AgeStatus = "unknown" | "under18" | "declared-adult" | "verified-adult";

/** Şartları birincil kaynaktan doğrulanmış sağlayıcılar. Şu an BOŞ: dış AI herkese kapalı. */
export const PROVIDER_TERMS_VERIFIED: Readonly<Record<string, true>> = Object.freeze({});

/**
 * Sunucu kayıtlarından yaş durumu. `verification` yalnız gerçek bir yaş doğrulama kaydıdır
 * (henüz böyle bir kaynak yok); `attestation` kullanıcının kendi beyanıdır.
 * Biçimi bozuk her girdi "unknown" sayılır (fail-closed).
 */
export function ageStatusFrom(rec: { verification?: unknown; attestation?: unknown }): AgeStatus {
  const v = rec.verification as { verified_adult?: unknown } | null | undefined;
  if (v && typeof v === "object" && !Array.isArray(v) && v.verified_adult === true) return "verified-adult";
  const a = rec.attestation as { min_age?: unknown } | null | undefined;
  if (!a || typeof a !== "object" || Array.isArray(a)) return "unknown";
  const m = a.min_age;
  if (typeof m !== "number" || !Number.isInteger(m)) return "unknown";
  return m >= 18 ? "declared-adult" : "under18";
}

export type SuggestMode =
  | { kind: "rules"; reason: "age-unknown" | "under18" | "adult-not-verified" | "ai-off" | "provider-terms-unverified" }
  | { kind: "provider"; provider: string };

export function decideMode(
  env: { enabled?: string | null; provider?: string | null },
  age: AgeStatus,
  registered: readonly string[] = REGISTERED_PROVIDERS,
  termsVerified: Readonly<Record<string, true>> = PROVIDER_TERMS_VERIFIED,
): SuggestMode {
  if (age === "unknown") return { kind: "rules", reason: "age-unknown" };
  if (age === "under18") return { kind: "rules", reason: "under18" };
  if (age !== "verified-adult") return { kind: "rules", reason: "adult-not-verified" };
  const g = aiGate(env, true, registered);
  if (!g.open) return { kind: "rules", reason: "ai-off" };
  if (termsVerified[g.provider] !== true) return { kind: "rules", reason: "provider-terms-unverified" };
  return { kind: "provider", provider: g.provider };
}

export const ETIKET: Record<"tr" | "en", string> = {
  tr: "Genel ipucu (yapay zekâ değil): ",
  en: "General tip (not AI): ",
};
const KURALLAR: Record<"tr" | "en", readonly string[]> = {
  tr: [
    "Günün en önemli üç işini seç ve ilkine sabah takviminde 30 dakikalık bir blok ayır.",
    "Yarınki randevularını kontrol et; her birinin öncesine 10 dakikalık hazırlık payı ekle.",
    "Bu haftanın görevlerinden ertelenenleri gözden geçir: ya bir tarih ver ya da listeden çıkar.",
    "Uzun bir iş için 25 dakikalık odak aralıkları planla, aralarına kısa molalar koy.",
  ],
  en: [
    "Pick today's three most important tasks and block 30 minutes in the morning for the first one.",
    "Check tomorrow's appointments and add a 10-minute buffer before each.",
    "Review this week's postponed tasks: give each a date or remove it.",
    "Plan 25-minute focus blocks for a long task, with short breaks in between.",
  ],
};

/** Kural tabanlı öneri: kullanıcı verisi kullanmaz, dışarı istek atmaz, belirlenimci. */
export function ruleSuggestion(lang: unknown, now: Date = new Date()): string {
  const l = lang === "en" ? "en" : "tr";
  const list = KURALLAR[l];
  const day = Math.floor(now.getTime() / 86_400_000);
  // Eski Play istemcisi `source` alanını göstermez; etiket metnin içinde olmalı ki kullanıcı
  // bunun kişisel/yapay zekâ önerisi değil genel ipucu olduğunu görsün.
  return ETIKET[l] + list[((day % list.length) + list.length) % list.length];
}
