// 24.12 Merkez: Google Places atıf şartı — fotoğraf yazarı ve "Google Maps" metni görünür.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = (p: string) => readFileSync(p, "utf8");

test("fotoğraf yazarı ve Google Maps atfı keşif ve seyahat listelerinde gösterilir", () => {
  const ph = src("src/components/PlacePhotos.tsx");
  assert.match(ph, /credits/);
  assert.match(ph, /data-testid="photo-credit"/);
  for (const f of ["src/screens/DiscoverScreen.tsx", "src/screens/TravelPlacesScreen.tsx"]) {
    const s = src(f);
    assert.match(s, /credits=\{place\.photoCredits\}/, f);
    assert.match(s, /<GoogleMapsAttribution \/>/, f);
  }
  assert.match(src("src/components/GoogleMapsAttribution.tsx"), />Google Maps</);
  for (const f of ["src/lib/discover.ts", "src/lib/useTravelData.ts"]) assert.match(src(f), /photoCredits\?:/, f);
});
