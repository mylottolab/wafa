-- 🌱 32 · 위브 대표 070 여러 개 (2026-12-27) — 부름 서버
--   weve_conf.shared_line 에 쉼표로 여러 번호를 넣으면(예: '07011112222,07033334444,07055556666')
--   맡긴 전화를 그중 한 번호로 나눠 겁니다. 한 번호가 통화 중이면 weve-phone 이 다른 대표 번호로 바꿔 겁니다.
create or replace function public._weve_out_line(p_user uuid) returns text
language sql volatile security definer set search_path = public as $$
  select coalesce(
    (select number from weve_lines where owner = p_user and active order by created_at limit 1),
    (select x from unnest(string_to_array(replace(coalesce((select v from weve_conf where k = 'shared_line'), ''), ' ', ''), ',')) x
      where x ~ '^070[0-9]{8}$' order by random() limit 1))
$$;
revoke all on function public._weve_out_line(uuid) from public, anon, authenticated;
grant execute on function public._weve_out_line(uuid) to service_role;
select 'weve lines ok' as result, (select v from weve_conf where k = 'shared_line') as shared_line;
