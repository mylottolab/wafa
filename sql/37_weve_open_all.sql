-- 🚀 37 · 위브 정식 개방 (2026-12-27) — 부름 서버
--   · 수신비서 · 대신 걸기를 모든 계정에 엽니다 (관리자가 하나씩 열어 주던 시험 단계 끝).
--   · 내 070이 없는 분도 「위브 대표 070」으로 대신 걸기를 쓸 수 있습니다.
--   · AI 시간이 있어야 켜지고 걸리는 규칙, 하루 10통 · 같은 번호 2통 · 한 통 3분 한도는 그대로입니다.
--   · 다시 닫으려면:  update public.sec_settings set beta = false;  alter table public.sec_settings alter column beta set default false;
--                     update public.weve_conf set v = '0' where k = 'tel_open';  drop trigger if exists weve_new_user on auth.users;

-- ① 지금 있는 모든 계정 열기 + 새 계정도 처음부터 열림
alter table public.sec_settings alter column beta set default true;
insert into public.sec_settings(account_id, beta) select id, true from auth.users
  on conflict (account_id) do update set beta = true;

create or replace function public._weve_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.sec_settings(account_id, beta) values (new.id, true) on conflict (account_id) do nothing;
  return new;
exception when others then return new;   -- 가입은 어떤 경우에도 막지 않음
end $$;
revoke all on function public._weve_new_user() from public, anon, authenticated;
drop trigger if exists weve_new_user on auth.users;
create trigger weve_new_user after insert on auth.users for each row execute function public._weve_new_user();

-- ② 대신 걸기: 누구나 (내 070 → 없으면 대표 070)
insert into public.weve_conf(k, v) values ('tel_open', '1') on conflict (k) do update set v = '1';

create or replace function public.weve_tel_add(p_to text, p_name text, p_topic text, p_at timestamptz default null, p_ack boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); st sec_settings; ln text; num text := _weve_digits(p_to); t text := btrim(coalesce(p_topic, ''));
        at timestamptz := coalesce(p_at, now()); hr int; v_id uuid; left_s int;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select * into st from sec_settings where account_id = me;
  if st.account_id is null then insert into sec_settings(account_id) values (me) on conflict do nothing; select * into st from sec_settings where account_id = me; end if;
  if not (st.beta or _weve_tel_open(me)) then return jsonb_build_object('ok', false, 'error', 'not_beta'); end if;
  if not coalesce(p_ack, false) and st.tel_notice_at is null then return jsonb_build_object('ok', false, 'error', 'need_ack'); end if;
  ln := _weve_out_line(me);   -- 내 070 → 없으면 위브 대표 070
  if ln is null then return jsonb_build_object('ok', false, 'error', 'no_line'); end if;
  -- 휴대폰 · 지역번호 · 070 만 (긴급 · 특수 · 유료 번호는 안 됨)
  if num !~ '^(01[016789][0-9]{7,8}|0(2|3[1-3]|4[1-4]|5[1-5]|6[1-4])[0-9]{7,8}|070[0-9]{8})$' then
    return jsonb_build_object('ok', false, 'error', 'bad_number'); end if;
  if num = ln then return jsonb_build_object('ok', false, 'error', 'bad_number'); end if;
  if length(t) < 4 then return jsonb_build_object('ok', false, 'error', 'empty'); end if;
  if length(t) > 600 then t := left(t, 600); end if;
  if at < now() - interval '1 minute' then return jsonb_build_object('ok', false, 'error', 'past'); end if;
  if at > now() + interval '7 days' then return jsonb_build_object('ok', false, 'error', 'too_far'); end if;
  -- 시간대 제한 없음 (해외에 있는 분과의 통화 등 — 대표님 결정 2026-12-20)
  if (select count(*) from weve_sched where owner = me and kind = 'tel_call' and status <> 'cancel'
        and created_at > date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'day_limit'); end if;
  if (select count(*) from weve_sched where owner = me and kind = 'tel_call' and status <> 'cancel' and to_number = num
        and created_at > now() - interval '24 hours') >= 2 then
    return jsonb_build_object('ok', false, 'error', 'same_limit'); end if;
  if (select count(*) from weve_sched where owner = me and kind = 'tel_call' and status = 'wait') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
  left_s := coalesce((_interp_left(me) ->> 'total')::int, 0);
  if left_s < 60 then return jsonb_build_object('ok', false, 'error', 'no_balance'); end if;
  if p_ack then update sec_settings set tel_notice_at = coalesce(tel_notice_at, now()) where account_id = me; end if;
  insert into weve_sched(owner, link_id, kind, run_at, topic, to_number, to_name, line_number, tok, status)
  values (me, null, 'tel_call', at, t, num, nullif(left(btrim(coalesce(p_name, '')), 30), ''), ln,
          replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'wait')
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'line', ln, 'now', at <= now() + interval '30 seconds');
end $$;

create or replace function public.weve_tel_info() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'line', (select number from weve_lines where owner = auth.uid() and active and released_at is null order by created_at limit 1),
    'suspended', (select number from weve_lines where owner = auth.uid() and not active and suspended_at is not null and released_at is null order by created_at limit 1),
    'paid_until', (select max(paid_until) from weve_lines where owner = auth.uid() and released_at is null),
    'fee_min', round(_weve_conf_int('line_fee_sec', 540) / 60.0),
    'grace', _weve_conf_int('grace_days', 21),
    'ack',  (select tel_notice_at is not null from sec_settings where account_id = auth.uid()),
    'out',  _weve_out_line(auth.uid()),   -- 내 번호가 없으면 위브 대표 070
    'beta', coalesce((select beta from sec_settings where account_id = auth.uid()), false) or _weve_tel_open(auth.uid()))
$$;
grant execute on function public.weve_tel_info() to authenticated;

select 'weve open all ok' as result,
       (select count(*) from public.sec_settings where beta) as opened_accounts,
       (select v from public.weve_conf where k = 'shared_line') as shared_line;
