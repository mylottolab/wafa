-- =====================================================================
-- 16_secretary_balance.sql  (2026-12-20) · 부름 Supabase 에서 Run
--   위브가 「남은 AI 시간」을 볼 때 산 시간(interp_wallet)만이 아니라
--   폰플러스원 요금제에 든 이번 달 AI 시간까지 합쳐서 봅니다(_interp_left · ppo_05 와 같은 셈).
--   통화 중 시간 빼기(interp_open · _interp_charge)는 이미 합쳐서 셉니다 — 화면 · 켜기 확인만 맞춥니다.
--   다시 돌려도 안전합니다.
-- =====================================================================
do $$ begin
  if to_regprocedure('public._interp_left(uuid)') is null then
    raise exception '멈춤: _interp_left 가 없습니다(폰플러스원 ppo_05 먼저). 아무것도 바꾸지 않았습니다.';
  end if;
end $$;

create or replace function public.sec_get() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'settings', coalesce((select to_jsonb(s) - 'account_id' from sec_settings s where s.account_id = auth.uid()),
                         jsonb_build_object('is_on', false, 'mode', 'always', 'voice', 'marin', 'keep_days', 30, 'beta', false)),
    'rules', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'link_id', r.link_id, 'label', r.label,
                         'tell', r.tell, 'ask', r.ask, 'finish', r.finish, 'urgent_ring', r.urgent_ring) order by r.kind, r.created_at)
                       from sec_rules r where r.account_id = auth.uid()), '[]'::jsonb),
    'seconds_left', coalesce((_interp_left(auth.uid())->>'total')::int, 0),
    'unseen', (select count(*) from sec_calls c where c.owner = auth.uid() and c.seen_at is null and c.ended_at is not null))
$$;

create or replace function public.sec_set(p_on boolean, p_mode text default null, p_name text default null,
                                          p_voice text default null, p_greeting text default null, p_keep int default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); s sec_settings;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  insert into sec_settings(account_id) values (me) on conflict (account_id) do nothing;
  select * into s from sec_settings where account_id = me;
  if p_on and not s.beta then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_on and coalesce((_interp_left(me)->>'total')::int, 0) < 30 then
    return jsonb_build_object('ok', false, 'error', 'no_balance'); end if;
  update sec_settings set
    is_on    = coalesce(p_on, is_on),
    mode     = case when p_mode in ('always', 'noanswer') then p_mode else mode end,
    my_name  = case when p_name is not null then left(nullif(trim(p_name), ''), 30) else my_name end,
    voice    = case when p_voice in ('marin', 'cedar', 'alloy', 'ash', 'coral', 'sage', 'verse') then p_voice else voice end,
    greeting = case when p_greeting is not null then left(nullif(trim(p_greeting), ''), 200) else greeting end,
    keep_days = coalesce(least(30, greatest(1, p_keep)), keep_days),
    updated_at = now()
  where account_id = me;
  return jsonb_build_object('ok', true) || (select to_jsonb(x) - 'account_id' from sec_settings x where account_id = me);
end $$;

create or replace function public.sec_peer(p_link uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((
    select jsonb_build_object('on', true, 'mode', s.mode,
             'vip', exists (select 1 from sec_rules r where r.account_id = o.account_id and r.kind = 'vip' and r.link_id = p_link))
      from link_sides me
      join link_sides o on o.link_id = me.link_id and o.account_id <> me.account_id
      join sec_settings s on s.account_id = o.account_id and s.is_on
     where me.link_id = p_link and me.account_id = auth.uid()
       and coalesce((_interp_left(o.account_id)->>'total')::int, 0) >= 30
     limit 1), jsonb_build_object('on', false))
$$;

select 'secretary balance ok' as result;
