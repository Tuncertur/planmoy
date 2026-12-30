// 24.12 Merkez: Google Places kullanım şartları — yalnız place ID süresiz; içerik (ad, adres, fotoğraf) saklanmaz;
// fotoğrafta yazar atfı gösterilir. Kaynak: developers.google.com/maps/documentation/places/web-service/policies
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { photoCredits, photoSourceUri, searchDenialOutcome } from "./places-terms.ts";

test("yazar atfı: tüm yazarlar, protokolsüz bağlantı https olur, başka alan adı ve boş ad düşer", () => {
  assert.deepEqual(photoCredits({ authorAttributions: [{ displayName: " Ayşe K. ", uri: "//maps.google.com/maps/contrib/123", photoUri: "//lh3.googleusercontent.com/a" }, { displayName: "Ali", uri: "https://www.google.com/maps/contrib/9" }] }),
    [{ name: "Ayşe K.", uri: "https://maps.google.com/maps/contrib/123" }, { name: "Ali", uri: "https://www.google.com/maps/contrib/9" }]);
  assert.deepEqual(photoCredits({ authorAttributions: [{ displayName: "X", uri: "https://evil.example/contrib" }] }), [{ name: "X", uri: null }]);
  assert.deepEqual(photoCredits({ authorAttributions: [{ displayName: "X", uri: "javascript:alert(1)" }] }), [{ name: "X", uri: null }]);
  assert.deepEqual(photoCredits({ authorAttributions: [] }), []);
  assert.deepEqual(photoCredits(null), []);
  assert.deepEqual(photoCredits({ authorAttributions: [{ displayName: "" }, { displayName: "B" }] }), [{ name: "B", uri: null }]);
  // Atıf kısaltılmaz: uzun ad ve çok yazar olduğu gibi kalır.
  assert.equal(photoCredits({ authorAttributions: [{ displayName: "a".repeat(200) }] })[0].name.length, 200);
  assert.equal(photoCredits({ authorAttributions: Array.from({ length: 8 }, (_, i) => ({ displayName: `k${i}` })) }).length, 8);
});

test("ücretli arama reddi: aynı istek sürüyorsa 'Yenile' (limit değil); tavan doluysa limit nedeni; denetim hatası limit sayılmaz", () => {
  assert.deepEqual(searchDenialOutcome("duplicate-request", "free"), { kind: "search-needed" });
  assert.deepEqual(searchDenialOutcome("project-cap-reached", "solo"), { kind: "cap", capReason: "pool" });
  assert.deepEqual(searchDenialOutcome("monthly-cost-cap-reached", "free"), { kind: "cap", capReason: "free" });
  assert.deepEqual(searchDenialOutcome("monthly-cost-cap-reached", "solo"), { kind: "cap", capReason: "user" });
  // Maliyet denetimi okunamadıysa limit değil, "liste getirilemedi" (fail-closed, çağrı yok).
  assert.deepEqual(searchDenialOutcome("cost-check-failed", "solo"), { kind: "unavailable" });
  assert.deepEqual(searchDenialOutcome("invalid-request", "free"), { kind: "unavailable" });
});

test("discover: fotoğraf ve mekân içeriği kalıcı saklanmaz, anahtar URL'ye konmaz", () => {
  const s = readFileSync("supabase/functions/discover/index.ts", "utf8");
  assert.ok(!/storage\.from\(/.test(s), "Storage'a fotoğraf yazılmamalı");
  assert.ok(!/place_photos_cache/.test(s), "fotoğraf önbelleği kullanılmamalı");
  assert.ok(!/places_search_cache/.test(s), "ad/adres içeren arama önbelleği kullanılmamalı");
  assert.match(s, /skipHttpRedirect=true/);
  assert.ok(!/key=\$\{apiKey\}/.test(s), "API anahtarı URL sorgusuna konmamalı");
  assert.match(s, /photoCredits/);
  assert.match(s, /searchDenialOutcome\(searchRes\.reason, plan\)/);
  // Otomatik akış yine ücretli rezervasyondan önce döner.
  assert.ok(s.indexOf("if (cacheOnly)") > 0 && s.indexOf("if (cacheOnly)") < s.indexOf("reservePaidApi(admin, { period,\n      userId: user.id, surface: \"discover-search\""));
});

test("29.12 fotoğraf kaynağı: googleMapsUri yalnız https + google.com ise kalır", () => {
  assert.equal(photoSourceUri({ googleMapsUri: "https://www.google.com/maps/photo/1" }), "https://www.google.com/maps/photo/1");
  assert.equal(photoSourceUri({ googleMapsUri: "//maps.google.com/p" }), "https://maps.google.com/p");
  assert.equal(photoSourceUri({ googleMapsUri: "http://www.google.com/maps" }), null);
  assert.equal(photoSourceUri({ googleMapsUri: "https://evil.example/google.com" }), null);
  assert.equal(photoSourceUri({ googleMapsUri: "javascript:alert(1)" }), null);
  assert.equal(photoSourceUri({}), null);
  assert.equal(photoSourceUri(null), null);
});

test("29.12 discover her fotoğrafın kaynağını urls ile aynı sırada döner", () => {
  const src = readFileSync(new URL("../discover/index.ts", import.meta.url), "utf8");
  assert.match(src, /out\.urls\.push\(uri\);\s*out\.sources\.push\(photoSourceUri\(googlePhotos\[i\]\)\)/);
  assert.match(src, /photoSources,/);
});
