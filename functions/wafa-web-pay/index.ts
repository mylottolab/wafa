// =====================================================================
// 와파 — wafa-web-pay  (2026-12-24 신설 · 12-29 DJ 위브 · 라디오 상품) — 부름 서버. 이 줄부터 파일 끝까지 통째로 붙여 넣으세요.
//   웹(wafa.kr)에서 와파 요금제 기간권(1 · 3 · 6 · 12개월 · 자동 결제 없음) · 보충권을 국내카드(이니시스)로 삽니다.
//   받는 곳: 내 계정 · @아이디로 선물 · 선물 번호 · 🛠 위브에 맡기기 (SQL wafa 26).
//
//   POST JSON { action:'prepare', sku, qty, to, message, sender, email, memo }   결제창 값 (로그인은 선택 · 비회원은 email)
//   POST form (이니시스가 결제 뒤 돌려보냄)                                         승인 → 주문 만들기 → 결과 화면으로
//
//   ⚠ 값은 화면이 보낸 것을 믿지 않습니다. 서버가 _wafa_web_item 에서 읽습니다(SQL wafa 26).
//   ⚠ Verify JWT 를 **끕니다.** 이니시스가 결제 뒤 이 함수로 돌아올 때 로그인 열쇠가 없습니다(로그인은 함수 안에서 직접 확인).
//   비밀값(부름 이용권 · 누름과 같은 것): INICIS_MID · INICIS_PRO_HASHKEY
// =====================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const SITE = Deno.env.get('WAFA_SITE_URL') || 'https://wafa.kr';
const FN_URL = Deno.env.get('SUPABASE_URL')!.replace('.supabase.co', '.supabase.co/functions/v1') + '/wafa-web-pay';
const PAGE = SITE + '/wafa_gift.html';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
function json(o: unknown, status = 200) {
  return new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
function bad(msg: string, status = 400) { console.error('[wafa-web-pay]', msg); return json({ ok: false, error: msg }, status); }
const DJ_PAGE = SITE + '/dj/shop.html';   // 🎵 2026-12-29 DJ 위브 · 보이는 개인 라디오 상품(dj_ · radio_)은 결제 뒤 DJ 이용권 화면으로
const isDj = (sku: string) => /^(dj|radio)_/.test(String(sku || ''));
function back(q: string, sku = '') { return new Response(null, { status: 302, headers: { Location: (isDj(sku) ? DJ_PAGE : PAGE) + '?' + q } }); }

async function sha512Base64(str: string) {
  const buf = new Uint8Array(await crypto.subtle.digest('SHA-512', new TextEncoder().encode(str)));
  let b = ''; for (let i = 0; i < buf.length; i++) b += String.fromCharCode(buf[i]);
  return btoa(b);
}
async function approve(idc: string, mid: string, tid: string, amt: string) {
  const r = await fetch(`https://${idc}paypro.inicis.com/payment/v1/rest/payAppl.ini`, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
    body: [`P_MID=${encodeURIComponent(mid)}`, `P_AUTH_TID=${encodeURIComponent(tid)}`, `P_AMT=${encodeURIComponent(amt)}`, 'P_CHARSET=UTF-8'].join('&'),
  });
  const out: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(await r.text()).entries()) out[k] = v;
  return out;
}
const ERR: Record<string, string> = {
  login: '로그인한 뒤 살 수 있어요.',
  bad_sku: '살 수 없는 상품이에요.', bad_qty: '수량을 다시 골라 주세요.', bad_email: '이메일을 확인해 주세요.',
  guest_limit: '비회원은 한 번에 10만 원까지 살 수 있어요.',
  no_user: '그 아이디의 회원을 찾지 못했어요.',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return bad('method not allowed', 405);
  const ctype = req.headers.get('content-type') || '';

  /* ── 이니시스가 결제 뒤 돌아오는 곳 (form) ── */
  if (!ctype.includes('application/json')) {
    let oid = '', sk = '';   // 🎵 sk: 상품 번호(결제 뒤 돌아갈 화면)
    try {
      const f = await req.formData();
      const st = String(f.get('P_STATUS') || ''), msg = String(f.get('P_RMESG') || '결제를 마치지 못했습니다');
      oid = String(f.get('P_OID') || '');
      const mid = String(f.get('P_MID') || ''), tid = String(f.get('P_AUTH_TID') || ''), amt = String(f.get('P_AMT') || '');
      const idc = String(f.get('P_IDCNAME') || '');
      if (!oid.startsWith('WAFW_')) return back('webpaid=0');
      const { data: w } = await supabase.from('wafa_web_orders').select('oid, amount_krw, status, sku').eq('oid', oid).maybeSingle();
      if (!w) return back('webpaid=0&msg=' + encodeURIComponent('주문 정보를 찾을 수 없습니다'));
      sk = String(w.sku || ''); const bk = (q: string) => back(q, sk);   // 🎵 상품에 맞는 화면으로
      if (st !== '00') return bk('webpaid=0&msg=' + encodeURIComponent(msg));
      if (w.status === 'completed') return bk('made=' + encodeURIComponent(oid));
      /* 승인 금액은 우리가 적어 둔 값과 같아야 합니다 */
      if (String(w.amount_krw) !== amt) {
        console.error('[wafa-web-pay] 🔴 금액이 다릅니다', oid, w.amount_krw, amt);
        return bk('webpaid=0&msg=' + encodeURIComponent('결제 금액이 맞지 않습니다'));
      }
      const ap = await approve(idc, mid, tid, amt);
      if (ap.P_STATUS !== '00') {
        await supabase.from('wafa_web_orders').update({ status: 'failed', result: { error: ap.P_RMESG || 'approve' } }).eq('oid', oid);
        return bk('webpaid=0&msg=' + encodeURIComponent(ap.P_RMESG || '승인을 받지 못했습니다'));
      }
      const { data: r, error } = await supabase.rpc('wafa_web_order_paid', { p_oid: oid });
      if (error || !r || !r.ok) {
        console.error('[wafa-web-pay] 🔴 결제는 됐는데 주문을 못 만들었습니다 — 돈은 받았습니다:', oid, JSON.stringify(error || r));
        return bk('made=' + encodeURIComponent(oid) + '&warn=1');
      }
      await supabase.from('payments').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('external_payment_id', oid);
      return bk('made=' + encodeURIComponent(oid));
    } catch (e) {
      console.error('[wafa-web-pay] 돌아옴 처리 실패', oid, e);
      return back((oid ? 'made=' + encodeURIComponent(oid) + '&warn=1' : 'webpaid=0'), sk);
    }
  }

  try {
    const body = await req.json();
    if (body.action !== 'prepare') return bad('모르는 요청입니다');
    /* 로그인은 선택 — 있으면 회원 주문, 없으면 비회원(이메일 + 주문 비번) */
    let userId: string | null = null;
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    if (jwt && jwt.split('.').length === 3) {
      const { data: u } = await supabase.auth.getUser(jwt);
      userId = u?.user?.id ?? null;
    }
    const qty = Math.floor(Number(body.qty || 1));
    const { data: o, error } = await supabase.rpc('wafa_web_order_new', {
      p_buyer: userId, p_email: userId ? null : String(body.email || ''),
      p_sku: String(body.sku || ''), p_qty: qty, p_to: String(body.to || ''), p_message: String(body.message || ''),
      p_sender: String(body.sender || ''), p_memo: String(body.memo || ''),
    });
    if (error) return bad('결제 준비 중 오류: ' + error.message, 500);
    if (!o || !o.ok) return bad(ERR[o?.error] || o?.error || '결제를 준비하지 못했습니다');
    const MID = Deno.env.get('INICIS_MID') || '', KEY = Deno.env.get('INICIS_PRO_HASHKEY') || '';
    if (!MID || !KEY) return bad('국내카드 결제 설정이 없습니다', 500);
    const ts = Date.now().toString(), amt = String(o.amount);
    const chkfake = await sha512Base64(amt + o.oid + ts + KEY);
    if (userId) {   // 관리자 통계 '앱별 매출'에 잡히도록 결제 장부에도 남김(회원만 — 장부는 계정이 필요)
      await supabase.from('payments').insert({ user_id: userId, method: 'inicis_card', external_payment_id: o.oid, amount_minor_units: o.amount,
        currency_code: 'KRW', status: 'pending', purpose: isDj(String(body.sku || '')) ? 'dj' : 'wafa', google_product_id: String(body.sku || '') });
    }
    return json({
      ok: true, oid: o.oid, key: o.key, mid: MID, amt, timestamp: ts, chkfake, goodname: o.goodname,
      buyername: String(body.sender || '').trim() || '구매자', buyeremail: userId ? '' : String(body.email || ''), buyertel: '',
      nextUrl: FN_URL, notiUrl: FN_URL, closeUrl: (isDj(String(body.sku || '')) ? DJ_PAGE : PAGE) + '?webpaid=0',
    });
  } catch (e) {
    return bad(String((e as Error).message ?? e), 500);
  }
});
