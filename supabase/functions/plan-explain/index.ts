// Planmoy — plan-explain (Akıllı Plan açıklaması). KAPALI: kayıtlı sağlayıcı yok, yaş doğrulama kaynağı yok.
// Dağıtım izin listesinde DEĞİL; açılması ayrı onay (doğrulanmış 18+ kaynağı, sağlayıcı şartları, anahtar).
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { handleExplain } from "./handler.ts";

serve((req) => {
  const auth = req.headers.get("Authorization") ?? "";
  const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  return handleExplain(req, {
    env: (k) => Deno.env.get(k),
    getUser: async () => (await client.auth.getUser()).data.user,
    getAgeRecord: async () => ({}), // gerçek yaş doğrulama kaynağı henüz yok → "unknown"
    getOptIn: async (uid) => {
      const { data } = await client.from("user_preferences").select("ai_explain_opt_in").eq("user_id", uid).maybeSingle();
      return data?.ai_explain_opt_in === true;
    },
    makeProvider: () => null, // EXPLAIN_PROVIDERS boş; OpenAI bağdaştırıcısı (openai.ts) bilerek bağlanmadı
  });
});
