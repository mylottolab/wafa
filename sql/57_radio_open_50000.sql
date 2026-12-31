-- 57 📻 방송국 개설비 30,000 → 50,000원 (회사 결정 2027-01-01) · 해외(PayPal) 21.99 → 35.99달러
--   상품표 _dj_item 의 radio_open 한 줄만 바꿉니다. 이미 산 개설권은 그대로 유효합니다.
--   앱 결제 값은 플레이 콘솔 · 앱스토어 커넥트에서 따로 바꿉니다.
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public._dj_item(text)'::regprocedure);
  n := replace(d, '{"usd":21.99,"kind":"ropen","slots":1,"price":30000,', '{"usd":35.99,"kind":"ropen","slots":1,"price":50000,');
  if n = d then raise exception 'radio_open price line not found'; end if;
  execute n;
end $$;

select 'radio open 50000 ok' as result, (public._dj_item('radio_open'))->>'price' as price_krw, (public._dj_item('radio_open'))->>'usd' as price_usd;
