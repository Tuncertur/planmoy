import { useEffect, useRef, useState } from "react";
import { MapPinned } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useLocationSource } from "../lib/useLocationSource";
import { localCitySuggestions } from "../lib/approxCity";
import { getActiveLang, tt, ttf } from "../lib/i18n";
import { GoogleMapsAttribution } from "./GoogleMapsAttribution";
import { showAutocompleteAttribution } from "../lib/placeCredits";

export function DistrictSearch({ userId, wide = false, onDone }: { userId: string; wide?: boolean; onDone?: () => void }) {
  const location = useLocationSource(userId);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ text: string }[]>([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  // iPhone düzeltmesi (Y-G6, 07.12): "Москва" yazınca öneri gelmezse (ücretsiz planda
  // öneri servisi kapalı, sınır doldu ya da ağ hatası) hiçbir şey olmuyordu. Artık durum
  // söylenir ve yazılan şehir tek dokunuşla seçilebilir.
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "limit" | "error">("idle");
  // Tuncer isteği (07.12): kutu o anki konumu göstersin ama değiştirilebilsin.
  // editing=false iken kutuda geçerli konum yazar; dokununca düzenlenir. Öneri araması
  // yalnız kullanıcı metni değiştirince (dirty) başlar, odaklanınca boşuna istek gitmez.
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const current =
    location.activeSource === "manual"
      ? location.savedManualAddress
      : location.activeSource === "gps"
      ? tt({ tr: "Mevcut konum (GPS)", en: "Current location (GPS)" })
      : "";

  const lang = getActiveLang();
  const local = dirty ? localCitySuggestions(query, lang) : [];
  const localMatch = local.length > 0;

  useEffect(() => {
    if (!dirty || query.trim().length < 3) {
      setResults([]);
      setStatus("idle");
      return;
    }
    if (localMatch) {
      setResults([]);
      setStatus("done");
      return;
    }
    let cancelled = false;
    // Denetçi bulgusu (#49): yeni yanıt beklenirken önceki sorgunun önerileri seçilebilir kalmasın.
    setResults([]);
    setStatus("loading");
    const timer = setTimeout(() => {
      supabase.functions
        .invoke("places-autocomplete", { body: { input: query.trim(), languageCode: lang } })
        .then(({ data }) => {
          if (cancelled) return;
          if (data?.ok) {
            // Denetçi #49: biçimi bozuk öğe (text yok/metin değil) ekranı çökertmesin.
            const list = Array.isArray(data.suggestions) ? data.suggestions : [];
            setResults(list.filter((x: unknown): x is { text: string } => !!x && typeof (x as { text?: unknown }).text === "string" && (x as { text: string }).text.trim() !== ""));
            setStatus(data.capReached ? "limit" : "done");
          } else {
            setResults([]);
            setStatus(data?.reason === "rate-limited" ? "limit" : "error");
          }
        })
        .catch(() => {
          if (!cancelled) {
            setResults([]);
            setStatus("error");
          }
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, dirty, lang, localMatch]);

  async function choose(text: string) {
    location.setManualAddress(text);
    await location.saveManualAddress();
    setQuery("");
    setResults([]);
    setStatus("idle");
    setOpen(false);
    setEditing(false);
    setDirty(false);
    onDone?.();
  }

  async function switchToGps() {
    await location.clearManualAddress();
    location.useGps();
    setQuery("");
    setOpen(false);
    setEditing(false);
    setDirty(false);
    onDone?.();
  }

  const typed = query.trim();
  const showSearch = dirty && typed.length >= 3 && status !== "idle";
  const visibleResults = localMatch ? local.map((text) => ({ text })) : results;
  const showGpsOption = !wide && location.activeSource === "manual";
  const showPanel = open && editing && (showSearch || showGpsOption);

  return (
    <div ref={wrapRef} className="district-search" style={{ position: "relative", flex: 1, maxWidth: wide ? "none" : 200, minWidth: 110 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, height: wide ? 44 : 38, padding: "0 12px", borderRadius: 10, border: "1px solid var(--space-line, rgba(255,255,255,0.15))", background: "var(--space-panel, rgba(255,255,255,0.06))" }}>
        <MapPinned size={14} style={{ opacity: 0.6, flexShrink: 0 }} />
        <input
          className={wide ? "district-search-mobile-input" : undefined}
          value={editing ? query : current}
          aria-label={tt({ tr: "Konum", en: "Location" })}
          onChange={(e) => {
            setQuery(e.target.value);
            setDirty(true);
            setOpen(true);
          }}
          onFocus={(e) => {
            if (!editing) {
              setEditing(true);
              setDirty(false);
              setQuery(location.activeSource === "manual" ? location.savedManualAddress : "");
              const el = e.currentTarget;
              setTimeout(() => el.select(), 0);
            }
            setOpen(true);
          }}
          onBlur={(e) => {
            // Klavyeyle (Tab) öneri düğmesine geçerken panel kapanmasın (denetçi #49).
            if (wrapRef.current?.contains(e.relatedTarget as Node | null)) return;
            setTimeout(() => {
              setOpen(false);
              setEditing(false);
              setDirty(false);
              setQuery("");
            }, 150);
          }}
          onKeyDown={(e) => { if (e.key === "Enter" && dirty && query.trim().length >= 3) { e.preventDefault();
            if (local.length === 1) void choose(local[0]);
            else if (!localMatch && status !== "loading") void choose(query.trim()); } }}
          enterKeyHint="done"
          autoComplete="off"
          placeholder={tt({ tr: "Şehir/bölge yaz…", en: "Type a city…" })}
          style={{ flex: 1, minWidth: 0, background: "transparent", border: 0, outline: "none", color: "inherit", fontSize: wide ? 16 : 12, fontWeight: 600 }}
        />
      </div>
      {showPanel && (
        <div style={{ position: wide ? "static" : "absolute", marginTop: wide ? 8 : 0, top: 44, right: 0, width: wide ? "100%" : "min(320px, calc(100vw - 32px))", background: "#0f1c38", color: "#eef4ff", border: "1px solid #2c4166", borderRadius: 12, boxShadow: "0 20px 50px rgba(0,0,0,0.3)", overflow: "hidden", zIndex: 100 }}>
          {showGpsOption && (
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void switchToGps()}
              style={{ display: "block", width: "100%", minHeight: 44, padding: "10px 14px", border: 0, borderBottom: showSearch ? "1px solid var(--space-line, #223454)" : 0, background: "transparent", color: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer", textAlign: "left" }}
            >
              {tt({ tr: "📍 Mevcut konumumu kullan (GPS)", en: "📍 Use my current location (GPS)" })}
            </button>
          )}
          {showSearch && visibleResults.map((r, i) => (
            <button
              key={i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(r.text)}
              style={{ display: "block", width: "100%", minHeight: 44, padding: "10px 14px", border: 0, background: "transparent", color: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer", textAlign: "left" }}
            >
              {r.text}
            </button>
          ))}
          {showSearch && !localMatch && status !== "loading" && !results.some((r) => r.text.trim().toLocaleLowerCase() === typed.toLocaleLowerCase()) && (
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(typed)}
              style={{ display: "block", width: "100%", minHeight: 44, padding: "10px 14px", border: 0, borderTop: results.length ? "1px solid var(--space-line, #223454)" : 0, background: "transparent", color: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer", textAlign: "left" }}
            >
              {ttf({ tr: "“{x}” konumunu kullan", en: "Use “{x}” as location" }, { x: typed })}
            </button>
          )}
          {showSearch && showAutocompleteAttribution(localMatch, results.length) && (
            <div style={{ padding: "0 14px 8px" }}>
              <GoogleMapsAttribution onDark />
            </div>
          )}
          {showSearch && !localMatch && status !== "done" && (
            <p style={{ margin: 0, padding: "6px 14px 10px", fontSize: 12, opacity: 0.75 }}>
              {status === "loading"
                ? tt({ tr: "Öneriler aranıyor…", en: "Looking for suggestions…" })
                : status === "limit"
                ? tt({ tr: "Şehir önerileri şu an kullanılamıyor; yazdığın şehri yukarıdan seçebilirsin.", en: "City suggestions aren't available right now; you can pick the city you typed above." })
                : tt({ tr: "Öneriler getirilemedi; yazdığın şehri yukarıdan seçebilirsin.", en: "Suggestions couldn't be loaded; you can pick the city you typed above." })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
