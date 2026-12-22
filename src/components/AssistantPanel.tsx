import { useMemo, useState } from "react";
import { Check, ChevronRight, Flame, Search, Send, Sparkles, X } from "lucide-react";
import { askAi } from "../lib/ai";
import { findBlockedTerm, moderationMessage } from "../lib/content-moderation";
import { getActiveLang, tt } from "../lib/i18n";
import { aiErrorMessage } from "../lib/aiMessage";
import { useAiKnownOff } from "../lib/useAiKnownOff";

// FireVibe'ın gerçek src/components/personal-assistant.tsx dosyasından
// taşınmıştır: arama/filtreleme, moderasyon kontrolü, "akışa ekle" onayı,
// hızlı linkler.

const destinations = [
  { id: "calendar", label: { tr: "Takvim ve alarmlar", en: "Calendar & reminders" }, keywords: "takvim alarm randevu zaman" },
  { id: "stylesync", label: { tr: "StyleSync gardırop", en: "StyleSync wardrobe" }, keywords: "stil kıyafet gardırop hava" },
  { id: "discover", label: { tr: "Yakınımda keşfet", en: "Discover nearby" }, keywords: "keşfet işletme spor hobi hamam" },
  { id: "sports", label: { tr: "Spor akışı", en: "Sports flow" }, keywords: "spor futbol basketbol tenis haber branş" },
  { id: "space", label: { tr: "İlgi alanlarım", en: "My interests" }, keywords: "hobi spor ilgi alanı hedef" },
  { id: "tasks", label: { tr: "Görevler", en: "Tasks" }, keywords: "görev yapılacak iş" },
  { id: "intelligence", label: { tr: "Yapay zeka", en: "Intelligence" }, keywords: "zeka yapay zeka öneri plan" },
  { id: "account", label: { tr: "Hesap", en: "Account" }, keywords: "profil güvenlik hesabım silme" },
];

// iPhone düzeltmesi (Y-G6, 07.12): asistan artık ekranın üstüne binen sabit bir
// açılır pencere değil, AYRI BİR SAYFA. Eski pencere `.overview-blue > *`
// kuralı yüzünden akışa giriyor, sayfayı yarıya sıkıştırıyor ve kapatma
// düğmesi ekranın dışında kalıyordu. Sayfada kapatma düğmesi her zaman görünür.
export function AssistantPanel({ go, onClose }: { go: (id: string) => void; onClose: () => void }) {
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [accepted, setAccepted] = useState(false);
  // Denetçi #49: yalnız gerçek öneri onaylanabilir; hata/moderasyon mesajında onay düğmesi yok.
  const [isRealSuggestion, setIsRealSuggestion] = useState(false);
  // 22.12 (Merkez 18.12 madde 3): sunucu AI'ı kapalı bildirdiyse düğme pasif, Akıllı Plan'a açık geçiş.
  const aiOff = useAiKnownOff();

  const matches = useMemo(
    () =>
      query.trim()
        ? destinations.filter((item) => `${tt(item.label)} ${item.keywords}`.toLocaleLowerCase(getActiveLang()).includes(query.trim().toLocaleLowerCase(getActiveLang())))
        : [],
    [query]
  );

  async function ask() {
    setAccepted(false); // denetçi #49: önceki onay yeni öneriye/mesaja taşınmasın
    setIsRealSuggestion(false);
    if (findBlockedTerm(query)) {
      setSuggestion(moderationMessage);
      return;
    }
    setLoading(true);
    const result = await askAi(
      "Sen Planmoy'un genel yapay zeka asistanısın. Türkçe, kısa ve uygulanabilir cevap ver (en fazla 3 cümle).",
      `Kişisel yapay zeka; arama: ${query || "genel"}`
    );
    setLoading(false);
    setSuggestion(result.ok ? result.suggestion : aiErrorMessage(result.reason));
    setIsRealSuggestion(result.ok);
  }

  return (
    <section className="assistant-page" aria-label={tt({ tr: "Yapay zeka asistanı", en: "AI assistant" })}>
      <div className="assistant-popover-head">
        <div>
          <span className="assistant-kicker">
            <Sparkles size={13} /> {tt({ tr: "YAPAY ZEKA", en: "AI" })}
          </span>
          <h2>
            {tt({ tr: "Bugün neye", en: "What should we" })}
            <br />
            <em>{tt({ tr: "odaklanalım?", en: "focus on today?" })}</em>
          </h2>
        </div>
        <button className="assistant-close" onClick={onClose} aria-label={tt({ tr: "Asistanı kapat", en: "Close assistant" })}>
          <X size={18} />
        </button>
      </div>

      <label className="assistant-search">
        <Search size={15} />
        <span className="sr-only">{tt({ tr: "Uygulamada ara", en: "Search the app" })}</span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          enterKeyHint="search"
          placeholder={tt({ tr: "Takvim, stil, hobi ara…", en: "Search calendar, style, hobbies…" })}
        />
      </label>

      {matches.length > 0 && (
        <div className="assistant-results">
          {matches.map((item) => (
            <button key={item.id} onClick={() => go(item.id)}>
              {tt(item.label)} <ChevronRight size={14} />
            </button>
          ))}
        </div>
      )}

      <p className="assistant-copy">
        {tt({ tr: "Yazdığın konuya göre kısa bir öneri al. Asistan takvimini veya görevlerini okumaz.", en: "Get a short suggestion based on what you type. The assistant doesn't read your calendar or tasks." })}
      </p>

      {suggestion ? (
        <div className="assistant-suggestion">
          <Sparkles size={16} />
          <p>{suggestion}</p>
        </div>
      ) : (
        <div className="assistant-empty">
          <span className="assistant-envelope">✦</span>
          <p>{tt({ tr: "Henüz bugüne özel bir öneri istemedin.", en: "You haven't asked for today's suggestion yet." })}</p>
        </div>
      )}

      <button className="assistant-ask" onClick={ask} disabled={loading || aiOff}>
        <Send size={15} />
        {aiOff ? tt({ tr: "Yapay zekâ önerileri kapalı", en: "AI suggestions are off" }) : loading ? tt({ tr: "Öneri hazırlanıyor…", en: "Preparing a suggestion…" }) : suggestion ? tt({ tr: "Yeni öneri al", en: "Get a new suggestion" }) : tt({ tr: "Yapay zeka önerisi al", en: "Get AI advice" })}
      </button>

      {aiOff && (
        <button className="assistant-ask" onClick={() => go("intelligence")}>
          <Sparkles size={15} /> {tt({ tr: "Akıllı Plan'ı aç", en: "Open Smart Plan" })}
        </button>
      )}

      <div className="assistant-links">
        <button onClick={() => go("tasks")}>{tt({ tr: "Görevler", en: "Tasks" })} <ChevronRight size={13} /></button>
        <button onClick={() => go("calendar")}>{tt({ tr: "Takvim", en: "Calendar" })} <ChevronRight size={13} /></button>
        <button onClick={() => go("stylesync")}>{tt({ tr: "Stil", en: "Style" })} <ChevronRight size={13} /></button>
      </div>

      {suggestion && isRealSuggestion && (
        <button className={`assistant-accept ${accepted ? "accepted" : ""}`} onClick={() => setAccepted((v) => !v)}>
          {accepted ? <Check size={14} /> : <Flame size={14} />}
          {/* Denetçi #49: düğme hiçbir yere kaydetmiyor; "Akışa eklendi" yanıltıcıydı. */}
          {accepted ? tt({ tr: "Onayladın", en: "You approved it" }) : tt({ tr: "Öneriyi onayla", en: "Approve suggestion" })}
        </button>
      )}
    </section>
  );
}
