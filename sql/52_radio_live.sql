-- =====================================================================
-- 52 🔴 생방송 · 📞 전화 연결 (2026-12-30)  — 부름 서버
--   진행자가 스튜디오에서 「🔴 생방송」을 켜면 마이크가 Cloudflare Realtime(실시간 통화)에 연결됨.
--   🎙 마이크 켜기 → 청취자 모두가 진행자 목소리를 들음(그동안 노래는 잠시 멈춤).
--   ☎️ 청취자가 다이얼 → 진행자 스튜디오에 벨 → 받기 → 둘이 통화(노래는 계속 · 통화하는 청취자 화면만 노래 소리 끔)
--   📡 방송에 내보내기(청취자가 동의한 경우만) → 청취자 모두가 통화를 들음(노래는 잠시 멈춤).
--   목소리는 저장하지 않음(흘려보내기만). 세션 번호는 서버(함수 radio-live)만 앎 — 화면에는 나가지 않음.
-- =====================================================================
create table if not exists public.radio_live (
  station bigint primary key references public.radio_stations(id) on delete cascade,
  is_on boolean not null default false, host_sess text, mic boolean not null default false, host_seen timestamptz,
  call_guest text, call_nick text, call_sess text, call_state text check (call_state in ('ring', 'talk', 'air')), call_consent boolean not null default false, call_at timestamptz,
  updated_at timestamptz not null default now());
alter table public.radio_live enable row level security;
revoke all on public.radio_live from anon, authenticated;
grant all on public.radio_live to service_role;

-- 노래 잠시 멈춤 · 다시 (진행자 확인 없이 — 함수 radio-live 전용)
create or replace function public._radio_live_pause(p_station bigint, p_pause boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
declare r dj_rooms;
begin
  select d.* into r from dj_rooms d join radio_stations s on s.room = d.code where s.id = p_station for update of d;
  if r.code is null then return; end if;
  if p_pause and r.paused_pos is null and r.started_at is not null then
    update dj_rooms set paused_pos = greatest(0, extract(epoch from now() - r.started_at)::int), active_at = now() where code = r.code;
  elsif not p_pause and r.paused_pos is not null then
    update dj_rooms set started_at = now() - make_interval(secs => r.paused_pos) + interval '1 second', paused_pos = null, active_at = now() where code = r.code;
  end if;
end $$;
-- 마이크 · 내보내기 상태에 맞춰 노래를 멈추거나 다시
create or replace function public._radio_live_sync(p_station bigint) returns void
language plpgsql volatile security definer set search_path = public as $$
declare l radio_live;
begin
  select * into l from radio_live where station = p_station;
  perform _radio_live_pause(p_station, coalesce(l.is_on and (l.mic or l.call_state = 'air'), false));
end $$;

-- 📻 청취자 화면이 4초마다 봄: 생방송인지 · 지금 들을 목소리가 있는지 · (내가 건 전화면) 내 통화 상태
create or replace function public.radio_live_pub(p_slug text, p_guest text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s radio_stations; l radio_live; live boolean;
begin
  select * into s from radio_stations where slug = lower(p_slug);
  if s.id is null then return jsonb_build_object('ok', false); end if;
  select * into l from radio_live where station = s.id;
  live := coalesce(l.is_on and l.host_seen > now() - interval '30 seconds', false);
  return jsonb_build_object('ok', true, 'on', live, 'mic', live and l.mic, 'air', live and l.call_state = 'air', 'air_nick', case when live and l.call_state = 'air' then l.call_nick end,
    'v', extract(epoch from coalesce(l.updated_at, now()))::bigint,
    'me', case when l.call_guest is not null and l.call_guest = p_guest then jsonb_build_object('state', l.call_state) end);
end $$;

-- ☎️ 다이얼(48)에 「생방송 중이면 진행자에게 직접 연결」을 더함 — 생방송이 아니면 지금처럼 30초 녹음 신청
do $$ declare d text; n text; begin
  d := pg_get_functiondef('public.radio_dial(text,text,text)'::regprocedure);
  if position('radio_live' in d) > 0 then return; end if;
  n := replace(d, '''call_name'', s.call_name, ''lang'', s.lang);', '''call_name'', s.call_name, ''lang'', s.lang,
    ''live'', exists (select 1 from radio_live x where x.station = s.id and x.is_on and x.host_seen > now() - interval ''30 seconds'' and x.call_guest is null));');
  if n = d then raise exception 'radio_dial patch did not apply'; end if;
  execute n;
end $$;

do $$ declare f text; begin
  foreach f in array array['_radio_live_pause(bigint,boolean)', '_radio_live_sync(bigint)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; execute 'grant execute on function public.' || f || ' to service_role';
  end loop;
  execute 'revoke all on function public.radio_live_pub(text,text) from public'; execute 'grant execute on function public.radio_live_pub(text,text) to anon, authenticated, service_role';
end $$;

select 'radio live ok' as result, position('radio_live' in pg_get_functiondef('public.radio_dial(text,text,text)'::regprocedure)) > 0 as dial_ok;
