// Google Places şartı (resmi metin: developers.google.com/maps/documentation/places/web-service/policies#text-attribution):
// "Google Maps" metni 12–16sp, Roboto/sans-serif, beyaz/#1F1F1F/#5E5E5E, 4.5:1 kontrast, tek satır, çevrilmez (translate="no").
// Uygulama koyu temada: varsayılan beyaz. Açık zeminde tone="light" (#1F1F1F) kullanılır.
import { ATTRIBUTION_FONT_PX, attributionColor, type AttributionTone } from "../lib/placeCredits";

export function GoogleMapsAttribution({ tone = "dark", align = "right" }: { tone?: AttributionTone; align?: "left" | "right" }) {
  return (
    <p
      translate="no"
      lang="en"
      data-testid="google-maps-attribution"
      style={{
        margin: "8px 0 0",
        padding: 0,
        textAlign: align,
        fontFamily: "Roboto, sans-serif",
        fontSize: ATTRIBUTION_FONT_PX,
        lineHeight: `${ATTRIBUTION_FONT_PX + 4}px`,
        fontWeight: 400,
        color: attributionColor(tone),
        whiteSpace: "nowrap",
      }}
    >Google Maps</p>
  );
}
