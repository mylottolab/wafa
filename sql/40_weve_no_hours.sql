-- 🌙 40 · 위브 대신 걸기 「9시~20시」 제한 없애기 (2026-12-28) — 부름 서버
--   대표님 결정(2026-12-20): 해외에 있는 분과의 통화 등으로 시간대 제한을 두지 않음.
--   그때 저장소의 22번은 고쳤지만, 서버에 있는 1분 타이머(tel_tick)는 옛것(9시~20시) 그대로였음 → 이것으로 맞춤.
--   하루 10통 · 같은 번호 하루 2통 · 한 통 3분 · 국내 번호만 · AI 시간 차감은 그대로. 다시 돌려도 안전.
create or replace function public.tel_tick() returns int
language plpgsql volatile security definer set search_path = public as $$
declare j weve_sched; n int := 0;
begin
  update weve_sched set status = 'fail', note = coalesce(note, '연결 시간 초과'), done_at = now()
   where kind = 'tel_call' and status in ('dialing', 'bridging') and coalesce(bridged_at, rang_at, run_at) < now() - interval '10 minutes';
  update weve_sched set status = 'done', done_at = now()
   where kind = 'tel_call' and status = 'talking' and coalesce(bridged_at, run_at) < now() - interval '15 minutes';
  for j in select * from weve_sched where kind = 'tel_call' and status = 'wait' and run_at <= now() order by run_at limit 10 loop
    perform net.http_post(
      url := 'https://azredlrnvsssfjytaotb.supabase.co/functions/v1/weve-phone',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body := jsonb_build_object('act', 'dial', 'job', j.id));
    n := n + 1;
  end loop;
  return n;
end $$;
select 'weve no hours ok' as result,
       position('20시' in pg_get_functiondef('public.tel_tick()'::regprocedure)) = 0 as limit_removed;
