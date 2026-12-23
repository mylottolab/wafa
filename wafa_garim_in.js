/* =====================================================================
   와파 안에서 여는 단톡방 화면 공통 (2026-12-22)
   gr/room/ 아래 모든 화면 <head> 맨 앞에 tools/sync_room.py 가 넣어 줍니다.
   (폰플러스원 ppo_garim_in.js 를 본떴습니다)
   ① 가림 로그인이 없거나 · 다른 와파 사람 것이거나 · 12시간이 지났으면 → wafa_garim.html (확인서 → 짝 계정 로그인)
   ② 결제 단추: 와파 앱 스토어 상품이 열리기 전까지는 「요금 안내」를 보여 줍니다 (2단계에서 와파 상품으로 연결)
   ③ 오른쪽 가장자리 「와파」 손잡이로 언제든 와파 홈으로
   ===================================================================== */
(function () {
  'use strict';
  window.WAFA_GARIM = true;
  window.DT_STORE_PREFIX = 'wafa';   // 2단계: 스토어 상품 번호를 wafa_room_1y … 로 (야자 · BOSS 와 같은 방식)
  if (!/\/gr\/room\//.test(location.pathname)) return;
  var ROOT = location.pathname.slice(0, location.pathname.indexOf('/gr/') + 1);
  var GKEY = 'dantok-auth';
  var BKEY = 'sb-azredlrnvsssfjytaotb-auth-token';
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function uid(k) { try { var s = JSON.parse(get(k) || 'null'); return s && s.user ? s.user.id : null; } catch (e) { return null; } }

  /* ① 로그인 확인 */
  var me = uid(BKEY);
  if (!me) { location.replace(ROOT + 'wafa_start.html'); return; }
  var at = +get('wafa_garim_at:' + GKEY) || 0;
  if (!uid(GKEY) || get('wafa_garim_for:' + GKEY) !== me || Date.now() - at > 12 * 3600e3) {
    var here = location.pathname.slice(ROOT.length) + location.search + location.hash;
    location.replace(ROOT + 'wafa_garim.html?go=room&to=' + encodeURIComponent(here));
    return;
  }
  var EN = /^en/.test(get('alias_lang_v1') || '');
  var STORE_READY = true;    // 💬 2026-12-24 와파 앱 스토어 상품(wafa_room_1y …) 등록 완료 → 방 안 결제 단추가 바로 결제창을 엽니다

  /* ② 결제 → 와파 상품이 열리기 전까지는 요금 안내 */
  function payInfo() { location.href = ROOT + 'wafa_room_info.html#pay'; }
  function hookBuy() {
    if (STORE_READY || !window.DT || DT.__wafaHooked) return;
    DT.__wafaHooked = true;
    DT.buy = function () { payInfo(); return Promise.resolve(); };
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var h = a.getAttribute('href') || '';
    if (/(^|\/)(interp_buy)\.html/i.test(h)) { e.preventDefault(); e.stopPropagation(); location.href = ROOT + 'interp_buy.html'; }   // AI 통역 시간은 와파 상품으로
  }, true);

  function fitViewport() {
    var v = document.querySelector('meta[name=viewport]');
    if (!v) { v = document.createElement('meta'); v.name = 'viewport'; (document.head || document.documentElement).appendChild(v); }
    v.content = 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover';
  }
  fitViewport(); document.addEventListener('DOMContentLoaded', fitViewport);

  var css = document.createElement('style');
  css.textContent =
    /* 스토어 단추 · 다른 휴대폰 방 가져오기 · 예전 첫 화면 · 계정 삭제(와파 계정 화면에서)는 와파 안에서는 숨김 */
    '.store-btns,.storebtn,[data-ios][data-play],#dtStore,#bRestore,#backOld,#wiEntry,.foot a[href="delete.html"]{display:none!important}' +   /* #wiEntry: 단톡방 앱의 AI 통역 카드(가림 서버 시간) — 와파는 와파 첫 화면의 AI 통역(와파 시간)을 씀 */
    '#wafaHome{position:fixed;right:0;top:var(--wafa-home-top,42%);z-index:2147483000;width:34px;padding:10px 0 9px 3px;' +
    'display:flex;flex-direction:column;align-items:center;gap:3px;border-radius:14px 0 0 14px;background:#0f766e;color:#fff;' +
    'font:800 10px/1.15 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;text-decoration:none;' +
    'box-shadow:-2px 3px 12px rgba(0,0,0,.28);opacity:.9;touch-action:none;-webkit-user-select:none;user-select:none;padding-right:env(safe-area-inset-right,0px)}' +
    '#wafaHome svg{width:18px;height:18px}#wafaHome span{writing-mode:vertical-rl;letter-spacing:1px}' +
    '#wafaInfo{display:block;margin:10px 0;padding:11px 14px;border-radius:14px;border:1.5px solid rgba(15,118,110,.55);background:rgba(15,118,110,.10);' +
    'color:inherit;text-decoration:none;font-weight:700;font-size:14px;line-height:1.45}#wafaInfo b{color:#14b8a6}';
  (document.head || document.documentElement).appendChild(css);

  /* ③ 와파 홈 손잡이 · 요금 안내 띠 */
  function addHome() {
    if (document.getElementById('wafaHome') || !document.body) return;
    var a = document.createElement('a');
    a.id = 'wafaHome'; a.href = ROOT + 'wafa_start.html';
    a.setAttribute('aria-label', EN ? 'WAFA home' : '와파 홈');
    a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg><span>' + (EN ? 'WAFA' : '와파') + '</span>';
    var top = +get('wafa_home_top'); if (top > 5 && top < 90) document.documentElement.style.setProperty('--wafa-home-top', top + '%');
    var y0 = null, t0 = 0, moved = false;
    a.addEventListener('pointerdown', function (e) { y0 = e.clientY; t0 = a.getBoundingClientRect().top; moved = false; try { a.setPointerCapture(e.pointerId); } catch (x) {} });
    a.addEventListener('pointermove', function (e) {
      if (y0 === null) return;
      var dy = e.clientY - y0; if (!moved && Math.abs(dy) < 6) return;
      moved = true;
      var pct = Math.min(88, Math.max(8, (t0 + dy) / innerHeight * 100));
      document.documentElement.style.setProperty('--wafa-home-top', pct + '%');
      try { localStorage.setItem('wafa_home_top', pct.toFixed(1)); } catch (x) {}
    });
    a.addEventListener('pointerup', function () { y0 = null; });
    a.addEventListener('click', function (e) { if (moved) { e.preventDefault(); moved = false; } });
    document.body.appendChild(a);

    /* 단톡방 첫 화면(방 목록)에만: 요금 · 인원 안내 띠 */
    if (/\/gr\/room\/(index|home)\.html$|\/gr\/room\/$/.test(location.pathname)) {
      var b = document.createElement('a');
      try { var bb = document.getElementById('bBuy'); if (bb) bb.style.display = 'none'; } catch (e) {}   // 💬 2026-12-24 와파는 위 안내 띠가 같은 일을 하므로 겹치는 단추는 숨김
      b.id = 'wafaInfo'; b.href = 'buy.html';   // 💬 2026-12-24 누르면 이용권 사는 화면(요금 안내는 그 화면 맨 아래)
      b.innerHTML = EN
        ? '💬 <b>WAFA group rooms</b> — up to 5 rooms per person · up to 300 people per room. Room prices · 🌐 AI translation (optional) and <b>buy passes</b> ›'
        : '💬 <b>와파 단톡방</b> — 한 사람 방 5개까지 · 방 하나에 300명까지. 방 요금과 🌐 AI 번역(선택) 요금 보기 및 <b>이용권 구매</b> ›';
      var host = document.querySelector('.top') || document.body.firstElementChild;
      if (host && host.parentNode) host.parentNode.insertBefore(b, host.nextSibling); else document.body.insertBefore(b, document.body.firstChild);
    }
  }
  function ready() { addHome(); hookBuy(); setTimeout(hookBuy, 800); setTimeout(hookBuy, 2500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
