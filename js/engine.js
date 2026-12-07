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
  // With "bounds" (bounding box of the attractor) the state also gets a deep-zoom plan (see ifsZoomPlan).
  function createIfsState(ifs, view, W, H, colorMode, seed, bounds) {
    const k = ifs.maps.length, m = ifs.maps, cum = new Float64Array(k);
    let acc = 0;
    for (let i = 0; i < k; i++) { acc += m[i].p; cum[i] = acc; }
    function col(key) { return Float64Array.from(m.map(function (q) { return Number(q[key]) || 0; })); }
    // Colour class value of every map. A switched-off map is not passed in, but the others keep their colours:
    // ifs.classes = number of classes (all maps of the table), map.ci = the map's own class index (default: its position).
    const nc = Math.max(1, (ifs.classes || k) - 1);
    const cls = Float64Array.from(m.map(function (q, i) { return 0.12 + 0.88 * (q.ci !== undefined ? q.ci : i) / nc; }));
    const st = {
      kind: 'ifs', k: k, cum: cum, cls: cls, A: col('a'), B: col('b'), C: col('c'), D: col('d'), E: col('e'), F: col('f'),
      W: W, H: H, cx: view.cx, cy: view.cy, sc: view.sc,
      dens: new Float32Array(W * H), hue: new Float32Array(W * H),
      mode: colorMode, rng: mulberry32(seed),
      x: 0, y: 0, prev: 0, prev2: 0, iter: 0, done: 0
    };
    if (bounds) st.zw = ifsZoomPlan(ifs, view, W, H, safeBox(ifs, bounds));
    return st;
  }

  // A box that is guaranteed to contain the whole attractor (the sampled bounding box can miss
  // extreme points). Start from the sampled box, add the fixed point of every map (these lie on
  // the attractor), then grow it by the images of itself: if A lies in the box B, then
  // A = union of f_i(A) lies in the union of the images of B, so every round stays a valid cover.
  function safeBox(ifs, bounds) {
    const maps = ifs.maps, b = { minx: bounds.minx, maxx: bounds.maxx, miny: bounds.miny, maxy: bounds.maxy };
    function include(x, y) {
      if (!isFinite(x) || !isFinite(y)) return false;
      let grew = false;
      if (x < b.minx) { b.minx = x; grew = true; } if (x > b.maxx) { b.maxx = x; grew = true; }
      if (y < b.miny) { b.miny = y; grew = true; } if (y > b.maxy) { b.maxy = y; grew = true; }
      return grew;
    }
    maps.forEach(function (q) {
      const det = (1 - q.a) * (1 - q.d) - q.b * q.c;
      if (Math.abs(det) > 1e-12) include(((1 - q.d) * q.e + q.b * q.f) / det, (q.c * q.e + (1 - q.a) * q.f) / det);
    });
    for (let round = 0; round < 8; round++) {
      let grew = false;
      const cx = [b.minx, b.maxx, b.maxx, b.minx], cy = [b.miny, b.miny, b.maxy, b.maxy];
      maps.forEach(function (q) {
        for (let i = 0; i < 4; i++) if (include(q.a * cx[i] + q.b * cy[i] + q.e, q.c * cx[i] + q.d * cy[i] + q.f)) grew = true;
      });
      if (!grew) break;
    }
    const m = Math.max(0.01 * Math.max(b.maxx - b.minx, b.maxy - b.miny), 1e-9);
    return { minx: b.minx - m, maxx: b.maxx + m, miny: b.miny - m, maxy: b.maxy + m };
  }

  // The same IFS written for a polygon game without restriction rules: every target T becomes
  // the map  P -> (1 - r) * P + r * T.  (Used for deep zoom and for the "View as IFS" button.)
  function polygonToIfs(p) {
    const t = buildTargets(p), maps = [];
    for (let i = 0; i < t.total; i++) {
      maps.push({ a: 1 - p.r, b: 0, c: 0, d: 1 - p.r, e: p.r * t.xs[i], f: p.r * t.ys[i], p: 1 / t.total });
    }
    return { maps: maps };
  }

  /*
   * Deep zoom. Plain random jumping wastes almost every point when the view shows only a tiny part
   * of the picture. Instead we find the "words" (map sequences) w = (w1, ..., wk) whose image of the
   * attractor's bounding box meets the view window; the point set is  f_w1(f_w2(...f_wk(q)))  with q
   * on the attractor. Exactly those parts of the picture are visible in the window, and the
   * probability of a word is the product of its map probabilities, so the density is exact.
   *
   * A word is expanded (one more map appended at the inside) until its box is no larger than the window.
   * Returns typed arrays for sampling: cumulative probabilities and the affine map of every word,
   * plus the first two letters (needed for the colour modes).
   */
  function ifsZoomPlan(ifs, view, W, H, bounds) {
    const maps = ifs.maps, k = maps.length;
    const hw = W / (2 * view.sc), hh = H / (2 * view.sc), pad = 2 / view.sc;
    const x0 = view.cx - hw - pad, x1 = view.cx + hw + pad, y0 = view.cy - hh - pad, y1 = view.cy + hh + pad;
    // Limits: words kept, nesting depth (a map that shrinks only by 0.99 needs ~2000 levels for x10^9),
    // and the total number of words examined (keeps planning fast).
    const span = Math.max(2 * hw, 2 * hh), MAXW = 50000, MAXDEPTH = 3000, BUDGET = 3000000;
    let visited = 0, limited = false;
    const bx = [bounds.minx, bounds.maxx, bounds.maxx, bounds.minx], by = [bounds.miny, bounds.miny, bounds.maxy, bounds.maxy];

    function corners(w) {
      const px = [], py = [];
      for (let i = 0; i < 4; i++) { px.push(w.a * bx[i] + w.b * by[i] + w.e); py.push(w.c * bx[i] + w.d * by[i] + w.f); }
      return { px: px, py: py };
    }
    function extent(c) {
      return { minx: Math.min.apply(null, c.px), maxx: Math.max.apply(null, c.px), miny: Math.min.apply(null, c.py), maxy: Math.max.apply(null, c.py) };
    }
    // Separating-axis test: image parallelogram (corners p0..p3) against the window rectangle.
    function hits(c, e) {
      if (e.maxx < x0 || e.minx > x1 || e.maxy < y0 || e.miny > y1) return false;
      const ex = [c.px[1] - c.px[0], c.px[3] - c.px[0]], ey = [c.py[1] - c.py[0], c.py[3] - c.py[0]];
      const rx = [x0, x1, x1, x0], ry = [y0, y0, y1, y1];
      for (let t = 0; t < 2; t++) {
        const nx = -ey[t], ny = ex[t];
        if (nx === 0 && ny === 0) continue;
        let pmin = Infinity, pmax = -Infinity, rmin = Infinity, rmax = -Infinity;
        for (let i = 0; i < 4; i++) {
          const d = nx * c.px[i] + ny * c.py[i], r = nx * rx[i] + ny * ry[i];
          if (d < pmin) pmin = d; if (d > pmax) pmax = d;
          if (r < rmin) rmin = r; if (r > rmax) rmax = r;
        }
        if (pmax < rmin || pmin > rmax) return false;
      }
      return true;
    }

    let frontier = [{ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, P: 1, l0: -1, l1: -1, depth: 0 }];
    const done = [];
    while (frontier.length) {
      visited += frontier.length;
      // First discard the words whose image misses the window, then apply the limits to the survivors.
      const alive = [];
      for (let i = 0; i < frontier.length; i++) {
        const c = corners(frontier[i]), e = extent(c);
        if (hits(c, e)) alive.push({ w: frontier[i], e: e });
      }
      const next = [], capped = done.length + alive.length > MAXW || visited > BUDGET;
      for (let i = 0; i < alive.length; i++) {
        const w = alive[i].w, e = alive[i].e;
        const size = Math.max(e.maxx - e.minx, e.maxy - e.miny);
        if (capped || size <= span || size === 0 || w.depth >= MAXDEPTH) {
          if (size > span && size > 0) limited = true;          // a word larger than the window had to be kept
          done.push(w); continue;
        }
        for (let m = 0; m < k; m++) {
          const q = maps[m];
          next.push({
            a: w.a * q.a + w.b * q.c, b: w.a * q.b + w.b * q.d, c: w.c * q.a + w.d * q.c, d: w.c * q.b + w.d * q.d,
            e: w.a * q.e + w.b * q.f + w.e, f: w.c * q.e + w.d * q.f + w.f,
            P: w.P * q.p,
            l0: w.depth === 0 ? m : w.l0,
            l1: w.depth === 0 ? -1 : (w.depth === 1 ? m : w.l1),
            depth: w.depth + 1
          });
        }
      }
      frontier = next;
    }
    const n = done.length, cum = new Float64Array(n);
    const plan = { n: n, limited: limited, cum: cum, A: new Float64Array(n), B: new Float64Array(n), C: new Float64Array(n), D: new Float64Array(n),
                   E: new Float64Array(n), F: new Float64Array(n), L0: new Int16Array(n), L1: new Int16Array(n) };
    let sum = 0;
    for (let i = 0; i < n; i++) sum += done[i].P;
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const w = done[i];
      acc += w.P / (sum || 1); cum[i] = acc;
      plan.A[i] = w.a; plan.B[i] = w.b; plan.C[i] = w.c; plan.D[i] = w.d; plan.E[i] = w.e; plan.F[i] = w.f;
      plan.L0[i] = w.l0; plan.L1[i] = w.l1;
    }
    if (n) cum[n - 1] = 1;
    return plan;
  }

  // Deep-zoom sampling: one ordinary random-walk step gives a point q of the attractor; a word w
  // is drawn with probability P(w) and the point f_w(q) is plotted.
  function simulateIFSZoom(s, count) {
    const zw = s.zw;
    if (!zw.n) { s.iter += count; return; }               // the window shows no part of the picture
    const k = s.k, cum = s.cum, A = s.A, B = s.B, C = s.C, D = s.D, E = s.E, F = s.F, rng = s.rng;
    const cw = zw.cum, WA = zw.A, WB = zw.B, WC = zw.C, WD = zw.D, WE = zw.E, WF = zw.F, L0 = zw.L0, L1 = zw.L1, nw = zw.n;
    const W = s.W, H = s.H, cx = s.cx, cy = s.cy, sc = s.sc, dens = s.dens, hue = s.hue, mode = s.mode;
    const hw = W / 2, hh = H / 2, cls = s.cls;
    let x = s.x, y = s.y, prev = s.prev, prev2 = s.prev2, iter = s.iter;
    for (let n = 0; n < count; n++) {
      const u = rng();
      let j = 0;
      while (j < k - 1 && u > cum[j]) j++;
      const nx = A[j] * x + B[j] * y + E[j];
      y = C[j] * x + D[j] * y + F[j];
      x = nx;
      if (!(x * x + y * y < 1e24)) { x = 0; y = 0; }
      prev2 = prev; prev = j; iter++;
      if (iter <= 30) continue;
      const v = rng();
      let lo = 0, hi = nw - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cw[mid] < v) lo = mid + 1; else hi = mid; }
      const px = Math.floor((WA[lo] * x + WB[lo] * y + WE[lo] - cx) * sc + hw);
      const py = Math.floor(hh - (WC[lo] * x + WD[lo] * y + WF[lo] - cy) * sc);
      if (px >= 0 && px < W && py >= 0 && py < H) {
        const i = py * W + px;
        dens[i] += 1;
        if (mode === 1) {
          hue[i] += cls[L0[lo] >= 0 ? L0[lo] : prev];
        } else if (mode === 2) {
          const c2 = L1[lo] >= 0 ? L1[lo] : (L0[lo] >= 0 ? prev : prev2);
          hue[i] += cls[c2];
        }
      }
    }
    s.x = x; s.y = y; s.prev = prev; s.prev2 = prev2; s.iter = iter;
  }

  function simulateIFS(s, count) {
    const k = s.k, cum = s.cum, A = s.A, B = s.B, C = s.C, D = s.D, E = s.E, F = s.F, rng = s.rng;
    const W = s.W, H = s.H, cx = s.cx, cy = s.cy, sc = s.sc, dens = s.dens, hue = s.hue, mode = s.mode;
    const hw = W / 2, hh = H / 2, cls = s.cls;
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
          if (mode === 1) hue[i] += cls[prev];
          else if (mode === 2) hue[i] += cls[prev2];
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
    if (s.kind === 'ifs') return s.zw ? simulateIFSZoom(s, count) : simulateIFS(s, count);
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
           ifsProbs: ifsProbs, createIfsState: createIfsState, ifsBounds: ifsBounds, ifsStepper: ifsStepper, polygonToIfs: polygonToIfs, generate: generate, stepper: stepper };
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
    var s = m.kind === 'ifs' ? Chaos.createIfsState(m.ifs, m.view, m.W, m.H, m.mode, m.seed, m.bounds)
                             : Chaos.createState(m.params, m.view, m.W, m.H, m.mode, m.seed);
    var batch = 150000;
    (function loop() {
      if (my !== gen) return;               // a newer job replaced this one
      var n = Math.min(batch, m.total - s.done);
      Chaos.simulate(s, n);
      s.done += n;
      var last = s.done >= m.total;
      var d = s.dens.slice(), h = s.hue.slice();
      self.postMessage({ id: m.id, dens: d, hue: h, done: s.done, last: last, words: s.zw ? s.zw.n : 0, limited: s.zw ? s.zw.limited : false }, [d.buffer, h.buffer]);
      batch = Math.min(batch * 2, 2000000);
      if (!last) setTimeout(loop, 0);
    })();
  };
}

if (typeof module !== 'undefined') module.exports = { Chaos: Chaos };
