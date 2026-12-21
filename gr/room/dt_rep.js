/* 🗣👑 공화국 방 (2026-12-04) — 야자타임공화국(kind=yaja) · BOSS공화국(kind=boss)
   단톡방 방 화면(room.html) 위에 덧붙입니다. dt_plus.js 다음에 불러야 합니다. 서버: 32_yaja_boss.sql
   · 말투 띠: 지금 규칙(반말 · 존댓말 · 자유)과 말투 타임 남은 시간
   · 딱지: 규칙과 다른 말투 글 밑에 「존댓말 딱지」 / 「반말 딱지」 (글은 막지 않음)
   · 쓰는 중 알림 + 「반말로 바꾸기」(AI, yaja-tone)
   · 오늘의 적발판 · 말투 타임 정하기 · 뒤끝 금지 조약
   · BOSS: 나라 세우기 · 임명 · 포고령(관보) · 탄핵 · 보스 명령(기본 말투) */
(function(){
'use strict';
var $ = DT.$, esc = DT.esc, X = window.DTX;
if (!X) return;
var H = null, timer = null;
var _init = X.init;
X.init = function(h){ H = h; _init(h); };
function R(){ return H && H.R(); }
function ROOM(){ return H.room(); }
function K(){ var r = R(); return r && (r.kind === 'yaja' || r.kind === 'boss') ? r.kind : null; }
/* 2026-12-05 단톡방 방도 말투 타임(야자타임 · 존댓말 타임)을 쓸 수 있어요 */
function KD(){ var r = R(); return r ? (r.kind || 'dantok') : null; }
function TALKS(){ return KD() === 'yaja' ? ['free', 'jon'] : ['ban', 'jon']; }
function TW(t){ return t === 'jon' ? '🎩 존댓말 타임' : t === 'free' ? '🙂 평소 말투 타임' : '🗣 야자타임'; }
async function call(fn, args){ var r = await DT.rpc(fn, args); if (!r.ok) { DT.toast(DT.errText(r.error)); return null; } return r; }
async function refresh(){ await H.loadRoom(); H.newer(); H.ping('room'); }

Object.assign(DT.ERR, {
  overlap: '그 시간에 이미 정해 둔 말투 타임이 있어요.', minutes: '말투 타임은 5분에서 240분 사이로 정해 주세요.', bad_time: '시작 시간은 지금부터 14일 안으로 골라 주세요.',
  too_many: '말투 타임은 10개까지 예약할 수 있어요.', kind: '이 방에서는 쓸 수 없는 기능이에요.', none: '진행 중이거나 예약된 말투 타임이 없어요.', talk: '말투를 다시 골라 주세요.',
  not_boss: '보스만 할 수 있어요.', no_nation: '먼저 나라를 세워야 해요.', real_name: '실제 나라 · 정당 · 기관 이름은 쓸 수 없어요.', bad_word: '쓸 수 없는 말이 들어 있어요.',
  no_title: '두 글자 이상 적어 주세요.', no_reason: '탄핵 사유를 적어 주세요.', already_open: '이미 진행 중인 탄핵안이 있어요.', is_boss: '보스는 자기를 탄핵할 수 없어요.',
  is_target: '탄핵 대상은 투표할 수 없어요.', not_owner: '방장(보스)만 할 수 있어요.'
});

/* ── 스타일 ───────────────────────────────────────────── */
var css = document.createElement('style');
css.textContent =
  '.rep{ display:flex; align-items:center; gap:8px; padding:7px max(12px, env(safe-area-inset-right)) 7px max(12px, env(safe-area-inset-left)); font-size:14px; font-weight:700; border-bottom:1px solid var(--line); background:var(--card); color:var(--ink); }' +
  '.rep .rl{ display:inline-flex; align-items:center; gap:6px; border-radius:999px; padding:4px 11px; background:var(--tint); white-space:nowrap; }' +
  '.rep .rl.jon{ background:#2B2F6B; color:#fff; } .rep .rl.ban{ background:#E8453C; color:#fff; } .rep .rl.free{ background:var(--tint); }' +
  '.rep .tx{ flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--sub); font-weight:600; font-size:13px; }' +
  '.rep button{ border:1.5px solid var(--line); background:var(--bg); color:var(--ink); border-radius:10px; padding:5px 9px; font:inherit; font-size:13px; font-weight:800; cursor:pointer; flex:none; }' +
  '.rep .flag{ width:26px; height:18px; border-radius:3px; display:inline-flex; align-items:center; justify-content:center; font-size:11px; flex:none; box-shadow:0 0 0 1px rgba(0,0,0,.15) inset; }' +
  '.ddk{ display:inline-flex; align-items:center; gap:4px; margin-top:3px; padding:2px 9px; border:2px solid currentColor; border-radius:6px; font-size:12px; font-weight:900; letter-spacing:.04em; transform:rotate(-3deg); }' +
  '.ddk.jon{ color:#3B3FA0; } .ddk.ban{ color:#D2382F; }' +
  ':root[data-theme="dark"] .ddk.jon{ color:#A9ADFF; } @media (prefers-color-scheme: dark){ :root:not([data-theme="light"]) .ddk.jon{ color:#A9ADFF; } }' +
  '.ddk{ align-self:flex-start; width:fit-content; } .m.mine .ddk{ align-self:flex-end; transform:rotate(3deg); }' +
  '.yjh{ max-width:720px; margin:0 auto 6px; display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:13.5px; font-weight:700; background:var(--warnbg); color:var(--warn); border-radius:12px; padding:7px 10px; }' +
  '.yjh button{ border:none; background:var(--sun); color:#3A2600; border-radius:10px; padding:6px 10px; font:inherit; font-size:13px; font-weight:800; cursor:pointer; }' +
  '.yjb{ display:flex; flex-direction:column; gap:2px; } .yjb .item b.n{ font-size:15px; } .yjb .cnt{ font-weight:900; font-size:15px; }' +
  '.chips{ display:flex; gap:6px; flex-wrap:wrap; } .chips button{ border:1.5px solid var(--line); background:var(--bg); color:var(--ink); border-radius:999px; padding:8px 12px; font:inherit; font-weight:800; cursor:pointer; } .chips button.on{ background:var(--navy); color:#fff; border-color:var(--navy); }' +
  '.nat{ display:flex; gap:12px; align-items:center; } .nat .flag{ width:64px; height:42px; border-radius:6px; display:flex; align-items:center; justify-content:center; font-size:22px; flex:none; box-shadow:0 0 0 1px rgba(0,0,0,.15) inset; }' +
  '.nat b{ font-size:19px; display:block; } .nat small{ color:var(--sub); font-size:13px; }' +
  '.gz{ border:1.5px solid var(--line); border-radius:12px; padding:10px 12px; display:flex; flex-direction:column; gap:3px; } .gz small{ color:var(--sub); } .gz b{ font-size:15px; }' +
  /* 2026-12-05 말투에 따라 대화 바탕색: 무조건 반말(분홍빛) · 무조건 존댓말(남보랏빛) · 평소대로(그대로) */
  ':root{ --tk-ban:#FFE9E3; --tk-jon:#E8EBFA; --tk-banline:#F6C9BE; --tk-jonline:#C9CFF2; }' +
  '@media (prefers-color-scheme: dark){ :root:not([data-theme="light"]){ --tk-ban:#2B1A17; --tk-jon:#191C33; --tk-banline:#4A2A24; --tk-jonline:#2C3160; } }' +
  ':root[data-theme="dark"]{ --tk-ban:#2B1A17; --tk-jon:#191C33; --tk-banline:#4A2A24; --tk-jonline:#2C3160; }' +
  'body.tk-ban #list{ background:var(--tk-ban); transition:background .6s; } body.tk-jon #list{ background:var(--tk-jon); transition:background .6s; }' +
  'body.tk-ban .rep{ border-bottom-color:var(--tk-banline); } body.tk-jon .rep{ border-bottom-color:var(--tk-jonline); }' +
  /* 🔴 2026-12-07 야자 방 머리 색 (첫 화면과 같은 빨강 · 야간엔 어두운 빨강) */
  'body.k-boss .hd{ background:#16130D; box-shadow:inset 0 -2px 0 #C9972B; } body.k-boss .hd .t, body.k-boss .hd h1{ color:#F3D27A; }' +
  'body.k-yaja .hd{ background:#D63C33; } :root[data-theme="dark"] body.k-yaja .hd{ background:#7E231D; } @media (prefers-color-scheme: dark){ :root:not([data-theme="light"]) body.k-yaja .hd{ background:#7E231D; } }' +
  '.imp{ border:2px solid var(--red); border-radius:14px; padding:12px; display:flex; flex-direction:column; gap:8px; } .imp .bar{ height:10px; background:var(--tint); border-radius:6px; overflow:hidden; } .imp .bar i{ display:block; height:100%; background:var(--red); }';
document.head.appendChild(css);

/* ── 말투 알아보기 (서버 _yj_style 과 같은 규칙) ─────────────── */
var JON_W = ['네', '넵', '넹', '예', '아니요', '아뇨', '감사', '죄송'], BAN_W = ['응', '어', '엉', '웅', '그래', '아니', '야', '오케이', '고마워', '미안'];
var YO_NOUN = /^(불?필요|중요|주요|수요|소요|강요|민요|동요|요요|토요|일요|월요|화요|목요|금요)$/;
var JON_E = /(요|니다|니까|세요|셔요|십시오|십쇼|시죠|죠|습니까)$/, BAN_E = /(어|아|야|여|지|냐|니|자|해|라|래|거든|잖아|군|구나|네|다|돼|게|걸|까|대|데|워|줘|봐|와|둬|져|쳐|겠어|했어|싶어|을걸)$/;
function word1(w){
  if (!/[가-힣]$/.test(w)) return null;
  if (JON_W.indexOf(w) >= 0) return 'jon';
  if (BAN_W.indexOf(w) >= 0) return 'ban';
  if (YO_NOUN.test(w)) return null;
  if (w.length >= 2 && JON_E.test(w)) return 'jon';
  if (w.length >= 2 && BAN_E.test(w)) return 'ban';
  return null;
}
/* 서버 _yj_style 과 같은 규칙: 문장마다 끝 낱말(호칭 「…님」이면 앞 낱말, 끝에서 3낱말까지) */
function style(p){
  if (!p) return null;
  p = String(p).replace(/https?:\/\/\S+/g, ' ').replace(/@\S+/g, ' ');
  var j = false, b = false;
  p.split(/[.!?~,\n]+|[ㅋㅎㅠㅜ^]{2,}/).forEach(function(s){
    s = s.replace(/[^가-힣a-zA-Z0-9 ]+/g, ' ').trim(); if (!s) return;
    var ws = s.split(/\s+/), n = ws.length, c = null;
    for (var i = n - 1; i >= Math.max(0, n - 3); i--) {
      if (i === n - 1 && i > 0 && /(님|씨|선배|후배|형|누나|언니|오빠)$/.test(ws[i])) continue;
      c = word1(ws[i]);
      if (c || i === n - 1) break;
    }
    if (c === 'jon') j = true; else if (c === 'ban') b = true;
  });
  return j && b ? 'mix' : j ? 'jon' : b ? 'ban' : null;
}
function rule(){
  var r = R(); if (!r) return 'free';
  var w = r.win, now = Date.now();
  if (w && new Date(w.starts_at) <= now && new Date(w.ends_at) > now) return w.talk;
  return K() ? (r.talk || 'free') : 'free';
}
function word(t){ return t === 'ban' ? '반말' : t === 'jon' ? '존댓말' : '자유'; }
function hm(t){ var d = new Date(t), n = new Date(); return (d.toDateString() === n.toDateString() ? '' : (d.getMonth() + 1) + '/' + d.getDate() + ' ') + DT.hm(t); }
function mins(ms){ var m = Math.max(1, Math.ceil(ms / 60000)); return m >= 60 ? Math.floor(m / 60) + '시간' + (m % 60 ? ' ' + (m % 60) + '분' : '') : m + '분'; }
function canWin(){ var r = R(); if (!r) return false; return KD() === 'boss' ? !!r.owner : !!r.staff; }

/* ── 말투 띠 ─────────────────────────────────────────── */
var NAT = null;
function bar(){
  var box = $('rep');
  var r0 = R(), ru0 = rule();
  document.body.classList.toggle('tk-ban', ru0 === 'ban'); document.body.classList.toggle('tk-jon', ru0 === 'jon');
  document.body.classList.toggle('k-yaja', K() === 'yaja');   /* 🔴 2026-12-07 야자 방은 머리도 야자 색 */
  document.body.classList.toggle('k-boss', K() === 'boss');   /* 🔴 2026-12-07 BOSS 방은 검정 · 금색 */
  if (!r0 || (!K() && !r0.win)) { if (box) box.hidden = true; return; }
  if (!box) { box = document.createElement('div'); box.id = 'rep'; box.className = 'rep'; var hd = document.querySelector('header.hd'); hd.parentNode.insertBefore(box, hd.nextSibling); }
  box.hidden = false;
  var r = R(), now = Date.now(), w = r.win, ru = rule(), on = w && new Date(w.starts_at) <= now && new Date(w.ends_at) > now;
  var chip = on ? TW(w.talk)
    : K() === 'yaja' ? '🗣 반말 구역' : K() === 'boss' ? '👑 ' + word(ru) + ' 말투' : '⏰ 말투 타임 예약';
  var tx = on ? hm(w.ends_at) + '까지 · ' + mins(new Date(w.ends_at) - now) + ' 남음'
         : w ? '다음 ' + TW(w.talk) + ' ' + hm(w.starts_at)
         : K() === 'yaja' ? '나이 · 직급 없이 모두 반말' : (ru === 'free' ? '보스 맘대로 정하는 방' : '보스 명령: ' + word(ru) + '로');
  var flag = '';
  if (K() === 'boss' && NAT && NAT.nation) { var f = NAT.nation.flag || {}; flag = '<span class="flag" style="background:' + esc(f.bg || '#C0392B') + ';color:' + esc(f.fg || '#F1C40F') + '">' + esc(EMB[f.emblem] || '★') + '</span>'; }
  box.innerHTML = flag + '<span class="rl ' + ru + '">' + chip + '</span><span class="tx">' + esc(tx) + '</span>' +
    (K() === 'boss' ? '<button type="button" id="repNat">🏛 나라</button>' : '') +
    '<button type="button" id="repBoard">🏷 적발판</button>' + (canWin() ? '<button type="button" id="repWin">⏱</button>' : '');
  /* 🔴 2026-12-07 설명이 잘리면(작은 폰 · 단추가 많을 때) 짧은 말로 */
  var txe = box.querySelector('.tx'); if (txe && K() === 'yaja' && !on && !w && txe.scrollWidth > txe.clientWidth + 1) txe.textContent = '모두 반말!';
  /* 🔴 2026-12-07 그래도 넘치면(작은 폰의 보스: 단추 넷) 설명을 빼고 단추는 아이콘만 */
  if (txe && txe.textContent && txe.clientWidth < 56) txe.hidden = true;   /* 한두 글자만 남으면 빼기 */
  if (box.scrollWidth > box.clientWidth + 1) {
    if (txe) txe.hidden = true;
    if ($('repNat')) { $('repNat').textContent = '🏛'; $('repNat').title = '나라'; }
    $('repBoard').textContent = '🏷'; $('repBoard').title = '적발판';
    box.querySelectorAll('button').forEach(function(b){ b.style.padding = '5px 8px'; });
    if (txe) { box.style.justifyContent = 'flex-start'; var sp = document.createElement('span'); sp.style.flex = '1'; txe.after(sp); }
  }
  $('repBoard').onclick = board;
  if ($('repWin')) $('repWin').onclick = winSheet;
  if ($('repNat')) $('repNat').onclick = nation;
  if (!timer) timer = setInterval(function(){
    var r2 = R(); if (!r2 || (!K() && !r2.win)) return;
    var w2 = r2.win, t = Date.now();
    if (w2 && ((new Date(w2.starts_at) <= t && new Date(w2.starts_at) > t - 31000) || new Date(w2.ends_at) <= t)) { H.loadRoom(); return; }
    bar();
  }, 30000);
}
var EMB = { star: '★', sun: '☀', moon: '☾', crown: '♛', heart: '♥', fish: '🐟', rice: '🍚', chicken: '🍗' };

/* 방 정보가 바뀔 때마다(loadRoom 끝에 X.pins 를 부름) 띠 · 브랜드 · 조약 */
var _pins = X.pins;
X.pins = function(){
  _pins.apply(this, arguments);
  if (!H) return;
  if (base === null) base = maxId;
  brand(); bar(); treaty();
  if (K() === 'boss') DT.rpc('br_state', { p_room: ROOM() }).then(function(s){ if (s && s.ok) { NAT = s; bar(); } }, function(){});
};

/* 앱 이름 · 돌아가기 (야자타임공화국 · BOSS공화국 앱에서 들어온 경우) */
var APP = (function(){ try { return localStorage.getItem('dt_app') || ''; } catch (e) { return ''; } })();
var BRAND = { yaja: ['야자타임공화국', '야자타임단톡방', 'yaja/'], boss: ['BOSS공화국', '니 맘대로 단톡방', 'boss/'] };
function brand(){
  var k = K(); if (!k) return;
  var b = BRAND[k]; document.title = R().name + ' — ' + b[0];
  if (APP === k) { var a = document.querySelector('header.hd .back'); if (a) a.setAttribute('href', b[2]); }
}

/* 뒤끝 금지 조약 · 입국 안내 (방마다 처음 한 번) */
var shownTreaty = false;
function treaty(){
  if (shownTreaty || !K()) return; shownTreaty = true;
  var key = 'dt_treaty:' + ROOM(); try { if (localStorage.getItem(key)) return; } catch (e) { return; }
  var y = K() === 'yaja';
  var s = DT.sheet(y
    ? '<h3>🗣 야자타임공화국 입국 — 뒤끝 금지 조약</h3><p>여기서는 나이 · 직급 · 학년 상관없이 <b>모두 반말</b>이야.</p>' +
      '<p class="hint">① 이 방에서 들은 반말로 밖에서 뒤끝 없기<br>② 반말은 OK, 욕 · 비하는 NO<br>③ 존댓말은 방장이 정한 「존댓말 타임」에만 — 다른 때 쓰면 🏷 딱지!<br>④ 불편하면 언제든 나가기 · 신고 · 차단</p>' +
      '<button class="btn sun" type="button" id="trOk">조약에 서명할게 ✍</button><a class="btn g" href="yaja/guide.html" style="text-decoration:none">📘 예시로 먼저 보기</a>'
    : '<h3>👑 BOSS공화국 입국 안내</h3><p>이 방은 <b>보스 맘대로</b>예요. 국호 · 직책 · 포고령 · 말투까지 보스가 정해요.</p>' +
      '<p class="hint">① 보스가 마음에 안 들면 누구나 <b>탄핵안</b>을 낼 수 있어요 (국민 과반 찬성이면 발의자가 새 보스)<br>② 망명(나가기) · 신고 · 차단은 보스도 막을 수 없어요<br>③ 실제 정치인 · 정당 · 나라 이름은 쓸 수 없어요</p>' +
      '<button class="btn sun" type="button" id="trOk">입국하기</button><a class="btn g" href="boss/guide.html" style="text-decoration:none">📘 예시로 먼저 보기</a>');
  $('trOk').onclick = function(){ try { localStorage.setItem(key, '1'); } catch (e) {} s.close(); };
}

/* ── 딱지 ───────────────────────────────────────────── */
/* 말투 타임 알림 글이 새로 오면 방 정보(지금 규칙)를 다시 읽음 */
var _under = X.under, maxId = 0, base = null, sysT = null;
X.under = function(g){
  var h = _under(g);
  if (g.id > maxId) maxId = g.id;
  if (base !== null && g.kind === 'system' && /타임/.test(g.body || '') && g.id > base) {
    base = g.id; clearTimeout(sysT); sysT = setTimeout(function(){ if (H) H.loadRoom(); }, 400);
  }
  if (!g.deleted && g.meta && g.meta.ddk) h = '<span class="ddk ' + (g.meta.ddk === 'jon' ? 'jon' : 'ban') + '">🏷 ' + (g.meta.ddk === 'jon' ? '존댓말 딱지' : '반말 딱지') + '</span>' + h;
  return h;
};

/* ── 쓰는 중 알림 + 바꿔 보내기 ───────────────────────────── */
var _mention = X.mention, hintT = null;
X.mention = function(T){
  _mention(T);
  clearTimeout(hintT); hintT = setTimeout(function(){ hint(T); }, 350);
  if (!hintW) hintW = setInterval(function(){ var b = $('yjHint'); if (b && !b.hidden && !T.value.trim()) b.hidden = true; }, 800);
};
var hintW = null;
function hint(T){
  var box = $('yjHint');
  if (rule() === 'free') { if (box) box.hidden = true; return; }
  if (!box) { box = document.createElement('div'); box.id = 'yjHint'; box.className = 'yjh'; box.hidden = true; var c = $('cmp'); c.insertBefore(box, c.firstChild); }
  var ru = rule(), st = style(T.value), bad = (ru === 'ban' && (st === 'jon' || st === 'mix')) ? 'jon' : (ru === 'jon' && (st === 'ban' || st === 'mix')) ? 'ban' : null;
  if (!bad) { box.hidden = true; return; }
  var to = bad === 'jon' ? 'ban' : 'jon';
  box.innerHTML = '<span>🏷 이대로 보내면 「' + (bad === 'jon' ? '존댓말' : '반말') + ' 딱지」가 붙어요</span><button type="button" id="yjConv">🪄 ' + (to === 'ban' ? '반말로 바꾸기' : '존댓말로 바꾸기') + '</button>';
  box.hidden = false;
  $('yjConv').onclick = async function(){
    var b = this; b.disabled = true; b.textContent = '바꾸는 중…';
    try {
      var r = await DT.sb.functions.invoke('yaja-tone', { body: { room: ROOM(), text: T.value, to: to } });
      var d = r.data || {};
      if (!d.ok || !d.text) { DT.toast(d.error === 'limit' ? '오늘 바꾸기를 많이 썼어요. 내일 다시 해 주세요.' : '지금은 바꾸지 못했어요.'); b.disabled = false; b.textContent = '🪄 다시'; return; }
      T.value = d.text; T.dispatchEvent(new Event('input', { bubbles: true })); T.focus();
    } catch (e) { DT.toast('지금은 바꾸지 못했어요.'); b.disabled = false; }
  };
}

/* ── 적발판 ───────────────────────────────────────────── */
async function board(){
  var r = await call('yj_board', { p_room: ROOM() }); if (!r) return;
  var rows = r.rows;
  DT.sheet('<h3>🏷 오늘의 적발판</h3><p class="hint">오늘(한국 시간) 규칙과 다른 말투로 딱지를 받은 횟수예요. 벌칙은 없어요 — 그냥 재미!</p>' +
    (rows.length ? '<div class="yjb">' + rows.map(function(x, i){
      return '<div class="item"><span style="width:24px;text-align:center;font-weight:900">' + (i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1) + '</span>' + DT.av(x.nick, x.color, 30, x.avatar) +
        '<span class="nm"><b class="n">' + esc(x.nick) + (x.me ? ' (나)' : '') + '</b></span>' +
        (x.jon ? '<span class="ddk jon" style="transform:none;margin:0">존댓말 ' + x.jon + '</span>' : '') + (x.ban ? '<span class="ddk ban" style="transform:none;margin:0">반말 ' + x.ban + '</span>' : '') + '</div>';
    }).join('') + '</div>' : '<p class="hint" style="text-align:center;padding:16px 0">오늘은 아직 아무도 안 걸렸어요 👏</p>') +
    (K() === 'yaja' ? '<p class="hint">「오늘의 반말왕」 투표는 ＋ → 📊 투표로 만들 수 있어요.</p>' : ''));
}

/* ── 말투 타임 정하기 ─────────────────────────────────── */
function winSheet(){
  var r = R(), kd = KD(), w = r.win, now = Date.now(), on = w && new Date(w.starts_at) <= now;
  var T2 = TALKS(), pickM = 30, pickT = T2[0], pickBase = r.talk;
  var EXPL = { free: '평소대로 말하기 — 반말 · 존댓말 섞어서 편하게, 딱지 없음 (바탕색 그대로)', jon: '무조건 존댓말하기 — 반말엔 🏷 반말 딱지 (바탕이 남보랏빛)', ban: '무조건 반말하기 — 존댓말엔 🏷 존댓말 딱지 (바탕이 분홍빛)' };
  var s = DT.sheet('<h3>⏱ ' + (KD() === 'boss' ? '말투 명령' : '말투 타임') + '</h3>' +
    (w ? '<div class="gz"><small>' + (on ? '진행 중' : '예약됨') + '</small><b>' + TW(w.talk) + ' · ' + esc(hm(w.starts_at)) + ' ~ ' + esc(hm(w.ends_at)) + '</b><button class="btn red" type="button" id="wStop">' + (on ? '지금 끝내기' : '예약 취소') + '</button></div>' : '') +
    (kd === 'boss' ? '<span class="sec">👑 보스 명령: 평소 말투</span><div class="chips" id="wBase">' + ['free', 'ban', 'jon'].map(function(t){ return '<button type="button" data-b="' + t + '" class="' + (r.talk === t ? 'on' : '') + '">' + word(t) + '</button>'; }).join('') + '</div>' +
         '<p class="hint">「자유」면 딱지가 안 붙어요. 반말 · 존댓말로 정하면 다른 말투 글에 딱지가 붙어요.</p>' : '') +
    '<span class="sec">어떤 타임으로</span><div class="chips" id="wTalk">' + T2.map(function(t, i){ return '<button type="button" data-t="' + t + '" class="' + (i ? '' : 'on') + '">' + TW(t) + '</button>'; }).join('') + '</div>' +
    '<p class="hint" id="wExpl">' + EXPL[T2[0]] + '</p>' +
    (kd === 'yaja' ? '<p class="hint">타임이 끝나면 다시 「반말 구역」으로 돌아가요.</p>' : kd === 'dantok' ? '<p class="hint">타임이 끝나면 다시 평소 단톡방으로 돌아가요. 딱지는 타임 동안에만 붙어요.</p>' : '') +
    '<span class="sec">얼마 동안</span><div class="chips" id="wMin">' + [10, 30, 60, 120].map(function(m){ return '<button type="button" data-m="' + m + '" class="' + (m === 30 ? 'on' : '') + '">' + (m < 60 ? m + '분' : m / 60 + '시간') + '</button>'; }).join('') + '</div>' +
    '<label>시작 (비워 두면 지금 바로)<input type="datetime-local" id="wAt"></label>' +
    '<button class="btn sun" type="button" id="wGo">⏱ ' + (KD() === 'boss' ? '말투 명령 내리기' : '말투 타임 정하기') + '</button>');
  function chips(id, attr, set){ s.el.querySelectorAll('#' + id + ' button').forEach(function(b){ b.onclick = function(){ s.el.querySelectorAll('#' + id + ' button').forEach(function(x){ x.classList.remove('on'); }); b.classList.add('on'); set(b.getAttribute(attr)); }; }); }
  chips('wMin', 'data-m', function(v){ pickM = +v; });
  chips('wTalk', 'data-t', function(v){ pickT = v; $('wExpl').textContent = EXPL[v]; });
  if (kd === 'boss') {
    chips('wBase', 'data-b', async function(v){ if (v === pickBase) return; pickBase = v; if (await call('yj_set_talk', { p_room: ROOM(), p_talk: v })) { DT.toast('보스 명령을 내렸어요.'); s.close(); refresh(); } });
  }
  if ($('wStop')) $('wStop').onclick = async function(){ if (await call('yj_window_stop', { p_room: ROOM() })) { s.close(); refresh(); } };
  $('wGo').onclick = async function(){
    var at = $('wAt').value ? new Date($('wAt').value).toISOString() : null;
    if (await call('yj_window_add', { p_room: ROOM(), p_minutes: pickM, p_starts: at, p_talk: pickT })) { s.close(); refresh(); }
  };
}

/* ── BOSS공화국: 나라 ──────────────────────────────────── */
var FLAGS = [['#C0392B', '#F1C40F'], ['#1D3B5C', '#FFFFFF'], ['#1F7A4C', '#FFE08A'], ['#111111', '#F2A541'], ['#8A5CC2', '#FFFFFF'], ['#FFFFFF', '#D2382F']];
async function nation(){
  var st = await call('br_state', { p_room: ROOM() }); if (!st) return;
  NAT = st; bar();
  var r = R(), n = st.nation, boss = st.am_boss;
  if (!n) {
    if (!boss) { DT.sheet('<h3>🏛 아직 나라가 없어요</h3><p class="hint">보스(' + esc(st.boss_nick || '방장') + ')가 나라를 세우면 임명 · 포고령 · 탄핵이 열려요.</p>'); return; }
    return foundSheet(null);
  }
  var f = n.flag || {}, imp = st.impeach;
  var s = DT.sheet('<div class="nat"><span class="flag" style="background:' + esc(f.bg) + ';color:' + esc(f.fg) + '">' + esc(EMB[f.emblem] || '★') + '</span><span><b>' + esc(n.name) + '</b><small>건국 ' + n.days + '일째 · 국민 ' + st.citizens + '명 · 👑 보스 ' + esc(st.boss_nick || '') + '</small></span></div>' +
    (imp ? '<div class="imp"><b>⚖ 탄핵안 진행 중</b><span>사유: ' + esc(imp.reason) + ' <small style="color:var(--sub)">— 발의 ' + esc(imp.proposer || '') + '</small></span>' +
      '<div class="bar"><i style="width:' + Math.min(100, Math.round(imp.yes / Math.max(1, imp.need) * 100)) + '%"></i></div><small>찬성 ' + imp.yes + ' · 반대 ' + imp.no + ' · 가결까지 찬성 ' + imp.need + ' · ' + esc(hm(imp.closes_at)) + ' 마감</small>' +
      (imp.am_target ? '<small>보스는 투표할 수 없어요.</small>' : '<div class="row"><button class="btn' + (imp.my_vote === true ? '' : ' g') + '" type="button" data-v="1">👍 찬성</button><button class="btn' + (imp.my_vote === false ? '' : ' g') + '" type="button" data-v="0">👎 반대</button></div>') + '</div>' : '') +
    '<span class="sec">🎖 내각</span>' + (st.offices.length ? '<div class="res">' + st.offices.map(function(o){ return '<div class="item"><span class="nm">' + esc(o.title) + ' <small style="color:var(--sub)">' + esc(o.nick || '') + '</small></span>' + (boss ? '<button class="mini red" type="button" data-dis="' + o.user + '">해임</button>' : '') + '</div>'; }).join('') + '</div>' : '<p class="hint">아직 임명된 사람이 없어요.</p>') +
    '<span class="sec">📜 관보 (포고령)</span>' + (st.decrees.length ? st.decrees.slice(0, 20).map(function(d){ return '<div class="gz"><small>제' + d.no + '호 · ' + esc(DT.when(d.at)) + '</small><b>' + esc(d.title) + '</b>' + (d.body ? '<span>' + esc(d.body) + '</span>' : '') + '</div>'; }).join('') : '<p class="hint">아직 포고령이 없어요.</p>') +
    (boss ? '<span class="sec">👑 보스 권한</span><div class="row"><button class="btn g" type="button" id="nApp">🎖 임명</button><button class="btn g" type="button" id="nDec">📜 포고령</button></div>' +
            '<div class="row"><button class="btn g" type="button" id="nTalk">⏱ 말투 명령</button><button class="btn g" type="button" id="nFlag">🏳 국호 · 국기</button></div>'
          : (imp ? '' : '<button class="btn red" type="button" id="nImp">⚖ 탄핵안 내기</button>')) +
    '<p class="hint">망명(나가기) · 신고 · 차단은 언제든 ☰ 메뉴에서 할 수 있어요.</p>');
  s.el.querySelectorAll('[data-v]').forEach(function(b){ b.onclick = async function(){ var x = await call('br_vote', { p_id: imp.id, p_yes: b.getAttribute('data-v') === '1' }); if (x) { s.close(); if (x.status !== 'open') await refresh(); nation(); } }; });
  s.el.querySelectorAll('[data-dis]').forEach(function(b){ b.onclick = async function(){ if (await call('br_dismiss', { p_room: ROOM(), p_user: b.getAttribute('data-dis') })) { s.close(); H.newer(); nation(); } }; });
  if ($('nApp')) $('nApp').onclick = function(){ s.close(); appointSheet(st); };
  if ($('nDec')) $('nDec').onclick = function(){ s.close(); decreeSheet(); };
  if ($('nTalk')) $('nTalk').onclick = function(){ s.close(); winSheet(); };
  if ($('nFlag')) $('nFlag').onclick = function(){ s.close(); foundSheet(n); };
  if ($('nImp')) $('nImp').onclick = function(){ s.close(); impeachSheet(); };
}
function foundSheet(n){
  var f = (n && n.flag) || { bg: FLAGS[0][0], fg: FLAGS[0][1], emblem: 'star' }, pick = { bg: f.bg, fg: f.fg, emblem: f.emblem || 'star' };
  var s = DT.sheet('<h3>🏛 ' + (n ? '국호 · 국기 바꾸기' : '나라 세우기') + '</h3>' +
    '<label>국호 (2~30자)<input id="fName" maxlength="30" placeholder="예) 떡볶이공화국 · 3반왕국"></label>' +
    '<span class="sec">국기 색</span><div class="chips" id="fCol">' + FLAGS.map(function(c, i){ return '<button type="button" data-i="' + i + '" style="background:' + c[0] + ';color:' + c[1] + ';border-color:' + c[1] + '">■ ■</button>'; }).join('') + '</div>' +
    '<span class="sec">문장</span><div class="chips" id="fEmb">' + Object.keys(EMB).map(function(k){ return '<button type="button" data-e="' + k + '" class="' + (pick.emblem === k ? 'on' : '') + '">' + EMB[k] + '</button>'; }).join('') + '</div>' +
    '<p class="hint">실제 나라 · 정당 · 정치인 이름은 쓸 수 없어요.</p><button class="btn sun" type="button" id="fGo">' + (n ? '바꾸기' : '🏛 건국 선포') + '</button>');
  if (n) $('fName').value = n.name;
  s.el.querySelectorAll('#fCol button').forEach(function(b){ b.onclick = function(){ var c = FLAGS[+b.getAttribute('data-i')]; pick.bg = c[0]; pick.fg = c[1]; DT.toast('국기 색을 골랐어요.'); }; });
  s.el.querySelectorAll('#fEmb button').forEach(function(b){ b.onclick = function(){ s.el.querySelectorAll('#fEmb button').forEach(function(x){ x.classList.remove('on'); }); b.classList.add('on'); pick.emblem = b.getAttribute('data-e'); }; });
  $('fGo').onclick = async function(){ if (await call('br_found', { p_room: ROOM(), p_name: $('fName').value, p_flag: pick, p_anthem: null })) { s.close(); H.newer(); nation(); } };
}
function appointSheet(st){
  var r = R(), who = null;
  var s = DT.sheet('<h3>🎖 임명장</h3><span class="sec">누구를</span><div class="chips" id="aWho">' + r.members.filter(function(m){ return !m.me; }).map(function(m){ return '<button type="button" data-u="' + m.uid + '">' + esc(m.nick) + '</button>'; }).join('') + '</div>' +
    '<label>직책 (2~20자)<input id="aT" maxlength="20" placeholder="예) 간식부 장관 · 분위기 담당관 · 총무"></label><button class="btn sun" type="button" id="aGo">임명하기</button>');
  s.el.querySelectorAll('#aWho button').forEach(function(b){ b.onclick = function(){ s.el.querySelectorAll('#aWho button').forEach(function(x){ x.classList.remove('on'); }); b.classList.add('on'); who = b.getAttribute('data-u'); }; });
  $('aGo').onclick = async function(){ if (!who) { DT.toast('누구를 임명할지 골라 주세요.'); return; } if (await call('br_appoint', { p_room: ROOM(), p_user: who, p_title: $('aT').value })) { s.close(); H.newer(); nation(); } };
}
function decreeSheet(){
  var s = DT.sheet('<h3>📜 포고령</h3><label>제목<input id="dT" maxlength="60" placeholder="예) 금요일은 치킨의 날"></label><label>내용 (선택)<textarea id="dB" maxlength="500" rows="3"></textarea></label><button class="btn sun" type="button" id="dGo">관보에 싣기</button>');
  $('dGo').onclick = async function(){ if (await call('br_decree', { p_room: ROOM(), p_title: $('dT').value, p_body: $('dB').value })) { s.close(); H.newer(); nation(); } };
}
function impeachSheet(){
  var s = DT.sheet('<h3>⚖ 탄핵안 내기</h3><p class="hint">24시간 동안 투표해요. 보스를 뺀 국민 과반이 찬성하면 가결되고, <b>탄핵안을 낸 사람이 새 보스</b>가 돼요.</p>' +
    '<label>사유<textarea id="iR" maxlength="200" rows="3" placeholder="예) 약속한 치킨을 안 사 줌"></textarea></label><button class="btn red" type="button" id="iGo">발의하기</button>');
  $('iGo').onclick = async function(){ var x = await call('br_impeach_start', { p_room: ROOM(), p_reason: $('iR').value }); if (x) { s.close(); if (x.status !== 'open') await refresh(); else H.newer(); nation(); } };
}

/* ── ☰ 메뉴에 공화국 칸 ───────────────────────────────── */
var _rows = X.menuRows, _wire = X.menuWire2;
/* 🔴 2026-12-07 공화국 칸은 D-day · 모임 도구보다 위(dt_dday.js 가 X.repSec 를 맨 앞에 둡니다).
   이용 안내는 방 메뉴 위쪽 「❓ 이용 안내」를 이 앱 안내로 바꿔서 하나만 둡니다 */
X.repSec = function(){
  var k = K(); if (!k) return '';
  return '<span class="sec">' + (k === 'yaja' ? '🗣 야자타임공화국' : '👑 BOSS공화국') + '</span>' +
    '<div class="row">' + (k === 'boss' ? '<button class="btn g" type="button" id="rpNat">🏛 우리 나라</button>' : '') + '<button class="btn g" type="button" id="rpBoard">🏷 적발판</button>' +
    (canWin() ? '<button class="btn g" type="button" id="rpWin">⏱ ' + (k === 'yaja' ? '말투 타임' : '말투 명령') + '</button>' : '') + '</div>';
};
X.menuRows = function(){
  var k = K(), h = _rows();
  if (!k) return (canWin() ? '<span class="sec">🗣 말투 타임</span><div class="row"><button class="btn g" type="button" id="rpWin">🗣 야자타임 · 🎩 존댓말 타임</button><button class="btn g" type="button" id="rpBoard">🏷 적발판</button></div>' : '') + h;
  return X.repSec() + h;
};
X.menuWire2 = function(s){
  _wire(s);
  var k = K(), hp = s.el.querySelector('a[href="help.html"]');
  if (k && hp) { hp.setAttribute('href', k + '/guide.html'); hp.textContent = '❓ ' + (k === 'yaja' ? '야자타임' : 'BOSS공화국') + ' 이용 안내'; }
  if ($('rpNat')) $('rpNat').onclick = function(){ s.close(); nation(); };
  if ($('rpBoard')) $('rpBoard').onclick = function(){ s.close(); board(); };
  if ($('rpWin')) $('rpWin').onclick = function(){ s.close(); winSheet(); };
};
X.repStyle = style;
/* 🔴 2026-12-07 알림 글(가운데 회색 줄) 다듬기
   · 받침에 맞게 조사: 「간식부 장관」(으)로 → 「간식부 장관」으로 (모든 방)
   · 야자 방: 들어오고 나간 알림도 반말 · BOSS 방: 「방장」 → 「보스」 */
function josa(w, a, b){ var c = (w || '').charCodeAt(w.length - 1); if (!(c >= 0xAC00 && c <= 0xD7A3)) return '(' + a + ')' + b; var j = (c - 0xAC00) % 28; if (a === '으' && b === '로') return j === 0 || j === 8 ? '로' : '으로'; return j ? a : b; }
X.sysText = function(t){
  if (!t) return t;
  t = t.replace(/([^\s(」])(」?)\((으|이|을|은|과)\)(로|가|를|는|와)/g, function(m, w, q, a, b){ return w + q + josa(w, a, b); });
  var k = K();
  if (k === 'yaja') return t.replace(/^(.+)님이 들어왔어요\.?$/, '$1 입국! 🗣 이제 반말로 ㄱㄱ').replace(/^(.+)님이 나갔어요\.?$/, '$1 출국 👋');
  if (k === 'boss') return t.replace(/방장이/g, '보스가').replace(/방장을/g, '보스를').replace(/방장은/g, '보스는').replace(/방장/g, '보스');
  return t;
};
})();
