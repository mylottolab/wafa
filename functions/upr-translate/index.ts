// =====================================================================
// 🌱 upr-translate — 와파 화면 안내 글자를 14개 언어로 (2026-12-27) · 부름 서버
//   부르는 곳: up/tr.js (중고폰 부활에서 ja · zh-Hans · zh-Hant · es · fr · de · pt · ru · ar · hi · vi · th · id · it 을 고른 분)
//   받는 것: { lang, texts: [영어 안내문 …] } (한 번에 80개까지) · { lang, all: true } = 이 언어로 번역해 둔 것 전부
//   ⚠ 목록(https://wafa.kr/up/tr_keys.json)에 있는 와파 안내 글자만 번역합니다 — 그 밖의 글(대화 · 이름 등)은 받지 않음
//   보관: 표 ui_translations (sql/28_ui_tr.sql) — 한 번 번역한 글자는 다시 묻지 않음
//   필요한 비밀값: OPENAI_API_KEY (이미 있음) · SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY (Supabase 가 자동으로 넣어 줌)
//   Verify JWT: 켜 둔 그대로 (앱이 로그인 전 열쇠(anon)로 부름)
// =====================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const LANGS: Record<string, string> = {
  'ja': 'Japanese', 'zh-Hans': 'Simplified Chinese', 'zh-Hant': 'Traditional Chinese (Taiwan)', 'es': 'Spanish', 'fr': 'French',
  'de': 'German', 'pt': 'Portuguese (Brazil)', 'ru': 'Russian', 'ar': 'Arabic', 'hi': 'Hindi', 'vi': 'Vietnamese', 'th': 'Thai',
  'id': 'Indonesian', 'it': 'Italian',
};
const KEYS_URL = 'https://wafa.kr/up/tr_keys.json';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

let KEYS: Set<string> | null = null; let keysAt = 0;
async function keys(): Promise<Set<string>> {
  if (KEYS && Date.now() - keysAt < 10 * 60 * 1000) return KEYS;
  const r = await fetch(KEYS_URL + '?t=' + Math.floor(Date.now() / 600000), { headers: { 'Cache-Control': 'no-cache' } });
  if (!r.ok) { if (KEYS) return KEYS; throw new Error('keys ' + r.status); }
  KEYS = new Set((await r.json()) as string[]); keysAt = Date.now(); return KEYS;
}

async function translate(lang: string, texts: string[]): Promise<Record<string, string>> {
  const key = Deno.env.get('OPENAI_API_KEY'); if (!key) throw new Error('no OPENAI_API_KEY');
  const sys = 'You translate short user-interface strings of a Wi-Fi phone app into ' + LANGS[lang] + '. ' +
    'Rules: keep it short and natural like a real phone app; keep emoji, numbers, prices (₩), symbols (· ✓ ✱ # * ① ②), line breaks, every {placeholder} and every HTML tag with its attributes (<b>, <a href=...>, <br>) exactly as they are; ' +
    'keep the names WAFA, Weve, Used Phone Revival, Dangolbang, Garim Call, Cheotsojeol in Latin letters; "number" means the user\'s in-app phone number; ' +
    'do not add explanations. Reply as JSON: {"t": {"<original>": "<translation>", ...}} with every original string as a key.';
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0.2, response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: sys }, { role: 'user', content: JSON.stringify(texts) }] }),
  });
  if (!r.ok) throw new Error('openai ' + r.status);
  const j = await r.json();
  const t = (JSON.parse(j.choices?.[0]?.message?.content || '{}').t || {}) as Record<string, string>;
  const out: Record<string, string> = {};
  for (const s of texts) {
    const d = t[s];
    if (typeof d !== 'string' || !d.trim() || d.length > 3000) continue;
    const ph = (x: string) => (x.match(/\{[a-z]+\}/gi) || []).sort().join();
    if (ph(s) !== ph(d)) continue;                       // 자리표시({n} 등)가 빠지면 버림 → 영어 그대로
    const tags = (x: string) => (x.match(/<\/?[a-z0-9]+/gi) || []).map((t) => t.toLowerCase()).sort().join();
    if (tags(s) !== tags(d)) continue;                   // 사용설명서 문단의 <b> 같은 꾸밈이 달라지면 버림
    if (/<(script|iframe|img|svg|style)|on[a-z]+=|javascript:/i.test(d)) continue;
    out[s] = d;
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const b = await req.json();
    const lang = String(b.lang || '');
    if (!LANGS[lang]) return json({ error: 'lang' }, 400);
    /* 🌱 2026-12-27 all: 이 언어로 지금까지 번역해 둔 것 전부(폰이 하루 한 번 받아 둠 → 화면이 바로 그 언어로) */
    if (b.all) {
      const sb0 = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
      const all = await sb0.from('ui_translations').select('src,dst').eq('lang', lang).limit(6000);
      const t: Record<string, string> = {}; for (const r of all.data || []) t[r.src] = r.dst;
      return json({ t, n: Object.keys(t).length });
    }
    const K = await keys();
    const texts = [...new Set((Array.isArray(b.texts) ? b.texts : []).map((x: unknown) => String(x)))]
      .filter((s) => s.length <= 1500 && K.has(s)).slice(0, 80) as string[];
    if (!texts.length) return json({ t: {} });
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const have = await sb.from('ui_translations').select('src,dst').eq('lang', lang).in('src', texts);
    const out: Record<string, string> = {};
    for (const r of have.data || []) out[r.src] = r.dst;
    const miss = texts.filter((s) => !(s in out));
    if (miss.length) {
      const got = await translate(lang, miss);
      const rows = Object.entries(got).map(([src, dst]) => ({ lang, src, dst }));
      if (rows.length) await sb.from('ui_translations').upsert(rows, { onConflict: 'lang,src', ignoreDuplicates: true });
      Object.assign(out, got);
    }
    return json({ t: out });
  } catch (e) {
    console.error('[upr-translate]', e);
    return json({ error: 'fail' }, 500);
  }
});
