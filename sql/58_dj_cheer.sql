-- 58 ⭐ DJ 위브 응원 별 → 개설자 적립금 (회사 결정 2027-01-01)
--   · 음악다방(cafe) · 신청곡 방송(onair) 방에서만. 청취자는 로그인 후 가진 응원 별(dj_wallet.stars, 라디오와 같은 지갑)로 응원.
--   · 별 1개 = 적립금 55원. 결제 수단과 관계없이 같음.
--   · 적립금은 현금 인출 · 양도 · 환불 불가. 오직 DJ 이용권 · AI 보충권으로만 바꿈(개설자가 골라서).
--   · 유효기간: 마지막 적립일부터 2년. 지나면 0원으로(매일 정리).
--   · 별은 「노래 값」이 아니라 DJ 응원: 보내도 듣기 · 신청은 똑같음. 채팅에 「⭐ 응원」 한 줄이 남음.

create table if not exists public.dj_credit (
  owner uuid primary key references auth.users(id) on delete cascade,
  bal int not null default 0 check (bal >= 0), last_at timestamptz, exp_at timestamptz, seen_id bigint not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.dj_credit_log (
  id bigserial primary key, owner uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('star', 'use', 'expire')), amount int not null,      -- star: +, use/expire: −
  room text, stars int, from_user uuid, nick text, message text, sku text, at timestamptz not null default now()
);
create index if not exists dj_credit_log_owner on public.dj_credit_log(owner, id desc);
alter table public.dj_credit enable row level security;
alter table public.dj_credit_log enable row level security;
grant select, insert, update, delete on public.dj_credit, public.dj_credit_log to service_role;
grant usage, select on sequence public.dj_credit_log_id_seq to service_role;

-- ⭐ 청취자 → 방장 응원
create or replace function public.dj_star_send(p_code text, p_guest text, p_stars int, p_nick text, p_message text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); r dj_rooms; w dj_wallet; need int := p_stars; b record; take int;
        v_nick text := coalesce(nullif(left(btrim(coalesce(p_nick, '')), 20), ''), '청취자'); v_msg text := nullif(left(btrim(coalesce(p_message, '')), 60), ''); won int;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if coalesce(p_stars, 0) not between 1 and 10000 then return jsonb_build_object('ok', false, 'error', 'bad'); end if;
  if _radio_money_link(v_msg) then return jsonb_build_object('ok', false, 'error', 'money_link'); end if;
  select * into r from dj_rooms where code = p_code;
  if r.code is null or r.mode not in ('cafe', 'onair') or r.owner is null then return jsonb_build_object('ok', false, 'error', 'no_room'); end if;
  if r.owner = me then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  if not _dj_can(r, p_guest) then return jsonb_build_object('ok', false, 'error', 'no_access'); end if;
  select * into w from dj_wallet where user_id = me for update;
  if coalesce(w.stars, 0) < p_stars then return jsonb_build_object('ok', false, 'error', 'no_stars', 'stars', coalesce(w.stars, 0)); end if;
  for b in select id, left_n from radio_star_buys where user_id = me and left_n > 0 and not refunded order by at, id loop   -- 먼저 산 별부터
    exit when need <= 0;
    take := least(b.left_n, need); update radio_star_buys set left_n = left_n - take where id = b.id; need := need - take;
  end loop;
  update dj_wallet set stars = stars - p_stars, updated_at = now() where user_id = me;
  won := p_stars * 55;
  insert into dj_credit(owner, bal, last_at, exp_at) values (r.owner, won, now(), now() + interval '2 years')
  on conflict (owner) do update set bal = dj_credit.bal + won, last_at = now(), exp_at = now() + interval '2 years', updated_at = now();
  insert into dj_credit_log(owner, kind, amount, room, stars, from_user, nick, message) values (r.owner, 'star', won, p_code, p_stars, me, v_nick, v_msg);
  insert into dj_memos(room, guest, nick, text) values (p_code, p_guest, v_nick, '⭐ 별 ' || p_stars || '개로 DJ를 응원했어요' || coalesce(' · ' || v_msg, ''));
  update dj_rooms set active_at = now() where code = p_code;
  return jsonb_build_object('ok', true, 'stars', w.stars - p_stars);
end $$;

-- 💰 내 적립금 (방장)
create or replace function public.dj_credit_me() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); c dj_credit;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  select * into c from dj_credit where owner = me;
  return jsonb_build_object('ok', true, 'bal', coalesce(c.bal, 0), 'exp_at', c.exp_at, 'seen_id', coalesce(c.seen_id, 0),
    'new', (select coalesce(jsonb_agg(jsonb_build_object('id', z.id, 'amount', z.amount, 'stars', z.stars, 'nick', z.nick, 'message', z.message) order by z.id), '[]')
            from (select * from dj_credit_log where owner = me and kind = 'star' and id > coalesce(c.seen_id, 0) order by id limit 20) z),
    'log', (select coalesce(jsonb_agg(jsonb_build_object('id', z.id, 'kind', z.kind, 'amount', z.amount, 'stars', z.stars, 'nick', z.nick, 'sku', z.sku, 'at', z.at) order by z.id desc), '[]')
            from (select * from dj_credit_log where owner = me order by id desc limit 50) z));
end $$;

create or replace function public.dj_credit_seen(p_id bigint) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then return jsonb_build_object('ok', false); end if;
  update dj_credit set seen_id = greatest(seen_id, coalesce(p_id, 0)) where owner = me;
  return jsonb_build_object('ok', true);
end $$;

-- 🔁 적립금 → DJ 이용권 · AI 보충권 (개설자가 골라서)
create or replace function public.dj_credit_use(p_sku text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c dj_credit; it jsonb; price int; lid bigint; g jsonb;
begin
  if me is null then return jsonb_build_object('ok', false, 'error', 'login'); end if;
  if p_sku not in ('dj_pass_250', 'dj_pass_600', 'dj_pass_1000', 'dj_pass_2000', 'dj_ai_300', 'dj_ai_500', 'dj_ai_1000') then return jsonb_build_object('ok', false, 'error', 'bad'); end if;
  it := _dj_item(p_sku); price := (it->>'price')::int;
  select * into c from dj_credit where owner = me for update;
  if c.owner is null or c.bal < price then return jsonb_build_object('ok', false, 'error', 'short', 'bal', coalesce(c.bal, 0), 'price', price); end if;
  update dj_credit set bal = bal - price, updated_at = now() where owner = me;
  insert into dj_credit_log(owner, kind, amount, sku) values (me, 'use', -price, p_sku) returning id into lid;
  g := _dj_grant(me, p_sku, 'credit:' || lid, 'credit');
  if not coalesce((g->>'ok')::boolean, false) then raise exception 'grant failed: %', g; end if;
  return jsonb_build_object('ok', true, 'bal', c.bal - price, 'sku', p_sku, 'name', it->>'name');
end $$;

-- ⏳ 유효기간 지난 적립금 정리 (매일)
create or replace function public.dj_credit_expire() returns int language plpgsql volatile security definer set search_path = public as $$
declare n int := 0; c record;
begin
  for c in select * from dj_credit where bal > 0 and exp_at < now() for update loop
    insert into dj_credit_log(owner, kind, amount) values (c.owner, 'expire', -c.bal);
    update dj_credit set bal = 0, updated_at = now() where owner = c.owner; n := n + 1;
  end loop;
  return n;
end $$;

do $$ begin
  execute 'revoke all on function public.dj_star_send(text,text,int,text,text) from public, anon'; execute 'grant execute on function public.dj_star_send(text,text,int,text,text) to authenticated';
  execute 'revoke all on function public.dj_credit_me() from public, anon'; execute 'grant execute on function public.dj_credit_me() to authenticated';
  execute 'revoke all on function public.dj_credit_seen(bigint) from public, anon'; execute 'grant execute on function public.dj_credit_seen(bigint) to authenticated';
  execute 'revoke all on function public.dj_credit_use(text) from public, anon'; execute 'grant execute on function public.dj_credit_use(text) to authenticated';
  execute 'revoke all on function public.dj_credit_expire() from public, anon, authenticated';
  begin perform cron.schedule('dj-credit-expire', '20 15 * * *', 'select public.dj_credit_expire()'); exception when others then null; end;
end $$;

select 'dj cheer ok' as result;
