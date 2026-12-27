-- 🌱 34 · 위브 070 바꾸기: 070-5278-3018(반납됨) → 070-5278-0114 (2026-12-27) — 부름 서버
--   대표님 전용 위브 번호와 「위브 대표 070」(모두의 대신 걸기)을 새 번호로
update public.weve_lines set number = '07052780114', active = true, released_at = null, suspended_at = null
 where number = '07052783018';
update public.weve_conf set v = '07052780114' where k = 'shared_line';
select 'weve new line ok' as result,
       (select string_agg(number || case when active then ' (켜짐)' else ' (꺼짐)' end, ', ') from public.weve_lines) as lines,
       (select v from public.weve_conf where k = 'shared_line') as shared_line;
