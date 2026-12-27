// =====================================================================
// 🌱 weve-ask — 말로 부르기 (2026-12-27) · 부름 서버
//   중고폰 부활 8번 · 와파: 말(녹음) 또는 글 → 알아듣고 정리해서 돌려줌. 실제로 거는 것은 사용자가 「승인 카드」에서 [승인]한 뒤
//   (weve_tel_add2 → weve-phone). 이 함수는 절대 혼자 전화를 걸지 않습니다.
//   받는 것: { audio?: base64, mime?: 'audio/webm' …, text?: '…', lang: 'ko' | 'en' | 'ja' … }  (로그인 열쇠 필요)
//   돌려줌: { ok, heard, intent: 'contact_call' | 'ai_call' | 'question' | 'other', who, number, when, topic_ko, topic_user,
//            allow_user, allow_ko, reply, answer, missing[] }
//   하루 한도: weve_conf.ask_day_limit (기본 40번)
//   비밀값: OPENAI_API_KEY (이미 있음) · Verify JWT: 켜 둔 그대로
// =====================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const KEY = Deno.env.get('OPENAI_API_KEY') || '';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const LANGS: Record<string, string> = { ko: 'Korean', en: 'English', ja: 'Japanese', 'zh-Hans': 'Simplified Chinese', 'zh-Hant': 'Traditional Chinese', es: 'Spanish',
  fr: 'French', de: 'German', pt: 'Portuguese', ru: 'Russian', ar: 'Arabic', hi: 'Hindi', vi: 'Vietnamese', th: 'Thai', id: 'Indonesian', it: 'Italian' };

async function transcribe(b64: string, mime: string, lang: string) {
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  if (bin.length > 4 * 1024 * 1024) throw new Error('too_long');
  const ext = /mp4|m4a|aac/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : /wav/.test(mime) ? 'wav' : 'webm';
  const fd = new FormData();
  fd.append('file', new Blob([bin], { type: mime || 'audio/webm' }), 'voice.' + ext);
  fd.append('model', 'gpt-4o-transcribe');   // 2026-12-28 번호 · 이름을 더 정확히
  const l2 = lang.split('-')[0]; if (/^[a-z]{2}$/.test(l2)) fd.append('language', l2);
  fd.append('prompt', l2 === 'ko' ? '전화 부탁입니다. 전화번호는 010-1234-5678처럼 숫자로 적어 주세요. 예: 010-1234-5678 김 대표님께 회의에 참석한다고 전해 줘.'
                                  : 'A request to make a phone call. Write phone numbers as digits, e.g. 010-1234-5678.');
  const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY }, body: fd });
  if (!r.ok) throw new Error('stt ' + r.status);
  const j = await r.json(); return String(j.text || '').trim();
}


// 2026-12-28 말한 번호 바로잡기: 「공일공 구삼…」 · 「010 9 3…」 → 숫자
const KD: Record<string, string> = { '공': '0', '영': '0', '빵': '0', '일': '1', '이': '2', '삼': '3', '사': '4', '오': '5', '육': '6', '륙': '6', '칠': '7', '팔': '8', '구': '9' };
function numFrom(t: string): string | null {
  const s = t.replace(/[공영빵일이삼사오육륙칠팔구]/g, (c, i) => {
    // 숫자 낱말이 숫자 · 공백 · 하이픈 옆에 붙어 있을 때만 숫자로 (「이미화」의 「이」 같은 것은 그대로)
    const a = t[i - 1] || ' ', b = t[i + 1] || ' ';
    const near = (x: string) => /[\d\s\-.]/.test(x) || x in KD;
    return near(a) && near(b) ? KD[c] : c;
  });
  const runs = s.match(/0[\d\s\-.]{7,16}\d/g) || [];
  for (const r of runs) { const d = r.replace(/\D/g, ''); if (d.length >= 9 && d.length <= 11) return d; }
  return null;
}
const ASK_RE = /전해|물어|여쭤|예약|알려|확인해|말해|부탁|취소|연락해|\btell\b|\bask\b|\bbook\b|let .* know|\bremind\b|\bcancel\b/i;

async function understand(heard: string, lang: string) {
  const now = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
  const L = LANGS[lang] || 'Korean';
  const sys = [
    `You are Weve, a phone assistant inside a Wi-Fi phone app used in Korea. The user speaks ${L}. Current time in Korea: ${now} (Asia/Seoul).`,
    'Classify the request and return JSON only:',
    '{"intent": "contact_call" | "ai_call" | "question" | "other",',
    ' "who": person or place to call, as the user said it (or null),',
    ' "number": phone number digits if the user said one (or null),',
    ' "when": ISO local time "YYYY-MM-DDTHH:MM" in Asia/Seoul if the user wants the AI call later, else null (now),',
    ' "topic_ko": for ai_call, clear instructions IN KOREAN for an AI secretary who will call on the user\'s behalf: what to say, what to ask, what to note (polite, specific, 1-3 sentences),',
    ' "topic_user": the same instructions restated in ' + L + ' so the user can check them,',
    ' "allow_user": short list (in ' + L + ') of personal facts the AI may need to share to do this (e.g. the user\'s name, party size, time) — only what the user said,',
    ' "allow_ko": the same list in Korean,',
    ' "reply": one short friendly sentence in ' + L + ' telling the user what you understood or what is missing,',
    ' "answer": for "question" only: a short helpful answer in ' + L + ' (2-4 sentences). If it depends on live data (weather, schedules, prices, news, opening hours), say clearly that you cannot check live information and suggest how to check,',
    ' "missing": array of what is needed but missing, from ["number","topic","who"]}',
    'Rules: "contact_call" = the user just wants to talk to someone themselves ("call my daughter"). "ai_call" = the user wants YOU to call and do something (book, ask, tell, check). ',
    'Example: "010-1234-5678 김 대표님께 회의에 참석한다고 전해 줘" → ai_call, who "김 대표님", number "01012345678". When in doubt between contact_call and ai_call and there is a message to deliver, choose ai_call. ',
    'Never invent phone numbers. Refuse ai_call for emergency services (112, 119), for harassment, threats, debt collection, sales, or anything illegal: then use intent "other" and explain in reply. ',
    'Never put passwords, card, bank or ID numbers into topic or allow.',
  ].join('\n');
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0.2, response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: sys }, { role: 'user', content: heard.slice(0, 1200) }] }),
  });
  if (!r.ok) throw new Error('llm ' + r.status);
  const j = await r.json();
  const o = JSON.parse(j.choices?.[0]?.message?.content || '{}');
  const s = (x: unknown, n: number) => (typeof x === 'string' ? x.slice(0, n) : null);
  const intent = ['contact_call', 'ai_call', 'question', 'other'].includes(o.intent) ? o.intent : 'other';
  const number = s(o.number, 20)?.replace(/\D/g, '') || null;
  return { intent, who: s(o.who, 40), number: number && number.length >= 7 ? number : null,
    when: /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(String(o.when || '')) ? o.when : null,
    topic_ko: s(o.topic_ko, 600), topic_user: s(o.topic_user, 600), allow_user: s(Array.isArray(o.allow_user) ? o.allow_user.join(', ') : o.allow_user, 300),
    allow_ko: s(Array.isArray(o.allow_ko) ? o.allow_ko.join(', ') : o.allow_ko, 300), reply: s(o.reply, 300), answer: s(o.answer, 900),
    missing: Array.isArray(o.missing) ? o.missing.filter((m: string) => ['number', 'topic', 'who'].includes(m)) : [] };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  try {
    const tok = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u, error: ue } = await admin.auth.getUser(tok);
    const uid = u?.user?.id;
    if (!uid) { console.error('[weve-ask] login', ue?.message || 'no user', tok ? 'tok ' + tok.length : 'no tok'); return json({ ok: false, error: 'login' }, 200); }
    if (!KEY) return json({ ok: false, error: 'not_ready' }, 503);
    const b = await req.json();
    const lang = LANGS[b.lang] ? b.lang : 'ko';
    const { data: allowed } = await admin.rpc('_weve_ask_ok', { p_user: uid });
    if (!allowed) return json({ ok: false, error: 'day_limit' });
    let heard = typeof b.text === 'string' ? b.text.trim().slice(0, 1200) : '';
    if (!heard && typeof b.audio === 'string' && b.audio.length > 100) heard = await transcribe(b.audio, String(b.mime || 'audio/webm'), lang);
    if (!heard) return json({ ok: false, error: 'empty' });
    const o: any = await understand(heard, lang);
    if (!o.number) o.number = numFrom(heard);
    if (o.number && o.intent !== 'ai_call' && o.intent !== 'question' && ASK_RE.test(heard)) {
      o.intent = 'ai_call'; o.missing = (o.missing || []).filter((m: string) => m !== 'number');
      if (!o.topic_ko) o.topic_ko = heard.slice(0, 600);
      if (!o.topic_user) o.topic_user = heard.slice(0, 600);
    }
    if (o.intent === 'ai_call' && o.number) o.missing = (o.missing || []).filter((m: string) => m !== 'number');
    return json({ ok: true, heard, ...o });
  } catch (e) {
    console.error('[weve-ask]', (e as Error).message);
    return json({ ok: false, error: /too_long/.test(String(e)) ? 'too_long' : 'fail' }, 200);
  }
});
