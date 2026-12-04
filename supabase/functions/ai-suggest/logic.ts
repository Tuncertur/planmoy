// Planmoy — AI öneri kapısı: SAF mantık (ağ/DB yok; Deno ve Node ile test edilir).
//
// Karar (03.12.2026): Gemini kaldırıldı. 18 yaş altına yapay zekâ sağlayıcısı çağrılmaz
// (kural tabanlı yanıt); yetişkinler için yeni sağlayıcı ayrı bir değişiklikle bağlanır.
// Kapı fail-closed: aşağıdaki ÜÇ koşulun hepsi sağlanmadıkça dışarıya hiçbir istek gitmez.
//  1) AI_ENABLED tam olarak "true"
//  2) AI_PROVIDER, kodda bağdaştırıcısı bulunan bir sağlayıcı (şu an liste BOŞ)
//  3) Kullanıcının yetişkin olduğu SUNUCU kaydıyla doğrulanmış (istemci beyanı yetmez)

/** Kodda bağdaştırıcısı bulunan sağlayıcılar. Yeni sağlayıcı eklenince buraya yazılır. */
export const REGISTERED_PROVIDERS: readonly string[] = [];

export type AiGate =
  | { open: true; provider: string }
  | { open: false; reason: "ai-off" | "adult-required" };

export function aiGate(
  env: { enabled?: string | null; provider?: string | null },
  adultVerified: boolean,
  registered: readonly string[] = REGISTERED_PROVIDERS,
): AiGate {
  if (env.enabled !== "true") return { open: false, reason: "ai-off" };
  const provider = typeof env.provider === "string" ? env.provider.trim().toLowerCase() : "";
  if (!provider || !registered.includes(provider)) return { open: false, reason: "ai-off" };
  if (adultVerified !== true) return { open: false, reason: "adult-required" };
  return { open: true, provider };
}
