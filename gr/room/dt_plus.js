/* 단톡방 확장 화면 (2026-12-04)
   공감 · 투표 · @멘션 · 글 고정 · 부방장 · 모아보기 · 일정 · 링크 미리보기
   · 글 번역 · 회비 장부 · 출석 체크 · 제비뽑기/사다리/룰렛 · 들어오기 질문/승인 · 예약 메시지 · 대화 내보내기
   room.html 이 DTX.init({...}) 으로 방 안쪽 함수들을 넘겨 주고, 여기서 카드 · 메뉴를 그립니다. 서버: 30_dantok_plus.sql */
(function(){
'use strict';
var $ = DT.$, esc = DT.esc, EN = !!(window.DTI && DTI.en);
function L(k, e){ return EN ? e : k; }
var H = null, X = window.DTX = {};
var REACTS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
X.init = function(h){ H = h; };
function R(){ return H.R(); }
function ROOM(){ return H.room(); }
function find(id){ return H.msgs().find(function(x){ return x.id === id; }); }
async function call(fn, args){ var r = await DT.rpc(fn, args); if (!r.ok) { DT.toast(DT.errText(r.error)); return null; } return r; }
function done(){ H.reload(); H.ping('change'); }
function posted(r){ if (!r) return; H.newer().then(function(){ var l = $('list'); l.scrollTop = l.scrollHeight; }); H.after(r.id); }
function fmt(t){ var d = new Date(t); return d.toLocaleDateString(EN ? 'en-US' : 'ko-KR', { month: 'long', day: 'numeric', weekday: 'short' }) + ' ' + d.toLocaleTimeString(EN ? 'en-US' : 'ko-KR', { hour: 'numeric', minute: '2-digit' }); }
function won(n){ return (+n || 0).toLocaleString('ko-KR') + L('원', ' KRW'); }
function localDT(d){ var z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 16); }
DT.ERR.need_answer = L('방장이 정한 질문에 답해 주세요.', 'Please answer the room question.');
DT.ERR.pending = L('들어오기 신청을 보냈어요. 방장 · 부방장이 받아 주면 들어갈 수 있어요.', 'Request sent. You can enter once the host accepts.');
DT.ERR.closed = L('마감됐어요.', 'Closed.'); DT.ERR.opts = L('보기는 2~10개(제비뽑기는 2~30개)로 적어 주세요.', 'Add 2–10 options.');
DT.ERR.one = L('하나만 고를 수 있어요.', 'Pick one.'); DT.ERR.pin_full = L('고정은 5개까지예요. 하나를 풀고 다시 해 주세요.', 'Up to 5 pins.');
DT.ERR.admin_full = L('부방장은 3명까지예요.', 'Up to 3 co-hosts.'); DT.ERR.already = L('오늘은 이미 출석했어요.', 'Already checked in today.');
DT.ERR.sched_full = L('예약은 방마다 10개까지예요.', 'Up to 10 scheduled messages.'); DT.ERR.not_owner = L('방장 · 부방장만 할 수 있어요.', 'Host only.');
DT.ERR.limit = L('오늘 번역을 많이 썼어요. 내일 다시 해 주세요.', 'Daily translation limit reached.'); DT.ERR.results = L('사람 수와 결과 수를 같게 적어 주세요.', 'Results must match people.');
DT.ERR.n = L('뽑을 수를 다시 적어 주세요.', 'Check the number to pick.'); DT.ERR.amount = L('금액을 다시 적어 주세요.', 'Check the amount.');

/* ── 글 안의 @별명 굵게 ───────────────────────────────────────── */
X.at = function(html){
  var r = R(); if (!r) return html;
  var nicks = r.members.map(function(m){ return esc(m.nick); }).sort(function(a, b){ return b.length - a.length; });
  return html.replace(/@([^\s@<]{1,16})/g, function(all, w){
    if (/^(모두|all)$/.test(w)) return '<b class="at">' + all + '</b>';
    for (var i = 0; i < nicks.length; i++) if (w.indexOf(nicks[i]) === 0) return '<b class="at">@' + nicks[i] + '</b>' + w.slice(nicks[i].length);
    return all;
  });
};

/* ── 카드: 투표 · 일정 · 회비 · 제비뽑기 ─────────────────────────────── */
X.card = function(g){
  var m = g.meta || {}, x = g.x || {};
  if (g.kind === 'poll') {
    var tot = (x.counts || []).reduce(function(a, b){ return a + b; }, 0), mine = x.mine || [];
    return '<div class="b card" data-id="' + g.id + '"><div class="ch">📊 ' + L('투표', 'Poll') + (m.multi ? ' · ' + L('여러 개 고르기', 'multi') : '') + (m.anon ? ' · ' + L('익명', 'anonymous') : '') + '</div>' +
      '<div class="ct">' + esc(g.body) + '</div>' +
      (m.opts || []).map(function(o, i){ var c = (x.counts || [])[i] || 0, p = tot ? Math.round(c / tot * 100) : 0, on = mine.indexOf(i) >= 0;
        return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-x="vote" data-mid="' + g.id + '" data-i="' + i + '"' + (x.closed ? ' disabled' : '') + '><i style="width:' + p + '%"></i><span>' + (on ? '✔ ' : '') + esc(o) + '</span><b>' + c + '</b></button>'; }).join('') +
      '<div class="cf">' + L(x.voters + '명 참여', x.voters + ' voted') + (x.closed ? ' · <b>' + L('마감', 'closed') + '</b>' : m.closes ? ' · ' + esc(fmt(m.closes)) + L(' 마감', ' close') : '') +
      (!m.anon ? ' · <a data-x="pollwho" data-mid="' + g.id + '">' + L('누가 골랐나', 'who') + '</a>' : '') +
      (!x.closed && (g.mine || (R() && R().staff)) ? ' · <a data-x="pollclose" data-mid="' + g.id + '">' + L('마감하기', 'close') + '</a>' : '') + '</div></div>';
  }
  if (g.kind === 'event') {
    var past = new Date(m.at) < new Date(), a = x.mine;
    return '<div class="b card" data-id="' + g.id + '"><div class="ch">📅 ' + L('일정', 'Event') + '</div><div class="ct">' + esc(g.body) + '</div>' +
      '<div class="cl">🕒 ' + esc(fmt(m.at)) + '</div>' + (m.place ? '<div class="cl">📍 ' + esc(m.place) + '</div>' : '') +
      '<div class="rs">' + [['yes', L('참석', 'Going'), x.yes], ['maybe', L('미정', 'Maybe'), x.maybe], ['no', L('불참', 'No'), x.no]].map(function(v){
        return '<button type="button" data-x="rsvp" data-mid="' + g.id + '" data-a="' + v[0] + '" class="' + (a === v[0] ? 'on' : '') + '"' + (past ? ' disabled' : '') + '>' + v[1] + ' ' + (v[2] || 0) + '</button>'; }).join('') + '</div>' +
      '<div class="cf">' + (past ? L('지난 일정', 'Past') + ' · ' : m.remind ? '⏰ ' + L('미리 알림', 'Reminder') + ' · ' : '') + '<a data-x="rsvpwho" data-mid="' + g.id + '">' + L('명단', 'List') + '</a></div></div>';
  }
  if (g.kind === 'ledger') {
    var pct = x.members ? Math.round(x.paid / x.members * 100) : 0;
    return '<div class="b card" data-id="' + g.id + '"><div class="ch">💰 ' + L('회비 · 정산', 'Dues') + '</div><div class="ct">' + esc(g.body) + '</div>' +
      '<div class="cl"><b>' + esc(won(m.amount)) + '</b>' + (m.due ? ' · ' + esc(m.due) + L('까지', ' due') : '') + '</div>' +
      '<div class="pb"><i style="width:' + pct + '%"></i></div><div class="cf">' + L('낸 사람 ' + x.paid + ' / ' + x.members + '명 · 확인 ' + x.ok, x.paid + '/' + x.members + ' paid · ' + x.ok + ' confirmed') + '</div>' +
      '<div class="rs"><button type="button" data-x="paid" data-mid="' + g.id + '" class="' + (x.mine ? 'on' : '') + '">' + (x.mine === 'ok' ? '✅ ' + L('확인됨', 'Confirmed') : x.mine ? '✔ ' + L('냈어요 (취소)', 'Paid (undo)') : L('냈어요', 'I paid')) + '</button>' +
      '<button type="button" data-x="ledger" data-mid="' + g.id + '">' + L('명단 · 확인', 'List') + '</button></div>' +
      '<div class="cf">' + L('돈은 앱에서 오가지 않아요. 계좌 · 송금은 직접 확인하세요.', 'No money moves in the app.') + '</div></div>';
  }
  if (g.kind === 'lottery') {
    var o = m.out, res;
    if (m.type === 'ladder') res = (o || []).map(function(p){ return '<div class="cl">' + esc(p[0]) + ' → <b>' + esc(p[1]) + '</b></div>'; }).join('');
    else if (m.type === 'pick') res = '<div class="ct big">🎉 ' + (o || []).map(esc).join(', ') + '</div>';
    else res = '<div class="ct big">🎯 ' + esc(o) + '</div>';
    return '<div class="b card" data-id="' + g.id + '"><div class="ch">' + esc(g.body) + ' · ' + (m.items || []).length + L('개 중', ' items') + '</div>' + res +
      '<div class="cf">' + L('결과는 서버가 정해서 아무도 바꿀 수 없어요.', 'Picked by the server.') + '</div></div>';
  }
  return null;
};

/* ── 공감 줄 · 링크 미리보기 ─────────────────────────────────────── */
X.under = function(g){
  if (g.deleted) return '';
  var h = '';
  if (g.reacts) h += '<div class="rx">' + Object.keys(g.reacts).map(function(e){ return '<button type="button" data-x="react" data-mid="' + g.id + '" data-e="' + e + '" class="' + (g.my_react === e ? 'on' : '') + '">' + e + ' ' + g.reacts[e] + '</button>'; }).join('') + '</div>';
  if (g.kind === 'text' && !g.exp) { var u = (String(g.body || '').match(/https?:\/\/[^\s<]+/) || [])[0]; if (u && !/youtu\.?be/.test(u)) h += '<a class="lp" data-lp="' + esc(u) + '" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer" hidden></a>'; }
  return h;
};
var LP = {};
X.after = function(){
  document.querySelectorAll('a.lp[data-lp]').forEach(function(a){
    var u = a.getAttribute('data-lp'); var v = LP[u];
    function paint(p){ if (!p || !p.ok) return; a.innerHTML = (p.image ? '<img alt="" loading="lazy" src="' + esc(p.image) + '">' : '') + '<span><small>' + esc(p.site || '') + '</small><b>' + esc(p.title || '') + '</b>' + (p.descr ? '<em>' + esc(p.descr) + '</em>' : '') + '</span>'; a.hidden = false; }
    if (v && v.then) v.then(paint); else if (v) paint(v);
    else LP[u] = DT.sb.functions.invoke('dantok-link', { body: { url: u } }).then(function(r){ LP[u] = r.data || { ok: false }; return LP[u]; }).catch(function(){ LP[u] = { ok: false }; return LP[u]; }).then(function(p){ paint(p); return p; });
  });
  paintPins();
};

/* ── 카드 · 공감 단추 누르기 ──────────────────────────────────────── */
document.addEventListener('click', async function(e){
  var b = e.target.closest('[data-x]'); if (!b || !$('inner').contains(b)) return;
  e.preventDefault(); e.stopPropagation();
  var g = find(+b.getAttribute('data-mid')); if (!g) return;
  var k = b.getAttribute('data-x');
  if (k === 'react') { var em = b.getAttribute('data-e'); if (await call('dt_react', { p_room: ROOM(), p_msg: g.id, p_emoji: g.my_react === em ? null : em })) done(); }
  if (k === 'vote') {
    var i = +b.getAttribute('data-i'), mine = (g.x.mine || []).slice();
    if (g.meta.multi) { var at = mine.indexOf(i); if (at >= 0) mine.splice(at, 1); else mine.push(i); } else mine = mine[0] === i ? [] : [i];
    if (await call('dt_poll_vote', { p_room: ROOM(), p_msg: g.id, p_opts: mine })) done();
  }
  if (k === 'pollclose' && await call('dt_poll_close', { p_room: ROOM(), p_msg: g.id })) done();
  if (k === 'pollwho') { var w = await call('dt_poll_who', { p_room: ROOM(), p_msg: g.id }); if (w) whoSheet('📊 ' + esc(g.body), g.meta.opts.map(function(o, i){ return [o, w.list.filter(function(v){ return v.opt === i; }).map(function(v){ return v.nick; })]; })); }
  if (k === 'rsvp') { var a = b.getAttribute('data-a'); if (await call('dt_rsvp_set', { p_room: ROOM(), p_msg: g.id, p_ans: g.x.mine === a ? null : a })) done(); }
  if (k === 'rsvpwho') { var r2 = await call('dt_rsvp_who', { p_room: ROOM(), p_msg: g.id }); if (r2) whoSheet('📅 ' + esc(g.body), [['yes', L('참석', 'Going')], ['maybe', L('미정', 'Maybe')], ['no', L('불참', 'No')]].map(function(v){ return [v[1], r2.list.filter(function(x){ return x.ans === v[0]; }).map(function(x){ return x.nick; })]; })); }
  if (k === 'paid') { if (await call('dt_ledger_mark', { p_room: ROOM(), p_msg: g.id, p_user: R().me_id, p_state: g.x.mine ? null : 'paid' })) done(); }
  if (k === 'ledger') ledgerSheet(g);
}, true);
function whoSheet(title, groups){
  DT.sheet('<h3>' + title + '</h3>' + groups.map(function(gr){ return '<span class="sec">' + esc(gr[0]) + ' · ' + gr[1].length + '</span><p class="hint">' + (gr[1].length ? gr[1].map(esc).join(', ') : '-') + '</p>'; }).join(''));
}
async function ledgerSheet(g){
  var r = await call('dt_ledger_list', { p_room: ROOM(), p_msg: g.id }); if (!r) return;
  var boss = R().staff || g.mine;
  var s = DT.sheet('<h3>💰 ' + esc(g.body) + ' · ' + esc(won(g.meta.amount)) + '</h3><div class="res">' + r.list.map(function(m){
    var st = m.state === 'ok' ? '✅ ' + L('확인', 'OK') : m.state === 'paid' ? '✔ ' + L('냈다고 표시', 'marked') : '— ' + L('아직', 'not yet');
    return '<div class="item"><span class="nm">' + esc(m.nick) + ' <small style="color:var(--sub)">' + st + '</small></span>' + (boss ? '<button class="mini" type="button" data-u="' + m.uid + '" data-s="' + (m.state === 'ok' ? '' : 'ok') + '">' + (m.state === 'ok' ? L('확인 취소', 'undo') : L('확인', 'confirm')) + '</button>' : '') + '</div>'; }).join('') + '</div>' +
    '<p class="hint">' + L('방장 · 부방장 · 글쓴이가 「확인」을 누르면 ✅로 바뀌어요.', 'Host or poster can confirm.') + '</p>');
  s.el.querySelectorAll('[data-u]').forEach(function(b){ b.onclick = async function(){ if (await call('dt_ledger_mark', { p_room: ROOM(), p_msg: g.id, p_user: b.getAttribute('data-u'), p_state: b.getAttribute('data-s') || null })) { s.close(); done(); ledgerSheet(g); } }; });
}

/* ── 글 메뉴 위쪽: 공감 · 번역 · 고정 ─────────────────────────────── */
X.menuTop = function(g){
  var r = R();
  return (r.live ? '<div class="rxbar">' + REACTS.map(function(e){ return '<button type="button" data-re="' + e + '" class="' + (g.my_react === e ? 'on' : '') + '">' + e + '</button>'; }).join('') + '</div>' : '') +
    (g.reacts ? '<button class="btn g" type="button" id="mWho">👀 ' + L('공감한 사람', 'Reactions') + '</button>' : '') +
    (g.kind === 'text' && !g.mine ? '<button class="btn g" type="button" id="mTr">🌐 ' + L('번역', 'Translate') + '</button><div id="mTrOut" class="trout" hidden></div>' : '') +
    (r.staff && !g.exp ? '<button class="btn g" type="button" id="mPin">📌 ' + (g.pinned ? L('고정 풀기', 'Unpin') : L('위에 고정', 'Pin')) + '</button>' : '');
};
X.menuWire = function(g, s){
  s.el.querySelectorAll('[data-re]').forEach(function(b){ b.onclick = async function(){ var e = b.getAttribute('data-re'); s.close(); if (await call('dt_react', { p_room: ROOM(), p_msg: g.id, p_emoji: g.my_react === e ? null : e })) done(); }; });
  if ($('mWho')) $('mWho').onclick = async function(){ var r = await call('dt_react_who', { p_room: ROOM(), p_msg: g.id }); if (!r) return; s.close(); whoSheet(L('공감한 사람', 'Reactions'), REACTS.map(function(e){ return [e, r.list.filter(function(x){ return x.emoji === e; }).map(function(x){ return x.nick; })]; }).filter(function(x){ return x[1].length; })); };
  if ($('mPin')) $('mPin').onclick = async function(){ s.close(); if (await call('dt_pin', { p_room: ROOM(), p_msg: g.id, p_on: !g.pinned })) { await H.loadRoom(); done(); H.ping('room'); } };
  if ($('mTr')) $('mTr').onclick = function(){ trPick(g, s); };
};
var TL = [['ko', '한국어'], ['en', 'English'], ['ja', '日本語'], ['zh', '中文'], ['vi', 'Tiếng Việt'], ['th', 'ไทย'], ['id', 'Indonesia'], ['tl', 'Filipino'], ['es', 'Español'], ['ru', 'Русский'], ['mn', 'Монгол'], ['uz', 'Oʻzbek'], ['ne', 'नेपाली'], ['km', 'ខ្មែរ'], ['my', 'မြန်မာ'], ['fr', 'Français'], ['de', 'Deutsch']];
function trLang(){ try { return localStorage.getItem('dt_tr_lang') || (EN ? 'en' : 'ko'); } catch (e) { return EN ? 'en' : 'ko'; } }
async function trPick(g, s){
  var o = $('mTrOut'); o.hidden = false;
  o.innerHTML = '<select id="trL">' + TL.map(function(l){ return '<option value="' + l[0] + '"' + (l[0] === trLang() ? ' selected' : '') + '>' + l[1] + '</option>'; }).join('') + '</select><div id="trT" class="hint">…</div>';
  async function go(){
    var lang = $('trL').value; try { localStorage.setItem('dt_tr_lang', lang); } catch (e) {}
    $('trT').textContent = L('번역하는 중…', 'Translating…');
    try { var r = await DT.sb.functions.invoke('dantok-translate', { body: { room: ROOM(), msg: g.id, lang: lang } }); var d = r.data || {};
      if (!d.ok) throw d.error || 'server'; $('trT').innerHTML = '<b>' + esc(d.text) + '</b><br><small>' + L('AI 번역 · 틀릴 수 있어요', 'AI translation') + '</small>';
    } catch (e) { $('trT').textContent = DT.errText(typeof e === 'string' ? e : 'server'); }
  }
  $('trL').onchange = go; go();
}

/* ── 고정 글 띠 ─────────────────────────────────────────────────── */
function paintPins(){
  var r = R(), el = $('pins'); if (!el || !r) return;
  var p = r.pins || []; el.hidden = !p.length; if (!p.length) return;
  el.innerHTML = '<b>📌</b><span>' + esc((p[0].kind === 'poll' ? '📊 ' : p[0].kind === 'event' ? '📅 ' : p[0].kind === 'ledger' ? '💰 ' : '') + (p[0].body || '')) + '</span>' + (p.length > 1 ? '<small>+' + (p.length - 1) + '</small>' : '');
  el.onclick = function(){
    if (p.length === 1) return H.jump(p[0].id);
    var s = DT.sheet('<h3>📌 ' + L('고정 글', 'Pinned') + '</h3><div class="res">' + p.map(function(x){ return '<button type="button" data-go="' + x.id + '">' + esc(x.body || '') + '<small>' + esc(x.nick || '') + '</small></button>'; }).join('') + '</div>');
    s.el.querySelectorAll('[data-go]').forEach(function(b){ b.onclick = function(){ s.close(); H.jump(+b.getAttribute('data-go')); }; });
  };
}
X.pins = paintPins;

/* ── @멘션 고르기 ──────────────────────────────────────────────── */
X.mention = function(T){
  var box = $('ment'); if (!box) return;
  var v = T.value.slice(0, T.selectionStart || T.value.length), m = v.match(/@([^\s@]{0,16})$/);
  if (!m || !R()) { box.hidden = true; return; }
  var q = m[1], list = R().members.filter(function(x){ return !x.me && x.nick.indexOf(q) >= 0; }).slice(0, 8);
  if (R().staff && ('모두'.indexOf(q) === 0 || 'all'.indexOf(q) === 0)) list.unshift({ nick: EN ? 'all' : '모두', all: true });
  if (!list.length) { box.hidden = true; return; }
  box.innerHTML = list.map(function(x){ return '<button type="button" data-n="' + esc(x.nick) + '">' + (x.all ? '📣 ' : '@') + esc(x.nick) + '</button>'; }).join('');
  box.hidden = false;
  box.querySelectorAll('[data-n]').forEach(function(b){ b.onclick = function(){ var s = T.selectionStart || T.value.length, pre = v.slice(0, v.length - m[0].length); T.value = pre + '@' + b.getAttribute('data-n') + ' ' + T.value.slice(s); T.focus(); T.selectionStart = T.selectionEnd = pre.length + b.getAttribute('data-n').length + 2; box.hidden = true; T.dispatchEvent(new Event('input')); }; });
};

/* ── ＋ 보내기 메뉴에 더할 줄 ──────────────────────────────────────── */
X.plusRows = function(){
  return '<div class="row"><button class="btn g" type="button" id="xPoll">📊 ' + L('투표', 'Poll') + '</button><button class="btn g" type="button" id="xEvent">📅 ' + L('일정', 'Event') + '</button></div>' +
    '<div class="row"><button class="btn g" type="button" id="xLedger">💰 ' + L('회비 · 정산', 'Dues') + '</button><button class="btn g" type="button" id="xLot">🎲 ' + L('제비뽑기 · 사다리', 'Draw lots') + '</button></div>' +
    '<div class="row"><button class="btn g" type="button" id="xSched">⏰ ' + L('예약 메시지', 'Schedule') + '</button><button class="btn g" type="button" id="xCheck">✅ ' + L('출석 체크', 'Check-in') + '</button></div>';
};
X.plusWire = function(s){
  [['xPoll', pollSheet], ['xEvent', eventSheet], ['xLedger', ledgerNew], ['xLot', lotSheet], ['xSched', schedSheet], ['xCheck', checkSheet]].forEach(function(p){ $(p[0]).onclick = function(){ s.close(); p[1](); }; });
};
function pollSheet(){
  var s = DT.sheet('<h3>📊 ' + L('투표 만들기', 'New poll') + '</h3><label>' + L('질문', 'Question') + '<input id="pq" maxlength="100" placeholder="' + L('예) 모임 날짜 언제가 좋아요?', 'e.g. Which day works?') + '"></label>' +
    '<div id="po"></div><button class="btn g" type="button" id="pAdd">＋ ' + L('보기 더하기', 'Add option') + '</button>' +
    '<label class="ck"><input type="checkbox" id="pMulti"> ' + L('여러 개 고를 수 있게', 'Allow multiple') + '</label><label class="ck"><input type="checkbox" id="pAnon"> ' + L('누가 골랐는지 숨기기', 'Anonymous') + '</label>' +
    '<label>' + L('마감', 'Closes') + '<select id="pH"><option value="">' + L('없음', 'Never') + '</option><option value="1">1' + L('시간 뒤', 'h') + '</option><option value="24" selected>' + L('하루 뒤', '1 day') + '</option><option value="72">' + L('3일 뒤', '3 days') + '</option><option value="168">' + L('일주일 뒤', '1 week') + '</option></select></label>' +
    '<button class="btn sun" type="button" id="pGo">' + L('올리기', 'Post') + '</button>');
  function add(v){ if ($('po').children.length >= 10) return; var i = document.createElement('input'); i.maxLength = 60; i.placeholder = L('보기 ', 'Option ') + ($('po').children.length + 1); if (v) i.value = v; $('po').appendChild(i); }
  add(); add(); $('pAdd').onclick = function(){ add(); }; $('pq').focus();
  $('pGo').onclick = async function(){ var opts = Array.from($('po').children).map(function(i){ return i.value.trim(); }).filter(Boolean);
    var r = await call('dt_poll_new', { p_room: ROOM(), p_q: $('pq').value, p_opts: opts, p_multi: $('pMulti').checked, p_anon: $('pAnon').checked, p_hours: $('pH').value ? +$('pH').value : null }); if (r) { s.close(); posted(r); } };
}
function eventSheet(){
  var d = new Date(Date.now() + 864e5); d.setMinutes(0, 0, 0); d.setHours(19);
  var s = DT.sheet('<h3>📅 ' + L('일정 만들기', 'New event') + '</h3><label>' + L('무엇', 'What') + '<input id="eT" maxlength="60" placeholder="' + L('예) 12월 송년회', 'e.g. Year-end dinner') + '"></label>' +
    '<label>' + L('언제', 'When') + '<input id="eAt" type="datetime-local" value="' + localDT(d) + '"></label><label>' + L('어디 (선택)', 'Where (optional)') + '<input id="eP" maxlength="80"></label>' +
    '<label>' + L('미리 알림', 'Reminder') + '<select id="eR"><option value="">' + L('없음', 'None') + '</option><option value="30">30' + L('분 전', ' min') + '</option><option value="60" selected>1' + L('시간 전', ' hour') + '</option><option value="1440">' + L('하루 전', '1 day') + '</option></select></label>' +
    '<p class="hint">' + L('알림 시간에 방에 「⏰ 일정 알림」 글이 올라가고 모두에게 알림이 가요.', 'A reminder is posted to the room.') + '</p><button class="btn sun" type="button" id="eGo">' + L('올리기', 'Post') + '</button>');
  $('eT').focus();
  $('eGo').onclick = async function(){ if (!$('eAt').value) return; var r = await call('dt_event_new', { p_room: ROOM(), p_title: $('eT').value, p_at: new Date($('eAt').value).toISOString(), p_place: $('eP').value, p_remind_min: $('eR').value ? +$('eR').value : null }); if (r) { s.close(); posted(r); } };
}
function ledgerNew(){
  var s = DT.sheet('<h3>💰 ' + L('회비 · 정산', 'Dues') + '</h3><label>' + L('무엇', 'For') + '<input id="lT" maxlength="60" placeholder="' + L('예) 12월 회비 · 송년회 1/N', 'e.g. December dues') + '"></label>' +
    '<label>' + L('1인 금액 (원)', 'Amount per person') + '<input id="lA" type="number" inputmode="numeric" min="0"></label><label>' + L('언제까지 (선택)', 'Due (optional)') + '<input id="lD" type="date"></label>' +
    '<p class="hint">' + L('돈은 앱에서 오가지 않아요. 누가 냈는지만 표시하는 장부예요. 계좌번호를 올릴 때는 꼭 직접 확인하세요.', 'Tracking only — no money moves in the app.') + '</p><button class="btn sun" type="button" id="lGo">' + L('올리기', 'Post') + '</button>');
  $('lT').focus();
  $('lGo').onclick = async function(){ var r = await call('dt_ledger_new', { p_room: ROOM(), p_title: $('lT').value, p_amount: Math.round(+$('lA').value || 0), p_due: $('lD').value || null }); if (r) { s.close(); posted(r); } };
}
function lotSheet(){
  var names = R().members.map(function(m){ return m.nick; }).join('\n');
  var s = DT.sheet('<h3>🎲 ' + L('제비뽑기 · 사다리 · 룰렛', 'Draw lots') + '</h3><div class="row"><button class="btn" type="button" data-t="pick">🎲 ' + L('제비뽑기', 'Pick') + '</button><button class="btn g" type="button" data-t="ladder">🪜 ' + L('사다리', 'Ladder') + '</button><button class="btn g" type="button" data-t="roulette">🎡 ' + L('룰렛', 'Roulette') + '</button></div>' +
    '<label id="ltL">' + L('누구 / 무엇 (한 줄에 하나)', 'People / items (one per line)') + '<textarea id="ltI" rows="5"></textarea></label><button class="btn g" type="button" id="ltAll" style="padding:8px">👥 ' + L('방 사람 모두 넣기', 'Add everyone') + '</button>' +
    '<label id="ltRL" hidden>' + L('결과 (사람 수만큼, 한 줄에 하나)', 'Results (same count)') + '<textarea id="ltR" rows="5" placeholder="' + L('커피 사기\n면제\n면제', 'Buys coffee\nFree\nFree') + '"></textarea></label>' +
    '<label id="ltNL">' + L('몇 명 뽑기', 'How many') + '<input id="ltN" type="number" min="1" value="1" inputmode="numeric"></label><button class="btn sun" type="button" id="ltGo">' + L('돌리기', 'Go') + '</button>');
  var T = 'pick';
  s.el.querySelectorAll('[data-t]').forEach(function(b){ b.onclick = function(){ T = b.getAttribute('data-t'); s.el.querySelectorAll('[data-t]').forEach(function(x){ x.className = 'btn' + (x === b ? '' : ' g'); }); $('ltRL').hidden = T !== 'ladder'; $('ltNL').hidden = T !== 'pick'; }; });
  $('ltAll').onclick = function(){ $('ltI').value = names; };
  $('ltGo').onclick = async function(){ var lines = function(id){ return $(id).value.split('\n').map(function(x){ return x.trim(); }).filter(Boolean); };
    var r = await call('dt_lottery', { p_room: ROOM(), p_type: T, p_items: lines('ltI'), p_results: T === 'ladder' ? lines('ltR') : null, p_n: Math.round(+$('ltN').value || 1) }); if (r) { s.close(); posted(r); } };
}
async function schedSheet(){
  var d = new Date(Date.now() + 3600e3); d.setMinutes(0, 0, 0);
  var r = await call('dt_sched_list', { p_room: ROOM() }); if (!r) return;
  var s = DT.sheet('<h3>⏰ ' + L('예약 메시지', 'Scheduled message') + '</h3><label>' + L('보낼 글', 'Message') + '<textarea id="sB" rows="3" maxlength="2000"></textarea></label>' +
    '<label>' + L('보낼 때', 'Send at') + '<input id="sAt" type="datetime-local" value="' + localDT(d) + '"></label><button class="btn sun" type="button" id="sGo">' + L('예약하기', 'Schedule') + '</button>' +
    '<span class="sec">' + L('내 예약', 'My scheduled') + ' · ' + r.list.length + '</span><div class="res">' + (r.list.length ? r.list.map(function(x){ return '<div class="item"><span class="nm">' + esc(x.body.slice(0, 40)) + '<br><small style="color:var(--sub)">' + esc(fmt(x.at)) + '</small></span><button class="mini red" type="button" data-del="' + x.id + '">' + L('취소', 'Cancel') + '</button></div>'; }).join('') : '<p class="hint">-</p>') + '</div>' +
    '<p class="hint">' + L('정한 시간에 내 이름으로 올라가고 알림이 가요. 60일 안, 10개까지.', 'Posted under your name at that time.') + '</p>');
  $('sB').focus();
  $('sGo').onclick = async function(){ if (!$('sAt').value) return; var x = await call('dt_sched_add', { p_room: ROOM(), p_body: $('sB').value, p_at: new Date($('sAt').value).toISOString() }); if (x) { s.close(); DT.toast(L('예약했어요.', 'Scheduled.')); } };
  s.el.querySelectorAll('[data-del]').forEach(function(b){ b.onclick = async function(){ await DT.rpc('dt_sched_del', { p_id: +b.getAttribute('data-del') }); s.close(); schedSheet(); }; });
}
async function checkSheet(){
  var r = await call('dt_checkin_board', { p_room: ROOM() }); if (!r) return;
  var s = DT.sheet('<h3>✅ ' + L('오늘 출석', 'Today’s check-in') + ' · ' + r.today.length + ' / ' + r.members + '</h3>' +
    (r.mine ? '<p class="hint">' + L('오늘은 출석했어요. 내일 또 만나요!', 'Checked in today.') + '</p>' : '<label>' + L('오늘의 한마디 (선택)', 'Today’s word (optional)') + '<input id="cW" maxlength="60" placeholder="' + L('예) 좋은 아침이에요', 'e.g. Good morning') + '"></label><button class="btn sun" type="button" id="cGo">✅ ' + L('출석하기', 'Check in') + '</button>') +
    '<div class="res">' + (r.today.length ? r.today.map(function(x){ return '<div class="item"><span class="nm">' + esc(x.nick) + (x.streak > 1 ? ' <small style="color:var(--sun)">🔥' + x.streak + '</small>' : '') + (x.word ? '<br><small style="color:var(--sub)">' + esc(x.word) + '</small>' : '') + '</span></div>'; }).join('') : '<p class="hint">' + L('아직 아무도 없어요. 첫 출석을 해 보세요!', 'No one yet.') + '</p>') + '</div>');
  if ($('cGo')) $('cGo').onclick = async function(){ var x = await call('dt_checkin', { p_room: ROOM(), p_word: $('cW').value }); if (x) { s.close(); H.newer(); H.ping('new'); DT.toast(x.streak > 1 ? '🔥 ' + x.streak + L('일 연속 출석!', '-day streak!') : L('출석했어요.', 'Checked in.')); } };
}

/* ── ☰ 방 메뉴에 더할 칸 ──────────────────────────────────────────── */
X.menuRows = function(){
  var r = R();
  return '<span class="sec">' + L('모임 도구', 'Tools') + '</span>' +
    '<div class="row"><button class="btn g" type="button" id="xDrawer">🗂 ' + L('사진 · 파일 · 링크', 'Media · files · links') + '</button><button class="btn g" type="button" id="xCheck2">✅ ' + L('출석부', 'Check-in') + '</button></div>' +
    '<div class="row"><button class="btn g" type="button" id="xSched2">⏰ ' + L('예약 메시지', 'Scheduled') + '</button><button class="btn g" type="button" id="xExport">📤 ' + L('대화 내보내기', 'Export chat') + '</button></div>' +
    (r.staff ? '<span class="sec">🛡 ' + L('방장 · 부방장', 'Hosts') + '</span>' +
      '<button class="btn ' + (r.join_wait ? 'sun' : 'g') + '" type="button" id="xJoin">🚪 ' + L('들어오기 설정 · 신청', 'Join rules · requests') + (r.join_wait ? ' (' + r.join_wait + ')' : '') + '</button>' +
      (!r.owner ? '<label>' + L('공지', 'Notice') + '<textarea id="xNotice" maxlength="200" rows="2"></textarea></label><button class="btn g" type="button" id="xNoticeGo">' + L('공지 저장', 'Save notice') + '</button>' : '') +
      '<div class="res">' + r.members.filter(function(m){ return !m.me && m.role !== 'owner'; }).map(function(m){
        return '<div class="item">' + DT.av(m.nick, m.color, 30, m.avatar) + '<span class="nm">' + esc(m.nick) + (m.role === 'admin' ? ' 🛡' : '') + '</span>' +
          (r.owner ? '<button class="mini" type="button" data-adm="' + m.uid + '" data-on="' + (m.role === 'admin' ? '' : '1') + '">' + (m.role === 'admin' ? L('부방장 해제', 'Remove co-host') : L('부방장', 'Co-host')) + '</button>' : '') +
          (!r.owner && m.role !== 'admin' ? '<button class="mini red" type="button" data-kick="' + m.uid + '">' + L('내보내기', 'Remove') + '</button>' : '') + '</div>'; }).join('') + '</div>' +
      '<p class="hint">' + L('부방장은 공지 · 고정 · 내보내기 · 들어오기 승인을 할 수 있어요(3명까지).', 'Co-hosts can edit notice, pin, remove and approve.') + '</p>' : '');
};
X.menuWire2 = function(s){
  var r = R();
  $('xDrawer').onclick = function(){ s.close(); drawer('media'); };
  $('xCheck2').onclick = function(){ s.close(); checkSheet(); };
  $('xSched2').onclick = function(){ s.close(); schedSheet(); };
  $('xExport').onclick = function(){ s.close(); exportChat(); };
  if ($('xJoin')) $('xJoin').onclick = function(){ s.close(); joinSheet(); };
  if ($('xNotice')) { $('xNotice').value = r.notice || ''; $('xNoticeGo').onclick = async function(){ if (await call('dt_set_notice', { p_room: ROOM(), p_notice: $('xNotice').value })) { s.close(); await H.loadRoom(); H.newer(); H.ping('room'); } }; }
  s.el.querySelectorAll('[data-adm]').forEach(function(b){ b.onclick = async function(){ if (await call('dt_set_admin', { p_room: ROOM(), p_user: b.getAttribute('data-adm'), p_on: !!b.getAttribute('data-on') })) { s.close(); await H.loadRoom(); H.newer(); H.ping('room'); } }; });
  s.el.querySelectorAll('[data-kick]').forEach(function(b){ var armed = false; b.onclick = async function(){ if (!armed) { armed = true; b.textContent = L('한 번 더', 'Again'); return; } if (await call('dt_kick', { p_room: ROOM(), p_user: b.getAttribute('data-kick') })) { s.close(); await H.loadRoom(); H.newer(); H.ping('room'); } }; });
};
async function drawer(type){
  var r = await call('dt_drawer', { p_room: ROOM(), p_type: type, p_before: null }); if (!r) return;
  var tabs = [['media', '🖼 ' + L('사진 · 동영상', 'Media')], ['file', '📎 ' + L('파일', 'Files')], ['link', '🔗 ' + L('링크', 'Links')]];
  var body = !r.msgs.length ? '<p class="hint">' + L('없어요.', 'Nothing yet.') + '</p>' :
    type === 'media' ? '<div class="dgrid">' + r.msgs.map(function(g){ return g.kind === 'photo' ? '<img alt="" loading="lazy" data-path="' + esc(g.path) + '" data-go="' + g.id + '">' : '<button type="button" class="dv" data-go="' + g.id + '">🎬</button>'; }).join('') + '</div>' :
    type === 'file' ? '<div class="res">' + r.msgs.map(function(g){ return '<a class="file" data-path="' + esc(g.path) + '" target="_blank" rel="noopener">📎 ' + esc(g.fname || (g.kind === 'voice' ? L('음성 메시지', 'Voice') : L('파일', 'File'))) + ' <small style="color:var(--sub)">' + esc(g.nick || '') + ' · ' + esc(DT.when(g.t)) + '</small></a>'; }).join('') + '</div>' :
    '<div class="res">' + r.msgs.map(function(g){ var u = (g.body.match(/https?:\/\/[^\s<]+/) || [''])[0]; return '<a class="file" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">🔗 ' + esc(u.slice(0, 60)) + ' <small style="color:var(--sub)">' + esc(g.nick || '') + ' · ' + esc(DT.when(g.t)) + '</small></a>'; }).join('') + '</div>';
  var s = DT.sheet('<h3>🗂 ' + L('모아보기', 'Collection') + '</h3><div class="row">' + tabs.map(function(t){ return '<button class="btn' + (t[0] === type ? '' : ' g') + '" type="button" data-tab="' + t[0] + '" style="padding:8px">' + t[1] + '</button>'; }).join('') + '</div>' + body);
  s.el.querySelectorAll('[data-tab]').forEach(function(b){ b.onclick = function(){ s.close(); drawer(b.getAttribute('data-tab')); }; });
  s.el.querySelectorAll('[data-go]').forEach(function(b){ b.onclick = function(){ s.close(); H.jump(+b.getAttribute('data-go')); }; });
  H.sign();
}
async function joinSheet(){
  var r = R(), q = await call('dt_join_reqs_list', { p_room: ROOM() }); if (!q) return;
  var s = DT.sheet('<h3>🚪 ' + L('들어오기', 'Joining') + '</h3><label>' + L('들어올 때 물어볼 질문 (선택)', 'Question for new members (optional)') + '<input id="jq" maxlength="100" placeholder="' + L('예) 몇 학년 몇 반 학부모세요?', 'e.g. Which class is your child in?') + '"></label>' +
    '<label class="ck"><input type="checkbox" id="ja"' + (r.join_approval ? ' checked' : '') + '> ' + L('방장 · 부방장이 받아 줘야 들어오기', 'Require approval') + '</label><button class="btn g" type="button" id="jSave">' + L('저장', 'Save') + '</button>' +
    '<span class="sec">' + L('신청', 'Requests') + ' · ' + q.list.length + '</span><div class="res">' + (q.list.length ? q.list.map(function(x){ return '<div class="item"><span class="nm">' + esc(x.nick) + (x.answer ? '<br><small style="color:var(--sub)">💬 ' + esc(x.answer) + '</small>' : '') + '</span><button class="mini" type="button" data-ok="' + x.uid + '">' + L('받기', 'Accept') + '</button><button class="mini red" type="button" data-no="' + x.uid + '">' + L('거절', 'Decline') + '</button></div>'; }).join('') : '<p class="hint">-</p>') + '</div>');
  $('jq').value = r.join_q || '';
  $('jSave').onclick = async function(){ if (await call('dt_set_join', { p_room: ROOM(), p_q: $('jq').value, p_approval: $('ja').checked })) { s.close(); await H.loadRoom(); DT.toast(L('저장했어요.', 'Saved.')); } };
  s.el.querySelectorAll('[data-ok],[data-no]').forEach(function(b){ b.onclick = async function(){ var ok = b.hasAttribute('data-ok'); if (await call('dt_join_decide', { p_room: ROOM(), p_user: b.getAttribute(ok ? 'data-ok' : 'data-no'), p_ok: ok })) { s.close(); await H.loadRoom(); H.newer(); H.ping('room'); joinSheet(); } }; });
}
async function exportChat(){
  DT.toast(L('대화를 모으는 중…', 'Collecting…'));
  var all = [], before = null;
  for (var k = 0; k < 60; k++) { var r = await DT.rpc('dt_msgs', { p_room: ROOM(), p_after: null, p_before: before }); if (!r.ok || !r.msgs.length) break; all = r.msgs.concat(all); before = r.msgs[0].id; if (r.msgs.length < 50) break; }
  var kw = { photo: '[' + L('사진', 'photo') + ']', video: '[' + L('동영상', 'video') + ']', voice: '[' + L('음성', 'voice') + ']', audio: '[' + L('음원', 'audio') + ']', file: '[' + L('파일', 'file') + ']' };
  var txt = '「' + R().name + '」 ' + L('단톡방 대화', 'DanTokBang chat') + ' — ' + new Date().toLocaleString(EN ? 'en-US' : 'ko-KR') + '\n\n' + all.map(function(g){
    var t = new Date(g.t).toLocaleString(EN ? 'en-US' : 'ko-KR'), b = g.deleted ? L('(지워진 글)', '(deleted)') : g.kind === 'text' || g.kind === 'system' ? g.body : g.kind === 'poll' ? '[' + L('투표', 'poll') + '] ' + g.body : g.kind === 'event' ? '[' + L('일정', 'event') + '] ' + g.body : g.kind === 'ledger' ? '[' + L('회비', 'dues') + '] ' + g.body : g.kind === 'lottery' ? g.body : (kw[g.kind] || '') + ' ' + (g.fname || '');
    return '[' + t + '] ' + (g.kind === 'system' ? '' : (g.nick || L('나간 사람', 'left')) + ': ') + b; }).join('\n');
  var name = 'dantok_' + new Date().toISOString().slice(0, 10) + '.txt';
  try { var f = new File([txt], name, { type: 'text/plain' }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: name }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { var path = ROOM() + '/export/' + R().me_id + '_' + Date.now() + '.txt';
    var up = await DT.sb.storage.from('dantok').upload(path, new Blob([txt], { type: 'text/plain;charset=utf-8' }), { contentType: 'text/plain;charset=utf-8' });
    if (up.error) throw up.error; var su = await DT.sb.storage.from('dantok').createSignedUrl(path, 3600, { download: name }); if (su.error) throw su.error;
    var s = DT.sheet('<h3>📤 ' + L('대화 내보내기', 'Export chat') + '</h3><p class="hint">' + L(all.length + '개 글을 파일로 만들었어요. 1시간 동안 받을 수 있어요.', all.length + ' messages ready (1 hour).') + '</p><a class="btn sun" href="' + esc(su.data.signedUrl) + '" target="_blank" rel="noopener" style="display:flex;justify-content:center;text-decoration:none">⬇ ' + L('파일 받기', 'Download') + '</a>');
  } catch (e) { DT.copy(txt); DT.toast(L('파일을 만들지 못해 대화를 복사했어요. 메모장에 붙여 넣으세요.', 'Copied the chat to clipboard.')); }
}
})();
