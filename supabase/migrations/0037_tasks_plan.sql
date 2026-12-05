-- Akıllı Plan (Y-G6, Tuncer 04.12.2026): görevlere süre, son tarih ve kabul edilen plan zamanı.
-- Yalnız sütun EKLER (veri silmez/değiştirmez); hepsi boş bırakılabilir, eski istemci etkilenmez.
-- Canlı veritabanına uygulanması ayrı açık onaydır. Geri alma: 0037 sütunlarını düşürmek (bu sütunlardaki veri kaybolur).
alter table public.tasks add column if not exists duration_min integer
  check (duration_min is null or duration_min between 5 and 720);
alter table public.tasks add column if not exists due_at timestamptz;
alter table public.tasks add column if not exists planned_start timestamptz;
-- RLS değişmez: mevcut "owner only" politikası yeni sütunları da kapsar.

-- Akıllı Plan kabulü TEK işlemde: görevi planlandı işaretle + hatırlatıcı ekle (ya ikisi ya hiçbiri).
-- security invoker: RLS geçerli; yalnız kendi, henüz planlanmamış görevi. İkinci çağrı yeni hatırlatıcı YAZMAZ.
create or replace function public.plan_accept(p_task uuid, p_start timestamptz)
returns text language plpgsql security invoker set search_path = public as $$
declare
  v_title text;
  v_dur int;
  v_end timestamptz;
begin
  if p_start is null or auth.uid() is null then return 'invalid'; end if;
  -- Aynı kullanıcının eşzamanlı kabulleri sırayla işlenir: iki görev aynı boşluğa yazılamaz.
  perform pg_advisory_xact_lock(hashtext('plan_accept:' || auth.uid()::text));
  if p_start < now() - interval '5 minutes' then return 'past'; end if;
  select title, coalesce(duration_min, 30) into v_title, v_dur
    from public.tasks
   where id = p_task and user_id = auth.uid() and completed = false
     -- Planlanmamış ya da planlı bloğu bitmiş (başlangıç + süre <= şimdi) açık görev yeniden planlanabilir.
     and (planned_start is null or planned_start + make_interval(mins => coalesce(duration_min, 30)) <= now())
   for update;
  if not found then return 'not-available'; end if;
  v_end := p_start + make_interval(mins => v_dur);
  -- Öneri hesaplandıktan sonra takvim değiştiyse yazılmaz (istemci yeniden hesaplar).
  if exists (select 1 from public.appointments a
              where a.owner_id = auth.uid() and a.status <> 'cancelled'
                and a.starts_at < v_end and a.ends_at > p_start)
     or exists (select 1 from public.events e
              where e.owner_id = auth.uid()
                and e.starts_at < v_end and e.starts_at + interval '60 minutes' > p_start)
     or exists (select 1 from public.tasks t
              where t.user_id = auth.uid() and t.id <> p_task and t.completed = false
                and t.planned_start is not null
                and t.planned_start < v_end
                and t.planned_start + make_interval(mins => coalesce(t.duration_min, 30)) > p_start) then
    return 'conflict';
  end if;
  update public.tasks set planned_start = p_start where id = p_task;
  insert into public.calendar_reminders(user_id, title, remind_at) values (auth.uid(), v_title, p_start);
  return 'ok';
end $$;
revoke all on function public.plan_accept(uuid, timestamptz) from public, anon;
grant execute on function public.plan_accept(uuid, timestamptz) to authenticated;
