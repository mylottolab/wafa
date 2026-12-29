/* =====================================================================
   🎵 dj-verify (2026-12-29) — DJ 위브 · 보이는 개인 라디오 앱 결제 확인 · 부름 서버
   앱에서 결제가 끝나면 화면이 영수증을 보냅니다:  body { productId, purchaseToken, app: 'dj' | 'radio' }
     · 안드로이드: purchaseToken = 구글 구매 토큰  · 아이폰: 'apple:<거래번호>'
   스토어에 직접 물어보고 진짜일 때만 _dj_grant 로 넣습니다(같은 영수증은 한 번만).
   상품(모두 한 번 사는 것 — 자동 갱신 없음 · 더 사면 기간 · 횟수가 덧붙음)
     dj_pass_250 · dj_pass_600 · dj_pass_1000 · dj_pass_2000 · dj_ai_300 · dj_ai_500 · dj_ai_1000 · radio_open · radio_1m · radio_12m
     구글: 「인앱 상품」(소모성)  · 애플: 이용권은 「비갱신 구독」, AI 보충권 · 개설은 「소모성」
   🔴 산 사람 확인: 구글 obfuscatedAccountId · 애플 appAccountToken = 로그인한 사람 id
   비밀값(이미 있음): GOOGLE_PLAY_SERVICE_ACCOUNT · APPLE_IAP_KEY_ID · APPLE_IAP_ISSUER_ID · APPLE_IAP_KEY_P8
   새로 넣을 값(선택): DJ_ANDROID_PACKAGE · DJ_IOS_BUNDLE (없으면 com.weaveapp.djweve) · RADIO_ANDROID_PACKAGE · RADIO_IOS_BUNDLE (없으면 com.weaveapp.weveradio)
   ⚠ Verify JWT 켜 둡니다(로그인한 손님이 부름). 구글 서비스 계정에 이 앱의 「재무 데이터 보기 · 주문 관리」 권한을 줘야 합니다.
   ===================================================================== */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const DJ_PKG = Deno.env.get('DJ_ANDROID_PACKAGE') || 'com.weaveapp.djweve';
const DJ_BUNDLE = Deno.env.get('DJ_IOS_BUNDLE') || 'com.weaveapp.djweve';
const RADIO_PKG = Deno.env.get('RADIO_ANDROID_PACKAGE') || 'com.weaveapp.weveradio';
const RADIO_BUNDLE = Deno.env.get('RADIO_IOS_BUNDLE') || 'com.weaveapp.weveradio';
const ANDROID_PACKAGE = DJ_PKG, IOS_BUNDLE = DJ_BUNDLE;
const SKUS = ['dj_pass_250', 'dj_pass_600', 'dj_pass_1000', 'dj_pass_2000', 'dj_ai_300', 'dj_ai_500', 'dj_ai_1000', 'radio_open', 'radio_1m', 'radio_12m', 'radio_tracks_10', 'radio_tracks_50', 'radio_tracks_100', 'radio_star_10', 'radio_star_50', 'radio_star_100', 'radio_star_500'];
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
function json(o: unknown, status = 200) { return new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } }); }

function b64url(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(part: string): Uint8Array {
  const b = part.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((part.length + 3) % 4);
  return Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
}
/* JWS 가운데 부분만 읽기 — 읽은 내용은 "어느 거래인지" 찾는 데만 쓰고, 진짜 내용은 다시 물어봅니다 */
function jwsPayload(jws: string): any {
  const part = String(jws || '').split('.')[1] || '';
  return JSON.parse(new TextDecoder().decode(b64urlDecode(part)));
}

/* ── 구글 출입증 (한 시간짜리 — 받아 두고 다시 씀) ──────────────────────── */
let gToken: string | null = null;
let gUntil = 0;
async function googleToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (gToken && now < gUntil) return gToken;
  const raw = Deno.env.get('GOOGLE_PLAY_SERVICE_ACCOUNT');
  if (!raw) throw new Error('GOOGLE_PLAY_SERVICE_ACCOUNT 비밀값이 없습니다');
  const sa = JSON.parse(raw);
  const enc = new TextEncoder();
  const unsigned = b64url(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))) + '.' +
    b64url(enc.encode(JSON.stringify({
      iss: sa.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher',
      aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
    })));
  const body = String(sa.private_key).replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der.buffer, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(unsigned));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: unsigned + '.' + b64url(new Uint8Array(sig)) }),
  });
  const out = await res.json();
  if (!out.access_token) throw new Error('구글 출입증 실패: ' + JSON.stringify(out).slice(0, 200));
  gToken = out.access_token;
  gUntil = now + 3300;
  return gToken!;
}
const GAPI = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/';

/* 구글 한 번 사는 상품 */
async function googleProduct(productId: string, purchaseToken: string, pkg: string = ANDROID_PACKAGE) {
  const t = await googleToken();
  const url = GAPI + pkg + '/purchases/products/' + encodeURIComponent(productId) + '/tokens/' + encodeURIComponent(purchaseToken);
  const res = await fetch(url, { headers: { Authorization: 'Bearer ' + t } });
  return { res, url, token: t, info: res.ok ? await res.json() : { error: (await res.text()).slice(0, 300) } };
}
async function googleProductAck(url: string, token: string) {
  const r = await fetch(url + ':acknowledge', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: '{}' });
  if (!r.ok) console.error('[dj-verify] 🔴 잘 받았다고 알리기 실패 — 사흘 뒤 환불될 수 있습니다', (await r.text()).slice(0, 200));
}

/* ── 애플 ─────────────────────────────────────────────────────────────── */
const aJwts: Record<string, { jwt: string; at: number }> = {};      // 앱(번들)마다 따로
async function appleJwt(bundle: string = IOS_BUNDLE): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const c = aJwts[bundle]; if (c && now - c.at < 15 * 60) return c.jwt;
  const p8 = Deno.env.get('APPLE_IAP_KEY_P8') || '';
  const kid = (Deno.env.get('APPLE_IAP_KEY_ID') || '').replace(/[^A-Za-z0-9]/g, '');
  const iss = (Deno.env.get('APPLE_IAP_ISSUER_ID') || '').replace(/[^A-Za-z0-9-]/g, '');
  if (!p8 || !kid || !iss) throw new Error('APPLE_IAP_KEY_P8 · APPLE_IAP_KEY_ID · APPLE_IAP_ISSUER_ID 비밀값이 없습니다');
  const raw = Uint8Array.from(atob(p8.replace(/-----[A-Z ]+-----/g, '').replace(/[^A-Za-z0-9+/=]/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', raw.buffer, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = new TextEncoder();
  const unsigned = b64url(enc.encode(JSON.stringify({ alg: 'ES256', kid, typ: 'JWT' }))) + '.' +
    b64url(enc.encode(JSON.stringify({ iss, iat: now, exp: now + 1200, aud: 'appstoreconnect-v1', bid: bundle })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(unsigned));
  const jwt = unsigned + '.' + b64url(new Uint8Array(sig));
  aJwts[bundle] = { jwt, at: now };
  return jwt;
}
/* 거래번호로 애플에 직접 물어봄 (정식 → 시험 창구 순서) */
async function appleTx(transactionId: string, bundle: string = IOS_BUNDLE): Promise<{ ok: boolean; status: number; tx?: any; error?: string }> {
  const id = String(transactionId).replace(/[^0-9]/g, '');
  const jwt = await appleJwt(bundle);
  let last = 0, text = '';
  for (const host of ['https://api.storekit.itunes.apple.com', 'https://api.storekit-sandbox.itunes.apple.com']) {
    const r = await fetch(host + '/inApps/v1/transactions/' + id, { headers: { Authorization: 'Bearer ' + jwt } });
    if (r.ok) {
      const tx = jwsPayload((await r.json()).signedTransactionInfo);
      if (tx.bundleId !== bundle) return { ok: false, status: 400, error: '다른 앱의 결제입니다' };
      return { ok: true, status: 200, tx };
    }
    last = r.status; text = (await r.text()).slice(0, 200);
  }
  return { ok: false, status: last || 500, error: '애플 확인 실패 ' + last + ' ' + text };
}


Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = await admin.auth.getUser(jwt);
    const userId = u?.user?.id;
    if (!userId) return json({ ok: false, error: 'login' }, 401);
    const body = await req.json();
    const productId = String(body.productId || ''), purchaseToken = String(body.purchaseToken || '');
    const radioApp = body.app === 'radio';
    const PKG = radioApp ? RADIO_PKG : DJ_PKG, BUNDLE = radioApp ? RADIO_BUNDLE : DJ_BUNDLE;
    if (!SKUS.includes(productId) || !purchaseToken) return json({ ok: false, error: 'bad_request' }, 400);
    let txKey = purchaseToken, ackUrl = '', ackToken = '';
    if (purchaseToken.startsWith('apple:')) {
      const a = await appleTx(purchaseToken.slice(6), BUNDLE);
      if (!a.ok) return json({ ok: false, error: a.error }, a.status);
      const tx = a.tx;
      if (String(tx.productId).replace(/_nr\d*$/, '') !== productId) return json({ ok: false, error: '상품 번호가 다릅니다' }, 400);   // 애플 이용권은 _nr 이 붙을 수 있음
      if (String(tx.appAccountToken || '').toLowerCase() !== userId.toLowerCase()) return json({ ok: false, error: '다른 계정으로 산 결제입니다' }, 403);
      if (tx.revocationDate) return json({ ok: false, consume: true, canceled: true, error: '취소되었거나 환불된 결제입니다' });
      txKey = 'apple:' + tx.transactionId;
    } else {
      const g = await googleProduct(productId, purchaseToken, PKG);
      if (g.res.status === 410 || g.info.purchaseState === 1) return json({ ok: false, consume: true, canceled: true, error: '취소되었거나 환불된 결제입니다' });
      if (!g.res.ok) return json({ ok: false, error: '구글 확인 실패: ' + JSON.stringify(g.info).slice(0, 200) }, 502);
      if (g.info.purchaseState !== 0) return json({ ok: false, pending: true, error: '아직 결제가 끝나지 않았습니다' });
      const owner = g.info.obfuscatedExternalAccountId;
      if (owner && owner.toLowerCase() !== userId.toLowerCase()) return json({ ok: false, error: '다른 계정으로 산 결제입니다' }, 403);
      if (!g.info.acknowledgementState) { ackUrl = g.url; ackToken = g.token; }
      txKey = 'google:' + (g.info.orderId || purchaseToken);
    }
    const { data, error } = await admin.rpc('_dj_grant', { p_user: userId, p_sku: productId, p_ref: txKey, p_store: purchaseToken.startsWith('apple:') ? 'apple' : 'google' });
    if (error || !data?.ok) { console.error('[dj-verify] grant', error?.message || JSON.stringify(data)); return json({ ok: false, error: '넣지 못했습니다. 잠시 뒤 다시 열어 주세요.' }, 500); }
    if (ackUrl) await googleProductAck(ackUrl, ackToken);   // 🔴 빼면 구글이 사흘 뒤 자동 환불
    return json({ ok: true, ...data });
  } catch (e) {
    console.error('[dj-verify]', e);
    return json({ ok: false, error: String((e as Error).message || e) }, 500);
  }
});
