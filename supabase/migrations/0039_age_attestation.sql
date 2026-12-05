-- 0039 (HAZIRLANDI, UYGULANMADI): yaş beyanının sunucu kaydı (Y-G6).
-- Bugüne kadar yaş beyanı yalnız cihazda (localStorage) tutuluyordu; sunucu, kullanıcının hangi yaş eşiğini
-- beyan ettiğini bilmiyordu. Bu tablo YALNIZ beyan edilen eşiği (16 veya 18), zamanını ve onay metni sürümünü tutar.
-- Doğum tarihi, yaş, kimlik belgesi TUTULMAZ (veri minimizasyonu). Bu bir BEYAN kaydıdır; yaş doğrulaması değildir.
-- ai-suggest bu kaydı yalnız 18 altı / beyanlı yetişkin ayrımı için okur; beyan doğrulama sayılmaz ve dış yapay zekâyı açmaz.
-- Kullanıcı yalnız kendi satırını görür/yazar; hesap silinince satır cascade ile silinir.
-- Geri alma: drop table user_age_attestations;

create table if not exists user_age_attestations (
  user_id uuid primary key references auth.users(id) on delete cascade,
  min_age smallint not null check (min_age in (16, 18)),
  consent_version text not null check (length(consent_version) between 1 and 40),
  attested_at timestamptz not null default now()
);
alter table user_age_attestations enable row level security;

drop policy if exists user_age_attestations_select_own on user_age_attestations;
create policy user_age_attestations_select_own on user_age_attestations
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists user_age_attestations_insert_own on user_age_attestations;
create policy user_age_attestations_insert_own on user_age_attestations
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists user_age_attestations_update_own on user_age_attestations;
create policy user_age_attestations_update_own on user_age_attestations
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Beyan zamanı istemciden alınmaz: her yazmada sunucu saati.
create or replace function user_age_attestations_stamp() returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.attested_at := now();
  return new;
end;
$$;
drop trigger if exists user_age_attestations_stamp on user_age_attestations;
create trigger user_age_attestations_stamp before insert or update on user_age_attestations
  for each row execute function user_age_attestations_stamp();

revoke all on user_age_attestations from anon;
revoke delete, truncate on user_age_attestations from authenticated;
grant select, insert, update on user_age_attestations to authenticated;
