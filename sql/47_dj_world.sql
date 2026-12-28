-- 🌍 47 · DJ 위브 16개 언어 · 해외 결제(PayPal) (2026-12-29) — 부름 서버 · 46 다음에 Run · 다시 돌려도 안전 · 맨 아래 'dj world ok'
--   ① 방 「진행 언어」(lang) — AI DJ 멘트를 그 언어 목소리로 (방장 설정 · 만들 때 지금 화면 언어)
--   ② 상품표에 달러 값(usd) — 웹 PayPal (함수 dj-paypal)
--      DJ 1년 250 $3.99 · 600 $6.99 · 1,000 $9.99 · 2,000 $15.99 / AI 300 $2.49 · 500 $2.99 · 1,000 $5.49 / 라디오 개설 $21.99 · 1개월 $6.99 · 12개월 $69.99
--   ③ PayPal 주문 장부 dj_pp_orders (함수만 읽고 씀)
alter table public.dj_rooms add column if not exists lang text not null default 'ko';
create table if not exists public.dj_pp_orders (
  id text primary key, user_id uuid not null, sku text not null, usd numeric(8,2) not null,
  status text not null default 'created', created_at timestamptz not null default now(), captured_at timestamptz, result jsonb
);
alter table public.dj_pp_orders enable row level security;
revoke all on public.dj_pp_orders from anon, authenticated;
grant all on public.dj_pp_orders to service_role;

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
    else null end
$$;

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
  if p ? 'lang' and coalesce(p->>'lang', '') ~ '^(ko|en|ja|zh-Hans|zh-Hant|es|fr|de|pt|ru|ar|hi|vi|th|id|it)$' then r.lang := p->>'lang'; end if;   -- 47 🌍
  if p ? 'auto_next' then r.auto_next := coalesce((p->>'auto_next')::boolean, false); end if;
  if p ? 'on_air_at' then r.on_air_at := nullif(p->>'on_air_at', '')::timestamptz; if r.onair_state = 'ended' then r.onair_state := 'before'; end if; end if;
  if p ? 'req_close_at' then r.req_close_at := nullif(p->>'req_close_at', '')::timestamptz; end if;
  if r.mode = 'onair' and r.on_air_at is null then return jsonb_build_object('ok', false, 'error', 'need_time'); end if;
  if r.req_close_at is not null and r.on_air_at is not null and r.req_close_at > r.on_air_at then r.req_close_at := r.on_air_at; end if;
  update dj_rooms set name = r.name, voice = r.voice, voice_post = r.voice_post, lock_kind = r.lock_kind, pin_hash = r.pin_hash, intro = r.intro, dj_name = r.dj_name,
         mood = r.mood, listed = r.listed, bg_mode = r.bg_mode, bg_pl = r.bg_pl, auto_next = r.auto_next, on_air_at = r.on_air_at, req_close_at = r.req_close_at,
         onair_state = r.onair_state, lang = r.lang, owner = coalesce(owner, auth.uid()) where code = p_code;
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
      'lang', r.lang, 'now_jingle', r.now_jingle, 'now_jingle_dur', r.now_jingle_dur, 'jingle_when', r.jingle_when,
      'jingle_ids', case when own then to_jsonb(r.jingle_ids) end, 'ai_out', case when own then r.ai_out end),
    'queue', q) || extra;
end $$;

grant execute on function public.dj_room_set(text,text,jsonb) to anon, authenticated;
grant execute on function public.dj_state(text,text) to anon, authenticated;
revoke all on function public._dj_item(text) from public, anon, authenticated;
grant execute on function public._dj_item(text) to service_role;

select 'dj world ok' as result, public._dj_item('dj_pass_600')->>'usd' as usd_600, (select count(*) from public.dj_rooms where lang = 'ko') as rooms_ko;
