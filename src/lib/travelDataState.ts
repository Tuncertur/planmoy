// Oteller/Restoranlar/Gezilecek Yerler listesinin yükleme durumu (saf kurallar, test edilebilir).
// 19.12 PR #56: başarısız istek şehri kalıcı olarak "tamamlandı" saymaz; aynı şehir için
// kendiliğinden yeniden deneme yapılmaz (ücretli sorgu riski), açık istek ("Yenile") ya da
// oturum/kullanıcı değişimi toparlar. Kota durumu her kategori için ayrı okunur.

export type TravelCacheStatus = "idle" | "loading" | "missing-key" | "cap-reached" | "search-needed" | "error" | "ready";
export type TravelFetchState = { lastKey: string | null; failedKey: string | null };

export function initialFetchState(): TravelFetchState {
  return { lastKey: null, failedKey: null };
}

/** Konum değişiminde/ekran açılışında otomatik yükleme yapılmalı mı? */
export function shouldAutoFetch(key: string, state: TravelFetchState): boolean {
  return key !== "none" && key !== state.lastKey && key !== state.failedKey;
}

/** Aynı anahtar için birden fazla bileşen aynı anda tetiklemesin diye anahtar hemen işaretlenir. */
export function markFetchStarted(key: string, state: TravelFetchState): TravelFetchState {
  return { ...state, lastKey: key };
}

export function markFetchFinished(key: string, ok: boolean, state: TravelFetchState): TravelFetchState {
  if (ok) return { lastKey: key, failedKey: state.failedKey === key ? null : state.failedKey };
  return { lastKey: state.lastKey === key ? null : state.lastKey, failedKey: key };
}

type CacheLike = { groups: Record<string, unknown[]>; capReached?: boolean; searchNeeded?: string[]; providerError?: boolean } | null;

/** Bir kategorinin ekranda göstereceği durum: başka kategorinin verisi bu kategoriyi "hazır" göstermez. */
export function statusForCategory(category: string, cache: CacheLike, localStatus: TravelCacheStatus): TravelCacheStatus {
  if (!cache) return localStatus;
  const empty = (cache.groups[category] ?? []).length === 0;
  if (empty && cache.capReached) return "cap-reached";
  // 22.12: sağlayıcı (Google) hata verdiyse boş liste "hazır" değil, hata olarak görünür.
  if (empty && cache.providerError) return "error";
  // Otomatik akış yalnız önbelleği okudu ve bu kategori için kayıt yok: açık arama gerekir.
  if (empty && cache.searchNeeded?.includes(category)) return "search-needed";
  if (empty && (localStatus === "error" || localStatus === "missing-key" || localStatus === "loading")) return localStatus;
  return "ready";
}
