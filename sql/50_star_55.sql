-- 50: 응원 별 진행자 몫 60원 → 55원 (2026-12-29 대표님 결정)
--   별 1개 110원 = 부가세 10원 + 결제 · 앱 마켓 수수료 + 운영비 → 절반인 55원을 진행자에게. 결제 수단(카드 · PayPal · 앱)과 관계없이 같음.
--   이미 보낸 별(오늘 앞서 보낸 것)은 보낼 때 적힌 값 그대로 둡니다.
do $$ declare d text; begin
  d := pg_get_functiondef('public.radio_star_send(text,int,text,text)'::regprocedure);
  if position('p_stars * 60' in d) > 0 then execute replace(d, 'p_stars * 60', 'p_stars * 55'); end if;
end $$;
select 'star 55 ok' as result, (position('p_stars * 55' in pg_get_functiondef('public.radio_star_send(text,int,text,text)'::regprocedure)) > 0) as is_55;
