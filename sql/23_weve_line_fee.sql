-- =====================================================================
-- 위브앱 — 23 위브 전용 번호(070) 사용료 · 미납 처리 (2026-12-20) · 부름 Supabase
--   대표님 결정: 070 번호값은 매달 「AI 시간」에서 돈으로 환산한 만큼 빠집니다.
--     · 번호를 받은 날부터 한 달마다 weve_conf.line_fee_sec 만큼(기본 540초 = 9분) AI 시간에서 빠짐
--     · AI 시간이 모자라면 위브가 멈추고(받기 · 걸기 안 함) 날마다 다시 확인 — 채우면 같은 번호로 바로 다시 켜짐
--     · 멈춘 지 14일째 「7일 뒤 번호 반납」 알림 → 21일이 지나면 한국AI통신에 번호 반납(함수 weve-phone act 'release')
--   1일 1회 weve_line_tick() (pg_cron, 한국 시각 오전 10시). ⚠ 20 · 22 를 먼저. 다시 돌려도 안전합니다. 맨 아래 'weve line fee ok'
-- =====================================================================
create table if not exists public.weve_conf (
  k text primary key,
  v text not null
);
alter table public.weve_conf enable row level security;
revoke all on public.weve_conf from anon, authenticated;
grant all on public.weve_conf to service_role;
insert into public.weve_conf(k, v) values ('line_fee_sec', '540'), ('grace_days', '21') on conflict (k) do nothing;
-- 사용료를 바꾸려면: update public.weve_conf set v = '300' where k = 'line_fee_sec';   (초 단위, 300 = 5분)

alter table public.weve_lines add column if not exists paid_until   timestamptz;   -- 이 때까지 번호값을 냄
alter table public.weve_lines add column if not exists suspended_at timestamptz;   -- AI 시간 부족으로 멈춘 때
alter table public.weve_lines add column if not exists warned_at    timestamptz;   -- 「곧 반납」 알림 보낸 때
alter table public.weve_lines add column if not exists released_at  timestamptz;   -- 한국AI통신에 반납한 때
-- 지금 쓰는 시험 번호: 이번 달은 이미 낸 것으로(받은 날 기준 한 달)
update public.weve_lines set paid_until = created_at + interval '1 month' where paid_until is null and memo like '%시험%';

create or replace function public._weve_conf_int(p_k text, p_def int) returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select v::int from weve_conf where k = p_k), p_def)
$$;

-- 한 번호의 이번 달 사용료 빼기 (모자라면 false)
create or replace function public._weve_line_charge(p_number text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare l weve_lines; fee int := _weve_conf_int('line_fee_sec', 540); w int; v_ref text;
begin
  select * into l from weve_lines where number = p_number for update;
  if l.number is null or l.released_at is not null then return false; end if;
  v_ref := 'line:' || l.number || ':' || to_char(coalesce(l.paid_until, now()), 'YYYYMMDD');
  if exists (select 1 from interp_ledger where interp_ledger.ref = v_ref) then   -- 이미 뺀 달
    update weve_lines set paid_until = coalesce(paid_until, now()) + interval '1 month' where number = l.number and paid_until <= now();
    return true;
  end if;
  select seconds_left into w from interp_wallet where account_id = l.owner for update;
  if coalesce(w, 0) < fee then return false; end if;
  insert into interp_ledger(account_id, delta_sec, kind, ref, note) values (l.owner, -fee, 'use', v_ref, '위브 전용 번호 ' || l.number || ' 한 달 사용료');
  update interp_wallet set seconds_left = seconds_left - fee, updated_at = now() where account_id = l.owner;
  update weve_lines set paid_until = greatest(coalesce(paid_until, now()), now() - interval '1 day') + interval '1 month',
                        suspended_at = null, warned_at = null, active = true where number = l.number;
  return true;
end $$;

-- 1일 1회
create or replace function public.weve_line_tick() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare l weve_lines; grace int := _weve_conf_int('grace_days', 21); fee_min int := round(_weve_conf_int('line_fee_sec', 540) / 60.0);
        nc int := 0; ns int := 0; nr int := 0; pn text;
begin
  for l in select * from weve_lines where released_at is null and (paid_until is null or paid_until <= now()) loop
    pn := regexp_replace(l.number, '^(070)(\d{4})(\d{4})$', '\1-\2-\3');
    if _weve_line_charge(l.number) then
      nc := nc + 1;
      if l.suspended_at is not null then
        perform _weve_push_owner(l.owner, null, '🤖 위브가 다시 켜졌어요', '위브 전용 번호 ' || pn || ' 사용료(AI 시간 ' || fee_min || '분)를 빼고 다시 켰어요.');
      end if;
    elsif l.suspended_at is null then
      update weve_lines set active = false, suspended_at = now() where number = l.number;
      perform _weve_push_owner(l.owner, null, '⏸ 위브가 멈췄어요 (AI 시간 부족)',
        '번호 ' || pn || ' 사용료(AI 시간 ' || fee_min || '분)를 뺄 시간이 없어요. ' || grace || '일 안에 AI 시간을 채우면 같은 번호로 다시 켜져요.');
      ns := ns + 1;
    elsif l.warned_at is null and l.suspended_at < now() - make_interval(days => greatest(grace - 7, 1)) then
      update weve_lines set warned_at = now() where number = l.number;
      perform _weve_push_owner(l.owner, null, '⚠ 7일 뒤 위브 번호를 반납해요',
        '번호 ' || pn || '는 AI 시간을 채우지 않으면 7일 뒤 반납돼요. 반납하면 같은 번호를 다시 받지 못할 수 있어요.');
    elsif l.suspended_at < now() - make_interval(days => grace) then
      perform net.http_post(
        url := 'https://azredlrnvsssfjytaotb.supabase.co/functions/v1/weve-phone',
        headers := jsonb_build_object('Content-Type', 'application/json'),
        body := jsonb_build_object('act', 'release', 'number', l.number));
      nr := nr + 1;
    end if;
  end loop;
  return jsonb_build_object('charged', nc, 'suspended', ns, 'release_requested', nr);
end $$;

-- 화면용: 내 번호 · 사용료 · 상태
create or replace function public.weve_tel_info() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'line', (select number from weve_lines where owner = auth.uid() and active and released_at is null order by created_at limit 1),
    'suspended', (select number from weve_lines where owner = auth.uid() and not active and suspended_at is not null and released_at is null order by created_at limit 1),
    'paid_until', (select max(paid_until) from weve_lines where owner = auth.uid() and released_at is null),
    'fee_min', round(_weve_conf_int('line_fee_sec', 540) / 60.0),
    'grace', _weve_conf_int('grace_days', 21),
    'ack',  (select tel_notice_at is not null from sec_settings where account_id = auth.uid()),
    'beta', coalesce((select beta from sec_settings where account_id = auth.uid()), false))
$$;
-- 공개 안내용 (로그인 전에도 요금 안내 숫자)
create or replace function public.weve_fee_info() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('fee_min', round(_weve_conf_int('line_fee_sec', 540) / 60.0), 'grace', _weve_conf_int('grace_days', 21))
$$;

revoke all on function public._weve_conf_int(text, int), public._weve_line_charge(text), public.weve_line_tick() from public, anon, authenticated;
grant execute on function public.weve_tel_info(), public.weve_fee_info() to authenticated;
grant select, update on public.weve_lines to service_role;

do $$ begin perform cron.unschedule(jobid) from cron.job where jobname = 'weve-line'; end $$;
select cron.schedule('weve-line', '7 1 * * *', 'select public.weve_line_tick()');   -- 매일 01:07 UTC = 한국 10:07

select 'weve line fee ok' as result;
