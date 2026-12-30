// Planmoy — Google Places kullanım şartları yardımcıları (saf; Node/Deno). 24.12 Merkez.
// Şartlar (developers.google.com/maps/documentation/places/web-service/policies): yalnız place ID süresiz saklanabilir,
// koordinat en çok 30 gün; ad, adres, yorum ve fotoğraf saklanmaz; fotoğraf gösterilirken yazar atfı zorunlu.
export type PhotoCredit = { name: string; uri: string | null };

const GOOGLE_HOST = /^(?:[a-z0-9-]+\.)*google\.com$/i;

/** Google fotoğraf nesnesinin TÜM yazar atıfları (kısaltılmaz). Bağlantı yalnız https ve google.com alan adındaysa kalır. */
export function photoCredits(photo: unknown): PhotoCredit[] {
  const list = photo && typeof photo === "object" ? (photo as { authorAttributions?: unknown }).authorAttributions : null;
  if (!Array.isArray(list)) return [];
  const out: PhotoCredit[] = [];
  for (const a of list) {
    if (!a || typeof a !== "object") continue;
    const raw = (a as { displayName?: unknown }).displayName;
    const name = typeof raw === "string" ? raw.trim() : "";
    if (!name) continue;
    const u = (a as { uri?: unknown }).uri;
    let uri: string | null = null;
    if (typeof u === "string") {
      try {
        const url = new URL(u.startsWith("//") ? `https:${u}` : u);
        if (url.protocol === "https:" && GOOGLE_HOST.test(url.hostname)) uri = url.toString();
      } catch {
        uri = null;
      }
    }
    out.push({ name, uri });
  }
  return out;
}

/** 29.12 Merkez: fotoğrafın Google Maps kaynak bağlantısı (Photo.googleMapsUri). Yalnız https + google.com kalır, yoksa null. */
export function photoSourceUri(photo: unknown): string | null {
  const u = photo && typeof photo === "object" ? (photo as { googleMapsUri?: unknown }).googleMapsUri : null;
  if (typeof u !== "string") return null;
  try {
    const url = new URL(u.startsWith("//") ? `https:${u}` : u);
    return url.protocol === "https:" && GOOGLE_HOST.test(url.hostname) ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Ücretli arama rezervasyonu reddedildiğinde istemciye ne söyleneceği. Aynı istek zaten sürüyorsa limit değil, "Yenile". */
/** Maliyet denetimi okunamadıysa ya da istek geçersizse limit değil, "liste getirilemedi" denir (çağrı yine yapılmaz). */
const CAP_REASONS = new Set(["project-cap-reached", "monthly-cost-cap-reached", "monthly-query-limit-reached", "plan-has-no-paid-api"]);
export function searchDenialOutcome(reason: string, plan: string):
  | { kind: "search-needed" }
  | { kind: "unavailable" }
  | { kind: "cap"; capReason: "pool" | "free" | "user" } {
  if (reason === "duplicate-request") return { kind: "search-needed" };
  if (!CAP_REASONS.has(reason)) return { kind: "unavailable" };
  return { kind: "cap", capReason: reason === "project-cap-reached" ? "pool" : plan === "free" ? "free" : "user" };
}
