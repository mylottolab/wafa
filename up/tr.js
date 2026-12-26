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
  var KEYS = null, TPL = [], pending = {}, timer = 0, busy = false, done = new WeakMap();
  document.documentElement.lang = LANG;
  var SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|OPTION|CODE|PRE|NOSCRIPT)$/;

  /* 처음 한 번은 번역이 오기 전 영어가 잠깐 보이지 않게 (최대 1.5초) */
  var st = document.createElement('style'); st.textContent = 'html.upr-wait body{opacity:0!important}';
  document.head.appendChild(st);
  var firstTime = !Object.keys(DICT).length; if (firstTime) document.documentElement.classList.add('upr-wait');
  function reveal(){ document.documentElement.classList.remove('upr-wait'); }
  setTimeout(reveal, 1500);

  function skipEl(el){
    for (var e = el; e && e !== document.body; e = e.parentElement) {
      if (SKIP.test(e.tagName) || e.isContentEditable || e.getAttribute('translate') === 'no' || (e.classList && (e.classList.contains('notranslate') || e.classList.contains('bubble') || e.classList.contains('msg')))) return true;
    }
    return false;
  }
  function look(t){
    if (DICT[t]) return DICT[t];
    for (var i = 0; i < TPL.length; i++) {
      var m = t.match(TPL[i].re); if (!m) continue;
      var d = DICT[TPL[i].src]; if (!d) { pending[TPL[i].src] = 1; return null; }
      var k = 0; return d.replace(/\{[a-z]+\}/gi, function(){ k++; return m[k] != null ? m[k] : ''; });
    }
    if (KEYS && KEYS.has(t)) { pending[t] = 1; return null; }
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
    ask();
  }
  function ask(){
    if (timer) return;
    timer = setTimeout(async function(){
      timer = 0; var list = Object.keys(pending).slice(0, 80); if (!list.length || busy) { if (!list.length) reveal(); return; }
      list.forEach(function(k){ delete pending[k]; });
      busy = true;
      try {
        var url = (window.AL && AL.SUPABASE_URL) + '/functions/v1/upr-translate', key = window.AL && AL.SUPABASE_ANON;
        var r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'apikey': key, 'Authorization': 'Bearer ' + key }, body: JSON.stringify({ lang: LANG, texts: list }) });
        var j = await r.json(); var t = (j && j.t) || {};
        Object.keys(t).forEach(function(k){ DICT[k] = t[k]; });
        LS(CK, JSON.stringify(DICT));
        walk(document.body);
      } catch (e) {}
      busy = false; reveal();
      if (Object.keys(pending).length) ask();
    }, 120);
  }
  function start(){
    walk(document.body);
    new MutationObserver(function(ms){
      ms.forEach(function(m){
        if (m.type === 'characterData') { if (!skipEl(m.target.parentElement)) doText(m.target); }
        else if (m.type === 'attributes') doAttr(m.target);
        else m.addedNodes.forEach(walk);
      });
      ask();
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
    if (!Object.keys(pending).length && !firstTime) reveal();
  }
  fetch('/up/tr_keys.json?v=20261227a').then(function(r){ return r.json(); }).then(function(a){
    KEYS = new Set(a);
    a.forEach(function(s){ if (/\{[a-z]+\}/i.test(s)) {
      var re = '^' + s.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{[a-z]+\\?\}/gi, '(.+?)') + '$';
      try { TPL.push({ src: s, re: new RegExp(re) }); } catch (e) {} } });
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  }, function(){ reveal(); });
})();
