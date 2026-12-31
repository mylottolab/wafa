-- 59 💰 앱별 매출 센터에 DJ 위브 · 위브 라디오 넣기 + 📊 DJ · 라디오 현황 (관리자만) · 2027-01-01
-- 앱별 매출 센터(weave_sales): 서버에 있는 함수는 그대로 두고, 와파 줄 다음에 DJ · 라디오 줄만 끼워 넣음
do $p$
declare d text; i int; j int; rest text;
  ins text := E'\n    union all\n    -- 🎵 DJ 위브 · 📻 위브 라디오 (59) — radio_* → 라디오, 나머지 → DJ 위브. 심사 · 관리자 부여(admin) · 적립금 교환(credit)은 매출 아님\n'
    || E'    select (d.at at time zone ''Asia/Seoul'')::date, ''completed'', case when d.sku like ''radio%'' then ''radio'' else ''dj'' end,\n'
    || E'           case d.store when ''google'' then ''google'' when ''apple'' then ''apple'' else ''pg'' end,\n'
    || E'           regexp_replace(d.sku, ''_nr$'', ''''), coalesce(d.amount, 0), false\n'
    || E'      from dj_pay_log d\n'
    || E'     where d.store in (''google'', ''apple'', ''web'', ''paypal'')\n'
    || E'       and (d.at at time zone ''Asia/Seoul'')::date between v_from and v_to';
begin
  d := pg_get_functiondef('public.weave_sales(date,date,numeric)'::regprocedure);
  if position('from dj_pay_log d' in d) > 0 then return; end if;   -- 이미 넣었음
  i := position('from wafa_pay_log w' in d);
  if i = 0 then raise exception 'weave_sales patch point not found'; end if;
  rest := substr(d, i); j := position(E'\n  )' in rest);
  if j = 0 then raise exception 'weave_sales patch end not found'; end if;
  execute substr(d, 1, i + j - 2) || ins || substr(d, i + j - 1);
end $p$;
revoke all on function public.weave_sales(date, date, numeric) from public, anon;
grant execute on function public.weave_sales(date, date, numeric) to authenticated;

-- 📊 DJ · 라디오 현황 (관리자 집계 화면)
create or replace function public.dj_admin_stats() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not coalesce(stats_is_admin(), false) then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'rooms', (select coalesce(jsonb_object_agg(mode, n), '{}') from (select mode, count(*) n from dj_rooms group by mode) z),
    'rooms_active7', (select coalesce(jsonb_object_agg(mode, n), '{}') from (select mode, count(*) n from dj_rooms where active_at > now() - interval '7 days' group by mode) z),
    'rooms_new7', (select count(*) from dj_rooms where created_at > now() - interval '7 days'),
    'dj_plans', (select count(*) from dj_wallet where dj_until > now()),
    'radio_plans', (select count(*) from dj_wallet where radio_until > now()),
    'stations', (select count(*) from radio_stations),
    'stations_live', (select count(*) from radio_live where is_on and host_seen > now() - interval '1 minute'),
    'searches_today', (select jsonb_build_object('all', count(*), 'new', count(*) filter (where not coalesce(cached, false))) from dj_search_log where (at at time zone 'Asia/Seoul')::date = k),
    'sales30', (select coalesce(jsonb_agg(jsonb_build_object('sku', sku, 'store', store, 'n', n, 'krw', krw) order by krw desc), '[]') from
                (select regexp_replace(sku, '_nr$', '') sku, store, count(*) n, sum(coalesce(amount, 0)) krw from dj_pay_log
                  where store in ('google', 'apple', 'web', 'paypal') and at > now() - interval '30 days' group by 1, 2) z),
    'stars', jsonb_build_object(
       'sold30', (select coalesce(sum(stars), 0) from radio_star_buys where at > now() - interval '30 days' and not refunded),
       'radio_sent30', (select coalesce(sum(stars), 0) from radio_star_sends where at > now() - interval '30 days'),
       'dj_sent30', (select coalesce(sum(stars), 0) from dj_credit_log where kind = 'star' and at > now() - interval '30 days'),
       'unsent', (select coalesce(sum(stars), 0) from dj_wallet)),
    'credit', jsonb_build_object(
       'outstanding', (select coalesce(sum(bal), 0) from dj_credit),
       'hosts', (select count(*) from dj_credit where bal > 0),
       'used30', (select coalesce(-sum(amount), 0) from dj_credit_log where kind = 'use' and at > now() - interval '30 days')),
    'payouts', jsonb_build_object(
       'pending', (select coalesce(sum(amount), 0) from radio_payouts where status = 'pending'),
       'pending_n', (select count(*) from radio_payouts where status = 'pending'))
  );
end $$;
revoke all on function public.dj_admin_stats() from public, anon;
grant execute on function public.dj_admin_stats() to authenticated;

select 'admin dj radio ok' as result;
