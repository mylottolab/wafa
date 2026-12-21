/* 🎌👑 공화국 앱 첫 화면 (2026-12-04) — yaja/index.html · boss/index.html 이 함께 씁니다.
   window.REP = { kind:'yaja'|'boss', name, sub, … } 를 먼저 정해 두고 불러옵니다.
   내 방(이 앱 종류만) · 방 만들기(dt_create → dt_set_kind) · 초대 코드로 들어가기(?j=코드) */
(function(){
'use strict';
var $ = DT.$, esc = DT.esc, C = window.REP;
try { localStorage.setItem('dt_app', C.kind); } catch (e) {}
Object.assign(DT.ERR, { too_many_rooms: '한 사람이 방을 5개까지 만들 수 있어요.' });
DT.themeBtn($('themeHere'));
var NICK_KEY = 'dt_last_nick';
function lastNick(){ try { return localStorage.getItem(NICK_KEY) || ''; } catch (e) { return ''; } }
function keepNick(n){ try { localStorage.setItem(NICK_KEY, n); } catch (e) {} }
function go(id){ location.href = '../room.html?r=' + encodeURIComponent(id); }

async function loadRooms(){
  var list;
  try { list = await DT.rpc('dt_my'); } catch (e) { $('rooms').innerHTML = '<p class="err">' + esc(DT.errText(e)) + '</p>'; return; }
  list = list.filter(function(r){ return r.kind === C.kind; });
  $('rooms').innerHTML = list.length ? list.map(function(r){
    var l = r.last || {}, pv = l.kind === 'system' ? (l.body || '') : l.kind === 'text' ? (l.body == null ? '지워진 글' : l.body) : l.kind ? '📎 ' + ({ photo: '사진', video: '동영상', voice: '음성 메시지', audio: '음원', file: '파일', poll: '투표', event: '일정', ledger: '회비', lottery: '제비뽑기' }[l.kind] || '') : '';
    if (l.nick && l.kind !== 'system') pv = l.nick + ': ' + pv;
    return '<a class="rm' + (r.live ? '' : ' off') + '" href="../room.html?r=' + encodeURIComponent(r.id) + '">' +
      '<span class="ic">' + (r.owner ? C.ownerIcon : C.icon) + '</span><span class="mid"><b>' + esc(r.name) + ' <small>' + r.count + '명' + (r.owner ? ' · ' + C.ownerWord : '') + '</small></b>' +
      '<span class="pv">' + esc(r.live ? pv : '⏸ 이용 기간이 끝났어요') + '</span></span>' +
      '<span class="rt">' + (l.t ? esc(DT.when(l.t)) : '') + (r.unread ? '<span class="badge">' + (r.unread > 99 ? '99+' : r.unread) + '</span>' : '') + '</span></a>';
  }).join('') : '<p class="empty">' + C.empty + '</p>';
  $('intro').hidden = list.length > 0;
  var mine = $('rooms').closest('section'); if (mine) mine.classList.toggle('rep-empty', !list.length);
}

$('bNew').onclick = function(){
  var s = DT.sheet('<h3>' + C.newTitle + '</h3>' +
    '<label>' + C.roomLabel + '<input id="nName" maxlength="30" placeholder="' + esc(C.roomPh) + '"></label>' +
    '<label>이 방에서 쓸 내 별명<input id="nNick" maxlength="16" placeholder="' + esc(C.nickPh) + '"></label>' +
    '<p class="hint">' + C.newHint + '</p><p class="hint" id="dtTrialHint">처음 만드는 방 하나만 7일 무료예요(한 사람당 한 번). 두 번째 방부터는 만든 뒤 이용권을 사면 바로 열려요. 방장이나 방 사람 누구나 살 수 있어요.</p>' +
    '<p class="err" id="nErr" hidden></p><button class="btn sun" id="nGo" type="button">' + C.newGo + '</button>');
  $('nNick').value = lastNick(); $('nName').focus();
  $('nGo').onclick = async function(){
    var b = this; b.disabled = true; $('nErr').hidden = true;
    try {
      var r = await DT.rpc('dt_create', { p_name: $('nName').value, p_nick: $('nNick').value, p_ends_on: null, p_away_days: 60 });
      if (!r.ok) throw r.error;
      var k = await DT.rpc('dt_set_kind', { p_room: r.id, p_kind: C.kind });
      if (!k.ok) throw k.error;
      keepNick($('nNick').value.trim()); go(r.id);
    } catch (e) { $('nErr').textContent = DT.errText(e); $('nErr').hidden = false; b.disabled = false; }
  };
};

$('bCode').onclick = function(){
  var s = DT.sheet('<h3>🔑 초대 코드로 들어가기</h3><label>초대 코드 6자리<input id="cCode" class="code" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABC123"></label>' +
    '<p class="err" id="cErr" hidden></p><button class="btn" id="cGo" type="button">다음</button>');
  $('cCode').focus();
  $('cGo').onclick = function(){
    var c = $('cCode').value.replace(/\s/g, '').toUpperCase();
    if (c.length !== 6) { $('cErr').textContent = '코드 6자리를 넣어 주세요.'; $('cErr').hidden = false; return; }
    s.close(); joinCard(c);
  };
};

async function joinCard(code){
  var box = $('join'); box.hidden = false; box.innerHTML = '<p>방을 찾는 중…</p>'; window.scrollTo(0, 0);
  document.body.classList.add('rep-joining');   /* 🔴 2026-12-07 초대 링크로 오면 초대 카드만 (큰 소개 띠 · 설명 숨김) */
  var p, kind = null;
  try { p = await DT.rpc('dt_peek', { p_code: code }); kind = await DT.rpc('dt_kind_of', { p_code: code }); } catch (e) { box.innerHTML = '<p class="err">' + esc(DT.errText(e)) + '</p>'; return; }
  if (!p.ok) { box.innerHTML = '<h2>🔑 초대</h2><p class="err">' + esc(DT.errText(p.error)) + '</p>'; return; }
  if (p.joined) { go(p.id); return; }
  var other = kind && kind !== C.kind ? '<p class="hint">ℹ 이 방은 ' + (kind === 'yaja' ? '야자타임공화국' : kind === 'boss' ? 'BOSS공화국' : '일반 단톡방') + ' 방이에요. 그래도 여기서 들어갈 수 있어요.</p>' : '';
  box.innerHTML = '<h2>' + C.icon + ' 「' + esc(p.name) + '」에 초대받았어</h2><p>' + C.joinLine.replace('{n}', p.count) + '</p>' + other +
    (p.full ? '<p class="err">방이 꽉 찼어요.</p>' : p.waiting ? '<p>🚪 들어오기 신청을 보냈어요. 방장이 받아 주면 들어갈 수 있어요.</p>' :
      '<label>이 방에서 쓸 내 별명<input id="jNick" maxlength="16" placeholder="' + esc(C.nickPh) + '"></label>' +
      (p.join_q ? '<label>방장 질문: ' + esc(p.join_q) + '<input id="jAns" maxlength="200"></label>' : '') +
      '<p class="err" id="jErr" hidden></p><button class="btn sun" id="jGo" type="button">' + (p.approval ? '들어오기 신청' : C.joinGo) + '</button>');
  if (p.full || p.waiting) return;
  $('jNick').value = lastNick();
  $('jGo').onclick = async function(){
    var b = this; b.disabled = true; $('jErr').hidden = true;
    try {
      var r = await DT.rpc('dt_join2', { p_code: code, p_nick: $('jNick').value, p_answer: $('jAns') ? $('jAns').value : null });
      if (!r.ok && r.error === 'pending') { keepNick($('jNick').value.trim()); b.textContent = '✔ 신청했어요'; $('jErr').textContent = DT.errText('pending'); $('jErr').hidden = false; return; }
      if (!r.ok) throw r.error;
      keepNick($('jNick').value.trim()); go(r.id);
    } catch (e) { $('jErr').textContent = DT.errText(e); $('jErr').hidden = false; b.disabled = false; }
  };
}

/* 🔴 2026-12-07 웹으로 온 분께만 앱 받기 단추 (앱 안에서는 숨김). 주소는 각 앱 index.html 의 REP.appstore · REP.play */
(function(){
  try {
    if (DT.isApp() || !(C.appstore || C.play)) return;
    var box = $('dtStore'); if (!box) return;
    var btn = function(href, icon, top, name){ return '<a href="' + href + '" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:#111;color:#fff;text-decoration:none;font-weight:800;min-width:0"><span style="font-size:22px;line-height:1" aria-hidden="true">' + icon + '</span><span style="min-width:0"><small style="display:block;font-size:11px;opacity:.8;font-weight:600">' + top + '</small><span style="font-size:15px;white-space:nowrap">' + name + '</span></span></a>'; };
    box.innerHTML = (C.appstore ? btn(C.appstore, '📱', '아이폰 · 아이패드', 'App Store') : '') + (C.play ? btn(C.play, '▶', '안드로이드', 'Google Play') : '');
    box.style.cssText = 'display:grid;grid-template-columns:' + (C.appstore && C.play ? '1fr 1fr' : '1fr') + ';gap:8px';
    box.hidden = false;
  } catch (e) {}
})();

$('bRestore').onclick = function(){ DT.restoreSheet(function(){ loadRooms(); }); };
var j = new URLSearchParams(location.search).get('j');
if (j) { history.replaceState(null, '', location.pathname); joinCard(j.toUpperCase()); }
loadRooms();
document.addEventListener('visibilitychange', function(){ if (!document.hidden) loadRooms(); });
})();
