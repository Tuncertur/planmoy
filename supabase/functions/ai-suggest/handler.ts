// ai-suggest istek akışı (saf; Deno.serve ve supabase-js dışarıdan verilir → node --test ile sınanır).
// Dış sağlayıcıya istek yapan HİÇBİR kod yok; kararı adult.ts verir.
import { ageStatusFrom, decideMode, ruleSuggestion } from "./adult.ts";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Eski Play istemcisi `lang` göndermez. WebView'in Accept-Language başlığı cihaz dilini taşır;
// eski istemcinin metin zinciri "etkin dil → en → tr" olduğundan Türkçe dışı her dil → en, başlık yoksa tr.
export function langFromHeader(h: string | null): "tr" | "en" {
  const first = (h ?? "").split(",")[0]?.trim().toLowerCase().split(/[-;_]/)[0] ?? "";
  if (!first || first === "*") return "tr";
  return first === "tr" ? "tr" : "en";
}

export const MAX_BODY = 16_384;

// Gövdeyi akıştan en çok `max` bayt okur; aşarsa akışı iptal eder ve null döner.
export async function readCapped(req: Request, max: number): Promise<string | null> {
  if (!req.body) return "";
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) { await reader.cancel().catch(() => {}); return null; }
    parts.push(value);
  }
  const all = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.byteLength; }
  return new TextDecoder().decode(all);
}

export type SuggestDeps = {
  getUser: (authHeader: string) => Promise<{ id: string } | null>;
  env: (key: string) => string | undefined;
  /** Sunucudaki yaş BEYANI kaydı (user_age_attestations, migration 0039). Verilmezse yaş "unknown" kalır. */
  getAttestation?: (authHeader: string, userId: string) => Promise<{ data: unknown; error: unknown }>;
  now?: () => Date;
};

export async function handleSuggest(req: Request, deps: SuggestDeps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, reason: "method-not-allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ ok: false, reason: "no-auth", suggestion: null }, 401);
  const user = await deps.getUser(authHeader);
  if (!user) return json({ ok: false, reason: "invalid-session", suggestion: null }, 401);

  // 18+ alanı: karar SUNUCUDA. Yaş doğrulama kaynağı henüz yok; beyan kaydı doğrulama sayılmaz.
  // Gövdeden yalnız `lang` okunur; system/prompt (kullanıcı verisi) hiçbir yere iletilmez.
  let lang: unknown = undefined;
  // Gövde yalnız `lang` için okunur; büyük gövde ayrıştırılmaz (eski istemcinin system/prompt'u gereksiz).
  const len = Number(req.headers.get("Content-Length") ?? "0");
  if (Number.isFinite(len) && len <= MAX_BODY) {
    try {
      const text = await readCapped(req, MAX_BODY); // başlık yok/yanlışsa da en çok MAX_BODY bayt okunur
      if (text !== null) lang = JSON.parse(text)?.lang;
    } catch { /* gövde yok/bozuk: varsayılan dil */ }
  }
  if (lang !== "tr" && lang !== "en") lang = langFromHeader(req.headers.get("Accept-Language"));
  const now = deps.now?.() ?? new Date();
  // Yaş beyanı kaydı yalnız 18 altı / beyanlı yetişkin ayrımı içindir; beyan doğrulama SAYILMAZ, dış AI'yı açmaz.
  // Kayıt yoksa, tablo henüz yoksa, okuma hata verir veya fırlatırsa yaş "unknown" kalır (fail-closed).
  let attestation: unknown = null;
  if (deps.getAttestation) {
    try {
      const r = await deps.getAttestation(authHeader, user.id);
      attestation = r && !r.error ? r.data : null;
    } catch { attestation = null; }
  }
  const mode = decideMode({ enabled: deps.env("AI_ENABLED"), provider: deps.env("AI_PROVIDER") }, ageStatusFrom({ attestation }));
  const reason = mode.kind === "rules" ? mode.reason : "ai-off"; // sağlayıcı bağdaştırıcısı yok
  return json({ ok: true, suggestion: ruleSuggestion(lang, now), source: "rules", reason });
}
