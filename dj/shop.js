/* 💳 DJ 위브 — 이용권 · AI 보충권 · 🎙 내 목소리(징글) (2026-12-29)  wafa.kr/dj/shop.html
   서버: sql/46_dj_pay.sql (dj_me · dj_jingle_add · dj_jingle_del) · 웹 카드: functions/wafa-web-pay · 앱 결제 확인: functions/dj-verify
   어디서 사나
     · DJ 위브 앱(또는 보이는 개인 라디오 앱) 안: 구글 · 애플 결제 (AliasNative.storeBuy → AL.onStoreEvent → dj-verify)
     · 인터넷(크롬 · 사파리): 국내카드(이니시스) — 앱 안에서는 절대 웹 결제로 보내지 않음(스토어 규칙)
     · 그 밖의 앱(와파 · 부름 등) 안: 여기서는 살 수 없음 (링크 · 값 안내 없이 한 줄만)
   ?radio=1 이면 라디오 상품도 보임 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var LS = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var lang = (LS.get('upr_lang') || (LS.get('alias_lang_v1') === 'kr' ? 'ko' : LS.get('alias_lang_v1')) || (navigator.language || 'ko')).slice(0, 2);
  var EN = lang !== 'ko';
  var L = function (k, e) { return EN ? e : k; };
  // 🌍 16개 언어 고르기 (중고폰 부활과 같은 열쇠 upr_lang — 한국어 · 영어 말고는 영어 화면을 번역기(up/tr.js)가 그 언어로)
  var LANGS = [['ko','한국어'],['en','English'],['ja','日本語'],['zh-Hans','简体中文'],['zh-Hant','繁體中文'],['es','Español'],['fr','Français'],['de','Deutsch'],['pt','Português'],['ru','Русский'],['ar','العربية'],['hi','हिन्दी'],['vi','Tiếng Việt'],['th','ไทย'],['id','Bahasa Indonesia'],['it','Italiano']];
  var LANGF = (function () { var u = LS.get('upr_lang'); if (u && LANGS.some(function (x) { return x[0] === u; })) return u; return EN ? 'en' : 'ko'; })();
  function langPick() {
    return '<select class="pill" id="lgP" aria-label="Language" style="max-width:120px">' + LANGS.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === LANGF ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>';
  }
  function langWire() {
    var el = document.getElementById('lgP'); if (!el) return;
    el.onchange = function () { LS.set('upr_lang', el.value); LS.set('alias_lang_v1', el.value === 'ko' ? 'kr' : 'en'); location.reload(); };
  }
  var P = new URLSearchParams(location.search);
  var STARS = P.get('stars') === '1';   // ⭐ 방송국 화면의 「별 구매」에서 옴
  var BACK = (P.get('back') || '').replace(/[^\w\/\-.?=&%]/g, ''); if (!/^\/(fm|radio|dj)\//.test(BACK)) BACK = '';
  var DJSTAR = STARS && /^\/dj\//.test(BACK);   // ⭐ DJ 위브 음악다방 · 신청곡 방송의 「응원」에서 옴 (2027-01-01)
  var RADIO = P.get('radio') === '1' || (STARS && !DJSTAR) || /WeveRadio/.test(navigator.userAgent);
  var sb = window.AL && AL.sb;
  var won = function (n) { return (EN ? '₩' : '') + Number(n).toLocaleString('ko-KR') + (EN ? '' : '원'); };
  function toast(m, ms) { var d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.appendChild(d); setTimeout(function () { d.remove(); }, ms || 2800); }
  function date(iso) { return iso ? new Date(iso).toLocaleDateString(EN ? 'en-US' : 'ko-KR', { year: 'numeric', month: 'long', day: 'numeric' }) : ''; }

  var ITEMS = {
    pass: [['dj_pass_250', 5500, 250, 3.99], ['dj_pass_600', 9900, 600, 6.99], ['dj_pass_1000', 13200, 1000, 9.99], ['dj_pass_2000', 22000, 2000, 15.99]],
    ai: [['dj_ai_300', 3300, 300, 2.49], ['dj_ai_500', 4400, 500, 2.99], ['dj_ai_1000', 7700, 1000, 5.49]],
    radio: [['radio_open', 50000, 0, 35.99], ['radio_1m', 9900, 1500, 6.99], ['radio_12m', 99000, 18000, 69.99]],
    tracks: [['radio_tracks_10', 1100, 10, 0.79], ['radio_tracks_50', 5500, 50, 3.99], ['radio_tracks_100', 9900, 100, 6.99]],
    stars: [['radio_star_10', 1100, 10, 0.79], ['radio_star_50', 5500, 50, 3.99], ['radio_star_100', 11000, 100, 7.99], ['radio_star_500', 55000, 500, 39.99]]
  };
  /* 어디서 열었나 */
  function storeApp() { var n = window.AliasNative; return !!(n && typeof n.storeBuy === 'function' && /DJWeve|WeveRadio/.test(navigator.userAgent)); }
  function isWeb() {
    if (window.AliasNative || window.KFNative || window.BurumApp) return false;
    try { if (window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()) return false; } catch (e) { return false; }
    if (window.webkit && window.webkit.messageHandlers && Object.keys(window.webkit.messageHandlers).length) return false;
    if (/; wv\)/.test(navigator.userAgent)) return false;
    return true;
  }
  var CAN = storeApp() ? 'app' : isWeb() ? 'web' : 'none';
  // 🍎 2026-12-31: DJ · 라디오 앱인데 결제 창구가 아직 안 붙었으면 3초까지 기다렸다가 다시 그림 (아이폰에서 창구가 늦게 붙는 경우)
  var MYAPP = /DJWeve|WeveRadio/.test(navigator.userAgent);
  if (CAN === 'none' && MYAPP) (function wait(n) { setTimeout(function () { if (storeApp()) { CAN = 'app'; try { draw(); } catch (e) {} } else if (n < 15) wait(n + 1); }, 200); })(0);
  var S = { me: null, sess: null, busy: false };

  async function load() {
    var s = await sb.auth.getSession(); S.sess = s && s.data && s.data.session;
    if (!S.sess) return draw();
    try { var r = await sb.rpc('dj_me'); S.me = r && r.data; } catch (e) { S.me = null; }
    if (RADIO) try { var st = (await sb.rpc('radio_star_me')).data; if (S.me && st && st.ok) { S.me.stars = st.stars; S.me.star_refundable = st.refundable; } } catch (e) {}
    draw();
  }
  function draw() {
    var me = S.me || {}, logged = !!S.sess;
    var html = '<div class="top"><a class="pill" href="' + esc(BACK || (RADIO ? '../radio/' : './')) + '" style="text-decoration:none">‹</a><div class="logo" style="font-size:18px">💳 ' + L('이용권 · 내 목소리', 'Passes · My voice') + '</div><div class="sp"></div>' + langPick() + '</div>';
    if (!logged) {
      html += '<div class="card"><h2>' + L('로그인이 필요해요', 'Please sign in') + '</h2><p class="note">' +
        L('방을 만드는 분만 이용권이 필요해요. 초대받아 들어오는 가족 · 손님은 무료예요.', 'Only room hosts need a pass. Invited family and guests join free.') + '</p>' +
        '<a class="btn" href="../alias_auth.html?next=' + encodeURIComponent('dj/shop.html' + location.search) + '">' + L('로그인 · 가입', 'Sign in') + '</a></div>';
      $('app').innerHTML = html; langWire(); return;
    }
    var more = me.plan && CAN !== 'none';   // ➕ 이용 중이어도 더 살 수 있게 (산 만큼 기간 · 횟수가 더해짐)
    html += (more ? '<div style="display:flex;gap:10px;align-items:stretch">' : '') +
      '<div class="card hero"' + (more ? ' style="flex:2 1 0;min-width:0;margin:0"' : '') + '><h1>' + (me.plan ? '🎧 ' + L('이용 중', 'Active') : L('이용권이 없어요', 'No pass yet')) + '</h1>' +
      '<p>' + (me.dj_until ? L('DJ 위브', 'DJ Weve') + ' · ' + L(date(me.dj_until) + '까지', 'until ' + date(me.dj_until)) + '<br>' : '') +
      (me.radio_until ? L('개인 라디오', 'Radio') + ' · ' + L(date(me.radio_until) + '까지', 'until ' + date(me.radio_until)) + ' · ' + L('방송국 ' + me.radio_slots + '개', me.radio_slots + ' station(s)') + '<br>' : '') +
      '🤖 ' + L('남은 AI ', 'AI left ') + '<b style="font-size:22px">' + Number(me.ai_left || 0).toLocaleString() + '</b>' + L('회', '') +
      (me.used_30d ? ' · ' + L('최근 30일 ' + me.used_30d + '회 씀', me.used_30d + ' used in 30 days') : '') + '</p></div>' +
      (more ? '<button class="card" id="moreBuy" type="button" style="flex:1 1 0;min-width:0;margin:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;cursor:pointer;font:inherit;color:var(--p);font-weight:900;border:2px solid var(--p)">' +
        '<span style="font-size:30px">➕</span><span style="font-size:17px">' + L('추가 구매', 'Buy more') + '</span><span class="note" style="font-weight:600;text-align:center">' + L('기간 · AI 횟수가 더해져요', 'Adds time and AI') + '</span></button></div>' : '');
    // 🚀 이용권이 있으면 바로 쓰러 가기 (구매 뒤 갈 곳)
    if (me.dj_until || me.radio_until) {
      var go = function (href, ic, t1) { return '<a class="btn g" href="' + href + '" style="text-decoration:none;flex:1 1 45%;min-width:140px;justify-content:flex-start">' + ic + ' ' + t1 + '</a>'; };
      html += '<div class="card"><h2>🚀 ' + L('바로 쓰러 가기', 'Start now') + '</h2><div class="row" style="flex-wrap:wrap;gap:8px">' +
        (me.radio_until ? go('../radio/', '📻', L('내 방송국', 'My stations')) : '') +
        (me.dj_until ? go('./?new=me', '🎧', L('내 전용 DJ', 'My DJ')) + go('./?new=group', '👨‍👩‍👧', L('가족 · 소모임', 'Family room')) +
          go('./?new=cafe', '☕', L('음악다방', 'Music café')) + go('./?new=onair', '📻', L('신청곡 방송', 'Request show')) : '') +
        go(RADIO && me.radio_until ? '../radio/' : './', '🏠', RADIO && me.radio_until ? L('라디오 첫 화면', 'Radio home') : L('DJ 위브 첫 화면', 'DJ Weve home')) + '</div></div>';
    }
    if (CAN === 'web' && !DJSTAR) html += '<a class="card" href="gift.html?app=' + (RADIO ? 'radio' : 'dj') + '" style="text-decoration:none;color:inherit;flex-direction:row;align-items:center"><span style="font-size:28px">🎁</span><span style="flex:1"><b>' + L('선물하기', 'Send a gift') + '</b><br><span class="note">' + L('이용권 · 응원 별을 가족 · 친구에게 — 번호 · 링크로 보내거나 아이디로 바로', 'Give passes or stars — by code/link or straight to an ID') + '</span></span><span>›</span></a>';   // 🎁 2027-01-02
    if (P.get('made')) html += '<div class="card" id="madeC"><p class="note">' + L('결제 결과를 확인하는 중…', 'Checking your payment…') + '</p></div>';
    if (P.get('webpaid') === '0') html += '<div class="card"><p class="note">' + esc(P.get('msg') || L('결제를 마치지 못했어요.', 'Payment was not completed.')) + '</p></div>';
    var firstBlock = true;
    var block = function (title, note, list, kind) { if (CAN === 'none') return ''; var anchor = firstBlock ? ' id="buyTop"' : ''; firstBlock = false;   // 다른 앱 안에서는 상품 · 값을 보이지 않음
      return '<div class="card"' + anchor + '><h2>' + title + '</h2>' + (note ? '<p class="note">' + note + '</p>' : '') + '<div class="list">' + list.map(function (x) {
        var name = kind === 'pass' ? L('1년 이용권 · AI ' + x[2].toLocaleString() + '회', '1-year pass · ' + x[2].toLocaleString() + ' AI')
          : kind === 'ai' ? L('AI 보충권 ' + x[2].toLocaleString() + '회', 'AI top-up ' + x[2].toLocaleString())
          : kind === 'tracks' ? L('내 곡 보관권 ' + x[2] + '곡 · 1개월', 'My-songs storage ' + x[2] + ' · 1 month')
          : kind === 'stars' ? L('⭐ 응원 별 ' + x[2] + '개', '⭐ ' + x[2] + ' cheer stars')
          : x[0] === 'radio_open' ? L('방송국 개설 (1개)', 'Open a station (1)') : x[0] === 'radio_1m' ? L('1개월 · AI 1,500회', '1 month · 1,500 AI') : L('12개월 · AI 18,000회', '12 months · 18,000 AI');
        // 🌍 인터넷: 한국어 → 국내카드(원) + PayPal · 다른 언어 → PayPal(달러)만 / 앱: 애플 · 구글(그 나라 값)
        var krw = CAN === 'app' || (CAN === 'web' && LANGF === 'ko');
        return '<div class="song"><div class="t"><b>' + esc(name) + '</b><span>' + (krw ? won(x[1]) : '') + (CAN === 'web' ? (krw ? ' · ' : '') + 'US$' + x[3].toFixed(2) : '') + '</span></div><div class="acts">' +
          (CAN === 'none' ? '' : (krw ? '<button class="btn s" data-buy="' + x[0] + '">' + (CAN === 'web' ? L('카드 구매', 'Card') : L('구매', 'Buy')) + '</button>' : '') +
            (CAN === 'web' ? '<button class="btn ' + (krw ? 'g ' : '') + 's" data-pp="' + x[0] + '">' + L('PayPal 구매', 'PayPal') + '</button>' : '')) + '</div></div>'; }).join('') + '</div></div>';
    };
    if (!/WeveRadio/.test(navigator.userAgent)) html += block('🎧 ' + L('DJ 위브 1년 이용권', 'DJ Weve 1-year pass'),   // 위브 라디오 앱에는 DJ 이용권 상품이 없음(스토어 미등록) → 숨김
      L('방을 만드는 분만 구매하면 돼요. 더 구매하면 남은 기간에 1년이 붙고 AI 횟수도 더해져요. 자동 결제는 없어요.', 'Only hosts need it. Buying again adds a year and more AI. No auto-renewal.'), ITEMS.pass, 'pass');
    html += block('🤖 ' + L('AI 보충권', 'AI top-ups'),
      L('AI 1회 = 말로 신청 1번 · AI DJ 멘트 1번 · 비슷한 곡 고르기 1번. 글로 찾기는 세지 않아요. 이용권 기간 안에 써요.', '1 AI = one voice request, one DJ line or one similar-song pick. Typing is free. Use within your pass period.'), ITEMS.ai, 'ai');
    if (RADIO) html += block('📻 ' + L('보이는 개인 라디오', 'Personal radio'), L('개설비는 방송국 하나에 한 번 · 월 이용권은 더 살수록 기간이 이어져요.', 'Opening fee once per station · monthly passes stack.'), ITEMS.radio, 'radio');
    if (RADIO) html += block('🎤 ' + L('내 곡 보관권', 'My-songs storage'), L('라디오 이용권에 5곡이 기본이에요. 더 올리려면 한 달 단위로 더해요. 기간이 끝나면 넘친 곡은 잠시 쉬어요(지워지지 않아요).', '5 songs are included. Add more by the month; extra songs pause (not deleted) when it ends.'), ITEMS.tracks, 'tracks');
    if (RADIO || DJSTAR) html += (STARS ? '<div id="starC"></div>' : '') + block('⭐ ' + L('응원 별', 'Cheer stars') + (me.stars != null ? ' <span class="note">' + L('내 별 ', 'Mine ') + Number(me.stars || 0).toLocaleString() + '</span>' : ''),
      (DJSTAR ? L('음악다방 · 신청곡 방송 DJ에게 보내는 응원이에요. 별 1개 110원(부가세 포함)당 55원이 DJ의 이용권 적립금으로 쌓여요(현금 인출은 안 돼요). 응원은 선택이고, 사지 않아도 듣기 · 신청곡 순서 · 채팅에서 아무런 차별이 없어요. 보낸 별은 환불되지 않고, 안 쓴 별은 산 날부터 7일 안에 환불을 요청할 수 있어요.', 'A cheer for a music café or request-show DJ. Each star (110 KRW incl. VAT) adds 55 KRW to the DJ’s pass credit (no cash-out). Cheering is optional — no difference in listening, request order or chat without it. Sent stars are not refundable; unused stars can be refunded within 7 days.') :
      L('좋아하는 방송국에 보내는 응원이에요. 별 1개 110원(부가세 포함) 중 부가세 · 결제 수수료(앱은 앱 마켓 수수료) · 운영비를 빼고 절반인 55원이 진행자에게 돌아가요. 보낸 별은 환불되지 않고, 안 쓴 별은 산 날부터 7일 안에 환불을 요청할 수 있어요.', 'Send cheers to stations you love. Half of each star (55 KRW) goes to the host after VAT, payment fees and running costs. Sent stars are not refundable; unused stars can be refunded within 7 days of purchase.')) +
      (BACK ? ' <a href="' + esc(BACK) + '" style="color:var(--p);font-weight:800">' + (DJSTAR ? '🎧 ' + L('방으로 돌아가기', 'Back to the room') : '📻 ' + L('방송국으로 돌아가기', 'Back to the station')) + '</a>' : ''), ITEMS.stars, 'stars');
    if (CAN === 'none') html += '<div class="card"><p class="note">' + (MYAPP ? L('앱 결제를 준비하고 있어요… 잠시 뒤에도 그대로면 앱을 완전히 닫았다가 다시 열어 주세요.', 'Getting in-app purchase ready… If this stays, close and reopen the app.') + ' <span style="opacity:.5;font-size:11px">[' + (window.AliasNative ? 'N' : '-') + (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.aliasIOS ? 'H' : '-') + ']</span>' : L('이 앱에서는 이용권을 구매할 수 없어요.', 'Passes can’t be purchased in this app.')) + '</p></div>';
    html += '<p class="note">' + L('노래는 유튜브 공식 플레이어로 화면에 띄워 재생해요(광고 포함). 이용권은 방 만들기 · AI DJ · 내 목소리 같은 도구 값이에요. 노래 값이 아니에요.',
      'Songs play in the official YouTube player (ads included). Passes pay for our tools — rooms, AI DJ, your voice — not for the music.') +
      ' <a href="../wafa_terms.html" style="color:inherit">' + L('이용약관', 'Terms') + '</a> · <a href="../wafa_privacy.html" style="color:inherit">' + L('개인정보처리방침', 'Privacy') + '</a></p>';
    // 🎙 내 목소리
    var J = me.jingles || [], mx = me.jingle_max || 0;
    html += '<div class="card" id="jg"><h2>🎙 ' + L('내 목소리 (징글)', 'My voice (jingles)') + ' <span class="note">' + J.length + ' / ' + mx + '</span></h2>' +
      '<p class="note">' + L('방 · 방송 사이사이에 나오는 30초 이하의 짧은 목소리예요. 방장 설정에서 언제 틀지 고를 수 있어요. <b>본인 목소리만</b> 올려 주세요. 노래 · 음악 · 다른 사람 목소리는 올릴 수 없어요(저작권).',
        'Short clips (≤30s) played between songs. Choose when in host settings. <b>Your own voice only</b> — no songs, music or other people’s voices.') + '</p>' +
      (mx ? '<input class="in" id="jN" maxlength="30" placeholder="' + L('이름 (예: 오프닝 인사)', 'Name (e.g. Opening)') + '">' +
        '<div class="row"><button class="btn s" id="jRec">⏺ ' + L('녹음 (30초까지)', 'Record (30s)') + '</button><label class="btn g s" style="cursor:pointer">📁 ' + L('파일 올리기', 'Upload') +
        '<input type="file" id="jF" accept="audio/*" hidden></label></div><p class="note" id="jMsg"></p>' : '<p class="note">' + L('이용권이 있으면 쓸 수 있어요.', 'Available with a pass.') + '</p>') +
      J.map(function (x) { return '<div class="memo"><div class="t"><b>' + esc(x.name) + '</b> <i>' + x.dur + L('초', 's') + '</i></div><button class="btn g s" data-play="' + esc(x.path) + '">▶</button><button class="lnk" data-del="' + x.id + '">' + L('지우기', 'Delete') + '</button></div>'; }).join('') + '</div>';
    $('app').innerHTML = html; langWire();
    if ($('moreBuy')) $('moreBuy').onclick = function () { var t = $('buyTop'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    if (STARS && !S.scrolled && $('starC')) { S.scrolled = true; setTimeout(function () { $('starC').scrollIntoView({ block: 'start' }); }, 50); }
    document.querySelectorAll('[data-pp]').forEach(function (b) { b.onclick = function () { paypal(b.dataset.pp); }; });
    document.querySelectorAll('[data-buy]').forEach(function (b) { b.onclick = function () { buy(b.dataset.buy, b); }; });
    document.querySelectorAll('[data-play]').forEach(function (b) { b.onclick = function () { play(b.dataset.play); }; });
    document.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = function () { del(+b.dataset.del); }; });
    if ($('jRec')) { $('jRec').onclick = rec; $('jF').onchange = function () { if (this.files[0]) upFile(this.files[0]); this.value = ''; }; }
    if (P.get('made')) made(P.get('made'));
  }

  /* ── 사기 ── */
  async function buy(sku, btn) {
    if (S.busy) return;
    if (CAN === 'app') {
      var uid = S.sess.user.id; S.busy = true; btn.disabled = true;
      try { var n = window.AliasNative; if (typeof n.storeBuyFor === 'function') n.storeBuyFor(sku, uid); else n.storeBuy(sku); } catch (e) { S.busy = false; btn.disabled = false; toast(L('결제 창을 열지 못했어요.', 'Could not open payment.')); }
      setTimeout(function () { S.busy = false; if (btn) btn.disabled = false; }, 20000);
      return;
    }
    if (CAN !== 'web') return;
    S.busy = true; btn.disabled = true;
    try {
      var res = await fetch(AL.SUPABASE_URL + '/functions/v1/wafa-web-pay', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: AL.SUPABASE_ANON, Authorization: 'Bearer ' + S.sess.access_token },
        body: JSON.stringify({ action: 'prepare', sku: sku, qty: 1, to: S.sess.user.id, message: '', sender: '', email: '', memo: '' }) });
      var d = await res.json().catch(function () { return {}; });
      if (!d.ok) { toast(d.error || L('결제를 준비하지 못했어요.', 'Could not prepare payment.')); S.busy = false; btn.disabled = false; return; }
      LS.set('dj_web_order', JSON.stringify({ oid: d.oid, key: d.key, at: Date.now() }));
      await new Promise(function (ok, no) { if (window.INIPayPro) return ok(); var s = document.createElement('script'); s.src = 'https://paypro.inicis.com/std/payment/js/INIPayPro_v2.js'; s.charset = 'UTF-8'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      var device = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'MOBILE' : 'WEB';
      window.INIPayPro.requestPayment({ P_MID: d.mid, P_OID: d.oid, P_PAY_TYPE: 'CARD', P_DEVICE_TYPE: device, P_IDCCODE: 'Y', P_AMT: d.amt, P_GOODS: d.goodname,
        P_UNAME: d.buyername, P_MOBILE: '', P_EMAIL: d.buyeremail || '', P_NEXT_URL: d.nextUrl, P_NOTI_URL: d.notiUrl, P_CLOSE_URL: d.closeUrl,
        P_CHARSET: 'UTF-8', P_TIMESTAMP: d.timestamp, P_CHKFAKE: d.chkfake });
    } catch (e) { toast(L('결제 창을 열지 못했어요. 다시 눌러 주세요.', 'Could not open payment. Try again.')); }
    S.busy = false; btn.disabled = false;
  }
  async function made(oid) {
    var k = null, o = null; try { o = JSON.parse(LS.get('dj_web_order') || 'null'); if (o && o.oid === oid) k = o.key; } catch (e) {}
    var el = $('madeC'); if (!el) return;
    if (!k) { el.innerHTML = '<p class="note">' + L('결제를 마치셨어요. 위의 남은 기간 · AI 를 확인해 주세요.', 'Payment finished. Check your balance above.') + '</p>'; return; }
    var r = null; try { r = (await sb.rpc('wafa_web_order_result', { p_oid: oid, p_key: k })).data; } catch (e) {}
    // 🎁 2027-01-02 선물(dj/gift.html)로 산 경우: 선물 번호 · 링크 또는 「받는 분 계정에 들어갔어요」
    if (o && o.gift && r && r.ok && r.status === 'completed') {
      if (r.code) {
        var gl = 'https://wafa.kr/dj/gift.html?c=' + String(r.code).replace(/[^0-9A-Za-z]/g, ''), gc = String(r.code).toUpperCase().replace(/(.{4})(?=.)/g, '$1-');
        var gt = '🎁 ' + (o.sender ? o.sender + '님이 ' : '') + '선물을 보냈어요.\n링크를 열고 로그인한 뒤 「내 계정에 붙이기」를 누르세요.\n선물 번호 ' + gc + '\n' + gl;
        el.innerHTML = '<p style="font-weight:800;margin:0">✅ 선물을 샀어요. 아래 번호 · 링크를 보내 주세요.</p><div style="font-size:24px;font-weight:900;letter-spacing:2px;text-align:center;padding:10px;border:2px dashed var(--p);border-radius:14px">' + esc(gc) + '</div>' +
          (r.asked ? '<p class="note">🛠 「대신 붙여 드려요」를 맡기셨어요. 위브가 받는 분께 붙여 드릴게요.</p>' : '') + '<button class="btn" id="gShare">📤 카카오톡 · 문자로 보내기</button>';
        $('gShare').onclick = function () { if (navigator.share) navigator.share({ title: '선물', text: gt }).catch(function () {}); else { try { navigator.clipboard.writeText(gt); toast(L('복사했어요.', 'Copied.')); } catch (e) { prompt('', gt); } } };
      } else el.innerHTML = '<p style="font-weight:800;margin:0">✅ 선물이 받는 분 계정에 바로 들어갔어요.</p>';
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
      return;
    }
    el.innerHTML = '<p class="note">' + (r && r.ok && r.status === 'completed' ? '✅ ' + L('결제가 끝나고 이용권이 들어왔어요.', 'Paid — your pass is ready.')
      : L('결제는 됐지만 아직 넣지 못했어요. 고객센터(weapps.kr@gmail.com)에 주문번호 ' + oid + ' 를 알려 주세요.', 'Paid but not applied yet. Contact weapps.kr@gmail.com with order ' + oid)) + '</p>';
    try { history.replaceState(null, '', location.pathname + (STARS ? '?stars=1' + (BACK ? '&back=' + encodeURIComponent(BACK) : '') : RADIO ? '?radio=1' : '')); } catch (e) {}
  }
  // 앱 결제 결과 → dj-verify
  if (window.AL) AL.onStoreEvent = async function (ev) {
    ev = ev || {}; S.busy = false;
    if (ev.kind === 'storeCanceled') return; if (ev.kind === 'storePending') return toast(L('결제를 기다리는 중이에요.', 'Payment pending.'));
    if (ev.kind === 'storeError' || ev.kind === 'storeOwned') return toast(L('결제를 마치지 못했어요.', 'Payment failed.'));
    if (ev.kind !== 'storePurchase') return;
    try {
      var s = await sb.auth.getSession(); var t = s.data.session.access_token;
      var res = await fetch(AL.SUPABASE_URL + '/functions/v1/dj-verify', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t },
        body: JSON.stringify({ productId: ev.sku, purchaseToken: ev.a, app: /WeveRadio/.test(navigator.userAgent) ? 'radio' : 'dj' }) });
      var out = await res.json();
      var n = window.AliasNative;
      if (((res.ok && out.ok) || out.consume) && n && n.storeConsume) n.storeConsume(ev.a);   // 다시 살 수 있게 정리
      if (!res.ok || !out.ok) return toast(out.error || L('확인하지 못했어요. 앱을 다시 열어 주세요.', 'Could not verify. Reopen the app.'));
      toast('✅ ' + L('들어왔어요!', 'Done!')); load();
    } catch (e) { toast(L('확인하지 못했어요. 앱을 다시 열어 주세요.', 'Could not verify. Reopen the app.')); }
  };

  /* ── 🌍 PayPal (해외 · 달러) — 함수 dj-paypal ── */
  var PP = AL.SUPABASE_URL + '/functions/v1/dj-paypal';
  async function pp(body) {
    var h = { 'Content-Type': 'application/json', apikey: AL.SUPABASE_ANON, Authorization: 'Bearer ' + ((S.sess && S.sess.access_token) || AL.SUPABASE_ANON) };
    var r = await fetch(PP, { method: 'POST', headers: h, body: JSON.stringify(body) }); return r.json();
  }
  async function paypal(sku) {
    if (CAN !== 'web') return;
    var m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<div class="card"><h2>PayPal</h2><div id="ppBox" style="min-height:120px"></div><button class="btn g s" id="ppX">' + L('닫기', 'Close') + '</button></div>';
    document.body.appendChild(m); $('ppX').onclick = function () { m.remove(); };
    try {
      if (!window.paypal) {
        var c = await pp({ action: 'client' }); if (!c || !c.clientId) throw new Error('client');
        await new Promise(function (ok, no) { var s = document.createElement('script'); s.src = 'https://www.paypal.com/sdk/js?client-id=' + encodeURIComponent(c.clientId) + '&currency=USD&intent=capture'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      }
      window.paypal.Buttons({
        createOrder: async function () { var d = await pp({ action: 'create', sku: sku }); if (!d.ok) throw new Error(d.error || 'create'); return d.id; },
        onApprove: async function (data) {
          var d = await pp({ action: 'capture', orderID: data.orderID });
          m.remove();
          if (d && d.ok) { toast('✅ ' + L('들어왔어요!', 'Done!')); load(); } else toast(L('결제를 확인하지 못했어요. 고객센터(weapps.kr@gmail.com)에 알려 주세요.', 'Could not confirm payment. Please contact weapps.kr@gmail.com.'), 5000);
        },
        onError: function () { toast(L('결제를 마치지 못했어요.', 'Payment failed.')); }
      }).render('#ppBox');
    } catch (e) { m.remove(); toast(L('PayPal 을 열지 못했어요.', 'Could not open PayPal.')); }
  }

  /* ── 🎙 내 목소리 ── */
  var R = null;
  async function rec() {
    var b = $('jRec');
    if (R) { R.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) return toast(L('녹음을 쓸 수 없어요. 파일로 올려 주세요.', 'Recording unavailable — upload a file.'));
    try {
      var st = await navigator.mediaDevices.getUserMedia({ audio: true });
      var mt = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '';
      var ch = [], t0 = Date.now();
      R = new MediaRecorder(st, mt ? { mimeType: mt } : undefined);
      R.ondataavailable = function (e) { if (e.data.size) ch.push(e.data); };
      R.onstop = function () {
        st.getTracks().forEach(function (x) { x.stop(); }); R = null; b.textContent = '⏺ ' + L('녹음 (30초까지)', 'Record (30s)'); clearInterval(b._t);
        var sec = Math.min(30, Math.max(1, Math.round((Date.now() - t0) / 1000)));
        var blob = new Blob(ch, { type: (mt || 'audio/webm').split(';')[0] }); if (blob.size < 1500) return;
        save(blob, sec);
      };
      R.start(); b._t = setInterval(function () { var s = Math.round((Date.now() - t0) / 1000); b.textContent = '⏹ ' + s + L('초 · 끝내기', 's · Stop'); if (s >= 30 && R) R.stop(); }, 250);
    } catch (e) { R = null; toast(L('마이크를 쓸 수 없어요.', 'Microphone unavailable.')); }
  }
  function upFile(f) {
    if (f.size > 2 * 1024 * 1024) return toast(L('2MB 이하 파일만 올릴 수 있어요.', 'Max 2MB.'));
    var a = new Audio(); a.preload = 'metadata';
    a.onloadedmetadata = function () { var d = a.duration; URL.revokeObjectURL(a.src); if (!isFinite(d) || d > 30.5) return toast(L('30초 이하만 올릴 수 있어요.', 'Max 30 seconds.')); save(f, Math.max(1, Math.round(d))); };
    a.onerror = function () { toast(L('이 파일은 읽을 수 없어요.', 'Cannot read this file.')); };
    a.src = URL.createObjectURL(f);
  }
  async function save(blob, sec) {
    var type = (blob.type || 'audio/webm').split(';')[0];
    var ext = /mp4|m4a|aac/.test(type) ? 'm4a' : /mpeg|mp3/.test(type) ? 'mp3' : /ogg/.test(type) ? 'ogg' : /wav/.test(type) ? 'wav' : 'webm';
    if (ext === 'm4a' && type === 'audio/mp4') type = 'audio/mp4';
    var rnd = Array.from(crypto.getRandomValues(new Uint8Array(12))).map(function (x) { return (x % 36).toString(36); }).join('');
    var path = S.sess.user.id + '/' + rnd + '.' + ext;
    $('jMsg').textContent = L('올리는 중…', 'Uploading…');
    var up = await sb.storage.from('dj-jingles').upload(path, blob, { contentType: type, upsert: false });
    if (up.error) { $('jMsg').textContent = L('올리지 못했어요.', 'Upload failed.'); return; }
    var r = null; try { r = (await sb.rpc('dj_jingle_add', { p_path: path, p_name: $('jN').value, p_dur: sec })).data; } catch (e) {}
    if (!r || !r.ok) { await sb.storage.from('dj-jingles').remove([path]); $('jMsg').textContent = r && r.error === 'jingle_full' ? L('칸이 다 찼어요. 하나를 지운 뒤 올려 주세요.', 'Full — delete one first.') : L('저장하지 못했어요.', 'Could not save.'); return; }
    toast('🎙 ' + L('저장했어요', 'Saved')); load();
  }
  function url(path) { return AL.SUPABASE_URL + '/storage/v1/object/public/dj-jingles/' + path; }
  var A = null;
  function play(path) { try { if (A) A.pause(); A = new Audio(url(path)); A.play(); } catch (e) {} }
  async function del(id) {
    var r = null; try { r = (await sb.rpc('dj_jingle_del', { p_id: id })).data; } catch (e) {}
    if (r && r.ok && r.path) await sb.storage.from('dj-jingles').remove([r.path]);
    load();
  }

  if (!sb) { $('app').textContent = 'alias_common.js'; return; }
  if (/DJWeve|WeveRadio/.test(navigator.userAgent) && window.AL) AL.registerPush = async function () { return false; };   // 이 앱은 알림을 쓰지 않음
  load();
  if (CAN === 'app') { var n0 = window.AliasNative; try { if (n0.storeFlush) n0.storeFlush(); if (n0.storeRecover) n0.storeRecover(); } catch (e) {} }   // 못 끝낸 영수증 다시 받기
})();
