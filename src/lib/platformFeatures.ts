// Platforma göre açılıp kapanan özellikler.
// 10.12 (App Store ilk gönderim): 18+ tanışma/bağlantı profili ("Profil Paylaş" ve /profile/:token görüntüleme)
// iOS uygulamasında KAPALI. Web ve Android'de değişmez. Sebep: Apple yaş anketinde "flört/tanışma" → 18+ ve
// kullanıcı içeriği (Guideline 1.2) şartları; ilk iOS sürümü bu özellik olmadan gönderilir.
type Cap = { isNativePlatform?: () => boolean; getPlatform?: () => string } | undefined;

export function isIosApp(cap: Cap = (globalThis as { Capacitor?: Cap }).Capacitor): boolean {
  try {
    return Boolean(cap?.isNativePlatform?.()) && cap?.getPlatform?.() === "ios";
  } catch {
    return false;
  }
}

export function datingProfileAvailable(cap?: Cap): boolean {
  return !isIosApp(cap === undefined ? (globalThis as { Capacitor?: Cap }).Capacitor : cap);
}
