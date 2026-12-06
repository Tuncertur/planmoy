// Y-G6 / Ç-11: gizlilik metnindeki "aktarılan taraflar" listesi sunucunun gerçek davranışıyla aynı olmalı.
// ai-suggest dış yapay zekâ sağlayıcısı çağırmıyor (handler.ts); metin bir sağlayıcıyı alıcı olarak göstermemeli.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { explainGate } from "../../supabase/functions/plan-explain/logic.ts";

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

const AI_HOSTS = /generativelanguage|googleapis\.com\/v\d+(?:beta)?\/models|aiplatform\.googleapis|api\.openai\.com|api\.anthropic\.com|api\.mistral\.ai|api\.groq\.com|api\.cohere\.|openrouter\.ai|api\.deepseek\.com|api\.x\.ai|huggingface\.co|azure\.com\/openai/i;
const NET = /\bfetch\s*\(|fetchImpl|XMLHttpRequest|WebSocket|EventSource|Deno\.connect|Deno\.connectTls|Deno\.Command|navigator\.sendBeacon/;

function walk(d: string): string[] {
  return readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
}
const fnFiles = walk("supabase/functions").filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

// Kaynak denetimi. İşleyicilerin çalıştırılıp dış isteğin sayıldığı testler: supabase/functions/ai-suggest/handler.test.ts
// ve supabase/functions/plan-explain/plan-explain.test.ts (fetch gözcüsü; `npm run test:functions`).
test("ai-suggest: hiçbir dosyada ağ istemcisi yok; içe aktarmalar yalnız kendi klasörü ve çalışma zamanı kitaplıkları", () => {
  const files = fnFiles.filter((f) => f.includes(join("functions", "ai-suggest")));
  assert.ok(files.length >= 4, "ai-suggest dosyaları okunamadı");
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    assert.doesNotMatch(src, /\bimport\s*\(\s*[^"'`\s]/, `${f}: hesaplanan (dinamik) içe aktarma`);
    assert.doesNotMatch(src, NET, f);
    assert.doesNotMatch(src, AI_HOSTS, f);
    for (const m of src.matchAll(/\bfrom\s+["'`]([^"'`]+)["'`]|\bimport\s*\(\s*["'`]([^"'`]+)["'`]|\bimport\s+["'`]([^"'`]+)["'`]/g)) {
      const spec = m[1] ?? m[2] ?? m[3]; // from "x", import("x") ve yan etki içe aktarması import "x"
      const ok = /^\.\/[\w.-]+\.ts$/.test(spec) || /^https:\/\/deno\.land\/std@[\d.]+\/http\/server\.ts$/.test(spec) || /^https:\/\/esm\.sh\/@supabase\/supabase-js@[\d.]+$/.test(spec);
      assert.ok(ok, `${f}: beklenmeyen içe aktarma ${spec}`);
    }
  }
});

test("sunucu fonksiyonlarında yapay zekâ sağlayıcısı adresi yalnız kapalı plan-explain bağdaştırıcısında geçiyor", () => {
  const hits = fnFiles.filter((f) => AI_HOSTS.test(readFileSync(f, "utf8")));
  assert.deepEqual(hits, [join("supabase", "functions", "plan-explain", "openai.ts")]);
});

test("plan-explain kapısı en elverişli girdide bile kapalı (sağlayıcı şartı doğrulanmadı); açılırsa gizlilik metni önce güncellenmeli", () => {
  for (const provider of ["openai", "gemini", "anthropic"]) {
    const g = explainGate({ age: "verified-adult", optIn: true, provider, hasKey: true });
    assert.equal(g.open, false, `${provider}: kapı açık — gizlilik metnindeki "dış sağlayıcıya veri gönderilmez" beyanı artık yanlış`);
  }
});

test("yeni paragraf ve tarih ekranda tt() ile gösteriliyor ve 6 dilde çevirisi var", () => {
  const EN = "AI: at present, no data is sent to any external AI provider. The suggestion and planning features that used AI before now work with built-in rules, without an AI provider. If an AI provider is used later, this text will be updated before that starts.";
  const DATE = "Last updated: December 6, 2026";
  assert.match(legal, /<p className="legal-updated">\{tt\(\{ tr: "Son güncelleme: 6 Aralık 2026", en: "Last updated: December 6, 2026" \}\)\}<\/p>/);
  assert.doesNotMatch(legal, /November 8, 2026|8 Kasım 2026/);
  const para = legal.indexOf(`en: "${EN}"`);
  assert.ok(para > 0, "yeni paragraf kaynakta yok");
  const sec4 = legal.indexOf("4. Verilerin Aktarıldığı Taraflar"), sec5 = legal.indexOf("5. Saklama Süresi");
  assert.ok(sec4 > 0 && para > sec4 && para < sec5, "paragraf 4. bölümde değil");
  assert.match(legal.slice(para - 400, para), /\{tt\(\{\s*tr: "Yapay zekâ: şu anda hiçbir dış yapay zekâ sağlayıcısına veri gönderilmez\./);
  for (const l of LANGS) {
    const src = readFileSync(`src/i18n/${l}.ts`, "utf8");
    const t = JSON.parse(src.slice(src.indexOf("= {") + 2, src.lastIndexOf("};") + 1)) as Record<string, string>;
    for (const k of [EN, DATE]) assert.ok(t[k] && t[k].trim() && t[k] !== k, `${l}: çeviri yok: ${k.slice(0, 30)}`);
    assert.match(t[DATE], /2026/, l);
  }
});

test("eski Gemini satırının çevirisi dil dosyalarında kalmadı", () => {
  for (const l of LANGS) {
    const src = readFileSync(`src/i18n/${l}.ts`, "utf8");
    assert.ok(!src.includes('"only when you request an AI suggestion, that text is sent"'), l);
  }
});
