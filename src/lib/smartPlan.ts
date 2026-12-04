// Akıllı Plan (Y-G6): takvimdeki boş saatleri, görev sürelerini ve son tarihleri kullanarak
// kişiye özel zaman önerir. Tamamen cihazda, dış sağlayıcı olmadan çalışır; takvimi DEĞİŞTİRMEZ
// (yalnız öneri üretir, ekleme kullanıcının kabulüyle ayrı yapılır).
// Saf modül: içe aktarma yok, Date dışında ortam bağımlılığı yok → node --test ile sınanır.

export type PlanTask = {
  id: string;
  title: string;
  durationMin?: number | null; // boşsa varsayılan süre
  dueAt?: Date | null; // boşsa dönemden türetilir
  period?: string | null; // "today" | "week" | "month" | ...
  priority?: string | null; // "high" | "medium" | "low"
  completed?: boolean;
  plannedStart?: Date | null; // kullanıcı daha önce kabul ettiyse: dolu blok sayılır, yeniden önerilmez
};

export type Busy = { start: Date; end: Date };

export type PlanOptions = {
  dayStartHour?: number; // varsayılan 9
  dayEndHour?: number; // varsayılan 21
  stepMin?: number; // varsayılan 15
  horizonDays?: number; // son tarihi olmayan görevlerde bakılacak gün; varsayılan 7
  defaultDurationMin?: number; // varsayılan 30
  maxSuggestions?: number; // varsayılan 3
  knownUntil?: Date; // takvim verisinin yüklendiği son an; bunun ötesine öneri verilmez (bilinmeyen saat "boş" sayılmaz)
};

export type Suggestion = {
  kind: "slot";
  taskId: string;
  title: string;
  durationMin: number;
  start: Date;
  end: Date;
  dueAt: Date;
  urgent: boolean; // son tarihe 24 saatten az kaldı
  movedPastConflict: boolean; // ilk uygun an bir etkinlikle doluydu, sonrasına kaydırıldı
};

export type NoSlot = {
  kind: "no-slot";
  taskId: string;
  title: string;
  durationMin: number;
  dueAt: Date;
  freeMinBeforeDue: number; // aranan dönemde bulunabilen en uzun boşluk
  searchedUntil?: Date; // takvim yalnız buraya kadar biliniyordu (son tarih daha ileride): sonuç son tarihe kadar DEĞİL
};

export type PlanResult =
  | { status: "no-tasks"; items: [] }
  | { status: "all-planned"; items: [] } // açık görev var ama hepsi zaten takvimde
  | { status: "ok"; items: Array<Suggestion | NoSlot> };

const MIN = 60_000;

function addMin(d: Date, m: number): Date {
  return new Date(d.getTime() + m * MIN);
}

function ceilToStep(d: Date, stepMin: number): Date {
  const ms = stepMin * MIN;
  return new Date(Math.ceil(d.getTime() / ms) * ms);
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function endOfDay(d: Date): Date {
  const e = new Date(d);
  e.setHours(23, 59, 0, 0);
  return e;
}

/** Görevin son tarihi: açık tarih yoksa dönemden (bugün → gün sonu, hafta → 7 gün, diğer → ufuk). */
export function effectiveDue(task: PlanTask, now: Date, horizonDays: number): Date {
  if (task.dueAt && !Number.isNaN(task.dueAt.getTime())) return task.dueAt;
  if (task.period === "today") return endOfDay(now);
  // Yerel takvim günü olarak ilerlenir (yaz saati geçişinde 24 saat ≠ 1 gün).
  if (task.period === "week") return endOfDay(addDays(now, 6));
  return endOfDay(addDays(now, horizonDays - 1));
}

const PRIORITY: Record<string, number> = { high: 0, medium: 1, low: 2 };

/** Çalışma saatleri içindeki serbest aralıklar [from, to) — dolu bloklar çıkarılmış. */
export function freeWindows(from: Date, to: Date, busy: Busy[], dayStartHour: number, dayEndHour: number): Busy[] {
  const out: Busy[] = [];
  const sorted = busy
    .filter((b) => b.end > from && b.start < to && b.end > b.start)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const day = new Date(from);
  day.setHours(0, 0, 0, 0);
  while (day < to) {
    const ws = new Date(day);
    ws.setHours(dayStartHour, 0, 0, 0);
    const we = new Date(day);
    we.setHours(dayEndHour, 0, 0, 0);
    let cur = ws < from ? from : ws;
    const stop = we > to ? to : we;
    for (const b of sorted) {
      if (b.end <= cur || b.start >= stop) continue;
      if (b.start > cur) out.push({ start: cur, end: b.start });
      if (b.end > cur) cur = b.end;
    }
    if (cur < stop) out.push({ start: cur, end: stop });
    day.setDate(day.getDate() + 1);
  }
  return out.filter((w) => w.end > w.start);
}

export function planDay(tasks: PlanTask[], busyIn: Busy[], now: Date, opts: PlanOptions = {}): PlanResult {
  const dayStartHour = opts.dayStartHour ?? 9;
  const dayEndHour = opts.dayEndHour ?? 21;
  const stepMin = opts.stepMin ?? 15;
  const horizonDays = opts.horizonDays ?? 7;
  const defDur = opts.defaultDurationMin ?? 30;
  const maxS = opts.maxSuggestions ?? 3;

  const open = tasks.filter((t) => !t.completed);
  // Daha önce kabul edilen planlar takvimde dolu sayılır ve yeniden önerilmez.
  const busy: Busy[] = [...busyIn];
  for (const t of open) {
    if (t.plannedStart) {
      busy.push({ start: t.plannedStart, end: addMin(t.plannedStart, clampDur(t.durationMin, defDur)) });
    }
  }
  const candidates = open
    .filter((t) => !t.plannedStart)
    .map((t) => ({ t, due: effectiveDue(t, now, horizonDays), dur: clampDur(t.durationMin, defDur) }))
    .sort(
      (a, b) =>
        a.due.getTime() - b.due.getTime() ||
        (PRIORITY[a.t.priority ?? "medium"] ?? 1) - (PRIORITY[b.t.priority ?? "medium"] ?? 1) ||
        a.dur - b.dur,
    );
  if (!candidates.length) return open.length ? { status: "all-planned", items: [] } : { status: "no-tasks", items: [] };

  const start = ceilToStep(now, stepMin);
  // Boşluk bulunanlar önce gelir; son tarihi geçmiş görevler kotayı doldurup diğer önerileri engellemez.
  const slots: Suggestion[] = [];
  const misses: NoSlot[] = [];
  const overdue: NoSlot[] = [];
  for (const c of candidates) {
    if (slots.length >= maxS) break;
    if (c.due <= start) {
      overdue.push({ kind: "no-slot", taskId: c.t.id, title: c.t.title, durationMin: c.dur, dueAt: c.due, freeMinBeforeDue: 0 });
      continue;
    }
    const searchEnd = opts.knownUntil && opts.knownUntil < c.due ? opts.knownUntil : c.due;
    const wins = searchEnd > start ? freeWindows(start, searchEnd, busy, dayStartHour, dayEndHour) : [];
    let placed: Suggestion | null = null;
    let longest = 0;
    for (const w of wins) {
      const ws = ceilToStep(w.start, stepMin);
      const len = (w.end.getTime() - ws.getTime()) / MIN;
      if (len > longest) longest = Math.max(0, len);
      if (len >= c.dur) {
        const first = new Date(start);
        if (first.getHours() < dayStartHour) first.setHours(dayStartHour, 0, 0, 0);
        const firstEnd = addMin(first, c.dur);
        placed = {
          kind: "slot",
          taskId: c.t.id,
          title: c.t.title,
          durationMin: c.dur,
          start: ws,
          end: addMin(ws, c.dur),
          dueAt: c.due,
          urgent: c.due.getTime() - now.getTime() < 24 * 60 * MIN,
          // İlk uygun an takvimdeki bir etkinlikle çakışıyordu ve öneri sonrasına kaydırıldı.
          movedPastConflict: ws.getTime() > first.getTime() && busyIn.some((b) => b.start < firstEnd && b.end > first),
        };
        break;
      }
    }
    if (placed) {
      slots.push(placed);
      busy.push({ start: placed.start, end: placed.end }); // aynı boşluğu iki göreve verme
    } else {
      const ns: NoSlot = { kind: "no-slot", taskId: c.t.id, title: c.t.title, durationMin: c.dur, dueAt: c.due, freeMinBeforeDue: Math.floor(longest) };
      if (searchEnd < c.due) ns.searchedUntil = searchEnd;
      misses.push(ns);
    }
  }
  return { status: "ok", items: [...slots, ...misses, ...overdue].slice(0, maxS) };
}

function clampDur(d: number | null | undefined, def: number): number {
  if (typeof d !== "number" || !Number.isFinite(d)) return def;
  return Math.min(720, Math.max(5, Math.round(d)));
}

// ---- Metin (tr/en). Görev başlığı yalnız cihazda gösterilir; dış sağlayıcıya gitmez. ----

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function dayWord(d: Date, now: Date, lang: "tr" | "en"): string {
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (sameDay(d, now)) return lang === "tr" ? "bugün" : "today";
  if (sameDay(d, tomorrow)) return lang === "tr" ? "yarın" : "tomorrow";
  const tr = ["pazar", "pazartesi", "salı", "çarşamba", "perşembe", "cuma", "cumartesi"];
  const en = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  // Ufuk 14 gün: aynı hafta günü iki tarihe denk gelebilir, bu yüzden tarih de yazılır.
  return `${(lang === "tr" ? tr : en)[d.getDay()]} ${ddmm(d, lang)}`;
}

function hhmm(d: Date, lang: "tr" | "en"): string {
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return lang === "tr" ? `${h}.${m}` : `${h}:${m}`;
}

function ddmm(d: Date, lang: "tr" | "en"): string {
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return lang === "tr" ? `${dd}.${mm}` : `${mm}/${dd}`;
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function describe(item: Suggestion | NoSlot, now: Date, lang: "tr" | "en"): string {
  const due = dayWord(item.dueAt, now, lang);
  if (item.kind === "slot") {
    const when = dayWord(item.start, now, lang);
    return lang === "tr"
      ? `${cap(due)} teslim edilecek ${item.durationMin} dakikalık “${item.title}” için ${when} ${hhmm(item.start, lang)} boş.`
      : `For “${item.title}” (${item.durationMin} min, due ${due}), ${when} at ${hhmm(item.start, lang)} is free.`;
  }
  if (item.searchedUntil) {
    const until = ddmm(item.searchedUntil, lang);
    const dueD = ddmm(item.dueAt, lang);
    return lang === "tr"
      ? `“${item.title}” için takviminin okunabildiği ${until} tarihine kadar ${item.durationMin} dakikalık boşluk yok (en uzun boşluk ${item.freeMinBeforeDue} dk). Son tarih daha ileride (${dueD}); sonraki günler için henüz öneri yok.`
      : `No ${item.durationMin}-minute gap for “${item.title}” through ${until}, as far as your calendar was read (longest gap ${item.freeMinBeforeDue} min). It's due later (${dueD}); no suggestion for the later days yet.`;
  }
  return lang === "tr"
    ? `“${item.title}” için ${due} son tarihe kadar ${item.durationMin} dakikalık boşluk yok (en uzun boşluk ${item.freeMinBeforeDue} dk). Süreyi bölmeyi ya da son tarihi kaydırmayı düşün.`
    : `No ${item.durationMin}-minute gap for “${item.title}” before it's due ${due} (longest gap ${item.freeMinBeforeDue} min). Consider splitting it or moving the deadline.`;
}

// ---- Dış açıklama katmanı için en az veri. İsim, başlık, not, sağlık bilgisi YOK. ----

export type ExplainOption = {
  kind: "slot" | "no-slot";
  durationMin: number;
  startsInMin?: number; // şimdiden kaç dakika sonra
  dueInMin: number;
  urgent?: boolean;
  movedPastConflict?: boolean;
  freeMinBeforeDue?: number;
  searchedUntilInMin?: number; // varsa: boşluk yalnız buraya kadar arandı, son tarihe kadar değil
};

export function toExplainOptions(items: Array<Suggestion | NoSlot>, now: Date): ExplainOption[] {
  const rel = (d: Date) => Math.round((d.getTime() - now.getTime()) / MIN);
  return items.map((i) =>
    i.kind === "slot"
      ? { kind: "slot", durationMin: i.durationMin, startsInMin: rel(i.start), dueInMin: rel(i.dueAt), urgent: i.urgent, movedPastConflict: i.movedPastConflict }
      : {
          kind: "no-slot",
          durationMin: i.durationMin,
          dueInMin: rel(i.dueAt),
          freeMinBeforeDue: i.freeMinBeforeDue,
          ...(i.searchedUntil ? { searchedUntilInMin: rel(i.searchedUntil) } : {}),
        },
  );
}
