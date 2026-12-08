#!/usr/bin/env bash
source "$(dirname "$0")/lib.sh"
pg_start
M=0039_age_attestation.sql
A=11111111-1111-4111-8111-111111111111
B=22222222-2222-4222-8222-222222222222
reset_db
q "create or replace function auth.uid() returns uuid language sql stable as \$\$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid \$\$; grant usage on schema auth to anon, authenticated;" >/dev/null
echo "0039-1 tablo olusur, RLS acik, idempotent"
run_mig $M >/dev/null; assert_eq "migration basarili" 0 "$?"
run_mig $M >/dev/null; assert_eq "ikinci calistirma basarili" 0 "$?"
assert_eq "RLS acik, politika 3" "t|3" "$(q "select relrowsecurity from pg_class where relname='user_age_attestations'")|$(q "select count(*) from pg_policies where tablename='user_age_attestations'")"
as(){ local who="$1"; shift; if [ "$who" = anon ]; then P -d t -c "set role anon; $*" 2>&1; else P -d t -c "set role authenticated; set request.jwt.claim.sub='$who'; $*" 2>&1; fi; }
rej(){ if as "$@" >/dev/null 2>&1; then echo "kabul"; else echo "red"; fi; }
echo "0039-2 kullanici yalniz kendi satirini yazar"
assert_eq "kendi 16 beyani kabul" kabul "$(rej $A "insert into user_age_attestations(user_id,min_age,consent_version) values ('$A',16,'v2')")"
assert_eq "baskasi adina beyan reddedilir" red "$(rej $A "insert into user_age_attestations(user_id,min_age,consent_version) values ('$B',18,'v2')")"
assert_eq "anon yazamaz" red "$(rej anon "insert into user_age_attestations(user_id,min_age,consent_version) values ('$B',18,'v2')")"
assert_eq "gecersiz esik (13) reddedilir" red "$(rej $B "insert into user_age_attestations(user_id,min_age,consent_version) values ('$B',13,'v2')")"
assert_eq "gecersiz esik (21) reddedilir" red "$(rej $B "insert into user_age_attestations(user_id,min_age,consent_version) values ('$B',21,'v2')")"
assert_eq "bos surum reddedilir" red "$(rej $B "insert into user_age_attestations(user_id,min_age,consent_version) values ('$B',18,'')")"
echo "0039-3 okuma ve guncelleme yalniz sahibine"
assert_eq "sahibi kendi satirini gorur" 16 "$(as $A "select min_age from user_age_attestations" | tail -1)"
assert_eq "baskasi satiri goremez" 0 "$(as $B "select count(*) from user_age_attestations" | tail -1)"
assert_eq "anon okuyamaz" red "$(rej anon "select count(*) from user_age_attestations")"
as $B "update user_age_attestations set min_age=18 where user_id='$A'" >/dev/null
assert_eq "baskasinin guncellemesi etkisiz" 16 "$(q "select min_age from user_age_attestations where user_id='$A'")"
as $A "update user_age_attestations set min_age=18, attested_at='2000-01-01' where user_id='$A'" >/dev/null
assert_eq "sahibi 18 beyanina yukseltir" 18 "$(q "select min_age from user_age_attestations where user_id='$A'")"
assert_eq "beyan zamani istemciden alinmaz" t "$(q "select attested_at > now() - interval '1 minute' from user_age_attestations where user_id='$A'")"
assert_eq "satir sahibini degistiremez" red "$(rej $A "update user_age_attestations set user_id='$B' where user_id='$A'")"
assert_eq "istemci silemez" red "$(rej $A "delete from user_age_attestations where user_id='$A'")"
echo "0039-4 hesap silinince kayit da silinir"
q "delete from auth.users where id='$A'" >/dev/null
assert_eq "cascade" 0 "$(q "select count(*) from user_age_attestations")"
summary
