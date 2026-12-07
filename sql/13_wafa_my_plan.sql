-- =====================================================================
-- 13 · 와파 구독도 「별칭 전화」 이용권으로 인정 (2026-12-07) — 부름 서버 SQL Editor 에서 한 번 Run
--   문제: 와파 앱의 연락처(별칭 전화) 화면은 부름 이용권(my_plan)을 봅니다.
--         그래서 와파를 구독 중인 분도 「이용권이 끝났습니다 · 받기만 됩니다」가 뜨고 별칭 전화가 막힐 수 있었습니다.
--   고침: my_plan = 부름 이용권 또는 폰플러스원 요금제 또는 **와파 구독(쓸 수 있는 기간 안)** 이면 쓸 수 있음.
--   ppo_04_gates.sql 이 만든 my_plan_burum(부름 원래 함수)을 그대로 씁니다. 표는 바꾸지 않습니다. 여러 번 돌려도 안전.
--   맨 아래 'wafa my_plan ok' 가 나오면 끝.
-- =====================================================================
do $$
begin
  if to_regprocedure('public.my_plan_burum()') is null then
    raise exception 'my_plan_burum 이 없습니다 — 폰플러스원 ppo_04_gates.sql 을 먼저 Run 해 주세요.';
  end if;
end $$;

create or replace function public.my_plan()
returns table(state text, active boolean, until timestamptz, trial_until timestamptz, bonus_ready boolean)
language sql stable security definer set search_path = public as $b$
  with b as (select * from public.my_plan_burum() limit 1),
       p as (select s.store_until + make_interval(months => s.bonus_months) as p_until
               from public.ppo_subs s
              where s.account_id = auth.uid()
                and now() < s.store_until + make_interval(months => s.bonus_months)),
       w as (select ws.expires_at as w_until
               from public.wafa_subs ws
              where ws.user_id = auth.uid()
                and ws.status in ('active', 'grace', 'canceled')
                and ws.expires_at > now())
  select case when p.p_until is not null or w.w_until is not null then 'paid' else b.state end,
         coalesce(p.p_until is not null, false) or coalesce(w.w_until is not null, false) or coalesce(b.active, false),
         greatest(p.p_until, w.w_until, b.until),
         b.trial_until,
         case when p.p_until is not null or w.w_until is not null then false else b.bonus_ready end
    from b left join p on true left join w on true;
$b$;
grant execute on function public.my_plan() to authenticated, service_role;

select 'wafa my_plan ok' as result;
