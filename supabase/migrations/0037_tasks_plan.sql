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
declare v_title text;
begin
  if p_start is null then return 'invalid'; end if;
  update public.tasks set planned_start = p_start
   where id = p_task and user_id = auth.uid() and planned_start is null and completed = false
   returning title into v_title;
  if not found then return 'not-available'; end if;
  insert into public.calendar_reminders(user_id, title, remind_at) values (auth.uid(), v_title, p_start);
  return 'ok';
end $$;
revoke all on function public.plan_accept(uuid, timestamptz) from public, anon;
grant execute on function public.plan_accept(uuid, timestamptz) to authenticated;
