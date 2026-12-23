// 22.12 Merkez: sağlayıcı hata kaydına ham mesaj yazılmaz; yalnız izinli kod/durum (anahtar/kişisel veri riski yok).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { logProviderError, providerLogFields } from "./provider-log.ts";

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
  assert.match(s, /logProviderError\("\[discover\] places:searchText", response\.status, body\)/);
  assert.ok(!/error\?\.message/.test(s), "Google ham mesajı loglanmamalı");
  // discover'da başka hiçbir console çağrısı sağlayıcı gövdesini (body) almıyor.
  for (const line of s.split("\n").filter((l) => /console\.(log|error|warn|info)\(/.test(l))) {
    assert.ok(!/\bbody\b|response\.json|\.message/.test(line), `ham veri loglanmamalı: ${line.trim()}`);
  }
});

test("reason yalnız google.rpc.ErrorInfo öğesinden ve bilinen Google nedenlerinden alınır", () => {
  // ErrorInfo olmayan öğedeki biçime uyan değer loglanmaz.
  assert.equal(providerLogFields(403, { error: { status: "PERMISSION_DENIED", details: [{ "@type": "type.googleapis.com/google.rpc.Help", reason: "CUSTOMER_12345" }] } }).reason, null);
  assert.equal(providerLogFields(403, { error: { status: "PERMISSION_DENIED", details: [{ reason: "CUSTOMER_12345" }] } }).reason, null);
  // ErrorInfo ama bilinmeyen neden: değer değil, yalnız "OTHER".
  assert.equal(providerLogFields(403, { error: { status: "PERMISSION_DENIED", details: [{ "@type": "type.googleapis.com/google.rpc.ErrorInfo", reason: "CUSTOMER_12345" }] } }).reason, "OTHER");
  // Önce ErrorInfo olmayan öğe gelse de ErrorInfo'daki bilinen neden bulunur.
  assert.equal(providerLogFields(403, { error: { status: "PERMISSION_DENIED", details: [{ "@type": "x", reason: "CUSTOMER_1" }, { "@type": "type.googleapis.com/google.rpc.ErrorInfo", reason: "BILLING_DISABLED" }] } }).reason, "BILLING_DISABLED");
});

test("gerçek log çıktısı: anahtar, e-posta, mesaj ve metadata yazılmaz", () => {
  const calls: unknown[][] = [];
  const body = {
    error: {
      code: 403,
      status: "PERMISSION_DENIED",
      message: "API key AIzaSyFAKEKEY123 not valid for test@example.com",
      details: [
        { "@type": "type.googleapis.com/google.rpc.Help", reason: "CUSTOMER_12345", links: [{ url: "https://x.example/?key=AIzaSyFAKEKEY123" }] },
        { "@type": "type.googleapis.com/google.rpc.ErrorInfo", reason: "API_KEY_SERVICE_BLOCKED", metadata: { consumer: "projects/123456", email: "test@example.com" } },
      ],
    },
  };
  logProviderError("[discover] places:searchText", 403, body, (...a) => calls.push(a));
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], ["[discover] places:searchText", 403, JSON.stringify({ http: 403, status: "PERMISSION_DENIED", reason: "API_KEY_SERVICE_BLOCKED" })]);
  const out = JSON.stringify(calls);
  for (const bad of ["AIza", "@example.com", "CUSTOMER_12345", "123456", "not valid", "x.example"]) assert.ok(!out.includes(bad), bad);
});
