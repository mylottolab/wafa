// =====================================================================
// 위브앱 — weve-phone  (2026-12-20 · 7일 시험) · 부름 Supabase
//   ① AI 수신비서: 일반 전화(010 착신전환 → 070)로 걸려 온 전화를 위브가 받습니다.
//   ② AI 송신비서: 손님 몫 070으로 상대에게 걸어 위브가 용건을 전합니다(sql/22 · act 'dial').
//      [지금 걸기]/1분 타이머 → 한국AI통신 발신 API → 상대가 받으면 ?kat=vml 이 <Dial><Sip> 로 오픈AI 연결
//      → 같은 오픈AI 웹훅이 오는데, 「건 전화」 표(bridging)와 맞춰 보고 용건 지시문으로 받음
//      비밀값 추가: KAT_API_KEY(한국AI통신 API 키) · KAT_ACCOUNT_ID(AC… 계정 ID)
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

const LANG_NAME: Record<string, string> = { ko: 'Korean', en: 'English', ja: 'Japanese', 'zh-Hans': 'Simplified Chinese', 'zh-Hant': 'Traditional Chinese', es: 'Spanish', fr: 'French', de: 'German', pt: 'Portuguese', ru: 'Russian', ar: 'Arabic', hi: 'Hindi', vi: 'Vietnamese', th: 'Thai', id: 'Indonesian', it: 'Italian' };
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

function instructionsOut(o: { name: string; topic: string; toName: string; allow?: string; ulang?: string }) {
  const who = o.name || '주인';
  const intro = `안녕하세요, ${who}님의 AI 비서 위브입니다. ${who}님 대신 전화드렸어요. 지금 통화는 기록됩니다.`;
  return [
    `Your name is Weve (위브). You are the AI phone secretary of ${who}. You placed this regular phone call on ${who}'s behalf to ${o.toName || 'a person ' + who + ' asked you to call'}. The person just answered.`,
    `ALWAYS begin your very first reply with exactly this disclosure: "${intro}" Then, if they seem unsure, add that the call shows a 070 number because it is ${who}'s Weve line.`,
    `Default language: Korean. If the person speaks another language, reply in that language.`,
    `${who}'S INSTRUCTIONS FOR THIS CALL (deliver it, ask what it asks, note the answers): ${o.topic}`,
    // 🌱 2026-12-27 승인 카드: 말해도 되는 것만 · 다른 나라 말로 부탁한 분도 상대에게는 한국어로
    `FACTS ${who} APPROVED YOU TO SHARE IF NEEDED (share nothing else about ${who}; for anything else say you will check with ${who}): ${o.allow || 'only the name ' + who + ' and the purpose above'}.` +
      (o.ulang && o.ulang !== 'ko' ? ` ${who} asked you in another language, but the person you called speaks Korean, so speak natural Korean to them.` : ''),
    `RULES: Keep each reply short (one or two sentences), warm and polite. Stay on the purpose above; do not sell, advertise, survey or start other topics. Never invent facts about ${who}. ` +
      `Never confirm payments, contracts, money transfers or legal promises, and never ask for passwords, card, account or ID numbers or other sensitive personal data. ` +
      `If asked something you were not told, say you will pass it on to ${who}. If the person is busy, annoyed or asks you to stop, apologize, say ${who} will contact them directly, and end politely. ` +
      `If you reach voicemail or an automated answering message, leave one short message with the purpose and say ${who} will call back, then stop. ` +
      `If asked whether you are a person, say you are Weve, an AI secretary. Do not pretend to be ${who}. When the purpose is done, summarize the answer in one sentence, thank them and say goodbye. The call ends within 3 minutes.`,
  ].join('\n');
}

async function summarize(tr: any[], out = false, ulang = 'ko', task = '') {
  if (!KEY || !tr.length) return { summary: '', flags: [] as string[], name: null as string | null };
  const text = tr.map((m: any) => (m.r === 'ai' ? 'AI: ' : 'Caller: ') + String(m.t || '').slice(0, 600)).join('\n').slice(0, 8000);
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0.2, response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: out ? 'An AI secretary MADE this phone call for its owner. The owner\'s task was: "' + String(task || '').slice(0, 400) + '". ' +
                 'Write the result for the owner in ' + (LANG_NAME[ulang] || 'Korean') + '. Return JSON {"summary": "<label1>: <what was delivered or asked, in plain words> · <label2>: <the other person\'s actual answer, short, quoting key words>", ' +
                 '"flags": subset of ["urgent","callback","booking","spam"], "caller_name": the other person\'s name if they gave one, else null}. ' +
                 'Use these labels translated naturally into that language — Korean: "✅ 전달함" and "🗣 상대 답"; if the task could not be done use "⚠️ 전하지 못함" with the reason (no answer, voicemail, hung up, refused). ' +
                 'If the other person gave no real answer, write label2 as "답 없음" (in that language). Never write "decided to" or describe what the AI decided; describe what was said. Keep the whole summary under 120 characters. Do not invent anything.' : 'Summarize this phone call taken by an AI secretary for its owner, in Korean. Return JSON {"summary": one line under 80 characters saying who called and what they want, "flags": subset of ["urgent","callback","booking","spam"], "caller_name": name the caller gave or null}.' },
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
async function watch(callId: string, rowId: string, sessionId: string, owner: string, callerNo: string, job: any = null) {
  const tr: { r: string; t: string }[] = [];
  let done = false; const t0 = Date.now(); let wrapped = false; let reason = 'end';
  const finish = async () => {
    if (done) return; done = true;
    clearInterval(tick);
    await Promise.resolve(admin.rpc('_interp_charge', { p_session: sessionId, p_close: true, p_reason: 'sec_phone_end' })).catch(() => {});
    const s = await summarize(tr, !!job, (job && job.ulang) || 'ko', (job && (job.req_text || job.topic)) || '').catch(() => ({ summary: '', flags: [] as string[], name: null }));
    await admin.from('sec_calls').update({ ended_at: new Date().toISOString(), end_reason: reason, transcript: tr,
      summary: s.summary || null, flags: s.flags, caller_said_name: s.name }).eq('id', rowId);
    const urgent = s.flags.includes('urgent');
    if (job) {
      await admin.from('weve_sched').update({ status: 'done', note: (s.summary || '통화를 마쳤어요').slice(0, 200), done_at: new Date().toISOString() }).eq('id', job.id);
      await groupCheck(job.id).catch((e) => console.warn('[weve-phone] group', String(e).slice(0, 120)));
      await Promise.resolve(admin.rpc('_weve_push_owner', { p_owner: owner, p_link: null,
        p_title: '📤 위브가 건 전화 · ' + (job.to_name || pretty(callerNo)), p_preview: s.summary || '통화 기록을 확인해 주세요.' })).catch(() => {});
    } else {
      await Promise.resolve(admin.rpc('_weve_push_owner', { p_owner: owner, p_link: null,
        p_title: (urgent ? '🚨 급한 전화 · ' : '📞 위브가 받은 전화 · ') + (s.name || pretty(callerNo) || '번호 없음'),
        p_preview: s.summary || '통화 기록을 확인해 주세요.' })).catch(() => {});
    }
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

// ── 한국AI통신 쪽 (송신비서) ─────────────────────────────────────────
const FN_URL = (Deno.env.get('SUPABASE_URL') || '') + '/functions/v1/weve-phone';
const KAT_KEY = Deno.env.get('KAT_API_KEY') || '';
const KAT_ACC = Deno.env.get('KAT_ACCOUNT_ID') || '';
const PROJ = Deno.env.get('OPENAI_PROJECT_ID') || 'proj_KxYn8lzWKqihiDwhQmNNDdCb';
const xml = (s: string) => new Response('<?xml version="1.0" encoding="UTF-8"?>' + s, { headers: { 'Content-Type': 'application/xml' } });
const failJob = async (id: string, note: string, status = 'fail') => {
  const r = await admin.from('weve_sched').update({ status, note, done_at: new Date().toISOString() }).eq('id', id);
  await groupCheck(id).catch((e) => console.warn('[weve-phone] group', String(e).slice(0, 120)));
  return r;
};
// 2026-12-28 「여러 곳 물어보기」: 묶음의 전화가 모두 끝나면 답을 한 장으로 비교해 주인에게 알림
async function groupCheck(jobId: string) {
  const { data: j } = await admin.from('weve_sched').select('grp, owner').eq('id', jobId).maybeSingle();
  if (!j || !j.grp) return;
  const { data: all } = await admin.from('weve_sched').select('to_name, to_number, status, note').eq('grp', j.grp).order('run_at');
  if (!all || all.some((x: any) => ['wait', 'dialing', 'bridging', 'talking'].includes(x.status))) return;
  const { data: g } = await admin.from('weve_tel_groups').update({ done_at: new Date().toISOString() }).eq('id', j.grp).is('done_at', null).select('*').maybeSingle();
  if (!g) return;   // 이미 다른 쪽에서 정리함
  const lines = all.map((x: any, i: number) => `${i + 1}. ${x.to_name || pretty(x.to_number)} — [${x.status}] ${x.note || ''}`).join('\n');
  let summary = '';
  if (KEY) {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0.2, messages: [
        { role: 'system', content: 'An AI secretary called several places for its owner with the same question: "' + String(g.topic || '').slice(0, 400) + '". ' +
          'Below are the results of each call. Write a short comparison for the owner in ' + (LANG_NAME[g.ulang] || 'Korean') + ': one line per place with the key facts they gave (price, date, availability, conditions), ' +
          'then one final line starting with "👉" that says which place best fits the request, only if the answers make it clear; otherwise say what is still unclear. ' +
          'Use only what is written in the results. Do not invent prices or facts. Under 400 characters. Plain text, no markdown.' },
        { role: 'user', content: lines }] }) }).catch(() => null);
    const jr = r && r.ok ? await r.json().catch(() => null) : null;
    summary = String(jr?.choices?.[0]?.message?.content || '').trim().slice(0, 600);
  }
  if (!summary) summary = lines.slice(0, 600);
  await admin.from('weve_tel_groups').update({ summary }).eq('id', g.id);
  await Promise.resolve(admin.rpc('_weve_push_owner', { p_owner: g.owner, p_link: null, p_title: '📊 여러 곳 물어본 결과', p_preview: summary.slice(0, 180) })).catch(() => {});
}

// [지금 걸기] · 1분 타이머: 때가 된 예약 하나를 「거는 중」으로 잡고 한국AI통신에 발신 요청
// ☎️ 2026-12-28 「위브에게 무엇이든 물어보세요」 — 누구나 거는 번호 · 날씨는 기상청 단기예보 (wafa/sql/43_weve_qa.sql)
const KMA_KEY = Deno.env.get('KMA_SERVICE_KEY') || '';
const KAKAO_KEY = Deno.env.get('KAKAO_REST_KEY') || '';
async function qaLines(): Promise<string[]> {
  const { data } = await admin.from('weve_conf').select('v').eq('k', 'qa_lines').maybeSingle();
  return String(data?.v || '').replace(/\s/g, '').split(',').filter((x) => /^0\d{8,10}$|^1\d{7}$/.test(x));
}
// 카카오 키가 없을 때 알아듣는 곳 (시청 · 구청 근처 좌표)
const PLACES: [string, number, number][] = [
  ['서울', 37.5665, 126.978], ['강남', 37.5172, 127.0473], ['부산', 35.1796, 129.0756], ['해운대', 35.1631, 129.1636], ['대구', 35.8714, 128.6014],
  ['인천', 37.4563, 126.7052], ['광주', 35.1595, 126.8526], ['대전', 36.3504, 127.3845], ['울산', 35.5384, 129.3114], ['세종', 36.48, 127.289],
  ['수원', 37.2636, 127.0286], ['성남', 37.42, 127.1267], ['분당', 37.3827, 127.1189], ['용인', 37.2411, 127.1776], ['수지', 37.322, 127.098],
  ['고양', 37.6584, 126.832], ['일산', 37.6584, 126.77], ['부천', 37.5034, 126.766], ['안산', 37.3219, 126.8309], ['안양', 37.3943, 126.9568],
  ['화성', 37.1995, 126.8312], ['평택', 36.9921, 127.1129], ['의정부', 37.7381, 127.0337], ['파주', 37.76, 126.78], ['김포', 37.6153, 126.7156],
  ['남양주', 37.636, 127.2165], ['시흥', 37.38, 126.803], ['광명', 37.4786, 126.8646], ['하남', 37.5393, 127.2148], ['오산', 37.1498, 127.0772],
  ['이천', 37.272, 127.435], ['양주', 37.7853, 127.0458], ['춘천', 37.8813, 127.7298], ['원주', 37.3422, 127.9202], ['강릉', 37.7519, 128.8761],
  ['속초', 38.207, 128.5918], ['청주', 36.6424, 127.489], ['충주', 36.991, 127.9259], ['천안', 36.8151, 127.1139], ['아산', 36.7898, 127.0018],
  ['전주', 35.8242, 127.148], ['군산', 35.9676, 126.7369], ['익산', 35.9483, 126.9577], ['목포', 34.8118, 126.3922], ['여수', 34.7604, 127.6622],
  ['순천', 34.9507, 127.4872], ['포항', 36.019, 129.3435], ['경주', 35.8562, 129.2247], ['구미', 36.1195, 128.3446], ['안동', 36.5684, 128.7294],
  ['창원', 35.228, 128.6811], ['김해', 35.2285, 128.8894], ['진주', 35.18, 128.1076], ['통영', 34.8544, 128.4331], ['거제', 34.8806, 128.6211],
  ['서귀포', 33.2541, 126.56], ['제주', 33.4996, 126.5312],
];
async function geocode(place: string): Promise<{ name: string; lat: number; lon: number } | null> {
  const q = String(place || '').trim().slice(0, 40);
  if (!q) return null;
  if (KAKAO_KEY) {
    for (const kind of ['address', 'keyword']) {
      try {
        const r = await fetch(`https://dapi.kakao.com/v2/local/search/${kind}.json?size=1&query=` + encodeURIComponent(q), { headers: { Authorization: 'KakaoAK ' + KAKAO_KEY } });
        const j = r.ok ? await r.json() : null; const d = j?.documents?.[0];
        if (d) return { name: d.address_name || d.place_name || q, lat: +d.y, lon: +d.x };
      } catch { /* */ }
    }
  }
  const s = q.replace(/\s/g, '');
  const hit = PLACES.filter(([n]) => s.includes(n)).sort((a, b) => b[0].length - a[0].length)[0];
  return hit ? { name: hit[0], lat: hit[1], lon: hit[2] } : null;
}
// 위경도 → 기상청 격자 (기상청 공개 변환식)
function grid(lat: number, lon: number) {
  const RE = 6371.00877 / 5.0, D = Math.PI / 180, s1 = 30 * D, s2 = 60 * D, olon = 126 * D, olat = 38 * D;
  let sn = Math.tan(Math.PI * 0.25 + s2 * 0.5) / Math.tan(Math.PI * 0.25 + s1 * 0.5); sn = Math.log(Math.cos(s1) / Math.cos(s2)) / Math.log(sn);
  let sf = Math.tan(Math.PI * 0.25 + s1 * 0.5); sf = Math.pow(sf, sn) * Math.cos(s1) / sn;
  let ro = Math.tan(Math.PI * 0.25 + olat * 0.5); ro = RE * sf / Math.pow(ro, sn);
  let ra = Math.tan(Math.PI * 0.25 + lat * D * 0.5); ra = RE * sf / Math.pow(ra, sn);
  let th = lon * D - olon; if (th > Math.PI) th -= 2 * Math.PI; if (th < -Math.PI) th += 2 * Math.PI; th *= sn;
  return { nx: Math.floor(ra * Math.sin(th) + 43 + 0.5), ny: Math.floor(ro - ra * Math.cos(th) + 136 + 0.5) };
}
const kst = (ms = Date.now()) => new Date(ms + 9 * 3600e3);
const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, '');
async function kma(op: string, base: Date, hhmm: string, g: { nx: number; ny: number }) {
  const key = KMA_KEY.includes('%') ? KMA_KEY : encodeURIComponent(KMA_KEY);
  const u = `https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/${op}?serviceKey=${key}&pageNo=1&numOfRows=1000&dataType=JSON&base_date=${ymd(base)}&base_time=${hhmm}&nx=${g.nx}&ny=${g.ny}`;
  const r = await fetch(u); const t = await r.text();
  let j: any = null; try { j = JSON.parse(t); } catch { throw new Error('kma ' + t.slice(0, 80)); }
  return (j?.response?.body?.items?.item || []) as any[];
}
const SKY: Record<string, string> = { '1': '맑음', '3': '구름 많음', '4': '흐림' };
const PTY: Record<string, string> = { '0': '', '1': '비', '2': '비나 눈', '3': '눈', '4': '소나기', '5': '빗방울', '6': '빗방울·눈날림', '7': '눈날림' };
async function weather(place: string, day = 'today') {
  if (!KMA_KEY) return { ok: false, error: '날씨 서비스가 아직 준비 중이에요.' };
  const g0 = await geocode(place);
  if (!g0) return { ok: false, error: '그 지역을 찾지 못했어요. 시나 구 이름으로 다시 말씀해 주세요.' };
  const g = grid(g0.lat, g0.lon), now = kst();
  // 단기예보: 02·05·08·11·14·17·20·23시 발표(10분 뒤부터)
  const slots = [2, 5, 8, 11, 14, 17, 20, 23];
  const mins = now.getUTCHours() * 60 + now.getUTCMinutes();
  let bh = slots.filter((h) => h * 60 + 10 <= mins).pop(); let bd = now;
  if (bh === undefined) { bh = 23; bd = kst(Date.now() - 86400e3); }
  const items = await kma('getVilageFcst', bd, String(bh).padStart(2, '0') + '00', g);
  const off = day === 'tomorrow' ? 1 : day === 'day_after' ? 2 : 0;
  const want = ymd(kst(Date.now() + off * 86400e3));
  const at = items.filter((x) => x.fcstDate === want);
  if (!at.length) return { ok: false, error: '그날 예보가 아직 없어요.' };
  const v = (cat: string, from = 0, to = 2400) => at.filter((x) => x.category === cat && +x.fcstTime >= from && +x.fcstTime < to).map((x) => x.fcstValue);
  const nums = (a: string[]) => a.map(Number).filter((n) => !isNaN(n));
  const tmp = nums(v('TMP'));
  const part = (from: number, to: number) => {
    const sky = v('SKY', from, to), pty = v('PTY', from, to).filter((p) => p !== '0'), pop = nums(v('POP', from, to));
    const mode = (a: string[]) => a.sort((x, y) => a.filter((z) => z === y).length - a.filter((z) => z === x).length)[0];
    return sky.length ? { sky: SKY[mode([...sky])] || '', rain: pty.length ? PTY[mode([...pty])] : '', pop_max: pop.length ? Math.max(...pop) : null } : null;
  };
  const out: any = { ok: true, place: g0.name, date: want.slice(4, 6) + '월 ' + want.slice(6) + '일',
    min: nums(v('TMN'))[0] ?? (tmp.length ? Math.min(...tmp) : null), max: nums(v('TMX'))[0] ?? (tmp.length ? Math.max(...tmp) : null),
    morning: part(600, 1200), afternoon: part(1200, 1800), evening: part(1800, 2400) };
  const wind = nums(v('WSD')); if (wind.length) out.wind_max_ms = Math.max(...wind);
  if (off === 0) {   // 지금 기온: 초단기실황 (매시 40분 이후 그 시각 자료)
    try {
      const b = kst(Date.now() - (now.getUTCMinutes() < 40 ? 3600e3 : 0));
      const n = await kma('getUltraSrtNcst', b, String(b.getUTCHours()).padStart(2, '0') + '00', g);
      const f = (c: string) => n.find((x) => x.category === c)?.obsrValue;
      out.now = { temp: f('T1H') != null ? Number(f('T1H')) : null, rain_1h_mm: f('RN1') ?? null, precip: PTY[String(f('PTY') ?? '0')] || '', humidity: f('REH') ?? null };
    } catch { /* 실황이 없어도 예보로 답함 */ }
  }
  return out;
}
function instructionsQA(o: { region?: string | null; warn: boolean; leftCalls: number; callMin: number }) {
  const d = kst(), wd = '일월화수목금토'[d.getUTCDay()];
  return [
    `You are Weve (위브), the "ask me anything" phone line run by 위브앱솔루션 (WeaveApp Solution) in Korea. Speak warm, natural Korean unless the caller speaks another language — then answer in that language.`,
    `Today is ${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()} (${wd}요일), Korea time ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}.`,
    `First words: "안녕하세요, 위브에게 무엇이든 물어보세요입니다. 저는 AI이고, 더 나은 답을 위해 통화 내용이 기록돼요. 무엇이 궁금하세요?"` +
      (o.warn ? ` Then add one short sentence: "오늘 많은 분들이 이용하고 계셔서, 짧게 이용해 주시면 더 많은 분이 쓰실 수 있어요."` : ''),
    `You help with everyday questions: weather, general knowledge, how-to and recipes, spelling and Korean/English expressions, simple math and unit conversion, health and safety basics, friendly small talk, short stories or riddles.`,
    `WEATHER: always use the get_weather tool for weather; never guess. If you do not know the place, ask "어느 지역 날씨를 알려 드릴까요?"` +
      (o.region ? ` This caller asked about "${o.region}" last time — offer it first: "지난번처럼 ${o.region} 날씨 알려 드릴까요?"` : '') +
      ` Read the result naturally in 2–3 short sentences (now/low/high, sky, rain chance, whether to bring an umbrella or a warm coat).`,
    `You have no live internet except the weather tool. For news, stock prices, sports scores, traffic, store hours or anything happening now, say honestly that you cannot check live information on this line.`,
    `Medical, legal, tax or investment questions: give general information only and recommend a professional. Emergencies (fire, crime, someone hurt, thoughts of self-harm): tell them to call 119 or 112 right away (for crisis counseling 109), calmly and first.`,
    `Never ask for or repeat personal data (resident number, card, account, passwords). Do not sell anything. Keep each answer short — this is a phone call; at most 3–4 sentences, then let them talk.`,
    `The call can last up to about ${o.callMin} minutes.` + (o.leftCalls <= 0 ? ' This is their last free call today on this line.' : ''),
    `When the caller is done, or near the end, say goodbye warmly and add once: "위브와 더 길게 이야기하시려면 중고폰 부활이나 와파 앱에서 위브를 만나 보세요."`,
  ].join('\n');
}
const QA_TOOLS = [{ type: 'function', name: 'get_weather', description: 'Korean weather forecast from the Korea Meteorological Administration for a place in Korea.',
  parameters: { type: 'object', properties: { place: { type: 'string', description: 'Place in Korea as the caller said it, e.g. 수원, 용인 수지, 부산 해운대, 제주' },
    day: { type: 'string', enum: ['today', 'tomorrow', 'day_after'], description: 'today, tomorrow or the day after tomorrow' } }, required: ['place'] } }];
async function acceptQA(callId: string, from: string, to: string) {
  const { data: o } = await admin.rpc('_weve_qa_open', { p_ext: callId, p_from: from || '', p_line: to });
  const turned = !o?.ok;
  const ins = turned
    ? `You are Weve. Say only, warmly in Korean: "${o?.why === 'caller_full' ? '오늘은 이 번호로 이용하실 수 있는 통화를 모두 쓰셨어요. 내일 다시 걸어 주세요.' : '오늘은 이용하시는 분이 많아 상담을 마감했어요. 내일 다시 걸어 주세요.'} 위브와 더 이야기하시려면 중고폰 부활이나 와파 앱에서 만나 보세요. 감사합니다." Then stop talking.`
    : instructionsQA({ region: o?.region, warn: !!o?.warn, leftCalls: o?.left_calls ?? 0, callMin: Math.round((o?.call_sec || 300) / 60) });
  const r = await oa(callId + '/accept', { type: 'realtime', model: MODEL, instructions: ins, ...(turned ? {} : { tools: QA_TOOLS, tool_choice: 'auto' }),
    audio: { input: { transcription: { model: 'gpt-4o-mini-transcribe' }, turn_detection: { type: 'server_vad', silence_duration_ms: 600 } }, output: { voice: 'marin' } } });
  if (!r.ok) { console.error('[weve-phone] qa accept', r.status, (await r.text().catch(() => '')).slice(0, 200)); return ok(); }
  // @ts-ignore EdgeRuntime 은 Supabase 서버에 있음
  EdgeRuntime.waitUntil(watchQA(callId, turned ? 25 : (o?.call_sec || 300)).catch((e) => console.error('[weve-phone] qa watch', (e as Error).message)));
  return ok();
}
async function watchQA(callId: string, maxSec: number) {
  const tr: { r: string; t: string }[] = []; const t0 = Date.now(); let done = false, wrapped = false, region = '';
  const ws: any = new WS('wss://api.openai.com/v1/realtime?call_id=' + encodeURIComponent(callId), { headers: { Authorization: 'Bearer ' + KEY } });
  const say = (text: string) => { if (ws.readyState !== 1) return;
    ws.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'message', role: 'system', content: [{ type: 'input_text', text }] } }));
    ws.send(JSON.stringify({ type: 'response.create' })); };
  const tick = setInterval(async () => {
    const sec = (Date.now() - t0) / 1000;
    if (!wrapped && sec > maxSec - 30 && maxSec > 60) { wrapped = true; say('Time is almost up. Answer briefly, then say goodbye warmly now.'); }
    if (sec > maxSec) { await oa(callId + '/hangup').catch(() => {}); try { ws.close(); } catch { /* */ } }
  }, 5000);
  const finish = async () => {
    if (done) return; done = true; clearInterval(tick);
    let summary = '';
    if (KEY && tr.length) {
      const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0.2, messages: [
          { role: 'system', content: 'In Korean, under 80 characters, list what the caller asked about on this phone line (topics only, no personal data).' },
          { role: 'user', content: tr.map((m) => (m.r === 'ai' ? 'AI: ' : 'Caller: ') + m.t).join('\n').slice(0, 6000) }] }) }).catch(() => null);
      const j = r && r.ok ? await r.json().catch(() => null) : null; summary = String(j?.choices?.[0]?.message?.content || '').trim();
    }
    await Promise.resolve(admin.rpc('_weve_qa_close', { p_ext: callId, p_tr: tr, p_summary: summary, p_region: region })).catch(() => {});
  };
  await new Promise<void>((resolve) => {
    let greeted = false;
    const greet = () => { if (greeted || ws.readyState !== 1) return; greeted = true; ws.send(JSON.stringify({ type: 'response.create' })); };
    ws.on('open', greet);
    ws.on('message', async (raw: any) => {
      try {
        const e = JSON.parse(String(raw));
        if (e.type === 'session.created' || e.type === 'session.updated') greet();
        else if (e.type === 'conversation.item.input_audio_transcription.completed' && e.transcript?.trim()) tr.push({ r: 'caller', t: e.transcript.trim().slice(0, 1000) });
        else if ((e.type === 'response.output_audio_transcript.done' || e.type === 'response.audio_transcript.done') && e.transcript?.trim()) tr.push({ r: 'ai', t: e.transcript.trim().slice(0, 1000) });
        else if (e.type === 'response.function_call_arguments.done' && e.name === 'get_weather') {
          let a: any = {}; try { a = JSON.parse(e.arguments || '{}'); } catch { /* */ }
          const w = await weather(String(a.place || ''), String(a.day || 'today')).catch((x) => ({ ok: false, error: '날씨를 가져오지 못했어요.', why: String(x).slice(0, 60) }));
          if ((w as any).ok) region = String(a.place || '').slice(0, 30);
          ws.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: e.call_id, output: JSON.stringify(w) } }));
          ws.send(JSON.stringify({ type: 'response.create' }));
        } else if (e.type === 'error') console.error('[weve-phone] qa rt error', JSON.stringify(e.error || {}).slice(0, 200));
      } catch { /* */ }
    });
    ws.on('close', () => resolve()); ws.on('error', () => resolve());
  });
  await finish();
}

// 🎧 2026-12-28 고객센터 대기 대신하기 (wafa/sql/44_weve_hold.sql)
async function holdMaxSec() {
  const { data } = await admin.from('weve_conf').select('v').eq('k', 'hold_max_min').maybeSingle();
  return Math.max(5, Math.min(40, Number(data?.v || 20))) * 60;
}
// 「2,1,0」 → 안내가 나올 때까지 6초 기다리고, 번호마다 3초 간격 (W = 1초)
const holdDigits = (d: string) => d ? 'WWWWWW' + d.replace(/[^0-9*#]/g, '').split('').join('WWW') : '';
function instructionsHold(o: { name: string; center: string }) {
  const who = o.name || '고객';
  return [
    `You are Weve, an AI phone secretary waiting on hold at "${o.center}" (a customer service center) for ${who}.`,
    `Stay completely silent while you hear ringing, hold music or recorded announcements. Do not answer recordings. Only speak when the system tells you to.`,
    `When the system says a live human agent is on the line, say exactly in Korean: "안녕하세요, 저는 ${who}님의 AI 비서 위브입니다. ${who}님을 바로 연결해 드릴게요. 잠시만 기다려 주세요." and then immediately call the transfer_to_owner tool.`,
    `Never give personal information, passwords, card or account numbers. Do not try to handle the request yourself.`,
  ].join('\n');
}
const HOLD_TOOLS = [{ type: 'function', name: 'transfer_to_owner', description: 'Transfer this call to the owner now that a live human agent has answered.', parameters: { type: 'object', properties: {} } }];
async function holdJudge(lines: string[]): Promise<{ state: string; say?: string }> {
  if (!KEY) return { state: 'wait' };
  const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0, response_format: { type: 'json_object' }, messages: [
      { role: 'system', content: 'You hear the other side of a phone call to a Korean customer service center (speech-to-text, may be noisy). ' +
        'Decide: "human" if a live human agent is now speaking to us (e.g. "네, 상담원 ○○○입니다, 무엇을 도와드릴까요"); ' +
        '"say" if an automated voice menu asks the caller to SAY something to reach an agent (then give the shortest word, e.g. "상담원"); ' +
        'otherwise "wait" (recordings, hold music, ads, "잠시만 기다려 주십시오", key-press menus). Return JSON {"state":"human|say|wait","say":"..."}' },
      { role: 'user', content: lines.slice(-3).join('\n') }] }) }).catch(() => null);
  const j = r && r.ok ? await r.json().catch(() => null) : null;
  try { return JSON.parse(j?.choices?.[0]?.message?.content || '{}'); } catch { return { state: 'wait' }; }
}
async function watchHold(callId: string, rowId: string, sessionId: string, job: any, myName: string) {
  const tr: { r: string; t: string }[] = []; const t0 = Date.now(); let done = false, human = false, referred = false, said = 0, judging = false;
  const maxSec = (await holdMaxSec()) + 60;
  const ws: any = new WS('wss://api.openai.com/v1/realtime?call_id=' + encodeURIComponent(callId), { headers: { Authorization: 'Bearer ' + KEY } });
  const sys = (text: string) => { if (ws.readyState !== 1) return;
    ws.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'message', role: 'system', content: [{ type: 'input_text', text }] } }));
    ws.send(JSON.stringify({ type: 'response.create' })); };
  const tick = setInterval(async () => {
    if (!human) await Promise.resolve(admin.rpc('_interp_hold_half', { p_session: sessionId })).catch(() => {});   // 기다리는 동안 반값
    const { data: left } = await admin.rpc('_interp_charge', { p_session: sessionId, p_close: false, p_reason: null });
    if ((left ?? 0) <= 0 || (Date.now() - t0) / 1000 > maxSec) {
      await admin.from('weve_sched').update({ hold_state: 'gave_up' }).eq('id', job.id).eq('hold_state', 'waiting');
      await oa(callId + '/hangup').catch(() => {}); try { ws.close(); } catch { /* */ }
    }
  }, 20000);
  const transfer = async () => {
    if (referred) return; referred = true;
    const to = String(job.hold_to || ''), e164 = 'tel:+82' + to.replace(/^0/, '');
    const r = await oa(callId + '/refer', { target_uri: e164 }).catch(() => null);
    console.log('[weve-phone] hold refer', job.id, r?.status);
    if (!r || !r.ok) {
      sys('Transfer failed. Say in Korean: "죄송합니다, 연결이 어려워 고객님께서 직접 다시 연락드리겠습니다. 감사합니다." and stop.');
      await admin.from('weve_sched').update({ hold_state: 'gave_up' }).eq('id', job.id);
      await Promise.resolve(admin.rpc('_weve_push_owner', { p_owner: job.owner, p_link: null, p_title: '🎧 상담원이 받았지만 연결하지 못했어요', p_preview: (job.to_name || pretty(job.to_number)) + ' · 직접 다시 걸어 주세요.' })).catch(() => {});
    }
  };
  await new Promise<void>((resolve) => {
    ws.on('message', async (raw: any) => {
      try {
        const e = JSON.parse(String(raw));
        if (e.type === 'conversation.item.input_audio_transcription.completed' && e.transcript?.trim()) {
          const t = e.transcript.trim().slice(0, 600); tr.push({ r: 'caller', t });
          if (human || judging || t.length < 4) return;
          judging = true;
          const v = await holdJudge(tr.filter((x) => x.r === 'caller').map((x) => x.t)).finally(() => { judging = false; });
          if (v.state === 'human' && !human) {
            human = true;
            await admin.from('weve_sched').update({ hold_state: 'human' }).eq('id', job.id);
            await Promise.resolve(admin.rpc('_weve_push_owner', { p_owner: job.owner, p_link: null, p_title: '🎧 상담원이 받았어요 — 곧 전화가 가요', p_preview: (job.to_name || pretty(job.to_number)) + ' · 070으로 오는 전화를 받아 주세요.' })).catch(() => {});
            sys('A live human agent is on the line now. Greet them and transfer as instructed.');
          } else if (v.state === 'say' && v.say && said < 3) {
            said++; sys(`An automated menu asks to say a word. Say only: "${String(v.say).slice(0, 20)}" — nothing else.`);
          }
        } else if ((e.type === 'response.output_audio_transcript.done' || e.type === 'response.audio_transcript.done') && e.transcript?.trim()) tr.push({ r: 'ai', t: e.transcript.trim().slice(0, 600) });
        else if (e.type === 'response.function_call_arguments.done' && e.name === 'transfer_to_owner') {
          ws.send(JSON.stringify({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: e.call_id, output: '{"ok":true}' } }));
          await transfer();
        } else if (e.type === 'error') console.error('[weve-phone] hold rt error', JSON.stringify(e.error || {}).slice(0, 200));
      } catch { /* */ }
    });
    ws.on('close', () => resolve()); ws.on('error', () => resolve());
  });
  if (done) return; done = true; clearInterval(tick);
  await Promise.resolve(admin.rpc('_interp_charge', { p_session: sessionId, p_close: true, p_reason: 'hold_end' })).catch(() => {});
  const { data: jj } = await admin.from('weve_sched').select('hold_state, status').eq('id', job.id).maybeSingle();
  const st = jj?.hold_state || 'gave_up';
  const note = st === 'transferred' ? '상담원과 연결해 드렸어요' : st === 'human' ? '상담원이 받았지만 연결 중에 끊겼어요' : '정한 시간 안에 상담원이 받지 않았어요';
  await admin.from('sec_calls').update({ ended_at: new Date().toISOString(), end_reason: st, transcript: tr, summary: note }).eq('id', rowId);
  if (['dialing', 'bridging', 'talking'].includes(String(jj?.status))) {
    await admin.from('weve_sched').update({ status: st === 'transferred' ? 'done' : 'fail', note, done_at: new Date().toISOString() }).eq('id', job.id);
    if (st !== 'transferred') await Promise.resolve(admin.rpc('_weve_push_owner', { p_owner: job.owner, p_link: null, p_title: '🎧 고객센터 대기 · ' + (job.to_name || pretty(job.to_number)), p_preview: note })).catch(() => {});
  }
}

async function sharedLines(): Promise<string[]> {
  const { data } = await admin.from('weve_conf').select('v').eq('k', 'shared_line').maybeSingle();
  return String(data?.v || '').replace(/\s/g, '').split(',').filter((x) => /^070\d{8}$/.test(x));
}

async function dial(jobId: string) {
  const now = new Date().toISOString();
  const { data: j } = await admin.from('weve_sched').update({ status: 'dialing', rang_at: now })
    .eq('id', jobId).eq('kind', 'tel_call').eq('status', 'wait').lte('run_at', new Date(Date.now() + 60000).toISOString()).select('*').maybeSingle();
  if (!j) return { ok: false, error: 'not_due' };
  if (!KAT_KEY || !KAT_ACC) { await failJob(j.id, '서버 준비 중(한국AI통신 키 없음)'); return { ok: false, error: 'not_ready' }; }
  const { data: openOk } = await admin.rpc('_weve_tel_open', { p_user: j.owner });   /* 🌱 2026-12-27 열려 있거나 시험 계정 */
  if (!openOk) { await failJob(j.id, '대신 걸기가 아직 열리지 않았어요'); return { ok: false, error: 'not_open' }; }
  const { data: left } = await admin.rpc('_interp_left', { p_user: j.owner });
  if (Number(left?.total ?? 0) < 60) { await failJob(j.id, 'AI 시간이 1분보다 적어 걸지 않았어요'); return { ok: false, error: 'no_balance' }; }
  // 같은 070으로 이미 통화 중이면 1분 뒤 다시
  // 🌱 한 번호로 동시에 걸 수 있는 수(한국AI통신 요금제: Individual 동시통화 5) — weve_conf.line_channels (기본 1)
  const { data: chc } = await admin.from('weve_conf').select('v').eq('k', 'line_channels').maybeSingle();
  const CH = Math.max(1, Math.min(20, Number(chc?.v || 1)));
  let { data: busy } = await admin.from('weve_sched').select('id').eq('line_number', j.line_number).in('status', ['dialing', 'bridging', 'talking']).neq('id', j.id).limit(CH);
  if (busy && busy.length < CH) busy = [];
  // 🌱 2026-12-27 대표 070 이 여러 개면: 통화 중이 아닌 다른 대표 번호로 바꿔 걸기
  if (busy && busy.length) {
    const shared = await sharedLines();
    if (shared.includes(j.line_number)) {
      for (const alt of shared) {
        if (alt === j.line_number) continue;
        const { data: b2 } = await admin.from('weve_sched').select('id').eq('line_number', alt).in('status', ['dialing', 'bridging', 'talking']).limit(CH);
        if (!b2 || b2.length < CH) { await admin.from('weve_sched').update({ line_number: alt }).eq('id', j.id); j.line_number = alt; busy = []; break; }
      }
    }
  }
  if (busy && busy.length) { await admin.from('weve_sched').update({ status: 'wait', run_at: new Date(Date.now() + 60000).toISOString() }).eq('id', j.id); return { ok: false, error: 'line_busy' }; }
  const q = '?job=' + j.id + '&t=' + j.tok;
  const r = await fetch('https://api.koreaaitel.com/v1/accounts/' + KAT_ACC + '/calls', {
    method: 'POST', headers: { Authorization: 'Bearer ' + KAT_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ To: j.to_number, From: j.line_number, Url: FN_URL + q + '&kat=vml', Method: 'POST', Timeout: 30,
      StatusCallback: FN_URL + q + '&kat=status', StatusCallbackEvent: 'initiated ringing answered completed', MachineDetection: j.hold_to ? 'Disable' : 'Enable', Record: false }) });
  const jr = await r.json().catch(() => ({}));
  if (!r.ok || !jr?.callId) {
    console.error('[weve-phone] kat dial', r.status, JSON.stringify(jr).slice(0, 300));
    await failJob(j.id, '전화를 걸지 못했어요 (' + r.status + ')');
    return { ok: false, error: 'kat_' + r.status };
  }
  await admin.from('weve_sched').update({ kat_call_id: jr.callId }).eq('id', j.id);
  console.log('[weve-phone] dialing', j.id, jr.callId);
  return { ok: true };
}

// 21일 넘게 AI 시간이 없어 멈춘 번호를 한국AI통신에 반납 (sql/23 weve_line_tick 이 부름)
async function release(number: string) {
  const { data: l } = await admin.from('weve_lines').select('*').eq('number', number).maybeSingle();
  if (!l || l.released_at || l.active || !l.suspended_at) return { ok: false, error: 'not_due' };
  const { data: g } = await admin.from('weve_conf').select('v').eq('k', 'grace_days').maybeSingle();
  const grace = Number(g?.v || 21);
  if (Date.now() - new Date(l.suspended_at).getTime() < grace * 86400e3) return { ok: false, error: 'not_due' };
  if (!KAT_KEY || !KAT_ACC) return { ok: false, error: 'not_ready' };
  const r = await fetch('https://api.koreaaitel.com/v1/accounts/' + KAT_ACC + '/numbers/' + number, { method: 'DELETE', headers: { Authorization: 'Bearer ' + KAT_KEY } });
  if (!r.ok && r.status !== 404) { console.error('[weve-phone] release', number, r.status, (await r.text().catch(() => '')).slice(0, 200)); return { ok: false, error: 'kat_' + r.status }; }
  await admin.from('weve_lines').update({ released_at: new Date().toISOString(), active: false }).eq('number', number);
  await Promise.resolve(admin.rpc('_weve_push_owner', { p_owner: l.owner, p_link: null, p_title: '위브 번호를 반납했어요',
    p_preview: pretty(number) + ' 번호를 반납했어요. AI 시간을 채우고 위브를 다시 쓰시려면 새 번호를 받아야 해요.' })).catch(() => {});
  console.log('[weve-phone] released', number);
  return { ok: true };
}

// ── 「위브 대신 걸기」(앱 사용자)를 진짜 전화처럼: 상대 폰에 전화 알림(벨) ──
//    alias-push-call 과 같은 모양(kind 'call')이라 앱이 전화 수신 화면을 띄우고 벨을 울립니다.
let gTok: string | null = null, gUntil = 0;
function b64u(bytes: Uint8Array) { let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function googleToken(sa: any) {
  const now = Math.floor(Date.now() / 1000);
  if (gTok && now < gUntil) return gTok;
  const enc = new TextEncoder();
  const unsigned = b64u(enc.encode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))) + '.' +
    b64u(enc.encode(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })));
  const pem = String(sa.private_key).replace('-----BEGIN PRIVATE KEY-----', '').replace('-----END PRIVATE KEY-----', '').replace(/\s+/g, '');
  const key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)).buffer, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const jwt = unsigned + '.' + b64u(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, enc.encode(unsigned))));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  const o = await r.json();
  if (!o.access_token) throw new Error('google token ' + JSON.stringify(o).slice(0, 120));
  gTok = o.access_token; gUntil = now + 3300; return gTok!;
}
async function ring(jobId: string) {
  const { data: j } = await admin.from('weve_sched').select('*').eq('id', jobId).eq('kind', 'ai_call').eq('status', 'ringing').maybeSingle();
  if (!j || !j.rang_at || Date.now() - new Date(j.rang_at).getTime() > 180000) return { ok: false, error: 'not_ringing' };
  const { data: c } = await admin.from('calls').select('id, session_token, ended_at, link_id').eq('weve_job', j.id).is('ended_at', null).order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!c) return { ok: false, error: 'no_call' };
  const { data: sides } = await admin.from('link_sides').select('account_id').eq('link_id', j.link_id).neq('account_id', j.owner).limit(1);
  const callee = sides && sides[0] && sides[0].account_id;
  if (!callee) return { ok: false, error: 'no_callee' };
  const { data: devs } = await admin.from('devices').select('push_token, last_seen_at').eq('account_id', callee).not('push_token', 'is', null).order('last_seen_at', { ascending: false }).limit(10);
  console.log('[weve-phone] ring to', String(callee).slice(0, 8), 'devices', (devs || []).length, 'project', (() => { try { return JSON.parse(Deno.env.get('FIREBASE_SERVICE_ACCOUNT') || '{}').project_id; } catch { return '?'; } })());
  const toks = (devs || []).map((d: any) => d.push_token).filter(Boolean);
  if (!toks.length) return { ok: true, sent: 0 };
  const raw = Deno.env.get('FIREBASE_SERVICE_ACCOUNT');
  if (!raw) return { ok: false, error: 'no_fcm' };
  const sa = JSON.parse(raw), at = await googleToken(sa);
  const { data: nm } = await admin.rpc('_weve_owner_name', { p_owner: j.owner, p_link: j.link_id });
  const who = (nm ? nm + '님의 ' : '') + 'AI 비서 위브';
  const payload = {
    notification: { title: '📞 위브 전화', body: who },
    data: { kind: 'call', link_id: String(j.link_id), call_id: String(c.id), session_token: String(c.session_token), call_type: 'voice', weve_job: String(j.id) },
    android: { priority: 'HIGH', notification: { sound: 'default', channel_id: 'calls', tag: 'call-' + String(c.id), notification_priority: 'PRIORITY_MAX' } },
  };
  let sent = 0;
  for (const t of toks) {
    const r = await fetch('https://fcm.googleapis.com/v1/projects/' + sa.project_id + '/messages:send', {
      method: 'POST', headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: Object.assign({ token: t }, payload) }) });
    if (r.ok) sent++; else { const e = await r.json().catch(() => ({})); console.warn('[weve-phone] ring push', r.status, String(t).slice(0, 10) + '…', JSON.stringify(e?.error?.details || e?.error?.status || e).slice(0, 220)); }
  }
  console.log('[weve-phone] ring', j.id, 'sent', sent);
  return { ok: true, sent };
}

async function katCallback(req: Request, url: URL) {
  const id = url.searchParams.get('job') || '', tok = url.searchParams.get('t') || '', kind = url.searchParams.get('kat');
  const { data: j } = await admin.from('weve_sched').select('*').eq('id', id).maybeSingle();
  if (!j || !j.tok || j.tok !== tok) return kind === 'vml' ? xml('<Response><Hangup/></Response>') : ok({ ok: false }, 403);
  const form = await req.formData().catch(() => null);
  const f = (k: string) => String(form?.get(k) ?? url.searchParams.get(k) ?? '');
  if (kind === 'vml') {
    // 상대가 받음 → 오픈AI로 연결 (위브가 용건을 말함)
    if (!['dialing', 'bridging'].includes(j.status)) return xml('<Response><Hangup/></Response>');
    await admin.from('weve_sched').update({ status: 'bridging', bridged_at: new Date().toISOString(), kat_call_id: j.kat_call_id || f('CallId') || null }).eq('id', j.id);
    if (j.hold_to) {   // 🎧 고객센터: 번호를 누르고 → 위브가 기다리다 상담원이 받으면 REFER → kat=refer 로 내 휴대폰 연결
      const ref = (FN_URL + '?job=' + j.id + '&t=' + j.tok + '&kat=refer').replace(/&/g, '&amp;');
      const dg = holdDigits(String(j.hold_digits || ''));
      return xml('<Response>' + (dg ? '<Play digits="' + dg + '"/>' : '') + '<Dial timeLimit="' + ((await holdMaxSec()) + 120) + '" timeout="20" referUrl="' + ref + '"><Sip>sip:' + PROJ + '@sip.api.openai.com;transport=tls</Sip></Dial></Response>');
    }
    return xml('<Response><Dial timeLimit="200" timeout="20"><Sip>sip:' + PROJ + '@sip.api.openai.com;transport=tls</Sip></Dial></Response>');
  }
  if (kind === 'refer') {   // 🎧 상담원이 받음 → 고객센터 쪽 통화를 내 휴대폰으로 (최대 30분)
    if (!j.hold_to) return xml('<Response><Hangup/></Response>');
    await admin.from('weve_sched').update({ hold_state: 'transferred' }).eq('id', j.id);
    console.log('[weve-phone] hold transfer', j.id, f('ReferTransferTarget') ? 'target' : '');
    return xml('<Response><Dial timeout="40" timeLimit="1800" callerId="' + j.line_number + '"><Number>' + j.hold_to + '</Number></Dial></Response>');
  }
  // 상태 알림
  const cs = f('CallStatus'), by = f('AnsweredBy');
  console.log('[weve-phone] kat status', j.id, cs, by, f('HangupCause'));
  if (['busy', 'no-answer', 'failed', 'canceled', 'rejected'].includes(cs) && ['dialing', 'bridging'].includes(j.status)) {
    const note = cs === 'busy' ? '상대가 통화 중이었어요' : cs === 'no-answer' ? '상대가 받지 않았어요' : cs === 'rejected' ? '상대가 거절했어요' : '연결되지 않았어요';
    await failJob(j.id, note, cs === 'busy' ? 'busy' : cs === 'no-answer' || cs === 'rejected' ? 'missed' : 'fail');
    await Promise.resolve(admin.rpc('_weve_push_owner', { p_owner: j.owner, p_link: null, p_title: '📤 위브 전화 · ' + (j.to_name || pretty(j.to_number)), p_preview: note })).catch(() => {});
  } else if (cs === 'completed' && ['dialing', 'bridging'].includes(j.status)) {
    // 받았지만 오픈AI 연결 전에 끝남
    await failJob(j.id, by === 'machine' ? '음성사서함이 받았어요' : '통화가 바로 끊겼어요', 'missed');
  }
  return ok();
}

// 오픈AI 웹훅이 「위브가 건 전화」의 연결인지 찾기
async function findOutbound(hs: any[]) {
  const since = new Date(Date.now() - 90000).toISOString();
  const { data: js } = await admin.from('weve_sched').select('*').eq('kind', 'tel_call').eq('status', 'bridging').gte('bridged_at', since).limit(20);
  if (!js || !js.length) return null;
  const callIds = [hdr(hs, 'X-KAT-CallId'), hdr(hs, 'X-ClawOps-CallId')].filter(Boolean);
  const from = num(hdr(hs, 'From'));
  const kTo = num(hdr(hs, 'X-KAT-To')) || num(hdr(hs, 'X-ClawOps-To'));
  console.log('[weve-phone] out-check', JSON.stringify({ n: js.length, callIds, from: from.slice(0, 3) + '…' + from.slice(-4), kTo }));
  return js.find((j: any) => callIds.includes(j.kat_call_id)) ||
         js.find((j: any) => from && (from === j.line_number || from === j.to_number)) ||
         (!kTo && js.length === 1 ? js[0] : null);
}

// 🌱 대표 070 으로 걸려 온 「다시 걸기」 — 위브가 받아 용건을 적고, 최근 그 번호에 전화를 맡긴 분께 알림
async function acceptCallback(callId: string, from: string, reject: (c: number, w: string) => Promise<Response>, soft = false): Promise<Response | null> {
  if (!from) return soft ? null : await reject(404, 'cb_no_from');
  const since = new Date(Date.now() - 7 * 86400e3).toISOString();
  const { data: jb } = await admin.from('weve_sched').select('*').eq('kind', 'tel_call').eq('to_number', from).gte('created_at', since)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!jb) return soft ? null : await reject(404, 'cb_unknown');   /* 모르는 사람 → 그 번호 주인의 수신비서로(soft) */
  const { data: st } = await admin.from('sec_settings').select('*').eq('account_id', jb.owner).maybeSingle();
  const { data: open, error: oe } = await admin.rpc('interp_open', { p_user: jb.owner, p_call: 'telcb:' + callId.slice(0, 40), p_langs: 'sec', p_app: 'phone' });
  if (oe || !open?.ok) return await reject(486, 'cb_no_balance');
  const { data: row, error: ce } = await admin.from('sec_calls').insert({
    owner: jb.owner, caller: null, caller_number: from, caller_said_name: jb.to_name || null, channel: 'phone', ext_id: callId, link_id: null,
    session_id: open.session_id, app: 'phone', lang: 'ko', direction: 'in',
    purge_at: new Date(Date.now() + (st?.keep_days || 30) * 86400e3).toISOString() }).select('id').single();
  if (ce) throw new Error('cb ' + ce.message);
  const who = st?.my_name || '고객';
  const ins = [
    `Your name is Weve (위브), an AI phone secretary. This is the shared Weve service line. Earlier you called this person on behalf of ${who} about: ${jb.topic}. Now they are calling back.`,
    `ALWAYS begin with: "안녕하세요, 위브 AI 비서입니다. 앞서 ${who}님 대신 전화드렸었지요. 남기실 말씀을 전해 드릴게요. 통화는 기록됩니다."`,
    `Take their message for ${who} in one or two questions, confirm it briefly, thank them and end. Speak Korean unless they speak another language. Never share ${who}'s phone number or personal details. The call ends within 3 minutes.`,
  ].join('\n');
  const r = await oa(callId + '/accept', { type: 'realtime', model: MODEL, instructions: ins,
    audio: { input: { transcription: { model: 'gpt-4o-mini-transcribe' }, turn_detection: { type: 'server_vad', silence_duration_ms: 600 } }, output: { voice: st?.voice || 'marin' } } });
  if (!r.ok) {
    await Promise.resolve(admin.rpc('_interp_charge', { p_session: open.session_id, p_close: true, p_reason: 'accept_fail' })).catch(() => {});
    await admin.from('sec_calls').update({ ended_at: new Date().toISOString(), end_reason: 'accept_fail' }).eq('id', row.id);
    return ok();
  }
  // @ts-ignore EdgeRuntime 은 Supabase 서버에 있음
  EdgeRuntime.waitUntil(watch(callId, row.id, open.session_id, jb.owner, from).catch((e) => console.error('[weve-phone] watch cb', (e as Error).message)));
  return ok();
}

async function acceptOutbound(callId: string, job: any, hs: any[]) {
  const { data: st } = await admin.from('sec_settings').select('*').eq('account_id', job.owner).maybeSingle();
  const { data: open, error: oe } = await admin.rpc('interp_open', { p_user: job.owner, p_call: 'telout:' + callId.slice(0, 40), p_langs: 'sec', p_app: 'phone' });
  if (oe || !open?.ok) { await failJob(job.id, 'AI 시간이 부족했어요'); await oa(callId + '/reject', { status_code: 486 }).catch(() => {}); return ok(); }
  const { data: row, error: ce } = await admin.from('sec_calls').insert({
    owner: job.owner, caller: null, caller_number: job.to_number, caller_said_name: job.to_name || null, channel: 'phone', ext_id: callId,
    link_id: null, session_id: open.session_id, app: 'phone', lang: 'ko', direction: 'out', job_id: job.id,
    purge_at: new Date(Date.now() + (st?.keep_days || 30) * 86400e3).toISOString() }).select('id').single();
  if (ce) throw new Error('call ' + ce.message);
  if (job.hold_to) {
    const rh = await oa(callId + '/accept', { type: 'realtime', model: MODEL, instructions: instructionsHold({ name: st?.my_name || '', center: job.to_name || pretty(job.to_number) }),
      tools: HOLD_TOOLS, tool_choice: 'auto',
      audio: { input: { transcription: { model: 'gpt-4o-mini-transcribe' }, turn_detection: { type: 'server_vad', silence_duration_ms: 700, create_response: false } },
               output: { voice: st?.voice || 'marin' } } });
    if (!rh.ok) {
      await Promise.resolve(admin.rpc('_interp_charge', { p_session: open.session_id, p_close: true, p_reason: 'accept_fail' })).catch(() => {});
      await failJob(job.id, '위브 연결에 실패했어요'); console.error('[weve-phone] accept hold', rh.status, (await rh.text().catch(() => '')).slice(0, 200)); return ok();
    }
    await admin.from('weve_sched').update({ status: 'talking' }).eq('id', job.id);
    // @ts-ignore EdgeRuntime 은 Supabase 서버에 있음
    EdgeRuntime.waitUntil(watchHold(callId, row.id, open.session_id, job, st?.my_name || '').catch((e) => console.error('[weve-phone] hold watch', (e as Error).message)));
    return ok();
  }
  const r = await oa(callId + '/accept', {
    type: 'realtime', model: MODEL,
    instructions: instructionsOut({ name: st?.my_name || '', topic: String(job.topic || ''), toName: job.to_name || '', allow: job.allow_info || '', ulang: job.ulang || 'ko' }),
    audio: { input: { transcription: { model: 'gpt-4o-mini-transcribe' }, turn_detection: { type: 'server_vad', silence_duration_ms: 600 } },
             output: { voice: st?.voice || 'marin' } } });
  if (!r.ok) {
    const t = await r.text().catch(() => '');
    await Promise.resolve(admin.rpc('_interp_charge', { p_session: open.session_id, p_close: true, p_reason: 'accept_fail' })).catch(() => {});
    await admin.from('sec_calls').update({ ended_at: new Date().toISOString(), end_reason: 'accept_fail' }).eq('id', row.id);
    await failJob(job.id, '위브 연결에 실패했어요');
    console.error('[weve-phone] accept out', r.status, t.slice(0, 300));
    return ok();
  }
  await admin.from('weve_sched').update({ status: 'talking' }).eq('id', job.id);
  console.log('[weve-phone] accepted out', job.id);
  // @ts-ignore EdgeRuntime 은 Supabase 서버에 있음
  EdgeRuntime.waitUntil(watch(callId, row.id, open.session_id, job.owner, job.to_number, job).catch((e) => console.error('[weve-phone] watch', (e as Error).message)));
  return ok();
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (url.searchParams.get('kat')) return await katCallback(req, url).catch((e) => { console.error('[weve-phone] kat', (e as Error).message); return ok({ ok: false }, 500); });
  if (req.method !== 'POST') return ok({ ok: true, hello: 'weve-phone' });
  const body = await req.text();
  // [지금 걸기] · 1분 타이머 (서명 없음 — 이미 때가 된 예약만 걸 수 있으므로 안전)
  if (body.startsWith('{"act"') || /"act"\s*:\s*"(dial|release|ring)"/.test(body)) {
    let b: any = {}; try { b = JSON.parse(body); } catch { /* */ }
    if (b.act === 'dial' && /^[0-9a-f-]{36}$/.test(String(b.job || ''))) return ok(await dial(b.job).catch((e) => ({ ok: false, error: String((e as Error).message).slice(0, 80) })));
    if (b.act === 'ring' && /^[0-9a-f-]{36}$/.test(String(b.job || ''))) return ok(await ring(b.job).catch((e) => ({ ok: false, error: String((e as Error).message).slice(0, 80) })));
    if (b.act === 'release' && /^0[0-9]{8,10}$/.test(String(b.number || ''))) return ok(await release(b.number).catch((e) => ({ ok: false, error: String((e as Error).message).slice(0, 80) })));
  }
  if (!(await verify(req, body))) { console.error('[weve-phone] 서명 확인 실패'); return ok({ ok: false }, 401); }
  let ev: any; try { ev = JSON.parse(body); } catch { return ok({ ok: false }, 400); }
  if (ev?.type !== 'realtime.call.incoming') return ok();            // 다른 알림은 그냥 받기만
  const callId = String(ev?.data?.call_id || '');
  const hs = ev?.data?.sip_headers || [];
  const from = num(hdr(hs, 'From'));
  // 착신전환으로 들어왔으면 최종 도착 번호가 X-ClawOps-To 에 실림 (없으면 To)
  const to = num(hdr(hs, 'X-KAT-To')) || num(hdr(hs, 'X-ClawOps-To')) || num(hdr(hs, 'To'));
  console.log('[weve-phone] incoming', JSON.stringify({ to, from: from ? from.slice(0, 3) + '****' + from.slice(-4) : '', heads: hs.map((h: any) => h?.name) }));
  if (!callId) return ok();
  const reject = async (code: number, why: string) => { console.log('[weve-phone] reject', why); await oa(callId + '/reject', { status_code: code }).catch(() => {}); return ok(); };

  try {
    // 같은 알림이 두 번 오면 한 번만
    const { data: dup } = await admin.from('sec_calls').select('id').eq('ext_id', callId).maybeSingle();
    if (dup) return ok();
    // 위브가 건 전화(송신비서)의 연결이면 용건 지시문으로 받기
    const outJob = await findOutbound(hs);
    if (outJob) return await acceptOutbound(callId, outJob, hs);

    // ☎️ 2026-12-28 「무엇이든 물어보세요」 번호
    if ((await qaLines()).includes(to)) return await acceptQA(callId, from, to);
    // 🌱 2026-12-27 「위브 대표 070」으로 다시 걸어 온 전화: 최근 이 번호에 위브가 건 사람에게 전해 줌
    if ((await sharedLines()).includes(to)) {
      const cb = await acceptCallback(callId, from, reject, true);
      if (cb) return cb;                 // 최근 위브가 건 상대의 「다시 걸기」였으면 여기서 끝
    }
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
