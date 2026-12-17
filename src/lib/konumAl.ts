// Konum okuma tek giriş noktası. iOS uygulamasında WKWebView'in navigator.geolocation'ı ikinci bir
// '"localhost" konumunu kullanmak istiyor' penceresi açar (17.12 simülatör görüntüleri). Bu yüzden iOS'ta
// yerel @capacitor/geolocation kullanılır: yalnız uygulamanın kendi (Info.plist metinli) izin penceresi çıkar.
// Web ve Android değişmez.
import { Capacitor } from "@capacitor/core";

function iosUygulama(): boolean {
  try { return Capacitor.getPlatform() === "ios"; } catch { return false; }
}

export type Konum = { latitude: number; longitude: number };
type Opts = { enableHighAccuracy?: boolean; maximumAge?: number; timeout?: number };

/** Konum okunamıyorsa (destek yok) false döner; aksi halde sonuç ok/fail ile gelir. */
type Yukleyici = () => Promise<{ Geolocation: { getCurrentPosition: (o: Opts) => Promise<{ coords: Konum }> } }>;
const yerelYukle: Yukleyici = () => import("@capacitor/geolocation");
export function konumAl(ok: (k: Konum) => void, fail: () => void, opts: Opts = {}, ios: boolean = iosUygulama(), yukle: Yukleyici = yerelYukle): boolean {
  if (ios) {
    yukle()
      .then(({ Geolocation }) => Geolocation.getCurrentPosition({ enableHighAccuracy: !!opts.enableHighAccuracy, maximumAge: opts.maximumAge, timeout: opts.timeout }))
      .then((p) => ok({ latitude: p.coords.latitude, longitude: p.coords.longitude }), () => fail());
    return true;
  }
  if (typeof navigator === "undefined" || !navigator.geolocation) return false;
  navigator.geolocation.getCurrentPosition((p) => ok({ latitude: p.coords.latitude, longitude: p.coords.longitude }), () => fail(), opts);
  return true;
}
