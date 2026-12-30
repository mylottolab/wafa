-- =====================================================================
-- 53 💝 자율후원 계좌 (2026-12-30 · 회사 지시)  — 부름 서버
--   진행자가 방송국 화면에 예금주 · 은행 · 계좌번호를 게시해 청취자에게 직접 후원을 받을 수 있음(언제든 고치거나 내림).
--   · 위브는 이 후원에 관여하지 않음(돈이 위브를 거치지 않음) — 청취자 화면에 분명히 알림 · 진행자는 약관 동의 후 게시.
--   · 계좌는 이 칸에만. 소개 · 링크 · 협찬 · 응원 글에 계좌 · 송금 링크를 쓰는 것은 지금처럼 막음(49 _radio_money_link).
--   · 앱 스토어 규칙: 앱(위브 라디오 · DJ 위브 · 와파 등) 안에서는 계좌를 보이지 않고 인터넷에서만 보임(화면에서 처리).
--   · 「후원 사기 신고」 3번이면 계좌가 저절로 내려가고 운영자가 확인.
-- =====================================================================
alter table public.radio_stations add column if not exists donate_on boolean not null default false;
alter table public.radio_stations add column if not exists donate_bank text;
alter table public.radio_stations add column if not exists donate_holder text;
alter table public.radio_stations add column if not exists donate_account text;
alter table public.radio_stations add column if not exists donate_note text;
alter table public.radio_stations add column if not exists donate_agreed_at timestamptz;
alter table public.radio_stations add column if not exists donate_held boolean not null default false;

-- 진행자: 게시 · 고치기 · 내리기
create or replace function public.radio_donate_set(p_slug text, p jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug); acc text := regexp_replace(coalesce(p->>'account', ''), '[^0-9-]', '', 'g'); v_on boolean := coalesce((p->>'on')::boolean, false);
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  if v_on then
    if not coalesce((p->>'agree')::boolean, false) and s.donate_agreed_at is null then return jsonb_build_object('ok', false, 'error', 'agree'); end if;
    if coalesce(btrim(p->>'holder'), '') = '' or coalesce(btrim(p->>'bank'), '') = '' or length(replace(acc, '-', '')) not between 8 and 20 then return jsonb_build_object('ok', false, 'error', 'form'); end if;
    if s.donate_held then return jsonb_build_object('ok', false, 'error', 'held'); end if;
    if _radio_money_link(p->>'note') then return jsonb_build_object('ok', false, 'error', 'money_link'); end if;
  end if;
  update radio_stations set donate_on = v_on,
         donate_bank = case when v_on then left(btrim(p->>'bank'), 20) else donate_bank end,
         donate_holder = case when v_on then left(btrim(p->>'holder'), 30) else donate_holder end,
         donate_account = case when v_on then acc else donate_account end,
         donate_note = case when v_on then nullif(left(btrim(coalesce(p->>'note', '')), 60), '') else donate_note end,
         donate_agreed_at = coalesce(donate_agreed_at, case when v_on then now() end)
   where id = s.id;
  return jsonb_build_object('ok', true);
end $$;
-- 진행자: 지금 내 계좌 칸 (고칠 때 채워 보이기)
create or replace function public.radio_donate_mine(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s radio_stations := _radio_mine(p_slug);
begin
  if s.id is null then return jsonb_build_object('ok', false, 'error', 'not_owner'); end if;
  return jsonb_build_object('ok', true, 'on', s.donate_on, 'bank', s.donate_bank, 'holder', s.donate_holder, 'account', s.donate_account, 'note', s.donate_note,
                            'agreed', s.donate_agreed_at is not null, 'held', s.donate_held);
end $$;
-- 청취자(인터넷 화면): 게시 중인 계좌
create or replace function public.radio_donate_get(p_slug text) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when s.donate_on and not s.donate_held and _dj_radio_ok(s.owner)
    then jsonb_build_object('ok', true, 'bank', s.donate_bank, 'holder', s.donate_holder, 'account', s.donate_account, 'note', s.donate_note)
    else jsonb_build_object('ok', false) end
  from radio_stations s where s.slug = lower(p_slug) $$;
-- 청취자: 후원 사기 신고 — 3번이면 계좌를 내리고 운영자 확인
create or replace function public.radio_donate_report(p_slug text, p_guest text, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s radio_stations;
begin
  if not _dj_ok(p_guest) then return jsonb_build_object('ok', false, 'error', 'bad'); end if;
  select * into s from radio_stations where slug = lower(p_slug);
  if s.id is null then return jsonb_build_object('ok', false); end if;
  insert into radio_reports(kind, target, guest, reason) values ('donate', s.id, p_guest, left(coalesce(p_reason, ''), 200)) on conflict do nothing;
  if (select count(*) from radio_reports where kind = 'donate' and target = s.id) >= 3 then update radio_stations set donate_held = true where id = s.id; end if;
  return jsonb_build_object('ok', true);
end $$;
-- 운영자: 신고된 후원 계좌 보기 · 풀기/막기
create or replace function public.admin_radio_donates() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('slug', s.slug, 'name', s.call_name, 'held', s.donate_held, 'on', s.donate_on, 'holder', s.donate_holder, 'bank', s.donate_bank, 'account', s.donate_account,
            'reports', (select count(*) from radio_reports r where r.kind = 'donate' and r.target = s.id),
            'reasons', (select string_agg(left(r.reason, 60), ' / ') from (select reason from radio_reports where kind = 'donate' and target = s.id order by at desc limit 5) r)) order by s.donate_held desc, s.id), '[]')
          from radio_stations s where s.donate_on or s.donate_held or exists (select 1 from radio_reports r where r.kind = 'donate' and r.target = s.id));
end $$;
create or replace function public.admin_radio_donate_mark(p_slug text, p_held boolean) returns jsonb language plpgsql volatile security definer set search_path = public as $$
begin
  if not coalesce(weave_is_admin(), false) then raise exception 'not_admin'; end if;
  update radio_stations set donate_held = p_held, donate_on = case when p_held then false else donate_on end where slug = lower(p_slug);
  if not p_held then delete from radio_reports where kind = 'donate' and target = (select id from radio_stations where slug = lower(p_slug)); end if;
  return jsonb_build_object('ok', true);
end $$;

do $$ declare f text; begin
  foreach f in array array['radio_donate_set(text,jsonb)', 'radio_donate_mine(text)', 'admin_radio_donates()', 'admin_radio_donate_mark(text,boolean)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated';
  end loop;
  foreach f in array array['radio_donate_get(text)', 'radio_donate_report(text,text,text)'] loop
    execute 'revoke all on function public.' || f || ' from public'; execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
end $$;
select 'radio donate ok' as result;
