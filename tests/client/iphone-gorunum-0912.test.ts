// 09.12 Tuncer TestFlight geri bildirimi: telefonda AI kartı ikiye bölünmemeli, menü dar/yarı saydam, takvim araması okunur.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync("src/real-css/core-styles.css", "utf8");
const cal = readFileSync("src/screens/CalendarScreen.tsx", "utf8");

test("violet temada iki sütun yalnız geniş ekranda", () => {
  assert.doesNotMatch(css, /^html\[data-theme="violet"\] \.personal-main-grid \{ grid-template-columns: 1\.05fr/m);
  assert.match(css, /@media \(max-width:800px\)\{ html\[data-theme="violet"\] \.personal-main-grid \{ grid-template-columns: 1fr !important; \} \}/);
});

test("telefonda menü en çok 250px ve violet temada yarı saydam", () => {
  assert.match(css, /\.sidebar \{ max-width: 250px !important; \}/);
  assert.match(css, /rgba\(42,111,168,\.72\)/);
});

test("takvim araç çubuğu sarılır, arama kutusu taşmaz", () => {
  assert.match(cal, /flexWrap: "wrap", minWidth: 0, maxWidth: "100%"/);
  assert.match(cal, /className="business-search calendar-search"/);
});
