import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import type { LocationSource } from "./useLocationSource";
import { getActiveLang } from "./i18n";
import { knownCityCoords } from "./approxCity";
import { statusForCategory, type TravelCacheStatus } from "./travelDataState";
import { createTravelStore, type TravelResult } from "./travelDataStore";

// Oteller, Restoranlar ve Gezilecek Yerler ekranlarının ortak veri
// kaynağı. Kullanıcının isteğiyle: TEK sorguda üçü birden çekilir,
// ekran her açıldığında AYRI sorgu atılmaz. Yalnızca uygulama
// açıldığında veya yeni bir tatil planı oluşturulduğunda yenilenir.

export type TravelPlace = {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  priceLevel: string | null;
  rating: number | null;
  userRatingCount: number | null;
  mapsUrl: string | null;
  websiteUrl: string | null;
  category: string;
  photos?: string[];
  photoCredits?: { name: string; uri: string | null }[];
  photoSources?: (string | null)[];
};

type Groups = { hotel: TravelPlace[]; restaurant: TravelPlace[]; places: TravelPlace[] };
type CacheStatus = TravelCacheStatus;

function locationKey(location: LocationSource): string {
  if (location.activeSource === "manual") return `m:${location.savedManualAddress.trim().toLocaleLowerCase("tr")}`;
  if (location.activeSource === "gps") return `g:${location.latitude?.toFixed(2)},${location.longitude?.toFixed(2)}`;
  return "none";
}

function bodyFor(location: LocationSource): Record<string, unknown> {
  // 22.12: bilinen şehir (ör. Москва / Moskova / Moscow) şehir merkezi koordinatıyla aranır → dilden bağımsız tek önbellek.
  const city = location.activeSource === "manual" ? knownCityCoords(location.savedManualAddress) : null;
  if (city) return { latitude: city.lat, longitude: city.lon, categories: ["hotel", "restaurant", "places"], languageCode: getActiveLang() };
  return location.activeSource === "manual"
    ? { address: location.savedManualAddress, categories: ["hotel", "restaurant", "places"], languageCode: getActiveLang() }
    : { latitude: location.latitude, longitude: location.longitude, categories: ["hotel", "restaurant", "places"], languageCode: getActiveLang() };
}

// 21.12 (PR #56, Merkez iş emri): otomatik akış (açılış, şehir/oturum değişimi, tatil planı) sunucuya
// cacheOnly ile gider → yalnız paylaşımlı önbellek, ücretli dış arama yok. Ücretli arama yalnız
// kullanıcının açık "Yenile" isteğiyle ve sunucu kotası içinde (travelDataStore).
const store = createTravelStore<LocationSource>({
  invoke: (body) => supabase.functions.invoke("discover", { body }),
  bodyFor,
  keyFor: locationKey,
  addressBodyFor: (address) => ({ address, categories: ["hotel", "restaurant", "places"], languageCode: getActiveLang() }),
});

// KRİTİK (QA bulgusu): aynı sebep — otel/restoran/keşif önbelleği
// kullanıcıya özel değil, çıkışta temizlenmezse yeni kullanıcıya
// bir önceki kullanıcının sonuçları (kısa süreliğine) görünebilir.
// Oturum değişiminde süren isteklerin geç gelen sonucu da düşürülür.
export function resetTravelDataForUserChange() {
  store.reset();
}

/** Kullanıcının açık isteği (Yenile): kota içinde ücretli arama yapılabilir. */
export async function refreshTravelData(location: LocationSource) {
  if (location.activeSource === "none") return;
  return store.refresh(location, true);
}

/** Tatil planı oluşturulduğunda çağrılır — Oteller/Restoranlar/Gezilecek
 *  Yerler varış noktasına göre yalnız önbellekten yenilenir (otomatik akış, ücretli arama yok). */
export async function refreshTravelDataForAddress(address: string) {
  return store.loadForAddress(address);
}

function statusFromResult(result: TravelResult | undefined, fallback: CacheStatus): CacheStatus {
  if (!result) return fallback;
  if (result.ok) return "ready";
  if (!result.ok && result.stale) return fallback;
  return result.reason === "missing-key" ? "missing-key" : "error";
}

export function useTravelData(category: keyof Groups, location: LocationSource, enabled = true) {
  const [, setTick] = useState(0);
  const [status, setStatus] = useState<CacheStatus>(store.getCache() ? "ready" : "idle");
  const generation = store.getGeneration();

  useEffect(() => store.subscribe(() => setTick((v) => v + 1)), []);

  // Açık istek (Yenile düğmesi): ücretli arama sunucu kotası içinde yapılabilir.
  const refresh = useCallback(async () => {
    if (!enabled || location.activeSource === "none") return;
    setStatus("loading");
    const result = await store.refresh(location, true);
    setStatus((prev) => statusFromResult(result, prev));
  }, [enabled, location.activeSource, location.savedManualAddress, location.latitude, location.longitude]);

  // Konum (elle adres ya da GPS) veya oturum değişince liste yalnız önbellekten yeniden okunur.
  // Başarısız şehir kendiliğinden tekrar sorgulanmaz (travelDataState).
  useEffect(() => {
    if (!enabled || location.activeSource === "none") return;
    if (!store.wouldAutoLoad(location)) return;
    let cancelled = false;
    setStatus("loading");
    store.autoLoad(location).then((result) => {
      if (!cancelled) setStatus((prev) => statusFromResult(result, prev === "loading" ? (store.getCache() ? "ready" : "idle") : prev));
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, location.activeSource, location.savedManualAddress, location.latitude, location.longitude, generation]);

  const cache = store.getCache();
  // Bu şehirde son istek başarısızsa ekran yeniden açıldığında da hata ve Yenile görünür.
  const local: CacheStatus = status === "idle" && location.activeSource !== "none" && store.failedFor(location) ? "error" : status;
  // Kota/arama durumu kategori başına: restoran verisi varken boş Oteller listesi sessizce "hazır" görünmez.
  return { places: (cache?.groups[category] ?? []) as TravelPlace[], status: statusForCategory(category, cache, local), capReason: cache?.capReason, refresh };
}
