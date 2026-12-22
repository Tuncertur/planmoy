// 22.12 Merkez: sağlayıcı hata kaydına ham mesaj yazılmaz; yalnız izinli kod/durum (anahtar/kişisel veri riski yok).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { providerLogFields } from "./provider-log.ts";

test("yalnız HTTP durumu, Google kanonik durumu ve ErrorInfo nedeni kalır; mesaj ve bilinmeyen metin düşer", () => {
  const body = {
    error: {
      code: 403,
      status: "PERMISSION_DENIED",
      message: "API key AIzaSyFAKEKEY123 not valid for user test@example.com",
      details: [{ "@type": "type.googleapis.com/google.rpc.ErrorInfo", reason: "API_KEY_SERVICE_BLOCKED", metadata: { consumer: "projects/123" } }],
    },
  };
  const f = providerLogFields(403, body);
  assert.deepEqual(f, { http: 403, status: "PERMISSION_DENIED", reason: "API_KEY_SERVICE_BLOCKED" });
  assert.ok(!JSON.stringify(f).includes("AIza") && !JSON.stringify(f).includes("@"));
});

test("beklenmeyen biçimde güvenli varsayılan", () => {
  assert.deepEqual(providerLogFields(500, null), { http: 500, status: "UNKNOWN", reason: null });
  assert.deepEqual(providerLogFields(400, { error: { status: "not a code; key=abc", details: [{ reason: "x y z" }] } }), { http: 400, status: "OTHER", reason: null });
  assert.deepEqual(providerLogFields(99999, {}), { http: 0, status: "UNKNOWN", reason: null });
});

test("discover yalnız bu alanları loglar, ham mesajı okumaz", () => {
  const s = readFileSync("supabase/functions/discover/index.ts", "utf8");
  assert.match(s, /providerLogFields\(response\.status, /);
  assert.ok(!/error\?\.message/.test(s), "Google ham mesajı loglanmamalı");
});
