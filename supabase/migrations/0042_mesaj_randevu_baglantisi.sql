-- 0042: Randevu mesajının bağlantısı değişmez (Merkez 02.01.2027).
-- Kural açık yazılır ve güncelleme sorgusunun biçiminden bağımsızdır:
--  1) appointment_id, author_id ve created_at sonradan değişmez (tetikleyici, rol ve yetkiden bağımsız).
--  2) UPDATE politikası yeni satırda yazarı ve randevunun tarafı olmayı da ister.
-- Veri değişmez; tekrar çalıştırılabilir. Geri alma:
--   drop trigger appointment_messages_baglanti on appointment_messages; drop function public.appointment_messages_baglanti();
--   drop policy "author edits own message" on appointment_messages;
--   create policy "author edits own message" on appointment_messages for update using (author_id = auth.uid());
create or replace function public.appointment_messages_baglanti() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if new.appointment_id is distinct from old.appointment_id
     or new.author_id is distinct from old.author_id
     or new.created_at is distinct from old.created_at then
    raise exception 'message_link_immutable' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function public.appointment_messages_baglanti() from public, anon, authenticated;
drop trigger if exists appointment_messages_baglanti on appointment_messages;
create trigger appointment_messages_baglanti before update on appointment_messages
  for each row execute function public.appointment_messages_baglanti();

drop policy if exists "author edits own message" on appointment_messages;
create policy "author edits own message" on appointment_messages
  for update using (author_id = auth.uid())
  with check (
    author_id = auth.uid()
    and appointment_id in (
      select a.id from appointments a
      where a.owner_id = auth.uid()
         or a.business_id in (select id from businesses where owner_id = auth.uid())
    )
  );
