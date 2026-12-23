#!/usr/bin/env bash
# 24.12 Merkez #62: Google içerik envanteri SQL'i yerel atılabilir PG'de sentetik veriyle denenir. Canlıya bağlanmaz.
source "$(dirname "$0")/lib.sh"
pg_start
reset_db
SQL="$ROOT/supabase/envanter/google-icerik-envanteri-SALT-OKUNUR.sql"
A=11111111-1111-4111-8111-111111111111
q "create schema storage; create table storage.objects(id uuid default gen_random_uuid() primary key, bucket_id text, name text, owner uuid, metadata jsonb, created_at timestamptz default now());
   create table place_photos_cache(place_id text primary key, photo_urls jsonb not null default '[]', cached_at timestamptz not null default now());
   create table places_search_cache(cache_key text primary key, results jsonb not null default '[]', cached_at timestamptz not null default now());
   insert into storage.objects(bucket_id,name,owner,metadata) select 'place-photos', 'ChIJ'||g||'/'||(g%2)||'.jpg', null, '{\"size\":1000}' from generate_series(1,6) g;
   insert into storage.objects(bucket_id,name,owner,metadata) values ('place-photos','kullanici/yukledi.png','$A','{\"size\":5}'), ('wardrobe','$A/ceket.jpg','$A','{\"size\":7}');
   insert into place_photos_cache values ('ChIJ1','[\"https://x/storage/v1/object/public/place-photos/ChIJ1/1.jpg\"]'),('ChIJ2','[]');
   insert into places_search_cache values ('hotel:moskova:2026-51','[{\"name\":\"A\",\"address\":\"B\",\"phone\":\"C\",\"rating\":4}]');" >/dev/null
before="$(q "select (select count(*) from storage.objects)||'|'||(select count(*) from place_photos_cache)||'|'||(select count(*) from places_search_cache)")"
out="$(P -d t -F ';' -f "$SQL" 2>&1)"; rc=$?
echo "envanter-1 SQL hatasız çalışır ve hiçbir şeyi değiştirmez"
assert_eq "çıkış kodu" 0 "$rc"
assert_eq "satır/dosya sayıları aynı" "$before" "$(q "select (select count(*) from storage.objects)||'|'||(select count(*) from place_photos_cache)||'|'||(select count(*) from places_search_cache)")"
echo "envanter-2 sınıflandırma: Google ile kullanıcı/gardırop ayrılır"
assert_eq "6 Google dosyası" 1 "$(grep -c '^GOOGLE (discover onbellegi);6;' <<<"$out")"
assert_eq "kullanıcı dosyası ELLE BAK" 1 "$(grep -c '^ELLE BAK (google oldugu kanitlanmadi);1;' <<<"$out")"
assert_eq "gardırop ayrı sayılır" 1 "$(grep -c '^wardrobe;1;1$' <<<"$out")"
assert_eq "arama önbelleği telefon/adres/puan sayımı" 1 "$(grep -c '^1;1;1;1;' <<<"$out")"
echo "envanter-3 işlem salt-okunur: yazma denemesi reddedilir"
w="$(P -d t -c "begin transaction read only; delete from places_search_cache; rollback;" 2>&1)"
assert_eq "salt-okunur işlemde silme reddi" 1 "$(grep -c 'read-only transaction' <<<"$w")"
summary
