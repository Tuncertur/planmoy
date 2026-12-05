import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REGISTERED_PROVIDERS, aiGate } from "./logic.ts";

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
