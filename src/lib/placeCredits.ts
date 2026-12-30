// Planmoy — Google Places atıf kuralları (saf). 24.12 Google şartı: fotoğraf yazarı ve "Google Maps" atfı görünür.
export type PhotoCredit = { name: string; uri: string | null };

const GOOGLE_HOST = /^(?:[a-z0-9-]+\.)*google\.com$/i;

/** Gösterilecek yazar atıfları: boş adlar düşer, kısaltılmaz; bağlantı yalnız https + google.com ise kalır. */
export function visibleCredits(credits: readonly (PhotoCredit | null | undefined)[] | undefined): PhotoCredit[] {
  const out: PhotoCredit[] = [];
  for (const c of credits ?? []) {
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

/** 29.12: fotoğrafın Google Maps kaynak bağlantısı; yalnız https + google.com, aksi hâlde null. */
export function photoSource(uri: unknown): string | null {
  if (typeof uri !== "string") return null;
  try {
    const u = new URL(uri);
    return u.protocol === "https:" && GOOGLE_HOST.test(u.hostname) ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Places verisi gösterilen listede atıf, en az bir sonuç varken gösterilir. */
export function showGoogleMapsAttribution(count: number): boolean {
  return count > 0;
}

/** Google metin atfı biçimi (resmi şart 12–16sp; en okunur uç 16). */
export const ATTRIBUTION_FONT_PX = 16;
/** Açık zeminli temalar: atıf #1F1F1F; diğerleri beyaz (index.css .gm-attr ile aynı liste). */
export const LIGHT_THEMES = ["ocean", "sun", "violet"] as const;
export function attributionColor(theme: string): string {
  return (LIGHT_THEMES as readonly string[]).includes(theme) ? "#1F1F1F" : "#FFFFFF";
}

/** WCAG göreli parlaklık kontrastı (#rrggbb). */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = hex.replace("#", "");
    const ch = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** Otomatik tamamlama paneli: Google'dan gelen öneri görünüyorsa atıf zorunlu; yerel şehir listesinde gerekmez. */
export function showAutocompleteAttribution(localMatch: boolean, googleResultCount: number): boolean {
  return !localMatch && googleResultCount > 0;
}
