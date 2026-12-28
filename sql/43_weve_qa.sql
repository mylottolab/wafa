-- ☎️ 43 · 「위브에게 무엇이든 물어보세요」 전화 (2026-12-28) — 부름 서버
--   누구나 거는 번호(070 → 나중에 대표번호). 회원이 아니어도 받음 → 비용은 회사 부담이라 한도를 둠.
--   weve_conf:  qa_lines      = 이 용도로 쓰는 번호(쉼표로 여러 개)   ← 새 070을 받으면 넣기
--               qa_day_min    = 하루 전체 한도(분)       기본 1000
--               qa_call_sec   = 한 통 최대(초)           기본 300 (5분)
--               qa_per_caller = 같은 번호 하루 최대(통)   기본 3
--               qa_warn_pct   = 이만큼 쓰면 「자제 부탁」 안내 (%) 기본 70
--   다시 돌려도 안전. 맨 아래 'weve qa ok'
insert into public.weve_conf(k, v) values ('qa_lines', ''), ('qa_day_min', '1000'), ('qa_call_sec', '300'), ('qa_per_caller', '3'), ('qa_warn_pct', '70')
  on conflict (k) do nothing;

create table if not exists public.weve_qa_calls (
  id bigserial primary key,
  ext_id text unique, caller_number text, line text,
  started_at timestamptz not null default now(), ended_at timestamptz, sec int,
  turned_away text,                       -- 한도로 짧게 안내만 하고 끊은 이유
  transcript jsonb, summary text, topics text[]
);
create index if not exists weve_qa_calls_day on public.weve_qa_calls(started_at);
create index if not exists weve_qa_calls_caller on public.weve_qa_calls(caller_number, started_at);
create table if not exists public.weve_qa_callers (
  caller_number text primary key, region text, calls int not null default 0, last_at timestamptz
);
alter table public.weve_qa_calls enable row level security;
alter table public.weve_qa_callers enable row level security;
revoke all on public.weve_qa_calls, public.weve_qa_callers from anon, authenticated;
grant all on public.weve_qa_calls, public.weve_qa_callers to service_role;
grant usage, select on sequence public.weve_qa_calls_id_seq to service_role;

-- 걸려 왔을 때: 받을지 · 오늘 얼마나 썼는지 · 이 분이 지난번에 말한 동네
create or replace function public._weve_qa_open(p_ext text, p_from text, p_line text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare d0 timestamptz := date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
        used int; lim int := _weve_conf_int('qa_day_min', 1000) * 60; mine int; per int := _weve_conf_int('qa_per_caller', 3);
        reg text; why text := null; pct int;
begin
  select coalesce(sum(coalesce(sec, extract(epoch from now() - started_at)::int)), 0) into used
    from weve_qa_calls where started_at >= d0 and turned_away is null;
  select count(*) into mine from weve_qa_calls where caller_number = p_from and started_at >= d0 and turned_away is null;
  if used >= lim then why := 'day_full'; elsif coalesce(p_from, '') <> '' and mine >= per then why := 'caller_full'; end if;
  insert into weve_qa_calls(ext_id, caller_number, line, turned_away) values (p_ext, nullif(p_from, ''), p_line, why) on conflict (ext_id) do nothing;
  select region into reg from weve_qa_callers where caller_number = p_from;
  pct := least(100, (used * 100 / greatest(lim, 1)));
  return jsonb_build_object('ok', why is null, 'why', why, 'region', reg, 'used_pct', pct,
    'warn', pct >= _weve_conf_int('qa_warn_pct', 70), 'call_sec', _weve_conf_int('qa_call_sec', 300), 'left_calls', greatest(per - mine - 1, 0));
end $$;
revoke all on function public._weve_qa_open(text, text, text) from public, anon, authenticated;

create or replace function public._weve_qa_close(p_ext text, p_tr jsonb, p_summary text, p_region text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare c weve_qa_calls;
begin
  update weve_qa_calls set ended_at = now(), sec = extract(epoch from now() - started_at)::int, transcript = p_tr, summary = left(p_summary, 300)
   where ext_id = p_ext returning * into c;
  if c.caller_number is not null then
    insert into weve_qa_callers(caller_number, region, calls, last_at) values (c.caller_number, nullif(p_region, ''), 1, now())
      on conflict (caller_number) do update set calls = weve_qa_callers.calls + 1, last_at = now(),
        region = coalesce(nullif(p_region, ''), weve_qa_callers.region);
  end if;
end $$;
revoke all on function public._weve_qa_close(text, jsonb, text, text) from public, anon, authenticated;

-- 관리자: 오늘 · 최근 7일 사용
create or replace function public.admin_weve_qa_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'limit_min', _weve_conf_int('qa_day_min', 1000),
    'days', (select coalesce(jsonb_agg(jsonb_build_object('d', d, 'calls', calls, 'turned', turned, 'min', mins, 'callers', callers) order by d desc), '[]'::jsonb) from (
       select to_char(started_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') as d,
              count(*) filter (where turned_away is null) as calls, count(*) filter (where turned_away is not null) as turned,
              round(coalesce(sum(sec) filter (where turned_away is null), 0) / 60.0, 1) as mins, count(distinct caller_number) as callers
         from weve_qa_calls where started_at > now() - interval '7 days'
        group by 1) t));
end $$;
revoke all on function public.admin_weve_qa_stats() from public, anon;
grant execute on function public.admin_weve_qa_stats() to authenticated;

select 'weve qa ok' as result, (select v from public.weve_conf where k = 'qa_lines') as qa_lines, (select v from public.weve_conf where k = 'qa_day_min') as day_min;
