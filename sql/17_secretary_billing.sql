-- =====================================================================
-- 17_secretary_billing.sql  (2026-12-20) · 부름 Supabase 에서 Run
--   위브 화면의 요금 안내 — 「현재 이용 중인 ○○ 요금제에서 다음과 같이 차감됩니다」
--   sec_billing() → { ppo_plan, ppo_plan_min, wafa_plan, plan_left, wallet_left, total_left }
--     ppo_plan    : 폰플러스원 요금제 이름(가입 중일 때) · ppo_plan_min: 그 요금제의 달마다 AI 시간(분)
--     wafa_plan   : 와파 구독 상품(wafa_1m · wafa_3m · wafa_6m · wafa_12m, 가입 중일 때)
--     plan_left   : 요금제 이번 달 남은 AI 시간(초) · wallet_left: 따로 산 AI 시간(초)
--   빼는 순서는 통역과 같습니다: 요금제 이번 달 AI 시간 → 다 쓰면 산 AI 시간 (_interp_charge · ppo_use)
--   다시 돌려도 안전합니다.
-- =====================================================================
create or replace function public.sec_billing() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); l jsonb; v_ppo text; v_min int; v_wafa text;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  l := _interp_left(me);
  select p.name_ko, p.interp_min into v_ppo, v_min
    from ppo_subs s join ppo_plans p on p.code = s.plan_code
   where s.account_id = me and _ppo_active(me) limit 1;
  select product into v_wafa from wafa_subs
   where user_id = me and status in ('active', 'grace', 'canceled') and expires_at > now() limit 1;
  return jsonb_build_object('ok', true, 'ppo_plan', v_ppo, 'ppo_plan_min', v_min, 'wafa_plan', v_wafa,
    'plan_left', coalesce((l->>'plan')::int, 0), 'wallet_left', coalesce((l->>'wallet')::int, 0),
    'total_left', coalesce((l->>'total')::int, 0));
end $$;
revoke all on function public.sec_billing() from public, anon;
grant execute on function public.sec_billing() to authenticated;

select 'secretary billing ok' as result;
