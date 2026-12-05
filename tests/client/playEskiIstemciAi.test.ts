// Y-G6 / Ç-11: Play'deki eski istemci, Gemini'siz `ai-suggest` yanıtını çökmeden karşılar mı?
// Sunucu yanıtı fonksiyonun kendi kapı mantığından (logic.ts) üretilir; istemci kodu eski derlemeden birebir alınmıştır.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aiGate } from "../../supabase/functions/ai-suggest/logic.ts";
import { setInvoke } from "./fixtures/play-eski/supabase.ts";
import { askAi } from "./fixtures/play-eski/ai.ts";
import { aiErrorMessage } from "./fixtures/play-eski/aiMessage.ts";

// ÖNCEKİ SÖZLEŞME (main 472cf93, ilk dağıtılacak sürüm): kapı kapalıyken `{ok:false, reason, suggestion:null}`.
// Bu dal (18+ alanı) oturumlu istekte `{ok:true, source:"rules"}` döner; o sözleşme
// playEskiIstemciHandler.test.ts'te gerçek işleyiciyle sınanır. İki sürüm de eski istemcide hatasız olmalı.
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
  test(`[472cf93 sözleşmesi] eski istemci kapalı yanıtı hatasız karşılar: ${ad}`, async () => {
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

test("fonksiyon kaynağı: dış istek yokluğu sabit (yanıt biçimi playEskiIstemciHandler.test.ts'te gerçek işleyiciyle sınanır)", () => {
  for (const f of ["index.ts", "handler.ts"]) {
    const src = readFileSync(new URL(`../../supabase/functions/ai-suggest/${f}`, import.meta.url), "utf8");
    assert.doesNotMatch(src, /generativelanguage|googleapis|GEMINI|google\/generative/); // yorumdaki "Gemini kaldırıldı" notu hariç
    assert.doesNotMatch(src, /\bfetch\s*\(/);
  }
});
