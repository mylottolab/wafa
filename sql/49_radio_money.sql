-- 💰 49 · 보이는 개인 라디오 수익 (2026-12-29) — 부름 서버 · 48 다음에 Run · 다시 돌려도 안전 · 맨 아래 'radio money ok'
--   ① 📣 협찬 자리: 진행자가 광고주와 직접 계약 · 방송국 화면 협찬 띠 + AI DJ 협찬 멘트(프로그램 시작 · 몇 곡마다) — 수익은 모두 진행자 것(우리는 거치지 않음)
--   ② ⭐ 응원 별: 청취자가 별을 사서(1개 110원 · 부가세 포함) 방송국에 보냄 → 진행자 몫 1개 55원(50번에서 바꿈)
--      매달 1일 ~ 말일에 받은 별 → 다음 달 20일 정산 · 1만 원이 안 되면 다음 달로 넘어감 · 앱에는 예금주 · 은행 · 계좌만(세금 서류는 세무사 절차로 따로)
--      환불: 안 쓴 별만 7일 안(운영자가 처리) · 보낸 별은 환불 없음
--   ③ 🚫 직접 돈 받는 링크 금지(송금 · 후원 사이트 · 계좌번호) — 굿즈 · 광고주 쇼핑몰 링크는 진행자 자유
--   상품: radio_star_10 1,100 · radio_star_50 5,500 · radio_star_100 11,000 · radio_star_500 55,000
create table if not exists public.radio_sponsors (
  id bigserial primary key, station bigint not null references public.radio_stations(id) on delete cascade,
  name text not null, line text, logo text, url text, program_ids bigint[] not null default '{}',   -- 비어 있으면 모든 프로그램
  every_n int not null default 4 check (every_n between 1 and 20),                                    -- AI 멘트: 프로그램 첫 곡 + n곡마다
  start_on date, end_on date, banner boolean not null default true, voice boolean not null default true, active boolean not null default true,
  reads int not null default 0, clicks int not null default 0, created_at timestamptz not null default now()
);
create index if not exists radio_sponsors_st on public.radio_sponsors(station, active);
create table if not exists public.radio_star_buys (
  id bigserial primary key, user_id uuid not null references auth.users(id) on delete cascade, sku text not null, stars int not null, left_n int not null,
  price int, store text, tx text not null unique, at timestamptz not null default now(), refunded boolean not null default false
);
create index if not exists radio_star_buys_user on public.radio_star_buys(user_id, at);
create table if not exists public.radio_star_sends (
  id bigserial primary key, from_user uuid not null references auth.users(id) on delete cascade, station bigint not null references public.radio_stations(id) on delete cascade,
  owner uuid not null, stars int not null check (stars > 0), nick text, message text, host_won int not null, ym text not null,       -- ym: 받은 달(방송국 시간대 아닌 한국 시각 기준)
  thanked boolean not null default false, at timestamptz not null default now()
);
create index if not exists radio_star_sends_owner on public.radio_star_sends(owner, ym);
create index if not exists radio_star_sends_st on public.radio_star_sends(station, at desc);
create table if not exists public.radio_payout_info (user_id uuid primary key references auth.users(id) on delete cascade, holder text not null, bank text not null, account text not null, updated_at timestamptz not null default now());
create table if not exists public.radio_payouts (
  id bigserial primary key, user_id uuid not null references auth.users(id) on delete cascade, ym text not null,
  stars int not null default 0, amount int not null default 0, carried_in int not null default 0,
  status text not null default 'pending' check (status in ('pending', 'paid', 'carried', 'held')), pay_on date, paid_at timestamptz, memo text,
  created_at timestamptz not null default now(), unique (user_id, ym)
);
alter table public.dj_wallet add column if not exists stars int not null default 0;
do $$ declare t text; begin
  foreach t in array array['radio_sponsors', 'radio_star_buys', 'radio_star_sends', 'radio_payout_info', 'radio_payouts'] loop
    execute 'alter table public.' || t || ' enable row level security';
    execute 'revoke all on public.' || t || ' from anon, authenticated';
    execute 'grant all on public.' || t || ' to service_role';
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;

-- 🚫 직접 돈 받는 링크 · 계좌번호인가
create or replace function public._radio_money_link(p text) returns boolean language sql immutable as $$
  select coalesce(p, '') ~* '(toss\.me|toss\.im|tossbank|qr\.kakaopay|link\.kakaopay|kakaopay\.com|pay\.kakao|paypal\.me|paypal\.com/(paypalme|donate|pools)|buymeacoffee|ko-fi\.com|patreon\.com|twip\.kr|toon\.at|toonation|streamlabs|donationalerts|venmo\.com|cash\.app|wise\.com/pay|revolut\.me|ccc\.ac|happybean)'
      or coalesce(p, '') ~ '(계좌|입금|송금|후원\s*계좌|무통장|account\s*no)'
      or (coalesce(p, '') ~ '[0-9]{2,6}-[0-9]{2,6}-[0-9]{2,8}' and coalesce(p, '') !~ '^https?://')
$$;


-- ───── 46 ~ 48 함수 넓힘 (별 상품 · 별 넣기 · 송금 링크 금지 · 협찬 · 응원 소식) ─────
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
    when 'radio_star_10'  then '{"usd":0.79,"kind":"stars","stars":10,"price":1100,"name":"응원 별 10개"}'::jsonb
    when 'radio_star_50'  then '{"usd":3.99,"kind":"stars","stars":50,"price":5500,"name":"응원 별 50개"}'::jsonb
    when 'radio_star_100' then '{"usd":7.99,"kind":"stars","stars":100,"price":11000,"name":"응원 별 100개"}'::jsonb
    when 'radio_star_500' then '{"usd":39.99,"kind":"stars","stars":500,"price":55000,"name":"응원 별 500개"}'::jsonb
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
  elsif it->>'kind' = 'stars' then   -- 49 ⭐ 응원 별 (산 묶음별로 남은 수를 적어 둠 — 안 쓴 별 7일 환불)
    insert into radio_star_buys(user_id, sku, stars, left_n, price, store, tx) values (p_user, p_sku, (it->>'stars')::int, (it->>'stars')::int, (it->>'price')::int, p_store, p_ref);
    w.stars := coalesce(w.stars, 0) + (it->>'stars')::int;
  elsif it->>'kind' = 'tracks' then   -- 48 🎤 보관권: 큰 쪽 칸 수 · 기간 1개월씩 이어짐
    w.track_slots := greatest(case when w.track_until > now() then w.track_slots else 0 end, (it->>'slots')::int);
    w.track_until := greatest(coalesce(w.track_until, now()), now()) + interval '1 month';
  elsif it->>'kind' = 'ropen' then
    w.radio_slots := w.radio_slots + (it->>'slots')::int;
  end if;
  w.ai_left := w.ai_left + coalesce((it->>'ai')::int, 0);
  update dj_wallet set stars = w.stars, track_slots = w.track_slots, track_until = w.track_until, dj_until = w.dj_until, radio_until = w.radio_until, radio_slots = w.radio_slots, ai_left = w.ai_left, updated_at = now() where user_id = p_user;
  update dj_rooms set ai_out = false where owner = p_user and ai_out;
  return jsonb_build_object('ok', true, 'kind', it->>'kind', 'dj_until', w.dj_until, 'radio_until', w.radio_until, 'ai_left', w.ai_left, 'stars', w.stars, 'slots', w.radio_slots);
end $$;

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
  if _radio_money_link(s.intro) or _radio_money_link(p->>'slogan') then return jsonb_build_object('ok', false, 'error', 'money_link'); end if;   -- 49 🚫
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
    if exists (select 1 from jsonb_array_elements(s.links) x where _radio_money_link(x->>'url') or _radio_money_link(x->>'name')) then return jsonb_build_object('ok', false, 'error', 'money_link'); end if;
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
    'sponsors', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'line', x.line, 'logo', x.logo, 'url', x.url) order by x.id), '[]') from radio_sponsors x
                 where x.station = s.id and x.active and x.banner and (x.start_on is null or x.start_on <= current_date) and (x.end_on is null or x.end_on >= current_date)
                   and (cardinality(x.program_ids) = 0 or pid = any(x.program_ids))),
    'cheers', (select coalesce(jsonb_agg(jsonb_build_object('nick', c.nick, 'stars', c.stars, 'message', c.message, 'at', c.at) order by c.at desc), '[]') from (select * from radio_star_sends where station = s.id order by at desc limit 15) c),
    'my_sponsors', case when own then (select coalesce(jsonb_agg(to_jsonb(x) - 'station' order by x.id desc), '[]') from radio_sponsors x where x.station = s.id) end,
    'line_busy', exists (select 1 from radio_line where station = s.id and until > now()));
end $$;

-- ───── 📣 협찬 ─────
create or replace function public.radio_sponsor_save(p_slug text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug); v_id bigint := nullif(p->>'id', '')::bigint;
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if coalesce(btrim(p->>'name'), '') = '' then return jsonb_build_object('ok', false, 'error', 'name'); end if;
  if coalesce(p->>'url', '') <> '' and p->>'url' !~ '^https://' then return jsonb_build_object('ok', false, 'error', 'bad_url'); end if;
  if coalesce(p->>'logo', '') <> '' and p->>'logo' !~ '^https://' then return jsonb_build_object('ok', false, 'error', 'bad_url'); end if;
  if _radio_money_link(p->>'url') or _radio_money_link(p->>'line') or _radio_money_link(p->>'name') then return jsonb_build_object('ok', false, 'error', 'money_link'); end if;
  if v_id is null then
    if (select count(*) from radio_sponsors where station = s.id) >= 30 then return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
    insert into radio_sponsors(station, name) values (s.id, 'x') returning id into v_id;
  elsif not exists (select 1 from radio_sponsors where id = v_id and station = s.id) then return jsonb_build_object('ok', false, 'error', 'no_sponsor'); end if;
  update radio_sponsors set name = left(btrim(p->>'name'), 40), line = nullif(left(btrim(coalesce(p->>'line', '')), 120), ''), logo = nullif(p->>'logo', ''), url = nullif(p->>'url', ''),
         program_ids = coalesce((select array_agg(id) from radio_programs where station = s.id and id in (select (jsonb_array_elements_text(coalesce(p->'program_ids', '[]')))::bigint)), '{}'),
         every_n = greatest(1, least(coalesce((p->>'every_n')::int, 4), 20)), start_on = nullif(p->>'start_on', '')::date, end_on = nullif(p->>'end_on', '')::date,
         banner = coalesce((p->>'banner')::boolean, true), voice = coalesce((p->>'voice')::boolean, true), active = coalesce((p->>'active')::boolean, true)
   where id = v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
create or replace function public.radio_sponsor_del(p_slug text, p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug);
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  delete from radio_sponsors where id = p_id and station = s.id;
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.radio_sponsor_click(p_id bigint) returns void language sql volatile security definer set search_path = public as $$
  update radio_sponsors set clicks = clicks + 1 where id = p_id $$;
-- 🗣 AI 멘트에 넣을 것 (함수 dj-search 전용): 협찬 멘트(n곡마다) · 별 감사(10개 이상 · 아직 감사 안 한 것 2개)
create or replace function public.radio_intro_extra(p_room text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; sp radio_sponsors; th jsonb;
begin
  select * into r from dj_rooms where code = p_room;
  if r.station_id is null then return '{}'::jsonb; end if;
  select * into sp from radio_sponsors x where x.station = r.station_id and x.active and x.voice and (x.start_on is null or x.start_on <= current_date) and (x.end_on is null or x.end_on >= current_date)
     and (cardinality(x.program_ids) = 0 or r.program_id = any(x.program_ids)) and (r.song_n % x.every_n) = 1 % x.every_n order by random() limit 1;
  if sp.id is not null then update radio_sponsors set reads = reads + 1 where id = sp.id; end if;
  with t as (select id, nick, stars from radio_star_sends where station = r.station_id and not thanked and stars >= 10 and at > now() - interval '3 hours' order by at limit 2)
  , u as (update radio_star_sends set thanked = true where id in (select id from t) returning 1)
  select coalesce(jsonb_agg(jsonb_build_object('nick', nick, 'stars', stars)), '[]') into th from t;
  return jsonb_build_object('sponsor', case when sp.id is not null then jsonb_build_object('name', sp.name, 'line', sp.line) end, 'thanks', th);
end $$;

-- ───── ⭐ 응원 별 ─────
create or replace function public.radio_star_send(p_slug text, p_stars int, p_nick text, p_message text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); s radio_stations; w dj_wallet; need int := p_stars; b record; take int;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if coalesce(p_stars, 0) not between 1 and 10000 then return jsonb_build_object('ok', false, 'error', 'bad'); end if;
  if _radio_money_link(p_message) then return jsonb_build_object('ok', false, 'error', 'money_link'); end if;
  select * into s from radio_stations where slug = lower(p_slug);
  if s.id is null or not _dj_radio_ok(s.owner) then return jsonb_build_object('ok', false, 'error', 'no_station'); end if;
  select * into w from dj_wallet where user_id = me for update;
  if coalesce(w.stars, 0) < p_stars then return jsonb_build_object('ok', false, 'error', 'no_stars', 'stars', coalesce(w.stars, 0)); end if;
  for b in select id, left_n from radio_star_buys where user_id = me and left_n > 0 and not refunded order by at, id loop   -- 먼저 산 별부터
    exit when need <= 0;
    take := least(b.left_n, need); update radio_star_buys set left_n = left_n - take where id = b.id; need := need - take;
  end loop;
  update dj_wallet set stars = stars - p_stars, updated_at = now() where user_id = me;
  insert into radio_star_sends(from_user, station, owner, stars, nick, message, host_won, ym)
  values (me, s.id, s.owner, p_stars, coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), '청취자'), nullif(left(btrim(coalesce(p_message, '')), 60), ''), p_stars * 55,
          to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM'));
  update dj_rooms set active_at = now() where code = s.room;
  return jsonb_build_object('ok', true, 'stars', w.stars - p_stars);
end $$;
create or replace function public.radio_star_me() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  return jsonb_build_object('ok', true, 'stars', coalesce((select stars from dj_wallet where user_id = me), 0),
    'refundable', (select coalesce(sum(left_n), 0) from radio_star_buys where user_id = me and not refunded and at > now() - interval '7 days'),
    'sent', (select coalesce(jsonb_agg(jsonb_build_object('stars', z.stars, 'station', z.call_name, 'at', z.at) order by z.at desc), '[]') from
             (select t.stars, st.call_name, t.at from radio_star_sends t join radio_stations st on st.id = t.station where t.from_user = me order by t.at desc limit 20) z));
end $$;

-- ───── 💰 정산 ─────
create or replace function public.radio_payout_info_set(p_holder text, p_bank text, p_account text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); acc text := regexp_replace(coalesce(p_account, ''), '[^0-9-]', '', 'g');
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if coalesce(btrim(p_holder), '') = '' or coalesce(btrim(p_bank), '') = '' or length(regexp_replace(acc, '-', '', 'g')) not between 8 and 20 then return jsonb_build_object('ok', false, 'error', 'form'); end if;
  insert into radio_payout_info(user_id, holder, bank, account) values (me, left(btrim(p_holder), 30), left(btrim(p_bank), 20), acc)
    on conflict (user_id) do update set holder = excluded.holder, bank = excluded.bank, account = excluded.account, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.radio_earn_me() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); v_ym text := to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM'); pi radio_payout_info;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select * into pi from radio_payout_info where user_id = me;
  return jsonb_build_object('ok', true, 'ym', v_ym,
    'this_month', jsonb_build_object('stars', (select coalesce(sum(stars), 0) from radio_star_sends where owner = me and radio_star_sends.ym = v_ym), 'won', (select coalesce(sum(host_won), 0) from radio_star_sends where owner = me and radio_star_sends.ym = v_ym)),
    'months', (select coalesce(jsonb_agg(jsonb_build_object('ym', m.ym, 'stars', m.st, 'won', m.won) order by m.ym desc), '[]') from
               (select radio_star_sends.ym, sum(stars) st, sum(host_won) won from radio_star_sends where owner = me group by radio_star_sends.ym order by 1 desc limit 12) m),
    'payouts', (select coalesce(jsonb_agg(jsonb_build_object('ym', p.ym, 'amount', p.amount, 'carried_in', p.carried_in, 'status', p.status, 'pay_on', p.pay_on, 'paid_at', p.paid_at) order by p.ym desc), '[]') from radio_payouts p where p.user_id = me),
    'info', case when pi.user_id is not null then jsonb_build_object('holder', pi.holder, 'bank', pi.bank, 'account', regexp_replace(pi.account, '.(?=.{4})', '*', 'g')) end);
end $$;
-- 지난달(또는 p_ym) 정산 만들기: 진행자마다 그 달 별 × 55원 + 이월 → 1만 원 이상이면 다음 달 20일 지급 대기 · 아니면 이월 (같은 달은 한 번만)
create or replace function public.radio_payout_build(p_ym text default null) returns int
language plpgsql volatile security definer set search_path = public as $$
declare v_ym text := coalesce(p_ym, to_char((date_trunc('month', now() at time zone 'Asia/Seoul') - interval '1 month'), 'YYYY-MM')); o record; carry int; n int := 0; pay date;
begin
  if v_ym >= to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM') then return 0; end if;   -- 끝나지 않은 달은 안 함
  pay := (to_date(v_ym || '-01', 'YYYY-MM-DD') + interval '1 month' + interval '19 days')::date;
  for o in select u.owner, coalesce(sum(t.stars), 0) st, coalesce(sum(t.host_won), 0) won
             from (select owner from radio_star_sends where ym = v_ym union select user_id from radio_payouts where status = 'carried' and ym < v_ym) u
             left join radio_star_sends t on t.owner = u.owner and t.ym = v_ym
            where not exists (select 1 from radio_payouts where user_id = u.owner and ym = v_ym) group by u.owner loop
    select coalesce(sum(amount + carried_in), 0) into carry from radio_payouts where user_id = o.owner and status = 'carried' and ym < v_ym;
    update radio_payouts set status = 'held', memo = coalesce(memo || ' · ', '') || v_ym || ' 정산으로 넘김' where user_id = o.owner and status = 'carried' and ym < v_ym;
    insert into radio_payouts(user_id, ym, stars, amount, carried_in, status, pay_on)
    values (o.owner, v_ym, o.st, o.won, carry, case when o.won + carry >= 10000 then 'pending' else 'carried' end, case when o.won + carry >= 10000 then pay end);
    n := n + 1;
  end loop;
  return n;
end $$;
create or replace function public.admin_radio_payout_build(p_ym text) returns int language plpgsql volatile security definer set search_path = public as $$
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  return radio_payout_build(nullif(p_ym, ''));
end $$;
-- 🛠 운영자: 정산 목록(계좌 포함) · 지급 표시 · 안 쓴 별 환불
create or replace function public.admin_radio_payouts(p_ym text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'ym', p.ym, 'stars', p.stars, 'amount', p.amount, 'carried_in', p.carried_in, 'total', p.amount + p.carried_in, 'status', p.status,
            'pay_on', p.pay_on, 'paid_at', p.paid_at, 'memo', p.memo, 'email', u.email, 'holder', i.holder, 'bank', i.bank, 'account', i.account,
            'stations', (select string_agg(call_name, ', ') from radio_stations where owner = p.user_id)) order by p.status, p.amount desc), '[]')
          from radio_payouts p join auth.users u on u.id = p.user_id left join radio_payout_info i on i.user_id = p.user_id where p.ym = p_ym);
end $$;
create or replace function public.admin_radio_payout_mark(p_id bigint, p_status text, p_memo text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  if not coalesce(weave_is_admin(), false) or p_status not in ('paid', 'pending', 'held') then raise exception 'not_admin'; end if;
  update radio_payouts set status = p_status, paid_at = case when p_status = 'paid' then now() end, memo = coalesce(nullif(p_memo, ''), memo) where id = p_id;
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.admin_radio_star_refund(p_login text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare u uuid; n int; won int;
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  select id into u from auth.users where lower(email) = lower(p_login) or lower(email) = lower(p_login) || '@u.alias.internal' limit 1;
  if u is null then return jsonb_build_object('ok', false, 'error', 'no_user'); end if;
  select coalesce(sum(left_n), 0), coalesce(sum(left_n * 110), 0) into n, won from radio_star_buys where user_id = u and not refunded and left_n > 0 and at > now() - interval '7 days';
  update radio_star_buys set refunded = true, left_n = 0 where user_id = u and not refunded and left_n > 0 and at > now() - interval '7 days';
  update dj_wallet set stars = greatest(0, stars - n) where user_id = u;
  return jsonb_build_object('ok', true, 'stars', n, 'won', won);   -- 돈은 결제한 곳(카드 · 스토어)에서 운영자가 직접 돌려줌
end $$;

-- 💳 인터넷 카드 결제도 내 곡 보관권 · 응원 별을 받도록 (46의 두 함수에서 종류 목록만 늘림 · 본인 계정에만)
do $$ declare fn text; d text; begin
  foreach fn in array array['public._wafa_web_grant(uuid,text,int,text)', 'public.wafa_web_order_new(uuid,text,text,int,text,text,text,text)'] loop
    begin
      d := pg_get_functiondef(fn::regprocedure);
      if position('''tracks''' in d) = 0 then
        execute replace(d, '(''dj'', ''ai'', ''ropen'', ''radio'')', '(''dj'', ''ai'', ''ropen'', ''radio'', ''tracks'', ''stars'')');
      end if;
    exception when undefined_function then raise notice 'skip %', fn; end;
  end loop;
end $$;

do $$ declare f text; begin
  foreach f in array array['_radio_money_link(text)', 'radio_intro_extra(text)', 'radio_payout_build(text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
  foreach f in array array['radio_sponsor_click(bigint)', 'radio_get(text,text)'] loop
    execute 'revoke all on function public.' || f || ' from public'; execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
  foreach f in array array['radio_sponsor_save(text,jsonb)', 'radio_sponsor_del(text,bigint)', 'radio_star_send(text,int,text,text)', 'radio_star_me()', 'radio_payout_info_set(text,text,text)',
                           'radio_earn_me()', 'radio_set(text,jsonb)', 'admin_radio_payouts(text)', 'admin_radio_payout_build(text)', 'admin_radio_payout_mark(bigint,text,text)', 'admin_radio_star_refund(text)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  execute 'revoke all on function public._dj_item(text) from public, anon, authenticated'; execute 'grant execute on function public._dj_item(text) to service_role';
  execute 'revoke all on function public._dj_grant(uuid,text,text,text) from public, anon, authenticated'; execute 'grant execute on function public._dj_grant(uuid,text,text,text) to service_role';
end $$;
-- ⏰ 매일 0시 10분(한국): 지난달 정산을 만들어 둠(같은 달은 한 번만) — 지급은 운영자가 20일에 하고 「지급」 표시
do $$ begin
  begin perform cron.unschedule('radio-payout'); exception when others then null; end;
  begin perform cron.schedule('radio-payout', '10 15 * * *', 'select public.radio_payout_build()'); exception when others then null; end;
end $$;

select 'radio money ok' as result, public._dj_item('radio_star_100')->>'price' as star100, public._radio_money_link('https://toss.me/abc') as blocks_toss, public._radio_money_link('https://smartstore.naver.com/x') as allows_shop;
