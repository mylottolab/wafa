/* =====================================================================
   🤖 첫 화면 「위브가 받은 전화 N통」 띠 (2026-12-20) — 모든 앱 공용 · 원본은 wafa/weve_badge.js (다른 앱에는 같은 파일을 복사)
   쓰는 법(첫 화면): <script src="weve_badge.js?v=…" data-sec="wafa_secretary.html" data-after=".wf-top" defer></script>
     · data-sec  : 위브 화면 (와파 wafa_secretary.html · 그 밖의 앱 weave_secretary.html)
     · data-after: 이 요소 바로 아래(최근 업데이트 띠가 있으면 그 아래)에 띠를 넣습니다
   아직 안 본 위브 통화가 있을 때만 보입니다. 띠를 누르면 요약 목록이 바로 열리고, 한 통을 누르면 그 통화의 전체 대화로 갑니다.
   서버: wafa/sql/21_weve_unseen.sql (sec_unseen)
   ===================================================================== */
(function () {
  'use strict';
  if (window.__weveBadge) return; window.__weveBadge = 1;
  var me = document.currentScript;
  var SEC = (me && me.getAttribute('data-sec')) || 'weave_secretary.html';
  var AFTER = me && me.getAttribute('data-after');
  var EN = function () { return !!(window.AL && AL.lang === 'en'); };
  var T = function (ko, en) { return EN() ? en : ko; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var pretty = function (d) { return String(d || '').replace(/^(01\d|070|02|0\d\d)(\d{3,4})(\d{4})$/, '$1-$2-$3'); };
  var css = '' +
    '.wvb{display:flex;align-items:center;gap:10px;width:calc(100% - 24px);margin:8px 12px;padding:12px 14px;border-radius:14px;' +
      'border:2.5px solid #f5a524;background:rgba(245,165,36,.12);color:inherit;font:inherit;text-align:left;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.12)}' +
    '.wvb.urg{border-color:#e53935;background:rgba(229,57,53,.12)}' +
    '.wvb .ic{font-size:26px;line-height:1}' +
    '.wvb .tx{flex:1;min-width:0}.wvb b{display:block;font-size:16px}.wvb small{display:block;opacity:.8;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.wvb .n{min-width:34px;height:34px;padding:0 8px;border-radius:17px;background:#f5a524;color:#2a1800;font-weight:800;font-size:17px;display:flex;align-items:center;justify-content:center}' +
    '.wvb.urg .n{background:#e53935;color:#fff}' +
    '.wvs-ov{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:9999;display:flex;align-items:flex-end;justify-content:center}' +
    '.wvs{width:100%;max-width:560px;max-height:85vh;overflow:auto;background:#fff;color:#1b1f24;border-radius:18px 18px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0px));text-align:left}' +
    '.wvs h3{margin:2px 0 10px;font-size:18px}' +
    '.wvs .it{display:block;width:100%;text-align:left;border:1px solid #e3e6ea;border-radius:12px;padding:10px 12px;margin:0 0 8px;background:#fafbfc;color:inherit;font:inherit;cursor:pointer}' +
    '.wvs .it b{font-size:15px}.wvs .it p{margin:4px 0 2px;font-size:15px;line-height:1.45}.wvs .it small{color:#6b7280;font-size:12px}' +
    '.wvs .ch{display:inline-block;font-size:11px;padding:1px 7px;border-radius:9px;background:#eef1f4;margin-left:4px;vertical-align:1px}.wvs .ch.red{background:#fde2e1;color:#c62828}' +
    '.wvs .row{display:flex;gap:8px;margin-top:6px}.wvs .row a,.wvs .row button{flex:1;text-align:center;padding:11px;border-radius:12px;font:inherit;font-weight:700;text-decoration:none;border:0;cursor:pointer}' +
    '.wvs .all{background:#f5a524;color:#2a1800}.wvs .cl{background:#eef1f4;color:#1b1f24}';

  function rpc(n, a) {
    if (window.AL && AL.sb) return AL.sb.rpc(n, a || {}).then(function (r) { if (r.error) throw r.error; return r.data; });
    if (window.WF && WF.rpc) return WF.rpc(n, a || {});
    return Promise.reject(new Error('no client'));
  }
  function ready(cb, tries) {
    tries = tries || 0;
    if ((window.AL && AL.sb) || (window.WF && WF.rpc)) return cb();
    if (tries > 40) return;
    setTimeout(function () { ready(cb, tries + 1); }, 250);
  }
  var bar = null, data = null;
  function place(el) {
    var wn = document.getElementById('wnBar');
    var a = wn || (AFTER && document.querySelector(AFTER));
    if (a && a.parentNode) a.parentNode.insertBefore(el, a.nextSibling);
    else document.body.insertBefore(el, document.body.firstChild);
  }
  function sheet() {
    if (!data) return;
    var ov = document.createElement('div'); ov.className = 'wvs-ov'; ov.setAttribute('data-noi18n', '');
    var h = '<div class="wvs" role="dialog"><h3>🤖 ' + esc(T('위브가 받은 전화 · 아직 안 봄 ' + data.n + '통', 'Calls Weve took · ' + data.n + ' unread')) + '</h3>';
    (data.items || []).forEach(function (c) {
      var d = new Date(c.at), when = d.toLocaleString(EN() ? 'en-US' : 'ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
      var fl = (c.flags || []).map(function (f) {
        var k = { urgent: ['급함', 'Urgent'], callback: ['회신', 'Call back'], booking: ['예약', 'Booking'], spam: ['스팸 의심', 'Spam?'] }[f];
        return k ? '<span class="ch' + (f === 'urgent' ? ' red' : '') + '">' + esc(T(k[0], k[1])) + '</span>' : '';
      }).join('');
      h += '<button class="it" data-id="' + esc(c.id) + '"><b>' + esc(pretty(c.name) || T('알 수 없음', 'Unknown')) + '</b>' +
        (c.channel === 'phone' ? '<span class="ch">' + esc(T('📞 일반 전화', '📞 Phone')) + '</span>' : '') + fl +
        '<p>' + esc(c.summary || T('(요약 없음 · 눌러서 대화 보기)', '(no summary · tap to read)')) + '</p><small>' + esc(when) + '</small></button>';
    });
    if (data.n > (data.items || []).length) h += '<p style="margin:2px 0 8px;color:#6b7280;font-size:13px">' + esc(T('그 밖에 ' + (data.n - data.items.length) + '통 더 있어요.', (data.n - data.items.length) + ' more.')) + '</p>';
    h += '<div class="row"><a class="all" href="' + esc(SEC) + '#calls">' + esc(T('전체 기록 보기', 'All records')) + '</a><button class="cl" type="button">' + esc(T('닫기', 'Close')) + '</button></div></div>';
    ov.innerHTML = h;
    ov.onclick = function (e) { if (e.target === ov || e.target.classList.contains('cl')) ov.remove(); };
    ov.querySelectorAll('[data-id]').forEach(function (b) { b.onclick = function () { location.href = SEC + '?call=' + encodeURIComponent(b.getAttribute('data-id')); }; });
    document.body.appendChild(ov);
  }
  function refresh() {
    rpc('sec_unseen').then(function (r) {
      data = r || { n: 0 };
      if (!data.n && !data.beta) { if (bar) { bar.remove(); bar = null; } return; }
      if (!bar) {
        if (!document.getElementById('wvbCss')) { var s = document.createElement('style'); s.id = 'wvbCss'; s.textContent = css; document.head.appendChild(s); }
        bar = document.createElement('button'); bar.type = 'button'; bar.className = 'wvb'; bar.setAttribute('data-noi18n', '');
        bar.onclick = sheet; place(bar);
      }
      if (!data.n) {   // 안 본 통화가 없으면 「위브 전화비서」 바로가기 (시험 계정)
        bar.classList.remove('urg'); bar.onclick = function () { location.href = SEC; };
        bar.innerHTML = '<span class="ic"><img src="weve_symbol_96.png" alt="" style="width:34px;height:34px;display:block"></span><span class="tx"><b>' + esc(T('위브 전화비서', 'Weve phone secretary')) + '</b><small>' +
          esc(T('📥 받기 설정 · 📤 대신 걸기 · 기록 보기', '📥 Answering · 📤 Calls for you · Records')) + '</small></span><span style="font-size:22px;opacity:.6">›</span>';
        return;
      }
      bar.onclick = sheet;
      var top = (data.items || [])[0] || {};
      bar.classList.toggle('urg', !!data.urgent);
      bar.innerHTML = '<span class="ic"><img src="weve_symbol_96.png" alt="" style="width:34px;height:34px;display:block"></span><span class="tx"><b>' + esc(T('위브가 받은 전화', 'Calls Weve took')) + (data.urgent ? ' · ' + esc(T('🚨 급함', '🚨 urgent')) : '') + '</b>' +
        '<small>' + esc((pretty(top.name) ? pretty(top.name) + ': ' : '') + (top.summary || T('눌러서 요약 보기', 'Tap to see summaries'))) + '</small></span>' +
        '<span class="n">' + esc(T(data.n + '통', String(data.n))) + '</span>';
    }).catch(function () { /* 로그인 전 · 서버 준비 전에는 조용히 */ });
  }
  function start() {
    ready(function () {
      setTimeout(refresh, 900);   // 최근 업데이트 띠가 먼저 자리 잡은 뒤
      document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
      window.addEventListener('pageshow', function (e) { if (e.persisted) refresh(); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
