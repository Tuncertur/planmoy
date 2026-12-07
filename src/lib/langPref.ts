// Dil tercihi (iPhone düzeltmesi, Y-G6): uygulama her açılışta Türkçe'ye dönüyordu.
// Öncelik: kullanıcının daha önce seçtiği dil → cihaz dili (ör. iPhone'da Русский) → tr.
// Saf fonksiyon: tarayıcı/depolama erişimi yok, birim testle denetlenir.
export const LANG_PREF_KEY = "planmoy-lang";

export function pickInitialLang<L extends string>(supported: readonly L[], saved: string | null, deviceLangs: readonly string[]): L {
  const fallback = (supported.includes("tr" as L) ? "tr" : supported[0]) as L;
  if (saved && supported.includes(saved as L)) return saved as L;
  for (const raw of deviceLangs) {
    const base = String(raw || "").toLowerCase().split(/[-_]/)[0];
    if (base && supported.includes(base as L)) return base as L;
  }
  return fallback;
}
