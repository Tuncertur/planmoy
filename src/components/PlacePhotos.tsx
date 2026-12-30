import { tt } from "../lib/i18n";
import { photoSource, visibleCredits, type PhotoCredit } from "../lib/placeCredits";
// Mekan fotoğrafları: Google'ın kısa ömürlü bağlantıları (saklanmaz). 24.12 Google şartı: yazar atfı her fotoğrafta görünür.
// 29.12 Merkez: fotoğrafın Google Maps kaynak bağlantısı (googleMapsUri) fotoğrafta ve atıf satırında ("Google Maps") verilir.
export function PlacePhotos({ photos, credits, sources, alt }: { photos?: string[]; credits?: PhotoCredit[]; sources?: (string | null)[]; alt: string }) {
  if (!photos || photos.length === 0) return null;
  const shown = photos.slice(0, 3);
  const names = visibleCredits(credits);
  const links = shown.map((_, i) => photoSource(sources?.[i]));
  const firstSource = links.find((l): l is string => l !== null) ?? null;
  return (
    <div className="-mx-4 -mt-4 mb-3 overflow-hidden rounded-t-2xl">
      <div className="flex gap-1" data-testid="place-photos">
        {shown.map((url, i) => {
          const img = <img src={url} alt={i === 0 ? alt : ""} loading="lazy" referrerPolicy="no-referrer" className="h-32 w-full min-w-0 flex-1 object-cover" />;
          return links[i] ? (
            <a key={url} href={links[i]!} target="_blank" rel="noreferrer" className="flex min-w-0 flex-1" data-testid="photo-source" aria-label={tt({ tr: "Fotoğraf kaynağı: Google Maps", en: "Photo source: Google Maps" })}>
              {img}
            </a>
          ) : (
            <span key={url} className="flex min-w-0 flex-1">{img}</span>
          );
        })}
      </div>
      {(names.length > 0 || firstSource) && (
        <p className="gm-credit px-4 pt-1 text-xs" data-testid="photo-credit">
          {names.length > 0 && (
            <>
              {tt({ tr: "Fotoğraf", en: "Photo" })}:{" "}
              {names.map((c, i) => (
                <span key={`${c.name}-${i}`} data-testid="photo-author">
                  {i > 0 && ", "}
                  {c.uri ? <a href={c.uri} target="_blank" rel="noreferrer" className="hover:underline">{c.name}</a> : c.name}
                </span>
              ))}
            </>
          )}
          {firstSource && (
            <>
              {names.length > 0 && " · "}
              <a href={firstSource} target="_blank" rel="noreferrer" className="hover:underline" data-testid="photo-provider" translate="no">Google Maps</a>
            </>
          )}
        </p>
      )}
    </div>
  );
}
