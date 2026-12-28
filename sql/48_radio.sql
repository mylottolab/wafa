-- 📻 48 · 보이는 개인 라디오 (2026-12-29) — 부름 서버 · 47 다음에 Run · 다시 돌려도 안전 · 맨 아래 'radio ok'
--   방송국 = DJ 위브의 방 하나(mode 'station') + 방송국 정보 + 주간 편성표 → 함께 듣기 · 신청 · AI DJ · 징글은 DJ 엔진 그대로
--   신청 세 가지: 📝 신청창(dj_add) · ☎️ 다이얼 전화(전화선 하나 — radio_dial/hangup · 말은 dj-search) · 💌 엽서(radio_cards · AI가 읽음)
--   🎤 내 곡: 방송국 주인이 올린 본인 곡(radio_tracks) — 기본 5곡 + 보관권(월 10 · 50 · 100곡) · 신고 3번이면 잠시 내림
--   ⏰ 1분마다 radio_tick: 지금 시각의 프로그램으로 방 설정을 바꿈(DJ 이름 · AI 멘트 · 분위기 · 플레이리스트 · 징글 · 신청 방식)
--   🎨 청취자 화면은 그 방송국만의 독립된 모습(로고 · 색 · 탭 이름 · 홈 화면 아이콘) — 우리 앱 메뉴는 숨기고 맨 아래 「Powered by 위브」만
--   요금(46 · 47): radio_open 개설 30,000 · radio_1m 9,900(AI 1,500) · radio_12m 99,000(AI 18,000) + 보관권 radio_tracks_10 1,100 · _50 5,500 · _100 9,900
alter table public.dj_rooms drop constraint if exists dj_rooms_mode_chk;
alter table public.dj_rooms add constraint dj_rooms_mode_chk check (mode in ('me', 'group', 'cafe', 'onair', 'station'));
alter table public.dj_rooms add column if not exists station_id bigint;
alter table public.dj_rooms add column if not exists program_id bigint;
alter table public.dj_rooms add column if not exists now_track_url text;
alter table public.dj_rooms add column if not exists now_card bigint;
alter table public.dj_queue add column if not exists src text not null default 'yt';
alter table public.dj_queue add column if not exists track_id bigint;
alter table public.dj_queue add column if not exists card_id bigint;
alter table public.dj_wallet add column if not exists track_slots int not null default 0;
alter table public.dj_wallet add column if not exists track_until timestamptz;

create table if not exists public.radio_stations (
  id bigserial primary key,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,19}$'),     -- 주소 이름 (wafa.kr/radio/?s=mihwafm)
  call_name text not null, freq text, owner uuid not null references auth.users(id) on delete cascade,
  room text not null references public.dj_rooms(code) on delete cascade,
  intro text, color text not null default '#7C3AED', lang text not null default 'ko', tz text not null default 'Asia/Seoul',
  listed boolean not null default true, offair text not null default 'auto' check (offair in ('auto', 'rest')),   -- 편성이 빈 시간: 자동 편성 · 쉬기
  phone_open boolean not null default true, cards_open boolean not null default true,
  logo text, cover text, slogan text, theme jsonb not null default '{}',   -- 🎨 독립 방송국처럼 보이게: 로고 · 배경 그림 · 슬로건 · 색(theme: bg · fg · accent)
  links jsonb not null default '[]',                                         -- 방송국 SNS · 홈페이지 링크 (이름 · 주소)
  greet text, greet_lang text,                                               -- ☎️ 전화 받을 때 인사(AI 목소리 · 한 번 만들어 둠)
  created_at timestamptz not null default now(), active_at timestamptz not null default now()
);
create table if not exists public.radio_programs (
  id bigserial primary key, station bigint not null references public.radio_stations(id) on delete cascade,
  name text not null, dj_name text, intro text, mood text,
  days int not null default 127 check (days between 1 and 127),             -- 요일 비트: 월 1 · 화 2 · 수 4 · 목 8 · 금 16 · 토 32 · 일 64
  start_min int not null check (start_min between 0 and 1439), end_min int not null check (end_min between 1 and 1440),
  voice boolean not null default true, voice_post boolean not null default false,
  pl bigint,                                                                 -- 빈 시간 · 신청이 없을 때 틀 플레이리스트
  req_open boolean not null default true, req_mode text not null default 'pick' check (req_mode in ('auto', 'pick')),
  phone boolean not null default true, cards boolean not null default true,
  jingle_ids bigint[] not null default '{}', jingle_when text not null default 'start',
  created_at timestamptz not null default now()
);
create index if not exists radio_programs_st on public.radio_programs(station);
create table if not exists public.radio_line (station bigint primary key references public.radio_stations(id) on delete cascade, guest text not null, nick text, until timestamptz not null);
create table if not exists public.radio_cards (
  id bigserial primary key, station bigint not null references public.radio_stations(id) on delete cascade,
  guest text not null, nick text not null, kind text not null check (kind in ('text', 'image')),
  text text, url text, public_ok boolean not null default false,
  status text not null default 'private' check (status in ('private', 'review', 'public', 'hidden')),
  flags jsonb, queue_id bigint, created_at timestamptz not null default now()
);
create index if not exists radio_cards_st on public.radio_cards(station, status, created_at desc);
create table if not exists public.radio_tracks (
  id bigserial primary key, owner uuid not null references auth.users(id) on delete cascade,
  title text not null, artist text, cover text, url text not null, path text not null, dur int, lyrics text,
  rights_ok boolean not null check (rights_ok), status text not null default 'active' check (status in ('active', 'removed', 'held')),
  plays int not null default 0, size_kb int, created_at timestamptz not null default now()
);
create index if not exists radio_tracks_owner on public.radio_tracks(owner, status);
create table if not exists public.radio_reports (id bigserial primary key, kind text not null, target bigint not null, guest text not null, reason text, at timestamptz not null default now(), unique (kind, target, guest));
do $$ declare t text; begin
  foreach t in array array['radio_stations', 'radio_programs', 'radio_line', 'radio_cards', 'radio_tracks', 'radio_reports'] loop
    execute 'alter table public.' || t || ' enable row level security';
    execute 'revoke all on public.' || t || ' from anon, authenticated';
    execute 'grant all on public.' || t || ' to service_role';
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;

-- 📦 파일 저장소 (R2 열쇠가 없을 때 쓰는 곳 — 열쇠가 들어오면 함수 radio-media 가 R2 로 올림) · 올리기는 함수가 준 1회용 주소로만
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('radio-media', 'radio-media', true, 26214400, array['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm', 'audio/x-m4a', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 26214400, allowed_mime_types = excluded.allowed_mime_types;

-- 🎤 내 곡 칸 수: 라디오 이용권이 살아 있으면 5곡 + 보관권
create or replace function public._radio_track_max(p_user uuid) returns int language sql stable security definer set search_path = public as $$
  select case when not _dj_radio_ok(p_user) then 0 else 5 + coalesce((select case when track_until > now() then track_slots else 0 end from dj_wallet where user_id = p_user), 0) end $$;

-- ───── 방송국 만들기 · 꾸미기 ─────
create or replace function public.radio_create(p_slug text, p_call text, p_freq text, p_guest text, p_nick text, p_lang text default 'ko') returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c text; sid bigint; v_slug text := lower(btrim(coalesce(p_slug, '')));
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if not _dj_ok(p_guest) then return jsonb_build_object('ok', false, 'error', 'guest'); end if;
  if not coalesce((select radio_until > now() from dj_wallet where user_id = me), false) then return jsonb_build_object('ok', false, 'error', 'need_plan'); end if;
  if (select count(*) from radio_stations where owner = me) >= coalesce((select radio_slots from dj_wallet where user_id = me), 0) then return jsonb_build_object('ok', false, 'error', 'need_open'); end if;
  if v_slug !~ '^[a-z0-9][a-z0-9-]{2,19}$' then return jsonb_build_object('ok', false, 'error', 'slug_form'); end if;
  if exists (select 1 from radio_stations where slug = v_slug) or v_slug in ('admin', 'radio', 'wafa', 'weve', 'burum', 'kbs', 'mbc', 'sbs', 'ebs', 'cbs', 'bbs', 'pbc', 'tbs', 'ytn', 'jtbc', 'arirang', 'tbn')
    then return jsonb_build_object('ok', false, 'error', 'slug_taken'); end if;
  if coalesce(btrim(p_call), '') = '' or btrim(p_call) ~* '^(kbs|mbc|sbs|ebs|cbs|bbs|pbc|tbs|ytn|jtbc|tbn|bbc|cnn|nhk)' then return jsonb_build_object('ok', false, 'error', 'call_name'); end if;
  loop c := substr(translate(md5(random()::text || clock_timestamp()::text), '0123456789', 'ghjkmnpqrs'), 1, 6); exit when not exists (select 1 from dj_rooms where code = c); end loop;
  insert into dj_rooms(code, name, owner_guest, owner, src, mode, tok, voice, bg_mode, lang, dj_name)
  values (c, left(btrim(p_call), 40), p_guest, me, 'radio', 'station', md5(random()::text || clock_timestamp()::text || c), true, 'hist',
          case when p_lang ~ '^(ko|en|ja|zh-Hans|zh-Hant|es|fr|de|pt|ru|ar|hi|vi|th|id|it)$' then p_lang else 'ko' end, left(btrim(p_call), 20));
  insert into dj_members(room, guest, nick, state) values (c, p_guest, coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), 'DJ'), 'in');
  insert into radio_stations(slug, call_name, freq, owner, room, lang) values (v_slug, left(btrim(p_call), 30), left(btrim(coalesce(p_freq, '')), 10), me, c,
          (select lang from dj_rooms where code = c)) returning id into sid;
  update dj_rooms set station_id = sid where code = c;
  insert into radio_programs(station, name, start_min, end_min, req_mode) values (sid, '종일 방송', 0, 1440, 'auto');   -- 처음엔 하루 종일 하나 (진행자가 바꿈)
  perform radio_tick_one(sid);
  return jsonb_build_object('ok', true, 'slug', v_slug, 'room', c, 'id', sid);
end $$;

create or replace function public._radio_mine(p_slug text) returns radio_stations language sql stable security definer set search_path = public as $$
  select * from radio_stations where slug = lower(p_slug) and owner = auth.uid() $$;

-- p: call_name · freq · intro · slogan · logo · cover · theme{bg,fg,accent} · links[{name,url}] · lang · tz · listed · offair · phone_open · cards_open
create or replace function public.radio_set(p_slug text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug); u text;
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  p := coalesce(p, '{}');
  if p ? 'call_name' and length(btrim(p->>'call_name')) > 0 then
    if btrim(p->>'call_name') ~* '^(kbs|mbc|sbs|ebs|cbs|bbs|pbc|tbs|ytn|jtbc|tbn|bbc|cnn|nhk)' then return jsonb_build_object('ok', false, 'error', 'call_name'); end if;
    s.call_name := left(btrim(p->>'call_name'), 30); end if;
  if p ? 'freq' then s.freq := nullif(left(btrim(p->>'freq'), 10), ''); end if;
  if p ? 'intro' then s.intro := nullif(left(btrim(p->>'intro'), 600), ''); end if;
  if p ? 'slogan' then s.slogan := nullif(left(btrim(p->>'slogan'), 60), ''); end if;
  foreach u in array array['logo', 'cover'] loop
    if p ? u and coalesce(p->>u, '') <> '' and p->>u !~ '^https://' then return jsonb_build_object('ok', false, 'error', 'bad_url'); end if;
  end loop;
  if p ? 'logo' then s.logo := nullif(p->>'logo', ''); end if;
  if p ? 'cover' then s.cover := nullif(p->>'cover', ''); end if;
  if p ? 'theme' and jsonb_typeof(p->'theme') = 'object' then
    s.theme := jsonb_strip_nulls(jsonb_build_object('bg', substring(p->'theme'->>'bg' from '^#[0-9A-Fa-f]{6}$'), 'fg', substring(p->'theme'->>'fg' from '^#[0-9A-Fa-f]{6}$'),
                                                    'accent', substring(p->'theme'->>'accent' from '^#[0-9A-Fa-f]{6}$'), 'style', substring(p->'theme'->>'style' from '^(classic|neon|paper|night)$')));
  end if;
  if p ? 'links' and jsonb_typeof(p->'links') = 'array' then
    s.links := coalesce((select jsonb_agg(jsonb_build_object('name', left(x->>'name', 20), 'url', x->>'url')) from jsonb_array_elements(p->'links') x
                          where coalesce(x->>'url', '') ~ '^https://' limit 6), '[]');
  end if;
  if p ? 'lang' and p->>'lang' ~ '^(ko|en|ja|zh-Hans|zh-Hant|es|fr|de|pt|ru|ar|hi|vi|th|id|it)$' then s.lang := p->>'lang'; end if;
  if p ? 'tz' and exists (select 1 from pg_timezone_names where name = p->>'tz') then s.tz := p->>'tz'; end if;
  if p ? 'listed' then s.listed := coalesce((p->>'listed')::boolean, true); end if;
  if p ? 'offair' and p->>'offair' in ('auto', 'rest') then s.offair := p->>'offair'; end if;
  if p ? 'phone_open' then s.phone_open := coalesce((p->>'phone_open')::boolean, true); end if;
  if p ? 'cards_open' then s.cards_open := coalesce((p->>'cards_open')::boolean, true); end if;
  update radio_stations set call_name = s.call_name, freq = s.freq, intro = s.intro, slogan = s.slogan, logo = s.logo, cover = s.cover, theme = s.theme, links = s.links,
         lang = s.lang, tz = s.tz, listed = s.listed, offair = s.offair, phone_open = s.phone_open, cards_open = s.cards_open,
         greet = case when s.lang is distinct from greet_lang then null else greet end where id = s.id;
  update dj_rooms set name = s.call_name, lang = s.lang where code = s.room;
  perform radio_tick_one(s.id);
  return jsonb_build_object('ok', true);
end $$;

-- 📅 프로그램 저장 (id 가 있으면 고침) · 지우기
create or replace function public.radio_program_save(p_slug text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug); v_id bigint := nullif(p->>'id', '')::bigint; v_pl bigint := nullif(p->>'pl', '')::bigint; st int; en int;
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if coalesce(btrim(p->>'name'), '') = '' then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  st := (p->>'start_min')::int; en := (p->>'end_min')::int;
  if st is null or en is null or st not between 0 and 1439 or en not between 1 and 1440 or st = en then return jsonb_build_object('ok', false, 'error', 'time'); end if;
  if coalesce((p->>'days')::int, 0) not between 1 and 127 then return jsonb_build_object('ok', false, 'error', 'days'); end if;
  if v_pl is not null and not exists (select 1 from dj_playlists where id = v_pl and owner = s.owner) then v_pl := null; end if;
  if v_id is null then
    if (select count(*) from radio_programs where station = s.id) >= 60 then return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
    insert into radio_programs(station, name, start_min, end_min) values (s.id, 'x', st, en) returning id into v_id;
  elsif not exists (select 1 from radio_programs where id = v_id and station = s.id) then return jsonb_build_object('ok', false, 'error', 'no_program'); end if;
  update radio_programs set name = left(btrim(p->>'name'), 40), dj_name = nullif(left(btrim(coalesce(p->>'dj_name', '')), 20), ''), intro = nullif(left(btrim(coalesce(p->>'intro', '')), 300), ''),
         mood = nullif(left(btrim(coalesce(p->>'mood', '')), 40), ''), days = (p->>'days')::int, start_min = st, end_min = en,
         voice = coalesce((p->>'voice')::boolean, true), voice_post = coalesce((p->>'voice_post')::boolean, false), pl = v_pl,
         req_open = coalesce((p->>'req_open')::boolean, true), req_mode = case when p->>'req_mode' = 'auto' then 'auto' else 'pick' end,
         phone = coalesce((p->>'phone')::boolean, true), cards = coalesce((p->>'cards')::boolean, true),
         jingle_ids = coalesce((select array_agg(id) from dj_jingles where owner = s.owner and id in (select (jsonb_array_elements_text(coalesce(p->'jingle_ids', '[]'))) ::bigint)), '{}'),
         jingle_when = case when p->>'jingle_when' in ('off', 'every', 'n3', 'rand', 'start') then p->>'jingle_when' else 'start' end
   where id = v_id;
  update dj_rooms set program_id = null where code = s.room and program_id = v_id;   -- 다음 tick 에서 새 설정으로
  perform radio_tick_one(s.id);
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
create or replace function public.radio_program_del(p_slug text, p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug);
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  delete from radio_programs where id = p_id and station = s.id;
  perform radio_tick_one(s.id);
  return jsonb_build_object('ok', true);
end $$;

-- ⏰ 지금 시각의 프로그램 (방송국 시간대 · 밤을 넘기는 프로그램은 시작한 날 요일로)
create or replace function public._radio_now_program(p_station bigint) returns bigint language plpgsql stable security definer set search_path = public as $$
declare s radio_stations; lt timestamp; dw int; mn int; v bigint;
begin
  select * into s from radio_stations where id = p_station; if s.id is null then return null; end if;
  lt := now() at time zone s.tz; dw := extract(isodow from lt)::int; mn := extract(hour from lt)::int * 60 + extract(minute from lt)::int;
  select id into v from radio_programs where station = p_station and (
      (start_min < end_min and (days & (1 << (dw - 1))) > 0 and mn >= start_min and mn < end_min)
   or (start_min > end_min and (days & (1 << (dw - 1))) > 0 and mn >= start_min)
   or (start_min > end_min and (days & (1 << ((dw + 5) % 7))) > 0 and mn < end_min))
   order by (end_min - start_min + 1440) % 1440 asc, id desc limit 1;   -- 겹치면 짧은 프로그램이 이김(특집)
  return v;
end $$;
create or replace function public.radio_tick_one(p_station bigint) returns void language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations; r dj_rooms; pg radio_programs; pid bigint;
begin
  select * into s from radio_stations where id = p_station; if s.id is null then return; end if;
  select * into r from dj_rooms where code = s.room; if r.code is null then return; end if;
  if not _dj_radio_ok(s.owner) then return; end if;
  pid := _radio_now_program(s.id);
  if pid is not distinct from r.program_id and r.program_id is not null then
    if r.now_id is null and r.bg_mode <> 'off' then perform _dj_next(r.code, null); end if;
    return;
  end if;
  select * into pg from radio_programs where id = pid;
  update dj_rooms set program_id = pid,
         dj_name = coalesce(pg.dj_name, s.call_name), voice = coalesce(pg.voice, false), voice_post = coalesce(pg.voice_post, false), mood = pg.mood,
         bg_mode = case when pg.id is null and s.offair = 'rest' then 'off' when pg.pl is not null then 'pl' else 'hist' end, bg_pl = pg.pl,
         jingle_ids = coalesce(pg.jingle_ids, '{}'), jingle_when = coalesce(pg.jingle_when, 'off'), active_at = now()
   where code = s.room;
  if pg.id is null and s.offair = 'rest' and r.now_id is not null then   -- 쉬는 시간: 지금 곡이 배경 곡이면 멈춤
    if exists (select 1 from dj_queue where id = r.now_id and auto) then perform _dj_next(r.code, r.now_id); end if;
  elsif r.now_id is null then perform _dj_next(r.code, null);
  end if;
end $$;
create or replace function public.radio_tick() returns int language plpgsql volatile security definer set search_path = public as $$
declare i bigint; n int := 0;
begin
  for i in select id from radio_stations loop perform radio_tick_one(i); n := n + 1; end loop;
  update radio_line set until = until where false;
  delete from radio_line where until < now() - interval '1 minute';
  return n;
end $$;

-- 📻 방송국 보기 (누구나) — 독립 방송국 화면이 이것 하나로 그림
create or replace function public.radio_get(p_slug text, p_guest text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s radio_stations; r dj_rooms; own boolean; pid bigint;
begin
  select * into s from radio_stations where slug = lower(coalesce(p_slug, ''));
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'no_station'); end if;
  own := s.owner = auth.uid();
  select * into r from dj_rooms where code = s.room;
  pid := r.program_id;
  return jsonb_build_object('ok', true, 'owner', own, 'live', _dj_radio_ok(s.owner),
    'station', jsonb_build_object('id', s.id, 'slug', s.slug, 'call_name', s.call_name, 'freq', s.freq, 'intro', s.intro, 'slogan', s.slogan, 'logo', s.logo, 'cover', s.cover,
       'theme', s.theme, 'links', s.links, 'lang', s.lang, 'tz', s.tz, 'room', s.room, 'phone_open', s.phone_open, 'cards_open', s.cards_open, 'listed', s.listed, 'offair', s.offair,
       'has_greet', s.greet is not null),
    'program', (select to_jsonb(p) - 'station' - 'created_at' from radio_programs p where p.id = pid),
    'programs', (select coalesce(jsonb_agg(to_jsonb(p) - 'station' - 'created_at' order by p.start_min, p.id), '[]') from radio_programs p where p.station = s.id),
    'cards', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'text', c.text, 'url', c.url, 'nick', c.nick, 'at', c.created_at) order by c.created_at desc), '[]')
              from (select * from radio_cards where station = s.id and status = 'public' order by created_at desc limit 30) c),
    'tracks', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'artist', t.artist, 'cover', t.cover, 'dur', t.dur, 'lyrics', t.lyrics, 'plays', t.plays) order by t.created_at desc), '[]')
               from radio_tracks t where t.owner = s.owner and t.status = 'active'),
    'inbox', case when own then (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'text', c.text, 'url', c.url, 'nick', c.nick, 'status', c.status, 'public_ok', c.public_ok,
                 'flags', c.flags, 'queue_id', c.queue_id, 'at', c.created_at) order by c.created_at desc), '[]') from (select * from radio_cards where station = s.id order by created_at desc limit 60) c) end,
    'my_tracks', case when own then (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'artist', t.artist, 'cover', t.cover, 'dur', t.dur, 'status', t.status, 'plays', t.plays, 'size_kb', t.size_kb,
                 'reports', (select count(*) from radio_reports where kind = 'track' and target = t.id)) order by t.created_at desc), '[]') from radio_tracks t where t.owner = s.owner and t.status <> 'removed') end,
    'line_busy', exists (select 1 from radio_line where station = s.id and until > now()));
end $$;
create or replace function public.radio_list() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', s.slug, 'call_name', s.call_name, 'freq', s.freq, 'slogan', s.slogan, 'logo', s.logo, 'theme', s.theme, 'lang', s.lang,
           'now_title', r.now_title, 'program', (select name from radio_programs where id = r.program_id)) order by r.active_at desc), '[]')
    from radio_stations s join dj_rooms r on r.code = s.room where s.listed and _dj_radio_ok(s.owner) $$;
create or replace function public.radio_mine() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', slug, 'call_name', call_name, 'freq', freq, 'logo', logo) order by created_at), '[]') from radio_stations where owner = auth.uid() $$;

-- ☎️ 다이얼 전화: 전화선은 하나 — 먼저 걸린 한 사람만 75초 (나머지는 통화 중)
create or replace function public.radio_dial(p_slug text, p_guest text, p_nick text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations; pg radio_programs; l radio_line;
begin
  if not _dj_ok(p_guest) then return jsonb_build_object('ok', false, 'error', 'guest'); end if;
  select * into s from radio_stations where slug = lower(p_slug);
  if s.id is null or not _dj_radio_ok(s.owner) then return jsonb_build_object('ok', false, 'error', 'no_station'); end if;
  select p.* into pg from radio_programs p join dj_rooms r on r.program_id = p.id where r.code = s.room;
  if not s.phone_open or (pg.id is not null and (not pg.phone or not pg.req_open)) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if exists (select 1 from dj_members where room = s.room and guest = p_guest and state = 'out') then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
  select * into l from radio_line where station = s.id for update;
  if l.station is not null and l.until > now() and l.guest <> p_guest then return jsonb_build_object('ok', false, 'error', 'busy'); end if;
  insert into radio_line(station, guest, nick, until) values (s.id, p_guest, left(coalesce(p_nick, ''), 20), now() + interval '75 seconds')
    on conflict (station) do update set guest = excluded.guest, nick = excluded.nick, until = excluded.until;
  return jsonb_build_object('ok', true, 'room', s.room, 'greet', s.greet, 'call_name', s.call_name, 'lang', s.lang);
end $$;
create or replace function public.radio_hangup(p_slug text, p_guest text) returns jsonb
language sql volatile security definer set search_path = public as $$
  delete from radio_line where guest = p_guest and station = (select id from radio_stations where slug = lower(p_slug));
  select jsonb_build_object('ok', true) $$;

-- 💌 엽서: 신청곡과 함께 (공개 동의 + AI 검사 통과 → 진행자 승인 대기 · 아니면 진행자만)
create or replace function public.radio_card_add(p_slug text, p_guest text, p_nick text, p_kind text, p_text text, p_url text, p_public boolean, p_flags jsonb, p_queue bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations; pg radio_programs; v_id bigint; safe boolean;
begin
  if not _dj_ok(p_guest) or p_kind not in ('text', 'image') then return jsonb_build_object('ok', false, 'error', 'bad'); end if;
  select * into s from radio_stations where slug = lower(p_slug);
  if s.id is null or not _dj_radio_ok(s.owner) then return jsonb_build_object('ok', false, 'error', 'no_station'); end if;
  select p.* into pg from radio_programs p join dj_rooms r on r.program_id = p.id where r.code = s.room;
  if not s.cards_open or (pg.id is not null and not pg.cards) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if p_kind = 'image' and coalesce(p_url, '') !~ '^https://' then return jsonb_build_object('ok', false, 'error', 'bad_url'); end if;
  if (select count(*) from radio_cards where station = s.id and guest = p_guest and created_at > now() - interval '1 hour') >= 5 then return jsonb_build_object('ok', false, 'error', 'slow'); end if;
  safe := not coalesce((p_flags->>'unsafe')::boolean, false) and not coalesce((p_flags->>'pii')::boolean, false);
  insert into radio_cards(station, guest, nick, kind, text, url, public_ok, status, flags, queue_id)
  values (s.id, p_guest, coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), '손님'), p_kind, left(p_text, 1000), p_url, coalesce(p_public, false),
          case when coalesce(p_public, false) and safe then 'review' else 'private' end, p_flags,
          (select id from dj_queue where id = p_queue and room = s.room and guest = p_guest)) returning id into v_id;
  update dj_queue set card_id = v_id where id = p_queue and room = s.room and guest = p_guest;
  update dj_rooms set now_card = v_id where code = s.room and now_id = p_queue;   -- 벌써 나오는 중이면 바로 띄움
  return jsonb_build_object('ok', true, 'id', v_id, 'review', coalesce(p_public, false) and safe);
end $$;
create or replace function public.radio_card_review(p_slug text, p_id bigint, p_status text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug);
begin
  if s.id is null or p_status not in ('public', 'hidden', 'private') then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  update radio_cards set status = case when p_status = 'public' and not public_ok then 'private' else p_status end where id = p_id and station = s.id;
  return jsonb_build_object('ok', true);
end $$;

-- 🎤 내 곡 등록 (파일은 함수 radio-media 가 준 주소로 먼저 올림) · 고치기 · 내리기
create or replace function public.radio_track_add(p_path text, p_url text, p_title text, p_artist text, p_cover text, p_dur int, p_lyrics text, p_rights boolean, p_size_kb int) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); v_id bigint;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if not coalesce(p_rights, false) then return jsonb_build_object('ok', false, 'error', 'rights'); end if;
  if (select count(*) from radio_tracks where owner = me and status <> 'removed') >= _radio_track_max(me) then return jsonb_build_object('ok', false, 'error', 'track_full', 'max', _radio_track_max(me)); end if;
  if coalesce(p_path, '') !~ ('^tracks/' || me::text || '/[A-Za-z0-9_-]{8,64}\.(mp3|m4a|aac|ogg|wav|webm)$') or coalesce(p_url, '') !~ '^https://' then return jsonb_build_object('ok', false, 'error', 'bad_path'); end if;
  if coalesce(btrim(p_title), '') = '' then return jsonb_build_object('ok', false, 'error', 'title'); end if;
  insert into radio_tracks(owner, title, artist, cover, url, path, dur, lyrics, rights_ok, size_kb)
  values (me, left(btrim(p_title), 80), nullif(left(btrim(coalesce(p_artist, '')), 60), ''), case when p_cover ~ '^https://' then p_cover end, p_url, p_path,
          greatest(10, least(coalesce(p_dur, 180), 1800)), nullif(left(coalesce(p_lyrics, ''), 4000), ''), true, p_size_kb)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
create or replace function public.radio_track_del(p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare p text;
begin
  update radio_tracks set status = 'removed' where id = p_id and owner = auth.uid() returning path into p;
  update dj_queue set status = 'removed' where track_id = p_id and status in ('wait', 'pend');
  return jsonb_build_object('ok', p is not null, 'path', p);
end $$;
-- 🚩 신고: 곡 3명 → 잠시 내림(held, 운영자 확인) · 엽서 3명 → 숨김
create or replace function public.radio_report(p_kind text, p_target bigint, p_guest text, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if not _dj_ok(p_guest) or p_kind not in ('track', 'card') then return jsonb_build_object('ok', false, 'error', 'bad'); end if;
  insert into radio_reports(kind, target, guest, reason) values (p_kind, p_target, p_guest, left(p_reason, 200)) on conflict do nothing;
  if (select count(*) from radio_reports where kind = p_kind and target = p_target) >= 3 then
    if p_kind = 'track' then update radio_tracks set status = 'held' where id = p_target and status = 'active';
    else update radio_cards set status = 'hidden' where id = p_target; end if;
  end if;
  return jsonb_build_object('ok', true);
end $$;
-- ☎️ 전화 인사 목소리 저장 (함수 dj-search 전용)
create or replace function public.radio_greet_set(p_station bigint, p_audio text, p_lang text) returns void language sql volatile security definer set search_path = public as $$
  update radio_stations set greet = p_audio, greet_lang = p_lang where id = p_station $$;
-- 🛠 운영자: 내려진 곡 · 신고 보기 / 되살리기
create or replace function public.admin_radio_reports() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'target', target, 'n', n, 'reasons', reasons) order by n desc), '[]') from
          (select kind, target, count(*) n, array_agg(reason) reasons from radio_reports group by kind, target) z);
end $$;
create or replace function public.admin_radio_track_set(p_id bigint, p_status text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  if not coalesce(weave_is_admin(), false) or p_status not in ('active', 'held', 'removed') then raise exception 'not_admin'; end if;
  update radio_tracks set status = p_status where id = p_id;
  if p_status = 'active' then delete from radio_reports where kind = 'track' and target = p_id; end if;
  return jsonb_build_object('ok', true);
end $$;
-- ───── 45 ~ 47 의 함수를 넓힘 (방송국 · 내 곡 · 엽서) ─────

create or replace function public._dj_item(p_sku text) returns jsonb language sql immutable as $$
  select case p_sku
    when 'dj_pass_250'  then '{"usd":3.99,"kind":"dj","days":365,"ai":250,"price":5500,"name":"DJ 위브 1년 · AI 250회"}'::jsonb
    when 'dj_pass_600'  then '{"usd":6.99,"kind":"dj","days":365,"ai":600,"price":9900,"name":"DJ 위브 1년 · AI 600회"}'::jsonb
    when 'dj_pass_1000' then '{"usd":9.99,"kind":"dj","days":365,"ai":1000,"price":13200,"name":"DJ 위브 1년 · AI 1,000회"}'::jsonb
    when 'dj_pass_2000' then '{"usd":15.99,"kind":"dj","days":365,"ai":2000,"price":22000,"name":"DJ 위브 1년 · AI 2,000회"}'::jsonb
    when 'dj_ai_300'    then '{"usd":2.49,"kind":"ai","ai":300,"price":3300,"name":"AI 보충권 300회"}'::jsonb
    when 'dj_ai_500'    then '{"usd":2.99,"kind":"ai","ai":500,"price":4400,"name":"AI 보충권 500회"}'::jsonb
    when 'dj_ai_1000'   then '{"usd":5.49,"kind":"ai","ai":1000,"price":7700,"name":"AI 보충권 1,000회"}'::jsonb
    when 'radio_open'   then '{"usd":21.99,"kind":"ropen","slots":1,"price":30000,"name":"보이는 개인 라디오 개설"}'::jsonb
    when 'radio_1m'     then '{"usd":6.99,"kind":"radio","months":1,"ai":1500,"price":9900,"name":"보이는 개인 라디오 1개월 · AI 1,500회"}'::jsonb
    when 'radio_12m'    then '{"usd":69.99,"kind":"radio","months":12,"ai":18000,"price":99000,"name":"보이는 개인 라디오 12개월 · AI 18,000회"}'::jsonb
    when 'radio_tracks_10'  then '{"usd":0.79,"kind":"tracks","slots":10,"price":1100,"name":"내 곡 보관권 10곡 · 1개월"}'::jsonb
    when 'radio_tracks_50'  then '{"usd":3.99,"kind":"tracks","slots":50,"price":5500,"name":"내 곡 보관권 50곡 · 1개월"}'::jsonb
    when 'radio_tracks_100' then '{"usd":6.99,"kind":"tracks","slots":100,"price":9900,"name":"내 곡 보관권 100곡 · 1개월"}'::jsonb
    else null end
$$;

create or replace function public._dj_grant(p_user uuid, p_sku text, p_ref text, p_store text default 'web') returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare it jsonb := _dj_item(p_sku); w dj_wallet;
begin
  if it is null or p_user is null or coalesce(p_ref, '') = '' then return jsonb_build_object('ok', false, 'error', 'bad_args'); end if;
  insert into dj_pay_log(tx, user_id, sku, amount, store) values (p_ref, p_user, p_sku, (it->>'price')::int, p_store) on conflict (tx) do nothing;
  if not found then return jsonb_build_object('ok', true, 'dup', true); end if;
  insert into dj_wallet(user_id) values (p_user) on conflict do nothing;
  select * into w from dj_wallet where user_id = p_user for update;
  if it->>'kind' = 'dj' then
    w.dj_until := greatest(coalesce(w.dj_until, now()), now()) + make_interval(days => (it->>'days')::int);
  elsif it->>'kind' = 'radio' then
    w.radio_until := greatest(coalesce(w.radio_until, now()), now()) + make_interval(months => (it->>'months')::int);
  elsif it->>'kind' = 'tracks' then   -- 48 🎤 보관권: 큰 쪽 칸 수 · 기간 1개월씩 이어짐
    w.track_slots := greatest(case when w.track_until > now() then w.track_slots else 0 end, (it->>'slots')::int);
    w.track_until := greatest(coalesce(w.track_until, now()), now()) + interval '1 month';
  elsif it->>'kind' = 'ropen' then
    w.radio_slots := w.radio_slots + (it->>'slots')::int;
  end if;
  w.ai_left := w.ai_left + coalesce((it->>'ai')::int, 0);
  update dj_wallet set track_slots = w.track_slots, track_until = w.track_until, dj_until = w.dj_until, radio_until = w.radio_until, radio_slots = w.radio_slots, ai_left = w.ai_left, updated_at = now() where user_id = p_user;
  update dj_rooms set ai_out = false where owner = p_user and ai_out;
  return jsonb_build_object('ok', true, 'kind', it->>'kind', 'dj_until', w.dj_until, 'radio_until', w.radio_until, 'ai_left', w.ai_left, 'slots', w.radio_slots);
end $$;

create or replace function public.dj_me() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); w dj_wallet;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select * into w from dj_wallet where user_id = me;
  return jsonb_build_object('ok', true, 'dj_until', w.dj_until, 'radio_until', w.radio_until, 'radio_slots', coalesce(w.radio_slots, 0),
    'ai_left', coalesce(w.ai_left, 0), 'plan', _dj_plan_ok(me), 'radio', _dj_radio_ok(me),
    'jingle_max', case when _dj_radio_ok(me) then 30 when _dj_plan_ok(me) then 10 else 0 end,
    'jingles', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'path', path, 'dur', dur) order by created_at), '[]'::jsonb) from dj_jingles where owner = me),
    'track_max', _radio_track_max(me), 'tracks_used', (select count(*) from radio_tracks where owner = me and status = 'active'), 'track_until', w.track_until,
    'stations', (select count(*) from radio_stations where owner = me),
    'used_30d', (select coalesce(sum(n), 0) from dj_ai_log where user_id = me and at > now() - interval '30 days'));
end $$;

create or replace function public._dj_next(p_code text, p_expect bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare vurl text; r dj_rooms; q dj_queue; bv text; bt text; bc text; bth text; bd int; vj text; vjd int := 0; jgo boolean := false;
begin
  select * into r from dj_rooms where code = p_code for update;
  if r.code is null then return jsonb_build_object('ok', false, 'error', 'no_room'); end if;
  if p_expect is distinct from r.now_id then return jsonb_build_object('ok', true, 'moved', false); end if;
  if r.now_id is not null then update dj_queue set status = 'done', played_at = coalesce(played_at, now()) where id = r.now_id and status = 'playing'; end if;
  if r.mode = 'station' then   -- 48 📻 방송국: 진행자가 정한 순서 → 먼저 온 순 (빈 시간은 아래 배경 편성)
    select * into q from dj_queue where room = p_code and status = 'wait' order by auto asc, ord nulls last, created_at limit 1;
  elsif r.mode = 'onair' then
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
                        skip_for = null, skip_votes = '{}', prev_id = r.now_id, now_jingle = null, now_jingle_dur = null, now_track_url = null, now_card = null,
                        onair_state = case when r.mode = 'onair' then 'ended' else onair_state end where code = p_code;
    return jsonb_build_object('ok', true, 'moved', true, 'empty', true);
  end if;
  -- 48: 🎤 내 곡 — 지워졌거나 내려진 곡이면 건너뛰고 다음 곡
  if q.src = 'track' then
    select url into vurl from radio_tracks where id = q.track_id and status = 'active';
    if vurl is null then update dj_queue set status = 'removed' where id = q.id; return _dj_next(p_code, p_expect); end if;
    update radio_tracks set plays = plays + 1 where id = q.track_id;
  end if;
  -- 46: 🎙 방장 목소리 징글 (곡 앞 · 쓰는 때는 방장이 정함)
  if r.jingle_when <> 'off' and cardinality(r.jingle_ids) > 0 and r.owner is not null and _dj_plan_ok(r.owner) then
    jgo := case r.jingle_when when 'every' then true when 'n3' then (r.song_n + 1) % 3 = 1 when 'rand' then random() < 0.35 when 'start' then r.now_id is null else false end;
    if jgo then select path, dur into vj, vjd from dj_jingles where owner = r.owner and id = any(r.jingle_ids) order by random() limit 1; end if;
  end if;
  update dj_queue set status = 'playing', played_at = now() where id = q.id;
  update dj_rooms set now_id = q.id, now_video = q.video_id, now_title = q.title,
                      now_by = case when q.auto then null else q.nick || case when cardinality(q.also) > 0 then ' 외 ' || cardinality(q.also) || '명' else '' end end,
                      now_note = q.note,
                      started_at = now() + case when q.auto or r.ai_out then interval '2 seconds'
                                                when r.voice and r.voice_post and r.now_id is not null then interval '20 seconds'
                                                when r.voice or (r.voice_post and r.now_id is not null) then interval '14 seconds' else interval '2 seconds' end
                                         + case when vj is not null then make_interval(secs => vjd + 1) else interval '0' end,
                      now_jingle = vj, now_jingle_dur = case when vj is not null then vjd end, song_n = song_n + 1,
                      now_track_url = vurl, now_card = q.card_id,
                      prev_id = r.now_id, paused_pos = null, last_guest = case when q.auto then last_guest else q.guest end,
                      skip_for = null, skip_votes = '{}', active_at = now() where code = p_code;
  return jsonb_build_object('ok', true, 'moved', true, 'id', q.id);
end $$;

create or replace function public.dj_add(p_code text, p_guest text, p_nick text, p_video text, p_title text, p_channel text, p_thumb text, p_dur int,
                                         p_note text default null, p_force boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare tk radio_tracks; v_src text := 'yt'; v_tid bigint; pg radio_programs; q dj_queue; v_nick text := coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), '손님'); r dj_rooms; v_id bigint; own boolean; v_st text := 'wait'; v_ord int;
        v_note text := nullif(left(btrim(coalesce(p_note, '')), 200), '');
begin
  if not _dj_ok(p_guest) or coalesce(p_video, '') !~ '^([A-Za-z0-9_-]{11}|tr:[0-9]{1,12})$' then return jsonb_build_object('ok', false, 'error', 'bad'); end if;
  select * into r from dj_rooms where code = p_code; if r.code is null then return jsonb_build_object('ok', false, 'error', 'no_room'); end if;
  if not _dj_can(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'no_access'); end if;
  own := _dj_owner(r, p_guest);
  if p_video like 'tr:%' then   -- 48 🎤 내 곡: 이 방(방송국) 주인이 올린, 살아 있는 곡만
    select * into tk from radio_tracks where id = substr(p_video, 4)::bigint and status = 'active' and owner = r.owner;
    if tk.id is null then return jsonb_build_object('ok', false, 'error', 'no_track'); end if;
    v_src := 'track'; v_tid := tk.id; p_title := coalesce(nullif(tk.artist, '') || ' - ', '') || tk.title; p_channel := tk.artist; p_thumb := coalesce(tk.cover, ''); p_dur := tk.dur;
  end if;
  if not own then perform _dj_enter(r, p_guest, v_nick); end if;
  if r.mode = 'station' then   -- 48 📻 지금 프로그램의 신청 방식: auto(바로 줄) · pick(신청함 → 진행자가 고름) · 신청 닫힘
    select * into pg from radio_programs where id = r.program_id;
    if not own and pg.id is not null and not pg.req_open then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
    v_st := case when own or coalesce(pg.req_mode, 'auto') = 'auto' then 'wait' else 'pend' end;
    if v_st = 'wait' then select coalesce(max(ord), 0) + 1 into v_ord from dj_queue where room = p_code and status in ('wait', 'playing'); end if;
  elsif r.mode = 'onair' then
    if r.onair_state = 'ended' then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
    if not own and r.onair_state = 'before' and r.req_close_at is not null and now() > r.req_close_at then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
    if own then v_st := 'wait'; select coalesce(max(ord), 0) + 1 into v_ord from dj_queue where room = p_code and status in ('wait', 'playing'); else v_st := 'pend'; end if;
  end if;
  select * into q from dj_queue where room = p_code and video_id = p_video and status in ('pend', 'wait', 'playing') and not auto limit 1;
  if q.id is not null then
    if q.guest = p_guest or p_guest = any(q.also) then return jsonb_build_object('ok', true, 'merged', true, 'id', q.id, 'already', true); end if;
    update dj_queue set also = array_append(also, p_guest), also_nick = array_append(also_nick, v_nick),
                        note = case when note is null then v_note when v_note is null or r.mode not in ('onair', 'station') then note else left(note || ' / ' || v_nick || ': ' || v_note, 400) end where id = q.id;
    update dj_rooms set active_at = now() where code = p_code;
    return jsonb_build_object('ok', true, 'merged', true, 'id', q.id, 'n', cardinality(q.also) + 2, 'pend', q.status = 'pend');
  end if;
  if not p_force and r.mode not in ('onair', 'station') and exists (select 1 from dj_queue where room = p_code and video_id = p_video and status = 'done' and played_at > now() - interval '30 minutes') then
    return jsonb_build_object('ok', false, 'error', 'recent'); end if;
  if not own and r.mode <> 'me' and (select count(*) from dj_queue where room = p_code and guest = p_guest and status in ('wait', 'pend')) >= 3 then return jsonb_build_object('ok', false, 'error', 'my_limit'); end if;
  if (select count(*) from dj_queue where room = p_code and status in ('wait', 'pend')) >= (case when r.mode in ('onair', 'station') then 200 else 60 end) then return jsonb_build_object('ok', false, 'error', 'full'); end if;
  -- 배경음악이 나오는 중이면 신청곡을 바로 틀 수 있게
  insert into dj_queue(room, video_id, title, channel, thumb, dur, guest, nick, note, status, ord, src, track_id)
  values (p_code, p_video, left(coalesce(p_title, ''), 150), left(coalesce(p_channel, ''), 80), left(coalesce(p_thumb, ''), 300), p_dur, p_guest, v_nick, v_note, v_st, v_ord, v_src, v_tid) returning id into v_id;
  update dj_rooms set active_at = now() where code = p_code;
  if r.now_id is null and v_st = 'wait' and (r.mode <> 'onair' or r.onair_state = 'live') then perform _dj_next(p_code, null); end if;      -- 아무것도 안 나오고 있으면 바로 틀기
  return jsonb_build_object('ok', true, 'id', v_id, 'pend', v_st = 'pend');
end $$;

create or replace function public.dj_pick(p_code text, p_guest text, p_id bigint, p_pick boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; n int;
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_owner(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if p_pick then
    select coalesce(max(ord), 0) + 1 into n from dj_queue where room = p_code and status in ('wait', 'playing', 'done');
    update dj_queue set status = 'wait', ord = n where id = p_id and room = p_code and status in ('pend', 'no');
    if r.now_id is null and (r.mode = 'station' or r.onair_state = 'live') then perform _dj_next(p_code, null); end if;
  else
    update dj_queue set status = 'no', ord = null where id = p_id and room = p_code and status in ('pend', 'wait');
  end if;
  return jsonb_build_object('ok', true);
end $$;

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
  if not _dj_plan_ok(r.owner) then   -- 46: 방장 이용권이 끝나면 방이 쉼
    return jsonb_build_object('ok', false, 'error', 'expired', 'mode', r.mode, 'name', case when r.mode = 'me' then null else r.name end, 'owner', own);
  end if;
  if not own and r.mode <> 'group' and not exists (select 1 from dj_members where room = p_code and guest = p_guest) then
    -- 음악다방 · 방송 · 링크 방: 처음 온 손님도 바로 읽기는 됨 (신청은 dj_join 뒤)
    null;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'video_id', video_id, 'title', title, 'channel', channel, 'thumb', thumb, 'dur', dur,
           'nick', nick, 'note', note, 'src', src, 'card_id', card_id, 'n_also', cardinality(also), 'mine', guest = p_guest or p_guest = any(also), 'status', status, 'ord', ord, 'auto', auto)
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
      'on_air_at', r.on_air_at, 'req_close_at', r.req_close_at, 'onair_state', r.onair_state,
      'lang', r.lang, 'now_jingle', r.now_jingle, 'now_track_url', r.now_track_url, 'program_id', r.program_id, 'station_id', r.station_id,
      'now_card', (select jsonb_build_object('id', c.id, 'kind', c.kind, 'text', c.text, 'url', c.url, 'nick', c.nick) from radio_cards c where c.id = r.now_card and (c.status = 'public' or own)), 'now_jingle_dur', r.now_jingle_dur, 'jingle_when', r.jingle_when,
      'jingle_ids', case when own then to_jsonb(r.jingle_ids) end, 'ai_out', case when own then r.ai_out end),
    'queue', q) || extra;
end $$;
do $$ declare f text; begin
  foreach f in array array['_radio_track_max(uuid)', '_radio_mine(text)', '_radio_now_program(bigint)', 'radio_tick_one(bigint)', 'radio_tick()', 'radio_greet_set(bigint,text,text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
  foreach f in array array['radio_get(text,text)', 'radio_list()', 'radio_dial(text,text,text)', 'radio_hangup(text,text)', 'radio_card_add(text,text,text,text,text,text,boolean,jsonb,bigint)',
                           'radio_report(text,bigint,text,text)', 'dj_add(text,text,text,text,text,text,text,int,text,boolean)', 'dj_state(text,text)', 'dj_pick(text,text,bigint,boolean)'] loop
    execute 'revoke all on function public.' || f || ' from public'; execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
  foreach f in array array['radio_create(text,text,text,text,text,text)', 'radio_set(text,jsonb)', 'radio_program_save(text,jsonb)', 'radio_program_del(text,bigint)', 'radio_mine()',
                           'radio_card_review(text,bigint,text)', 'radio_track_add(text,text,text,text,text,int,text,boolean,int)', 'radio_track_del(bigint)', 'dj_me()',
                           'admin_radio_reports()', 'admin_radio_track_set(bigint,text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  execute 'revoke all on function public._dj_item(text) from public, anon, authenticated'; execute 'grant execute on function public._dj_item(text) to service_role';
  execute 'revoke all on function public._dj_grant(uuid,text,text,text) from public, anon, authenticated'; execute 'grant execute on function public._dj_grant(uuid,text,text,text) to service_role';
  execute 'revoke all on function public._dj_next(text,bigint) from public, anon, authenticated'; execute 'grant execute on function public._dj_next(text,bigint) to service_role';
end $$;
do $$ begin
  begin perform cron.unschedule('radio-tick'); exception when others then null; end;
  begin perform cron.schedule('radio-tick', '* * * * *', 'select public.radio_tick()'); exception when others then null; end;
end $$;

select 'radio ok' as result, (select count(*) from public.radio_stations) as stations, public._dj_item('radio_tracks_50')->>'price' as tracks50;
