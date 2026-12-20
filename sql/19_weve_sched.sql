-- =====================================================================
-- 19_weve_sched.sql  (2026-12-20) · 부름 Supabase 에서 Run
--   위브 예약 3가지 — 와파 · 부름 · 누름 · 바로너 · 폰플러스원 공통 (같은 서버)
--     ① msg      예약 문자   : 정한 시각에 1:1 대화방으로 글이 나갑니다(받는 분에게 평소처럼 알림)
--     ② remind   통화 알림   : 정한 시각에 「내」 폰으로 "지금 ○○님께 전화할 시간" 알림
--     ③ ai_call  위브 대신 걸기 : 정한 시각에 상대에게 "○○님의 AI 비서 위브 전화" 알림이 가고,
--                               상대가 [받기]를 누르면 위브가 주인이 준 주제로 대화합니다(우리 번호 사용자끼리).
--   실행: 1분마다 sched_tick() (pg_cron) — 함수 · 비밀값 없이 DB 안에서 돕니다.
--         통화 알림만 alias-temp-push 를 부릅니다(이미 있는 temp_push_key 사용).
--   ⚠ 14 · 16 · 17 을 먼저 돌린 뒤 Run. 다시 돌려도 안전합니다. 맨 아래 'weve sched ok'
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.weve_sched (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null,
  link_id    uuid not null,
  kind       text not null check (kind in ('msg', 'remind', 'ai_call')),
  run_at     timestamptz not null,
  body       text,                 -- msg: 보낼 글 · remind: 메모
  topic      text,                 -- ai_call: 위브에게 줄 주제 · 지시
  status     text not null default 'wait' check (status in ('wait', 'ringing', 'talking', 'done', 'missed', 'declined', 'cancel', 'fail')),
  note       text,                 -- 실패 이유 · 결과 한 줄
  rang_at    timestamptz,
  done_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists weve_sched_due on public.weve_sched (run_at) where status = 'wait';
create index if not exists weve_sched_owner on public.weve_sched (owner, created_at desc);
alter table public.weve_sched enable row level security;
revoke all on public.weve_sched from anon, authenticated;
grant all on public.weve_sched to service_role;

-- 비서 기록에 「위브가 건 전화」 표시 · 받는 쪽 「AI 전화 받지 않기」
alter table public.sec_calls add column if not exists direction text not null default 'in';
alter table public.sec_calls add column if not exists job_id uuid;
alter table public.sec_settings add column if not exists ai_in_block boolean not null default false;

-- 주인 이름(위브가 부를 이름) — 비서 설정의 이름, 없으면 그 대화의 내 얼굴 이름
create or replace function public._weve_owner_name(p_owner uuid, p_link uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif((select my_name from sec_settings where account_id = p_owner), ''),
                  (select p.display_name from link_sides s join personas p on p.id = s.persona_id
                    where s.link_id = p_link and s.account_id = p_owner limit 1), '')
$$;
revoke all on function public._weve_owner_name(uuid, uuid) from public, anon, authenticated;

-- 예약 하나 넣기
create or replace function public.sched_add(p_link uuid, p_kind text, p_at timestamptz, p_body text default null, p_topic text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); l links; peer uuid; hr int; v_id uuid; b text := btrim(coalesce(p_body, '')); t text := btrim(coalesce(p_topic, ''));
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if p_kind not in ('msg', 'remind', 'ai_call') then return jsonb_build_object('ok', false, 'error', 'bad_kind'); end if;
  if not exists (select 1 from link_sides where link_id = p_link and account_id = me) then return jsonb_build_object('ok', false, 'error', 'not_your_link'); end if;
  select account_id into peer from link_sides where link_id = p_link and account_id <> me limit 1;
  select * into l from links where id = p_link;
  if l.id is null or coalesce(l.status, '') <> 'active' or peer is null then return jsonb_build_object('ok', false, 'error', 'link_closed'); end if;
  if p_at is null or p_at < now() - interval '1 minute' then return jsonb_build_object('ok', false, 'error', 'past'); end if;
  if p_at > now() + interval '90 days' then return jsonb_build_object('ok', false, 'error', 'too_far'); end if;
  if (select count(*) from weve_sched where owner = me and status = 'wait') >= 30 then return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
  if p_kind = 'msg' then
    if b = '' then return jsonb_build_object('ok', false, 'error', 'empty'); end if;
    if coalesce(l.e2ee_on, false) then return jsonb_build_object('ok', false, 'error', 'locked_room'); end if;
  elsif p_kind = 'ai_call' then
    if t = '' then return jsonb_build_object('ok', false, 'error', 'empty'); end if;
    if coalesce(l.e2ee_on, false) then return jsonb_build_object('ok', false, 'error', 'locked_room'); end if;
    if not coalesce((select beta from sec_settings where account_id = me), false) then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
    if coalesce((select ai_in_block from sec_settings where account_id = peer), false) then return jsonb_build_object('ok', false, 'error', 'peer_blocks_ai'); end if;
    hr := extract(hour from (p_at at time zone 'Asia/Seoul'))::int;
    if hr < 8 or hr >= 22 then return jsonb_build_object('ok', false, 'error', 'night'); end if;
    if coalesce((_interp_left(me)->>'total')::int, 0) < 60 then return jsonb_build_object('ok', false, 'error', 'no_balance'); end if;
    if (select count(*) from weve_sched where owner = me and kind = 'ai_call' and created_at > now() - interval '1 day' and status <> 'cancel') >= 10 then
      return jsonb_build_object('ok', false, 'error', 'day_limit'); end if;
  end if;
  insert into weve_sched (owner, link_id, kind, run_at, body, topic)
    values (me, p_link, p_kind, greatest(p_at, now()), nullif(left(b, 2000), ''), nullif(left(t, 600), '')) returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- 내 예약 목록 (대화방 하나 또는 전부)
create or replace function public.sched_list(p_link uuid default null)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'link_id', link_id, 'kind', kind, 'run_at', run_at, 'body', body, 'topic', topic,
                                               'status', status, 'note', note) order by run_at desc), '[]'::jsonb)
    from (select * from weve_sched
           where owner = auth.uid() and (p_link is null or link_id = p_link)
             and (status in ('wait', 'ringing', 'talking') or created_at > now() - interval '7 days')
           order by run_at desc limit 50) x
$$;

create or replace function public.sched_cancel(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  update weve_sched set status = 'cancel', done_at = now() where id = p_id and owner = auth.uid() and status in ('wait', 'ringing');
  return jsonb_build_object('ok', found);
end $$;

-- 받는 쪽: 이 대화방에 지금 울리는 위브 전화가 있나
create or replace function public.sched_ai_incoming(p_link uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((
    select jsonb_build_object('id', j.id, 'from_name', coalesce(nullif(me.peer_label, ''), _weve_owner_name(j.owner, j.link_id)), 'rang_at', j.rang_at)
      from weve_sched j
      join link_sides me on me.link_id = j.link_id and me.account_id = auth.uid() and me.account_id <> j.owner
     where j.link_id = p_link and j.kind = 'ai_call' and j.status = 'ringing' and j.rang_at > now() - interval '30 minutes'
     order by j.rang_at desc limit 1), jsonb_build_object('id', null))
$$;

create or replace function public.sched_ai_decline(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  update weve_sched j set status = 'declined', done_at = now()
   where j.id = p_id and j.status = 'ringing'
     and exists (select 1 from link_sides s where s.link_id = j.link_id and s.account_id = auth.uid() and s.account_id <> j.owner);
  return jsonb_build_object('ok', found);
end $$;

-- 받는 쪽 설정: AI 비서 전화 받지 않기
create or replace function public.sec_set_ai_in(p_block boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  insert into sec_settings(account_id, ai_in_block) values (me, coalesce(p_block, false))
    on conflict (account_id) do update set ai_in_block = coalesce(p_block, false), updated_at = now();
  return jsonb_build_object('ok', true, 'ai_in_block', coalesce(p_block, false));
end $$;

-- 내 폰들로 알림 하나 (통화 알림) — alias-temp-push 의 일반 메시지 알림 모양을 그대로 씁니다
create or replace function public._weve_push_owner(p_owner uuid, p_link uuid, p_title text, p_preview text) returns void
language plpgsql volatile security definer set search_path = public as $$
declare toks text[];
begin
  select array_agg(push_token) into toks from (select push_token from devices where account_id = p_owner and coalesce(push_token, '') <> '' limit 20) d;
  if toks is null then return; end if;
  perform net.http_post(
    url := 'https://azredlrnvsssfjytaotb.supabase.co/functions/v1/alias-temp-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-temp-key', temp_push_key()),
    body := jsonb_build_object('kind', 'message', 'linkId', p_link::text, 'title', left(p_title, 40), 'preview', left(p_preview, 120), 'tokens', to_jsonb(toks)));
end $$;
revoke all on function public._weve_push_owner(uuid, uuid, text, text) from public, anon, authenticated;

-- 1분마다
create or replace function public.sched_tick() returns int
language plpgsql volatile security definer set search_path = public as $$
declare j weve_sched; l links; side uuid; lbl text; nm text; hr int; n int := 0;
begin
  -- 30분 안에 안 받은 위브 전화는 「못 받음」
  update weve_sched set status = 'missed', done_at = now(), note = '30분 동안 받지 않음'
   where kind = 'ai_call' and status = 'ringing' and rang_at < now() - interval '30 minutes';
  for j in select * from weve_sched where status = 'wait' and run_at <= now() order by run_at limit 200 for update skip locked loop
    n := n + 1;
    select * into l from links where id = j.link_id;
    select id, peer_label into side, lbl from link_sides where link_id = j.link_id and account_id = j.owner limit 1;
    if l.id is null or coalesce(l.status, '') <> 'active' or side is null then
      update weve_sched set status = 'fail', note = '연결이 끊긴 대화방', done_at = now() where id = j.id; continue;
    end if;
    if j.kind = 'msg' then
      if coalesce(l.e2ee_on, false) then update weve_sched set status = 'fail', note = '잠긴 대화방', done_at = now() where id = j.id; continue; end if;
      insert into messages (link_id, sender_side_id, message_type, content, sent_at) values (j.link_id, side, 'text', j.body, now());
      update links set last_activity_at = now() where id = j.link_id;
      update weve_sched set status = 'done', done_at = now() where id = j.id;
    elsif j.kind = 'remind' then
      perform _weve_push_owner(j.owner, j.link_id, '⏰ 예약 통화 알림',
        '지금 ' || coalesce(nullif(lbl, ''), '상대') || '님께 전화할 시간이에요' || coalesce(' · ' || nullif(j.body, ''), ''));
      update weve_sched set status = 'done', done_at = now() where id = j.id;
    else
      hr := extract(hour from (now() at time zone 'Asia/Seoul'))::int;
      if hr < 8 or hr >= 22 then update weve_sched set status = 'fail', note = '밤 시간(22시~8시)에는 걸지 않아요', done_at = now() where id = j.id; continue; end if;
      if coalesce((_interp_left(j.owner)->>'total')::int, 0) < 30 then update weve_sched set status = 'fail', note = 'AI 통역 시간이 부족해요', done_at = now() where id = j.id; continue; end if;
      if coalesce((select ai_in_block from sec_settings s join link_sides x on x.account_id = s.account_id where x.link_id = j.link_id and x.account_id <> j.owner limit 1), false) then
        update weve_sched set status = 'fail', note = '상대가 AI 전화를 받지 않게 해 두었어요', done_at = now() where id = j.id; continue;
      end if;
      nm := _weve_owner_name(j.owner, j.link_id);
      insert into messages (link_id, sender_side_id, message_type, content, sent_at)
        values (j.link_id, side, 'text', '🤖 ' || coalesce(nullif(nm, ''), '제') || '님의 AI 비서 위브가 대신 전화했어요. 대화방 위쪽 [받기]를 누르면 위브와 통화합니다(30분 안에).', now());
      update links set last_activity_at = now() where id = j.link_id;
      update weve_sched set status = 'ringing', rang_at = now() where id = j.id;
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.sched_tick() from public, anon, authenticated;

revoke all on function public.sched_add(uuid, text, timestamptz, text, text), public.sched_list(uuid), public.sched_cancel(uuid),
  public.sched_ai_incoming(uuid), public.sched_ai_decline(uuid), public.sec_set_ai_in(boolean) from public, anon;
grant execute on function public.sched_add(uuid, text, timestamptz, text, text), public.sched_list(uuid), public.sched_cancel(uuid),
  public.sched_ai_incoming(uuid), public.sched_ai_decline(uuid), public.sec_set_ai_in(boolean) to authenticated;

-- 화면에 「AI 전화 받지 않기」 · 「위브가 건 전화」 를 보여 주도록 sec_get · sec_calls_list 에 칸 더하기
create or replace function public.sec_get_extra() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ai_in_block', coalesce((select ai_in_block from sec_settings where account_id = auth.uid()), false))
$$;
revoke all on function public.sec_get_extra() from public, anon;
grant execute on function public.sec_get_extra() to authenticated;

-- 비서 기록 목록에 방향(in · out) 더하기
create or replace function public.sec_calls_list(p_limit int default 50) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by at desc), '[]'::jsonb) from (
    select jsonb_build_object('id', c.id, 'link_id', c.link_id, 'at', c.started_at, 'ended_at', c.ended_at,
             'secs', extract(epoch from (coalesce(c.ended_at, now()) - c.started_at))::int,
             'summary', c.summary, 'flags', c.flags, 'seen', c.seen_at is not null, 'lang', c.lang, 'direction', c.direction,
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

do $$ begin perform cron.unschedule(jobid) from cron.job where jobname = 'weve-sched'; end $$;
select cron.schedule('weve-sched', '* * * * *', 'select public.sched_tick()');

select 'weve sched ok' as result;
