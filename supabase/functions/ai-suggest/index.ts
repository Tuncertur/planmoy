// Planmoy — Genel amaçlı AI öneri fonksiyonu
//
// Karar (03.12.2026): Gemini kaldırıldı. 18 yaş altına yapay zekâ sağlayıcısı çağrılmaz;
// yetişkinler için yeni sağlayıcı ayrı bir değişiklikle bağlanır (bkz. logic.ts).
// Bu sürümde hiçbir dış sağlayıcıya istek GİTMEZ ve hiçbir sayaç/bütçe harcanmaz:
// kapı kapalıyken "ai-off" (veya "adult-required") döner, uydurma öneri üretilmez.
//
// Yeni sağlayıcı bağlanırken korunacak maliyet korumaları (migration 0032 + _shared/paid-api.ts):
// FREE planda ücretli API kapalı, saatlik limit (check_and_log_ai_usage), atomik rezervasyon
// (reservePaidApi), gerçek kullanımla mutabakat/iade (settlePaidApi), fail-closed.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { handleSuggest } from "./logic.ts";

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

  // Akış (oturum → sunucudaki yaş beyanı kaydı → kapı) logic.ts içindedir ve testlidir.
  // Yaş kaydı kullanıcının kendi oturumuyla okunur (RLS: yalnız kendi satırı; migration 0037).
  // Kayıt yoksa, tablo henüz yoksa veya okuma hata verirse sağlayıcı çağrılmaz.
  const r = await handleSuggest({
    env: { enabled: Deno.env.get("AI_ENABLED"), provider: Deno.env.get("AI_PROVIDER") },
    userId: user?.id ?? null,
    readAttestation: async (uid) => {
      const { data, error } = await userClient.from("user_age_attestations").select("min_age").eq("user_id", uid).maybeSingle();
      return { data, error };
    },
  });
  return json(r.body, r.status);
});
