-- =====================================================================
-- 26 · 와파 웹에서 사기 · 선물 · 대신 붙여 주기 (2026-12-24) — 부름 서버(azredlrnvsssfjytaotb)에서 한 번 Run
--
--   지금까지 와파 요금제 · 보충권은 앱(구글 · 애플)에서만 샀습니다. 이제 웹(wafa.kr)에서도 카드로 삽니다.
--     · 요금제 기간권 1 · 3 · 6 · 12개월 (자동 결제 없음 — 웹에서 산 기간은 wafa_subs 에 store='web' 으로)
--     · 보충권 1장 1,100원 (앱과 같은 11칸 · wafa_addon_paid)
--   받는 곳: 「내 계정에」 · 「@아이디로 선물」 · 「선물 번호 · 링크」 · 🛠 「위브에 맡기기」(운영자가 대신 붙임)
--
--   ⚠ 앱에서 자동 갱신 구독 중인 분에게 기간권이 가면, 지금 구독이 끝난 뒤 이어서 쓰도록 「받아 둔 개월」로 보관했다가
--     구독이 끝난 뒤 와파를 열 때(wafa_me) 저절로 시작합니다.
--
--   ① wafa_web_bank          받아 둔 개월(앱 구독 중일 때)
--   ② _wafa_web_grant        기간권 · 보충권을 한 사람에게 넣기 (서버 전용)
--   ③ wafa_me                ①을 차례로 시작하는 한 줄만 더함 (03 의 나머지는 그대로)
--   ④ wafa_web_orders · wafa_gifts · 주문 준비 / 결제 뒤 / 결과 보기 / 선물 보기 · 받기
--   ⑤ admin_wafa_gift_requests · admin_wafa_gift_install   운영자: 맡긴 선물 · 대신 붙이기
--   다시 돌려도 안전합니다. 맨 아래 'wafa web gift ok' 가 나오면 끝.
-- =====================================================================
create extension if not exists pgcrypto;

-- 웹 상품표 (앱 스토어 값과 같게) -----------------------------------------
create or replace function public._wafa_web_item(p_sku text)
returns jsonb language sql immutable as $$
  select case p_sku
    when 'wafa_web_1m'  then '{"kind":"pass","months":1,"price":1500,"name":"와파 요금제 1개월"}'::jsonb
    when 'wafa_web_3m'  then '{"kind":"pass","months":3,"price":3300,"name":"와파 요금제 3개월"}'::jsonb
    when 'wafa_web_6m'  then '{"kind":"pass","months":6,"price":5500,"name":"와파 요금제 6개월"}'::jsonb
    when 'wafa_web_12m' then '{"kind":"pass","months":12,"price":9900,"name":"와파 요금제 12개월"}'::jsonb
    when 'wafa_addon'   then '{"kind":"addon","months":0,"price":1100,"name":"와파 보충권"}'::jsonb
    else null end
$$;

-- ① 받아 둔 개월 ---------------------------------------------------------
create table if not exists public.wafa_web_bank (
  id        bigserial primary key,
  user_id   uuid not null,
  months    int  not null check (months > 0),
  ref       text not null unique,
  created_at timestamptz not null default now(),
  used_at   timestamptz
);
create index if not exists wafa_web_bank_user on public.wafa_web_bank(user_id) where used_at is null;
alter table public.wafa_web_bank enable row level security;
revoke all on public.wafa_web_bank from anon, authenticated;
grant all on public.wafa_web_bank to service_role;
grant usage, select on sequence public.wafa_web_bank_id_seq to service_role;

-- 앱 자동 갱신 구독이 살아 있나
create or replace function public._wafa_store_live(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from wafa_subs where user_id = p_user and coalesce(store, '') <> 'web'
                  and status in ('active', 'grace', 'canceled') and expires_at > now())
$$;

-- 웹 기간 늘리기 (store='web' · 자동 결제 없음)
create or replace function public._wafa_web_extend(p_user uuid, p_months int)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare s wafa_subs; v_from timestamptz; v_until timestamptz;
begin
  select * into s from wafa_subs where user_id = p_user for update;
  v_from := case when s.user_id is not null and s.store = 'web' and s.expires_at > now() then s.expires_at else now() end;
  v_until := v_from + make_interval(months => p_months);
  insert into wafa_subs(user_id, product, status, auto_renew, expires_at, store, original_tx, updated_at)
  values (p_user, case when p_months >= 12 then 'wafa_12m' when p_months >= 6 then 'wafa_6m' when p_months >= 3 then 'wafa_3m' else 'wafa_1m' end,   -- 표의 이름 칸(01)
          'canceled', false, v_until, 'web', null, now())
  on conflict (user_id) do update set product = excluded.product, status = 'canceled', auto_renew = false,
     expires_at = excluded.expires_at, store = 'web', updated_at = now();
  insert into wafa_accounts(user_id) values (p_user) on conflict do nothing;
  return v_until;
end $$;

-- ② 한 사람에게 넣기 -----------------------------------------------------
--   p_ref: 같은 주문 · 선물은 한 번만 (wafa_pay_log · wafa_web_bank 의 고유 열쇠)
create or replace function public._wafa_web_grant(p_user uuid, p_sku text, p_qty int, p_ref text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare it jsonb := _wafa_web_item(p_sku); v_m int; v_until timestamptz;
begin
  if it is null or p_user is null then return jsonb_build_object('ok', false, 'error', 'bad_args'); end if;
  if it->>'kind' = 'addon' then
    return wafa_addon_paid(p_user, p_ref, greatest(1, least(coalesce(p_qty, 1), 10))) || jsonb_build_object('kind', 'addon', 'sheets', p_qty);
  end if;
  v_m := (it->>'months')::int * greatest(1, least(coalesce(p_qty, 1), 4));
  if exists (select 1 from wafa_pay_log where tx = p_ref) or exists (select 1 from wafa_web_bank where ref = p_ref) then
    return jsonb_build_object('ok', true, 'dup', true, 'kind', 'pass'); end if;
  insert into wafa_pay_log(tx, user_id, sku, amount, store) values (p_ref, p_user, p_sku, (it->>'price')::int * greatest(1, coalesce(p_qty, 1)), 'web');
  if _wafa_store_live(p_user) then   -- 앱 구독 중 → 끝난 뒤 이어서
    insert into wafa_web_bank(user_id, months, ref) values (p_user, v_m, p_ref);
    return jsonb_build_object('ok', true, 'kind', 'pass', 'months', v_m, 'banked', true);
  end if;
  v_until := _wafa_web_extend(p_user, v_m);
  return jsonb_build_object('ok', true, 'kind', 'pass', 'months', v_m, 'until', v_until);
end $$;

-- ③ 와파를 열 때: 앱 구독이 끝났으면 받아 둔 개월을 시작 (03 의 wafa_me + 맨 앞 몇 줄) ---------
create or replace function public.wafa_me()
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); a record; s record; b wafa_web_bank;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if not _wafa_store_live(me) then   -- 26: 받아 둔 개월(선물 · 웹 기간권) 차례로 시작
    for b in select * from wafa_web_bank where user_id = me and used_at is null order by id for update skip locked loop
      perform _wafa_web_extend(me, b.months);
      update wafa_web_bank set used_at = now() where id = b.id;
    end loop;
  end if;
  update wafa_accounts set last_seen = now() where user_id = me;            -- 2년 안 열면 일반 번호 회수 규칙용
  select * into a from wafa_accounts where user_id = me;
  select * into s from wafa_subs where user_id = me;
  return jsonb_build_object('ok', true,
    'setup', coalesce(a.setup_done, false),
    'prefs', case when a.user_id is null then null else jsonb_build_object('main', a.main_line, 'lang', a.lang,
              'quiet', a.quiet_unknown, 'open', a.open_on, 'private', a.private_on) end,
    'sub', case when s.user_id is null then null else jsonb_build_object('product', s.product, 'status', s.status,
              'auto', s.auto_renew, 'until', s.expires_at, 'store', s.store) end,
    'quota', wafa_quota(me),
    'numbers', coalesce((select jsonb_agg(jsonb_build_object('number', number, 'shown', wafa_shown(number), 'kind', kind,
                 'grade', grade, 'main', is_main) order by is_main desc, acquired_at) from wafa_numbers where owner = me), '[]'::jsonb),
    'credits', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind) order by created_at)
                 from wafa_number_credits where owner = me and used_at is null), '[]'::jsonb),
    'free_used', exists (select 1 from wafa_numbers where owner = me and kind = 'free'),
    'units', coalesce((select units from wafa_addon_wallet where user_id = me), 0),
    'banked_months', coalesce((select sum(months) from wafa_web_bank where user_id = me and used_at is null), 0),
    'holds', coalesce((select jsonb_agg(jsonb_build_object('number', number, 'shown', wafa_shown(number), 'code', code,
                 'kind', kind, 'until', expires_at) order by expires_at) from wafa_holds where holder = me and expires_at > now()), '[]'::jsonb));
end $$;
grant execute on function public.wafa_me() to authenticated;

-- ④ 웹 주문 · 선물 -------------------------------------------------------
create table if not exists public.wafa_web_orders (
  oid          text primary key,                    -- 이니시스 주문번호 (WAFW_…)
  view_key     text not null,
  buyer        uuid,
  email        text,
  sku          text not null,
  qty          int  not null,
  to_user      uuid,                                -- 받는 분(나 · @아이디) — 비우면 선물 번호
  message      text,
  sender_name  text,
  req_memo     text,                                -- 🛠 위브에 맡기기
  amount_krw   int  not null,
  status       text not null default 'pending' check (status in ('pending', 'completed', 'failed')),
  result       jsonb,
  gift_code    text,
  created_at   timestamptz not null default now(),
  completed_at timestamptz,
  req_done_at  timestamptz
);
alter table public.wafa_web_orders enable row level security;
revoke all on public.wafa_web_orders from anon, authenticated;
grant all on public.wafa_web_orders to service_role;

create table if not exists public.wafa_gifts (
  code         text primary key,                    -- 12자 · 보일 때 4-4-4 (헷갈리는 0 O 1 I L 없음)
  oid          text not null unique,
  sku          text not null,
  qty          int  not null,
  sender_name  text,
  message      text,
  status       text not null default 'paid' check (status in ('paid', 'redeemed', 'canceled')),
  redeemed_by  uuid,
  redeemed_at  timestamptz,
  installed_by text,                                -- 'self' · 'staff'
  created_at   timestamptz not null default now()
);
alter table public.wafa_gifts enable row level security;
revoke all on public.wafa_gifts from anon, authenticated;
grant all on public.wafa_gifts to service_role;

create or replace function public._wafa_code(n int) returns text language plpgsql volatile as $$
declare a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; c text := ''; i int;
begin for i in 1..n loop c := c || substr(a, 1 + floor(random() * length(a))::int, 1); end loop; return c; end $$;

-- 결제 준비 (함수 wafa-web-pay 전용)
create or replace function public.wafa_web_order_new(p_buyer uuid, p_email text, p_sku text, p_qty int,
                                                     p_to text, p_message text, p_sender text, p_memo text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare it jsonb := _wafa_web_item(p_sku); v_to uuid; v_oid text; v_key text; v_amount int; v_max int;
begin
  if it is null then return jsonb_build_object('ok', false, 'error', 'bad_sku'); end if;
  v_max := case when it->>'kind' = 'addon' then 10 else 1 end;
  if coalesce(p_qty, 0) < 1 or p_qty > v_max then return jsonb_build_object('ok', false, 'error', 'bad_qty'); end if;
  if p_buyer is null and coalesce(p_email, '') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok', false, 'error', 'bad_email'); end if;
  v_amount := (it->>'price')::int * p_qty;
  if p_buyer is null and v_amount > 100000 then return jsonb_build_object('ok', false, 'error', 'guest_limit'); end if;
  if coalesce(trim(p_to), '') <> '' then
    v_to := _ppo_find_user(p_to);   -- 부름 · 와파 아이디(같은 계정) — 폰플러스원 02 의 함수
    if v_to is null then return jsonb_build_object('ok', false, 'error', 'no_user'); end if;
  end if;
  v_oid := 'WAFW_' || to_char(now(), 'YYMMDDHH24MISS') || '_' || _wafa_code(6);
  v_key := _wafa_code(16);
  insert into wafa_web_orders(oid, view_key, buyer, email, sku, qty, to_user, message, sender_name, req_memo, amount_krw)
  values (v_oid, v_key, p_buyer, nullif(lower(trim(coalesce(p_email, ''))), ''), p_sku, p_qty, v_to,
          left(nullif(trim(coalesce(p_message, '')), ''), 200), left(nullif(trim(coalesce(p_sender, '')), ''), 30),
          left(nullif(trim(coalesce(p_memo, '')), ''), 300), v_amount);
  return jsonb_build_object('ok', true, 'oid', v_oid, 'key', v_key, 'amount', v_amount,
                            'goodname', (it->>'name') || case when p_qty > 1 then ' × ' || p_qty else '' end);
end $$;

-- 결제 승인 뒤 (함수 전용 · 두 번 와도 한 번만)
create or replace function public.wafa_web_order_paid(p_oid text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare w wafa_web_orders; r jsonb; v_code text;
begin
  select * into w from wafa_web_orders where oid = p_oid for update;
  if w.oid is null then return jsonb_build_object('ok', false, 'error', 'no_order'); end if;
  if w.status = 'completed' then return coalesce(w.result, '{}'::jsonb) || jsonb_build_object('already', true); end if;
  if w.to_user is not null then
    r := _wafa_web_grant(w.to_user, w.sku, w.qty, 'web:' || w.oid);
    if not coalesce((r->>'ok')::boolean, false) then
      update wafa_web_orders set status = 'failed', result = r where oid = p_oid; return r; end if;
    r := r || jsonb_build_object('applied', true);
  else
    loop v_code := _wafa_code(12); exit when not exists (select 1 from wafa_gifts where code = v_code); end loop;
    insert into wafa_gifts(code, oid, sku, qty, sender_name, message) values (v_code, w.oid, w.sku, w.qty, w.sender_name, w.message);
    r := jsonb_build_object('ok', true, 'gift', true, 'code', v_code);
  end if;
  update wafa_web_orders set status = 'completed', result = r, gift_code = v_code, completed_at = now() where oid = p_oid;
  return r;
end $$;

-- 결제 뒤 화면 (주문 키가 있어야)
create or replace function public.wafa_web_order_result(p_oid text, p_key text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('ok', true, 'status', w.status, 'sku', w.sku, 'qty', w.qty, 'sender', w.sender_name,
                                             'asked', w.req_memo is not null, 'code', w.gift_code, 'applied', coalesce((w.result->>'applied')::boolean, false),
                                             'banked', coalesce((w.result->>'banked')::boolean, false), 'until', w.result->>'until', 'error', w.result->>'error')
                     from wafa_web_orders w where w.oid = p_oid and w.view_key = p_key),
                  jsonb_build_object('ok', false, 'error', 'no_order'));
$$;

-- 선물 보기 (누구나 · 산 분은 보이지 않음)
create or replace function public.wafa_gift_peek(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('ok', true, 'sku', g.sku, 'qty', g.qty, 'sender', g.sender_name, 'message', g.message,
                                             'status', g.status, 'got', coalesce(g.redeemed_by = auth.uid(), false))
                     from wafa_gifts g where g.code = upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g'))),
                  jsonb_build_object('ok', false, 'error', 'no_gift'));
$$;

-- 선물 받기 (로그인한 받는 분 · 웹 화면에서)
create or replace function public._wafa_gift_take(p_code text, p_user uuid, p_by text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g wafa_gifts; r jsonb;
begin
  if p_user is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select * into g from wafa_gifts where code = upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')) for update;
  if g.code is null then return jsonb_build_object('ok', false, 'error', 'no_gift'); end if;
  if g.status = 'redeemed' then return jsonb_build_object('ok', false, 'error', 'used', 'got', g.redeemed_by = p_user); end if;
  if g.status <> 'paid' then return jsonb_build_object('ok', false, 'error', 'canceled'); end if;
  r := _wafa_web_grant(p_user, g.sku, g.qty, 'gift:' || g.code);
  if not coalesce((r->>'ok')::boolean, false) then return r; end if;
  update wafa_gifts set status = 'redeemed', redeemed_by = p_user, redeemed_at = now(), installed_by = p_by where code = g.code;
  if p_by = 'staff' then update wafa_web_orders set req_done_at = now() where oid = g.oid; end if;
  return r || jsonb_build_object('gift', true, 'sku', g.sku);
end $$;
create or replace function public.wafa_gift_redeem(p_code text)
returns jsonb language sql security definer set search_path = public as $$ select _wafa_gift_take(p_code, auth.uid(), 'self') $$;

-- ⑤ 운영자 --------------------------------------------------------------
create or replace function public.admin_wafa_gift_requests()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('oid', w.oid, 'sku', w.sku, 'qty', w.qty, 'sender', w.sender_name, 'memo', w.req_memo,
           'email', w.email, 'created_at', w.created_at, 'status', w.status, 'code', w.gift_code, 'g_status', g.status, 'done_at', w.req_done_at)
           order by w.created_at desc)
    from wafa_web_orders w left join wafa_gifts g on g.code = w.gift_code
   where w.req_memo is not null and w.created_at > now() - interval '90 days'), '[]'::jsonb);
end $$;
create or replace function public.admin_wafa_gift_install(p_code text, p_login text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  v := _ppo_find_user(p_login);
  if v is null then return jsonb_build_object('ok', false, 'error', 'no_user'); end if;
  return _wafa_gift_take(p_code, v, 'staff');
end $$;

-- 권한 -----------------------------------------------------------------
revoke all on function public._wafa_web_grant(uuid, text, int, text), public._wafa_web_extend(uuid, int), public._wafa_store_live(uuid),
  public._wafa_gift_take(text, uuid, text), public._wafa_code(int),
  public.wafa_web_order_new(uuid, text, text, int, text, text, text, text), public.wafa_web_order_paid(text) from public, anon, authenticated;
grant execute on function public.wafa_web_order_new(uuid, text, text, int, text, text, text, text), public.wafa_web_order_paid(text) to service_role;
revoke all on function public.wafa_web_order_result(text, text), public.wafa_gift_peek(text) from public;
grant execute on function public.wafa_web_order_result(text, text), public.wafa_gift_peek(text) to anon, authenticated;
revoke all on function public.wafa_gift_redeem(text), public.admin_wafa_gift_requests(), public.admin_wafa_gift_install(text, text) from public, anon;
grant execute on function public.wafa_gift_redeem(text), public.admin_wafa_gift_requests(), public.admin_wafa_gift_install(text, text) to authenticated;

select 'wafa web gift ok' as result, (select count(*) from public.wafa_web_orders) as web_orders;
