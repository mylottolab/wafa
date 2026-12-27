-- 🔍 38 · 070 위브가 받은 최근 통화 확인 (읽기만 함 · 아무것도 바꾸지 않음) — 부름 서버
select to_char(c.started_at at time zone 'Asia/Seoul', 'MM-DD HH24:MI:SS') as started_kst,
       to_char(c.ended_at   at time zone 'Asia/Seoul', 'HH24:MI:SS')       as ended_kst,
       c.direction, c.channel, c.end_reason,
       (c.owner = l.owner)                         as owner_is_070_owner,
       u.email                                     as record_owner_email,   -- 이 기록이 들어간 계정
       coalesce(jsonb_array_length(c.transcript), 0) as said_lines,
       left(coalesce(c.summary, '(요약 없음)'), 80) as summary
  from public.sec_calls c
  join auth.users u on u.id = c.owner
  cross join (select owner from public.weve_lines where number = '07052780114') l
 where c.channel = 'phone' and c.started_at > now() - interval '12 hours'
 order by c.started_at desc
 limit 10;
