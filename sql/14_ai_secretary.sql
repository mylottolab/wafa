-- =====================================================================
-- 위브앱 — AI 전화비서 (2026-12-20 · 1단계 시험판) · 부름 Supabase 에서 Run
--
--   주인이 비서를 켜 두면, 걸어 온 사람의 앱이 주인을 울리는 대신 AI 비서와 통화합니다.
--   (와파 · 부름 · 바로너 등 같은 부름 서버를 쓰는 앱 공통)
--     · mode = always   : 항상 비서가 받음 (주인 폰은 울리지 않음)
--     · mode = noanswer : 40초 안 받거나 거절하면 비서가 받음
--     · VIP 규칙        : 그 사람은 비서를 건너뛰고 평소처럼 울림
--   비서 시간은 AI 통역과 같은 「AI 시간」(interp_wallet, 주인 계정)에서 빠집니다.
--   🔴 1단계는 sec_settings.beta = true 인 계정(관리자가 켜 줌)만 켤 수 있습니다.
--   표는 화면에서 직접 못 읽고, 아래 함수로만 씁니다. 다시 돌려도 안전합니다. 맨 아래 'ai secretary ok'
-- =====================================================================

create table if not exists public.sec_settings (
  account_id  uuid primary key references auth.users(id) on delete cascade,
  is_on       boolean not null default false,
  mode        text not null default 'always' check (mode in ('always', 'noanswer')),
  my_name     text,                       -- 비서가 부를 주인 이름 (예: 김민지)
  voice       text not null default 'marin',
  greeting    text,                       -- 인사 뒤에 붙일 말 (AI 안내 문구는 서버가 늘 앞에 붙임)
  keep_days   int  not null default 30 check (keep_days between 1 and 30),
  beta        boolean not null default false,
  updated_at  timestamptz not null default now()
);
alter table public.sec_settings enable row level security;
revoke all on table public.sec_settings from anon, authenticated;

create table if not exists public.sec_rules (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references auth.users(id) on delete cascade,
  kind        text not null check (kind in ('default', 'link', 'vip')),
  link_id     uuid,                       -- kind = link / vip 일 때 그 사람(대화 사이)
  label       text,                       -- 화면에 보일 이름 (예: 엄마, 택배)
  tell        text,                       -- 알려 줄 것
  ask         text,                       -- 받아 적을 것
  finish      text,                       -- 끝낼 때
  urgent_ring boolean not null default true,  -- 급하다고 하면 주인 폰 울리기
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists sec_rules_acc on public.sec_rules(account_id);
create unique index if not exists sec_rules_one_default on public.sec_rules(account_id) where kind = 'default';
create unique index if not exists sec_rules_one_link on public.sec_rules(account_id, link_id) where kind in ('link', 'vip');
alter table public.sec_rules enable row level security;
revoke all on table public.sec_rules from anon, authenticated;

create table if not exists public.sec_calls (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null references auth.users(id) on delete cascade,
  caller      uuid not null,
  link_id     uuid,
  rule_id     uuid,
  session_id  uuid,                       -- interp_sessions (시간 계산)
  app         text,
  started_at  timestamptz not null default now(),
  ended_at    timestamptz,
  end_reason  text,
  lang        text,
  transcript  jsonb not null default '[]'::jsonb,   -- [{r:'ai'|'caller', t:'...'}]
  summary     text,
  flags       text[] not null default '{}',          -- urgent · callback · booking · spam
  caller_said_name text,
  seen_at     timestamptz,
  purge_at    timestamptz not null default now() + interval '30 days'
);
create index if not exists sec_calls_owner on public.sec_calls(owner, started_at desc);
alter table public.sec_calls enable row level security;
revoke all on table public.sec_calls from anon, authenticated;
grant all on public.sec_settings, public.sec_rules, public.sec_calls to service_role;

/* ── 주인 화면 ─────────────────────────────────────────── */

-- 내 설정 + 규칙 + 남은 AI 시간
create or replace function public.sec_get() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'settings', coalesce((select to_jsonb(s) - 'account_id' from sec_settings s where s.account_id = auth.uid()),
                         jsonb_build_object('is_on', false, 'mode', 'always', 'voice', 'marin', 'keep_days', 30, 'beta', false)),
    'rules', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'link_id', r.link_id, 'label', r.label,
                         'tell', r.tell, 'ask', r.ask, 'finish', r.finish, 'urgent_ring', r.urgent_ring) order by r.kind, r.created_at)
                       from sec_rules r where r.account_id = auth.uid()), '[]'::jsonb),
    'seconds_left', coalesce((select seconds_left from interp_wallet where account_id = auth.uid()), 0),
    'unseen', (select count(*) from sec_calls c where c.owner = auth.uid() and c.seen_at is null and c.ended_at is not null))
$$;

-- 켜기 · 끄기 · 설정
create or replace function public.sec_set(p_on boolean, p_mode text default null, p_name text default null,
                                          p_voice text default null, p_greeting text default null, p_keep int default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); s sec_settings;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  insert into sec_settings(account_id) values (me) on conflict (account_id) do nothing;
  select * into s from sec_settings where account_id = me;
  if p_on and not s.beta then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_on and coalesce((select seconds_left from interp_wallet where account_id = me), 0) < 30 then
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

-- 규칙 저장 (p_id 가 있으면 고치기). kind: default · link · vip
create or replace function public.sec_rule_save(p_id uuid, p_kind text, p_link uuid, p_label text,
                                                p_tell text, p_ask text, p_finish text, p_urgent boolean default true)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); v_id uuid;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if p_kind not in ('default', 'link', 'vip') then return jsonb_build_object('ok', false, 'error', 'bad_kind'); end if;
  if p_kind in ('link', 'vip') and not exists (select 1 from link_sides where link_id = p_link and account_id = me) then
    return jsonb_build_object('ok', false, 'error', 'not_my_link'); end if;
  if p_id is not null then
    update sec_rules set kind = p_kind, link_id = case when p_kind = 'default' then null else p_link end,
           label = left(p_label, 30), tell = left(p_tell, 600), ask = left(p_ask, 300), finish = left(p_finish, 300),
           urgent_ring = coalesce(p_urgent, true), updated_at = now()
     where id = p_id and account_id = me returning id into v_id;
  else
    if p_kind = 'default' then delete from sec_rules where account_id = me and kind = 'default'; end if;
    if p_kind in ('link', 'vip') then delete from sec_rules where account_id = me and link_id = p_link and kind in ('link', 'vip'); end if;
    insert into sec_rules(account_id, kind, link_id, label, tell, ask, finish, urgent_ring)
    values (me, p_kind, case when p_kind = 'default' then null else p_link end, left(p_label, 30),
            left(p_tell, 600), left(p_ask, 300), left(p_finish, 300), coalesce(p_urgent, true))
    returning id into v_id;
  end if;
  if v_id is null then return jsonb_build_object('ok', false, 'error', 'none'); end if;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.sec_rule_delete(p_id uuid) returns jsonb
language sql volatile security definer set search_path = public as $$
  with d as (delete from sec_rules where id = p_id and account_id = auth.uid() returning 1)
  select jsonb_build_object('ok', exists (select 1 from d))
$$;

-- 비서 기록 목록 · 하나 보기(본 것으로 표시) · 지우기
create or replace function public.sec_calls_list(p_limit int default 50) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by at desc), '[]'::jsonb) from (
    select jsonb_build_object('id', c.id, 'link_id', c.link_id, 'at', c.started_at, 'ended_at', c.ended_at,
             'secs', extract(epoch from (coalesce(c.ended_at, now()) - c.started_at))::int,
             'summary', c.summary, 'flags', c.flags, 'seen', c.seen_at is not null, 'lang', c.lang,
             'name', coalesce(nullif(me.peer_label, ''), p.display_name, c.caller_said_name, '')) as x,
           c.started_at as at
      from sec_calls c
      left join link_sides me on me.link_id = c.link_id and me.account_id = c.owner
      left join link_sides o on o.link_id = c.link_id and o.account_id = c.caller
      left join personas p on p.id = o.persona_id
     where c.owner = auth.uid() and c.purge_at > now()
     order by c.started_at desc
     limit least(greatest(coalesce(p_limit, 50), 1), 200)) z
$$;

create or replace function public.sec_call_get(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare c sec_calls;
begin
  update sec_calls set seen_at = coalesce(seen_at, now()) where id = p_id and owner = auth.uid() returning * into c;
  if c.id is null then return jsonb_build_object('ok', false, 'error', 'none'); end if;
  return jsonb_build_object('ok', true, 'id', c.id, 'link_id', c.link_id, 'at', c.started_at, 'ended_at', c.ended_at,
                            'summary', c.summary, 'flags', c.flags, 'transcript', c.transcript, 'lang', c.lang);
end $$;

create or replace function public.sec_call_delete(p_id uuid) returns jsonb
language sql volatile security definer set search_path = public as $$
  with d as (delete from sec_calls where id = p_id and owner = auth.uid() returning 1)
  select jsonb_build_object('ok', exists (select 1 from d))
$$;

/* ── 거는 쪽 화면: 상대가 비서를 켜 두었나 (규칙 내용은 알려 주지 않음) ── */
create or replace function public.sec_peer(p_link uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((
    select jsonb_build_object('on', true, 'mode', s.mode,
             'vip', exists (select 1 from sec_rules r where r.account_id = o.account_id and r.kind = 'vip' and r.link_id = p_link))
      from link_sides me
      join link_sides o on o.link_id = me.link_id and o.account_id <> me.account_id
      join sec_settings s on s.account_id = o.account_id and s.is_on
     where me.link_id = p_link and me.account_id = auth.uid()
       and coalesce((select seconds_left from interp_wallet w where w.account_id = o.account_id), 0) >= 30
     limit 1), jsonb_build_object('on', false))
$$;

revoke all on function public.sec_get(), public.sec_set(boolean, text, text, text, text, int),
  public.sec_rule_save(uuid, text, uuid, text, text, text, text, boolean), public.sec_rule_delete(uuid),
  public.sec_calls_list(int), public.sec_call_get(uuid), public.sec_call_delete(uuid), public.sec_peer(uuid) from public, anon;
grant execute on function public.sec_get(), public.sec_set(boolean, text, text, text, text, int),
  public.sec_rule_save(uuid, text, uuid, text, text, text, text, boolean), public.sec_rule_delete(uuid),
  public.sec_calls_list(int), public.sec_call_get(uuid), public.sec_call_delete(uuid), public.sec_peer(uuid) to authenticated;

-- 관리자: 시험 계정 켜 주기 (예) select sec_beta_on('<계정 uuid>');
create or replace function public.sec_beta_on(p_user uuid) returns text
language plpgsql volatile security definer set search_path = public as $$
begin
  insert into sec_settings(account_id, beta) values (p_user, true)
    on conflict (account_id) do update set beta = true, updated_at = now();
  return 'beta on';
end $$;
revoke all on function public.sec_beta_on(uuid) from public, anon, authenticated;

-- 보관 기간 지난 기록 지우기 (하루 한 번: 함수 secretary 가 부름)
create or replace function public.sec_purge() returns int
language sql volatile security definer set search_path = public as $$
  with d as (delete from sec_calls where purge_at <= now() returning 1) select count(*)::int from d
$$;
revoke all on function public.sec_purge() from public, anon, authenticated;

select 'ai secretary ok' as result;
