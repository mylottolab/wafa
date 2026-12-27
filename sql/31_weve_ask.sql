-- =====================================================================
-- 🌱 31 · 말로 부르기 + 승인하고 대신 걸기 (2026-12-27) — 부름 서버(azredlrnvsssfjytaotb)
--   중고폰 부활 8번 「말로 부르기」 · 와파 위브:
--     말하기(16개 언어) → weve-ask 함수가 알아듣고 정리 → 「승인 카드」(누구에게 · 언제 · 전할 말 · 말해도 되는 것)
--     → [승인하고 걸기] → weve_tel_add2 → 1분 안에 weve-phone 이 070으로 대신 걸고 → 끝나면 내 언어로 요약 · 알림
--   · 내 070 이 없으면 「위브 대표 070」(weve_conf.shared_line)으로 겁니다 — 상대가 그 번호로 다시 걸면 위브가 받아 전해 줌
--   · 누구나 쓰게 열기: weve_conf.tel_open = '1' (닫으려면 '0' → 예전처럼 시험 계정만)
--   ⚠ 19 · 20 · 22 · 23 을 먼저 돌린 뒤 Run. 다시 돌려도 안전. 맨 아래 'weve ask ok'
-- =====================================================================
insert into public.weve_conf(k, v) values ('tel_open', '1'), ('shared_line', ''), ('ask_day_limit', '40') on conflict (k) do nothing;
-- 대표 070 넣기(숫자만, 여러 개는 쉼표로 · sql/32):  update public.weve_conf set v = '070XXXXXXXX,070YYYYYYYY' where k = 'shared_line';

alter table public.weve_sched add column if not exists ulang      text;   -- 부탁한 분의 언어(요약을 이 언어로)
alter table public.weve_sched add column if not exists allow_info text;   -- 위브가 상대에게 말해도 되는 것(승인 카드)
alter table public.weve_sched add column if not exists req_text   text;   -- 처음 부탁한 말(그 사람 언어 그대로)
alter table public.weve_sched add column if not exists approved_at timestamptz;

-- 말로 부르기 횟수(하루 한도) — 함수만 씀
create table if not exists public.weve_ask_log (
  id bigserial primary key,
  owner uuid not null,
  at timestamptz not null default now(),
  intent text
);
create index if not exists weve_ask_log_owner on public.weve_ask_log(owner, at);
alter table public.weve_ask_log enable row level security;
revoke all on public.weve_ask_log from anon, authenticated;
grant all on public.weve_ask_log to service_role;
grant usage, select on sequence public.weve_ask_log_id_seq to service_role;

create or replace function public._weve_ask_ok(p_user uuid) returns boolean
language plpgsql volatile security definer set search_path = public as $$
begin
  if (select count(*) from weve_ask_log where owner = p_user and at > now() - interval '24 hours') >= _weve_conf_int('ask_day_limit', 40) then return false; end if;
  insert into weve_ask_log(owner) values (p_user);
  return true;
end $$;

-- 대신 걸기를 쓸 수 있는지(열려 있거나 시험 계정)
create or replace function public._weve_tel_open(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select v from weve_conf where k = 'tel_open'), '0') = '1'
      or coalesce((select beta from sec_settings where account_id = p_user), false)
$$;

-- 이 사람이 걸 때 쓸 070 (내 번호 → 없으면 대표 번호)
create or replace function public._weve_out_line(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select number from weve_lines where owner = p_user and active order by created_at limit 1),
                  nullif((select v from weve_conf where k = 'shared_line'), ''))
$$;

-- 승인하고 걸기
create or replace function public.weve_tel_add2(p_to text, p_name text, p_topic text, p_allow text default null, p_lang text default 'ko',
                                                p_myname text default null, p_req text default null, p_at timestamptz default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); ln text; num text := _weve_digits(p_to); t text := btrim(coalesce(p_topic, ''));
        at timestamptz := coalesce(p_at, now()); v_id uuid; left_s int;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if not _weve_tel_open(me) then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  ln := _weve_out_line(me);
  if ln is null then return jsonb_build_object('ok', false, 'error', 'no_line'); end if;
  -- 휴대폰 · 지역번호 · 070 만 (긴급 112 · 119 · 특수 · 유료 번호는 안 됨)
  if num !~ '^(01[016789][0-9]{7,8}|0(2|3[1-3]|4[1-4]|5[1-5]|6[1-4])[0-9]{7,8}|070[0-9]{8})$' then
    return jsonb_build_object('ok', false, 'error', 'bad_number'); end if;
  if num = ln then return jsonb_build_object('ok', false, 'error', 'bad_number'); end if;
  if length(t) < 4 then return jsonb_build_object('ok', false, 'error', 'empty'); end if;
  if length(t) > 600 then t := left(t, 600); end if;
  if at < now() - interval '1 minute' then return jsonb_build_object('ok', false, 'error', 'past'); end if;
  if at > now() + interval '7 days' then return jsonb_build_object('ok', false, 'error', 'too_far'); end if;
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
  -- 위브가 부를 내 이름 · 070 안내 동의(승인 카드에서 체크)
  insert into sec_settings(account_id, my_name, tel_notice_at) values (me, nullif(left(btrim(coalesce(p_myname, '')), 30), ''), now())
    on conflict (account_id) do update set my_name = coalesce(nullif(left(btrim(coalesce(p_myname, '')), 30), ''), sec_settings.my_name),
                                           tel_notice_at = coalesce(sec_settings.tel_notice_at, now());
  insert into weve_sched(owner, link_id, kind, run_at, topic, to_number, to_name, line_number, tok, status, ulang, allow_info, req_text, approved_at)
  values (me, null, 'tel_call', at, t, num, nullif(left(btrim(coalesce(p_name, '')), 30), ''), ln,
          replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'wait',
          left(coalesce(nullif(p_lang, ''), 'ko'), 10), nullif(left(btrim(coalesce(p_allow, '')), 400), ''), nullif(left(btrim(coalesce(p_req, '')), 600), ''), now())
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'shared', not exists (select 1 from weve_lines where owner = me and active), 'now', at <= now() + interval '30 seconds');
end $$;

-- 내가 맡긴 전화 목록(최근 30일)
create or replace function public.weve_tel_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'at', run_at, 'to', to_number, 'name', to_name, 'topic', topic, 'req', req_text,
           'status', status, 'note', note) order by run_at desc), '[]'::jsonb)
    from (select * from weve_sched where owner = auth.uid() and kind = 'tel_call' and created_at > now() - interval '30 days'
           order by run_at desc limit 30) z
$$;

-- 기다리는 전화 취소
create or replace function public.weve_tel_cancel(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  update weve_sched set status = 'cancel', done_at = now() where id = p_id and owner = auth.uid() and kind = 'tel_call' and status = 'wait';
  return jsonb_build_object('ok', found);
end $$;

-- 내 이름 · 쓸 수 있는지 (승인 카드 미리 채우기)
create or replace function public.weve_tel_ready() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('open', _weve_tel_open(auth.uid()), 'line', _weve_out_line(auth.uid()) is not null,
    'own_line', exists (select 1 from weve_lines where owner = auth.uid() and active),
    'name', (select my_name from sec_settings where account_id = auth.uid()),
    'left', coalesce((_interp_left(auth.uid()) ->> 'total')::int, 0))
$$;

revoke all on function public.weve_tel_add2(text, text, text, text, text, text, text, timestamptz), public.weve_tel_mine(), public.weve_tel_cancel(uuid), public.weve_tel_ready() from public, anon;
grant execute on function public.weve_tel_add2(text, text, text, text, text, text, text, timestamptz), public.weve_tel_mine(), public.weve_tel_cancel(uuid), public.weve_tel_ready() to authenticated;
revoke all on function public._weve_ask_ok(uuid), public._weve_tel_open(uuid), public._weve_out_line(uuid) from public, anon, authenticated;
grant execute on function public._weve_ask_ok(uuid), public._weve_tel_open(uuid), public._weve_out_line(uuid) to service_role;

select 'weve ask ok' as result, (select v from weve_conf where k = 'tel_open') as tel_open, (select v from weve_conf where k = 'shared_line') as shared_line;
