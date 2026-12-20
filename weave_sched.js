/* =====================================================================
   위브앱 — 예약 · 위브 대신 걸기 (weave_sched.js · 2026-12-20)
   와파 · 부름 · 누름 · 바로너 · 폰플러스원의 1:1 대화방(alias_chat.html)이 같은 파일을 씁니다(복사).
   서버: wafa/sql/19_weve_sched.sql (sched_add · sched_list · sched_cancel · sched_ai_incoming · sched_ai_decline)

   · 입력칸 왼쪽에 ⏰ 단추 → 예약 문자 · 통화 알림 · 🤖 위브가 대신 걸기
   · 상대가 위브 전화를 걸어 왔으면 대화방 위에 [받기] [거절] 띠 → weve_aicall.html
   ===================================================================== */
(function () {
  if (window.__weveSched) return; window.__weveSched = 1;
  var link = new URLSearchParams(location.search).get('link');
  if (!link || !window.AL) return;
  var EN = function () { return AL.lang === 'en'; };
  var T = function (ko, en) { return EN() ? en : ko; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ERR = {
    past: ['지난 시각이에요. 시각을 다시 골라 주세요.', 'That time has passed.'],
    too_far: ['90일 안으로만 예약할 수 있어요.', 'Up to 90 days ahead.'],
    too_many: ['기다리는 예약은 30개까지예요.', 'Up to 30 waiting items.'],
    empty: ['내용을 적어 주세요.', 'Please write something.'],
    locked_room: ['잠긴 대화방에서는 예약 문자 · 위브 전화를 쓸 수 없어요.', 'Not available in a locked (encrypted) chat.'],
    not_open: ['위브 대신 걸기는 아직 시험 중이라 일부 계정만 쓸 수 있어요.', 'Weve calls are in testing for some accounts.'],
    peer_blocks_ai: ['상대가 「AI 전화 받지 않기」를 켜 두었어요.', 'This person does not accept AI calls.'],
    night: ['위브 전화는 오전 8시부터 밤 10시 사이에만 걸 수 있어요.', 'Weve calls only between 8 a.m. and 10 p.m.'],
    no_balance: ['AI 통역 · 비서 시간이 부족해요(1분 이상 필요).', 'Not enough AI time (1 minute needed).'],
    day_limit: ['위브 전화는 하루 10번까지예요.', 'Up to 10 Weve calls a day.'],
    link_closed: ['연결이 끊긴 대화방이에요.', 'This chat is no longer connected.'],
    not_your_link: ['이 대화방에서는 쓸 수 없어요.', 'Not available here.']
  };
  var err = function (e) { var x = ERR[e]; return x ? T(x[0], x[1]) : T('잠시 뒤 다시 해 주세요.', 'Please try again.') + (e ? ' (' + e + ')' : ''); };
  var ST = { wait: ['기다리는 중', 'Waiting'], ringing: ['상대에게 울리는 중', 'Ringing'], talking: ['통화 중', 'In call'], done: ['완료', 'Done'],
             missed: ['상대가 안 받음', 'Not answered'], declined: ['상대가 거절', 'Declined'], cancel: ['취소함', 'Canceled'], fail: ['실패', 'Failed'] };
  var KIND = { msg: ['💬 예약 문자', '💬 Scheduled message'], remind: ['⏰ 통화 알림', '⏰ Call reminder'], ai_call: ['🤖 위브 대신 걸기', '🤖 Weve calls for me'] };
  async function rpc(n, a) { var r = await AL.sb.rpc(n, a || {}); if (r.error) throw r.error; return r.data; }

  var css = document.createElement('style');
  css.textContent =
    '.wsb{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:9000;display:flex;align-items:flex-end;justify-content:center}' +
    '.wsh{text-align:left;background:var(--raise,#fff);color:var(--text,#111);width:100%;max-width:560px;max-height:88vh;overflow:auto;border-radius:20px 20px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom,0px))}' +
    '.wsh h3{margin:0 0 10px;font-size:18px}.wsh .tabs{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap}' +
    '.wsh .tab{border:1.5px solid var(--line,#ccc);background:transparent;color:inherit;border-radius:99px;padding:8px 12px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}' +
    '.wsh .tab.on{border-color:var(--steel,#2c6ba8);background:var(--steel,#2c6ba8);color:#fff}' +
    '.wsh label{display:block;font-size:13px;opacity:.8;margin:10px 0 4px}.wsh textarea,.wsh input{width:100%;box-sizing:border-box;border:1.5px solid var(--line,#ccc);border-radius:12px;padding:10px 12px;font:inherit;background:transparent;color:inherit}' +
    '.wsh textarea{min-height:84px;resize:vertical}.wsh .go{width:100%;margin-top:12px;border:0;border-radius:14px;min-height:48px;font:inherit;font-weight:800;font-size:16px;background:var(--steel,#2c6ba8);color:#fff;cursor:pointer}' +
    '.wsh .note{text-align:left;font-size:12.5px;opacity:.75;line-height:1.5;margin:8px 0 0}.wsh .msg{font-size:14px;margin:8px 0 0;font-weight:700}.wsh .msg.bad{color:var(--bad,#c62828)}.wsh .msg.ok{color:#2e8b57}' +
    '.wsh .wsrow{display:flex;gap:8px;align-items:center;border:0;padding:0;margin:0;background:none}.wsh .wsrow>input{flex:1;min-width:0}.wsh .mini{flex:0 0 auto;border:1.5px solid var(--line,#ccc);background:transparent;color:inherit;border-radius:10px;padding:8px 10px;font:inherit;font-size:13px;cursor:pointer}' +
    '.wsh .it{border:1px solid var(--line,#ccc);border-radius:12px;padding:10px 12px;margin:8px 0;font-size:14px;line-height:1.45}.wsh .it b{font-size:13px}.wsh .it .x{float:right;border:0;background:none;color:var(--bad,#c62828);font:inherit;font-weight:700;cursor:pointer}' +
    '.wsr{position:fixed;left:50%;transform:translateX(-50%);top:calc(64px + env(safe-area-inset-top,0px));z-index:8000;width:calc(100% - 24px);max-width:540px;background:#1e3a6e;color:#fff;border-radius:16px;padding:12px 14px;box-shadow:0 10px 30px rgba(0,0,0,.35);display:flex;gap:10px;align-items:center}' +
    '.wsr b{flex:1;font-size:15px;line-height:1.35}.wsr button{border:0;border-radius:12px;padding:10px 14px;font:inherit;font-weight:800;cursor:pointer}.wsr .y{background:#22a55b;color:#fff}.wsr .n{background:rgba(255,255,255,.18);color:#fff}';
  document.head.appendChild(css);

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function localDT(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function when(s) { var d = new Date(s); return d.toLocaleString(EN() ? 'en-US' : 'ko-KR', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }

  /* ── ⏰ 단추 ── */
  function addButton() {
    var foot = document.querySelector('.chat-foot'), input = document.getElementById('input');
    if (!foot || !input || document.getElementById('wsBtn')) return;
    var b = document.createElement('button'); b.id = 'wsBtn'; b.className = 'clip'; b.type = 'button'; b.textContent = '⏰';
    b.setAttribute('aria-label', T('예약 · 위브', 'Schedule · Weve'));
    b.onclick = function () { sheet('msg'); };
    foot.insertBefore(b, input);
  }

  async function sheet(tab) {
    var bg = document.createElement('div'); bg.className = 'wsb';
    var d0 = new Date(Date.now() + 10 * 60000);
    bg.innerHTML = '<div class="wsh" role="dialog"><h3>' + esc(T('⏰ 예약 · 🤖 위브', '⏰ Schedule · 🤖 Weve')) + '</h3>' +
      '<div class="tabs">' + ['msg', 'remind', 'ai_call'].map(function (k) { return '<button type="button" class="tab' + (k === tab ? ' on' : '') + '" data-k="' + k + '">' + esc(T(KIND[k][0], KIND[k][1])) + '</button>'; }).join('') + '</div>' +
      '<div id="wsForm"></div><p class="msg" id="wsMsg"></p><div id="wsList"></div>' +
      '<button type="button" class="mini" id="wsClose" style="width:100%;margin-top:8px">' + esc(T('닫기', 'Close')) + '</button></div>';
    document.body.appendChild(bg);
    var $ = function (id) { return bg.querySelector('#' + id); };
    bg.onclick = function (e) { if (e.target === bg) bg.remove(); };
    $('wsClose').onclick = function () { bg.remove(); };
    function form(k) {
      tab = k; bg.querySelectorAll('.tab').forEach(function (x) { x.classList.toggle('on', x.dataset.k === k); });
      var h = '';
      if (k === 'msg') h = '<label>' + esc(T('보낼 글', 'Message')) + '</label><textarea id="wsBody" maxlength="2000"></textarea>' +
        '<label>' + esc(T('보낼 시각', 'Send at')) + '</label><input id="wsAt" type="datetime-local" value="' + localDT(d0) + '">' +
        '<p class="note">' + esc(T('정한 시각에 이 대화방으로 글이 나가고, 상대에게 평소처럼 알림이 가요.', 'At that time the message is sent here and the other person is notified as usual.')) + '</p>';
      if (k === 'remind') h = '<label>' + esc(T('알림 시각', 'Remind me at')) + '</label><input id="wsAt" type="datetime-local" value="' + localDT(d0) + '">' +
        '<label>' + esc(T('메모 (선택)', 'Note (optional)')) + '</label><input id="wsBody" maxlength="200" placeholder="' + esc(T('예: 계약서 얘기', 'e.g. about the contract')) + '">' +
        '<p class="note">' + esc(T('정한 시각에 「내」 폰으로 "지금 전화할 시간" 알림이 와요. 상대에게는 아무것도 가지 않아요.', 'At that time YOUR phone gets a reminder to call. Nothing is sent to the other person.')) + '</p>';
      if (k === 'ai_call') h = '<label>' + esc(T('위브에게 맡길 용건 · 주제', 'What Weve should say or ask')) + '</label><textarea id="wsTopic" maxlength="600" placeholder="' +
        esc(T('예: 내일 회의가 2시에서 3시로 바뀌었다고 전하고, 괜찮은지 물어봐 줘.', 'e.g. Tell them tomorrow’s meeting moved from 2 to 3 p.m. and ask if that works.')) + '"></textarea>' +
        '<label>' + esc(T('걸 시각', 'Call at')) + '</label><div class="wsrow"><input id="wsAt" type="datetime-local" value="' + localDT(d0) + '"><button type="button" class="mini" id="wsNow">' + esc(T('지금 바로', 'Now')) + '</button></div>' +
        '<p class="note">' + esc(T('· 정한 시각에 상대 폰에 전화벨이 울리고, 받으면 위브가 바로 이 용건으로 통화해요. 벨을 못 받았으면 대화방 위쪽 [받기]로 30분 안에 받을 수 있어요.\n· 위브는 첫마디에 AI 비서이고 통화가 기록된다는 것을 꼭 밝혀요. 결제 · 계약 확정은 하지 않아요.\n· 하루 10번까지 · 통화한 시간만큼 내 「AI 통역 · 비서 시간」에서 빠져요.\n· 결과(요약 · 대화)는 「위브 · AI 전화비서」 화면의 비서 기록에 남아요.',
          '· At that time their phone rings; when they answer, Weve talks about this right away. If they miss the ring, they can tap [Answer] in the chat within 30 minutes.\n· Weve always says first that it is an AI secretary and that the call is recorded. It never confirms payments or contracts.\n· Up to 10 a day · uses your AI time for the call length.\n· The result (summary and conversation) appears in the Weve secretary log.')).replace(/\n/g, '<br>') + '</p>';
      h += '<button type="button" class="go" id="wsGo">' + esc(k === 'ai_call' ? T('🤖 위브에게 맡기기', '🤖 Hand it to Weve') : T('예약하기', 'Schedule')) + '</button>';
      $('wsForm').innerHTML = h; $('wsMsg').textContent = ''; $('wsMsg').className = 'msg';
      if ($('wsNow')) $('wsNow').onclick = function () { $('wsAt').value = localDT(new Date()); };
      $('wsGo').onclick = async function () {
        var at = $('wsAt').value ? new Date($('wsAt').value) : null; var M = $('wsMsg');
        if (!at || isNaN(at)) { M.className = 'msg bad'; M.textContent = err('past'); return; }
        this.disabled = true;
        try {
          var r = await rpc('sched_add', { p_link: link, p_kind: k, p_at: at.toISOString(),
            p_body: $('wsBody') ? $('wsBody').value : null, p_topic: $('wsTopic') ? $('wsTopic').value : null });
          if (r && r.ok) { M.className = 'msg ok'; M.textContent = T('예약했어요 — ', 'Scheduled — ') + when(at); if ($('wsBody')) $('wsBody').value = ''; if ($('wsTopic')) $('wsTopic').value = ''; list(); }
          else { M.className = 'msg bad'; M.textContent = err(r && r.error); }
        } catch (e) { M.className = 'msg bad'; M.textContent = err(e && e.message); }
        this.disabled = false;
      };
    }
    async function list() {
      var L = []; try { L = await rpc('sched_list', { p_link: link }) || []; } catch (e) {}
      $('wsList').innerHTML = L.length ? '<label>' + esc(T('이 대화방 예약', 'Scheduled in this chat')) + '</label>' + L.map(function (x) {
        var can = x.status === 'wait' || x.status === 'ringing';
        return '<div class="it">' + (can ? '<button type="button" class="x" data-c="' + esc(x.id) + '">' + esc(T('취소', 'Cancel')) + '</button>' : '') +
          '<b>' + esc(T(KIND[x.kind][0], KIND[x.kind][1])) + ' · ' + esc(when(x.run_at)) + ' · ' + esc(T((ST[x.status] || [x.status])[0], (ST[x.status] || [x.status, x.status])[1])) + '</b><br>' +
          esc((x.topic || x.body || '').slice(0, 120)) + (x.note ? '<br><span style="opacity:.75">' + esc(x.note) + '</span>' : '') + '</div>';
      }).join('') : '';
      bg.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = async function () { try { await rpc('sched_cancel', { p_id: b.dataset.c }); } catch (e) {} list(); }; });
    }
    /* 위브 대신 걸기는 시험 중 — 열어 준 계정에만 칸을 보입니다 */
    var beta = false; try { var sg = await rpc('sec_get'); beta = !!(sg && sg.settings && sg.settings.beta); } catch (e) {}
    if (!beta) { var tb = bg.querySelector('.tab[data-k="ai_call"]'); if (tb) tb.remove(); if (tab === 'ai_call') tab = 'msg'; }
    bg.querySelectorAll('.tab').forEach(function (x) { x.onclick = function () { form(x.dataset.k); }; });
    form(tab); list();
  }

  /* ── 상대가 건 위브 전화 ── */
  var shown = null;
  async function incoming() {
    var r = null; try { r = await rpc('sched_ai_incoming', { p_link: link }); } catch (e) { return; }
    var bar = document.getElementById('wsRing');
    if (!r || !r.id) { if (bar) bar.remove(); shown = null; return; }
    if (shown === r.id && bar) return;
    if (bar) bar.remove();
    shown = r.id;
    bar = document.createElement('div'); bar.className = 'wsr'; bar.id = 'wsRing';
    bar.innerHTML = '<b>🤖 ' + esc(T((r.from_name || '상대') + '님의 AI 비서 위브 전화', 'Weve call for ' + (r.from_name || 'your contact'))) + '</b>' +
      '<button type="button" class="y">' + esc(T('받기', 'Answer')) + '</button><button type="button" class="n">' + esc(T('거절', 'Decline')) + '</button>';
    document.body.appendChild(bar);
    bar.querySelector('.y').onclick = function () { location.href = 'weve_aicall.html?job=' + encodeURIComponent(r.id) + '&link=' + encodeURIComponent(link); };
    bar.querySelector('.n').onclick = async function () { try { await rpc('sched_ai_decline', { p_id: r.id }); } catch (e) {} bar.remove(); };
  }

  function start() {
    addButton(); incoming();
    // 위브 화면 「상대 고르고 맡기기」에서 왔으면 바로 창 열기 (?weve=ai)
    var wq = new URLSearchParams(location.search).get('weve');
    if (wq === 'ai') sheet('ai_call'); else if (wq === 'msg' || wq === 'remind') sheet(wq);
    setInterval(incoming, 20000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) incoming(); });
  }
  if (document.readyState === 'complete') setTimeout(start, 800); else window.addEventListener('load', function () { setTimeout(start, 800); });
})();
