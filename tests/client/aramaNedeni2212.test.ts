// 22.12 PR #56 — canlı veriden bulunan iki neden (Supabase, salt okuma):
// (1) 18.12'den beri her Google aramasi iade edilmiş (sağlayıcı hatası) ama ekran sessizce boş "hazır" görünüyordu.
// (2) Moskova önbelleği dile göre ayrı anahtarlanıyordu ("moskova, rusya" ≠ "москва"); bilinen şehirde
//     şehir merkezi koordinatı gönderilerek tek önbellek ve yakın-önbellek yedeği kullanılır.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = (f: string) => readFileSync(f, "utf8");

test("bilinen şehir adı her dilde aynı merkeze çözülür; bilinmeyen adres null", async () => {
  const { knownCityCoords } = await import("../../src/lib/approxCity.ts");
  const msk = { lat: 55.76, lon: 37.62 };
  assert.deepEqual(knownCityCoords("Москва"), msk);
  assert.deepEqual(knownCityCoords("Moskova, Rusya"), msk);
  assert.deepEqual(knownCityCoords("  moscow "), msk);
  assert.deepEqual(knownCityCoords("Moskova"), msk);
  assert.equal(knownCityCoords("Tverskaya 12, Москва"), null); // sokak adresi: adres akışı korunur
  assert.equal(knownCityCoords("Bilinmeyen Köy"), null);
  assert.equal(knownCityCoords(""), null);
});

test("sağlayıcı hatası boş listede hata olarak görünür", async () => {
  const { statusForCategory } = await import("../../src/lib/travelDataState.ts");
  const cache = { groups: { hotel: [], restaurant: [] }, capReached: false, providerError: true };
  assert.equal(statusForCategory("hotel", cache, "ready"), "error");
  assert.equal(statusForCategory("hotel", { ...cache, groups: { hotel: [{ id: "h" }] } }, "ready"), "ready");
});

test("sunucu sağlayıcı hatasını bildirir ve durum kodunu (anahtarsız) loglar; istemciler kullanır", () => {
  const s = src("supabase/functions/discover/index.ts");
  assert.match(s, /providerError = true/);
  assert.match(s, /logProviderError\("\[discover\] places:searchText", response\.status, body\)/);
  assert.match(s, /capReason, searchNeeded, providerError \}/);
  assert.match(src("src/lib/travelDataStore.ts"), /providerError: !!data\.providerError/);
  assert.match(src("src/screens/DiscoverScreen.tsx"), /result\.providerError/);
  // Bilinen şehirde koordinat gönderilir (adres akışı bilinmeyen adres için kalır).
  assert.match(src("src/lib/useTravelData.ts"), /knownCityCoords\(location\.savedManualAddress\)/);
  assert.match(src("src/screens/DiscoverScreen.tsx"), /knownCityCoords\(location\.savedManualAddress\)/);
});
