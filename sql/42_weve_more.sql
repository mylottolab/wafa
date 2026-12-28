-- 🧰 42 · 위브가 맡는 일 늘리기 (2026-12-28) — 부름 서버
--   ① 여러 곳 차례로 물어보고 비교(최대 3곳) ② 매일 · 평일 · 요일마다 거는 전화(안부 · 약 · 모닝콜 · 예매 알림)
--   ③ 자주 맡기는 일 틀(예약 · 변경 · 취소 · 문의)은 화면에서 채움 — 틀의 「○」를 안 고치면 막음
--   한도는 그대로: 하루 10통 · 같은 번호 하루 2통 · 기다림 10통 · AI 시간 1분 이상 · 국내 번호만. 다시 돌려도 안전.
alter table public.weve_sched add column if not exists grp uuid;
alter table public.weve_sched add column if not exists rep_id bigint;
create index if not exists weve_sched_grp on public.weve_sched(grp) where grp is not null;

create table if not exists public.weve_tel_groups (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  topic text, ulang text default 'ko', n int not null default 0,
  summary text, created_at timestamptz not null default now(), done_at timestamptz
);
create table if not exists public.weve_tel_repeat (
  id bigserial primary key,
  owner uuid not null references auth.users(id) on delete cascade,
  to_number text not null, to_name text, topic text not null, allow_info text, ulang text default 'ko', my_name text,
  hhmm time not null, days int[] not null,           -- 1=월 … 7=일
  active boolean not null default true, last_date date, last_result text,
  created_at timestamptz not null default now()
);
alter table public.weve_tel_groups enable row level security;
alter table public.weve_tel_repeat enable row level security;
revoke all on public.weve_tel_groups, public.weve_tel_repeat from anon, authenticated;
grant all on public.weve_tel_groups, public.weve_tel_repeat to service_role;
grant usage, select on sequence public.weve_tel_repeat_id_seq to service_role;

create or replace function public._weve_tel_make(p_me uuid, p_to text, p_name text, p_topic text, p_allow text default null, p_lang text default 'ko',
                                                p_myname text default null, p_req text default null, p_at timestamptz default null, p_grp uuid default null, p_rep bigint default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := p_me; ln text; num text := _weve_digits(p_to); t text := btrim(coalesce(p_topic, ''));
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
  if position('○' in t) > 0 then return jsonb_build_object('ok', false, 'error', 'fill'); end if;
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
  insert into weve_sched(owner, link_id, kind, run_at, topic, to_number, to_name, line_number, tok, status, ulang, allow_info, req_text, approved_at, grp, rep_id)
  values (me, null, 'tel_call', at, t, num, nullif(left(btrim(coalesce(p_name, '')), 30), ''), ln,
          replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'wait',
          left(coalesce(nullif(p_lang, ''), 'ko'), 10), nullif(left(btrim(coalesce(p_allow, '')), 400), ''), nullif(left(btrim(coalesce(p_req, '')), 600), ''), now(), p_grp, p_rep)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'shared', not exists (select 1 from weve_lines where owner = me and active), 'now', at <= now() + interval '30 seconds');
end $$;
revoke all on function public._weve_tel_make(uuid, text, text, text, text, text, text, text, timestamptz, uuid, bigint) from public, anon, authenticated;

-- 화면에서 부르는 하나짜리(그대로) → 내부 함수로
create or replace function public.weve_tel_add2(p_to text, p_name text, p_topic text, p_allow text default null, p_lang text default 'ko',
                                                p_myname text default null, p_req text default null, p_at timestamptz default null)
returns jsonb language sql volatile security definer set search_path = public as $$
  select case when auth.uid() is null then jsonb_build_object('ok', false, 'error', 'login')
              else _weve_tel_make(auth.uid(), p_to, p_name, p_topic, p_allow, p_lang, p_myname, p_req, p_at, null, null) end
$$;

-- ① 여러 곳: p_targets = [{"name":"A카센터","number":"0212345678"}, …] (2~3곳) · 1분 반씩 띄워 차례로
create or replace function public.weve_tel_multi(p_targets jsonb, p_topic text, p_allow text default null, p_lang text default 'ko',
                                                 p_myname text default null, p_req text default null, p_at timestamptz default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); g uuid; n int := coalesce(jsonb_array_length(p_targets), 0); i int; r jsonb; res jsonb := '[]'::jsonb; okn int := 0;
        at0 timestamptz := greatest(coalesce(p_at, now()), now());
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if n < 2 or n > 3 then return jsonb_build_object('ok', false, 'error', 'multi_n'); end if;
  insert into weve_tel_groups(owner, topic, ulang, n) values (me, left(coalesce(p_topic, ''), 600), left(coalesce(nullif(p_lang, ''), 'ko'), 10), n) returning id into g;
  for i in 0 .. n - 1 loop
    r := _weve_tel_make(me, p_targets->i->>'number', p_targets->i->>'name', p_topic, p_allow, p_lang, p_myname, p_req, at0 + make_interval(secs => i * 90), g, null);
    res := res || jsonb_build_array(r || jsonb_build_object('name', p_targets->i->>'name'));
    if (r->>'ok')::boolean then okn := okn + 1; elsif i = 0 then delete from weve_tel_groups where id = g; return r; end if;
  end loop;
  update weve_tel_groups set n = okn where id = g;
  return jsonb_build_object('ok', okn > 0, 'grp', g, 'n', okn, 'items', res, 'now', at0 <= now() + interval '30 seconds');
end $$;

-- ② 반복 전화
create or replace function public.weve_tel_repeat_add(p_to text, p_name text, p_topic text, p_allow text default null, p_lang text default 'ko',
                                                      p_myname text default null, p_hhmm text default '09:00', p_days int[] default array[1,2,3,4,5,6,7])
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); num text := _weve_digits(p_to); t text := btrim(coalesce(p_topic, '')); d int[]; v_id bigint;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if not _weve_tel_open(me) then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if num !~ '^(01[016789][0-9]{7,8}|0(2|3[1-3]|4[1-4]|5[1-5]|6[1-4])[0-9]{7,8}|070[0-9]{8})$' then return jsonb_build_object('ok', false, 'error', 'bad_number'); end if;
  if length(t) < 4 then return jsonb_build_object('ok', false, 'error', 'empty'); end if;
  if position('○' in t) > 0 then return jsonb_build_object('ok', false, 'error', 'fill'); end if;
  if coalesce(p_hhmm, '') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then return jsonb_build_object('ok', false, 'error', 'bad_time'); end if;
  select array_agg(distinct x order by x) into d from unnest(coalesce(p_days, '{}')) x where x between 1 and 7;
  if d is null then return jsonb_build_object('ok', false, 'error', 'bad_days'); end if;
  if (select count(*) from weve_tel_repeat where owner = me and active) >= 5 then return jsonb_build_object('ok', false, 'error', 'repeat_limit'); end if;
  if coalesce((_interp_left(me) ->> 'total')::int, 0) < 60 then return jsonb_build_object('ok', false, 'error', 'no_balance'); end if;
  insert into weve_tel_repeat(owner, to_number, to_name, topic, allow_info, ulang, my_name, hhmm, days)
  values (me, num, nullif(left(btrim(coalesce(p_name, '')), 30), ''), left(t, 600), nullif(left(btrim(coalesce(p_allow, '')), 400), ''),
          left(coalesce(nullif(p_lang, ''), 'ko'), 10), nullif(left(btrim(coalesce(p_myname, '')), 30), ''), p_hhmm::time, d)
  returning id into v_id;
  -- 오늘 시각이 이미 지났으면 오늘은 건너뜀(내일부터)
  update weve_tel_repeat set last_date = (now() at time zone 'Asia/Seoul')::date
   where id = v_id and (now() at time zone 'Asia/Seoul')::time > hhmm + interval '5 minutes';
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.weve_tel_repeat_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'to', to_number, 'name', to_name, 'topic', topic, 'hhmm', to_char(hhmm, 'HH24:MI'),
           'days', days, 'last', last_date, 'last_result', last_result) order by hhmm), '[]'::jsonb)
    from weve_tel_repeat where owner = auth.uid() and active
$$;
create or replace function public.weve_tel_repeat_stop(p_id bigint) returns jsonb
language sql volatile security definer set search_path = public as $$
  with u as (update weve_tel_repeat set active = false where id = p_id and owner = auth.uid() returning 1)
  select jsonb_build_object('ok', exists (select 1 from u))
$$;

-- 1분마다: 오늘 걸 차례인 반복 전화를 「대신 걸기」로 만듦 (시각에서 1시간이 지나면 그날은 건너뜀)
create or replace function public.weve_repeat_tick() returns int
language plpgsql volatile security definer set search_path = public as $$
declare x record; r jsonb; n int := 0; nk timestamp := now() at time zone 'Asia/Seoul';
begin
  for x in select * from weve_tel_repeat
            where active and (last_date is null or last_date < nk::date)
              and extract(isodow from nk)::int = any(days)
              and nk::time >= hhmm and nk::time < hhmm + interval '60 minutes'
            for update skip locked loop
    r := _weve_tel_make(x.owner, x.to_number, x.to_name, x.topic, x.allow_info, x.ulang, x.my_name, '[반복] ' || x.topic, now(), null, x.id);
    update weve_tel_repeat set last_date = nk::date, last_result = case when (r->>'ok')::boolean then 'ok' else r->>'error' end where id = x.id;
    if not coalesce((r->>'ok')::boolean, false) then
      perform _weve_push_owner(x.owner, null, '🔁 위브 반복 전화를 오늘은 못 걸었어요',
        coalesce(x.to_name, x.to_number) || ' · ' || case r->>'error' when 'no_balance' then 'AI 시간이 1분보다 적어요. 채워 주시면 다음부터 걸어요.'
                                                                  when 'day_limit' then '오늘 맡길 수 있는 10통을 다 썼어요.'
                                                                  when 'same_limit' then '같은 번호에 오늘 2번 걸었어요.' else '잠시 문제가 있었어요.' end);
    else n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke all on function public.weve_repeat_tick() from public, anon, authenticated;
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'weve-repeat';
  perform cron.schedule('weve-repeat', '* * * * *', 'select public.weve_repeat_tick()');
end $$;

-- 목록: 묶음 · 반복 표시 + 비교 결과
create or replace function public.weve_tel_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'at', run_at, 'to', to_number, 'name', to_name, 'topic', topic, 'req', req_text,
           'status', status, 'note', note, 'grp', grp, 'rep', rep_id) order by run_at desc), '[]'::jsonb)
    from (select * from weve_sched where owner = auth.uid() and kind = 'tel_call' and created_at > now() - interval '30 days'
           order by run_at desc limit 30) z
$$;
create or replace function public.weve_tel_groups_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'topic', topic, 'n', n, 'summary', summary, 'at', created_at, 'done', done_at) order by created_at desc), '[]'::jsonb)
    from (select * from weve_tel_groups where owner = auth.uid() and created_at > now() - interval '30 days' order by created_at desc limit 10) z
$$;

revoke all on function public.weve_tel_add2(text, text, text, text, text, text, text, timestamptz), public.weve_tel_multi(jsonb, text, text, text, text, text, timestamptz),
  public.weve_tel_repeat_add(text, text, text, text, text, text, text, int[]), public.weve_tel_repeat_mine(), public.weve_tel_repeat_stop(bigint),
  public.weve_tel_mine(), public.weve_tel_groups_mine() from public, anon;
grant execute on function public.weve_tel_add2(text, text, text, text, text, text, text, timestamptz), public.weve_tel_multi(jsonb, text, text, text, text, text, timestamptz),
  public.weve_tel_repeat_add(text, text, text, text, text, text, text, int[]), public.weve_tel_repeat_mine(), public.weve_tel_repeat_stop(bigint),
  public.weve_tel_mine(), public.weve_tel_groups_mine() to authenticated;

select 'weve more ok' as result, (select count(*) from cron.job where jobname = 'weve-repeat') as repeat_timer;
