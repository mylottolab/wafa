// 와파 → 단톡방(가림 서버) 「확인서」 (2026-12-22) — 부름 서버에 배포 (Verify JWT 켜 둠)
//   와파에 로그인한 채로 부르면 { ticket } 을 돌려줍니다.
//   확인서 = 이 사람의 부름 서버 계정 번호 · 닉네임 · 2분 유효 · 1회용 번호.
//   v:2 · app:'wafa' 로 폰플러스원 확인서(v:1)와 섞이지 않습니다. 가림 서버의 wafa-garim-login 만 받습니다.
//   비밀값: PPO_GARIM_SECRET (폰플러스원 연결 때 이미 두 서버에 넣어 둔 값을 같이 씀 · 채팅에 적지 않기)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
function json(o: unknown, status = 200) {
  return new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
}
function b64url(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function sign(body: string): Promise<string> {
  const secret = Deno.env.get('PPO_GARIM_SECRET') || '';
  if (secret.length < 32) throw new Error('PPO_GARIM_SECRET 이 없거나 너무 짧습니다(32자 이상)');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body))));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const jwt = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = await admin.auth.getUser(jwt);
    const userId = u?.user?.id;
    if (!userId) return json({ ok: false, error: 'login' }, 401);
    const md = u.user.user_metadata || {};
    const nick = md.nickname || md.nick || null;
    const now = Math.floor(Date.now() / 1000);
    const payload = { v: 2, app: 'wafa', u: userId, nick, iat: now, exp: now + 120, n: crypto.randomUUID() };
    const body = b64url(new TextEncoder().encode(JSON.stringify(payload)));
    return json({ ok: true, ticket: body + '.' + await sign(body) });
  } catch (e) {
    console.error('[wafa-garim-ticket] 🔴', (e as Error).message);
    return json({ ok: false, error: 'server' }, 500);
  }
});
