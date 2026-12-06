/*
 * main.js - user interface of the Polygon lab (and tab switching).
 */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var W = 800, H = 800, SC0 = W / 2 / 1.15;
  var canvas = $('#canvas'), ctx = canvas.getContext('2d');
  var DEFAULTS = { n: 3, r: 0.5, rotation: 0, midpoints: false, center: false, forbid: [] };

  var params = clone(DEFAULTS);
  var view = { cx: 0, cy: 0, sc: SC0 };
  var ui = { points: 5000000, color: 'density', cmap: 'viridis', gamma: 1, bright: 1.2 };
  var mode = 'fractal';
  var currentId = null;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function setStatus(t) { $('#status').textContent = t; }

  // ---------------------------------------------------------------- presets
  var USER_KEY = 'chaosgame.userPresets.v1';
  var userPresets = [];
  try { userPresets = JSON.parse(localStorage.getItem(USER_KEY)) || []; } catch (e) { userPresets = []; }

  function persistUser() {
    try { localStorage.setItem(USER_KEY, JSON.stringify(userPresets)); }
    catch (e) { setStatus('This browser blocks saving. Use Export to keep your presets.'); }
  }
  function allPresets() { return PRESETS.concat(userPresets.map(function (u) { u.group = 'My presets'; u.user = true; return u; })); }
  function findPreset(id) { return allPresets().filter(function (p) { return p.id === id; })[0]; }

  function fillPresetSelect() {
    var sel = $('#preset'), groups = {}, order = [];
    sel.innerHTML = '<option value="">- custom -</option>';
    allPresets().forEach(function (p) {
      if (!groups[p.group]) { groups[p.group] = document.createElement('optgroup'); groups[p.group].label = p.group; order.push(p.group); }
      var o = document.createElement('option'); o.value = p.id; o.textContent = p.name; groups[p.group].appendChild(o);
    });
    order.forEach(function (g) { sel.appendChild(groups[g]); });
    sel.value = currentId || '';
  }

  // Check and clean a parameter object (used for imports).
  function sanitize(p) {
    if (!p || typeof p !== 'object') return null;
    var n = Math.round(Number(p.n)), r = Number(p.r), rot = Number(p.rotation || 0);
    if (!(n >= 3 && n <= 12) || !(r >= 0.01 && r <= 0.99) || !isFinite(rot)) return null;
    var forbid = Array.isArray(p.forbid) ? p.forbid.map(Number).filter(function (k) { return Number.isInteger(k) && k >= 0 && k < n; }) : [];
    return { n: n, r: r, rotation: rot, midpoints: !!p.midpoints, center: !!p.center, forbid: forbid };
  }

  function applyPreset(pr) {
    params = Object.assign(clone(DEFAULTS), clone(pr.params));
    ui.color = pr.color || 'last';
    view = { cx: 0, cy: 0, sc: SC0 };
    currentId = pr.id;
    syncControls();
    fillPresetSelect();
    $('#presetDesc').textContent = pr.desc || '';
    update();
  }

  // ---------------------------------------------------------------- controls
  function buildRules() {
    var box = $('#rules'); box.innerHTML = '';
    for (var k = 0; k < params.n; k++) {
      var lab = document.createElement('label'), cb = document.createElement('input');
      cb.type = 'checkbox'; cb.dataset.k = k; cb.checked = params.forbid.indexOf(k) >= 0;
      cb.addEventListener('change', onRuleChange);
      lab.appendChild(cb);
      lab.appendChild(document.createTextNode(' ' + (k === 0 ? 'same' : '+' + k)));
      lab.title = k === 0 ? 'The previous vertex again' : 'The vertex ' + k + ' place(s) counter-clockwise after the previous one';
      box.appendChild(lab);
    }
  }

  function syncControls() {
    $('#n').value = $('#nNum').value = params.n;
    $('#r').value = params.r; $('#rNum').value = +params.r.toFixed(4);
    $('#rot').value = $('#rotNum').value = params.rotation;
    $('#mid').checked = params.midpoints; $('#cen').checked = params.center;
    $('#color').value = ui.color;
    buildRules();
  }

  function userChanged() {
    currentId = null; $('#preset').value = ''; $('#presetDesc').textContent = 'Custom settings.';
    update();
  }

  function onRuleChange() {
    params.forbid = [];
    Array.prototype.forEach.call($('#rules').querySelectorAll('input'), function (cb) { if (cb.checked) params.forbid.push(+cb.dataset.k); });
    userChanged();
  }

  function bindPair(slider, num, apply) {
    $(slider).addEventListener('input', function () { var v = parseFloat(this.value); $(num).value = v; apply(v); });
    $(num).addEventListener('input', function () { var v = parseFloat(this.value); if (isNaN(v)) return; $(slider).value = v; apply(v); });
  }

  bindPair('#n', '#nNum', function (v) {
    v = clamp(Math.round(v), 3, 12); params.n = v;
    params.forbid = params.forbid.filter(function (k) { return k < v; });
    buildRules(); userChanged();
  });
  bindPair('#r', '#rNum', function (v) { params.r = clamp(v, 0.01, 0.99); userChanged(); });
  bindPair('#rot', '#rotNum', function (v) { params.rotation = v; userChanged(); });
  $('#mid').addEventListener('change', function () { params.midpoints = this.checked; userChanged(); });
  $('#cen').addEventListener('change', function () { params.center = this.checked; userChanged(); });

  function setR(v) { params.r = v; $('#r').value = v; $('#rNum').value = +v.toFixed(4); userChanged(); }
  Array.prototype.forEach.call(document.querySelectorAll('[data-r]'), function (b) {
    b.addEventListener('click', function () { setR(parseFloat(b.dataset.r)); });
  });
  $('#btnTouch').addEventListener('click', function () { setR(+Chaos.touchRatio(params.n).toFixed(4)); });

  $('#preset').addEventListener('change', function () {
    var pr = findPreset(this.value);
    if (pr) applyPreset(pr);
  });

  $('#points').addEventListener('change', function () { ui.points = +this.value; if (mode === 'fractal') renderFractal(); });
  $('#color').addEventListener('change', function () { ui.color = this.value; if (mode === 'fractal') renderFractal(); else { rebuildLayer(); drawStep(); } });
  Render.names.forEach(function (n) { var o = document.createElement('option'); o.value = n; o.textContent = n; $('#cmap').appendChild(o); });
  $('#cmap').addEventListener('change', function () { ui.cmap = this.value; redraw(); });
  $('#gamma').addEventListener('input', function () { ui.gamma = +this.value; redraw(); });
  $('#bright').addEventListener('input', function () { ui.bright = +this.value; redraw(); });

  function updateFacts() {
    var a = Chaos.analyze(params), d;
    if (a.hasRules) d = 'Dimension: not shown (the rule changes how many copies appear).';
    else if (a.dimension >= 1.9995) d = 'Copies overlap or tile the area, so the shape is filled (D = 2).';
    else d = 'Similarity dimension ln m / ln(1/s) = <b>' + a.dimension.toFixed(3) + '</b> <span title="exact when the copies do not overlap">(if copies do not overlap)</span>';
    $('#facts').innerHTML = 'Targets m = <b>' + a.total + '</b> &middot; copy scale s = 1 &minus; r = <b>' + a.scale.toFixed(3) + '</b><br>' + d;
    $('#ruleWarn').hidden = !a.dead;
  }

  // ---------------------------------------------------------------- fractal rendering
  var colorIndex = function () { return ui.color === 'last' ? 1 : ui.color === 'two' ? 2 : 0; };
  var jobId = 0, worker = null, workerOK = true, localTimer = null;
  var buf = null, imgData = ctx.createImageData(W, H), renderTimer = null, currentJob = null;

  function workerSource() { return 'var Chaos=(' + chaosEngine.toString() + ')();\n(' + chaosWorkerMain.toString() + ')();'; }

  function ensureWorker() {
    if (worker || !workerOK) return;
    try {
      var url = URL.createObjectURL(new Blob([workerSource()], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = function (e) { onFrame(e.data); };
      worker.onerror = function () { workerOK = false; worker = null; if (currentJob) runLocal(currentJob); };
    } catch (e) { workerOK = false; worker = null; }
  }

  // Fallback when Web Workers are unavailable: same loop on the main thread.
  function runLocal(job) {
    clearTimeout(localTimer);
    var s = job.kind === 'ifs' ? Chaos.createIfsState(job.ifs, job.view, job.W, job.H, job.mode, job.seed, job.bounds)
                               : Chaos.createState(job.params, job.view, job.W, job.H, job.mode, job.seed), batch = 150000;
    (function loop() {
      if (job.id !== jobId) return;
      var n = Math.min(batch, job.total - s.done);
      Chaos.simulate(s, n); s.done += n;
      onFrame({ id: job.id, dens: s.dens, hue: s.hue, done: s.done, last: s.done >= job.total,
                words: s.zw ? s.zw.n : 0, limited: s.zw ? s.zw.limited : false });
      batch = Math.min(batch * 2, 2000000);
      if (s.done < job.total) localTimer = setTimeout(loop, 0);
    })();
  }

  function renderFractal() {
    clearTimeout(renderTimer);
    var job = { id: ++jobId, view: clone(view), W: W, H: H, mode: colorIndex(), total: ui.points, seed: 12345 };
    if (params.forbid.length) {
      job.params = clone(params);                       // restriction rules: plain game (no deep zoom)
    } else {                                            // no rules: the game is an IFS, so deep zoom is possible
      job.kind = 'ifs'; job.ifs = Chaos.polygonToIfs(params); job.bounds = Chaos.ifsBounds(job.ifs);
    }
    currentJob = job;
    ensureWorker();
    if (worker) worker.postMessage(job); else runLocal(job);
    setStatus('Computing...');
  }

  function scheduleRender() { clearTimeout(renderTimer); renderTimer = setTimeout(renderFractal, 30); }

  function onFrame(f) {
    if (f.id !== jobId || mode !== 'fractal') return;
    buf = { dens: f.dens, hue: f.hue, mode: currentJob.mode };
    redraw();
    var zoom = view.sc / SC0;
    setStatus((f.done / 1e6).toFixed(1) + ' M of ' + (ui.points / 1e6) + ' M points' + (f.last ? ' (done)' : '...') +
              ' · zoom ×' + (zoom < 10 ? zoom.toFixed(1) : zoom < 1e5 ? Math.round(zoom) : zoom.toExponential(1)) +
              (f.words > 1 ? ' · deep zoom: ' + f.words + ' parts' : '') +
              (f.limited ? ' · detail limited at this depth' : '') +
              (params.forbid.length && zoom > 30 ? ' · (deep zoom needs no restriction rules)' : '') +
              ' · wheel = zoom, drag = move');
  }

  function redraw() {
    if (mode === 'fractal') {
      if (!buf) return;
      Render.toImage(imgData, buf.dens, buf.hue, buf.mode, ui);
      ctx.putImageData(imgData, 0, 0);
    } else { rebuildLayer(); drawStep(); }
  }

  function update() {
    updateFacts();
    if (mode === 'fractal') scheduleRender(); else stepReset();
  }

  // ---------------------------------------------------------------- step-by-step mode
  var step = { stepper: null, pts: [], last: null, playing: false, acc: 0, t0: 0, tot: 1, layer: document.createElement('canvas') };
  step.layer.width = W; step.layer.height = H;
  var lctx = step.layer.getContext('2d');

  function toPx(x, y) { return [(x - view.cx) * view.sc + W / 2, H / 2 - (y - view.cy) * view.sc]; }
  function classColor(j) { return Render.css(ui.cmap, step.tot > 1 ? 0.12 + 0.88 * j / (step.tot - 1) : 0.5); }

  function stepReset() {
    stepStop();
    step.stepper = Chaos.stepper(params, Math.floor(Math.random() * 1e9), 0.25, 0.1);
    step.tot = step.stepper.targets.total;
    step.pts = []; step.last = null;
    lctx.clearRect(0, 0, W, H);
    drawStep();
  }

  function dotSize() { var c = step.pts.length / 3; return c < 400 ? 6 : c < 4000 ? 3 : 1.6; }
  function dot(x, y, j, size) {
    var p = toPx(x, y);
    lctx.fillStyle = ui.color === 'density' ? '#9ad1ff' : classColor(j);
    lctx.fillRect(p[0] - size / 2, p[1] - size / 2, size, size);
  }
  function rebuildLayer() {
    if (!step.stepper) return;
    lctx.clearRect(0, 0, W, H);
    var s = dotSize();
    for (var i = 0; i < step.pts.length; i += 3) dot(step.pts[i], step.pts[i + 1], step.pts[i + 2], s);
  }

  function stepOnce(count) {
    for (var i = 0; i < count; i++) {
      var r = step.stepper.next();
      step.pts.push(r.x, r.y, r.j); step.last = r;
      dot(r.x, r.y, r.j, dotSize());
    }
    drawStep();
  }

  function drawStep() {
    var t = step.stepper.targets, i, p, q;
    ctx.fillStyle = 'rgb(11,13,18)'; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(step.layer, 0, 0);
    var marks = $('#smarks').checked;       // explanatory marks can be switched off (pure picture)
    if (marks) {
    // polygon outline
    ctx.strokeStyle = '#3a4260'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (i = 0; i < t.n; i++) { p = toPx(t.xs[i], t.ys[i]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
    ctx.closePath(); ctx.stroke();
    // last jump
    var L = step.last;
    if (L) {
      p = toPx(L.fx, L.fy); q = toPx(t.xs[L.j], t.ys[L.j]);
      ctx.setLineDash([6, 6]); ctx.strokeStyle = classColor(L.j); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.setLineDash([]);
      var n2 = toPx(L.x, L.y);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(n2[0], n2[1]); ctx.stroke();
      ctx.strokeStyle = '#8d97ad'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(n2[0], n2[1], 7, 0, 6.283); ctx.stroke();
    }
    // targets
    ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = 0; i < t.total; i++) {
      p = toPx(t.xs[i], t.ys[i]);
      ctx.fillStyle = classColor(i); ctx.beginPath(); ctx.arc(p[0], p[1], i < t.n ? 12 : 7, 0, 6.283); ctx.fill();
      if (i < t.n) { ctx.fillStyle = '#0b0d12'; ctx.fillText(String(i), p[0], p[1] + 1); }
    }
    }
    var count = step.pts.length / 3;
    setStatus(L ? 'Jump ' + count + ': picked target ' + L.j + ' and moved ' + Math.round(params.r * 1000) / 10 + '% of the way towards it.'
                : 'Press Step or Play. The start point is arbitrary; the first jumps just bring it into the pattern.');
  }

  function stepStop() { step.playing = false; $('#stepPlay').innerHTML = '&#9654; Play'; }
  function tick(now) {
    if (!step.playing) return;
    step.acc += (now - step.t0) / 1000 * (+$('#stepSpeed').value); step.t0 = now;
    var n = Math.floor(step.acc);
    if (n > 0) { step.acc -= n; stepOnce(Math.min(n, 5000)); }
    if (step.pts.length / 3 > 300000) { stepStop(); return; }
    requestAnimationFrame(tick);
  }
  $('#stepPlay').addEventListener('click', function () {
    if (step.playing) { stepStop(); return; }
    step.playing = true; step.acc = 0; step.t0 = performance.now(); this.innerHTML = '&#10074;&#10074; Pause';
    requestAnimationFrame(tick);
  });
  $('#stepOne').addEventListener('click', function () { stepStop(); stepOnce(1); });
  $('#stepTen').addEventListener('click', function () { stepStop(); stepOnce(10); });
  $('#stepReset').addEventListener('click', stepReset);
  $('#smarks').addEventListener('change', function () { if (step.stepper) drawStep(); });

  function setMode(m) {
    mode = m;
    $('#modeFractal').classList.toggle('active', m === 'fractal');
    $('#modeStep').classList.toggle('active', m === 'step');
    $('#stepTools').hidden = m !== 'step';
    if (m === 'step') {
      jobId++; if (worker) worker.postMessage({ cmd: 'stop' });
      if (!step.stepper) stepReset(); else { rebuildLayer(); drawStep(); }
    } else { stepStop(); if (buf) redraw(); renderFractal(); }
  }
  $('#modeFractal').addEventListener('click', function () { setMode('fractal'); });
  $('#modeStep').addEventListener('click', function () { setMode('step'); });

  // ---------------------------------------------------------------- zoom, pan, export
  function evPos(e) {
    var rc = canvas.getBoundingClientRect();
    return { x: (e.clientX - rc.left) * W / rc.width, y: (e.clientY - rc.top) * H / rc.height };
  }
  function viewChanged() { if (mode === 'fractal') scheduleRender(); else { rebuildLayer(); drawStep(); } }

  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    var p = evPos(e), f = Math.pow(1.0015, -e.deltaY);
    var wx = (p.x - W / 2) / view.sc + view.cx, wy = (H / 2 - p.y) / view.sc + view.cy;
    view.sc = clamp(view.sc * f, SC0 * 0.5, SC0 * 1e12);
    view.cx = wx - (p.x - W / 2) / view.sc; view.cy = wy - (H / 2 - p.y) / view.sc;
    viewChanged();
  }, { passive: false });

  var drag = null;
  canvas.addEventListener('pointerdown', function (e) { drag = evPos(e); canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging'); });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var p = evPos(e);
    view.cx -= (p.x - drag.x) / view.sc; view.cy += (p.y - drag.y) / view.sc; drag = p;
    viewChanged();
  });
  function endDrag() { drag = null; canvas.classList.remove('dragging'); }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  $('#btnReset').addEventListener('click', function () { view = { cx: 0, cy: 0, sc: SC0 }; viewChanged(); });

  function download(href, name) { var a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  $('#btnPng').addEventListener('click', function () { download(canvas.toDataURL('image/png'), 'chaos-game.png'); });

  // ---------------------------------------------------------------- my presets: save / delete / export / import
  $('#btnSave').addEventListener('click', function () {
    var name = prompt('Name for your preset:', '');
    if (!name || !name.trim()) return;
    var pr = { id: 'user-' + Date.now(), name: name.trim(), desc: 'My own preset.', color: ui.color, params: clone(params) };
    userPresets.push(pr); persistUser(); currentId = pr.id; fillPresetSelect();
    $('#presetDesc').textContent = pr.desc;
  });
  $('#btnDelete').addEventListener('click', function () {
    var pr = findPreset(currentId);
    if (!pr || !pr.user) { alert('Only your own presets can be deleted.'); return; }
    if (!confirm('Delete preset "' + pr.name + '"?')) return;
    userPresets = userPresets.filter(function (u) { return u.id !== pr.id; });
    persistUser(); currentId = null; fillPresetSelect(); $('#presetDesc').textContent = 'Custom settings.';
  });
  $('#btnExport').addEventListener('click', function () {
    if (!userPresets.length) { alert('You have no saved presets yet. Use "Save as..." first.'); return; }
    var blob = new Blob([JSON.stringify({ app: 'chaos-game-lab', presets: userPresets }, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob); download(url, 'my-chaos-presets.json'); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  });
  $('#btnImport').addEventListener('click', function () { $('#fileImport').click(); });
  $('#fileImport').addEventListener('change', function () {
    var file = this.files[0]; this.value = '';
    if (!file) return;
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var data = JSON.parse(rd.result), list = Array.isArray(data) ? data : data.presets, added = 0;
        (list || []).forEach(function (u, i) {
          var p = sanitize(u && u.params);
          if (!p || typeof u.name !== 'string') return;
          userPresets.push({ id: 'user-' + Date.now() + '-' + i, name: u.name.slice(0, 60), desc: String(u.desc || 'Imported preset.').slice(0, 200),
                             color: ['density', 'last', 'two'].indexOf(u.color) >= 0 ? u.color : 'last', params: p });
          added++;
        });
        persistUser(); fillPresetSelect(); setStatus('Imported ' + added + ' preset(s).');
      } catch (e) { alert('This file is not a valid preset file.'); }
    };
    rd.readAsText(file);
  });

  // Write the current polygon game as a table of affine maps and open it in the IFS lab.
  $('#btnToIfs').addEventListener('click', function () {
    if (params.forbid.length) { alert('An IFS cannot express restriction rules (they depend on the previous choice). Untick the rules first.'); return; }
    var t = Chaos.buildTargets(params), maps = [];
    for (var i = 0; i < t.total; i++) maps.push([1 - params.r, 0, 0, 1 - params.r, params.r * t.xs[i], params.r * t.ys[i], 1 / t.total]);
    window.IfsLab.load(maps, 'From the polygon game: every map shrinks by 1 - r = ' + (1 - params.r).toFixed(3) + ' towards one target.', ui.color === 'density' ? 'last' : ui.color);
    switchTab('ifs');
  });

  // ---------------------------------------------------------------- tabs
  function switchTab(name) {
    ['tutorial', 'polygon', 'ifs'].forEach(function (t) { $('#view-' + t).hidden = t !== name; });
    Array.prototype.forEach.call(document.querySelectorAll('nav button'), function (b) { b.classList.toggle('active', b.dataset.tab === name); });
    window.scrollTo(0, 0);
  }
  Array.prototype.forEach.call(document.querySelectorAll('nav button'), function (b) {
    b.addEventListener('click', function () { if (!b.disabled) switchTab(b.dataset.tab); });
  });
  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]'), g = e.target.closest('[data-tab-go]');
    if (o) { var pr = findPreset(o.dataset.open); if (pr) { switchTab('polygon'); setMode('fractal'); applyPreset(pr); } }
    if (g) switchTab(g.dataset.tabGo);
  });

  window.App = { switchTab: switchTab };

  // ---------------------------------------------------------------- start
  Diagrams.build();
  applyPreset(findPreset('sierpinski'));
})();
