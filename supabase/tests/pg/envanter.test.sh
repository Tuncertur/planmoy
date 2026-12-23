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
   insert into place_photos_cache values ('ChIJ1','[\"https://jveqmmmzwskgbvkcmgki.supabase.co/storage/v1/object/public/place-photos/ChIJ1/1.jpg\"]'),('ChIJ2','[]'),
     ('ChIJ3','[\"https://jveqmmmzwskgbvkcmgki.supabase.co/storage/v1/object/public/place-photos/ChIJ3/1.jpg\",\"https://jveqmmmzwskgbvkcmgki.supabase.co/storage/v1/object/public/place-photos/ChIJ3/0.jpg\"]');
   insert into storage.objects(bucket_id,name,owner,metadata) values ('place-photos','ChIJ9/0.jpg',null,'{\"size\":3}');
   -- LIKE joker tuzağı: nesne 'ChIJa_b/1.jpg'; önbellek satırı (place_id 'ChIJa_b') başka bir dosyanın adresini ('ChIJaXb/1.jpg') tutuyor.
   -- LIKE ile '_' herhangi bir karakter sayılıp yanlışlıkla GOOGLE olurdu; birebir karşılaştırmada ELLE BAK kalmalı.
   -- Yabancı sunucu tuzağı: aynı yol başka bir sunucudaysa kanıt sayılmaz.
   insert into place_photos_cache values ('ChIJ5','[\"https://baska.example/storage/v1/object/public/place-photos/ChIJ5/1.jpg\"]');
   insert into place_photos_cache values ('ChIJa_b','[\"https://jveqmmmzwskgbvkcmgki.supabase.co/storage/v1/object/public/place-photos/ChIJaXb/1.jpg\"]');
   insert into storage.objects(bucket_id,name,owner,metadata) values ('place-photos','ChIJa_b/1.jpg',null,'{\"size\":3}');
   insert into places_search_cache values ('hotel:moskova:2026-51','[{\"name\":\"A\",\"address\":\"B\",\"phone\":\"C\",\"rating\":4}]');" >/dev/null
before="$(q "select (select count(*) from storage.objects)||'|'||(select count(*) from place_photos_cache)||'|'||(select count(*) from places_search_cache)")"
out="$(P -d t -F ';' -f "$SQL" 2>&1)"; rc=$?
echo "envanter-1 SQL hatasız çalışır ve hiçbir şeyi değiştirmez"
assert_eq "çıkış kodu" 0 "$rc"
assert_eq "satır/dosya sayıları aynı" "$before" "$(q "select (select count(*) from storage.objects)||'|'||(select count(*) from place_photos_cache)||'|'||(select count(*) from places_search_cache)")"
echo "envanter-2 sınıflandırma: yalnız üç kanıtlı dosya GOOGLE; desen tek başına yetmez"
# ChIJ1/1.jpg ve ChIJ3/1.jpg önbellekte adresiyle var → GOOGLE (2). ChIJ2,4,5,6 ve ChIJ9 desene uyuyor ama önbellekte adresi yok → ELLE BAK;
# kullanıcı dosyası da ELLE BAK. Toplam ELLE BAK = 4 (desen, önbellek yok) + ChIJ9 + kullanıcı = 6.
assert_eq "2 Google dosyası (üç kanıt)" 1 "$(grep -c '^GOOGLE (uc kanit);2;0;0;0$' <<<"$out")"
assert_eq "7 dosya ELLE BAK (1 kullanıcı, 1 desen dışı, 7 önbellekte yok; '_' joker tuzağı dahil)" 1 "$(grep -c '^ELLE BAK (google oldugu kanitlanmadi);7;1;1;7$' <<<"$out")"
assert_eq "ELLE BAK dosyaları tek tek listelenir (7 satır)" 7 "$(grep -c '^ELLE BAK;' <<<"$out")"
assert_eq "joker tuzağı dosyası adıyla listede" 1 "$(grep -c '^ELLE BAK;ChIJa_b/1.jpg;onbellekte-yok;' <<<"$out")"
assert_eq "gardırop ayrı sayılır" 1 "$(grep -c '^wardrobe;1;1$' <<<"$out")"
assert_eq "arama önbelleği telefon/adres/puan sayımı" 1 "$(grep -c '^1;1;1;1;' <<<"$out")"
echo "envanter-2b arama önbelleği anahtarı (kullanıcı adresi içerebilir) çıktıya yazılmaz"
assert_eq "anahtarın şehir parçası çıktıda yok" 0 "$(grep -c 'moskova' <<<"$out")"
assert_eq "kategori dağılımı var" 1 "$(grep -c '^hotel;1;1;' <<<"$out")"
echo "envanter-3 işlem salt-okunur: yazma denemesi reddedilir"
w="$(P -d t -c "begin transaction read only; delete from places_search_cache; rollback;" 2>&1)"
assert_eq "salt-okunur işlemde silme reddi" 1 "$(grep -c 'read-only transaction' <<<"$w")"
summary
