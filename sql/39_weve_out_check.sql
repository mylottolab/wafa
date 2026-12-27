-- 🔍 39 · 위브가 대신 거는 전화 상태 확인 (읽기만 함 · 아무것도 바꾸지 않음) — 부름 서버
select to_char(s.created_at at time zone 'Asia/Seoul', 'HH24:MI:SS') as made_kst,
       to_char(s.run_at     at time zone 'Asia/Seoul', 'HH24:MI:SS') as run_kst,
       s.status, left(coalesce(s.note, ''), 80) as note,
       s.line_number, (s.kat_call_id is not null) as kat_called,
       to_char(s.rang_at at time zone 'Asia/Seoul', 'HH24:MI:SS') as rang_kst,
       right(coalesce(s.to_number, ''), 4) as to_last4
  from public.weve_sched s
 where s.kind = 'tel_call' and s.created_at > now() - interval '3 hours'
 order by s.created_at desc limit 5;
select jobname, schedule, active from cron.job where jobname in ('weve-tel', 'weve-sched');
select to_char(start_time at time zone 'Asia/Seoul', 'HH24:MI:SS') as tick_kst, status, left(coalesce(return_message, ''), 120) as msg
  from cron.job_run_details where jobid = (select jobid from cron.job where jobname = 'weve-tel')
 order by start_time desc limit 3;
