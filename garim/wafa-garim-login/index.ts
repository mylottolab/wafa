// 와파 → 단톡방 「짝 계정 로그인」 (2026-12-22) — 가림 서버(qmwaraittiurkynszjts)에 배포 (Verify JWT 꺼 둠)
//   POST { ticket }  (부름 서버 wafa-garim-ticket 이 준 확인서)
//   → 서명 · 시간 · 1회용 확인 → 와파 짝 계정을 찾거나 새로 만들고 → 가림 로그인 세션을 돌려줌
//   { ok, access_token, refresh_token, expires_in }
//   ⚠ 와파 짝 계정은 폰플러스원 짝 계정(ppo_garim_link)과 따로입니다.
//     그래서 단톡방의 원래 규칙(한 사람 방 5개 · 처음 방 하나 7일 체험 · 방마다 1년 이용권)이 그대로 적용됩니다.
//   비밀값: PPO_GARIM_SECRET (부름 서버와 똑같은 값 · 이미 들어 있음 · 채팅에 적지 않기)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(URL_, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
function json(o: unknown, status = 200) {
  return new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
function b64urlBytes(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
async function verify(ticket: string): Promise<Record<string, any> | null> {
  const secret = Deno.env.get('PPO_GARIM_SECRET') || '';
  if (secret.length < 32) throw new Error('PPO_GARIM_SECRET 없음');
  const [body, sig] = (ticket || '').split('.');
  if (!body || !sig) return null;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('HMAC', key, b64urlBytes(sig), new TextEncoder().encode(body));
  if (!ok) return null;
  const p = JSON.parse(new TextDecoder().decode(b64urlBytes(body)));
  const now = Math.floor(Date.now() / 1000);
  if (p.v !== 2 || p.app !== 'wafa' || !p.u || !p.n || !p.exp || p.exp < now || p.exp - now > 300) return null;
  return p;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const { ticket } = await req.json().catch(() => ({}));
    const p = await verify(ticket);
    if (!p) return json({ ok: false, error: 'ticket' }, 401);

    // 1회용: 같은 확인서 두 번 못 씀 (폰플러스원과 같은 표를 씀)
    const n = await admin.from('ppo_garim_nonce').insert({ n: p.n });
    if (n.error) return json({ ok: false, error: 'used' }, 401);

    // 짝 계정 찾기 / 만들기
    const email = `wafa_${p.u}@link.wafa.kr`;
    let garimUser: string | null = null;
    const l = await admin.from('wafa_garim_link').select('garim_user').eq('burum_id', p.u).maybeSingle();
    if (l.data) garimUser = l.data.garim_user;
    if (!garimUser) {
      const c = await admin.auth.admin.createUser({
        email, email_confirm: true,
        user_metadata: { wafa: true, nickname: p.nick || '와파' },
      });
      if (c.error) {
        const g = await admin.auth.admin.generateLink({ type: 'magiclink', email });
        if (g.error || !g.data?.user) throw new Error('createUser: ' + c.error.message);
        garimUser = g.data.user.id;
      } else garimUser = c.data.user!.id;
      const ins = await admin.from('wafa_garim_link').upsert({ burum_id: p.u, garim_user: garimUser });
      if (ins.error) throw new Error('link: ' + ins.error.message);
    }
    await admin.from('wafa_garim_link').update({ last_login: new Date().toISOString() }).eq('burum_id', p.u);

    // 가림 로그인 세션 (매직링크 토큰을 서버에서 바로 확인)
    const g = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    if (g.error) throw new Error('link: ' + g.error.message);
    const pub = createClient(URL_, anonKey, { auth: { persistSession: false } });
    const v = await pub.auth.verifyOtp({ type: 'magiclink', token_hash: g.data.properties.hashed_token });
    if (v.error || !v.data.session) throw new Error('otp: ' + (v.error?.message || 'no session'));
    const s = v.data.session;
    return json({ ok: true, access_token: s.access_token, refresh_token: s.refresh_token, expires_in: s.expires_in });
  } catch (e) {
    console.error('[wafa-garim-login] 🔴', (e as Error).message);
    return json({ ok: false, error: 'server' }, 500);
  }
});
