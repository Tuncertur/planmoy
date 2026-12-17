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

test("iOS'ta yerel eklenti kullanılır; başarı ve hata doğru iletilir", async () => {
  const { konumAl } = await import("../../src/lib/konumAl.ts");
  const g = globalThis as unknown as { navigator?: unknown };
  const eski = g.navigator;
  let webCagrildi = false;
  Object.defineProperty(globalThis, "navigator", { value: { geolocation: { getCurrentPosition: () => { webCagrildi = true; } } }, configurable: true });
  const sonuc = await new Promise<unknown>((r) => {
    assert.equal(konumAl((k) => r(k), () => r("fail"), { timeout: 5 }, true, async () => ({ Geolocation: { getCurrentPosition: async () => ({ coords: { latitude: 41, longitude: 29 } }) } })), true);
  });
  assert.deepEqual(sonuc, { latitude: 41, longitude: 29 });
  const hata = await new Promise<unknown>((r) => {
    konumAl(() => r("ok"), () => r("fail"), {}, true, async () => ({ Geolocation: { getCurrentPosition: async () => { throw new Error("denied"); } } }));
  });
  assert.equal(hata, "fail");
  const yuklenemedi = await new Promise<unknown>((r) => {
    konumAl(() => r("ok"), () => r("fail"), {}, true, async () => { throw new Error("eklenti yok"); });
  });
  assert.equal(yuklenemedi, "fail");
  assert.equal(webCagrildi, false);
  Object.defineProperty(globalThis, "navigator", { value: eski, configurable: true });
});
