// Oteller/Restoranlar/Gezilecek Yerler yükleme katmanı (React'ten bağımsız, taklit servisle test edilir).
// 21.12 Merkez iş emri (PR #56): otomatik akış (ekran açılışı, şehir/oturum değişimi, tatil planı)
// yalnız sunucudaki önbelleği okur (cacheOnly) → ücretli dış arama yok. Ücretli arama yalnız
// kullanıcının açık "Yenile" isteğiyle ve sunucu kotası içinde. Eski şehrin/oturumun geç gelen
// sonucu yeni veriyi ezmez.
import { initialFetchState, markFetchFinished, markFetchStarted, shouldAutoFetch, statusForCategory, type TravelCacheStatus } from "./travelDataState.ts";

export type TravelGroups = Record<string, unknown[]>;
export type TravelCache = { groups: TravelGroups; at: number; capReached?: boolean; capReason?: "user" | "pool" | "free"; searchNeeded?: string[]; providerError?: boolean };
export type TravelResult = { ok: true; capReached: boolean; capReason?: string } | { ok: false; reason: string; stale?: boolean };
type Invoke = (body: Record<string, unknown>) => Promise<{ data: any; error: unknown }>;

export function createTravelStore<L>(deps: { invoke: Invoke; bodyFor: (location: L) => Record<string, unknown>; keyFor: (location: L) => string; addressBodyFor?: (address: string) => Record<string, unknown> }) {
  let cache: TravelCache | null = null;
  let fetchState = initialFetchState();
  let generation = 0;
  let seq = 0;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((fn) => fn());

  async function request(body: Record<string, unknown>, explicit: boolean, key: string | null): Promise<TravelResult> {
    const myGen = generation;
    const mySeq = ++seq;
    if (key) fetchState = markFetchStarted(key, fetchState);
    const { data, error } = await deps.invoke({ ...body, cacheOnly: !explicit });
    // Bu arada oturum değiştiyse ya da daha yeni bir istek başladıysa sonuç düşürülür.
    if (myGen !== generation || mySeq !== seq) return { ok: false, reason: "stale", stale: true };
    const ok = !error && !!data?.ok;
    if (key) fetchState = markFetchFinished(key, ok, fetchState);
    if (!ok) return { ok: false, reason: data?.reason ?? "provider-error" };
    cache = { groups: data.groups, at: Date.now(), capReached: !!data.capReached, capReason: data.capReason, searchNeeded: Array.isArray(data.searchNeeded) ? data.searchNeeded : [], providerError: !!data.providerError };
    notify();
    return { ok: true, capReached: !!data.capReached, capReason: data.capReason };
  }

  return {
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    getCache: () => cache,
    getGeneration: () => generation,
    /** Ekran açılışı / konum değişimi: yalnız önbellek, aynı şehir için tekrar yok. */
    async autoLoad(location: L): Promise<TravelResult | undefined> {
      const key = deps.keyFor(location);
      if (!shouldAutoFetch(key, fetchState)) return undefined;
      return request(deps.bodyFor(location), false, key);
    },
    /** Bu konum için otomatik yükleme yapılacak mı (ücretsiz, yalnız önbellek)? */
    wouldAutoLoad: (location: L) => shouldAutoFetch(deps.keyFor(location), fetchState),
    /** Bu konum için son istek başarısız mı (açık Yenile bekleniyor)? */
    failedFor: (location: L) => fetchState.failedKey === deps.keyFor(location),
    /** explicit=true yalnız kullanıcının açık isteği (Yenile) için. */
    refresh(location: L, explicit: boolean): Promise<TravelResult> {
      return request(deps.bodyFor(location), explicit, deps.keyFor(location));
    },
    /** Tatil planı oluşturulunca varış noktası: otomatik akış → yalnız önbellek. */
    loadForAddress(address: string): Promise<TravelResult> | undefined {
      if (!address.trim()) return undefined;
      return request(deps.addressBodyFor ? deps.addressBodyFor(address) : { address, categories: ["hotel", "restaurant", "places"] }, false, null);
    },
    reset() {
      cache = null;
      fetchState = initialFetchState();
      generation++;
      notify();
    },
    statusFor(category: string, localStatus: TravelCacheStatus): TravelCacheStatus {
      return statusForCategory(category, cache, localStatus);
    },
  };
}
