/*
 * ifslab.js - user interface of the IFS lab: a table of affine maps, presets,
 * contraction warnings and an overlay that shows how each map transforms the picture.
 */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var tr = I18n.t;
  var KEYS = ['a', 'b', 'c', 'd', 'e', 'f', 'p'];
  var ifs = { maps: [], auto: false };
  var color = 'last', currentId = null, bounds = null;

  var viewer = new Viewer($('#icanvas'), $('#istatus'));
  // A map that is switched off (m.on === false) stays in the table but is left out of the computation, the picture and the grips.
  // The maps that are on keep their own colour class (ci), so switching one off does not recolour the others.
  function isOn(m) { return m.on !== false; }
  function activeIdx() { var a = []; ifs.maps.forEach(function (m, i) { if (isOn(m)) a.push(i); }); return a; }
  function allProbs() {                                     // probabilities of the table rows (0 for a map that is off)
    var act = activeIdx(), out = ifs.maps.map(function () { return 0; });
    if (act.length) { var p = Chaos.ifsProbs(act.map(function (i) { return ifs.maps[i]; }), ifs.auto); act.forEach(function (i, k) { out[i] = p[k]; }); }
    return out;
  }
  viewer.getJob = function () {
    var act = activeIdx(), probs = allProbs();
    if (!act.length)                                         // everything is off: a single dot at the origin
      return { kind: 'ifs', ifs: { classes: 1, maps: [{ a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, p: 1, ci: 0 }] } };
    return { kind: 'ifs', ifs: { classes: ifs.maps.length, maps: act.map(function (i) {
      var m = ifs.maps[i]; return { a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f, p: probs[i], ci: i };
    }) } };
  };
  viewer.onDraw = drawOverlay;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function setStatus(t) { $('#istatus').textContent = t; }
  function fromArrays(list) { return list.map(function (r) { var m = {}; KEYS.forEach(function (k, i) { m[k] = r[i]; }); if (r[7] === 0) m.on = false; return m; }); }
  function toArrays(maps) { return maps.map(function (m) { var r = KEYS.map(function (k) { return m[k]; }); if (m.on === false) r.push(0); return r; }); }
  function mapColor(i) { var k = ifs.maps.length; return Render.css(viewer.display.cmap, k > 1 ? 0.12 + 0.88 * i / (k - 1) : 0.5); }
  function round(v) { return +Number(v).toFixed(4); }

  // ---------------------------------------------------------------- presets (built-in + mine)
  var USER_KEY = 'chaosgame.userIfs.v1', userPresets = [];
  try { userPresets = JSON.parse(localStorage.getItem(USER_KEY)) || []; } catch (e) { userPresets = []; }
  function persist() { try { localStorage.setItem(USER_KEY, JSON.stringify(userPresets)); } catch (e) { setStatus(tr('preset.saveFail')); } }
  function all() { return IFS_PRESETS.concat(userPresets.map(function (u) { u.group = 'My presets'; u.user = true; return u; })); }
  function find(id) { return all().filter(function (p) { return p.id === id; })[0]; }

  function fillSelect() {
    var sel = $('#ipreset'), groups = {}, order = [];
    sel.innerHTML = '<option value="">' + tr('preset.custom') + '</option>';
    all().forEach(function (p) {
      if (!groups[p.group]) { groups[p.group] = document.createElement('optgroup'); groups[p.group].label = I18n.groupName(p.group); order.push(p.group); }
      var o = document.createElement('option'); o.value = p.id; o.textContent = I18n.presetName(p); groups[p.group].appendChild(o);
    });
    order.forEach(function (g) { sel.appendChild(groups[g]); });
    sel.value = currentId || '';
  }

  // The text under the preset menu: the preset's description, the text of a loaded game (a function, so it can be translated), or "Custom settings.".
  var loadedDesc = null;
  function showDesc() {
    var pr = currentId && find(currentId);
    $('#ipresetDesc').textContent = pr ? I18n.presetDesc(pr) : (loadedDesc ? loadedDesc() : tr('preset.customDesc'));
  }

  function apply(pr) {
    ifs = { maps: fromArrays(clone(pr.maps)), auto: !!pr.auto };
    color = pr.color || 'last'; currentId = pr.id;
    $('#icolor').value = color; $('#iauto').checked = ifs.auto;
    loadedDesc = typeof pr.desc === 'function' ? pr.desc : null;
    fillSelect(); showDesc();
    buildTable(); changed();
  }

  // ---------------------------------------------------------------- maps table
  function buildTable() {
    var body = $('#mapBody'); body.innerHTML = '';
    ifs.maps.forEach(function (m, i) {
      var row = document.createElement('tr'), on = isOn(m), html = '<td class="idx"><span class="sw" style="background:' + mapColor(i) + '"></span>' + (i + 1) + '</td>';
      KEYS.forEach(function (k) { html += '<td><input type="number" step="0.01" data-i="' + i + '" data-k="' + k + '" value="' + round(m[k]) + '"></td>'; });
      html += '<td class="act"><button class="small tog" data-tog="' + i + '" title="' + tr(on ? 'ifs.switchOff' : 'ifs.switchOn') + '">' + (on ? '&#9679;' : '&#9675;') + '</button>' +
              '<button class="small" data-del="' + i + '" title="' + tr('ifs.removeMap') + '">&times;</button></td>';
      row.innerHTML = html; row.className = on ? '' : 'off'; body.appendChild(row);
    });
    updatePCells();
  }

  function updatePCells() {
    var probs = allProbs();
    Array.prototype.forEach.call($('#mapBody').querySelectorAll('input[data-k="p"]'), function (inp, i) {
      inp.disabled = ifs.auto;
      if (ifs.auto) inp.value = round(probs[i]);
    });
  }

  function refreshSwatches() {
    Array.prototype.forEach.call($('#mapBody').querySelectorAll('.sw'), function (s, i) { s.style.background = mapColor(i); });
  }

  $('#mapBody').addEventListener('input', function (e) {
    var t = e.target; if (t.tagName !== 'INPUT') return;
    var v = parseFloat(t.value);
    ifs.maps[+t.dataset.i][t.dataset.k] = isNaN(v) ? 0 : v;
    if (ifs.auto) updatePCells();
    userChanged();
  });
  $('#mapBody').addEventListener('click', function (e) {
    var g = e.target.closest('[data-tog]');
    if (g) {                                                // switch a map off or on: the row stays, only the picture changes
      var m = ifs.maps[+g.dataset.tog];
      if (isOn(m)) m.on = false; else delete m.on;
      buildTable(); changed(true);
      return;
    }
    var b = e.target.closest('[data-del]'); if (!b) return;
    if (ifs.maps.length <= 1) { alert(tr('ifs.alertMin')); return; }
    ifs.maps.splice(+b.dataset.del, 1); buildTable(); userChanged();
  });
  $('#addMap').addEventListener('click', function () {
    if (ifs.maps.length >= 12) { alert(tr('ifs.alertMax')); return; }
    ifs.maps.push({ a: 0.5, b: 0, c: 0, d: 0.5, e: 0, f: 0, p: 0.1 }); buildTable(); userChanged();
  });
  $('#iauto').addEventListener('change', function () { ifs.auto = this.checked; updatePCells(); userChanged(); });

  function userChanged() {
    currentId = null; loadedDesc = null; $('#ipreset').value = ''; showDesc();
    changed();
  }

  // ---------------------------------------------------------------- facts, warnings, rendering
  function sigma(m) {   // largest stretching factor of the linear part
    var S = m.a * m.a + m.b * m.b + m.c * m.c + m.d * m.d, D = m.a * m.d - m.b * m.c;
    return Math.sqrt((S + Math.sqrt(Math.max(0, S * S - 4 * D * D))) / 2);
  }

  function updateFacts() {
    var warn = [], sum = 0;
    var off = 0;
    ifs.maps.forEach(function (m, i) {
      if (!isOn(m)) { off++; return; }
      sum += Math.max(0, m.p);
      var s = sigma(m);
      if (s >= 1) warn.push(tr('ifs.warn', { i: i + 1, s: I18n.num(s, 2) }));
    });
    if (off === ifs.maps.length) warn.push(tr('ifs.noneOn'));
    $('#iWarn').innerHTML = warn.join('<br>'); $('#iWarn').hidden = !warn.length;
    var txt = tr('ifs.facts', { n: ifs.maps.length }) + (off ? tr('ifs.someOff', { k: off }) : '');
    if (!ifs.auto) txt += tr('ifs.sum', { s: I18n.num(sum, 3) }) + (Math.abs(sum - 1) > 0.001 ? tr('ifs.rescaled') : '');
    $('#ifacts').innerHTML = txt;
  }

  // keepView: after dragging a box the picture stays where the user has put it (only "Reset view" refits).
  function changed(keepView) {
    updateFacts(); refreshSwatches();
    viewer.colorMode = color === 'last' ? 1 : color === 'two' ? 2 : 0;
    bounds = Chaos.ifsBounds(viewer.getJob().ifs);
    viewer.bounds = bounds;                  // lets the worker use deep zoom
    viewer.fit(bounds, keepView);
    if (mode === 'step') stepReset(); else viewer.render();
  }

  function drawOverlay(ctx, v) {
    if (!$('#ishow').checked || !bounds) return;
    var corners = [[bounds.minx, bounds.miny], [bounds.maxx, bounds.miny], [bounds.maxx, bounds.maxy], [bounds.minx, bounds.maxy]];
    function path(pts) { ctx.beginPath(); pts.forEach(function (q, i) { var p = v.toPx(q[0], q[1]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
    ctx.save();
    ctx.setLineDash([8, 6]); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5; path(corners); ctx.stroke(); ctx.setLineDash([]);
    ifs.maps.forEach(function (m, i) {
      var q = corners.map(function (c) { return [m.a * c[0] + m.b * c[1] + m.e, m.c * c[0] + m.d * c[1] + m.f]; });
      if (!isOn(m)) {                                       // switched off: only a faint dashed outline and the number
        path(q); ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(160,168,190,.55)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
      } else {
        path(q); ctx.globalAlpha = 0.16; ctx.fillStyle = mapColor(i); ctx.fill();
        ctx.globalAlpha = 1; ctx.strokeStyle = mapColor(i); ctx.lineWidth = 2.5; ctx.stroke();
      }
      var cx = 0, cy = 0; q.forEach(function (c) { cx += c[0] / 4; cy += c[1] / 4; });
      var p = v.toPx(cx, cy);
      ctx.fillStyle = isOn(m) ? '#fff' : 'rgba(160,168,190,.7)'; ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), p[0], p[1]);
    });
    if (handlesActive()) {                                   // grips for dragging (see "dragging the boxes")
      ifs.maps.forEach(function (m, i) {
        if (!isOn(m)) return;
        var P = mapCorners(m, bounds).map(function (c) { return v.toPx(c[0], c[1]); });   // A', B', C', D'
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ff6b6b'; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); ctx.lineTo(P[1][0], P[1][1]); ctx.stroke();
        ctx.strokeStyle = '#5ec962'; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); ctx.lineTo(P[3][0], P[3][1]); ctx.stroke();
        function disc(q, fill, stroke, r) {
          ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.283); ctx.fillStyle = fill; ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke();
        }
        disc(P[1], '#ff6b6b', '#fff', 7);                    // x direction
        disc(P[3], '#5ec962', '#fff', 7);                    // y direction
        disc(P[2], '#0b0d12', '#fff', 7);                    // rotate and scale
        disc(P[0], mapColor(i), '#fff', 6);                  // origin corner: move
      });
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- dragging the boxes
  // An affine map is fixed by where it sends three corners of the reference box (the dashed box):
  // A' = image of its lower-left corner, B' = image of the lower-right corner (x direction) and
  // D' = image of the upper-left corner (y direction). So three grips edit all six numbers:
  //   red corner (B')   changes where the x direction goes       green corner (D')  the y direction
  //   white corner (C') rotates and scales the whole box about A' (the shape is kept)
  //   dot at A' or inside the box: moves the box
  // While dragging, the reference box and the view are frozen so that nothing jumps under the mouse.
  var HANDLE_R = 12, drag = null;                           // grip radius in canvas pixels

  function handlesActive() { return mode === 'fractal' && $('#ishow').checked && !!bounds; }

  function mapCorners(m, ref) {                             // images of the corners A, B, C, D of ref
    var xs = [ref.minx, ref.maxx, ref.maxx, ref.minx], ys = [ref.miny, ref.miny, ref.maxy, ref.maxy];
    return xs.map(function (x, i) { return [m.a * x + m.b * ys[i] + m.e, m.c * x + m.d * ys[i] + m.f]; });
  }
  function setFromCorners(m, ref, A, B, D) {                // inverse: the map sending A, B, D of ref to A', B', D'
    var w = ref.maxx - ref.minx, h = ref.maxy - ref.miny;
    m.a = (B[0] - A[0]) / w; m.c = (B[1] - A[1]) / w;
    m.b = (D[0] - A[0]) / h; m.d = (D[1] - A[1]) / h;
    m.e = A[0] - (m.a * ref.minx + m.b * ref.miny);
    m.f = A[1] - (m.c * ref.minx + m.d * ref.miny);
  }
  function pxCorners(i, ref) { return mapCorners(ifs.maps[i], ref).map(function (c) { return viewer.toPx(c[0], c[1]); }); }
  function inQuad(p, Q) {                                   // point inside a convex quadrilateral (either orientation)
    var side = 0;
    for (var k = 0; k < 4; k++) {
      var a = Q[k], b = Q[(k + 1) % 4], cr = (b[0] - a[0]) * (p.y - a[1]) - (b[1] - a[1]) * (p.x - a[0]);
      if (cr === 0) continue;
      var s = cr > 0 ? 1 : -1;
      if (side === 0) side = s; else if (s !== side) return false;
    }
    return side !== 0;
  }
  function hit(p) {
    if (!handlesActive()) return null;
    var grips = [[2, 'rot'], [1, 'x'], [3, 'y'], [0, 'move']], i, k, Q;
    for (i = ifs.maps.length - 1; i >= 0; i--) {
      if (!isOn(ifs.maps[i])) continue;
      Q = pxCorners(i, bounds);
      for (k = 0; k < 4; k++) {
        var q = Q[grips[k][0]];
        if ((p.x - q[0]) * (p.x - q[0]) + (p.y - q[1]) * (p.y - q[1]) <= HANDLE_R * HANDLE_R) return { i: i, kind: grips[k][1] };
      }
    }
    for (i = ifs.maps.length - 1; i >= 0; i--) if (isOn(ifs.maps[i]) && inQuad(p, pxCorners(i, bounds))) return { i: i, kind: 'move' };
    return null;
  }
  function refreshRow(i) {                                  // write the map's numbers back into the table
    var tr = $('#mapBody').children[i];
    if (!tr) return;
    ['a', 'b', 'c', 'd', 'e', 'f'].forEach(function (k) { tr.querySelector('input[data-k="' + k + '"]').value = round(ifs.maps[i][k]); });
  }

  viewer.interact = {
    hover: function (p) {
      var h = hit(p);
      return !h ? '' : h.kind === 'move' ? 'move' : h.kind === 'rot' ? 'crosshair' : 'pointer';
    },
    down: function (p) {
      var h = hit(p);
      if (!h) return false;
      drag = { i: h.i, kind: h.kind, ref: clone(bounds), m0: clone(ifs.maps[h.i]), w0: viewer.toWorld(p.x, p.y) };
      viewer.bounds = null;                                 // no deep-zoom plan while the maps change under it
      currentId = null; loadedDesc = null; $('#ipreset').value = ''; showDesc();
      return true;
    },
    move: function (p) {
      if (!drag) return;
      var w = viewer.toWorld(p.x, p.y), C0 = mapCorners(drag.m0, drag.ref), A = C0[0], B = C0[1], D = C0[3];
      if (drag.kind === 'move') {
        var dx = w[0] - drag.w0[0], dy = w[1] - drag.w0[1];
        A = [A[0] + dx, A[1] + dy]; B = [B[0] + dx, B[1] + dy]; D = [D[0] + dx, D[1] + dy];
      } else if (drag.kind === 'x') { B = w; }
      else if (drag.kind === 'y') { D = w; }
      else {                                                // rotate and scale about A' (a similarity, so the shape is kept)
        var vx = C0[2][0] - A[0], vy = C0[2][1] - A[1], n2 = vx * vx + vy * vy;
        if (n2 > 0) {
          var ux = w[0] - A[0], uy = w[1] - A[1], zr = (ux * vx + uy * vy) / n2, zi = (uy * vx - ux * vy) / n2;
          var turn = function (Q) { var qx = Q[0] - A[0], qy = Q[1] - A[1]; return [A[0] + zr * qx - zi * qy, A[1] + zi * qx + zr * qy]; };
          B = turn(B); D = turn(D);
        }
      }
      setFromCorners(ifs.maps[drag.i], drag.ref, A, B, D);
      refreshRow(drag.i);
      if (ifs.auto) updatePCells();
      updateFacts();
      viewer.redraw();                                      // instant feedback: old picture, new boxes
      viewer.schedule();                                    // then the new picture
    },
    up: function () {
      if (!drag) return;
      drag = null;
      changed(true);                                        // recompute bounds, keep the user's view
    }
  };

  function updateHint() { $('#ihint').hidden = !handlesActive(); }

  // ---------------------------------------------------------------- controls
  $('#ipreset').addEventListener('change', function () { var pr = find(this.value); if (pr) apply(pr); });
  $('#ipoints').addEventListener('change', function () { viewer.points = +this.value; viewer.render(); });
  $('#icolor').addEventListener('change', function () { color = this.value; changed(); });
  Render.names.forEach(function (n) { var o = document.createElement('option'); o.value = n; o.textContent = n; $('#icmap').appendChild(o); });
  $('#icmap').addEventListener('change', function () { viewer.display.cmap = this.value; refreshSwatches(); repaint(); });
  $('#igamma').addEventListener('input', function () { viewer.display.gamma = +this.value; repaint(); });
  $('#ibright').addEventListener('input', function () { viewer.display.bright = +this.value; repaint(); });
  $('#ishow').addEventListener('change', function () { updateHint(); repaint(); });
  $('#imarks').addEventListener('change', function () { repaint(); });
  $('#iReset').addEventListener('click', function () { viewer.resetView(); });
  $('#iPng').addEventListener('click', function () { viewer.png('ifs.png'); });

  // ---------------------------------------------------------------- step-by-step mode
  // Shows the walk from the chosen start point jump by jump: which map was picked and
  // where the point went. (The fractal view skips the first iterations, so this is the
  // only place where the start of the walk is visible.)
  var mode = 'fractal';
  var step = { st: null, pts: [], last: null, log: [], playing: false, acc: 0, t0: 0, layer: document.createElement('canvas') };
  step.layer.width = viewer.W; step.layer.height = viewer.H;
  var lctx = step.layer.getContext('2d');

  function repaint() { if (mode === 'step') { rebuildLayer(); drawStep(); } else viewer.redraw(); }
  function startPoint() { return { x: parseFloat($('#istartX').value) || 0, y: parseFloat($('#istartY').value) || 0 }; }
  function dotColor(j) { return color === 'density' ? '#9ad1ff' : mapColor(j); }
  function dotSize() { var c = step.pts.length / 3; return c < 400 ? 6 : c < 4000 ? 3 : 1.6; }
  function dot(x, y, j, size) {
    var p = viewer.toPx(x, y);
    lctx.fillStyle = dotColor(j); lctx.fillRect(p[0] - size / 2, p[1] - size / 2, size, size);
  }
  function rebuildLayer() {
    lctx.clearRect(0, 0, viewer.W, viewer.H);
    var s = dotSize();
    for (var i = 0; i < step.pts.length; i += 3) dot(step.pts[i], step.pts[i + 1], step.pts[i + 2], s);
  }

  function stepReset() {
    stepStop();
    var sp = startPoint(), job = viewer.getJob().ifs;
    step.st = Chaos.ifsStepper(job, Math.floor(Math.random() * 1e9), sp.x, sp.y);
    step.idx = job.maps.map(function (m) { return m.ci; });                // stepper index -> table row
    step.probs = ifs.maps.map(function () { return 0; });
    job.maps.forEach(function (m) { step.probs[m.ci] = m.p; });
    // Make the view large enough for the start point and where the first jump can land.
    var b = { minx: bounds.minx, maxx: bounds.maxx, miny: bounds.miny, maxy: bounds.maxy };
    function include(x, y) { b.minx = Math.min(b.minx, x); b.maxx = Math.max(b.maxx, x); b.miny = Math.min(b.miny, y); b.maxy = Math.max(b.maxy, y); }
    include(sp.x, sp.y);
    job.maps.forEach(function (m) { include(m.a * sp.x + m.b * sp.y + m.e, m.c * sp.x + m.d * sp.y + m.f); });
    viewer.fit(b);
    step.x0 = sp.x; step.y0 = sp.y; step.pts = []; step.last = null; step.log = [];
    lctx.clearRect(0, 0, viewer.W, viewer.H);
    drawStep();
  }

  function fmt(v) { return (v < 0 ? '' : ' ') + v.toFixed(3); }
  function stepOnce(count) {
    for (var i = 0; i < count; i++) {
      var r = step.st.next();
      r.j = step.idx[r.j];
      step.pts.push(r.x, r.y, r.j); step.last = r;
      dot(r.x, r.y, r.j, dotSize());
      step.log.push({ n: step.pts.length / 3, j: r.j, fx: r.fx, fy: r.fy, x: r.x, y: r.y });
      if (step.log.length > 8) step.log.shift();
    }
    drawStep();
  }

  function drawStep() {
    if (!step.st) return;
    var ctx = viewer.ctx, W = viewer.W, H = viewer.H, o = viewer.toPx(0, 0), p, q, i;
    ctx.fillStyle = 'rgb(11,13,18)'; ctx.fillRect(0, 0, W, H);
    var marks = $('#imarks').checked;                                     // explanatory marks can be switched off
    if (marks) {
      ctx.strokeStyle = '#1e2433'; ctx.lineWidth = 1;                     // coordinate axes
      ctx.beginPath(); ctx.moveTo(0, o[1]); ctx.lineTo(W, o[1]); ctx.moveTo(o[0], 0); ctx.lineTo(o[0], H); ctx.stroke();
    }
    ctx.drawImage(step.layer, 0, 0);
    drawOverlay(ctx, viewer);
    var L = step.last;
    if (L && marks) {                                                     // the latest jump
      p = viewer.toPx(L.fx, L.fy); q = viewer.toPx(L.x, L.y);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
      ctx.strokeStyle = mapColor(L.j); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q[0], q[1], 8, 0, 6.283); ctx.stroke();
    }
    if (marks) {
    ctx.font = '12px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    for (i = 0; i < Math.min(12, step.pts.length / 3); i++) {              // number the first points
      q = viewer.toPx(step.pts[i * 3], step.pts[i * 3 + 1]);
      ctx.fillStyle = '#fff'; ctx.fillText('P' + (i + 1), q[0] + 8, q[1] - 8);
    }
    p = viewer.toPx(step.x0, step.y0);                                    // the start point
    ctx.strokeStyle = '#ffb454'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p[0], p[1], 7, 0, 6.283); ctx.stroke();
    ctx.fillStyle = '#ffb454'; ctx.fillText(tr('ifs.p0'), p[0] + 10, p[1] - 8);
    }

    var n = step.pts.length / 3;
    setStatus(L ? tr('ifs.stepJump', { n: n, j: L.j + 1, p: I18n.num(step.probs[L.j], 3), x: I18n.num(L.x, 3), y: I18n.num(L.y, 3) }) : tr('ifs.stepHint'));
    $('#ilog').textContent = step.log.length ? step.log.map(function (r) {
      return r.n + ': ' + tr('ifs.logMap') + ' ' + (r.j + 1) + '  (' + fmt(r.fx) + ',' + fmt(r.fy) + ')  ->  (' + fmt(r.x) + ',' + fmt(r.y) + ')';
    }).join('\n') : tr('ifs.logHead');
  }

  function stepStop() { step.playing = false; $('#istepPlay').innerHTML = tr('btn.play'); }
  function tick(now) {
    if (!step.playing) return;
    step.acc += (now - step.t0) / 1000 * (+$('#istepSpeed').value); step.t0 = now;
    var n = Math.floor(step.acc);
    if (n > 0) { step.acc -= n; stepOnce(Math.min(n, 5000)); }
    if (step.pts.length / 3 > 300000) { stepStop(); return; }
    requestAnimationFrame(tick);
  }
  $('#istepPlay').addEventListener('click', function () {
    if (step.playing) { stepStop(); return; }
    step.playing = true; step.acc = 0; step.t0 = performance.now(); this.innerHTML = tr('btn.pause');
    requestAnimationFrame(tick);
  });
  $('#istepOne').addEventListener('click', function () { stepStop(); stepOnce(1); });
  $('#istepTen').addEventListener('click', function () { stepStop(); stepOnce(10); });
  $('#istepReset').addEventListener('click', stepReset);
  $('#istartX').addEventListener('change', stepReset);
  $('#istartY').addEventListener('change', stepReset);

  function setMode(m) {
    mode = m;
    $('#imodeFractal').classList.toggle('active', m === 'fractal');
    $('#imodeStep').classList.toggle('active', m === 'step');
    $('#istepTools').hidden = m !== 'step'; $('#ilog').hidden = m !== 'step';
    updateHint();
    if (m === 'step') {
      viewer.stop(); viewer.onViewChange = function () { rebuildLayer(); drawStep(); };
      stepReset();
    } else {
      stepStop(); viewer.onViewChange = null; viewer.render();
    }
  }
  $('#imodeFractal').addEventListener('click', function () { setMode('fractal'); });
  $('#imodeStep').addEventListener('click', function () { setMode('step'); });

  // ---------------------------------------------------------------- my presets
  function sanitizeMaps(list) {
    if (!Array.isArray(list) || list.length < 1 || list.length > 12) return null;
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (!Array.isArray(r) || r.length < 6) return null;
      var row = r.slice(0, 7).map(Number);
      if (row.length < 7) row.push(1 / list.length);
      if (!row.every(isFinite)) return null;
      if (r[7] === 0) row.push(0);                          // switched off
      out.push(row);
    }
    return out;
  }
  function download(href, name) { var a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

  $('#iSave').addEventListener('click', function () {
    var name = prompt(tr('preset.askName'), '');
    if (!name || !name.trim()) return;
    var pr = { id: 'uifs-' + Date.now(), name: name.trim(), desc: '', color: color, auto: ifs.auto, maps: toArrays(clone(ifs.maps)) };
    userPresets.push(pr); persist(); currentId = pr.id; fillSelect(); showDesc();
  });
  $('#iDelete').addEventListener('click', function () {
    var pr = find(currentId);
    if (!pr || !pr.user) { alert(tr('preset.onlyOwn')); return; }
    if (!confirm(tr('preset.confirmDelete', { name: pr.name }))) return;
    userPresets = userPresets.filter(function (u) { return u.id !== pr.id; });
    persist(); currentId = null; fillSelect(); showDesc();
  });
  $('#iExport').addEventListener('click', function () {
    if (!userPresets.length) { alert(tr('preset.none')); return; }
    var blob = new Blob([JSON.stringify({ app: 'chaos-game-lab-ifs', presets: userPresets }, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob); download(url, 'my-ifs-presets.json'); setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  });
  $('#iImport').addEventListener('click', function () { $('#iFile').click(); });
  $('#iFile').addEventListener('change', function () {
    var file = this.files[0]; this.value = '';
    if (!file) return;
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var data = JSON.parse(rd.result), list = Array.isArray(data) ? data : data.presets, added = 0;
        (list || []).forEach(function (u, i) {
          var maps = sanitizeMaps(u && u.maps);
          if (!maps || typeof u.name !== 'string') return;
          userPresets.push({ id: 'uifs-' + Date.now() + '-' + i, name: u.name.slice(0, 60), desc: String(u.desc || '').slice(0, 200),
                             color: ['density', 'last', 'two'].indexOf(u.color) >= 0 ? u.color : 'last', auto: !!u.auto, maps: maps });
          added++;
        });
        persist(); fillSelect(); setStatus(tr('preset.imported', { n: added }));
      } catch (e) { alert(tr('preset.badFileIfs')); }
    };
    rd.readAsText(file);
  });

  // ---------------------------------------------------------------- entry points used by other tabs
  // Load a list of [a,b,c,d,e,f,p] maps (used by "View as IFS" in the polygon lab).
  window.IfsLab = {
    load: function (maps, desc, col) {
      apply({ id: null, maps: maps, color: col || 'last', desc: desc });
      currentId = null; $('#ipreset').value = ''; showDesc();
    }
  };
  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open-ifs]');
    if (!o) return;
    var pr = find(o.dataset.openIfs);
    if (pr) { App.switchTab('ifs'); apply(pr); }
  });

  // Language change: rebuild the text that the script produces (the static HTML is handled by I18n itself).
  I18n.onChange(function () {
    fillSelect(); showDesc(); buildTable(); updateFacts(); stepStop();
    if (mode === 'step') drawStep(); else viewer.refreshStatus();
  });

  fillSelect();
  apply(find('ifs-sierpinski'));
  I18n.start();                       // last script: apply the stored language to the static text and let both labs rebuild
})();
