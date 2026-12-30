// 24.12 Merkez: Google Places atıf şartı — fotoğraf yazarı ve "Google Maps" metni görünür.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { photoSource, visibleCredits, showGoogleMapsAttribution } from "../../src/lib/placeCredits.ts";
const src = (p: string) => readFileSync(p, "utf8");

test("atıf kuralı: boş/bozuk yazar düşer, kısaltma yok; Google Maps atfı sonuç varken görünür", () => {
  assert.deepEqual(visibleCredits(undefined), []);
  assert.deepEqual(visibleCredits([{ name: "", uri: null }, { name: "Ayşe", uri: "https://maps.google.com/x" }, null as any]), [{ name: "Ayşe", uri: "https://maps.google.com/x" }]);
  assert.deepEqual(visibleCredits([{ name: "A", uri: "https://evil.example" }]), [{ name: "A", uri: null }]);
  assert.equal(visibleCredits(Array.from({ length: 9 }, (_, i) => ({ name: `k${i}`, uri: null }))).length, 9); // atıf kısaltılmaz
  assert.equal(showGoogleMapsAttribution(0), false);
  assert.equal(showGoogleMapsAttribution(3), true);
});

test("fotoğraf yazarı ve Google Maps atfı keşif ve seyahat listelerinde gösterilir", () => {
  const ph = src("src/components/PlacePhotos.tsx");
  assert.match(ph, /visibleCredits\(credits\)/);
  assert.match(ph, /data-testid="photo-credit"/);
  for (const f of ["src/screens/DiscoverScreen.tsx", "src/screens/TravelPlacesScreen.tsx"]) {
    const s = src(f);
    assert.match(s, /credits=\{place\.photoCredits\}/, f);
    assert.match(s, /showGoogleMapsAttribution\([a-z]+\.length\) && <GoogleMapsAttribution \/>/, f);
  }
  assert.match(src("src/components/GoogleMapsAttribution.tsx"), />Google Maps</);
  for (const f of ["src/lib/discover.ts", "src/lib/useTravelData.ts"]) assert.match(src(f), /photoCredits\?:/, f);
});

test("29.12 fotoğraf kaynağı (googleMapsUri) ve Google Maps sağlayıcı atfı fotoğrafta", () => {
  assert.equal(photoSource("https://www.google.com/maps/photo/1"), "https://www.google.com/maps/photo/1");
  assert.equal(photoSource("https://evil.example/x"), null);
  assert.equal(photoSource("javascript:alert(1)"), null);
  assert.equal(photoSource(undefined), null);
  const ph = src("src/components/PlacePhotos.tsx");
  assert.match(ph, /photoSource\(sources\?\.\[i\]\)/);
  assert.match(ph, /data-testid="photo-provider" translate="no">Google Maps</);
  for (const f of ["src/screens/DiscoverScreen.tsx", "src/screens/TravelPlacesScreen.tsx"]) assert.match(src(f), /sources=\{place\.photoSources\}/, f);
  for (const f of ["src/lib/discover.ts", "src/lib/useTravelData.ts"]) assert.match(src(f), /photoSources\?:/, f);
});
