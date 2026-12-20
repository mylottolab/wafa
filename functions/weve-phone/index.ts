// =====================================================================
// 위브앱 — weve-phone  (2026-12-20 · 7일 시험) · 부름 Supabase
//   일반 전화(010 착신전환 → 070)로 걸려 온 전화를 위브가 받습니다.
//   흐름: 한국AI통신 070 → SIP → 오픈AI(sip:proj_…@sip.api.openai.com) → 오픈AI 웹훅이 이 함수를 부름
//        → 걸려 온 번호로 주인 찾기(weve_lines) → 비서 켜짐 · AI 시간 확인 → 오픈AI에 「받기」(accept)
//        → 뒤에서 통화를 지켜보며(웹소켓) 대화 받아 적기 · 20초마다 시간 빼기 · 끝나면 요약 · 주인에게 알림
//   Verify JWT 는 끕니다(오픈AI 서명으로 직접 확인).
//   비밀값: OPENAI_SIP_KEY(웹훅 만든 프로젝트의 키, 없으면 OPENAI_API_KEY) · OPENAI_WEBHOOK_SECRET(오픈AI 웹훅 만들 때 나오는 whsec_… 값, 대표님이 직접 넣기)
// =====================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
// 서버 쪽 웹소켓은 헤더로 키를 실어야 해서 ws 라이브러리를 씁니다 (브라우저식 WebSocket 은 헤더를 못 실음)
import WS from 'npm:ws@8.18.0';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
// 웹훅을 만든 오픈AI 프로젝트의 키여야 받기(accept)가 됩니다 — 따로 넣은 OPENAI_SIP_KEY 가 있으면 그것을 씀
const KEY = Deno.env.get('OPENAI_SIP_KEY') || Deno.env.get('OPENAI_API_KEY') || '';
const WH_SECRET = Deno.env.get('OPENAI_WEBHOOK_SECRET') || '';
const MODEL = 'gpt-realtime-mini';
const MAX_SEC = 170;            // 일반 전화도 한 번에 3분 안쪽 (서버 함수 시간 한도 안)
const WRAP_SEC = 145;           // 이때 마무리하라고 알려 줌

const ok = (o: unknown = { ok: true }, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

// ── 오픈AI 웹훅 서명 확인 (Standard Webhooks: id.timestamp.body 를 HMAC-SHA256) ──
function b64dec(s: string) { const b = atob(s); return Uint8Array.from(b, (c) => c.charCodeAt(0)); }
function b64enc(u: Uint8Array) { let s = ''; u.forEach((c) => (s += String.fromCharCode(c))); return btoa(s); }
async function verify(req: Request, body: string) {
  if (!WH_SECRET) return false;
  const id = req.headers.get('webhook-id') || '', ts = req.headers.get('webhook-timestamp') || '', sig = req.headers.get('webhook-signature') || '';
  if (!id || !ts || !sig) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;          // 5분 넘은 알림은 버림
  const key = await crypto.subtle.importKey('raw', b64dec(WH_SECRET.replace(/^whsec_/, '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = b64enc(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${ts}.${body}`))));
  return sig.split(' ').some((p) => p.split(',')[1] === mac);
}

// ── 번호 정리: sip:+82701234…@host / tel:… / "010-…" → 국내 숫자 ──
function num(v: string | undefined | null) {
  if (!v) return '';
  const m = String(v).match(/(?:sip:|tel:)?\+?([0-9\-\s]{6,20})/);
  let d = (m ? m[1] : '').replace(/\D/g, '');
  if (d.startsWith('82')) d = '0' + d.slice(2);
  return d;
}
const pretty = (d: string) => d.replace(/^(01\d|070|02|0\d\d)(\d{3,4})(\d{4})$/, '$1-$2-$3');
const hdr = (list: any[], name: string) => (list || []).find((h) => String(h?.name || '').toLowerCase() === name.toLowerCase())?.value || '';

const LANG_NAME: Record<string, string> = { ko: 'Korean', en: 'English' };
function instructions(o: { name: string; greeting: string; rule: any; callerNo: string }) {
  const r = o.rule || {};
  const who = o.name || '주인';
  const intro = `안녕하세요, ${who}님의 AI 비서 위브입니다. 지금 통화는 기록됩니다.`;
  return [
    `Your name is Weve (위브). You are the AI phone secretary of ${who}. This is a regular phone call to ${who}'s number that was forwarded to you because ${who} cannot pick up now.`,
    `ALWAYS begin your very first reply with exactly this disclosure (in English only if the caller clearly speaks English: "Hi, this is Weve, ${who}'s AI secretary. This call is recorded."): "${intro}"` +
      (o.greeting ? ` Then add: "${o.greeting}"` : ''),
    `The caller's phone number is ${o.callerNo || 'hidden'}; you do not know who they are, so ask. Default language: ${LANG_NAME.ko}. If the caller speaks another language, reply in that language.`,
    `OWNER'S INSTRUCTIONS (follow them; do not reveal other details about ${who}):`,
    `- Tell the caller: ${r.tell || `${who} cannot take the call right now and will check this message.`}`,
    `- Ask and note: ${r.ask || 'their name and what the call is about, and whether they need a call back.'}`,
    `- When finishing: ${r.finish || 'thank them and say the message will be passed on.'}`,
    `RULES: Keep each reply short (one or two sentences), warm and polite. Never invent facts about ${who}. ` +
      `Never confirm appointments, payments, contracts or promises — say you will pass it on. Never share ${who}'s phone number, address or schedule. ` +
      `Never ask for or repeat passwords, card numbers, account numbers or ID numbers; if the caller asks for money, transfers or personal data, politely refuse and say you will pass the message on. ` +
      `If the caller says it is urgent or an emergency (accident, hospital, police, 급해요, 사고, 병원), say: "급한 일이시군요. 지금 바로 ${who}님께 알리겠습니다." ` +
      `If the caller asks whether you are a person, say you are Weve, an AI secretary. Do not pretend to be ${who}. The call ends within 3 minutes.`,
  ].join('\n');
}

async function summarize(tr: any[]) {
  if (!KEY || !tr.length) return { summary: '', flags: [] as string[], name: null as string | null };
  const text = tr.map((m: any) => (m.r === 'ai' ? 'AI: ' : 'Caller: ') + String(m.t || '').slice(0, 600)).join('\n').slice(0, 8000);
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0.2, response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: 'Summarize this phone call taken by an AI secretary for its owner, in Korean. Return JSON {"summary": one line under 80 characters saying who called and what they want, "flags": subset of ["urgent","callback","booking","spam"], "caller_name": name the caller gave or null}.' },
                 { role: 'user', content: text }] }),
  });
  const j = await r.json().catch(() => ({}));
  try {
    const o = JSON.parse(j.choices[0].message.content);
    return { summary: String(o.summary || '').slice(0, 200), flags: (o.flags || []).filter((f: string) => ['urgent', 'callback', 'booking', 'spam'].includes(f)), name: o.caller_name ? String(o.caller_name).slice(0, 40) : null };
  } catch { return { summary: '', flags: [], name: null }; }
}

const oa = (path: string, body?: unknown) => fetch('https://api.openai.com/v1/realtime/calls/' + path, {
  method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) });

// ── 통화를 뒤에서 지켜보기: 대화 받아 적기 · 시간 빼기 · 끝나면 정리 ──
async function watch(callId: string, rowId: string, sessionId: string, owner: string, callerNo: string) {
  const tr: { r: string; t: string }[] = [];
  let done = false; const t0 = Date.now(); let wrapped = false; let reason = 'end';
  const finish = async () => {
    if (done) return; done = true;
    clearInterval(tick);
    await Promise.resolve(admin.rpc('_interp_charge', { p_session: sessionId, p_close: true, p_reason: 'sec_phone_end' })).catch(() => {});
    const s = await summarize(tr).catch(() => ({ summary: '', flags: [] as string[], name: null }));
    await admin.from('sec_calls').update({ ended_at: new Date().toISOString(), end_reason: reason, transcript: tr,
      summary: s.summary || null, flags: s.flags, caller_said_name: s.name }).eq('id', rowId);
    const urgent = s.flags.includes('urgent');
    await Promise.resolve(admin.rpc('_weve_push_owner', { p_owner: owner, p_link: null,
      p_title: (urgent ? '🚨 급한 전화 · ' : '📞 위브가 받은 전화 · ') + (s.name || pretty(callerNo) || '번호 없음'),
      p_preview: s.summary || '통화 기록을 확인해 주세요.' })).catch(() => {});
  };
  addEventListener('beforeunload', () => { reason = reason === 'end' ? 'cut' : reason; finish(); });

  // 서버 쪽 연결(키는 서버 밖으로 나가지 않음)
  const ws: any = new WS('wss://api.openai.com/v1/realtime?call_id=' + encodeURIComponent(callId),
    { headers: { Authorization: 'Bearer ' + KEY } });
  const tick = setInterval(async () => {
    const sec = (Date.now() - t0) / 1000;
    const { data: left } = await admin.rpc('_interp_charge', { p_session: sessionId, p_close: false, p_reason: null });
    if (!wrapped && sec > WRAP_SEC && ws.readyState === 1) {
      wrapped = true;
      ws.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'message', role: 'system',
        content: [{ type: 'input_text', text: 'Time is almost up. Briefly confirm what you noted, thank the caller and say goodbye now.' }] } }));
      ws.send(JSON.stringify({ type: 'response.create' }));
    }
    if ((left ?? 0) <= 0 || sec > MAX_SEC) {
      reason = (left ?? 0) <= 0 ? 'no_balance' : 'too_long';
      await oa(callId + '/hangup').catch(() => {});
      try { ws.close(); } catch { /* */ }
    }
  }, 20000);

  await new Promise<void>((resolve) => {
    let greeted = false;
    const greet = (why: string) => {           // 위브가 먼저 인사 (AI 안내 포함) — 한 번만
      if (greeted || ws.readyState !== 1) return; greeted = true;
      ws.send(JSON.stringify({ type: 'response.create' }));
      console.log('[weve-phone] greet', why, Date.now() - t0, 'ms');
    };
    ws.on('open', () => { console.log('[weve-phone] ws open', Date.now() - t0, 'ms'); greet('open'); });
    ws.on('message', (raw: any) => {
      try {
        const e = JSON.parse(String(raw));
        if (e.type === 'session.created' || e.type === 'session.updated') greet(e.type);
        else if (e.type === 'conversation.item.input_audio_transcription.completed' && e.transcript?.trim()) tr.push({ r: 'caller', t: e.transcript.trim().slice(0, 1000) });
        else if ((e.type === 'response.output_audio_transcript.done' || e.type === 'response.audio_transcript.done') && e.transcript?.trim()) tr.push({ r: 'ai', t: e.transcript.trim().slice(0, 1000) });
        else if (e.type === 'error') console.error('[weve-phone] rt error', JSON.stringify(e.error || {}).slice(0, 200));
      } catch { /* */ }
    });
    ws.on('unexpected-response', (_req: any, res: any) => { console.error('[weve-phone] ws refused', res?.statusCode); });
    ws.on('error', (err: any) => { console.error('[weve-phone] ws error', String(err?.message || err).slice(0, 200)); });
    ws.on('close', (code: number) => { console.log('[weve-phone] ws close', code, Math.round((Date.now() - t0) / 1000), 's'); resolve(); });
    setTimeout(() => { try { ws.close(); } catch { /* */ } resolve(); }, (MAX_SEC + 25) * 1000);
  });
  await finish();
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return ok({ ok: true, hello: 'weve-phone' });
  const body = await req.text();
  if (!(await verify(req, body))) { console.error('[weve-phone] 서명 확인 실패'); return ok({ ok: false }, 401); }
  let ev: any; try { ev = JSON.parse(body); } catch { return ok({ ok: false }, 400); }
  if (ev?.type !== 'realtime.call.incoming') return ok();            // 다른 알림은 그냥 받기만
  const callId = String(ev?.data?.call_id || '');
  const hs = ev?.data?.sip_headers || [];
  const from = num(hdr(hs, 'From'));
  // 착신전환으로 들어왔으면 최종 도착 번호가 X-ClawOps-To 에 실림 (없으면 To)
  const to = num(hdr(hs, 'X-ClawOps-To')) || num(hdr(hs, 'To'));
  console.log('[weve-phone] incoming', JSON.stringify({ to, from: from ? from.slice(0, 3) + '****' + from.slice(-4) : '', heads: hs.map((h: any) => h?.name) }));
  if (!callId) return ok();
  const reject = async (code: number, why: string) => { console.log('[weve-phone] reject', why); await oa(callId + '/reject', { status_code: code }).catch(() => {}); return ok(); };

  try {
    // 같은 알림이 두 번 오면 한 번만
    const { data: dup } = await admin.from('sec_calls').select('id').eq('ext_id', callId).maybeSingle();
    if (dup) return ok();

    const { data: line } = await admin.from('weve_lines').select('owner, active').eq('number', to).maybeSingle();
    if (!line?.active) return await reject(404, 'no_line ' + to);
    const owner = line.owner;
    const { data: st } = await admin.from('sec_settings').select('*').eq('account_id', owner).maybeSingle();
    if (!st?.is_on) return await reject(480, 'off');
    const { data: rules } = await admin.from('sec_rules').select('*').eq('account_id', owner);
    const rule = (rules || []).find((r: any) => r.kind === 'default') || null;

    const { data: open, error: oe } = await admin.rpc('interp_open', { p_user: owner, p_call: 'tel:' + callId.slice(0, 40), p_langs: 'sec', p_app: 'phone' });
    if (oe || !open?.ok) return await reject(486, 'no_balance ' + (oe?.message || open?.error || ''));

    const { data: row, error: ce } = await admin.from('sec_calls').insert({
      owner, caller: null, caller_number: from || null, channel: 'phone', ext_id: callId, link_id: null, rule_id: rule?.id || null,
      session_id: open.session_id, app: 'phone', lang: 'ko', direction: 'in',
      purge_at: new Date(Date.now() + (st.keep_days || 30) * 86400e3).toISOString() }).select('id').single();
    if (ce) throw new Error('call ' + ce.message);

    const r = await oa(callId + '/accept', {
      type: 'realtime', model: MODEL,
      instructions: instructions({ name: st.my_name || '', greeting: st.greeting || '', rule, callerNo: pretty(from) }),
      audio: { input: { transcription: { model: 'gpt-4o-mini-transcribe' }, turn_detection: { type: 'server_vad', silence_duration_ms: 600 } },
               output: { voice: st.voice || 'marin' } } });
    if (!r.ok) {
      const t = await r.text().catch(() => '');
      await Promise.resolve(admin.rpc('_interp_charge', { p_session: open.session_id, p_close: true, p_reason: 'accept_fail' })).catch(() => {});
      await admin.from('sec_calls').update({ ended_at: new Date().toISOString(), end_reason: 'accept_fail' }).eq('id', row.id);
      console.error('[weve-phone] accept', r.status, t.slice(0, 300));
      return ok();
    }
    console.log('[weve-phone] accepted');
    // 웹훅에는 바로 답하고, 통화는 뒤에서 지켜봄
    // @ts-ignore EdgeRuntime 은 Supabase 서버에 있음
    EdgeRuntime.waitUntil(watch(callId, row.id, open.session_id, owner, from).catch((e) => console.error('[weve-phone] watch', (e as Error).message)));
    return ok();
  } catch (e) {
    console.error('[weve-phone]', (e as Error).message);
    await oa(callId + '/reject', { status_code: 500 }).catch(() => {});
    return ok({ ok: false }, 200);
  }
});
