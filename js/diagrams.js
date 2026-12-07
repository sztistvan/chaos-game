/*
 * diagrams.js - live diagrams for the tutorial tab. They use the same engine as the lab,
 * so they always match what the lab produces.
 */
var Diagrams = (function () {
  'use strict';

  var PICK_COLORS = ['#ff6b6b', '#5ec962', '#4fb3ff'];
  var TRI = { n: 3, r: 0.5, rotation: 0, midpoints: false, center: false, forbid: [] };

  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (html) e.innerHTML = html;
    return e;
  }

  // View that centres the targets of a parameter set in a square canvas.
  function fitView(p, size) {
    var t = Chaos.buildTargets(p), minx = 9, maxx = -9, miny = 9, maxy = -9;
    for (var i = 0; i < t.total; i++) {
      minx = Math.min(minx, t.xs[i]); maxx = Math.max(maxx, t.xs[i]);
      miny = Math.min(miny, t.ys[i]); maxy = Math.max(maxy, t.ys[i]);
    }
    var ext = Math.max(maxx - minx, maxy - miny) * 1.12;
    return { cx: (minx + maxx) / 2, cy: (miny + maxy) / 2, sc: size / ext };
  }

  // A small density picture of a game.
  function drawDensity(canvas, p, colorName, count) {
    var size = canvas.width, mode = colorName === 'last' ? 1 : colorName === 'two' ? 2 : 0;
    var s = Chaos.createState(p, fitView(p, size), size, size, mode, 7);
    Chaos.simulate(s, count);
    var c = canvas.getContext('2d'), img = c.createImageData(size, size);
    Render.toImage(img, s.dens, s.hue, mode, { cmap: mode === 0 ? 'viridis' : 'rainbow', gamma: 1, bright: 1.2 });
    c.putImageData(img, 0, 0);
  }

  function thumb(host, canvasDraw, title, sub, openId, openAttr) {
    var box = el('div', { 'class': 'thumb' });
    var cv = el('canvas', { width: 380, height: 380 });
    box.appendChild(cv);
    box.appendChild(el('div', { 'class': 'cap' }, title));
    if (sub) box.appendChild(el('div', { 'class': 'sub' }, sub));
    if (openId) { var btn = el('button', { 'class': 'small' }, I18n.t('diag.openInLab')); btn.setAttribute(openAttr || 'data-open', openId); box.appendChild(btn); }
    host.appendChild(box);
    canvasDraw(cv);
  }

  // --- 1. the rule: first jumps drawn as an SVG --------------------------------
  function ruleDiagram(host) {
    var t = Chaos.buildTargets(TRI);
    function X(x) { return 180 + x * 130; }
    function Y(y) { return 185 - y * 135; }
    var picks = [1, 0, 1, 2, 2, 0], P = [{ x: -0.15, y: 0.1 }], svg = '', i;
    svg += '<polygon points="' + [0, 1, 2].map(function (k) { return X(t.xs[k]) + ',' + Y(t.ys[k]); }).join(' ') +
           '" fill="none" stroke="#3a4260" stroke-width="1.5"/>';
    for (i = 0; i < picks.length; i++) {
      var a = P[i], j = picks[i];
      var b = { x: a.x + (t.xs[j] - a.x) * 0.5, y: a.y + (t.ys[j] - a.y) * 0.5 };
      P.push(b);
      svg += '<line x1="' + X(a.x) + '" y1="' + Y(a.y) + '" x2="' + X(t.xs[j]) + '" y2="' + Y(t.ys[j]) +
             '" stroke="' + PICK_COLORS[j] + '" stroke-width="1" stroke-dasharray="4 4" opacity=".55"/>';
      svg += '<line x1="' + X(a.x) + '" y1="' + Y(a.y) + '" x2="' + X(b.x) + '" y2="' + Y(b.y) +
             '" stroke="#fff" stroke-width="1.6"/>';
    }
    for (i = 0; i < P.length; i++) {
      svg += '<circle cx="' + X(P[i].x) + '" cy="' + Y(P[i].y) + '" r="3.5" fill="#fff"/>' +
             '<text x="' + (X(P[i].x) + 6) + '" y="' + (Y(P[i].y) - 6) + '" fill="#cfd6e8" font-size="12">P' + i + '</text>';
    }
    for (i = 0; i < 3; i++) {
      svg += '<circle cx="' + X(t.xs[i]) + '" cy="' + Y(t.ys[i]) + '" r="9" fill="' + PICK_COLORS[i] + '"/>' +
             '<text x="' + X(t.xs[i]) + '" y="' + (Y(t.ys[i]) + 4) + '" text-anchor="middle" fill="#0b0d12" font-size="12" font-weight="700">' + i + '</text>';
    }
    var rows = picks.map(function (j, k) {
      return '<tr><td>' + (k + 1) + '</td><td><span style="color:' + PICK_COLORS[j] + '">&#9679;</span> V' + j +
             '</td><td>P' + k + ' &rarr; P' + (k + 1) + '</td></tr>';
    }).join('');
    host.innerHTML = '<div class="seq"><svg viewBox="0 0 360 290" width="360" height="290">' + svg + '</svg>' +
      '<table><tr><th>' + I18n.t('diag.jump') + '</th><th>' + I18n.t('diag.pick') + '</th><th>' + I18n.t('diag.move') + '</th></tr>' + rows + '</table></div>';
  }

  // --- 2. the pattern emerges ---------------------------------------------------
  function emergeDiagram(host) {
    [50, 500, 5000, 100000].forEach(function (count) {
      thumb(host, function (cv) {
        var c = cv.getContext('2d'), size = cv.width, v = fitView(TRI, size);
        var g = Chaos.generate(TRI, count, 11);
        c.fillStyle = '#0b0d12'; c.fillRect(0, 0, size, size);
        var dot = count <= 50 ? 5 : count <= 500 ? 3 : count <= 5000 ? 2 : 1.2;
        c.fillStyle = count > 5000 ? 'rgba(125,200,255,.55)' : '#9ad1ff';
        for (var i = 0; i < count; i++) {
          c.fillRect((g.xs[i] - v.cx) * v.sc + size / 2 - dot / 2, size / 2 - (g.ys[i] - v.cy) * v.sc - dot / 2, dot, dot);
        }
        for (var k = 0; k < 3; k++) {
          c.fillStyle = PICK_COLORS[k]; c.beginPath();
          c.arc((g.targets.xs[k] - v.cx) * v.sc + size / 2, size / 2 - (g.targets.ys[k] - v.cy) * v.sc, 7, 0, 6.283); c.fill();
        }
      }, I18n.t('diag.points', { n: I18n.lang() === 'hu' ? String(count).replace(/\B(?=(\d{3})+$)/g, ' ') : count.toLocaleString('en-US') }));
    });
  }

  // --- 3. self-similarity ---------------------------------------------------------
  function selfSimDiagram(host) {
    var t = Chaos.buildTargets(TRI);
    function X(x) { return 180 + x * 140; }
    function Y(y) { return 205 - y * 145; }
    function pt(x, y) { return X(x) + ',' + Y(y); }
    var svg = '<polygon points="' + [0, 1, 2].map(function (k) { return pt(t.xs[k], t.ys[k]); }).join(' ') +
              '" fill="none" stroke="#6a7494" stroke-width="2"/>';
    for (var i = 0; i < 3; i++) {
      var j = (i + 1) % 3, k = (i + 2) % 3;
      var A = [t.xs[i], t.ys[i]], B = [(t.xs[i] + t.xs[j]) / 2, (t.ys[i] + t.ys[j]) / 2], C = [(t.xs[i] + t.xs[k]) / 2, (t.ys[i] + t.ys[k]) / 2];
      svg += '<polygon points="' + pt(A[0], A[1]) + ' ' + pt(B[0], B[1]) + ' ' + pt(C[0], C[1]) +
             '" fill="' + PICK_COLORS[i] + '" fill-opacity=".35" stroke="' + PICK_COLORS[i] + '" stroke-width="1.5"/>';
      var cx = (A[0] + B[0] + C[0]) / 3, cy = (A[1] + B[1] + C[1]) / 3;
      svg += '<text x="' + X(cx) + '" y="' + (Y(cy) + 5) + '" text-anchor="middle" fill="#fff" font-size="15">&times;&frac12;</text>';
    }
    svg += '<text x="180" y="262" text-anchor="middle" fill="#8d97ad" font-size="12">' + I18n.t('diag.empty') + '</text>';
    host.innerHTML = '<svg viewBox="0 0 360 275" width="360" height="275">' + svg + '</svg>';
  }

  // --- 4. effect of r --------------------------------------------------------------
  function ratioDiagram(host, list) {
    list.split(',').forEach(function (rs) {
      var r = parseFloat(rs), p = Object.assign({}, TRI, { r: r });
      var note = I18n.t(r < 0.5 ? 'diag.overlap' : r === 0.5 ? 'diag.touch' : 'diag.separate');
      thumb(host, function (cv) { drawDensity(cv, p, 'last', 400000); }, 'r = ' + I18n.num(r), note);
    });
  }

  // --- presets as thumbnails ------------------------------------------------------
  function presetThumbs(host, ids) {
    ids.split(',').forEach(function (id) {
      var pr = PRESETS.filter(function (x) { return x.id === id; })[0];
      if (!pr) return;
      var a = Chaos.analyze(pr.params);
      var sub = pr.params.forbid.length ? I18n.t('diag.restricted') : 'D ≈ ' + I18n.num(a.dimension, 2);
      thumb(host, function (cv) { drawDensity(cv, pr.params, pr.color, 600000); }, I18n.presetName(pr), sub, pr.id);
    });
  }

  // --- 5. an affine map applied to the unit square ----------------------------------
  function affineDiagram(host) {
    var a = 0.55, b = -0.3, c = 0.3, d = 0.55, e = 0.95, f = 0.35;
    function X(x) { return 50 + x * 150; }
    function Y(y) { return 235 - y * 150; }
    function img(x, y) { return [a * x + b * y + e, c * x + d * y + f]; }
    function poly(pts, style) { return '<polygon points="' + pts.map(function (q) { return X(q[0]) + ',' + Y(q[1]); }).join(' ') + '" ' + style + '/>'; }
    var svg = '<line x1="' + X(0) + '" y1="' + Y(0) + '" x2="' + X(1.9) + '" y2="' + Y(0) + '" stroke="#3a4260"/>' +
              '<line x1="' + X(0) + '" y1="' + Y(0) + '" x2="' + X(0) + '" y2="' + Y(1.3) + '" stroke="#3a4260"/>';
    svg += poly([[0, 0], [1, 0], [1, 1], [0, 1]], 'fill="#6a7494" fill-opacity=".25" stroke="#8d97ad" stroke-width="1.5"');
    var q = [img(0, 0), img(1, 0), img(1, 1), img(0, 1)];
    svg += poly(q, 'fill="#4fb3ff" fill-opacity=".3" stroke="#4fb3ff" stroke-width="2"');
    function arrow(x1, y1, x2, y2, col) {
      return '<line x1="' + X(x1) + '" y1="' + Y(y1) + '" x2="' + X(x2) + '" y2="' + Y(y2) + '" stroke="' + col + '" stroke-width="2.5"/>' +
             '<circle cx="' + X(x2) + '" cy="' + Y(y2) + '" r="4" fill="' + col + '"/>';
    }
    svg += arrow(0, 0, 1, 0, '#ff6b6b') + arrow(0, 0, 0, 1, '#5ec962');
    svg += arrow(q[0][0], q[0][1], q[1][0], q[1][1], '#ff6b6b') + arrow(q[0][0], q[0][1], q[3][0], q[3][1], '#5ec962');
    svg += '<text x="' + (X(1) + 6) + '" y="' + (Y(0) + 14) + '" fill="#ff6b6b" font-size="12">(1, 0) &#8594; (a+e, c+f)</text>';
    svg += '<text x="' + (X(0) + 8) + '" y="' + (Y(1) - 4) + '" fill="#5ec962" font-size="12">(0, 1) &#8594; (b+e, d+f)</text>';
    svg += '<text x="' + (X(q[0][0]) + 6) + '" y="' + (Y(q[0][1]) + 16) + '" fill="#4fb3ff" font-size="13">(e, f)</text>';
    svg += '<text x="' + (X(0) - 14) + '" y="' + (Y(0) + 14) + '" fill="#cfd6e8" font-size="13">O</text>';
    host.innerHTML = '<svg viewBox="0 0 400 270" width="400" height="270">' + svg + '</svg>';
  }

  // --- IFS presets as thumbnails ------------------------------------------------------
  function drawIfs(canvas, pr, count) {
    var maps = pr.maps.map(function (r) { return { a: r[0], b: r[1], c: r[2], d: r[3], e: r[4], f: r[5], p: r[6] }; });
    var probs = Chaos.ifsProbs(maps, false);
    maps.forEach(function (m, i) { m.p = probs[i]; });
    var ifs = { maps: maps }, bd = Chaos.ifsBounds(ifs), size = canvas.width;
    var w = bd.maxx - bd.minx, h = bd.maxy - bd.miny;
    var view = { cx: (bd.minx + bd.maxx) / 2, cy: (bd.miny + bd.maxy) / 2, sc: Math.min(size / (w * 1.12), size / (h * 1.12)) };
    var s = Chaos.createIfsState(ifs, view, size, size, 1, 7);
    Chaos.simulate(s, count);
    var c = canvas.getContext('2d'), img = c.createImageData(size, size);
    Render.toImage(img, s.dens, s.hue, 1, { cmap: 'viridis', gamma: 1, bright: 1.2 });
    c.putImageData(img, 0, 0);
  }

  function ifsThumbs(host, ids) {
    ids.split(',').forEach(function (id) {
      var pr = IFS_PRESETS.filter(function (x) { return x.id === id; })[0];
      if (!pr) return;
      thumb(host, function (cv) { drawIfs(cv, pr, 600000); }, I18n.presetName(pr), I18n.t('diag.nMaps', { n: pr.maps.length }), pr.id, 'data-open-ifs');
    });
  }

  function build() {
    var nodes = document.querySelectorAll('[data-diagram],[data-ratios],[data-presets],[data-ifs]');
    Array.prototype.forEach.call(nodes, function (n) {
      n.innerHTML = '';                      // build() runs again after a language change
      if (n.dataset.diagram === 'rule') ruleDiagram(n);
      else if (n.dataset.diagram === 'emerge') emergeDiagram(n);
      else if (n.dataset.diagram === 'selfsim') selfSimDiagram(n);
      else if (n.dataset.diagram === 'affine') affineDiagram(n);
      else if (n.dataset.ifs) ifsThumbs(n, n.dataset.ifs);
      else if (n.dataset.ratios) ratioDiagram(n, n.dataset.ratios);
      else if (n.dataset.presets) presetThumbs(n, n.dataset.presets);
    });
  }

  return { build: build };
})();
