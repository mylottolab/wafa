-- =====================================================================
-- 🌱 28 · 화면 글자 번역 보관함 (2026-12-27) — 부름 서버(azredlrnvsssfjytaotb)
--   중고폰 부활에서 한국어 · 영어 말고 다른 14개 언어를 고른 분이 와파 화면(번호판 · 번호 · 이용권 · 로그인 · 통역 …)에
--   들어가면, 화면에 나온 영어 안내문을 그 언어로 바꿔 보여 줍니다.
--   · 번역하는 것은 와파 화면에 원래 들어 있는 안내 글자(목록: wafa.kr/up/tr_keys.json)뿐 — 대화 · 이름 같은 사용자 글은 보내지 않습니다
--   · 한 번 번역한 글자는 여기 보관 → 다음 분은 바로 보임 (함수 upr-translate 만 읽고 씀)
-- =====================================================================
create table if not exists public.ui_translations (
  lang text not null check (lang ~ '^[a-z]{2}(-[A-Za-z]{2,4})?$'),
  src  text not null check (length(src) between 1 and 400),
  dst  text not null check (length(dst) between 1 and 800),
  created_at timestamptz not null default now(),
  primary key (lang, src)
);
alter table public.ui_translations enable row level security;
revoke all on public.ui_translations from anon, authenticated;
grant all on public.ui_translations to service_role;

select 'ui tr ok' as result, count(*) as rows_now from public.ui_translations;
