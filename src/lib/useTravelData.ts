import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import type { LocationSource } from "./useLocationSource";
import { getActiveLang } from "./i18n";
import { initialFetchState, markFetchFinished, markFetchStarted, shouldAutoFetch, statusForCategory, type TravelCacheStatus } from "./travelDataState";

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
};

type Groups = { hotel: TravelPlace[]; restaurant: TravelPlace[]; places: TravelPlace[] };
type CacheStatus = TravelCacheStatus;

let memoryCache: { groups: Groups; at: number; capReached?: boolean; capReason?: "user" | "pool" | "free" } | null = null;
// Son çekilen ve son başarısız KONUM anahtarı — konum (adres/GPS) değişince liste yeniden çekilir;
// başarısız şehir kalıcı "tamamlandı" sayılmaz ama kendiliğinden tekrar sorgulanmaz (travelDataState).
let fetchState = initialFetchState();
// Oturum/kullanıcı değişiminde artar; otomatik yükleme aynı şehir için yeniden çalışabilir.
let generation = 0;

// KRİTİK (QA bulgusu): aynı sebep — otel/restoran/keşif önbelleği
// kullanıcıya özel değil, çıkışta temizlenmezse yeni kullanıcıya
// bir önceki kullanıcının sonuçları (kısa süreliğine) görünebilir.
export function resetTravelDataForUserChange() {
  memoryCache = null;
  fetchState = initialFetchState();
  generation++;
  notify();
}

function locationKey(location: LocationSource): string {
  if (location.activeSource === "manual") return `m:${location.savedManualAddress.trim().toLocaleLowerCase("tr")}`;
  if (location.activeSource === "gps") return `g:${location.latitude?.toFixed(2)},${location.longitude?.toFixed(2)}`;
  return "none";
}
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export async function refreshTravelData(location: LocationSource) {
  if (location.activeSource === "none") return;
  const body =
    location.activeSource === "manual"
      ? { address: location.savedManualAddress, categories: ["hotel", "restaurant", "places"], languageCode: getActiveLang() }
      : { latitude: location.latitude, longitude: location.longitude, categories: ["hotel", "restaurant", "places"], languageCode: getActiveLang() };
  const { data, error } = await supabase.functions.invoke("discover", { body });
  if (error || !data?.ok) return { ok: false as const, reason: data?.reason ?? "provider-error" };
  memoryCache = { groups: data.groups, at: Date.now(), capReached: !!data.capReached, capReason: data.capReason };
  notify();
  return { ok: true as const, capReached: !!data.capReached, capReason: data.capReason };
}

/** Tatil planı oluşturulduğunda çağrılır — Oteller/Restoranlar/Gezilecek
 *  Yerler artık varış noktasına göre yenilenir (elle adres/GPS'ten bağımsız). */
export async function refreshTravelDataForAddress(address: string) {
  if (!address.trim()) return;
  const { data, error } = await supabase.functions.invoke("discover", {
    body: { address, categories: ["hotel", "restaurant", "places"], languageCode: getActiveLang() },
  });
  if (error || !data?.ok) return { ok: false as const, reason: data?.reason ?? "provider-error" };
  memoryCache = { groups: data.groups, at: Date.now(), capReached: !!data.capReached, capReason: data.capReason };
  notify();
  return { ok: true as const, capReached: !!data.capReached, capReason: data.capReason };
}

export function useTravelData(category: keyof Groups, location: LocationSource, enabled = true) {
  const [, setTick] = useState(0);
  const [status, setStatus] = useState<CacheStatus>(memoryCache ? "ready" : "idle");

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setStatus("loading");
    const key = locationKey(location);
    fetchState = markFetchStarted(key, fetchState);
    const result = await refreshTravelData(location);
    fetchState = markFetchFinished(key, !!result?.ok, fetchState);
    setStatus(
      result?.ok
        ? result.capReached && !Object.values(memoryCache?.groups ?? {}).some((g) => g.length > 0)
          ? "cap-reached"
          : "ready"
        : result?.reason === "missing-key"
        ? "missing-key"
        : "error"
    );
  }, [enabled, location.activeSource, location.savedManualAddress, location.latitude, location.longitude]);

  useEffect(() => {
    const listener = () => setTick((v) => v + 1);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  // Konum (elle adres ya da GPS) değişince liste yeniden çekilir. Aynı anahtar için
  // birden fazla bileşen aynı anda tetiklemesin diye anahtar hemen işaretlenir.
  useEffect(() => {
    if (!enabled || location.activeSource === "none") return;
    if (shouldAutoFetch(locationKey(location), fetchState)) refresh();
  }, [enabled, location.activeSource, location.savedManualAddress, location.latitude, location.longitude, generation]);

  // Kota durumu kategori başına: restoran verisi varken boş Oteller listesi sessizce "hazır" görünmez.
  return { places: memoryCache?.groups[category] ?? [], status: statusForCategory(category, memoryCache, status), capReason: memoryCache?.capReason, refresh };
}
