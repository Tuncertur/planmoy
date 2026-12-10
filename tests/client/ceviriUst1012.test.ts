// 10.12 TestFlight geri bildirimi: Rusça (ve diğer dillerde) açılır listeler/rehber Türkçe kalmamalı; üst düğmeler ve dil paneli okunur.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { taxonomy } from "../../src/lib/taxonomy.ts";

/** "anahtar": { tr: ..., en: ..., ... } satırlarını kaynaktan okur (modül i18n'e bağlı olduğu için doğrudan içe aktarılmaz). */
function labels(file: string): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const m of readFileSync(file, "utf8").matchAll(/^\s*("(?:[^"\\]|\\.)*"|[\wÇĞİÖŞÜçğıöşü]+): \{ (.*) \},$/gm)) {
    const key = m[1].startsWith('"') ? JSON.parse(m[1]) : m[1];
    const d: Record<string, string> = {};
    for (const f of m[2].matchAll(/(\w+): ("(?:[^"\\]|\\.)*")/g)) d[f[1]] = JSON.parse(f[2]);
    out[key] = d;
  }
  return out;
}
const TAXONOMY_LABELS = labels("src/lib/taxonomyLabels.ts");
const OPTION_LABELS = labels("src/lib/optionLabels.ts");

const LANGS = ["tr", "en", "de", "fr", "es", "ar", "ru", "zh"] as const;

test("kategori rehberindeki her terim 8 dilde var", () => {
  const terms = new Set<string>();
  for (const [k, g] of Object.entries(taxonomy)) { terms.add(k); terms.add(g.title); for (const it of g.items) { terms.add(it.name); it.children.forEach((c) => terms.add(c)); } }
  const missing: string[] = [];
  for (const t of terms) for (const l of LANGS) if (!TAXONOMY_LABELS[t]?.[l]?.trim()) missing.push(`${l}:${t}`);
  assert.deepEqual(missing, []);
});

test("Türkçe değerli seçim listeleri ekranda çevrilmiş etiketle gösterilir", () => {
  const files = ["src/screens/Dashboard.tsx", "src/screens/EventsScreen.tsx", "src/screens/SpaceScreen.tsx", "src/screens/StyleSyncScreen.tsx", "src/screens/SportsScreen.tsx"];
  for (const f of files) {
    const s = readFileSync(f, "utf8");
    assert.doesNotMatch(s, /<option key=\{(\w+)\}>\{\1\}<\/option>/, `${f}: ham Türkçe seçenek`);
  }
  const arrays = [
    /const taskCategories = \[([^\]]+)\]/.exec(readFileSync("src/screens/Dashboard.tsx", "utf8"))![1],
    /const kinds = \[([^\]]+)\]/.exec(readFileSync("src/screens/EventsScreen.tsx", "utf8"))![1],
    /const kinds = \[([^\]]+)\]/.exec(readFileSync("src/screens/SpaceScreen.tsx", "utf8"))![1],
    /const categories = \[([^\]]+)\]/.exec(readFileSync("src/screens/StyleSyncScreen.tsx", "utf8"))![1],
    /const weatherOptions = \[([^\]]+)\]/.exec(readFileSync("src/screens/StyleSyncScreen.tsx", "utf8"))![1],
  ];
  for (const a of arrays) for (const m of a.matchAll(/"([^"]+)"/g)) assert.ok(OPTION_LABELS[m[1]], `etiket yok: ${m[1]}`);
  const sports = readFileSync("src/screens/SportsScreen.tsx", "utf8");
  for (const m of sports.matchAll(/(?:name|country|searches): "([^"]+)"/g)) if (m[1] !== "Formula 1") assert.ok(OPTION_LABELS[m[1]], `spor etiketi yok: ${m[1]}`);
});

test("tema/dil paneli başlıkları ve tema açıklamaları tt() ile", () => {
  const th = readFileSync("src/components/ThemeSwitcher.tsx", "utf8");
  const lg = readFileSync("src/components/LanguageSwitcher.tsx", "utf8");
  assert.doesNotMatch(th, /<b>Görünümünü seç<\/b>|note: "/);
  assert.doesNotMatch(lg, /<b>Dilini seç<\/b>/);
  assert.doesNotMatch(readFileSync("src/screens/CalendarScreen.tsx", "utf8"), /"Pzt", "Sal"/);
});

test("violet temada seçili dil satırı koyu zeminli; telefonda üst şerit ve menü çentik maskesi var", () => {
  const css = readFileSync("src/real-css/core-styles.css", "utf8");
  const last = css.lastIndexOf('html[data-theme="violet"] .theme-options > button.selected');
  assert.ok(last > 0 && /background: rgba\(139,124,232,\.32\); border-color: #b3a9ed; color: #fff;/.test(css.slice(last, last + 200)));
  assert.match(css, /body:has\(\.app-shell\)::before \{\s*content: ""; position: fixed; z-index: 140;/);
  assert.match(css, /\.sidebar \{\s*-webkit-mask-image: linear-gradient\(to bottom, transparent 0, transparent env\(safe-area-inset-top/);
  assert.doesNotMatch(readFileSync("src/screens/Dashboard.tsx", "utf8"), /padding: "6px 12px 0"/);
});

test("i18n tabloları geçerli kalır (dosya sayısı)", () => {
  assert.equal(readdirSync("src/i18n").length, 6);
});

test("bilinmeyen değer olduğu gibi döner (prototip anahtarları sözlük sayılmaz)", () => {
  for (const f of ["src/lib/optionLabels.ts", "src/lib/taxonomyLabels.ts"]) {
    assert.match(readFileSync(f, "utf8"), /Object\.prototype\.hasOwnProperty\.call\(\w+_LABELS, value\) \? tt\(/);
  }
});
