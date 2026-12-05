import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PROVIDER_TERMS_VERIFIED, ageStatusFrom, decideMode, ruleSuggestion } from "./adult.ts";

const acik = { enabled: "true", provider: "x" };
const kayitli = ["x"];
const sartOk = { x: true } as const;

test("yaş bilinmiyor → kural tabanlı (her ortamda)", () => {
  for (const env of [{}, acik]) assert.deepEqual(decideMode(env, "unknown", kayitli, sartOk), { kind: "rules", reason: "age-unknown" });
});

test("18 altı → kural tabanlı, sağlayıcı açık ve şartlar doğrulanmış olsa bile", () => {
  assert.deepEqual(decideMode(acik, "under18", kayitli, sartOk), { kind: "rules", reason: "under18" });
});

test("yaş BEYANI doğrulama sayılmaz → kural tabanlı", () => {
  assert.deepEqual(decideMode(acik, "declared-adult", kayitli, sartOk), { kind: "rules", reason: "adult-not-verified" });
});

test("doğrulanmış yetişkin: şartlar doğrulanmadan dış AI kapalı", () => {
  assert.deepEqual(decideMode(acik, "verified-adult", kayitli, {}), { kind: "rules", reason: "provider-terms-unverified" });
  assert.deepEqual(decideMode(acik, "verified-adult"), { kind: "rules", reason: "ai-off" }); // gerçek liste boş
  assert.deepEqual(decideMode({}, "verified-adult", kayitli, sartOk), { kind: "rules", reason: "ai-off" });
});

test("yalnız dört koşul birlikte: doğrulanmış yetişkin + bayrak + kayıtlı sağlayıcı + şartlar", () => {
  assert.deepEqual(decideMode(acik, "verified-adult", kayitli, sartOk), { kind: "provider", provider: "x" });
});

test("gerçek yapılandırma: şartı doğrulanmış sağlayıcı yok, eski sağlayıcı açılamaz", () => {
  assert.equal(Object.keys(PROVIDER_TERMS_VERIFIED).length, 0);
  assert.ok(Object.isFrozen(PROVIDER_TERMS_VERIFIED));
  for (const age of ["unknown", "under18", "declared-adult", "verified-adult"] as const) {
    assert.equal(decideMode({ enabled: "true", provider: "gemini" }, age).kind, "rules");
  }
});

test("yaş durumu sunucu kayıtlarından fail-closed çıkarılır", () => {
  assert.equal(ageStatusFrom({}), "unknown");
  assert.equal(ageStatusFrom({ attestation: null }), "unknown");
  assert.equal(ageStatusFrom({ attestation: { min_age: "18" } }), "unknown");
  assert.equal(ageStatusFrom({ attestation: { min_age: 18.5 } }), "unknown");
  assert.equal(ageStatusFrom({ attestation: [{ min_age: 18 }] }), "unknown");
  assert.equal(ageStatusFrom({ attestation: { min_age: 16 } }), "under18");
  assert.equal(ageStatusFrom({ attestation: { min_age: 18 } }), "declared-adult");
  assert.equal(ageStatusFrom({ verification: { verified_adult: "true" }, attestation: { min_age: 18 } }), "declared-adult");
  assert.equal(ageStatusFrom({ verification: { verified_adult: true } }), "verified-adult");
});

test("kural tabanlı öneri: dile göre, belirlenimci, boş değil", () => {
  const t = new Date("2026-12-04T10:00:00Z");
  assert.equal(ruleSuggestion("tr", t), ruleSuggestion("tr", t));
  assert.notEqual(ruleSuggestion("tr", t), ruleSuggestion("en", t));
  assert.equal(ruleSuggestion("de", t), ruleSuggestion("tr", t));
  assert.ok(ruleSuggestion(undefined, t).length > 20);
});

test("index.ts + handler.ts: dış istek yok, karar decideMode ile, index yalnız handleSuggest'e bağlar", () => {
  const idx = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  const h = readFileSync(new URL("./handler.ts", import.meta.url), "utf8");
  assert.match(idx, /handleSuggest\(/);
  assert.match(h, /decideMode\(/);
  assert.match(h, /ruleSuggestion\(/);
  for (const src of [idx, h]) {
    assert.doesNotMatch(src, /\bfetch\s*\(/);
    assert.doesNotMatch(src, /generativelanguage|googleapis|GEMINI/);
  }
});
