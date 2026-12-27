-- 🔍 35 · 위브 번호 주인 계정 확인 (읽기만 함 · 아무것도 바꾸지 않음) — 부름 서버
select l.number                                   as weve_line,
       u.email                                    as owner_email,
       coalesce(s.beta, false)                    as opened,        -- 위브 열린 계정인지
       coalesce(s.is_on, false)                   as secretary_on,  -- 수신비서 켜짐
       s.mode,
       round(coalesce((public._interp_left(l.owner)->>'total')::int, 0) / 60.0, 1) as ai_minutes_left
  from public.weve_lines l
  join auth.users u on u.id = l.owner
  left join public.sec_settings s on s.account_id = l.owner
 where l.number = '07052780114';
