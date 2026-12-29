// =====================================================================
// 🔴 radio-live (2026-12-30) — 보이는 개인 라디오 생방송 · 전화 연결 · 부름 서버
//   Cloudflare Realtime(실시간 통화 SFU)으로 목소리를 실시간으로 주고받습니다. 목소리는 저장하지 않습니다.
//   비밀 값(Supabase → Edge Functions → Secrets):
//     CF_RT_APP_ID · CF_RT_APP_SECRET   ← Cloudflare → Realtime → SFU 앱 만들기에서 받은 값
//     CF_TURN_KEY_ID · CF_TURN_KEY_TOKEN ← (선택) Cloudflare → Realtime → TURN 키. 회사 · 학교 와이파이처럼 막힌 곳에서도 연결되게
//   ⚠ Verify JWT 끔 (청취자는 로그인 없이도 들음 · 진행자 확인은 함수 안에서)
//
//   POST { op, slug, ... }
//     ice                          → { iceServers }
//     host_on   {sdp, mid}         진행자: 마이크를 실시간 서버에 연결(생방송 켜기) → { answer }
//     host_mic  {on}               진행자: 🎙 청취자에게 내 목소리 내보내기(노래 잠시 멈춤)
//     host_off                     진행자: 생방송 끄기(전화도 끊음 · 노래 다시)
//     host_poll                    진행자: 3초마다 — 살아 있음 표시 + 걸려 온 전화 { call:{nick,state,consent} }
//     accept · air {on} · hangup   진행자: 받기 · 방송에 내보내기(청취자 동의한 경우만) · 끊기
//     call_pub  {guest, nick, consent, sdp, mid}  청취자: 다이얼로 회선을 잡은 뒤 마이크 연결 → 진행자에게 벨
//     call_end  {guest}            청취자: 끊기
//     sub       {target:'host'|'caller', guest?} 듣기 시작 → { sid, sig, offer }   (허락된 경우만)
//     answer    {sid, sig, sdp}    듣기 연결 마무리
// =====================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const APP = Deno.env.get('CF_RT_APP_ID') || '', SECRET = Deno.env.get('CF_RT_APP_SECRET') || '';
const TK = Deno.env.get('CF_TURN_KEY_ID') || '', TT = Deno.env.get('CF_TURN_KEY_TOKEN') || '';
const API = 'https://rtc.live.cloudflare.com/v1/apps/' + APP;
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
async function sign(s: string) {
  const k = await crypto.subtle.importKey('raw', enc.encode(SECRET + ':radio-live'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(s))).slice(0, 32);
}
async function cf(method: string, path: string, body?: unknown) {
  const r = await fetch(API + path, { method, headers: { Authorization: 'Bearer ' + SECRET, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.errorCode) throw new Error('cf ' + r.status + ' ' + (d.errorCode || '') + ' ' + String(d.errorDescription || '').slice(0, 80));
  return d;
}
async function iceServers() {
  const base = [{ urls: 'stun:stun.cloudflare.com:3478' }];
  if (!TK || !TT) return base;
  try {
    const r = await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/' + TK + '/credentials/generate-ice-servers', {
      method: 'POST', headers: { Authorization: 'Bearer ' + TT, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 7200 }) });
    const d = await r.json();
    if (Array.isArray(d.iceServers)) return d.iceServers.map((x: any) => ({ ...x, urls: [].concat(x.urls).filter((u: string) => !/:53\b/.test(u)) }));   // 53번은 브라우저가 막음
  } catch (_) { /* STUN 만 */ }
  return base;
}
// 내 마이크 올리기(로컬 트랙 1개) → 세션 번호 · 응답
async function publish(sdp: string, mid: string, name: string) {
  const s = await cf('POST', '/sessions/new');
  const t = await cf('POST', '/sessions/' + s.sessionId + '/tracks/new', { sessionDescription: { type: 'offer', sdp }, tracks: [{ location: 'local', mid, trackName: name }] });
  return { sid: s.sessionId as string, answer: t.sessionDescription };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (!APP || !SECRET) return json({ ok: false, error: 'not_ready' });
    const b = await req.json().catch(() => ({}));
    const op = String(b.op || ''), slug = String(b.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30);
    if (op === 'ice') return json({ ok: true, iceServers: await iceServers() });
    if (op === 'answer') {   // 듣기 연결 마무리 — 서버가 내준 세션만
      const sid = String(b.sid || '');
      if (!sid || (await sign('sub:' + sid)) !== b.sig) return json({ ok: false, error: 'bad' }, 400);
      await cf('PUT', '/sessions/' + sid + '/renegotiate', { sessionDescription: { type: 'answer', sdp: String(b.sdp || '') } });
      return json({ ok: true });
    }
    const { data: st } = await admin.from('radio_stations').select('id, owner, room, phone_open').eq('slug', slug).maybeSingle();
    if (!st) return json({ ok: false, error: 'no_station' });
    const { data: lv0 } = await admin.from('radio_live').select('*').eq('station', st.id).maybeSingle();
    const lv: any = lv0 || {};
    const live = !!(lv.is_on && lv.host_seen && Date.now() - new Date(lv.host_seen).getTime() < 30000);
    const save = async (o: Record<string, unknown>) => { await admin.from('radio_live').upsert({ station: st.id, ...o, updated_at: new Date().toISOString() }); };
    const sync = async () => { await admin.rpc('_radio_live_sync', { p_station: st.id }); };
    const clearCall = { call_guest: null, call_nick: null, call_sess: null, call_state: null, call_consent: false, call_at: null };
    const freeLine = async (g: string | null) => { if (g) await admin.from('radio_line').delete().eq('station', st.id).eq('guest', g); };

    // ── 진행자 ──
    if (op.startsWith('host_') || op === 'accept' || op === 'air' || op === 'hangup') {
      const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      const { data: u } = jwt ? await admin.auth.getUser(jwt) : { data: null } as any;
      const isOwner = !!u?.user?.id && u.user.id === st.owner;
      const callerHang = op === 'hangup' && b.guest && lv.call_guest === String(b.guest);
      if (!isOwner && !callerHang) return json({ ok: false, error: 'not_owner' }, 403);
      if (op === 'host_on') {
        const { data: okp } = await admin.rpc('_dj_radio_ok', { p_user: st.owner });
        if (!okp) return json({ ok: false, error: 'need_plan' });
        const p = await publish(String(b.sdp || ''), String(b.mid || ''), 'host');
        await save({ is_on: true, host_sess: p.sid, mic: false, host_seen: new Date().toISOString() });
        return json({ ok: true, answer: p.answer });
      }
      if (op === 'host_mic') { await save({ mic: !!b.on, host_seen: new Date().toISOString() }); await sync(); return json({ ok: true }); }
      if (op === 'host_off') { await freeLine(lv.call_guest); await save({ is_on: false, mic: false, host_sess: null, ...clearCall }); await sync(); return json({ ok: true }); }
      if (op === 'host_poll') {
        await save({ host_seen: new Date().toISOString() });
        // 벨이 1분 넘게 울리면 끊음
        if (lv.call_state === 'ring' && lv.call_at && Date.now() - new Date(lv.call_at).getTime() > 60000) { await freeLine(lv.call_guest); await save(clearCall); return json({ ok: true, on: !!lv.is_on, mic: !!lv.mic, call: null }); }
        if (lv.call_guest) await admin.from('radio_line').update({ until: new Date(Date.now() + 60000).toISOString() }).eq('station', st.id).eq('guest', lv.call_guest);   // 통화 중엔 회선 유지
        return json({ ok: true, on: !!lv.is_on, mic: !!lv.mic, call: lv.call_guest ? { nick: lv.call_nick, state: lv.call_state, consent: !!lv.call_consent } : null });
      }
      if (!lv.call_guest) return json({ ok: false, error: 'no_call' });
      if (op === 'accept') { await save({ call_state: 'talk' }); return json({ ok: true }); }
      if (op === 'air') {
        if (b.on && !lv.call_consent) return json({ ok: false, error: 'no_consent' });
        await save({ call_state: b.on ? 'air' : 'talk' }); await sync(); return json({ ok: true });
      }
      if (op === 'hangup') { await freeLine(lv.call_guest); await save(clearCall); await sync(); return json({ ok: true }); }
    }

    // ── 전화 건 청취자 ──
    const guest = String(b.guest || '').slice(0, 64);
    if (op === 'call_pub') {
      if (!live || !st.phone_open) return json({ ok: false, error: 'not_live' });
      const { data: line } = await admin.from('radio_line').select('guest, until').eq('station', st.id).maybeSingle();
      if (!line || line.guest !== guest || new Date(line.until).getTime() < Date.now()) return json({ ok: false, error: 'no_line' });   // 다이얼로 회선을 잡은 사람만
      if (lv.call_guest && lv.call_guest !== guest) return json({ ok: false, error: 'busy' });
      const p = await publish(String(b.sdp || ''), String(b.mid || ''), 'caller');
      await save({ call_guest: guest, call_nick: String(b.nick || '').slice(0, 20) || '청취자', call_sess: p.sid, call_state: 'ring', call_consent: !!b.consent, call_at: new Date().toISOString() });
      await admin.from('radio_line').update({ until: new Date(Date.now() + 90000).toISOString() }).eq('station', st.id).eq('guest', guest);
      return json({ ok: true, answer: p.answer });
    }
    if (op === 'call_end') {
      if (guest && lv.call_guest === guest) { await freeLine(guest); await save(clearCall); await sync(); }
      return json({ ok: true });
    }

    // ── 듣기 (허락된 목소리만) ──
    if (op === 'sub') {
      const target = b.target === 'caller' ? 'caller' : 'host';
      let allowed = false;
      if (target === 'host') allowed = live && !!lv.host_sess && (lv.mic || lv.call_state === 'air' || (!!guest && lv.call_guest === guest && (lv.call_state === 'talk' || lv.call_state === 'air')));
      else {
        const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
        const { data: u } = jwt ? await admin.auth.getUser(jwt) : { data: null } as any;
        allowed = live && !!lv.call_sess && (lv.call_state === 'air' || (u?.user?.id === st.owner && (lv.call_state === 'talk' || lv.call_state === 'ring')));
      }
      if (!allowed) return json({ ok: false, error: 'not_now' });
      const s = await cf('POST', '/sessions/new');
      const t = await cf('POST', '/sessions/' + s.sessionId + '/tracks/new', { tracks: [{ location: 'remote', sessionId: target === 'host' ? lv.host_sess : lv.call_sess, trackName: target }] });
      return json({ ok: true, sid: s.sessionId, sig: await sign('sub:' + s.sessionId), offer: t.sessionDescription, renego: !!t.requiresImmediateRenegotiation });
    }
    return json({ ok: false, error: 'op' }, 400);
  } catch (e) {
    console.error('[radio-live]', String((e as Error).message || e).slice(0, 200));
    return json({ ok: false, error: 'fail' });
  }
});
