// 17.12: iOS uygulamasında konum WKWebView yerine yerel eklentiden okunur (ikinci "localhost" izin penceresi çıkmasın).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("iOS dışında navigator.geolocation kullanılır, destek yoksa false", async () => {
  const { konumAl } = await import("../../src/lib/konumAl.ts");
  const g = globalThis as unknown as { navigator?: unknown };
  const eski = g.navigator;
  Object.defineProperty(globalThis, "navigator", { value: {}, configurable: true });
  assert.equal(konumAl(() => {}, () => {}, {}, false), false);
  let alinan: unknown = null;
  Object.defineProperty(globalThis, "navigator", { value: { geolocation: { getCurrentPosition: (ok: (p: unknown) => void) => ok({ coords: { latitude: 55.75, longitude: 37.62 } }) } }, configurable: true });
  assert.equal(konumAl((k) => { alinan = k; }, () => {}, {}, false), true);
  assert.deepEqual(alinan, { latitude: 55.75, longitude: 37.62 });
  Object.defineProperty(globalThis, "navigator", { value: eski, configurable: true });
});

test("uygulama kodunda doğrudan navigator.geolocation çağrısı yalnız konumAl'da", () => {
  for (const f of ["src/lib/useLocationSource.ts", "src/screens/SpaceScreen.tsx"]) {
    const s = readFileSync(f, "utf8");
    assert.doesNotMatch(s, /navigator\.geolocation/, f);
    assert.match(s, /konumAl\(/, f);
  }
  assert.match(readFileSync("src/lib/konumAl.ts", "utf8"), /@capacitor\/geolocation/);
});
