import { supabase } from "./supabase";

export type NearbyPlace = {
  id: string;
  name: string;
  address: string;
  rating: number | null;
  userRatingCount: number | null;
  distanceMeters: number | null;
  mapsUrl: string | null;
  websiteUrl: string | null;
  category: string;
  photos?: string[];
  photoCredits?: { name: string; uri: string | null }[];
  photoSources?: (string | null)[];
};

export type DiscoverResult =
  | { ok: true; radiusKm: number; places: NearbyPlace[]; capReached?: boolean; capReason?: "user" | "pool" | "free"; searchNeeded?: string[]; providerError?: boolean }
  | { ok: false; reason: "missing-key" | "provider-error" | "method-not-allowed"; places: [] };

export async function getNearbyPlaces(params: {
  latitude?: number;
  longitude?: number;
  address?: string;
  category: string;
  languageCode?: string;
}, explicit = false): Promise<DiscoverResult> {
  // 22.12 (PR #56): otomatik akış ve kategori seçimi yalnız önbellek okur; ücretli arama yalnız açık istekle.
  const { data, error } = await supabase.functions.invoke("discover", { body: { ...params, cacheOnly: !explicit } });
  if (error) return { ok: false, reason: "provider-error", places: [] };
  return data as DiscoverResult;
}

/** FireVibe'da hesaplanıp hiç kullanılmayan kural — burada gerçekten uygulanıyor:
 *  Pazartesi–Perşembe 50km, Cuma–Pazar 100km. */
export function isWeekendWindow(): boolean {
  const day = new Date().getDay();
  return day === 5 || day === 6 || day === 0;
}
