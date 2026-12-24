// Google Places şartı (resmi metin: developers.google.com/maps/documentation/places/web-service/policies#text-attribution):
// "Google Maps" metni 12–16sp, Roboto/sans-serif, beyaz/#1F1F1F/#5E5E5E, 4.5:1 kontrast, tek satır, çevrilmez (translate="no").
// Renk temaya göre CSS'ten gelir (index.css .gm-attr): koyu temalarda beyaz, açık temalarda (ocean, sun) #1F1F1F.
// onDark: her temada koyu kalan yüzey (otomatik tamamlama paneli) → her zaman beyaz.
import { ATTRIBUTION_FONT_PX } from "../lib/placeCredits";

export function GoogleMapsAttribution({ onDark = false, align = "right" }: { onDark?: boolean; align?: "left" | "right" }) {
  return (
    <p
      translate="no"
      lang="en"
      data-testid="google-maps-attribution"
      className={onDark ? "gm-attr gm-attr-on-dark" : "gm-attr"}
      style={{
        margin: "8px 0 0",
        padding: 0,
        textAlign: align,
        fontFamily: "Roboto, sans-serif",
        fontSize: ATTRIBUTION_FONT_PX,
        lineHeight: `${ATTRIBUTION_FONT_PX + 4}px`,
        fontWeight: 400,
        whiteSpace: "nowrap",
      }}
    >Google Maps</p>
  );
}
