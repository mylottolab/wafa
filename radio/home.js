/* 📻 보이는 개인 라디오 — 처음 화면 (2026-12-29)  wafa.kr/radio/
   진행자: 내 방송국 · 새 방송국 만들기(호출 명칭 · 주소 이름 · 주파수 느낌 번호) · 이용권
   청취자: 방송국 둘러보기 (목록에 올린 곳) */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var LS = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var lang = (LS.get('upr_lang') || (LS.get('alias_lang_v1') === 'kr' ? 'ko' : '') || (navigator.language || 'ko')).slice(0, 2), EN = lang !== 'ko';
  var LF = LS.get('upr_lang') || (EN ? 'en' : 'ko');
  var L = function (k, e) { return EN ? e : k; };
  function toast(m) { var d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3000); }
  if (window.AL) AL.registerPush = async function () { return false; };
  var guest = LS.get('dj_guest');
  if (!guest || !/^[A-Za-z0-9_-]{12,64}$/.test(guest)) { guest = 'g' + Array.from(crypto.getRandomValues(new Uint8Array(16))).map(function (b) { return (b % 36).toString(36); }).join(''); LS.set('dj_guest', guest); }
  var ERR = { login: L('로그인해 주세요', 'Please sign in'), need_plan: L('라디오 이용권이 필요해요', 'You need a radio pass'), need_open: L('방송국 개설이 필요해요', 'You need the opening pass'),
              slug_form: L('주소 이름은 영문 소문자 · 숫자 · - 로 3~20자예요', 'Address: 3–20 lowercase letters, digits or -'), slug_taken: L('이미 있는 주소 이름이에요', 'That address is taken'),
              call_name: L('실제 방송사 이름은 쓸 수 없어요', 'Real broadcaster names are not allowed') };

  // 🎧 / 🎙 첫 화면 두 갈래 (2026-12-31): 시청자 이용화면 · 방송국 이용화면 — 고른 것은 기억 · 위쪽 버튼으로 바꾸기
  var P = new URLSearchParams(location.search);
  function role() { var r = P.get('as') || LS.get('radio_role'); return r === 'host' || r === 'listen' ? r : ''; }
  function setRole(r) { LS.set('radio_role', r); if (P.get('as')) { history.replaceState(null, '', location.pathname); P = new URLSearchParams(''); } draw(); }
  var RL = L('🎧 시청자 이용화면', '🎧 Listener'), RH = L('🎙 방송국 이용화면', '🎙 Station host');
  function top(r) { return '<div class="top"><div class="logo">📻 ' + L('보이는 개인 라디오', 'Visible Personal Radio') + '</div><div class="sp"></div>' +
    (r ? '<button class="btn g s" style="font-size:12px;white-space:nowrap" id="roleSw">' + (r === 'host' ? RH : RL) + ' ⇄</button>' : '') + '</div>'; }
  function wireSw(r) { if ($('roleSw')) $('roleSw').onclick = function () { setRole(r === 'host' ? 'listen' : 'host'); }; }
  async function draw() {
    var R = role();
    if (!R) {
      $('app').innerHTML = top('') + '<div class="card hero"><h1>' + L('누구나 여는 작은 라디오 방송국', 'Small stations anyone can open') + '</h1><p>' +
        L('듣다가 신청곡 · 전화 · 엽서 · 채팅으로 참여하고, 원하면 내 방송국도 직접 열 수 있어요.', 'Listen and join in by request, phone, postcard or chat — or open your own station.') + '</p></div>' +
        '<h2 style="margin:6px 4px 0">' + L('어떻게 쓰실 건가요?', 'How will you use it?') + '</h2>' +
        '<button class="card" data-role="listen" style="text-align:left;font:inherit;color:inherit;cursor:pointer;padding:22px 18px"><b style="font-size:22px">' + RL + '</b><span class="note">' +
          L('방송국을 골라 듣고 신청곡 · 전화 · 엽서 · 채팅으로 참여해요. 로그인 없이 바로 시작해요.', 'Pick a station to listen and join in. No sign-in needed.') + '</span></button>' +
        '<button class="card" data-role="host" style="text-align:left;font:inherit;color:inherit;cursor:pointer;padding:22px 18px"><b style="font-size:22px">' + RH + '</b><span class="note">' +
          L('내 방송국을 열고 운영해요. 큐시트 · 생방송 · 사연 · 채팅을 관리해요. 로그인과 이용권이 필요해요.', 'Open and run your own station: cue sheets, live, mail and chat. Sign-in and a pass are required.') + '</span></button>' +
        '<p class="note">' + L('고른 화면은 기억해 둬요. 위쪽 버튼으로 언제든 바꿀 수 있어요.', 'We remember your choice. Switch anytime at the top.') + '</p>';
      document.querySelectorAll('[data-role]').forEach(function (b) { b.onclick = function () { setRole(b.dataset.role); }; });
      return;
    }
    var ss = await AL.sb.auth.getSession(), on = ss && ss.data && ss.data.session;
    var me = null, mine = [];
    if (on) { try { me = (await AL.sb.rpc('dj_me')).data; mine = (await AL.sb.rpc('radio_mine')).data || []; } catch (e) {} }
    var list = []; if (R === 'listen') try { list = (await AL.sb.rpc('radio_list')).data || []; } catch (e) {}
    var h = top(R) + '<div class="card hero"><h1>' + L('개인 방송국을 골라 들어요', 'Tune in to personal stations') + '</h1><p>' +
      L('방송국을 골라 들어가 듣다가 신청곡 · 전화 · 엽서 · 채팅으로 참여해요.', 'Pick a station, listen, and join in by request, phone, postcard or chat.') + '</p></div>';
    if (R === 'host') h = top(R) + '<div class="card hero"><h1>' + L('내 방송국을 열고 운영해요', 'Open and run your station') + '</h1><p>' +
        L('스튜디오에서 큐시트 예약 · 생방송 · 사연 · 채팅을 관리해요. 방송국 주소(myfm.kr/…)를 청취자에게 알려 주세요.', 'Manage cue sheets, live shows, mail and chat in the studio. Share your station link (myfm.kr/…) with listeners.') + '</p></div>';
    // 📡 방송국 둘러보기 — 듣는 분이 먼저 보도록 맨 위(띠를 눌러 들어온 분 대부분이 청취자)
    var dir = '<div class="card" id="dirC"><h2>📡 ' + L('방송국 둘러보기', 'Browse stations') + '</h2>' + (list.length ? list.map(function (s) {
      return '<a class="song" style="text-decoration:none;color:inherit" href="/fm/' + esc(s.slug) + '">' + (s.logo ? '<img alt="" src="' + esc(s.logo) + '">' : '<span class="tthumb">📻</span>') + '<div class="t"><b>' + esc(s.call_name) + (s.freq ? ' ' + esc(s.freq) : '') + '</b><span>' +
        esc(s.program || s.slogan || '') + (s.now_title ? ' · 🎶 ' + esc(s.now_title) : '') + '</span></div></a>'; }).join('')
      : '<p class="note">' + L('아직 공개된 방송국이 없어요. 첫 방송국들이 곧 문을 열어요! 방송국 주소(myfm.kr/…)를 받으셨다면 그 주소로 바로 들어가면 돼요.', 'No public stations yet — the first ones are opening soon. If you have a station link (myfm.kr/…), just open it.') + '</p>') + '</div>';
    if (R === 'listen') {
      h += dir + '<div class="card"><h2>🔎 ' + L('방송국 주소로 들어가기', 'Go to a station address') + '</h2><div class="row" style="flex-wrap:nowrap"><span class="note" style="white-space:nowrap">myfm.kr/</span>' +
        '<input class="in" id="goS" maxlength="20" autocapitalize="off" style="flex:1" placeholder="mihwafm"><button class="btn s" id="goB">' + L('듣기', 'Listen') + '</button></div></div>';
      $('app').innerHTML = h; wireSw(R);
      $('goB').onclick = function () { var v = $('goS').value.trim().toLowerCase().replace(/^.*myfm\.kr\//, '').replace(/[^a-z0-9-]/g, ''); if (v) location.href = '/fm/' + v; };
      return;
    }
    if (!on) h += '<div class="card"><p class="note">' + L('방송국을 열려면 로그인해 주세요. 듣기만 하는 분은 로그인 없이 방송국 주소로 들어가면 돼요.', 'Sign in to open a station. Listeners just open the station link.') + '</p><a class="btn" href="../alias_auth.html?next=' + encodeURIComponent('radio/') + '">' + L('로그인 · 가입', 'Sign in') + '</a></div>';
    else {
      h += '<div class="card"><h2>🎙 ' + L('내 방송국', 'My stations') + '</h2>' + (mine.length ? mine.map(function (s) {
        return '<div class="song">' + (s.logo ? '<img alt="" src="' + esc(s.logo) + '">' : '<span class="tthumb">📻</span>') + '<div class="t"><b>' + esc(s.call_name) + (s.freq ? ' ' + esc(s.freq) : '') + '</b><span>myfm.kr/' + esc(s.slug) + '</span></div>' +
          '<div class="acts"><a class="btn g s" href="/fm/' + esc(s.slug) + '" target="_blank" rel="noopener" style="text-decoration:none">' + L('보기', 'View') + '</a><a class="btn s" href="studio.html?s=' + esc(s.slug) + '" style="text-decoration:none">🎛 ' + L('스튜디오', 'Studio') + '</a><a class="btn g s pcOnly" href="console.html?s=' + esc(s.slug) + '" style="text-decoration:none">🖥 ' + L('PC 콘솔', 'PC console') + '</a></div></div>'; }).join('') : '<p class="note">' + L('아직 방송국이 없어요.', 'No station yet.') + '</p>') +
        '<p class="note">' + (me && me.radio ? L('라디오 이용권 · ' + new Date(me.radio_until).toLocaleDateString('ko-KR') + '까지 · 방송국 ' + me.radio_slots + '개 · 🤖 AI ' + Number(me.ai_left || 0).toLocaleString() + '회', 'Radio pass until ' + new Date(me.radio_until).toLocaleDateString() + ' · ' + me.radio_slots + ' station(s) · ' + me.ai_left + ' AI') : L('라디오 이용권이 없어요.', 'No radio pass.')) +
        (RADIO.shopOk() ? ' <a href="../dj/shop.html?radio=1" style="color:var(--p);font-weight:800">💳 ' + L('이용권', 'Passes') + '</a>' : '') + '</p></div>';
      h += '<div class="card"><h2>➕ ' + L('새 방송국 만들기', 'Create a station') + '</h2>' +
        '<label class="fl">' + L('호출 명칭 (예: 미화FM)', 'Station name (e.g. Mihwa FM)') + '<input class="in" id="nC" maxlength="30"></label>' +
        '<label class="fl">' + L('주파수 느낌 번호 (선택 · 예: 93.5)', 'Frequency (optional, e.g. 93.5)') + '<input class="in" id="nF" maxlength="10" inputmode="decimal"></label>' +
        '<label class="fl">' + L('주소 이름 (영문 소문자 · 숫자 · -)', 'Address name (a–z, 0–9, -)') + '<div class="row" style="flex-wrap:nowrap"><span class="note" style="white-space:nowrap">myfm.kr/</span><input class="in" id="nS" maxlength="20" autocapitalize="off" style="flex:1"></div></label>' +
        '<p class="note">' + L('KBS · MBC 같은 실제 방송사 이름과 호출부호는 쓸 수 없어요.', 'Real broadcaster names and call signs are not allowed.') + '</p>' +
        '<button class="btn" id="nGo">' + L('방송국 열기', 'Open station') + '</button></div>';
    }
    $('app').innerHTML = h; wireSw(R);
    if ($('nGo')) {
      $('nC').oninput = function () { if (!$('nS').dataset.touched) $('nS').value = this.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20); };
      $('nS').oninput = function () { this.dataset.touched = 1; this.value = this.value.toLowerCase().replace(/[^a-z0-9-]/g, ''); };
      $('nGo').onclick = async function () {
        var b = this; b.disabled = true;
        var r = null; try { r = (await AL.sb.rpc('radio_create', { p_slug: $('nS').value, p_call: $('nC').value, p_freq: $('nF').value, p_guest: guest, p_nick: LS.get('dj_nick') || '', p_lang: LF })).data; } catch (e) {}
        b.disabled = false;
        if (r && r.ok) { location.href = 'studio.html?s=' + r.slug + '&new=1'; return; }
        var e = r && r.error; toast(ERR[e] || L('만들지 못했어요', 'Could not create'));
        if ((e === 'need_plan' || e === 'need_open') && RADIO.shopOk()) setTimeout(function () { location.href = '../dj/shop.html?radio=1'; }, 1200);
      };
    }
  }
  draw();
})();
