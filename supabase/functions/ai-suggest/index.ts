// Planmoy — Genel amaçlı AI öneri fonksiyonu
//
// Karar (03.12.2026): Gemini kaldırıldı. 18 yaş altına yapay zekâ sağlayıcısı çağrılmaz;
// yetişkinler için yeni sağlayıcı ayrı bir değişiklikle bağlanır (bkz. logic.ts).
// Bu sürümde hiçbir dış sağlayıcıya istek GİTMEZ ve hiçbir sayaç/bütçe harcanmaz:
// kapı kapalıyken kural tabanlı (sabit, kullanıcı verisi kullanmayan) öneri döner; dış istek yok.
//
// Yeni sağlayıcı bağlanırken korunacak maliyet korumaları (migration 0032 + _shared/paid-api.ts):
// FREE planda ücretli API kapalı, saatlik limit (check_and_log_ai_usage), atomik rezervasyon
// (reservePaidApi), gerçek kullanımla mutabakat/iade (settlePaidApi), fail-closed.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { ageStatusFrom, decideMode, ruleSuggestion } from "./adult.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, reason: "method-not-allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ ok: false, reason: "no-auth", suggestion: null }, 401);
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
  } = await userClient.auth.getUser();
  if (!user) return json({ ok: false, reason: "invalid-session", suggestion: null }, 401);

  // 18+ alanı: karar SUNUCUDA (adult.ts). Gerçek yaş doğrulama kaynağı henüz yok ve yaş beyanı
  // doğrulama sayılmaz → herkes "unknown"/"declared" → yalnız kural tabanlı öneri, dışarı istek yok.
  let lang: unknown = undefined;
  try { lang = (await req.json())?.lang; } catch { /* gövde yok/bozuk: varsayılan dil */ }
  const age = ageStatusFrom({});
  const mode = decideMode({ enabled: Deno.env.get("AI_ENABLED"), provider: Deno.env.get("AI_PROVIDER") }, age);
  if (mode.kind === "rules") return json({ ok: true, suggestion: ruleSuggestion(lang), source: "rules", reason: mode.reason });

  // Sağlayıcı bağdaştırıcısı yok: bu dala ulaşılsa bile dış istek yapılmaz.
  return json({ ok: true, suggestion: ruleSuggestion(lang), source: "rules", reason: "ai-off" });
});
