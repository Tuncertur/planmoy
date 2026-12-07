import { useEffect, useRef, useState } from "react";
import { MapPinned } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useLocationSource } from "../lib/useLocationSource";
import { getActiveLang, tt, ttf } from "../lib/i18n";

export function DistrictSearch({ userId }: { userId: string }) {
  const location = useLocationSource(userId);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ text: string }[]>([]);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  // iPhone düzeltmesi (Y-G6, 07.12): "Москва" yazınca öneri gelmezse (ücretsiz planda
  // öneri servisi kapalı, sınır doldu ya da ağ hatası) hiçbir şey olmuyordu. Artık durum
  // söylenir ve yazılan şehir tek dokunuşla seçilebilir.
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "limit" | "error">("idle");

  useEffect(() => {
    if (query.trim().length < 3) {
      setResults([]);
      setStatus("idle");
      return;
    }
    let cancelled = false;
    // Denetçi bulgusu (#49): yeni yanıt beklenirken önceki sorgunun önerileri seçilebilir kalmasın.
    setResults([]);
    setStatus("loading");
    const timer = setTimeout(() => {
      supabase.functions
        .invoke("places-autocomplete", { body: { input: query.trim(), languageCode: getActiveLang() } })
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
  }, [query]);

  async function choose(text: string) {
    location.setManualAddress(text);
    await location.saveManualAddress();
    setQuery("");
    setResults([]);
    setStatus("idle");
    setOpen(false);
  }

  const typed = query.trim();
  const showPanel = open && typed.length >= 3 && status !== "idle";

  return (
    <div ref={wrapRef} style={{ position: "relative", flex: 1, maxWidth: 200, minWidth: 110 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, height: 38, padding: "0 12px", borderRadius: 10, border: "1px solid var(--space-line, rgba(255,255,255,0.15))", background: "var(--space-panel, rgba(255,255,255,0.06))" }}>
        <MapPinned size={14} style={{ opacity: 0.6, flexShrink: 0 }} />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={(e) => {
            // Klavyeyle (Tab) öneri düğmesine geçerken panel kapanmasın (denetçi #49).
            if (wrapRef.current?.contains(e.relatedTarget as Node | null)) return;
            setTimeout(() => setOpen(false), 150);
          }}
          onKeyDown={(e) => { if (e.key === "Enter" && query.trim().length >= 3) { e.preventDefault(); void choose(query.trim()); } }}
          enterKeyHint="done"
          autoComplete="off"
          placeholder={tt({ tr: "Şehir/bölge yaz…", en: "Type a city…" })}
          style={{ flex: 1, minWidth: 0, background: "transparent", border: 0, outline: "none", color: "inherit", fontSize: 12, fontWeight: 600 }}
        />
      </div>
      {showPanel && (
        <div style={{ position: "absolute", top: 44, right: 0, width: "min(320px, calc(100vw - 32px))", background: "#0f1c38", color: "#eef4ff", border: "1px solid #2c4166", borderRadius: 12, boxShadow: "0 20px 50px rgba(0,0,0,0.3)", overflow: "hidden", zIndex: 100 }}>
          {results.map((r, i) => (
            <button
              key={i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(r.text)}
              style={{ display: "block", width: "100%", minHeight: 44, padding: "10px 14px", border: 0, background: "transparent", color: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer", textAlign: "left" }}
            >
              {r.text}
            </button>
          ))}
          {!results.some((r) => r.text.trim().toLocaleLowerCase() === typed.toLocaleLowerCase()) && (
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(typed)}
              style={{ display: "block", width: "100%", minHeight: 44, padding: "10px 14px", border: 0, borderTop: results.length ? "1px solid var(--space-line, #223454)" : 0, background: "transparent", color: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer", textAlign: "left" }}
            >
              {ttf({ tr: "“{x}” konumunu kullan", en: "Use “{x}” as location" }, { x: typed })}
            </button>
          )}
          {status !== "done" && (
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
