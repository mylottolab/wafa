/* =====================================================================
   🌱 중고폰 부활 8번 「말로 부르기」 (2026-12-27)
   말하기(또는 글) → weve-ask 가 알아듣고 정리 →
     · 「큰딸에게 전화해」 → 연락처에서 찾아 바로 걸기 화면
     · 「내일 12시 OO식당에 2명 예약되는지 물어봐 줘」 → ✅ 승인 카드(누구에게 · 언제 · 전할 말 · 말해도 되는 것)
       → [승인하고 걸기] → weve_tel_add2 → 위브가 070으로 대신 걸고 → 끝나면 내 언어로 요약 · 알림
     · 궁금한 것 → 짧은 답(실시간 정보는 확인 못 한다고 솔직하게)
   ⚠ 위브는 사용자가 승인 카드에서 [승인]해야만 겁니다. 112 · 119 · 결제 · 계좌 · 비밀번호는 다루지 않습니다.
   글자: 한국어 · 영어는 여기, 나머지 14개 언어는 영어 글자를 서버(upr-translate)가 번역해 이 폰에 기억
   ===================================================================== */
(function(){
  'use strict';
  var V = {
    desc: ['버튼을 누르고 말씀하세요. 예: 「큰딸에게 전화해」 · 「내일 12시에 2명 예약되는지 OO식당 02-123-4567에 물어봐 줘」', 'Press the button and speak. e.g. "Call my daughter" · "Ask OO Restaurant 02-123-4567 if they have a table for 2 tomorrow at noon"'],
    tap: ['🎙 누르고 말하기', '🎙 Tap and speak'], stop: ['⏹ 다 말했어요', '⏹ Done speaking'], listen: ['듣고 있어요… (최대 30초)', 'Listening… (up to 30 seconds)'],
    think: ['알아듣는 중…', 'Understanding…'], or: ['또는 글로 적기', 'Or type it'], send: ['보내기', 'Send'], heard: ['들은 말', 'I heard'],
    cTitle: ['✅ 위브에게 맡기기 전에 확인해 주세요', '✅ Please check before Weve calls'], cWho: ['누구에게', 'Who to call'], cNum: ['전화번호', 'Phone number'],
    cWhen: ['언제', 'When'], cNow: ['지금 바로', 'Right now'], cAt: ['📅 시간 정하기', '📅 Pick a time'], cSay: ['위브가 할 일', 'What Weve will do'], cKo: ['상대에게는 한국어로 이렇게 전해요', 'Weve will say this to them in Korean'],
    cAllow: ['위브가 말해도 되는 것', 'What Weve may share about you'], cMe: ['위브가 부를 내 이름', 'Your name (Weve will say it)'],
    cAck: ['위브는 첫마디에 AI 비서임을 밝히고 070 번호로 겁니다. 통화는 기록 · 요약되고, 결제 · 계좌 · 비밀번호는 절대 다루지 않습니다.', 'Weve says it is an AI secretary first, and calls from a 070 number. The call is recorded and summarized. Weve never handles payments, bank details or passwords.'],
    cGo: ['승인하고 걸기', 'Approve and call'], cCancel: ['취소', 'Cancel'], again: ['다시 정리', 'Rework'],
    okNow: ['맡겼어요! 1분 안에 위브가 걸고, 끝나면 알려 드려요.', 'Done! Weve will call within a minute and let you know the result.'], okLater: ['맡겼어요! 정한 시간에 위브가 걸어요.', 'Done! Weve will call at the time you set.'],
    callBtn: ['📞 직접 전화 걸기', '📞 Call yourself'], noContact: ['연락처에서 찾지 못했어요. 번호를 말하거나 적어 주세요.', 'Not found in your contacts. Please say or type the number.'],
    mine: ['위브에게 맡긴 전화', 'Calls you gave Weve'], none: ['아직 없어요.', 'None yet.'], cancelBtn: ['취소하기', 'Cancel it'],
    s_wait: ['기다리는 중', 'Waiting'], s_dialing: ['거는 중', 'Calling'], s_bridging: ['거는 중', 'Calling'], s_talking: ['통화 중', 'On the call'], s_done: ['끝남', 'Done'],
    s_missed: ['안 받음', 'No answer'], s_busy: ['상대가 통화 중', 'Line busy'], s_fail: ['연결 실패', 'Failed'], s_cancel: ['취소함', 'Cancelled'], s_declined: ['거절', 'Declined'],
    e_no_balance: ['AI 시간이 1분 이상 있어야 해요. 0번 → 이용권에서 AI 이용권을 살 수 있어요.', 'You need at least 1 minute of AI time. Get AI time from 0 → Passes.'],
    e_bad_number: ['전화번호를 확인해 주세요 (휴대폰 · 지역번호 · 070 · 긴급번호는 안 돼요).', 'Please check the number (mobile, landline or 070; no emergency numbers).'],
    e_day_limit: ['오늘은 더 맡길 수 없어요.', 'You have reached today\'s limit.'], e_same_limit: ['같은 번호에는 하루 2번까지예요.', 'Up to 2 calls a day to the same number.'],
    e_no_line: ['대신 걸기 번호를 준비 중이에요. 조금 뒤에 다시 해 주세요.', 'The calling line is being set up. Please try again later.'], e_not_open: ['대신 걸기가 아직 열리지 않았어요.', 'Calling for you is not open yet.'],
    toAi: ['위브에게 대신 걸기로 맡기기 (직접 고치기)', 'Have Weve make this call (edit it yourself)'],
    e_fail: ['잘 알아듣지 못했어요. 다시 말씀해 주세요.', 'Sorry, I did not catch that. Please try again.'], e_mic: ['마이크를 쓸 수 없어요. 글로 적어 주세요.', 'The microphone is not available. Please type instead.'],
    e_empty: ['용건을 조금 더 자세히 적어 주세요.', 'Please describe the task in a bit more detail.'], e_too_long: ['조금 짧게 말씀해 주세요.', 'Please keep it shorter.'], e_login: ['다시 로그인해 주세요.', 'Please log in again.'],
    e_past: ['지난 시간이에요.', 'That time has passed.'], e_too_far: ['7일 안으로만 맡길 수 있어요.', 'Only within 7 days.'], e_too_many: ['기다리는 전화가 너무 많아요.', 'Too many calls are waiting.'],
    tip: ['🌏 외국어로 말씀하셔도, 위브는 한국 상대에게 한국어로 전하고 결과는 고른 언어로 알려 드려요.', '🌏 Speak in your language — Weve talks to Korean businesses in Korean and reports back in yours.']
  };
  var C = null, TR = {};
  function vt(k){
    var p = V[k]; if (!p) return k;
    if (C.LANG === 'ko') return p[0]; if (C.LANG === 'en') return p[1];
    return TR[p[1]] || p[1];
  }
  /* 14개 언어: 영어 글자를 서버에서 번역해 이 폰에 기억 */
  async function loadTr(){
    if (C.LANG === 'ko' || C.LANG === 'en') return;
    var ck = 'upr_vtr_' + C.LANG; try { TR = JSON.parse(localStorage.getItem(ck) || '{}') || {}; } catch (e) { TR = {}; }
    var miss = Object.keys(V).map(function(k){ return V[k][1]; }).filter(function(s){ return !TR[s]; });
    if (!miss.length) return;
    try {
      var key = AL.SUPABASE_ANON;
      for (var i = 0; i < miss.length; i += 60) {
        var r = await fetch(AL.SUPABASE_URL + '/functions/v1/upr-translate', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + key }, body: JSON.stringify({ lang: C.LANG, texts: miss.slice(i, i + 60) }) });
        var j = await r.json(); Object.assign(TR, (j && j.t) || {});
      }
      localStorage.setItem(ck, JSON.stringify(TR));
    } catch (e) {}
  }
  var esc = function(s){ return C.esc(s); };
  function fmtNum(n){ n = String(n || '').replace(/\D/g, ''); if (/^02/.test(n)) return n.replace(/^(02)(\d{3,4})(\d{4})$/, '$1-$2-$3'); return n.replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3'); }

  async function render(ctx){
    C = ctx; await loadTr();
    C.page('🎙 ' + esc(C.t('k8')),
      '<p>' + esc(vt('desc')) + '</p>' +
      '<button class="btn" type="button" id="vMic" style="min-height:88px;font-size:22px">' + esc(vt('tap')) + '</button>' +
      '<p class="note" id="vSt" aria-live="polite"></p>' +
      '<details><summary class="note" style="cursor:pointer">' + esc(vt('or')) + '</summary><div class="row" style="margin-top:8px"><input class="t" id="vTx" maxlength="400" style="flex:3"><button class="btn g" type="button" id="vSend" style="min-height:48px;flex:1">' + esc(vt('send')) + '</button></div></details>' +
      '<div id="vOut"></div>' +
      '<p class="note">' + esc(vt('tip')) + '</p>' +
      '<h2 style="font-size:18px;margin:8px 0 0">📤 ' + esc(vt('mine')) + '</h2><div id="vMine" class="note">…</div>');
    document.getElementById('vMic').onclick = mic;
    document.getElementById('vSend').onclick = function(){ var v = document.getElementById('vTx').value.trim(); if (v) ask({ text: v }); };
    mine();
  }
  var rec = null, chunks = [], timer = 0;
  async function mic(){
    var b = document.getElementById('vMic'), st = document.getElementById('vSt');
    if (rec && rec.state === 'recording') { rec.stop(); return; }
    var stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { st.textContent = vt('e_mic'); return; }
    var mt = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].filter(function(m){ return window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m); })[0] || '';
    try { rec = new MediaRecorder(stream, mt ? { mimeType: mt } : undefined); } catch (e) { st.textContent = vt('e_mic'); stream.getTracks().forEach(function(t){ t.stop(); }); return; }
    chunks = [];
    rec.ondataavailable = function(e){ if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = function(){
      clearTimeout(timer); stream.getTracks().forEach(function(t){ t.stop(); });
      b.textContent = vt('tap'); b.style.background = '';
      var blob = new Blob(chunks, { type: rec.mimeType || mt || 'audio/webm' });
      if (blob.size < 1200) { st.textContent = vt('e_fail'); return; }
      var fr = new FileReader(); fr.onload = function(){ ask({ audio: String(fr.result).split(',')[1], mime: blob.type }); }; fr.readAsDataURL(blob);
    };
    rec.start(); b.textContent = vt('stop'); b.style.background = 'var(--o)'; st.textContent = vt('listen');
    timer = setTimeout(function(){ if (rec && rec.state === 'recording') rec.stop(); }, 30000);
  }
  // 2026-12-28 functions.invoke 는 로그인 표 대신 공용 열쇠를 실어 401이 났음 → 함정 ⑤처럼 표를 직접 실어 보냄
  async function weveAsk(body){
    try {
      var sess = await AL.sb.auth.getSession(), tok = sess && sess.data && sess.data.session && sess.data.session.access_token;
      if (!tok) return { d: { ok: false, error: 'login' }, code: '' };
      var res = await fetch(AL.SUPABASE_URL + '/functions/v1/weve-ask', { method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok, 'apikey': AL.SUPABASE_ANON },
        body: JSON.stringify(body) });
      var d = await res.json().catch(function(){ return null; });
      return { d: d, code: res.ok ? '' : String(res.status) };
    } catch (e) { return { d: null, code: 'net' }; }
  }
  async function ask(body){
    var st = document.getElementById('vSt'), out = document.getElementById('vOut');
    st.textContent = vt('think'); out.innerHTML = '';
    body.lang = C.LANG;
    var rr = await weveAsk(body), d = rr.d, code = rr.code;
    if (!d || !d.ok) { st.textContent = vt('e_' + ((d && d.error) || 'fail')) + (code ? ' (' + code + ')' : '') ; return; }
    st.textContent = '';
    var h = '<div class="card" style="margin-top:8px"><p class="note">' + esc(vt('heard')) + '</p><p style="color:var(--ink);font-weight:700">“' + esc(d.heard) + '”</p>' + (d.reply ? '<p>' + esc(d.reply) + '</p>' : '');
    if (d.intent === 'question' && d.answer) h += '<p style="color:var(--ink)">' + esc(d.answer) + '</p>';
    h += '</div>';
    out.innerHTML = h;
    if (d.intent === 'ai_call') return card(d);
    if (d.intent === 'contact_call') await contact(d);
    // 2026-12-28 잘못 알아들었어도 직접 고쳐 맡길 수 있게
    out.insertAdjacentHTML('beforeend', '<button class="btn g" type="button" id="vToAi" style="margin-top:8px">📤 ' + esc(vt('toAi')) + '</button>');
    document.getElementById('vToAi').onclick = function(){ this.remove(); card(d); };
  }
  async function contact(d){
    var out = document.getElementById('vOut'), list = [];
    try { var r = await AL.sb.rpc('wafa_contacts'); list = (r && r.data) || []; } catch (e) {}
    var w = String(d.who || '').replace(/\s/g, '').toLowerCase(), hit = null;
    if (d.number) hit = { name: d.who || '', number: d.number };
    else if (w) hit = list.find(function(c){ var n = String(c.name || '').replace(/\s/g, '').toLowerCase(); return n && (n === w || n.indexOf(w) >= 0 || w.indexOf(n) >= 0); });
    out.insertAdjacentHTML('beforeend', hit
      ? '<a class="btn" style="margin-top:8px" href="../wafa_dial.html?n=' + encodeURIComponent(String(hit.number).replace(/\D/g, '')) + '">' + esc(vt('callBtn')) + ' · ' + esc(hit.name || '') + ' ' + esc(fmtNum(hit.number)) + '</a>'
      : '<p class="msg" style="margin-top:8px">' + esc(vt('noContact')) + '</p>');
  }
  async function card(d){
    var out = document.getElementById('vOut'), me = {};
    try { var r = await AL.sb.rpc('weve_tel_ready'); me = (r && r.data) || {}; } catch (e) {}
    var whenV = d.when ? d.when : '';
    out.insertAdjacentHTML('beforeend',
      '<div class="card" style="margin-top:8px;border-color:var(--g)"><h2 style="font-size:19px">' + esc(vt('cTitle')) + '</h2>' +
      '<label class="note">' + esc(vt('cWho')) + '<input class="t" id="aWho" maxlength="30" value="' + esc(d.who || '') + '" style="width:100%"></label>' +
      '<label class="note">' + esc(vt('cNum')) + '<input class="t" id="aNum" inputmode="tel" maxlength="16" value="' + esc(fmtNum(d.number || '')) + '" style="width:100%;font-size:20px"></label>' +
      '<label class="note">' + esc(vt('cWhen')) + '<select class="t" id="aWhenK" style="width:100%"><option value="now">' + esc(vt('cNow')) + '</option><option value="at"' + (whenV ? ' selected' : '') + '>' + esc(vt('cAt')) + '</option></select>' +
        '<input class="t" id="aWhen" type="datetime-local" value="' + esc(whenV) + '" style="width:100%;margin-top:6px' + (whenV ? '' : ';display:none') + '"></label>' +
      '<label class="note">' + esc(vt('cSay')) + '<textarea class="t" id="aSayU" rows="4" style="width:100%;font:inherit;font-size:16px;line-height:1.5">' + esc(C.LANG === 'ko' ? (d.topic_ko || '') : (d.topic_user || '')) + '</textarea></label>' +
      (C.LANG === 'ko' ? '' : '<p class="note" style="margin:0">🇰🇷 ' + esc(vt('cKo')) + ': <span id="aKo" style="color:var(--ink)">' + esc(d.topic_ko || '') + '</span> <button class="btn g" type="button" id="aRe" style="min-height:34px;font-size:13px;display:inline-flex">' + esc(vt('again')) + '</button></p>') +
      '<label class="note">' + esc(vt('cAllow')) + '<input class="t" id="aAllow" maxlength="300" value="' + esc(C.LANG === 'ko' ? (d.allow_ko || '') : (d.allow_user || '')) + '" style="width:100%"></label>' +
      '<label class="note">' + esc(vt('cMe')) + '<input class="t" id="aMe" maxlength="30" value="' + esc(me.name || '') + '" style="width:100%"></label>' +
      '<label class="note" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="aAck" style="width:22px;height:22px;flex:none"> ' + esc(vt('cAck')) + '</label>' +
      '<div class="row"><button class="btn" type="button" id="aGo">✅ ' + esc(vt('cGo')) + '</button><button class="btn g" type="button" id="aNo">' + esc(vt('cCancel')) + '</button></div>' +
      '<p class="msg" id="aMsg" aria-live="polite"></p></div>');
    var ko = d.topic_ko || '', allowKo = d.allow_ko || '';
    document.getElementById('aWhenK').onchange = function(){ document.getElementById('aWhen').style.display = this.value === 'at' ? '' : 'none'; };
    document.getElementById('aNo').onclick = function(){ document.getElementById('vOut').innerHTML = ''; };
    var re = document.getElementById('aRe');
    if (re) re.onclick = async function(){   /* 고친 말을 다시 한국어로 정리 */
      re.disabled = true;
      var x = (await weveAsk({ text: (document.getElementById('aWho').value + ' ' + document.getElementById('aNum').value + ' : ' + document.getElementById('aSayU').value), lang: C.LANG })).d; if (x && x.ok && x.topic_ko) { ko = x.topic_ko; allowKo = x.allow_ko || allowKo; document.getElementById('aKo').textContent = ko; }
      re.disabled = false;
    };
    document.getElementById('aGo').onclick = async function(){
      var m = document.getElementById('aMsg'), b = this;
      if (!document.getElementById('aAck').checked) { m.textContent = '☑ ' + vt('cAck'); return; }
      var say = document.getElementById('aSayU').value.trim();
      var topic = C.LANG === 'ko' ? say : (ko || say);
      var at = null; if (document.getElementById('aWhenK').value === 'at' && document.getElementById('aWhen').value) at = new Date(document.getElementById('aWhen').value).toISOString();
      b.disabled = true;
      var r; try { r = await AL.sb.rpc('weve_tel_add2', { p_to: document.getElementById('aNum').value, p_name: document.getElementById('aWho').value, p_topic: topic,
        p_allow: C.LANG === 'ko' ? document.getElementById('aAllow').value : (allowKo ? allowKo + ' (' + document.getElementById('aAllow').value + ')' : document.getElementById('aAllow').value),
        p_lang: C.LANG, p_myname: document.getElementById('aMe').value, p_req: d.heard, p_at: at }); } catch (e) { r = { error: e }; }   // 2026-12-28 rpc 에는 .catch 가 없어 단추가 멈췄음
      var x = r && r.data;
      if (!x || !x.ok) { b.disabled = false; m.textContent = vt('e_' + ((x && x.error) || 'fail')) + ((r && r.error && r.error.message) ? ' (' + String(r.error.message).slice(0, 60) + ')' : ''); return; }
      m.style.color = 'var(--g)'; m.textContent = x.now ? vt('okNow') : vt('okLater');
      setTimeout(mine, 1500);
    };
  }
  async function mine(){
    var el = document.getElementById('vMine'); if (!el) return;
    var r; try { r = await AL.sb.rpc('weve_tel_mine'); } catch (e) { r = null; }
    var L = (r && r.data) || [];
    if (!L.length) { el.textContent = vt('none'); return; }
    el.innerHTML = L.slice(0, 15).map(function(j){
      var tm = new Date(j.at); var ts = (tm.getMonth() + 1) + '/' + tm.getDate() + ' ' + String(tm.getHours()).padStart(2, '0') + ':' + String(tm.getMinutes()).padStart(2, '0');
      return '<div class="card" style="padding:12px;margin-top:8px;gap:4px"><div style="display:flex;justify-content:space-between;gap:8px;color:var(--ink)"><b>' + esc(j.name || fmtNum(j.to)) + '</b><span>' + esc(vt('s_' + j.status)) + '</span></div>' +
        '<span class="note">' + ts + ' · ' + esc(fmtNum(j.to)) + '</span>' + (j.note ? '<span style="color:var(--ink)">💬 ' + esc(j.note) + '</span>' : '') +
        (j.status === 'wait' ? '<button class="btn g" type="button" data-cx="' + j.id + '" style="min-height:38px;font-size:14px">' + esc(vt('cancelBtn')) + '</button>' : '') + '</div>';
    }).join('');
    el.querySelectorAll('[data-cx]').forEach(function(b){ b.onclick = async function(){ try { await AL.sb.rpc('weve_tel_cancel', { p_id: b.dataset.cx }); } catch (e) {} mine(); }; });
    if (L.some(function(j){ return /^(wait|dialing|bridging|talking)$/.test(j.status); })) setTimeout(function(){ if (document.getElementById('vMine')) mine(); }, 10000);
  }
  window.UPR_VOICE = { render: render };
})();
