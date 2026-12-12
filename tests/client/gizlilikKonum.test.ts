// Y-G6 / Ç-11 (R-22): gizlilik metnindeki konum ve kaldırılan bölüm satırları uygulamanın gerçek davranışıyla aynı olmalı.
// Konum yalnız Keşfet'te değil, ana sayfadaki günün özetinde ve otel/restoran/gezilecek yer listelerinde de kullanılır
// (useLocationSource → useTravelData → discover fonksiyonu → Google Places). Metin bunu dar göstermemeli.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const LANGS = ["de", "fr", "es", "ar", "ru", "zh"];
const legal = readFileSync("src/screens/LegalScreen.tsx", "utf8");
const src = (p: string) => readFileSync(p, "utf8");

const LOC_EN = "Location data: the location from your device when you grant the location permission, or a city or address you type yourself. It is used for today's highlights on the home screen, Discover, and the hotel, restaurant and places lists; a city or address you type is saved in your account";
const GMP_EN = "when nearby places are searched using your location or a city or address you type: today's highlights on the home screen, Discover, the hotel, restaurant and places lists, and city search";
const MED_EN = "Medication reminders (feature removed): records entered earlier have been deleted from the server; copies in backups taken before the deletion are cleared within 30 days at most";

test("gizlilik metni konumu 'yalnızca Keşfet' diye daraltmıyor", () => {
  assert.doesNotMatch(legal, /yalnızca Keşfet/);
  assert.doesNotMatch(legal, /only when using Discover/);
  assert.doesNotMatch(legal, /only when you share your location in Discover/);
});

test("konum satırı ve Google Places satırı ana sayfa özetini, listeleri ve kayıtlı adresi anıyor (tr + en)", () => {
  assert.ok(legal.includes(LOC_EN));
  assert.ok(legal.includes(GMP_EN));
  assert.match(legal, /Konum verisi: cihazında konum iznini verdiğinde[^"]*Ana sayfadaki günün özeti, Keşfet ve otel, restoran, gezilecek yer listeleri[^"]*hesabında saklanır/);
  assert.match(legal, /konumunla ya da yazdığın şehir veya adresle yakındaki yerler arandığında[^"]*şehir araması/);
});

test("metnin dayandığı veri akışı kodda duruyor; değişirse metin de yeniden bakılmalı", () => {
  // Ana sayfa: günün özeti konum kaynağını ve otel/restoran verisini kullanır.
  const today = src("src/components/TodayHighlights.tsx");
  assert.match(today, /useLocationSource\(userId\)/);
  assert.match(today, /useTravelData\("hotel", location/);
  assert.match(src("src/screens/Dashboard.tsx"), /<TodayHighlights userId=\{userId\} \/>/);
  // Liste verisi konumu ya da yazılan adresi sunucudaki discover fonksiyonuna gönderir; fonksiyon Google Places'e sorar.
  const travel = src("src/lib/useTravelData.ts");
  assert.match(travel, /functions\.invoke\("discover"/);
  assert.match(travel, /latitude: location\.latitude, longitude: location\.longitude/);
  assert.match(travel, /address: location\.savedManualAddress/);
  assert.match(src("supabase/functions/discover/index.ts"), /places\.googleapis\.com/);
  assert.match(src("supabase/functions/places-autocomplete/index.ts"), /places\.googleapis\.com/);
  // Yazılan şehir/adres hesapta saklanır.
  assert.match(src("src/lib/useLocationSource.ts"), /from\("user_preferences"\)\.upsert\(\{ user_id: userId, manual_address: value/);
});

test("kaldırılan ilaç bölümü satırı 'silinene kadar saklanır' demiyor; yedek süresi saklama maddesiyle aynı (30 gün)", () => {
  assert.doesNotMatch(legal, /silinene kadar yalnızca saklanır/);
  assert.doesNotMatch(legal, /kept only until they are deleted/);
  assert.ok(legal.includes(MED_EN));
  assert.match(legal, /daha önce girilen kayıtlar sunucudan silindi; silme öncesinde alınan yedeklerdeki kopyalar en fazla 30 gün içinde temizlenir/);
  assert.match(legal, /yedeklerin temizlenmesi için en fazla 30 gün/);
  // Kaldırma migration'ı depoda: metin ancak bu uygulanmışsa doğrudur (canlı uygulama kaydı merkez tablosundadır).
  assert.match(src("supabase/migrations/0036_medications_drop.sql"), /drop table if exists public\.medications;/);
});

test("üç satırın 6 dilde çevirisi var; eski anahtarlar kalmadı", () => {
  for (const lang of LANGS) {
    const t = src(`src/i18n/${lang}.ts`);
    for (const key of [LOC_EN, GMP_EN, MED_EN]) {
      const line = t.split("\n").find((l) => l.startsWith(` "${key}": "`));
      assert.ok(line, `${lang}: çeviri yok — ${key.slice(0, 40)}`);
      assert.ok(line!.length > key.length + 20, `${lang}: çeviri boş`);
    }
    assert.doesNotMatch(t, /only when using Discover|only when you share your location in Discover|kept only until they are deleted/, lang);
  }
});
