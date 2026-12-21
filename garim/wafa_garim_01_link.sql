-- =====================================================================
-- 와파 ↔ 단톡방 1 (2026-12-22) — ⚠ 가림 서버(qmwaraittiurkynszjts) SQL Editor 에서 Run
--   와파 사람이 단톡방을 누르면 가림 서버에 「와파 짝 계정」이 하나 생깁니다. 그 짝을 적어 두는 표입니다.
--   폰플러스원 짝(ppo_garim_link)과 따로라서, 단톡방 원래 규칙이 그대로 적용됩니다:
--     한 사람 방 5개까지 · 처음 만든 방 하나만 7일 체험 · 그 뒤 방마다 1년 이용권.
--   다시 돌려도 안전합니다. 맨 아래 'wafa garim link ok' 가 나오면 끝.
-- =====================================================================
create table if not exists public.wafa_garim_link (
  burum_id    uuid primary key,              -- 와파(부름 서버) 계정 번호
  garim_user  uuid not null unique,          -- 가림 서버 짝 계정
  created_at  timestamptz not null default now(),
  last_login  timestamptz
);
alter table public.wafa_garim_link enable row level security;     -- 앱에서 직접 읽고 쓰지 않음(서버 함수만)
revoke all on public.wafa_garim_link from anon, authenticated;
grant all on public.wafa_garim_link to service_role;

select 'wafa garim link ok' as result,
       to_regclass('public.wafa_garim_link') is not null as link_ok,
       to_regclass('public.ppo_garim_nonce') is not null as nonce_ok;
