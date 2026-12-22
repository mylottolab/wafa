/* 👥 와파 첫 화면 「단톡방 NEW」 띠 (2026-12-22)
   다이얼 첫 화면(wafa_home_dial.html) · 원래 첫 화면(wafa_dial.html) 위쪽에 넣습니다.
   <script src="wafa_room_entry.js" data-after=".wf-top" defer></script> */
(function () {
  var me = document.currentScript, AFTER = (me && me.getAttribute('data-after')) || '.wf-top';
  function put() {
    if (document.getElementById('wfRoom')) return;
    var host = document.querySelector(AFTER); if (!host) return;
    var EN = !!(window.WF && WF.en);
    var a = document.createElement('a');
    a.id = 'wfRoom'; a.href = 'wafa_garim.html?go=room';
    a.style.cssText = 'display:flex;align-items:center;gap:12px;margin:10px 0;padding:13px 14px;border-radius:16px;border:2px solid #0f766e;' +
      'background:linear-gradient(135deg,rgba(20,184,166,.16),rgba(15,118,110,.06));color:inherit;text-decoration:none';
    a.innerHTML = '<span style="font-size:28px;line-height:1">👥</span><span style="flex:1;min-width:0"><b style="display:block;font-size:16px">' +
      (EN ? 'Group rooms' : '단톡방') + ' <span style="font-size:11px;font-weight:800;padding:1px 7px;border-radius:99px;background:#0f766e;color:#fff;vertical-align:2px">NEW</span></b>' +
      '<span style="font-size:13px;opacity:.8">' + (EN ? 'Up to 5 rooms · 300 people each · ☎ payphone with 🪙 coins' : '방 5개까지 · 방마다 300명 · ☎ 공중전화 🪙 동전') + '</span></span>' +
      '<span style="font-size:22px;opacity:.6">›</span>';
    host.parentNode.insertBefore(a, host.nextSibling);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(put, 0); }); else put();
  setTimeout(put, 1200);
})();
