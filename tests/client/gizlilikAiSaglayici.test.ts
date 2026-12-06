// Y-G6 / Ç-11: gizlilik metnindeki "aktarılan taraflar" listesi sunucunun gerçek davranışıyla aynı olmalı.
// ai-suggest dış yapay zekâ sağlayıcısı çağırmıyor (handler.ts); metin bir sağlayıcıyı alıcı olarak göstermemeli.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const LANGS = ["de", "fr", "es", "ar", "ru", "zh"];
const legal = readFileSync("src/screens/LegalScreen.tsx", "utf8");

test("gizlilik metni Gemini'yi veri alıcısı olarak göstermiyor", () => {
  assert.doesNotMatch(legal, /Gemini/);
  assert.doesNotMatch(legal, /only when you request an AI suggestion, that text is sent/);
});

test("gizlilik metni dış yapay zekâ sağlayıcısına veri gönderilmediğini söylüyor (tr + en)", () => {
  assert.match(legal, /hiçbir dış yapay zekâ sağlayıcısına veri gönderilmez/);
  assert.match(legal, /no data is sent to any external AI provider/);
});

test("metnin dayandığı durum: ai-suggest işleyicisinde dış istek yok", () => {
  for (const f of ["handler.ts", "logic.ts", "adult.ts", "index.ts"]) {
    const src = readFileSync(`supabase/functions/ai-suggest/${f}`, "utf8");
    assert.doesNotMatch(src, /generativelanguage|api\.openai\.com|api\.anthropic\.com/, f);
    if (f !== "index.ts") assert.doesNotMatch(src, /\bfetch\s*\(/, f);
  }
});

test("eski Gemini satırının çevirisi dil dosyalarında kalmadı", () => {
  for (const l of LANGS) {
    const src = readFileSync(`src/i18n/${l}.ts`, "utf8");
    assert.ok(!src.includes('"only when you request an AI suggestion, that text is sent"'), l);
  }
});
