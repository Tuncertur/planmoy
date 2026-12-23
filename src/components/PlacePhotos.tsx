import { tt } from "../lib/i18n";
// Mekan fotoğrafları: Google'ın kısa ömürlü bağlantıları (saklanmaz). 24.12 Google şartı: yazar atfı her fotoğrafta görünür.
export type PhotoCredit = { name: string; uri: string | null };
export function PlacePhotos({ photos, credits, alt }: { photos?: string[]; credits?: (PhotoCredit | null)[]; alt: string }) {
  if (!photos || photos.length === 0) return null;
  const shown = photos.slice(0, 3);
  const names = shown.map((_, i) => credits?.[i]).filter((c): c is PhotoCredit => !!c);
  return (
    <div className="-mx-4 -mt-4 mb-3 overflow-hidden rounded-t-2xl">
      <div className="flex gap-1" data-testid="place-photos">
        {shown.map((url, i) => (
          <img key={url} src={url} alt={i === 0 ? alt : ""} loading="lazy" referrerPolicy="no-referrer" className="h-32 min-w-0 flex-1 object-cover" />
        ))}
      </div>
      {names.length > 0 && (
        <p className="px-4 pt-1 text-[10px] text-[var(--color-mist-500)]" data-testid="photo-credit">
          {tt({ tr: "Fotoğraf", en: "Photo" })}:{" "}
          {names.map((c, i) => (
            <span key={`${c.name}-${i}`}>
              {i > 0 && ", "}
              {c.uri ? <a href={c.uri} target="_blank" rel="noreferrer" className="hover:underline">{c.name}</a> : c.name}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
