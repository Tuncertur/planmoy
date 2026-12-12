import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, LocateFixed, MapPin } from "lucide-react";
import { useLocationSource } from "../lib/useLocationSource";
import { getActiveLang, tt, ttf } from "../lib/i18n";
import { cityFromTimeZone, deviceTimeZone, nearestCity } from "../lib/approxCity";
import { DistrictSearch } from "./DistrictSearch";

// Tuncer isteği (07.12): telefonda sağ üstte (eski tema düğmesinin yerinde) konum kutusu.
// GPS varsa şehir adı, elle seçildiyse o yer, hiçbiri yoksa saat diliminden tahmini şehir
// yazar; dokununca şehir/bölge yazılıp değiştirilebilir. body'ye portal: `.overview-blue > *`
// kuralı position:fixed'i bozmasın. Yalnız ≤900px'te görünür (CSS).
export function LocationChip({ userId }: { userId: string }) {
  const location = useLocationSource(userId);
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const lang = getActiveLang();
  const estimate = cityFromTimeZone(deviceTimeZone(), lang);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || btnRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    const panel = panelRef.current;
    const viewport = window.visualViewport;
    if (!open || !panel || !viewport) return;
    const fit = () => {
      const top = panel.getBoundingClientRect().top;
      panel.style.maxHeight = `${Math.max(0, viewport.height + viewport.offsetTop - top - 12)}px`;
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
      panel.style.removeProperty("max-height");
    };
  }, [open]);

  let label: string;
  let approx = false;
  if (location.activeSource === "manual") {
    label = location.savedManualAddress.split(",")[0]?.trim() || location.savedManualAddress;
  } else if (location.activeSource === "gps" && location.latitude !== null && location.longitude !== null) {
    label = nearestCity(location.latitude, location.longitude, lang) ?? tt({ tr: "GPS konumu", en: "GPS location" });
  } else if (location.gpsStatus === "locating") {
    label = tt({ tr: "Alınıyor…", en: "Locating…" });
  } else if (estimate) {
    label = estimate;
    approx = true;
  } else {
    label = tt({ tr: "Şehir seç", en: "Choose city" });
  }

  async function applyEstimate() {
    if (!estimate) return;
    location.setManualAddress(estimate);
    await location.saveManualAddress();
    setOpen(false);
  }

  return createPortal(
    <>
      <button
        ref={btnRef}
        className="location-chip"
        aria-expanded={open}
        aria-label={ttf({ tr: "Konum: {x}. Değiştir", en: "Location: {x}. Change" }, { x: approx ? `${label} (${tt({ tr: "tahmini", en: "estimated" })})` : label })}
        onClick={() => setOpen((v) => !v)}
      >
        {location.activeSource === "gps" ? <LocateFixed size={15} aria-hidden /> : <MapPin size={15} aria-hidden />}
        <span className="location-chip-text">{approx ? `≈ ${label}` : label}</span>
        <ChevronDown size={14} aria-hidden />
      </button>
      {open && (
        <div ref={panelRef} className="location-chip-panel" role="dialog" aria-label={tt({ tr: "Konumunu ayarla", en: "Set your location" })}>
          <b>{tt({ tr: "Konumunu ayarla", en: "Set your location" })}</b>
          <small>
            {approx
              ? ttf({ tr: "Konum bulunamadı; cihaz saatine göre tahmin: {x}.", en: "Location not found; estimate from device time zone: {x}." }, { x: label })
              : tt({ tr: "Tüm sayfalar buradan beslenir", en: "All pages use this" })}
          </small>
          <DistrictSearch userId={userId} wide onDone={() => setOpen(false)} />
          {location.activeSource !== "gps" && (
            <button
              className="location-chip-action"
              onClick={() => {
                if (location.activeSource === "manual") void location.clearManualAddress();
                location.useGps();
                setOpen(false);
              }}
            >
              <LocateFixed size={16} aria-hidden /> {tt({ tr: "GPS konumumu kullan", en: "Use my GPS location" })}
            </button>
          )}
          {location.activeSource === "none" && estimate && (
            <button className="location-chip-action" onClick={() => void applyEstimate()}>
              <MapPin size={16} aria-hidden /> {ttf({ tr: "Tahmini konumu kullan: {x}", en: "Use estimated location: {x}" }, { x: estimate })}
            </button>
          )}
        </div>
      )}
    </>,
    document.body
  );
}
