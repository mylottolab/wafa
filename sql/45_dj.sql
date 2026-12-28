-- 🎵 45 · DJ 위브 (2026-12-28) — 부름 서버
--   방(링크 하나로 함께 듣기) · 신청곡 줄 · 겹침 합치기(함께 신청) · 번갈아 틀기 · 건너뛰기 투표 · 플레이리스트(로그인)
--   손님은 로그인 없이 기기마다 만든 guest 값 + 닉네임으로 참여. 쓰기는 모두 아래 함수로만.
--   다시 돌려도 안전. 맨 아래 'dj ok'
create table if not exists public.dj_rooms (
  code text primary key,                         -- 링크에 들어가는 6자리
  name text not null, owner_guest text not null, owner uuid references auth.users(id) on delete set null,
  now_id bigint, now_video text, now_title text, now_by text, now_note text, started_at timestamptz, paused_pos int,   -- paused_pos: 멈춘 위치(초) · null=재생 중
  last_guest text,                               -- 마지막으로 튼 곡의 신청자 (번갈아 틀기)
  skip_for bigint, skip_votes text[] not null default '{}',
  src text, created_at timestamptz not null default now(), active_at timestamptz not null default now(),
  voice boolean not null default false,          -- 🎙 AI DJ 목소리: 곡 앞 소개 (방장이 켬)
  voice_post boolean not null default false,     -- 🎙 곡 뒤 마무리 멘트(「지금까지 ○○님 신청곡…」) — 다음 곡 소개와 이어서 한 번에
  prev_id bigint                                 -- 방금 끝난 곡 (마무리 멘트용)
);
drop function if exists public.dj_set_voice(text, text, boolean);
alter table public.dj_rooms add column if not exists voice boolean not null default false;
alter table public.dj_rooms add column if not exists voice_post boolean not null default false;
alter table public.dj_rooms add column if not exists prev_id bigint;
create table if not exists public.dj_intro (qid bigint primary key, text text, audio text, at timestamptz not null default now());   -- 곡 소개 목소리(한 번 만들어 모두 같이)
create table if not exists public.dj_queue (
  id bigserial primary key,
  room text not null references public.dj_rooms(code) on delete cascade,
  video_id text not null, title text not null, channel text, thumb text, dur int,
  guest text not null, nick text not null, note text,               -- note: 사연 (선택)
  also text[] not null default '{}', also_nick text[] not null default '{}',   -- 함께 신청한 사람
  status text not null default 'wait' check (status in ('wait', 'playing', 'done', 'skipped', 'removed')),
  created_at timestamptz not null default now(), played_at timestamptz
);
create index if not exists dj_queue_room on public.dj_queue(room, status, created_at);
create table if not exists public.dj_playlists (
  id bigserial primary key, owner uuid not null references auth.users(id) on delete cascade, name text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.dj_playlist_items (
  id bigserial primary key, pl bigint not null references public.dj_playlists(id) on delete cascade,
  video_id text not null, title text not null, channel text, thumb text, dur int, added_at timestamptz not null default now(),
  unique (pl, video_id)
);
create table if not exists public.dj_search_cache (q text primary key, items jsonb not null, at timestamptz not null default now());
create table if not exists public.dj_search_log (id bigserial primary key, ip text, at timestamptz not null default now(), cached boolean);
create index if not exists dj_search_log_at on public.dj_search_log(at);

alter table public.dj_rooms enable row level security;
alter table public.dj_queue enable row level security;
alter table public.dj_playlists enable row level security;
alter table public.dj_playlist_items enable row level security;
alter table public.dj_search_cache enable row level security;
alter table public.dj_search_log enable row level security;
alter table public.dj_intro enable row level security;
revoke all on public.dj_intro from anon, authenticated;
-- 방과 줄은 링크를 아는 사람이 보는 것(실시간 함께 듣기용) — 읽기만 공개, 쓰기는 함수로만
drop policy if exists dj_rooms_read on public.dj_rooms;   create policy dj_rooms_read on public.dj_rooms for select using (true);
drop policy if exists dj_queue_read on public.dj_queue;   create policy dj_queue_read on public.dj_queue for select using (status <> 'removed');
revoke all on public.dj_rooms, public.dj_queue, public.dj_playlists, public.dj_playlist_items, public.dj_search_cache, public.dj_search_log from anon, authenticated;
grant select on public.dj_rooms, public.dj_queue to anon, authenticated;
grant all on public.dj_intro, public.dj_rooms, public.dj_queue, public.dj_playlists, public.dj_playlist_items, public.dj_search_cache, public.dj_search_log to service_role;
grant usage, select on all sequences in schema public to service_role;
do $$ begin
  begin alter publication supabase_realtime add table public.dj_rooms; exception when others then null; end;
  begin alter publication supabase_realtime add table public.dj_queue; exception when others then null; end;
end $$;

create or replace function public._dj_ok(p_guest text) returns boolean language sql immutable as $$ select coalesce(p_guest, '') ~ '^[A-Za-z0-9_-]{12,64}$' $$;

-- 방 만들기 (src: 'dj' · 'dantok:<방이름>' 등 어디서 왔는지)
create or replace function public.dj_room_create(p_name text, p_guest text, p_nick text, p_src text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare c text; n int := 0;
begin
  if not _dj_ok(p_guest) then return jsonb_build_object('ok', false, 'error', 'guest'); end if;
  if (select count(*) from dj_rooms where owner_guest = p_guest and created_at > now() - interval '1 day') >= 10 then return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
  loop
    c := lower(substr(translate(encode(gen_random_bytes(6), 'base64'), '+/=0Ol1I', 'abcdxyzq'), 1, 6));
    exit when not exists (select 1 from dj_rooms where code = c); n := n + 1; exit when n > 5;
  end loop;
  insert into dj_rooms(code, name, owner_guest, owner, src)
  values (c, coalesce(nullif(left(btrim(coalesce(p_name, '')), 40), ''), coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), '우리') || '의 DJ 방'), p_guest, auth.uid(), left(coalesce(p_src, 'dj'), 60));
  return jsonb_build_object('ok', true, 'code', c);
end $$;

-- 신청: 같은 곡이 줄에 있으면 합침(함께 신청) · 한 사람 3곡까지 · 줄 60곡까지 · 30분 안에 들은 곡이면 알려 줌(p_force 로 그래도 신청)
create or replace function public.dj_add(p_code text, p_guest text, p_nick text, p_video text, p_title text, p_channel text, p_thumb text, p_dur int,
                                         p_note text default null, p_force boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare q dj_queue; v_nick text := coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), '손님'); r dj_rooms; v_id bigint;
begin
  if not _dj_ok(p_guest) or coalesce(p_video, '') !~ '^[A-Za-z0-9_-]{11}$' then return jsonb_build_object('ok', false, 'error', 'bad'); end if;
  select * into r from dj_rooms where code = p_code; if r.code is null then return jsonb_build_object('ok', false, 'error', 'no_room'); end if;
  select * into q from dj_queue where room = p_code and video_id = p_video and status in ('wait', 'playing') limit 1;
  if q.id is not null then
    if q.guest = p_guest or p_guest = any(q.also) then return jsonb_build_object('ok', true, 'merged', true, 'id', q.id, 'already', true); end if;
    update dj_queue set also = array_append(also, p_guest), also_nick = array_append(also_nick, v_nick),
                        note = coalesce(note, nullif(left(btrim(coalesce(p_note, '')), 200), '')) where id = q.id;
    update dj_rooms set active_at = now() where code = p_code;
    return jsonb_build_object('ok', true, 'merged', true, 'id', q.id, 'n', cardinality(q.also) + 2);
  end if;
  if not p_force and exists (select 1 from dj_queue where room = p_code and video_id = p_video and status = 'done' and played_at > now() - interval '30 minutes') then
    return jsonb_build_object('ok', false, 'error', 'recent'); end if;
  if (select count(*) from dj_queue where room = p_code and guest = p_guest and status = 'wait') >= 3 then return jsonb_build_object('ok', false, 'error', 'my_limit'); end if;
  if (select count(*) from dj_queue where room = p_code and status = 'wait') >= 60 then return jsonb_build_object('ok', false, 'error', 'full'); end if;
  insert into dj_queue(room, video_id, title, channel, thumb, dur, guest, nick, note)
  values (p_code, p_video, left(coalesce(p_title, ''), 150), left(coalesce(p_channel, ''), 80), left(coalesce(p_thumb, ''), 300), p_dur, p_guest, v_nick,
          nullif(left(btrim(coalesce(p_note, '')), 200), '')) returning id into v_id;
  update dj_rooms set active_at = now() where code = p_code;
  if r.now_id is null then perform dj_next(p_code, null); end if;      -- 아무것도 안 나오고 있으면 바로 틀기
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- 다음 곡: 함께 신청이 많은 곡 먼저 · 같은 사람이 연달아 차지하지 않게 · 먼저 신청한 순
--   p_expect: 지금 곡 id (여러 사람이 동시에 「끝났어요」를 보내도 한 번만 넘어가게)
create or replace function public.dj_next(p_code text, p_expect bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; q dj_queue;
begin
  select * into r from dj_rooms where code = p_code for update;
  if r.code is null then return jsonb_build_object('ok', false, 'error', 'no_room'); end if;
  if p_expect is distinct from r.now_id then return jsonb_build_object('ok', true, 'moved', false); end if;
  if r.now_id is not null then update dj_queue set status = 'done', played_at = coalesce(played_at, now()) where id = r.now_id and status = 'playing'; end if;
  select * into q from dj_queue where room = p_code and status = 'wait'
   order by (guest = coalesce(r.last_guest, '')) asc, cardinality(also) desc, created_at asc limit 1;
  if q.id is null then
    update dj_rooms set now_id = null, now_video = null, now_title = null, now_by = null, now_note = null, started_at = null, paused_pos = null,
                        skip_for = null, skip_votes = '{}' where code = p_code;
    return jsonb_build_object('ok', true, 'moved', true, 'empty', true);
  end if;
  update dj_queue set status = 'playing', played_at = now() where id = q.id;
  update dj_rooms set now_id = q.id, now_video = q.video_id, now_title = q.title,
                      now_by = q.nick || case when cardinality(q.also) > 0 then ' 외 ' || cardinality(q.also) || '명' else '' end,
                      now_note = q.note, started_at = now() + case when r.voice and r.voice_post and r.now_id is not null then interval '20 seconds' when r.voice or (r.voice_post and r.now_id is not null) then interval '14 seconds' else interval '2 seconds' end, prev_id = r.now_id, paused_pos = null, last_guest = q.guest,
                      skip_for = null, skip_votes = '{}', active_at = now() where code = p_code;
  return jsonb_build_object('ok', true, 'moved', true, 'id', q.id);
end $$;

-- 건너뛰기: 방장은 바로 · 다른 사람은 투표(듣는 사람 절반 이상, 최소 2표)
create or replace function public.dj_skip(p_code text, p_guest text, p_listeners int default 1) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; v text[]; need int := greatest(2, ceil(greatest(coalesce(p_listeners, 1), 1) / 2.0)::int);
begin
  if not _dj_ok(p_guest) then return jsonb_build_object('ok', false, 'error', 'guest'); end if;
  select * into r from dj_rooms where code = p_code for update;
  if r.now_id is null then return jsonb_build_object('ok', false, 'error', 'nothing'); end if;
  if r.owner_guest = p_guest or (auth.uid() is not null and r.owner = auth.uid()) then
    update dj_queue set status = 'skipped', played_at = now() where id = r.now_id;
    return dj_next(p_code, r.now_id) || jsonb_build_object('by', 'owner');
  end if;
  v := case when r.skip_for = r.now_id then r.skip_votes else '{}' end;
  if not (p_guest = any(v)) then v := array_append(v, p_guest); end if;
  update dj_rooms set skip_for = r.now_id, skip_votes = v where code = p_code;
  if cardinality(v) >= need then
    update dj_queue set status = 'skipped', played_at = now() where id = r.now_id;
    return dj_next(p_code, r.now_id) || jsonb_build_object('by', 'vote');
  end if;
  return jsonb_build_object('ok', true, 'votes', cardinality(v), 'need', need);
end $$;

-- 방장: 멈춤 · 다시 재생 / 줄에서 빼기(방장 또는 신청한 본인)
create or replace function public.dj_pause(p_code text, p_guest text, p_pause boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms;
begin
  select * into r from dj_rooms where code = p_code for update;
  if r.code is null or not (r.owner_guest = p_guest or (auth.uid() is not null and r.owner = auth.uid())) then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if p_pause and r.paused_pos is null and r.started_at is not null then
    update dj_rooms set paused_pos = greatest(0, extract(epoch from now() - r.started_at)::int) where code = p_code;
  elsif not p_pause and r.paused_pos is not null then
    update dj_rooms set started_at = now() - make_interval(secs => r.paused_pos) + interval '1 second', paused_pos = null where code = p_code;
  end if;
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.dj_remove(p_id bigint, p_guest text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare q dj_queue; r dj_rooms;
begin
  select * into q from dj_queue where id = p_id and status = 'wait';
  if q.id is null then return jsonb_build_object('ok', false); end if;
  select * into r from dj_rooms where code = q.room;
  if not (q.guest = p_guest or r.owner_guest = p_guest or (auth.uid() is not null and r.owner = auth.uid())) then return jsonb_build_object('ok', false, 'error', 'not_yours'); end if;
  update dj_queue set status = 'removed' where id = p_id;
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.dj_set_voice(p_code text, p_guest text, p_pre boolean, p_post boolean default false) returns jsonb
language sql volatile security definer set search_path = public as $$
  with u as (update dj_rooms set voice = coalesce(p_pre, false), voice_post = coalesce(p_post, false)
              where code = p_code and (owner_guest = p_guest or (auth.uid() is not null and owner = auth.uid())) returning 1)
  select jsonb_build_object('ok', exists (select 1 from u))
$$;
create or replace function public.dj_rename(p_code text, p_guest text, p_name text) returns jsonb
language sql volatile security definer set search_path = public as $$
  with u as (update dj_rooms set name = left(btrim(p_name), 40) where code = p_code and owner_guest = p_guest and length(btrim(coalesce(p_name, ''))) > 0 returning 1)
  select jsonb_build_object('ok', exists (select 1 from u))
$$;

-- ⭐ 플레이리스트 (로그인)
create or replace function public.dj_pl_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'n', (select count(*) from dj_playlist_items i where i.pl = p.id),
           'thumb', (select thumb from dj_playlist_items i where i.pl = p.id order by added_at desc limit 1)) order by p.created_at), '[]'::jsonb)
    from dj_playlists p where p.owner = auth.uid()
$$;
create or replace function public.dj_pl_items(p_pl bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'video_id', i.video_id, 'title', i.title, 'channel', i.channel, 'thumb', i.thumb, 'dur', i.dur) order by i.added_at), '[]'::jsonb)
    from dj_playlist_items i join dj_playlists p on p.id = i.pl where i.pl = p_pl and p.owner = auth.uid()
$$;
-- p_pl 이 없으면 p_name 으로 새로 만들고 담기 (p_items: [{video_id,title,channel,thumb,dur}, …] 최대 100)
create or replace function public.dj_pl_add(p_pl bigint, p_name text, p_items jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); v_pl bigint := p_pl; n int := 0; x jsonb;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if v_pl is null then
    if (select count(*) from dj_playlists where owner = me) >= 30 then return jsonb_build_object('ok', false, 'error', 'pl_limit'); end if;
    insert into dj_playlists(owner, name) values (me, coalesce(nullif(left(btrim(coalesce(p_name, '')), 40), ''), '내 플레이리스트')) returning id into v_pl;
  elsif not exists (select 1 from dj_playlists where id = v_pl and owner = me) then return jsonb_build_object('ok', false, 'error', 'not_yours'); end if;
  for x in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) limit 100 loop
    if coalesce(x->>'video_id', '') ~ '^[A-Za-z0-9_-]{11}$' then
      insert into dj_playlist_items(pl, video_id, title, channel, thumb, dur)
      values (v_pl, x->>'video_id', left(coalesce(x->>'title', ''), 150), left(coalesce(x->>'channel', ''), 80), left(coalesce(x->>'thumb', ''), 300), nullif(x->>'dur', '')::int)
      on conflict (pl, video_id) do nothing;
      n := n + 1;
    end if;
  end loop;
  if (select count(*) from dj_playlist_items where pl = v_pl) > 500 then return jsonb_build_object('ok', false, 'error', 'pl_full'); end if;
  return jsonb_build_object('ok', true, 'pl', v_pl, 'n', n);
end $$;
create or replace function public.dj_pl_remove(p_item bigint) returns jsonb
language sql volatile security definer set search_path = public as $$
  with d as (delete from dj_playlist_items i using dj_playlists p where i.id = p_item and p.id = i.pl and p.owner = auth.uid() returning 1)
  select jsonb_build_object('ok', exists (select 1 from d))
$$;
create or replace function public.dj_pl_delete(p_pl bigint) returns jsonb
language sql volatile security definer set search_path = public as $$
  with d as (delete from dj_playlists where id = p_pl and owner = auth.uid() returning 1) select jsonb_build_object('ok', exists (select 1 from d))
$$;
-- 방 기록 → 플레이리스트 · 플레이리스트 → 방에 한꺼번에 신청(사람당 3곡 한도는 건너뜀, 최대 30곡)
create or replace function public.dj_room_history(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('video_id', video_id, 'title', title, 'channel', channel, 'thumb', thumb, 'dur', dur, 'nick', nick) order by played_at desc), '[]'::jsonb)
    from (select distinct on (video_id) * from dj_queue where room = p_code and status in ('done', 'playing', 'skipped') order by video_id, played_at desc) z
$$;
create or replace function public.dj_pl_to_room(p_pl bigint, p_code text, p_guest text, p_nick text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); x record; n int := 0; r dj_rooms;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if not exists (select 1 from dj_playlists where id = p_pl and owner = me) then return jsonb_build_object('ok', false, 'error', 'not_yours'); end if;
  select * into r from dj_rooms where code = p_code; if r.code is null then return jsonb_build_object('ok', false, 'error', 'no_room'); end if;
  for x in select * from dj_playlist_items where pl = p_pl order by added_at limit 30 loop
    if not exists (select 1 from dj_queue where room = p_code and video_id = x.video_id and status in ('wait', 'playing')) then
      insert into dj_queue(room, video_id, title, channel, thumb, dur, guest, nick) values (p_code, x.video_id, x.title, x.channel, x.thumb, x.dur, p_guest,
        coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), '손님')); n := n + 1;
    end if;
  end loop;
  if r.now_id is null and n > 0 then perform dj_next(p_code, null); end if;
  return jsonb_build_object('ok', true, 'n', n);
end $$;

-- 관리자 통계
create or replace function public.admin_dj_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  return jsonb_build_object('rooms_7d', (select count(*) from dj_rooms where created_at > now() - interval '7 days'),
    'active_today', (select count(*) from dj_rooms where active_at > now() - interval '1 day'),
    'songs_7d', (select count(*) from dj_queue where created_at > now() - interval '7 days'),
    'search_today', (select count(*) from dj_search_log where at > now() - interval '1 day' and not cached),
    'top', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select jsonb_build_object('title', min(title), 'n', count(*)) x from dj_queue
             where created_at > now() - interval '7 days' group by video_id order by count(*) desc limit 10) t));
end $$;

do $$ declare f text; begin
  foreach f in array array['dj_room_create(text,text,text,text)', 'dj_add(text,text,text,text,text,text,text,int,text,boolean)', 'dj_next(text,bigint)',
    'dj_skip(text,text,int)', 'dj_pause(text,text,boolean)', 'dj_remove(bigint,text)', 'dj_rename(text,text,text)', 'dj_set_voice(text,text,boolean,boolean)', 'dj_room_history(text)'] loop
    execute 'revoke all on function public.' || f || ' from public'; execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
  foreach f in array array['dj_pl_mine()', 'dj_pl_items(bigint)', 'dj_pl_add(bigint,text,jsonb)', 'dj_pl_remove(bigint)', 'dj_pl_delete(bigint)',
    'dj_pl_to_room(bigint,text,text,text)', 'admin_dj_stats()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

select 'dj ok' as result, (select count(*) from public.dj_rooms) as rooms;
