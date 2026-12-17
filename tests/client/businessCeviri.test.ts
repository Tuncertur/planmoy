// İşletme paneli örnek ekranları (BusinessExtras) 8 dilde: ekrandaki Türkçe metinlerin hepsi businessLabels tablosunda.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const LANGS = ["tr", "en", "de", "fr", "es", "ar", "ru", "zh"] as const;
const lab = readFileSync("src/lib/businessLabels.ts", "utf8");
const LABELS: Record<string, Record<string, string>> = {};
for (const m of lab.matchAll(/^\s*("(?:[^"\\]|\\.)*"): \{ (.*) \},$/gm)) {
  const d: Record<string, string> = {};
  for (const f of m[2].matchAll(/(\w+): ("(?:[^"\\]|\\.)*")/g)) d[f[1]] = JSON.parse(f[2]);
  LABELS[JSON.parse(m[1])] = d;
}

test("tablodaki her metin 8 dilde dolu ve tr anahtarla aynı", () => {
  assert.ok(Object.keys(LABELS).length > 150);
  const bad: string[] = [];
  for (const [k, d] of Object.entries(LABELS)) {
    if (d.tr !== k) bad.push(`tr:${k}`);
    for (const l of LANGS) if (!d[l]?.trim()) bad.push(`${l}:${k}`);
  }
  assert.deepEqual(bad, []);
});

test("BusinessExtras'ta tabloda olmayan Türkçe metin yok", () => {
  let s = readFileSync("src/screens/BusinessExtras.tsx", "utf8");
  s = s.replace(/notify\((?:[^()]|\([^()]*\))*\)/g, "").replace(/\/\/.*$/gm, ""); // bildirim metinleri gösterilmez
  const names = new Set(["Ayşe Şen", "Ayşe Demir", "Can Yıldız", "Selin Akın"]); // örnek kişi adları
  const missing: string[] = [];
  for (const m of s.matchAll(/"((?:[^"\\]|\\.)*)"/g)) {
    const v = JSON.parse(`"${m[1]}"`);
    if (/[çğıöşüÇĞİÖŞÜ]/.test(v) && !names.has(v) && !LABELS[v]) missing.push(v);
  }
  assert.deepEqual(missing, []);
  assert.doesNotMatch(s, />[^<>{}\n]*[çğıöşüÇĞİÖŞÜ][^<>{}\n]*</, "JSX içinde çevrilmemiş Türkçe metin");
});
