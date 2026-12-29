-- =====================================================================
-- 51 📋 큐시트 예약 방송 (2026-12-29)  — 부름 서버
--   진행자가 미리 짜 둔 순서(🎙 내 멘트 녹음 · 🎵 유튜브 곡 · 🎤 내 곡)를 정한 시각에 저절로 내보냄.
--   · 노래는 지금처럼 유튜브 공식 플레이어(녹음 · 추출 없음). 멘트는 진행자 본인 목소리 파일(R2).
--   · 예약 시각이 되면 지금 곡을 끊고 큐시트 첫 칸부터. 큐시트 중 들어온 청취자 신청은 큐시트가 끝난 뒤 이어서.
--   · 큐시트 칸에는 AI DJ 멘트 · 징글을 끼우지 않음(진행자가 짠 그대로). 매주 반복도 가능.
-- =====================================================================
create table if not exists public.radio_voices (     -- 🎙 큐시트용 멘트 녹음 (진행자 본인 목소리 · 1개 3분까지)
  id bigserial primary key, owner uuid not null references auth.users(id) on delete cascade,
  title text not null, url text not null, path text not null, dur int not null, size_kb int,
  status text not null default 'active' check (status in ('active', 'removed')), created_at timestamptz not null default now());
create index if not exists radio_voices_owner on public.radio_voices(owner, status);
create table if not exists public.radio_cues (
  id bigserial primary key, station bigint not null references public.radio_stations(id) on delete cascade,
  title text not null, items jsonb not null default '[]',      -- [{t:'voice',id} | {t:'yt',v,title,channel,thumb,dur} | {t:'track',id}]
  air_at timestamptz, weekly boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'set', 'aired')),
  aired_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index if not exists radio_cues_due on public.radio_cues(status, air_at);
alter table public.dj_queue add column if not exists cue_id bigint;
do $$ declare t text; begin
  foreach t in array array['radio_voices', 'radio_cues'] loop
    execute 'alter table public.' || t || ' enable row level security';
    execute 'revoke all on public.' || t || ' from anon, authenticated';
    execute 'grant all on public.' || t || ' to service_role';
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;

-- 🎙 멘트 녹음 올리기 · 지우기 (라디오 이용권이 있는 진행자)
create or replace function public.radio_voice_add(p_path text, p_url text, p_title text, p_dur int, p_size_kb int) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); v_id bigint;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if not _dj_radio_ok(me) then return jsonb_build_object('ok', false, 'error', 'need_plan'); end if;
  if (select count(*) from radio_voices where owner = me and status = 'active') >= 300 then return jsonb_build_object('ok', false, 'error', 'voice_full'); end if;
  if coalesce(p_path, '') !~ ('^voice/' || me::text || '/[A-Za-z0-9_-]{8,64}\.(mp3|m4a|aac|ogg|wav|webm)$') or coalesce(p_url, '') !~ '^https://' then return jsonb_build_object('ok', false, 'error', 'bad_path'); end if;
  insert into radio_voices(owner, title, url, path, dur, size_kb)
  values (me, coalesce(nullif(left(btrim(coalesce(p_title, '')), 60), ''), '멘트'), p_url, p_path, greatest(1, least(coalesce(p_dur, 60), 180)), p_size_kb)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
create or replace function public.radio_voice_del(p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  update radio_voices set status = 'removed' where id = p_id and owner = auth.uid();
  update dj_queue set status = 'removed' where src = 'voice' and track_id = p_id and status in ('wait', 'pend');
  return jsonb_build_object('ok', found);
end $$;

-- 📋 큐시트 목록 · 저장 · 지우기 (진행자)
create or replace function public.radio_cue_list(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug);
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  return jsonb_build_object('ok', true,
    'cues', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'items', c.items, 'air_at', c.air_at, 'weekly', c.weekly, 'status', c.status, 'aired_at', c.aired_at,
              'dur', (select coalesce(sum(coalesce((x->>'dur')::int, 0)), 0) from jsonb_array_elements(c.items) x)) order by c.status = 'aired', c.air_at nulls last, c.id desc), '[]') from radio_cues c where c.station = s.id),
    'voices', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'title', v.title, 'url', v.url, 'dur', v.dur, 'at', v.created_at) order by v.id desc), '[]') from radio_voices v where v.owner = s.owner and v.status = 'active'));
end $$;
-- p: {id?, title, items:[...], air_at?, weekly, set:true|false}  — 칸마다 서버에서 다시 확인해 길이 · 제목을 채움
create or replace function public.radio_cue_save(p_slug text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug); v_id bigint := nullif(p->>'id', '')::bigint; x jsonb; out jsonb := '[]'; vo radio_voices; tk radio_tracks; v_at timestamptz := nullif(p->>'air_at', '')::timestamptz; v_set boolean := coalesce((p->>'set')::boolean, false);
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if coalesce(btrim(p->>'title'), '') = '' then return jsonb_build_object('ok', false, 'error', 'title'); end if;
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') > 60 then return jsonb_build_object('ok', false, 'error', 'items'); end if;
  for x in select * from jsonb_array_elements(p->'items') loop
    if x->>'t' = 'voice' then
      select * into vo from radio_voices where id = (x->>'id')::bigint and owner = s.owner and status = 'active';
      if vo.id is not null then out := out || jsonb_build_array(jsonb_build_object('t', 'voice', 'id', vo.id, 'title', vo.title, 'dur', vo.dur)); end if;
    elsif x->>'t' = 'track' then
      select * into tk from radio_tracks where id = (x->>'id')::bigint and owner = s.owner and status = 'active';
      if tk.id is not null then out := out || jsonb_build_array(jsonb_build_object('t', 'track', 'id', tk.id, 'title', coalesce(nullif(tk.artist, '') || ' - ', '') || tk.title, 'dur', tk.dur, 'thumb', tk.cover)); end if;
    elsif x->>'t' = 'yt' and coalesce(x->>'v', '') ~ '^[A-Za-z0-9_-]{11}$' then
      out := out || jsonb_build_array(jsonb_build_object('t', 'yt', 'v', x->>'v', 'title', left(coalesce(x->>'title', ''), 200), 'channel', left(coalesce(x->>'channel', ''), 100),
                    'thumb', case when coalesce(x->>'thumb', '') ~ '^https://' then x->>'thumb' end, 'dur', greatest(0, least(coalesce((x->>'dur')::int, 0), 7200))));
    end if;
  end loop;
  if v_set and (v_at is null or v_at < now() - interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'air_at'); end if;
  if v_set and jsonb_array_length(out) = 0 then return jsonb_build_object('ok', false, 'error', 'items'); end if;
  if v_id is null then
    if (select count(*) from radio_cues where station = s.id and status <> 'aired') >= 100 then return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
    insert into radio_cues(station, title) values (s.id, 'x') returning id into v_id;
  elsif not exists (select 1 from radio_cues where id = v_id and station = s.id) then return jsonb_build_object('ok', false, 'error', 'no_cue'); end if;
  update radio_cues set title = left(btrim(p->>'title'), 60), items = out, air_at = v_at, weekly = coalesce((p->>'weekly')::boolean, false),
         status = case when v_set then 'set' else 'draft' end, updated_at = now() where id = v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'items', out);
end $$;
create or replace function public.radio_cue_del(p_slug text, p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug);
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  delete from radio_cues where id = p_id and station = s.id;
  update dj_queue set status = 'removed' where cue_id = p_id and status = 'wait';
  return jsonb_build_object('ok', true);
end $$;

-- ▶️ 큐시트 내보내기: 지금 곡을 끊고 첫 칸부터 (예약 시각에 cron 이 · 또는 진행자가 「지금 내보내기」)
create or replace function public._radio_cue_air(p_id bigint) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare c radio_cues; s radio_stations; r dj_rooms; x jsonb; n int := 0; vo radio_voices; tk radio_tracks;
begin
  select * into c from radio_cues where id = p_id for update; if c.id is null then return false; end if;
  select * into s from radio_stations where id = c.station;
  select * into r from dj_rooms where code = s.room;
  if r.code is null or not _dj_radio_ok(s.owner) then update radio_cues set status = 'draft' where id = c.id; return false; end if;
  update dj_queue set status = 'removed' where room = r.code and cue_id is not null and status = 'wait';   -- 앞 큐시트의 남은 칸은 치움
  for x in select * from jsonb_array_elements(c.items) loop
    n := n + 1;
    if x->>'t' = 'voice' then
      select * into vo from radio_voices where id = (x->>'id')::bigint and status = 'active';
      if vo.id is null then continue; end if;
      insert into dj_queue(room, video_id, title, channel, thumb, dur, guest, nick, src, track_id, cue_id, ord, status)
      values (r.code, 'tr:v' || vo.id, '🎙 ' || vo.title, coalesce(r.dj_name, s.call_name), '', vo.dur, coalesce(r.owner_guest, 'host'), coalesce(r.dj_name, s.call_name), 'voice', vo.id, c.id, n, 'wait');
    elsif x->>'t' = 'track' then
      select * into tk from radio_tracks where id = (x->>'id')::bigint and status = 'active';
      if tk.id is null then continue; end if;
      insert into dj_queue(room, video_id, title, channel, thumb, dur, guest, nick, src, track_id, cue_id, ord, status)
      values (r.code, 'tr:' || tk.id, coalesce(nullif(tk.artist, '') || ' - ', '') || tk.title, tk.artist, coalesce(tk.cover, ''), tk.dur, coalesce(r.owner_guest, 'host'), coalesce(r.dj_name, s.call_name), 'track', tk.id, c.id, n, 'wait');
    else
      insert into dj_queue(room, video_id, title, channel, thumb, dur, guest, nick, cue_id, ord, status)
      values (r.code, x->>'v', x->>'title', x->>'channel', coalesce(x->>'thumb', ''), (x->>'dur')::int, coalesce(r.owner_guest, 'host'), coalesce(r.dj_name, s.call_name), c.id, n, 'wait');
    end if;
  end loop;
  update radio_cues set status = case when weekly then 'set' else 'aired' end, aired_at = now(),
         air_at = case when weekly then air_at + interval '7 days' else air_at end where id = c.id;
  perform _dj_next(r.code, r.now_id);
  return true;
end $$;
create or replace function public.radio_cue_now(p_slug text, p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug); c radio_cues; ok boolean;
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if not exists (select 1 from radio_cues where id = p_id and station = s.id) then return jsonb_build_object('ok', false, 'error', 'no_cue'); end if;
  if not _dj_radio_ok(s.owner) then return jsonb_build_object('ok', false, 'error', 'need_plan'); end if;
  select * into c from radio_cues where id = p_id;
  ok := _radio_cue_air(p_id);
  update radio_cues set status = c.status, air_at = c.air_at where id = p_id and c.status <> 'aired';   -- 「지금 내보내기」는 예약(매주 포함)을 건드리지 않음
  return jsonb_build_object('ok', ok);
end $$;

-- ⏰ 매분: 시각이 된 큐시트 먼저 → 방송국 편성 (48의 radio_tick 에 더함). 30분 넘게 지난 예약은 놓친 것으로 보고 되돌림
create or replace function public.radio_tick() returns int language plpgsql volatile security definer set search_path = public as $$
declare i bigint; n int := 0;
begin
  for i in select id from radio_cues where status = 'set' and air_at <= now() and air_at > now() - interval '30 minutes' order by air_at loop
    begin perform _radio_cue_air(i); exception when others then raise warning 'cue % %', i, sqlerrm; end;
  end loop;
  update radio_cues set status = case when weekly then 'set' else 'draft' end, air_at = case when weekly then air_at + interval '7 days' else air_at end
   where status = 'set' and air_at <= now() - interval '30 minutes';
  for i in select id from radio_stations loop perform radio_tick_one(i); n := n + 1; end loop;
  delete from radio_line where until < now() - interval '1 minute';
  return n;
end $$;

-- 🎵 다음 곡 고르기(48 판)에 큐시트를 더함: 큐시트 칸이 먼저 · 🎙 멘트 파일 재생 · 큐시트 칸엔 징글 · AI 멘트 없음
do $$ declare d text; n text; begin
  d := pg_get_functiondef('public._dj_next(text,bigint)'::regprocedure);
  if position('cue_id' in d) > 0 then return; end if;
  n := replace(d, 'where room = p_code and status = ''wait'' order by auto asc, ord nulls last, created_at limit 1;', 'where room = p_code and status = ''wait'' order by (cue_id is null) asc, auto asc, ord nulls last, created_at limit 1;');
  n := replace(n, '  if q.src = ''track'' then', '  if q.src = ''voice'' then
    select url into vurl from radio_voices where id = q.track_id and status = ''active'';
    if vurl is null then update dj_queue set status = ''removed'' where id = q.id; return _dj_next(p_code, p_expect); end if;
  end if;
  if q.src = ''track'' then');
  n := replace(n, 'if r.jingle_when <> ''off'' and', 'if q.cue_id is null and r.jingle_when <> ''off'' and');
  n := replace(n, 'started_at = now() + case when q.auto or r.ai_out then', 'started_at = now() + case when q.auto or r.ai_out or q.cue_id is not null then');
  n := replace(n, 'now_by = case when q.auto then null', 'now_by = case when q.auto or q.cue_id is not null then null');
  if n = d or position('(cue_id is null) asc' in n) = 0 or position('q.cue_id is not null then interval' in n) = 0 then raise exception '_dj_next patch did not apply'; end if;
  execute n;
end $$;

do $$ declare f text; begin
  foreach f in array array['_radio_cue_air(bigint)', 'radio_tick()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
  foreach f in array array['radio_voice_add(text,text,text,int,int)', 'radio_voice_del(bigint)', 'radio_cue_list(text)', 'radio_cue_save(text,jsonb)', 'radio_cue_del(text,bigint)', 'radio_cue_now(text,bigint)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

select 'radio cue ok' as result, (select count(*) from radio_cues) as cues,
       position('(cue_id is null) asc' in pg_get_functiondef('public._dj_next(text,bigint)'::regprocedure)) > 0 as next_ok;
