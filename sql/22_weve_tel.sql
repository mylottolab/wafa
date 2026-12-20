-- =====================================================================
-- 위브앱 — 22 AI 송신비서: 위브가 일반 전화로 대신 걸기 (2026-12-20) · 부름 Supabase
--   손님 몫 「위브 전용 070」(weve_lines)으로 상대 휴대폰 · 일반 전화에 겁니다.
--   흐름: weve_tel_add(예약) → 1분마다 tel_tick() 또는 [지금 걸기] → 함수 weve-phone {act:'dial'}
--        → 한국AI통신 발신 API(From=손님 070) → 상대가 받으면 VoiceML <Dial><Sip> 로 오픈AI 연결
--        → 오픈AI 웹훅 → weve-phone 이 「건 전화」로 알아보고 용건 지시문으로 받음 → 끝나면 요약 · 알림
--   ⚠ 19 · 20 을 먼저 돌린 뒤 Run. 다시 돌려도 안전합니다. 맨 아래 'weve tel ok'
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 예약 표에 「일반 전화 걸기」 넣기
alter table public.weve_sched alter column link_id drop not null;
alter table public.weve_sched drop constraint if exists weve_sched_kind_check;
alter table public.weve_sched add constraint weve_sched_kind_check check (kind in ('msg', 'remind', 'ai_call', 'tel_call'));
alter table public.weve_sched drop constraint if exists weve_sched_status_check;
alter table public.weve_sched add constraint weve_sched_status_check
  check (status in ('wait', 'ringing', 'dialing', 'bridging', 'talking', 'done', 'missed', 'busy', 'declined', 'cancel', 'fail'));
alter table public.weve_sched add column if not exists to_number   text;   -- 걸 번호(숫자만, 국내 형식)
alter table public.weve_sched add column if not exists to_name     text;   -- 상대 이름(위브가 부를 이름)
alter table public.weve_sched add column if not exists line_number text;   -- 이 통화에 쓴 손님 070
alter table public.weve_sched add column if not exists kat_call_id text;   -- 한국AI통신 통화 ID(CA…)
alter table public.weve_sched add column if not exists tok         text;   -- 한국AI통신이 우리 함수를 부를 때 쓰는 일회용 표
alter table public.weve_sched add column if not exists bridged_at  timestamptz;
create index if not exists weve_sched_bridge on public.weve_sched (bridged_at) where status = 'bridging';

-- 「070으로 표시됩니다」 안내를 읽고 동의한 때
alter table public.sec_settings add column if not exists tel_notice_at timestamptz;

-- 번호 정리: 숫자만 · +82 → 0
create or replace function public._weve_digits(p text) returns text language sql immutable as $$
  select case when d like '82%' then '0' || substr(d, 3) else d end
    from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) z
$$;

-- 걸기 예약 (p_at 이 비면 지금 바로)
create or replace function public.weve_tel_add(p_to text, p_name text, p_topic text, p_at timestamptz default null, p_ack boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); st sec_settings; ln text; num text := _weve_digits(p_to); t text := btrim(coalesce(p_topic, ''));
        at timestamptz := coalesce(p_at, now()); hr int; v_id uuid; left_s int;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select * into st from sec_settings where account_id = me;
  if st.account_id is null or not st.beta then return jsonb_build_object('ok', false, 'error', 'not_beta'); end if;
  if not coalesce(p_ack, false) and st.tel_notice_at is null then return jsonb_build_object('ok', false, 'error', 'need_ack'); end if;
  select number into ln from weve_lines where owner = me and active order by created_at limit 1;
  if ln is null then return jsonb_build_object('ok', false, 'error', 'no_line'); end if;
  -- 휴대폰 · 지역번호 · 070 만 (긴급 · 특수 · 유료 번호는 안 됨)
  if num !~ '^(01[016789][0-9]{7,8}|0(2|3[1-3]|4[1-4]|5[1-5]|6[1-4])[0-9]{7,8}|070[0-9]{8})$' then
    return jsonb_build_object('ok', false, 'error', 'bad_number'); end if;
  if num = ln then return jsonb_build_object('ok', false, 'error', 'bad_number'); end if;
  if length(t) < 4 then return jsonb_build_object('ok', false, 'error', 'empty'); end if;
  if length(t) > 600 then t := left(t, 600); end if;
  if at < now() - interval '1 minute' then return jsonb_build_object('ok', false, 'error', 'past'); end if;
  if at > now() + interval '7 days' then return jsonb_build_object('ok', false, 'error', 'too_far'); end if;
  hr := extract(hour from at at time zone 'Asia/Seoul');
  if hr < 9 or hr >= 20 then return jsonb_build_object('ok', false, 'error', 'hours'); end if;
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

-- 내 「일반 전화 걸기」 목록 (최근 30일)
create or replace function public.weve_tel_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'at', run_at, 'to', to_number, 'name', to_name, 'topic', topic,
           'status', status, 'note', note, 'line', line_number) order by run_at desc), '[]'::jsonb)
    from (select * from weve_sched where owner = auth.uid() and kind = 'tel_call' and created_at > now() - interval '30 days'
           order by run_at desc limit 50) z
$$;

-- 내 설정: 070 번호 · 안내 동의 여부
create or replace function public.weve_tel_info() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'line', (select number from weve_lines where owner = auth.uid() and active order by created_at limit 1),
    'ack',  (select tel_notice_at is not null from sec_settings where account_id = auth.uid()),
    'beta', coalesce((select beta from sec_settings where account_id = auth.uid()), false))
$$;

-- 1분마다: 때가 된 걸기 → 함수에 「걸어라」 · 오래 멈춘 것 정리
create or replace function public.tel_tick() returns int
language plpgsql volatile security definer set search_path = public as $$
declare j weve_sched; n int := 0;
begin
  update weve_sched set status = 'fail', note = coalesce(note, '연결 시간 초과'), done_at = now()
   where kind = 'tel_call' and status in ('dialing', 'bridging') and coalesce(bridged_at, rang_at, run_at) < now() - interval '10 minutes';
  update weve_sched set status = 'done', done_at = now()
   where kind = 'tel_call' and status = 'talking' and coalesce(bridged_at, run_at) < now() - interval '15 minutes';
  for j in select * from weve_sched where kind = 'tel_call' and status = 'wait' and run_at <= now() order by run_at limit 10 loop
    -- 밤 · 이른 아침이 되어 버렸으면 걸지 않음
    if extract(hour from now() at time zone 'Asia/Seoul') not between 9 and 19 then
      update weve_sched set status = 'fail', note = '걸 수 있는 시간(9시~20시)이 지나 걸지 않았어요', done_at = now() where id = j.id;
      continue;
    end if;
    perform net.http_post(
      url := 'https://azredlrnvsssfjytaotb.supabase.co/functions/v1/weve-phone',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body := jsonb_build_object('act', 'dial', 'job', j.id));
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function public.weve_tel_add(text, text, text, timestamptz, boolean), public.weve_tel_list(), public.weve_tel_info() from public, anon;
grant execute on function public.weve_tel_add(text, text, text, timestamptz, boolean), public.weve_tel_list(), public.weve_tel_info() to authenticated;
revoke all on function public.tel_tick(), public._weve_digits(text) from public, anon, authenticated;
grant execute on function public._weve_digits(text) to service_role;
grant execute on function public._interp_left(uuid) to service_role;

do $$ begin perform cron.unschedule(jobid) from cron.job where jobname = 'weve-tel'; end $$;
select cron.schedule('weve-tel', '* * * * *', 'select public.tel_tick()');

select 'weve tel ok' as result;
