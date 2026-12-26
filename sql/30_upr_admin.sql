-- =====================================================================
-- 🌱 30 · 중고폰 부활 관리자 통계 (2026-12-27) — 부름 서버(azredlrnvsssfjytaotb)
--   관리자 화면(weave_admin → 통계 → 🌱 중고폰 부활)이 부르는 admin_upr_stats 를 넓힘
--   · 오늘 · 어제 · 7일 · 30일 · 전체 가입, 번호를 받은 분, 나라별 · 언어별, 하루별(빈 날은 0)
--   · 이름 · 아이디 · 번호는 내보내지 않음(숫자만)
-- =====================================================================
create or replace function public.admin_upr_stats(p_days int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d int := greatest(1, least(coalesce(p_days, 30), 400)); today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'total', (select count(*) from upr_members),
    'now', jsonb_build_object(
       'today', (select count(*) from upr_members where (joined_at at time zone 'Asia/Seoul')::date = today),
       'yesterday', (select count(*) from upr_members where (joined_at at time zone 'Asia/Seoul')::date = today - 1),
       'd7', (select count(*) from upr_members where (joined_at at time zone 'Asia/Seoul')::date > today - 7),
       'd30', (select count(*) from upr_members where (joined_at at time zone 'Asia/Seoul')::date > today - 30)),
    'with_number', (select count(distinct m.user_id) from upr_members m join wafa_numbers w on w.owner = m.user_id),
    'countries', (select count(distinct iso) from upr_members),
    'by_country', coalesce((select jsonb_agg(jsonb_build_object('iso', iso, 'dial', dial, 'n', n, 'recent', r) order by n desc, iso) from (
        select iso, min(dial) dial, count(*) n, count(*) filter (where (joined_at at time zone 'Asia/Seoul')::date > today - d) r
          from upr_members group by iso) t), '[]'::jsonb),
    'by_lang', coalesce((select jsonb_agg(jsonb_build_object('lang', coalesce(lang, '?'), 'n', n) order by n desc) from (
        select lang, count(*) n from upr_members group by lang) t), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', g::date, 'n', coalesce(c.n, 0)) order by g) from
        generate_series(today - (d - 1), today, interval '1 day') g
        left join (select (joined_at at time zone 'Asia/Seoul')::date dd, count(*) n from upr_members group by 1) c on c.dd = g::date), '[]'::jsonb));
end $$;
revoke all on function public.admin_upr_stats(int) from public, anon;
grant execute on function public.admin_upr_stats(int) to authenticated;

select 'upr admin ok' as result, (select count(*) from public.upr_members) as members;
