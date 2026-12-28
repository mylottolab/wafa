/* 🎵 DJ 위브 (2026-12-28) — wafa.kr/dj/  · 서버 wafa/sql/45_dj.sql · 찾기 functions/dj-search
   방 주소: /dj/?r=abc123   · 손님: 기기마다 guest 값 + 닉네임 (로그인 없이)
   함께 듣기: 방의 now_video · started_at 을 모두가 따라감 (실시간: dj_rooms · dj_queue 바뀜 + 들어온 사람 수)
   재생: 유튜브 공식 플레이어를 화면에 보이게만 — 화면을 끄면 멈춤(유튜브 규칙) */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var LS = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var lang = (LS.get('upr_lang') || (LS.get('alias_lang_v1') === 'kr' ? 'ko' : LS.get('alias_lang_v1')) || (navigator.language || 'ko')).slice(0, 2);
  var EN = lang !== 'ko';
  var T = {
    tag: ['말로 신청하면 찾아서 틀어 드려요', 'Just say a song — DJ Weve finds and plays it'],
    heroP: ['가족 · 친구와 링크 하나로 같은 노래를 같은 순간에. 사연도 소개해 드려요.', 'One link, the same song at the same moment with family and friends — with your dedications.'],
    make: ['🎧 내 DJ 방 만들기', '🎧 Create my DJ room'], roomName: ['방 이름 (예: 우리 가족 음악방)', 'Room name (e.g. Family music room)'],
    recent: ['최근 들어간 방', 'Recent rooms'], join: ['방 코드로 들어가기', 'Join with a room code'], go: ['들어가기', 'Join'],
    nickT: ['닉네임을 알려 주세요', 'Your nickname'], nickP: ['방에서 보일 이름 (예: 딸 지은)', 'Name shown in the room'], ok: ['확인', 'OK'],
    share: ['📣 친구 부르기', '📣 Invite'], listeners: ['{n}명 듣는 중', '{n} listening'],
    tapStart: ['▶ 탭해서 함께 듣기 시작', '▶ Tap to start listening'], tapSub: ['휴대폰은 한 번 눌러야 소리가 나요', 'Phones need one tap to play sound'],
    nothing: ['아직 신청곡이 없어요.<br>아래에서 말이나 글로 신청해 보세요 🎙', 'No songs yet.<br>Request one below 🎙'],
    reqBy: ['{n} 신청', 'requested by {n}'], with: [' · 함께 {n}명', ' · +{n}'],
    reqT: ['🎙 신청하기', '🎙 Request a song'], reqP: ['예: 아이유 좋은 날, 엄마 생신 축하해요', 'e.g. Coldplay Yellow, happy birthday mom'],
    reqHint: ['가수와 노래 이름, 사연을 말하거나 적어 주세요. 「비 오는 날 듣기 좋은 노래」도 돼요.', 'Say or type an artist and song, plus a message. Moods work too.'],
    find: ['찾기', 'Find'], rec: ['듣고 있어요… 말씀이 끝나면 다시 눌러 주세요', 'Listening… tap again when done'], finding: ['찾는 중…', 'Searching…'],
    pick: ['이 곡 신청', 'Request this'], others: ['다른 후보 보기', 'Other results'], note: ['사연 (선택)', 'Message (optional)'],
    kind: { mv: ['공식 MV', 'MV'], live: ['라이브', 'Live'], lyrics: ['가사', 'Lyrics'], cover: ['커버', 'Cover'], audio: ['음원', 'Audio'], etc: ['', ''] },
    added: ['신청했어요! 🎶', 'Requested! 🎶'], merged: ['같은 곡을 신청한 분이 있어 「함께 신청」으로 합쳤어요 🤝', 'Someone already requested it — added you as "+1" 🤝'],
    already: ['이미 신청하신 곡이에요', 'You already requested this'], recentE: ['30분 안에 들은 곡이에요. 그래도 신청할까요?', 'Played in the last 30 min. Request anyway?'], yes: ['그래도 신청', 'Request anyway'],
    myLimit: ['한 사람이 기다리는 곡은 3곡까지예요', 'Up to 3 waiting songs per person'], full: ['신청곡 줄이 꽉 찼어요', 'The queue is full'],
    qT: ['🎶 다음 곡들', '🎶 Up next'], hT: ['🕘 들은 곡', '🕘 Played'], pT: ['⭐ 내 플레이리스트', '⭐ My playlists'], qEmpty: ['기다리는 곡이 없어요', 'Nothing waiting'],
    me2: ['👍 나도', '👍 Me too'], remove: ['빼기', 'Remove'], skip: ['⏭ 넘기기', '⏭ Skip'], skipV: ['⏭ 넘기기 {v}/{n}', '⏭ Skip {v}/{n}'],
    pause: ['⏸ 멈춤', '⏸ Pause'], resume: ['▶ 계속', '▶ Resume'], save: ['⭐ 저장', '⭐ Save'], solo: ['🎧 나만 따로 듣기', '🎧 Listen on my own'], together: ['🤝 함께 듣기로', '🤝 Back to together'],
    djVoice: ['🎙 AI DJ 목소리 듣기 (이 폰)', '🎙 Hear the AI DJ voice (this phone)'],
    setT: ['⚙️ 방장 설정', '⚙️ Host settings'], vPre: ['곡 앞에 DJ 소개 멘트 (신청자 · 사연)', 'DJ intro before each song (requester · message)'],
    vPost: ['곡 뒤에 마무리 멘트', 'DJ wrap-up after each song'], vNote: ['AI 목소리예요. 듣는 분은 각자 끌 수 있어요.', 'AI voice. Each listener can turn it off.'],
    rename: ['방 이름 바꾸기', 'Rename room'], aiVoice: ['🎙 AI DJ', '🎙 AI DJ'],
    loginPl: ['로그인하면 마음에 드는 곡을 플레이리스트로 모아 둘 수 있어요.', 'Sign in to save songs to playlists.'], login: ['로그인', 'Sign in'],
    newPl: ['새 플레이리스트', 'New playlist'], plName: ['플레이리스트 이름', 'Playlist name'], saveHist: ['이 방에서 들은 곡 모두 저장', 'Save everything played here'],
    toRoom: ['방에 모두 신청', 'Request all in room'], saved: ['저장했어요 ⭐', 'Saved ⭐'], pickPl: ['어디에 저장할까요?', 'Save to which playlist?'],
    copied: ['링크를 복사했어요. 단톡방에 붙여 넣어 주세요', 'Link copied — paste it in your chat'],
    shareTxt: ['🎵 DJ 위브 「{r}」 방에서 같이 들어요! 노래 신청도 돼요 →', '🎵 Listen together in "{r}" on DJ Weve — request songs too →'],
    e_not_ready: ['노래 찾기를 준비 중이에요. 잠시 뒤 다시 해 주세요.', 'Song search is being set up. Please try later.'], e_day_limit: ['오늘 찾기를 너무 많이 했어요. 내일 다시 해 주세요.', 'Too many searches today.'],
    e_quota: ['오늘 찾기가 많이 몰렸어요. 잠시 뒤 다시 해 주세요.', 'Search is busy today. Try again later.'], e_fail: ['잠시 뒤 다시 해 주세요.', 'Please try again.'],
    e_stt: ['잘 못 알아들었어요. 다시 말하거나 적어 주세요.', 'Could not catch that. Please try again.'], e_no_room: ['없는 방이에요. 링크를 확인해 주세요.', 'Room not found.'],
    noFound: ['찾은 곡이 없어요. 가수나 제목을 바꿔 보세요.', 'No results. Try other words.'], micNo: ['마이크를 쓸 수 없어요. 글로 적어 주세요.', 'Microphone unavailable — please type.'],
    rules: ['유튜브 영상을 화면에 띄워 재생해요(광고 포함). 화면을 끄면 멈춰요.', 'Plays YouTube videos on screen (ads included). Stops when the screen is off.'],
    owner: ['방장', 'Host'], heard: ['들은 말: ', 'Heard: '], back: ['‹ 처음으로', '‹ Home']
  };
  function t(k, v) { var x = T[k]; var s = Array.isArray(x) ? x[EN ? 1 : 0] : k; if (v) for (var n in v) s = s.split('{' + n + '}').join(v[n]); return s; }
  function kindL(k) { var x = T.kind[k] || T.kind.etc; return x[EN ? 1 : 0]; }
  function toast(m, ms) { var d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.appendChild(d); setTimeout(function () { d.remove(); }, ms || 2600); }

  var guest = LS.get('dj_guest');
  if (!guest || !/^[A-Za-z0-9_-]{12,64}$/.test(guest)) { guest = 'g' + Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function (b) { return (b % 36).toString(36); }).join(''); LS.set('dj_guest', guest); }
  var nick = LS.get('dj_nick') || '';
  var code = (new URLSearchParams(location.search).get('r') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
  var sb = window.AL && AL.sb;
  var S = { room: null, queue: [], hist: [], listeners: 1, solo: false, voiceOn: LS.get('dj_voice') !== '0', started: false, player: null, ytReady: false, loaded: null, introFor: null, tab: 'q' };

  function rememberRoom(r) {
    var L = []; try { L = JSON.parse(LS.get('dj_rooms') || '[]'); } catch (e) {}
    L = L.filter(function (x) { return x.c !== r.code; }); L.unshift({ c: r.code, n: r.name }); LS.set('dj_rooms', JSON.stringify(L.slice(0, 8)));
  }
  function askNick(cb) {
    if (nick) return cb(nick);
    var m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<div class="card"><h2>' + esc(t('nickT')) + '</h2><input class="in" id="nkIn" maxlength="20" placeholder="' + esc(t('nickP')) + '"><button class="btn" id="nkGo">' + esc(t('ok')) + '</button></div>';
    document.body.appendChild(m); $('nkIn').focus();
    var done = function () { var v = $('nkIn').value.trim(); if (!v) return; nick = v.slice(0, 20); LS.set('dj_nick', nick); m.remove(); cb(nick); };
    $('nkGo').onclick = done; $('nkIn').onkeydown = function (e) { if (e.key === 'Enter') done(); };
  }

  /* ───────── 처음 화면 ───────── */
  function home() {
    var L = []; try { L = JSON.parse(LS.get('dj_rooms') || '[]'); } catch (e) {}
    $('app').innerHTML =
      '<div class="top"><div class="logo">🎵 DJ <span>위브</span></div><div class="sp"></div></div>' +
      '<div class="card hero"><h1>' + esc(t('tag')) + '</h1><p>' + esc(t('heroP')) + '</p></div>' +
      '<div class="card"><input class="in" id="rmName" maxlength="40" placeholder="' + esc(t('roomName')) + '"><button class="btn" id="mk">' + esc(t('make')) + '</button></div>' +
      (L.length ? '<div class="card"><h2>' + esc(t('recent')) + '</h2>' + L.map(function (x) { return '<a class="btn g s" style="justify-content:flex-start;text-decoration:none" href="?r=' + esc(x.c) + '">🎧 ' + esc(x.n) + '</a>'; }).join('') + '</div>' : '') +
      '<div class="card"><h2>' + esc(t('join')) + '</h2><div class="row"><input class="in" id="jc" maxlength="8" style="flex:1" placeholder="abc123"><button class="btn s" id="jg">' + esc(t('go')) + '</button></div></div>' +
      '<p class="note">' + esc(t('rules')) + '</p>';
    $('mk').onclick = function () {
      askNick(async function () {
        $('mk').disabled = true;
        var r; try { r = await sb.rpc('dj_room_create', { p_name: $('rmName').value, p_guest: guest, p_nick: nick, p_src: new URLSearchParams(location.search).get('src') || 'dj' }); } catch (e) { r = { error: e }; }
        var x = r && r.data; if (!x || !x.ok) { $('mk').disabled = false; return toast(t('e_fail')); }
        location.href = '?r=' + x.code;
      });
    };
    $('jg').onclick = function () { var c = $('jc').value.trim().toLowerCase(); if (c) location.href = '?r=' + encodeURIComponent(c); };
  }

  /* ───────── 방 ───────── */
  async function loadRoom() {
    var a = await sb.from('dj_rooms').select('*').eq('code', code).maybeSingle();
    if (!a.data) { $('app').innerHTML = '<div class="card"><p>' + esc(t('e_no_room')) + '</p><a class="btn g" href="./">' + esc(t('back')) + '</a></div>'; return false; }
    S.room = a.data; rememberRoom(S.room);
    await loadQueue(); return true;
  }
  async function loadQueue() {
    var q = await sb.from('dj_queue').select('*').eq('room', code).in('status', ['wait', 'playing']).order('created_at');
    S.queue = q.data || [];
  }
  // 내가 바꾼 뒤에는 실시간을 기다리지 않고 바로 다시 그림
  async function refresh() {
    var a = await sb.from('dj_rooms').select('*').eq('code', code).maybeSingle();
    var prev = S.room && S.room.now_id;
    if (a.data) S.room = a.data;
    await loadQueue(); drawNow(); if (S.tab === 'q') drawTab();
    if (S.room.now_id !== prev) { intro(); }
    sync(true);
  }
  function isOwner() { return S.room && S.room.owner_guest === guest; }
  function roomView() {
    var r = S.room;
    $('app').innerHTML =
      '<div class="top"><a class="pill" href="./" style="text-decoration:none">‹</a><div style="min-width:0"><div class="logo" style="font-size:17px">🎵 ' + esc(r.name) + '</div><div class="note" id="lst"></div></div><div class="sp"></div>' +
        '<button class="pill" id="shr">' + esc(t('share')) + '</button></div>' +
      '<div class="player"><div id="yt"></div><div class="empty" id="emp" hidden></div><button class="tap" id="tap"><span>' + esc(t('tapStart')) + '</span><span style="font-size:13px;font-weight:600;opacity:.85">' + esc(t('tapSub')) + '</span></button></div>' +
      '<div class="saying" id="say" hidden></div>' +
      '<div class="card now" id="now"></div>' +
      '<div class="card"><h2>' + esc(t('reqT')) + '</h2><div class="row" style="flex-wrap:nowrap"><button class="mic" id="mic" aria-label="mic">🎙</button>' +
        '<div style="flex:1;display:flex;flex-direction:column;gap:6px"><input class="in" id="rq" maxlength="200" placeholder="' + esc(t('reqP')) + '"><button class="btn s" id="fd">' + esc(t('find')) + '</button></div></div>' +
        '<p class="note" id="rqMsg">' + esc(t('reqHint')) + '</p><div id="res" style="display:flex;flex-direction:column;gap:8px"></div></div>' +
      '<div class="tabs"><button class="btn g s" data-tab="q">' + esc(t('qT')) + '</button><button class="btn g s" data-tab="h">' + esc(t('hT')) + '</button><button class="btn g s" data-tab="p">' + esc(t('pT')) + '</button></div>' +
      '<div class="card" id="tabBody"></div>' +
      '<label class="sw"><input type="checkbox" id="vOn"' + (S.voiceOn ? ' checked' : '') + '>' + esc(t('djVoice')) + '</label>' +
      (isOwner() ? '<div class="card"><h2>' + esc(t('setT')) + '</h2><label class="sw"><input type="checkbox" id="vPre"' + (r.voice ? ' checked' : '') + '>' + esc(t('vPre')) + '</label>' +
        '<label class="sw"><input type="checkbox" id="vPost"' + (r.voice_post ? ' checked' : '') + '>' + esc(t('vPost')) + '</label><p class="note">' + esc(t('vNote')) + '</p>' +
        '<div class="row"><input class="in" id="rnIn" maxlength="40" style="flex:1" value="' + esc(r.name) + '"><button class="btn g s" id="rnGo">' + esc(t('rename')) + '</button></div></div>' : '') +
      '<p class="note">' + esc(t('rules')) + '</p>';
    $('shr').onclick = share;
    $('tap').onclick = function () { S.started = true; $('tap').hidden = true; sync(true); };
    $('fd').onclick = function () { find({ say: $('rq').value }); };
    $('rq').onkeydown = function (e) { if (e.key === 'Enter') find({ say: $('rq').value }); };
    $('mic').onclick = mic;
    $('vOn').onchange = function () { S.voiceOn = this.checked; LS.set('dj_voice', this.checked ? '1' : '0'); if (!this.checked && S.audio) { S.audio.pause(); hideSay(); } };
    document.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { S.tab = b.dataset.tab; drawTab(); }; });
    if (isOwner()) {
      var sv = async function () { try { var x = await sb.rpc('dj_set_voice', { p_code: code, p_guest: guest, p_pre: $('vPre').checked, p_post: $('vPost').checked }); } catch (e) {} };
      $('vPre').onchange = sv; $('vPost').onchange = sv;
      $('rnGo').onclick = async function () { try { await sb.rpc('dj_rename', { p_code: code, p_guest: guest, p_name: $('rnIn').value }); } catch (e) {} };
    }
    drawNow(); drawTab(); listen();
  }
  function drawNow() {
    var r = S.room, el = $('now'); if (!el) return;
    if (!r.now_video) { el.innerHTML = '<span class="note">' + t('nothing') + '</span>'; $('emp').innerHTML = t('nothing'); $('emp').hidden = false; return; }
    $('emp').hidden = true;
    var votes = r.skip_for === r.now_id ? (r.skip_votes || []).length : 0, need = Math.max(2, Math.ceil(S.listeners / 2));
    el.innerHTML = '<b>🎶 ' + esc(r.now_title) + '</b><span class="by">' + esc(t('reqBy', { n: r.now_by || '' })) + '</span>' +
      (r.now_note ? '<span class="saying">💌 ' + esc(r.now_note) + '</span>' : '') +
      '<div class="row">' + (isOwner() ? '<button class="btn g s" id="pz">' + esc(r.paused_pos != null ? t('resume') : t('pause')) + '</button>' : '') +
        '<button class="btn g s" id="sk">' + esc(isOwner() ? t('skip') : t('skipV', { v: votes, n: need })) + '</button>' +
        '<button class="btn g s" id="sv">' + esc(t('save')) + '</button>' +
        '<button class="btn g s" id="so">' + esc(S.solo ? t('together') : t('solo')) + '</button></div>';
    $('sk').onclick = async function () { this.disabled = true; try { await sb.rpc('dj_skip', { p_code: code, p_guest: guest, p_listeners: S.listeners }); } catch (e) {} refresh(); };
    if ($('pz')) $('pz').onclick = async function () { try { await sb.rpc('dj_pause', { p_code: code, p_guest: guest, p_pause: S.room.paused_pos == null }); } catch (e) {} refresh(); };
    $('sv').onclick = function () { saveSongs([{ video_id: r.now_video, title: r.now_title }]); };
    $('so').onclick = function () { S.solo = !S.solo; drawNow(); if (!S.solo) sync(true); };
  }
  function songRow(x, acts) {
    return '<div class="song"><img loading="lazy" alt="" src="' + esc(x.thumb || ('https://i.ytimg.com/vi/' + x.video_id + '/mqdefault.jpg')) + '"><div class="t"><b>' + esc(x.title) + '</b><span>' +
      (x.kind && kindL(x.kind) ? '<i class="tag">' + esc(kindL(x.kind)) + '</i>' : '') + esc(x.channel || '') + (x.nick ? ' · ' + esc(t('reqBy', { n: x.nick })) : '') +
      ((x.also || []).length ? esc(t('with', { n: x.also.length })) : '') + (x.dur ? ' · ' + Math.floor(x.dur / 60) + ':' + String(x.dur % 60).padStart(2, '0') : '') +
      '</span>' + (x.note ? '<span style="display:block;color:var(--pd);font-size:13px">💌 ' + esc(x.note) + '</span>' : '') + '</div><div class="acts">' + (acts || '') + '</div></div>';
  }
  async function drawTab() {
    document.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === S.tab); });
    var el = $('tabBody'); if (!el) return;
    if (S.tab === 'q') {
      var W = S.queue.filter(function (x) { return x.status === 'wait'; });
      el.innerHTML = W.length ? W.map(function (x) {
        var mine = x.guest === guest || (x.also || []).indexOf(guest) >= 0;
        return songRow(x, (mine ? '' : '<button class="btn g s" data-me="' + x.id + '">' + esc(t('me2')) + '</button>') +
          (x.guest === guest || isOwner() ? '<button class="btn g s" data-rm="' + x.id + '">' + esc(t('remove')) + '</button>' : ''));
      }).join('') : '<p class="note">' + esc(t('qEmpty')) + '</p>';
      el.querySelectorAll('[data-me]').forEach(function (b) { b.onclick = function () { var x = S.queue.find(function (q) { return q.id === +b.dataset.me; }); if (x) add(x, ''); }; });
      el.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = async function () { b.disabled = true; try { await sb.rpc('dj_remove', { p_id: +b.dataset.rm, p_guest: guest }); } catch (e) {} refresh(); }; });
    } else if (S.tab === 'h') {
      var h = null; try { h = await sb.rpc('dj_room_history', { p_code: code }); } catch (e) {}
      S.hist = (h && h.data) || [];
      el.innerHTML = (S.hist.length ? '<button class="btn g s" id="svAll">' + esc(t('saveHist')) + '</button>' : '') +
        (S.hist.map(function (x, i) { return songRow(x, '<button class="btn g s" data-ag="' + i + '">🎙</button><button class="btn g s" data-sv="' + i + '">⭐</button>'); }).join('') || '<p class="note">—</p>');
      el.querySelectorAll('[data-ag]').forEach(function (b) { b.onclick = function () { add(S.hist[+b.dataset.ag], '', true); }; });
      el.querySelectorAll('[data-sv]').forEach(function (b) { b.onclick = function () { saveSongs([S.hist[+b.dataset.sv]]); }; });
      if ($('svAll')) $('svAll').onclick = function () { saveSongs(S.hist, S.room.name); };
    } else {
      var ss = await sb.auth.getSession(); var logged = ss && ss.data && ss.data.session;
      if (!logged) { el.innerHTML = '<p class="note">' + esc(t('loginPl')) + '</p><a class="btn g s" href="../alias_auth.html?next=' + encodeURIComponent('dj/?r=' + code) + '">' + esc(t('login')) + '</a>'; return; }
      var p = null; try { p = await sb.rpc('dj_pl_mine'); } catch (e) {}
      var P = (p && p.data) || [];
      el.innerHTML = P.map(function (x) { return '<div class="song"><img alt="" src="' + esc(x.thumb || '') + '"><div class="t"><b>' + esc(x.name) + '</b><span>' + x.n + '곡</span></div><div class="acts"><button class="btn s" data-pr="' + x.id + '">' + esc(t('toRoom')) + '</button></div></div>'; }).join('') ||
        '<p class="note">—</p>';
      el.querySelectorAll('[data-pr]').forEach(function (b) { b.onclick = async function () { b.disabled = true; var r; try { r = await sb.rpc('dj_pl_to_room', { p_pl: +b.dataset.pr, p_code: code, p_guest: guest, p_nick: nick || '손님' }); } catch (e) {} toast(r && r.data && r.data.ok ? '🎶 +' + r.data.n : t('e_fail')); }; });
    }
  }
  async function saveSongs(items, defName) {
    var ss = await sb.auth.getSession();
    if (!(ss && ss.data && ss.data.session)) { toast(t('loginPl'), 3500); return; }
    var p = null; try { p = await sb.rpc('dj_pl_mine'); } catch (e) {}
    var P = (p && p.data) || [];
    var m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<div class="card"><h2>' + esc(t('pickPl')) + '</h2>' + P.map(function (x) { return '<button class="btn g s" data-pl="' + x.id + '" style="justify-content:flex-start">⭐ ' + esc(x.name) + ' (' + x.n + ')</button>'; }).join('') +
      '<div class="row"><input class="in" id="plN" style="flex:1" maxlength="40" placeholder="' + esc(t('plName')) + '" value="' + esc(defName || '') + '"><button class="btn s" id="plNew">' + esc(t('newPl')) + '</button></div>' +
      '<button class="btn g s" id="plX">✕</button></div>';
    document.body.appendChild(m);
    var go = async function (pl, name) {
      var r; try { r = await sb.rpc('dj_pl_add', { p_pl: pl, p_name: name, p_items: items.map(function (x) { return { video_id: x.video_id, title: x.title, channel: x.channel || '', thumb: x.thumb || '', dur: x.dur || null }; }) }); } catch (e) {}
      m.remove(); toast(r && r.data && r.data.ok ? t('saved') : t('e_fail'));
    };
    m.querySelectorAll('[data-pl]').forEach(function (b) { b.onclick = function () { go(+b.dataset.pl, null); }; });
    $('plNew').onclick = function () { go(null, $('plN').value); }; $('plX').onclick = function () { m.remove(); };
  }

  /* ───────── 찾기 · 신청 ───────── */
  var FN = (window.AL && AL.SUPABASE_URL ? AL.SUPABASE_URL : '') + '/functions/v1/dj-search';
  async function call(body) {
    try {
      var r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: AL.SUPABASE_ANON, Authorization: 'Bearer ' + AL.SUPABASE_ANON }, body: JSON.stringify(body) });
      return await r.json();
    } catch (e) { return { ok: false, error: 'fail' }; }
  }
  async function find(body) {
    if (!body.audio && !(body.say || '').trim()) return;
    var msg = $('rqMsg'), res = $('res'); msg.textContent = t('finding'); res.innerHTML = '';
    body.lang = lang;
    var d = await call(body);
    if (!d || !d.ok) { msg.textContent = t('e_' + ((d && d.error) || 'fail')); return; }
    msg.textContent = d.heard && body.audio ? t('heard') + d.heard : '';
    var items = d.items || [];
    if (!items.length) { msg.textContent = t('noFound'); return; }
    var note = d.note || '';
    var first = d.best >= 0 ? [items[d.best]] : items.slice(0, 5);
    var rest = d.best >= 0 ? items.filter(function (x, i) { return i !== d.best; }) : [];
    res.innerHTML = '<label class="note">' + esc(t('note')) + '<input class="in" id="nt" maxlength="200" value="' + esc(note) + '"></label>' +
      first.map(function (x, i) { return songRow(x, '<button class="btn s" data-pk="f' + i + '">' + esc(t('pick')) + '</button>'); }).join('') +
      (rest.length ? '<details><summary class="note" style="cursor:pointer;font-weight:800">' + esc(t('others')) + '</summary><div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">' +
        rest.map(function (x, i) { return songRow(x, '<button class="btn g s" data-pk="r' + i + '">' + esc(t('pick')) + '</button>'); }).join('') + '</div></details>' : '');
    res.querySelectorAll('[data-pk]').forEach(function (b) { b.onclick = function () { var k = b.dataset.pk; var x = k[0] === 'f' ? first[+k.slice(1)] : rest[+k.slice(1)]; add(x, $('nt').value); }; });
  }
  function add(x, note, force) {
    askNick(async function () {
      var r; try { r = await sb.rpc('dj_add', { p_code: code, p_guest: guest, p_nick: nick, p_video: x.video_id, p_title: x.title, p_channel: x.channel || '', p_thumb: x.thumb || '', p_dur: x.dur || null, p_note: note || null, p_force: !!force }); } catch (e) { r = { error: e }; }
      var d = r && r.data;
      if (!d || !d.ok) {
        var e = d && d.error;
        if (e === 'recent') { if (confirmBox(t('recentE'))) return add(x, note, true); return; }
        return toast(e === 'my_limit' ? t('myLimit') : e === 'full' ? t('full') : e === 'no_room' ? t('e_no_room') : t('e_fail'));
      }
      toast(d.already ? t('already') : d.merged ? t('merged') : t('added')); refresh();
      if ($('res')) $('res').innerHTML = ''; if ($('rq')) $('rq').value = '';
    });
  }
  function confirmBox(m) { return window.confirm ? window.confirm(m) : true; }

  /* 🎙 말로 신청 — 15초까지 */
  var rec = null;
  async function mic() {
    var b = $('mic');
    if (rec) { rec.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast(t('micNo')); return; }
    try {
      var st = await navigator.mediaDevices.getUserMedia({ audio: true });
      var chunks = [], mt = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : (MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '');
      rec = new MediaRecorder(st, mt ? { mimeType: mt } : undefined);
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      rec.onstop = async function () {
        st.getTracks().forEach(function (x) { x.stop(); }); b.classList.remove('rec'); rec = null;
        var blob = new Blob(chunks, { type: mt || 'audio/webm' }); if (blob.size < 2000) return;
        var buf = new Uint8Array(await blob.arrayBuffer()), s = ''; for (var i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        find({ audio: btoa(s) });
      };
      rec.start(); b.classList.add('rec'); $('rqMsg').textContent = t('rec');
      setTimeout(function () { if (rec) rec.stop(); }, 15000);
    } catch (e) { toast(t('micNo')); rec = null; }
  }

  /* ───────── 함께 듣기 (유튜브 플레이어) ───────── */
  function loadYT() {
    if (window.YT && YT.Player) return onYT();
    window.onYouTubeIframeAPIReady = onYT;
    var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  }
  function onYT() {
    S.player = new YT.Player('yt', { width: '100%', height: '100%', playerVars: { playsinline: 1, rel: 0, modestbranding: 1, autoplay: 0 },
      events: { onReady: function () { S.ytReady = true; sync(true); }, onStateChange: onState, onError: onErr } });
  }
  function pos() { var r = S.room; if (!r || !r.started_at) return 0; if (r.paused_pos != null) return r.paused_pos; return (Date.now() - new Date(r.started_at).getTime()) / 1000; }
  function sync(force) {
    var r = S.room; if (!S.ytReady || !r) return;
    if (!r.now_video) { try { S.player.stopVideo(); } catch (e) {} S.loaded = null; return; }
    if (S.solo && !force) return;
    var p = pos();
    if (S.loaded !== r.now_video) {
      S.loaded = r.now_video;
      if (p < 0) { S.player.cueVideoById({ videoId: r.now_video, startSeconds: 0 }); clearTimeout(S.wait); S.wait = setTimeout(function () { sync(true); }, -p * 1000); return; }
      if (S.started) S.player.loadVideoById({ videoId: r.now_video, startSeconds: Math.max(0, p) }); else S.player.cueVideoById({ videoId: r.now_video, startSeconds: Math.max(0, p) });
      return;
    }
    if (!S.started) return;
    if (r.paused_pos != null) { S.player.pauseVideo(); return; }
    if (p < 0) { S.player.pauseVideo(); clearTimeout(S.wait); S.wait = setTimeout(function () { sync(true); }, -p * 1000); return; }
    var cur = 0; try { cur = S.player.getCurrentTime() || 0; } catch (e) {}
    if (force || Math.abs(cur - p) > 3) S.player.seekTo(p, true);
    if (S.player.getPlayerState && S.player.getPlayerState() !== 1) S.player.playVideo();
  }
  function onState(e) {
    if (e.data === 0 && S.room && S.room.now_id && !S.solo) {   // 끝남 → 다음 곡 (여럿이 보내도 한 번만 넘어감)
      var id = S.room.now_id; setTimeout(function () { sb.rpc('dj_next', { p_code: code, p_expect: id }).then(function () {}, function () {}); }, 800);
    }
  }
  function onErr() { if (S.room && S.room.now_id) { var id = S.room.now_id; sb.rpc('dj_next', { p_code: code, p_expect: id }).then(function () {}, function () {}); } }
  // 영상 길이를 넘겼는데도 그대로면(모두 화면을 끈 경우 등) 다음으로
  setInterval(function () {
    var r = S.room; if (!r || !r.now_id || r.paused_pos != null) return;
    var q = S.queue.find(function (x) { return x.id === r.now_id; });
    if (q && q.dur && pos() > q.dur + 8) sb.rpc('dj_next', { p_code: code, p_expect: r.now_id }).then(function () {}, function () {});
    if (!S.solo) sync(false);
  }, 5000);

  /* 🎙 AI DJ 멘트 — 곡이 바뀔 때 (방장이 켠 경우 · 이 폰에서 끄지 않았으면) */
  function hideSay() { if ($('say')) $('say').hidden = true; }
  async function intro() {
    var r = S.room; if (!r || !r.now_id || S.introFor === r.now_id) return;
    S.introFor = r.now_id;
    if (!(r.voice || (r.voice_post && r.prev_id)) || pos() > 1) return;
    var d = await call({ intro: r.now_id }); if (!d || !d.ok) return;
    if ($('say')) { $('say').innerHTML = esc(t('aiVoice')) + ' · ' + esc(d.text); $('say').hidden = false; }
    if (S.voiceOn && S.started && d.audio) {
      try { if (S.audio) S.audio.pause(); S.audio = new Audio('data:audio/mpeg;base64,' + d.audio); S.audio.onended = hideSay; await S.audio.play(); } catch (e) {}
    }
    setTimeout(hideSay, 20000);
  }

  /* 실시간 */
  function listen() {
    var ch = sb.channel('dj:' + code, { config: { presence: { key: guest } } });
    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'dj_rooms', filter: 'code=eq.' + code }, function (p) {
      var prev = S.room && S.room.now_id; S.room = p.new || S.room;
      drawNow(); if (S.room.now_id !== prev) { intro(); } sync(true);
    });
    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'dj_queue', filter: 'room=eq.' + code }, function () {
      clearTimeout(S.qt); S.qt = setTimeout(async function () { await loadQueue(); if (S.tab === 'q') drawTab(); }, 300);
    });
    ch.on('presence', { event: 'sync' }, function () {
      var st = ch.presenceState(); S.listeners = Math.max(1, Object.keys(st).length);
      if ($('lst')) $('lst').textContent = t('listeners', { n: S.listeners }) + (isOwner() ? ' · ' + t('owner') : ''); drawNow();
    });
    ch.subscribe(function (s) { if (s === 'SUBSCRIBED') ch.track({ n: nick || '', at: Date.now() }); });
    // 실시간이 끊겨도 15초마다 맞춤
    setInterval(async function () {
      var a = await sb.from('dj_rooms').select('*').eq('code', code).maybeSingle();
      if (a.data) { var prev = S.room.now_id; S.room = a.data; if (a.data.now_id !== prev) { drawNow(); intro(); sync(true); } }
    }, 15000);
  }
  async function share() {
    var url = location.origin + location.pathname + '?r=' + code, txt = t('shareTxt', { r: S.room.name });
    if (navigator.share) { try { await navigator.share({ title: 'DJ 위브', text: txt, url: url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(txt + ' ' + url); toast(t('copied')); } catch (e) { window.prompt && window.prompt('', txt + ' ' + url); }
  }

  /* 시작 */
  (async function () {
    if (!sb) { $('app').textContent = 'alias_common.js'; return; }
    if (!code) return home();
    if (!(await loadRoom())) return;
    roomView(); loadYT(); intro();
    if (!nick) askNick(function () {});
  })();
})();
