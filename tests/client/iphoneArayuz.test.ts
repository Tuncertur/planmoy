import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pickInitialLang } from "../../src/lib/langPref.ts";
import { isHiddenByKeyboard } from "../../src/lib/keyboardFocus.ts";

// iPhone arayüz düzeltmeleri (Y-G6, 07.12.2026)
const LANGS = ["tr", "en", "de", "fr", "es", "ar", "ru", "zh"] as const;

test("dil: kayıtlı seçim cihaz dilinden önce gelir", () => {
  assert.equal(pickInitialLang(LANGS, "de", ["ru-RU"]), "de");
});
test("dil: kayıt yoksa iPhone dili Rusça ise arayüz Rusça açılır", () => {
  assert.equal(pickInitialLang(LANGS, null, ["ru-RU", "en-US"]), "ru");
  assert.equal(pickInitialLang(LANGS, null, ["zh-Hans-CN"]), "zh");
});
test("dil: desteklenmeyen kayıt ve cihaz dili Türkçe'ye düşer", () => {
  assert.equal(pickInitialLang(LANGS, "xx", ["ja-JP", ""]), "tr");
  assert.equal(pickInitialLang(LANGS, null, []), "tr");
});
test("klavye: görünür bölgenin altında kalan alan gizli sayılır", () => {
  assert.equal(isHiddenByKeyboard({ top: 500, bottom: 540 }, 400), true);
  assert.equal(isHiddenByKeyboard({ top: 100, bottom: 140 }, 400), false);
  assert.equal(isHiddenByKeyboard({ top: -20, bottom: 20 }, 400), true);
});
test("asistan ayrı sayfa: sabit açılır pencere ve FAB artık kullanılmıyor", () => {
  const dash = readFileSync("src/screens/Dashboard.tsx", "utf8");
  assert.ok(!dash.includes("AssistantFab"), "Dashboard eski açılır pencereyi kullanmamalı");
  assert.match(dash, /view === "assistant"/);
  const panel = readFileSync("src/components/AssistantPanel.tsx", "utf8");
  assert.ok(!panel.includes("assistant-popover\""), "panel sabit pencere sınıfı kullanmamalı");
  assert.match(panel, /onClick=\{onClose\}/);
});
test("mekân listeleri sabit 'tr' dil kodu ve ₺ fiyat işareti kullanmıyor", () => {
  for (const f of ["src/lib/useTravelData.ts", "src/screens/DiscoverScreen.tsx", "src/screens/TravelPlacesScreen.tsx"]) {
    const s = readFileSync(f, "utf8");
    assert.ok(!/languageCode:\s*"tr"/.test(s), `${f}: sabit tr dil kodu`);
  }
  assert.ok(!readFileSync("src/screens/TravelPlacesScreen.tsx", "utf8").includes("\"₺"), "fiyat düzeyi ₺ ile gösterilmemeli");
});
test("şehir araması: öneri gelmezse yazılan şehir seçilebilir", () => {
  const s = readFileSync("src/components/DistrictSearch.tsx", "utf8");
  assert.match(s, /choose\(typed\)/);
  assert.match(s, /capReached/);
});
test("denetçi #49: yeni sorguda eski şehir önerileri temizlenir", () => {
  const s = readFileSync("src/components/DistrictSearch.tsx", "utf8");
  const i = s.indexOf('setStatus("loading")');
  assert.ok(i > 0 && s.lastIndexOf("setResults([])", i) > s.lastIndexOf("let cancelled", i), "loading öncesi sonuçlar temizlenmeli");
});
test("denetçi #49: asistan bir kez açılınca bağlı kalır (durum kaybolmaz)", () => {
  const dash = readFileSync("src/screens/Dashboard.tsx", "utf8");
  assert.match(dash, /assistantMounted && \(/);
  assert.match(dash, /hidden=\{view !== "assistant"/);
});
test("denetçi #49: şehir önerileri klavyeyle de seçilebilir (onClick), mousedown yalnız odağı korur", () => {
  const s = readFileSync("src/components/DistrictSearch.tsx", "utf8");
  assert.ok(!/onMouseDown=\{\(\) => choose/.test(s), "seçim yalnız mousedown'a bağlı olmamalı");
  assert.match(s, /onClick=\{\(\) => choose\(typed\)\}/);
  assert.match(s, /onClick=\{\(\) => choose\(r\.text\)\}/);
});
test("denetçi #49: asistan onayı kaydedilmiş gibi 'Akışa eklendi' demez", () => {
  assert.ok(!readFileSync("src/components/AssistantPanel.tsx", "utf8").includes("Added to flow"));
});
test("denetçi #49: yeni öneri istenince önceki onay sıfırlanır", () => {
  const s = readFileSync("src/components/AssistantPanel.tsx", "utf8");
  const i = s.indexOf("async function ask()");
  assert.ok(i > 0 && s.indexOf("setAccepted(false)", i) > i && s.indexOf("setAccepted(false)", i) < s.indexOf("findBlockedTerm(query)", i));
});
test("denetçi #49: onay düğmesi yalnız gerçek öneride, bozuk şehir önerileri süzülür", () => {
  const a = readFileSync("src/components/AssistantPanel.tsx", "utf8");
  assert.match(a, /suggestion && isRealSuggestion &&/);
  assert.match(a, /setIsRealSuggestion\(result\.ok\)/);
  const d = readFileSync("src/components/DistrictSearch.tsx", "utf8");
  assert.match(d, /typeof \(x as \{ text\?: unknown \}\)\.text === "string"/);
});
test("denetçi #49: asistan takvim/görev okuduğunu iddia etmez", () => {
  const a = readFileSync("src/components/AssistantPanel.tsx", "utf8");
  assert.ok(!a.includes("Reading your flow") && !a.includes("weighing your calendar"));
});
test("denetçi #49: klavye hesabı görünür bölgenin kaymasını (offsetTop) hesaba katar", () => {
  // görünür bölge 300px aşağı kaymış, 400px yüksek: 320–360 arası alan görünür
  assert.equal(isHiddenByKeyboard({ top: 320, bottom: 360 }, 400, 12, 300), false);
  assert.equal(isHiddenByKeyboard({ top: 100, bottom: 140 }, 400, 12, 300), true);
  assert.equal(isHiddenByKeyboard({ top: 690, bottom: 730 }, 400, 12, 300), true);
});
test("menü düğmesi: kaynakta body'ye portal, fixed + safe-area, menü açıkken yok, 44px dokunma alanı", () => {
  // Not: bu test kaynak metnini denetler; kaydırma sırasında görünürlük iPhone 13
  // emülasyonu (Playwright) ekran görüntüleriyle doğrulandı, gerçek cihaz testi ayrı.
  const d = readFileSync("src/screens/Dashboard.tsx", "utf8");
  const m = d.match(/\{!sidebarOpen &&\s*createPortal\(\s*<button\s+ref=\{menuBtnRef\}\s+className="floating-menu-btn"([\s\S]*?)<\/button>,\s*document\.body\s*\)\}/);
  assert.ok(m, "düğme yalnız menü kapalıyken, document.body'ye portal ile çizilmeli");
  assert.match(m[1], /onClick=\{\(\) => setSidebarOpen\(true\)\}/);
  assert.match(m[1], /aria-label=\{tt\(\{ tr: "Menüyü aç"/);
  // Menü kapatma yolu (arka perde) duruyor.
  assert.match(d, /className="sidebar-backdrop" onClick=\{\(\) => setSidebarOpen\(false\)\}/);
  const css = readFileSync("src/real-css/core-styles.css", "utf8");
  const i = css.lastIndexOf(".floating-menu-btn {");
  const block = css.slice(i, css.indexOf("}", i));
  assert.match(block, /position: fixed/);
  assert.match(block, /safe-area-inset-top/);
  assert.match(block, /safe-area-inset-left/);
  assert.match(block, /backdrop-filter/);
  const w = Number(block.match(/width: (\d+)px/)?.[1]);
  const h = Number(block.match(/height: (\d+)px/)?.[1]);
  assert.ok(w >= 44 && h >= 44, "Apple önerisi: en az 44x44 dokunma alanı");
});
test("menü düğmesi: menü kapanınca odak düğmeye döner", () => {
  const d = readFileSync("src/screens/Dashboard.tsx", "utf8");
  assert.match(d, /if \(sidebarWasOpen\.current && !sidebarOpen\) menuBtnRef\.current\?\.focus\(\);/);
});
test("konum kutusu: geçerli konumu gösterir, dokununca düzenlenir, GPS'e dönülebilir", () => {
  const d = readFileSync("src/components/DistrictSearch.tsx", "utf8");
  assert.match(d, /value=\{editing \? query : current\}/);
  assert.match(d, /location\.activeSource === "manual"\s*\?\s*location\.savedManualAddress/);
  // Odaklanınca öneri servisine boşuna istek gitmesin: arama yalnız metin değişince.
  assert.match(d, /if \(!dirty \|\| query\.trim\(\)\.length < 3\)/);
  assert.match(d, /await location\.clearManualAddress\(\);\s*location\.useGps\(\);/);
});
import { cityFromTimeZone, nearestCity, localCitySuggestions } from "../../src/lib/approxCity.ts";
test("tahmini konum: saat diliminden şehir (veri cihazdan çıkmaz)", () => {
  assert.equal(cityFromTimeZone("Europe/Moscow", "ru"), "Москва");
  assert.equal(cityFromTimeZone("Europe/Istanbul", "tr"), "İstanbul");
  assert.equal(cityFromTimeZone("Europe/Moscow", "de"), "Moscow");
  assert.equal(cityFromTimeZone("Pacific/Fiji", "tr"), null);
  assert.equal(cityFromTimeZone(undefined, "tr"), null);
});
test("GPS şehri: en yakın bilinen şehir, uzaksa null", () => {
  assert.equal(nearestCity(55.75, 37.6, "ru"), "Москва");
  assert.equal(nearestCity(41.04, 29.0, "tr"), "İstanbul");
  assert.equal(nearestCity(0, -150, "tr"), null);
});
test("konum çipi: sağ üstte portal, tema düğmesi telefonda menüye taşındı", () => {
  const chip = readFileSync("src/components/LocationChip.tsx", "utf8");
  assert.match(chip, /createPortal\(/);
  assert.match(chip, /document\.body/);
  const d = readFileSync("src/screens/Dashboard.tsx", "utf8");
  assert.match(d, /<ThemeSwitcher inline \/>/);
  assert.match(d, /<LocationChip userId=\{userId\} \/>/);
  const css = readFileSync("src/real-css/core-styles.css", "utf8");
  assert.match(css, /body:has\(\.app-shell\) \.theme-switcher:not\(\.lang-switcher\):not\(\.theme-inline\) \{ display: none; \}/);
  assert.match(css, /body\.menu-open \.theme-switcher\.lang-switcher, body\.menu-open \.location-chip/);
});

test("yerel şehir dizini: Москва, Моск ve Moscow Rusça arayüzde aynı şehri önerir", () => {
  for (const q of ["Москва", "Моск", "Moscow", "  MOSKOVA "]) {
    assert.deepEqual(localCitySuggestions(q, "ru"), ["Москва"]);
  }
  assert.deepEqual(localCitySuggestions("Москва", "en"), ["Moscow"]);
  assert.deepEqual(localCitySuggestions("istanbul", "tr"), ["İstanbul"]);
  assert.deepEqual(localCitySuggestions("Мо", "ru"), []);
  assert.deepEqual(localCitySuggestions("Москва, Тверская", "ru"), []);
});
test("konum alanı mobil temada açık zeminde koyu, iOS metin dolgusu da koyu", () => {
  const css = readFileSync("src/real-css/core-styles.css", "utf8");
  const block = css.match(/\.location-chip-panel \.district-search input\.district-search-mobile-input \{([^}]+)\}/)?.[1] ?? "";
  assert.match(block, /background: #fff/);
  assert.match(block, /-webkit-text-fill-color: #17243b/);
});
