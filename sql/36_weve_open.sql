-- 🔓 36 · 위브(수신·송신 비서) 열어 주기 — 부름 서버
--   ① 위브 번호 070-5278-0114 주인 계정은 그냥 열립니다.
--   ② 다른 계정도 열려면 아래 '여기에이메일' 자리에 그 계정 이메일을 넣고 실행하세요 (안 바꾸면 ②는 건너뜀).
--      여러 개면 'a@x.com','b@y.com' 처럼 쉼표로.
with targets as (
  select owner as id from public.weve_lines where number = '07052780114'
  union
  select id from auth.users where lower(email) in (lower('여기에이메일'))
), done as (
  insert into public.sec_settings(account_id, beta)
  select id, true from targets
  on conflict (account_id) do update set beta = true, updated_at = now()
  returning account_id
)
select 'weve open ok' as result,
       u.email,
       round(coalesce((public._interp_left(u.id)->>'total')::int, 0) / 60.0, 1) as ai_minutes_left
  from done d join auth.users u on u.id = d.account_id;
