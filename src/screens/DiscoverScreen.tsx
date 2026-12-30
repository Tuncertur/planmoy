import { safeHttpUrl } from "../lib/safeUrl";
import { capMessage } from "../lib/capMessage";
import { useEffect, useRef, useState } from "react";
import { Crosshair, Info, MapPin, Search, Star, ExternalLink } from "lucide-react";
import { getNearbyPlaces, isWeekendWindow, type NearbyPlace } from "../lib/discover";
import { knownCityCoords } from "../lib/approxCity";
import { useLocationSource } from "../lib/useLocationSource";
import { usePlan } from "../lib/usePlan";
import { PlacePhotos } from "../components/PlacePhotos";
import { GoogleMapsAttribution } from "../components/GoogleMapsAttribution";
import { showGoogleMapsAttribution } from "../lib/placeCredits";
import { getActiveLang, tt } from "../lib/i18n";

const categories = [
  "restaurant",
  "cafe",
  "bar",
  "cinema",
  "theater",
  "concert",
  "manicure",
  "pedicure",
  "massage",
  "sauna",
  "pool",
  "hammam",
  "haircut",
  "places",
] as const;

const categoryLabel: Record<(typeof categories)[number], { tr: string; en: string }> = {
  restaurant: { tr: "Restoran", en: "Restaurants" },
  cafe: { tr: "Kafe", en: "Cafes" },
  bar: { tr: "Bar", en: "Bars" },
  cinema: { tr: "Sinema", en: "Cinema" },
  theater: { tr: "Tiyatro", en: "Theater" },
  concert: { tr: "Konser & etkinlik", en: "Concerts & events" },
  manicure: { tr: "Manikür", en: "Manicure" },
  pedicure: { tr: "Pedikür", en: "Pedicure" },
  massage: { tr: "Masaj", en: "Massage" },
  sauna: { tr: "Sauna", en: "Sauna" },
  pool: { tr: "Havuz", en: "Pools" },
  hammam: { tr: "Hamam", en: "Hammams" },
  haircut: { tr: "Saç, stilist & berber", en: "Hair, stylists & barbers" },
  places: { tr: "Gezilecek yerler", en: "Places to visit" },
};

function formatDistance(meters: number) {
  return meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1)} km`;
}

export function DiscoverScreen({ userId }: { userId: string }) {
  const location = useLocationSource(userId);
  const plan = usePlan(userId);
  const live = plan !== null;
  const [category, setCategory] = useState<(typeof categories)[number]>("restaurant");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"idle" | "locating" | "loading" | "missing-key" | "provider-error" | "cap-reached" | "search-needed" | "ready">("idle");
  const seqRef = useRef(0);
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [capReason, setCapReason] = useState<"user" | "pool" | "free" | undefined>(undefined);
  const [radiusKm, setRadiusKm] = useState(isWeekendWindow() ? 100 : 50);

  // explicit=true yalnız kullanıcının "Yenile" isteği: kota içinde ücretli arama yapılabilir.
  async function runSearch(cat: (typeof categories)[number], explicit: boolean) {
    if (location.activeSource === "none") {
      setStatus("idle");
      return;
    }
    const mySeq = ++seqRef.current;
    setStatus("loading");
    // 22.12: bilinen şehirde şehir merkezi koordinatı (dilden bağımsız tek önbellek).
    const city = location.activeSource === "manual" ? knownCityCoords(location.savedManualAddress) : null;
    const result = await getNearbyPlaces(
      city
        ? { latitude: city.lat, longitude: city.lon, category: cat, languageCode: getActiveLang() }
        : location.activeSource === "manual"
        ? { address: location.savedManualAddress, category: cat, languageCode: getActiveLang() }
        : { latitude: location.latitude!, longitude: location.longitude!, category: cat, languageCode: getActiveLang() },
      explicit
    );
    if (mySeq !== seqRef.current) return; // eski şehrin/kategorinin geç gelen sonucu yeni ekranı ezmez
    if (!result.ok) {
      setStatus(result.reason === "missing-key" ? "missing-key" : "provider-error");
      return;
    }
    setRadiusKm(result.radiusKm);
    setCapReason(result.capReason);
    setPlaces(result.places);
    setStatus(
      result.places.length === 0
        ? result.providerError
          ? "provider-error"
          : result.capReached
          ? "cap-reached"
          : result.searchNeeded?.includes(cat)
          ? "search-needed"
          : "ready"
        : "ready"
    );
  }

  // Konum (elle adres ya da GPS) değişince yeniden ara.
  useEffect(() => {
    if (live && location.activeSource !== "none") runSearch(category, false);
  }, [live, location.activeSource, location.savedManualAddress, location.latitude, location.longitude]);

  const visible = places.filter((p) => `${p.name} ${p.address}`.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr")));

  if (plan === null) return <p className="text-sm text-[var(--color-mist-500)]">{tt({ tr: "Yükleniyor…", en: "Loading…" })}</p>;

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-xl text-sm leading-relaxed text-[var(--color-mist-300)]">
        {tt({
          tr: "Konumuna göre en yakın işletmeleri ve gezilecek yerleri keşfet. Hafta sonu (Cuma–Pazar) alan genişler.",
          en: "Discover nearby businesses and places to visit. The range expands on weekends (Fri–Sun).",
        })}
      </p>

      {/* Madde (kullanıcı isteği): konum artık TEK kaynak — üst bardaki
          rozet/arama kutusu. Buradaki eski, tekrar eden elle-adres ve
          GPS kutuları kaldırıldı, karışıklığa sebep oluyordu. */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm">
          <Search size={15} className="text-[var(--color-mist-500)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tt({ tr: "Mekan veya kategori ara", en: "Search places or categories" })}
            className="w-full bg-transparent outline-none"
          />
        </label>
      </div>

      <div className="flex items-center gap-2 text-xs text-[var(--color-mist-500)]">
        <MapPin size={13} />
        {radiusKm} km {tt({ tr: "arama yarıçapı", en: "search radius" })}
        <span className="text-[var(--color-cyan-300)]">
          · {isWeekendWindow() ? tt({ tr: "Cuma–Pazar", en: "Fri–Sun" }) : tt({ tr: "Hafta içi", en: "Weekday" })}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => {
              setCategory(c);
              if (location.activeSource !== "none") runSearch(c, false);
            }}
            className={`rounded-xl px-3 py-1.5 text-sm transition-colors ${
              category === c
                ? "bg-[var(--color-cyan-400)] text-[var(--color-space-950)]"
                : "border border-white/10 bg-white/5 text-[var(--color-mist-300)] hover:bg-white/10"
            }`}
          >
            {tt(categoryLabel[c])}
          </button>
        ))}
      </div>

      {status === "missing-key" && (
        <div className="orbit-card flex items-start gap-3 p-4 text-sm">
          <Info size={18} className="mt-0.5 shrink-0 text-[var(--color-gold-400)]" />
          <p>
            {tt({
              tr: "Google Places bağlantısı henüz eklenmedi. Gerçek işletme, mesafe ve Google yıldızlarını göstermek için GOOGLE_MAPS_API_KEY eklenmeli.",
              en: "The Google Places connection isn't configured yet. Add GOOGLE_MAPS_API_KEY to show real businesses, distances, and Google ratings.",
            })}
          </p>
        </div>
      )}
      {status === "provider-error" && (
        <div className="orbit-card flex items-start gap-3 p-4 text-sm">
          <Info size={18} className="mt-0.5 shrink-0 text-[var(--color-gold-400)]" />
          <p>{tt({ tr: "Yerler şu an getirilemedi. Biraz sonra tekrar dene ya da konumunu (üst çubuk) yeniden seç.", en: "Places couldn't be loaded right now. Try again shortly or re-select your location (top bar)." })}</p>
        </div>
      )}
      {status === "cap-reached" && (
        <div className="orbit-card flex items-start gap-3 p-4 text-sm">
          <Info size={18} className="mt-0.5 shrink-0 text-[var(--color-gold-400)]" />
          <p>{capMessage(capReason)}</p>
        </div>
      )}
      {status === "search-needed" && (
        <div className="orbit-card flex items-start gap-3 p-4 text-sm">
          <Info size={18} className="mt-0.5 shrink-0 text-[var(--color-gold-400)]" />
          <p>{tt({ tr: "Bu konum için kayıtlı liste yok. Aramak için 'Yenile'ye bas; arama aylık arama hakkından düşer.", en: "There's no saved list for this location yet. Tap Refresh to search; it counts toward your monthly searches." })}</p>
          <button type="button" onClick={() => runSearch(category, true)} className="shrink-0 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs">
            {tt({ tr: "Yenile", en: "Refresh" })}
          </button>
        </div>
      )}
      {status === "idle" && (
        <div className="orbit-card flex flex-col items-center gap-3 p-8 text-center">
          <Crosshair size={24} className="text-[var(--color-mist-500)]" />
          <p className="text-sm text-[var(--color-mist-300)]">{tt({ tr: "Yakındaki önerileri görmek için konum izni verin.", en: "Allow location access to see nearby recommendations." })}</p>
        </div>
      )}
      {status === "ready" && visible.length === 0 && (
        <p className="text-sm text-[var(--color-mist-500)]">{tt({ tr: "Bu kategoride sonuç bulunamadı.", en: "No results in this category." })}</p>
      )}

      {/* 24.12: atıf listenin ÜSTÜNDE — ilk sonucu gören kullanıcı atfı da kaydırmadan görür. */}
      {showGoogleMapsAttribution(visible.length) && <GoogleMapsAttribution />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {visible.map((place) => (
          <article key={place.id} className="orbit-card overflow-hidden p-4">
            <PlacePhotos photos={place.photos} credits={place.photoCredits} sources={place.photoSources} alt={place.name} />
            <p className="text-xs text-[var(--color-cyan-300)]">{tt(categoryLabel[category])}</p>
            <h3 className="mt-1 font-medium">{place.name}</h3>
            <p className="text-sm text-[var(--color-mist-500)]">{place.address}</p>
            <div className="mt-2 flex items-center gap-3 text-xs text-[var(--color-mist-300)]">
              {place.rating !== null && (
                <span className="flex items-center gap-1">
                  <Star size={12} fill="currentColor" /> {place.rating.toFixed(1)} ({place.userRatingCount ?? 0})
                </span>
              )}
              {place.distanceMeters !== null && (
                <span className="flex items-center gap-1">
                  <MapPin size={12} /> {formatDistance(place.distanceMeters)}
                </span>
              )}
            </div>
            {safeHttpUrl(place.mapsUrl) && (
              <a
                href={safeHttpUrl(place.mapsUrl)!}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--color-cyan-300)] hover:underline"
              >
                {tt({ tr: "Google Maps'te aç", en: "Open in Google Maps" })} <ExternalLink size={12} />
              </a>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
