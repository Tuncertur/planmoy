// Planmoy — Google Places atıf kuralları (saf). 24.12 Google şartı: fotoğraf yazarı ve "Google Maps" atfı görünür.
export type PhotoCredit = { name: string; uri: string | null };

const GOOGLE_HOST = /^(?:[a-z0-9-]+\.)*google\.com$/i;

/** Gösterilecek yazar atıfları: boş adlar düşer, en çok 5; bağlantı yalnız https + google.com ise kalır. */
export function visibleCredits(credits: readonly (PhotoCredit | null | undefined)[] | undefined): PhotoCredit[] {
  const out: PhotoCredit[] = [];
  for (const c of credits ?? []) {
    if (out.length >= 5) break;
    const name = typeof c?.name === "string" ? c.name.trim() : "";
    if (!name) continue;
    let uri: string | null = null;
    try {
      const u = c?.uri ? new URL(c.uri) : null;
      if (u && u.protocol === "https:" && GOOGLE_HOST.test(u.hostname)) uri = u.toString();
    } catch {
      uri = null;
    }
    out.push({ name, uri });
  }
  return out;
}

/** Places verisi gösterilen listede atıf, en az bir sonuç varken gösterilir. */
export function showGoogleMapsAttribution(count: number): boolean {
  return count > 0;
}
