import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { apiKeyEnvironment, paddleConfigFromEnv, paddleConfigGate, resolvePaddleEnvironment } from "./paddle-core.ts";

test("anahtar önekinden ortam okunur", () => {
  assert.equal(apiKeyEnvironment("pdl_live_apikey_01abc"), "production");
  assert.equal(apiKeyEnvironment("pdl_sdbx_apikey_01abc"), "sandbox");
  assert.equal(apiKeyEnvironment("pdl_test_apikey_01abc"), null); // tanınmayan yeni önek
  assert.equal(apiKeyEnvironment("0123456789abcdef"), "legacy");
  assert.equal(apiKeyEnvironment(""), null);
  assert.equal(apiKeyEnvironment(undefined), null);
});

test("ortam ile anahtar çelişirse null (fail-closed)", () => {
  assert.equal(resolvePaddleEnvironment("production", "pdl_sdbx_apikey_x"), null);
  assert.equal(resolvePaddleEnvironment("sandbox", "pdl_live_apikey_x"), null); // canlı anahtarla sandbox sanılan ödeme YOK
  assert.equal(resolvePaddleEnvironment("production", "pdl_live_apikey_x"), "production");
  assert.equal(resolvePaddleEnvironment("sandbox", "pdl_sdbx_apikey_x"), "sandbox");
});

test("ortam değeri yoksa/bozuksa null; eski anahtarda PADDLE_ENVIRONMENT geçerli", () => {
  assert.equal(resolvePaddleEnvironment(undefined, "pdl_live_apikey_x"), null); // anahtardan canlıya varsayılan YOK
  assert.equal(resolvePaddleEnvironment("live", "pdl_live_apikey_x"), null);
  assert.equal(resolvePaddleEnvironment("Production", "pdl_live_apikey_x"), null);
  assert.equal(resolvePaddleEnvironment("sandbox", "legacykey123"), "sandbox");
  assert.equal(resolvePaddleEnvironment("production", "pdl_xyz_apikey_x"), null);
  assert.equal(resolvePaddleEnvironment("sandbox", ""), "sandbox"); // anahtar yok: işlevler hasApiKey ile ayrıca kapanır
});

test("yalnız boşluktan oluşan anahtar geçerli sayılmaz (denetçi bulgusu dfee5b3)", () => {
  assert.equal(resolvePaddleEnvironment("production", "   "), null);
  assert.equal(resolvePaddleEnvironment("sandbox", "\t\n"), null);
});

test("dört sunucu işlevi yapılandırmayı yalnız paddleConfigFromEnv ile okur", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["create-checkout", "manage-subscription", "reconcile-subscriptions", "delete-account"]) {
    const s = readFileSync(new URL(`../${f}/index.ts`, import.meta.url), "utf8");
    assert.match(s, /const (\{ environment, apiKey \}|paddleCfg) = paddleConfigFromEnv\(\(n\) => Deno\.env\.get\(n\)\);/, f);
    assert.doesNotMatch(s, /Deno\.env\.get\("PADDLE_(API_KEY|ENVIRONMENT)"\)/, f);
    assert.doesNotMatch(s, /envRaw === "sandbox"|v === "sandbox"/, f);
  }
});

const envOf = (m: Record<string, string>) => (n: string) => m[n];
test("giriş yapılandırması: boşluk anahtar → anahtar yok + ortam null; çelişki → null; uyum → ortam", () => {
  assert.deepEqual(paddleConfigFromEnv(envOf({ PADDLE_ENVIRONMENT: "production", PADDLE_API_KEY: "  \n" })), { environment: null, apiKey: "", hasApiKey: false });
  assert.deepEqual(paddleConfigFromEnv(envOf({ PADDLE_ENVIRONMENT: "sandbox" })), { environment: null, apiKey: "", hasApiKey: false });
  assert.equal(paddleConfigFromEnv(envOf({ PADDLE_ENVIRONMENT: "sandbox", PADDLE_API_KEY: "pdl_live_apikey_x" })).environment, null);
  assert.deepEqual(paddleConfigFromEnv(envOf({ PADDLE_ENVIRONMENT: "production", PADDLE_API_KEY: " pdl_live_apikey_x " })), { environment: "production", apiKey: "pdl_live_apikey_x", hasApiKey: true });
});

test("reconcile kapısı: çelişki/boş anahtar → 503 not-configured; uyumlu yapılandırma → devam", () => {
  const cfg = (e: string, k: string) => paddleConfigFromEnv(envOf({ PADDLE_ENVIRONMENT: e, PADDLE_API_KEY: k }));
  for (const [e, k] of [["sandbox", "pdl_live_apikey_x"], ["production", "pdl_sdbx_apikey_x"], ["production", "   "], ["live", "pdl_live_apikey_x"]]) {
    assert.deepEqual(paddleConfigGate(cfg(e, k)), { status: 503, body: { ok: false, reason: "not-configured" } }, `${e}/${k}`);
  }
  assert.equal(paddleConfigGate(cfg("production", "pdl_live_apikey_x")), null);
  const src = readFileSync(new URL("../reconcile-subscriptions/index.ts", import.meta.url), "utf8");
  assert.ok(src.indexOf("paddleConfigGate(paddleCfg)") > 0 && src.indexOf("paddleConfigGate(paddleCfg)") < src.indexOf("const base ="), "kapı Paddle adresinden önce");
});
