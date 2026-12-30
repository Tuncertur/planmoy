#!/usr/bin/env bash
# 24.12 iş emri (Planmoy #62): FARKLI kullanıcılardan eşzamanlı istekler PROJE tavanını aşamaz (0032/0033 gerçek fonksiyonları,
# atılabilir yerel PG). 0032-6 aynı kullanıcının eşzamanlı isteklerini sınar; bu dosya kullanıcılar arası kilidi sınar.
source "$(dirname "$0")/lib.sh"
pg_start
reset_db 0019_user_usage_cost.sql
run_mig 0032_paid_api_guard.sql >/dev/null; run_mig 0033_usage_period.sql >/dev/null
R() { echo "reserve_paid_api('$1','2026-12','discover-search',$2,5,false,0,$3,null,null)"; }
uid() { printf '%08d-0000-4000-8000-%012d' "$1" "$1"; }
for i in $(seq 1 40); do q "insert into auth.users values ('$(uid $i)') on conflict do nothing" >/dev/null; done

echo "esz-1 40 farklı kullanıcı aynı anda, proje tavanı 1.00, istek 0.10 → en fazla 10 izin, toplam 1.00'ı aşmaz"
: > "$PGTMP/p.out"
for i in $(seq 1 40); do ( P -d t -c "select ($(R "$(uid $i)" 0.1 1.0)->>'allowed')" >> "$PGTMP/p.out" ) & done; wait
assert_eq "izinli tam 10" 10 "$(grep -c '^true$' "$PGTMP/p.out")"
assert_eq "proje toplamı 1.00" 1.00 "$(q "select estimated_cost_usd::numeric(10,2) from project_cost_month where month='2026-12'")"
assert_eq "defter = izin sayısı" 10 "$(q "select count(*) from paid_api_ledger where status='reserved'")"
assert_eq "reddedilenlerin kullanıcı sayacı 0" 30 "$(q "select count(*) from user_usage_cost where estimated_cost_usd = 0")"

echo "esz-2 100 $ tavanında (uygulamanın üst sınırı) eşzamanlı 0,035'lik aramalar 100'ü aşmaz"
reset_db 0019_user_usage_cost.sql; run_mig 0032_paid_api_guard.sql >/dev/null; run_mig 0033_usage_period.sql >/dev/null
for i in $(seq 1 40); do q "insert into auth.users values ('$(uid $i)') on conflict do nothing" >/dev/null; done
q "insert into project_cost_month (month, estimated_cost_usd) values ('2026-12', 99.80)" >/dev/null
: > "$PGTMP/p2.out"
for i in $(seq 1 40); do ( P -d t -c "select ($(R "$(uid $i)" 0.035 100)->>'allowed')" >> "$PGTMP/p2.out" ) & done; wait
assert_eq "99,80'den sonra en fazla 5 arama (5×0,035=0,175)" 5 "$(grep -c '^true$' "$PGTMP/p2.out")"
assert_eq "proje toplamı ≤ 100" t "$(q "select estimated_cost_usd <= 100 from project_cost_month where month='2026-12'")"
summary
