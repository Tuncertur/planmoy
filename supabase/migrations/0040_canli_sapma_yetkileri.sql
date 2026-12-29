-- 0040: Canlı şema salt-okuma denetiminde (29.12, Supabase güvenlik danışmanı) bulunan iki açığı kapatır.
-- 1) public.get_ai_hourly_limit(uuid): depoda yok (canlıda elle oluşmuş sapma), SECURITY DEFINER, search_path
--    sabit değil, anon dahil herkes çağırabiliyor → herhangi bir kullanıcı kimliğinin planı (ücretli/ücretsiz)
--    öğrenilebiliyor. Kodda kullanılmıyor (kota check_and_log_ai_usage ile, yalnız service_role). Yetki kaldırılır;
--    fonksiyon SİLİNMEZ (geri alma: grant execute ... to anon, authenticated).
-- 2) Hız sınırı tetik fonksiyonlarının search_path'i sabitlenir (SECURITY DEFINER + değişken search_path riski).
-- Veri değişmez; tekrar çalıştırılabilir; fonksiyon yoksa atlanır.
do $$
begin
  if to_regprocedure('public.get_ai_hourly_limit(uuid)') is not null then
    revoke all on function public.get_ai_hourly_limit(uuid) from public, anon, authenticated;
    alter function public.get_ai_hourly_limit(uuid) set search_path = public, pg_temp;
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      grant execute on function public.get_ai_hourly_limit(uuid) to service_role;
    end if;
  end if;
  if to_regprocedure('public.enforce_public_booking_rate_limit()') is not null then
    alter function public.enforce_public_booking_rate_limit() set search_path = public, pg_temp;
    revoke all on function public.enforce_public_booking_rate_limit() from public, anon, authenticated;
  end if;
  if to_regprocedure('public.enforce_event_rate_limit()') is not null then
    alter function public.enforce_event_rate_limit() set search_path = public, pg_temp;
    revoke all on function public.enforce_event_rate_limit() from public, anon, authenticated;
  end if;
  if to_regprocedure('public.enforce_task_rate_limit()') is not null then
    alter function public.enforce_task_rate_limit() set search_path = public, pg_temp;
    revoke all on function public.enforce_task_rate_limit() from public, anon, authenticated;
  end if;
end $$;
