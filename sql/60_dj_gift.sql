-- 60 🎁 DJ 위브 · 위브 라디오 웹 선물하기 (2027-01-02)
--   웹 카드 결제(wafa_web_order_new)에서 DJ · 라디오 상품도 선물로 살 수 있게 합니다.
--   · 사는 분은 로그인해야 해요(같은 계정).  · 한 번에 1개.
--   · 받는 곳: 내 계정 / @아이디(그분 계정에 바로) / 선물 번호 · 링크(받는 분이 dj/gift.html 에서 붙이기)
--   · 결제 뒤 넣기 · 선물 번호 만들기 · 받기는 와파 선물(26)과 같은 길(wafa_web_order_paid · wafa_gift_peek · wafa_gift_redeem)
do $$
declare d text; n text;
begin
  d := pg_get_functiondef('public.wafa_web_order_new(uuid,text,text,int,text,text,text,text)'::regprocedure);
  if position('60: DJ 선물' in d) > 0 then return; end if;
  n := replace(d,
$a$    insert into wafa_web_orders(oid, view_key, buyer, email, sku, qty, to_user, amount_krw) values (v_oid, v_key, p_buyer, null, p_sku, 1, p_buyer, v_amount);$a$,
$b$    -- 60: DJ 선물 — 받는 분: 비우면 선물 번호, 내 id 면 나, 그 밖은 @아이디
    if coalesce(trim(p_to), '') = '' then v_to := null;
    elsif trim(p_to) = p_buyer::text then v_to := p_buyer;
    else v_to := _ppo_find_user(p_to); if v_to is null then return jsonb_build_object('ok', false, 'error', 'no_user'); end if;
    end if;
    insert into wafa_web_orders(oid, view_key, buyer, email, sku, qty, to_user, message, sender_name, req_memo, amount_krw)
    values (v_oid, v_key, p_buyer, null, p_sku, 1, v_to, left(nullif(trim(coalesce(p_message, '')), ''), 200), left(nullif(trim(coalesce(p_sender, '')), ''), 30),
            left(nullif(trim(coalesce(p_memo, '')), ''), 300), v_amount);$b$);
  if n = d then raise exception 'wafa_web_order_new patch point not found'; end if;
  execute n;
end $$;

select 'dj gift ok' as result;
