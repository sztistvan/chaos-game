/*
 * viewer.js - a canvas that shows a density rendering with progressive refinement
 * (Web Worker), mouse-wheel zoom, drag to pan and PNG export. Used by the IFS lab.
 *
 *   var v = new Viewer(canvas, statusElement);
 *   v.getJob = function () { return { kind: 'ifs', ifs: {...} }; };   // what to compute
 *   v.onDraw = function (ctx, viewer) { ... };                          // optional overlay
 *   v.fit(bounds); v.render();
 */
var Viewer = (function () {
  'use strict';

  function Viewer(canvas, statusEl) {
    var self = this;
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.W = canvas.width; this.H = canvas.height; this.status = statusEl;
    this.home = { cx: 0, cy: 0, sc: this.W / 3 };
    this.view = { cx: 0, cy: 0, sc: this.home.sc };
    this.display = { cmap: 'viridis', gamma: 1, bright: 1.2 };
    this.points = 5000000; this.colorMode = 0;
    this.getJob = null; this.onDraw = null;
    this.jobId = 0; this.worker = null; this.workerOK = true;
    this.buf = null; this.currentJob = null; this.timer = null; this.localTimer = null;
    this.img = this.ctx.createImageData(this.W, this.H);

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      var p = self._pos(e), f = Math.pow(1.0015, -e.deltaY), v = self.view;
      var wx = (p.x - self.W / 2) / v.sc + v.cx, wy = (self.H / 2 - p.y) / v.sc + v.cy;
      v.sc = Math.max(self.home.sc * 0.5, Math.min(self.home.sc * 1e12, v.sc * f));   // deep zoom is exact up to about 1e12
      v.cx = wx - (p.x - self.W / 2) / v.sc; v.cy = wy - (self.H / 2 - p.y) / v.sc;
      self.schedule();
    }, { passive: false });
    // Mouse: drag = pan, unless the owner's "interact" object grabs the click first
    // (interact.down(p, e) returns true to start its own drag; then move(p, e) and up() follow;
    //  interact.hover(p) may return a cursor name).
    var drag = null, grab = false;
    canvas.addEventListener('pointerdown', function (e) {
      var p = self._pos(e);
      if (self.interact && self.interact.down(p, e)) { grab = true; canvas.setPointerCapture(e.pointerId); return; }
      drag = p; canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging');
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = self._pos(e);
      if (grab) { self.interact.move(p, e); return; }
      if (!drag) { if (self.interact && self.interact.hover) canvas.style.cursor = self.interact.hover(p) || ''; return; }
      self.view.cx -= (p.x - drag.x) / self.view.sc; self.view.cy += (p.y - drag.y) / self.view.sc; drag = p;
      self.schedule();
    });
    function end() { if (grab) { grab = false; self.interact.up(); } drag = null; canvas.classList.remove('dragging'); }
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  }

  var P = Viewer.prototype;

  P._pos = function (e) {
    var rc = this.canvas.getBoundingClientRect();
    return { x: (e.clientX - rc.left) * this.W / rc.width, y: (e.clientY - rc.top) * this.H / rc.height };
  };
  P.toPx = function (x, y) { return [(x - this.view.cx) * this.view.sc + this.W / 2, this.H / 2 - (y - this.view.cy) * this.view.sc]; };

  // Canvas pixel -> world coordinates.
  P.toWorld = function (px, py) { return [(px - this.W / 2) / this.view.sc + this.view.cx, (this.H / 2 - py) / this.view.sc + this.view.cy]; };

  // Choose the home view so that the box fits, and go there (unless keepView: only the home changes).
  P.fit = function (b, keepView) {
    var w = b.maxx - b.minx, h = b.maxy - b.miny;
    this.home = { cx: (b.minx + b.maxx) / 2, cy: (b.miny + b.maxy) / 2, sc: Math.min(this.W / (w * 1.12), this.H / (h * 1.12)) };
    if (!keepView) this.view = { cx: this.home.cx, cy: this.home.cy, sc: this.home.sc };
  };
  P.resetView = function () {
    this.view = { cx: this.home.cx, cy: this.home.cy, sc: this.home.sc };
    if (this.onViewChange) this.onViewChange(); else this.render();
  };

  P._workerSource = function () { return 'var Chaos=(' + chaosEngine.toString() + ')();\n(' + chaosWorkerMain.toString() + ')();'; };

  P._ensureWorker = function () {
    var self = this;
    if (this.worker || !this.workerOK) return;
    try {
      var url = URL.createObjectURL(new Blob([this._workerSource()], { type: 'text/javascript' }));
      this.worker = new Worker(url);
      this.worker.onmessage = function (e) { self._onFrame(e.data); };
      this.worker.onerror = function () { self.workerOK = false; self.worker = null; if (self.currentJob) self._runLocal(self.currentJob); };
    } catch (e) { this.workerOK = false; this.worker = null; }
  };

  // Fallback when Web Workers are unavailable.
  P._runLocal = function (job) {
    var self = this;
    clearTimeout(this.localTimer);
    var s = job.kind === 'ifs' ? Chaos.createIfsState(job.ifs, job.view, job.W, job.H, job.mode, job.seed, job.bounds)
                               : Chaos.createState(job.params, job.view, job.W, job.H, job.mode, job.seed);
    var batch = 150000;
    (function loop() {
      if (job.id !== self.jobId) return;
      var n = Math.min(batch, job.total - s.done);
      Chaos.simulate(s, n); s.done += n;
      self._onFrame({ id: job.id, dens: s.dens, hue: s.hue, done: s.done, last: s.done >= job.total,
                      words: s.zw ? s.zw.n : 0, limited: s.zw ? s.zw.limited : false });
      batch = Math.min(batch * 2, 2000000);
      if (s.done < job.total) self.localTimer = setTimeout(loop, 0);
    })();
  };

  P.render = function () {
    clearTimeout(this.timer);
    var job = this.getJob();
    job.id = ++this.jobId; job.W = this.W; job.H = this.H; job.view = { cx: this.view.cx, cy: this.view.cy, sc: this.view.sc };
    job.mode = this.colorMode; job.total = this.points; job.seed = 12345;
    if (this.bounds) job.bounds = this.bounds;          // enables deep zoom (see Chaos.createIfsState)
    this.currentJob = job;
    this._ensureWorker();
    if (this.worker) this.worker.postMessage(job); else this._runLocal(job);
    if (this.status) this.status.textContent = I18n.t('status.computing');
  };
  P.schedule = function () {
    var self = this;
    if (this.onViewChange) { this.onViewChange(); return; }     // a custom mode (e.g. step-by-step) handles it
    clearTimeout(this.timer); this.timer = setTimeout(function () { self.render(); }, 30);
  };
  // Cancel any running computation (a custom mode takes over the canvas).
  P.stop = function () {
    this.jobId++; clearTimeout(this.timer); clearTimeout(this.localTimer);
    if (this.worker) this.worker.postMessage({ cmd: 'stop' });
  };

  P._onFrame = function (f) {
    if (f.id !== this.jobId) return;
    this.buf = { dens: f.dens, hue: f.hue, mode: this.currentJob.mode };
    this.redraw();
    this._lastF = f;
    this.refreshStatus();
  };

  // The progress line under the picture (also called after a language change).
  P.refreshStatus = function () {
    var f = this._lastF, tr = I18n.t;
    if (!f || !this.status) return;
    var zoom = this.view.sc / this.home.sc;
    this.status.textContent = tr('status.line', { done: I18n.num(f.done / 1e6, 1), total: this.points / 1e6, state: f.last ? tr('status.done') : '...',
        zoom: I18n.num(zoom < 10 ? zoom.toFixed(1) : zoom < 1e5 ? Math.round(zoom) : zoom.toExponential(1)) }) +
      (f.words > 1 ? tr('status.deep', { n: f.words }) : '') + (f.limited ? tr('status.limited') : '') + tr('status.mouse');
  };

  P.redraw = function () {
    if (!this.buf) return;
    Render.toImage(this.img, this.buf.dens, this.buf.hue, this.buf.mode, this.display);
    this.ctx.putImageData(this.img, 0, 0);
    if (this.onDraw) this.onDraw(this.ctx, this);
  };

  P.png = function (name) {
    var a = document.createElement('a');
    a.href = this.canvas.toDataURL('image/png'); a.download = name || 'chaos-game.png';
    document.body.appendChild(a); a.click(); a.remove();
  };

  return Viewer;
})();
