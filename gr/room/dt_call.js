/* =====================================================================
   📞 단톡방 · 야자타임 · BOSS 번호 없는 통화 (2026-12-11 · 53_dantok_calls.sql)
   단골방 dgb_call.js 엔진을 그대로 가져왔습니다(신호: 방송 채널 'dtc-<통화 번호>', 소리 · 영상: WebRTC, 막히면 TURN).
   방마다 통화 시간(1년 연장마다 음성 600분 · 영상 60분, 보충권), 한 통화 최대 30분.
     DTCall.call({ room, to, video, who })   걸기 (to = 받을 사람 번호)
     DTCall.watch()                          내게 오는 전화를 몇 초마다 봄(방 · 첫 화면 · 쪽지함)
   ===================================================================== */
(function(){
  'use strict';
  if (window.DTCall) return;
  var STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];

  function ice(url, key){
    var p = fetch(url + '/functions/v1/aliascall-ice', { method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + key }, body: '{}' })
      .then(function(r){ return r.json(); })
      .then(function(d){
        if (d && d.turn === false) console.error('[dgbcall] 🔴 중계(TURN) 없이 STUN 만 받았습니다. 통신사가 다른 이동통신끼리는 안 붙을 수 있어요.');
        return (d && Array.isArray(d.iceServers) && d.iceServers.length) ? d.iceServers : STUN;
      })
      .catch(function(e){ console.error('[dgbcall] 🔴 중계 열쇠를 못 받았습니다. STUN 만 씁니다.', e); return STUN; });
    return Promise.race([p, new Promise(function(r){ setTimeout(function(){ r(STUN); }, 3500); })]);
  }

  /* ── 화면: 통화 창 하나 ─────────────────────────────── */
  var CSS = '.dgbc{position:fixed;inset:0;z-index:9999;background:#0E2423;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:space-between;' +
    'padding:max(28px,env(safe-area-inset-top,0px)) 20px max(28px,env(safe-area-inset-bottom,0px));font-family:inherit;text-align:center}' +
    '.dgbc .kwho{font-size:24px;font-weight:900;margin-top:24px}.dgbc .kst{font-size:16px;opacity:.85;margin-top:8px;min-height:22px}' +
    '.dgbc .kav{width:120px;height:120px;border-radius:50%;background:#1F6F6B;display:flex;align-items:center;justify-content:center;font-size:56px;margin:26px auto 0;box-shadow:0 0 0 0 rgba(232,115,74,.6)}' +
    '.dgbc.kringing .kav{animation:dgbcP 1.4s infinite}@keyframes dgbcP{0%{box-shadow:0 0 0 0 rgba(232,115,74,.55)}100%{box-shadow:0 0 0 34px rgba(232,115,74,0)}}' +
    '.dgbc video.krv{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000;z-index:-1}' +
    '.dgbc video.klv{position:absolute;right:14px;top:max(14px,env(safe-area-inset-top,0px));width:28vw;max-width:150px;aspect-ratio:3/4;object-fit:cover;border-radius:14px;border:2px solid rgba(255,255,255,.5);background:#000;transform:scaleX(-1)}' +
    '.dgbc.kvid .kav{display:none}.dgbc.kvid .ktop{background:rgba(0,0,0,.35);border-radius:16px;padding:8px 16px;align-self:flex-start;max-width:calc(100% - min(28vw,150px) - 24px)}.dgbc.kvid .kwho{font-size:19px;margin-top:0;overflow-wrap:anywhere}' +
    '.dgbc .kbar{display:flex;gap:22px;justify-content:center;align-items:center}' +
    '.dgbc .kbar button{width:68px;height:68px;border-radius:50%;border:none;font-size:26px;cursor:pointer;background:rgba(255,255,255,.18);color:#fff}' +
    '.dgbc .kbar button.koff{background:#fff;color:#0E2423}.dgbc .kbar button.kon{background:#FFD27A;color:#3A2400}.dgbc .kbar .kend{background:#E5484D;width:76px;height:76px;font-size:30px}.dgbc .kbar .kok{background:#2FB36B;width:76px;height:76px;font-size:30px}' +
    '.dgbc .kbar small{display:block;font-size:12px;margin-top:6px;opacity:.85}.dgbc .klab{display:flex;flex-direction:column;align-items:center}';
  function ui(o){
    if (!document.getElementById('dgbcCss')) { var s = document.createElement('style'); s.id = 'dgbcCss'; s.textContent = CSS; document.head.appendChild(s); }
    var T = o.t || function(k){ return k; };
    var el = document.createElement('div'); el.className = 'dgbc kringing' + (o.video ? ' kvid' : '');
    el.innerHTML = (o.video ? '<video class="krv" autoplay playsinline></video><video class="klv" autoplay playsinline muted></video>' : '') +
      '<audio class="kra" autoplay playsinline></audio>' +
      '<div class="ktop"><div class="kwho"></div><div class="kst"></div></div><div class="kav">' + (o.icon || '📞') + '</div>' +
      '<div class="kbar"></div>';
    el.querySelector('.kwho').textContent = o.who || '';
    document.body.appendChild(el);
    var api = {
      el: el,
      state: function(s){ el.querySelector('.kst').textContent = s; },
      live: function(){ el.classList.remove('kringing'); },
      buttons: function(list){
        var bar = el.querySelector('.kbar'); bar.innerHTML = '';
        list.forEach(function(b){ var w = document.createElement('div'); w.className = 'klab';
          var x = document.createElement('button'); x.type = 'button'; x.className = b.cls || ''; x.textContent = b.icon; x.setAttribute('aria-label', b.label);
          x.onclick = function(){ b.on(x); }; w.appendChild(x); var sm = document.createElement('small'); sm.textContent = b.label; w.appendChild(sm); bar.appendChild(w); });
      },
      close: function(){ try { el.remove(); } catch (e) {} }
    };
    return api;
  }
  function fmt(s){ s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  /* ── 공통 엔진 ─────────────────────────────────────── */
  function Engine(o){
    var E = { pc: null, local: null, ch: null, ended: false, queue: [], remoteSet: false, timers: [], startAt: 0, gotRemote: false };
    E.media = async function(){
      E.local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: o.video ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { max: 20 } } : false });
      if (o.video) { var lv = o.view.el.querySelector('.klv'); if (lv) lv.srcObject = E.local; }
      return E.local;
    };
    E.join = function(onMsg){
      return new Promise(function(res){
        E.ch = o.sb.channel('dtc-' + o.call, { config: { broadcast: { self: false } } });
        E.ch.on('broadcast', { event: 'sig' }, function(p){ try { onMsg(p.payload || {}); } catch (e) { console.warn('[dgbcall]', e); } });
        E.ch.subscribe(function(st){ if (st === 'SUBSCRIBED') res(); });
        setTimeout(res, 4000);
      });
    };
    E.send = function(m){ try { if (E.ch) E.ch.send({ type: 'broadcast', event: 'sig', payload: m }); } catch (e) {} };
    E.peer = async function(){
      var servers = await ice(o.url, o.key);
      var pc = E.pc = new RTCPeerConnection({ iceServers: servers });
      E.local.getTracks().forEach(function(t){ pc.addTrack(t, E.local); });
      pc.onicecandidate = function(ev){ if (ev.candidate) E.send({ t: 'ice', c: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate }); };
      pc.ontrack = function(ev){
        var st = ev.streams && ev.streams[0]; if (!st) return;
        var ra = o.view.el.querySelector('.kra'); if (ra && ra.srcObject !== st) { ra.srcObject = st; ra.play && ra.play().catch(function(){}); }
        if (o.video) { var rv = o.view.el.querySelector('.krv'); if (rv && rv.srcObject !== st) { rv.srcObject = st; rv.muted = true; rv.play && rv.play().catch(function(){}); } }
      };
      var lost = null;
      pc.onconnectionstatechange = function(){
        var s = pc.connectionState;
        if (s === 'connected') { clearTimeout(lost); lost = null; if (!E.startAt) { E.startAt = Date.now(); o.view.live(); E.tick(); } }
        if (s === 'disconnected') { o.view.state(o.t('연결이 불안정해요…', 'Connection is unstable…')); clearTimeout(lost); lost = setTimeout(function(){ E.end('lost'); }, 12000); }
        if (s === 'failed') E.end('lost');
      };
      return pc;
    };
    E.addIce = async function(c){
      if (!E.pc || !E.remoteSet) { E.queue.push(c); return; }
      try { await E.pc.addIceCandidate(c); } catch (e) {}
    };
    E.flushIce = async function(){ var q = E.queue; E.queue = []; for (var i = 0; i < q.length; i++) { try { await E.pc.addIceCandidate(q[i]); } catch (e) {} } };
    E.tick = function(){
      /* ⏱ 2026-12-12 「지난 시간 / 최대 N분」, 마지막 1분은 「⏰ 0:45 남았어요」 + 한 번 알림 (영상은 한 번에 최대 5분 · 55) */
      var iv = setInterval(function(){ if (E.ended) return clearInterval(iv);
        var el = (Date.now() - E.startAt) / 1000, lf = o.maxMin ? o.maxMin * 60 - el : 0;
        o.view.state(o.maxMin && lf <= 60 ? o.t('⏰ ' + fmt(Math.max(0, lf)) + ' 남았어요', '⏰ ' + fmt(Math.max(0, lf)) + ' left') : fmt(el) + (o.maxMin ? o.t(' / 최대 ' + o.maxMin + '분', ' / max ' + o.maxMin + ' min') : '')); }, 1000);
      E.timers.push(iv);
      if (o.maxMin > 1) E.timers.push(setTimeout(function(){ if (!E.ended) { try { D.toast(o.t('1분 뒤에 통화가 끝나요.', 'The call ends in 1 minute.')); navigator.vibrate && navigator.vibrate([80, 80, 80]); } catch (e) {} } }, (o.maxMin - 1) * 60e3));
      if (o.maxMin) E.timers.push(setTimeout(function(){ E.end('limit'); }, o.maxMin * 60e3));
    };
    E.end = function(why){
      if (E.ended) return; E.ended = true;
      if (E.spkUsed) { try { if (typeof AliasNative.callAudioEnd === 'function') AliasNative.callAudioEnd(); else AliasNative.setSpeaker(false); } catch (e) {} }
      E.send({ t: 'bye' });
      /* 어느 쪽이 어떻게 끝나든 서버에 「끝」을 남깁니다(안 그러면 다음 손님이 「통화 중」에 걸림) */
      if (o.call && o.finish && why !== 'declined') { try { o.finish(); } catch (e) {} }
      E.timers.forEach(function(x){ clearInterval(x); clearTimeout(x); });
      try { if (E.pc) E.pc.close(); } catch (e) {}
      try { if (E.local) E.local.getTracks().forEach(function(t){ t.stop(); }); } catch (e) {}
      setTimeout(function(){ try { if (E.ch) o.sb.removeChannel(E.ch); } catch (e) {} }, 600);
      var secs = E.startAt ? (Date.now() - E.startAt) / 1000 : 0;
      o.onEnd && o.onEnd(why, secs);
      var msg = why === 'declined' ? o.t('지금은 받기 어렵대요. 쪽지나 글로 남겨 주세요.', 'They can’t take the call right now.')
              : why === 'missed' ? o.t('받지 않았어요. 쪽지나 글로 남겨 주세요.', 'No answer.')
              : why === 'lost' ? o.t('연결이 끊겼어요.', 'The call was disconnected.')
              : why === 'limit' ? o.t('통화 시간(' + o.maxMin + '분)이 다 되어 끊었어요.', 'The call ended (time limit).')
              : secs ? o.t('통화를 마쳤어요 · ', 'Call ended · ') + fmt(secs) : o.t('통화를 끝냈어요.', 'Call ended.');
      o.view.state(msg); o.view.buttons([]);
      setTimeout(function(){ o.view.close(); }, 1800);
    };
    E.controls = function(hang){
      var list = [
        { icon: '🎤', label: o.t('내 목소리 끄기', 'Mute'), on: function(b){ var a = E.local && E.local.getAudioTracks()[0]; if (!a) return; a.enabled = !a.enabled; b.classList.toggle('koff', !a.enabled); b.textContent = a.enabled ? '🎤' : '🔇'; var l = b.parentNode && b.parentNode.querySelector('small'); if (l) l.textContent = a.enabled ? o.t('내 목소리 끄기', 'Mute') : o.t('내 목소리 켜기', 'Unmute'); } },
        { icon: '✕', label: o.t('끊기', 'End'), cls: 'kend', on: hang }
      ];
      /* 🔈 스피커 ↔ 귀에 대기 (2026-12-11): 앱의 창구(AliasNative.setSpeaker)가 있을 때만 */
      if (window.AliasNative && typeof AliasNative.setSpeaker === 'function') {
        var spk = !!o.video;
        list.splice(1, 0, { icon: '🔈', label: o.t(spk ? '스피커 끄기' : '스피커', 'Speaker'), cls: spk ? 'kon' : '', on: function(b){
          spk = !spk; try { AliasNative.setSpeaker(spk); } catch (e) {}
          E.spkUsed = true; b.classList.toggle('kon', spk);
          var l = b.parentNode && b.parentNode.querySelector('small'); if (l) l.textContent = spk ? o.t('스피커 끄기', 'Speaker off') : o.t('스피커', 'Speaker');
        } });
      }
      if (o.video) {
        list.unshift({ icon: '📷', label: o.t('카메라', 'Camera'), on: function(b){ var v = E.local && E.local.getVideoTracks()[0]; if (!v) return; v.enabled = !v.enabled; b.classList.toggle('koff', !v.enabled); } });
        list.push({ icon: '🔄', label: o.t('앞뒤', 'Flip'), on: async function(){
          try { var cur = E.local.getVideoTracks()[0]; var face = (cur.getSettings().facingMode === 'environment') ? 'user' : 'environment';
            var ns = await navigator.mediaDevices.getUserMedia({ video: { facingMode: face, width: { ideal: 640 }, height: { ideal: 480 } } });
            var nt = ns.getVideoTracks()[0]; var sd = E.pc.getSenders().filter(function(s){ return s.track && s.track.kind === 'video'; })[0];
            if (sd) await sd.replaceTrack(nt); cur.stop(); E.local.removeTrack(cur); E.local.addTrack(nt);
            var lv = o.view.el.querySelector('.klv'); if (lv) { lv.srcObject = E.local; lv.style.transform = face === 'user' ? 'scaleX(-1)' : 'none'; }
          } catch (e) {} } });
      }
      o.view.buttons(list);
    };
    return E;
  }
  function micError(o, e){
    var n = (e && e.name) || '';
    return n === 'NotAllowedError' || n === 'SecurityError'
      ? o.t('마이크' + (o.video ? ' · 카메라' : '') + ' 사용을 허락해야 통화할 수 있어요. 휴대폰 · 브라우저 설정에서 허락해 주세요.', 'Please allow microphone' + (o.video ? ' and camera' : '') + ' access to call.')
      : n === 'NotFoundError' ? o.t('마이크' + (o.video ? ' · 카메라' : '') + '를 찾지 못했어요.', 'No microphone' + (o.video ? ' or camera' : '') + ' found.')
      : o.t('통화를 시작하지 못했어요. 다시 해 주세요.', 'Could not start the call. Please try again.');
  }


  var D = window.DT, busy = false;
  function base(o){ o.sb = D.sb; o.url = D.URL0; o.key = D.sb.supabaseKey; o.toast = D.toast; o.rpc = D.rpc; o.t = function(k){ return k; }; return o; }
  function can(){
    if (!navigator.mediaDevices || !window.RTCPeerConnection) { D.toast('이 기기에서는 통화가 안 돼요. 앱이나 최신 크롬 · 사파리에서 열어 주세요.'); return false; }
    if (window.PPO_GARIM) { D.toast('통화는 앱에서 할 수 있어요.'); return false; }
    return true;
  }
  var ERRS = { call_plan: '이용 기간이 남아 있는 방에서 통화할 수 있어요.', call_used_up: '이 방의 통화 시간을 다 썼어요. 메뉴(☰) → 통화에서 보충하거나 1년 연장을 하면 더해져요.',
    call_off: '이분은 지금 통화를 받지 않아요. 쪽지를 보내 보세요.',
    line_busy: '지금 다른 통화 중이에요. 잠시 뒤 다시 걸어 주세요.', too_many: '잠시 뒤에 다시 걸어 주세요.', dm_blocked: '통화할 수 없는 사람이에요.',
    not_member: '방에 들어간 뒤 걸 수 있어요.', no_coin: '🪙 공중전화 동전이 모자라요. ☎ 공중전화 → 🪙 동전에서 받을 수 있어요.', not_found: '받을 사람을 찾지 못했어요.', self: '나에게는 걸 수 없어요.' };

  /* ── 걸기 ── */
  async function call(a){
    if (busy || !can()) return; busy = true;
    var o = base({ video: !!a.video, who: a.who || '' });
    o.view = ui({ video: o.video, who: o.who, t: o.t, icon: o.video ? '🎥' : '📞' });
    o.view.state('마이크를 준비하는 중…');
    var E = Engine(o), ring = null, gotReady = false, offerSdp = null, offerIv = null;
    o.onEnd = function(){ busy = false; if (!E.startAt) { try { window.DTCoin && DTCoin.notConnected && DTCoin.notConnected(); } catch (e) {} } };   // 🪙 안 받으면 동전이 반환구로
    /* 🪙 2026-12-22 공중전화 동전: 연결되면 짤랑 · 3분마다 뚜— (dt_coin.js) */
    var lv0 = o.view.live; o.view.live = function(){ lv0.apply(this, arguments); try { window.DTCoin && DTCoin.callLive(E); } catch (e) {} };
    o.view.buttons([{ icon: '✕', label: '취소', cls: 'kend', on: function(){ E.end('me'); } }]);
    try { await E.media(); } catch (e) { o.view.close(); busy = false; D.toast(micError(o, e)); return; }
    var r; try { r = await D.rpc('dt_call_start', { p_room: a.room, p_to: a.to, p_video: o.video }); } catch (e) { r = { ok: false, error: /no_coin/.test(String(e && e.message)) ? 'no_coin' : D.errText(e) }; }
    if (r && r.error === 'no_coin') { E.ended = true; E.local.getTracks().forEach(function(t){ t.stop(); }); o.view.close(); busy = false; if (window.DTCoin) DTCoin.short(); else D.toast('🪙 공중전화 동전이 모자라요.'); return; }
    if (E.ended) return;
    if (!r || !r.ok) { E.local.getTracks().forEach(function(t){ t.stop(); }); o.view.close(); busy = false; D.toast(ERRS[r && r.error] || D.errText((r && r.error) || 'fail')); return; }
    o.call = r.call; o.maxMin = r.max_min || 30; if (r.who) o.view.el.querySelector('.kwho').textContent = r.who;
    try { var s0 = (await D.sb.auth.getSession()).data.session;
      fetch(D.URL0 + '/functions/v1/dantok-notify', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: D.sb.supabaseKey, Authorization: 'Bearer ' + s0.access_token },
        body: JSON.stringify({ call: r.call }) }).catch(function(){}); } catch (e) {}
    o.view.state('부르는 중…');
    o.finish = function(){ D.rpc('dt_call_set', { p_call: o.call, p_state: 'done' }).catch(function(){}); };
    function hang(){ if (!E.ended) E.end('me'); }
    o.view.buttons([{ icon: '✕', label: '취소', cls: 'kend', on: hang }]);
    await E.join(async function(m){
      if (E.ended) return;
      if (m.t === 'ready' && !gotReady) {
        gotReady = true; clearInterval(ring); o.view.state('연결하는 중…'); E.controls(hang);
        var pc = await E.peer();
        var off = await pc.createOffer(); await pc.setLocalDescription(off); offerSdp = { type: pc.localDescription.type, sdp: pc.localDescription.sdp };
        E.send({ t: 'offer', sdp: offerSdp });
        offerIv = setInterval(function(){ if (E.ended || E.remoteSet) return clearInterval(offerIv); E.send({ t: 'offer', sdp: offerSdp }); }, 2000);
        E.timers.push(offerIv);
      } else if (m.t === 'answer' && E.pc && !E.remoteSet) { await E.pc.setRemoteDescription(m.sdp); E.remoteSet = true; await E.flushIce(); }
      else if (m.t === 'ice' && m.c) { E.addIce(m.c); }
      else if (m.t === 'bye') { E.end('peer'); }
    });
    var t0 = Date.now();
    ring = setInterval(async function(){
      if (E.ended || gotReady) return clearInterval(ring);
      if (Date.now() - t0 > 46000) { clearInterval(ring); E.end('missed'); return; }
      try { var s = await D.rpc('dt_call_state', { p_call: o.call }); if (s && (s.state === 'declined' || s.state === 'missed' || s.state === 'done')) { clearInterval(ring); E.end(s.state === 'declined' ? 'declined' : 'missed'); } } catch (e) {}
    }, 2500);
    E.timers.push(ring);
  }

  /* ── 받기 ── */
  function incoming(rg){
    if (busy) return; busy = true;
    var o = base({ video: !!rg.video, who: (rg.ext ? '☎ ' + rg.ext + ' · ' : '') + (rg.who || '단톡 친구') + (rg.is_owner ? ' (방장)' : ''), call: rg.call, maxMin: rg.max_min || 30 });
    o.view = ui({ video: o.video, who: o.who, t: o.t, icon: o.video ? '🎥' : '📞' });
    o.view.state((rg.shop ? rg.shop + ' · ' : '') + (o.video ? '영상 통화가 왔어요' : '전화가 왔어요'));
    var E = Engine(o), readyIv = null, answered = null;
    o.onEnd = function(){ busy = false; };
    o.finish = function(){ D.rpc('dt_call_set', { p_call: o.call, p_state: 'done' }).catch(function(){}); };
    function hang(){ if (!E.ended) E.end('me'); }
    function closeQuiet(msg){ E.ended = true; E.timers.forEach(function(x){ clearInterval(x); clearTimeout(x); }); if (msg) { o.view.state(msg); o.view.buttons([]); setTimeout(o.view.close, 1500); } else o.view.close(); busy = false; }
    var gone = setInterval(async function(){
      if (E.ended || answered) return clearInterval(gone);
      try { var r = await D.rpc('dt_call_state', { p_call: o.call }); if (!r || r.state !== 'ring') closeQuiet('상대가 전화를 끊었어요.'); } catch (e) {}
    }, 3000);
    E.timers.push(gone);
    o.view.buttons([
      { icon: '✕', label: '거절', cls: 'kend', on: function(){ D.rpc('dt_call_set', { p_call: o.call, p_state: 'declined' }).catch(function(){}); closeQuiet(); } },
      { icon: o.video ? '🎥' : '📞', label: '받기', cls: 'kok', on: async function(){
        if (!can()) { D.rpc('dt_call_set', { p_call: o.call, p_state: 'declined' }).catch(function(){}); closeQuiet(); return; }
        clearInterval(gone); answered = Date.now(); o.view.state('연결하는 중…');
        try { await E.media(); } catch (e) { D.toast(micError(o, e)); D.rpc('dt_call_set', { p_call: o.call, p_state: 'declined' }).catch(function(){}); closeQuiet(); return; }
        var r = await D.rpc('dt_call_set', { p_call: o.call, p_state: 'live' }).catch(function(){ return null; });
        if (!r || !r.ok) { E.local.getTracks().forEach(function(t){ t.stop(); }); closeQuiet('상대가 이미 끊었어요.'); return; }
        E.controls(hang);
        var pc = await E.peer(), lastOffer = null, myAnswer = null;
        await E.join(async function(m){
          if (E.ended) return;
          if (m.t === 'offer') {
            if (lastOffer === m.sdp.sdp && myAnswer) { E.send({ t: 'answer', sdp: myAnswer }); return; }
            lastOffer = m.sdp.sdp;
            await pc.setRemoteDescription(m.sdp); E.remoteSet = true; await E.flushIce();
            var ans = await pc.createAnswer(); await pc.setLocalDescription(ans); myAnswer = { type: pc.localDescription.type, sdp: pc.localDescription.sdp };
            E.send({ t: 'answer', sdp: myAnswer });
          } else if (m.t === 'ice' && m.c) { E.addIce(m.c); }
          else if (m.t === 'bye') { E.end('peer'); }
        });
        E.send({ t: 'ready' });
        readyIv = setInterval(function(){ if (E.ended || E.remoteSet) return clearInterval(readyIv); E.send({ t: 'ready' });
          if (Date.now() - answered > 25000) { clearInterval(readyIv); hang(); } }, 1200);
        E.timers.push(readyIv);
      } }
    ]);
    E.timers.push(setTimeout(function(){ if (!answered && !E.ended) closeQuiet(); }, Math.max(5000, 46000 - (Date.now() - new Date(rg.at).getTime()))));
    try { if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]); } catch (e) {}
  }

  /* ── 내게 오는 전화 보기: 화면이 보일 때만 4초마다(로그인 된 사람만) ── */
  var seen = {}, watching = false;
  function watch(){
    if (watching || window.PPO_GARIM) return; watching = true;
    async function tick(){
      if (busy || document.hidden) return;
      try { var s = (await D.sb.auth.getSession()).data.session; if (!s) return;
        var r = await D.rpc('dt_call_ring'); if (r && r.call && !seen[r.call]) { seen[r.call] = 1; incoming(r); } } catch (e) {}
    }
    setInterval(tick, 4000); setTimeout(tick, 800);
    document.addEventListener('visibilitychange', function(){ if (!document.hidden) tick(); });
  }

  window.DTCall = { call: call, watch: watch, ERRS: ERRS };
  if (D) watch();
})();
