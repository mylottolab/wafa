/* =====================================================================
   위브앱 — AI 전화비서 (weave_secretary.js · 2026-12-20 · 1단계 시험판)
   와파 · 부름 · 바로너 통화 화면이 같이 씁니다(같은 파일을 복사).

   거는 쪽에서만 돕니다. 상대(주인)가 비서를 켜 두었으면
     · 항상(always)     : 주인을 울리지 않고 처음부터 비서와 통화
     · 안 받을 때(noanswer) : 안 받음 · 거절 뒤 음성사서함 대신 비서와 통화
   비서 = 오픈AI 실시간 대화. 출입증과 지시문은 서버 함수 secretary 가 줍니다(규칙 전체는 오지 않음).
   ⚠ AudioContext 를 쓰지 않습니다(weave_interp.js 와 같은 이유). <audio> 로만 틉니다.

   쓰는 법(화면 쪽):
     const p = await WS.peer(sb, linkId)            → { on, mode, vip }
     const r = await WS.run({ sb, fnBase, linkId, app, lang, ui })   → { ok, ring?, ended? }
        ui = { status(text), sub(text), acts(html 또는 노드 배열), caption(who, text), done(info) }
   ===================================================================== */
(function () {
  var WS = window.WS = window.WS || {};
  WS.active = null;
  var URGENT = /급해|급한|응급|사고|병원|경찰|119|112|위급|살려|emergency|urgent|accident|hospital|police/i;

  WS.peer = async function (sb, linkId) {
    try {
      var r = await sb.rpc('sec_peer', { p_link: linkId });
      return (r && !r.error && r.data) || { on: false };
    } catch (e) { return { on: false }; }
  };

  function T(lang, ko, en) { return lang === 'en' ? en : ko; }

  async function post(fnBase, sb, body) {
    var tok = (await sb.auth.getSession()).data.session.access_token;
    var r = await fetch(fnBase + '/secretary', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify(body) });
    return r.json().catch(function () { return { ok: false, error: 'server' }; });
  }

  WS.run = async function (o) {
    var L = o.lang || 'ko', ui = o.ui || {};
    var say = function (k, a, b) { try { ui[k] && ui[k](a, b); } catch (x) {} };
    say('status', T(L, '🤖 AI 비서 위브에게 연결하는 중…', '🤖 Connecting to Weve, the AI secretary…'));
    var st = await post(o.fnBase, o.sb, Object.assign({ act: 'start', link_id: o.linkId, lang: L, app: o.app || '' }, o.startBody || {}));   /* 🔴 2026-12-20 위브 대신 걸기: startBody = { act:'ai_start', job_id } */
    if (st && st.ok && st.ring) return { ok: true, ring: true };
    if (!st || !st.ok || !st.secret) return { ok: false, error: (st && st.error) || 'server' };

    var a = { id: st.call_id, pc: null, mic: null, player: null, beat: null, timer: null, lines: [], done: false, urgent: false };
    WS.active = a;
    var finish = async function (reason) {
      if (a.done) return; a.done = true;
      clearInterval(a.beat); clearTimeout(a.timer);
      try { a.pc && a.pc.close(); } catch (x) {}
      try { a.mic && a.mic.getTracks().forEach(function (t) { t.stop(); }); } catch (x) {}
      try { a.player && (a.player.srcObject = null); } catch (x) {}
      WS.active = null;
      say('status', T(L, '🤖 비서 통화가 끝났어요', '🤖 The secretary call has ended'));
      say('sub', T(L, '말씀하신 내용은 주인에게 전해집니다.', 'Your message will be passed on.'));
      var r = await post(o.fnBase, o.sb, { act: 'finish', call_id: a.id, transcript: a.lines, reason: reason || 'end' });
      say('done', { reason: reason, saved: !!(r && r.ok), urgent: a.urgent });
    };
    a.finish = finish;

    try {
      a.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      var pc = a.pc = new RTCPeerConnection();
      pc.addTrack(a.mic.getAudioTracks()[0], a.mic);
      pc.ontrack = function (e) {
        if (!e.track || e.track.kind !== 'audio') return;
        var p = a.player = new Audio(); p.autoplay = true; p.playsInline = true;
        p.srcObject = (e.streams && e.streams[0]) || new MediaStream([e.track]);
        p.play().catch(function () {});
      };
      var dc = pc.createDataChannel('oai-events');
      dc.onopen = function () {
        /* 비서가 먼저 인사합니다(지시문의 AI 안내 문구로 시작) */
        try { dc.send(JSON.stringify({ type: 'response.create' })); } catch (x) {}
      };
      var cur = { ai: '' };
      dc.onmessage = function (e) {
        var ev; try { ev = JSON.parse(e.data); } catch (x) { return; }
        var t = ev.type || '';
        if (/output_audio_transcript\.delta$|audio_transcript\.delta$/.test(t)) { cur.ai += ev.delta || ''; say('caption', 'ai', cur.ai.slice(-160)); }
        else if (/output_audio_transcript\.done$|audio_transcript\.done$/.test(t)) {
          var s = (ev.transcript || cur.ai || '').trim(); cur.ai = '';
          if (s) { a.lines.push({ r: 'ai', t: s }); say('caption', 'ai', s.slice(-160)); }
        } else if (/input_audio_transcription\.completed$/.test(t)) {
          var c = (ev.transcript || '').trim();
          if (c) {
            a.lines.push({ r: 'caller', t: c }); say('caption', 'me', c.slice(-160));
            if (!a.urgent && URGENT.test(c)) { a.urgent = true; say('sub', T(L, '🚨 급한 일로 표시했어요. 주인에게 바로 알립니다.', '🚨 Marked urgent. The owner will be alerted.')); }
          }
        } else if (t === 'error') { console.warn('[sec] 오픈AI 오류', ev.error); }
      };
      var offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      var r = await fetch('https://api.openai.com/v1/realtime/calls', {
        method: 'POST', body: offer.sdp, headers: { Authorization: 'Bearer ' + st.secret, 'Content-Type': 'application/sdp' } });
      if (!r.ok) throw new Error('openai_sdp_' + r.status);
      await pc.setRemoteDescription({ type: 'answer', sdp: await r.text() });
      pc.onconnectionstatechange = function () { if (/failed|closed/.test(pc.connectionState)) finish('net'); };
    } catch (e) {
      console.error('[sec] 연결 실패', e);
      await finish('connect_fail');
      return { ok: false, error: 'connect' };
    }

    say('status', T(L, '🤖 ' + (st.owner_name ? st.owner_name + '님의 ' : '') + 'AI 비서 위브와 통화 중', '🤖 Talking with Weve, ' + (st.owner_name ? st.owner_name + "'s " : 'the ') + 'AI secretary'));
    say('sub', T(L, '이 통화는 기록되어 주인에게 전해집니다', 'This call is recorded and passed on to the owner'));
    var btn = document.createElement('button');
    btn.type = 'button'; btn.textContent = T(L, '통화 끝내기', 'End call');
    btn.style.cssText = 'margin:8px;padding:14px 24px;border:0;border-radius:14px;font:inherit;font-weight:800;font-size:16px;cursor:pointer;color:#fff;background:#D93A3A';
    btn.addEventListener('click', function () { finish('caller_end'); });
    say('acts', [btn]);

    a.beat = setInterval(async function () {
      var b = await post(o.fnBase, o.sb, { act: 'beat', call_id: a.id });
      if (!b || !b.ok) finish(b && b.error || 'beat');
    }, 20000);
    a.timer = setTimeout(function () { finish('max'); }, ((st.max_sec || 180) + 5) * 1000);
    return { ok: true, call_id: a.id };
  };

  WS.stop = function (reason) { if (WS.active && WS.active.finish) WS.active.finish(reason || 'leave'); };
})();
