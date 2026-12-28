// =====================================================================
// 🌍 dj-paypal (2026-12-29) — DJ 위브 · 보이는 개인 라디오 해외 웹 결제(PayPal · 달러) · 부름 서버
//   POST { action:'client' }                → { ok, clientId }               (로그인 없이)
//   POST { action:'create', sku }           → { ok, id }   PayPal 주문 만들기 (로그인 필요)
//   POST { action:'capture', orderID }      → { ok, ... }  승인 → 금액 · 상태 확인 → _dj_grant (같은 주문은 한 번만)
//   값은 서버 상품표(_dj_item 의 usd)에서만 읽습니다(SQL 47). 화면이 보낸 값은 믿지 않습니다.
//   비밀값(부름 이용권 · 누름과 같은 것 — 이미 있음): PAYPAL_CLIENT_ID · PAYPAL_CLIENT_SECRET · PAYPAL_MODE
//   ⚠ Verify JWT 끔 (로그인은 함수 안에서 직접 확인)
// =====================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const MODE = Deno.env.get('PAYPAL_MODE') || 'sandbox';
const API = MODE === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
async function token() {
  const auth = btoa(`${Deno.env.get('PAYPAL_CLIENT_ID')}:${Deno.env.get('PAYPAL_CLIENT_SECRET')}`);
  const r = await fetch(`${API}/v1/oauth2/token`, { method: 'POST', headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials' });
  const d = await r.json(); if (!r.ok) throw new Error('paypal auth'); return d.access_token as string;
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const b = await req.json().catch(() => ({}));
    if (b.action === 'client') return json({ ok: true, clientId: Deno.env.get('PAYPAL_CLIENT_ID') || '', mode: MODE });
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = await admin.auth.getUser(jwt);
    const uid = u?.user?.id; if (!uid) return json({ ok: false, error: 'login' }, 401);
    if (b.action === 'create') {
      const sku = String(b.sku || '');
      const { data: it } = await admin.rpc('_dj_item', { p_sku: sku });
      if (!it || !it.usd) return json({ ok: false, error: 'bad_sku' }, 400);
      const usd = Number(it.usd).toFixed(2);
      const t = await token();
      const r = await fetch(`${API}/v2/checkout/orders`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
        body: JSON.stringify({ intent: 'CAPTURE', purchase_units: [{ amount: { currency_code: 'USD', value: usd }, description: String(it.name_en || sku), custom_id: 'DJ_' + sku }] }) });
      const d = await r.json();
      if (!r.ok) { console.error('[dj-paypal] create', JSON.stringify(d).slice(0, 300)); return json({ ok: false, error: 'create' }, 500); }
      await admin.from('dj_pp_orders').insert({ id: d.id, user_id: uid, sku, usd });
      await admin.from('payments').insert({ user_id: uid, method: 'paypal', external_payment_id: d.id, amount_minor_units: Math.round(Number(usd) * 100),
        currency_code: 'USD', status: 'pending', purpose: 'dj', google_product_id: sku }).then(() => {}, () => {});
      return json({ ok: true, id: d.id });
    }
    if (b.action === 'capture') {
      const id = String(b.orderID || '');
      const { data: o } = await admin.from('dj_pp_orders').select('*').eq('id', id).maybeSingle();
      if (!o || o.user_id !== uid) return json({ ok: false, error: 'no_order' }, 404);
      if (o.status === 'completed') return json({ ok: true, already: true });
      const t = await token();
      const r = await fetch(`${API}/v2/checkout/orders/${id}/capture`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` } });
      const d = await r.json();
      const already = r.status === 422 && d?.details?.[0]?.issue === 'ORDER_ALREADY_CAPTURED';
      const cap = d?.purchase_units?.[0]?.payments?.captures?.[0];
      if (!already && (!r.ok || d.status !== 'COMPLETED' || !cap || cap.amount?.currency_code !== 'USD' || Number(cap.amount?.value) < Number(o.usd))) {
        await admin.from('dj_pp_orders').update({ status: 'failed', result: d }).eq('id', id);
        return json({ ok: false, error: 'capture' }, 400);
      }
      const { data: g, error } = await admin.rpc('_dj_grant', { p_user: uid, p_sku: o.sku, p_ref: 'paypal:' + id, p_store: 'paypal' });
      if (error || !g?.ok) { console.error('[dj-paypal] 🔴 결제됨 · 넣기 실패', id, error?.message); return json({ ok: false, error: 'grant' }, 500); }
      await admin.from('dj_pp_orders').update({ status: 'completed', captured_at: new Date().toISOString(), result: g }).eq('id', id);
      await admin.from('payments').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('external_payment_id', id).then(() => {}, () => {});
      return json({ ok: true, ...g });
    }
    return json({ ok: false, error: 'bad_action' }, 400);
  } catch (e) { console.error('[dj-paypal]', e); return json({ ok: false, error: 'fail' }, 500); }
});
