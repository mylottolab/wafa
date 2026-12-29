/* 📻 보이는 개인 라디오 — 함께 쓰는 도구 (2026-12-29)
   RADIO.upload(kind, file|blob, ext, slug)  파일 올리기 (함수 radio-media 가 R2 또는 기본 저장소 주소를 줌) → 공개 주소
   RADIO.tone(kind)                           ☎️ 신호음 (ring 연결음 · busy 통화 중 · click 다이얼) — 웹 오디오로 만들어 냄(파일 없음)
   RADIO.theme(station)                       🎨 방송국 색 · 탭 이름 · 아이콘 · 홈 화면 추가(manifest)
   RADIO.shrink(file, max, q)                 그림 줄이기(JPEG) */
(function () {
  'use strict';
  var R = window.RADIO = {};
  // 🛒 이 화면에서 사는 곳을 보여도 되나 — 인터넷 · DJ 위브 앱 · 위브 라디오 앱만. 다른 앱(와파 · 부름 · 폰플러스원 · 중고폰 · 단톡방 등) 안에서는 사는 곳을 보이지도 말하지도 않음
  R.shopOk = function () {
    if (window.AliasNative && /DJWeve|WeveRadio/.test(navigator.userAgent)) return true;
    if (window.AliasNative || window.KFNative || window.BurumApp || window.webkit && window.webkit.messageHandlers && !/DJWeve|WeveRadio/.test(navigator.userAgent) && /iPhone|iPad/.test(navigator.userAgent) && !/Safari\//.test(navigator.userAgent)) return false;
    try { if (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) return /DJWeve|WeveRadio/.test(navigator.userAgent); } catch (e) { return false; }
    return !/; wv\)/.test(navigator.userAgent);
  };
  R.fn = function (name) { return AL.SUPABASE_URL + '/functions/v1/' + name; };
  R.post = async function (name, body) {
    var s = await AL.sb.auth.getSession(); var tk = s && s.data && s.data.session ? s.data.session.access_token : AL.SUPABASE_ANON;
    var r = await fetch(R.fn(name), { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: AL.SUPABASE_ANON, Authorization: 'Bearer ' + tk }, body: JSON.stringify(body) });
    try { return await r.json(); } catch (e) { return { ok: false, error: 'fail' }; }
  };
  R.upload = async function (kind, file, ext, slug, onProg) {
    var d = await R.post('radio-media', { kind: kind, ext: ext, size: file.size, slug: slug || '' });
    if (!d || !d.ok) return d || { ok: false, error: 'fail' };
    if (d.mode === 'r2') {
      var r = await fetch(d.put, { method: 'PUT', headers: { 'Content-Type': d.type }, body: file });
      if (!r.ok) return { ok: false, error: 'upload' };
    } else {
      var u = await AL.sb.storage.from('radio-media').uploadToSignedUrl(d.path, d.token, file, { contentType: d.type });
      if (u.error) return { ok: false, error: 'upload' };
    }
    return { ok: true, url: d.url, path: d.path };
  };
  R.shrink = function (file, max, q) {
    return new Promise(function (ok, no) {
      var img = new Image(); img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, (max || 1600) / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
        c.toBlob(function (b) { b ? ok(b) : no(new Error('img')); }, 'image/jpeg', q || 0.85);
      };
      img.onerror = function () { no(new Error('img')); }; img.src = URL.createObjectURL(file);
    });
  };
  /* ☎️ 신호음 */
  var AC = null; function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
  function beep(f1, f2, start, dur, vol) {
    var c = ac(); if (!c) return; var g = c.createGain(); g.gain.value = vol || 0.08; g.connect(c.destination);
    [f1, f2].forEach(function (f) { if (!f) return; var o = c.createOscillator(); o.frequency.value = f; o.connect(g); o.start(c.currentTime + start); o.stop(c.currentTime + start + dur); });
  }
  R.tone = function (kind) {
    if (kind === 'click') { beep(1200, 0, 0, 0.03, 0.05); return 0; }
    if (kind === 'ring') { beep(440, 480, 0, 1, 0.07); beep(440, 480, 3, 1, 0.07); return 4200; }                 // 연결음 두 번
    if (kind === 'busy') { for (var i = 0; i < 6; i++) beep(480, 620, i, 0.5, 0.08); return 6000; }             // 뚜— 뚜— (통화 중)
    if (kind === 'hang') { beep(480, 620, 0, 0.25, 0.06); return 300; }
    return 0;
  };
  R.unlock = function () { ac(); };
  /* 🎨 방송국 모습 */
  var STYLES = {
    classic: { bg: '#F7F3FF', card: '#FFFFFF', ink: '#1E1530', sub: '#6B5E85', line: '#E7DFF7', pl: '#EEE6FF' },
    paper: { bg: '#F6EFE3', card: '#FFFBF3', ink: '#2E241A', sub: '#7A6A55', line: '#E8DCC6', pl: '#F1E6D2' },
    night: { bg: '#0E1220', card: '#171C2E', ink: '#EEF1FF', sub: '#A5ADC9', line: '#28304A', pl: '#222A44' },
    neon: { bg: '#07060D', card: '#120F1F', ink: '#F5F2FF', sub: '#B6A9E0', line: '#2B2245', pl: '#1F1834' }
  };
  R.theme = function (st) {
    var th = st.theme || {}, base = STYLES[th.style] || STYLES[(th.bg && R.dark(th.bg)) ? 'night' : 'classic'], css = document.documentElement.style;
    var acc = th.accent || st.color || '#7C3AED';
    css.setProperty('--bg', th.bg || base.bg); css.setProperty('--card', base.card); css.setProperty('--ink', th.fg || base.ink); css.setProperty('--sub', base.sub);
    css.setProperty('--line', base.line); css.setProperty('--pl', base.pl); css.setProperty('--p', acc); css.setProperty('--pd', acc); css.setProperty('--pk', acc);
    document.title = st.call_name + (st.freq ? ' ' + st.freq : '') + (st.slogan ? ' — ' + st.slogan : '');
    var icon = st.logo || R.letterIcon(st.call_name, acc);
    var set = function (rel, href) { var l = document.querySelector('link[rel="' + rel + '"]'); if (!l) { l = document.createElement('link'); l.rel = rel; document.head.appendChild(l); } l.href = href; };
    set('icon', icon); set('apple-touch-icon', icon);
    var m = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (!m) { m = document.createElement('meta'); m.name = 'apple-mobile-web-app-title'; document.head.appendChild(m); } m.content = st.call_name;
    var tc = document.querySelector('meta[name="theme-color"]'); if (!tc) { tc = document.createElement('meta'); tc.name = 'theme-color'; document.head.appendChild(tc); } tc.content = th.bg || base.bg;
    try {   // 홈 화면에 추가 → 방송국 이름 · 로고로
      var man = { name: st.call_name + (st.freq ? ' ' + st.freq : ''), short_name: st.call_name, start_url: location.origin + '/fm/' + st.slug, scope: location.origin + '/', display: 'standalone',
                  background_color: th.bg || base.bg, theme_color: th.bg || base.bg, icons: [{ src: icon, sizes: '512x512', type: st.logo ? 'image/png' : 'image/svg+xml', purpose: 'any' }] };
      set('manifest', URL.createObjectURL(new Blob([JSON.stringify(man)], { type: 'application/manifest+json' })));
    } catch (e) {}
  };
  R.dark = function (hex) { var n = parseInt(String(hex).slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 128; };
  R.letterIcon = function (name, color) {
    var ch = String(name || 'FM').trim().slice(0, 2);
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="110" fill="' + color + '"/><text x="256" y="300" font-size="190" font-family="sans-serif" font-weight="900" text-anchor="middle" fill="#fff">' +
      ch.replace(/[<&]/g, '') + '</text><text x="256" y="410" font-size="64" font-family="sans-serif" font-weight="800" text-anchor="middle" fill="rgba(255,255,255,.8)">ON AIR</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };
  R.hhmm = function (m) { if (m === 1440) return '24:00'; m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
})();
