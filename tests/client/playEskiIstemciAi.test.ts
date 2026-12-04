// Y-G6 / Ç-11: Play'deki eski istemci, Gemini'siz `ai-suggest` yanıtını çökmeden karşılar mı?
// Sunucu yanıtı fonksiyonun kendi kapı mantığından (logic.ts) üretilir; istemci kodu eski derlemeden birebir alınmıştır.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aiGate } from "../../supabase/functions/ai-suggest/logic.ts";
import { setInvoke } from "./fixtures/play-eski/supabase.ts";
import { askAi } from "./fixtures/play-eski/ai.ts";
import { aiErrorMessage } from "./fixtures/play-eski/aiMessage.ts";

// index.ts'in kapı kapalıyken döndürdüğü gövde (aşağıdaki kaynak testi bu biçimi sabitler).
const kapaliYanit = (env: { enabled?: string; provider?: string }, adult: boolean) => {
  const g = aiGate(env, adult);
  assert.equal(g.open, false, "kayıtlı sağlayıcı yokken kapı açılamaz");
  return { ok: false, reason: g.open ? "x" : g.reason, suggestion: null };
};

const ortamlar: Array<[string, { enabled?: string; provider?: string }, boolean]> = [
  ["bayrak yok", {}, false],
  ["AI_ENABLED=true, sağlayıcı yok", { enabled: "true" }, true],
  ["AI_ENABLED=true, AI_PROVIDER=gemini (kayıtlı değil)", { enabled: "true", provider: "gemini" }, true],
];

for (const [ad, env, adult] of ortamlar) {
  test(`eski istemci kapalı yanıtı hatasız karşılar: ${ad}`, async () => {
    const body = kapaliYanit(env, adult);
    let cagri = 0;
    setInvoke(async (name) => { cagri++; assert.equal(name, "ai-suggest"); return { data: body, error: null }; });
    const r = await askAi("sistem", "istem");
    assert.equal(cagri, 1);
    assert.equal(r.ok, false);
    if (!r.ok) {
      assert.equal(r.reason, body.reason);
      const mesaj = aiErrorMessage(r.reason);
      assert.equal(typeof mesaj, "string");
      assert.ok(mesaj.length > 0);
      assert.doesNotMatch(mesaj, /Gemini/, "kullanıcıya 'Gemini yapılandırılmadı' gibi yanıltıcı metin çıkmaz");
    }
  });
}

test("oturum yoksa (401) eski istemci hata fırlatmaz, genel mesaj gösterir", async () => {
  setInvoke(async () => ({ data: null, error: new Error("FunctionsHttpError 401") }));
  const r = await askAi("s", "p");
  assert.deepEqual(r, { ok: false, reason: "provider-error" });
  assert.match(aiErrorMessage("provider-error"), /alınamıyor/);
});

test("fonksiyon kaynağı: kapalı yanıt biçimi ve dış istek yokluğu sabit", () => {
  const src = readFileSync(new URL("../../supabase/functions/ai-suggest/index.ts", import.meta.url), "utf8");
  assert.match(src, /json\(\{ ok: false, reason: gate\.reason, suggestion: null \}\)/);
  assert.match(src, /json\(\{ ok: false, reason: "ai-off", suggestion: null \}\)/);
  assert.doesNotMatch(src, /generativelanguage|googleapis|GEMINI|google\/generative/); // yorumdaki "Gemini kaldırıldı" notu hariç
  assert.doesNotMatch(src, /\bfetch\s*\(/);
});
