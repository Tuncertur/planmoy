#!/usr/bin/env bash
source "$(dirname "$0")/lib.sh"
pg_start
reset_db 0005_user_preferences.sql
U1=11111111-1111-4111-8111-111111111111
q "insert into user_preferences(user_id) values ('$U1')" >/dev/null
run_mig 0038_ai_explain_opt_in.sql >/dev/null; assert_eq "0038 basarili" 0 "$?"
run_mig 0038_ai_explain_opt_in.sql >/dev/null; assert_eq "0038 idempotent" 0 "$?"
echo "0038-1 varsayilan KAPALI (mevcut satir dahil)"
assert_eq "mevcut satir kapali" f "$(q "select ai_explain_opt_in from user_preferences where user_id='$U1'")"
r=$(q "insert into user_preferences(user_id,ai_explain_opt_in) values ('22222222-2222-4222-8222-222222222222',null)" >/dev/null 2>&1 && echo kabul || echo red); assert_eq "null red" red "$r"
summary
