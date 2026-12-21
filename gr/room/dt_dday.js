/* 📅📣 D-day · 알림 팝업 (2026-12-05) — 단톡방 방 화면(room.html). dt_plus.js 다음에 불러요. 서버: 34_dday_popup.sql
   · D-day 띠: 「단체 독일여행 D-3」 · 「D-DAY」 · 「창립 D+100」 (방마다 3개, 방장 · 부방장이 정함)
   · 알림 팝업: 「김OO 회원 부친상」 같은 짧은 알림을 방에 들어올 때 작은 팝업으로 (1~14일)
   · 방 사람은 각자 ✕ 로 끄기 · ☰ 메뉴에서 전부 끄기 / 다시 보기 (이 휴대폰에만 저장) */
(function(){
'use strict';
var $ = DT.$, esc = DT.esc, X = window.DTX;
if (!X) return;
var H = null, M = null, busy = false;
var _init = X.init; X.init = function(h){ H = h; _init(h); };
function R(){ return H && H.R(); }
function ROOM(){ return H.room(); }
function staff(){ var r = R(); return !!(r && r.staff); }
Object.assign(DT.ERR, { too_many_ddays: 'D-day는 방마다 3개까지예요. 지난 것을 지우고 다시 해 주세요.', too_many_popups: '알림 팝업은 한 번에 3개까지예요.' });

/* 이 휴대폰에서 끈 것 */
function ls(k, v){ try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
function offKey(){ return 'dt_marks_off:' + ROOM(); }
function off(){ return ls(offKey()) || { d: [], p: [], all: false }; }
function setOff(o){ ls(offKey(), o); }

var css = document.createElement('style');
css.textContent =
  '.dd{ display:flex; gap:6px; overflow-x:auto; padding:6px max(12px, env(safe-area-inset-right)) 6px max(12px, env(safe-area-inset-left)); background:var(--card); border-bottom:1px solid var(--line); scrollbar-width:none; }' +
  '.dd::-webkit-scrollbar{ display:none; }' +
  '.dd .c{ flex:none; display:inline-flex; align-items:center; gap:6px; border-radius:999px; padding:4px 4px 4px 11px; font-size:13.5px; font-weight:800; background:var(--tint); color:var(--ink); white-space:nowrap; }' +
  '.dd .c b{ font-weight:900; color:#fff; background:var(--navy); border-radius:999px; padding:2px 8px; font-size:12.5px; letter-spacing:.02em; }' +
  '.dd .c.soon b{ background:#E8453C; } .dd .c.today b{ background:#E8453C; } .dd .c.past b{ background:#7A8494; }' +
  '.dd .c button{ border:0; background:none; color:var(--sub); font-size:15px; line-height:1; padding:2px 6px; cursor:pointer; }' +
  '.pp{ position:fixed; z-index:40; left:50%; transform:translateX(-50%); top:calc(env(safe-area-inset-top, 0px) + 118px); width:min(360px, calc(100vw - 32px)); border-radius:16px; padding:12px 12px 12px 14px; display:flex; gap:10px; align-items:flex-start;' +
  ' box-shadow:0 10px 30px rgba(0,0,0,.22); background:var(--card); color:var(--ink); border:2px solid var(--line); animation:ppIn .35s ease-out; }' +
  '@keyframes ppIn{ from{ opacity:0; transform:translate(-50%, -8px); } to{ opacity:1; transform:translate(-50%, 0); } }' +
  '.pp.sad{ border-color:#5B6270; } .pp.joy{ border-color:#F2A541; } .pp.info{ border-color:#2F6FD6; }' +
  '.pp .ic{ font-size:24px; line-height:1.2; flex:none; } .pp .tx{ flex:1; min-width:0; display:flex; flex-direction:column; gap:3px; }' +
  '.pp .tx b{ font-size:15.5px; line-height:1.45; word-break:keep-all; overflow-wrap:anywhere; } .pp .tx small{ color:var(--sub); font-size:12.5px; }' +
  '.pp .x{ flex:none; border:0; background:var(--tint); color:var(--ink); border-radius:10px; padding:6px 10px; font:inherit; font-size:13px; font-weight:800; cursor:pointer; }' +
  '.pp .more{ font-size:12px; color:var(--sub); }' +
  /* 🔴 2026-12-07 한 번 본 팝업은 대화를 가리지 않게 위쪽 얇은 띠로 접기 */
  '.ppb{ display:flex; align-items:center; gap:8px; padding:6px max(12px, env(safe-area-inset-right)) 6px max(12px, env(safe-area-inset-left)); background:var(--tint); border-bottom:1px solid var(--line); font-size:13.5px; }' +
  '.ppb .t{ flex:1; min-width:0; border:0; background:none; color:var(--ink); font:inherit; font-weight:800; text-align:left; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; cursor:pointer; padding:2px 0; }' +
  '.ppb .t small{ color:var(--sub); font-weight:700; margin-left:4px; }' +
  '.ppb .x{ flex:none; border:0; background:none; color:var(--sub); font-size:15px; padding:2px 6px; cursor:pointer; }' +
  '.mk .item{ display:flex; align-items:center; gap:8px; } .mk .item span{ flex:1; min-width:0; }';
document.head.appendChild(css);

var ICON = { sad: '🎗', joy: '🎉', info: '📣' }, KW = { sad: '경조사 · 부고', joy: '축하', info: '안내' };

/* 다른 사람이 새로 올리면(대화의 「📅 D-day —」 · 「알림 —」 한 줄) 다시 읽기 */
var _under = X.under, maxId = 0, base = null, t0 = null;
X.under = function(g){
  var h = _under(g);
  if (g.id > maxId) maxId = g.id;
  if (base !== null && g.kind === 'system' && /^(📅 D-day —|🎗 알림 —|🎉 알림 —|📣 알림 —)/.test(g.body || '') && g.id > base) { base = g.id; clearTimeout(t0); t0 = setTimeout(load, 400); }
  return h;
};
/* 방 정보가 바뀔 때마다 다시 읽기 */
var _pins = X.pins;
X.pins = function(){ _pins.apply(this, arguments); if (base === null) base = maxId; if (H) load(); };
async function load(){
  if (busy) return; busy = true;
  try { var m = await DT.rpc('dt_marks', { p_room: ROOM() }); if (m && m.ok) { M = m; paint(); } } catch (e) { /* 34 SQL 전이면 조용히 */ }
  busy = false;
}
function paint(){ strip(); popup(); }

/* D-day 띠 */
function strip(){
  var box = $('dday'), o = off();
  var list = (M && M.ddays || []).filter(function(d){ return o.d.indexOf(d.id) < 0; });
  list.sort(function(a, b){ return (a.n < 0) - (b.n < 0) || (a.n >= 0 ? a.n - b.n : b.n - a.n); });
  if (o.all || !list.length) { if (box) box.hidden = true; return; }
  if (!box) { box = document.createElement('div'); box.id = 'dday'; box.className = 'dd'; var hd = document.querySelector('header.hd'); hd.parentNode.insertBefore(box, hd.nextSibling); }
  box.hidden = false;
  box.innerHTML = list.map(function(d){
    var cls = d.n === 0 ? 'today' : d.n > 0 && d.n <= 7 ? 'soon' : d.n < 0 ? 'past' : '';
    return '<span class="c ' + cls + '" title="' + esc(d.day) + '">📅 ' + esc(d.title) + ' <b>' + esc(d.label) + '</b><button type="button" data-ddx="' + d.id + '" aria-label="끄기">✕</button></span>';
  }).join('');
  box.querySelectorAll('[data-ddx]').forEach(function(b){ b.onclick = function(){
    var o2 = off(); o2.d.push(+b.getAttribute('data-ddx')); setOff(o2); strip();
    DT.toast('이 D-day를 이 휴대폰에서 껐어요. ☰ 메뉴에서 다시 볼 수 있어요.');
  }; });
}

/* 알림 팝업 (한 번에 하나, 닫으면 다음 것)
   🔴 2026-12-07 처음 보는 팝업만 떠 있는 카드로 보여 주고, 8초 뒤(또는 대화를 움직이면) 위쪽 얇은 띠로 접어요.
   이미 본 팝업은 처음부터 얇은 띠로 — 대화 맨 위 글을 가리지 않게. 띠를 누르면 다시 펼쳐지고, ✕ 는 이 휴대폰에서 닫기. */
function seenKey(){ return 'dt_pop_seen:' + ROOM(); }
function seen(){ return ls(seenKey()) || []; }
function markSeen(id){ var a = seen(); if (a.indexOf(id) < 0) { a.push(id); ls(seenKey(), a.slice(-50)); } }
var _ppT = null;
function popup(force){
  var old = $('ddPop'); if (old) old.remove();
  var oldB = $('ddPopBar'); if (oldB) oldB.remove();
  clearTimeout(_ppT);
  var o = off();
  if (o.all) return;
  var list = (M && M.popups || []).filter(function(p){ return o.p.indexOf(p.id) < 0; });
  if (!list.length) return;
  var p = list[0];
  function close(){ var o2 = off(); o2.p.push(p.id); setOff(o2); popup(); }
  if (!force && seen().indexOf(p.id) >= 0) {
    var bar = document.createElement('div'); bar.id = 'ddPopBar'; bar.className = 'ppb'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<button class="t" type="button">' + ICON[p.kind] + ' ' + esc(p.body) + (list.length > 1 ? '<small>외 ' + (list.length - 1) + '개</small>' : '') + '</button><button class="x" type="button" aria-label="닫기">✕</button>';
    var at = $('dday'); if (!at || at.hidden) at = document.querySelector('#rep:not([hidden])') || document.querySelector('header.hd');
    at.parentNode.insertBefore(bar, at.nextSibling);
    bar.querySelector('.t').onclick = function(){ popup(true); };
    bar.querySelector('.x').onclick = close;
    return;
  }
  var el = document.createElement('div');
  el.id = 'ddPop'; el.className = 'pp ' + p.kind; el.setAttribute('role', 'status');
  el.innerHTML = '<span class="ic">' + ICON[p.kind] + '</span><span class="tx"><b>' + esc(p.body) + '</b><small>' + esc(p.by || '방장') + ' · ' + esc(DT.when(p.at)) +
    (list.length > 1 ? ' · <span class="more">알림 ' + list.length + '개</span>' : '') + '</small></span><button class="x" type="button">✕ 닫기</button>';
  document.body.appendChild(el);
  /* 위쪽 띠들(머리 · 말투 띠 · D-day 띠) 바로 아래에 */
  var y = 0; ['header.hd', '#rep', '#dday'].forEach(function(q){ var e = document.querySelector(q); if (e && !e.hidden) y = Math.max(y, e.getBoundingClientRect().bottom); });
  if (y) el.style.top = (y + 8) + 'px';
  el.querySelector('.x').onclick = close;
  markSeen(p.id);
  var fold = function(){ if ($('ddPop') === el) popup(); window.removeEventListener('scroll', fold, true); };
  _ppT = setTimeout(fold, 8000);
  setTimeout(function(){ window.addEventListener('scroll', fold, true); }, 1500);
}

/* ☰ 메뉴 칸 */
var _rows = X.menuRows, _wire = X.menuWire2;
X.menuRows = function(){
  var o = off(), n = (M && M.all_ddays || []).length + (M && M.popups || []).length;
  /* 🔴 2026-12-07 야자 · BOSS 방은 공화국 칸을 맨 앞에 */
  var rows = _rows(), top = X.repSec ? X.repSec() : '';
  if (top && rows.indexOf(top) === 0) rows = rows.slice(top.length); else top = '';
  return top + '<span class="sec">📅 D-day · 📣 알림 팝업</span>' +
    (staff() ? '<div class="row"><button class="btn g" type="button" id="mkD">📅 D-day 정하기</button><button class="btn g" type="button" id="mkP">📣 알림 팝업 올리기</button></div>' : '') +
    '<div class="row">' + (n ? '<button class="btn g" type="button" id="mkL">📋 올린 것 목록 보기 (' + n + ')</button>' : '') +
    '<button class="btn g" type="button" id="mkO">' + (o.all ? '👁 D-day · 팝업 다시 보기' : '🙈 이 방 D-day · 팝업 끄기') + '</button></div>' + rows;
};
X.menuWire2 = function(s){
  _wire(s);
  if ($('mkD')) $('mkD').onclick = function(){ s.close(); ddaySheet(); };
  if ($('mkP')) $('mkP').onclick = function(){ s.close(); popSheet(); };
  if ($('mkL')) $('mkL').onclick = function(){ s.close(); listSheet(); };
  if ($('mkO')) $('mkO').onclick = function(){
    var o = off();
    if (o.all) { setOff({ d: [], p: [], all: false }); DT.toast('이 방의 D-day · 알림 팝업을 다시 보여요.'); }
    else { o.all = true; setOff(o); DT.toast('이 방의 D-day · 알림 팝업을 이 휴대폰에서 껐어요.'); }
    s.close(); paint();
  };
};

function todayStr(add){ var d = new Date(Date.now() + 9 * 3600e3 + (add || 0) * 864e5); return d.toISOString().slice(0, 10); }
function ddaySheet(){
  var s = DT.sheet('<h3>📅 D-day 정하기</h3><p class="hint">방 위에 「단체 독일여행 D-3」처럼 남은 날을 보여 줘요. 방마다 3개까지.</p>' +
    '<label>이름 (30자)<input id="dT" maxlength="30" placeholder="예) 단체 독일여행 · 체육대회 · 결혼식"></label>' +
    '<label>날짜<input id="dD" type="date" value="' + todayStr(7) + '"></label>' +
    '<label style="flex-direction:row;align-items:center;gap:8px"><input id="dA" type="checkbox" checked style="width:auto"> 날짜가 지나도 「D+일」로 계속 보이기</label>' +
    '<p class="hint">예) 「우리 모임 시작 D+100」처럼 지난 날을 세고 싶으면 지난 날짜를 고르세요.</p>' +
    '<button class="btn sun" type="button" id="dGo">📅 D-day 올리기</button>');
  $('dT').focus();
  $('dGo').onclick = async function(){
    var r = await DT.rpc('dt_dday_add', { p_room: ROOM(), p_title: $('dT').value, p_day: $('dD').value || null, p_show_after: $('dA').checked });
    if (!r.ok) { DT.toast(DT.errText(r.error)); return; }
    s.close(); var o = off(); o.all = false; setOff(o); await H.loadRoom(); H.newer();
  };
}
function popSheet(){
  var kind = 'info';
  var s = DT.sheet('<h3>📣 알림 팝업 올리기</h3><p class="hint">방에 들어오는 사람에게 작은 팝업으로 보여요. 각자 ✕로 닫을 수 있어요. 대화에도 한 줄 남아요.</p>' +
    '<span class="sec">종류</span><div class="chips" id="pK"><button type="button" data-k="info" class="on">📣 안내</button><button type="button" data-k="sad">🎗 경조사 · 부고</button><button type="button" data-k="joy">🎉 축하</button></div>' +
    '<label>내용 (120자)<textarea id="pB" maxlength="120" rows="3" placeholder="예) 김OO 회원 부친상 — ○○병원 장례식장 3호실, 발인 12월 7일"></textarea></label>' +
    '<span class="sec">보이는 기간</span><div class="chips" id="pDays"><button type="button" data-d="1">1일</button><button type="button" data-d="3" class="on">3일</button><button type="button" data-d="7">7일</button><button type="button" data-d="14">14일</button></div>' +
    '<label style="flex-direction:row;align-items:center;gap:8px"><input id="pPush" type="checkbox" style="width:auto"> 📲 방 사람들 휴대폰에도 알림 보내기</label>' +
    '<p class="hint">켜면 알림을 끈 사람을 빼고 모두에게 휴대폰 알림이 가요. 부고처럼 바로 알려야 할 때 쓰세요.</p>' +
    '<button class="btn sun" type="button" id="pGo">📣 올리기</button>');
  var days = 3;
  function chips(id, attr, set){ s.el.querySelectorAll('#' + id + ' button').forEach(function(b){ b.onclick = function(){ s.el.querySelectorAll('#' + id + ' button').forEach(function(x){ x.classList.remove('on'); }); b.classList.add('on'); set(b.getAttribute(attr)); }; }); }
  chips('pK', 'data-k', function(v){ kind = v; });
  chips('pDays', 'data-d', function(v){ days = +v; });
  $('pGo').onclick = async function(){
    var push = $('pPush').checked;
    var r = await DT.rpc('dt_popup_add', { p_room: ROOM(), p_body: $('pB').value, p_kind: kind, p_days: days, p_push: push });
    if (!r.ok) { DT.toast(DT.errText(r.error)); return; }
    if (push && r.msg) { DT.sb.functions.invoke('dantok-notify', { body: { msg: r.msg } }).catch(function(){}); DT.toast('알림 팝업을 올리고 휴대폰 알림도 보냈어요.'); }
    s.close(); var o = off(); o.all = false; setOff(o); await H.loadRoom(); H.newer();
  };
}
function listSheet(){
  var st = staff(), o = off();
  var s = DT.sheet('<h3>📋 D-day · 알림 팝업</h3><div class="mk">' +
    '<span class="sec">📅 D-day</span>' + ((M.all_ddays || []).map(function(d){
      return '<div class="item"><span><b>' + esc(d.title) + '</b> · ' + esc(d.label) + ' <small style="color:var(--sub)">' + esc(d.day) + (o.d.indexOf(d.id) >= 0 ? ' · 꺼 둠' : '') + '</small></span>' +
        (st ? '<button class="mini red" type="button" data-dd="' + d.id + '">지우기</button>' : '') + '</div>';
    }).join('') || '<p class="hint">없어요.</p>') +
    '<span class="sec">📣 알림 팝업</span>' + ((M.popups || []).map(function(p){
      return '<div class="item"><span>' + ICON[p.kind] + ' ' + esc(p.body) + ' <small style="color:var(--sub)">~' + esc(DT.when(p.until)) + (o.p.indexOf(p.id) >= 0 ? ' · 닫음' : '') + '</small></span>' +
        (st ? '<button class="mini red" type="button" data-pp="' + p.id + '">내리기</button>' : '') + '</div>';
    }).join('') || '<p class="hint">없어요.</p>') + '</div>' +
    '<button class="btn g" type="button" id="mkReset">👁 끈 것 모두 다시 보기</button>');
  s.el.querySelectorAll('[data-dd]').forEach(function(b){ b.onclick = async function(){ var r = await DT.rpc('dt_dday_del', { p_room: ROOM(), p_id: +b.getAttribute('data-dd') }); if (r.ok) { s.close(); await load(); } }; });
  s.el.querySelectorAll('[data-pp]').forEach(function(b){ b.onclick = async function(){ var r = await DT.rpc('dt_popup_del', { p_room: ROOM(), p_id: +b.getAttribute('data-pp') }); if (r.ok) { s.close(); await load(); } }; });
  $('mkReset').onclick = function(){ setOff({ d: [], p: [], all: false }); s.close(); paint(); };
}
})();
