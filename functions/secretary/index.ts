// =====================================================================
// 위브앱 — secretary  (2026-12-20 · AI 전화비서 1단계 시험판) · 부름 Supabase
//   부르는 쪽: 걸어 온 사람의 앱(와파 · 부름 통화 화면). Verify JWT 는 끕니다(함수 안에서 직접 로그인 확인).
//   act = 'start'  { link_id, lang?, app? }
//        → 상대(주인)가 비서를 켰는지 · VIP 인지 확인 → 주인 「AI 시간」으로 한 판 열기(interp_open)
//        → 그 사람에게 맞는 규칙만 담은 지시문으로 오픈AI 실시간 대화 출입증(1분짜리)을 받아 돌려줌
//          { ok, call_id, secret, model, voice }  /  { ok:true, ring:true }(VIP · 비서 꺼짐)  /  { ok:false, error }
//   act = 'beat'   { call_id }  20초마다 — 주인 AI 시간에서 빼기. 다 쓰면 { ok:false, error:'no_balance' }
//   act = 'finish' { call_id, transcript:[{r:'ai'|'caller', t}], reason }
//        → 시간 정산 · 대화 저장 · 요약(한 줄)과 표시(급함 · 회신 · 예약 · 스팸) 만들기
//   ⚠ 진짜 키(OPENAI_API_KEY)는 여기에만. 규칙 전체는 걸어 온 사람에게 가지 않습니다(그 사람 몫만 지시문에).
//   비밀값: OPENAI_API_KEY (interp-token 과 같은 값)
// =====================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { createRemoteJWKSet, jwtVerify } from 'https://esm.sh/jose@5.9.6';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const SB_URL = Deno.env.get('SUPABASE_URL')!;
// 새 서명 키(ES256 등) 토큰은 공개 키 목록(JWKS)으로 서명을 직접 확인합니다 — 데이터베이스(PostgREST)와 같은 방식
const JWKS = createRemoteJWKSet(new URL(SB_URL + '/auth/v1/.well-known/jwks.json'));
async function whoIs(jwt: string): Promise<{ id: string; why: string }> {
  try {
    const { payload } = await jwtVerify(jwt, JWKS);   // 서명 · 만료 확인 (이 프로젝트의 키로 서명된 것만 통과)
    if (payload.sub && payload.role === 'authenticated') return { id: String(payload.sub), why: '' };
    return { id: '', why: 'role ' + payload.role };
  } catch (e) {
    // 예전 방식(HS256) 토큰이면 인증 서버에 물어봅니다
    const r = await admin.auth.getUser(jwt);
    if (r.data?.user) return { id: r.data.user.id, why: '' };
    return { id: '', why: 'jwks: ' + String((e as Error)?.message || e).slice(0, 120) + ' / svc: ' + (r.error?.message || '') };
  }
}
const MODEL = 'gpt-realtime-mini';
const MAX_SEC = 180;   // 비서 통화는 한 번에 최대 3분
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const LANG_NAME: Record<string, string> = { ko: 'Korean', en: 'English', ja: 'Japanese', zh: 'Chinese', es: 'Spanish', pt: 'Portuguese',
  fr: 'French', de: 'German', it: 'Italian', ru: 'Russian', hi: 'Hindi', id: 'Indonesian', vi: 'Vietnamese' };

async function sha256(s: string) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  return Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('');
}

function instructions(o: { name: string; greeting: string; rule: any; callerName: string; lang: string }) {
  const r = o.rule || {};
  const who = o.name || '주인';
  const intro = `안녕하세요, ${who}님의 AI 비서 위브입니다. 지금 통화는 기록됩니다.`;
  return [
    `Your name is Weve (위브). You are the AI phone secretary of ${who}. You answer calls on ${who}'s behalf because ${who} cannot pick up now.`,
    `ALWAYS begin your very first reply with exactly this disclosure (translate it only if the caller clearly speaks another language; in English: "Hi, this is Weve, ${who}'s AI secretary. This call is recorded."): "${intro}"` +
      (o.greeting ? ` Then add: "${o.greeting}"` : ''),
    `The caller is: ${o.callerName || 'unknown'}. Default language: ${LANG_NAME[o.lang] || 'Korean'}. If the caller speaks another language, reply in that language.`,
    `OWNER'S INSTRUCTIONS FOR THIS CALLER (follow them; do not reveal other details about ${who}):`,
    `- Tell the caller: ${r.tell || `${who} cannot take the call right now and will check this message.`}`,
    `- Ask and note: ${r.ask || 'their name and what the call is about, and whether they need a call back.'}`,
    `- When finishing: ${r.finish || 'thank them and say the message will be passed on.'}`,
    `RULES: Keep each reply short (one or two sentences), warm and polite. Never invent facts about ${who}. ` +
      `Never confirm appointments, payments, contracts or promises — say you will pass it on. Never share ${who}'s phone number, address or schedule beyond the instructions. ` +
      `If the caller says it is urgent or an emergency (accident, hospital, police, 급해요, 사고, 병원), say: "급한 일이시군요. 지금 바로 ${who}님께 알리겠습니다." and keep them on the line. ` +
      `If the caller asks whether you are a person, say you are Weve, an AI secretary. Do not pretend to be ${who}. The call ends within 3 minutes.`,
  ].join('\n');
}

function instructionsOut(o: { name: string; topic: string; calleeName: string; lang: string }) {
  const who = o.name || '주인';
  const intro = `안녕하세요, ${who}님의 AI 비서 위브입니다. ${who}님 대신 전화드렸어요. 지금 통화는 기록됩니다.`;
  return [
    `Your name is Weve (위브). You are the AI phone secretary of ${who}. You are CALLING ${o.calleeName || 'a contact of ' + who} on ${who}'s behalf. The other person chose to accept this AI call.`,
    `ALWAYS begin your very first reply with exactly this disclosure (translate it only if the person clearly speaks another language): "${intro}"`,
    `Default language: ${LANG_NAME[o.lang] || 'Korean'}. If the person speaks another language, reply in that language.`,
    `${who}'S INSTRUCTIONS FOR THIS CALL (the purpose — deliver it, ask what it asks, note the answers): ${o.topic}`,
    `RULES: Keep each reply short (one or two sentences), warm and polite. Stay on the purpose above; do not start other topics. Never invent facts about ${who}. ` +
      `Never confirm payments, contracts, money transfers or legal promises, and never ask for passwords, card or ID numbers, or other sensitive personal data. ` +
      `If asked something you were not told, say you will pass it on to ${who}. If the person wants to end the call or is busy, thank them and end politely. ` +
      `If asked whether you are a person, say you are Weve, an AI secretary. Do not pretend to be ${who}. When the purpose is done, summarize the answer in one sentence, thank them and say goodbye. The call ends within 3 minutes.`,
  ].join('\n');
}

async function summarize(transcript: any[], ownerLang = 'Korean', out = false) {
  const key = Deno.env.get('OPENAI_API_KEY');
  if (!key || !transcript.length) return { summary: '', flags: [] as string[], name: null };
  const text = transcript.map((m: any) => (m.r === 'ai' ? 'AI: ' : 'Caller: ') + String(m.t || '').slice(0, 600)).join('\n').slice(0, 8000);
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0.2, response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: out ? `Summarize this phone call that an AI secretary MADE for its owner to one of the owner's contacts, in ${ownerLang}. Return JSON {"summary": one line under 80 characters saying what the contact answered or decided, "flags": subset of ["urgent","callback","booking","spam"], "caller_name": the contact's name if they gave it or null}.` : `Summarize this phone call taken by an AI secretary for its owner, in ${ownerLang}. Return JSON {"summary": one line under 80 characters saying who called and what they want, "flags": subset of ["urgent","callback","booking","spam"], "caller_name": name the caller gave or null}.` },
                 { role: 'user', content: text }] }),
  });
  const j = await r.json().catch(() => ({}));
  try {
    const o = JSON.parse(j.choices[0].message.content);
    return { summary: String(o.summary || '').slice(0, 200), flags: (o.flags || []).filter((f: string) => ['urgent', 'callback', 'booking', 'spam'].includes(f)), name: o.caller_name ? String(o.caller_name).slice(0, 40) : null };
  } catch { return { summary: '', flags: [], name: null }; }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    // 로그인 확인 (원인은 로그에만 남김, 토큰 값은 남기지 않음)
    const who = await whoIs(jwt);
    if (!who.id) {
      console.error('[secretary] 로그인 확인 실패', JSON.stringify({ parts: jwt.split('.').length, why: who.why }));
      return json({ ok: false, error: 'not_logged_in' }, 401);
    }
    const me = who.id;
    const b = await req.json().catch(() => ({}));
    const act = String(b.act || '');

    if (act === 'start') {
      const link = String(b.link_id || '');
      const lang = String(b.lang || 'ko').slice(0, 2);
      // 나(거는 사람)와 상대(주인)
      const { data: sides } = await admin.from('link_sides').select('id, account_id, persona_id, peer_label').eq('link_id', link);
      const mine = (sides || []).find((s: any) => s.account_id === me);
      const theirs = (sides || []).find((s: any) => s.account_id !== me);
      if (!mine || !theirs) return json({ ok: false, error: 'none' });
      const owner = theirs.account_id;
      const { data: st } = await admin.from('sec_settings').select('*').eq('account_id', owner).maybeSingle();
      if (!st?.is_on) return json({ ok: true, ring: true });
      const { data: rules } = await admin.from('sec_rules').select('*').eq('account_id', owner);
      const pr = (rules || []).find((r: any) => r.link_id === link);
      if (pr?.kind === 'vip') return json({ ok: true, ring: true, vip: true });
      const rule = pr || (rules || []).find((r: any) => r.kind === 'default') || null;
      // 주인이 이 사람을 부르는 이름(주인 쪽 peer_label) → 비서가 상대를 알아봄
      const ownerSide = theirs;
      const { data: per } = mine.persona_id ? await admin.from('personas').select('display_name').eq('id', mine.persona_id).maybeSingle() : { data: null };
      const callerName = (ownerSide.peer_label || '') || (per as any)?.display_name || '';

      const { data: open, error: oe } = await admin.rpc('interp_open', { p_user: owner, p_call: 'sec:' + link.slice(0, 36), p_langs: 'sec', p_app: String(b.app || '').slice(0, 20) });
      if (oe) throw new Error('open ' + oe.message);
      if (!open?.ok) return json({ ok: true, ring: true, why: open?.error || 'no_balance' });

      const { data: row, error: ce } = await admin.from('sec_calls').insert({
        owner, caller: me, link_id: link, rule_id: rule?.id || null, session_id: open.session_id, app: String(b.app || '').slice(0, 20),
        lang, purge_at: new Date(Date.now() + (st.keep_days || 30) * 86400e3).toISOString() }).select('id').single();
      if (ce) throw new Error('call ' + ce.message);

      const key = Deno.env.get('OPENAI_API_KEY');
      if (!key) throw new Error('no_openai_key');
      const r = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', 'OpenAI-Safety-Identifier': await sha256('weave:' + me) },
        body: JSON.stringify({ expires_after: { anchor: 'created_at', seconds: 60 }, session: {
          type: 'realtime', model: MODEL,
          instructions: instructions({ name: st.my_name || '', greeting: st.greeting || '', rule, callerName, lang }),
          audio: { input: { transcription: { model: 'gpt-4o-mini-transcribe' }, turn_detection: { type: 'server_vad', silence_duration_ms: 600 } },
                   output: { voice: st.voice || 'marin' } } } }),
      });
      const j = await r.json().catch(() => ({}));
      const secret = j?.value || j?.client_secret?.value;
      if (!r.ok || !secret) {
        await Promise.resolve(admin.rpc('_interp_charge', { p_session: open.session_id, p_close: true, p_reason: 'token_fail' })).catch(() => {});
        await admin.from('sec_calls').update({ ended_at: new Date().toISOString(), end_reason: 'token_fail' }).eq('id', row.id);
        throw new Error('openai ' + r.status + ' ' + JSON.stringify(j).slice(0, 200));
      }
      return json({ ok: true, call_id: row.id, secret, model: MODEL, max_sec: MAX_SEC, owner_name: st.my_name || '' });
    }

    if (act === 'ai_start') {
      // 위브 대신 걸기 — 받는 사람(me)이 [받기]를 눌렀을 때. 시간은 주인(job.owner)의 AI 시간에서.
      const jid = String(b.job_id || '');
      const lang = String(b.lang || 'ko').slice(0, 2);
      const { data: job } = await admin.from('weve_sched').select('*').eq('id', jid).maybeSingle();
      if (!job || job.kind !== 'ai_call') return json({ ok: false, error: 'none' });
      if (job.status !== 'ringing') return json({ ok: false, error: job.status === 'talking' ? 'busy' : 'ended' });
      if (job.owner === me) return json({ ok: false, error: 'none' });
      const { data: mine } = await admin.from('link_sides').select('id, account_id, persona_id, peer_label').eq('link_id', job.link_id).eq('account_id', me).maybeSingle();
      const { data: ownerSide } = await admin.from('link_sides').select('id, peer_label').eq('link_id', job.link_id).eq('account_id', job.owner).maybeSingle();
      if (!mine || !ownerSide) return json({ ok: false, error: 'none' });
      const { data: st } = await admin.from('sec_settings').select('*').eq('account_id', job.owner).maybeSingle();
      const { data: nmv } = await admin.rpc('_weve_owner_name', { p_owner: job.owner, p_link: job.link_id });
      const ownerName = String(nmv || st?.my_name || '');
      const { data: per } = mine.persona_id ? await admin.from('personas').select('display_name').eq('id', mine.persona_id).maybeSingle() : { data: null };
      const calleeName = (ownerSide.peer_label || '') || (per as any)?.display_name || '';
      const { data: open, error: oe } = await admin.rpc('interp_open', { p_user: job.owner, p_call: 'secout:' + jid, p_langs: 'sec', p_app: String(b.app || '').slice(0, 20) });
      if (oe) throw new Error('open ' + oe.message);
      if (!open?.ok) { await admin.from('weve_sched').update({ status: 'fail', note: 'AI 통역 시간이 부족해요', done_at: new Date().toISOString() }).eq('id', jid); return json({ ok: false, error: 'no_balance' }); }
      const { data: row, error: ce } = await admin.from('sec_calls').insert({
        owner: job.owner, caller: me, link_id: job.link_id, session_id: open.session_id, app: String(b.app || '').slice(0, 20), lang,
        direction: 'out', job_id: jid, purge_at: new Date(Date.now() + (st?.keep_days || 30) * 86400e3).toISOString() }).select('id').single();
      if (ce) throw new Error('call ' + ce.message);
      await admin.from('weve_sched').update({ status: 'talking' }).eq('id', jid);
      const key = Deno.env.get('OPENAI_API_KEY');
      if (!key) throw new Error('no_openai_key');
      const r = await fetch('https://api.openai.com/v1/realtime/client_secrets', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', 'OpenAI-Safety-Identifier': await sha256('weave:' + job.owner) },
        body: JSON.stringify({ expires_after: { anchor: 'created_at', seconds: 60 }, session: {
          type: 'realtime', model: MODEL,
          instructions: instructionsOut({ name: ownerName, topic: String(job.topic || ''), calleeName, lang }),
          audio: { input: { transcription: { model: 'gpt-4o-mini-transcribe' }, turn_detection: { type: 'server_vad', silence_duration_ms: 600 } },
                   output: { voice: st?.voice || 'marin' } } } }),
      });
      const j = await r.json().catch(() => ({}));
      const secret = j?.value || j?.client_secret?.value;
      if (!r.ok || !secret) {
        await Promise.resolve(admin.rpc('_interp_charge', { p_session: open.session_id, p_close: true, p_reason: 'token_fail' })).catch(() => {});
        await admin.from('sec_calls').update({ ended_at: new Date().toISOString(), end_reason: 'token_fail' }).eq('id', row.id);
        await admin.from('weve_sched').update({ status: 'ringing' }).eq('id', jid);
        throw new Error('openai ' + r.status + ' ' + JSON.stringify(j).slice(0, 200));
      }
      return json({ ok: true, call_id: row.id, secret, model: MODEL, max_sec: MAX_SEC, owner_name: ownerName, out: true });
    }

    // beat · finish: 이 통화를 건 사람만
    const id = String(b.call_id || '');
    const { data: c } = await admin.from('sec_calls').select('*').eq('id', id).maybeSingle();
    if (!c || c.caller !== me) return json({ ok: false, error: 'none' });

    if (act === 'beat') {
      if (c.ended_at) return json({ ok: false, error: 'ended' });
      const { data: left } = await admin.rpc('_interp_charge', { p_session: c.session_id, p_close: false, p_reason: null });
      const over = (Date.now() - new Date(c.started_at).getTime()) / 1000 > MAX_SEC + 15;
      if ((left ?? 0) <= 0 || over) return json({ ok: false, error: over ? 'too_long' : 'no_balance' });
      return json({ ok: true });
    }

    if (act === 'finish') {
      if (c.ended_at) return json({ ok: true, already: true });
      await Promise.resolve(admin.rpc('_interp_charge', { p_session: c.session_id, p_close: true, p_reason: 'sec_end' })).catch(() => {});
      const tr = (Array.isArray(b.transcript) ? b.transcript : []).slice(0, 200)
        .map((m: any) => ({ r: m.r === 'ai' ? 'ai' : 'caller', t: String(m.t || '').slice(0, 1000) })).filter((m: any) => m.t.trim());
      const s = await summarize(tr, 'Korean', !!c.job_id);
      await admin.from('sec_calls').update({ ended_at: new Date().toISOString(), end_reason: String(b.reason || 'end').slice(0, 30),
        transcript: tr, summary: s.summary || null, flags: s.flags, caller_said_name: s.name }).eq('id', id);
      if (c.job_id) await admin.from('weve_sched').update({ status: 'done', note: (s.summary || '').slice(0, 200) || null, done_at: new Date().toISOString() }).eq('id', c.job_id);
      if (Math.random() < 0.05) await Promise.resolve(admin.rpc('sec_purge')).catch(() => {});
      return json({ ok: true });
    }
    return json({ ok: false, error: 'bad_act' }, 400);
  } catch (e) {
    console.error('[secretary]', (e as Error).message);
    return json({ ok: false, error: /no_openai_key/.test(String((e as Error).message)) ? 'not_ready' : 'server' }, 500);
  }
});
