// 19.12 PR #56 regresyonu (yerel, taklit servisle; ücretli sağlayıcı çağrısı yok):
// (1) Moskova için ilk istek hata verirse şehir kalıcı olarak "tamamlandı" sayılmaz; aynı şehir
//     şehir değiştirmeden toparlanır. Kendiliğinden yeniden deneme olmaz (açık istek gerekir).
// (2) Önbellekte restoran var, otel yok ve kota dolu → Oteller kendi kota durumunu gösterir.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const MOSKOVA = "m:москва";

test("ilk istek hata verirse aynı şehir kendiliğinden tekrar sorgulanmaz, açık istekle toparlanır", async () => {
  const { shouldAutoFetch, markFetchStarted, markFetchFinished, initialFetchState } = await import("../../src/lib/travelDataState.ts");
  let discoverCagrisi = 0;
  const taklitDiscover = (ok: boolean) => { discoverCagrisi++; return ok; };

  let s = initialFetchState();
  // Ekran açılışı: otomatik yükleme bir kez.
  assert.equal(shouldAutoFetch(MOSKOVA, s), true);
  s = markFetchStarted(MOSKOVA, s);
  s = markFetchFinished(MOSKOVA, taklitDiscover(false), s); // oturum hazır değil / sağlayıcı hatası

  // Başarısız istek şehri "tamamlandı" saymamalı...
  assert.notEqual(s.lastKey, MOSKOVA);
  // ...ama yeniden çizimde açık istek olmadan tekrar sorgu da atılmamalı (ücretli sorgu riski).
  assert.equal(shouldAutoFetch(MOSKOVA, s), false);
  assert.equal(discoverCagrisi, 1);

  // Kullanıcı "Yenile"ye basar (açık istek) → aynı şehir toparlanır.
  s = markFetchStarted(MOSKOVA, s);
  s = markFetchFinished(MOSKOVA, taklitDiscover(true), s);
  assert.equal(s.lastKey, MOSKOVA);
  assert.equal(s.failedKey, null);
  assert.equal(shouldAutoFetch(MOSKOVA, s), false);
  assert.equal(discoverCagrisi, 2);
});

test("hata sonrası başka şehre geçince o şehir normal yüklenir", async () => {
  const { shouldAutoFetch, markFetchStarted, markFetchFinished, initialFetchState } = await import("../../src/lib/travelDataState.ts");
  let s = markFetchFinished(MOSKOVA, false, markFetchStarted(MOSKOVA, initialFetchState()));
  assert.equal(shouldAutoFetch("m:санкт-петербург", s), true);
  assert.equal(shouldAutoFetch("none", s), false);
});

test("restoran önbellekte, otel boş ve kota dolu → Oteller kota durumunu gösterir", async () => {
  const { statusForCategory } = await import("../../src/lib/travelDataState.ts");
  const cache = { groups: { hotel: [], restaurant: [{ id: "r1" }], places: [] }, capReached: true };
  assert.equal(statusForCategory("hotel", cache, "ready"), "cap-reached");
  assert.equal(statusForCategory("restaurant", cache, "ready"), "ready");
  // Kota dolu değilse boş otel listesi kota mesajı göstermez.
  assert.equal(statusForCategory("hotel", { ...cache, capReached: false }, "ready"), "ready");
  // Önbellek yoksa bileşenin kendi durumu (ör. hata) görünür.
  assert.equal(statusForCategory("hotel", null, "error"), "error");
  // Önbellekte otel yokken son istek hata verdiyse hata gizlenmez.
  assert.equal(statusForCategory("hotel", { ...cache, capReached: false }, "error"), "error");
  assert.equal(statusForCategory("restaurant", { ...cache, capReached: false }, "error"), "ready");
});

test("useTravelData bu durum kurallarını kullanır, oturum değişince yeniden yükleyebilir", () => {
  // 21.12: yükleme mantığı travelDataStore.ts'e taşındı; useTravelData onu kullanır.
  const s = readFileSync("src/lib/useTravelData.ts", "utf8");
  const st = readFileSync("src/lib/travelDataStore.ts", "utf8");
  assert.match(st, /from "\.\/travelDataState(\.ts)?"/);
  assert.match(st, /shouldAutoFetch\(/);
  assert.match(st, /markFetchFinished\(/);
  assert.match(s, /statusForCategory\(category/);
  // Kullanıcı/oturum değişiminde hata işareti de temizlenir ve otomatik yükleme yeniden çalışabilir.
  assert.match(s, /resetTravelDataForUserChange\(\) \{[\s\S]*?store\.reset\(\)/);
  assert.match(st, /reset\(\) \{[\s\S]*?initialFetchState\(\)[\s\S]*?generation\+\+/);
});
