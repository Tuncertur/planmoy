import { test } from "node:test";
import assert from "node:assert/strict";
import { acceptSuggestion, isMissingColumn, loadPlanInput, rowsToBusy, rowsToTasks, type PlanDb } from "../../src/lib/smartPlanData.ts";
import { planDay, describe } from "../../src/lib/smartPlan.ts";

const NOW = new Date(2026, 11, 4, 10, 5);
const iso = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();

function fakeDb(opts: { planColumns: boolean; tasksError?: boolean; apptError?: boolean; markError?: boolean }) {
  const calls: string[] = [];
  const db: PlanDb = {
    loadTasks: async (_u, withPlan) => {
      calls.push(`tasks:${withPlan}`);
      if (withPlan && !opts.planColumns) return { data: null, error: { code: "42703", message: "column tasks.duration_min does not exist" } };
      if (opts.tasksError) return { data: null, error: { code: "08006", message: "ağ" } };
      return {
        data: [
          withPlan
            ? { id: "t1", title: "Rapor", period: "week", priority: "high", completed: false, duration_min: 45, due_at: iso(5, 18), planned_start: null }
            : { id: "t1", title: "Rapor", period: "week", priority: "high", completed: false },
        ],
        error: null,
      };
    },
    loadAppointments: async () => (calls.push("appts"), opts.apptError ? { data: null, error: { message: "zaman aşımı" } } : { data: [{ starts_at: iso(4, 10), ends_at: iso(4, 15), status: "confirmed" }, { starts_at: iso(4, 15), ends_at: iso(4, 18), status: "cancelled" }], error: null }),
    loadEvents: async () => (calls.push("events"), { data: [], error: null }),
    insertReminder: async (_u, title, at) => (calls.push(`reminder:${title}@${at}`), { error: null }),
    setPlannedStart: async (_u, id, at) => (calls.push(`planned:${id}@${at}`), { error: opts.markError ? { message: "x" } : null }),
  };
  return { db, calls };
}

test("uçtan uca (sahte DB): randevu çakışması sonrası kişiye özel öneri, takvime yazma yok", async () => {
  const { db, calls } = fakeDb({ planColumns: true });
  const input = await loadPlanInput(db, "u1", NOW);
  assert.ok(input.ok);
  if (!input.ok) return;
  const plan = planDay(input.tasks, input.busy, NOW, { knownUntil: input.knownUntil });
  assert.equal(plan.status, "ok");
  const s = plan.items[0];
  assert.equal(describe(s, NOW, "tr"), "Yarın teslim edilecek 45 dakikalık “Rapor” için bugün 15.00 boş.");
  assert.ok(!calls.some((c) => c.startsWith("reminder") || c.startsWith("planned")), "kabul edilmeden takvim değişmez");
});

test("0037 uygulanmamışsa: eski sütunlarla devam, varsayılan süre/son tarih", async () => {
  const { db, calls } = fakeDb({ planColumns: false });
  const input = await loadPlanInput(db, "u1", NOW);
  assert.deepEqual(calls.slice(0, 2), ["tasks:true", "tasks:false"]);
  assert.ok(input.ok && input.planColumns === false);
  if (!input.ok) return;
  const s = planDay(input.tasks, input.busy, NOW).items[0];
  assert.equal(s.durationMin, 30);
});

test("kabul: yalnız kullanıcı basınca hatırlatıcı + planned_start", async () => {
  const { db, calls } = fakeDb({ planColumns: true });
  const input = await loadPlanInput(db, "u1", NOW);
  if (!input.ok) return assert.fail("yüklenemedi");
  const s = planDay(input.tasks, input.busy, NOW).items[0];
  assert.equal(s.kind, "slot");
  if (s.kind === "slot") assert.equal(await acceptSuggestion(db, "u1", s), "ok");
  assert.deepEqual(calls.filter((c) => c.startsWith("reminder") || c.startsWith("planned")), [`reminder:Rapor@${iso(4, 15)}`, `planned:t1@${iso(4, 15)}`]);
});

test("kabul: hatırlatıcı eklenemezse planned_start yazılmaz", async () => {
  const { db, calls } = fakeDb({ planColumns: true });
  db.insertReminder = async () => ({ error: { message: "x" } });
  const s = planDay(rowsToTasks([{ id: "t1", title: "A", duration_min: 30, due_at: iso(5, 18) }]), [], NOW).items[0];
  if (s.kind === "slot") assert.equal(await acceptSuggestion(db, "u1", s), "error");
  assert.ok(!calls.some((c) => c.startsWith("planned")));
});

test("rowsToBusy: iptal randevu ve bozuk tarih yok sayılır, etkinlik 60 dk", () => {
  const b = rowsToBusy([{ starts_at: iso(4, 10), ends_at: iso(4, 11), status: "cancelled" }, { starts_at: "bozuk", ends_at: iso(4, 11) }], [{ starts_at: iso(4, 12) }]);
  assert.equal(b.length, 1);
  assert.equal((b[0].end.getTime() - b[0].start.getTime()) / 60000, 60);
});

test("Akıllı Plan dış istek yapmaz (fetch gözcüsü)", async () => {
  const orig = globalThis.fetch;
  let n = 0;
  globalThis.fetch = (async () => { n++; throw new Error("dış istek"); }) as typeof fetch;
  try {
    const { db } = fakeDb({ planColumns: true });
    const input = await loadPlanInput(db, "u1", NOW);
    if (input.ok) planDay(input.tasks, input.busy, NOW);
  } finally {
    globalThis.fetch = orig;
  }
  assert.equal(n, 0);
});

test("takvim (randevu) okunamazsa öneri üretilmez: bilinmeyen saat boş sayılmaz", async () => {
  const { db } = fakeDb({ planColumns: true, apptError: true });
  assert.deepEqual(await loadPlanInput(db, "u1", NOW), { ok: false });
});

test("görev okumada sütun dışı hata → eski sütunlara düşülmez, öneri yok", async () => {
  const { db, calls } = fakeDb({ planColumns: true, tasksError: true });
  assert.deepEqual(await loadPlanInput(db, "u1", NOW), { ok: false });
  assert.ok(!calls.includes("tasks:false"));
});

test("kabul: hatırlatıcı eklendi ama görev işaretlenemedi → unmarked (başarı gibi gösterilmez)", async () => {
  const { db } = fakeDb({ planColumns: true, markError: true });
  const s = planDay(rowsToTasks([{ id: "t1", title: "A", duration_min: 30, due_at: iso(5, 18) }]), [], NOW).items[0];
  if (s.kind === "slot") assert.equal(await acceptSuggestion(db, "u1", s), "unmarked");
});

test("isMissingColumn yalnız sütun hatalarını tanır", () => {
  assert.equal(isMissingColumn({ code: "42703" }), true);
  assert.equal(isMissingColumn({ code: "PGRST204", message: "Could not find the 'duration_min' column of 'tasks'" }), true);
  assert.equal(isMissingColumn({ code: "23514", message: "check constraint" }), false);
  assert.equal(isMissingColumn({ message: "ağ hatası" }), false);
  assert.equal(isMissingColumn(null), false);
});
