import { useEffect, useState } from "react";
import { tt, type Dict } from "../lib/i18n";
import { Check, Palette } from "lucide-react";
import { safeGet, safeSet } from "../lib/safeStorage";
import { useDismissDetails } from "../lib/useDismissDetails";

export type Theme = "glass" | "violet" | "orbit" | "ocean" | "mono" | "sun" | "aurora";
const themes: { id: Theme; label: string; note: Dict; swatches: string[] }[] = [
  { id: "glass", label: "Glass", note: { tr: "Şeffaf, buzlu cam (varsayılan)", en: "Transparent frosted glass (default)" }, swatches: ["#16205a", "#8fe3ff", "#9a8cff"] },
  { id: "ocean", label: "Ocean Clean", note: { tr: "Mavi ve beyaz", en: "Blue and white" }, swatches: ["#f5faff", "#1769c2", "#61c6dc"] },
  { id: "orbit", label: "Solar Orbit", note: { tr: "Derin uzay ve cyan", en: "Deep space and cyan" }, swatches: ["#081126", "#46c7e8", "#9185ff"] },
  { id: "mono", label: "Mono Focus", note: { tr: "Siyah ve beyaz", en: "Black and white" }, swatches: ["#090909", "#ffffff", "#a4a4a4"] },
  { id: "sun", label: "Sun Signal", note: { tr: "Sarı, lacivert ve beyaz", en: "Yellow, navy and white" }, swatches: ["#fffbee", "#102a56", "#f2bd27"] },
  { id: "aurora", label: "Aurora Calm", note: { tr: "Mor, mint ve gece", en: "Purple, mint and night" }, swatches: ["#10122b", "#9d8cff", "#5ee0bd"] },
  { id: "violet", label: "Violet", note: { tr: "Mavi-mor gradyan", en: "Blue-purple gradient" }, swatches: ["#2a6fa8", "#5b4fc4", "#5eead4"] },
];

// inline: telefonda menünün (sidebar) içinde gösterilir; sağ üstteki sabit tema
// düğmesinin yeri konum kutusuna verildi (Tuncer, 07.12).
export function ThemeSwitcher({ inline = false }: { inline?: boolean }) {
  const [theme, setTheme] = useState<Theme>("glass");
  const menuRef = useDismissDetails();

  useEffect(() => {
    const saved = safeGet("planmoy-theme-v2") as Theme | null;
    const next = themes.some((item) => item.id === saved) ? saved! : "glass";
    setTheme(next);
    document.documentElement.dataset["theme"] = next;
  }, []);

  function choose(next: Theme) {
    setTheme(next);
    document.documentElement.dataset["theme"] = next;
    safeSet("planmoy-theme-v2", next);
    if (menuRef.current) menuRef.current.open = false;
  }

  const current = themes.find((item) => item.id === theme) ?? themes[0]!;

  return (
    <details className={inline ? "theme-switcher theme-inline" : "theme-switcher"} ref={menuRef}>
      <summary className="theme-trigger">
        <Palette size={16} />
        <span>Tema</span>
        <i style={{ background: current.swatches[1] }} />
      </summary>
      <div className="theme-menu" role="dialog" aria-label={tt({ tr: "Görünüm temaları", en: "Appearance themes" })}>
        <div className="theme-menu-head">
          <div>
            <b>{tt({ tr: "Görünümünü seç", en: "Choose your look" })}</b>
            <small>{tt({ tr: "Her sayfada kaydedilir", en: "Saved on every page" })}</small>
          </div>
        </div>
        <div className="theme-options">
          {themes.map((item) => (
            <button key={item.id} className={theme === item.id ? "selected" : ""} onClick={() => choose(item.id)}>
              <span className="theme-swatches">
                {item.swatches.map((color) => (
                  <i key={color} style={{ background: color }} />
                ))}
              </span>
              <span className="theme-copy">
                <b>{item.label}</b>
                <small>{tt(item.note)}</small>
              </span>
              {theme === item.id && <Check size={15} />}
            </button>
          ))}
        </div>
      </div>
    </details>
  );
}
