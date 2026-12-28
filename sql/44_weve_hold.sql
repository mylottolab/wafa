-- 🎧 44 · 고객센터 대기 대신하기 (2026-12-28) — 부름 서버
--   위브가 고객센터(1588 등)에 걸어 → 정해 준 번호를 차례로 누르고 → 기다리다가 → 사람 상담원이 받으면 내 휴대폰으로 넘겨 줌
--   기다리는 동안은 AI 시간 반값 · 최대 weve_conf.hold_max_min 분(기본 20) · 연결 뒤 상담은 본인이 직접
--   대신 걸기 · 여러 곳 · 반복 전화도 이제 대표번호(15xx·16xx·18xx) · 080 으로 걸 수 있음. 다시 돌려도 안전.
insert into public.weve_conf(k, v) values ('hold_max_min', '20') on conflict (k) do nothing;
alter table public.weve_sched add column if not exists hold_digits text;     -- 누를 번호 순서 (예: 1,3,0)
alter table public.weve_sched add column if not exists hold_to text;         -- 상담원이 받으면 넘겨 줄 내 휴대폰
alter table public.weve_sched add column if not exists hold_state text;      -- waiting · human · transferred · gave_up

create or replace function public._weve_tel_make(p_me uuid, p_to text, p_name text, p_topic text, p_allow text default null, p_lang text default 'ko',
                                                p_myname text default null, p_req text default null, p_at timestamptz default null, p_grp uuid default null, p_rep bigint default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := p_me; ln text; num text := _weve_digits(p_to); t text := btrim(coalesce(p_topic, ''));
        at timestamptz := coalesce(p_at, now()); v_id uuid; left_s int;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if not _weve_tel_open(me) then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  ln := _weve_out_line(me);
  if ln is null then return jsonb_build_object('ok', false, 'error', 'no_line'); end if;
  -- 휴대폰 · 지역번호 · 070 · 대표번호(15xx·16xx·18xx) · 080 만 (긴급 112 · 119 · 특수 · 유료 번호는 안 됨)
  if num !~ '^(01[016789][0-9]{7,8}|0(2|3[1-3]|4[1-4]|5[1-5]|6[1-4])[0-9]{7,8}|070[0-9]{8}|1[568][0-9]{6}|080[0-9]{7})$' then
    return jsonb_build_object('ok', false, 'error', 'bad_number'); end if;
  if num = ln then return jsonb_build_object('ok', false, 'error', 'bad_number'); end if;
  if length(t) < 4 then return jsonb_build_object('ok', false, 'error', 'empty'); end if;
  if position('○' in t) > 0 then return jsonb_build_object('ok', false, 'error', 'fill'); end if;
  if length(t) > 600 then t := left(t, 600); end if;
  if at < now() - interval '1 minute' then return jsonb_build_object('ok', false, 'error', 'past'); end if;
  if at > now() + interval '7 days' then return jsonb_build_object('ok', false, 'error', 'too_far'); end if;
  if (select count(*) from weve_sched where owner = me and kind = 'tel_call' and status <> 'cancel'
        and created_at > date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'day_limit'); end if;
  if (select count(*) from weve_sched where owner = me and kind = 'tel_call' and status <> 'cancel' and to_number = num
        and created_at > now() - interval '24 hours') >= 2 then
    return jsonb_build_object('ok', false, 'error', 'same_limit'); end if;
  if (select count(*) from weve_sched where owner = me and kind = 'tel_call' and status = 'wait') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
  left_s := coalesce((_interp_left(me) ->> 'total')::int, 0);
  if left_s < 60 then return jsonb_build_object('ok', false, 'error', 'no_balance'); end if;
  -- 위브가 부를 내 이름 · 070 안내 동의(승인 카드에서 체크)
  insert into sec_settings(account_id, my_name, tel_notice_at) values (me, nullif(left(btrim(coalesce(p_myname, '')), 30), ''), now())
    on conflict (account_id) do update set my_name = coalesce(nullif(left(btrim(coalesce(p_myname, '')), 30), ''), sec_settings.my_name),
                                           tel_notice_at = coalesce(sec_settings.tel_notice_at, now());
  insert into weve_sched(owner, link_id, kind, run_at, topic, to_number, to_name, line_number, tok, status, ulang, allow_info, req_text, approved_at, grp, rep_id)
  values (me, null, 'tel_call', at, t, num, nullif(left(btrim(coalesce(p_name, '')), 30), ''), ln,
          replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'wait',
          left(coalesce(nullif(p_lang, ''), 'ko'), 10), nullif(left(btrim(coalesce(p_allow, '')), 400), ''), nullif(left(btrim(coalesce(p_req, '')), 600), ''), now(), p_grp, p_rep)
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id, 'shared', not exists (select 1 from weve_lines where owner = me and active), 'now', at <= now() + interval '30 seconds');
end $$;
revoke all on function public._weve_tel_make(uuid, text, text, text, text, text, text, text, timestamptz, uuid, bigint) from public, anon, authenticated;

create or replace function public.weve_hold_add(p_to text, p_name text, p_digits text, p_my_phone text, p_note text default null, p_myname text default null)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); d text := regexp_replace(coalesce(p_digits, ''), '[^0-9*#]', '', 'g'); mp text := _weve_digits(p_my_phone); r jsonb;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if mp !~ '^01[016789][0-9]{7,8}$' then return jsonb_build_object('ok', false, 'error', 'bad_my_phone'); end if;
  if length(d) > 12 then return jsonb_build_object('ok', false, 'error', 'bad_digits'); end if;
  if coalesce((_interp_left(me) ->> 'total')::int, 0) < 120 then return jsonb_build_object('ok', false, 'error', 'no_balance'); end if;
  r := _weve_tel_make(me, p_to, p_name,
         '[고객센터 대기] ' || coalesce(nullif(btrim(p_name), ''), '고객센터') || ' 상담원 연결 기다리기' || coalesce(' · ' || nullif(btrim(left(coalesce(p_note, ''), 200)), ''), ''),
         null, 'ko', p_myname, '[대기] ' || coalesce(p_note, ''), null, null, null);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  update weve_sched set hold_digits = nullif(d, ''), hold_to = mp, hold_state = 'waiting' where id = (r->>'id')::uuid;
  return r || jsonb_build_object('hold_max_min', _weve_conf_int('hold_max_min', 20));
end $$;
revoke all on function public.weve_hold_add(text, text, text, text, text, text) from public, anon;
grant execute on function public.weve_hold_add(text, text, text, text, text, text) to authenticated;

-- 기다리는 동안 반값: 지난 차감 뒤 흐른 시간의 절반만 빼도록 기준 시각을 당겨 줌 (그다음 _interp_charge)
create or replace function public._interp_hold_half(p_session uuid) returns void
language sql volatile security definer set search_path = public as $$
  update interp_sessions set last_beat = last_beat + (now() - last_beat) / 2 where id = p_session and ended_at is null
$$;
revoke all on function public._interp_hold_half(uuid) from public, anon, authenticated;

select 'weve hold ok' as result, (select v from public.weve_conf where k = 'hold_max_min') as hold_max_min;
