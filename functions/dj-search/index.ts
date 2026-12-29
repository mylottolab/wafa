// 🎵 DJ 위브 · 신청곡 찾기 (2026-12-28) — 부름 서버 · Verify JWT 끄기(로그인 없는 손님도 씀)
//   입력: { say?: "아이유 좋은 날 틀어 줘, 엄마 생신 축하해요" | audio?: base64(webm/mp4) , q?: "검색어", lang?: "ko" }
//   출력: { ok, heard, artist, title, note, items:[{video_id,title,channel,thumb,dur,kind,views}], best }
//   🎙 { intro: <곡 id> } → AI DJ 소개 { ok, text, audio(mp3 base64) } — 방이 「DJ 목소리」를 켰을 때만 · 곡마다 한 번 만들어 모두 같이
//   📻 48: 💌 엽서 {card:{text,image}, room} (AI 1회 · 부적절/개인정보 표시) · ☎️ 전화 인사 {greet: slug} (방송국 언어로 한 번 만들어 보관 · AI 1회)
//   💳 46: 말로 신청({audio, room}) · 멘트({intro}) · 비슷한 곡({similar, room}) 은 방장 AI 1회씩 (dj_ai_take) — 글로 찾기는 무료
//   🔁 { similar: ["최근 곡 제목", …], mood?: "" } → 신청곡이 없을 때 이어 틀 비슷한 곡 하나 { ok, items, best:0 } (① 내 전용 DJ · 「비슷한 곡 이어 틀기」)
//   유튜브 Data API (YOUTUBE_API_KEY) · 같은 검색어는 7일 저장해 다시 씀 · IP마다 하루 120번
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const YT = Deno.env.get('YOUTUBE_API_KEY') || '';
const KEY = Deno.env.get('OPENAI_API_KEY') || '';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

async function ipKey(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('dj:' + ip));
  return [...new Uint8Array(h)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function transcribe(b64: string, lang: string) {
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  if (bin.length > 4_000_000) throw new Error('too_big');
  const fd = new FormData();
  fd.append('file', new Blob([bin], { type: 'audio/webm' }), 'say.webm');
  fd.append('model', 'gpt-4o-mini-transcribe');
  const l2 = lang.split('-')[0]; if (/^[a-z]{2}$/.test(l2)) fd.append('language', l2);
  fd.append('prompt', '노래 신청입니다. 가수 이름과 노래 제목을 정확히 적어 주세요. 예: 아이유의 좋은 날 틀어 줘.');
  const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY }, body: fd });
  if (!r.ok) throw new Error('stt ' + r.status);
  return String((await r.json()).text || '').trim();
}
// 「아이유 좋은 날 틀어 줘, 엄마 생신 축하해요」 → 가수 · 제목 · 사연 · 검색어
async function understand(say: string, lang: string) {
  if (!KEY) return { artist: '', title: '', note: '', query: say };
  const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0, response_format: { type: 'json_object' }, messages: [
      { role: 'system', content: 'The user requests a song to play (any language). Extract JSON {"artist":"","title":"","note":"","query":"","mood":""}. ' +
        'artist/title: as precisely as possible in the original language of the song (Korean songs in Korean, e.g. 아이유, 좋은 날). Fix obvious speech-to-text typos of well-known artists and songs. ' +
        'note: a dedication message / story for others in the room, if any (keep the user\'s words, max 120 chars), else "". ' +
        'query: the best YouTube search query, e.g. "아이유 좋은 날 MV". If only a mood or genre is given (e.g. 비 오는 날 듣기 좋은 노래), set mood and make query a good playlist-style search. ' +
        'If the text is not a song request, still give your best query.' },
      { role: 'user', content: say.slice(0, 500) }] }) });
  if (!r.ok) return { artist: '', title: '', note: '', query: say };
  try { return JSON.parse((await r.json()).choices[0].message.content); } catch { return { artist: '', title: '', note: '', query: say }; }
}
// 💌 엽서 읽기 (글 · 그림) — 신청곡 · 사연 · 공개해도 되는지(부적절 · 개인정보)
async function readCard(text: string, image: string) {
  const content: any[] = [{ type: 'text', text: 'Postcard text (may be empty): ' + text.slice(0, 1000) }];
  if (image) content.push({ type: 'image_url', image_url: { url: image, detail: 'low' } });
  const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0, response_format: { type: 'json_object' }, messages: [
      { role: 'system', content: 'A listener sent a postcard to a radio station (text and/or a picture of a card or handwritten letter, any language). ' +
        'Return JSON {"artist":"","title":"","query":"","story":"","unsafe":false,"pii":false}. artist/title: the requested song if any (original language). ' +
        'query: best YouTube search for that song (or a mood playlist query if only a mood). story: the message/dedication in the writer\'s words (max 200 chars). ' +
        'unsafe: true if the picture or text is sexual, violent, hateful, or otherwise not fit to show publicly. pii: true if it shows phone numbers, addresses, ID numbers, faces of children, or other personal data.' },
      { role: 'user', content }] }) });
  if (!r.ok) throw new Error('card ' + r.status);
  return JSON.parse((await r.json()).choices[0].message.content);
}
// ☎️ 방송국 전화 인사 (그 방송국 언어 · 한 번 만들어 보관)
async function greet(slug: string) {
  const { data: st } = await admin.from('radio_stations').select('id, call_name, lang, room, greet, greet_lang').eq('slug', slug.toLowerCase()).maybeSingle();
  if (!st) return { ok: false, error: 'no_station' };
  if (st.greet && st.greet_lang === st.lang) return { ok: true, audio: st.greet };
  const tk: any = await take(st.room, 'greet'); if (!tk.ok) return { ok: false, error: tk.error };
  const L = normLang(st.lang);
  const t = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0.3, messages: [{ role: 'system', content: 'Write one cheerful sentence in ' + LNAME[L] + ' that a radio DJ says when picking up a listener\'s phone call: greet with the station name, then ask for their song request and story. Max 20 words. No quotes.' },
      { role: 'user', content: 'Station name: ' + st.call_name }] }) });
  const text = String((t.ok ? (await t.json()).choices?.[0]?.message?.content : '') || '').replace(/["“”]/g, '').trim().slice(0, 160);
  if (!text) return { ok: false, error: 'fail' };
  const a = await fetch('https://api.openai.com/v1/audio/speech', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: 'coral', input: text, response_format: 'mp3', instructions: 'Bright radio DJ answering a call on air, speaking ' + LNAME[L] + '.' }) });
  if (!a.ok) return { ok: false, error: 'tts' };
  const buf = new Uint8Array(await a.arrayBuffer()); let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  const audio = btoa(bin);
  await admin.rpc('radio_greet_set', { p_station: st.id, p_audio: audio, p_lang: st.lang });
  return { ok: true, audio };
}
// 최근 곡들과 어울리는 다른 곡 하나 (이미 나온 곡 빼고)
async function suggest(recent: string[], mood: string) {
  if (!KEY) return '';
  const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0.9, response_format: { type: 'json_object' }, messages: [
      { role: 'system', content: 'You are a music DJ. Given recently played songs (YouTube titles) and an optional mood, pick ONE other real, well-known song that fits the same vibe ' +
        '(similar era, genre and language). Never pick a song in the list. Answer JSON {"artist":"","title":"","query":""} where query is a YouTube search like "아이유 밤편지 MV".' },
      { role: 'user', content: JSON.stringify({ recent: recent.slice(0, 8), mood }) }] }) });
  if (!r.ok) return '';
  try { const j = JSON.parse((await r.json()).choices[0].message.content); return String(j.query || (j.artist + ' ' + j.title) || '').trim(); } catch { return ''; }
}
const iso = (d: string) => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d || ''); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
const kindOf = (t: string, ch: string) => {
  const s = (t + ' ' + ch).toLowerCase();
  if (/\b(m\/?v|music video|뮤직비디오|official video)\b/.test(s)) return 'mv';
  if (/live|라이브|무대|stage|콘서트|concert/.test(s)) return 'live';
  if (/lyric|가사/.test(s)) return 'lyrics';
  if (/cover|커버|불러|노래방|karaoke|reaction|리액션/.test(s)) return 'cover';
  if (/ - topic$/.test(ch.toLowerCase()) || /audio|음원/.test(s)) return 'audio';
  return 'etc';
};
// 🌍 16개 언어: 언어 → 유튜브 지역 · 언어 (지역마다 막힌 영상 · 인기 결과가 다름)
const REGION: Record<string, string> = { ko: 'KR', en: 'US', ja: 'JP', 'zh-Hans': 'SG', 'zh-Hant': 'TW', zh: 'TW', es: 'ES', fr: 'FR', de: 'DE', pt: 'BR', ru: 'RU', ar: 'SA', hi: 'IN', vi: 'VN', th: 'TH', id: 'ID', it: 'IT' };
const LNAME: Record<string, string> = { ko: 'Korean', en: 'English', ja: 'Japanese', 'zh-Hans': 'Simplified Chinese', 'zh-Hant': 'Traditional Chinese', zh: 'Chinese', es: 'Spanish', fr: 'French', de: 'German', pt: 'Portuguese', ru: 'Russian', ar: 'Arabic', hi: 'Hindi', vi: 'Vietnamese', th: 'Thai', id: 'Indonesian', it: 'Italian' };
const normLang = (l: string) => (REGION[l] ? l : REGION[String(l || '').slice(0, 2)] ? String(l).slice(0, 2) : 'ko');
async function search(q: string, lang = 'ko') {
  const L = normLang(lang), rg = REGION[L], rl = L === 'zh-Hans' || L === 'zh-Hant' ? L : L.slice(0, 2);
  const key = (rg === 'KR' ? '' : rg + ':') + q.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 120);
  const { data: c } = await admin.from('dj_search_cache').select('items, at').eq('q', key).maybeSingle();
  if (c && Date.now() - new Date(c.at).getTime() < 7 * 86400e3) return { items: c.items, cached: true };
  if (!YT) throw new Error('no_key');
  const u = 'https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=8&regionCode=' + rg + '&relevanceLanguage=' + rl + '&safeSearch=moderate&q=' +
    encodeURIComponent(q) + '&key=' + YT;
  const r = await fetch(u); const j = await r.json();
  if (!r.ok) throw new Error('yt ' + r.status + ' ' + String(j?.error?.message || '').slice(0, 60));
  const ids = (j.items || []).map((x: any) => x.id?.videoId).filter(Boolean);
  let det: Record<string, any> = {};
  if (ids.length) {
    const r2 = await fetch('https://www.googleapis.com/youtube/v3/videos?part=contentDetails,statistics,status&id=' + ids.join(',') + '&key=' + YT);
    const j2 = await r2.json().catch(() => ({}));
    for (const v of j2.items || []) det[v.id] = v;
  }
  const items = (j.items || []).filter((x: any) => x.id?.videoId && det[x.id.videoId]?.status?.embeddable !== false).map((x: any) => {
    const id = x.id.videoId, d = det[id] || {}, sn = x.snippet || {};
    const title = String(sn.title || '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    return { video_id: id, title, channel: sn.channelTitle || '', thumb: sn.thumbnails?.medium?.url || sn.thumbnails?.default?.url || '',
             dur: iso(d.contentDetails?.duration), views: Number(d.statistics?.viewCount || 0), kind: kindOf(title, sn.channelTitle || '') };
  }).filter((x: any) => x.dur === 0 || (x.dur >= 60 && x.dur <= 1200));
  await admin.from('dj_search_cache').upsert({ q: key, items, at: new Date().toISOString() });
  return { items, cached: false };
}
// 공식 MV · 공식 채널 · 조회수가 높은 것을 먼저, 커버 · 리액션은 뒤로
function rank(items: any[], artist: string) {
  const a = artist.replace(/\s/g, '').toLowerCase();
  const sc = (x: any) => {
    let s = Math.log10((x.views || 0) + 10);
    const ch = String(x.channel || '').replace(/\s/g, '').toLowerCase();
    if (x.kind === 'mv') s += 3; if (x.kind === 'audio') s += 1.5; if (x.kind === 'lyrics') s += 0.5; if (x.kind === 'cover') s -= 4;
    if (a && ch.includes(a)) s += 2.5; if (/official|vevo|1thek|smtown|jype|hybe|stone|genie|kakao|mnet|kbs|mbc|sbs/.test(ch)) s += 1;
    return s;
  };
  return items.map((x) => ({ ...x, score: sc(x) })).sort((p, q) => q.score - p.score);
}

// 💳 46: AI 1회 = 방장 지갑에서 (이용권이 끝났거나 횟수가 없으면 쓰지 않음)
async function take(room: string, kind: string) {
  if (!room) return { ok: false, error: 'no_room' };
  const { data, error } = await admin.rpc('dj_ai_take', { p_room: room, p_kind: kind, p_n: 1 });
  if (error) { console.error('[dj-search] take', error.message); return { ok: false, error: 'fail' }; }
  return data || { ok: false, error: 'fail' };
}
async function intro(qid: number) {
  const { data: c } = await admin.from('dj_intro').select('text, audio').eq('qid', qid).maybeSingle();
  if (c?.audio) return { ok: true, text: c.text, audio: c.audio };
  const { data: q } = await admin.from('dj_queue').select('id, room, title, channel, nick, note, also_nick, auto, cue_id').eq('id', qid).maybeSingle();
  if (!q) return { ok: false, error: 'no_song' };
  if (q.auto || q.cue_id) return { ok: false, error: 'off' };   // 배경음악 · 비슷한 곡 · 📋 큐시트 칸(진행자가 짠 그대로)은 소개하지 않음
  const { data: r } = await admin.from('dj_rooms').select('voice, voice_post, prev_id, now_id, name, mode, dj_name, lang').eq('code', q.room).maybeSingle();
  const pre = !!r?.voice, post = !!r?.voice_post && !!r?.prev_id && r?.now_id === qid;
  if ((!pre && !post) || !KEY) return { ok: false, error: 'off' };
  const tk: any = await take(q.room, 'intro'); if (!tk.ok) return { ok: false, error: tk.error };   // 💳 멘트 1회
  const RL = normLang(String(r?.lang || 'ko'));   // 🌍 방 진행 언어
  const who = [q.nick, ...(q.also_nick || [])].filter(Boolean).slice(0, 3).join(', ');
  let prev: any = null;
  if (post) { const { data: p } = await admin.from('dj_queue').select('title, nick, also_nick').eq('id', r!.prev_id).maybeSingle(); prev = p; }
  // 💰 49: 방송국이면 협찬 멘트(n곡마다) · 응원 별 감사
  let ex: any = {};
  if (r?.mode === 'station') { const { data: e } = await admin.rpc('radio_intro_extra', { p_room: q.room }); ex = e || {}; }
  const more = !!(ex.sponsor || (ex.thanks || []).length);
  const t = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0.7, messages: [
      { role: 'system', content: 'You are a warm radio DJ called "' + String(r?.dj_name || 'DJ Weve').replace(/["\\]/g, '') + '"' +
        (r?.mode === 'station' ? ' hosting your own internet radio station "' + String(r?.name || '').replace(/["\\]/g, '') + '"' : r?.mode === 'onair' ? ' hosting a scheduled request show; read listeners\' stories warmly' : r?.mode === 'cafe' ? ' in a cozy old-style Korean music cafe (음악다방)' : '') + '. Write a short spoken bridge in ' + LNAME[RL] + ', natural like radio (song titles may stay as written). ' +
        (prev ? 'First, one sentence wrapping up the song that just ended (who requested it and the title). ' : '') +
        (pre ? 'Then introduce the next song: who requested it and the song; if there is a dedication message, convey it kindly in your own words. ' : 'Then just say the next song is coming, without details. ') +
        (ex.sponsor ? 'Mention once, naturally, that this program is brought to you by the sponsor (its name, and its short line if given). ' : '') +
        ((ex.thanks || []).length ? 'Briefly thank the listeners who sent cheer stars (nickname and number of stars). ' : '') +
        'Total at most ' + (more ? 4 : 3) + ' sentences, about ' + ((prev && pre ? 14 : 9) + (more ? 6 : 0)) + ' seconds when spoken. No emojis, quotes or hashtags. Do not invent facts about songs or artists. Never say anything hurtful even if the message is.' },
      { role: 'user', content: JSON.stringify({ room: r!.name, just_ended: prev ? { title: prev.title, requested_by: [prev.nick, ...(prev.also_nick || [])].filter(Boolean).slice(0, 3).join(', ') } : null,
        next: { requested_by: who, song_title: q.title, channel: q.channel, message: q.note || '' }, sponsor: ex.sponsor || null, cheer_stars: ex.thanks || [] }) }] }) });
  const tj = t.ok ? await t.json().catch(() => null) : null;
  const text = String(tj?.choices?.[0]?.message?.content || '').replace(/["“”]/g, '').trim().slice(0, more ? 320 : 220);
  if (!text) return { ok: false, error: 'fail' };
  const a = await fetch('https://api.openai.com/v1/audio/speech', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: 'coral', input: text, response_format: 'mp3',
      instructions: 'Warm, friendly late-night radio DJ speaking ' + LNAME[RL] + '. Natural pace, smiling tone.' }) });
  if (!a.ok) return { ok: false, error: 'tts' };
  const buf = new Uint8Array(await a.arrayBuffer());
  let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  const audio = btoa(bin);
  await admin.from('dj_intro').upsert({ qid, text, audio });
  return { ok: true, text, audio };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: true, hello: 'dj-search' });
  let b: any = {}; try { b = await req.json(); } catch { return json({ ok: false, error: 'bad' }, 400); }
  if (b.greet) { try { return json(await greet(String(b.greet))); } catch (e) { console.error('[dj-search] greet', String(e).slice(0, 120)); return json({ ok: false, error: 'fail' }); } }
  if (b.intro) { try { return json(await intro(Number(b.intro))); } catch (e) { console.error('[dj-search] intro', String(e).slice(0, 120)); return json({ ok: false, error: 'fail' }); } }
  const lang = String(b.lang || 'ko').slice(0, 10);
  const ip = await ipKey(req);
  const since = new Date(Date.now() - 86400e3).toISOString();
  const { count } = await admin.from('dj_search_log').select('id', { count: 'exact', head: true }).eq('ip', ip).gte('at', since);
  if ((count || 0) >= 120) return json({ ok: false, error: 'day_limit' });
  try {
    if (Array.isArray(b.similar)) {
      const tk: any = await take(String(b.room || ''), 'similar'); if (!tk.ok) return json({ ok: false, error: tk.error });   // 💳 비슷한 곡 1회
      const recent = b.similar.map((x: unknown) => String(x).slice(0, 120)).slice(0, 8);
      const q = await suggest(recent, String(b.mood || '').slice(0, 60));
      if (!q) return json({ ok: false, error: 'fail' });
      const s = await search(q, lang);
      await admin.from('dj_search_log').insert({ ip, cached: s.cached });
      const low = recent.map((x: string) => x.toLowerCase());
      const items = rank((s.items || []).filter((x: any) => x.kind !== 'cover' && !low.includes(String(x.title).toLowerCase())), '').slice(0, 3);
      return json({ ok: true, heard: q, items, best: items.length ? 0 : -1, note: '' });
    }
    if (b.card && typeof b.card === 'object') {   // 💌 엽서 1회
      const img = String(b.card.image || ''), txt = String(b.card.text || '');
      if (img && !/^https:\/\//.test(img)) return json({ ok: false, error: 'bad' });
      if (!img && !txt.trim()) return json({ ok: false, error: 'empty' });
      const tk: any = await take(String(b.room || ''), 'card'); if (!tk.ok) return json({ ok: false, error: tk.error });
      const c = await readCard(txt, img);
      const q = String(c.query || ((c.artist || '') + ' ' + (c.title || ''))).trim().slice(0, 120);
      let items: any[] = [];
      if (q) { const s = await search(q, lang); await admin.from('dj_search_log').insert({ ip, cached: s.cached }); items = rank(s.items || [], String(c.artist || '')).slice(0, 6); }
      return json({ ok: true, heard: q, artist: c.artist || '', title: c.title || '', note: String(c.story || '').slice(0, 200), items, best: items.length ? 0 : -1,
                    flags: { unsafe: !!c.unsafe, pii: !!c.pii } });
    }
    let heard = String(b.say || b.q || '').trim().slice(0, 500);
    if (!heard && b.audio) {
      const tk: any = await take(String(b.room || ''), 'voice'); if (!tk.ok) return json({ ok: false, error: tk.error });   // 💳 말로 신청 1회
      heard = await transcribe(String(b.audio), lang);
    }
    if (!heard) return json({ ok: false, error: 'empty' });
    const u = b.q ? { artist: '', title: '', note: '', query: heard, mood: '' } : await understand(heard, lang);
    const q = String(u.query || heard).slice(0, 120);
    const s = await search(q, lang);
    await admin.from('dj_search_log').insert({ ip, cached: s.cached });
    const items = rank(s.items || [], String(u.artist || '')).slice(0, 6);
    // 첫째가 둘째보다 확실히 나으면 바로 골라 줌, 아니면 고르게
    const best = items.length && (items.length === 1 || items[0].score - items[1].score >= 1.5) && !u.mood ? 0 : -1;
    return json({ ok: true, heard, artist: u.artist || '', title: u.title || '', note: u.note || '', mood: u.mood || '', items, best });
  } catch (e) {
    const m = String((e as Error).message || e);
    console.error('[dj-search]', m.slice(0, 160));
    return json({ ok: false, error: m === 'no_key' ? 'not_ready' : m.startsWith('stt') ? 'stt' : m.startsWith('yt 403') ? 'quota' : 'fail' });
  }
});
