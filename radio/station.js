/* 📻 보이는 개인 라디오 — 청취자가 보는 방송국 화면 (2026-12-29)
   주소: wafa.kr/fm/<방송국 이름> (404.html 이 이 화면으로 보냄) 또는 /radio/station.html?s=<이름>
   그 방송국만의 독립된 모습: 로고 · 호출 명칭 · 색 · 탭 이름 · 홈 화면 아이콘 — 우리 앱 메뉴는 숨기고 맨 아래 「Powered by 위브」만
   함께 듣기 · 신청 · AI DJ · 징글 · 내 곡 재생은 DJ 위브 엔진(../dj/dj.js)을 그대로 품어서 씀 (window.DJ_EMBED)
   신청 세 가지: 📝 신청창(엔진) · ☎️ 다이얼 전화(radio_dial → 인사 → 말하기 → dj-search) · 💌 엽서(radio-media → dj-search card → dj_add → radio_card_add) */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var LS = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var P = new URLSearchParams(location.search);
  var slug = (P.get('s') || (location.pathname.match(/^\/fm\/([a-z0-9-]{3,20})/i) || [])[1] || '').toLowerCase();
  var lang = (LS.get('upr_lang') || (LS.get('alias_lang_v1') === 'kr' ? 'ko' : '') || (navigator.language || 'ko')).slice(0, 2);
  var EN = lang !== 'ko';
  var L = function (k, e) { return EN ? e : k; };
  var DAYS = EN ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['월', '화', '수', '목', '금', '토', '일'];
  var G = null, dayPick = null;
  function toast(m, ms) { var d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.appendChild(d); setTimeout(function () { d.remove(); }, ms || 2800); }
  function modal(html) { var m = document.createElement('div'); m.className = 'modal'; m.innerHTML = '<div class="card">' + html + '</div>'; document.body.appendChild(m); return m; }

  if (window.AL) AL.registerPush = async function () { return false; };
  if (!slug) { $('app').innerHTML = '<div class="card"><p>' + L('방송국 주소를 확인해 주세요.', 'Check the station address.') + '</p></div>'; return; }
  try { if (/(^|\.)wafa\.kr$/.test(location.hostname) && location.pathname.indexOf('/fm/') !== 0) history.replaceState(null, '', '/fm/' + slug); } catch (e) {}   // 짧은 주소로 보이게

  async function load() {
    var g = null; try { g = (await AL.sb.rpc('radio_get', { p_slug: slug, p_guest: LS.get('dj_guest') })).data; } catch (e) {}
    return g;
  }
  function localNow(tz) {   // 방송국 시간대의 요일(0=월) · 분
    try {
      var f = new Intl.DateTimeFormat('en-US', { timeZone: tz || 'Asia/Seoul', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
      var o = {}; f.forEach(function (x) { o[x.type] = x.value; });
      return { d: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(o.weekday), m: (+o.hour % 24) * 60 + (+o.minute) };
    } catch (e) { var n = new Date(); return { d: (n.getDay() + 6) % 7, m: n.getHours() * 60 + n.getMinutes() }; }
  }
  function head() {
    var s = G.station, pg = G.program;
    $('stTop').innerHTML = '<div class="st-hero" id="stHero"><div class="st-top">' + (G.owner ? '<a class="pill" href="/radio/studio.html?s=' + esc(s.slug) + '" style="text-decoration:none">🎛 ' + L('스튜디오', 'Studio') + '</a>' : '') +
      '<button class="pill" id="stCheer">⭐ ' + L('응원하기', 'Cheer') + '</button><button class="pill" id="stShare">📣 ' + L('알리기', 'Share') + '</button></div>' +
      (s.logo ? '<img class="st-logo" alt="" src="' + esc(s.logo) + '">' : '') +
      '<div class="st-call">' + esc(s.call_name) + (s.freq ? '<small>' + esc(s.freq) + '</small>' : '') + '</div>' + (s.slogan ? '<div class="st-slogan">' + esc(s.slogan) + '</div>' : '') +
      '<div class="st-prog">' + (G.live ? '<span class="onair">ON AIR</span>' : '<span class="offair">OFF AIR</span>') +
      (pg ? '<span>' + esc(pg.name) + (pg.dj_name ? ' · ' + esc(pg.dj_name) : '') + ' · ' + RADIO.hhmm(pg.start_min) + '–' + RADIO.hhmm(pg.end_min) + '</span>' : '') +
      '<span id="stLst" style="opacity:.85"></span><span id="stLive"></span></div></div>';
    $('stShare').onclick = share; $('stCheer').onclick = cheer;
    if (s.cover) $('stHero').style.backgroundImage = 'url("' + String(s.cover).replace(/["\\\n]/g, encodeURIComponent) + '")';
  }
  async function share() {
    var s = G.station, url = /(^|\.)wafa\.kr$/.test(location.hostname) ? 'https://myfm.kr/' + s.slug : location.origin + '/fm/' + s.slug, txt = '📻 ' + s.call_name + (s.freq ? ' ' + s.freq : '') + (s.slogan ? ' — ' + s.slogan : '') + L(' · 신청곡 · 사연 받아요', ' · requests welcome');
    if (navigator.share) { try { await navigator.share({ title: s.call_name, text: txt, url: url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(txt + ' ' + url); toast(L('주소를 복사했어요', 'Link copied')); } catch (e) {}
  }
  function more() {
    var s = G.station, now = localNow(s.tz), d = dayPick == null ? now.d : dayPick;
    var progs = (G.programs || []).filter(function (p) { return p.days & (1 << d); }).sort(function (a, b) { return a.start_min - b.start_min; });
    var html = '';
    // 📣 협찬 띠 (진행자가 직접 계약한 광고주 — 유튜브 영상 위가 아닌 이 자리에)
    if ((G.sponsors || []).length) html += '<div class="card"><span class="note">' + '<span class="tag">' + L('협찬', 'Sponsor') + '</span>' + L('이 방송은 이분들이 함께해요', 'Sponsored by') + '</span>' + G.sponsors.map(function (x) {
      return '<a class="song" data-sp="' + x.id + '" style="text-decoration:none;color:inherit"' + (x.url ? ' href="' + esc(x.url) + '" target="_blank" rel="noopener sponsored"' : '') + '>' +
        (x.logo ? '<img alt="" src="' + esc(x.logo) + '" style="object-fit:contain;background:#fff">' : '<span class="tthumb">📣</span>') + '<div class="t"><b>' + esc(x.name) + '</b><span>' + esc(x.line || '') + '</span></div></a>'; }).join('') + '</div>';
    if (DON) html += '<div class="card" id="donC"><h2>💝 ' + L('자율후원', 'Support the host') + '</h2>' + (DON.note ? '<p>' + esc(DON.note) + '</p>' : '') +
      '<p style="font-size:17px"><b>' + esc(DON.bank) + ' ' + esc(DON.account) + '</b><br>' + L('예금주 ', 'Holder ') + esc(DON.holder) + '</p>' +
      '<div class="row"><button class="btn s" id="donCp">📋 ' + L('계좌번호 복사', 'Copy account') + '</button><button class="lnk" id="donRp">🚩 ' + L('후원 사기 신고', 'Report fraud') + '</button></div>' +
      '<p class="note">' + L('이 후원금은 진행자에게 바로 가요. 위브는 이 돈을 받거나 맡지 않아서 환불이나 약속을 보장할 수 없어요. 믿을 수 있는 방송국에만 보내 주세요. 위브를 거쳐 응원하려면 ⭐ 응원 별을 이용해 주세요.',
        'This support goes straight to the host. Weve does not handle it and cannot refund or guarantee it. Send only to stations you trust; use ⭐ stars to cheer through Weve.') + '</p></div>';
    // ⭐ 응원 소식
    if ((G.cheers || []).length) html += '<div class="card"><h2>⭐ ' + L('응원 소식', 'Cheers') + '</h2>' + G.cheers.slice(0, 8).map(function (c) {
      return '<div class="memo"><div class="t"><b>' + esc(c.nick) + '</b> ' + L('님이 별 ' + c.stars + '개로 응원!', ' sent ' + c.stars + ' stars!') + (c.message ? ' <span class="note">“' + esc(c.message) + '”</span>' : '') + '</div></div>'; }).join('') + '</div>';
    html += '<div class="card"><h2>📅 ' + L('편성표', 'Schedule') + '</h2><div class="days">' + DAYS.map(function (n, i) { return '<button class="btn g s' + (i === d ? ' on' : '') + '" data-day="' + i + '">' + n + '</button>'; }).join('') + '</div>' +
      (progs.length ? progs.map(function (p) {
        var on = G.program && G.program.id === p.id && d === now.d;
        return '<div class="prog' + (on ? ' now' : '') + '"><span class="tm">' + RADIO.hhmm(p.start_min) + '–' + RADIO.hhmm(p.end_min) + '</span><div><b>' + esc(p.name) + (on ? ' <span class="onair">ON AIR</span>' : '') + '</b>' +
          '<div class="note">' + (p.dj_name ? '🎙 ' + esc(p.dj_name) : '') + (p.mood ? ' · ' + esc(p.mood) : '') + (p.req_open ? ' · 📝' : '') + (p.phone ? ' ☎️' : '') + (p.cards ? ' 💌' : '') + '</div>' +
          (p.intro ? '<div class="note">' + esc(p.intro) + '</div>' : '') + '</div></div>'; }).join('') : '<p class="note">' + L(s.offair === 'rest' ? '이날은 방송이 쉬어요' : '이날은 자동 편성으로 음악이 흘러요', s.offair === 'rest' ? 'Off air this day' : 'Music all day') + '</p>') + '</div>';
    if ((G.cards || []).length) html += '<div class="card"><h2>💌 ' + L('엽서 게시판', 'Postcards') + '</h2><div class="cards">' + G.cards.map(function (c) {
      return '<div class="pc" data-pc="' + c.id + '">' + (c.kind === 'image' ? '<img loading="lazy" alt="" src="' + esc(c.url) + '">' : '<div class="tx">' + esc(c.text) + '</div>') + '<i>' + esc(c.nick) + '</i></div>'; }).join('') + '</div></div>';
    if ((G.tracks || []).length) html += '<div class="card"><h2>🎤 ' + L(s.call_name + '의 노래', 'Songs from ' + s.call_name) + '</h2>' + G.tracks.map(function (x) {
      return '<div class="song">' + (x.cover ? '<img loading="lazy" alt="" src="' + esc(x.cover) + '">' : '<span class="tthumb">🎤</span>') + '<div class="t"><b>' + esc(x.title) + '</b><span>' + esc(x.artist || '') +
        (x.dur ? ' · ' + Math.floor(x.dur / 60) + ':' + String(x.dur % 60).padStart(2, '0') : '') + '</span></div><div class="acts"><button class="btn s" data-tr="' + x.id + '">' + L('신청', 'Request') + '</button>' +
        '<button class="lnk" data-trr="' + x.id + '" aria-label="report">🚩</button></div></div>'; }).join('') + '</div>';
    if (s.intro || (s.links || []).length) html += '<div class="card"><h2>' + L('방송국 소개', 'About') + '</h2>' + (s.intro ? '<p style="white-space:pre-wrap;margin:0">' + esc(s.intro) + '</p>' : '') +
      ((s.links || []).length ? '<div class="row">' + s.links.map(function (l) { return '<a class="btn g s" style="text-decoration:none" target="_blank" rel="noopener" href="' + esc(l.url) + '">' + esc(l.name || l.url) + '</a>'; }).join('') + '</div>' : '') + '</div>';
    html += '<div class="foot">' + L('노래는 유튜브 공식 플레이어 · 방송국이 직접 올린 곡으로 나와요. ', 'Music plays via the official YouTube player or the station’s own uploads. ') +
      '<br>Powered by <a href="/radio/" target="_blank" rel="noopener">' + L('위브 보이는 라디오', 'Weve Radio') + '</a> · <a href="/wafa_terms.html" target="_blank" rel="noopener">' + L('약관', 'Terms') + '</a> · <a href="/wafa_privacy.html" target="_blank" rel="noopener">' + L('개인정보', 'Privacy') + '</a></div>';
    $('stMore').innerHTML = html;
    if ($('donCp')) $('donCp').onclick = function () { var v = DON.account; var ok = function () { toast(L('복사했어요', 'Copied')); };
      try { navigator.clipboard.writeText(v).then(ok, function () { toast(v, 5000); }); } catch (e) { toast(v); } };
    if ($('donRp')) $('donRp').onclick = async function () { if (!window.DJ) return; var r = null; try { r = (await AL.sb.rpc('radio_donate_report', { p_slug: slug, p_guest: DJ.guest(), p_reason: 'listener report' })).data; } catch (e) {}
      toast(r && r.ok ? L('신고했어요. 운영자가 확인할게요.', 'Reported. We will review it.') : L('신고하지 못했어요', 'Could not report')); };
    document.querySelectorAll('[data-sp]').forEach(function (a) { a.addEventListener('click', function () { AL.sb.rpc('radio_sponsor_click', { p_id: +a.dataset.sp }).then(function () {}, function () {}); }); });
    document.querySelectorAll('[data-day]').forEach(function (b) { b.onclick = function () { dayPick = +b.dataset.day; more(); }; });
    document.querySelectorAll('[data-tr]').forEach(function (b) { b.onclick = function () { var x = G.tracks.find(function (t) { return t.id === +b.dataset.tr; }); if (x && window.DJ) DJ.add({ video_id: 'tr:' + x.id, title: x.title, channel: x.artist, thumb: x.cover, dur: x.dur }, ''); }; });
    document.querySelectorAll('[data-trr]').forEach(function (b) { b.onclick = function () {
      var m = modal('<h2>🚩 ' + L('이 곡 신고', 'Report this song') + '</h2><p class="note">' + L('남의 곡을 허락 없이 올렸거나(저작권) 부적절한 곡이면 알려 주세요. 3명이 신고하면 잠시 내리고 확인해요.', 'Report songs uploaded without rights or that are inappropriate. After 3 reports it is paused for review.') + '</p>' +
        '<input class="in" id="rpR" maxlength="200" placeholder="' + L('이유 (예: ○○의 노래를 그대로 올림)', 'Reason') + '"><div class="row"><button class="btn" id="rpGo">' + L('신고', 'Report') + '</button><button class="btn g" id="rpX">' + L('닫기', 'Close') + '</button></div>');
      $('rpX').onclick = function () { m.remove(); };
      $('rpGo').onclick = async function () { try { await AL.sb.rpc('radio_report', { p_kind: 'track', p_target: +b.dataset.trr, p_guest: DJ.guest(), p_reason: $('rpR').value }); } catch (e) {} m.remove(); toast(L('신고했어요. 확인할게요.', 'Reported. Thank you.')); };
    }; });
    document.querySelectorAll('[data-pc]').forEach(function (b) { b.onclick = function () { var c = G.cards.find(function (x) { return x.id === +b.dataset.pc; }); if (!c) return;
      var m = modal((c.kind === 'image' ? '<img class="pv" alt="" src="' + esc(c.url) + '">' : '<div class="pcard txt">' + esc(c.text) + '</div>') + '<p class="note">— ' + esc(c.nick) + '</p><div class="row"><button class="btn g" id="pcX">' + L('닫기', 'Close') + '</button><button class="lnk" id="pcR">🚩 ' + L('신고', 'Report') + '</button></div>');
      $('pcX').onclick = function () { m.remove(); };
      $('pcR').onclick = async function () { try { await AL.sb.rpc('radio_report', { p_kind: 'card', p_target: c.id, p_guest: DJ.guest(), p_reason: '' }); } catch (e) {} m.remove(); toast(L('신고했어요.', 'Reported.')); };
    }; });
  }
  // 엔진의 신청 칸에 ☎️ · 💌 단추 더하기
  function addReqButtons() {
    var fd = $('fd'); if (!fd || $('rqx')) return;
    var card = fd.closest('.card'); if (!card) return;
    var pg = G.program || {}, s = G.station;
    var div = document.createElement('div'); div.className = 'reqx'; div.id = 'rqx';
    div.innerHTML = '<button class="btn g" id="bDial"' + (!s.phone_open || pg.phone === false ? ' disabled' : '') + '>☎️ ' + L('전화로 신청', 'Call the station') + '</button>' +
      '<button class="btn g" id="bCard"' + (!s.cards_open || pg.cards === false ? ' disabled' : '') + '>💌 ' + L('엽서 부치기', 'Send a postcard') + '</button>';
    card.appendChild(div);
    $('bDial').onclick = function () { RADIO.unlock(); dial(); };
    $('bCard').onclick = postcard;
  }

  /* ───────── ⭐ 응원하기 (별) ───────── */
  function buyOk() { return RADIO.shopOk(); }
  function buyOk0() {   // 이 화면에서 별을 살 수 있나 (라디오 · DJ 앱 또는 인터넷) — 다른 앱 안에서는 사는 곳 안내 없음
    if (window.AliasNative && /DJWeve|WeveRadio/.test(navigator.userAgent)) return true;
    if (window.AliasNative || window.KFNative || window.BurumApp) return false;
    try { if (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) return false; } catch (e) { return false; }
    return !/; wv\)/.test(navigator.userAgent);
  }
  async function cheer() {
    var s = G.station, ss = await AL.sb.auth.getSession(), on = ss && ss.data && ss.data.session;
    if (!on) { var m0 = modal('<h2>⭐ ' + L(s.call_name + ' 응원하기', 'Cheer ' + s.call_name) + '</h2><p class="note">' + L('응원 별을 보내려면 로그인해 주세요.', 'Please sign in to send stars.') + '</p><a class="btn" href="/alias_auth.html?next=' + encodeURIComponent('radio/station.html?s=' + slug) + '">' + L('로그인', 'Sign in') + '</a><button class="btn g s" id="cX0">' + L('닫기', 'Close') + '</button>'); $('cX0').onclick = function () { m0.remove(); }; return; }
    var me = null; try { me = (await AL.sb.rpc('radio_star_me')).data; } catch (e) {}
    var have = (me && me.stars) || 0, pick = 10;
    var m = modal('<h2>⭐ ' + L(s.call_name + ' 응원하기', 'Cheer ' + s.call_name) + '</h2><p class="note">' + L('내 별 ', 'My stars ') + '<b>' + have + '</b>' + L('개 · 별 1개(110원)에서 부가세 · 결제 수수료 · 운영비를 빼고 절반인 55원이 방송국 진행자에게 돌아가요.', ' · of each 110 KRW star, half (55 KRW) goes to the host after VAT, payment fees and running costs.') + '</p>' +
      '<div class="row">' + [10, 50, 100, 500].map(function (n) { return '<button class="btn g s' + (n === 10 ? ' on' : '') + '" data-n="' + n + '">⭐ ' + n + '</button>'; }).join('') + '</div>' +
      '<input class="in" id="cN" inputmode="numeric" placeholder="' + L('직접 넣기', 'Custom') + '"><input class="in" id="cNick" maxlength="20" placeholder="' + L('닉네임', 'Nickname') + '" value="' + esc((window.DJ && DJ.nick()) || '') + '">' +
      '<input class="in" id="cM" maxlength="60" placeholder="' + L('응원 한마디 (선택)', 'A message (optional)') + '">' +
      '<div class="row"><button class="btn" id="cGo">' + L('별 보내기', 'Send stars') + '</button><button class="btn g" id="cX">' + L('닫기', 'Close') + '</button></div>' +
      (buyOk() ? '<a class="btn g s" href="/dj/shop.html?stars=1&back=' + encodeURIComponent('/fm/' + slug) + '" style="text-decoration:none">💳 ' + L('별 구매', 'Buy stars') + '</a>' : '') +
      '<p class="note">' + L('보낸 별은 환불되지 않아요. 큰 응원은 DJ가 방송에서 감사 인사를 해요.', 'Sent stars are not refundable. The DJ thanks big cheers on air.') + '</p>');
    m.querySelectorAll('[data-n]').forEach(function (b) { b.onclick = function () { pick = +b.dataset.n; $('cN').value = ''; m.querySelectorAll('[data-n]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    $('cX').onclick = function () { m.remove(); };
    $('cGo').onclick = async function () {
      var n = parseInt($('cN').value, 10) || pick, b = this;
      if (n > have) { toast(L('별이 모자라요.', 'Not enough stars.') + (buyOk() ? ' ' + L('먼저 구매해 주세요.', 'Please buy some first.') : '')); return; }
      b.disabled = true;
      var r = null; try { r = (await AL.sb.rpc('radio_star_send', { p_slug: slug, p_stars: n, p_nick: $('cNick').value, p_message: $('cM').value })).data; } catch (e) {}
      b.disabled = false;
      if (!r || !r.ok) return toast(r && r.error === 'money_link' ? L('계좌 · 송금 안내는 쓸 수 없어요.', 'Payment details are not allowed.') : r && r.error === 'no_stars' ? L('별이 모자라요.', 'Not enough stars.') : L('보내지 못했어요.', 'Could not send.'));
      m.remove(); toast('⭐ ' + L('별 ' + n + '개로 응원했어요!', 'Sent ' + n + ' stars!'), 3000); reload();
    };
  }

  /* ───────── ☎️ 다이얼 전화 ───────── */
  function dial() {
    var s = G.station, num = String(s.freq || '114').replace(/[^0-9]/g, '').slice(0, 6) || '114', got = '';
    var m = modal('<h2>☎️ ' + esc(s.call_name) + '</h2><p class="note">' + L('다이얼을 돌려 ' + num + ' 번으로 걸어 주세요. 방송국 전화는 한 번에 한 분만 연결돼요.', 'Dial ' + num + '. The station takes one caller at a time.') + '</p>' +
      '<div class="dnum" id="dN"></div><div class="dial"><div class="wheel" id="dW"></div><div class="center">' + esc(s.call_name) + '<br>' + esc(num) + '</div><div class="stop"></div></div>' +
      '<label class="sw" id="dCons" style="font-size:13px"><input type="checkbox" id="dOk">📡 ' + L('진행자와 통화할 때 내 목소리가 방송에 나가도 좋아요', 'OK to put my voice on air if the host answers live') + '</label>' +
      '<p class="note" id="dMsg"></p><div class="row"><button class="btn g s" id="dAuto">' + L('바로 걸기', 'Quick dial') + '</button><button class="btn g s" id="dX">' + L('끊기', 'Hang up') + '</button></div>');
    var W = $('dW'), digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
    digits.forEach(function (dg, i) {   // 오른쪽 위에서 시계 반대 방향으로 1 … 0
      var a = (-60 - i * 30) * Math.PI / 180, b = document.createElement('button'); b.className = 'hole'; b.textContent = dg;
      b.style.left = (50 + 38 * Math.cos(a)) + '%'; b.style.top = (50 - 38 * Math.sin(a)) + '%';
      b.onclick = function () { spin(i, dg); }; W.appendChild(b);
    });
    var busy = false, done = false;
    function spin(i, dg) {
      if (busy || done) return; busy = true; RADIO.tone('click');
      W.style.transform = 'rotate(' + (60 + i * 30) + 'deg)';
      setTimeout(function () { W.style.transform = 'rotate(0deg)'; for (var k = 0; k <= i; k++) setTimeout(function () { RADIO.tone('click'); }, k * 40); }, 460);
      setTimeout(function () { busy = false; got += dg; $('dN').textContent = got; if (got.length >= num.length) { if (got === num) connect(); else { $('dMsg').textContent = L('번호가 달라요. 다시 돌려 주세요.', 'Wrong number. Try again.'); got = ''; $('dN').textContent = ''; } } }, 900);
    }
    $('dAuto').onclick = function () { if (!done) { got = num; $('dN').textContent = num; connect(); } };
    var rec = null, st = null, closed = false;
    $('dX').onclick = function () { closed = true; try { if (rec && rec.state !== 'inactive') { rec.onstop = null; rec.stop(); } } catch (e) {} if (st) st.getTracks().forEach(function (x) { x.stop(); }); hang(); m.remove(); };
    function hang() { AL.sb.rpc('radio_hangup', { p_slug: slug, p_guest: DJ.guest() }).then(function () {}, function () {}); }
    async function connect() {
      done = true; $('dAuto').disabled = true; $('dMsg').textContent = L('신호가 가요…', 'Ringing…');
      await new Promise(function (ok) { setTimeout(ok, RADIO.tone('ring')); });
      if (closed) return;
      var r = null; try { r = (await AL.sb.rpc('radio_dial', { p_slug: slug, p_guest: DJ.guest(), p_nick: DJ.nick() || '' })).data; } catch (e) {}
      if (!r || !r.ok) {
        if (r && r.error === 'closed') { $('dMsg').textContent = L('지금은 전화를 받지 않는 시간이에요.', 'Phone lines are closed now.'); return; }
        $('dMsg').textContent = L('뚜— 뚜— 통화 중이에요. 잠시 뒤 다시 걸어 주세요.', 'Busy. Please try again in a moment.'); RADIO.tone('busy');
        setTimeout(function () { if (!closed) { done = false; got = ''; $('dN').textContent = ''; $('dAuto').disabled = false; } }, 6000); return;
      }
      if (r.live) return liveCall();   // 🔴 생방송 중: 진행자에게 바로
      $('dMsg').innerHTML = '<b>📞 ' + L('연결됐어요!', 'Connected!') + '</b>';
      var g = r.greet ? { ok: true, audio: r.greet } : await DJ.call({ greet: slug });
      if (g && g.ok && g.audio && !closed) await new Promise(function (ok) { var a = new Audio('data:audio/mpeg;base64,' + g.audio); a.onended = ok; a.onerror = ok; var p = a.play(); if (p && p.catch) p.catch(ok); setTimeout(ok, 12000); });
      if (closed) return;
      talk();
    }
    // 🔴 생방송 전화: 내 마이크를 올리고 → 진행자가 받으면 진행자 목소리를 들음 (그동안 이 화면의 노래 소리는 끔)
    var LC = null, HA = null, lcPoll = null;
    function lcEnd(msg) {
      if (lcPoll) clearInterval(lcPoll); lcPoll = null; if (LC) LC.stop(); LC = null; if (HA) HA.stop(); HA = null; LIVE.me = false;
      try { DJ.mute(false); } catch (e) {}
      if (msg && $('dMsg')) $('dMsg').innerHTML = msg;
    }
    async function liveCall() {
      $('dMsg').innerHTML = '🔴 ' + L('생방송 중이에요! 진행자에게 연결하는 중…', 'Live now! Connecting you to the host…');
      try { LC = await RLIVE.send('call_pub', { slug: slug, guest: DJ.guest(), nick: DJ.nick() || '', consent: $('dOk').checked }); }
      catch (e) { $('dMsg').textContent = /Permission|NotAllowed/i.test(e.name || e.message) ? L('마이크를 허락해 주세요.', 'Please allow the microphone.') : e.message === 'busy' ? L('뚜— 뚜— 통화 중이에요.', 'Busy.') : L('연결하지 못했어요. 다시 걸어 주세요.', 'Could not connect.'); hang(); return; }
      LIVE.me = true; try { DJ.mute(true); } catch (e) {}
      var state = 'ring', rt = setInterval(function () { if (state === 'ring') RADIO.tone('ring'); }, 3500); RADIO.tone('ring');
      $('dMsg').innerHTML = '📞 ' + L('진행자에게 벨이 울리고 있어요…', 'Ringing the host…');
      $('dX').onclick = async function () { closed = true; clearInterval(rt); await RLIVE.post('call_end', { slug: slug, guest: DJ.guest() }); lcEnd(); RADIO.tone('hang'); m.remove(); };
      lcPoll = setInterval(async function () {
        var d = null; try { d = (await AL.sb.rpc('radio_live_pub', { p_slug: slug, p_guest: DJ.guest() })).data; } catch (e) {}
        if (!d || !d.ok) return;
        var now = d.me && d.me.state;
        if (!now) { clearInterval(rt); lcEnd('☎️ ' + L('통화가 끝났어요. 고마워요!', 'The call has ended. Thank you!')); RADIO.tone('hang'); return; }
        if (now !== 'ring' && state === 'ring') { clearInterval(rt); try { HA = await RLIVE.listen('host', { slug: slug, guest: DJ.guest() }); } catch (e) {} }
        state = now;
        $('dMsg').innerHTML = now === 'ring' ? '📞 ' + L('진행자에게 벨이 울리고 있어요…', 'Ringing the host…') : now === 'air' ? '📡 <b>' + L('지금 방송에 나가고 있어요!', 'You are on air!') + '</b>' : '🗣 <b>' + L('진행자와 통화 중이에요 — 신청곡과 사연을 말씀하세요', 'You are talking with the host') + '</b>';
      }, 2000);
    }
    async function talk() {   // 30초까지 말하기 → 신청곡 · 사연
      if (!navigator.mediaDevices || !window.MediaRecorder) { $('dMsg').textContent = L('마이크를 쓸 수 없어요.', 'Microphone unavailable.'); hang(); return; }
      try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { $('dMsg').textContent = L('마이크를 허락해 주세요.', 'Please allow the microphone.'); hang(); return; }
      var mt = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '', ch = [], t0 = Date.now();
      rec = new MediaRecorder(st, mt ? { mimeType: mt } : undefined);
      rec.ondataavailable = function (e) { if (e.data.size) ch.push(e.data); };
      $('dMsg').innerHTML = '🔴 ' + L('말씀하세요 — 신청곡과 사연', 'Speak now — your song and story') + ' <b id="dT">0</b>s <button class="btn s" id="dEnd">' + L('다 말했어요', 'Done') + '</button>';
      var iv = setInterval(function () { var s2 = Math.round((Date.now() - t0) / 1000); if ($('dT')) $('dT').textContent = s2; if (s2 >= 30 && rec.state !== 'inactive') rec.stop(); }, 300);
      $('dEnd').onclick = function () { if (rec.state !== 'inactive') rec.stop(); };
      rec.onstop = async function () {
        clearInterval(iv); st.getTracks().forEach(function (x) { x.stop(); }); RADIO.tone('hang'); hang();
        var blob = new Blob(ch, { type: mt || 'audio/webm' }); if (blob.size < 2000) { $('dMsg').textContent = L('잘 안 들렸어요.', 'Could not hear you.'); return; }
        $('dMsg').textContent = L('DJ가 받아 적는 중…', 'The DJ is noting it down…');
        var buf = new Uint8Array(await blob.arrayBuffer()), b64 = ''; for (var i = 0; i < buf.length; i += 0x8000) b64 += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        var d = await DJ.call({ audio: btoa(b64), room: G.station.room, lang: DJ.lang() });
        if (!d || !d.ok) { $('dMsg').textContent = d && d.error === 'ai_empty' ? L('지금은 전화 신청을 받을 수 없어요. 글로 신청해 주세요.', 'Phone requests unavailable now. Please type.') : L('잘 못 알아들었어요. 다시 걸어 주세요.', 'Could not understand. Please call again.'); return; }
        pickSong(m, d, null);
      };
      rec.start();
    }
  }
  // 찾은 곡 고르기 → 신청 (엽서면 엽서도 함께)
  function pickSong(m, d, card) {
    var items = (d.items || []).slice(0, 4), box = m.querySelector('.card');
    box.innerHTML = '<h2>' + (card ? '💌 ' : '☎️ ') + L('이 곡으로 신청할까요?', 'Request this song?') + '</h2>' + (d.heard ? '<p class="note">' + L('들은 말: ', 'Heard: ') + esc(d.heard) + '</p>' : '') +
      '<label class="note">' + L('사연', 'Message') + '<input class="in" id="pN" maxlength="200" value="' + esc(d.note || '') + '"></label>' +
      (items.length ? items.map(function (x, i) { return '<div class="song"><img alt="" src="' + esc(x.thumb || ('https://i.ytimg.com/vi/' + x.video_id + '/mqdefault.jpg')) + '"><div class="t"><b>' + esc(x.title) + '</b><span>' + esc(x.channel || '') + '</span></div><div class="acts"><button class="btn s" data-ps="' + i + '">' + L('신청', 'Request') + '</button></div></div>'; }).join('')
        : '<p class="note">' + L('곡을 찾지 못했어요.', 'No song found.') + '</p>') +
      (card ? '<button class="btn g s" id="pOnly">' + L('곡 없이 엽서만 부치기', 'Send the postcard only') + '</button>' : '') + '<button class="btn g s" id="pX">' + L('닫기', 'Close') + '</button>';
    box.querySelector('#pX').onclick = function () { m.remove(); };
    var send = function (x) {
      DJ.askNick(async function () {
        var qid = null;
        if (x) {
          var r = null; try { r = (await AL.sb.rpc('dj_add', { p_code: G.station.room, p_guest: DJ.guest(), p_nick: DJ.nick(), p_video: x.video_id, p_title: x.title, p_channel: x.channel || '', p_thumb: x.thumb || '', p_dur: x.dur || null, p_note: $('pN').value || null, p_force: true })).data; } catch (e) {}
          if (!r || !r.ok) { toast(r && r.error === 'closed' ? L('지금은 신청을 받지 않아요.', 'Requests are closed now.') : r && r.error === 'my_limit' ? L('기다리는 신청은 3곡까지예요.', 'Up to 3 waiting requests.') : L('신청하지 못했어요.', 'Could not request.')); return; }
          qid = r.id;
        }
        if (card) {
          var c = null; try { c = (await AL.sb.rpc('radio_card_add', { p_slug: slug, p_guest: DJ.guest(), p_nick: DJ.nick(), p_kind: card.kind, p_text: card.text || null, p_url: card.url || null, p_public: !!card.pub, p_flags: d.flags || {}, p_queue: qid })).data; } catch (e) {}
          if (!c || !c.ok) { toast(L('엽서를 부치지 못했어요.', 'Could not send the postcard.')); return; }
          toast('📮 ' + L(c.review ? '엽서를 부쳤어요! DJ가 확인하면 엽서 게시판에 걸려요.' : '엽서를 부쳤어요!', c.review ? 'Sent! It will appear on the board after the DJ approves.' : 'Postcard sent!'), 3500);
        } else toast('☎️ ' + L('신청이 들어갔어요!', 'Your request is in!'));
        m.remove(); DJ.refresh(); reload();
      });
    };
    box.querySelectorAll('[data-ps]').forEach(function (b) { b.onclick = function () { send(items[+b.dataset.ps]); }; });
    if (box.querySelector('#pOnly')) box.querySelector('#pOnly').onclick = function () { send(null); };
  }

  /* ───────── 💌 엽서 부치기 ───────── */
  function postcard() {
    var kind = 'text', file = null;
    var m = modal('<h2>💌 ' + L(G.station.call_name + '에 엽서 부치기', 'Send a postcard to ' + G.station.call_name) + '</h2>' +
      '<div class="tabs"><button class="btn g s on" id="kT">✍️ ' + L('글 엽서', 'Write') + '</button><button class="btn g s" id="kI">🖼 ' + L('그림 · 사진 엽서', 'Picture') + '</button></div>' +
      '<div id="pcBody"></div><label class="sw"><input type="checkbox" id="pcPub">' + L('엽서 게시판에 공개해도 좋아요', 'OK to show on the postcard board') + '</label>' +
      '<p class="note">' + L('신청곡과 사연을 적거나 그려 주세요. 전화번호 · 주소 · 얼굴이 보이는 사진은 공개되지 않아요.', 'Write or draw your song and story. Phone numbers, addresses and faces are not shown publicly.') + '</p>' +
      '<div class="row"><button class="btn" id="pcGo">📮 ' + L('방송국에 부치기', 'Send') + '</button><button class="btn g" id="pcX">' + L('닫기', 'Close') + '</button></div><p class="note" id="pcMsg"></p>');
    var body = function () {
      $('kT').classList.toggle('on', kind === 'text'); $('kI').classList.toggle('on', kind === 'image');
      $('pcBody').innerHTML = kind === 'text' ? '<div class="postcard"><div class="stamp">📻</div><textarea id="pcT" maxlength="800" placeholder="' + L('예) 엄마 생신이에요. 아이유 「좋은 날」 신청합니다!', 'e.g. It’s mom’s birthday — please play Good Day by IU!') + '"></textarea></div>'
        : '<label class="btn g" style="cursor:pointer">📁 ' + L('그림 · 사진 고르기', 'Choose a picture') + '<input type="file" id="pcF" accept="image/*" hidden></label><img class="pv" id="pcV" alt="" hidden><input class="in" id="pcT" maxlength="300" placeholder="' + L('한마디 (선택)', 'A note (optional)') + '">';
      if ($('pcF')) $('pcF').onchange = function () { file = this.files[0] || null; if (file) { $('pcV').src = URL.createObjectURL(file); $('pcV').hidden = false; } };
    };
    $('kT').onclick = function () { kind = 'text'; body(); }; $('kI').onclick = function () { kind = 'image'; body(); }; body();
    $('pcX').onclick = function () { m.remove(); };
    $('pcGo').onclick = async function () {
      var btn = this, text = ($('pcT') && $('pcT').value || '').trim(), url = null;
      if (kind === 'text' && !text) return toast(L('엽서에 글을 적어 주세요.', 'Please write something.'));
      if (kind === 'image' && !file) return toast(L('그림을 골라 주세요.', 'Please choose a picture.'));
      btn.disabled = true; $('pcMsg').textContent = L('부치는 중…', 'Sending…');
      try {
        if (kind === 'image') {
          var small = await RADIO.shrink(file, 1600, 0.85);
          var u = await RADIO.upload('card', small, 'jpg', slug);
          if (!u.ok) throw new Error(u.error || 'upload');
          url = u.url;
        }
        $('pcMsg').textContent = L('DJ가 엽서를 읽는 중…', 'The DJ is reading your postcard…');
        var d = await DJ.call({ card: { text: text, image: url || '' }, room: G.station.room, lang: DJ.lang() });
        if (!d || !d.ok) { btn.disabled = false; $('pcMsg').textContent = d && d.error === 'ai_empty' ? L('지금은 엽서를 읽을 수 없어요.', 'Postcards unavailable now.') : L('엽서를 읽지 못했어요. 다시 해 주세요.', 'Could not read it. Please try again.'); return; }
        pickSong(m, d, { kind: kind, text: text, url: url, pub: $('pcPub').checked });
      } catch (e) { btn.disabled = false; $('pcMsg').textContent = e.message === 'slow' ? L('조금 뒤에 다시 부쳐 주세요.', 'Please wait a bit.') : L('부치지 못했어요.', 'Could not send.'); }
    };
  }

  /* 💬 공개 채팅 (닉네임만) · 💌 진행자에게 1:1 (로그인) — 54 */
  var CH = { last: 0, seen: {}, busy: false, open: true, dm: true, pin: null };
  function chatDraw() {
    if (!$('stChat')) return;
    if (!$('chBox')) {
      $('stChat').innerHTML = '<div class="card" id="chCard"><div class="row" style="justify-content:space-between;align-items:center"><h2 style="margin:0">💬 ' + L('실시간 채팅', 'Live chat') + '</h2>' +
        '<button class="pill" id="dmBtn">💌 ' + L('진행자에게 1:1', 'Message the host') + ' <b id="dmN"></b></button></div>' +
        '<div id="chPin"></div><div id="chBox" style="height:260px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding:8px 2px;margin:8px 0;border-top:1px solid var(--line,#e5e7eb);border-bottom:1px solid var(--line,#e5e7eb)"></div>' +
        '<div class="row" id="chIn"><input class="in" id="chT" maxlength="200" placeholder="' + L('채팅 남기기 (모두에게 보여요)', 'Say something (everyone sees it)') + '" style="flex:1;min-width:0"><button class="btn s" id="chGo">' + L('보내기', 'Send') + '</button></div>' +
        '<p class="note" style="margin:6px 0 0">' + L('욕설 · 광고는 진행자가 가리거나 내보낼 수 있고, 신고 3번이면 숨겨져요. 연락처 · 계좌 같은 개인정보는 쓰지 마세요.', 'The host can hide or ban abuse and ads; 3 reports hide a message. Do not post contacts or bank details.') + '</p></div>';
      var send = async function () {
        var t = $('chT').value.trim(); if (!t || !window.DJ) return;
        var nk = DJ.nick(); if (!nk) { DJ.askNick(function () { send(); }); return; }
        var r = null; try { r = (await AL.sb.rpc('radio_chat_send', { p_slug: slug, p_guest: DJ.guest(), p_nick: nk, p_text: t })).data; } catch (e) {}
        if (r && r.ok) { $('chT').value = ''; chatTick(); }
        else toast(r && r.error === 'slow' ? L('조금 천천히 보내 주세요', 'Slow down a little') : r && r.error === 'banned' ? L('이 방송국 채팅을 쓸 수 없어요', 'You cannot chat here') : r && r.error === 'money_link' ? L('계좌 · 송금 안내는 쓸 수 없어요', 'Payment details are not allowed') : r && r.error === 'closed' ? L('지금은 채팅이 닫혀 있어요', 'Chat is closed') : L('보내지 못했어요', 'Could not send'));
      };
      $('chGo').onclick = send; $('chT').onkeydown = function (e) { if (e.key === 'Enter') send(); };
      $('dmBtn').onclick = dmOpen;
      $('chBox').addEventListener('click', async function (e) {
        var b = e.target.closest('[data-rp]'); if (!b || !window.DJ) return;
        var r = null; try { r = (await AL.sb.rpc('radio_chat_report', { p_slug: slug, p_guest: DJ.guest(), p_id: +b.dataset.rp })).data; } catch (er) {}
        toast(r && r.ok ? L('신고했어요', 'Reported') : L('신고하지 못했어요', 'Could not report')); b.remove();
      });
    }
  }
  function chatLine(m) {
    var d = document.createElement('div'); d.dataset.id = m.id;
    d.style.cssText = 'font-size:14px;line-height:1.45;word-break:break-word' + (m.host ? ';background:rgba(124,58,237,.08);border-radius:10px;padding:4px 8px' : '');
    d.innerHTML = '<b style="color:' + (m.host ? 'var(--p,#7c3aed)' : 'hsl(' + (parseInt(m.g, 16) % 360) + ',55%,42%)') + '">' + (m.host ? '🎙 ' : '') + esc(m.nick) + '</b> ' + esc(m.text) +
      (m.host ? '' : ' <button class="lnk" data-rp="' + m.id + '" title="' + L('신고', 'Report') + '" style="font-size:11px;opacity:.5">🚩</button>');
    return d;
  }
  async function chatTick() {
    if (CH.busy || document.hidden) return; CH.busy = true;
    try {
      chatDraw();
      var d = (await AL.sb.rpc('radio_chat_list', { p_slug: slug, p_after: CH.last })).data;
      if (!d || !d.ok) return;
      CH.open = d.open; CH.dm = d.dm_open;
      $('chIn').style.display = d.open ? '' : 'none'; $('dmBtn').style.display = d.dm_open ? '' : 'none';
      if (!d.open && !d.msgs.length && !CH.last) $('chCard').style.display = 'none'; else $('chCard').style.display = '';
      var box = $('chBox'), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
      d.msgs.forEach(function (m) { if (CH.seen[m.id]) return; CH.seen[m.id] = 1; box.appendChild(chatLine(m)); CH.last = Math.max(CH.last, m.id); });
      (d.hidden || []).forEach(function (id) { var x = box.querySelector('[data-id="' + id + '"]'); if (x) x.remove(); });
      if (!box.children.length) box.innerHTML = '<p class="note" id="chEmpty" style="margin:auto">' + L('첫 인사를 남겨 보세요 👋', 'Say hi 👋') + '</p>';
      else if ($('chEmpty') && box.children.length > 1) $('chEmpty').remove();
      if (atEnd || !CH.scrolled) { box.scrollTop = box.scrollHeight; CH.scrolled = true; }
      $('chPin').innerHTML = d.pin ? '<div style="margin-top:8px;padding:10px 12px;border-radius:12px;background:linear-gradient(135deg,var(--p,#7c3aed),#db2777);color:#fff;font-weight:700">📌 ' + esc(d.pin.nick) + ' · ' + esc(d.pin.text) + '</div>' : '';
    } catch (e) {} finally { CH.busy = false; }
  }
  async function dmUnread() {
    try { var ss = await AL.sb.auth.getSession(); if (!ss || !ss.data || !ss.data.session || !$('dmN')) return;
      var n = (await AL.sb.rpc('radio_dm_unread', { p_slug: slug })).data; $('dmN').textContent = n ? '· ' + n : ''; } catch (e) {}
  }
  async function dmOpen() {
    var ss = await AL.sb.auth.getSession(), on = ss && ss.data && ss.data.session;
    if (!on) { var m0 = modal('<h2>💌 ' + L('진행자에게 1:1', 'Message the host') + '</h2><p class="note">' + L('진행자와 둘만 보는 대화예요. 답장을 받으려면 로그인해 주세요.', 'A private conversation with the host. Please sign in to get replies.') + '</p><a class="btn" href="/alias_auth.html?next=' + encodeURIComponent('radio/station.html?s=' + slug) + '">' + L('로그인', 'Sign in') + '</a><button class="btn g s" id="dmX0">' + L('닫기', 'Close') + '</button>'); $('dmX0').onclick = function () { m0.remove(); }; return; }
    var m = modal('<h2>💌 ' + L('진행자에게 1:1', 'Message the host') + '</h2><p class="note">' + L('진행자와 둘만 보는 대화예요. 방송 화면에는 나오지 않아요.', 'Only you and the host can see this. It never appears on air.') + '</p>' +
      '<div id="dmBox" style="height:280px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:6px 0"></div>' +
      '<div class="row"><input class="in" id="dmT" maxlength="500" placeholder="' + L('신청곡 사연 · 하고 싶은 말', 'Your message') + '" style="flex:1;min-width:0"><button class="btn s" id="dmGo">' + L('보내기', 'Send') + '</button></div>' +
      '<button class="btn g s" id="dmX">' + L('닫기', 'Close') + '</button>');
    var tm = null, load = async function () {
      var d = null; try { d = (await AL.sb.rpc('radio_dm_mine', { p_slug: slug })).data; } catch (e) {}
      if (!d || !d.ok || !$('dmBox')) return;
      $('dmBox').innerHTML = d.msgs.length ? d.msgs.map(function (x) {
        return '<div style="align-self:' + (x.host ? 'flex-start' : 'flex-end') + ';max-width:80%;padding:8px 12px;border-radius:14px;background:' + (x.host ? 'var(--card2,#f3f0ff)' : 'var(--p,#7c3aed)') + ';color:' + (x.host ? 'inherit' : '#fff') + '">' +
          (x.host ? '<b>🎙 ' + esc(G.station.call_name) + '</b><br>' : '') + esc(x.text) + (x.host ? ' <button class="lnk" data-dr="' + x.id + '" style="font-size:11px;opacity:.5">🚩</button>' : '') + '</div>'; }).join('')
        : '<p class="note">' + L('진행자에게 먼저 말을 걸어 보세요. 신청곡 사연을 몰래 보내도 좋아요.', 'Start the conversation — send a request or a story.') + '</p>';
      $('dmBox').scrollTop = $('dmBox').scrollHeight;
      $('dmBox').querySelectorAll('[data-dr]').forEach(function (b) { b.onclick = async function () { await AL.sb.rpc('radio_dm_report', { p_slug: slug, p_id: +b.dataset.dr }); toast(L('신고했어요', 'Reported')); b.remove(); }; });
      dmUnread();
    };
    var send = async function () {
      var t = $('dmT').value.trim(); if (!t) return;
      var r = null; try { r = (await AL.sb.rpc('radio_dm_send', { p_slug: slug, p_nick: (window.DJ && DJ.nick()) || '', p_text: t })).data; } catch (e) {}
      if (r && r.ok) { $('dmT').value = ''; load(); }
      else toast(r && r.error === 'blocked' ? L('이 방송국에 보낼 수 없어요', 'You cannot message this station') : r && r.error === 'closed' ? L('지금은 1:1이 닫혀 있어요', '1:1 is closed') : r && r.error === 'slow' ? L('조금 천천히 보내 주세요', 'Slow down a little') : r && r.error === 'money_link' ? L('계좌 · 송금 안내는 쓸 수 없어요', 'Payment details are not allowed') : r && r.error === 'self' ? L('내 방송국이에요 — 스튜디오에서 답장해요', 'This is your station') : L('보내지 못했어요', 'Could not send'));
    };
    $('dmGo').onclick = send; $('dmT').onkeydown = function (e) { if (e.key === 'Enter') send(); };
    $('dmX').onclick = function () { clearInterval(tm); m.remove(); };
    load(); tm = setInterval(load, 5000);
  }

  /* 🔴 생방송 듣기 — 진행자 마이크 · 방송에 내보낸 통화 (노래는 서버가 잠시 멈춤) */
  var LIVE = { me: false, host: null, caller: null, v: 0, busy: false };
  RLIVE.onBlocked = function () { if ($('stLive')) $('stLive').innerHTML = ' <button class="pill" id="lvPlay">🔊 ' + L('생방송 듣기', 'Listen live') + '</button>';
    if ($('lvPlay')) $('lvPlay').onclick = function () { [LIVE.host, LIVE.caller].forEach(function (x) { if (x) try { x.audio.play(); } catch (e) {} }); $('stLive').innerHTML = ' <span class="onair">🔴 LIVE</span>'; }; };
  async function liveTick() {
    if (LIVE.busy || !window.DJ || document.hidden) return; LIVE.busy = true;
    try {
      var d = (await AL.sb.rpc('radio_live_pub', { p_slug: slug, p_guest: DJ.guest() })).data;
      if (!d || !d.ok) return;
      if ($('stLive') && !$('lvPlay')) $('stLive').innerHTML = d.on ? ' <span class="onair">🔴 LIVE' + (d.air ? ' · 📞 ' + esc(d.air_nick || '') : d.mic ? ' · 🎙' : '') + '</span>' : '';
      if (LIVE.me) return;   // 내가 전화 중이면 전화 창이 따로 들음
      var wantH = d.on && (d.mic || d.air), wantC = d.on && d.air;
      if (wantH && !LIVE.host) { try { LIVE.host = await RLIVE.listen('host', { slug: slug }); } catch (e) {} }
      if (!wantH && LIVE.host) { LIVE.host.stop(); LIVE.host = null; }
      if (wantC && !LIVE.caller) { try { LIVE.caller = await RLIVE.listen('caller', { slug: slug }); } catch (e) {} }
      if (!wantC && LIVE.caller) { LIVE.caller.stop(); LIVE.caller = null; }
    } catch (e) {} finally { LIVE.busy = false; }
  }

  var DON = null;   // 💝 자율후원 계좌 — 인터넷 화면에서만 (앱 안에서는 앱 스토어 규칙상 보이지 않음)
  async function loadDonate() { if (!RADIO.shopOk()) { DON = null; return; } try { var d = (await AL.sb.rpc('radio_donate_get', { p_slug: slug })).data; DON = d && d.ok ? d : null; } catch (e) { DON = null; } }
  async function reload() { var g = await load(); if (g && g.ok) { G = g; await loadDonate(); head(); more(); } }

  /* 시작 */
  (async function () {
    G = await load();
    if (!G || !G.ok) { $('app').innerHTML = '<div class="card"><p>' + L('없는 방송국이에요. 주소를 확인해 주세요.', 'Station not found.') + '</p></div>'; return; }
    RADIO.theme(G.station); await loadDonate(); head(); more();
    if (!G.live) { $('app').innerHTML = '<div class="card"><p>' + L('방송국이 잠시 쉬고 있어요.', 'This station is taking a break.') + '</p></div>'; return; }
    window.DJ_EMBED = { code: G.station.room, onBuild: addReqButtons, onState: function (r) { if (G.program && r.program_id !== G.program.id) reload(); } };
    var s = document.createElement('script'); s.src = (location.pathname.indexOf('/fm/') === 0 ? '/dj/' : '../dj/') + 'dj.js?v=20261231d'; document.body.appendChild(s);
    setInterval(function () { if (window.DJ && $('stLst')) $('stLst').textContent = '🎧 ' + DJ.S.listeners; }, 3000);
    setInterval(reload, 60000);
    setInterval(liveTick, 4000); setTimeout(liveTick, 1500);
    setInterval(chatTick, 3000); setTimeout(chatTick, 800); setInterval(dmUnread, 20000); setTimeout(dmUnread, 2000);
  })();
})();
