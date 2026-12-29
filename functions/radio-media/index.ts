// =====================================================================
// 📦 radio-media (2026-12-29) — 보이는 개인 라디오 파일 올리기 주소 · 부름 서버
//   POST { kind:'track'|'voice'|'image'|'card', ext, size, slug? }  → { ok, mode:'r2', put, url, path } 또는 { ok, mode:'sb', path, token, url }
//     track : 🎤 내 곡 (로그인 · 칸이 남아야 · 20MB) → tracks/<id>/<…>.mp3
//     image : 🎨 방송국 로고 · 배경 · 곡 표지 (로그인 · 2MB) → img/<id>/<…>.jpg
//     card  : 💌 엽서 그림 (손님도 · 3MB · 한 주소에서 1시간 10장) → cards/<방송국>/<…>.jpg
//   Cloudflare R2 열쇠(R2_ACCOUNT_ID · R2_ACCESS_KEY_ID · R2_SECRET_ACCESS_KEY · R2_BUCKET · R2_PUBLIC_BASE)가 있으면 R2(전송료 0)로,
//   없으면 Supabase 저장소 'radio-media'(SQL 48)로 — 화면은 둘 다 처리합니다.
//   ⚠ R2 를 쓰면 버킷 Settings → CORS 에 wafa.kr 의 PUT 을 허락해야 합니다(안내문 참고).
//   ⚠ Verify JWT 끔 (엽서는 로그인 없이도 · 로그인은 함수 안에서 확인)
// =====================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const R2 = { acc: Deno.env.get('R2_ACCOUNT_ID') || '', ak: Deno.env.get('R2_ACCESS_KEY_ID') || '', sk: Deno.env.get('R2_SECRET_ACCESS_KEY') || '',
             bucket: Deno.env.get('R2_BUCKET') || '', base: (Deno.env.get('R2_PUBLIC_BASE') || '').replace(/\/+$/, '') };
const useR2 = !!(R2.acc && R2.ak && R2.sk && R2.bucket && R2.base);
const AUDIO: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', wav: 'audio/wav', webm: 'audio/webm' };
const IMG: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
async function hmac(key: ArrayBuffer | Uint8Array, msg: string) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return await crypto.subtle.sign('HMAC', k, enc.encode(msg));
}
// R2(S3) 1회용 PUT 주소 (10분)
async function presign(key: string) {
  const host = R2.acc + '.r2.cloudflarestorage.com', now = new Date();
  const amz = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), day = amz.slice(0, 8);
  const scope = day + '/auto/s3/aws4_request';
  const path = '/' + R2.bucket + '/' + key.split('/').map(encodeURIComponent).join('/');
  const q: Record<string, string> = { 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': R2.ak + '/' + scope, 'X-Amz-Date': amz, 'X-Amz-Expires': '600', 'X-Amz-SignedHeaders': 'host' };
  const qs = Object.keys(q).sort().map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(q[k])).join('&');
  const creq = ['PUT', path, qs, 'host:' + host + '\n', 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const sts = ['AWS4-HMAC-SHA256', amz, scope, hex(await crypto.subtle.digest('SHA-256', enc.encode(creq)))].join('\n');
  let k = await hmac(enc.encode('AWS4' + R2.sk), day); k = await hmac(k, 'auto'); k = await hmac(k, 's3'); k = await hmac(k, 'aws4_request');
  return 'https://' + host + path + '?' + qs + '&X-Amz-Signature=' + hex(await hmac(k, sts));
}
const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(14))).map((x) => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join('');
async function ipKey(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
  return hex(await crypto.subtle.digest('SHA-256', enc.encode('radio:' + ip))).slice(0, 24);
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const b = await req.json().catch(() => ({}));
    const kind = String(b.kind || ''), ext = String(b.ext || '').toLowerCase().replace(/[^a-z0-9]/g, ''), size = Number(b.size || 0);
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = jwt ? await admin.auth.getUser(jwt) : { data: null } as any;
    const uid: string | undefined = u?.user?.id;
    let key = '', type = '';
    if (kind === 'track') {
      if (!uid) return json({ ok: false, error: 'login' }, 401);
      if (!AUDIO[ext] || size <= 0 || size > 20 * 1024 * 1024) return json({ ok: false, error: 'file' }, 400);
      const { data: mx } = await admin.rpc('_radio_track_max', { p_user: uid });
      const { count } = await admin.from('radio_tracks').select('id', { count: 'exact', head: true }).eq('owner', uid).neq('status', 'removed');
      if ((count || 0) >= Number(mx || 0)) return json({ ok: false, error: 'track_full', max: mx || 0 });
      key = 'tracks/' + uid + '/' + rnd() + '.' + ext; type = AUDIO[ext];
    } else if (kind === 'voice') {   // 📋 51 큐시트 멘트 녹음 (라디오 이용권 · 6MB · 300개까지)
      if (!uid) return json({ ok: false, error: 'login' }, 401);
      if (!AUDIO[ext] || size <= 0 || size > 6 * 1024 * 1024) return json({ ok: false, error: 'file' }, 400);
      const { data: okp } = await admin.rpc('_dj_radio_ok', { p_user: uid });
      if (!okp) return json({ ok: false, error: 'need_plan' });
      const { count } = await admin.from('radio_voices').select('id', { count: 'exact', head: true }).eq('owner', uid).eq('status', 'active');
      if ((count || 0) >= 300) return json({ ok: false, error: 'voice_full' });
      key = 'voice/' + uid + '/' + rnd() + '.' + ext; type = AUDIO[ext];
    } else if (kind === 'image') {
      if (!uid) return json({ ok: false, error: 'login' }, 401);
      if (!IMG[ext] || size <= 0 || size > 2 * 1024 * 1024) return json({ ok: false, error: 'file' }, 400);
      key = 'img/' + uid + '/' + rnd() + '.' + (ext === 'jpeg' ? 'jpg' : ext); type = IMG[ext];
    } else if (kind === 'card') {
      if (!IMG[ext] || size <= 0 || size > 3 * 1024 * 1024) return json({ ok: false, error: 'file' }, 400);
      const { data: st } = await admin.from('radio_stations').select('id, cards_open').eq('slug', String(b.slug || '').toLowerCase()).maybeSingle();
      if (!st || !st.cards_open) return json({ ok: false, error: 'closed' });
      const ip = await ipKey(req), since = new Date(Date.now() - 3600e3).toISOString();
      const { count } = await admin.from('dj_search_log').select('id', { count: 'exact', head: true }).eq('ip', ip).gte('at', since).eq('cached', false);
      if ((count || 0) >= 10) return json({ ok: false, error: 'slow' });
      await admin.from('dj_search_log').insert({ ip, cached: false });
      key = 'cards/' + st.id + '/' + rnd() + '.' + (ext === 'jpeg' ? 'jpg' : ext); type = IMG[ext];
    } else return json({ ok: false, error: 'kind' }, 400);
    if (useR2) return json({ ok: true, mode: 'r2', put: await presign(key), type, url: R2.base + '/' + key, path: key });
    const { data: su, error } = await admin.storage.from('radio-media').createSignedUploadUrl(key);
    if (error || !su) { console.error('[radio-media] sb', error?.message); return json({ ok: false, error: 'store' }, 500); }
    const { data: pub } = admin.storage.from('radio-media').getPublicUrl(key);
    return json({ ok: true, mode: 'sb', path: key, token: su.token, type, url: pub.publicUrl });
  } catch (e) { console.error('[radio-media]', e); return json({ ok: false, error: 'fail' }, 500); }
});
