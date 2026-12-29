// Planmoy — Keşfet / Discover
//
// Pazartesi–Perşembe 50km, Cuma–Pazar 100km arama yarıçapı.
// Maliyeti düşürmek için: sonuçlar konum+kategori+HAFTA bazında
// paylaşımlı önbelleğe alınır (kullanıcıya özel değil — aynı bölgede
// arayan herkes aynı önbelleği paylaşır). Fotoğraflar da kalıcı olarak
// önbelleklenir. Her kullanıcının aylık maliyet tavanı kontrol edilir.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { getEntitlement } from "../_shared/cost-cap.ts";
import { distanceInMeters } from "../_shared/geo.ts";
import { logProviderError } from "../_shared/provider-log.ts";
import { photoCredits as creditsOf, photoSourceUri, searchDenialOutcome, type PhotoCredit } from "../_shared/places-terms.ts";
import { discoverSearchCaps, freeSearchUserCap, idemKeyFor, monthKey, projectCapFromEnv, reservePaidApi, settlePaidApi } from "../_shared/paid-api.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CATEGORY_QUERIES: Record<string, string> = {
  restaurant: "restaurants",
  hotel: "hotels",
  cafe: "cafes coffee shops",
  bar: "bars pubs",
  cinema: "cinemas movie theaters",
  theater: "theaters performing arts venues",
  concert: "concert halls event venues live music",
  manicure: "manicure salons",
  pedicure: "pedicure salons",
  massage: "massage salons",
  sauna: "sauna",
  pool: "swimming pools",
  hammam: "Turkish baths hammam",
  haircut: "hair salons barbers stylists",
  places: "tourist attractions places to visit",
};

function radiusForToday(): number {
  const day = new Date().getDay();
  const isWeekend = day === 5 || day === 6 || day === 0;
  return isWeekend ? 100_000 : 50_000;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, reason: "method-not-allowed" }), { status: 405, headers: corsHeaders });
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    return new Response(JSON.stringify({ ok: false, reason: "no-auth", places: [], groups: {} }), { status: 401, headers: corsHeaders });
  }
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
  } = await userClient.auth.getUser();
  if (!user) {
    return new Response(JSON.stringify({ ok: false, reason: "invalid-session", places: [], groups: {} }), { status: 401, headers: corsHeaders });
  }

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const apiKey = Deno.env.get("GOOGLE_MAPS_API_KEY");
  if (!apiKey) {
    return new Response(JSON.stringify({ ok: false, reason: "missing-key", places: [], groups: {} }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  const body = await req.json();
  const { latitude, longitude, address, category, categories, languageCode } = body;
  // 21.12 (PR #56, Merkez iş emri): istemcinin otomatik akışı (açılış, şehir/oturum değişimi) cacheOnly
  // gönderir → yalnız paylaşımlı önbellek okunur, ücretli arama ve fotoğraf indirme yapılmaz.
  // 24.12 Merkez denetimi: ücretli arama YALNIZ istemci açıkça cacheOnly:false gönderirse (kullanıcının "Yenile"si).
  // Bayrağı göndermeyen eski istemciler artık ücretli arama yapamaz; "aramak için Yenile" görür (güncel sürümde çalışır).
  const cacheOnly = body.cacheOnly !== false;
  const radius = radiusForToday();
  // Ücretsiz plan da canlı sonuç ve fotoğraf görür (kullanıcı kararı); maliyet kontrolü:
  // paylaşımlı arama/fotoğraf önbelleği + kullanıcı-başı tavan + ücretsiz havuz (cost-cap.ts).
  // Ücretsiz planda yer başına 1 fotoğraf, ücretli planda 3.
  const { plan, period } = await getEntitlement(admin, user.id);
  // Fotoğraf (ücretli) yalnız ücretli planlarda. 10.12 Tuncer kararı: ücretsiz plan yeni bölgede SINIRLI arama yapabilir
  // (discoverSearchCaps: kullanıcı başı ≈14 arama/ay (17.12: 0,50 $), ücretsiz aramalar proje harcaması 50 $'da durur).
  const paidAllowed = plan !== "free";
  const projectCapUsd = projectCapFromEnv(Deno.env.get("PROJECT_MONTHLY_CAP_USD"));
  const searchCaps = discoverSearchCaps(plan, projectCapUsd);
  // 17.12: ücretsiz arama hakkı yalnız discover-search harcamasıyla ölçülür (eski AI maliyeti hakkı yemesin).
  if (searchCaps.userCapUsd !== undefined) {
    try {
      const periodKey = period ?? monthKey();
      const [{ data: usage }, { data: rows }] = await Promise.all([
        admin.from("user_usage_cost").select("estimated_cost_usd").eq("user_id", user.id).eq("month", periodKey).maybeSingle(),
        admin.from("paid_api_ledger").select("reserved_usd, actual_usd").eq("user_id", user.id).eq("period", periodKey)
          .eq("surface", "discover-search").neq("status", "refunded"),
      ]);
      const searchSpent = (rows ?? []).reduce((a: number, r: any) => a + Number(r.actual_usd ?? r.reserved_usd ?? 0), 0);
      searchCaps.userCapUsd = freeSearchUserCap(Number(usage?.estimated_cost_usd ?? 0), searchSpent, searchCaps.userCapUsd);
    } catch {
      // okunamazsa varsayılan (ihtiyatlı) tavan kalır
    }
  }
  // 24.12: fotoğraf artık her aramada yeniden alınır (saklanmaz); maliyet için ücretli planda yer başına 1.
  const photosPerPlace = 1;
  const hasCoords = typeof latitude === "number" && typeof longitude === "number";
  const roundedLoc = hasCoords ? `${latitude.toFixed(2)},${longitude.toFixed(2)}` : (address ?? "").trim().toLocaleLowerCase("tr");

  // 24.12 Merkez (Google şartları): fotoğraf saklanmaz. Google'dan kısa ömürlü photoUri istenir (anahtar URL'de değil,
  // başlıkta), yanıtla birlikte yazar atfı döner. Ücret $0.007/adet: rezerve → gerçekleşenle mutabakat; tavan doluysa yok.
  async function freshPhotos(placeId: string, googlePhotos: any[]): Promise<{ urls: string[]; credits: PhotoCredit[]; sources: (string | null)[] }> {
    const none = { urls: [] as string[], credits: [] as PhotoCredit[], sources: [] as (string | null)[] };
    if (!paidAllowed || !googlePhotos.length) return none;
    const photoCount = Math.min(photosPerPlace, googlePhotos.length);
    const photoReserve = 0.007 * photoCount;
    const photoRes = await reservePaidApi(admin, { period,
      userId: user.id, surface: "discover-photos", amountUsd: photoReserve, plan, countsQuery: false,
      idemKey: idemKeyFor("discover-photos", null, placeId, Date.now(), 60_000), projectCapUsd,
    });
    if (!photoRes.allowed) return none;
    let fetchedPhotos = 0;
    const out = { urls: [] as string[], credits: [] as PhotoCredit[], sources: [] as (string | null)[] };
    for (let i = 0; i < photoCount; i++) {
      try {
        const name = String(googlePhotos[i]?.name ?? "");
        if (!/^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/.test(name)) continue;
        const mediaRes = await fetch(`https://places.googleapis.com/v1/${name}/media?maxWidthPx=600&skipHttpRedirect=true`, {
          headers: { "X-Goog-Api-Key": apiKey! },
        });
        if (!mediaRes.ok) continue;
        fetchedPhotos++;
        const media = await mediaRes.json().catch(() => null);
        const uri = typeof media?.photoUri === "string" && media.photoUri.startsWith("https://") ? media.photoUri : null;
        if (!uri) continue;
        out.urls.push(uri);
        out.sources.push(photoSourceUri(googlePhotos[i])); // her fotoğrafın Google Maps kaynağı (urls ile aynı sıra)
        out.credits.push(...creditsOf(googlePhotos[i]));
      } catch {
        continue;
      }
    }
    await settlePaidApi(admin, photoRes.ledgerId, 0.007 * fetchedPhotos, fetchedPhotos > 0, photoReserve);
    return out;
  }

  let capReached = false;
  let capReason: string | undefined;
  const searchNeeded: string[] = [];
  // 22.12: canlı kayıtta 18.12'den beri her Google araması iade edilmiş (sağlayıcı hatası) ama istemci bunu
  // bilmiyordu; boş liste "hazır" görünüyordu. Artık bildirilir ve durum kodu (anahtarsız) loglanır.
  let providerError = false;

  async function fetchOne(cat: string) {
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setUTCDate(now.getUTCDate() - now.getUTCDay());
    const weekKey = weekStart.toISOString().slice(0, 10);
    const searchKey = `${cat}:${roundedLoc}:${weekKey}`; // yalnız çift ücret önleme anahtarı (önbellek değil)

    // Otomatik akış ücretli arama yapmaz; istemci "aramak için Yenile" gösterir. 24.12: Google şartları mekân içeriğinin
    // (ad, adres, telefon, puan) saklanmasına izin vermediği için paylaşımlı sonuç önbelleği kapatıldı.
    if (cacheOnly) {
      searchNeeded.push(cat);
      return [];
    }

    // Text Search (Enterprise alan maskesi) ≈ $0.035/istek: rezerve et → çağır → gerçekleşenle mutabık kal / hatada iade et.
    const SEARCH_USD = 0.035;
    const searchRes = await reservePaidApi(admin, { period,
      userId: user.id, surface: "discover-search", amountUsd: SEARCH_USD, plan, countsQuery: false,
      idemKey: idemKeyFor("discover-search", null, searchKey, Date.now(), 60_000), ...searchCaps,
    });
    if (!searchRes.allowed) {
      // Aynı arama zaten sürüyorsa çift ücret yok, limit mesajı da yok: istemci "Yenile" gösterir.
      const outcome = searchDenialOutcome(searchRes.reason, plan);
      if (outcome.kind === "search-needed") searchNeeded.push(cat);
      else if (outcome.kind === "unavailable") providerError = true;
      else { capReached = true; capReason = outcome.capReason; }
      return [];
    }

    const categoryQuery = CATEGORY_QUERIES[cat] ?? CATEGORY_QUERIES.places;
    const textQuery = hasCoords ? categoryQuery : `${categoryQuery} ${address ?? ""}`.trim();

    let response: Response;
    try {
      response = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.googleMapsUri,places.websiteUri,places.nationalPhoneNumber,places.priceLevel,places.location,places.photos",
      },
      body: JSON.stringify({
        textQuery,
        languageCode: languageCode ?? "tr",
        maxResultCount: 6,
        rankPreference: hasCoords ? "DISTANCE" : "RELEVANCE",
        ...(hasCoords ? { locationBias: { circle: { center: { latitude, longitude }, radius } } } : {}),
      }),
      });
    } catch (e) {
      await settlePaidApi(admin, searchRes.ledgerId, 0, false, SEARCH_USD); // ağ hatası: faturalanmadı → iade
      console.error("[discover] places:searchText ağ hatası", e instanceof Error ? e.name : "unknown");
      providerError = true;
      return [];
    }
    if (!response.ok) {
      await settlePaidApi(admin, searchRes.ledgerId, 0, false, SEARCH_USD); // sağlayıcı hatası: iade
      // 22.12 Merkez: ham mesaj loglanmaz; yalnız HTTP durumu, Google kanonik durumu ve ErrorInfo nedeni.
      let body: unknown = null;
      try { body = await response.json(); } catch { /* gövde yok */ }
      logProviderError("[discover] places:searchText", response.status, body);
      providerError = true;
      return [];
    }
    await settlePaidApi(admin, searchRes.ledgerId, SEARCH_USD, true, SEARCH_USD);
    const payload = await response.json();
    const rawPlaces = payload.places ?? [];
    const mapped = await Promise.all(
      rawPlaces.map(async (p: any) => {
        const placeId = p.id ?? crypto.randomUUID();
        const { urls: photos, credits: photoCredits, sources: photoSources } = await freshPhotos(placeId, Array.isArray(p.photos) ? p.photos : []);
        return {
          id: placeId,
          name: p.displayName?.text ?? "Unnamed place",
          address: p.formattedAddress ?? "",
          phone: p.nationalPhoneNumber ?? null,
          priceLevel: typeof p.priceLevel === "string" ? p.priceLevel : null,
          rating: typeof p.rating === "number" ? p.rating : null,
          userRatingCount: typeof p.userRatingCount === "number" ? p.userRatingCount : null,
          lat: typeof p.location?.latitude === "number" ? p.location.latitude : null,
          lng: typeof p.location?.longitude === "number" ? p.location.longitude : null,
          distanceMeters:
            hasCoords && p.location?.latitude !== undefined && p.location?.longitude !== undefined
              ? distanceInMeters(latitude, longitude, p.location.latitude, p.location.longitude)
              : null,
          mapsUrl: p.googleMapsUri ?? null,
          websiteUrl: p.websiteUri ?? null,
          photos,
          photoCredits,
          photoSources,
          category: cat,
        };
      })
    );
    const sorted = mapped.sort((a: any, b: any) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity));
    return sorted;
  }

  if (Array.isArray(categories) && categories.length) {
    const groups: Record<string, unknown> = {};
    for (const cat of categories) {
      groups[cat] = await fetchOne(cat);
    }
    return new Response(JSON.stringify({ ok: true, radiusKm: radius / 1000, groups, capReached, capReason, searchNeeded, providerError }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  const places = await fetchOne(category ?? "places");
  return new Response(JSON.stringify({ ok: true, radiusKm: radius / 1000, places, capReached, capReason, searchNeeded, providerError }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
});
