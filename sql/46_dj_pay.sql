-- 💳 46 · DJ 위브 · 보이는 개인 라디오 — 이용권 · AI 지갑 · 내 목소리 징글 (2026-12-29) — 부름 서버
--   45 다음에 Run. 다시 돌려도 안전. 맨 아래 'dj pay ok'
--
--   요금 (방을 만드는 사람만 · 들어오는 사람은 무료)
--     DJ 위브 1년 이용권   dj_pass_250 5,500 · dj_pass_600 9,900 · dj_pass_1000 13,200 · dj_pass_2000 22,000   (더 사면 기간 1년 · 횟수가 덧붙음)
--     AI 보충권            dj_ai_300 3,300 · dj_ai_500 4,400 · dj_ai_1000 7,700
--     보이는 개인 라디오   radio_open 개설비 30,000 (방송국 1개) · radio_1m 9,900 (1개월 + AI 1,500회) · radio_12m 99,000 (12개월 + AI 18,000회)
--   AI 1회 = 말로 신청 1번 · AI DJ 멘트 1번 · 비슷한 곡 고르기 1번 (글로 찾기는 세지 않음) — DJ 와 라디오가 한 지갑
--   징글: 방장 본인 목소리(30초 이하) · DJ 이용권 10개 · 라디오 30개 · 음악은 올리지 않기
--   웹 카드 결제는 wafa-web-pay(이니시스)를 그대로 씀 — 상품표 · 넣기만 여기서 넓힘
create table if not exists public.dj_wallet (
  user_id uuid primary key references auth.users(id) on delete cascade,
  dj_until timestamptz, radio_until timestamptz, radio_slots int not null default 0,
  ai_left int not null default 0, updated_at timestamptz not null default now()
);
create table if not exists public.dj_pay_log (tx text primary key, user_id uuid not null, sku text not null, amount int, store text, at timestamptz not null default now());
create table if not exists public.dj_ai_log (id bigserial primary key, user_id uuid not null, room text, kind text not null, n int not null default 1, at timestamptz not null default now());
create index if not exists dj_ai_log_user on public.dj_ai_log(user_id, at desc);
create table if not exists public.dj_jingles (
  id bigserial primary key, owner uuid not null references auth.users(id) on delete cascade,
  name text not null, path text not null unique, dur int not null check (dur between 1 and 30), created_at timestamptz not null default now()
);
do $$ declare t text; begin
  foreach t in array array['dj_wallet', 'dj_pay_log', 'dj_ai_log', 'dj_jingles'] loop
    execute 'alter table public.' || t || ' enable row level security';
    execute 'revoke all on public.' || t || ' from anon, authenticated';
    execute 'grant all on public.' || t || ' to service_role';
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;

-- 방: 징글 쓰는 법 · 지금 곡 앞 징글
alter table public.dj_rooms add column if not exists jingle_ids bigint[] not null default '{}';
alter table public.dj_rooms add column if not exists jingle_when text not null default 'off';      -- off · every(매 곡) · n3(3곡마다) · rand(가끔) · start(방송 · 방 시작 때만)
alter table public.dj_rooms add column if not exists now_jingle text;                              -- 저장소 경로
alter table public.dj_rooms add column if not exists now_jingle_dur int;
alter table public.dj_rooms add column if not exists song_n int not null default 0;
alter table public.dj_rooms add column if not exists ai_out boolean not null default false;        -- 방장 AI 가 다 떨어짐(화면 알림용)

-- 🎙 징글 저장소 (공개 읽기 — 주소는 아무도 짐작 못 하게 · 올리기 · 지우기는 본인 폴더만)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dj-jingles', 'dj-jingles', true, 2097152, array['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/x-m4a', 'audio/aac'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists dj_jingles_up on storage.objects;
create policy dj_jingles_up on storage.objects for insert to authenticated
  with check (bucket_id = 'dj-jingles' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists dj_jingles_del on storage.objects;
create policy dj_jingles_del on storage.objects for delete to authenticated
  using (bucket_id = 'dj-jingles' and (storage.foldername(name))[1] = auth.uid()::text);

-- 상품표 (웹 · 앱 같은 번호 · 같은 값)
create or replace function public._dj_item(p_sku text) returns jsonb language sql immutable as $$
  select case p_sku
    when 'dj_pass_250'  then '{"kind":"dj","days":365,"ai":250,"price":5500,"name":"DJ 위브 1년 · AI 250회"}'::jsonb
    when 'dj_pass_600'  then '{"kind":"dj","days":365,"ai":600,"price":9900,"name":"DJ 위브 1년 · AI 600회"}'::jsonb
    when 'dj_pass_1000' then '{"kind":"dj","days":365,"ai":1000,"price":13200,"name":"DJ 위브 1년 · AI 1,000회"}'::jsonb
    when 'dj_pass_2000' then '{"kind":"dj","days":365,"ai":2000,"price":22000,"name":"DJ 위브 1년 · AI 2,000회"}'::jsonb
    when 'dj_ai_300'    then '{"kind":"ai","ai":300,"price":3300,"name":"AI 보충권 300회"}'::jsonb
    when 'dj_ai_500'    then '{"kind":"ai","ai":500,"price":4400,"name":"AI 보충권 500회"}'::jsonb
    when 'dj_ai_1000'   then '{"kind":"ai","ai":1000,"price":7700,"name":"AI 보충권 1,000회"}'::jsonb
    when 'radio_open'   then '{"kind":"ropen","slots":1,"price":30000,"name":"보이는 개인 라디오 개설"}'::jsonb
    when 'radio_1m'     then '{"kind":"radio","months":1,"ai":1500,"price":9900,"name":"보이는 개인 라디오 1개월 · AI 1,500회"}'::jsonb
    when 'radio_12m'    then '{"kind":"radio","months":12,"ai":18000,"price":99000,"name":"보이는 개인 라디오 12개월 · AI 18,000회"}'::jsonb
    else null end
$$;
create or replace function public._dj_plan_ok(p_user uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select dj_until > now() or radio_until > now() from dj_wallet where user_id = p_user), false) $$;
create or replace function public._dj_radio_ok(p_user uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select radio_until > now() and radio_slots > 0 from dj_wallet where user_id = p_user), false) $$;

-- 넣기 (서버 전용 · 같은 영수증은 한 번만)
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
  elsif it->>'kind' = 'ropen' then
    w.radio_slots := w.radio_slots + (it->>'slots')::int;
  end if;
  w.ai_left := w.ai_left + coalesce((it->>'ai')::int, 0);
  update dj_wallet set dj_until = w.dj_until, radio_until = w.radio_until, radio_slots = w.radio_slots, ai_left = w.ai_left, updated_at = now() where user_id = p_user;
  update dj_rooms set ai_out = false where owner = p_user and ai_out;
  return jsonb_build_object('ok', true, 'kind', it->>'kind', 'dj_until', w.dj_until, 'radio_until', w.radio_until, 'ai_left', w.ai_left, 'slots', w.radio_slots);
end $$;

-- 🤖 AI 1회 쓰기 — 방의 방장 지갑에서 (함수 dj-search 전용 · 이용권이 살아 있어야)
create or replace function public.dj_ai_take(p_room text, p_kind text, p_n int default 1) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; left_ int;
begin
  select * into r from dj_rooms where code = p_room;
  if r.owner is null then return jsonb_build_object('ok', false, 'error', 'no_owner'); end if;
  if not _dj_plan_ok(r.owner) then return jsonb_build_object('ok', false, 'error', 'expired'); end if;
  update dj_wallet set ai_left = ai_left - greatest(1, p_n), updated_at = now() where user_id = r.owner and ai_left >= greatest(1, p_n) returning ai_left into left_;
  if left_ is null then update dj_rooms set ai_out = true where code = p_room and not ai_out; return jsonb_build_object('ok', false, 'error', 'ai_empty'); end if;
  insert into dj_ai_log(user_id, room, kind, n) values (r.owner, p_room, left(coalesce(p_kind, ''), 20), greatest(1, p_n));
  return jsonb_build_object('ok', true, 'left', left_);
end $$;

-- 👤 내 이용권 · AI · 징글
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
    'used_30d', (select coalesce(sum(n), 0) from dj_ai_log where user_id = me and at > now() - interval '30 days'));
end $$;

-- 🎙 징글 등록 · 지우기 (파일은 화면이 저장소 내 폴더에 먼저 올림)
create or replace function public.dj_jingle_add(p_path text, p_name text, p_dur int) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); mx int; v_id bigint;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  mx := case when _dj_radio_ok(me) then 30 when _dj_plan_ok(me) then 10 else 0 end;
  if mx = 0 then return jsonb_build_object('ok', false, 'error', 'need_plan'); end if;
  if (select count(*) from dj_jingles where owner = me) >= mx then return jsonb_build_object('ok', false, 'error', 'jingle_full', 'max', mx); end if;
  if coalesce(p_path, '') !~ ('^' || me::text || '/[A-Za-z0-9_-]{8,64}\.(webm|m4a|mp4|mp3|ogg|wav|aac)$') then return jsonb_build_object('ok', false, 'error', 'bad_path'); end if;
  if not exists (select 1 from storage.objects where bucket_id = 'dj-jingles' and name = p_path) then return jsonb_build_object('ok', false, 'error', 'no_file'); end if;
  insert into dj_jingles(owner, name, path, dur) values (me, coalesce(nullif(left(btrim(coalesce(p_name, '')), 30), ''), '내 목소리'), p_path, greatest(1, least(coalesce(p_dur, 10), 30)))
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;
create or replace function public.dj_jingle_del(p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); p text;
begin
  delete from dj_jingles where id = p_id and owner = me returning path into p;
  if p is null then return jsonb_build_object('ok', false); end if;
  update dj_rooms set jingle_ids = array_remove(jingle_ids, p_id) where owner = me;
  return jsonb_build_object('ok', true, 'path', p);   -- 화면이 저장소에서도 지움
end $$;
-- 방에서 쓸 징글 · 쓰는 때 (방장)
create or replace function public.dj_jingle_set(p_code text, p_guest text, p_ids bigint[], p_when text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; me uuid := auth.uid();
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_owner(r, p_guest) or me is null or r.owner is distinct from me then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  update dj_rooms set jingle_ids = coalesce((select array_agg(id) from dj_jingles where owner = me and id = any(coalesce(p_ids, '{}'))), '{}'),
                      jingle_when = case when p_when in ('off', 'every', 'n3', 'rand', 'start') then p_when else 'off' end where code = p_code;
  return jsonb_build_object('ok', true);
end $$;

-- 🛠 관리자: 심사용 · 보상 넣기 (아이디 또는 이메일 · 일수 · AI 횟수 · 라디오 개월)
create or replace function public.admin_dj_grant(p_login text, p_days int, p_ai int, p_radio_months int default 0) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare u uuid;
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  select id into u from auth.users where lower(email) = lower(p_login) or lower(email) = lower(p_login) || '@u.alias.internal' limit 1;
  if u is null then return jsonb_build_object('ok', false, 'error', 'no_user'); end if;
  insert into dj_wallet(user_id) values (u) on conflict do nothing;
  update dj_wallet set dj_until = case when coalesce(p_days, 0) > 0 then greatest(coalesce(dj_until, now()), now()) + make_interval(days => p_days) else dj_until end,
                       radio_until = case when coalesce(p_radio_months, 0) > 0 then greatest(coalesce(radio_until, now()), now()) + make_interval(months => p_radio_months) else radio_until end,
                       radio_slots = case when coalesce(p_radio_months, 0) > 0 then greatest(radio_slots, 1) else radio_slots end,
                       ai_left = ai_left + coalesce(p_ai, 0), updated_at = now() where user_id = u;
  insert into dj_pay_log(tx, user_id, sku, amount, store) values ('admin:' || gen_random_uuid(), u, 'admin_grant', 0, 'admin');
  return jsonb_build_object('ok', true, 'user', u);
end $$;

-- ───── 45 의 세 함수를 넓힘 (방 만들기: 회원 + 이용권 · 다음 곡: 징글 · 방 상태: 이용권 · 징글) ─────
create or replace function public.dj_room_create(p_name text, p_guest text, p_nick text, p_src text default null, p_mode text default 'group', p_opts jsonb default '{}') returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c text; n int := 0; v_mode text := case when p_mode in ('me', 'group', 'cafe', 'onair') then p_mode else 'group' end; x jsonb; v_nick text := coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), '우리');
begin
  if not _dj_ok(p_guest) then return jsonb_build_object('ok', false, 'error', 'guest'); end if;
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;              -- 46: 방은 이용권이 있는 회원만 만듦
  if not _dj_plan_ok(me) then return jsonb_build_object('ok', false, 'error', 'need_plan'); end if;
  if (select count(*) from dj_rooms where owner = me and created_at > now() - interval '1 day') >= 10 then return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
  if v_mode = 'me' then   -- 내 전용 DJ 는 기기마다 하나 — 있으면 그 방
    select code into c from dj_rooms where owner = me and mode = 'me' order by created_at limit 1;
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

create or replace function public._dj_next(p_code text, p_expect bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; q dj_queue; bv text; bt text; bc text; bth text; bd int; vj text; vjd int := 0; jgo boolean := false;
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
                        skip_for = null, skip_votes = '{}', prev_id = r.now_id, now_jingle = null, now_jingle_dur = null,
                        onair_state = case when r.mode = 'onair' then 'ended' else onair_state end where code = p_code;
    return jsonb_build_object('ok', true, 'moved', true, 'empty', true);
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
                      prev_id = r.now_id, paused_pos = null, last_guest = case when q.auto then last_guest else q.guest end,
                      skip_for = null, skip_votes = '{}', active_at = now() where code = p_code;
  return jsonb_build_object('ok', true, 'moved', true, 'id', q.id);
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
      'on_air_at', r.on_air_at, 'req_close_at', r.req_close_at, 'onair_state', r.onair_state,
      'now_jingle', r.now_jingle, 'now_jingle_dur', r.now_jingle_dur, 'jingle_when', r.jingle_when,
      'jingle_ids', case when own then to_jsonb(r.jingle_ids) end, 'ai_out', case when own then r.ai_out end),
    'queue', q) || extra;
end $$;

-- ───── 웹 카드 결제(26)에 DJ · 라디오 상품 더하기 ─────
create or replace function public._wafa_web_item(p_sku text)
returns jsonb language sql immutable as $$
  select case p_sku
    when 'wafa_web_1m'  then '{"kind":"pass","months":1,"price":1500,"name":"와파 요금제 1개월"}'::jsonb
    when 'wafa_web_3m'  then '{"kind":"pass","months":3,"price":3300,"name":"와파 요금제 3개월"}'::jsonb
    when 'wafa_web_6m'  then '{"kind":"pass","months":6,"price":5500,"name":"와파 요금제 6개월"}'::jsonb
    when 'wafa_web_12m' then '{"kind":"pass","months":12,"price":9900,"name":"와파 요금제 12개월"}'::jsonb
    when 'wafa_addon'   then '{"kind":"addon","months":0,"price":1100,"name":"와파 보충권"}'::jsonb
    else _dj_item(p_sku) end   -- 46: DJ 위브 · 라디오 상품
$$;

create or replace function public._wafa_web_grant(p_user uuid, p_sku text, p_qty int, p_ref text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare it jsonb := _wafa_web_item(p_sku); v_m int; v_until timestamptz;
begin
  if it is null or p_user is null then return jsonb_build_object('ok', false, 'error', 'bad_args'); end if;
  if it->>'kind' in ('dj', 'ai', 'ropen', 'radio') then return _dj_grant(p_user, p_sku, p_ref, 'web'); end if;   -- 46
  if it->>'kind' = 'addon' then
    return wafa_addon_paid(p_user, p_ref, greatest(1, least(coalesce(p_qty, 1), 10))) || jsonb_build_object('kind', 'addon', 'sheets', p_qty);
  end if;
  v_m := (it->>'months')::int * greatest(1, least(coalesce(p_qty, 1), 4));
  if exists (select 1 from wafa_pay_log where tx = p_ref) or exists (select 1 from wafa_web_bank where ref = p_ref) then
    return jsonb_build_object('ok', true, 'dup', true, 'kind', 'pass'); end if;
  insert into wafa_pay_log(tx, user_id, sku, amount, store) values (p_ref, p_user, p_sku, (it->>'price')::int * greatest(1, coalesce(p_qty, 1)), 'web');
  if _wafa_store_live(p_user) then   -- 앱 구독 중 → 끝난 뒤 이어서
    insert into wafa_web_bank(user_id, months, ref) values (p_user, v_m, p_ref);
    return jsonb_build_object('ok', true, 'kind', 'pass', 'months', v_m, 'banked', true);
  end if;
  v_until := _wafa_web_extend(p_user, v_m);
  return jsonb_build_object('ok', true, 'kind', 'pass', 'months', v_m, 'until', v_until);
end $$;

create or replace function public.wafa_web_order_new(p_buyer uuid, p_email text, p_sku text, p_qty int,
                                                     p_to text, p_message text, p_sender text, p_memo text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare it jsonb := _wafa_web_item(p_sku); v_to uuid; v_oid text; v_key text; v_amount int; v_max int;
begin
  if it is null then return jsonb_build_object('ok', false, 'error', 'bad_sku'); end if;
  v_max := case when it->>'kind' = 'addon' then 10 else 1 end;
  if it->>'kind' in ('dj', 'ai', 'ropen', 'radio') then   -- 46: DJ · 라디오는 로그인한 본인 계정에만 (선물 없음)
    if p_buyer is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
    if coalesce(p_qty, 0) <> 1 then return jsonb_build_object('ok', false, 'error', 'bad_qty'); end if;
    v_oid := 'WAFW_' || to_char(now(), 'YYMMDDHH24MISS') || '_' || _wafa_code(6); v_key := _wafa_code(16); v_amount := (it->>'price')::int;
    insert into wafa_web_orders(oid, view_key, buyer, email, sku, qty, to_user, amount_krw) values (v_oid, v_key, p_buyer, null, p_sku, 1, p_buyer, v_amount);
    return jsonb_build_object('ok', true, 'oid', v_oid, 'key', v_key, 'amount', v_amount, 'goodname', it->>'name');
  end if;
  if coalesce(p_qty, 0) < 1 or p_qty > v_max then return jsonb_build_object('ok', false, 'error', 'bad_qty'); end if;
  if p_buyer is null and coalesce(p_email, '') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'bad_email'); end if;
  v_amount := (it->>'price')::int * p_qty;
  if p_buyer is null and v_amount > 100000 then return jsonb_build_object('ok', false, 'error', 'guest_limit'); end if;
  if coalesce(trim(p_to), '') <> '' then
    v_to := _ppo_find_user(p_to);   -- 부름 · 와파 아이디(같은 계정) — 폰플러스원 02 의 함수
    if v_to is null then return jsonb_build_object('ok', false, 'error', 'no_user'); end if;
  end if;
  v_oid := 'WAFW_' || to_char(now(), 'YYMMDDHH24MISS') || '_' || _wafa_code(6);
  v_key := _wafa_code(16);
  insert into wafa_web_orders(oid, view_key, buyer, email, sku, qty, to_user, message, sender_name, req_memo, amount_krw)
  values (v_oid, v_key, p_buyer, nullif(lower(trim(coalesce(p_email, ''))), ''), p_sku, p_qty, v_to,
          left(nullif(trim(coalesce(p_message, '')), ''), 200), left(nullif(trim(coalesce(p_sender, '')), ''), 30),
          left(nullif(trim(coalesce(p_memo, '')), ''), 300), v_amount);
  return jsonb_build_object('ok', true, 'oid', v_oid, 'key', v_key, 'amount', v_amount,
                            'goodname', (it->>'name') || case when p_qty > 1 then ' × ' || p_qty else '' end);
end $$;

-- 권한
do $$ declare f text; begin
  foreach f in array array['_dj_item(text)', '_dj_plan_ok(uuid)', '_dj_radio_ok(uuid)', '_dj_grant(uuid,text,text,text)', 'dj_ai_take(text,text,int)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated';
    execute 'grant execute on function public.' || f || ' to service_role';   -- 결제 확인 · 찾기 함수(서버)만
  end loop;
  foreach f in array array['dj_me()', 'dj_jingle_add(text,text,int)', 'dj_jingle_del(bigint)', 'dj_jingle_set(text,text,bigint[],text)', 'admin_dj_grant(text,int,int,int)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  execute 'grant execute on function public.dj_room_create(text,text,text,text,text,jsonb) to anon, authenticated';
  execute 'grant execute on function public.dj_state(text,text) to anon, authenticated';
end $$;

select 'dj pay ok' as result, (select count(*) from public.dj_wallet) as wallets,
       (select count(*) from storage.buckets where id = 'dj-jingles') as jingle_box, public._wafa_web_item('dj_pass_600')->>'price' as web_price;
