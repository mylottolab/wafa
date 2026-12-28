-- 🎵 45 · DJ 위브 (2026-12-28 · 12-29 네 종류) — 부름 서버
--   방 종류(mode):  me = ① 내 전용 DJ (나만)  · group = ③ 가족 · 소모임 (링크만 / 입장 암호 / 방장 승인)
--                   cafe = ④ 음악다방 (골목 목록에 올림 · 누구나 바로 신청 · 방명록 · 신청곡 없으면 배경음악)
--                   onair = ② 방송 DJ (방송 시각 · 신청 마감 · 미리 신청 받고 방장이 골라 순서대로 · 시각 되면 자동 시작)
--   손님은 로그인 없이 기기마다 만든 guest 값 + 닉네임. 읽기 · 쓰기 모두 아래 함수로만(표를 바로 읽을 수 없음 — 사연 · 닉네임 보호)
--   실시간: 바뀔 때마다 방마다 비밀 이름(tok)의 채널로 「바뀜」 신호 → 화면이 dj_state 로 다시 읽음 (신호가 안 와도 몇 초마다 읽음)
--   다시 돌려도 안전. 맨 아래 'dj ok'
create table if not exists public.dj_rooms (
  code text primary key,                         -- 링크에 들어가는 6자리
  name text not null, owner_guest text not null, owner uuid references auth.users(id) on delete set null,
  now_id bigint, now_video text, now_title text, now_by text, now_note text, started_at timestamptz, paused_pos int,   -- paused_pos: 멈춘 위치(초) · null=재생 중
  last_guest text,                               -- 마지막으로 튼 곡의 신청자 (번갈아 틀기)
  skip_for bigint, skip_votes text[] not null default '{}',
  src text, created_at timestamptz not null default now(), active_at timestamptz not null default now(),
  voice boolean not null default false,          -- 🎙 AI DJ 목소리: 곡 앞 소개 (방장이 켬)
  voice_post boolean not null default false,     -- 🎙 곡 뒤 마무리 멘트 — 다음 곡 소개와 이어서 한 번에
  prev_id bigint                                 -- 방금 끝난 곡 (마무리 멘트용)
);
alter table public.dj_rooms add column if not exists voice boolean not null default false;
alter table public.dj_rooms add column if not exists voice_post boolean not null default false;
alter table public.dj_rooms add column if not exists prev_id bigint;
alter table public.dj_rooms add column if not exists mode text not null default 'group';
alter table public.dj_rooms add column if not exists tok text;                       -- 실시간 채널 비밀 이름
alter table public.dj_rooms add column if not exists lock_kind text not null default 'link';   -- link · pin · approve (group)
alter table public.dj_rooms add column if not exists pin_hash text;
alter table public.dj_rooms add column if not exists intro text;                     -- 소개 · 방송 고지문
alter table public.dj_rooms add column if not exists dj_name text;                   -- DJ 이름 (음악다방 · 방송)
alter table public.dj_rooms add column if not exists mood text;                      -- 분위기 (음악다방)
alter table public.dj_rooms add column if not exists listed boolean not null default false;   -- 골목 · 편성표에 올림
alter table public.dj_rooms add column if not exists bg_mode text not null default 'off';     -- off · hist(나온 곡 중) · pl(방장 플레이리스트)
alter table public.dj_rooms add column if not exists bg_pl bigint;
alter table public.dj_rooms add column if not exists auto_next boolean not null default false; -- 신청곡 없으면 비슷한 곡 이어 틀기(화면이 찾아 신청)
alter table public.dj_rooms add column if not exists on_air_at timestamptz;          -- 방송 시작 시각
alter table public.dj_rooms add column if not exists req_close_at timestamptz;       -- 신청 마감
alter table public.dj_rooms add column if not exists onair_state text not null default 'before';   -- before · live · ended
alter table public.dj_rooms drop constraint if exists dj_rooms_mode_chk;
alter table public.dj_rooms add constraint dj_rooms_mode_chk check (mode in ('me', 'group', 'cafe', 'onair'));
update public.dj_rooms set tok = md5(random()::text || clock_timestamp()::text || code) where tok is null;
create index if not exists dj_rooms_listed on public.dj_rooms(mode, listed, active_at desc);

create table if not exists public.dj_intro (qid bigint primary key, text text, audio text, at timestamptz not null default now());   -- 곡 소개 목소리(한 번 만들어 모두 같이)
create table if not exists public.dj_queue (
  id bigserial primary key,
  room text not null references public.dj_rooms(code) on delete cascade,
  video_id text not null, title text not null, channel text, thumb text, dur int,
  guest text not null, nick text not null, note text,               -- note: 사연 (선택)
  also text[] not null default '{}', also_nick text[] not null default '{}',   -- 함께 신청한 사람
  status text not null default 'wait',
  created_at timestamptz not null default now(), played_at timestamptz
);
alter table public.dj_queue add column if not exists ord int;                        -- 방송: 방장이 정한 순서
alter table public.dj_queue add column if not exists auto boolean not null default false;   -- 배경음악 · 비슷한 곡(신청 아님)
alter table public.dj_queue drop constraint if exists dj_queue_status_check;
alter table public.dj_queue drop constraint if exists dj_queue_status_chk;
alter table public.dj_queue add constraint dj_queue_status_chk check (status in ('pend', 'no', 'wait', 'playing', 'done', 'skipped', 'removed'));   -- pend: 방송 신청함 · no: 채택 안 함
create index if not exists dj_queue_room on public.dj_queue(room, status, created_at);
-- 들어온 사람 (group: 입장 허락 · 모든 방: 내보내기)
create table if not exists public.dj_members (
  room text not null references public.dj_rooms(code) on delete cascade, guest text not null, nick text,
  state text not null default 'in' check (state in ('in', 'wait', 'out', 'try')),   -- try: 암호 틀림 기록
  tries int not null default 0, at timestamptz not null default now(), primary key (room, guest)
);
-- ☕ 방명록 · 🚩 신고
create table if not exists public.dj_memos (
  id bigserial primary key, room text not null references public.dj_rooms(code) on delete cascade,
  guest text not null, nick text not null, text text not null, at timestamptz not null default now(), hidden boolean not null default false
);
create index if not exists dj_memos_room on public.dj_memos(room, at desc);
create table if not exists public.dj_reports (
  id bigserial primary key, room text not null, guest text not null, kind text not null, target text, at timestamptz not null default now(), done boolean not null default false
);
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

do $$ declare t text; begin
  foreach t in array array['dj_rooms', 'dj_queue', 'dj_members', 'dj_memos', 'dj_reports', 'dj_playlists', 'dj_playlist_items', 'dj_search_cache', 'dj_search_log', 'dj_intro'] loop
    execute 'alter table public.' || t || ' enable row level security';
    execute 'revoke all on public.' || t || ' from anon, authenticated';
    execute 'grant all on public.' || t || ' to service_role';
  end loop;
end $$;
drop policy if exists dj_rooms_read on public.dj_rooms;
drop policy if exists dj_queue_read on public.dj_queue;
grant usage, select on all sequences in schema public to service_role;
do $$ begin   -- 표 바뀜 알림은 쓰지 않음(비공개 방 보호) — 대신 아래 신호
  begin alter publication supabase_realtime drop table public.dj_rooms; exception when others then null; end;
  begin alter publication supabase_realtime drop table public.dj_queue; exception when others then null; end;
end $$;

create or replace function public._dj_ok(p_guest text) returns boolean language sql immutable as $$ select coalesce(p_guest, '') ~ '^[A-Za-z0-9_-]{12,64}$' $$;
create or replace function public._dj_owner(r public.dj_rooms, p_guest text) returns boolean language sql stable as $$
  select r.code is not null and (r.owner_guest = p_guest or (auth.uid() is not null and r.owner = auth.uid())) $$;
-- 이 손님이 이 방을 듣고 신청할 수 있나
create or replace function public._dj_can(r public.dj_rooms, p_guest text) returns boolean language plpgsql stable security definer set search_path = public as $$
declare st text;
begin
  if r.code is null or not _dj_ok(p_guest) then return false; end if;
  if _dj_owner(r, p_guest) then return true; end if;
  if r.mode = 'me' then return false; end if;
  select state into st from dj_members where room = r.code and guest = p_guest;
  if st = 'out' then return false; end if;
  if r.mode = 'group' and r.lock_kind <> 'link' then return coalesce(st, '') = 'in'; end if;
  return true;
end $$;

-- 📡 바뀜 신호 (Supabase 실시간 Broadcast · 없으면 조용히 넘어감 → 화면이 몇 초마다 다시 읽음)
create or replace function public._dj_ping() returns trigger language plpgsql security definer set search_path = public as $$
declare c text; tk text;
begin
  if tg_table_name = 'dj_rooms' then c := new.code; else c := new.room; end if;
  select tok into tk from dj_rooms where code = c;
  if tk is not null then
    begin perform realtime.send(jsonb_build_object('t', tg_table_name), 'chg', 'dj-' || tk, false); exception when others then null; end;
  end if;
  return null;
end $$;
drop trigger if exists dj_rooms_ping on public.dj_rooms;   create trigger dj_rooms_ping after insert or update on public.dj_rooms for each row execute function public._dj_ping();
drop trigger if exists dj_queue_ping on public.dj_queue;   create trigger dj_queue_ping after insert or update on public.dj_queue for each row execute function public._dj_ping();
drop trigger if exists dj_members_ping on public.dj_members; create trigger dj_members_ping after insert or update on public.dj_members for each row execute function public._dj_ping();
drop trigger if exists dj_memos_ping on public.dj_memos;   create trigger dj_memos_ping after insert or update on public.dj_memos for each row execute function public._dj_ping();

-- ⚙️ 방 설정 (방장) — p: {name, voice, voice_post, lock_kind, pin, intro, dj_name, mood, listed, bg_mode, bg_pl, auto_next, on_air_at, req_close_at}
create or replace function public.dj_room_set(p_code text, p_guest text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms;
begin
  select * into r from dj_rooms where code = p_code for update;
  if not _dj_owner(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  p := coalesce(p, '{}'::jsonb);
  if p ? 'name' and length(btrim(coalesce(p->>'name', ''))) > 0 then r.name := left(btrim(p->>'name'), 40); end if;
  if p ? 'voice' then r.voice := coalesce((p->>'voice')::boolean, false); end if;
  if p ? 'voice_post' then r.voice_post := coalesce((p->>'voice_post')::boolean, false); end if;
  if p ? 'lock_kind' and p->>'lock_kind' in ('link', 'pin', 'approve') then r.lock_kind := p->>'lock_kind'; end if;
  if p ? 'pin' then
    if coalesce(p->>'pin', '') !~ '^[0-9]{4,8}$' then return jsonb_build_object('ok', false, 'error', 'pin_form'); end if;
    r.pin_hash := md5(r.code || ':' || (p->>'pin'));
  end if;
  if r.lock_kind = 'pin' and r.pin_hash is null then return jsonb_build_object('ok', false, 'error', 'pin_form'); end if;
  if p ? 'intro' then r.intro := nullif(left(btrim(coalesce(p->>'intro', '')), 400), ''); end if;
  if p ? 'dj_name' then r.dj_name := nullif(left(btrim(coalesce(p->>'dj_name', '')), 20), ''); end if;
  if p ? 'mood' then r.mood := nullif(left(btrim(coalesce(p->>'mood', '')), 40), ''); end if;
  if p ? 'listed' then r.listed := coalesce((p->>'listed')::boolean, false) and r.mode in ('cafe', 'onair'); end if;
  if p ? 'bg_mode' and p->>'bg_mode' in ('off', 'hist', 'pl') then r.bg_mode := p->>'bg_mode'; end if;
  if p ? 'bg_pl' then
    r.bg_pl := nullif(p->>'bg_pl', '')::bigint;
    if r.bg_pl is not null and not exists (select 1 from dj_playlists where id = r.bg_pl and owner = auth.uid()) then return jsonb_build_object('ok', false, 'error', 'not_yours'); end if;
  end if;
  if r.bg_mode = 'pl' and r.bg_pl is null then r.bg_mode := 'hist'; end if;
  if p ? 'auto_next' then r.auto_next := coalesce((p->>'auto_next')::boolean, false); end if;
  if p ? 'on_air_at' then r.on_air_at := nullif(p->>'on_air_at', '')::timestamptz; if r.onair_state = 'ended' then r.onair_state := 'before'; end if; end if;
  if p ? 'req_close_at' then r.req_close_at := nullif(p->>'req_close_at', '')::timestamptz; end if;
  if r.mode = 'onair' and r.on_air_at is null then return jsonb_build_object('ok', false, 'error', 'need_time'); end if;
  if r.req_close_at is not null and r.on_air_at is not null and r.req_close_at > r.on_air_at then r.req_close_at := r.on_air_at; end if;
  update dj_rooms set name = r.name, voice = r.voice, voice_post = r.voice_post, lock_kind = r.lock_kind, pin_hash = r.pin_hash, intro = r.intro, dj_name = r.dj_name,
         mood = r.mood, listed = r.listed, bg_mode = r.bg_mode, bg_pl = r.bg_pl, auto_next = r.auto_next, on_air_at = r.on_air_at, req_close_at = r.req_close_at,
         onair_state = r.onair_state, owner = coalesce(owner, auth.uid()) where code = p_code;
  return jsonb_build_object('ok', true);
end $$;

-- 방 만들기 (p_mode: me · group · cafe · onair / p_src: 'dj' · 'dantok:<방이름>' · 'wafa' 등)
drop function if exists public.dj_room_create(text, text, text, text);
create or replace function public.dj_room_create(p_name text, p_guest text, p_nick text, p_src text default null, p_mode text default 'group', p_opts jsonb default '{}') returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare c text; n int := 0; v_mode text := case when p_mode in ('me', 'group', 'cafe', 'onair') then p_mode else 'group' end; x jsonb; v_nick text := coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), '우리');
begin
  if not _dj_ok(p_guest) then return jsonb_build_object('ok', false, 'error', 'guest'); end if;
  if (select count(*) from dj_rooms where owner_guest = p_guest and created_at > now() - interval '1 day') >= 10 then return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
  if v_mode = 'me' then   -- 내 전용 DJ 는 기기마다 하나 — 있으면 그 방
    select code into c from dj_rooms where owner_guest = p_guest and mode = 'me' order by created_at limit 1;
    if c is not null then return jsonb_build_object('ok', true, 'code', c, 'again', true); end if;
  end if;
  loop
    c := substr(translate(md5(random()::text || clock_timestamp()::text), '0123456789', 'ghjkmnpqrs'), 1, 6);
    exit when not exists (select 1 from dj_rooms where code = c); n := n + 1; exit when n > 8;
  end loop;
  insert into dj_rooms(code, name, owner_guest, owner, src, mode, tok, voice, auto_next, listed, bg_mode)
  values (c, coalesce(nullif(left(btrim(coalesce(p_name, '')), 40), ''),
                     case v_mode when 'me' then v_nick || '의 DJ' when 'cafe' then v_nick || '의 음악다방' when 'onair' then v_nick || '의 신청곡 방송' else v_nick || '의 DJ 방' end),
          p_guest, auth.uid(), left(coalesce(p_src, 'dj'), 60), v_mode, md5(random()::text || clock_timestamp()::text || c),
          v_mode = 'onair', v_mode = 'me', v_mode = 'cafe', case when v_mode = 'cafe' then 'hist' else 'off' end);
  insert into dj_members(room, guest, nick, state) values (c, p_guest, v_nick, 'in');
  if p_opts is not null and p_opts <> '{}'::jsonb then
    x := dj_room_set(c, p_guest, p_opts);
    if not (x->>'ok')::boolean then delete from dj_rooms where code = c; return x; end if;
  end if;
  return jsonb_build_object('ok', true, 'code', c);
end $$;

-- 들어가기: link 방은 바로 · pin 은 암호(1시간에 10번까지) · approve 는 방장 허락 기다림 · me 는 주인만
create or replace function public.dj_join(p_code text, p_guest text, p_nick text, p_pin text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; m dj_members; v_nick text := coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), '손님');
begin
  if not _dj_ok(p_guest) then return jsonb_build_object('ok', false, 'error', 'guest'); end if;
  select * into r from dj_rooms where code = p_code;
  if r.code is null then return jsonb_build_object('ok', false, 'error', 'no_room'); end if;
  if _dj_owner(r, p_guest) then return jsonb_build_object('ok', true, 'state', 'in'); end if;
  if r.mode = 'me' then return jsonb_build_object('ok', false, 'error', 'private'); end if;
  select * into m from dj_members where room = p_code and guest = p_guest;
  if m.state = 'out' then return jsonb_build_object('ok', false, 'error', 'banned'); end if;
  if m.state = 'in' then update dj_members set nick = v_nick, at = now() where room = p_code and guest = p_guest; return jsonb_build_object('ok', true, 'state', 'in'); end if;
  if r.mode = 'group' and r.lock_kind = 'pin' then
    if m.state = 'try' and m.tries >= 10 and m.at > now() - interval '1 hour' then return jsonb_build_object('ok', false, 'error', 'pin_lock'); end if;
    if coalesce(p_pin, '') = '' then return jsonb_build_object('ok', false, 'error', 'pin'); end if;
    if r.pin_hash is distinct from md5(r.code || ':' || p_pin) then
      insert into dj_members(room, guest, nick, state, tries) values (p_code, p_guest, v_nick, 'try', 1)
        on conflict (room, guest) do update set tries = case when dj_members.at < now() - interval '1 hour' then 1 else dj_members.tries + 1 end, at = now();
      return jsonb_build_object('ok', false, 'error', 'pin_wrong');
    end if;
  elsif r.mode = 'group' and r.lock_kind = 'approve' then
    insert into dj_members(room, guest, nick, state) values (p_code, p_guest, v_nick, 'wait')
      on conflict (room, guest) do update set nick = v_nick, state = 'wait', at = now();
    return jsonb_build_object('ok', false, 'error', 'wait');
  end if;
  insert into dj_members(room, guest, nick, state) values (p_code, p_guest, v_nick, 'in')
    on conflict (room, guest) do update set nick = v_nick, state = 'in', tries = 0, at = now();
  return jsonb_build_object('ok', true, 'state', 'in');
end $$;

-- 👥 방장: 들어오기 허락 · 내보내기(in · out)
create or replace function public.dj_member_set(p_code text, p_guest text, p_target text, p_state text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms;
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_owner(r, p_guest) or p_state not in ('in', 'out') or p_target = r.owner_guest then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  update dj_members set state = p_state, at = now() where room = p_code and guest = p_target;
  if p_state = 'out' then
    update dj_queue set status = 'removed' where room = p_code and guest = p_target and status in ('wait', 'pend');
    update dj_memos set hidden = true where room = p_code and guest = p_target;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- 📖 방 상태 한 번에 (들을 수 있는 사람에게만) — 화면은 이것만 읽음
create or replace function public.dj_state(p_code text, p_guest text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r dj_rooms; own boolean; st text; q jsonb; extra jsonb := '{}'::jsonb;
begin
  select * into r from dj_rooms where code = p_code;
  if r.code is null then return jsonb_build_object('ok', false, 'error', 'no_room'); end if;
  if not _dj_can(r, p_guest) then
    select state into st from dj_members where room = p_code and guest = p_guest;
    return jsonb_build_object('ok', false, 'error', case when r.mode = 'me' then 'private' when st = 'out' then 'banned' when st = 'wait' then 'wait'
                                                          when r.lock_kind = 'pin' then 'pin' else 'join' end,
                              'mode', r.mode, 'name', case when r.mode = 'me' then null else r.name end);
  end if;
  own := _dj_owner(r, p_guest);
  if not own and r.mode <> 'group' and not exists (select 1 from dj_members where room = p_code and guest = p_guest) then
    -- 음악다방 · 방송 · 링크 방: 처음 온 손님도 바로 읽기는 됨 (신청은 dj_join 뒤)
    null;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'video_id', video_id, 'title', title, 'channel', channel, 'thumb', thumb, 'dur', dur,
           'nick', nick, 'note', note, 'n_also', cardinality(also), 'mine', guest = p_guest or p_guest = any(also), 'status', status, 'ord', ord, 'auto', auto)
           order by case status when 'playing' then 0 when 'wait' then 1 else 2 end, ord nulls last, created_at), '[]'::jsonb)
    into q from dj_queue
   where room = p_code and (status in ('wait', 'playing') or (status in ('pend', 'no') and (own or guest = p_guest)));
  if r.mode = 'cafe' or r.mode = 'group' then
    extra := extra || jsonb_build_object('memos', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nick', nick, 'text', text, 'at', at, 'mine', guest = p_guest) order by at desc), '[]'::jsonb)
                                                   from (select * from dj_memos where room = p_code and not hidden order by at desc limit 40) z));
  end if;
  if own then
    extra := extra || jsonb_build_object('members', (select coalesce(jsonb_agg(jsonb_build_object('guest', guest, 'nick', nick, 'state', state, 'at', at) order by state desc, at desc), '[]'::jsonb)
                                                     from (select * from dj_members where room = p_code and guest <> r.owner_guest and state in ('in', 'wait', 'out') order by at desc limit 100) z));
  end if;
  return jsonb_build_object('ok', true, 'now', now(), 'owner', own,
    'joined', own or exists (select 1 from dj_members where room = p_code and guest = p_guest and state = 'in'),
    'room', jsonb_build_object('code', r.code, 'name', r.name, 'mode', r.mode, 'tok', r.tok, 'now_id', r.now_id, 'now_video', r.now_video, 'now_title', r.now_title,
      'now_by', r.now_by, 'now_note', r.now_note, 'started_at', r.started_at, 'paused_pos', r.paused_pos, 'skip_for', r.skip_for, 'skip_n', cardinality(r.skip_votes),
      'voice', r.voice, 'voice_post', r.voice_post, 'prev_id', r.prev_id, 'lock_kind', r.lock_kind, 'intro', r.intro, 'dj_name', r.dj_name, 'mood', r.mood,
      'listed', r.listed, 'bg_mode', r.bg_mode, 'bg_pl', case when own then r.bg_pl end, 'auto_next', r.auto_next,
      'on_air_at', r.on_air_at, 'req_close_at', r.req_close_at, 'onair_state', r.onair_state),
    'queue', q) || extra;
end $$;

-- 다음 곡 (안쪽용 — 검사 없음)
--   방송(onair): 방장이 정한 순서대로 · 방송 중일 때만 · 다 틀면 방송 끝
--   그 밖: 함께 신청이 많은 곡 먼저 · 같은 사람이 연달아 차지하지 않게 · 먼저 신청한 순 · 비면 배경음악(hist · pl)
create or replace function public._dj_next(p_code text, p_expect bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; q dj_queue; bv text; bt text; bc text; bth text; bd int;
begin
  select * into r from dj_rooms where code = p_code for update;
  if r.code is null then return jsonb_build_object('ok', false, 'error', 'no_room'); end if;
  if p_expect is distinct from r.now_id then return jsonb_build_object('ok', true, 'moved', false); end if;
  if r.now_id is not null then update dj_queue set status = 'done', played_at = coalesce(played_at, now()) where id = r.now_id and status = 'playing'; end if;
  if r.mode = 'onair' then
    if r.onair_state <> 'live' then
      update dj_rooms set now_id = null, now_video = null, now_title = null, now_by = null, now_note = null, started_at = null, paused_pos = null where code = p_code;
      return jsonb_build_object('ok', true, 'moved', true, 'empty', true);
    end if;
    select * into q from dj_queue where room = p_code and status = 'wait' order by ord nulls last, created_at limit 1;
  else
    select * into q from dj_queue where room = p_code and status = 'wait'
     order by auto asc, (guest = coalesce(r.last_guest, '')) asc, cardinality(also) desc, created_at asc limit 1;
  end if;
  if q.id is null and r.mode <> 'onair' and r.bg_mode in ('hist', 'pl') then    -- ☕ 배경음악: 1시간 안에 안 나온 곡 중 아무거나
    if r.bg_mode = 'pl' and r.bg_pl is not null then
      select video_id, title, channel, thumb, dur into bv, bt, bc, bth, bd from dj_playlist_items i where i.pl = r.bg_pl
         and not exists (select 1 from dj_queue x where x.room = p_code and x.video_id = i.video_id and x.played_at > now() - interval '1 hour') order by random() limit 1;
    end if;
    if bv is null then
      select video_id, title, channel, thumb, dur into bv, bt, bc, bth, bd from (select distinct on (video_id) * from dj_queue where room = p_code and status = 'done' order by video_id, played_at desc) x
       where not exists (select 1 from dj_queue y where y.room = p_code and y.video_id = x.video_id and y.played_at > now() - interval '1 hour') order by random() limit 1;
    end if;
    if bv is not null then
      insert into dj_queue(room, video_id, title, channel, thumb, dur, guest, nick, auto) values (p_code, bv, bt, bc, bth, bd, r.owner_guest, coalesce(r.dj_name, 'DJ'), true)
      returning * into q;
    end if;
  end if;
  if q.id is null then
    update dj_rooms set now_id = null, now_video = null, now_title = null, now_by = null, now_note = null, started_at = null, paused_pos = null,
                        skip_for = null, skip_votes = '{}', prev_id = r.now_id,
                        onair_state = case when r.mode = 'onair' then 'ended' else onair_state end where code = p_code;
    return jsonb_build_object('ok', true, 'moved', true, 'empty', true);
  end if;
  update dj_queue set status = 'playing', played_at = now() where id = q.id;
  update dj_rooms set now_id = q.id, now_video = q.video_id, now_title = q.title,
                      now_by = case when q.auto then null else q.nick || case when cardinality(q.also) > 0 then ' 외 ' || cardinality(q.also) || '명' else '' end end,
                      now_note = q.note,
                      started_at = now() + case when q.auto then interval '2 seconds'
                                                when r.voice and r.voice_post and r.now_id is not null then interval '20 seconds'
                                                when r.voice or (r.voice_post and r.now_id is not null) then interval '14 seconds' else interval '2 seconds' end,
                      prev_id = r.now_id, paused_pos = null, last_guest = case when q.auto then last_guest else q.guest end,
                      skip_for = null, skip_votes = '{}', active_at = now() where code = p_code;
  return jsonb_build_object('ok', true, 'moved', true, 'id', q.id);
end $$;
drop function if exists public.dj_next(text, bigint);
create or replace function public.dj_next(p_code text, p_expect bigint, p_guest text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms;
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_can(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'no_access'); end if;
  return _dj_next(p_code, p_expect);
end $$;

-- 처음 신청하는 손님을 들어온 사람으로 적기 (link · cafe · onair)
create or replace function public._dj_enter(r public.dj_rooms, p_guest text, p_nick text) returns void language sql volatile security definer set search_path = public as $$
  insert into dj_members(room, guest, nick, state) values (r.code, p_guest, p_nick, 'in')
  on conflict (room, guest) do update set nick = excluded.nick, at = now() where dj_members.state = 'in';
$$;

-- 신청: 같은 곡이 줄에 있으면 합침(함께 신청) · 한 사람 3곡까지 · 줄 60곡까지 · 30분 안에 들은 곡이면 알려 줌(p_force 로 그래도 신청)
--   방송: 손님 신청은 「신청함」(pend)으로 → 방장이 골라 순서를 정함 · 마감 뒤에는 받지 않음
drop function if exists public.dj_add(text, text, text, text, text, text, text, int, text, boolean);
create or replace function public.dj_add(p_code text, p_guest text, p_nick text, p_video text, p_title text, p_channel text, p_thumb text, p_dur int,
                                         p_note text default null, p_force boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare q dj_queue; v_nick text := coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), '손님'); r dj_rooms; v_id bigint; own boolean; v_st text := 'wait'; v_ord int;
        v_note text := nullif(left(btrim(coalesce(p_note, '')), 200), '');
begin
  if not _dj_ok(p_guest) or coalesce(p_video, '') !~ '^[A-Za-z0-9_-]{11}$' then return jsonb_build_object('ok', false, 'error', 'bad'); end if;
  select * into r from dj_rooms where code = p_code; if r.code is null then return jsonb_build_object('ok', false, 'error', 'no_room'); end if;
  if not _dj_can(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'no_access'); end if;
  own := _dj_owner(r, p_guest);
  if not own then perform _dj_enter(r, p_guest, v_nick); end if;
  if r.mode = 'onair' then
    if r.onair_state = 'ended' then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
    if not own and r.onair_state = 'before' and r.req_close_at is not null and now() > r.req_close_at then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
    if own then v_st := 'wait'; select coalesce(max(ord), 0) + 1 into v_ord from dj_queue where room = p_code and status in ('wait', 'playing'); else v_st := 'pend'; end if;
  end if;
  select * into q from dj_queue where room = p_code and video_id = p_video and status in ('pend', 'wait', 'playing') and not auto limit 1;
  if q.id is not null then
    if q.guest = p_guest or p_guest = any(q.also) then return jsonb_build_object('ok', true, 'merged', true, 'id', q.id, 'already', true); end if;
    update dj_queue set also = array_append(also, p_guest), also_nick = array_append(also_nick, v_nick),
                        note = case when note is null then v_note when v_note is null or r.mode <> 'onair' then note else left(note || ' / ' || v_nick || ': ' || v_note, 400) end where id = q.id;
    update dj_rooms set active_at = now() where code = p_code;
    return jsonb_build_object('ok', true, 'merged', true, 'id', q.id, 'n', cardinality(q.also) + 2, 'pend', q.status = 'pend');
  end if;
  if not p_force and r.mode <> 'onair' and exists (select 1 from dj_queue where room = p_code and video_id = p_video and status = 'done' and played_at > now() - interval '30 minutes') then
    return jsonb_build_object('ok', false, 'error', 'recent'); end if;
  if not own and r.mode <> 'me' and (select count(*) from dj_queue where room = p_code and guest = p_guest and status in ('wait', 'pend')) >= 3 then return jsonb_build_object('ok', false, 'error', 'my_limit'); end if;
  if (select count(*) from dj_queue where room = p_code and status in ('wait', 'pend')) >= (case when r.mode = 'onair' then 200 else 60 end) then return jsonb_build_object('ok', false, 'error', 'full'); end if;
  -- 배경음악이 나오는 중이면 신청곡을 바로 틀 수 있게
  insert into dj_queue(room, video_id, title, channel, thumb, dur, guest, nick, note, status, ord)
  values (p_code, p_video, left(coalesce(p_title, ''), 150), left(coalesce(p_channel, ''), 80), left(coalesce(p_thumb, ''), 300), p_dur, p_guest, v_nick, v_note, v_st, v_ord) returning id into v_id;
  update dj_rooms set active_at = now() where code = p_code;
  if r.now_id is null and (r.mode <> 'onair' or r.onair_state = 'live') then perform _dj_next(p_code, null); end if;      -- 아무것도 안 나오고 있으면 바로 틀기
  return jsonb_build_object('ok', true, 'id', v_id, 'pend', v_st = 'pend');
end $$;

-- 건너뛰기: 방장은 바로 · 다른 사람은 투표(듣는 사람 절반 이상, 최소 2표) · 배경음악은 누구나 바로
create or replace function public.dj_skip(p_code text, p_guest text, p_listeners int default 1) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; v text[]; need int := greatest(2, ceil(greatest(coalesce(p_listeners, 1), 1) / 2.0)::int); a boolean;
begin
  select * into r from dj_rooms where code = p_code for update;
  if not _dj_can(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'no_access'); end if;
  if r.now_id is null then return jsonb_build_object('ok', false, 'error', 'nothing'); end if;
  select auto into a from dj_queue where id = r.now_id;
  if _dj_owner(r, p_guest) or coalesce(a, false) then
    update dj_queue set status = 'skipped', played_at = now() where id = r.now_id;
    return _dj_next(p_code, r.now_id) || jsonb_build_object('by', 'owner');
  end if;
  v := case when r.skip_for = r.now_id then r.skip_votes else '{}' end;
  if not (p_guest = any(v)) then v := array_append(v, p_guest); end if;
  update dj_rooms set skip_for = r.now_id, skip_votes = v where code = p_code;
  if cardinality(v) >= need then
    update dj_queue set status = 'skipped', played_at = now() where id = r.now_id;
    return _dj_next(p_code, r.now_id) || jsonb_build_object('by', 'vote');
  end if;
  return jsonb_build_object('ok', true, 'votes', cardinality(v), 'need', need);
end $$;

-- 방장: 멈춤 · 다시 재생 / 줄에서 빼기(방장 또는 신청한 본인)
create or replace function public.dj_pause(p_code text, p_guest text, p_pause boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms;
begin
  select * into r from dj_rooms where code = p_code for update;
  if not _dj_owner(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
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
  select * into q from dj_queue where id = p_id and status in ('wait', 'pend', 'no');
  if q.id is null then return jsonb_build_object('ok', false); end if;
  select * into r from dj_rooms where code = q.room;
  if not (q.guest = p_guest or _dj_owner(r, p_guest)) then return jsonb_build_object('ok', false, 'error', 'not_yours'); end if;
  update dj_queue set status = 'removed' where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- 📻 방송: 신청함에서 고르기(채택 · 안 함) · 순서 옮기기 · 지금 시작 · 끝내기
create or replace function public.dj_pick(p_code text, p_guest text, p_id bigint, p_pick boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; n int;
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_owner(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if p_pick then
    select coalesce(max(ord), 0) + 1 into n from dj_queue where room = p_code and status in ('wait', 'playing', 'done');
    update dj_queue set status = 'wait', ord = n where id = p_id and room = p_code and status in ('pend', 'no');
    if r.now_id is null and r.onair_state = 'live' then perform _dj_next(p_code, null); end if;
  else
    update dj_queue set status = 'no', ord = null where id = p_id and room = p_code and status in ('pend', 'wait');
  end if;
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.dj_move(p_code text, p_guest text, p_id bigint, p_dir int) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; a dj_queue; b dj_queue;
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_owner(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  -- 순서 번호가 없는 곡에도 번호를 매겨 둠
  update dj_queue d set ord = z.rn + coalesce((select max(ord) from dj_queue where room = p_code and status in ('done', 'playing')), 0)
    from (select id, row_number() over (order by ord nulls last, created_at) rn from dj_queue where room = p_code and status = 'wait') z where d.id = z.id;
  select * into a from dj_queue where id = p_id and room = p_code and status = 'wait';
  if a.id is null then return jsonb_build_object('ok', false); end if;
  if p_dir < 0 then select * into b from dj_queue where room = p_code and status = 'wait' and ord < a.ord order by ord desc limit 1;
  else select * into b from dj_queue where room = p_code and status = 'wait' and ord > a.ord order by ord asc limit 1; end if;
  if b.id is null then return jsonb_build_object('ok', true, 'moved', false); end if;
  update dj_queue set ord = b.ord where id = a.id; update dj_queue set ord = a.ord where id = b.id;
  return jsonb_build_object('ok', true, 'moved', true);
end $$;
create or replace function public.dj_onair(p_code text, p_guest text, p_start boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms;
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_owner(r, p_guest) or r.mode <> 'onair' then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if p_start then
    update dj_rooms set onair_state = 'live', active_at = now() where code = p_code;
    if r.now_id is null then return _dj_next(p_code, null); end if;
  else
    update dj_queue set status = 'done', played_at = coalesce(played_at, now()) where id = r.now_id and status = 'playing';
    update dj_rooms set onair_state = 'ended', now_id = null, now_video = null, now_title = null, now_by = null, now_note = null, started_at = null, paused_pos = null where code = p_code;
  end if;
  return jsonb_build_object('ok', true);
end $$;
-- 매분: 방송 시각이 된 방을 자동 시작 (6시간 지나도록 안 열린 방은 그대로 둠)
create or replace function public.dj_onair_tick() returns int
language plpgsql volatile security definer set search_path = public as $$
declare c text; n int := 0;
begin
  for c in select code from dj_rooms where mode = 'onair' and onair_state = 'before' and on_air_at <= now() and on_air_at > now() - interval '6 hours' loop
    update dj_rooms set onair_state = 'live', active_at = now() where code = c;
    perform _dj_next(c, (select now_id from dj_rooms where code = c)); n := n + 1;
  end loop;
  return n;
end $$;

-- ☕ 방명록 (음악다방 · 소모임) — 20초에 한 번 · 100자 · 나쁜 말 · 전화번호는 받지 않음
create or replace function public.dj_memo_add(p_code text, p_guest text, p_nick text, p_text text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; v text := left(btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g')), 100); v_nick text := coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), '손님');
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_can(r, p_guest) or r.mode not in ('cafe', 'group') then return jsonb_build_object('ok', false, 'error', 'no_access'); end if;
  if length(v) = 0 then return jsonb_build_object('ok', false, 'error', 'empty'); end if;
  if v ~* '(시발|씨발|ㅅㅂ|ㅆㅂ|병신|ㅂㅅ|개새|좆|존나|썅|fuck|shit|bitch)' then return jsonb_build_object('ok', false, 'error', 'bad_word'); end if;
  if regexp_replace(v, '[^0-9]', '', 'g') ~ '01[016789][0-9]{7,8}' then return jsonb_build_object('ok', false, 'error', 'no_phone'); end if;
  if exists (select 1 from dj_memos where room = p_code and guest = p_guest and at > now() - interval '20 seconds') then return jsonb_build_object('ok', false, 'error', 'slow'); end if;
  if not _dj_owner(r, p_guest) then perform _dj_enter(r, p_guest, v_nick); end if;
  insert into dj_memos(room, guest, nick, text) values (p_code, p_guest, v_nick, v);
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.dj_memo_del(p_code text, p_guest text, p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms;
begin
  select * into r from dj_rooms where code = p_code;
  update dj_memos set hidden = true where id = p_id and room = p_code and (guest = p_guest or _dj_owner(r, p_guest));
  return jsonb_build_object('ok', found);
end $$;
-- 🚩 신고 (방명록 글 · 곡 · 방) — 하루 20번까지 · 방명록 글은 3명이 신고하면 가림
create or replace function public.dj_report(p_code text, p_guest text, p_kind text, p_target text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if not _dj_ok(p_guest) or p_kind not in ('memo', 'song', 'room') then return jsonb_build_object('ok', false, 'error', 'bad'); end if;
  if (select count(*) from dj_reports where guest = p_guest and at > now() - interval '1 day') >= 20 then return jsonb_build_object('ok', false, 'error', 'slow'); end if;
  if exists (select 1 from dj_reports where room = p_code and guest = p_guest and kind = p_kind and target is not distinct from p_target) then return jsonb_build_object('ok', true); end if;
  insert into dj_reports(room, guest, kind, target) values (p_code, p_guest, p_kind, left(p_target, 40));
  if p_kind = 'memo' and (select count(distinct guest) from dj_reports where room = p_code and kind = 'memo' and target = p_target) >= 3 then
    update dj_memos set hidden = true where room = p_code and id::text = p_target;
  end if;
  if p_kind = 'room' and (select count(distinct guest) from dj_reports where room = p_code and kind = 'room') >= 5 then
    update dj_rooms set listed = false where code = p_code;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- 🏘 음악다방 골목 · 📻 방송 편성표 (목록에 올린 곳만)
create or replace function public.dj_cafe_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', code, 'name', name, 'intro', left(intro, 120), 'mood', mood, 'dj_name', dj_name, 'now_title', now_title, 'active_at', active_at) order by active_at desc), '[]'::jsonb)
    from (select * from dj_rooms where mode = 'cafe' and listed and active_at > now() - interval '30 days' order by active_at desc limit 40) z
$$;
create or replace function public.dj_onair_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', code, 'name', name, 'intro', left(intro, 160), 'dj_name', dj_name, 'on_air_at', on_air_at, 'req_close_at', req_close_at,
           'state', onair_state, 'now_title', now_title) order by (onair_state = 'live') desc, on_air_at), '[]'::jsonb)
    from (select * from dj_rooms where mode = 'onair' and listed and onair_state in ('before', 'live') and on_air_at > now() - interval '6 hours' order by on_air_at limit 40) z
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
-- 방 기록 → 플레이리스트 · 플레이리스트 → 방에 한꺼번에 신청(최대 30곡 · 방송은 방장만)
drop function if exists public.dj_room_history(text);
create or replace function public.dj_room_history(p_code text, p_guest text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r dj_rooms;
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_can(r, p_guest) then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('video_id', video_id, 'title', title, 'channel', channel, 'thumb', thumb, 'dur', dur, 'nick', case when auto then null else nick end) order by played_at desc), '[]'::jsonb)
    from (select distinct on (video_id) * from dj_queue where room = p_code and status in ('done', 'playing', 'skipped') order by video_id, played_at desc) z);
end $$;
create or replace function public.dj_pl_to_room(p_pl bigint, p_code text, p_guest text, p_nick text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); x record; n int := 0; r dj_rooms; own boolean; o int;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if not exists (select 1 from dj_playlists where id = p_pl and owner = me) then return jsonb_build_object('ok', false, 'error', 'not_yours'); end if;
  select * into r from dj_rooms where code = p_code;
  if not _dj_can(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'no_access'); end if;
  own := _dj_owner(r, p_guest);
  if r.mode = 'onair' and not own then return jsonb_build_object('ok', false, 'error', 'onair_owner'); end if;
  if r.mode not in ('me', 'onair') and not own then return jsonb_build_object('ok', false, 'error', 'owner_only'); end if;
  select coalesce(max(ord), 0) into o from dj_queue where room = p_code and status in ('wait', 'playing', 'done');
  for x in select * from dj_playlist_items where pl = p_pl order by added_at limit 30 loop
    if not exists (select 1 from dj_queue where room = p_code and video_id = x.video_id and status in ('wait', 'playing', 'pend')) then
      n := n + 1;
      insert into dj_queue(room, video_id, title, channel, thumb, dur, guest, nick, ord) values (p_code, x.video_id, x.title, x.channel, x.thumb, x.dur, p_guest,
        coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), '손님'), case when r.mode = 'onair' then o + n end);
    end if;
  end loop;
  if r.now_id is null and n > 0 and (r.mode <> 'onair' or r.onair_state = 'live') then perform _dj_next(p_code, null); end if;
  return jsonb_build_object('ok', true, 'n', n);
end $$;

-- 관리자 통계
create or replace function public.admin_dj_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  return jsonb_build_object('rooms_7d', (select count(*) from dj_rooms where created_at > now() - interval '7 days'),
    'by_mode', (select coalesce(jsonb_object_agg(mode, n), '{}'::jsonb) from (select mode, count(*) n from dj_rooms group by mode) z),
    'active_today', (select count(*) from dj_rooms where active_at > now() - interval '1 day'),
    'songs_7d', (select count(*) from dj_queue where created_at > now() - interval '7 days' and not auto),
    'search_today', (select count(*) from dj_search_log where at > now() - interval '1 day' and not cached),
    'reports_open', (select count(*) from dj_reports where not done),
    'top', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select jsonb_build_object('title', min(title), 'n', count(*)) x from dj_queue
             where created_at > now() - interval '7 days' and not auto group by video_id order by count(*) desc limit 10) t));
end $$;

drop function if exists public.dj_set_voice(text, text, boolean, boolean);
drop function if exists public.dj_set_voice(text, text, boolean);
drop function if exists public.dj_rename(text, text, text);
do $$ declare f text; begin
  foreach f in array array['_dj_can(dj_rooms,text)', '_dj_owner(dj_rooms,text)', '_dj_next(text,bigint)', '_dj_enter(dj_rooms,text,text)', 'dj_onair_tick()', '_dj_ping()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
  end loop;
  foreach f in array array['dj_room_create(text,text,text,text,text,jsonb)', 'dj_room_set(text,text,jsonb)', 'dj_join(text,text,text,text)', 'dj_member_set(text,text,text,text)',
    'dj_state(text,text)', 'dj_add(text,text,text,text,text,text,text,int,text,boolean)', 'dj_next(text,bigint,text)',
    'dj_skip(text,text,int)', 'dj_pause(text,text,boolean)', 'dj_remove(bigint,text)', 'dj_pick(text,text,bigint,boolean)', 'dj_move(text,text,bigint,int)',
    'dj_onair(text,text,boolean)', 'dj_memo_add(text,text,text,text)', 'dj_memo_del(text,text,bigint)', 'dj_report(text,text,text,text)',
    'dj_cafe_list()', 'dj_onair_list()', 'dj_room_history(text,text)'] loop
    execute 'revoke all on function public.' || f || ' from public'; execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
  foreach f in array array['dj_pl_mine()', 'dj_pl_items(bigint)', 'dj_pl_add(bigint,text,jsonb)', 'dj_pl_remove(bigint)', 'dj_pl_delete(bigint)',
    'dj_pl_to_room(bigint,text,text,text)', 'admin_dj_stats()'] loop
    execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;

-- ⏰ 방송 자동 시작 (매분)
do $$ begin
  begin perform cron.unschedule('dj-onair'); exception when others then null; end;
  begin perform cron.schedule('dj-onair', '* * * * *', 'select public.dj_onair_tick()'); exception when others then null; end;
end $$;

select 'dj ok' as result, (select count(*) from public.dj_rooms) as rooms,
       exists (select 1 from pg_namespace where nspname = 'cron') as onair_timer;
