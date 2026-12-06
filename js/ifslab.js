/*
 * ifslab.js - user interface of the IFS lab: a table of affine maps, presets,
 * contraction warnings and an overlay that shows how each map transforms the picture.
 */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };
  var KEYS = ['a', 'b', 'c', 'd', 'e', 'f', 'p'];
  var ifs = { maps: [], auto: false };
  var color = 'last', currentId = null, bounds = null;

  var viewer = new Viewer($('#icanvas'), $('#istatus'));
  viewer.getJob = function () {
    var p = Chaos.ifsProbs(ifs.maps, ifs.auto);
    return { kind: 'ifs', ifs: { maps: ifs.maps.map(function (m, i) { return { a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f, p: p[i] }; }) } };
  };
  viewer.onDraw = drawOverlay;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function setStatus(t) { $('#istatus').textContent = t; }
  function fromArrays(list) { return list.map(function (r) { var m = {}; KEYS.forEach(function (k, i) { m[k] = r[i]; }); return m; }); }
  function toArrays(maps) { return maps.map(function (m) { return KEYS.map(function (k) { return m[k]; }); }); }
  function mapColor(i) { var k = ifs.maps.length; return Render.css(viewer.display.cmap, k > 1 ? 0.12 + 0.88 * i / (k - 1) : 0.5); }
  function round(v) { return +Number(v).toFixed(4); }

  // ---------------------------------------------------------------- presets (built-in + mine)
  var USER_KEY = 'chaosgame.userIfs.v1', userPresets = [];
  try { userPresets = JSON.parse(localStorage.getItem(USER_KEY)) || []; } catch (e) { userPresets = []; }
  function persist() { try { localStorage.setItem(USER_KEY, JSON.stringify(userPresets)); } catch (e) { setStatus('This browser blocks saving. Use Export to keep your presets.'); } }
  function all() { return IFS_PRESETS.concat(userPresets.map(function (u) { u.group = 'My presets'; u.user = true; return u; })); }
  function find(id) { return all().filter(function (p) { return p.id === id; })[0]; }

  function fillSelect() {
    var sel = $('#ipreset'), groups = {}, order = [];
    sel.innerHTML = '<option value="">- custom -</option>';
    all().forEach(function (p) {
      if (!groups[p.group]) { groups[p.group] = document.createElement('optgroup'); groups[p.group].label = p.group; order.push(p.group); }
      var o = document.createElement('option'); o.value = p.id; o.textContent = p.name; groups[p.group].appendChild(o);
    });
    order.forEach(function (g) { sel.appendChild(groups[g]); });
    sel.value = currentId || '';
  }

  function apply(pr) {
    ifs = { maps: fromArrays(clone(pr.maps)), auto: !!pr.auto };
    color = pr.color || 'last'; currentId = pr.id;
    $('#icolor').value = color; $('#iauto').checked = ifs.auto;
    fillSelect(); $('#ipresetDesc').textContent = pr.desc || '';
    buildTable(); changed();
  }

  // ---------------------------------------------------------------- maps table
  function buildTable() {
    var body = $('#mapBody'); body.innerHTML = '';
    ifs.maps.forEach(function (m, i) {
      var tr = document.createElement('tr'), html = '<td class="idx"><span class="sw" style="background:' + mapColor(i) + '"></span>' + (i + 1) + '</td>';
      KEYS.forEach(function (k) { html += '<td><input type="number" step="0.01" data-i="' + i + '" data-k="' + k + '" value="' + round(m[k]) + '"></td>'; });
      html += '<td><button class="small" data-del="' + i + '" title="Remove this map">&times;</button></td>';
      tr.innerHTML = html; body.appendChild(tr);
    });
    updatePCells();
  }

  function updatePCells() {
    var probs = Chaos.ifsProbs(ifs.maps, ifs.auto);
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
    var b = e.target.closest('[data-del]'); if (!b) return;
    if (ifs.maps.length <= 1) { alert('At least one map is needed.'); return; }
    ifs.maps.splice(+b.dataset.del, 1); buildTable(); userChanged();
  });
  $('#addMap').addEventListener('click', function () {
    if (ifs.maps.length >= 12) { alert('At most 12 maps.'); return; }
    ifs.maps.push({ a: 0.5, b: 0, c: 0, d: 0.5, e: 0, f: 0, p: 0.1 }); buildTable(); userChanged();
  });
  $('#iauto').addEventListener('change', function () { ifs.auto = this.checked; updatePCells(); userChanged(); });

  function userChanged() {
    currentId = null; $('#ipreset').value = ''; $('#ipresetDesc').textContent = 'Custom settings.';
    changed();
  }

  // ---------------------------------------------------------------- facts, warnings, rendering
  function sigma(m) {   // largest stretching factor of the linear part
    var S = m.a * m.a + m.b * m.b + m.c * m.c + m.d * m.d, D = m.a * m.d - m.b * m.c;
    return Math.sqrt((S + Math.sqrt(Math.max(0, S * S - 4 * D * D))) / 2);
  }

  function updateFacts() {
    var warn = [], sum = 0;
    ifs.maps.forEach(function (m, i) {
      sum += Math.max(0, m.p);
      var s = sigma(m);
      if (s >= 1) warn.push('Map ' + (i + 1) + ' is not contractive (largest stretch = ' + s.toFixed(2) + ' ≥ 1): the picture may not settle.');
    });
    $('#iWarn').innerHTML = warn.join('<br>'); $('#iWarn').hidden = !warn.length;
    var txt = 'Maps: <b>' + ifs.maps.length + '</b>';
    if (!ifs.auto) txt += ' &middot; sum of p = <b>' + sum.toFixed(3) + '</b>' + (Math.abs(sum - 1) > 0.001 ? ' (will be rescaled to 1)' : '');
    $('#ifacts').innerHTML = txt;
  }

  function changed() {
    updateFacts(); refreshSwatches();
    viewer.colorMode = color === 'last' ? 1 : color === 'two' ? 2 : 0;
    bounds = Chaos.ifsBounds(viewer.getJob().ifs);
    viewer.fit(bounds);
    viewer.render();
  }

  function drawOverlay(ctx, v) {
    if (!$('#ishow').checked || !bounds) return;
    var corners = [[bounds.minx, bounds.miny], [bounds.maxx, bounds.miny], [bounds.maxx, bounds.maxy], [bounds.minx, bounds.maxy]];
    function path(pts) { ctx.beginPath(); pts.forEach(function (q, i) { var p = v.toPx(q[0], q[1]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
    ctx.save();
    ctx.setLineDash([8, 6]); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5; path(corners); ctx.stroke(); ctx.setLineDash([]);
    ifs.maps.forEach(function (m, i) {
      var q = corners.map(function (c) { return [m.a * c[0] + m.b * c[1] + m.e, m.c * c[0] + m.d * c[1] + m.f]; });
      path(q); ctx.globalAlpha = 0.16; ctx.fillStyle = mapColor(i); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = mapColor(i); ctx.lineWidth = 2.5; ctx.stroke();
      var cx = 0, cy = 0; q.forEach(function (c) { cx += c[0] / 4; cy += c[1] / 4; });
      var p = v.toPx(cx, cy);
      ctx.fillStyle = '#fff'; ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), p[0], p[1]);
    });
    ctx.restore();
  }

  // ---------------------------------------------------------------- controls
  $('#ipreset').addEventListener('change', function () { var pr = find(this.value); if (pr) apply(pr); });
  $('#ipoints').addEventListener('change', function () { viewer.points = +this.value; viewer.render(); });
  $('#icolor').addEventListener('change', function () { color = this.value; changed(); });
  Render.names.forEach(function (n) { var o = document.createElement('option'); o.value = n; o.textContent = n; $('#icmap').appendChild(o); });
  $('#icmap').addEventListener('change', function () { viewer.display.cmap = this.value; refreshSwatches(); viewer.redraw(); });
  $('#igamma').addEventListener('input', function () { viewer.display.gamma = +this.value; viewer.redraw(); });
  $('#ibright').addEventListener('input', function () { viewer.display.bright = +this.value; viewer.redraw(); });
  $('#ishow').addEventListener('change', function () { viewer.redraw(); });
  $('#iReset').addEventListener('click', function () { viewer.resetView(); });
  $('#iPng').addEventListener('click', function () { viewer.png('ifs.png'); });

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
      out.push(row);
    }
    return out;
  }
  function download(href, name) { var a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

  $('#iSave').addEventListener('click', function () {
    var name = prompt('Name for your preset:', '');
    if (!name || !name.trim()) return;
    var pr = { id: 'uifs-' + Date.now(), name: name.trim(), desc: 'My own preset.', color: color, auto: ifs.auto, maps: toArrays(clone(ifs.maps)) };
    userPresets.push(pr); persist(); currentId = pr.id; fillSelect(); $('#ipresetDesc').textContent = pr.desc;
  });
  $('#iDelete').addEventListener('click', function () {
    var pr = find(currentId);
    if (!pr || !pr.user) { alert('Only your own presets can be deleted.'); return; }
    if (!confirm('Delete preset "' + pr.name + '"?')) return;
    userPresets = userPresets.filter(function (u) { return u.id !== pr.id; });
    persist(); currentId = null; fillSelect(); $('#ipresetDesc').textContent = 'Custom settings.';
  });
  $('#iExport').addEventListener('click', function () {
    if (!userPresets.length) { alert('You have no saved presets yet. Use "Save as..." first.'); return; }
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
          userPresets.push({ id: 'uifs-' + Date.now() + '-' + i, name: u.name.slice(0, 60), desc: String(u.desc || 'Imported preset.').slice(0, 200),
                             color: ['density', 'last', 'two'].indexOf(u.color) >= 0 ? u.color : 'last', auto: !!u.auto, maps: maps });
          added++;
        });
        persist(); fillSelect(); setStatus('Imported ' + added + ' preset(s).');
      } catch (e) { alert('This file is not a valid IFS preset file.'); }
    };
    rd.readAsText(file);
  });

  // ---------------------------------------------------------------- entry points used by other tabs
  // Load a list of [a,b,c,d,e,f,p] maps (used by "View as IFS" in the polygon lab).
  window.IfsLab = {
    load: function (maps, desc, col) {
      apply({ id: null, maps: maps, color: col || 'last', desc: desc });
      currentId = null; $('#ipreset').value = '';
    }
  };
  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open-ifs]');
    if (!o) return;
    var pr = find(o.dataset.openIfs);
    if (pr) { App.switchTab('ifs'); apply(pr); }
  });

  fillSelect();
  apply(find('ifs-sierpinski'));
})();
