-- =====================================================================
-- 위브앱 — 21 첫 화면 「🤖 위브가 받은 전화 N통」 띠 · 부름 Supabase  (2026-12-20)
--   아직 안 본(seen_at 비어 있음) 위브 통화 수와 최근 5통 요약을 돌려줍니다. 다시 돌려도 안전합니다.
-- =====================================================================
create or replace function public.sec_unseen() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'n', (select count(*) from sec_calls c where c.owner = auth.uid() and c.seen_at is null and c.ended_at is not null
                                         and c.purge_at > now() and coalesce(c.direction, 'in') = 'in'),
    'urgent', exists (select 1 from sec_calls c where c.owner = auth.uid() and c.seen_at is null and c.ended_at is not null
                                         and c.purge_at > now() and 'urgent' = any(c.flags)),
    'items', coalesce((select jsonb_agg(x order by at desc) from (
        select jsonb_build_object('id', c.id, 'at', c.started_at, 'summary', c.summary, 'flags', c.flags, 'channel', c.channel,
                 'name', coalesce(nullif(me.peer_label, ''), p.display_name, c.caller_said_name, c.caller_number, '')) as x, c.started_at as at
          from sec_calls c
          left join link_sides me on me.link_id = c.link_id and me.account_id = c.owner
          left join link_sides o on o.link_id = c.link_id and o.account_id = c.caller
          left join personas p on p.id = o.persona_id
         where c.owner = auth.uid() and c.seen_at is null and c.ended_at is not null and c.purge_at > now()
           and coalesce(c.direction, 'in') = 'in'
         order by c.started_at desc limit 5) z), '[]'::jsonb))
$$;
revoke all on function public.sec_unseen() from public, anon;
grant execute on function public.sec_unseen() to authenticated;

select 'weve unseen ok' as result;
