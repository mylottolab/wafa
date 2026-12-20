-- =====================================================================
-- 위브앱 — 25 「위브 대신 걸기」(우리 앱 사용자)를 진짜 전화처럼 벨이 울리게 (2026-12-20) · 부름 Supabase
--   정한 시각이 되면 ① 대화방 안내 + [받기] 띠(30분, 예전과 같음) ② 상대 폰에 전화 수신 화면 · 벨(2분)
--   상대가 벨에서 받으면 위브 화면(weve_aicall.html)이 바로 열려 위브가 말을 시작합니다.
--   벨 알림은 함수 weve-phone {act:'ring'} 이 보냅니다(alias-push-call 과 같은 방식 · FIREBASE_SERVICE_ACCOUNT).
--   ⚠ 19 · 24 를 먼저. 다시 돌려도 안전합니다. 맨 아래 'weve ring ok'
-- =====================================================================
alter table public.calls add column if not exists weve_job uuid;
create index if not exists calls_weve_job on public.calls (weve_job) where weve_job is not null;

create or replace function public.sched_tick() returns int
language plpgsql volatile security definer set search_path = public as $$
declare j weve_sched; l links; side uuid; lbl text; nm text; hr int; n int := 0;
begin
  -- 30분 안에 안 받은 위브 전화는 「못 받음」
  update weve_sched set status = 'missed', done_at = now(), note = '30분 동안 받지 않음'
   where kind = 'ai_call' and status = 'ringing' and rang_at < now() - interval '30 minutes';
  -- 벨은 2분까지만 (그 뒤에는 대화방 [받기] 띠로 30분 동안 받을 수 있음)
  update calls set ended_at = now(), ended_reason = 'no_answer'
   where weve_job is not null and ended_at is null and created_at < now() - interval '2 minutes';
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
      -- 진짜 전화처럼: 상대 폰에 전화 수신 화면 + 벨 (받으면 위브 화면으로)
      insert into calls (link_id, caller_side_id, session_token, call_type, is_group, weve_job)
      values (j.link_id, side, 'weve' || replace(gen_random_uuid()::text, '-', ''), 'voice', false, j.id);
      perform net.http_post(
        url := 'https://azredlrnvsssfjytaotb.supabase.co/functions/v1/weve-phone',
        headers := jsonb_build_object('Content-Type', 'application/json'),
        body := jsonb_build_object('act', 'ring', 'job', j.id));
    end if;
  end loop;
  return n;
end $$;

-- 거절하면 벨 통화도 끝냄
create or replace function public.sched_ai_decline(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  update weve_sched j set status = 'declined', done_at = now()
   where j.id = p_id and j.status = 'ringing'
     and exists (select 1 from link_sides s where s.link_id = j.link_id and s.account_id = auth.uid() and s.account_id <> j.owner);
  if found then update calls set ended_at = coalesce(ended_at, now()), ended_reason = coalesce(ended_reason, 'declined') where weve_job = p_id; end if;
  return jsonb_build_object('ok', found);
end $$;

-- 받는 쪽이 벨에서 받았을 때: 그 통화를 「위브로 넘김」으로 닫고 위브 일감 번호를 돌려줌
create or replace function public.weve_ring_take(p_call uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare c calls; j weve_sched;
begin
  select k.* into c from calls k where k.id = p_call and k.weve_job is not null
     and exists (select 1 from link_sides s where s.link_id = k.link_id and s.account_id = auth.uid() and s.id <> k.caller_side_id);
  if c.id is null then return jsonb_build_object('weve', false); end if;
  update calls set answered_at = coalesce(answered_at, now()), ended_at = coalesce(ended_at, now()), ended_reason = coalesce(ended_reason, 'weve') where id = c.id;
  select * into j from weve_sched where id = c.weve_job;
  return jsonb_build_object('weve', true, 'job', c.weve_job, 'link', c.link_id, 'live', j.status = 'ringing');
end $$;
revoke all on function public.weve_ring_take(uuid) from public, anon;
grant execute on function public.weve_ring_take(uuid) to authenticated;
grant select on public.devices to service_role;

select 'weve ring ok' as result;
