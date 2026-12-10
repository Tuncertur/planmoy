// 09.12 Tuncer TestFlight geri bildirimi: telefonda AI kartı ikiye bölünmemeli, menü dar/yarı saydam, takvim araması okunur, maç yoksa açıklama.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync("src/real-css/core-styles.css", "utf8");
const cal = readFileSync("src/screens/CalendarScreen.tsx", "utf8");
const hl = readFileSync("src/components/TodayHighlights.tsx", "utf8");

/** `@media (<sorgu>) { ... }` bloğunun gövdesini (iç içe süslü parantezlerle) döndürür. */
function mediaBodies(query: RegExp): string[] {
  const out: string[] = [];
  const re = new RegExp(`@media\\s*\\(${query.source}\\)\\s*\\{`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    let depth = 1, i = m.index + m[0].length;
    const start = i;
    while (i < css.length && depth > 0) { if (css[i] === "{") depth++; else if (css[i] === "}") depth--; i++; }
    out.push(css.slice(start, i - 1));
  }
  return out;
}

test("violet temada iki sütun YALNIZ min-width:801px içinde, telefonda tek sütun", () => {
  const twoCol = /html\[data-theme="violet"\] \.personal-main-grid \{ grid-template-columns: 1\.05fr \.95fr !important; \}/;
  const wide = mediaBodies(/min-width:\s*801px/).join("\n");
  const narrow = mediaBodies(/max-width:\s*800px/).join("\n");
  assert.match(wide, twoCol);
  assert.equal(css.match(new RegExp(twoCol.source, "g"))?.length, 1, "iki sütun kuralı medya sorgusu dışında tekrar etmemeli");
  assert.match(narrow, /html\[data-theme="violet"\] \.personal-main-grid \{ grid-template-columns: 1fr !important; \}/);
});

test("telefonda (max-width:900px) menü en çok 250px ve violet temada yarı saydam", () => {
  const mobile = mediaBodies(/max-width:\s*900px/).join("\n");
  assert.match(mobile, /\.sidebar \{ max-width: 250px !important; \}/);
  assert.match(mobile, /html\[data-theme="violet"\] \.sidebar \{[^}]*rgba\(42,111,168,\.72\)[^}]*backdrop-filter: blur/);
});

test("takvim araç çubuğu sarılır, arama kutusu küçülebilir ve okunur renkte", () => {
  assert.match(cal, /flexWrap: "wrap", minWidth: 0, maxWidth: "100%"/);
  assert.match(cal, /className="business-search calendar-search" style=\{\{ display: "flex", flex: "1 1 180px", minWidth: 0, maxWidth: "100%" \}\}/);
  assert.match(css, /\.calendar-search input \{ color: inherit !important; \}/);
  assert.match(css, /html\[data-theme="violet"\] \.business-search \{ background:#fff !important;[^}]*color:#1a1a35 !important;/);
});

test("maç verisi yoksa '—' değil açıklama metni gösterilir", () => {
  assert.match(hl, /match \? `\$\{match\.home\} - \$\{match\.away\}` : tt\(\{ tr: "Bugün için maç bilgisi yok", en: "No match info for today" \}\)/);
  assert.doesNotMatch(hl, /match \? `\$\{match\.home\} - \$\{match\.away\}` : "—"/);
});
