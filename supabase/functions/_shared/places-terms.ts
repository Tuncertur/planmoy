// Planmoy — Google Places kullanım şartları yardımcıları (saf; Node/Deno). 24.12 Merkez.
// Şartlar (developers.google.com/maps/documentation/places/web-service/policies): yalnız place ID süresiz saklanabilir,
// koordinat en çok 30 gün; ad, adres, yorum ve fotoğraf saklanmaz; fotoğraf gösterilirken yazar atfı zorunlu.
export type PhotoCredit = { name: string; uri: string | null };

const GOOGLE_HOST = /^(?:[a-z0-9-]+\.)*google\.com$/i;

/** Google fotoğraf nesnesinin ilk yazar atfı. Bağlantı yalnız https ve google.com alan adındaysa kalır. */
export function photoCredit(photo: unknown): PhotoCredit | null {
  const list = photo && typeof photo === "object" ? (photo as { authorAttributions?: unknown }).authorAttributions : null;
  const a = Array.isArray(list) ? list[0] : null;
  if (!a || typeof a !== "object") return null;
  const raw = (a as { displayName?: unknown }).displayName;
  const name = typeof raw === "string" ? raw.trim().slice(0, 80) : "";
  if (!name) return null;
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
  return { name, uri };
}
