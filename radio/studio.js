/* 🎛 보이는 개인 라디오 — 진행자 스튜디오 (2026-12-29)  wafa.kr/radio/studio.html?s=<방송국>
   🎨 꾸미기(이름 · 로고 · 배경 · 색 · 슬로건 · 소개 · 링크 · 언어 · 시간대 · 전화/엽서 · 빈 시간) · 📅 편성표(프로그램)
   📥 엽서함(공개 승인 · 숨기기) · 🎤 내 곡(올리기: 폰에서 MP3 로 줄여서 · 권리 확인) — 신청함(곡 고르기)은 방송 화면의 📥 탭에서 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var LS = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } } };
  var lang = (LS.get('upr_lang') || (LS.get('alias_lang_v1') === 'kr' ? 'ko' : '') || (navigator.language || 'ko')).slice(0, 2), EN = lang !== 'ko';
  var L = function (k, e) { return EN ? e : k; };
  var slug = (new URLSearchParams(location.search).get('s') || '').toLowerCase();
  var QP = new URLSearchParams(location.search), EMB = QP.get('embed') === '1';   // 🖥 PC 콘솔 안에 들어갈 때(console.html) — 위 줄 숨기고 고른 탭만
  var ONLY = (QP.get('tabs') || '').split(',').filter(Boolean);
  var G = null, ME = null, PL = [], tab = QP.get('tab') || 'look';
  var DAYS = EN ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['월', '화', '수', '목', '금', '토', '일'];
  var LANGS = [['ko','한국어'],['en','English'],['ja','日本語'],['zh-Hans','简体中文'],['zh-Hant','繁體中文'],['es','Español'],['fr','Français'],['de','Deutsch'],['pt','Português'],['ru','Русский'],['ar','العربية'],['hi','हिन्दी'],['vi','Tiếng Việt'],['th','ไทย'],['id','Bahasa Indonesia'],['it','Italiano']];
  var TZS = ['Asia/Seoul', 'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Taipei', 'Asia/Ho_Chi_Minh', 'Asia/Bangkok', 'Asia/Jakarta', 'Asia/Kolkata', 'Asia/Dubai', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Rome', 'Europe/Madrid', 'Europe/Moscow', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'America/Sao_Paulo', 'Australia/Sydney'];
  function toast(m, ms) { var d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.appendChild(d); setTimeout(function () { d.remove(); }, ms || 2800); }
  function hm(m) { return m >= 1440 ? '24:00' : RADIO.hhmm(m); }
  function toMin(v) { if (!v) return null; if (v === '24:00') return 1440; var p = v.split(':'); return (+p[0]) * 60 + (+p[1] || 0); }
  if (window.AL) AL.registerPush = async function () { return false; };

  async function load() {
    try { G = (await AL.sb.rpc('radio_get', { p_slug: slug })).data; ME = (await AL.sb.rpc('dj_me')).data; PL = (await AL.sb.rpc('dj_pl_mine')).data || []; } catch (e) {}
  }
  async function draw() {
    await load();
    if (!G || !G.ok) { $('app').innerHTML = '<div class="card"><p>' + L('방송국을 찾지 못했어요.', 'Station not found.') + '</p><a class="btn g" href="./">‹</a></div>'; return; }
    if (!G.owner) { $('app').innerHTML = '<div class="card"><p>' + L('방송국 주인만 들어올 수 있어요. 로그인을 확인해 주세요.', 'Only the station owner can open the studio.') + '</p><a class="btn" href="../alias_auth.html?next=' + encodeURIComponent('radio/studio.html?s=' + slug) + '">' + L('로그인', 'Sign in') + '</a></div>'; return; }
    RADIO.theme(G.station); document.title = '🎛 ' + G.station.call_name;
    var s = G.station;
    var TOP = '<div class="top"><a class="pill" href="./" style="text-decoration:none">‹</a><div class="logo" style="font-size:18px;flex:1;min-width:0">🎛 ' + esc(s.call_name) + '</div>' +
      '<a class="pill pcOnly" href="console.html?s=' + esc(slug) + '" style="text-decoration:none">🖥 ' + L('PC 콘솔', 'PC console') + '</a>' +
      '<a class="pill" href="/fm/' + esc(slug) + '" target="_blank" rel="noopener" style="text-decoration:none">📻 ' + L('방송 화면', 'On air') + '</a></div>';
    $('app').innerHTML = (EMB ? '' : TOP) +
      (G.live ? '' : '<div class="card"><p class="saying">' + L('라디오 이용권이 끝나 방송이 쉬고 있어요.', 'Your radio pass has ended; the station is paused.') + (RADIO.shopOk() ? ' <a href="../dj/shop.html?radio=1">💳</a>' : '') + '</p></div>') +
      (EMB ? '' : '<p class="note">🤖 ' + L('남은 AI ', 'AI left ') + Number((ME && ME.ai_left) || 0).toLocaleString() + (RADIO.shopOk() ? ' · <a href="../dj/shop.html?radio=1" style="color:var(--p);font-weight:800">💳 ' + L('이용권 · 보관권', 'Passes') + '</a> · ' : ' · ') + '<a href="../dj/shop.html#jg" style="color:var(--p);font-weight:800">🎙 ' + L('내 목소리(징글)', 'My jingles') + '</a></p>') +
      '<div class="tabs"' + (ONLY.length === 1 ? ' hidden' : '') + '>' + [['look', '🎨 ' + L('꾸미기', 'Look')], ['prog', '📅 ' + L('편성표', 'Schedule')], ['cue', '📋 ' + L('큐시트', 'Cue sheets')], ['live', '🔴 ' + L('생방송', 'Live')], ['chat', '💬 ' + L('채팅 · 1:1', 'Chat · DM')], ['inbox', '📥 ' + L('엽서함', 'Postcards')], ['tracks', '🎤 ' + L('내 곡', 'My songs')], ['spon', '📣 ' + L('협찬', 'Sponsors')], ['earn', '💰 ' + L('수익', 'Earnings')]].filter(function (x) { return !ONLY.length || ONLY.indexOf(x[0]) >= 0; }).map(function (x) {
        return '<button class="btn g s' + (tab === x[0] ? ' on' : '') + '" data-t="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div><div id="body"></div>';
    document.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { tab = b.dataset.t; draw(); }; });
    ({ look: look, prog: prog, cue: cue, live: live, chat: chat, inbox: inbox, tracks: tracks, spon: spon, earn: earn })[tab]();
  }

  /* 💬 채팅 · 💌 1:1 — 공개 채팅 관리(띄우기 · 가리기 · 내보내기 · 내 글) · 청취자가 보낸 1:1에 답장 */
  var CT = { poll: null, th: null };
  async function chat(th) {
    if (CT.poll) clearInterval(CT.poll); CT.poll = null;
    if (th) return chatThread(th);
    var ib = null, cl = null;
    try { ib = (await AL.sb.rpc('radio_dm_inbox', { p_slug: slug })).data; cl = (await AL.sb.rpc('radio_chat_list', { p_slug: slug, p_after: 0 })).data; } catch (e) {}
    if (!ib || !ib.ok || !cl || !cl.ok) { $('body').innerHTML = '<div class="card"><p>' + L('불러오지 못했어요.', 'Could not load.') + '</p></div>'; return; }
    var nick = (window.DJ && DJ.nick && DJ.nick()) || G.station.call_name;
    $('body').innerHTML = '<div class="card"><h2>💬 ' + L('실시간 채팅', 'Live chat') + '</h2>' +
      '<div class="row"><label class="sw"><input type="checkbox" id="ctOpen"' + (ib.chat_open ? ' checked' : '') + '>' + L('채팅 열기', 'Chat on') + '</label><label class="sw"><input type="checkbox" id="dmOpen"' + (ib.open ? ' checked' : '') + '>' + L('1:1 받기', 'Accept DMs') + '</label></div>' +
      (cl.pin ? '<p>📌 <b>' + esc(cl.pin.nick) + '</b> ' + esc(cl.pin.text) + ' <button class="lnk" id="ctUnpin">' + L('내리기', 'Unpin') + '</button></p>' : '') +
      '<div id="ctBox" style="max-height:340px;overflow-y:auto">' + (cl.msgs.length ? cl.msgs.slice().reverse().map(function (m) {
        return '<div class="memo"><div class="t"><b>' + (m.host ? '🎙 ' : '') + esc(m.nick) + '</b> ' + esc(m.text) + '</div>' + (m.host ? '' : '<div class="acts" style="gap:6px"><button class="lnk" data-pin="' + m.id + '">📌</button><button class="lnk" data-hide="' + m.id + '">🙈</button><button class="lnk" data-ban="' + m.id + '">🚫</button></div>') + '</div>'; }).join('')
        : '<p class="note">' + L('아직 채팅이 없어요.', 'No chat yet.') + '</p>') + '</div>' +
      '<div class="row" style="margin-top:8px"><input class="in" id="ctT" maxlength="200" placeholder="' + L('진행자로 채팅 남기기', 'Chat as host') + '" style="flex:1;min-width:0"><button class="btn s" id="ctGo">' + L('보내기', 'Send') + '</button></div>' +
      '<p class="note">📌 ' + L('띄우기: 방송 화면 채팅 위에 크게', 'Pin on the station page') + ' · 🙈 ' + L('가리기', 'Hide') + ' · 🚫 ' + L('내보내기(이 사람 채팅 막기)', 'Ban from chat') + '</p></div>' +
      '<div class="card"><h2>💌 ' + L('1:1 대화', 'Private messages') + '</h2><p class="note">' + L('청취자가 먼저 보낸 대화에만 답장할 수 있어요. 방송 화면에는 나오지 않아요.', 'You can reply only to listeners who wrote first. Never shown on air.') + '</p>' +
      (ib.threads.length ? ib.threads.map(function (t) {
        return '<div class="song" data-th="' + t.listener + '" style="cursor:pointer"><span class="tthumb">' + (t.blocked ? '🚫' : '💌') + '</span><div class="t"><b>' + esc(t.nick) + (t.unread ? ' <i class="badge live">' + t.unread + '</i>' : '') + '</b><span>' + esc((t.last || '').slice(0, 60)) + '</span></div></div>'; }).join('')
        : '<p class="note">' + L('아직 받은 1:1이 없어요.', 'No messages yet.') + '</p>') + '</div>';
    var mod = async function (p) { var r = null; try { r = (await AL.sb.rpc('radio_chat_mod', { p_slug: slug, p: p })).data; } catch (e) {} if (!r || !r.ok) toast(L('바꾸지 못했어요', 'Could not change')); chat(); };
    $('ctOpen').onchange = function () { mod({ act: 'open', chat: this.checked }); };
    $('dmOpen').onchange = function () { mod({ act: 'open', dm: this.checked }); };
    if ($('ctUnpin')) $('ctUnpin').onclick = function () { mod({ act: 'unpin' }); };
    document.querySelectorAll('[data-pin]').forEach(function (b) { b.onclick = function () { mod({ act: 'pin', id: +b.dataset.pin }); }; });
    document.querySelectorAll('[data-hide]').forEach(function (b) { b.onclick = function () { mod({ act: 'hide', id: +b.dataset.hide }); }; });
    document.querySelectorAll('[data-ban]').forEach(function (b) { b.onclick = function () { mod({ act: 'ban', id: +b.dataset.ban }); }; });
    document.querySelectorAll('[data-th]').forEach(function (d) { d.onclick = function () { chat(d.dataset.th); }; });
    var send = async function () { var t = $('ctT').value.trim(); if (!t) return;
      var r = null; try { r = (await AL.sb.rpc('radio_chat_send', { p_slug: slug, p_guest: (window.DJ && DJ.guest && DJ.guest()) || ('host' + G.station.id + 'xxxxxxxxxxxx').slice(0, 18), p_nick: G.station.call_name, p_text: t })).data; } catch (e) {}
      if (r && r.ok) chat(); else toast(L('보내지 못했어요', 'Could not send')); };
    $('ctGo').onclick = send; $('ctT').onkeydown = function (e) { if (e.key === 'Enter') send(); };
    CT.poll = setInterval(function () { if (tab === 'chat' && !document.activeElement.matches('input')) chat(); }, 8000);
  }
  async function chatThread(listener) {
    var load = async function () {
      var d = null; try { d = (await AL.sb.rpc('radio_dm_thread', { p_slug: slug, p_listener: listener })).data; } catch (e) {}
      if (!d || !d.ok || !$('dtBox')) return;
      $('dtBox').innerHTML = d.msgs.map(function (x) {
        return '<div style="align-self:' + (x.host ? 'flex-end' : 'flex-start') + ';max-width:80%;padding:8px 12px;border-radius:14px;background:' + (x.host ? 'var(--p,#7c3aed)' : 'var(--card2,#f3f0ff)') + ';color:' + (x.host ? '#fff' : 'inherit') + '">' + esc(x.text) + '</div>'; }).join('');
      $('dtBox').scrollTop = $('dtBox').scrollHeight;
    };
    $('body').innerHTML = '<div class="card"><div class="row" style="justify-content:space-between"><button class="btn g s" id="dtBack">‹ ' + L('목록', 'Back') + '</button><button class="lnk" id="dtBlock">🚫 ' + L('차단', 'Block') + '</button></div>' +
      '<div id="dtBox" style="height:360px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:8px 0"></div>' +
      '<div class="row"><input class="in" id="dtT" maxlength="500" placeholder="' + L('답장', 'Reply') + '" style="flex:1;min-width:0"><button class="btn s" id="dtGo">' + L('보내기', 'Send') + '</button></div></div>';
    $('dtBack').onclick = function () { chat(); };
    $('dtBlock').onclick = async function () { await AL.sb.rpc('radio_dm_block_set', { p_slug: slug, p_listener: listener, p_on: true }); toast(L('차단했어요', 'Blocked')); chat(); };
    var send = async function () { var t = $('dtT').value.trim(); if (!t) return;
      var r = null; try { r = (await AL.sb.rpc('radio_dm_reply', { p_slug: slug, p_listener: listener, p_text: t })).data; } catch (e) {}
      if (r && r.ok) { $('dtT').value = ''; load(); } else toast(r && r.error === 'money_link' ? L('계좌 · 송금 안내는 쓸 수 없어요', 'Payment details are not allowed') : L('보내지 못했어요', 'Could not send')); };
    $('dtGo').onclick = send; $('dtT').onkeydown = function (e) { if (e.key === 'Enter') send(); };
    load(); CT.poll = setInterval(function () { if (tab === 'chat') load(); }, 5000);
  }

  /* 🔴 생방송 · 📞 전화 연결 — 이 화면을 켜 둔 동안만 생방송 (닫으면 30초 뒤 저절로 꺼짐)
     🎙 마이크: 청취자 모두가 내 목소리를 들음(그동안 노래 잠시 멈춤) · ☎️ 전화가 오면 벨 → 받기 → 둘이 통화(노래는 계속)
     📡 방송에 내보내기: 건 사람이 동의한 경우만 · 청취자 모두가 통화를 들음(노래 잠시 멈춤) */
  var LV = { mic: null, poll: null, callAu: null, call: null, on: false, micOn: false, ring: null };
  function liveStop() { if (LV.poll) clearInterval(LV.poll); LV.poll = null; if (LV.mic) LV.mic.stop(); LV.mic = null; if (LV.callAu) LV.callAu.stop(); LV.callAu = null; if (LV.ring) clearInterval(LV.ring); LV.ring = null; LV.on = false; LV.micOn = false; LV.call = null; }
  function live() {
    var on = LV.on, c = LV.call;
    var ST = { ring: '📞 ' + L('전화가 왔어요', 'Incoming call'), talk: '🗣 ' + L('통화 중 (나만 들어요)', 'On the line (private)'), air: '📡 ' + L('방송 중 (모두가 들어요)', 'On air (everyone hears)') };
    $('body').innerHTML = '<div class="card"><h2>🔴 ' + L('생방송 · 전화 연결', 'Live & phone-in') + '</h2>' +
      (on ? '<p><b style="color:#ef4444">● ON AIR</b> · ' + L('이 화면을 켜 두세요. 닫으면 30초 뒤 생방송이 꺼져요.', 'Keep this screen open; closing it ends the live show in 30s.') + '</p>' +
        '<div class="row"><button class="btn' + (LV.micOn ? '' : ' g') + '" id="lvMic" style="flex:1">' + (LV.micOn ? '🎙 ' + L('마이크 켜짐 — 끄기', 'Mic ON — turn off') : '🎙 ' + L('마이크 켜기 (모두에게)', 'Mic on (to everyone)')) + '</button></div>' +
        '<p class="note">' + L('마이크를 켜면 노래가 잠시 멈추고 청취자 모두가 내 목소리를 들어요. 끄면 노래가 이어서 나와요. 이어폰을 쓰면 소리가 울리지 않아요.', 'While the mic is on, music pauses and everyone hears you. Use earphones to avoid echo.') + '</p>' +
        (c ? '<div class="card" style="border:2px solid #f59e0b"><h2>' + (ST[c.state] || '') + '</h2><p><b>' + esc(c.nick || '') + '</b> ' + (c.consent ? '· 📡 ' + L('방송에 나가도 좋대요', 'OK to air') : '· 🔒 ' + L('방송 내보내기에 동의하지 않았어요', 'Did not agree to air')) + '</p><div class="row">' +
          (c.state === 'ring' ? '<button class="btn" id="lvAcc">📞 ' + L('받기', 'Answer') + '</button>' : '') +
          (c.state === 'talk' && c.consent ? '<button class="btn" id="lvAir">📡 ' + L('방송에 내보내기', 'Put on air') + '</button>' : '') +
          (c.state === 'air' ? '<button class="btn g" id="lvPriv">🔒 ' + L('나만 듣기로', 'Take off air') + '</button>' : '') +
          '<button class="btn g" id="lvHang">☎️ ' + L('끊기', 'Hang up') + '</button></div>' +
          '<p class="note">' + L('신청곡은 통화로 듣고, 방송 화면의 신청창에서 넣어 주세요. 통화 목소리는 저장되지 않아요.', 'Take the request on the call and add it from the station page. Calls are not recorded.') + '</p></div>'
          : '<p class="note">☎️ ' + L('지금 청취자가 다이얼을 돌리면 이 화면으로 전화가 와요(한 번에 한 분 · 나머지는 통화 중).', 'Listeners who dial now will ring here — one at a time.') + '</p>') +
        '<button class="btn g" id="lvOff">⏹ ' + L('생방송 끄기', 'End live') + '</button>'
      : '<p class="note">' + L('생방송을 켜면 청취자에게 「🔴 생방송 중」이 보이고, 다이얼 전화가 30초 녹음 대신 이 화면으로 바로 연결돼요. 노래는 지금처럼 나오고, 마이크를 켤 때만 잠시 멈춰요.', 'Going live shows a LIVE badge and routes phone calls straight to you.') + '</p>' +
        '<button class="btn" id="lvOn">🔴 ' + L('생방송 켜기', 'Go live') + '</button><p class="note" id="lvMsg"></p>') + '</div>';
    if (!on) { $('lvOn').onclick = liveOn; return; }
    $('lvMic').onclick = async function () { var to = !LV.micOn; var r = await RLIVE.post('host_mic', { slug: slug, on: to }); if (r && r.ok) { LV.micOn = to; live(); } };
    $('lvOff').onclick = async function () { await RLIVE.post('host_off', { slug: slug }); liveStop(); live(); };
    if ($('lvAcc')) $('lvAcc').onclick = async function () { var r = await RLIVE.post('accept', { slug: slug }); if (r && r.ok) { LV.call.state = 'talk'; live(); } };
    if ($('lvAir')) $('lvAir').onclick = async function () { var r = await RLIVE.post('air', { slug: slug, on: true }); if (r && r.ok) { LV.call.state = 'air'; live(); } };
    if ($('lvPriv')) $('lvPriv').onclick = async function () { var r = await RLIVE.post('air', { slug: slug, on: false }); if (r && r.ok) { LV.call.state = 'talk'; live(); } };
    if ($('lvHang')) $('lvHang').onclick = async function () { await RLIVE.post('hangup', { slug: slug }); if (LV.callAu) LV.callAu.stop(); LV.callAu = null; LV.call = null; RADIO.tone('hang'); live(); };
  }
  async function liveOn() {
    var msg = $('lvMsg'); msg.textContent = L('마이크를 연결하는 중…', 'Connecting the mic…'); this.disabled = true;
    try {
      LV.mic = await RLIVE.send('host_on', { slug: slug });
      LV.mic.mute(true); LV.on = true; LV.micOn = false;   // 마이크는 연결만 · 켜기 전까지 소리 안 나감
      LV.poll = setInterval(livePoll, 3000); livePoll(); live();
    } catch (e) {
      this.disabled = false;
      msg.textContent = e.message === 'not_ready' ? L('생방송 준비가 아직 안 됐어요(운영자 설정 필요).', 'Live is not set up yet.') : e.message === 'need_plan' ? L('라디오 이용권이 필요해요.', 'A radio pass is needed.') :
        /Permission|NotAllowed/i.test(e.name || e.message) ? L('마이크를 허락해 주세요.', 'Please allow the microphone.') : L('연결하지 못했어요. 다시 해 주세요.', 'Could not connect.');
    }
  }
  async function livePoll() {
    if (!LV.on) return;
    var d = await RLIVE.post('host_poll', { slug: slug }); if (!d || !d.ok) return;
    if (LV.mic) LV.mic.mute(!(LV.micOn || (d.call && d.call.state !== 'ring')));   // 마이크를 켰거나 통화 중일 때만 내 목소리가 나감
    var was = LV.call ? LV.call.state : null, now = d.call ? d.call.state : null;
    LV.call = d.call;
    if (now === 'ring' && !LV.ring) { RADIO.tone('ring'); LV.ring = setInterval(function () { RADIO.tone('ring'); }, 3500); }
    if (now !== 'ring' && LV.ring) { clearInterval(LV.ring); LV.ring = null; }
    if (now && !LV.callAu) { try { LV.callAu = await RLIVE.listen('caller', { slug: slug }); } catch (e) { LV.callAu = null; } }   // 벨이 울릴 때부터 미리 연결(받으면 바로 들림)
    if (LV.callAu) LV.callAu.audio.muted = now === 'ring';
    if (!now && LV.callAu) { LV.callAu.stop(); LV.callAu = null; if (was) RADIO.tone('hang'); }
    if (was !== now && tab === 'live') live();
  }

  /* 📋 큐시트 예약 방송 — 🎙 내 멘트 녹음 · 🎵 유튜브 곡 · 🎤 내 곡을 순서대로 짜 두면 정한 시각에 저절로 방송
     (노래는 유튜브 공식 플레이어 그대로 · 멘트는 내 목소리 파일 · 큐시트 칸에는 AI 멘트 · 징글을 끼우지 않음 · 큐시트 중 신청곡은 끝난 뒤 이어서) */
  var CUE = null, CV = [];
  function mmss(n) { n = Math.round(n || 0); return Math.floor(n / 60) + ':' + ('0' + n % 60).slice(-2); }
  function localDT(iso) { if (!iso) return ''; var d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); }
  async function cue(edit) {
    var d = null; try { d = (await AL.sb.rpc('radio_cue_list', { p_slug: slug })).data; } catch (e) {}
    if (!d || !d.ok) { $('body').innerHTML = '<div class="card"><p>' + L('불러오지 못했어요.', 'Could not load.') + '</p></div>'; return; }
    CV = d.voices || [];
    if (edit) return cueEdit(edit === 'new' ? { title: '', items: [], weekly: false } : d.cues.filter(function (c) { return c.id === edit; })[0]);
    var ST = { draft: L('임시 저장', 'Draft'), set: L('예약됨', 'Scheduled'), aired: L('방송함', 'Aired') };
    $('body').innerHTML = '<div class="card"><h2>📋 ' + L('큐시트 예약 방송', 'Scheduled cue sheets') + '</h2><p class="note">' +
      L('멘트를 미리 녹음하고 곡 순서를 짜 두면, 정한 시각에 청취자 모두에게 같은 순간 저절로 나가요. 그 시간에 자리에 없어도 돼요. 큐시트 중 들어온 신청곡은 큐시트가 끝난 뒤 이어서 나가요.',
        'Pre-record your talk and set the running order; it airs automatically at the set time. Requests during a cue sheet play after it ends.') + '</p>' +
      (d.cues.length ? d.cues.map(function (c) {
        return '<div class="song"><span class="tthumb">📋</span><div class="t"><b>' + esc(c.title) + '</b><span>' + (ST[c.status] || '') + (c.air_at && c.status === 'set' ? ' · ' + new Date(c.air_at).toLocaleString() : '') +
          (c.weekly ? ' · ' + L('매주', 'weekly') : '') + ' · ' + c.items.length + L('칸', ' items') + ' · ' + mmss(c.dur) + '</span></div>' +
          '<div class="acts"><button class="btn g s" data-ce="' + c.id + '">✏️</button><button class="btn s" data-cn="' + c.id + '" title="' + L('지금 내보내기', 'Air now') + '">▶</button></div></div>'; }).join('')
        : '<p class="note">' + L('아직 큐시트가 없어요.', 'No cue sheets yet.') + '</p>') +
      '<button class="btn" id="cNew">＋ ' + L('새 큐시트', 'New cue sheet') + '</button></div>';
    $('cNew').onclick = function () { cue('new'); };
    document.querySelectorAll('[data-ce]').forEach(function (b) { b.onclick = function () { cue(+b.dataset.ce); }; });
    document.querySelectorAll('[data-cn]').forEach(function (b) { b.onclick = function () { cueNowAsk(+b.dataset.cn); }; });
  }
  function cueNowAsk(id) {
    var m = document.createElement('div'); m.className = 'card'; m.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:99;box-shadow:0 8px 30px rgba(0,0,0,.3)';
    m.innerHTML = '<p><b>' + L('지금 이 큐시트를 내보낼까요?', 'Air this cue sheet now?') + '</b><br><span class="note">' + L('지금 나오는 곡을 끊고 첫 칸부터 시작해요.', 'The current song stops and the cue sheet starts.') + '</span></p>' +
      '<div class="row"><button class="btn" id="cnY">▶ ' + L('내보내기', 'Air now') + '</button><button class="btn g" id="cnN">' + L('취소', 'Cancel') + '</button></div>';
    document.body.appendChild(m);
    $('cnN').onclick = function () { m.remove(); };
    $('cnY').onclick = async function () { var r = null; try { r = (await AL.sb.rpc('radio_cue_now', { p_slug: slug, p_id: id })).data; } catch (e) {} m.remove();
      toast(r && r.ok ? '▶ ' + L('방송을 시작했어요', 'On air') : r && r.error === 'need_plan' ? L('라디오 이용권이 필요해요', 'A radio pass is needed') : L('내보내지 못했어요', 'Could not air')); cue(); };
  }
  function cueEdit(c) {
    CUE = JSON.parse(JSON.stringify(c)); CUE.items = CUE.items || [];
    var tracks = (G.my_tracks || []).filter(function (t) { return t.status === 'active'; });
    $('body').innerHTML = '<div class="card"><h2>📋 ' + (CUE.id ? L('큐시트 고치기', 'Edit cue sheet') : L('새 큐시트', 'New cue sheet')) + '</h2>' +
      '<label class="fl">' + L('제목', 'Title') + '<input class="in" id="cT" maxlength="60" value="' + esc(CUE.title) + '" placeholder="' + L('예) 금요일 밤 신청곡 특집', 'e.g. Friday night special') + '"></label>' +
      '<div id="cItems"></div><p class="note" id="cSum"></p></div>' +
      '<div class="card"><h2>＋ ' + L('칸 더하기', 'Add') + '</h2>' +
      '<div class="row"><button class="btn" id="cRec">🎙 ' + L('멘트 녹음', 'Record talk') + '</button><label class="btn g" style="cursor:pointer">📁 ' + L('멘트 파일', 'Talk file') + '<input type="file" id="cVf" accept="audio/*" hidden></label></div>' +
      '<p class="note" id="cRecMsg">' + L('멘트 하나는 3분까지예요. 본인 목소리만 올려 주세요(노래 · 남의 음원은 안 돼요).', 'Up to 3 minutes each. Your own voice only — no music.') + '</p>' +
      (CV.length ? '<details><summary class="note" style="cursor:pointer;font-weight:800">🎙 ' + L('녹음해 둔 멘트', 'Saved talks') + ' (' + CV.length + ')</summary>' + CV.map(function (v) {
        return '<div class="song"><span class="tthumb">🎙</span><div class="t"><b>' + esc(v.title) + '</b><span>' + mmss(v.dur) + '</span></div><div class="acts"><button class="btn g s" data-vp="' + esc(v.url) + '">▶</button><button class="btn s" data-va="' + v.id + '">＋</button><button class="lnk" data-vd="' + v.id + '">🗑</button></div></div>'; }).join('') + '</details>' : '') +
      '<div class="row" style="margin-top:8px"><input class="in" id="cQ" placeholder="🎵 ' + L('노래 찾기 (가수 · 제목)', 'Find a song') + '" style="flex:1"><button class="btn s" id="cQgo">' + L('찾기', 'Find') + '</button></div><div id="cRes"></div>' +
      (tracks.length ? '<div class="row" style="margin-top:8px"><select class="in" id="cTk" style="flex:1">' + tracks.map(function (t) { return '<option value="' + t.id + '">🎤 ' + esc((t.artist ? t.artist + ' - ' : '') + t.title) + '</option>'; }).join('') + '</select><button class="btn g s" id="cTkGo">＋</button></div>' : '') + '</div>' +
      '<div class="card"><h2>⏰ ' + L('예약', 'Schedule') + '</h2>' +
      '<label class="fl">' + L('방송 시각 (이 폰의 시각 기준)', 'Air time (this device’s clock)') + '<input class="in" id="cAt" type="datetime-local" value="' + esc(localDT(CUE.air_at)) + '"></label>' +
      (G.programs && G.programs.length ? '<p class="note">' + L('편성표 시작 시각에 맞추면 그 프로그램으로 나가요.', 'Match a program’s start time to air in that program.') + '</p>' : '') +
      '<label class="sw"><input type="checkbox" id="cW"' + (CUE.weekly ? ' checked' : '') + '>🔁 ' + L('매주 같은 시각에 다시 방송', 'Repeat weekly') + '</label>' +
      '<div class="row"><button class="btn" id="cSet">⏰ ' + L('예약하기', 'Schedule') + '</button><button class="btn g" id="cSave">' + L('임시 저장', 'Save draft') + '</button><button class="btn g" id="cX">' + L('닫기', 'Close') + '</button>' +
      (CUE.id ? '<button class="lnk" id="cDel">🗑 ' + L('지우기', 'Delete') + '</button>' : '') + '</div></div>';
    drawItems();
    var au = null;
    document.querySelectorAll('[data-vp]').forEach(function (b) { b.onclick = function () { try { if (au) au.pause(); au = new Audio(b.dataset.vp); au.play(); } catch (e) {} }; });
    document.querySelectorAll('[data-va]').forEach(function (b) { b.onclick = function () { var v = CV.filter(function (x) { return x.id === +b.dataset.va; })[0]; if (v) { CUE.items.push({ t: 'voice', id: v.id, title: v.title, dur: v.dur, url: v.url }); drawItems(); } }; });
    document.querySelectorAll('[data-vd]').forEach(function (b) { b.onclick = async function () { await AL.sb.rpc('radio_voice_del', { p_id: +b.dataset.vd }); CUE.items = CUE.items.filter(function (x) { return !(x.t === 'voice' && x.id === +b.dataset.vd); }); b.closest('.song').remove(); drawItems(); }; });
    $('cRec').onclick = function () { recTalk(this); };
    $('cVf').onchange = function () { var f = this.files[0]; this.value = ''; if (f) saveTalk(f); };
    var find = async function () {
      var q = $('cQ').value.trim(); if (!q) return; $('cRes').innerHTML = '<p class="note">…</p>';
      var r = null; try { r = await RADIO.post('dj-search', { q: q, lang: lang, room: G.station.room }); } catch (e) {}
      var it = (r && r.ok && r.items) || [];
      $('cRes').innerHTML = it.length ? it.map(function (x, i) { return '<div class="song"><img alt="" loading="lazy" src="' + esc(x.thumb || '') + '"><div class="t"><b>' + esc(x.title) + '</b><span>' + esc(x.channel || '') + ' · ' + mmss(x.dur) + '</span></div><button class="btn s" data-yi="' + i + '">＋</button></div>'; }).join('') : '<p class="note">' + L('찾지 못했어요.', 'Nothing found.') + '</p>';
      $('cRes').querySelectorAll('[data-yi]').forEach(function (b) { b.onclick = function () { var x = it[+b.dataset.yi]; CUE.items.push({ t: 'yt', v: x.video_id, title: x.title, channel: x.channel, thumb: x.thumb, dur: x.dur }); drawItems(); toast('＋ ' + x.title); }; });
    };
    $('cQgo').onclick = find; $('cQ').onkeydown = function (e) { if (e.key === 'Enter') find(); };
    if ($('cTkGo')) $('cTkGo').onclick = function () { var t = tracks.filter(function (x) { return x.id === +$('cTk').value; })[0]; if (t) { CUE.items.push({ t: 'track', id: t.id, title: (t.artist ? t.artist + ' - ' : '') + t.title, dur: t.dur }); drawItems(); } };
    var save = async function (set) {
      var at = $('cAt').value ? new Date($('cAt').value).toISOString() : '';
      var p = { id: CUE.id || null, title: $('cT').value, items: CUE.items, air_at: at, weekly: $('cW').checked, set: set };
      var r = null; try { r = (await AL.sb.rpc('radio_cue_save', { p_slug: slug, p: p })).data; } catch (e) {}
      if (!r || !r.ok) return toast(r && r.error === 'title' ? L('제목을 넣어 주세요', 'Enter a title') : r && r.error === 'air_at' ? L('앞으로의 방송 시각을 골라 주세요', 'Pick a future air time') : r && r.error === 'items' ? L('칸을 하나 이상 넣어 주세요', 'Add at least one item') : L('저장하지 못했어요', 'Could not save'));
      toast(set ? '⏰ ' + L('예약했어요', 'Scheduled') : L('저장했어요', 'Saved')); cue();
    };
    $('cSet').onclick = function () { save(true); }; $('cSave').onclick = function () { save(false); }; $('cX').onclick = function () { cue(); };
    if ($('cDel')) $('cDel').onclick = async function () { await AL.sb.rpc('radio_cue_del', { p_slug: slug, p_id: CUE.id }); cue(); };
  }
  function drawItems() {
    var IC = { voice: '🎙', yt: '🎵', track: '🎤' }, tot = 0;
    $('cItems').innerHTML = CUE.items.length ? CUE.items.map(function (x, i) { tot += x.dur || 0;
      return '<div class="song"><span class="tthumb">' + IC[x.t] + '</span><div class="t"><b>' + (i + 1) + '. ' + esc(x.title || '') + '</b><span>' + mmss(x.dur) + '</span></div>' +
        '<div class="acts"><button class="btn g s" data-up="' + i + '"' + (i ? '' : ' disabled') + '>↑</button><button class="btn g s" data-dn="' + i + '"' + (i < CUE.items.length - 1 ? '' : ' disabled') + '>↓</button><button class="lnk" data-rm="' + i + '">✕</button></div></div>'; }).join('')
      : '<p class="note">' + L('아래에서 멘트 · 곡을 더해 주세요.', 'Add talk and songs below.') + '</p>';
    $('cSum').textContent = CUE.items.length ? L('모두 ', 'Total ') + CUE.items.length + L('칸 · 약 ', ' items · about ') + mmss(tot) : '';
    var mv = function (i, j) { var t = CUE.items[i]; CUE.items[i] = CUE.items[j]; CUE.items[j] = t; drawItems(); };
    $('cItems').querySelectorAll('[data-up]').forEach(function (b) { b.onclick = function () { mv(+b.dataset.up, +b.dataset.up - 1); }; });
    $('cItems').querySelectorAll('[data-dn]').forEach(function (b) { b.onclick = function () { mv(+b.dataset.dn, +b.dataset.dn + 1); }; });
    $('cItems').querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = function () { CUE.items.splice(+b.dataset.rm, 1); drawItems(); }; });
  }
  var REC = null;
  async function recTalk(btn) {
    if (REC) { REC.stop(); return; }
    var st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch (e) { toast(L('마이크를 쓸 수 없어요. 권한을 확인해 주세요.', 'Microphone not available.')); return; }
    var chunks = [], t0 = Date.now(), mr = new MediaRecorder(st), tm;
    REC = mr; btn.textContent = '⏹ ' + L('녹음 끝내기', 'Stop');
    mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = function () { clearInterval(tm); st.getTracks().forEach(function (t) { t.stop(); }); REC = null; btn.textContent = '🎙 ' + L('멘트 녹음', 'Record talk');
      var b = new Blob(chunks, { type: mr.mimeType || 'audio/webm' }); if (b.size > 2000) saveTalk(b); };
    tm = setInterval(function () { var s = (Date.now() - t0) / 1000; $('cRecMsg').textContent = '🔴 ' + mmss(s) + ' / 3:00'; if (s >= 180) mr.stop(); }, 500);
    mr.start(1000);
  }
  async function saveTalk(file) {
    var msg = $('cRecMsg'), title = '';
    msg.textContent = L('MP3로 줄이는 중…', 'Converting…');
    try {
      var r = await toMp3(file, function (p) { msg.textContent = L('MP3로 줄이는 중… ', 'Converting… ') + Math.round(p * 100) + '%'; });
      if (r.dur > 181) throw new Error('long');
      msg.textContent = L('올리는 중…', 'Uploading…');
      var u = await RADIO.upload('voice', r.blob, 'mp3', slug);
      if (!u.ok) throw new Error(u.error || 'up');
      title = (EN ? 'Talk ' : '멘트 ') + (CV.length + 1);
      var a = (await AL.sb.rpc('radio_voice_add', { p_path: u.path, p_url: u.url, p_title: title, p_dur: Math.round(r.dur), p_size_kb: Math.round(r.blob.size / 1024) })).data;
      if (!a || !a.ok) throw new Error((a && a.error) || 'add');
      CV.unshift({ id: a.id, title: title, url: u.url, dur: Math.round(r.dur) });
      CUE.items.push({ t: 'voice', id: a.id, title: title, dur: Math.round(r.dur), url: u.url }); drawItems();
      msg.textContent = '✅ ' + L('멘트를 넣었어요. 칸 순서는 ↑↓ 로 바꿔요.', 'Talk added. Reorder with ↑↓.');
    } catch (e) {
      msg.textContent = e.message === 'long' ? L('3분이 넘어요. 짧게 나눠 주세요.', 'Over 3 minutes.') : e.message === 'need_plan' ? L('라디오 이용권이 필요해요.', 'A radio pass is needed.') : e.message === 'voice_full' ? L('멘트가 300개를 넘었어요. 안 쓰는 멘트를 지워 주세요.', 'Too many talks.') : L('올리지 못했어요. 다시 해 주세요.', 'Upload failed.');
    }
  }

  /* 📣 협찬 — 진행자가 직접 구한 광고주 (수익은 전부 진행자 몫 · 위브는 받지 않음) */
  function spon(edit) {
    var list = G.my_sponsors || [], progs = G.programs || [];
    var x = edit === 'new' ? { every_n: 4, banner: true, voice: true, active: true, program_ids: [] } : edit ? list.filter(function (y) { return y.id === edit; })[0] : null;
    if (x) {
      $('body').innerHTML = '<div class="card"><h2>📣 ' + (x.id ? L('협찬 고치기', 'Edit sponsor') : L('협찬 넣기', 'Add sponsor')) + '</h2>' +
        '<label class="fl">' + L('광고주 이름', 'Sponsor name') + '<input class="in" id="sN" maxlength="40" value="' + esc(x.name || '') + '"></label>' +
        '<label class="fl">' + L('한 줄 소개 (AI DJ가 읽어요)', 'One line (the AI DJ reads it)') + '<input class="in" id="sL" maxlength="120" value="' + esc(x.line || '') + '" placeholder="' + L('예) 갓 구운 빵 냄새 가득한 동네빵집', 'e.g. Fresh bread every morning') + '"></label>' +
        '<label class="fl">' + L('광고주 사이트 · 쇼핑몰 주소 (https://…)', 'Sponsor site (https://…)') + '<input class="in" id="sU" maxlength="300" value="' + esc(x.url || '') + '"></label>' +
        '<div class="row"><div style="flex:1"><b>' + L('로고', 'Logo') + '</b><br>' + (x.logo ? '<img id="sImg" src="' + esc(x.logo) + '" alt="" style="width:64px;height:64px;object-fit:contain;background:#fff;border-radius:12px">' : '<span class="note" id="sImg">' + L('없음', 'None') + '</span>') +
        ' <label class="btn g s" style="cursor:pointer">📁 ' + L('올리기', 'Upload') + '<input type="file" id="sLogo" accept="image/*" hidden></label></div></div>' +
        '<b>' + L('나오는 프로그램 (안 고르면 모든 시간)', 'Programs (none = all)') + '</b><div class="row">' + progs.map(function (p) { return '<label class="sw"><input type="checkbox" data-pg="' + p.id + '"' + ((x.program_ids || []).indexOf(p.id) >= 0 ? ' checked' : '') + '>' + esc(p.title) + '</label>'; }).join('') + '</div>' +
        '<div class="row"><label class="fl" style="flex:1">' + L('AI 멘트 — 몇 곡마다', 'AI mention every N songs') + '<input class="in" id="sE" type="number" min="1" max="20" value="' + (x.every_n || 4) + '"></label>' +
        '<label class="fl" style="flex:1">' + L('시작일', 'Start') + '<input class="in" id="sS" type="date" value="' + esc(x.start_on || '') + '"></label><label class="fl" style="flex:1">' + L('종료일', 'End') + '<input class="in" id="sD" type="date" value="' + esc(x.end_on || '') + '"></label></div>' +
        '<label class="sw"><input type="checkbox" id="sB"' + (x.banner ? ' checked' : '') + '>🖼 ' + L('방송 화면에 띠로 보이기', 'Show on the station page') + '</label>' +
        '<label class="sw"><input type="checkbox" id="sV"' + (x.voice ? ' checked' : '') + '>🗣 ' + L('AI DJ가 멘트로 소개 (AI 멘트 1회에 함께)', 'AI DJ mentions it') + '</label>' +
        '<label class="sw"><input type="checkbox" id="sA"' + (x.active ? ' checked' : '') + '>▶️ ' + L('지금 내보내기', 'Active') + '</label>' +
        '<p class="note">' + L('계좌번호 · 송금 · 후원금 링크는 넣을 수 없어요. 광고는 방송 화면에만 나오고 유튜브 영상 위에는 나오지 않아요. 광고 계약 · 세금계산서는 진행자와 광고주가 직접 해요.', 'Bank accounts and money-transfer links are not allowed. Sponsors show on the station page, never over the YouTube video.') + '</p>' +
        '<div class="row"><button class="btn" id="sGo">' + L('저장', 'Save') + '</button><button class="btn g" id="sX">' + L('취소', 'Cancel') + '</button>' + (x.id ? '<button class="lnk" id="sDel">🗑 ' + L('지우기', 'Delete') + '</button>' : '') + '</div></div>';
      var logo = x.logo || '';
      $('sLogo').onchange = async function () { var f = this.files[0]; if (!f) return; try { var b = await RADIO.shrink(f, 400, 0.9); var u = await RADIO.upload('image', b, 'jpg'); if (!u.ok) throw 0; logo = u.url; $('sImg').outerHTML = '<img id="sImg" src="' + esc(logo) + '" alt="" style="width:64px;height:64px;object-fit:contain;background:#fff;border-radius:12px">'; } catch (e) { toast(L('올리지 못했어요', 'Upload failed')); } };
      $('sX').onclick = function () { spon(); };
      if ($('sDel')) $('sDel').onclick = async function () { await AL.sb.rpc('radio_sponsor_del', { p_slug: slug, p_id: x.id }); await load(); spon(); };
      $('sGo').onclick = async function () {
        var p = { id: x.id || null, name: $('sN').value, line: $('sL').value, url: $('sU').value.trim(), logo: logo, every_n: +$('sE').value || 4, start_on: $('sS').value, end_on: $('sD').value,
          banner: $('sB').checked, voice: $('sV').checked, active: $('sA').checked, program_ids: [].map.call(document.querySelectorAll('[data-pg]:checked'), function (c) { return +c.dataset.pg; }) };
        var r = null; try { r = (await AL.sb.rpc('radio_sponsor_save', { p_slug: slug, p: p })).data; } catch (e) {}
        if (!r || !r.ok) return toast(r && r.error === 'money_link' ? L('계좌 · 송금 · 후원금 링크는 넣을 수 없어요', 'Money-transfer links are not allowed') : r && r.error === 'bad_url' ? L('주소는 https:// 로 시작해야 해요', 'Use an https:// address') : r && r.error === 'name' ? L('이름을 넣어 주세요', 'Enter a name') : L('저장하지 못했어요', 'Could not save'));
        toast(L('저장했어요', 'Saved')); await load(); spon();
      };
      return;
    }
    $('body').innerHTML = '<div class="card"><h2>📣 ' + L('협찬 자리', 'Sponsor slots') + '</h2><p class="note">' + L('동네 가게 · 지인 사업장 등 진행자가 직접 구한 광고주를 방송 화면 띠와 AI DJ 멘트로 소개해요. 광고비는 진행자가 직접 받고, 위브는 수수료를 받지 않아요.', 'Feature sponsors you found yourself. You keep all sponsor revenue; Weve takes no fee.') + '</p>' +
      (list.length ? list.map(function (y) { return '<div class="song" data-se="' + y.id + '" style="cursor:pointer">' + (y.logo ? '<img alt="" src="' + esc(y.logo) + '" style="object-fit:contain;background:#fff">' : '<span class="tthumb">📣</span>') +
        '<div class="t"><b>' + esc(y.name) + (y.active ? '' : ' · ' + L('쉼', 'off')) + '</b><span>' + L('멘트 ', 'Mentions ') + (y.reads || 0) + ' · ' + L('클릭 ', 'Clicks ') + (y.clicks || 0) + (y.end_on ? ' · ~' + esc(y.end_on) : '') + '</span></div></div>'; }).join('') : '<p class="note">' + L('아직 없어요.', 'None yet.') + '</p>') +
      '<button class="btn" id="sNew">＋ ' + L('협찬 넣기', 'Add sponsor') + '</button></div>';
    $('sNew').onclick = function () { spon('new'); };
    document.querySelectorAll('[data-se]').forEach(function (d) { d.onclick = function () { spon(+d.dataset.se); }; });
  }

  /* 💰 수익 — 응원 별 정산 (별 1개 = 55원 · 1일~말일 → 다음 달 20일 · 1만 원 미만은 이월) */
  async function earn() {
    $('body').innerHTML = '<div class="card"><p class="note">…</p></div>';
    var e = null; try { e = (await AL.sb.rpc('radio_earn_me')).data; } catch (er) {}
    if (!e || !e.ok) { $('body').innerHTML = '<div class="card"><p>' + L('불러오지 못했어요.', 'Could not load.') + '</p></div>'; return; }
    var won = function (n) { return Number(n || 0).toLocaleString() + L('원', ' KRW'); };
    var ST = { pending: L('지급 예정', 'Scheduled'), paid: L('지급 완료', 'Paid'), carried: L('다음 달로 이월', 'Carried over'), held: L('합쳐서 정산', 'Merged') };
    var i = e.info || {};
    $('body').innerHTML = '<div class="card"><h2>💰 ' + L('이번 달 응원 별', 'Stars this month') + '</h2><p class="big" style="font-size:26px;font-weight:900">⭐ ' + Number(e.this_month.stars).toLocaleString() + ' → ' + won(e.this_month.won) + '</p>' +
      '<p class="note">' + L('별 1개(110원)에서 부가세 · 결제 수수료(앱은 앱 마켓 수수료) · 운영비를 빼고 절반인 55원이 진행자 몫이에요. 매달 1일~말일에 받은 별을 다음 달 20일에 등록한 계좌로 보내 드려요. 합계가 1만 원이 안 되면 다음 달로 넘어가요.', 'Of each 110 KRW star, after VAT, payment/app-store fees and running costs, half — 55 KRW — goes to you. Stars from the 1st to the end of a month are paid on the 20th of the next month (minimum 10,000 KRW; otherwise carried over).') + '</p></div>' +
      '<div class="card"><h2>📒 ' + L('정산 내역', 'Payouts') + '</h2>' + ((e.payouts || []).length ? e.payouts.map(function (p) {
        return '<div class="memo"><div class="t"><b>' + esc(p.ym) + '</b> · ' + won(p.amount) + (p.carried_in ? ' + ' + L('이월 ', 'carried ') + won(p.carried_in) : '') + ' · ' + (ST[p.status] || p.status) + (p.pay_on && p.status === 'pending' ? ' (' + esc(p.pay_on) + ')' : '') + '</div></div>'; }).join('') : '<p class="note">' + L('아직 없어요.', 'None yet.') + '</p>') +
      ((e.months || []).length ? '<p class="note">' + e.months.map(function (m) { return esc(m.ym) + ' ⭐' + m.stars; }).join(' · ') + '</p>' : '') + '</div>' +
      '<div class="card"><h2>🏦 ' + L('받을 계좌', 'Payout account') + '</h2>' + (i.holder ? '<p>' + esc(i.holder) + ' · ' + esc(i.bank) + ' · ' + esc(i.account) + '</p>' : '') +
      '<label class="fl">' + L('예금주', 'Account holder') + '<input class="in" id="pH" maxlength="30" value="' + esc(i.holder || '') + '"></label>' +
      '<label class="fl">' + L('은행', 'Bank') + '<input class="in" id="pB" maxlength="20" value="' + esc(i.bank || '') + '"></label>' +
      '<label class="fl">' + L('계좌번호', 'Account number') + '<input class="in" id="pA" maxlength="30" inputmode="numeric" placeholder="' + (i.account ? esc(i.account) : '') + '"></label>' +
      '<button class="btn" id="pGo">' + L('계좌 저장', 'Save account') + '</button>' +
      '<p class="note">' + L('계좌는 정산에만 쓰고 청취자에게 보이지 않아요. 앱에서는 주민등록번호를 받지 않아요. 세금 신고에 필요한 서류는 처음 정산 때 위브 담당 세무사가 따로 안내해 드려요.', 'Your account is used only for payouts and never shown to listeners. Tax paperwork is handled separately by our accountant at your first payout.') + '</p></div>';
    donateForm();
    $('pGo').onclick = async function () {
      var r = null; try { r = (await AL.sb.rpc('radio_payout_info_set', { p_holder: $('pH').value, p_bank: $('pB').value, p_account: $('pA').value })).data; } catch (er) {}
      toast(r && r.ok ? L('저장했어요', 'Saved') : L('예금주 · 은행 · 계좌번호를 확인해 주세요', 'Please check the account details')); if (r && r.ok) earn();
    };
  }

  /* 💝 자율후원 계좌 — 청취자가 진행자 계좌로 바로 후원(위브를 거치지 않음 · 인터넷 화면에만 보임) */
  async function donateForm() {
    var d = null; try { d = (await AL.sb.rpc('radio_donate_mine', { p_slug: slug })).data; } catch (e) {}
    if (!d || !d.ok) return;
    var box = document.createElement('div'); box.className = 'card';
    box.innerHTML = '<h2>💝 ' + L('자율후원 계좌', 'Direct support account') + '</h2>' +
      (d.held ? '<p style="color:#ef4444"><b>' + L('신고가 들어와 계좌 게시가 잠시 멈췄어요. 운영자가 확인 중이에요.', 'Paused after reports; under review.') + '</b></p>' : '') +
      '<p class="note">' + L('방송국 화면에 내 계좌를 올려 두면 청취자가 직접 후원할 수 있어요. 후원금은 위브를 거치지 않고 바로 내 계좌로 들어가요(수수료 없음). 앱 스토어 규칙 때문에 앱 안에서는 보이지 않고, 인터넷(myfm.kr · wafa.kr)으로 들은 분께만 보여요.',
        'Listeners can send support straight to your account (no fee). Shown on the web only, not inside apps.') + '</p>' +
      '<label class="sw"><input type="checkbox" id="dnOn"' + (d.on ? ' checked' : '') + '>💝 ' + L('방송국 화면에 계좌 보이기', 'Show my account on the station page') + '</label>' +
      '<label class="fl">' + L('예금주', 'Account holder') + '<input class="in" id="dnH" maxlength="30" value="' + esc(d.holder || '') + '"></label>' +
      '<label class="fl">' + L('은행', 'Bank') + '<input class="in" id="dnB" maxlength="20" value="' + esc(d.bank || '') + '"></label>' +
      '<label class="fl">' + L('계좌번호', 'Account number') + '<input class="in" id="dnA" maxlength="30" inputmode="numeric" value="' + esc(d.account || '') + '"></label>' +
      '<label class="fl">' + L('한마디 (선택)', 'Note (optional)') + '<input class="in" id="dnN" maxlength="60" value="' + esc(d.note || '') + '" placeholder="' + L('예) 보내 주신 마음으로 더 좋은 방송 만들게요', 'e.g. Thank you for supporting the show') + '"></label>' +
      (d.agreed ? '' : '<label class="sw" style="font-size:13px;align-items:flex-start"><input type="checkbox" id="dnOk">' + L('후원금은 위브를 거치지 않고 제 계좌로 바로 들어오며, 후원과 관련한 약속 · 환불 · 세금 신고는 제가 책임집니다. 남의 계좌나 거짓 정보를 올리거나 후원을 받고 약속을 지키지 않으면 계좌 게시와 방송국 이용이 정지될 수 있음에 동의합니다.',
        'I agree support goes directly to me; I am responsible for promises, refunds and taxes. False details or broken promises can suspend my station.') + '</label>') +
      '<button class="btn" id="dnGo">' + L('저장', 'Save') + '</button>';
    $('body').appendChild(box);
    $('dnGo').onclick = async function () {
      var p = { on: $('dnOn').checked, holder: $('dnH').value, bank: $('dnB').value, account: $('dnA').value, note: $('dnN').value, agree: $('dnOk') ? $('dnOk').checked : true };
      var r = null; try { r = (await AL.sb.rpc('radio_donate_set', { p_slug: slug, p: p })).data; } catch (e) {}
      toast(r && r.ok ? (p.on ? '💝 ' + L('계좌를 게시했어요', 'Account is shown') : L('저장했어요(게시 안 함)', 'Saved (hidden)')) : r && r.error === 'agree' ? L('안내에 동의해 주세요', 'Please agree first') : r && r.error === 'form' ? L('예금주 · 은행 · 계좌번호를 확인해 주세요', 'Check the account details') : r && r.error === 'held' ? L('신고로 멈춘 상태라 지금은 게시할 수 없어요', 'Paused after reports') : r && r.error === 'money_link' ? L('한마디에는 링크 · 다른 계좌를 쓸 수 없어요', 'No links in the note') : L('저장하지 못했어요', 'Could not save'));
    };
  }

  /* 🎨 꾸미기 */
  function look() {
    var s = G.station, th = s.theme || {}, links = (s.links || []).slice(); while (links.length < 3) links.push({ name: '', url: '' });
    $('body').innerHTML = '<div class="card"><h2>🎨 ' + L('청취자에게 보이는 모습', 'What listeners see') + '</h2>' +
      '<label class="fl">' + L('호출 명칭', 'Station name') + '<input class="in" id="lC" maxlength="30" value="' + esc(s.call_name) + '"></label>' +
      '<label class="fl">' + L('주파수 느낌 번호 (전화 다이얼 번호로도 써요)', 'Frequency (also the dial number)') + '<input class="in" id="lF" maxlength="10" value="' + esc(s.freq || '') + '"></label>' +
      '<label class="fl">' + L('슬로건', 'Slogan') + '<input class="in" id="lS" maxlength="60" value="' + esc(s.slogan || '') + '"></label>' +
      '<label class="fl">' + L('방송국 소개', 'About') + '<textarea class="in" id="lI" rows="4" maxlength="600">' + esc(s.intro || '') + '</textarea></label>' +
      '<div class="row"><div style="flex:1;min-width:140px"><b>' + L('로고', 'Logo') + '</b><br>' + (s.logo ? '<img src="' + esc(s.logo) + '" alt="" style="width:72px;height:72px;border-radius:16px;object-fit:cover">' : '<span class="note">' + L('없음 (글자 아이콘)', 'None (letter icon)') + '</span>') +
        '<label class="btn g s" style="cursor:pointer">📁 ' + L('올리기', 'Upload') + '<input type="file" id="lLogo" accept="image/*" hidden></label>' + (s.logo ? '<button class="lnk" id="lLogoX">' + L('빼기', 'Remove') + '</button>' : '') + '</div>' +
      '<div style="flex:1;min-width:140px"><b>' + L('배경 그림', 'Cover image') + '</b><br>' + (s.cover ? '<img src="' + esc(s.cover) + '" alt="" style="width:140px;height:72px;border-radius:10px;object-fit:cover">' : '<span class="note">' + L('없음 (색으로)', 'None (color)') + '</span>') +
        '<label class="btn g s" style="cursor:pointer">📁 ' + L('올리기', 'Upload') + '<input type="file" id="lCover" accept="image/*" hidden></label>' + (s.cover ? '<button class="lnk" id="lCoverX">' + L('빼기', 'Remove') + '</button>' : '') + '</div></div>' +
      '<div class="row"><label class="fl" style="flex:1">' + L('분위기', 'Style') + '<select class="in" id="lSt">' + [['classic', L('보라 · 밝게', 'Classic')], ['paper', L('종이 · 따뜻하게', 'Paper')], ['night', L('밤 · 어둡게', 'Night')], ['neon', L('네온', 'Neon')]].map(function (x) {
        return '<option value="' + x[0] + '"' + ((th.style || 'classic') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="fl">' + L('대표 색', 'Accent') + '<input type="color" id="lA" value="' + esc(th.accent || '#7C3AED') + '" style="width:64px;height:44px;border:none;background:none"></label></div>' +
      '<b>' + L('링크 (인스타 · 유튜브 · 홈페이지)', 'Links') + '</b>' + links.slice(0, 6).map(function (l, i) { return '<div class="row" style="flex-wrap:nowrap"><input class="in" data-ln="' + i + '" maxlength="20" style="width:34%" placeholder="' + L('이름', 'Name') + '" value="' + esc(l.name || '') + '"><input class="in" data-lu="' + i + '" style="flex:1" placeholder="https://" value="' + esc(l.url || '') + '"></div>'; }).join('') +
      '</div><div class="card"><h2>⚙️ ' + L('방송 설정', 'Settings') + '</h2>' +
      '<div class="row"><label class="fl" style="flex:1">' + L('진행 언어 (AI DJ · 전화 인사)', 'Language (AI DJ)') + '<select class="in" id="lL">' + LANGS.map(function (x) { return '<option value="' + x[0] + '"' + (s.lang === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="fl" style="flex:1">' + L('시간대 (편성표 기준)', 'Time zone') + '<select class="in" id="lZ">' + TZS.concat(TZS.indexOf(s.tz) < 0 ? [s.tz] : []).map(function (z) { return '<option' + (s.tz === z ? ' selected' : '') + '>' + z + '</option>'; }).join('') + '</select></label></div>' +
      '<label class="fl">' + L('편성이 빈 시간', 'Unscheduled time') + '<select class="in" id="lO"><option value="auto"' + (s.offair === 'auto' ? ' selected' : '') + '>' + L('자동 편성(나온 곡 · 플레이리스트)으로 계속', 'Keep playing (auto)') + '</option><option value="rest"' + (s.offair === 'rest' ? ' selected' : '') + '>' + L('방송 쉬기', 'Off air') + '</option></select></label>' +
      '<label class="sw"><input type="checkbox" id="lP"' + (s.phone_open ? ' checked' : '') + '>☎️ ' + L('전화 신청 받기', 'Take phone calls') + '</label>' +
      '<label class="sw"><input type="checkbox" id="lK"' + (s.cards_open ? ' checked' : '') + '>💌 ' + L('엽서 받기', 'Take postcards') + '</label>' +
      '<label class="sw"><input type="checkbox" id="lLi"' + (s.listed ? ' checked' : '') + '>📡 ' + L('「방송국 둘러보기」에 올리기', 'List in the directory') + '</label>' +
      '<p class="note">' + L('청취자 주소: ', 'Listener link: ') + '<b>myfm.kr/' + esc(slug) + '</b></p><button class="btn" id="lGo">' + L('저장', 'Save') + '</button></div>';
    var up = async function (inp, key, max) {
      var f = inp.files[0]; if (!f) return; toast(L('올리는 중…', 'Uploading…'));
      try { var b = await RADIO.shrink(f, max, 0.88); var u = await RADIO.upload('image', b, 'jpg'); if (!u.ok) throw new Error(u.error);
        var o = {}; o[key] = u.url; var r = (await AL.sb.rpc('radio_set', { p_slug: slug, p: o })).data; toast(r && r.ok ? L('바꿨어요', 'Updated') : L('저장하지 못했어요', 'Could not save')); draw();
      } catch (e) { toast(L('올리지 못했어요', 'Upload failed')); }
    };
    $('lLogo').onchange = function () { up(this, 'logo', 512); }; $('lCover').onchange = function () { up(this, 'cover', 1600); };
    if ($('lLogoX')) $('lLogoX').onclick = async function () { await AL.sb.rpc('radio_set', { p_slug: slug, p: { logo: '' } }); draw(); };
    if ($('lCoverX')) $('lCoverX').onclick = async function () { await AL.sb.rpc('radio_set', { p_slug: slug, p: { cover: '' } }); draw(); };
    $('lGo').onclick = async function () {
      var ls = []; document.querySelectorAll('[data-lu]').forEach(function (u) { var n = document.querySelector('[data-ln="' + u.dataset.lu + '"]').value.trim(); if (u.value.trim()) ls.push({ name: n || u.value.trim(), url: u.value.trim() }); });
      var p = { call_name: $('lC').value, freq: $('lF').value, slogan: $('lS').value, intro: $('lI').value, theme: { style: $('lSt').value, accent: $('lA').value }, links: ls,
                lang: $('lL').value, tz: $('lZ').value, offair: $('lO').value, phone_open: $('lP').checked, cards_open: $('lK').checked, listed: $('lLi').checked };
      var r = null; try { r = (await AL.sb.rpc('radio_set', { p_slug: slug, p: p })).data; } catch (e) {}
      toast(r && r.ok ? L('저장했어요', 'Saved') : r && r.error === 'call_name' ? L('실제 방송사 이름은 쓸 수 없어요', 'Real broadcaster names are not allowed') : r && r.error === 'bad_url' ? L('링크는 https:// 로 시작해야 해요', 'Links must start with https://') : L('저장하지 못했어요', 'Could not save'));
      if (r && r.ok) draw();
    };
  }

  /* 📅 편성표 */
  function prog(edit) {
    var ps = (G.programs || []).slice().sort(function (a, b) { return a.start_min - b.start_min; });
    if (edit !== undefined) return progEdit(edit);
    $('body').innerHTML = '<div class="card"><h2>📅 ' + L('프로그램', 'Programs') + '</h2><p class="note">' + L('요일 · 시간마다 프로그램을 짜면 그 시각에 저절로 바뀌어요(1분마다 확인). 겹치면 짧은 프로그램이 이겨요(특집).', 'Programs switch automatically on time. If they overlap, the shorter one wins.') + '</p>' +
      (ps.length ? ps.map(function (p) {
        var on = G.program && G.program.id === p.id;
        return '<div class="prog' + (on ? ' now' : '') + '"><span class="tm">' + hm(p.start_min) + '–' + hm(p.end_min) + '</span><div style="flex:1;min-width:0"><b>' + esc(p.name) + (on ? ' <span class="onair">ON AIR</span>' : '') + '</b><div class="note">' +
          DAYS.filter(function (d, i) { return p.days & (1 << i); }).join(' ') + (p.dj_name ? ' · 🎙 ' + esc(p.dj_name) : '') + ' · ' + (p.req_open ? (p.req_mode === 'auto' ? L('신청 바로', 'Requests: auto') : L('신청함에서 고름', 'Requests: pick')) : L('신청 닫힘', 'No requests')) + '</div></div>' +
          '<button class="btn g s" data-ed="' + p.id + '">' + L('고치기', 'Edit') + '</button></div>'; }).join('') : '<p class="note">' + L('프로그램이 없어요.', 'No programs.') + '</p>') +
      '<button class="btn" id="pNew">➕ ' + L('프로그램 더하기', 'Add a program') + '</button></div>';
    document.querySelectorAll('[data-ed]').forEach(function (b) { b.onclick = function () { progEdit(+b.dataset.ed); }; });
    $('pNew').onclick = function () { progEdit(0); };
  }
  function progEdit(id) {
    var p = (G.programs || []).find(function (x) { return x.id === id; }) || { name: '', days: 127, start_min: 1260, end_min: 1380, voice: true, voice_post: false, req_open: true, req_mode: 'pick', phone: true, cards: true, jingle_ids: [], jingle_when: 'start' };
    var J = (ME && ME.jingles) || [], jon = (p.jingle_ids || []).map(Number);
    $('body').innerHTML = '<div class="card"><h2>' + (id ? L('프로그램 고치기', 'Edit program') : L('새 프로그램', 'New program')) + '</h2>' +
      '<label class="fl">' + L('이름', 'Name') + '<input class="in" id="gN" maxlength="40" value="' + esc(p.name) + '" placeholder="' + L('예: 밤의 신청곡', 'e.g. Late-night requests') + '"></label>' +
      '<label class="fl">' + L('DJ 이름', 'DJ name') + '<input class="in" id="gD" maxlength="20" value="' + esc(p.dj_name || '') + '"></label>' +
      '<b>' + L('요일', 'Days') + '</b><div class="row">' + DAYS.map(function (d, i) { return '<label class="sw" style="min-width:auto"><input type="checkbox" data-dy="' + i + '"' + (p.days & (1 << i) ? ' checked' : '') + '>' + d + '</label>'; }).join('') + '</div>' +
      '<div class="row"><label class="fl" style="flex:1">' + L('시작', 'Start') + '<input class="in" type="time" id="gS" value="' + hm(p.start_min) + '"></label><label class="fl" style="flex:1">' + L('끝 (자정은 24:00)', 'End (24:00 = midnight)') + '<input class="in" id="gE" value="' + hm(p.end_min) + '" placeholder="23:00"></label></div>' +
      '<label class="fl">' + L('소개 (편성표에 보임)', 'Description') + '<textarea class="in" id="gI" rows="2" maxlength="300">' + esc(p.intro || '') + '</textarea></label>' +
      '<label class="fl">' + L('분위기 (AI 가 비슷한 곡을 고를 때)', 'Mood') + '<input class="in" id="gM" maxlength="40" value="' + esc(p.mood || '') + '"></label>' +
      '<label class="fl">' + L('신청이 없을 때 틀 플레이리스트', 'Playlist when there are no requests') + '<select class="in" id="gP"><option value="">' + L('이 방송국에서 나온 곡 중에서', 'Songs played here') + '</option>' +
        PL.map(function (x) { return '<option value="' + x.id + '"' + (x.id === p.pl ? ' selected' : '') + '>⭐ ' + esc(x.name) + ' (' + x.n + ')</option>'; }).join('') + '</select></label>' +
      '<label class="sw"><input type="checkbox" id="gV"' + (p.voice ? ' checked' : '') + '>🗣 ' + L('곡 앞 AI DJ 소개', 'AI DJ intro') + '</label><label class="sw"><input type="checkbox" id="gVp"' + (p.voice_post ? ' checked' : '') + '>🗣 ' + L('곡 뒤 마무리 멘트', 'AI DJ wrap-up') + '</label>' +
      '<label class="sw"><input type="checkbox" id="gR"' + (p.req_open ? ' checked' : '') + '>📝 ' + L('신청 받기', 'Take requests') + '</label>' +
      '<label class="fl">' + L('신청이 오면', 'Requests go') + '<select class="in" id="gRm"><option value="pick"' + (p.req_mode === 'pick' ? ' selected' : '') + '>' + L('신청함으로 → 내가 골라 순서 정하기', 'to my inbox (I pick)') + '</option><option value="auto"' + (p.req_mode === 'auto' ? ' selected' : '') + '>' + L('바로 다음 곡 줄로', 'straight into the queue') + '</option></select></label>' +
      '<label class="sw"><input type="checkbox" id="gPh"' + (p.phone ? ' checked' : '') + '>☎️ ' + L('전화 받기', 'Phone calls') + '</label><label class="sw"><input type="checkbox" id="gC"' + (p.cards ? ' checked' : '') + '>💌 ' + L('엽서 받기', 'Postcards') + '</label>' +
      '<b>🎙 ' + L('내 목소리(징글)', 'Jingles') + '</b>' + (J.length ? J.map(function (j) { return '<label class="sw"><input type="checkbox" data-jg="' + j.id + '"' + (jon.indexOf(j.id) >= 0 ? ' checked' : '') + '>' + esc(j.name) + '</label>'; }).join('') +
        '<select class="in" id="gJw">' + [['start', L('프로그램 · 방송을 시작할 때', 'At the start')], ['n3', L('3곡마다', 'Every 3 songs')], ['every', L('곡마다', 'Every song')], ['rand', L('가끔', 'Now and then')], ['off', L('끔', 'Off')]].map(function (x) {
          return '<option value="' + x[0] + '"' + (p.jingle_when === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' : '<p class="note">' + L('아직 녹음한 목소리가 없어요.', 'No recordings yet.') + ' <a href="../dj/shop.html#jg">🎙</a></p>') +
      '<div class="row"><button class="btn" id="gGo">' + L('저장', 'Save') + '</button><button class="btn g" id="gX">' + L('취소', 'Cancel') + '</button>' + (id ? '<button class="lnk" id="gDel">' + L('지우기', 'Delete') + '</button>' : '') + '</div></div>';
    $('gX').onclick = function () { prog(); };
    if ($('gDel')) $('gDel').onclick = async function () { await AL.sb.rpc('radio_program_del', { p_slug: slug, p_id: id }); toast(L('지웠어요', 'Deleted')); await load(); prog(); };
    $('gGo').onclick = async function () {
      var days = 0; document.querySelectorAll('[data-dy]').forEach(function (c) { if (c.checked) days |= (1 << +c.dataset.dy); });
      var o = { id: id || null, name: $('gN').value, dj_name: $('gD').value, days: days, start_min: toMin($('gS').value), end_min: toMin($('gE').value.trim()), intro: $('gI').value, mood: $('gM').value, pl: $('gP').value || null,
                voice: $('gV').checked, voice_post: $('gVp').checked, req_open: $('gR').checked, req_mode: $('gRm').value, phone: $('gPh').checked, cards: $('gC').checked,
                jingle_ids: Array.from(document.querySelectorAll('[data-jg]:checked')).map(function (c) { return +c.dataset.jg; }), jingle_when: $('gJw') ? $('gJw').value : 'off' };
      var r = null; try { r = (await AL.sb.rpc('radio_program_save', { p_slug: slug, p: o })).data; } catch (e) {}
      if (!r || !r.ok) return toast({ name: L('이름을 넣어 주세요', 'Enter a name'), time: L('시간을 확인해 주세요 (예: 21:00 ~ 23:00)', 'Check the times'), days: L('요일을 골라 주세요', 'Pick days') }[r && r.error] || L('저장하지 못했어요', 'Could not save'));
      toast(L('저장했어요', 'Saved')); await load(); prog();
    };
  }

  /* 📥 엽서함 */
  var IBT = null;
  function inbox() {
    if (EMB && !IBT) IBT = setInterval(async function () { if (tab === 'inbox' && !document.querySelector('.modal')) { await load(); if (tab === 'inbox') inbox(); } }, 20000);
    var I = G.inbox || [];
    var st = { private: L('진행자만', 'Private'), review: L('공개 기다림', 'Awaiting approval'), public: L('게시판에 공개', 'Public'), hidden: L('숨김', 'Hidden') };
    $('body').innerHTML = '<div class="card"><h2>📥 ' + L('엽서함', 'Postcards') + '</h2><p class="note">' + L('곡 신청(신청함 · 순서)은 방송 화면의 📥 신청함 탭에서 골라요. 여기서는 엽서를 엽서 게시판에 걸지 정해요.', 'Pick requests in the On-air page inbox tab. Here you choose which postcards go on the board.') + '</p>' +
      (I.length ? I.map(function (c) {
        var fl = c.flags || {};
        return '<div class="memo" style="align-items:center"><div style="width:110px;flex:none">' + (c.kind === 'image' ? '<img alt="" src="' + esc(c.url) + '" style="width:110px;height:90px;object-fit:cover;border-radius:8px">' : '<div class="pcard txt" style="font-size:13px;padding:8px;margin:0;max-height:90px;overflow:hidden">' + esc(c.text) + '</div>') + '</div>' +
          '<div class="t"><b>' + esc(c.nick) + '</b> <i class="badge">' + esc(st[c.status] || c.status) + '</i>' + (fl.unsafe ? ' <i class="badge" style="background:#FEE2E2;color:#991B1B">⚠ ' + L('부적절 의심', 'Flagged') + '</i>' : '') + (fl.pii ? ' <i class="badge" style="background:#FEF3C7;color:#92400E">🔒 ' + L('개인정보', 'Personal info') + '</i>' : '') +
          (c.kind === 'image' && c.text ? '<div class="note">' + esc(c.text) + '</div>' : '') + '<div class="note">' + (c.public_ok ? L('공개 동의함', 'OK to publish') : L('공개 동의 안 함', 'Not for publishing')) + '</div></div>' +
          '<div class="acts">' + (c.public_ok && c.status !== 'public' && !fl.unsafe ? '<button class="btn s" data-cv="' + c.id + ':public">' + L('공개', 'Publish') + '</button>' : '') + (c.status !== 'hidden' ? '<button class="btn g s" data-cv="' + c.id + ':hidden">' + L('숨기기', 'Hide') + '</button>' : '<button class="btn g s" data-cv="' + c.id + ':private">' + L('되돌리기', 'Restore') + '</button>') + '</div></div>'; }).join('')
        : '<p class="note">' + L('아직 온 엽서가 없어요.', 'No postcards yet.') + '</p>') + '</div>';
    document.querySelectorAll('[data-cv]').forEach(function (b) { b.onclick = async function () { var a = b.dataset.cv.split(':'); b.disabled = true; await AL.sb.rpc('radio_card_review', { p_slug: slug, p_id: +a[0], p_status: a[1] }); await load(); inbox(); }; });
  }

  /* 🎤 내 곡 */
  function tracks() {
    var T = G.my_tracks || [], mx = (ME && ME.track_max) || 0;
    var st = { active: L('방송 가능', 'Active'), held: L('신고로 잠시 내림', 'Paused (reported)') };
    $('body').innerHTML = '<div class="card"><h2>🎤 ' + L('내 곡 올리기', 'Upload my song') + ' <span class="note">' + T.length + ' / ' + mx + '</span></h2>' +
      '<p class="note">' + L('직접 만든 곡(작사 · 작곡)이나 직접 연주 · 녹음한 곡만 올릴 수 있어요. 남의 노래를 부른 커버 · 라이브는 올릴 수 없어요(저작권). 파일은 폰에서 MP3 로 줄여서 올라가요(20MB까지).',
        'Only songs you wrote or performed yourself. No covers of other people’s songs. Files are compressed to MP3 on your phone (max 20MB).') + '</p>' +
      (mx ? '<label class="btn g" style="cursor:pointer">🎵 ' + L('음악 파일 고르기', 'Choose an audio file') + '<input type="file" id="tF" accept="audio/*" hidden></label><p class="note" id="tFn"></p>' +
        '<label class="fl">' + L('곡 제목', 'Title') + '<input class="in" id="tT" maxlength="80"></label><label class="fl">' + L('아티스트', 'Artist') + '<input class="in" id="tA" maxlength="60" value="' + esc(G.station.call_name) + '"></label>' +
        '<label class="btn g s" style="cursor:pointer">🖼 ' + L('표지 그림 (선택)', 'Cover (optional)') + '<input type="file" id="tC" accept="image/*" hidden></label>' +
        '<label class="fl">' + L('가사 (선택)', 'Lyrics (optional)') + '<textarea class="in" id="tL" rows="3" maxlength="4000"></textarea></label>' +
        '<label class="sw" style="align-items:flex-start"><input type="checkbox" id="tR"><span>' + L('이 곡은 제가 직접 만들었거나 권리를 가진 곡이며, 다른 사람의 곡(커버 포함)이 아닙니다. 권리자 신고가 오면 내려질 수 있다는 것에 동의합니다.',
          'I wrote or own the rights to this song; it is not someone else’s song (including covers). I agree it may be removed if a rights holder reports it.') + '</span></label>' +
        '<button class="btn" id="tGo">' + L('올리기', 'Upload') + '</button><p class="note" id="tMsg"></p>'
        : '<p class="note">' + (RADIO.shopOk() ? L('라디오 이용권이 있으면 5곡까지 올릴 수 있어요. 더 필요하면 보관권(월 10 · 50 · 100곡)을 구매해 주세요.', 'With a radio pass you can upload 5 songs; buy storage passes for more.') + ' <a href="../dj/shop.html?radio=1">💳</a>' : L('라디오 이용권이 있으면 5곡까지 올릴 수 있어요.', 'With a radio pass you can upload 5 songs.')) + '</p>') + '</div>' +
      '<div class="card"><h2>' + L('올린 곡', 'Uploaded') + '</h2>' + (T.length ? T.map(function (x) {
        return '<div class="song">' + (x.cover ? '<img alt="" src="' + esc(x.cover) + '">' : '<span class="tthumb">🎤</span>') + '<div class="t"><b>' + esc(x.title) + '</b><span>' + esc(x.artist || '') + ' · ' + esc(st[x.status] || x.status) + ' · ▶ ' + x.plays +
          (x.reports ? ' · 🚩 ' + x.reports : '') + '</span></div><div class="acts"><button class="lnk" data-td="' + x.id + '">' + L('지우기', 'Delete') + '</button></div></div>'; }).join('') : '<p class="note">—</p>') + '</div>';
    var file = null, cover = null;
    if ($('tF')) {
      $('tF').onchange = function () { file = this.files[0] || null; $('tFn').textContent = file ? file.name + ' · ' + (file.size / 1048576).toFixed(1) + 'MB' : ''; if (file && !$('tT').value) $('tT').value = file.name.replace(/\.[^.]+$/, '').slice(0, 80); };
      $('tC').onchange = function () { cover = this.files[0] || null; if (cover) toast('🖼 ' + cover.name); };
      $('tGo').onclick = upload;
    }
    document.querySelectorAll('[data-td]').forEach(function (b) { b.onclick = async function () { if (!confirmIn(b)) return; await AL.sb.rpc('radio_track_del', { p_id: +b.dataset.td }); await load(); tracks(); }; });
    function confirmIn(b) { if (b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = L('한 번 더 누르면 지워요', 'Tap again to delete'); return false; }
    async function upload() {
      var msg = $('tMsg'), btn = $('tGo');
      if (!file) return toast(L('음악 파일을 골라 주세요', 'Choose a file'));
      if (!$('tT').value.trim()) return toast(L('곡 제목을 넣어 주세요', 'Enter a title'));
      if (!$('tR').checked) return toast(L('권리 확인에 체크해 주세요', 'Please confirm your rights'));
      btn.disabled = true;
      try {
        msg.textContent = L('소리를 줄이는 중… (곡 길이에 따라 몇십 초)', 'Compressing… (may take a little while)');
        var out = await toMp3(file, function (p) { msg.textContent = L('줄이는 중 ', 'Compressing ') + Math.round(p * 100) + '%'; });
        msg.textContent = L('올리는 중…', 'Uploading…');
        var u = await RADIO.upload('track', out.blob, 'mp3');
        if (!u.ok) throw new Error(u.error === 'track_full' ? 'full' : 'up');
        var cu = null; if (cover) { var cb = await RADIO.shrink(cover, 800, 0.85); var c = await RADIO.upload('image', cb, 'jpg'); if (c.ok) cu = c.url; }
        var r = (await AL.sb.rpc('radio_track_add', { p_path: u.path, p_url: u.url, p_title: $('tT').value, p_artist: $('tA').value, p_cover: cu, p_dur: Math.round(out.dur), p_lyrics: $('tL').value, p_rights: true, p_size_kb: Math.round(out.blob.size / 1024) })).data;
        if (!r || !r.ok) throw new Error(r && r.error === 'track_full' ? 'full' : 'add');
        toast('🎤 ' + L('올렸어요! 방송 화면의 「노래」에서 신청할 수 있어요', 'Uploaded!'), 3500); await load(); tracks();
      } catch (e) { btn.disabled = false; msg.textContent = e.message === 'full' ? (RADIO.shopOk() ? L('칸이 다 찼어요. 보관권을 구매하거나 곡을 지워 주세요.', 'Storage full.') : L('칸이 다 찼어요. 곡을 지워 주세요.', 'Storage full.')) : e.message === 'decode' ? L('이 파일은 읽을 수 없어요. MP3 로 올려 주세요.', 'Cannot read this file; try MP3.') : L('올리지 못했어요. 다시 해 주세요.', 'Upload failed.'); }
    }
  }
  // 🎵 폰에서 MP3(112kbps)로 줄이기 — MP3 이고 6MB 이하면 그대로
  async function toMp3(file, prog) {
    var buf = await file.arrayBuffer();
    var Ctx = window.AudioContext || window.webkitAudioContext, ctx = new Ctx(), ab;
    try { ab = await ctx.decodeAudioData(buf.slice(0)); } catch (e) { throw new Error('decode'); } finally { try { ctx.close(); } catch (e) {} }
    if (/mpeg|mp3/.test(file.type || file.name) && file.size <= 6 * 1048576) return { blob: new Blob([buf], { type: 'audio/mpeg' }), dur: ab.duration };
    if (!window.lamejs) throw new Error('decode');
    var ch = Math.min(2, ab.numberOfChannels), sr = ab.sampleRate, enc = new lamejs.Mp3Encoder(ch, sr, 112), out = [], N = 1152 * 20;
    var L0 = ab.getChannelData(0), R0 = ch > 1 ? ab.getChannelData(1) : null;
    var conv = function (src, a, b) { var o = new Int16Array(b - a); for (var i = a; i < b; i++) { var v = Math.max(-1, Math.min(1, src[i])); o[i - a] = v < 0 ? v * 32768 : v * 32767; } return o; };
    for (var i = 0; i < L0.length; i += N) {
      var e = Math.min(L0.length, i + N), d = ch > 1 ? enc.encodeBuffer(conv(L0, i, e), conv(R0, i, e)) : enc.encodeBuffer(conv(L0, i, e));
      if (d.length) out.push(new Uint8Array(d));
      if ((i / N) % 25 === 0) { prog(i / L0.length); await new Promise(function (r) { setTimeout(r, 0); }); }
    }
    var f = enc.flush(); if (f.length) out.push(new Uint8Array(f));
    return { blob: new Blob(out, { type: 'audio/mpeg' }), dur: ab.duration };
  }

  if (!slug) { location.href = './'; return; }
  draw();
})();
