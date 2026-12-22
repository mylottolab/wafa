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
  /* 달그락 — 반환구로 동전이 떨어지는 소리 */
  function rattle() {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      var t = AC.currentTime;
      [0, .09, .16, .21, .25].forEach(function (d, i) {
        var o = AC.createOscillator(), g = AC.createGain();
        o.type = 'triangle'; o.frequency.value = 1800 - i * 180;
        g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.07 / (i + 1), t + d + .003);
        g.gain.exponentialRampToValueAtTime(.0001, t + d + .12);
        o.connect(g); g.connect(AC.destination); o.start(t + d); o.stop(t + d + .14);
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
      '.pp-tabs{grid-template-columns:repeat(3,1fr)!important}' +
      '@keyframes dtcRet{0%{transform:translateY(0)}60%{transform:translateY(34px)}80%{transform:translateY(26px)}100%{transform:translateY(32px)}}' +
      '@keyframes dtcBlink{0%,100%{box-shadow:inset 0 2px 2px rgba(0,0,0,.6),0 0 0 0 rgba(255,214,10,0)}50%{box-shadow:inset 0 2px 2px rgba(0,0,0,.6),0 0 0 6px rgba(255,214,10,.9)}}' +
      '.pp-coin{gap:10px!important;cursor:pointer}.pp-coin span{width:52px!important;height:10px!important}.pp-coin span.dtc-near,.pp-coin span.dtc-blink{animation:dtcBlink .4s 3}' +
      '.dtc-tray{display:inline-flex;align-items:center;gap:2px;border:0;border-radius:99px;padding:3px 9px 3px 6px;background:linear-gradient(180deg,#FFE27A,#E8A317);box-shadow:0 2px 0 #9A6A0C;font:inherit;font-size:18px;cursor:grab;touch-action:none;color:#3A2600}' +
      '.dtc-tray b{font-size:12px}.pp-wrap.dtc-has .pp-coin small{color:#1D7C3F}.pp-wrap:not(.dtc-has) .pp-go{filter:saturate(.6)}';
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
        var s = D.sheet('<h3>🪙 공중전화 동전</h3>' +
      '<div class="dtc-big"><b>' + ME.coins + '개</b><div><small>내 동전 (' + won(ME.coins) + '어치)</small><small>이번 달 ' + ME.month_calls + '통화 · 동전 ' + ME.month_used + '개</small></div></div>' +
      '<p class="hint">☎ 공중전화로 건 전화가 연결되면 동전 1개(50원), 3분이 지날 때마다 1개가 더 들어가요. 안 받으면 동전은 돌아와요. 모두 재미용 가상 동전이고 실제로 돈이 나가지 않아요.</p>' +
      '<div class="dtc-grid"><button class="btn sun" type="button" id="dtcRef">➕ 동전 20개 더 받기</button>' +
      (ME.coins <= 2 ? '<button class="btn g" type="button" id="dtcAsk">🙏 방에 동전 부탁하기</button>' : '<button class="btn g" type="button" id="dtcHow">🪙 동전 넣는 법</button>') + '</div>' +
      '<div class="dtc-grid"><button class="btn g" type="button" id="dtcGive">🎁 동전 주기</button><button class="btn g" type="button" id="dtcBank">🐷 방 저금통 ' + (ME.bank || 0) + '개</button></div>' +
      '<div id="dtcRank"></div>' +
      '<p class="hint" style="padding:10px 12px;border-radius:12px;background:var(--tint)">💡 <b>회비 팁</b> — 매달 오는 「공중전화 요금 고지서」 금액만큼 회비로 내기로 방 사람들끼리 정해 두면, 방 유지비(방 이용권)를 함께 마련할 수 있어요. 앱은 돈을 받지 않으니 모으는 방법은 방에서 자율로 정해 주세요.</p>' +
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
    if (q('#dtcHow')) q('#dtcHow').onclick = function () { s.close(); howTo(); };
    q('#dtcGive').onclick = function () { s.close(); give(); };
    q('#dtcBank').onclick = function () { s.close(); bank(); };
  }
  /* 동전이 없어 못 걸 때 */
  async function short() {
    PENDING = false;
    await me();
    var s = D.sheet('<h3>🪙 동전이 모자라요</h3><p class="hint">공중전화는 동전 1개(50원)를 넣어야 걸려요. 재미용 가상 동전이에요.</p>' +
      '<div class="dtc-grid"><button class="btn sun" type="button" id="dtcRef">➕ 동전 20개 더 받기</button>' +
      '<button class="btn g" type="button" id="dtcAsk">🙏 방에 동전 부탁하기</button></div>' +
      (ME && ME.owner && ME.bank ? '<button class="btn g" type="button" id="dtcBank">🐷 방 저금통에서 꺼내기 (' + ME.bank + '개)</button>' : ''));
    if (s.el.querySelector('#dtcRef')) s.el.querySelector('#dtcRef').onclick = async function () { if (await refill()) s.close(); };
    s.el.querySelector('#dtcAsk').onclick = function () { s.close(); ask(); };
    if (s.el.querySelector('#dtcBank')) s.el.querySelector('#dtcBank').onclick = function () { s.close(); bank(); };
  }

  /* ☎ 공중전화: 동전을 손으로 넣어야 걸려요 (톡 누르거나 끌어다 넣기) · 안 받으면 반환구로 */
  var IN = 0, DIALING = false, PENDING = false;
  function howTo() {
    D.sheet('<h3>🪙 동전 넣는 법</h3><ol style="margin:0;padding-left:20px;line-height:1.8">' +
      '<li>☎ 공중전화 위쪽 <b>동전 넣는 곳</b>을 톡 누르거나, 옆의 🪙 를 끌어다 넣어요. 「짤랑」</li>' +
      '<li>구내번호 세 자리를 누르고 <b>📞 수화기 들고 걸기</b></li>' +
      '<li>상대가 받으면 넣은 동전이 들어가요(50원). 3분이 지날 때마다 「뚜—」 하고 1개가 저절로 더 들어가요.</li>' +
      '<li>상대가 안 받거나 거절하면 동전이 <b>반환구로 「달그락」</b> 돌아와요.</li></ol>' +
      '<p class="hint">동전이 모자라면 「🪙 동전 → ➕ 동전 20개 더 받기」를 언제든 누르세요. 모두 재미용 가상 동전이에요.</p>');
  }
  function setIn(n) {
    IN = n;
    var w = document.querySelector('.pp-wrap'); if (!w) return;
    var lab = w.querySelector('.pp-coin small'); if (lab) lab.textContent = n ? '넣은 동전 ' + n + ' · 50원' : '🪙 동전을 넣으세요';
    w.classList.toggle('dtc-has', !!n);
  }
  function flyIn(from) {
    var w = document.querySelector('.pp-wrap'), slot = w && w.querySelector('.pp-coin span'); if (!slot) return;
    var a = from.getBoundingClientRect(), b = slot.getBoundingClientRect();
    var c = document.createElement('div'); c.textContent = '🪙';
    c.style.cssText = 'position:fixed;z-index:2147483100;font-size:30px;left:' + (a.left + a.width / 2 - 15) + 'px;top:' + (a.top + a.height / 2 - 18) + 'px;transition:transform .45s cubic-bezier(.5,0,.6,1),opacity .2s .4s;pointer-events:none';
    document.body.appendChild(c);
    requestAnimationFrame(function () { c.style.transform = 'translate(' + (b.left + b.width / 2 - a.left - a.width / 2) + 'px,' + (b.top - a.top - a.height / 2 + 4) + 'px) rotateY(80deg) scale(.55)'; c.style.opacity = '0'; });
    setTimeout(function () { c.remove(); }, 800);
  }
  function insert(from) {
    if (!ME) return;
    if (IN) { D.toast('동전은 하나면 돼요. 3분마다 저절로 더 들어가요.'); return; }
    if (ME.coins - IN < 1) return short();
    flyIn(from || document.querySelector('.dtc-tray') || document.body);
    setTimeout(function () { clink(2); setIn(1); var who = document.querySelector('.pp-who'); if (who && /동전/.test(who.textContent)) who.textContent = '구내번호 세 자리를 누르세요'; }, 430);
  }
  function returned(msg) {
    PENDING = false;
    rattle(); setTimeout(rattle, 260);
    var c = document.createElement('div');
    c.style.cssText = 'position:fixed;left:50%;bottom:calc(90px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483100;pointer-events:none;text-align:center;font:800 14px/1.3 -apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:#fff';
    c.innerHTML = '<div style="width:92px;height:44px;margin:0 auto;border-radius:8px 8px 18px 18px;background:#2B211C;box-shadow:inset 0 6px 8px rgba(0,0,0,.7);position:relative;overflow:hidden">' +
      '<span style="position:absolute;left:30px;top:-30px;font-size:28px;animation:dtcRet .7s cubic-bezier(.3,1.4,.5,1) forwards">🪙</span></div>' +
      '<div style="margin-top:6px;padding:6px 12px;border-radius:99px;background:rgba(0,0,0,.65)">' + esc(msg || '동전이 반환구로 돌아왔어요 · 달그락') + '</div>';
    document.body.appendChild(c); setTimeout(function () { c.remove(); }, 2200);
  }
  function paintPhone() {
    var w = document.querySelector('.pp-wrap'); if (!w || !ME) return;
    var slot = w.querySelector('.pp-coin');
    if (slot && !slot.querySelector('.dtc-tray')) {
      slot.innerHTML = '<button type="button" class="dtc-tray" aria-label="동전 넣기" title="톡 누르거나 끌어서 넣기">🪙<b></b></button><span title="동전 넣는 곳"></span><small></small>';
      var tray = slot.querySelector('.dtc-tray'), hole = slot.querySelector('span');
      tray.onclick = function () { insert(tray); };
      hole.onclick = function () { insert(tray); };
      slot.querySelector('small').onclick = function () { insert(tray); };
      /* 끌어서 넣기 */
      var ghost = null, ok = false;
      tray.addEventListener('pointerdown', function (e) {
        ok = false; try { tray.setPointerCapture(e.pointerId); } catch (x) {}
        ghost = document.createElement('div'); ghost.textContent = '🪙';
        ghost.style.cssText = 'position:fixed;z-index:2147483100;font-size:34px;pointer-events:none;left:' + (e.clientX - 17) + 'px;top:' + (e.clientY - 20) + 'px';
        document.body.appendChild(ghost);
      });
      tray.addEventListener('pointermove', function (e) {
        if (!ghost) return; ghost.style.left = (e.clientX - 17) + 'px'; ghost.style.top = (e.clientY - 20) + 'px';
        var r = hole.getBoundingClientRect(); ok = e.clientX > r.left - 24 && e.clientX < r.right + 24 && e.clientY > r.top - 26 && e.clientY < r.bottom + 26;
        hole.classList.toggle('dtc-near', ok);
      });
      tray.addEventListener('pointerup', function () {
        if (ghost) { ghost.remove(); ghost = null; } hole.classList.remove('dtc-near');
        if (ok) { ok = false; tray.__dragged = true; clink(2); setIn(1); setTimeout(function () { tray.__dragged = false; }, 50); }
      });
      tray.addEventListener('click', function (e) { if (tray.__dragged) { e.stopImmediatePropagation(); } }, true);
      /* 동전을 넣기 전에는 걸기 · 영상 걸기 · 수화기가 안 됩니다 */
      ['.pp-go', '.pp-vid', '.pp-hs'].forEach(function (sel) {
        var b = w.querySelector(sel); if (!b) return;
        b.addEventListener('click', function (e) {
          if (IN) { DIALING = true; return; }
          e.stopImmediatePropagation(); e.preventDefault(); beep();
          var who = w.querySelector('.pp-who'); if (who) { who.textContent = '🪙 동전을 먼저 넣어 주세요 (넣는 곳을 톡)'; who.className = 'pp-who err'; }
          hole.classList.add('dtc-blink'); setTimeout(function () { hole.classList.remove('dtc-blink'); }, 1200);
        }, true);
      });
      setIn(0);
    }
    var t = slot && slot.querySelector('.dtc-tray b'); if (t) t.textContent = '×' + ME.coins;
    var tabs = w.querySelector('.pp-tabs');
    if (tabs && !tabs.querySelector('[data-coin]')) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-coin', '1'); b.onclick = sheet; tabs.appendChild(b);
    }
    if (tabs) tabs.querySelector('[data-coin]').textContent = '🪙 동전 ' + ME.coins;
    var foot = w.querySelector('.pp-foot small'); if (foot) foot.textContent = '↑ 동전 넣고 걸기 · 연결되면 1개(50원) · 3분마다 1개 · 안 받으면 ↓ 반환구로';
  }
  function hookPhone() {
    if (!window.DTPhone || DTPhone.__coin) return;
    var show0 = DTPhone.show;
    DTPhone.show = function (o) {
      o = o || {};
      var dial0 = o.onDial;
      o.onDial = function (who, video) {
        if (!IN) return;                                   // 동전 없이는 안 걸림(위에서 막음)
        PENDING = true; IN = 0; DIALING = false;
        dial0 && dial0(who, video);
      };
      IN = 0; DIALING = false;
      show0(o); paintPhone(); me().then(paintPhone);
      /* 동전을 넣고 걸지 않은 채 닫으면 → 반환구로 */
      var bg = document.querySelector('.pp-bg');
      if (bg && window.MutationObserver) {
        var mo = new MutationObserver(function () {
          if (document.body.contains(bg)) return;
          mo.disconnect();
          if (IN && !DIALING) returned('걸지 않아서 동전이 반환구로 돌아왔어요 · 달그락');
          IN = 0;
        });
        mo.observe(document.body, { childList: true });
      }
    };
    DTPhone.__coin = true;
  }

  /* 📞 통화 중: 연결되면 짤랑 1개 · 3분마다 뚜— 1개 더 (실제 차감은 서버가 끝날 때 셈) */
  function callLive(E) {
    PENDING = false; clink(3); dropAnim('연결됐어요 · 넣은 동전 1개가 들어갔어요');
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
    sheet: sheet, give: give, bank: bank, short: short, callLive: callLive, me: me, howTo: howTo,
    /* dt_call.js: 공중전화로 건 전화가 연결 없이 끝나면 */
    notConnected: function () { if (PENDING) returned('상대가 받지 않아 동전이 반환구로 돌아왔어요 · 달그락'); },
    coins: function () { return ME ? ME.coins : null; }
  };
})();
