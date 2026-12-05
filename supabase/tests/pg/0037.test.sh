#!/usr/bin/env bash
source "$(dirname "$0")/lib.sh"
pg_start
reset_db 0001_core_schema.sql
U1=11111111-1111-4111-8111-111111111111
q "insert into tasks(user_id,title) values ('$U1','eski gorev')" >/dev/null
run_mig 0037_tasks_plan.sql >/dev/null; assert_eq "0037 basarili" 0 "$?"
run_mig 0037_tasks_plan.sql >/dev/null; assert_eq "0037 idempotent" 0 "$?"
echo "0037-1 eski satir korunur, yeni sutunlar bos"
assert_eq "eski satir" "eski gorev||" "$(q "select title||'|'||coalesce(duration_min::text,'')||'|'||coalesce(due_at::text,'') from tasks")"
echo "0037-2 sure siniri"
r=$(q "insert into tasks(user_id,title,duration_min) values ('$U1','x',4)" >/dev/null 2>&1 && echo kabul || echo red); assert_eq "4 dk red" red "$r"
r=$(q "insert into tasks(user_id,title,duration_min) values ('$U1','x',721)" >/dev/null 2>&1 && echo kabul || echo red); assert_eq "721 dk red" red "$r"
r=$(q "insert into tasks(user_id,title,duration_min,due_at,planned_start) values ('$U1','x',45,now()+interval '1 day',now())" >/dev/null 2>&1 && echo kabul || echo red); assert_eq "45 dk kabul" kabul "$r"
echo "0037-3 RLS hala acik"
assert_eq "rls" t "$(q "select relrowsecurity from pg_class where relname='tasks'")"
echo "0037-4 hesaplar arasi: RLS baska kullanicinin gorevini okutmaz/guncelletmez"
U2=22222222-2222-4222-8222-222222222222
q "insert into tasks(user_id,title) values ('$U2','baskasinin gorevi')" >/dev/null
q "create or replace function auth.uid() returns uuid language sql stable as \$\$ select nullif(current_setting('t.uid', true),'')::uuid \$\$;
   grant usage on schema public, auth to authenticated; grant select, update on tasks to authenticated; grant execute on function auth.uid() to authenticated;" >/dev/null
assert_eq "U1 yalniz kendi satirlari" 0 "$(P -d t -c "set t.uid='$U1'; set role authenticated; select count(*) from tasks where user_id='$U2'" | tail -1)"
P -d t -c "set t.uid='$U1'; set role authenticated; update tasks set planned_start=now() where title='baskasinin gorevi'" >/dev/null 2>&1
assert_eq "U2 gorevi degismedi" "" "$(q "select coalesce(planned_start::text,'') from tasks where user_id='$U2'")"
echo "0037-5 plan_accept: tek islem, tekrar yazmaz, baskasinin gorevine yazmaz"
q "grant select, insert on calendar_reminders to authenticated; grant select on appointments, events, businesses to authenticated; grant usage on schema public to authenticated;" >/dev/null
TA=$(q "insert into tasks(user_id,title,duration_min) values ('$U1','kabul gorevi',30) returning id")
TB=$(q "select id from tasks where user_id='$U2' limit 1")
A() { P -d t -c "set t.uid='$1'; set role authenticated; select plan_accept('$2', ${3:-date_trunc('hour', now()) + interval '2 days'})" 2>&1 | tail -1; }
assert_eq "ilk kabul" ok "$(A $U1 $TA)"
assert_eq "hatirlatici 1" 1 "$(q "select count(*) from calendar_reminders where user_id='$U1' and title='kabul gorevi'")"
assert_eq "ikinci kabul yazmaz" not-available "$(A $U1 $TA)"
assert_eq "hatirlatici hala 1" 1 "$(q "select count(*) from calendar_reminders where user_id='$U1' and title='kabul gorevi'")"
assert_eq "baskasinin gorevi" not-available "$(A $U1 $TB)"
assert_eq "U2 hatirlatici yok" 0 "$(q "select count(*) from calendar_reminders where user_id='$U2'")"
echo "0037-6 kabul aninda takvim yeniden denetlenir: cakisma/gecmis yazilmaz"
T3=$(q "insert into tasks(user_id,title,duration_min) values ('$U1','cakisan',60) returning id")
assert_eq "baska planli gorevle cakisma" conflict "$(A $U1 $T3 "date_trunc('hour', now()) + interval '2 days 15 minutes'")"
q "set session_replication_role = replica; insert into appointments(business_id,professional_id,service_id,customer_name,customer_email,owner_id,starts_at,ends_at,status) values (gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),'m','m@x','$U1', date_trunc('hour', now()) + interval '3 days', date_trunc('hour', now()) + interval '3 days 2 hours','confirmed')" >/dev/null
assert_eq "randevuyla cakisma" conflict "$(A $U1 $T3 "date_trunc('hour', now()) + interval '3 days 1 hour'")"
q "set session_replication_role = replica; insert into events(owner_id,title,location,starts_at) values ('$U1','e','l', date_trunc('hour', now()) + interval '4 days')" >/dev/null
assert_eq "etkinlikle cakisma" conflict "$(A $U1 $T3 "date_trunc('hour', now()) + interval '4 days 30 minutes'")"
assert_eq "gecmis saat" past "$(A $U1 $T3 "now() - interval '1 hour'")"
assert_eq "cakismada hicbir sey yazilmadi" "0|" "$(q "select (select count(*) from calendar_reminders where title='cakisan')||'|'||coalesce((select planned_start::text from tasks where id='$T3'),'')")"
assert_eq "bos saatte kabul" ok "$(A $U1 $T3 "date_trunc('hour', now()) + interval '5 days'")"
echo "0037-7 plan blogu bitmis acik gorev yeniden planlanir; suren plan degismez"
T4=$(q "insert into tasks(user_id,title,duration_min,planned_start) values ('$U1','kacan',30, now() - interval '2 days') returning id")
assert_eq "kacan gorev yeniden planlandi" ok "$(A $U1 $T4 "date_trunc('hour', now()) + interval '6 days'")"
T5=$(q "insert into tasks(user_id,title,duration_min,planned_start) values ('$U1','biten plan',30, now() - interval '1 hour') returning id")
assert_eq "1 saat once baslamis 30 dk plan yeniden planlanir" ok "$(A $U1 $T5 "date_trunc('hour', now()) + interval '7 days'")"
T6=$(q "insert into tasks(user_id,title,duration_min,planned_start) values ('$U1','suren plan',60, now() - interval '10 minutes') returning id")
assert_eq "suren plan yeniden yazilmaz" not-available "$(A $U1 $T6 "date_trunc('hour', now()) + interval '8 days'")"
q "revoke insert on calendar_reminders from authenticated" >/dev/null
TC=$(q "insert into tasks(user_id,title) values ('$U1','atomik') returning id")
A $U1 $TC >/dev/null
assert_eq "hatirlatici yazilamazsa isaret de geri alinir" "" "$(q "select coalesce(planned_start::text,'') from tasks where id='$TC'")"
r=$(P -d t -c "set role anon; select plan_accept('$TA', now())" >/dev/null 2>&1 && echo kabul || echo red); assert_eq "anon red" red "$r"
summary
