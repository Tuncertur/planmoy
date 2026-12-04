import { useEffect, useState } from "react";
import { CalendarPlus, CheckCircle2, Clock, RefreshCw, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { getActiveLang, tt } from "../lib/i18n";
import { describe, planDay, type NoSlot, type PlanResult, type Suggestion } from "../lib/smartPlan";
import { acceptSuggestion, loadPlanInput, type PlanDb } from "../lib/smartPlanData";

// Akıllı Plan (Y-G6): sağlayıcısız, cihazda hesaplanır; herkes için (yaş/AI tercihinden bağımsız) çalışır.
// Takvime yazma yalnız kullanıcı "Takvime ekle"ye bastığında.

const TASK_COLS_PLAN: string = "id, title, period, priority, completed, duration_min, due_at, planned_start";
const TASK_COLS_BASE: string = "id, title, period, priority, completed";

export const supabasePlanDb = (): PlanDb => ({
  loadTasks: async (withPlan) => {
    const cols = withPlan ? TASK_COLS_PLAN : TASK_COLS_BASE;
    const r = await supabase.from("tasks").select(cols).eq("completed", false);
    return { data: (r.data ?? null) as Record<string, unknown>[] | null, error: r.error };
  },
  loadAppointments: async (userId, from, to) =>
    await supabase.from("appointments").select("starts_at, ends_at, status").eq("owner_id", userId).gte("starts_at", from).lte("starts_at", to),
  loadEvents: async (userId, from, to) =>
    await supabase.from("events").select("starts_at").eq("owner_id", userId).gte("starts_at", from).lte("starts_at", to),
  insertReminder: async (userId, title, at) => await supabase.from("calendar_reminders").insert({ user_id: userId, title, remind_at: at }),
  setPlannedStart: async (taskId, at) => await supabase.from("tasks").update({ planned_start: at }).eq("id", taskId),
});

export function SmartPlanPanel({ userId, db = supabasePlanDb(), now: nowProp }: { userId: string; db?: PlanDb; now?: Date }) {
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [now, setNow] = useState<Date>(nowProp ?? new Date());
  const [done, setDone] = useState<Record<string, "added" | "skipped" | "error">>({});
  const [loading, setLoading] = useState(false);
  const lang = getActiveLang() === "tr" ? "tr" : "en";

  async function refresh() {
    setLoading(true);
    const t = nowProp ?? new Date();
    const input = await loadPlanInput(db, userId, t);
    setNow(t);
    setPlan(planDay(input.tasks, input.busy, t));
    setDone({});
    setLoading(false);
  }
  useEffect(() => {
    refresh();
  }, [userId]);

  async function accept(s: Suggestion) {
    const r = await acceptSuggestion(db, userId, s);
    setDone((d) => ({ ...d, [s.taskId]: r === "ok" ? "added" : "error" }));
  }

  return (
    <section className="orbit-card p-4" style={{ marginTop: 8 }} data-testid="smart-plan">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <p className="eyebrow">{tt({ tr: "Akıllı Plan", en: "Smart Plan" })}</p>
        <button className="secondary-button" onClick={refresh} disabled={loading} style={{ padding: "4px 10px" }}>
          <RefreshCw size={14} /> {loading ? tt({ tr: "Hesaplanıyor…", en: "Calculating…" }) : tt({ tr: "Yeniden hesapla", en: "Recalculate" })}
        </button>
      </div>

      {plan?.status === "no-tasks" && (
        <p style={{ marginTop: 10, fontSize: 13 }}>
          {tt({ tr: "Açık görevin yok. Görevler bölümünde süre ve son tarih ekleyince burada sana özel zaman önerisi görünür.", en: "You have no open tasks. Add tasks with a duration and deadline to see time suggestions here." })}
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
                {item.kind === "slot" && !state && (
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <button className="primary-button" style={{ padding: "4px 10px" }} onClick={() => accept(item)}>
                      <CalendarPlus size={14} /> {tt({ tr: "Takvime ekle", en: "Add to calendar" })}
                    </button>
                    <button className="secondary-button" style={{ padding: "4px 10px" }} onClick={() => setDone((d) => ({ ...d, [item.taskId]: "skipped" }))}>
                      <X size={14} /> {tt({ tr: "Atla", en: "Skip" })}
                    </button>
                  </div>
                )}
                {state === "added" && (
                  <p style={{ fontSize: 12, marginTop: 6 }}>
                    <CheckCircle2 size={12} /> {tt({ tr: "Takvimine hatırlatıcı olarak eklendi.", en: "Added to your calendar as a reminder." })}
                  </p>
                )}
                {state === "error" && <p style={{ fontSize: 12, marginTop: 6 }}>{tt({ tr: "Eklenemedi, tekrar dene.", en: "Couldn't add it, please try again." })}</p>}
              </div>
            </div>
          );
        })}
    </section>
  );
}
