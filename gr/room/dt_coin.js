/* =====================================================================
   🪙 공중전화 동전 (가상 · 실제 돈 아님) — 2026-12-22 · 61_dt_coins.sql
   단톡방 · 야자타임 · BOSS (와파 · 폰플러스원 모임방도 같은 화면)
   · 처음 20개 · 동전 하나 = 50원으로 셈(재미용, 실제 결제 없음)
   · ☎ 공중전화로 건 전화가 연결되면 짤랑! 1개 · 3분마다 뚜— 1개 더
   · 🪙 동전 칸: 동전 주기 · 방 저금통(넣기 / 방장: 꺼내기 · 나눠 주기) · 동전 더 받기 · 부탁하기 · 📮 고지서
   쓰는 곳: room.html (DTCoin.init(ROOM)) · dt_phone.js 공중전화 위 · dt_call.js 통화 중
   ===================================================================== */
(function () {
  'use strict';
  if (window.DTCoin) return;
  var D = window.DT, ROOM = null, ME = null, AC = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function won(n) { return (n * 50).toLocaleString('ko-KR') + '원'; }

  /* 짤랑 — 동전이 떨어지는 쇳소리 (실제 녹음 없이 합성) */
  function clink(n) {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      var t = AC.currentTime;
      [0, .11, .19].slice(0, n || 3).forEach(function (d, i) {
        [2637, 3520, 5274].forEach(function (f, k) {
          var o = AC.createOscillator(), g = AC.createGain();
          o.type = 'sine'; o.frequency.value = f * (1 - i * .03);
          g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.06 / (k + 1), t + d + .004);
          g.gain.exponentialRampToValueAtTime(.0001, t + d + .35);
          o.connect(g); g.connect(AC.destination); o.start(t + d); o.stop(t + d + .4);
        });
      });
    } catch (e) {}
  }
  /* 뚜— (동전을 더 넣으라는 옛날 공중전화 소리) */
  function beep() {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
      o.frequency.value = 950; g.gain.setValueAtTime(.06, t); g.gain.setValueAtTime(0, t + .6);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .62);
    } catch (e) {}
  }
  function css() {
    if (document.getElementById('dtcCss')) return;
    var s = document.createElement('style'); s.id = 'dtcCss';
    s.textContent = '@keyframes dtcDrop{0%{transform:translateY(-40px) rotate(0)}70%{transform:translateY(60px) rotate(300deg)}85%{transform:translateY(50px) rotate(330deg)}100%{transform:translateY(60px) rotate(360deg);opacity:.2}}' +
        '.dtc-n{display:flex;gap:8px;flex-wrap:wrap}.dtc-n button{flex:1;min-width:56px;padding:12px 0;border-radius:12px;border:1.5px solid var(--line);background:var(--card);color:inherit;font:inherit;font-weight:800;cursor:pointer}' +
        '.dtc-n button.on{border-color:#E8A317;background:rgba(232,163,23,.15)}' +
        '.dtc-big{display:flex;align-items:center;gap:12px;padding:14px;border-radius:16px;background:linear-gradient(135deg,#FFE7A3,#F4B63F);color:#3A2600}' +
        '.dtc-big b{font-size:30px}.dtc-big small{display:block;font-weight:700;opacity:.8}' +
        '.dtc-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.dtc-grid .btn{font-size:15px;padding:13px 8px}' +
        '.dtc-p{display:flex;flex-direction:column;gap:6px;max-height:38vh;overflow:auto}.dtc-p button{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;border:1.5px solid var(--line);background:var(--card);color:inherit;font:inherit;text-align:left;cursor:pointer}' +
        '.dtc-p button.on{border-color:#E8A317;background:rgba(232,163,23,.12)}.dtc-p .e{font-weight:800;opacity:.7;min-width:34px}' +
      '.pp-tabs{grid-template-columns:repeat(3,1fr)!important}';
    (document.head || document.documentElement).appendChild(s);
  }
  /* 동전이 떨어지는 그림 */
  function dropAnim(text) {
    var c = document.createElement('div');
    c.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:2147483100;pointer-events:none;text-align:center;font:800 15px/1.3 -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#fff';
    c.innerHTML = '<div style="font-size:46px;animation:dtcDrop .9s cubic-bezier(.5,0,.75,1) forwards">🪙</div><div style="margin-top:6px;padding:6px 12px;border-radius:99px;background:rgba(0,0,0,.6)">' + esc(text) + '</div>';
    css();
    document.body.appendChild(c); setTimeout(function () { c.remove(); }, 1700);
  }

  async function me() { try { ME = await D.rpc('dt_coin_me', { p_room: ROOM }); } catch (e) { ME = null; } return ME; }
  function err(r) {
    var M = { short: '동전이 모자라요.', bank_short: '저금통 동전이 모자라요.', not_owner: '방장만 할 수 있어요.', not_member: '방 사람에게만 줄 수 있어요.',
              still_have: '아직 동전이 있어요. 다 쓰면 받을 수 있어요.', wait: '조금 뒤에 다시 해 주세요.', bad_n: '개수를 다시 골라 주세요.' };
    D.toast(M[r && r.error] || D.errText(r && r.error));
  }

  /* 개수 고르기 + 사람 고르기 공통 */
  function pickN(host, def) {
    var v = def || 1;
    host.innerHTML = '<div class="dtc-n">' + [1, 3, 5, 10, 20].map(function (n) { return '<button type="button" data-n="' + n + '"' + (n === v ? ' class="on"' : '') + '>' + n + '개</button>'; }).join('') + '</div>';
    host.querySelectorAll('[data-n]').forEach(function (b) { b.onclick = function () { v = +b.getAttribute('data-n'); host.querySelectorAll('[data-n]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    return function () { return v; };
  }
  async function people(host, label) {
    var L = []; try { L = await D.rpc('dt_coin_people', { p_room: ROOM }); } catch (e) {}
    var sel = null;
    host.innerHTML = '<b style="font-size:14px">' + esc(label) + '</b><div class="dtc-p">' + (L.length ? L.map(function (p) {
      return '<button type="button" data-u="' + p.uid + '"><span class="e">' + (p.ext ? '☎' + p.ext : '') + '</span><span>' + esc(p.nick) + (p.owner ? ' 👑' : '') + '</span></button>';
    }).join('') : '<p class="hint">아직 방에 다른 사람이 없어요.</p>') + '</div>';
    host.querySelectorAll('[data-u]').forEach(function (b) { b.onclick = function () { sel = b.getAttribute('data-u'); host.querySelectorAll('[data-u]').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    return function () { return sel; };
  }

  /* 🎁 동전 주기 */
  async function give(preUid, preNick) {
    var s = D.sheet('<h3>🎁 동전 주기</h3><p class="hint">내 동전 ' + (ME ? ME.coins : '?') + '개 중에서 같은 방 사람에게 줘요. 방에 「짤랑!」 소식이 올라가요.</p><div id="dtcP"></div><div id="dtcN"></div><button class="btn sun" type="button" id="dtcGo">🪙 주기</button>');
    var getU = preUid ? function () { return preUid; } : await people(s.el.querySelector('#dtcP'), '누구에게?');
    if (preUid) s.el.querySelector('#dtcP').innerHTML = '<b>' + esc(preNick || '') + '님께</b>';
    var getN = pickN(s.el.querySelector('#dtcN'), 3);
    s.el.querySelector('#dtcGo').onclick = async function () {
      var u = getU(); if (!u) return D.toast('받을 사람을 골라 주세요.');
      try { var r = await D.rpc('dt_coin_give', { p_room: ROOM, p_to: u, p_n: getN() }); if (!r.ok) return err(r);
        s.close(); clink(3); dropAnim('동전 ' + getN() + '개를 줬어요 · 남은 ' + r.coins + '개'); await me(); paintPhone(); } catch (e) { D.toast(D.errText(e)); }
    };
  }
  /* 🐷 방 저금통 */
  async function bank() {
    await me(); if (!ME) return;
    var own = !!ME.owner;
    var s = D.sheet('<h3>🐷 방 저금통 <small style="font-weight:700;opacity:.7">' + (ME.bank || 0) + '개 · ' + won(ME.bank || 0) + '</small></h3>' +
      '<p class="hint">방 사람 누구나 동전을 넣을 수 있어요(방 유지비 · 회비처럼). 꺼내 쓰거나 나눠 주는 것은 방장만 해요. 모두 재미용 가상 동전이에요.</p>' +
      '<b style="font-size:14px">넣기 (내 동전 ' + ME.coins + '개)</b><div id="dtcN"></div><button class="btn sun" type="button" id="dtcPut">🐷 저금통에 넣기</button>' +
      (own ? '<hr style="border:none;border-top:1px solid var(--line);width:100%"><b style="font-size:14px">👑 방장: 저금통에서</b><div id="dtcN2"></div>' +
             '<div class="dtc-grid"><button class="btn g" type="button" id="dtcTake">내 지갑으로 꺼내기</button><button class="btn g" type="button" id="dtcShare">방 사람에게 나눠 주기</button></div><div id="dtcP"></div>' : ''));
    var getN = pickN(s.el.querySelector('#dtcN'), 3), getN2 = own ? pickN(s.el.querySelector('#dtcN2'), 5) : null;
    s.el.querySelector('#dtcPut').onclick = async function () {
      try { var r = await D.rpc('dt_coin_bank_put', { p_room: ROOM, p_n: getN() }); if (!r.ok) return err(r);
        s.close(); clink(2); dropAnim('저금통에 ' + getN() + '개 · 저금통 ' + r.bank + '개'); await me(); paintPhone(); } catch (e) { D.toast(D.errText(e)); }
    };
    if (own) {
      s.el.querySelector('#dtcTake').onclick = async function () {
        try { var r = await D.rpc('dt_coin_bank_take', { p_room: ROOM, p_n: getN2(), p_to: null }); if (!r.ok) return err(r);
          s.close(); clink(3); dropAnim('저금통에서 ' + getN2() + '개를 꺼냈어요'); await me(); paintPhone(); } catch (e) { D.toast(D.errText(e)); }
      };
      var getU = null;
      s.el.querySelector('#dtcShare').onclick = async function () {
        if (!getU) { getU = await people(s.el.querySelector('#dtcP'), '누구에게 나눠 줄까요? 고른 뒤 다시 누르세요'); return; }
        var u = getU(); if (!u) return D.toast('받을 사람을 골라 주세요.');
        try { var r = await D.rpc('dt_coin_bank_take', { p_room: ROOM, p_n: getN2(), p_to: u }); if (!r.ok) return err(r);
          s.close(); clink(3); dropAnim('저금통에서 ' + getN2() + '개를 나눠 줬어요'); await me(); paintPhone(); } catch (e) { D.toast(D.errText(e)); }
      };
    }
  }
  async function refill() {
    try { var r = await D.rpc('dt_coin_refill'); if (!r.ok) return err(r); clink(3); dropAnim('동전 20개를 받았어요!'); await me(); paintPhone(); return true; } catch (e) { D.toast(D.errText(e)); }
  }
  async function ask() {
    try { var r = await D.rpc('dt_coin_ask', { p_room: ROOM }); if (!r.ok) return err(r); D.toast('방에 「동전 좀 빌려주세요」를 올렸어요.'); } catch (e) { D.toast(D.errText(e)); }
  }

  /* 🪙 동전 칸 (공중전화 · 메뉴에서) */
  async function sheet() {
    await me(); if (!ME) return D.toast('잠시 뒤에 다시 눌러 주세요.');
    var zero = ME.coins === 0;
    var s = D.sheet('<h3>🪙 공중전화 동전</h3>' +
      '<div class="dtc-big"><b>' + ME.coins + '개</b><div><small>내 동전 (' + won(ME.coins) + '어치)</small><small>이번 달 ' + ME.month_calls + '통화 · 동전 ' + ME.month_used + '개</small></div></div>' +
      '<p class="hint">☎ 공중전화로 건 전화가 연결되면 동전 1개(50원), 3분이 지날 때마다 1개가 더 들어가요. 안 받으면 동전은 돌아와요. 모두 재미용 가상 동전이고 실제로 돈이 나가지 않아요.</p>' +
      (zero ? '<div class="dtc-grid">' + (ME.can_refill ? '<button class="btn sun" type="button" id="dtcRef">➕ 동전 20개 더 받기</button>' : '<button class="btn g" type="button" disabled>➕ 내일 다시 받을 수 있어요</button>') +
              '<button class="btn g" type="button" id="dtcAsk">🙏 방에 동전 부탁하기</button></div>' : '') +
      '<div class="dtc-grid"><button class="btn g" type="button" id="dtcGive">🎁 동전 주기</button><button class="btn g" type="button" id="dtcBank">🐷 방 저금통 ' + (ME.bank || 0) + '개</button></div>' +
      (!zero && ME.coins <= 2 ? '<button class="btn g" type="button" id="dtcAsk">🙏 방에 동전 부탁하기</button>' : '') +
      '<div id="dtcRank"></div>' +
      '<a class="btn g" href="coin_bill.html" style="text-decoration:none">📮 공중전화 요금 고지서</a>');
    /* 🏆 이달의 수다왕 (이 방 · 지금까지) */
    D.rpc('dt_coin_rank', { p_room: ROOM }).then(function (r) {
      var h = s.el.querySelector('#dtcRank'); if (!h || !r || !r.ok) return;
      var md = ['🥇', '🥈', '🥉'];
      h.innerHTML = '<div style="padding:12px 14px;border-radius:14px;border:1.5px solid rgba(232,163,23,.6);background:rgba(232,163,23,.08)">' +
        '<b>🏆 이달의 수다왕 · 이 방</b><div class="hint" style="margin:2px 0 6px">공중전화를 가장 많이 건 분이 다음 달 1일에 수다왕이 되고 동전 10개를 받아요(3통 이상).</div>' +
        ((r.top || []).length ? r.top.map(function (x, i) { return '<div style="display:flex;justify-content:space-between;padding:3px 0' + (x.me ? ';font-weight:800' : '') + '"><span>' + md[i] + ' ' + esc(x.nick) + (x.me ? ' (나)' : '') + '</span><span>' + x.calls + '통</span></div>'; }).join('')
          : '<div class="hint">이번 달은 아직 공중전화를 건 분이 없어요. 첫 통화의 주인공이 되어 보세요!</div>') +
        (r.last && r.last.nick ? '<div class="hint" style="margin-top:6px">지난 수다왕: 👑 ' + esc(r.last.nick) + ' (' + r.last.calls + '통)</div>' : '') + '</div>';
    }, function () {});
    var q = function (id) { return s.el.querySelector(id); };
    if (q('#dtcRef')) q('#dtcRef').onclick = async function () { if (await refill()) s.close(); };
    if (q('#dtcAsk')) q('#dtcAsk').onclick = function () { s.close(); ask(); };
    q('#dtcGive').onclick = function () { s.close(); give(); };
    q('#dtcBank').onclick = function () { s.close(); bank(); };
  }
  /* 동전이 없어 못 걸 때 */
  async function short() {
    await me();
    var s = D.sheet('<h3>🪙 동전이 모자라요</h3><p class="hint">공중전화는 동전 1개(50원)를 넣어야 걸려요. 재미용 가상 동전이에요.</p>' +
      '<div class="dtc-grid">' + (ME && ME.can_refill ? '<button class="btn sun" type="button" id="dtcRef">➕ 동전 20개 더 받기</button>' : '<button class="btn g" type="button" disabled>➕ 내일 다시 받을 수 있어요</button>') +
      '<button class="btn g" type="button" id="dtcAsk">🙏 방에 동전 부탁하기</button></div>' +
      (ME && ME.owner && ME.bank ? '<button class="btn g" type="button" id="dtcBank">🐷 방 저금통에서 꺼내기 (' + ME.bank + '개)</button>' : ''));
    if (s.el.querySelector('#dtcRef')) s.el.querySelector('#dtcRef').onclick = async function () { if (await refill()) s.close(); };
    s.el.querySelector('#dtcAsk').onclick = function () { s.close(); ask(); };
    if (s.el.querySelector('#dtcBank')) s.el.querySelector('#dtcBank').onclick = function () { s.close(); bank(); };
  }

  /* ☎ 공중전화 꾸미기: 동전 넣는 곳에 내 동전 · 아래 「🪙 동전」 칸 */
  function paintPhone() {
    var w = document.querySelector('.pp-wrap'); if (!w || !ME) return;
    var slot = w.querySelector('.pp-coin');
    if (slot) { slot.innerHTML = '<span></span><small>🪙 ' + ME.coins + '개</small>'; slot.style.cursor = 'pointer'; slot.onclick = sheet; slot.title = '내 동전'; }
    var tabs = w.querySelector('.pp-tabs');
    if (tabs && !tabs.querySelector('[data-coin]')) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-coin', '1'); b.onclick = sheet; tabs.appendChild(b);
    }
    if (tabs) tabs.querySelector('[data-coin]').textContent = '🪙 동전 ' + ME.coins;
    var foot = w.querySelector('.pp-foot small'); if (foot) foot.textContent = '번호는 서로 보이지 않아요 · 연결되면 동전 1개(50원) · 3분마다 1개';
  }
  function hookPhone() {
    if (!window.DTPhone || DTPhone.__coin) return;
    var show0 = DTPhone.show;
    DTPhone.show = function (o) {
      o = o || {};
      var dial0 = o.onDial;
      o.onDial = function (who, video) {
        if (ME && ME.coins < 1) return short();
        clink(1); dial0 && dial0(who, video);
      };
      show0(o); paintPhone(); me().then(paintPhone);
    };
    DTPhone.__coin = true;
  }

  /* 📞 통화 중: 연결되면 짤랑 1개 · 3분마다 뚜— 1개 더 (실제 차감은 서버가 끝날 때 셈) */
  function callLive(E) {
    clink(3); dropAnim('짤랑! 동전 1개를 넣었어요');
    var n = 0, iv = setInterval(function () {
      if (E && E.ended) return clearInterval(iv);
      n++; beep(); setTimeout(function () { clink(2); }, 700);
      dropAnim('3분이 지나 동전 1개 더 넣었어요');
    }, 180000);
    if (E && E.timers) E.timers.push(iv);
    setTimeout(function () { me().then(paintPhone); }, 1500);
  }

  window.DTCoin = {
    init: function (room) { ROOM = room; css(); hookPhone(); me(); },
    sheet: sheet, give: give, bank: bank, short: short, callLive: callLive, me: me,
    coins: function () { return ME ? ME.coins : null; }
  };
})();
