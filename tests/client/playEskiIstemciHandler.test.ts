// Eski Play istemcisinin BİREBİR kopyası (fixtures/play-eski/ai.ts, kaynak d796043) yeni sunucu
// işleyicisine (supabase/functions/ai-suggest/handler.ts) bağlanır. Aradaki tek taklit, supabase-js
// `functions.invoke` davranışıdır: 2xx → data = JSON gövde, 2xx dışı → error (FunctionsHttpError).
import { test } from "node:test";
import assert from "node:assert/strict";
import { askAi } from "./fixtures/play-eski/ai.ts";
import { setInvoke } from "./fixtures/play-eski/supabase.ts";
import { handleSuggest } from "../../supabase/functions/ai-suggest/handler.ts";

function bagla(auth: string | null, env: Record<string, string> = {}, acceptLanguage?: string) {
  setInvoke(async (name, opts) => {
    assert.equal(name, "ai-suggest");
    const body = (opts as { body: unknown }).body;
    const req = new Request("http://yerel/functions/v1/ai-suggest", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}), ...(acceptLanguage ? { "Accept-Language": acceptLanguage } : {}) },
      body: JSON.stringify(body),
    });
    const res = await handleSuggest(req, {
      getUser: async () => (auth ? { id: "00000000-0000-0000-0000-000000000001" } : null),
      env: (k) => env[k],
    });
    if (res.status < 200 || res.status >= 300) return { data: null, error: new Error(`FunctionsHttpError ${res.status}`) };
    return { data: await res.json(), error: null };
  });
}

async function fetchsiz<T>(fn: () => Promise<T>): Promise<T> {
  const orig = globalThis.fetch;
  let n = 0;
  globalThis.fetch = (async () => { n++; throw new Error("dış istek yapılmamalı"); }) as typeof fetch;
  try { const r = await fn(); assert.equal(n, 0); return r; } finally { globalThis.fetch = orig; }
}

for (const env of [{}, { AI_ENABLED: "true", AI_PROVIDER: "gemini" }]) {
  test(`eski askAi → yeni handler (env=${JSON.stringify(env)}): öneri gösterilir, dış istek yok`, async () => {
    bagla("Bearer sentetik", env);
    const r = await fetchsiz(() => askAi("sistem", "kullanıcı metni"));
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.ok(r.suggestion.length > 0);
      assert.ok(!r.suggestion.includes("kullanıcı metni"));
      assert.match(r.suggestion, /^Genel ipucu \(yapay zekâ değil\): /, "eski ekranda görünen metin kaynağı söyler");
    }
  });
}

test("eski askAi → yeni handler, oturum yok: 401 provider-error (çökme yok)", async () => {
  bagla(null);
  assert.deepEqual(await askAi("s", "p"), { ok: false, reason: "provider-error" });
});

test("eski askAi (lang göndermez): cihaz dili İngilizce → İngilizce öneri, Türkçe → Türkçe öneri", async () => {
  bagla("Bearer sentetik", {}, "en-US,en;q=0.9");
  const en = await askAi("s", "p");
  bagla("Bearer sentetik", {}, "tr-TR,tr;q=0.9");
  const tr = await askAi("s", "p");
  assert.ok(en.ok && tr.ok);
  if (en.ok && tr.ok) {
    assert.notEqual(en.suggestion, tr.suggestion);
    assert.doesNotMatch(en.suggestion, /[ğüşıöçĞÜŞİÖÇ]/, "İngilizce öneride Türkçe harf olmamalı");
  }
});
