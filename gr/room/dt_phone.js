/* ☎ 단톡방 · 야자 · BOSS 공중전화 (단골방 dgb_phone.js 와 같음)
   ☎ 단골방 공중전화기 (2026-12-11)
   70~80년대 주황색 버튼식 공중전화 모양. 구내번호(사장님 100, 단골 101~)를 누르고 「걸기」.
   DGBPhone.show({ book: [{ext, mid, nick, is_owner, call_ok, me, blocked}], me: 102, room: '행복분식', onDial: fn(entry) })
   실제로 거는 일은 onDial(방 화면의 번호 없는 통화)이 합니다. */
(function(){
  var AC = null, el = null, digits = '', opt = null;
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* 버튼 소리: 진짜 전화기처럼 두 음이 겹친 DTMF */
  var DTMF = { '1': [697, 1209], '2': [697, 1336], '3': [697, 1477], '4': [770, 1209], '5': [770, 1336], '6': [770, 1477], '7': [852, 1209], '8': [852, 1336], '9': [852, 1477], '*': [941, 1209], '0': [941, 1336], '#': [941, 1477] };
  function tone(f, ms, vol){
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      var g = AC.createGain(), t = AC.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .08, t + .01); g.gain.setValueAtTime(vol || .08, t + ms / 1000 - .02); g.gain.linearRampToValueAtTime(0, t + ms / 1000);
      g.connect(AC.destination);
      f.forEach(function(hz){ var o = AC.createOscillator(); o.frequency.value = hz; o.connect(g); o.start(t); o.stop(t + ms / 1000 + .02); });
    } catch (e) {}
  }
  function buzz(){ try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} }
  function busy(){ tone([480, 620], 260, .07); setTimeout(function(){ tone([480, 620], 260, .07); }, 520); }

  function find(x){ return (opt.book || []).filter(function(b){ return String(b.ext) === x; })[0]; }
  function paint(msg, cls){
    var d = el.querySelector('.pp-num'), n = el.querySelector('.pp-who');
    d.textContent = digits ? digits.split('').join(' ') : '- - -';
    var who = digits.length === 3 ? find(digits) : null;
    n.className = 'pp-who' + (cls ? ' ' + cls : '');
    n.textContent = msg || (digits.length === 3 ? (who ? (who.me ? '내 번호예요' : (who.is_owner ? '방장 · ' : '') + who.nick + (who.call_ok ? '' : ' (받기 꺼 둠)')) : '없는 번호예요') : '구내번호 세 자리를 누르세요');
    el.querySelector('.pp-go').classList.toggle('ready', !!(who && !who.me));
    var mb = el.querySelector('.pp-msg'); if (mb) mb.classList.toggle('ready', !!(who && !who.me));
    var vb = el.querySelector('.pp-vid'); if (vb) vb.classList.toggle('ready', !!(who && !who.me));
  }
  function press(k){
    buzz(); tone(DTMF[k] || [941, 1336], 120);
    if (k === '*') digits = digits.slice(0, -1);
    else if (k === '#') return book();
    else if (digits.length < 3) digits += k;
    else digits = k;
    paint();
  }
  function dial(video){
    var who = digits.length === 3 ? find(digits) : null;
    if (!who) { busy(); return paint(digits.length === 3 ? '없는 번호예요. 번호부(#)를 보세요' : '세 자리를 다 누르세요', 'err'); }
    if (who.me) { busy(); return paint('내 번호예요', 'err'); }
    if (who.blocked) { busy(); return paint('차단한 분이라 걸 수 없어요', 'err'); }
    if (!who.call_ok) { busy(); return paint(who.nick + '님은 통화 받기를 꺼 두었어요', 'err'); }
    tone([350, 440], 400, .06);
    el.classList.add('lift');
    setTimeout(function(){ var f = opt.onDial; close(); f && f(who, video === true); }, 380);
  }
  /* ✉️ 2026-12-11 같은 번호로 「둘만 문자」 → 방 위에 구름 쪽지 */
  function msg(){
    var who = digits.length === 3 ? find(digits) : null;
    if (!who) { busy(); return paint(digits.length === 3 ? '없는 번호예요. 번호부(#)를 보세요' : '세 자리를 누른 뒤 문자를 누르세요', 'err'); }
    if (who.me) { busy(); return paint('내 번호예요', 'err'); }
    if (who.blocked) { busy(); return paint('차단한 분이라 보낼 수 없어요', 'err'); }
    tone([1209, 1477], 90);
    var f = opt.onMsg; close(); f && f(who);
  }
  function book(){ tab('book'); }
  /* 📖 번호부 · 🕘 최근 통화 */
  function tab(t){
    var bk = el.querySelector('.pp-book:not(.pp-log)'), lg = el.querySelector('.pp-log'), open = t === 'book' ? bk : lg, other = t === 'book' ? lg : bk;
    var show = open.hidden; other.hidden = true; open.hidden = !show;
    el.querySelectorAll('.pp-tabs button').forEach(function(b){ b.classList.toggle('on', show && b.getAttribute('data-t') === t); });
    if (show) open.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (show && t === 'log' && opt.missed) { opt.missed = 0; var bd = el.querySelector('.pp-tabs .bd'); if (bd) bd.remove(); try { opt.onSeen && opt.onSeen(); } catch (e) {} }
  }
  function ago(at){
    var d = new Date(at), now = new Date(), m = Math.floor((now - d) / 60000);
    if (m < 1) return '방금'; if (m < 60) return m + '분 전';
    var hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (d.toDateString() === now.toDateString()) return '오늘 ' + hm;
    var y = new Date(now); y.setDate(now.getDate() - 1); if (d.toDateString() === y.toDateString()) return '어제 ' + hm;
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm;
  }
  function logRow(c){
    var miss = c.dir === 'in' && c.state === 'missed', dec = c.state === 'declined';
    var ico = miss ? '<span class="li miss">✕</span>' : c.dir === 'in' ? '<span class="li in">↙</span>' : '<span class="li out">↗</span>';
    var what = miss ? '부재중' : dec ? (c.dir === 'in' ? '거절함' : '상대가 거절') : c.state === 'missed' ? '안 받음' : c.state === 'done' && c.secs ? Math.floor(c.secs / 60) + '분 ' + (c.secs % 60) + '초' : c.dir === 'in' ? '받은 전화' : '건 전화';
    return '<button type="button"' + (c.ext && !c.gone ? ' data-e="' + c.ext + '"' : ' disabled') + ' class="' + (miss ? 'miss' : '') + (c.new ? ' new' : '') + '">' + ico +
      '<span class="n"><span class="nm">' + esc(c.nick) + (c.is_owner ? ' <i>방장</i>' : '') + (c.video ? ' 🎥' : '') + '</span><small>' + (c.ext ? '☎ ' + c.ext + ' · ' : '') + what + '</small></span><span class="t">' + ago(c.at) + '</span></button>';
  }
  function close(){ if (el) { el.remove(); el = null; document.removeEventListener('keydown', key); } }
  function key(e){
    if (!el) return;
    if (/^[0-9]$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('*'); else if (e.key === 'Enter') dial(false); else if (e.key === 'Escape') close();
  }

  function show(o){
    close(); opt = o || {}; digits = '';
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
    var lab = { '*': '지움', '#': '번호부' };
    el = document.createElement('div'); el.className = 'pp-bg';
    el.innerHTML =
      '<div class="pp-wrap" role="dialog" aria-label="구내 공중전화">' +
        '<div class="pp-top"><span class="pp-mine">내 구내번호 <b>' + (opt.me ? esc(opt.me) : '없음') + '</b></span><button type="button" class="pp-x" aria-label="닫기">✕</button></div>' +
        '<div class="pp-phone">' +
          '<div class="pp-sign">공 중 전 화</div>' +
          '<div class="pp-body">' +
            '<div class="pp-hook"><svg class="pp-hs" viewBox="0 0 70 250" aria-hidden="true"><path d="M20 18 C6 18 4 34 6 52 C8 72 22 74 26 62 L30 50 C32 44 38 44 38 52 L38 198 C38 206 32 206 30 200 L26 188 C22 176 8 178 6 198 C4 216 6 232 20 232 C46 232 58 200 58 125 C58 50 46 18 20 18 Z" fill="#2B211C"/><path d="M14 30 C10 40 10 58 14 64 M14 186 C10 196 10 214 14 220" stroke="#5A4A40" stroke-width="3" fill="none" stroke-linecap="round"/></svg>' +
              '<svg class="pp-cord" viewBox="0 0 30 120" aria-hidden="true"><path d="M15 0 c-12 6 12 10 0 16 c-12 6 12 10 0 16 c-12 6 12 10 0 16 c-12 6 12 10 0 16 c-12 6 12 10 0 16 c-12 6 12 10 0 16 c-12 6 12 10 0 16" stroke="#2B211C" stroke-width="3.2" fill="none" stroke-linecap="round"/></svg></div>' +
            '<div class="pp-face">' +
              '<div class="pp-coin"><span></span><small>구내 전용</small></div>' +
              '<div class="pp-lcd"><div class="pp-num">- - -</div><div class="pp-who">구내번호 세 자리를 누르세요</div></div>' +
              '<div class="pp-keys">' + keys.map(function(k){ return '<button type="button" data-k="' + k + '"' + (lab[k] ? ' class="sm" aria-label="' + lab[k] + '"' : '') + '>' + (lab[k] || k) + '</button>'; }).join('') + '</div>' +
              '<button type="button" class="pp-go">📞 수화기 들고 걸기</button>' +
              '<div class="pp-two"><button type="button" class="pp-vid">🎥 영상 걸기 <small>(최대 5분)</small></button>' +
              (opt.onMsg ? '<button type="button" class="pp-msg">✉️ 둘만 문자 <small>(나만 · 상대만)</small></button>' : '') + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="pp-foot"><span class="pp-ret"></span><small>번호는 서로 보이지 않아요 · 통화는 방 통화 시간에서</small></div>' +
        '</div>' +
        '<div class="pp-tabs"><button type="button" data-t="book">📖 번호부</button><button type="button" data-t="log">🕘 최근 통화' + (opt.missed ? '<span class="bd">' + opt.missed + '</span>' : '') + '</button></div>' +
        '<div class="pp-log pp-book" hidden><b>🕘 최근 통화 <small>(이 방 · 50통까지)</small></b>' + ((opt.log || []).length ? opt.log.map(logRow).join('') : '<p class="pp-empty">아직 통화가 없어요. 번호부에서 골라 걸어 보세요.</p>') + '</div>' +
        '<div class="pp-book" hidden><b>📖 구내 전화번호부</b>' +
          (opt.book || []).map(function(b){ return '<button type="button" data-e="' + b.ext + '"' + (b.me ? ' disabled' : '') + '><span class="e">' + b.ext + '</span><span class="n">' + esc(b.nick) + (b.is_owner ? ' <i>방장</i>' : '') + (b.me ? ' <i>나</i>' : '') + '</span>' + (b.call_ok ? '' : '<small>받기 꺼 둠</small>') + '</button>'; }).join('') +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    el.querySelectorAll('[data-k]').forEach(function(b){ b.onclick = function(){ press(b.getAttribute('data-k')); }; });
    el.querySelectorAll('[data-e]').forEach(function(b){ b.onclick = function(){ digits = b.getAttribute('data-e'); tone([941, 1477], 90); paint(); el.querySelectorAll('.pp-book').forEach(function(x){ x.hidden = true; }); el.querySelectorAll('.pp-tabs button').forEach(function(x){ x.classList.remove('on'); }); el.querySelector('.pp-lcd').scrollIntoView({ block: 'center', behavior: 'smooth' }); }; });
    el.querySelectorAll('.pp-tabs [data-t]').forEach(function(b){ b.onclick = function(){ tab(b.getAttribute('data-t')); }; });
    if (opt.tab) setTimeout(function(){ tab(opt.tab); }, 50);
    el.querySelector('.pp-go').onclick = function(){ dial(false); };
    el.querySelector('.pp-vid').onclick = function(){ dial(true); };
    if (el.querySelector('.pp-msg')) el.querySelector('.pp-msg').onclick = msg;
    el.querySelector('.pp-hs').onclick = function(){ dial(false); };
    el.querySelector('.pp-x').onclick = close;
    el.onclick = function(e){ if (e.target === el) close(); };
    document.addEventListener('keydown', key);
    paint();
  }
  window.DTPhone = { show: show, close: close };
})();
