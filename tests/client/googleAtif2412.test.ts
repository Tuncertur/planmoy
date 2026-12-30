// 24.12 Merkez #62 düzeltmesi: "Google Maps" atfı resmi biçim şartı (12–16sp, izinli renk, 4.5:1, tek satır, translate="no")
// ve atfın tüm Google sonuç yüzeylerinde (Keşfet, Seyahat listeleri, otomatik tamamlama, Bugün kartları) görünmesi.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ATTRIBUTION_FONT_PX, attributionColor, contrastRatio, showAutocompleteAttribution } from "../../src/lib/placeCredits.ts";
const src = (p: string) => readFileSync(p, "utf8");

test("biçim: 16px, izinli renk, koyu ve açık zeminde ≥4.5:1", () => {
  assert.ok(ATTRIBUTION_FONT_PX >= 12 && ATTRIBUTION_FONT_PX <= 16);
  assert.equal(attributionColor("glass"), "#FFFFFF");
  assert.equal(attributionColor("ocean"), "#1F1F1F");
  assert.equal(attributionColor("sun"), "#1F1F1F");
  const css = src("src/index.css");
  assert.equal(attributionColor("violet"), "#1F1F1F");
  for (const t of ["ocean", "sun", "violet"]) assert.match(css, new RegExp(`html\\[data-theme="${t}"\\] \\.gm-attr\\.gm-attr`));
  for (const bg of ["#0f1c38", "#020617", "#0b1220"]) assert.ok(contrastRatio("#FFFFFF", bg) >= 4.5, bg);
  assert.ok(contrastRatio("#1F1F1F", "#FFFFFF") >= 4.5);
});

test("bileşen: translate=no, tek satır, 10px kalıntısı yok", () => {
  const s = src("src/components/GoogleMapsAttribution.tsx");
  assert.match(s, /translate="no"/);
  assert.match(s, /whiteSpace: "nowrap"/);
  assert.match(s, />\s*Google Maps\s*</);
  assert.doesNotMatch(s, /10px|text-\[10px\]/);
});

test("otomatik tamamlama: Google önerisi varken atıf var, yerel şehir listesinde yok", () => {
  assert.equal(showAutocompleteAttribution(false, 2), true);
  assert.equal(showAutocompleteAttribution(true, 0), false);
  assert.equal(showAutocompleteAttribution(false, 0), false);
  assert.match(src("src/components/DistrictSearch.tsx"), /showAutocompleteAttribution\(localMatch, results\.length\)[\s\S]{0,120}<GoogleMapsAttribution onDark \/>/);
});

test("Bugün kartlarında Google otel/restoran adı görünürken atıf var", () => {
  const s = src("src/components/TodayHighlights.tsx");
  assert.match(s, /\{topHotel && <GoogleMapsAttribution/);
  assert.match(s, /\{topRestaurant && <GoogleMapsAttribution/);
});
