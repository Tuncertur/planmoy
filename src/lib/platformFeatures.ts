// Platforma göre açılıp kapanan özellikler.
// 10.12 (App Store ilk gönderim): 18+ tanışma/bağlantı profili ("Profil Paylaş" ve /profile/:token görüntüleme)
// iOS uygulamasında KAPALI. Web ve Android'de değişmez. Sebep: Apple yaş anketinde "flört/tanışma" → 18+ ve
// kullanıcı içeriği (Guideline 1.2) şartları; ilk iOS sürümü bu özellik olmadan gönderilir.
// Platform, pakete gömülü @capacitor/core'dan okunur (nativeAuth.ts ile aynı kaynak). Tespit hata verirse
// özellik KAPALI kalır (fail-closed).
import { Capacitor } from "@capacitor/core";

type Cap = { isNativePlatform?: () => boolean; getPlatform?: () => string } | null | undefined;

/** true: kesin iOS değil (web veya Android). Tespit edilemezse false. */
function knownNotIos(cap: Cap): boolean {
  try {
    if (!cap || typeof cap.getPlatform !== "function") return false;
    const p = cap.getPlatform();
    return p === "web" || p === "android";
  } catch {
    return false;
  }
}

export function isIosApp(cap: Cap = Capacitor): boolean {
  return !knownNotIos(cap);
}

export function datingProfileAvailable(cap: Cap = Capacitor): boolean {
  return knownNotIos(cap);
}
