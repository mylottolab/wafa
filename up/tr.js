/* =====================================================================
   🌱 중고폰 부활 — 와파 화면을 고른 언어로 (2026-12-27)
   · 중고폰 부활에서 한국어 · 영어 말고 다른 14개 언어를 고른 분이 와파 화면(영어로 보이는 화면)에 오면
     화면의 영어 안내문을 그 언어로 바꿔 보여 줍니다.
   · 바꾸는 것은 와파 화면에 원래 들어 있는 안내 글자(tr_keys.json)뿐 — 대화 · 이름 · 입력한 글은 건드리지도 보내지도 않습니다
   · 처음 보는 글자는 서버(upr-translate)가 번역해 보관 → 이 폰에도 기억(다음부터 바로)
   · 보조 언어(upr_lang2)를 고르면 버튼 · 제목 아래에 작게 함께 보여 줌(선택)
   부르는 곳: alias_common.js (upr_lang 이 14개 언어 중 하나일 때만)
   ===================================================================== */
(function(){
  'use strict';
  var L3 = ['ja','zh-Hans','zh-Hant','es','fr','de','pt','ru','ar','hi','vi','th','id','it'];
  var LS = function(k, v){ try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  var LANG = LS('upr_lang');
  if (L3.indexOf(LANG) < 0 || location.pathname.indexOf('/up/') === 0) return;
  var CK = 'upr_tr_v1_' + LANG, DICT = {};
  try { DICT = JSON.parse(LS(CK) || '{}') || {}; } catch (e) { DICT = {}; }
  var KEYS = null, TPL = [], pending = {}, asked = {}, timer = 0, busy = false, done = new WeakMap();
  document.documentElement.lang = LANG;
  var SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|OPTION|CODE|PRE|NOSCRIPT)$/;
  /* 문서(사용설명서): 문단 · 목록 · 제목을 통째로 번역 — 문장이 끊기지 않게 */
  var DOC = !!document.querySelector('meta[name="upr-doc"]'), BLK = 'p,li,h1,h2,h3,td,th,summary,figcaption';
  /* 일본어 · 중국어 · 태국어는 띄어쓰기가 없어 「단어 단위 줄바꿈(keep-all)」이면 글이 화면 밖으로 나감 → 보통 줄바꿈으로 */
  if (/^(ja|zh|th)/.test(LANG)) { var wb = document.createElement('style'); wb.textContent = 'body,body *{word-break:normal!important;overflow-wrap:anywhere}'; document.head.appendChild(wb); }

  /* 화면 가리기(upr-wait)는 alias_common.js 가 먼저 걸어 둠 — 여기서 다 바꾼 뒤 풀어 줌 */
  function reveal(){ document.documentElement.classList.remove('upr-wait'); }
  setTimeout(reveal, 1500);
  var FN = function(){ return (window.AL && AL.SUPABASE_URL) + '/functions/v1/upr-translate'; };
  function post(body){ var key = window.AL && AL.SUPABASE_ANON;
    return fetch(FN(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'apikey': key, 'Authorization': 'Bearer ' + key }, body: JSON.stringify(body) }).then(function(r){ return r.json(); }); }
  function save(){ LS(CK, JSON.stringify(DICT)); }

  function skipEl(el){
    if (DOC && el && el.closest && el.closest(BLK)) return true;   /* 문서의 문단 안은 통째로만 */
    for (var e = el; e && e !== document.body; e = e.parentElement) {
      if (SKIP.test(e.tagName) || e.isContentEditable || e.getAttribute('translate') === 'no' || (e.classList && (e.classList.contains('notranslate') || e.classList.contains('bubble') || e.classList.contains('msg')))) return true;
    }
    return false;
  }
  function look(t){
    if (DICT[t]) return DICT[t];
    if (KEYS && KEYS.has(t)) { if (!asked[t]) pending[t] = 1; return null; }   /* 목록에 통째로 있는 글이 먼저 */
    for (var i = 0; i < TPL.length; i++) {
      var m = t.match(TPL[i].re); if (!m) continue;
      var okm = true; for (var g = 1; g < m.length; g++) { if (!m[g] || m[g].length > 32 || m[g].split(' ').length > 4) { okm = false; break; } }   /* 자리표시엔 숫자 · 이름 · 날짜만 — 긴 문장이 잘못 끼지 않게 */
      if (!okm) continue;
      var d = DICT[TPL[i].src]; if (!d) { if (!asked[TPL[i].src]) pending[TPL[i].src] = 1; return null; }
      var k = 0; return d.replace(/\{[a-z]+\}/gi, function(){ k++; return m[k] != null ? m[k] : ''; });
    }
    if (KEYS && KEYS.has(t)) { if (!asked[t]) pending[t] = 1; return null; }
    /* 앞에 그림 글자(☎ 📞 ✓ …)가 붙은 글: 글자 부분만 */
    var m2 = t.match(/^([^A-Za-z0-9(“"‘']+)(.+)$/);
    if (m2 && m2[2] !== t) { var c = look(m2[2]); if (c) return m2[1] + c; }
    return null;
  }
  function doText(n){
    var v = n.nodeValue; if (!v || done.get(n) === v) return;
    var t = v.replace(/\s+/g, ' ').trim(); if (t.length < 2 || !/[A-Za-z]{2}/.test(t)) return;
    var d = look(t); if (!d) return;
    var nv = v.replace(v.trim(), d); done.set(n, nv); n.nodeValue = nv;
  }
  function doAttr(el){
    ['placeholder', 'title', 'aria-label'].forEach(function(a){
      var v = el.getAttribute && el.getAttribute(a); if (!v || !/[A-Za-z]{2}/.test(v)) return;
      var d = look(v.trim()); if (d) el.setAttribute(a, d);
    });
    if (el.tagName === 'INPUT' && /^(button|submit)$/i.test(el.type) && el.value) { var d = look(el.value.trim()); if (d) el.value = d; }
  }
  function walk(root){
    if (!root) return;
    if (root.nodeType === 3) { if (!skipEl(root.parentElement)) doText(root); return; }
    if (root.nodeType !== 1 || skipEl(root)) return;
    doAttr(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: function(n){ if (n.nodeType === 1) return SKIP.test(n.tagName) || n.isContentEditable || n.getAttribute('translate') === 'no' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP; return NodeFilter.FILTER_ACCEPT; } });
    var n; while ((n = w.nextNode())) { if (!skipEl(n.parentElement)) doText(n); }
    root.querySelectorAll && root.querySelectorAll('[placeholder],[title],[aria-label],input[type=button],input[type=submit]').forEach(doAttr);
    if (DOC && root.querySelectorAll) root.querySelectorAll(BLK).forEach(function(el){
      if (el.dataset.upr) return; if (el.querySelector(BLK)) return;
      var k = el.innerHTML.replace(/\s+/g, ' ').trim(); if (!/[A-Za-z]{2}/.test(k)) return;
      if (DICT[k]) { el.innerHTML = DICT[k]; el.dataset.upr = '1'; }
      else if (KEYS && KEYS.has(k) && !asked[k]) pending[k] = 1;
    });
    ask();
  }
  function ask(){
    if (timer) return;
    timer = setTimeout(async function(){
      timer = 0; var list = Object.keys(pending).slice(0, 80); if (!list.length || busy) { if (!list.length && KEYS) reveal(); return; }
      list.forEach(function(k){ delete pending[k]; asked[k] = 1; });
      busy = true;
      try {
        var j = await post({ lang: LANG, texts: list }); var t = (j && j.t) || {};
        Object.keys(t).forEach(function(k){ DICT[k] = t[k]; });
        save(); walk(document.body);
      } catch (e) {}
      busy = false; reveal();
      if (Object.keys(pending).length) ask();
    }, 120);
  }
  /* 이 언어로 서버에 모아 둔 번역을 하루 한 번 통째로 받아 둠 → 다음 화면부터 기다림 없이 */
  function pullAll(){
    var tk = 'upr_tr_all_' + LANG; if (Date.now() - (+LS(tk) || 0) < 20 * 3600 * 1000) return Promise.resolve();
    return post({ lang: LANG, all: true }).then(function(j){ var t = (j && j.t) || {}; Object.keys(t).forEach(function(k){ DICT[k] = t[k]; }); save(); if (j && typeof j.n === 'number') LS(tk, String(Date.now())); }, function(){});   /* 새 함수가 답할 때만 하루 쉼 */
  }
  /* 화면이 다 뜬 뒤 쉬는 틈에: 아직 번역 안 된 안내 글자를 조금씩(한 번에 80개 · 화면마다 최대 2번) 미리 번역 — 다른 분들도 바로 보게 */
  function warm(){
    if (!KEYS) return; var left = []; KEYS.forEach(function(k){ if (!DICT[k] && left.length < 160) left.push(k); }); if (!left.length) return;
    var go = function(i){ if (i >= left.length) return; post({ lang: LANG, texts: left.slice(i, i + 80) }).then(function(j){ var t = (j && j.t) || {}; Object.keys(t).forEach(function(k){ DICT[k] = t[k]; }); save(); setTimeout(function(){ go(i + 80); }, 1500); }, function(){}); };
    setTimeout(function(){ go(0); }, 4000);
  }
  /* 한 · EN 단추 옆에 지금 언어 단추(눌린 상태) — 누르면 중고폰 부활 언어 고르기로 */
  var U3 = { 'ja':'日', 'zh-Hans':'简', 'zh-Hant':'繁', 'es':'ES', 'fr':'FR', 'de':'DE', 'pt':'PT', 'ru':'RU', 'ar':'ع', 'hi':'हि', 'vi':'VI', 'th':'ไท', 'id':'ID', 'it':'IT' }[LANG];
  function langBtn(){
    document.querySelectorAll('.wf-lang').forEach(function(w){
      if (w.querySelector('.u3')) return;
      w.querySelectorAll('button').forEach(function(b){ b.classList.remove('on'); });
      var b3 = document.createElement('button'); b3.type = 'button'; b3.className = 'on notranslate u3'; b3.setAttribute('translate', 'no'); b3.textContent = U3;
      b3.onclick = function(e){ e.stopPropagation(); location.href = '/up/index.html#me'; }; w.appendChild(b3);
    });
  }
  function start(){
    langBtn(); setTimeout(langBtn, 800);
    walk(document.body);
    new MutationObserver(function(ms){
      ms.forEach(function(m){
        if (m.type === 'characterData') { if (!skipEl(m.target.parentElement)) doText(m.target); }
        else if (m.type === 'attributes') doAttr(m.target);
        else m.addedNodes.forEach(walk);
      });
      ask();
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
    if (KEYS && !Object.keys(pending).length) reveal();
  }
  /* 기억해 둔 번역으로 먼저 바로 바꾸고, 목록(tr_keys)은 그다음에 */
  var started = false;
  function go(){ if (started) return; started = true; start(); }
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  pullAll().then(function(){ if (started) walk(document.body); });
  fetch('/up/tr_keys.json?v=20261227c').then(function(r){ return r.json(); }).then(function(a){
    KEYS = new Set(a);
    a.forEach(function(s){ if (/\{[a-z]+\}/i.test(s)) {
      var re = '^' + s.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{[a-z]+\\?\}/gi, '(.+?)') + '$';
      try { TPL.push({ src: s, re: new RegExp(re) }); } catch (e) {} } });
    if (started) { walk(document.body); if (!Object.keys(pending).length) reveal(); }
    if (document.readyState === 'complete') warm(); else window.addEventListener('load', warm);
  }, function(){ reveal(); });
})();
