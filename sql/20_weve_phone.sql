-- =====================================================================
-- 위브앱 — 20 위브 전화번호(070 · 010 착신전환) 받기 · 부름 Supabase  (2026-12-20 · 7일 시험용)
--   손님 010 →(착신전환)→ 우리 070 → 한국AI통신 SIP → 오픈AI → weve-phone 함수 → 위브가 받음
--   ① weve_lines : 어느 번호로 걸려 오면 누구의 위브가 받는지
--   ② sec_calls  : 앱 밖(일반 전화)에서 걸려 온 통화도 기록 (거는 사람 번호 · 채널 · 오픈AI 통화 번호)
--   다시 돌려도 안전합니다.
-- =====================================================================

create table if not exists public.weve_lines (
  number      text primary key,              -- 숫자만, 국내 형식 (예: 07012345678 / 01012345678)
  owner       uuid not null references auth.users(id) on delete cascade,
  provider    text not null default 'koreaaitel',
  memo        text,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create index if not exists weve_lines_owner on public.weve_lines(owner);
alter table public.weve_lines enable row level security;
revoke all on table public.weve_lines from anon, authenticated;
grant select, insert, update, delete on table public.weve_lines to service_role;

alter table public.sec_calls alter column caller drop not null;
alter table public.sec_calls add column if not exists caller_number text;
alter table public.sec_calls add column if not exists channel text not null default 'app';   -- app | phone
alter table public.sec_calls add column if not exists ext_id text;                            -- 오픈AI 통화 번호(같은 알림 두 번 막기)
create unique index if not exists sec_calls_ext on public.sec_calls(ext_id) where ext_id is not null;
grant select, insert, update on table public.sec_calls to service_role;
grant select on table public.sec_settings, public.sec_rules to service_role;

-- 기록 목록: 일반 전화면 번호를 이름 자리에
create or replace function public.sec_calls_list(p_limit int default 50) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by at desc), '[]'::jsonb) from (
    select jsonb_build_object('id', c.id, 'link_id', c.link_id, 'at', c.started_at, 'ended_at', c.ended_at,
             'secs', extract(epoch from (coalesce(c.ended_at, now()) - c.started_at))::int,
             'summary', c.summary, 'flags', c.flags, 'seen', c.seen_at is not null, 'lang', c.lang, 'direction', c.direction,
             'channel', c.channel, 'number', c.caller_number,
             'name', coalesce(nullif(me.peer_label, ''), p.display_name, c.caller_said_name, c.caller_number, '')) as x,
           c.started_at as at
      from sec_calls c
      left join link_sides me on me.link_id = c.link_id and me.account_id = c.owner
      left join link_sides o on o.link_id = c.link_id and o.account_id = c.caller
      left join personas p on p.id = o.persona_id
     where c.owner = auth.uid() and c.purge_at > now()
     order by c.started_at desc
     limit least(greatest(coalesce(p_limit, 50), 1), 200)) z
$$;

create or replace function public.sec_call_get(p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare c sec_calls;
begin
  update sec_calls set seen_at = coalesce(seen_at, now()) where id = p_id and owner = auth.uid() returning * into c;
  if c.id is null then return jsonb_build_object('ok', false, 'error', 'none'); end if;
  return jsonb_build_object('ok', true, 'id', c.id, 'link_id', c.link_id, 'at', c.started_at, 'ended_at', c.ended_at,
                            'summary', c.summary, 'flags', c.flags, 'transcript', c.transcript, 'lang', c.lang,
                            'channel', c.channel, 'number', c.caller_number);
end $$;

-- 내 위브 번호 (설정 화면용)
create or replace function public.weve_line_mine() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('number', number, 'active', active) order by created_at), '[]'::jsonb)
    from weve_lines where owner = auth.uid()
$$;
revoke all on function public.weve_line_mine() from public, anon;
grant execute on function public.weve_line_mine() to authenticated;
grant execute on function public._weve_push_owner(uuid, uuid, text, text) to service_role;

select 'weve phone ok' as result;

-- ─────────────────────────────────────────────────────────────────────
-- 시험 번호 등록 (070 번호를 받은 뒤, 숫자만 넣어 따로 실행)
--   insert into public.weve_lines(number, owner, memo)
--   values ('070XXXXXXXX', 'bf61ed28-d1b6-449b-82bb-3d5268e54f0e', '7일 시험')
--   on conflict (number) do update set owner = excluded.owner, active = true;
-- ─────────────────────────────────────────────────────────────────────
