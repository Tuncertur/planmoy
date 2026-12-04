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

/** Yetişkin beyanı için gereken eşik. */
export const ADULT_AGE = 18;

/**
 * Sunucudaki yaş beyanı kaydından (user_age_attestations, migration 0037) yetişkin koşulunu okur.
 * Fail-closed: kayıt yoksa, okunamadıysa veya eşik 18'den küçükse false. Yalnız gerçek sayı kabul edilir.
 * Bu bir beyan kaydıdır; yaş doğrulaması değildir.
 */
export function adultFromAttestation(row: unknown, readError: unknown = null): boolean {
  if (readError) return false;
  if (!row || typeof row !== "object") return false;
  const v = (row as { min_age?: unknown }).min_age;
  return typeof v === "number" && Number.isInteger(v) && v >= ADULT_AGE;
}

export type SuggestDeps = {
  env: { enabled?: string | null; provider?: string | null };
  /** Doğrulanmış oturumun kullanıcı kimliği; oturum yoksa/geçersizse null. */
  userId: string | null;
  /** Kullanıcının kendi oturumuyla yaş beyanı kaydını okur (RLS). */
  readAttestation(userId: string): Promise<{ data: unknown; error: unknown }>;
  registered?: readonly string[];
};
export type SuggestResult = { status: number; body: { ok: false; reason: string; suggestion: null } };

/**
 * İstek akışının tamamı (oturum → yaş kaydı → kapı), ağ/DB dışarıdan verilerek test edilir.
 * Kayıt okunurken hata fırlatılsa da kapı kapalı kalır. Kayıtlı bağdaştırıcı olmadığı için
 * kapı açılsa bile dış istek yapılmaz ("ai-off").
 */
export async function handleSuggest(d: SuggestDeps): Promise<SuggestResult> {
  const out = (reason: string, status = 200): SuggestResult => ({ status, body: { ok: false, reason, suggestion: null } });
  if (!d.userId) return out("invalid-session", 401);
  let adultVerified = false;
  try {
    const { data, error } = await d.readAttestation(d.userId);
    adultVerified = adultFromAttestation(data, error);
  } catch {
    adultVerified = false;
  }
  const gate = aiGate(d.env, adultVerified, d.registered ?? REGISTERED_PROVIDERS);
  if (!gate.open) return out(gate.reason);
  return out("ai-off");
}
