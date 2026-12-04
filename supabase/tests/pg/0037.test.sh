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
summary
