-- PLANMOY — Google Places içerik envanteri (24.12 Merkez #62). YALNIZ OKUR: hiçbir satır/dosya silinmez, değişmez.
-- Amaç: silme onayından önce canlıda kalan Google içeriğini (place-photos kovası 873 dosya, place_photos_cache,
-- places_search_cache 48 satır) müşteri gardırobundan ve kendi işletme verimizden ayırmak.
-- Çalıştırma Tuncer'in onayıyla, YALNIZ psql ile (psql değişkeni/\if kullanır; SQL Editor desteklemez). İşlem salt-okunur açılır; yazma denemesi hata verir.
-- Planmoy'un KENDİ Storage kökü: yalnız bu adresle BİREBİR eşleşen önbellek adresi kanıt sayılır
-- (başka sunucudaki aynı yol eşleşmez). psql: \set kova_kok '...' ile değiştirilebilir; varsayılan canlı Planmoy projesi.
\if :{?kova_kok}
\else
\set kova_kok 'https://jveqmmmzwskgbvkcmgki.supabase.co/storage/v1/object/public/place-photos/'
\endif
begin transaction read only;

-- 1) Kova özeti: hangi kovada kaç dosya, ne kadar yer, kim yükledi (owner null = sunucu/Edge Function).
select bucket_id,
       count(*)                                         as dosya,
       pg_size_pretty(sum(coalesce((metadata->>'size')::bigint, 0))) as boyut,
       count(*) filter (where owner is null)             as sunucu_yuklemesi,
       count(*) filter (where owner is not null)         as kullanici_yuklemesi,
       min(created_at) as ilk, max(created_at) as son
from storage.objects
group by bucket_id
order by bucket_id;

-- 2) place-photos sınıflandırması. "GOOGLE" yalnız ÜÇ kanıt birlikteyse: (a) sunucu yüklemesi (owner null),
--    (b) discover'ın yazdığı "<place_id>/<n>.jpg" düzeni, (c) place_photos_cache'te o place_id satırının photo_urls'i
--    BU dosyanın herkese açık yolunu içeriyor (discover yükleyip kendi önbelleğine yazdığı adres). Biri eksikse "ELLE BAK":
--    silme listesine girmez, tek tek incelenir. Desen tek başına kanıt sayılmaz (denetçi a716cb2).
with s as (
  select o.name,
         (o.owner is null)                                         as sunucu,
         (o.name ~ '^[A-Za-z0-9_-]+/[0-9]+\.jpg$')                 as desen,
         exists (select 1 from place_photos_cache c, jsonb_array_elements_text(c.photo_urls) u
                 where c.place_id = split_part(o.name, '/', 1)
                   -- birebir son ek karşılaştırması (LIKE değil: '_' ve '%' joker sayılmaz)
                   and u.value = :'kova_kok' || o.name) as onbellekte
  from storage.objects o
  where o.bucket_id = 'place-photos'
)
select case when sunucu and desen and onbellekte then 'GOOGLE (uc kanit)'
            else 'ELLE BAK (google oldugu kanitlanmadi)' end as sinif,
       count(*) as dosya,
       count(*) filter (where not sunucu)    as kullanici_yuklemesi,
       count(*) filter (where not desen)     as desen_disi,
       count(*) filter (where not onbellekte) as onbellekte_yok
from s
group by 1
order by 1;

-- 2b) "ELLE BAK" dosyalarının TEK TEK listesi ve nedeni (silme listesine girmezler; elle incelenir).
with s as (
  select o.name, o.owner is not null as kullanici, o.created_at,
         not (o.name ~ '^[A-Za-z0-9_-]+/[0-9]+\.jpg$') as desen_disi,
         not exists (select 1 from place_photos_cache c, jsonb_array_elements_text(c.photo_urls) u
                     where c.place_id = split_part(o.name, '/', 1)
                       and u.value = :'kova_kok' || o.name) as onbellekte_yok
  from storage.objects o
  where o.bucket_id = 'place-photos'
)
select 'ELLE BAK' as sinif, name, concat_ws(',', case when kullanici then 'kullanici-yuklemesi' end,
       case when desen_disi then 'desen-disi' end, case when onbellekte_yok then 'onbellekte-yok' end) as neden, created_at
from s
where kullanici or desen_disi or onbellekte_yok
order by name; -- sınırsız: özet sayımla birebir aynı kapsam (place-photos ~873 dosya)

-- 3) Gardırop ve diğer kovalar: Google temizliğinin DOKUNMAYACAĞI veriler (yalnız sayım).
select bucket_id, count(*) as dosya, count(distinct owner) as farkli_kullanici
from storage.objects
where bucket_id <> 'place-photos'
group by bucket_id;

-- 4) place_photos_cache: tümü Google fotoğraf adresi önbelleği; adresler place-photos kovasını mı gösteriyor?
select count(*) as satir,
       count(*) filter (where photo_urls::text like '%/place-photos/%') as kovayi_gosteren,
       count(*) filter (where jsonb_array_length(photo_urls) = 0)       as bos,
       min(cached_at) as ilk, max(cached_at) as son
from place_photos_cache;

-- 5) places_search_cache: Google arama sonucu önbelleği. Hangi alanlar saklanmış (ad/adres/telefon/puan)?
select count(*) as satir,
       count(*) filter (where results::text ilike '%"phone%')   as telefon_iceren,
       count(*) filter (where results::text ilike '%"address%') as adres_iceren,
       count(*) filter (where results::text ilike '%"rating%')  as puan_iceren,
       min(cached_at) as ilk, max(cached_at) as son
from places_search_cache;

-- 6) Arama önbelleği dağılımı: YALNIZ kategori (anahtarın ilk parçası) ve sayı. Anahtarın geri kalanı eski kodda
--    kullanıcının yazdığı adresten oluşabildiği için çıktıya HİÇ yazılmaz (kişisel veri sızmaz).
select split_part(cache_key, ':', 1) as kategori, count(*) as satir, sum(jsonb_array_length(results)) as sonuc,
       min(cached_at) as ilk, max(cached_at) as son
from places_search_cache
group by 1
order by 1;

rollback;
