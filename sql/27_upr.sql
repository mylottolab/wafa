-- =====================================================================
-- 27 · 🌱 중고폰 부활 - Used Phone Revival (2026-12-25)
--   부름 서버(azredlrnvsssfjytaotb) · SQL Editor 에서 한 번 실행
--   · 계정 · 번호 · 통화는 와파와 같은 것(wafa_accounts · wafa_numbers)을 씁니다
--     → 4-3-3 번호는 와파와 중고폰 부활의 모든 나라를 통틀어 하나뿐 (wafa_numbers 의 기본키)
--     → 와파 ↔ 중고폰 부활은 그냥 서로 겁니다
--   · 여기서 더하는 것: 가입한 나라(통계 · 표시용 국가코드) · 나라별 「깨어난 폰」 수
--   · 국가코드: 국제전화 번호를 3자리로 (한국 082 · 미국/캐나다 001 · 일본 081)
--     통계는 ISO 나라(KR · US · CA …)로 따로 셉니다
-- =====================================================================

create table if not exists public.upr_members (
  user_id    uuid primary key,
  iso        text not null check (iso ~ '^[A-Z]{2}$'),     -- 가입할 때 고른 나라 (ISO 3166-1 alpha-2)
  dial       text not null check (dial ~ '^[0-9]{3}$'),    -- 보이는 국가코드 3자리 (082 · 001 …)
  lang       text,
  joined_at  timestamptz not null default now()
);
create index if not exists upr_members_iso on public.upr_members (iso);
alter table public.upr_members enable row level security;
revoke all on public.upr_members from anon, authenticated;

-- ① 가입(나라 고르기) — 처음 한 번만. 이후 바꾸려면 고객센터
create or replace function public.upr_join(p_iso text, p_dial text, p_lang text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r upr_members; n int;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if upper(coalesce(p_iso, '')) !~ '^[A-Z]{2}$' or coalesce(p_dial, '') !~ '^[0-9]{3}$' then
    return jsonb_build_object('ok', false, 'error', 'country');
  end if;
  insert into upr_members (user_id, iso, dial, lang) values (me, upper(p_iso), p_dial, left(p_lang, 10))
  on conflict (user_id) do nothing;
  select * into r from upr_members where user_id = me;
  select count(*) into n from upr_members where joined_at <= r.joined_at;
  return jsonb_build_object('ok', true, 'iso', r.iso, 'dial', r.dial, 'nth', n);
end $$;

-- ② 내 정보 — 나라 · 몇 번째로 깨어난 폰인지
create or replace function public.upr_me()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); r upr_members;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select * into r from upr_members where user_id = me;
  if r.user_id is null then return jsonb_build_object('ok', true, 'joined', false); end if;
  return jsonb_build_object('ok', true, 'joined', true, 'iso', r.iso, 'dial', r.dial, 'lang', r.lang,
    'nth', (select count(*) from upr_members where joined_at <= r.joined_at));
end $$;

-- ③ 번호의 나라 — 화면 · 통화 기록에 ✱081 처럼 붙여 보이기 (와파 번호는 한국 082)
create or replace function public.upr_country_of(p_numbers text[])
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(n.number, jsonb_build_object('iso', coalesce(m.iso, 'KR'), 'dial', coalesce(m.dial, '082'))), '{}'::jsonb)
    from wafa_numbers n left join upr_members m on m.user_id = n.owner
   where n.number = any (p_numbers[1:200]);
$$;

-- ④ 🌱 지구 살리기 — 깨어난 폰 수 (전체 · 나라별). 누구나 볼 수 있는 숫자만
create or replace function public.upr_earth()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('total', (select count(*) from upr_members),
    'today', (select count(*) from upr_members where joined_at > now() - interval '1 day'),
    'countries', (select count(distinct iso) from upr_members),
    'top', coalesce((select jsonb_agg(jsonb_build_object('iso', iso, 'n', n) order by n desc) from (
       select iso, count(*) n from upr_members group by iso order by 2 desc limit 20) t), '[]'::jsonb));
$$;

-- ⑤ 관리자 — 나라별 가입 현황 (날짜별)
create or replace function public.admin_upr_stats(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'total', (select count(*) from upr_members),
    'by_country', coalesce((select jsonb_agg(jsonb_build_object('iso', iso, 'dial', dial, 'n', n, 'recent', r) order by n desc) from (
        select iso, min(dial) dial, count(*) n, count(*) filter (where joined_at > now() - make_interval(days => p_days)) r
          from upr_members group by iso) t), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'n', n) order by d) from (
        select (joined_at at time zone 'Asia/Seoul')::date d, count(*) n from upr_members
         where joined_at > now() - make_interval(days => p_days) group by 1) t), '[]'::jsonb));
end $$;

revoke all on function public.upr_join(text, text, text) from public, anon;
revoke all on function public.upr_me() from public, anon;
revoke all on function public.upr_country_of(text[]) from public, anon;
revoke all on function public.admin_upr_stats(int) from public, anon;
grant execute on function public.upr_join(text, text, text) to authenticated;
grant execute on function public.upr_me() to authenticated;
grant execute on function public.upr_country_of(text[]) to authenticated;
grant execute on function public.upr_earth() to anon, authenticated;
grant execute on function public.admin_upr_stats(int) to authenticated;

select 'upr ok' as result, (select count(*) from public.upr_members) as members;
