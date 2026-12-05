import { useEffect, useRef, useState } from "react";
import { CalendarPlus, CheckCircle2, Clock, RefreshCw, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { getActiveLang, tt } from "../lib/i18n";
import { describe, planDay, type NoSlot, type PlanResult, type Suggestion } from "../lib/smartPlan";
import { acceptSuggestion, loadPlanInput, pageAll, pgq, PLAN_ROW_LIMIT, type PlanDb } from "../lib/smartPlanData";

// Akıllı Plan (Y-G6): sağlayıcısız, cihazda hesaplanır; herkes için (yaş/AI tercihinden bağımsız) çalışır.
// Takvime yazma yalnız kullanıcı "Takvime ekle"ye bastığında.

const TASK_COLS_PLAN: string = "id, title, period, priority, completed, duration_min, due_at, planned_start";
const TASK_COLS_BASE: string = "id, title, period, priority, completed";

export const supabasePlanDb = (): PlanDb => ({
  loadTasks: async (userId, withPlan) => {
    const cols = withPlan ? TASK_COLS_PLAN : TASK_COLS_BASE;
    // Tüm planlanacak görevler sayfa sayfa okunur (kararlı sıra: id); öncelik/son tarih sıralamasını planlayıcı yapar.
    return pageAll((after, limit) => {
      const q = supabase.from("tasks").select(cols).eq("user_id", userId).eq("completed", false);
      const q2 = withPlan ? q.is("planned_start", null) : q;
      return (after ? q2.gt("id", after.id as string) : q2).order("id", { ascending: true }).limit(limit);
    });
  },
  loadStalePlanned: async (userId, beforeIso) => {
    // En yakın zamanda kaçırılanlar önce.
    return pageAll((after, limit) => {
      const q = supabase.from("tasks").select(TASK_COLS_PLAN).eq("user_id", userId).eq("completed", false).lt("planned_start", beforeIso);
      const k = after ? q.or(`planned_start.lt.${pgq(after.planned_start)},and(planned_start.eq.${pgq(after.planned_start)},id.gt.${pgq(after.id)})`) : q;
      return k.order("planned_start", { ascending: false }).order("id", { ascending: true }).limit(limit);
    });
  },
  loadPlannedTasks: async (userId, sinceIso) => {
    // Sayfalı: bitmiş bloklar çok olsa da ilerideki planlar okunur.
    return pageAll((after, limit) => {
      const q = supabase.from("tasks").select(TASK_COLS_PLAN).eq("user_id", userId).eq("completed", false).gte("planned_start", sinceIso);
      const k = after ? q.or(`planned_start.gt.${pgq(after.planned_start)},and(planned_start.eq.${pgq(after.planned_start)},id.gt.${pgq(after.id)})`) : q;
      return k.order("planned_start", { ascending: true }).order("id", { ascending: true }).limit(limit);
    });
  },
  loadAppointments: async (userId, nowIso, to) =>
    await supabase.from("appointments").select("starts_at, ends_at, status").eq("owner_id", userId).gte("ends_at", nowIso).lte("starts_at", to)
      .order("starts_at", { ascending: true }).limit(PLAN_ROW_LIMIT),
  loadEvents: async (userId, from, to) =>
    await supabase.from("events").select("starts_at").eq("owner_id", userId).gte("starts_at", from).lte("starts_at", to)
      .order("starts_at", { ascending: true }).limit(PLAN_ROW_LIMIT),
  acceptRpc: async (taskId, at) => await supabase.rpc("plan_accept", { p_task: taskId, p_start: at }),
});

export function SmartPlanPanel({ userId, db = supabasePlanDb(), now: nowProp }: { userId: string; db?: PlanDb; now?: Date }) {
  // Plan, hesaplandığı hesapla birlikte tutulur: hesap değişince eski hesabın görevleri ilk render'da bile gösterilmez.
  const [planOf, setPlanOf] = useState<{ uid: string; result: PlanResult } | null>(null);
  const plan = planOf && planOf.uid === userId ? planOf.result : null;
  const [loadError, setLoadError] = useState(false);
  const [tasksTruncated, setTasksTruncated] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [now, setNow] = useState<Date>(nowProp ?? new Date());
  const [done, setDone] = useState<Record<string, "added" | "already" | "conflict" | "unavailable" | "skipped" | "error" | "unknown">>({});
  const [loading, setLoading] = useState(false);
  const lang = getActiveLang() === "tr" ? "tr" : "en";

  // Her yükleme bir sıra numarası alır; geciken (eski hesap ya da eski istek) yanıt ekrana yazılmaz.
  const reqSeq = useRef(0);
  async function refresh() {
    const my = ++reqSeq.current;
    setLoading(true);
    setPlanOf(null); // yeniden hesaplanırken eski öneri gösterilmez/kabul edilemez
    setLoadError(false);
    const t = nowProp ?? new Date();
    let input: Awaited<ReturnType<typeof loadPlanInput>>;
    try {
      input = await loadPlanInput(db, userId, t);
    } catch {
      input = { ok: false }; // reddedilen istek: öneri yok, arayüz kilitli kalmaz
    }
    if (my !== reqSeq.current) return; // bu arada hesap değişti ya da yeni yükleme başladı
    setNow(t);
    setLoadError(!input.ok);
    setTasksTruncated(input.ok && input.tasksTruncated);
    setPlanOf(input.ok ? { uid: userId, result: planDay(input.tasks, input.busy, t, { knownUntil: input.knownUntil }) } : null);
    setDone({});
    setLoading(false);
  }
  useEffect(() => {
    refresh();
    return () => {
      reqSeq.current++; // hesap değişti/bileşen kalktı: uçuştaki yanıt yok sayılır
    };
  }, [userId]);

  async function accept(s: Suggestion) {
    if (pending || loading) return; // çift dokunuşta ikinci hatırlatıcı yazılmaz
    const my = reqSeq.current; // hesap değişirse/yeniden yüklenirse bu yanıt yeni görünüme yazılmaz
    setPending(s.taskId);
    let r: Awaited<ReturnType<typeof acceptSuggestion>>;
    try {
      r = await acceptSuggestion(db, userId, s);
    } catch {
      r = "unknown"; // yanıt alınamadı: sunucu yazmış olabilir, "eklenemedi" denmez
    } finally {
      setPending(null);
    }
    if (my !== reqSeq.current) return;
    setDone((d) => ({ ...d, [s.taskId]: r === "ok" ? "added" : r }));
  }

  return (
    <section className="orbit-card p-4" style={{ marginTop: 8 }} data-testid="smart-plan">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <p className="eyebrow">{tt({ tr: "Akıllı Plan", en: "Smart Plan" })}</p>
        <button className="secondary-button" onClick={refresh} disabled={loading || pending !== null} style={{ padding: "4px 10px" }}>
          <RefreshCw size={14} /> {loading ? tt({ tr: "Hesaplanıyor…", en: "Calculating…" }) : tt({ tr: "Yeniden hesapla", en: "Recalculate" })}
        </button>
      </div>

      {loadError && (
        <p style={{ marginTop: 10, fontSize: 13 }}>
          {tt({ tr: "Takvimin şu an okunamadı; yanlış saat önermemek için öneri gösterilmiyor. Biraz sonra yeniden hesapla.", en: "Your calendar couldn't be read right now, so no suggestion is shown to avoid a wrong time. Recalculate in a moment." })}
        </p>
      )}

      {tasksTruncated && (
        <p style={{ marginTop: 10, fontSize: 12 }}>
          {tt({ tr: "Çok sayıda açık görevin var; tamamı okunamadı, öneriler okunabilen görevler arasından hesaplandı.", en: "You have a very large number of open tasks; not all could be read, so suggestions were calculated from the tasks that were." })}
        </p>
      )}

      {plan?.status === "no-tasks" && (
        <p style={{ marginTop: 10, fontSize: 13 }}>
          {tt({ tr: "Planlanacak açık görevin yok. Görevler bölümünde süre ve son tarih ekleyince burada sana özel zaman önerisi görünür.", en: "You have no open tasks to plan. Add tasks with a duration and deadline to see time suggestions here." })}
        </p>
      )}

      {plan?.status === "all-planned" && (
        <p style={{ marginTop: 10, fontSize: 13 }}>
          {tt({ tr: "Açık görevlerinin hepsi zaten takvimde planlı. Yeni görev ekleyince burada zaman önerisi görünür.", en: "All your open tasks are already planned in your calendar. Add a new task to see a time suggestion here." })}
        </p>
      )}

      {plan?.status === "ok" &&
        plan.items.map((item: Suggestion | NoSlot) => {
          const state = done[item.taskId];
          return (
            <div key={item.taskId} className="ai-result" style={{ marginTop: 10, alignItems: "flex-start" }}>
              <Clock size={18} />
              <div style={{ flex: 1 }}>
                <strong style={{ fontSize: 13 }}>{describe(item, now, lang)}</strong>
                {item.kind === "slot" && (!state || state === "error") && (
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <button className="primary-button" style={{ padding: "4px 10px" }} onClick={() => accept(item)} disabled={pending !== null || loading}>
                      <CalendarPlus size={14} /> {tt({ tr: "Takvime ekle", en: "Add to calendar" })}
                    </button>
                    <button className="secondary-button" style={{ padding: "4px 10px" }} onClick={() => setDone((d) => ({ ...d, [item.taskId]: "skipped" }))} disabled={loading}>
                      <X size={14} /> {tt({ tr: "Atla", en: "Skip" })}
                    </button>
                  </div>
                )}
                {state === "added" && (
                  <p style={{ fontSize: 12, marginTop: 6 }}>
                    <CheckCircle2 size={12} /> {tt({ tr: "Takvimine hatırlatıcı olarak eklendi.", en: "Added to your calendar as a reminder." })}
                  </p>
                )}
                {state === "unknown" && (
                  <p style={{ fontSize: 12, marginTop: 6 }}>{tt({ tr: "Bağlantı koptu; eklenip eklenmediği bilinmiyor. Yeniden hesapla: eklendiyse görev artık planlı görünür (tekrar denemek çift hatırlatıcı oluşturmaz).", en: "The connection dropped, so we don't know if it was added. Recalculate: if it was, the task now shows as planned (trying again won't create a duplicate reminder)." })}</p>
                )}
                {state === "conflict" && (
                  <p style={{ fontSize: 12, marginTop: 6 }}>{tt({ tr: "Bu saat artık uygun değil (takvimin değişmiş); hiçbir şey eklenmedi. Yeniden hesapla.", en: "This time is no longer free (your calendar changed); nothing was added. Please recalculate." })}</p>
                )}
                {state === "already" && (
                  <p style={{ fontSize: 12, marginTop: 6 }}>{tt({ tr: "Bu görev zaten planlanmış; yeni hatırlatıcı eklenmedi.", en: "This task is already planned; no new reminder was added." })}</p>
                )}
                {state === "unavailable" && (
                  <p style={{ fontSize: 12, marginTop: 6 }}>{tt({ tr: "Takvime ekleme bu sürümde henüz kullanılamıyor; takvimin değişmedi.", en: "Adding to the calendar isn't available in this version yet; your calendar wasn't changed." })}</p>
                )}
                {state === "error" && <p style={{ fontSize: 12, marginTop: 6 }}>{tt({ tr: "Eklenemedi, tekrar dene.", en: "Couldn't add it, please try again." })}</p>}
              </div>
            </div>
          );
        })}
    </section>
  );
}
