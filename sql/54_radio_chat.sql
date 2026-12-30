-- =====================================================================
-- 54 💬 라디오 메신저 두 가지 (2026-12-31)  — 부름 서버
--   ① 공개 채팅: 방송 화면의 실시간 채팅창 · 닉네임만 있으면 누구나 · 진행자는 한 글을 크게 띄우기(핀) · 가리기 · 내보내기(차단)
--   ② 1:1 대화(비밀): 청취자(로그인) → 진행자만 먼저 시작 · 진행자는 답장만 · 화면에는 안 보임 · 차단 · 신고
--   · 계좌 · 송금 링크는 49 _radio_money_link 로 막음 · 신고 3번이면 가려짐 · 글은 90일 뒤 지움
-- =====================================================================
create table if not exists public.radio_chat (
  id bigserial primary key, station bigint not null references public.radio_stations(id) on delete cascade,
  guest text not null, uid uuid, nick text not null, text text not null, is_host boolean not null default false,
  hidden boolean not null default false, at timestamptz not null default now());
create index if not exists radio_chat_st on public.radio_chat(station, id desc);
create table if not exists public.radio_chat_ban (station bigint not null references public.radio_stations(id) on delete cascade, guest text not null, at timestamptz not null default now(), primary key (station, guest));
alter table public.radio_stations add column if not exists chat_pin bigint;
alter table public.radio_stations add column if not exists chat_open boolean not null default true;
alter table public.radio_stations add column if not exists dm_open boolean not null default true;
create table if not exists public.radio_dm (
  id bigserial primary key, station bigint not null references public.radio_stations(id) on delete cascade,
  listener uuid not null references auth.users(id) on delete cascade, nick text, from_host boolean not null default false,
  text text not null, at timestamptz not null default now(), read_at timestamptz);
create index if not exists radio_dm_th on public.radio_dm(station, listener, id);
create table if not exists public.radio_dm_block (station bigint not null references public.radio_stations(id) on delete cascade, listener uuid not null, at timestamptz not null default now(), primary key (station, listener));
do $$ declare t text; begin
  foreach t in array array['radio_chat', 'radio_chat_ban', 'radio_dm', 'radio_dm_block'] loop
    execute 'alter table public.' || t || ' enable row level security';
    execute 'revoke all on public.' || t || ' from anon, authenticated';
    execute 'grant all on public.' || t || ' to service_role';
  end loop;
end $$;

-- ① 공개 채팅
create or replace function public.radio_chat_send(p_slug text, p_guest text, p_nick text, p_text text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations; me uuid := auth.uid(); t text := btrim(coalesce(p_text, '')); host boolean;
begin
  if not _dj_ok(p_guest) then return jsonb_build_object('ok', false, 'error', 'bad'); end if;
  select * into s from radio_stations where slug = lower(p_slug);
  if s.id is null or not _dj_radio_ok(s.owner) then return jsonb_build_object('ok', false, 'error', 'no_station'); end if;
  host := me is not null and me = s.owner;
  if not s.chat_open and not host then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if t = '' or length(t) > 200 then return jsonb_build_object('ok', false, 'error', 'len'); end if;
  if exists (select 1 from radio_chat_ban where station = s.id and guest = p_guest) and not host then return jsonb_build_object('ok', false, 'error', 'banned'); end if;
  if _radio_money_link(t) then return jsonb_build_object('ok', false, 'error', 'money_link'); end if;
  if not host and (exists (select 1 from radio_chat where station = s.id and guest = p_guest and at > now() - interval '2 seconds')
      or (select count(*) from radio_chat where station = s.id and guest = p_guest and at > now() - interval '1 minute') >= 15) then
    return jsonb_build_object('ok', false, 'error', 'slow'); end if;
  insert into radio_chat(station, guest, uid, nick, text, is_host)
  values (s.id, p_guest, me, coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), case when host then coalesce(s.call_name, 'DJ') else '청취자' end), t, host);
  delete from radio_chat where station = s.id and at < now() - interval '90 days';
  return jsonb_build_object('ok', true);
end $$;
-- 새 글만 가져오기(p_after) · 처음엔 최근 50개 · 띄운 글(핀)
create or replace function public.radio_chat_list(p_slug text, p_after bigint default 0) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s radio_stations;
begin
  select * into s from radio_stations where slug = lower(p_slug);
  if s.id is null then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'open', s.chat_open, 'dm_open', s.dm_open,
    'msgs', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nick', nick, 'text', text, 'host', is_host, 'at', at, 'g', left(md5(guest), 6)) order by id), '[]') from
              (select * from radio_chat where station = s.id and not hidden and id > coalesce(p_after, 0) order by id desc limit 50) z),
    'pin', (select jsonb_build_object('id', id, 'nick', nick, 'text', text, 'host', is_host) from radio_chat where id = s.chat_pin and not hidden),
    'hidden', (select coalesce(jsonb_agg(id), '[]') from radio_chat where station = s.id and hidden and at > now() - interval '1 hour'));
end $$;
create or replace function public.radio_chat_report(p_slug text, p_guest text, p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  if not _dj_ok(p_guest) then return jsonb_build_object('ok', false); end if;
  insert into radio_reports(kind, target, guest, reason) values ('chat', p_id, p_guest, 'chat') on conflict do nothing;
  if (select count(*) from radio_reports where kind = 'chat' and target = p_id) >= 3 then update radio_chat set hidden = true where id = p_id; end if;
  return jsonb_build_object('ok', true);
end $$;
-- 진행자: 가리기 · 띄우기(핀) · 내보내기(차단) · 채팅 · 1:1 열고 닫기
create or replace function public.radio_chat_mod(p_slug text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug); m radio_chat;
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if p->>'act' = 'open' then update radio_stations set chat_open = coalesce((p->>'chat')::boolean, chat_open), dm_open = coalesce((p->>'dm')::boolean, dm_open) where id = s.id; return jsonb_build_object('ok', true); end if;
  if p->>'act' = 'unpin' then update radio_stations set chat_pin = null where id = s.id; return jsonb_build_object('ok', true); end if;
  select * into m from radio_chat where id = (p->>'id')::bigint and station = s.id;
  if m.id is null then return jsonb_build_object('ok', false, 'error', 'no_msg'); end if;
  if p->>'act' = 'hide' then update radio_chat set hidden = true where id = m.id; update radio_stations set chat_pin = null where id = s.id and chat_pin = m.id;
  elsif p->>'act' = 'pin' then update radio_stations set chat_pin = m.id where id = s.id;
  elsif p->>'act' = 'ban' then insert into radio_chat_ban(station, guest) values (s.id, m.guest) on conflict do nothing; update radio_chat set hidden = true where station = s.id and guest = m.guest and at > now() - interval '1 day';
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- ② 1:1 대화: 청취자(로그인)가 먼저 · 진행자는 답장만
create or replace function public.radio_dm_send(p_slug text, p_nick text, p_text text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); s radio_stations; t text := btrim(coalesce(p_text, ''));
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select * into s from radio_stations where slug = lower(p_slug);
  if s.id is null or not _dj_radio_ok(s.owner) then return jsonb_build_object('ok', false, 'error', 'no_station'); end if;
  if me = s.owner then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  if not s.dm_open then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if exists (select 1 from radio_dm_block where station = s.id and listener = me) then return jsonb_build_object('ok', false, 'error', 'blocked'); end if;
  if t = '' or length(t) > 500 then return jsonb_build_object('ok', false, 'error', 'len'); end if;
  if _radio_money_link(t) then return jsonb_build_object('ok', false, 'error', 'money_link'); end if;
  if (select count(*) from radio_dm where station = s.id and listener = me and not from_host and at > now() - interval '1 minute') >= 6 then return jsonb_build_object('ok', false, 'error', 'slow'); end if;
  insert into radio_dm(station, listener, nick, text) values (s.id, me, nullif(left(btrim(coalesce(p_nick, '')), 20), ''), t);
  delete from radio_dm where station = s.id and at < now() - interval '90 days';
  return jsonb_build_object('ok', true);
end $$;
-- 청취자: 내 대화 (진행자 답장 읽음 표시)
create or replace function public.radio_dm_mine(p_slug text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); s radio_stations;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select * into s from radio_stations where slug = lower(p_slug);
  if s.id is null then return jsonb_build_object('ok', false); end if;
  update radio_dm set read_at = now() where station = s.id and listener = me and from_host and read_at is null;
  return jsonb_build_object('ok', true, 'open', s.dm_open, 'msgs', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'host', from_host, 'text', text, 'at', at) order by id), '[]')
    from (select * from radio_dm where station = s.id and listener = me order by id desc limit 100) z));
end $$;
-- 청취자: 진행자 답장이 왔나 (안 읽은 수)
create or replace function public.radio_dm_unread(p_slug text) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from radio_dm d join radio_stations s on s.id = d.station where s.slug = lower(p_slug) and d.listener = auth.uid() and d.from_host and d.read_at is null $$;
-- 진행자: 대화 목록 · 한 대화 열기(읽음) · 답장 · 차단
create or replace function public.radio_dm_inbox(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug);
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  return jsonb_build_object('ok', true, 'open', s.dm_open, 'chat_open', s.chat_open, 'threads', (select coalesce(jsonb_agg(x order by x->>'last_at' desc), '[]') from (
    select jsonb_build_object('listener', listener,
      'nick', coalesce((select nick from radio_dm n where n.station = s.id and n.listener = d.listener and n.nick is not null order by id desc limit 1), '청취자'),
      'last', (select text from radio_dm l where l.station = s.id and l.listener = d.listener order by id desc limit 1),
      'last_at', max(at), 'unread', count(*) filter (where not from_host and read_at is null),
      'blocked', exists (select 1 from radio_dm_block b where b.station = s.id and b.listener = d.listener)) x
    from radio_dm d where station = s.id group by listener order by max(at) desc limit 100) q));
end $$;
create or replace function public.radio_dm_thread(p_slug text, p_listener uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug);
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  update radio_dm set read_at = now() where station = s.id and listener = p_listener and not from_host and read_at is null;
  return jsonb_build_object('ok', true, 'msgs', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'host', from_host, 'text', text, 'at', at) order by id), '[]')
    from (select * from radio_dm where station = s.id and listener = p_listener order by id desc limit 200) z));
end $$;
create or replace function public.radio_dm_reply(p_slug text, p_listener uuid, p_text text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug); t text := btrim(coalesce(p_text, ''));
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if not exists (select 1 from radio_dm where station = s.id and listener = p_listener and not from_host) then return jsonb_build_object('ok', false, 'error', 'no_thread'); end if;   -- 청취자가 먼저 보낸 대화에만
  if t = '' or length(t) > 500 then return jsonb_build_object('ok', false, 'error', 'len'); end if;
  if _radio_money_link(t) then return jsonb_build_object('ok', false, 'error', 'money_link'); end if;
  insert into radio_dm(station, listener, from_host, text) values (s.id, p_listener, true, t);
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.radio_dm_block_set(p_slug text, p_listener uuid, p_on boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug);
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if p_on then insert into radio_dm_block(station, listener) values (s.id, p_listener) on conflict do nothing;
  else delete from radio_dm_block where station = s.id and listener = p_listener; end if;
  return jsonb_build_object('ok', true);
end $$;
-- 청취자: 진행자의 답장 신고 (운영자 확인용으로 남김)
create or replace function public.radio_dm_report(p_slug text, p_id bigint) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or not exists (select 1 from radio_dm where id = p_id and listener = me and from_host) then return jsonb_build_object('ok', false); end if;
  insert into radio_reports(kind, target, guest, reason) values ('dm', p_id, me::text, 'dm') on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

do $$ declare f text; begin
  foreach f in array array['radio_chat_send(text,text,text,text)', 'radio_chat_list(text,bigint)', 'radio_chat_report(text,text,bigint)'] loop
    execute 'revoke all on function public.' || f || ' from public'; execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
  foreach f in array array['radio_chat_mod(text,jsonb)', 'radio_dm_send(text,text,text)', 'radio_dm_mine(text)', 'radio_dm_unread(text)', 'radio_dm_inbox(text)', 'radio_dm_thread(text,uuid)', 'radio_dm_reply(text,uuid,text)', 'radio_dm_block_set(text,uuid,boolean)', 'radio_dm_report(text,bigint)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
select 'radio chat ok' as result;
