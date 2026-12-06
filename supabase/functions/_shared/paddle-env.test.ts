import test from "node:test";
import assert from "node:assert/strict";
import { apiKeyEnvironment, resolvePaddleEnvironment } from "./paddle-core.ts";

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

test("dört sunucu işlevi ortamı yalnız resolvePaddleEnvironment ile çözer", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["create-checkout", "manage-subscription", "reconcile-subscriptions", "delete-account"]) {
    const s = readFileSync(new URL(`../${f}/index.ts`, import.meta.url), "utf8");
    assert.match(s, /resolvePaddleEnvironment\(Deno\.env\.get\("PADDLE_ENVIRONMENT"\), apiKey\)/, f);
    assert.doesNotMatch(s, /envRaw === "sandbox"|v === "sandbox"/, f);
    // anahtar kırpılarak okunur: yalnız boşluk → boş → hasApiKey/!apiKey kapısı kapanır
    assert.match(s, /const apiKey = \(Deno\.env\.get\("PADDLE_API_KEY"\) \?\? ""\)\.trim\(\);/, f);
  }
});
