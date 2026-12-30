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

  async function draw() {
    var ss = await AL.sb.auth.getSession(), on = ss && ss.data && ss.data.session;
    var me = null, mine = [];
    if (on) { try { me = (await AL.sb.rpc('dj_me')).data; mine = (await AL.sb.rpc('radio_mine')).data || []; } catch (e) {} }
    var list = []; try { list = (await AL.sb.rpc('radio_list')).data || []; } catch (e) {}
    var h = '<div class="top"><div class="logo">📻 ' + L('보이는 개인 라디오', 'Visible Personal Radio') + '</div><div class="sp"></div></div>' +
      '<div class="card hero"><h1>' + L('개인 방송국을 골라 들어요', 'Tune in to personal stations') + '</h1><p>' +
      L('누구나 여는 작은 라디오 방송국. 듣다가 신청곡 · 전화 · 엽서로 참여하고, 원하면 내 방송국도 직접 열 수 있어요.', 'Small stations anyone can open. Listen, request by box, phone or postcard — or open your own.') + '</p></div>';
    // 📡 방송국 둘러보기 — 듣는 분이 먼저 보도록 맨 위(띠를 눌러 들어온 분 대부분이 청취자)
    var dir = '<div class="card" id="dirC"><h2>📡 ' + L('방송국 둘러보기', 'Browse stations') + '</h2>' + (list.length ? list.map(function (s) {
      return '<a class="song" style="text-decoration:none;color:inherit" href="/fm/' + esc(s.slug) + '">' + (s.logo ? '<img alt="" src="' + esc(s.logo) + '">' : '<span class="tthumb">📻</span>') + '<div class="t"><b>' + esc(s.call_name) + (s.freq ? ' ' + esc(s.freq) : '') + '</b><span>' +
        esc(s.program || s.slogan || '') + (s.now_title ? ' · 🎶 ' + esc(s.now_title) : '') + '</span></div></a>'; }).join('')
      : '<p class="note">' + L('아직 공개된 방송국이 없어요. 첫 방송국들이 곧 문을 열어요! 방송국 주소(myfm.kr/…)를 받으셨다면 그 주소로 바로 들어가면 돼요.', 'No public stations yet — the first ones are opening soon. If you have a station link (myfm.kr/…), just open it.') + '</p>') + '</div>';
    h += dir;
    h += '<p class="note" style="text-align:center;margin:14px 0 4px">🎙 ' + L('직접 방송국을 열고 싶으세요? 아래에서 만들 수 있어요.', 'Want your own station? Create one below.') + '</p>';
    if (!on) h += '<div class="card"><p class="note">' + L('방송국을 열려면 로그인해 주세요. 듣기만 하는 분은 로그인 없이 방송국 주소로 들어가면 돼요.', 'Sign in to open a station. Listeners just open the station link.') + '</p><a class="btn" href="../alias_auth.html?next=' + encodeURIComponent('radio/') + '">' + L('로그인 · 가입', 'Sign in') + '</a></div>';
    else {
      h += '<div class="card"><h2>🎙 ' + L('내 방송국', 'My stations') + '</h2>' + (mine.length ? mine.map(function (s) {
        return '<div class="song">' + (s.logo ? '<img alt="" src="' + esc(s.logo) + '">' : '<span class="tthumb">📻</span>') + '<div class="t"><b>' + esc(s.call_name) + (s.freq ? ' ' + esc(s.freq) : '') + '</b><span>myfm.kr/' + esc(s.slug) + '</span></div>' +
          '<div class="acts"><a class="btn g s" href="/fm/' + esc(s.slug) + '" target="_blank" rel="noopener" style="text-decoration:none">' + L('보기', 'View') + '</a><a class="btn s" href="studio.html?s=' + esc(s.slug) + '" style="text-decoration:none">🎛 ' + L('스튜디오', 'Studio') + '</a></div></div>'; }).join('') : '<p class="note">' + L('아직 방송국이 없어요.', 'No station yet.') + '</p>') +
        '<p class="note">' + (me && me.radio ? L('라디오 이용권 · ' + new Date(me.radio_until).toLocaleDateString('ko-KR') + '까지 · 방송국 ' + me.radio_slots + '개 · 🤖 AI ' + Number(me.ai_left || 0).toLocaleString() + '회', 'Radio pass until ' + new Date(me.radio_until).toLocaleDateString() + ' · ' + me.radio_slots + ' station(s) · ' + me.ai_left + ' AI') : L('라디오 이용권이 없어요.', 'No radio pass.')) +
        (RADIO.shopOk() ? ' <a href="../dj/shop.html?radio=1" style="color:var(--p);font-weight:800">💳 ' + L('이용권', 'Passes') + '</a>' : '') + '</p></div>';
      h += '<div class="card"><h2>➕ ' + L('새 방송국 만들기', 'Create a station') + '</h2>' +
        '<label class="fl">' + L('호출 명칭 (예: 미화FM)', 'Station name (e.g. Mihwa FM)') + '<input class="in" id="nC" maxlength="30"></label>' +
        '<label class="fl">' + L('주파수 느낌 번호 (선택 · 예: 93.5)', 'Frequency (optional, e.g. 93.5)') + '<input class="in" id="nF" maxlength="10" inputmode="decimal"></label>' +
        '<label class="fl">' + L('주소 이름 (영문 소문자 · 숫자 · -)', 'Address name (a–z, 0–9, -)') + '<div class="row" style="flex-wrap:nowrap"><span class="note" style="white-space:nowrap">myfm.kr/</span><input class="in" id="nS" maxlength="20" autocapitalize="off" style="flex:1"></div></label>' +
        '<p class="note">' + L('KBS · MBC 같은 실제 방송사 이름과 호출부호는 쓸 수 없어요.', 'Real broadcaster names and call signs are not allowed.') + '</p>' +
        '<button class="btn" id="nGo">' + L('방송국 열기', 'Open station') + '</button></div>';
    }
    $('app').innerHTML = h;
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
