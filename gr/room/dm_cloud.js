/* =====================================================================
   ☁️ 구름 쪽지 (2026-12-11) — 단골방 · 단톡방 · 야자타임 · BOSS공화국이 같이 씀
   단체 대화를 보는 중에, 둘만 보는 쪽지를 화면 위에 구름처럼 띄웁니다.
   · 새 쪽지가 오면 오른쪽 위에 그 사람 얼굴 「구름 방울」이 둥실 → 누르면 반투명 구름 창이 펼쳐짐
   · 아래 단체 대화는 그대로 보이고 계속 흘러감. ▾ 로 접으면 다시 방울, ✕ 로 치움
   · 쪽지는 서버(…_dm_*)에서부터 두 사람만 볼 수 있음. 첫 쪽지는 받은 사람이 수락해야 열림(그대로)
   쓰는 법: DMCloud.init(어댑터) · DMCloud.openThread(대화번호) · DMCloud.compose(상대, 닉네임, 얼굴html)
   어댑터: { esc, toast, errText, hm, list(), open(id), reply(id, body), answer(id, yes), first(to, body), notify(msgId), fullUrl(id) }
   ===================================================================== */
(function(){
  'use strict';
  if (window.DMCloud) return;
  var A = null, B = {}, seen = {}, closed = {}, cur = null, panel = null, timer = null, listT = null, sig = '';

  var CSS =
    '.dmc-dock{position:fixed;right:max(10px,env(safe-area-inset-right,0px));top:calc(env(safe-area-inset-top,0px) + 86px);z-index:55;display:flex;flex-direction:column;gap:10px;pointer-events:none}' +
    '.dmc-b{pointer-events:auto;position:relative;width:54px;height:54px;border-radius:50%;border:3px solid #fff;padding:0;cursor:pointer;background:#9BB3D6;box-shadow:0 6px 18px rgba(20,30,50,.28),0 0 0 6px rgba(255,255,255,.55);animation:dmcBob 3.2s ease-in-out infinite;display:flex;align-items:center;justify-content:center;overflow:visible;font:inherit}' +
    '.dmc-b > *:first-child{width:100% !important;height:100% !important;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:900;color:#fff}' +
    '.dmc-b img{width:100%;height:100%;object-fit:cover;border-radius:50%}' +
    '.dmc-b .dmc-n{position:absolute;top:-6px;right:-6px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:#E5484D;color:#fff;font-size:12px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 2px #fff}' +
    '.dmc-b.new{animation:dmcPop .5s ease-out,dmcBob 3.2s ease-in-out .5s infinite}' +
    '.dmc-b::after{content:"";position:absolute;left:-7px;bottom:2px;width:12px;height:12px;border-radius:50%;background:rgba(255,255,255,.75);box-shadow:-6px 7px 0 -2px rgba(255,255,255,.6)}' +
    '@keyframes dmcBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}' +
    '@keyframes dmcPop{0%{transform:scale(.3);opacity:0}70%{transform:scale(1.12);opacity:1}100%{transform:scale(1)}}' +
    '.dmc-p{position:fixed;z-index:86;right:max(10px,env(safe-area-inset-right,0px));left:max(10px,env(safe-area-inset-left,0px));top:calc(env(safe-area-inset-top,0px) + 66px);margin-left:auto;width:auto;max-width:400px;height:min(62vh,520px);display:flex;flex-direction:column;' +
      'background:var(--dmc-bg);color:var(--dmc-ink);border-radius:28px 28px 28px 28px;box-shadow:0 18px 48px rgba(20,30,50,.32),0 0 0 1px var(--dmc-line);-webkit-backdrop-filter:blur(14px) saturate(1.2);backdrop-filter:blur(14px) saturate(1.2);animation:dmcOpen .22s ease-out;overflow:hidden}' +
    '.dmc-p::before{content:"";position:absolute;top:-1px;left:0;right:0;height:10px;background:radial-gradient(circle at 12% 0,var(--dmc-puff) 9px,transparent 10px),radial-gradient(circle at 40% 0,var(--dmc-puff) 7px,transparent 8px),radial-gradient(circle at 72% 0,var(--dmc-puff) 9px,transparent 10px);pointer-events:none}' +
    '@keyframes dmcOpen{from{opacity:0;transform:translateY(-10px) scale(.96)}to{opacity:1;transform:none}}' +
    '.dmc-h{display:flex;align-items:center;gap:10px;padding:12px 12px 10px 14px;border-bottom:1px solid var(--dmc-line)}' +
    '.dmc-h .dmc-av{flex:none;width:38px;height:38px}.dmc-h .dmc-av > *{width:38px !important;height:38px !important;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:900;color:#fff}.dmc-h .dmc-av img{width:100%;height:100%;object-fit:cover}' +
    '.dmc-h .dmc-t{flex:1;min-width:0}.dmc-h .dmc-t b{display:block;font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dmc-h .dmc-t small{display:block;font-size:12px;color:var(--dmc-sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.dmc-h button,.dmc-h a{flex:none;width:36px;height:36px;border-radius:50%;border:0;background:var(--dmc-tint);color:var(--dmc-ink);font:inherit;font-size:16px;font-weight:900;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;padding:0}' +
    '.dmc-lock{font-size:11.5px;font-weight:800;color:var(--dmc-sub);padding:6px 14px 0;display:flex;gap:4px;align-items:center}' +
    '.dmc-m{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:8px 12px 10px;display:flex;flex-direction:column;gap:5px}' +
    '.dmc-m .bb{max-width:82%;padding:8px 12px;border-radius:4px 16px 16px 16px;background:var(--dmc-their);border:1px solid var(--dmc-line);font-size:15.5px;line-height:1.45;white-space:pre-wrap;overflow-wrap:anywhere;align-self:flex-start}' +
    '.dmc-m .bb.me{align-self:flex-end;background:var(--dmc-mine);color:var(--dmc-mineInk);border-color:transparent;border-radius:16px 4px 16px 16px}' +
    '.dmc-m .tm{font-size:10.5px;color:var(--dmc-sub)}.dmc-m .tm.me{align-self:flex-end}' +
    '.dmc-m .wl{font-size:11.5px;font-weight:800;color:#C42B1C}.dmc-m .em{margin:auto;text-align:center;font-size:14px;color:var(--dmc-sub);line-height:1.6;padding:10px}' +
    '.dmc-g{margin:8px 12px;padding:12px;border-radius:16px;background:var(--dmc-tint);display:flex;flex-direction:column;gap:8px;font-size:14px;line-height:1.5}' +
    '.dmc-g .r{display:flex;gap:8px}.dmc-g button{flex:1;min-height:42px;border-radius:12px;border:0;font:inherit;font-size:15px;font-weight:900;cursor:pointer}.dmc-g .y{background:#F2A541;color:#3A2600}.dmc-g .n{background:var(--dmc-their);color:var(--dmc-ink);border:1px solid var(--dmc-line)}' +
    '.dmc-c{display:flex;gap:6px;align-items:flex-end;padding:8px 10px 10px;border-top:1px solid var(--dmc-line)}' +
    '.dmc-c textarea{flex:1;min-width:0;min-height:42px;max-height:110px;resize:none;border-radius:21px;border:1px solid var(--dmc-line);background:var(--dmc-their);color:var(--dmc-ink);padding:10px 13px;font:inherit;font-size:15.5px;line-height:1.4}' +
    '.dmc-c button{flex:none;width:42px;height:42px;border-radius:50%;border:0;background:#3E7CB1;color:#fff;font-size:17px;cursor:pointer}' +
    ':root{--dmc-bg:rgba(255,255,255,.93);--dmc-ink:#15243A;--dmc-sub:#5F6B7A;--dmc-line:rgba(120,140,170,.25);--dmc-tint:rgba(225,234,246,.85);--dmc-their:#fff;--dmc-mine:#FFE9B8;--dmc-mineInk:#3A2A05;--dmc-puff:rgba(255,255,255,.93)}' +
    '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--dmc-bg:rgba(28,36,48,.93);--dmc-ink:#E7EDF4;--dmc-sub:#9FB0C3;--dmc-line:rgba(160,180,210,.22);--dmc-tint:rgba(45,58,76,.9);--dmc-their:#1E2A38;--dmc-mine:#5A4613;--dmc-mineInk:#FFF2CF;--dmc-puff:rgba(28,36,48,.93)}}' +
    ':root[data-theme="dark"]{--dmc-bg:rgba(28,36,48,.93);--dmc-ink:#E7EDF4;--dmc-sub:#9FB0C3;--dmc-line:rgba(160,180,210,.22);--dmc-tint:rgba(45,58,76,.9);--dmc-their:#1E2A38;--dmc-mine:#5A4613;--dmc-mineInk:#FFF2CF;--dmc-puff:rgba(28,36,48,.93)}' +
    '@media (prefers-reduced-motion:reduce){.dmc-b,.dmc-b.new,.dmc-p{animation:none}}';

  function css(){ if (document.getElementById('dmcCss')) return; var s = document.createElement('style'); s.id = 'dmcCss'; s.textContent = CSS; document.head.appendChild(s); }
  function dock(){ var d = document.getElementById('dmcDock'); if (!d) { d = document.createElement('div'); d.id = 'dmcDock'; d.className = 'dmc-dock'; document.body.appendChild(d); } return d; }

  /* 🫧 방울 그리기: 안 읽은 쪽지가 있거나(새로 옴) 이번에 열어 본 대화 */
  function paint(){
    var d = dock(), ids = Object.keys(B).filter(function(k){ return !closed[k] && (!cur || String(cur.id) !== String(k)); }).slice(0, 3);
    d.innerHTML = ids.map(function(k){ var b = B[k];
      return '<button type="button" class="dmc-b' + (b.fresh ? ' new' : '') + '" data-id="' + k + '" aria-label="' + A.esc(b.nick) + '님과 둘만 보는 쪽지' + (b.unread ? ' · 새 쪽지 ' + b.unread + '통' : '') + '">' + b.av +
        (b.unread ? '<span class="dmc-n">' + (b.unread > 9 ? '9+' : b.unread) + '</span>' : '') + '</button>'; }).join('');
    ids.forEach(function(k){ B[k].fresh = false; });
    try { A.after && A.after(); } catch (e) {}
    d.querySelectorAll('[data-id]').forEach(function(x){ x.onclick = function(){ openThread(x.getAttribute('data-id')); }; });
  }
  async function poll(){
    if (!A || document.hidden) return;
    var l; try { l = await A.list(); } catch (e) { return; }
    var keep = {};
    (l || []).forEach(function(t){
      var k = String(t.id), was = seen[k] || 0;
      if (t.unread > was) { closed[k] = false; if (!B[k]) B[k] = {}; B[k].fresh = true; try { if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(30); } catch (e) {} }
      seen[k] = t.unread;
      if (t.unread > 0 || B[k]) { B[k] = Object.assign(B[k] || {}, { nick: t.nick, unread: t.unread, av: t.av }); keep[k] = 1; }
    });
    Object.keys(B).forEach(function(k){ if (!keep[k] && !(cur && String(cur.id) === k)) delete B[k]; });
    paint();
  }

  /* ☁️ 구름 창 */
  function shell(nick, sub, av, full){
    panel = document.createElement('div'); panel.className = 'dmc-p'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', nick + '님과 둘만 보는 쪽지');
    panel.innerHTML = '<div class="dmc-h"><span class="dmc-av">' + av + '</span><div class="dmc-t"><b>' + A.esc(nick) + '</b><small>' + A.esc(sub) + '</small></div>' +
      (full ? '<a href="' + full + '" aria-label="크게 보기">⤢</a>' : '') + '<button type="button" data-x="min" aria-label="접기">▾</button><button type="button" data-x="close" aria-label="닫기">✕</button></div>' +
      '<div class="dmc-lock">🔒 둘만 보는 쪽지예요 · 방의 다른 사람에게는 안 보여요</div><div class="dmc-m" aria-live="polite"></div><div class="dmc-g" hidden></div>' +
      '<div class="dmc-c" hidden><textarea rows="1" maxlength="1000" placeholder="둘만 보는 쪽지" aria-label="쪽지"></textarea><button type="button" aria-label="보내기">➤</button></div>';
    document.body.appendChild(panel);
    panel.querySelector('[data-x="min"]').onclick = function(){ close(false); };
    panel.querySelector('[data-x="close"]').onclick = function(){ if (cur && cur.id) closed[cur.id] = true; close(false); };
    var ta = panel.querySelector('textarea');
    ta.addEventListener('input', function(){ this.style.height = 'auto'; this.style.height = Math.min(110, this.scrollHeight) + 'px'; });
    ta.addEventListener('keydown', function(e){ if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia && matchMedia('(pointer:fine)').matches) { e.preventDefault(); send(); } });
    panel.querySelector('.dmc-c button').onclick = send;
  }
  function close(silent){
    clearInterval(timer); timer = null;
    if (panel) { panel.remove(); panel = null; }
    var was = cur; cur = null; sig = '';
    if (!silent) { if (was && was.id && !closed[was.id] && B[was.id]) B[was.id].unread = 0; paint(); }
  }
  async function openThread(id){
    id = String(id); close(true);
    var b = B[id] || {};
    cur = { id: id }; shell(b.nick || '쪽지', '불러오는 중…', b.av || '<span>✉️</span>', A.fullUrl(id)); paint();
    await load(true);
    clearInterval(timer); timer = setInterval(function(){ if (!document.hidden) load(false); }, 3000);
  }
  async function load(first){
    if (!cur || !cur.id || !panel) return;
    var r; try { r = await A.open(cur.id); } catch (e) { return; }
    if (!panel || !cur) return;
    if (!r || !r.ok) { panel.querySelector('.dmc-m').innerHTML = '<div class="em">' + A.esc(A.errText(r && r.error)) + '</div>'; return; }
    cur.r = r;
    panel.querySelector('.dmc-t b').textContent = r.nick; panel.querySelector('.dmc-t small').textContent = r.sub || '';
    if (r.av) panel.querySelector('.dmc-av').innerHTML = r.av;
    B[cur.id] = Object.assign(B[cur.id] || {}, { nick: r.nick, av: r.av || (B[cur.id] && B[cur.id].av), unread: 0 }); seen[cur.id] = 0;
    var s = r.state + ':' + (r.blocked ? 1 : 0) + ':' + r.msgs.map(function(m){ return m.id; }).join(',');
    if (!first && s === sig) return; sig = s;
    var box = panel.querySelector('.dmc-m'), atEnd = box.scrollTop + box.clientHeight > box.scrollHeight - 40;
    box.innerHTML = r.msgs.length ? r.msgs.map(function(m){
      return '<div class="bb' + (m.mine ? ' me' : '') + '">' + (m.hidden ? '<i>가려진 쪽지예요</i>' : A.esc(m.body)) + '</div>' +
        (m.warn && !m.hidden ? '<div class="wl" style="align-self:' + (m.mine ? 'flex-end' : 'flex-start') + '">⚠ 금전 요구는 사기일 수 있어요</div>' : '') +
        '<div class="tm' + (m.mine ? ' me' : '') + '">' + A.hm(m.at) + '</div>'; }).join('') : '<div class="em">아직 쪽지가 없어요.</div>';
    if (first || atEnd) box.scrollTop = box.scrollHeight;
    try { A.after && A.after(); } catch (e) {}
    var g = panel.querySelector('.dmc-g'), c = panel.querySelector('.dmc-c'); g.hidden = true; c.hidden = true;
    if (r.blocked) { g.hidden = false; g.innerHTML = '<b>차단한 분이에요</b><span>차단을 풀면 다시 쪽지를 주고받을 수 있어요.</span>'; }
    else if (r.state === 'pending' && !r.starter_me) {
      g.hidden = false; g.innerHTML = '<b>' + A.esc(r.nick) + '님이 쪽지를 보냈어요</b><span>수락하면 둘이 쪽지를 주고받을 수 있어요. 거절하면 상대는 더 보낼 수 없어요.</span><div class="r"><button type="button" class="y">수락</button><button type="button" class="n">거절</button></div>';
      g.querySelector('.y').onclick = function(){ answer(true); }; g.querySelector('.n').onclick = function(){ answer(false); };
    } else if (r.state === 'pending') { g.hidden = false; g.innerHTML = '<b>수락을 기다리고 있어요</b><span>' + A.esc(r.nick) + '님이 수락하면 이어서 보낼 수 있어요.</span>'; }
    else if (r.state === 'declined') { g.hidden = false; g.innerHTML = '<b>상대가 쪽지 대화를 거절했어요</b>'; }
    else c.hidden = false;
  }
  async function answer(y){ try { var r = await A.answer(cur.id, y); if (!r.ok) return A.toast(A.errText(r.error)); A.toast(y ? '수락했어요. 이제 둘이 쪽지를 주고받아요.' : '거절했어요.'); load(true); } catch (e) { A.toast(A.errText(e)); } }
  async function send(){
    if (!panel || !cur) return;
    var ta = panel.querySelector('textarea'), btn = panel.querySelector('.dmc-c button'), t = ta.value.trim(); if (!t) return;
    btn.disabled = true;
    try {
      var r = cur.id ? await A.reply(cur.id, t) : await A.first(cur.to, t);
      if (!r || !r.ok) return A.toast(A.errText(r && r.error));
      ta.value = ''; ta.style.height = 'auto'; try { A.notify(r.id); } catch (e) {}
      if (r.warn) A.toast('돈 · 계좌 이야기는 조심해 주세요.');
      if (!cur.id && r.thread) { cur.id = String(r.thread); delete cur.to; clearInterval(timer); timer = setInterval(function(){ if (!document.hidden) load(false); }, 3000);
        var full = panel.querySelector('.dmc-h a'); if (!full) { var a = document.createElement('a'); a.href = A.fullUrl(cur.id); a.setAttribute('aria-label', '크게 보기'); a.textContent = '⤢'; panel.querySelector('.dmc-h [data-x="min"]').before(a); } }
      load(true);
    } catch (e) { A.toast(A.errText(e)); } finally { btn.disabled = false; }
  }
  /* 처음 쪽지: 대화가 아직 없을 때 */
  function compose(to, nick, av){
    close(true); cur = { id: null, to: to }; shell(nick, '처음 쪽지 · 상대가 수락하면 대화가 열려요', av || '<span>✉️</span>', null); paint();
    panel.querySelector('.dmc-m').innerHTML = '<div class="em">☁️ 둘만 보는 쪽지예요.<br>처음 쪽지는 ' + A.esc(nick) + '님이 「수락」하면 대화가 열려요.<br>수락 전에는 한 통만 보낼 수 있어요.</div>';
    panel.querySelector('.dmc-c').hidden = false; setTimeout(function(){ if (panel) panel.querySelector('textarea').focus(); }, 60);
  }
  function init(a){
    A = a; css();
    if (listT) clearInterval(listT);
    listT = setInterval(poll, 6000); setTimeout(poll, 1200);
    document.addEventListener('visibilitychange', function(){ if (!document.hidden) poll(); });
  }
  window.DMCloud = { init: init, openThread: openThread, compose: compose, poll: poll, close: function(){ close(false); } };
})();
