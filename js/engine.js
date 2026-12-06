/*
 * engine.js - the chaos game engine.
 *
 * Everything lives inside one function (chaosEngine) so that the very same source
 * text can be used on the page AND inside the Web Worker (the worker is created
 * from this function's source, which keeps the app working from file://).
 *
 * Parameters object ("params"):
 *   n          number of polygon vertices (3..12)
 *   r          jump ratio: the new point moves this fraction of the way to the target
 *   rotation   polygon rotation in degrees (vertex 0 is at the top for 0)
 *   midpoints  also use the midpoints of the polygon edges as targets
 *   center     also use the centre of the polygon as a target
 *   forbid     list of forbidden offsets: if the previous target was polygon vertex i,
 *              vertex (i + k) mod n may not be chosen for every k in this list
 *              (vertices are numbered counter-clockwise, k = 0 means "the same vertex")
 */
function chaosEngine() {
  'use strict';

  // Small, fast, seedable random number generator (so renders are reproducible).
  function mulberry32(seed) {
    let a = seed | 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // The points the walker can jump towards: polygon vertices, then midpoints, then centre.
  function buildTargets(p) {
    const n = p.n, xs = [], ys = [];
    const rot = (p.rotation || 0) * Math.PI / 180;
    for (let i = 0; i < n; i++) {
      const a = rot + Math.PI / 2 + 2 * Math.PI * i / n;
      xs.push(Math.cos(a)); ys.push(Math.sin(a));
    }
    if (p.midpoints) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        xs.push((xs[i] + xs[j]) / 2); ys.push((ys[i] + ys[j]) / 2);
      }
    }
    if (p.center) { xs.push(0); ys.push(0); }
    return { xs: xs, ys: ys, n: n, total: xs.length };
  }

  // allowed[prev] = list of targets that may follow target "prev".
  // Index t.total is the "start" state (nothing chosen yet): everything is allowed.
  // dead = true when the rules forbid everything after some vertex (then rules are ignored there).
  function buildAllowed(p, t) {
    const n = t.n, tot = t.total, table = [];
    const forbid = new Set((p.forbid || []).map(function (k) { return ((k % n) + n) % n; }));
    let dead = false;
    for (let prev = 0; prev <= tot; prev++) {
      const list = [];
      for (let c = 0; c < tot; c++) {
        let ok = true;
        if (prev < n && c < n && forbid.has((c - prev + n) % n)) ok = false;
        if (ok) list.push(c);
      }
      if (list.length === 0) {
        dead = true;
        for (let c = 0; c < tot; c++) list.push(c);
      }
      table.push(Int32Array.from(list));
    }
    return { table: table, dead: dead };
  }

  // Quick facts about a parameter set, shown in the UI.
  function analyze(p) {
    const t = buildTargets(p), a = buildAllowed(p, t);
    const s = 1 - p.r;
    const hasRules = (p.forbid || []).length > 0;
    return { total: t.total, scale: s, dead: a.dead, hasRules: hasRules,
             dimension: Math.log(t.total) / Math.log(1 / s) };
  }

  // The ratio at which neighbouring copies of an n-gon just touch (1 - scale).
  function touchRatio(n) {
    let sum = 1;
    for (let k = 1; k <= Math.floor(n / 4); k++) sum += Math.cos(2 * Math.PI * k / n);
    return 1 - 1 / (2 * sum);
  }

  // colorMode: 0 = density only, 1 = colour by last target, 2 = colour by target two steps back.
  function createState(p, view, W, H, colorMode, seed) {
    const t = buildTargets(p), a = buildAllowed(p, t);
    return {
      tx: Float64Array.from(t.xs), ty: Float64Array.from(t.ys), tot: t.total,
      table: a.table, r: p.r,
      W: W, H: H, cx: view.cx, cy: view.cy, sc: view.sc,
      dens: new Float32Array(W * H), hue: new Float32Array(W * H),
      mode: colorMode, rng: mulberry32(seed),
      x: 0, y: 0, prev: t.total, prev2: t.total, iter: 0, done: 0
    };
  }

  // ------------------------------------------------------------------ IFS
  // maps: [{a,b,c,d,e,f,p}] meaning  x' = a*x + b*y + e,  y' = c*x + d*y + f,  chosen with probability p.

  // Normalised probabilities. auto = true: proportional to |det| (area scaling of each map),
  // with a 1% floor so that degenerate maps (det = 0, like the fern's stem) still get used.
  function ifsProbs(maps, auto) {
    const k = maps.length;
    let w = maps.map(function (m) { return auto ? Math.abs(m.a * m.d - m.b * m.c) : Math.max(0, Number(m.p) || 0); });
    let sum = w.reduce(function (s, v) { return s + v; }, 0);
    if (auto && sum > 0) { const fl = 0.01 * sum; w = w.map(function (v) { return Math.max(v, fl); }); }
    sum = w.reduce(function (s, v) { return s + v; }, 0);
    if (!(sum > 0)) return maps.map(function () { return 1 / k; });
    return w.map(function (v) { return v / sum; });
  }

  // ifs = { maps: [...] } with probabilities already normalised (see ifsProbs).
  function createIfsState(ifs, view, W, H, colorMode, seed) {
    const k = ifs.maps.length, m = ifs.maps, cum = new Float64Array(k);
    let acc = 0;
    for (let i = 0; i < k; i++) { acc += m[i].p; cum[i] = acc; }
    function col(key) { return Float64Array.from(m.map(function (q) { return Number(q[key]) || 0; })); }
    return {
      kind: 'ifs', k: k, cum: cum, A: col('a'), B: col('b'), C: col('c'), D: col('d'), E: col('e'), F: col('f'),
      W: W, H: H, cx: view.cx, cy: view.cy, sc: view.sc,
      dens: new Float32Array(W * H), hue: new Float32Array(W * H),
      mode: colorMode, rng: mulberry32(seed),
      x: 0, y: 0, prev: 0, prev2: 0, iter: 0, done: 0
    };
  }

  function simulateIFS(s, count) {
    const k = s.k, cum = s.cum, A = s.A, B = s.B, C = s.C, D = s.D, E = s.E, F = s.F, rng = s.rng;
    const W = s.W, H = s.H, cx = s.cx, cy = s.cy, sc = s.sc, dens = s.dens, hue = s.hue, mode = s.mode;
    const hw = W / 2, hh = H / 2, denom = Math.max(1, k - 1);
    let x = s.x, y = s.y, prev = s.prev, prev2 = s.prev2, iter = s.iter;
    for (let n = 0; n < count; n++) {
      const u = rng();
      let j = 0;
      while (j < k - 1 && u > cum[j]) j++;
      const nx = A[j] * x + B[j] * y + E[j];
      y = C[j] * x + D[j] * y + F[j];
      x = nx;
      if (!(x * x + y * y < 1e24)) { x = 0; y = 0; }      // diverged (a non-contractive map): restart
      prev2 = prev; prev = j; iter++;
      if (iter > 30) {
        const px = Math.floor((x - cx) * sc + hw);
        const py = Math.floor(hh - (y - cy) * sc);
        if (px >= 0 && px < W && py >= 0 && py < H) {
          const i = py * W + px;
          dens[i] += 1;
          if (mode === 1) hue[i] += 0.12 + 0.88 * prev / denom;
          else if (mode === 2) hue[i] += 0.12 + 0.88 * prev2 / denom;
        }
      }
    }
    s.x = x; s.y = y; s.prev = prev; s.prev2 = prev2; s.iter = iter;
  }

  // Bounding box of the attractor, found by running the game for a while.
  function ifsBounds(ifs) {
    const s = createIfsState(ifs, { cx: 0, cy: 0, sc: 1 }, 1, 1, 0, 99);
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
    for (let i = 0; i < 40000; i++) {
      simulateIFS(s, 1);
      if (i > 50) { minx = Math.min(minx, s.x); maxx = Math.max(maxx, s.x); miny = Math.min(miny, s.y); maxy = Math.max(maxy, s.y); }
    }
    if (!isFinite(minx) || maxx - minx > 1e6 || maxy - miny > 1e6) return { minx: -2, maxx: 2, miny: -2, maxy: 2 };
    if (maxx - minx < 1e-6) { minx -= 1; maxx += 1; }
    if (maxy - miny < 1e-6) { miny -= 1; maxy += 1; }
    return { minx: minx, maxx: maxx, miny: miny, maxy: maxy };
  }

  // One IFS jump at a time (step-by-step mode). ifs.maps must have normalised probabilities.
  function ifsStepper(ifs, seed, x0, y0) {
    const m = ifs.maps, k = m.length, rng = mulberry32(seed), cum = [];
    let acc = 0, x = x0 || 0, y = y0 || 0;
    for (let i = 0; i < k; i++) { acc += m[i].p; cum.push(acc); }
    return {
      k: k,
      next: function () {
        const u = rng();
        let j = 0;
        while (j < k - 1 && u > cum[j]) j++;
        const q = m[j], fx = x, fy = y, nx = q.a * x + q.b * y + q.e;
        y = q.c * x + q.d * y + q.f; x = nx;
        if (!(x * x + y * y < 1e24)) { x = 0; y = 0; }
        return { fx: fx, fy: fy, j: j, x: x, y: y };
      }
    };
  }

  // Run "count" jumps and accumulate the visited pixels into the density buffers.
  function simulate(s, count) {
    if (s.kind === 'ifs') return simulateIFS(s, count);
    const tx = s.tx, ty = s.ty, tot = s.tot, table = s.table, r = s.r, rng = s.rng;
    const W = s.W, H = s.H, cx = s.cx, cy = s.cy, sc = s.sc, dens = s.dens, hue = s.hue, mode = s.mode;
    const hw = W / 2, hh = H / 2, denom = Math.max(1, tot - 1);
    let x = s.x, y = s.y, prev = s.prev, prev2 = s.prev2, iter = s.iter;
    for (let k = 0; k < count; k++) {
      const list = table[prev];
      const j = list[(rng() * list.length) | 0];
      x += (tx[j] - x) * r;
      y += (ty[j] - y) * r;
      prev2 = prev; prev = j; iter++;
      if (iter > 30) {                       // skip the first jumps (the walker is still travelling in)
        const px = Math.floor((x - cx) * sc + hw);
        const py = Math.floor(hh - (y - cy) * sc);
        if (px >= 0 && px < W && py >= 0 && py < H) {
          const i = py * W + px;
          dens[i] += 1;
          if (mode === 1) hue[i] += 0.12 + 0.88 * prev / denom;
          else if (mode === 2) hue[i] += 0.12 + 0.88 * (prev2 < tot ? prev2 : 0) / denom;
        }
      }
    }
    s.x = x; s.y = y; s.prev = prev; s.prev2 = prev2; s.iter = iter;
  }

  // Plain list of points (used for small tutorial diagrams).
  function generate(p, count, seed) {
    const t = buildTargets(p), a = buildAllowed(p, t), rng = mulberry32(seed);
    const xs = new Float32Array(count), ys = new Float32Array(count), cls = new Uint8Array(count);
    let x = 0, y = 0, prev = t.total;
    for (let k = 0; k < count; k++) {
      const list = a.table[prev];
      const j = list[(rng() * list.length) | 0];
      x += (t.xs[j] - x) * p.r; y += (t.ys[j] - y) * p.r; prev = j;
      xs[k] = x; ys[k] = y; cls[k] = j;
    }
    return { xs: xs, ys: ys, cls: cls, targets: t };
  }

  // One jump at a time (step-by-step mode).
  function stepper(p, seed, startX, startY) {
    const t = buildTargets(p), a = buildAllowed(p, t), rng = mulberry32(seed);
    let x = startX || 0, y = startY || 0, prev = t.total;
    return {
      targets: t,
      next: function () {
        const list = a.table[prev];
        const j = list[(rng() * list.length) | 0];
        const fx = x, fy = y;
        x += (t.xs[j] - x) * p.r; y += (t.ys[j] - y) * p.r; prev = j;
        return { fx: fx, fy: fy, j: j, x: x, y: y };
      }
    };
  }

  return { buildTargets: buildTargets, analyze: analyze, touchRatio: touchRatio,
           createState: createState, simulate: simulate,
           ifsProbs: ifsProbs, createIfsState: createIfsState, ifsBounds: ifsBounds, ifsStepper: ifsStepper, generate: generate, stepper: stepper };
}

var Chaos = chaosEngine();

/*
 * Web Worker entry point. Its source text is combined with chaosEngine's source
 * (see main.js), so it may use the global "Chaos" that exists inside the worker.
 */
function chaosWorkerMain() {
  var gen = 0;
  self.onmessage = function (e) {
    var m = e.data, my = ++gen;
    if (m.cmd === 'stop') return;
    var s = m.kind === 'ifs' ? Chaos.createIfsState(m.ifs, m.view, m.W, m.H, m.mode, m.seed)
                             : Chaos.createState(m.params, m.view, m.W, m.H, m.mode, m.seed);
    var batch = 150000;
    (function loop() {
      if (my !== gen) return;               // a newer job replaced this one
      var n = Math.min(batch, m.total - s.done);
      Chaos.simulate(s, n);
      s.done += n;
      var last = s.done >= m.total;
      var d = s.dens.slice(), h = s.hue.slice();
      self.postMessage({ id: m.id, dens: d, hue: h, done: s.done, last: last }, [d.buffer, h.buffer]);
      batch = Math.min(batch * 2, 2000000);
      if (!last) setTimeout(loop, 0);
    })();
  };
}

if (typeof module !== 'undefined') module.exports = { Chaos: Chaos };
