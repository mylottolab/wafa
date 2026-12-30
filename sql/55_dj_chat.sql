-- =====================================================================
-- 55 💬 DJ 위브 실시간 채팅 + 💌 방장에게 1:1 (2026-12-31)  — 부름 서버
--   · 「한마디」를 플레이어 아래 실시간 채팅창으로: 음악다방 · 가족방 · 신청곡 방송 (3초에 한 번까지 · 150자)
--   · 방장: 📌 띄우기 · 🙈 가리기 · 🚫 내보내기(이 방 채팅 막기)
--   · 💌 1:1: 음악다방 · 가족방 · 신청곡 방송에서 손님(로그인)이 먼저 → 방장은 답장 · 차단만 (화면에 안 보임)
-- =====================================================================
alter table public.dj_rooms add column if not exists memo_pin bigint;
create table if not exists public.dj_memo_ban (room text not null, guest text not null, at timestamptz not null default now(), primary key (room, guest));
create table if not exists public.dj_dm (
  id bigserial primary key, room text not null references public.dj_rooms(code) on delete cascade,
  listener uuid not null references auth.users(id) on delete cascade, nick text, from_host boolean not null default false,
  text text not null, at timestamptz not null default now(), read_at timestamptz);
create index if not exists dj_dm_th on public.dj_dm(room, listener, id);
create table if not exists public.dj_dm_block (room text not null, listener uuid not null, at timestamptz not null default now(), primary key (room, listener));
do $$ declare t text; begin
  foreach t in array array['dj_memo_ban', 'dj_dm', 'dj_dm_block'] loop
    execute 'alter table public.' || t || ' enable row level security';
    execute 'revoke all on public.' || t || ' from anon, authenticated';
    execute 'grant all on public.' || t || ' to service_role';
  end loop;
end $$;

-- 한마디(45) → 채팅: 신청곡 방송에도 · 3초 · 150자 · 내보낸 사람 막기
do $$ declare d text; n text; begin
  d := pg_get_functiondef('public.dj_memo_add(text,text,text,text)'::regprocedure);
  if position('dj_memo_ban' in d) > 0 then return; end if;
  n := replace(d, 'r.mode not in (''cafe'', ''group'')', 'r.mode not in (''cafe'', ''group'', ''onair'')');
  n := replace(n, '''\s+'', '' '', ''g'')), 100)', '''\s+'', '' '', ''g'')), 150)');
  n := replace(n, 'interval ''20 seconds''', 'interval ''3 seconds''');
  n := replace(n, '  if length(v) = 0 then', '  if not _dj_owner(r, p_guest) and exists (select 1 from dj_memo_ban b where b.room = p_code and b.guest = p_guest) then return jsonb_build_object(''ok'', false, ''error'', ''banned''); end if;
  if length(v) = 0 then');
  if position('dj_memo_ban' in n) = 0 or position('''onair'')' in n) = 0 then raise exception 'dj_memo_add patch did not apply'; end if;
  execute n;
end $$;
-- 방 상태(48 판)에 신청곡 방송 채팅 · 띄운 글(핀) · 방장 1:1 안 읽은 수
do $$ declare d text; n text; begin
  d := pg_get_functiondef('public.dj_state(text,text)'::regprocedure);
  if position('memo_pin' in d) > 0 then return; end if;
  n := replace(d, '  if r.mode = ''cafe'' or r.mode = ''group'' then
    extra := extra || jsonb_build_object(''memos'',', '  if r.mode in (''cafe'', ''group'', ''onair'') then
    extra := extra || jsonb_build_object(''memo_pin'', (select jsonb_build_object(''id'', id, ''nick'', nick, ''text'', text) from dj_memos where id = r.memo_pin and not hidden),
      ''dm_unread'', case when _dj_owner(r, p_guest) then (select count(*) from dj_dm where room = p_code and not from_host and read_at is null) else 0 end);
    extra := extra || jsonb_build_object(''memos'',');
  if position('memo_pin' in n) = 0 then raise exception 'dj_state patch did not apply'; end if;
  execute n;
end $$;
-- 방장: 📌 띄우기 · 내리기 · 🚫 내보내기
create or replace function public.dj_memo_mod(p_code text, p_guest text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; m dj_memos;
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_owner(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if p->>'act' = 'unpin' then update dj_rooms set memo_pin = null, active_at = now() where code = p_code; return jsonb_build_object('ok', true); end if;
  select * into m from dj_memos where id = (p->>'id')::bigint and room = p_code;
  if m.id is null then return jsonb_build_object('ok', false, 'error', 'no_msg'); end if;
  if p->>'act' = 'pin' then update dj_rooms set memo_pin = m.id, active_at = now() where code = p_code;
  elsif p->>'act' = 'ban' then
    insert into dj_memo_ban(room, guest) values (p_code, m.guest) on conflict do nothing;
    update dj_memos set hidden = true where room = p_code and guest = m.guest and at > now() - interval '1 day';
    update dj_rooms set memo_pin = null where code = p_code and memo_pin in (select id from dj_memos where room = p_code and guest = m.guest);
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- 💌 1:1
create or replace function public.dj_dm_send(p_code text, p_guest text, p_nick text, p_text text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); r dj_rooms; t text := btrim(coalesce(p_text, ''));
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select * into r from dj_rooms where code = p_code;
  if r.code is null or r.mode not in ('cafe', 'group', 'onair') then return jsonb_build_object('ok', false, 'error', 'no_room'); end if;
  if r.owner = me then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  if not _dj_can(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'no_access'); end if;
  if exists (select 1 from dj_dm_block where room = p_code and listener = me) then return jsonb_build_object('ok', false, 'error', 'blocked'); end if;
  if t = '' or length(t) > 500 then return jsonb_build_object('ok', false, 'error', 'len'); end if;
  if regexp_replace(t, '[^0-9]', '', 'g') ~ '01[016789][0-9]{7,8}' or _radio_money_link(t) then return jsonb_build_object('ok', false, 'error', 'no_phone'); end if;
  if (select count(*) from dj_dm where room = p_code and listener = me and not from_host and at > now() - interval '1 minute') >= 6 then return jsonb_build_object('ok', false, 'error', 'slow'); end if;
  insert into dj_dm(room, listener, nick, text) values (p_code, me, nullif(left(btrim(coalesce(p_nick, '')), 20), ''), t);
  update dj_rooms set active_at = now() where code = p_code;
  delete from dj_dm where room = p_code and at < now() - interval '90 days';
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.dj_dm_mine(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  update dj_dm set read_at = now() where room = p_code and listener = me and from_host and read_at is null;
  return jsonb_build_object('ok', true, 'msgs', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'host', from_host, 'text', text, 'at', at) order by id), '[]')
    from (select * from dj_dm where room = p_code and listener = me order by id desc limit 100) z));
end $$;
create or replace function public.dj_dm_unread(p_code text) returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from dj_dm where room = p_code and listener = auth.uid() and from_host and read_at is null $$;
create or replace function public.dj_dm_inbox(p_code text, p_guest text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r dj_rooms;
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_owner(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  return jsonb_build_object('ok', true, 'threads', (select coalesce(jsonb_agg(x order by x->>'last_at' desc), '[]') from (
    select jsonb_build_object('listener', listener,
      'nick', coalesce((select nick from dj_dm n where n.room = p_code and n.listener = d.listener and n.nick is not null order by id desc limit 1), '손님'),
      'last', (select text from dj_dm l where l.room = p_code and l.listener = d.listener order by id desc limit 1),
      'last_at', max(at), 'unread', count(*) filter (where not from_host and read_at is null),
      'blocked', exists (select 1 from dj_dm_block b where b.room = p_code and b.listener = d.listener)) x
    from dj_dm d where room = p_code group by listener order by max(at) desc limit 100) q));
end $$;
create or replace function public.dj_dm_thread(p_code text, p_guest text, p_listener uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms;
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_owner(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  update dj_dm set read_at = now() where room = p_code and listener = p_listener and not from_host and read_at is null;
  return jsonb_build_object('ok', true, 'msgs', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'host', from_host, 'text', text, 'at', at) order by id), '[]')
    from (select * from dj_dm where room = p_code and listener = p_listener order by id desc limit 200) z));
end $$;
create or replace function public.dj_dm_reply(p_code text, p_guest text, p_listener uuid, p_text text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms; t text := btrim(coalesce(p_text, ''));
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_owner(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if not exists (select 1 from dj_dm where room = p_code and listener = p_listener and not from_host) then return jsonb_build_object('ok', false, 'error', 'no_thread'); end if;
  if t = '' or length(t) > 500 then return jsonb_build_object('ok', false, 'error', 'len'); end if;
  if _radio_money_link(t) then return jsonb_build_object('ok', false, 'error', 'no_phone'); end if;
  insert into dj_dm(room, listener, from_host, text) values (p_code, p_listener, true, t);
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.dj_dm_block_set(p_code text, p_guest text, p_listener uuid, p_on boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms;
begin
  select * into r from dj_rooms where code = p_code;
  if not _dj_owner(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if p_on then insert into dj_dm_block(room, listener) values (p_code, p_listener) on conflict do nothing; else delete from dj_dm_block where room = p_code and listener = p_listener; end if;
  return jsonb_build_object('ok', true);
end $$;

do $$ declare f text; begin
  foreach f in array array['dj_memo_mod(text,text,jsonb)'] loop
    execute 'revoke all on function public.' || f || ' from public'; execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
  foreach f in array array['dj_dm_send(text,text,text,text)', 'dj_dm_mine(text)', 'dj_dm_unread(text)', 'dj_dm_inbox(text,text)', 'dj_dm_thread(text,text,uuid)', 'dj_dm_reply(text,text,uuid,text)', 'dj_dm_block_set(text,text,uuid,boolean)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
end $$;
select 'dj chat ok' as result;
