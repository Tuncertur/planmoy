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
import { handleSuggest } from "./handler.ts";

serve((req) =>
  handleSuggest(req, {
    env: (k) => Deno.env.get(k),
    getUser: async (authHeader) => {
      const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user } } = await userClient.auth.getUser();
      return user;
    },
    // Yaş beyanı kaydı (migration 0039) kullanıcının KENDİ oturumuyla okunur (RLS: yalnız kendi satırı).
    getAttestation: async (authHeader, userId) => {
      const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data, error } = await userClient.from("user_age_attestations").select("min_age").eq("user_id", userId).maybeSingle();
      return { data, error };
    },
  })
);
