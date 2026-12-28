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
    tplT: ['자주 맡기는 일', 'Common tasks'], t_hold: ['🎧 고객센터 대기', '🎧 Wait on hold for me'],
    hT: ['🎧 고객센터 대기 대신하기', '🎧 Wait on hold for me'], hName: ['고객센터 이름', 'Service center'], hNum: ['고객센터 번호 (예: 1588-0000)', 'Number (e.g. 1588-0000)'],
    hDg: ['누를 번호 순서 (모르면 비워 두세요)', 'Keys to press in order (leave empty if unsure)'], hDgPh: ['예: 2, 1, 0', 'e.g. 2, 1, 0'],
    hMy: ['상담원이 받으면 연결할 내 휴대폰', 'My mobile to connect when an agent answers'], hNote: ['용건 메모 (선택 · 나만 봄)', 'Note (optional, only for you)'],
    hAck: ['기다리는 동안 AI 시간은 반값, 최대 {m}분까지 기다려요. 상담원이 받으면 070으로 내 휴대폰에 전화가 가요. 본인 확인 · 결제 · 계좌 상담은 제가 직접 해요.', 'While waiting, AI time is charged at half rate, up to {m} min. When an agent answers, Weve calls my mobile from a 070 number. I handle identity checks and payments myself.'],
    hGo: ['🎧 대기 맡기기', '🎧 Start waiting'], hOk: ['맡겼어요! 위브가 걸어서 기다리다가, 상담원이 받으면 바로 전화드려요.', 'Done! Weve will call, wait, and ring you as soon as an agent answers.'],
    e_bad_my_phone: ['내 휴대폰 번호(010…)를 확인해 주세요.', 'Please check your mobile number (010…).'], e_bad_digits: ['누를 번호는 12자리까지예요.', 'Up to 12 keys.'], tplHint: ['○ 부분을 내용에 맞게 고쳐 주세요.', 'Please replace the ○ parts with your details.'],
    t_book: ['📅 예약하기', '📅 Book'], t_change: ['🔄 시간 바꾸기', '🔄 Change time'], t_cancel: ['❌ 예약 취소', '❌ Cancel booking'], t_ask: ['❓ 물어보기', '❓ Ask a question'],
    t_care: ['💗 안부 전화', '💗 Check-in call'], t_self: ['⏰ 나에게 알림', '⏰ Remind me'], t_multi: ['🔎 여러 곳 물어보기', '🔎 Ask several places'], t_ticket: ['🎫 예매 알림', '🎫 Ticket alert'],
    p_book: ['○월 ○일 ○시에 ○명 예약되는지 여쭤보고, 되면 예약해 주세요. 예약자 이름은 ○○○입니다.', 'Ask if a table/slot for ○ people is available on ○ (date) at ○ (time), and book it if possible. The name is ○○○.'],
    p_change: ['○월 ○일 ○시 ○○○ 이름의 예약을 ○시로 바꿀 수 있는지 여쭤보고, 되면 바꿔 주세요.', 'Ask if the booking for ○○○ on ○ at ○ can move to ○, and change it if possible.'],
    p_cancel: ['○월 ○일 ○시 ○○○ 이름의 예약을 취소해 주세요.', 'Please cancel the booking for ○○○ on ○ at ○.'],
    p_ask: ['오늘 몇 시까지 영업하는지, ○○이 있는지 여쭤봐 주세요.', 'Ask until what time they are open today and whether they have ○○.'],
    p_care: ['안부를 여쭙고, 식사와 약은 드셨는지, 불편한 곳은 없는지 여쭤봐 주세요.', 'Say hello, ask whether they have eaten and taken their medicine, and whether anything feels wrong.'],
    p_self: ['○○○ 일정을 잊지 않도록 알려 주세요.', 'Remind me about ○○○ so I do not forget.'],
    p_multi: ['○○ 가격과 가장 빠른 가능한 날짜를 여쭤봐 주세요.', 'Ask the price of ○○ and the earliest available date.'],
    p_ticket: ['○○ 예매가 곧 열린다고 알려 주세요. 예매 앱을 열어 직접 예매하시라고 전해 주세요.', 'Tell me that ○○ tickets open soon and that I should open the ticket app and book myself.'],
    me: ['나', 'Me'], myNum: ['내 휴대폰 번호', 'My mobile number'],
    cDaily: ['🔁 매일 이 시각에', '🔁 Every day at'], cWeekdays: ['🔁 평일(월~금) 이 시각에', '🔁 Weekdays (Mon–Fri) at'], cWeekly: ['🔁 고른 요일마다', '🔁 On chosen days'],
    dows: ['월,화,수,목,금,토,일', 'Mon,Tue,Wed,Thu,Fri,Sat,Sun'], addPlace: ['＋ 한 곳 더 (최대 3곳)', '+ One more place (up to 3)'], place: ['곳', 'Place'],
    okRep: ['맡겼어요! 정한 시각마다 위브가 걸어요. 아래 「반복 전화」에서 언제든 멈출 수 있어요.', 'Done! Weve will call at that time. You can stop it any time under "Repeating calls".'],
    okMulti: ['맡겼어요! 위브가 차례로 걸고, 다 끝나면 비교해서 알려 드려요.', 'Done! Weve will call them one by one and send you a comparison.'],
    repT: ['🔁 반복 전화', '🔁 Repeating calls'], repStop: ['멈추기', 'Stop'], grpT: ['📊 여러 곳 물어본 결과', '📊 Comparison results'], grpWait: ['아직 전화하는 중이에요…', 'Still calling…'],
    tkT: ['🎫 예매 앱 바로가기', '🎫 Ticket apps'], tkNote: ['위브는 표를 대신 사지 않아요. 예매 열리는 시각에 「🎫 예매 알림」으로 전화해 드려요.', 'Weve does not buy tickets for you. Use "🎫 Ticket alert" and Weve will call you when booking opens.'],
    e_fill: ['○ 부분을 내용에 맞게 고쳐 주세요.', 'Please replace the ○ parts first.'], e_bad_time: ['시각을 골라 주세요.', 'Please pick a time.'], e_bad_days: ['요일을 하나 이상 골라 주세요.', 'Please pick at least one day.'],
    e_repeat_limit: ['반복 전화는 5개까지예요.', 'Up to 5 repeating calls.'], e_multi_n: ['여러 곳은 2~3곳이에요.', 'Please enter 2 or 3 places.'],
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

  /* 2026-12-28 자주 맡기는 일 · 여러 곳 · 반복 · 예매 알림 (wafa/sql/42_weve_more.sql) */
  var TPL = ['book', 'change', 'cancel', 'ask', 'care', 'self', 'multi', 'hold', 'ticket'];
  var TK = [['코레일톡', 'https://www.letskorail.com', 'Korail'], ['SRT', 'https://etk.srail.kr', 'SRT'], ['NOL 티켓(인터파크)', 'https://tickets.interpark.com', 'NOL Ticket (Interpark)'],
            ['예스24 티켓', 'https://ticket.yes24.com', 'YES24 Ticket'], ['멜론티켓', 'https://ticket.melon.com', 'Melon Ticket'], ['티켓링크', 'https://www.ticketlink.co.kr', 'Ticketlink']];
  function openTpl(k){
    if (k === 'hold') return openHold();
    var txt = vt('p_' + k), d = { intent: 'ai_call', topic_ko: C.LANG === 'ko' ? txt : '', topic_user: txt, heard: '[' + k + ']' };
    var opt = { tpl: k };
    if (k === 'care') opt.when = 'daily';
    if (k === 'self' || k === 'ticket') { d.who = vt('me'); opt.self = true; opt.when = k === 'ticket' ? 'at' : 'daily'; }
    if (k === 'multi') opt.multi = true;
    document.getElementById('vOut').innerHTML = '';
    card(d, opt).then(function(){ var c = document.getElementById('aSayU'); if (c) { c.focus(); c.scrollIntoView({ block: 'center' }); } });
  }
  async function render(ctx){
    C = ctx; await loadTr();
    C.page('🎙 ' + esc(C.t('k8')),
      '<p>' + esc(vt('desc')) + '</p>' +
      '<button class="btn" type="button" id="vMic" style="min-height:88px;font-size:22px">' + esc(vt('tap')) + '</button>' +
      '<p class="note" id="vSt" aria-live="polite"></p>' +
      '<details><summary class="note" style="cursor:pointer">' + esc(vt('or')) + '</summary><div class="row" style="margin-top:8px"><input class="t" id="vTx" maxlength="400" style="flex:3"><button class="btn g" type="button" id="vSend" style="min-height:48px;flex:1">' + esc(vt('send')) + '</button></div></details>' +
      '<p class="note" style="margin:6px 0 0;font-weight:800;color:var(--ink)">' + esc(vt('tplT')) + '</p><div id="vTpl" style="display:flex;flex-wrap:wrap;gap:6px">' +
        TPL.map(function(k){ return '<button class="btn g" type="button" data-tpl="' + k + '" style="min-height:40px;font-size:14.5px;flex:1 1 auto;width:auto">' + esc(vt('t_' + k)) + '</button>'; }).join('') + '</div>' +
      '<div id="vOut"></div>' +
      '<p class="note">' + esc(vt('tip')) + '</p>' +
      '<div id="vGrp"></div>' +
      '<h2 style="font-size:18px;margin:8px 0 0">📤 ' + esc(vt('mine')) + '</h2><div id="vMine" class="note">…</div>' +
      '<h2 style="font-size:18px;margin:12px 0 0">' + esc(vt('repT')) + '</h2><div id="vRep" class="note">…</div>' +
      '<details style="margin-top:12px"><summary style="cursor:pointer;font-weight:800">' + esc(vt('tkT')) + '</summary><p class="note">' + esc(vt('tkNote')) + '</p><div style="display:flex;flex-wrap:wrap;gap:6px">' +
        TK.map(function(x){ return '<a class="btn g" style="min-height:40px;font-size:14px;width:auto;flex:1 1 40%" href="' + x[1] + '" target="_blank" rel="noopener">' + esc(C.LANG === 'ko' ? x[0] : x[2]) + '</a>'; }).join('') + '</div></details>');
    document.querySelectorAll('[data-tpl]').forEach(function(b){ b.onclick = function(){ openTpl(b.dataset.tpl); }; });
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
  async function card(d, opt){
    opt = opt || {};
    var out = document.getElementById('vOut'), me = {};
    try { var r = await AL.sb.rpc('weve_tel_ready'); me = (r && r.data) || {}; } catch (e) {}
    var whenV = d.when ? d.when : '';
    out.insertAdjacentHTML('beforeend',
      '<div class="card" style="margin-top:8px;border-color:var(--g)"><h2 style="font-size:19px">' + esc(vt('cTitle')) + '</h2>' +
      (opt.tpl ? '<p class="note" style="margin:0;color:var(--g);font-weight:800">✏️ ' + esc(vt('tplHint')) + '</p>' : '') +
      '<div id="aPlaces">' + place(1, d.who, d.number, opt.self) + '</div>' +
      (opt.multi ? '<button class="btn g" type="button" id="aAdd" style="min-height:38px;font-size:14px">' + esc(vt('addPlace')) + '</button>' : '') +
      '<label class="note">' + esc(vt('cWhen')) + '<select class="t" id="aWhenK" style="width:100%"><option value="now">' + esc(vt('cNow')) + '</option><option value="at"' + (whenV || opt.when === 'at' ? ' selected' : '') + '>' + esc(vt('cAt')) + '</option>' +
        (opt.multi ? '' : '<option value="daily"' + (opt.when === 'daily' ? ' selected' : '') + '>' + esc(vt('cDaily')) + '</option><option value="weekdays">' + esc(vt('cWeekdays')) + '</option><option value="weekly">' + esc(vt('cWeekly')) + '</option>') + '</select>' +
        '<input class="t" id="aWhen" type="datetime-local" value="' + esc(whenV) + '" style="width:100%;margin-top:6px' + (whenV || opt.when === 'at' ? '' : ';display:none') + '">' +
        '<input class="t" id="aHH" type="time" value="09:00" style="width:100%;margin-top:6px' + (opt.when === 'daily' ? '' : ';display:none') + '">' +
        '<span id="aDows" style="display:none;flex-wrap:wrap;gap:6px;margin-top:6px">' + vt('dows').split(',').map(function(w, i){ return '<label style="display:inline-flex;gap:4px;align-items:center;color:var(--ink)"><input type="checkbox" data-dow="' + (i + 1) + '"' + (i < 5 ? ' checked' : '') + '>' + esc(w) + '</label>'; }).join('') + '</span></label>' +
      '<label class="note">' + esc(vt('cSay')) + '<textarea class="t" id="aSayU" rows="4" style="width:100%;font:inherit;font-size:16px;line-height:1.5">' + esc(C.LANG === 'ko' ? (d.topic_ko || '') : (d.topic_user || '')) + '</textarea></label>' +
      (C.LANG === 'ko' ? '' : '<p class="note" style="margin:0">🇰🇷 ' + esc(vt('cKo')) + ': <span id="aKo" style="color:var(--ink)">' + esc(d.topic_ko || '') + '</span> <button class="btn g" type="button" id="aRe" style="min-height:34px;font-size:13px;display:inline-flex">' + esc(vt('again')) + '</button></p>') +
      '<label class="note">' + esc(vt('cAllow')) + '<input class="t" id="aAllow" maxlength="300" value="' + esc(C.LANG === 'ko' ? (d.allow_ko || '') : (d.allow_user || '')) + '" style="width:100%"></label>' +
      '<label class="note">' + esc(vt('cMe')) + '<input class="t" id="aMe" maxlength="30" value="' + esc(me.name || '') + '" style="width:100%"></label>' +
      '<label class="note" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="aAck" style="width:22px;height:22px;flex:none"> ' + esc(vt('cAck')) + '</label>' +
      '<div class="row"><button class="btn" type="button" id="aGo">✅ ' + esc(vt('cGo')) + '</button><button class="btn g" type="button" id="aNo">' + esc(vt('cCancel')) + '</button></div>' +
      '<p class="msg" id="aMsg" aria-live="polite"></p></div>');
    var ko = d.topic_ko || '', allowKo = d.allow_ko || '';
    document.getElementById('aWhenK').onchange = function(){ var v = this.value;
      document.getElementById('aWhen').style.display = v === 'at' ? '' : 'none';
      document.getElementById('aHH').style.display = /^(daily|weekdays|weekly)$/.test(v) ? '' : 'none';
      document.getElementById('aDows').style.display = v === 'weekly' ? 'flex' : 'none'; };
    var add = document.getElementById('aAdd');
    if (add) add.onclick = function(){ var n = document.querySelectorAll('#aPlaces [data-place]').length; if (n < 3) document.getElementById('aPlaces').insertAdjacentHTML('beforeend', place(n + 1)); if (n + 1 >= 3) add.remove(); };
    if (opt.multi) add.onclick();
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
      var wk = document.getElementById('aWhenK').value;
      var at = null; if (wk === 'at' && document.getElementById('aWhen').value) at = new Date(document.getElementById('aWhen').value).toISOString();
      var allow = C.LANG === 'ko' ? document.getElementById('aAllow').value : (allowKo ? allowKo + ' (' + document.getElementById('aAllow').value + ')' : document.getElementById('aAllow').value);
      var P = [].slice.call(document.querySelectorAll('#aPlaces [data-place]')).map(function(el){ return { name: el.querySelector('.pW').value, number: el.querySelector('.pN').value.replace(/\D/g, '') }; }).filter(function(p){ return p.number; });
      if (/○/.test(topic)) { m.textContent = vt('e_fill'); return; }
      b.disabled = true;
      var r, mode = /^(daily|weekdays|weekly)$/.test(wk) ? 'rep' : (P.length > 1 ? 'multi' : 'one');
      try {
        if (mode === 'rep') {
          var days = wk === 'daily' ? [1,2,3,4,5,6,7] : wk === 'weekdays' ? [1,2,3,4,5] : [].slice.call(document.querySelectorAll('#aDows [data-dow]')).filter(function(c){ return c.checked; }).map(function(c){ return +c.dataset.dow; });
          r = await AL.sb.rpc('weve_tel_repeat_add', { p_to: (P[0] || {}).number || '', p_name: (P[0] || {}).name || '', p_topic: topic, p_allow: allow, p_lang: C.LANG,
            p_myname: document.getElementById('aMe').value, p_hhmm: document.getElementById('aHH').value, p_days: days });
        } else if (mode === 'multi') {
          r = await AL.sb.rpc('weve_tel_multi', { p_targets: P, p_topic: topic, p_allow: allow, p_lang: C.LANG, p_myname: document.getElementById('aMe').value, p_req: d.heard, p_at: at });
        } else {
          r = await AL.sb.rpc('weve_tel_add2', { p_to: (P[0] || {}).number || '', p_name: (P[0] || {}).name || '', p_topic: topic, p_allow: allow,
            p_lang: C.LANG, p_myname: document.getElementById('aMe').value, p_req: d.heard, p_at: at });
        }
      } catch (e) { r = { error: e }; }   // rpc 에는 .catch 가 없음 → try 로
      var x = r && r.data;
      if (!x || !x.ok) { b.disabled = false; m.textContent = vt('e_' + ((x && x.error) || 'fail')) + ((r && r.error && r.error.message) ? ' (' + String(r.error.message).slice(0, 60) + ')' : ''); return; }
      if (mode !== 'one') { m.style.color = 'var(--g)'; m.textContent = vt(mode === 'rep' ? 'okRep' : 'okMulti'); setTimeout(mine, 1500); return; }
      m.style.color = 'var(--g)'; m.textContent = x.now ? vt('okNow') : vt('okLater');
      setTimeout(mine, 1500);
    };
  }
  function openHold(){
    var out = document.getElementById('vOut'), m = 20;
    out.innerHTML = '<div class="card" style="padding:14px;gap:8px;border-color:var(--g)"><b style="font-size:18px;color:var(--ink)">' + esc(vt('hT')) + '</b>' +
      '<label class="note">' + esc(vt('hName')) + '<input class="t" id="hName" maxlength="30" style="width:100%"></label>' +
      '<label class="note">' + esc(vt('hNum')) + '<input class="t" id="hNum" inputmode="tel" maxlength="16" style="width:100%;font-size:20px"></label>' +
      '<label class="note">' + esc(vt('hDg')) + '<input class="t" id="hDg" inputmode="tel" maxlength="30" placeholder="' + esc(vt('hDgPh')) + '" style="width:100%"></label>' +
      '<label class="note">' + esc(vt('hMy')) + '<input class="t" id="hMy" inputmode="tel" maxlength="16" style="width:100%;font-size:20px"></label>' +
      '<label class="note">' + esc(vt('hNote')) + '<input class="t" id="hNote" maxlength="200" style="width:100%"></label>' +
      '<label style="display:flex;gap:8px;align-items:flex-start;color:var(--ink)"><input type="checkbox" id="hAck" style="margin-top:4px"><span class="note" style="margin:0">' + esc(vt('hAck').replace('{m}', m)) + '</span></label>' +
      '<button class="btn" type="button" id="hGo">' + esc(vt('hGo')) + '</button><p class="note" id="hMsg" aria-live="polite" style="margin:0"></p></div>';
    document.getElementById('hName').focus();
    document.getElementById('hGo').onclick = async function(){
      var b = this, msg = document.getElementById('hMsg');
      if (!document.getElementById('hAck').checked) { msg.textContent = '☑ ' + vt('hAck').replace('{m}', m); return; }
      b.disabled = true; var r;
      try { r = await AL.sb.rpc('weve_hold_add', { p_to: document.getElementById('hNum').value, p_name: document.getElementById('hName').value,
        p_digits: document.getElementById('hDg').value, p_my_phone: document.getElementById('hMy').value, p_note: document.getElementById('hNote').value }); } catch (e) { r = { error: e }; }
      var x = r && r.data;
      if (!x || !x.ok) { b.disabled = false; msg.textContent = vt('e_' + ((x && x.error) || 'fail')); return; }
      msg.style.color = 'var(--g)'; msg.textContent = vt('hOk'); setTimeout(mine, 1500);
    };
  }
  function place(i, who, num, self){
    return '<div data-place="' + i + '" style="display:flex;flex-direction:column;gap:4px;' + (i > 1 ? 'border-top:1px dashed var(--line);padding-top:6px' : '') + '">' +
      '<label class="note">' + esc(vt('cWho')) + (i > 1 || document.querySelector('#aAdd') ? ' · ' + esc(vt('place')) + ' ' + i : '') + '<input class="t pW"' + (i === 1 ? ' id="aWho"' : '') + ' maxlength="30" value="' + esc(who || '') + '" style="width:100%"></label>' +
      '<label class="note">' + esc(self ? vt('myNum') : vt('cNum')) + '<input class="t pN"' + (i === 1 ? ' id="aNum"' : '') + ' inputmode="tel" maxlength="16" value="' + esc(fmtNum(num || '')) + '" style="width:100%;font-size:20px"></label></div>';
  }
  async function mine(){
    var el = document.getElementById('vMine'); if (!el) return;
    var r; try { r = await AL.sb.rpc('weve_tel_mine'); } catch (e) { r = null; }
    var L = (r && r.data) || [];
    if (!L.length) { el.textContent = vt('none'); extras(); return; }
    el.innerHTML = L.slice(0, 15).map(function(j){
      var tm = new Date(j.at); var ts = (tm.getMonth() + 1) + '/' + tm.getDate() + ' ' + String(tm.getHours()).padStart(2, '0') + ':' + String(tm.getMinutes()).padStart(2, '0');
      return '<div class="card" style="padding:12px;margin-top:8px;gap:4px"><div style="display:flex;justify-content:space-between;gap:8px;color:var(--ink)"><b>' + esc(j.name || fmtNum(j.to)) + '</b><span>' + esc(vt('s_' + j.status)) + '</span></div>' +
        '<span class="note">' + ts + ' · ' + esc(fmtNum(j.to)) + '</span>' + (j.note ? '<span style="color:var(--ink)">💬 ' + esc(j.note) + '</span>' : '') +
        (j.status === 'wait' ? '<button class="btn g" type="button" data-cx="' + j.id + '" style="min-height:38px;font-size:14px">' + esc(vt('cancelBtn')) + '</button>' : '') + '</div>';
    }).join('');
    el.querySelectorAll('[data-cx]').forEach(function(b){ b.onclick = async function(){ try { await AL.sb.rpc('weve_tel_cancel', { p_id: b.dataset.cx }); } catch (e) {} mine(); }; });
    if (L.some(function(j){ return /^(wait|dialing|bridging|talking)$/.test(j.status); })) setTimeout(function(){ if (document.getElementById('vMine')) mine(); }, 10000);
    extras();
  }
  async function extras(){
    var g = null, rp = null;
    try { g = await AL.sb.rpc('weve_tel_groups_mine'); } catch (e) {}
    try { rp = await AL.sb.rpc('weve_tel_repeat_mine'); } catch (e) {}
    var G = (g && g.data) || [], R = (rp && rp.data) || [], ge = document.getElementById('vGrp'), re = document.getElementById('vRep');
    if (ge) ge.innerHTML = G.slice(0, 3).map(function(x){
      return '<div class="card" style="padding:12px;margin-top:8px;gap:4px;border-color:var(--g)"><b style="color:var(--ink)">' + esc(vt('grpT')) + '</b><span class="note">' + esc(String(x.topic || '').slice(0, 80)) + '</span>' +
        '<span style="color:var(--ink);white-space:pre-line">' + esc(x.summary || vt('grpWait')) + '</span></div>';
    }).join('');
    if (re) { if (!R.length) re.textContent = vt('none'); else {
      var W = vt('dows').split(',');
      re.innerHTML = R.map(function(x){ var dd = (x.days || []).length === 7 ? vt('cDaily').replace('🔁 ', '') : (x.days || []).map(function(n){ return W[n - 1]; }).join('·');
        return '<div class="card" style="padding:12px;margin-top:8px;gap:4px"><div style="display:flex;justify-content:space-between;gap:8px;color:var(--ink)"><b>' + esc(x.name || fmtNum(x.to)) + '</b><span>' + esc(x.hhmm) + '</span></div>' +
          '<span class="note">' + esc(dd) + ' · ' + esc(fmtNum(x.to)) + '</span><span style="color:var(--ink)">' + esc(String(x.topic || '').slice(0, 90)) + '</span>' +
          '<button class="btn g" type="button" data-rs="' + x.id + '" style="min-height:38px;font-size:14px">' + esc(vt('repStop')) + '</button></div>';
      }).join('');
      re.querySelectorAll('[data-rs]').forEach(function(b){ b.onclick = async function(){ b.disabled = true; try { await AL.sb.rpc('weve_tel_repeat_stop', { p_id: +b.dataset.rs }); } catch (e) {} extras(); }; });
    } }
  }
  window.UPR_VOICE = { render: render };
})();
