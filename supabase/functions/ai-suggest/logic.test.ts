import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REGISTERED_PROVIDERS, adultFromAttestation, aiGate, handleSuggest } from "./logic.ts";

test("varsayılan: kapı kapalı (bayrak yok, sağlayıcı yok)", () => {
  assert.deepEqual(aiGate({}, true), { open: false, reason: "ai-off" });
  assert.deepEqual(aiGate({ enabled: "true" }, true), { open: false, reason: "ai-off" });
  assert.deepEqual(aiGate({ enabled: "TRUE", provider: "x" }, true, ["x"]), { open: false, reason: "ai-off" });
  assert.deepEqual(aiGate({ enabled: "1", provider: "x" }, true, ["x"]), { open: false, reason: "ai-off" });
});

test("kayıtlı olmayan sağlayıcı (eski sağlayıcı dahil) açılmaz", () => {
  assert.equal(REGISTERED_PROVIDERS.length, 0);
  assert.deepEqual(aiGate({ enabled: "true", provider: "gemini" }, true), { open: false, reason: "ai-off" });
  assert.deepEqual(aiGate({ enabled: "true", provider: "y" }, true, ["x"]), { open: false, reason: "ai-off" });
});

test("yetişkin sunucu kaydı yoksa sağlayıcı çağrılmaz", () => {
  assert.deepEqual(aiGate({ enabled: "true", provider: "x" }, false, ["x"]), { open: false, reason: "adult-required" });
  // yalnız gerçek boolean true kabul edilir
  assert.deepEqual(aiGate({ enabled: "true", provider: "x" }, "true" as unknown as boolean, ["x"]), { open: false, reason: "adult-required" });
});

test("üç koşul birlikte sağlanınca açılır", () => {
  assert.deepEqual(aiGate({ enabled: "true", provider: " X " }, true, ["x"]), { open: true, provider: "x" });
});

test("fonksiyon kaynağında eski sağlayıcı çağrısı ve anahtarı kalmadı", () => {
  const src = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /generativelanguage/i);
  assert.doesNotMatch(src, /GEMINI/);
  assert.doesNotMatch(src, /\bfetch\s*\(/); // bağdaştırıcı eklenene kadar dış istek yok
});

test("yetişkin koşulu yalnız sunucu kaydındaki 18 eşiğiyle sağlanır (fail-closed)", () => {
  assert.equal(adultFromAttestation({ min_age: 18 }), true);
  assert.equal(adultFromAttestation({ min_age: 16 }), false);
  assert.equal(adultFromAttestation(null), false);
  assert.equal(adultFromAttestation(undefined), false);
  assert.equal(adultFromAttestation({}), false);
  assert.equal(adultFromAttestation({ min_age: "18" }), false);
  assert.equal(adultFromAttestation({ min_age: 18.5 }), false);
  assert.equal(adultFromAttestation({ min_age: true }), false);
  assert.equal(adultFromAttestation([{ min_age: 18 }]), false);
  // okuma hatası (ör. tablo henüz yok): kayıt dönse bile false
  assert.equal(adultFromAttestation({ min_age: 18 }, { code: "42P01" }), false);
});

test("fonksiyon yaş kaydını kullanıcının kendi oturumuyla okur; istemci gövdesinden yaş almaz", () => {
  const src = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  assert.match(src, /userClient\s*\.from\("user_age_attestations"\)/);
  assert.ok(!/SERVICE_ROLE/.test(src));
  assert.ok(!/req\.json\(\)/.test(src));
  assert.ok(!/adultVerified\s*=\s*true/.test(src));
});

test("istek akışı: oturum yoksa 401; kayıt hiç okunmaz", async () => {
  let read = 0;
  const r = await handleSuggest({ env: { enabled: "true", provider: "x" }, registered: ["x"], userId: null, readAttestation: async () => { read++; return { data: { min_age: 18 }, error: null }; } });
  assert.deepEqual(r, { status: 401, body: { ok: false, reason: "invalid-session", suggestion: null } });
  assert.equal(read, 0);
});

test("istek akışı: kayıt yok / 16 beyanı / okuma hatası / istisna → kapı kapalı (adult-required)", async () => {
  const env = { enabled: "true", provider: "x" };
  const cases: Array<() => Promise<{ data: unknown; error: unknown }>> = [
    async () => ({ data: null, error: null }),
    async () => ({ data: { min_age: 16 }, error: null }),
    async () => ({ data: null, error: { code: "42P01", message: "relation does not exist" } }),
    async () => ({ data: { min_age: 18 }, error: { code: "PGRST301" } }),
    async () => { throw new Error("ağ"); },
  ];
  for (const readAttestation of cases) {
    const r = await handleSuggest({ env, registered: ["x"], userId: "u1", readAttestation });
    assert.deepEqual(r, { status: 200, body: { ok: false, reason: "adult-required", suggestion: null } });
  }
});

test("istek akışı: kayıt yalnız oturum sahibinin kimliğiyle okunur; 18 beyanında bile öneri üretilmez (bağdaştırıcı yok)", async () => {
  const seen: string[] = [];
  const readAttestation = async (uid: string) => { seen.push(uid); return { data: { min_age: 18 }, error: null }; };
  const open = await handleSuggest({ env: { enabled: "true", provider: "x" }, registered: ["x"], userId: "u1", readAttestation });
  assert.deepEqual(open, { status: 200, body: { ok: false, reason: "ai-off", suggestion: null } });
  assert.deepEqual(seen, ["u1"]);
  // varsayılan (gerçek) sağlayıcı listesi boş: bayrak açık olsa da kapalı
  const def = await handleSuggest({ env: { enabled: "true", provider: "x" }, userId: "u1", readAttestation });
  assert.equal(def.body.reason, "ai-off");
});
