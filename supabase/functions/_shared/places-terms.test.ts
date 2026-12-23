// 24.12 Merkez: Google Places kullanım şartları — yalnız place ID süresiz; içerik (ad, adres, fotoğraf) saklanmaz;
// fotoğrafta yazar atfı gösterilir. Kaynak: developers.google.com/maps/documentation/places/web-service/policies
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { photoCredit } from "./places-terms.ts";

test("yazar atfı: ad + Google bağlantısı, protokolsüz bağlantı https olur, başka alan adı düşer", () => {
  assert.deepEqual(photoCredit({ authorAttributions: [{ displayName: " Ayşe K. ", uri: "//maps.google.com/maps/contrib/123", photoUri: "//lh3.googleusercontent.com/a" }] }),
    { name: "Ayşe K.", uri: "https://maps.google.com/maps/contrib/123" });
  assert.deepEqual(photoCredit({ authorAttributions: [{ displayName: "X", uri: "https://evil.example/contrib" }] }), { name: "X", uri: null });
  assert.deepEqual(photoCredit({ authorAttributions: [{ displayName: "X", uri: "javascript:alert(1)" }] }), { name: "X", uri: null });
  assert.equal(photoCredit({ authorAttributions: [] }), null);
  assert.equal(photoCredit(null), null);
  assert.equal(photoCredit({ authorAttributions: [{ displayName: "" }] }), null);
  assert.equal(photoCredit({ authorAttributions: [{ displayName: "a".repeat(200) }] })!.name.length, 80);
});

test("discover: fotoğraf ve mekân içeriği kalıcı saklanmaz, anahtar URL'ye konmaz", () => {
  const s = readFileSync("supabase/functions/discover/index.ts", "utf8");
  assert.ok(!/storage\.from\(/.test(s), "Storage'a fotoğraf yazılmamalı");
  assert.ok(!/place_photos_cache/.test(s), "fotoğraf önbelleği kullanılmamalı");
  assert.ok(!/places_search_cache/.test(s), "ad/adres içeren arama önbelleği kullanılmamalı");
  assert.match(s, /skipHttpRedirect=true/);
  assert.ok(!/key=\$\{apiKey\}/.test(s), "API anahtarı URL sorgusuna konmamalı");
  assert.match(s, /photoCredits/);
  // Otomatik akış yine ücretli rezervasyondan önce döner.
  assert.ok(s.indexOf("if (cacheOnly)") > 0 && s.indexOf("if (cacheOnly)") < s.indexOf("reservePaidApi(admin, { period,\n      userId: user.id, surface: \"discover-search\""));
});
