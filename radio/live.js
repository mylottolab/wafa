/* 🔴 보이는 개인 라디오 — 실시간 목소리 (2026-12-30)  함수 radio-live + Cloudflare Realtime
   RLIVE.post(op, body)          함수 부르기 (로그인했으면 그 표도 함께)
   RLIVE.send(op, extra)         내 마이크를 올림 → { pc, stream, stop() }
   RLIVE.listen(target, extra)   진행자('host') · 전화 건 사람('caller') 목소리를 들음 → { pc, audio, stop() } */
(function () {
  'use strict';
  var R = window.RLIVE = {}, ICE = null;
  R.post = async function (op, body) {
    var h = { 'Content-Type': 'application/json', apikey: AL.SUPABASE_ANON, Authorization: 'Bearer ' + AL.SUPABASE_ANON };
    try { var s = await AL.sb.auth.getSession(); if (s && s.data && s.data.session) h.Authorization = 'Bearer ' + s.data.session.access_token; } catch (e) {}
    try {
      var r = await fetch(AL.SUPABASE_URL + '/functions/v1/radio-live', { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ op: op }, body || {})) });
      return await r.json();
    } catch (e) { return { ok: false, error: 'net' }; }
  };
  async function ice() {
    if (ICE) return ICE;
    var d = await R.post('ice'); ICE = (d && d.ok && d.iceServers) || [{ urls: 'stun:stun.cloudflare.com:3478' }];
    setTimeout(function () { ICE = null; }, 3600e3);
    return ICE;
  }
  function gathered(pc) {   // 주소 모으기 끝날 때까지(최대 3초)
    return new Promise(function (ok) {
      if (pc.iceGatheringState === 'complete') return ok();
      var t = setTimeout(ok, 3000);
      pc.addEventListener('icegatheringstatechange', function () { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } });
    });
  }
  R.send = async function (op, extra) {
    var stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    var pc = new RTCPeerConnection({ iceServers: await ice(), bundlePolicy: 'max-bundle' });
    var tr = pc.addTransceiver(stream.getAudioTracks()[0], { direction: 'sendonly' });
    await pc.setLocalDescription(await pc.createOffer()); await gathered(pc);
    var d = await R.post(op, Object.assign({ sdp: pc.localDescription.sdp, mid: tr.mid }, extra || {}));
    var stop = function () { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} try { pc.close(); } catch (e) {} };
    if (!d || !d.ok) { stop(); var er = new Error((d && d.error) || 'fail'); throw er; }
    await pc.setRemoteDescription(d.answer);
    return { pc: pc, stream: stream, stop: stop, mute: function (on) { stream.getAudioTracks().forEach(function (t) { t.enabled = !on; }); } };
  };
  R.listen = async function (target, extra) {
    var pc = new RTCPeerConnection({ iceServers: await ice(), bundlePolicy: 'max-bundle' });
    var audio = new Audio(); audio.autoplay = true; audio.setAttribute('playsinline', '');
    pc.ontrack = function (e) { audio.srcObject = new MediaStream([e.track]); var p = audio.play(); if (p && p.catch) p.catch(function () { if (R.onBlocked) R.onBlocked(audio); }); };
    var stop = function () { try { audio.pause(); audio.srcObject = null; } catch (e) {} try { pc.close(); } catch (e) {} };
    var d = await R.post('sub', Object.assign({ target: target }, extra || {}));
    if (!d || !d.ok) { stop(); throw new Error((d && d.error) || 'fail'); }
    await pc.setRemoteDescription(d.offer);
    await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc);
    var a = await R.post('answer', { sid: d.sid, sig: d.sig, sdp: pc.localDescription.sdp });
    if (!a || !a.ok) { stop(); throw new Error('answer'); }
    return { pc: pc, audio: audio, stop: stop };
  };
})();
