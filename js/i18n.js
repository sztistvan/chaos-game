/*
 * i18n.js - the language switch (English / Hungarian).
 *
 * Static page text: an element with data-i18n="key" has its innerHTML replaced by the text of "key";
 * data-i18n-title="key" does the same for the title attribute. The English text is simply the
 * text that is in index.html: it is read once at start-up (init) and becomes dictionary "en".
 * Text built by the scripts: I18n.t('key', {name: value}) with {name} placeholders;
 * the English versions live in lang-en.js, the Hungarian ones in lang-hu.js.
 *
 *   I18n.add('hu', { 'key': 'text', ... })     register a dictionary (lang-xx.js files)
 *   I18n.t(key, vars)                          text for the current language (falls back to English, then to the key)
 *   I18n.pick(key, fallback)                   like t, but returns "fallback" if there is no entry (preset data)
 *   I18n.num(x, digits)                        number as text with the language's decimal separator
 *   I18n.onChange(fn)                          call fn() after every language change (labs rebuild their dynamic text)
 *   I18n.setLang('hu')                         switch, remember the choice, re-apply everything
 *   I18n.missing('hu')                         (debugging) keys that exist in English but not in that language
 *
 * To add a language: create js/lang-xx.js with I18n.add('xx', {...}), load it in index.html and add its
 * code to LANGS below plus a button in the header (see docs/extending.md).
 */
var I18n = (function () {
  'use strict';

  var LANGS = ['en', 'hu'], STORE = 'chaosgame.lang';
  var dict = {}, lang = 'en', subs = [], inited = false;
  LANGS.forEach(function (l) { dict[l] = {}; });

  function add(l, obj) { dict[l] = dict[l] || {}; Object.keys(obj).forEach(function (k) { dict[l][k] = obj[k]; }); }

  function raw(key) {
    var d = dict[lang];
    if (d && d[key] !== undefined) return d[key];
    if (dict.en[key] !== undefined) return dict.en[key];
    return undefined;
  }
  function fill(s, vars) {
    if (!vars) return s;
    return s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; });
  }
  function t(key, vars) { var s = raw(key); return fill(s === undefined ? key : s, vars); }
  function pick(key, fallback) { var s = raw(key); return s === undefined ? fallback : s; }

  function num(x, digits) {
    var s = digits === undefined ? String(x) : Number(x).toFixed(digits);
    return lang === 'hu' ? s.replace('.', ',') : s;
  }

  // Preset data (presets.js) stays English; translations live in the dictionaries under preset.<id>.name / .desc and group.<name>.
  function presetName(p) { return pick('preset.' + p.id + '.name', p.name); }
  function presetDesc(p) {
    var d = p.desc;
    if (p.user && (!d || d === 'My own preset.' || d === 'Imported preset.')) return t('preset.ownDesc');   // user presets without own text
    return pick('preset.' + p.id + '.desc', d || '');
  }
  function groupName(g) { return pick('group.' + g, g); }

  // Replace the text of every marked element below root.
  function apply(root) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-i18n]'), function (el) {
      var s = raw(el.getAttribute('data-i18n'));
      if (s !== undefined) el.innerHTML = s;
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-i18n-title]'), function (el) {
      var s = raw(el.getAttribute('data-i18n-title'));
      if (s !== undefined) el.title = s;
    });
  }

  // Read the English text out of the page (the HTML is the English dictionary).
  function init() {
    if (inited) return; inited = true;
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (el) {
      var k = el.getAttribute('data-i18n'); if (dict.en[k] === undefined) dict.en[k] = el.innerHTML;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-title]'), function (el) {
      var k = el.getAttribute('data-i18n-title'); if (dict.en[k] === undefined) dict.en[k] = el.title;
    });
    var saved = null;
    try { saved = localStorage.getItem(STORE); } catch (e) { /* no storage: just use the default */ }
    if (LANGS.indexOf(saved) < 0) saved = /^hu\b/i.test(navigator.language || '') ? 'hu' : 'en';
    lang = saved;
  }

  function mark() {
    document.documentElement.lang = lang;
    Array.prototype.forEach.call(document.querySelectorAll('[data-lang]'), function (b) {
      b.classList.toggle('active', b.getAttribute('data-lang') === lang);
    });
  }

  // Called at the end of the last script: apply the language to the static text and let the labs rebuild their own.
  function start() {
    mark(); apply(document);
    subs.forEach(function (f) { f(); });
  }

  function setLang(l) {
    if (LANGS.indexOf(l) < 0 || l === lang) return;
    lang = l;
    try { localStorage.setItem(STORE, l); } catch (e) { /* ignore */ }
    mark(); apply(document);
    subs.forEach(function (f) { f(); });
  }

  function missing(l) {
    var out = [];
    Object.keys(dict.en).forEach(function (k) { if (!dict[l] || dict[l][k] === undefined) out.push(k); });
    return out;
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-lang]');
    if (b) setLang(b.getAttribute('data-lang'));
  });

  init();                                   // scripts sit at the end of <body>, so the page is already there

  return { add: add, t: t, pick: pick, num: num, presetName: presetName, presetDesc: presetDesc, groupName: groupName, apply: apply, onChange: function (f) { subs.push(f); }, setLang: setLang,
           start: start, init: init, lang: function () { return lang; }, missing: missing };
})();
