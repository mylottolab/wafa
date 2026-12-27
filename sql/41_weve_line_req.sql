-- 📞 41 · 「내 전용 070」 신청 받기 (2026-12-28) — 부름 서버
--   손님: 비서 화면에서 [신청] → 대표님: 관리자 화면(weve_line_admin)에서 한국AI통신에서 받은 번호를 넣고 [연결]
--   연결하면 그 자리에서 첫 달 번호 사용료(weve_conf.line_fee_sec, 기본 9분)를 AI 시간에서 빼고, 손님에게 알림.
--   다시 돌려도 안전. 맨 아래 'weve line req ok'
create table if not exists public.weve_line_requests (
  id          bigserial primary key,
  owner       uuid not null references auth.users(id) on delete cascade,
  note        text,                               -- 손님이 적은 말(선택)
  app         text,                               -- 신청한 앱(wafa · up · burum · ppo)
  status      text not null default 'wait' check (status in ('wait', 'done', 'no', 'cancel')),
  line_number text,
  admin_note  text,
  created_at  timestamptz not null default now(),
  done_at     timestamptz
);
create index if not exists weve_line_requests_owner on public.weve_line_requests(owner, created_at desc);
alter table public.weve_line_requests enable row level security;
revoke all on public.weve_line_requests from anon, authenticated;
grant all on public.weve_line_requests to service_role;
grant usage, select on sequence public.weve_line_requests_id_seq to service_role;

-- 손님: 신청
create or replace function public.weve_line_request(p_note text default null, p_app text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); fee int := _weve_conf_int('line_fee_sec', 540); r weve_line_requests;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if exists (select 1 from weve_lines where owner = me and active and released_at is null) then return jsonb_build_object('ok', false, 'error', 'has_line'); end if;
  select * into r from weve_line_requests where owner = me and status = 'wait' order by created_at desc limit 1;
  if r.id is not null then return jsonb_build_object('ok', true, 'id', r.id, 'already', true); end if;
  if coalesce((select seconds_left from interp_wallet where account_id = me), 0) < fee then return jsonb_build_object('ok', false, 'error', 'no_balance', 'need_min', round(fee / 60.0)); end if;
  if (select count(*) from weve_line_requests where owner = me and created_at > now() - interval '1 day') >= 3 then return jsonb_build_object('ok', false, 'error', 'day_limit'); end if;
  insert into weve_line_requests(owner, note, app) values (me, nullif(left(coalesce(p_note, ''), 200), ''), left(coalesce(p_app, ''), 10)) returning * into r;
  return jsonb_build_object('ok', true, 'id', r.id);
end $$;
revoke all on function public.weve_line_request(text, text) from public, anon;
grant execute on function public.weve_line_request(text, text) to authenticated;

-- 손님: 내 신청 상태
create or replace function public.weve_line_my() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'fee_min', round(_weve_conf_int('line_fee_sec', 540) / 60.0),
    'req', (select jsonb_build_object('id', id, 'status', status, 'at', created_at, 'line', line_number, 'admin_note', admin_note)
              from weve_line_requests where owner = auth.uid() order by created_at desc limit 1))
$$;
revoke all on function public.weve_line_my() from public, anon;
grant execute on function public.weve_line_my() to authenticated;

-- 손님: 기다리는 신청 취소
create or replace function public.weve_line_cancel() returns jsonb
language sql volatile security definer set search_path = public as $$
  with u as (update weve_line_requests set status = 'cancel', done_at = now() where owner = auth.uid() and status = 'wait' returning 1)
  select jsonb_build_object('ok', true, 'n', (select count(*) from u))
$$;
revoke all on function public.weve_line_cancel() from public, anon;
grant execute on function public.weve_line_cancel() to authenticated;

-- 관리자: 목록 (닉네임 · 남은 AI 분 · 지금 번호)
create or replace function public.admin_weve_line_list(p_all boolean default false) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(x order by (x->>'status') = 'wait' desc, (x->>'at') desc) from (
    select jsonb_build_object('id', r.id, 'status', r.status, 'at', r.created_at, 'done_at', r.done_at, 'note', r.note, 'app', r.app,
             'line', r.line_number, 'admin_note', r.admin_note,
             'who', split_part(coalesce(u.email, ''), '@', 1),
             'ai_min', round(coalesce((_interp_left(r.owner)->>'total')::int, 0) / 60.0, 1),
             'has_line', (select number from weve_lines where owner = r.owner and active and released_at is null limit 1)) x
      from weve_line_requests r join auth.users u on u.id = r.owner
     where p_all or r.status = 'wait' or r.created_at > now() - interval '30 days'
     limit 300) t), '[]'::jsonb);
end $$;
revoke all on function public.admin_weve_line_list(boolean) from public, anon;
grant execute on function public.admin_weve_line_list(boolean) to authenticated;

-- 관리자: 번호 연결 (한국AI통신에서 받은 070 · 받는 곳을 「위브 오픈AI」로 설정한 뒤)
create or replace function public.admin_weve_line_assign(p_id bigint, p_number text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r weve_line_requests; n text := regexp_replace(coalesce(p_number, ''), '\D', '', 'g'); fee_min int := round(_weve_conf_int('line_fee_sec', 540) / 60.0);
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  if n !~ '^070\d{8}$' then return jsonb_build_object('ok', false, 'error', 'bad_number'); end if;
  select * into r from weve_line_requests where id = p_id for update;
  if r.id is null or r.status <> 'wait' then return jsonb_build_object('ok', false, 'error', 'not_wait'); end if;
  if n = coalesce((select v from weve_conf where k = 'shared_line'), '') then return jsonb_build_object('ok', false, 'error', 'shared_line'); end if;
  if exists (select 1 from weve_lines where number = n and released_at is null and owner <> r.owner) then return jsonb_build_object('ok', false, 'error', 'taken'); end if;
  insert into weve_lines(number, owner, memo, active) values (n, r.owner, '신청 #' || r.id, true)
    on conflict (number) do update set owner = excluded.owner, memo = excluded.memo, active = true, released_at = null, suspended_at = null, warned_at = null, paid_until = null;
  if not _weve_line_charge(n) then
    delete from weve_lines where number = n and memo = '신청 #' || r.id;
    return jsonb_build_object('ok', false, 'error', 'no_balance');
  end if;
  update weve_line_requests set status = 'done', line_number = n, done_at = now() where id = r.id;
  perform _weve_push_owner(r.owner, null, '📞 내 위브 전용 번호가 열렸어요',
    regexp_replace(n, '^(070)(\d{4})(\d{4})$', '\1-\2-\3') || ' — 이 번호로 걸려 오는 전화와, 내 휴대폰에서 이 번호로 착신전환한 전화를 위브가 받아요. 첫 달 사용료로 AI 시간 ' || fee_min || '분이 빠졌어요.');
  return jsonb_build_object('ok', true, 'number', n);
end $$;
revoke all on function public.admin_weve_line_assign(bigint, text) from public, anon;
grant execute on function public.admin_weve_line_assign(bigint, text) to authenticated;

-- 관리자: 이번엔 어려움(사유와 함께)
create or replace function public.admin_weve_line_no(p_id bigint, p_note text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r weve_line_requests;
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  update weve_line_requests set status = 'no', admin_note = left(coalesce(p_note, ''), 200), done_at = now() where id = p_id and status = 'wait' returning * into r;
  if r.id is null then return jsonb_build_object('ok', false, 'error', 'not_wait'); end if;
  perform _weve_push_owner(r.owner, null, '📞 위브 전용 번호 신청', coalesce(nullif(r.admin_note, ''), '이번에는 번호를 드리기 어려워요. 문의 weapps.kr@gmail.com'));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_weve_line_no(bigint, text) from public, anon;
grant execute on function public.admin_weve_line_no(bigint, text) to authenticated;

select 'weve line req ok' as result, (select count(*) from public.weve_line_requests where status = 'wait') as waiting;
