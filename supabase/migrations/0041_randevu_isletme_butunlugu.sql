-- 0041: Rezervasyon bütünlüğü (Tuncer 29.12 öncelik 3). Hesapsız (anon) ya da girişli biri, bir işletmeye
-- BAŞKA işletmenin hizmetini/çalışanını taşıyan randevu yazabiliyordu (yerel saldırı testi S5b ile bulundu).
-- Bu, takvim/fiyat/çalışan karışıklığına ve başka işletmenin çalışan takvimini doldurmaya yol açar.
-- Kural: hizmet ve çalışan, randevunun işletmesine ait olmalı. Yalnız yeni yazımlar denetlenir; mevcut satırlar
-- değişmez. Geri alma: drop trigger appointments_isletme_butunlugu on appointments.
create or replace function public.appointments_isletme_butunlugu() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
-- security definer: anon RLS ile hizmeti göremeyebilir; denetim sahip yetkisiyle yapılır, istemci çağıramaz.
begin
  if new.service_id is not null and not exists (
       select 1 from services s where s.id = new.service_id and s.business_id = new.business_id) then
    raise exception 'service_not_in_business' using errcode = '23514';
  end if;
  if new.professional_id is not null and not exists (
       select 1 from professionals p where p.id = new.professional_id and p.business_id = new.business_id) then
    raise exception 'professional_not_in_business' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function public.appointments_isletme_butunlugu() from public, anon, authenticated;
drop trigger if exists appointments_isletme_butunlugu on appointments;
create trigger appointments_isletme_butunlugu before insert or update of business_id, service_id, professional_id
  on appointments for each row execute function public.appointments_isletme_butunlugu();
