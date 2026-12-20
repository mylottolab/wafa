-- =====================================================================
-- 18_secretary_billing_burum.sql  (2026-12-20) · 부름 Supabase 에서 Run
--   위브 요금 안내에 「부름 이용권」도 알아보게 합니다(17 의 sec_billing 에 burum_plan 더하기).
--   부름 이용권에는 AI 시간이 들어 있지 않아, 위브는 구매한 「AI 통역 시간」을 씁니다.
--   다시 돌려도 안전합니다.
-- =====================================================================
create or replace function public.sec_billing() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); l jsonb; v_ppo text; v_min int; v_wafa text; v_burum boolean := false;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  l := _interp_left(me);
  select p.name_ko, p.interp_min into v_ppo, v_min
    from ppo_subs s join ppo_plans p on p.code = s.plan_code
   where s.account_id = me and _ppo_active(me) limit 1;
  select product into v_wafa from wafa_subs
   where user_id = me and status in ('active', 'grace', 'canceled') and expires_at > now() limit 1;
  begin
    select coalesce(b.active, false) into v_burum from my_plan_burum() b limit 1;
  exception when others then v_burum := false;
  end;
  return jsonb_build_object('ok', true, 'ppo_plan', v_ppo, 'ppo_plan_min', v_min, 'wafa_plan', v_wafa,
    'burum_plan', coalesce(v_burum, false),
    'plan_left', coalesce((l->>'plan')::int, 0), 'wallet_left', coalesce((l->>'wallet')::int, 0),
    'total_left', coalesce((l->>'total')::int, 0));
end $$;
revoke all on function public.sec_billing() from public, anon;
grant execute on function public.sec_billing() to authenticated;

select 'secretary billing burum ok' as result;
