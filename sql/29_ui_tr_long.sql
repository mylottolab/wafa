-- 🌱 29 · 화면 글자 번역 보관함 — 사용설명서 문단처럼 긴 글도 담게 (2026-12-27) · 부름 서버
alter table public.ui_translations drop constraint if exists ui_translations_src_check;
alter table public.ui_translations drop constraint if exists ui_translations_dst_check;
alter table public.ui_translations add constraint ui_translations_src_check check (length(src) between 1 and 1500);
alter table public.ui_translations add constraint ui_translations_dst_check check (length(dst) between 1 and 3000);
select 'ui tr long ok' as result, count(*) as rows_now from public.ui_translations;
