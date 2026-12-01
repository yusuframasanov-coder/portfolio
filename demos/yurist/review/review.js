/* Пульт текстов: сайт открывается в рамке, надписи из texts.json подсвечены и пронумерованы.
   Выбор применяется к сайту сразу и хранится в localStorage этого устройства. Сам сайт не меняется. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var app = document.querySelector('.app');
  var frame = $('site');
  var data = null, items = [], state = {}, cur = -1, KEY = '', badgeLayer = null;

  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function store(get, val) {
    try {
      if (get) return JSON.parse(localStorage.getItem(KEY) || '{}');
      localStorage.setItem(KEY, JSON.stringify(val));
    } catch (e) { /* без сохранения — пульт всё равно работает */ }
    return {};
  }
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.h); toast.h = setTimeout(function () { t.hidden = true; }, 2200);
  }

  /* ---------- поиск надписей на странице ---------- */
  function firstText(el) {
    var w = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var n; while ((n = w.nextNode())) { if (norm(n.data)) return n; }
    return null;
  }
  function locate(doc, it) {
    var list = doc.querySelectorAll(it.sel), want = norm(it.find);
    for (var i = 0; i < list.length; i++) {
      if (norm(list[i].textContent).indexOf(want) === 0) return list[i];
    }
    return null;
  }

  /* ---------- применение выбора к странице ---------- */
  function setText(it, text) {
    var lead = it.orig.match(/^\s*/)[0], tail = it.orig.match(/\s*$/)[0];
    it.node.data = lead + text + tail;
  }
  function apply(it) {
    var s = state[it.id], el = it.el;
    el.style.opacity = ''; el.style.textDecoration = '';
    if (s && typeof s.choice === 'number') setText(it, it.options[s.choice]);
    else setText(it, norm(it.orig));
    if (s && s.choice === 'remove') { el.style.opacity = '.35'; el.style.textDecoration = 'line-through'; }
    mark(it);
  }
  function mark(it) {
    var active = items[cur] === it, done = !!state[it.id];
    it.el.style.outline = (active ? '3px solid ' : '2px dashed ') + (done && !active ? '#1b1b1a' : '#d9a400');
    it.el.style.outlineOffset = '4px';
    it.el.style.cursor = 'pointer';
    if (it.badge) {
      it.badge.style.background = done ? '#1b1b1a' : '#f2c94c';
      it.badge.style.color = done ? '#ffffff' : '#1b1b1a';
    }
  }

  /* ---------- номера-ярлыки поверх сайта ---------- */
  function placeBadges() {
    var win = frame.contentWindow; if (!win || !badgeLayer) return;
    items.forEach(function (it) {
      var r = it.el.getBoundingClientRect(), b = it.badge;
      if (!r.width && !r.height) { b.style.display = 'none'; return; }
      b.style.display = 'block';
      b.style.top = Math.max(0, r.top + win.scrollY - 26) + 'px';
      b.style.left = Math.max(4, r.left + win.scrollX - 4) + 'px';
    });
  }
  function makeBadge(doc, it) {
    var b = doc.createElement('span'), s = b.style;
    b.textContent = it.id;
    s.position = 'absolute'; s.zIndex = '2147483000'; s.font = '700 12px/1 system-ui, sans-serif';
    s.padding = '4px 6px'; s.borderRadius = '6px'; s.cursor = 'pointer'; s.pointerEvents = 'auto';
    s.boxShadow = '0 1px 4px rgba(0,0,0,.25)';
    b.setAttribute('data-review', it.id);
    badgeLayer.appendChild(b);
    return b;
  }

  /* ---------- карточка ---------- */
  function choiceList(it) {
    var out = [{ v: 'keep', t: 'Оставить как есть' }];
    it.options.forEach(function (o, i) { out.push({ v: i, t: '«' + o + '»' }); });
    out.push({ v: 'remove', t: 'Убрать этот текст' }, { v: 'own', t: 'Свой вариант или просьба' });
    return out;
  }
  function open(i) {
    var prev = items[cur]; cur = i; if (prev) mark(prev);
    var it = items[i]; if (!it) return;
    app.classList.add('open');
    $('p-empty').hidden = true; $('p-content').hidden = false;
    $('p-num').textContent = it.id;
    $('p-where').textContent = it.where;
    $('p-now').textContent = norm(it.orig);
    $('p-why').textContent = it.why;
    var box = $('p-opts'), s = state[it.id] || {};
    box.textContent = '';
    choiceList(it).forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'opt'; b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(s.choice === c.v));
      var dot = document.createElement('span'); dot.className = 'dot';
      var t = document.createElement('span'); t.className = 't'; t.textContent = c.t;
      b.appendChild(dot); b.appendChild(t);
      if (c.v === it.recommend) { var tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = 'советую'; b.appendChild(tag); }
      b.addEventListener('click', function () { choose(it, c.v); });
      box.appendChild(b);
    });
    var own = $('p-own');
    own.hidden = s.choice !== 'own'; own.value = s.own || '';
    $('p-prev').disabled = i === 0;
    $('p-next').textContent = i === items.length - 1 ? 'К итогу →' : 'Дальше →';
    mark(it);
    var win = frame.contentWindow, r = it.el.getBoundingClientRect();
    win.scrollTo({ top: r.top + win.scrollY - win.innerHeight * 0.18, behavior: 'smooth' });
  }
  function close() {
    var prev = items[cur]; cur = -1; if (prev) mark(prev);
    app.classList.remove('open');
    $('p-empty').hidden = false; $('p-content').hidden = true;
  }
  function choose(it, v) {
    var s = state[it.id] || {};
    s.choice = v; state[it.id] = s;
    if (v === 'own') { $('p-own').hidden = false; $('p-own').focus(); }
    apply(it); save(); open(items.indexOf(it));
  }
  function save() {
    store(false, state);
    var n = items.filter(function (it) { return state[it.id]; }).length;
    $('bar-count').textContent = n + ' из ' + items.length;
    $('bar-fill').style.width = (items.length ? n / items.length * 100 : 0) + '%';
  }

  /* ---------- итог ---------- */
  function resultText() {
    var done = items.filter(function (it) { return state[it.id]; }).length;
    var lines = ['Пульт текстов — ' + data.site, 'Проверено: ' + done + ' из ' + items.length, ''];
    items.forEach(function (it, k) {
      var s = state[it.id], was = norm(it.orig), line;
      if (!s) line = 'Не проверено: «' + was + '»';
      else if (s.choice === 'keep') line = 'Оставить: «' + was + '»';
      else if (s.choice === 'remove') line = 'Убрать: «' + was + '»';
      else if (s.choice === 'own') line = 'Свой вариант или просьба: «' + norm(s.own) + '»\nБыло: «' + was + '»';
      else line = 'Утверждено: «' + it.options[s.choice] + '»\nБыло: «' + was + '»';
      lines.push((k + 1) + '. ' + it.id + ' · ' + it.where, line, '');
    });
    return lines.join('\n').trim();
  }
  function showResult() {
    var left = items.filter(function (it) { return !state[it.id]; }).length;
    $('res-sub').textContent = left ? 'Не проверено надписей: ' + left + '. Их можно пройти позже.' : 'Все надписи проверены.';
    $('res-text').textContent = resultText();
    $('result').hidden = false; $('res-copy').focus();
  }
  function copy(text) {
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta);
      ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove(); toast(ok ? 'Скопировано' : 'Не получилось — выдели текст и скопируй вручную');
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast('Скопировано'); }, fallback);
    } else fallback();
  }
  function download(text) {
    var blob = new Blob(['﻿' + text.replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'тексты-сайта.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ---------- запуск ---------- */
  function onFrame() {
    var doc = frame.contentDocument, win = frame.contentWindow;
    badgeLayer = doc.createElement('div');
    badgeLayer.style.cssText = '';
    badgeLayer.style.position = 'absolute'; badgeLayer.style.top = '0'; badgeLayer.style.left = '0';
    badgeLayer.style.width = '0'; badgeLayer.style.height = '0'; badgeLayer.style.zIndex = '2147483000';
    doc.body.appendChild(badgeLayer);
    var missing = [];
    items = data.items.map(function (raw) {
      var it = Object.assign({}, raw), el = locate(doc, it), node = el && firstText(el);
      if (!node) { missing.push(it.id); return null; }
      it.el = el; it.node = node; it.orig = node.data;
      it.badge = makeBadge(doc, it);
      return it;
    }).filter(Boolean);
    if (missing.length) toast('Не найдены на странице: ' + missing.join(', '));
    items.forEach(apply); save(); placeBadges();
    // В режиме пульта клики по сайту не уводят со страницы и не отправляют формы
    doc.addEventListener('click', function (e) {
      var t = e.target;
      for (var i = 0; i < items.length; i++) {
        if (items[i].el.contains(t) || items[i].badge === t) { e.preventDefault(); e.stopPropagation(); open(i); return; }
      }
      if (t.closest && t.closest('a, button, summary, label, input, select, textarea')) e.preventDefault();
    }, true);
    doc.addEventListener('submit', function (e) { e.preventDefault(); }, true);
    win.addEventListener('resize', placeBadges);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(placeBadges);
    if (win.ResizeObserver) new win.ResizeObserver(placeBadges).observe(doc.body);
    setTimeout(placeBadges, 600);
  }

  function start() {
    fetch('texts.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status); return r.json();
    }).then(function (d) {
      data = d; KEY = 'text-review:' + d.site;
      state = store(true) || {};
      $('intro-site').textContent = d.site;
      frame.addEventListener('load', onFrame, { once: true });
      frame.src = d.page;
    }).catch(function (e) {
      $('intro-h').textContent = 'Не удалось загрузить список надписей';
      $('intro-site').textContent = 'Файл texts.json не открылся (' + e.message + '). Обнови страницу.';
    });
    var seen = false; try { seen = localStorage.getItem('text-review:intro') === '1'; } catch (e) { seen = false; }
    if (seen) $('intro').hidden = true;
  }

  $('intro-go').addEventListener('click', function () {
    $('intro').hidden = true;
    try { localStorage.setItem('text-review:intro', '1'); } catch (e) { /* не страшно */ }
    if (items.length) open(0);
  });
  $('p-close').addEventListener('click', close);
  $('p-prev').addEventListener('click', function () { if (cur > 0) open(cur - 1); });
  $('p-next').addEventListener('click', function () { if (cur < items.length - 1) open(cur + 1); else { close(); showResult(); } });
  $('p-own').addEventListener('input', function () {
    var it = items[cur]; if (!it) return;
    state[it.id] = { choice: 'own', own: this.value }; save();
  });
  $('bar-start').addEventListener('click', function () {
    var i = items.findIndex(function (it) { return !state[it.id]; }); open(i < 0 ? 0 : i);
  });
  $('bar-done').addEventListener('click', function () { close(); showResult(); });
  $('res-copy').addEventListener('click', function () { copy(resultText()); });
  $('res-save').addEventListener('click', function () { download(resultText()); });
  $('res-close').addEventListener('click', function () { $('result').hidden = true; });
  $('res-reset').addEventListener('click', function () {
    if (!window.confirm('Стереть все выборы и начать заново?')) return;
    state = {}; items.forEach(apply); save(); $('result').hidden = true; open(0);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!$('result').hidden) $('result').hidden = true; else if (cur >= 0) close();
  });

  start();
})();
