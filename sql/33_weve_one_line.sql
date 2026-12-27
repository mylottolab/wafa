-- 🌱 33 · 대표 070 을 지금은 시험 번호 하나로 함께 쓰기 (2026-12-27) — 부름 서버
--   한국AI통신 Individual 요금제: 전화번호 1개 · 동시통화 5개 → 070-5278-3018 하나로 모두의 「대신 걸기」를 동시에 5통까지
--   · 이 번호로 걸려 온 전화: 최근 위브가 건 상대의 「다시 걸기」면 맡긴 분께 전하고, 아니면 지금처럼 대표님 수신비서가 받음
--   · 가입자가 늘면 번호를 더 받아 쉼표로 덧붙이면 됩니다: '07052783018,070XXXXXXXX'
insert into public.weve_conf(k, v) values ('line_channels', '5') on conflict (k) do update set v = excluded.v;
update public.weve_conf set v = '07052783018' where k = 'shared_line';
select 'weve one line ok' as result, (select v from weve_conf where k = 'shared_line') as shared_line, (select v from weve_conf where k = 'line_channels') as channels;
