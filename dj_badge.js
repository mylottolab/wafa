/* =====================================================================
   🎵 첫 화면 「DJ 위브」 띠 (2026-12-29) — 모든 앱 공용 · 원본은 wafa/dj_badge.js (다른 앱에는 같은 파일을 복사)
   쓰는 법: <script src="dj_badge.js?v=…" data-app="wafa" data-after=".wf-top" defer></script>
     · data-app  : 어느 앱에서 왔는지 (DJ 방 기록용 src)
     · data-after: 이 요소 바로 아래(다른 띠들 밑)에 넣음
   누르면 DJ 위브(wafa.kr/dj/)가 열립니다. ✕ 를 누르면 이 폰에서는 다시 안 보임.
   📻 2026-12-29: 바로 밑에 「위브 라디오」 띠도 함께 (wafa.kr/radio/ · 따로 ✕). 듣기 안내만 — 사는 곳은 보이지 않음.
   ===================================================================== */
(function () {
  'use strict';
  if (window.__djBadge) return; window.__djBadge = 1;
  var me = document.currentScript;
  var APP = (me && me.getAttribute('data-app')) || 'app';
  var AFTER = me && me.getAttribute('data-after');
  var offDj = false, offRd = false;
  try { offDj = localStorage.getItem('dj_badge_off') === '1'; offRd = localStorage.getItem('radio_badge_off') === '1'; } catch (e) {}
  if (offDj && offRd) return;
  var EN = function () { return !!(window.AL && AL.lang === 'en'); };
  var HOME = (location.hostname === 'wafa.kr' || location.hostname === 'www.wafa.kr');
  var URL0 = HOME ? '/dj/?src=' + APP : 'https://wafa.kr/dj/?src=' + encodeURIComponent(APP);
  var URL1 = HOME ? '/radio/?src=' + APP : 'https://wafa.kr/radio/?src=' + encodeURIComponent(APP);
  var css = '.djb{display:flex;align-items:center;gap:10px;width:calc(100% - 24px);margin:8px 12px;padding:11px 14px;border-radius:14px;' +
    'background:linear-gradient(135deg,#4C1D95,#7C3AED 60%,#DB2777);color:#fff;text-decoration:none;box-shadow:0 2px 10px rgba(0,0,0,.14);box-sizing:border-box}' +
    '.djb .ic{font-size:26px;line-height:1}.djb .tx{flex:1;min-width:0}.djb b{display:block;font-size:16px}.djb small{display:block;opacity:.9;font-size:13px;line-height:1.35}' +
    '.djb.rdb{background:linear-gradient(135deg,#0F172A,#1E3A8A 55%,#0EA5E9)}' +
    '.djb .x{background:rgba(255,255,255,.18);border:0;color:#fff;width:30px;height:30px;border-radius:15px;font-size:15px;cursor:pointer;flex:none}';
  function strip(cls, url, icon, title, sub, key) {
    var a = document.createElement('a'); a.className = cls; a.href = url;
    a.innerHTML = '<span class="ic" aria-hidden="true">' + icon + '</span><span class="tx"><b>' + title + '</b><small>' + sub + '</small></span>' +
      '<button class="x" type="button" aria-label="' + (EN() ? 'Hide' : '숨기기') + '">✕</button>';
    a.querySelector('.x').onclick = function (e) { e.preventDefault(); e.stopPropagation(); try { localStorage.setItem(key, '1'); } catch (er) {} a.remove(); };
    return a;
  }
  function put() {
    var at = AFTER && document.querySelector(AFTER); if (!at || document.querySelector('.djb')) return !!at;
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    // 다른 띠(최근 업데이트 · 위브 전화 · 단톡방)가 있으면 그 밑에
    var n = at; while (n.nextElementSibling && /^(wn|wvb|wre)/.test(n.nextElementSibling.className || '')) n = n.nextElementSibling;
    if (!offDj) { var a = strip('djb', URL0, '🎧', EN() ? '🎵 DJ Weve — listen together' : '🎵 DJ 위브 — 신청곡 같이 듣기',
      EN() ? 'Say a song and it plays · family rooms · music café · request shows' : '말로 신청하면 찾아 틀어 줘요 · 가족방 · 음악다방 · 신청곡 방송', 'dj_badge_off');
      n.parentNode.insertBefore(a, n.nextSibling); n = a; }
    if (!offRd) { var b = strip('djb rdb', URL1, '📻', EN() ? '📻 Weve Radio — personal stations' : '📻 위브 라디오 — 개인 방송국 듣기',
      EN() ? 'Tune in · request by box, phone or postcard' : '방송국을 골라 듣고 · 신청곡 · 전화 · 엽서로 참여해요', 'radio_badge_off');
      n.parentNode.insertBefore(b, n.nextSibling); }
    return true;
  }
  if (!put()) { var k = 0, iv = setInterval(function () { if (put() || ++k > 20) clearInterval(iv); }, 500); }
})();
