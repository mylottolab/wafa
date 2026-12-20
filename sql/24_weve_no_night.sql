-- =====================================================================
-- 위브앱 — 24 「위브 대신 걸기」(우리 앱 사용자) 시간대 제한 없애기 (2026-12-20) · 부름 Supabase
--   대표님 결정: 해외에 있는 분과의 통화가 잦아 밤 10시~아침 8시 제한을 없앱니다(일반 전화 걸기와 같게).
--   ⚠ 함께 고침: 일반 전화 걸기(tel_call)는 이 타이머가 건드리지 않게(tel_tick 이 맡음).
--   상대는 「📥 AI 전화 받기」를 꺼서 위브 전화를 막을 수 있습니다. 다시 돌려도 안전합니다. 맨 아래 'weve no night ok'
-- =====================================================================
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
    if coalesce((_interp_left(me)->>'total')::int, 0) < 60 then return jsonb_build_object('ok', false, 'error', 'no_balance'); end if;
    if (select count(*) from weve_sched where owner = me and kind = 'ai_call' and created_at > now() - interval '1 day' and status <> 'cancel') >= 10 then
      return jsonb_build_object('ok', false, 'error', 'day_limit'); end if;
  end if;
  insert into weve_sched (owner, link_id, kind, run_at, body, topic)
    values (me, p_link, p_kind, greatest(p_at, now()), nullif(left(b, 2000), ''), nullif(left(t, 600), '')) returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function public.sched_tick() returns int
language plpgsql volatile security definer set search_path = public as $$
declare j weve_sched; l links; side uuid; lbl text; nm text; hr int; n int := 0;
begin
  -- 30분 안에 안 받은 위브 전화는 「못 받음」
  update weve_sched set status = 'missed', done_at = now(), note = '30분 동안 받지 않음'
   where kind = 'ai_call' and status = 'ringing' and rang_at < now() - interval '30 minutes';
  for j in select * from weve_sched where status = 'wait' and run_at <= now() and kind <> 'tel_call' order by run_at limit 200 for update skip locked loop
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

-- 첫 화면 띠: 시험 계정이면 안 본 통화가 없어도 「🤖 위브 전화비서」 바로가기를 보여 주려고 beta 를 함께 돌려줌
create or replace function public.sec_unseen() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'beta', coalesce((select beta from sec_settings where account_id = auth.uid()), false),
    'n', (select count(*) from sec_calls c where c.owner = auth.uid() and c.seen_at is null and c.ended_at is not null
                                         and c.purge_at > now() and coalesce(c.direction, 'in') = 'in'),
    'urgent', exists (select 1 from sec_calls c where c.owner = auth.uid() and c.seen_at is null and c.ended_at is not null
                                         and c.purge_at > now() and 'urgent' = any(c.flags)),
    'items', coalesce((select jsonb_agg(x order by at desc) from (
        select jsonb_build_object('id', c.id, 'at', c.started_at, 'summary', c.summary, 'flags', c.flags, 'channel', c.channel,
                 'name', coalesce(nullif(me.peer_label, ''), p.display_name, c.caller_said_name, c.caller_number, '')) as x, c.started_at as at
          from sec_calls c
          left join link_sides me on me.link_id = c.link_id and me.account_id = c.owner
          left join link_sides o on o.link_id = c.link_id and o.account_id = c.caller
          left join personas p on p.id = o.persona_id
         where c.owner = auth.uid() and c.seen_at is null and c.ended_at is not null and c.purge_at > now()
           and coalesce(c.direction, 'in') = 'in'
         order by c.started_at desc limit 5) z), '[]'::jsonb))
$$;

select 'weve no night ok' as result;
