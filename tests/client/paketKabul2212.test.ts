// 22.12 PR #56 çalışan paket (Merkez 18.12 maddeleri 1, 3, 4). Saf mantık + kaynak kontrolü.
// iPhone, gerçek sunucu ve imzalı paket bu testte DOĞRULANMAZ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = (f: string) => readFileSync(f, "utf8");

// ---- Madde 3: AI kapalıyken eylem pasif, Akıllı Plan'a açık geçiş ----
test("AI kapalı yanıtı oturum boyunca hatırlanır; diğer hatalar AI'ı kapalı saymaz", async () => {
  const a = await import("../../src/lib/aiAvailability.ts");
  a.resetAiAvailability();
  assert.equal(a.aiKnownOff(), false);
  a.noteAiReason("provider-error");
  a.noteAiReason("query-limit");
  assert.equal(a.aiKnownOff(), false);
  let calls = 0;
  const off = a.subscribeAi(() => calls++);
  a.noteAiReason("missing-key");
  assert.equal(a.aiKnownOff(), true);
  assert.equal(calls, 1);
  off();
  for (const r of ["missing-key", "ai-off", "adult-required"]) assert.equal(a.isAiOffReason(r), true);
  a.resetAiAvailability();
  assert.equal(a.aiKnownOff(), false);
});

test("askAi kapalı yanıtı kaydeder; asistan ve ana sayfa düğmesi kapalıyken pasif ve Akıllı Plan'a götürür", () => {
  assert.match(src("src/lib/ai.ts"), /noteAiReason\(/);
  for (const f of ["src/components/AssistantPanel.tsx", "src/screens/Dashboard.tsx"]) {
    const s = src(f);
    assert.match(s, /useAiKnownOff\(\)/, `${f}: AI durumu okunmuyor`);
    assert.match(s, /disabled=\{[^}]*aiOff/, `${f}: kapalıyken düğme pasif değil`);
    assert.match(s, /"intelligence"/, `${f}: Akıllı Plan geçişi yok`);
  }
});

// ---- Madde 4: gardırop fotoğraf ekleme ----
test("gardırop: fotoğraf cihazda küçültülür, güvenli dosya adı, AI düğmeleri koşullu", async () => {
  const w = await import("../../src/lib/wardrobePhoto.ts");
  assert.deepEqual(w.scaledSize(4032, 3024, 1600), { width: 1600, height: 1200 });
  assert.deepEqual(w.scaledSize(3024, 4032, 1600), { width: 1200, height: 1600 });
  assert.deepEqual(w.scaledSize(800, 600, 1600), { width: 800, height: 600 });
  assert.equal(w.wardrobeImageKey("u1", "Gömlek fotoğrafı (1).HEIC", "abc"), "u1/abc.heic");
  assert.equal(w.wardrobeImageKey("u1", "x", "abc"), "u1/abc.jpg");
  assert.equal(w.wardrobeImageKey("u1", "a.jpg/../../b.png", "abc"), "u1/abc.png");
  assert.equal(w.canTryOn([{ imageUrl: null }, { imageUrl: undefined }]), false);
  assert.equal(w.canTryOn([{ imageUrl: "https://x" }]), true);
  assert.equal(w.canSuggest([]), false);
  assert.equal(w.canSuggest([{ imageUrl: null }]), true);
});

test("gardırop ekranı: belirgin Fotoğraf ekle, galeri + kamera, önizleme, kayıt hatası kontrolü", () => {
  const s = src("src/screens/StyleSyncScreen.tsx");
  assert.match(s, /en: "Add photo"/);
  assert.match(s, /en: "Choose from gallery"/);
  assert.match(s, /en: "Take a photo"/);
  assert.ok((s.match(/type="file"/g) ?? []).length >= 2, "galeri ve kamera için iki giriş olmalı");
  assert.match(s, /capture="environment"/);
  assert.match(s, /previewUrl/);
  assert.match(s, /const \{ error: insErr \}/, "veritabanı kayıt hatası kontrol edilmeli");
  assert.match(s, /disabled=\{busy \|\| aiOff \|\| !canTryOn\(items\)\}/);
  assert.match(s, /disabled=\{busy \|\| aiOff \|\| !canSuggest\(items\)\}/);
  assert.match(s, /wardrobeImageKey\(/);
});

// ---- Madde 1: giriş dönüşü, iptal ve hata mesajı ----
test("giriş sonucu: başarı mesajsız; iptal, süre dolması ve sağlayıcı hatası anlaşılır koda dönüşür", async () => {
  const r = await import("../../src/lib/nativeAuthResult.ts");
  assert.equal(r.authResultCode({ ok: true }), null);
  assert.equal(r.authResultCode({ ok: false, canceled: true }), "canceled");
  assert.equal(r.authResultCode({ ok: false, error: "başlatılmamış giriş" }), "expired");
  assert.equal(r.authResultCode({ ok: false, error: "access_denied: user cancelled" }), "canceled");
  assert.equal(r.authResultCode({ ok: false, error: "oturum bilgisi yok" }), "failed");
  const got: unknown[] = [];
  const off = r.onNativeAuthResult((x) => got.push(x));
  r.emitNativeAuthResult({ ok: false, canceled: true });
  off();
  r.emitNativeAuthResult({ ok: true });
  assert.deepEqual(got, [{ ok: false, canceled: true }]);
});

test("giriş: dinleyici sonucu ekrana iletir, tarayıcı kapanınca iptal bildirir; giriş ekranı mesaj gösterir", () => {
  const n = src("src/lib/nativeAuth.ts");
  assert.match(n, /emitNativeAuthResult\(await completeNativeOAuth\(url\)\)/);
  assert.match(n, /browserFinished/);
  const a = src("src/screens/AuthScreen.tsx");
  assert.match(a, /onNativeAuthResult\(/);
  assert.match(a, /en: "Sign-in was cancelled\."/);
});

// ---- Madde 2: Keşfet ekranı da otomatik akışta ücretli aramaya gitmez ----
test("Keşfet: konum değişimi ve kategori seçimi yalnız önbellek; ücretli arama yalnız Yenile ile; geç sonuç düşer", () => {
  const d = src("src/lib/discover.ts");
  assert.match(d, /cacheOnly: !explicit/);
  const s = src("src/screens/DiscoverScreen.tsx");
  assert.match(s, /runSearch\(category, false\)/, "otomatik akış önbellekten okumalı");
  assert.match(s, /runSearch\(c, false\)/, "kategori seçimi önbellekten okumalı");
  assert.match(s, /runSearch\(category, true\)/, "Yenile açık istek olmalı");
  assert.match(s, /status === "search-needed"/);
  assert.match(s, /mySeq !== seqRef\.current/, "eski isteğin geç sonucu düşürülmeli");
});
