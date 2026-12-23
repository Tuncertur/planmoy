// 24.12 Google Places şartı: Places verisi gösterilen listede "Google Maps" atfı görünür kalır (marka adı çevrilmez).
export function GoogleMapsAttribution() {
  return <p className="mt-2 text-right text-[10px] text-[var(--color-mist-500)]" data-testid="google-maps-attribution">Google Maps</p>;
}
