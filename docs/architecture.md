# Architecture

This document describes how Chaos Game Lab is built: constraints, technology, modules, algorithms, data flow and data formats.
Line numbers and file sizes are deliberately not quoted (they go stale); search for the function names instead.

## 1. Purpose and constraints

The app is a teaching tool. Students use it from a double-clicked file, a USB stick or a hosted page (GitHub Pages), usually
on school laptops. This leads to hard constraints that shape the whole design:

| Constraint | Consequence |
|---|---|
| Must work from `file://` (double-click) | No ES modules, no `fetch`/XHR of local files, no `import`. Plain `<script>` tags that define globals. Presets are JS, not JSON files. |
| Must work offline | No CDN libraries. Formulas are plain HTML, not KaTeX/MathJax. |
| No installation, no build | No bundler, no transpiler, no package manager. The repository is the product. |
| Students use only the UI | Every parameter has a control with a tooltip. The code is for maintainers. |
| Must stay responsive while computing millions of points | Computation runs in a Web Worker, results are refined progressively. |
| Web Workers cannot be loaded from a file on `file://` in all browsers | The worker is created from a **Blob** built from the engine's source text; there is a main-thread fallback. |

## 2. Technology stack

| Layer | Choice | Notes |
|---|---|---|
| Language | JavaScript (browser, no framework) | `engine.js` uses ES2015 (`const`, `let`, typed arrays, `Set`); UI files use `var` and function expressions. |
| Markup / style | HTML5, hand-written CSS (dark theme, CSS variables, grid layout) | `index.html` also holds the Tutorial text. |
| Graphics | Canvas 2D (`ImageData`, `putImageData`, path drawing for overlays), inline SVG for two tutorial diagrams | No WebGL. |
| Concurrency | Web Worker created from a Blob URL; transferable `Float32Array` buffers | Fallback: chunks on the main thread via `setTimeout`. |
| Persistence | `localStorage` for the user's presets; JSON file export/import | Keys: `chaosgame.userPresets.v1`, `chaosgame.userIfs.v1`. |
| Tooling | git; optional Node.js (syntax check, engine smoke tests) and Python (`http.server`) | Neither is needed to run the app. |
| Hosting (planned) | GitHub Pages + a release ZIP for offline use | See [development.md](development.md#6-release-and-distribution). |

Browser support: current Chrome, Edge, Firefox. Needs `Float32Array`, `Blob`/`URL.createObjectURL`, `Worker`, pointer events,
`<canvas>`, CSS grid and `aspect-ratio`.

## 3. Repository layout

```
index.html        page structure + the whole Tutorial text
css/style.css     one stylesheet for all tabs
js/i18n.js        language switch: I18n.t(), data-i18n handling, English/Hungarian
js/lang-en.js     English texts built by the scripts
js/lang-hu.js     all Hungarian texts (static page, scripts, presets)
js/engine.js      chaos game + IFS engine, worker entry point
js/render.js      density buffers -> pixels, colour maps
js/presets.js     PRESETS (polygon) and IFS_PRESETS
js/viewer.js      Viewer class: canvas + worker + zoom/pan + mouse hooks + PNG
js/diagrams.js    live tutorial diagrams and preset thumbnails
js/main.js        Polygon lab UI, tab switching, presets, step mode
js/ifslab.js      IFS lab UI: map table, overlay, draggable boxes, step mode, presets
docs/             this documentation
README.md         short project introduction
LICENSE           MIT
.gitignore        ignores *.png, exports/, editor files, node_modules/
```

## 4. Modules, load order and globals

`index.html` loads the scripts in this order. **The order matters** because each file uses globals of the earlier ones.

```
i18n.js -> lang-en.js -> lang-hu.js -> engine.js -> render.js -> presets.js -> viewer.js -> diagrams.js -> main.js -> ifslab.js
```

| File | Defines (globals) | Uses |
|---|---|---|
| `i18n.js` | `I18n` | nothing (reads the DOM when it loads) |
| `lang-en.js`, `lang-hu.js` | nothing (call `I18n.add`) | `I18n` |
| `engine.js` | `chaosEngine` (function), `Chaos` (= `chaosEngine()`), `chaosWorkerMain` (function) | nothing |
| `render.js` | `Render` | nothing |
| `presets.js` | `PRESETS`, `IFS_PRESETS` | nothing |
| `viewer.js` | `Viewer` (constructor) | `Chaos`, `Render`, `I18n`, `chaosEngine`, `chaosWorkerMain` |
| `diagrams.js` | `Diagrams` (`build()`) | `Chaos`, `Render`, `I18n`, `PRESETS`, `IFS_PRESETS` |
| `main.js` | `window.App = { switchTab }` | `Chaos`, `Render`, `PRESETS`, `Diagrams`; calls `window.IfsLab` at click time |
| `ifslab.js` | `window.IfsLab = { load }` | `Chaos`, `Render`, `I18n`, `IFS_PRESETS`, `Viewer`, `App`; its last line calls `I18n.start()` |

`main.js` and `ifslab.js` are wrapped in an IIFE and keep their state private; only `App` and `IfsLab` are exported.

```mermaid
flowchart LR
  engine[engine.js<br/>Chaos] --> viewer[viewer.js<br/>Viewer]
  engine --> diagrams[diagrams.js]
  engine --> main[main.js<br/>Polygon lab]
  engine --> ifslab[ifslab.js<br/>IFS lab]
  render[render.js<br/>Render] --> viewer
  render --> diagrams
  render --> main
  render --> ifslab
  presets[presets.js] --> diagrams
  presets --> main
  presets --> ifslab
  viewer --> ifslab
  diagrams --> main
  main -. App.switchTab .-> ifslab
  main -. IfsLab.load .-> ifslab
```

### Why the engine is one function

`chaosEngine()` contains all engine code and returns an API object. The page evaluates it once (`var Chaos = chaosEngine()`),
and the Web Worker is built from **the same source text**:

```js
'var Chaos=(' + chaosEngine.toString() + ')();\n(' + chaosWorkerMain.toString() + ')();'
```

So there is exactly one copy of the algorithms, and no separate worker file is needed (which would be blocked on `file://`).
Consequences for maintainers:

- Code inside `chaosEngine()` and `chaosWorkerMain()` must not reference anything outside itself (no `Render`, no DOM, no other globals).
- Do not minify or transform the file in a way that breaks `Function.prototype.toString()`.
- At the end of `engine.js` a guard `if (typeof module !== 'undefined') module.exports = { Chaos }` lets Node load the file for tests.

## 5. The engine (`js/engine.js`)

### 5.1 Polygon game

Parameters (`params`):

| Field | Meaning |
|---|---|
| `n` | number of polygon vertices (3..12) |
| `r` | jump ratio (0.01..0.99); a jump is `P += r * (target - P)` |
| `rotation` | degrees; vertex 0 is at the top (angle 90 degrees plus rotation), vertices run counter-clockwise on the unit circle (y axis up) |
| `midpoints` | add the midpoints of the `n` sides as targets |
| `center` | add the origin as a target |
| `forbid` | list of forbidden offsets: after polygon vertex `i`, vertex `(i + k) mod n` may not be chosen for each `k` in the list |

`buildTargets(p)` returns `{xs, ys, n, total}`; the target order is polygon vertices, then midpoints, then the centre.

`buildAllowed(p, t)` precomputes `table[prev]` = list of targets that may follow target `prev` (`Int32Array`). Index `t.total` is the
start state (everything allowed). The rule only applies polygon vertex to polygon vertex; extras are never restricted. If a vertex
would have no allowed successor, all targets are allowed there and `dead = true` (the UI warns).

`analyze(p)` returns `{total, scale = 1 - r, dead, hasRules, dimension = ln(total)/ln(1/scale)}`.
`touchRatio(n)` returns the `r` for which neighbouring copies touch: `1 - 1 / (2 * (1 + sum_{k=1..floor(n/4)} cos(2*pi*k/n)))`.

### 5.2 IFS

A map is `{a, b, c, d, e, f, p}`: `x' = a x + b y + e`, `y' = c x + d y + f`.

- `ifsProbs(maps, auto)` returns normalised probabilities. With `auto` the weight is `|a d - b c|` with a 1 % floor of the sum (so
  degenerate maps still occur); otherwise the user's `p` (negative = 0). If everything is zero, all maps are equally likely.
- `createIfsState(ifs, view, W, H, colorMode, seed)`: `ifs.maps` must already carry **normalised** probabilities. Builds coefficient
  `Float64Array`s and the cumulative distribution.
- `simulateIFS(state, count)`: inverse-CDF selection with a linear scan; resets `(x, y)` to the origin if a non-contractive map diverges.
- `ifsBounds(ifs)`: runs 40 000 iterations and returns the bounding box of the points (after a 50-step burn-in). Used to fit the view
  and to draw the "Show maps" overlay. Falls back to a +/-2 box when the system diverges.
- `ifsStepper(ifs, seed, x0, y0)`: one jump at a time, for step mode.
- `polygonToIfs(params)`: a polygon game without restriction rules is an IFS (`a = d = 1 - r`, `(e, f) = r * target`, `p = 1/m`); this lets
  the Polygon lab use deep zoom.
- **Deep zoom.** `createIfsState(..., bounds)` with a bounding box builds `state.zw = ifsZoomPlan(ifs, view, W, H, safeBox(ifs, bounds))`.
  The plan enumerates words (compositions of maps) whose image of the box still meets the window, pruned with a separating-axis test
  and capped by `MAXW = 50000`, `MAXDEPTH = 3000` and a visited budget of 3 M. `simulateIFSZoom` then runs the chaos game inside
  each surviving word's own coordinates and maps points into the window, so every zoom level has full detail. `safeBox` is a guaranteed
  enclosing box (sampled bounds undershoot). If limits are hit the frame carries `limited: true`; frames also carry `words`.
  Precision ends at about x1e12 (doubles).

### 5.3 Simulation state and buffers

`createState` / `createIfsState` return a plain object, the **state**:

| Field | Meaning |
|---|---|
| `kind` | `'ifs'` for IFS states; absent for polygon states. `simulate()` dispatches on it. |
| `W, H, cx, cy, sc` | canvas size and the view: world centre `(cx, cy)` and `sc` pixels per world unit |
| `dens` | `Float32Array(W*H)`: number of visits per pixel |
| `hue` | `Float32Array(W*H)`: sum over visits of a class value in [0.12, 1] (see below) |
| `mode` | colour mode: 0 density only, 1 colour by last target/map, 2 colour by target/map two steps back |
| `rng` | seeded `mulberry32` generator (renders are reproducible; seed is 12345 for fractal views) |
| `zw` | IFS only, and only when `bounds` was given: the deep-zoom plan (see 5.2); `simulate()` then uses `simulateIFSZoom` |
| `x, y, prev, prev2, iter, done` | walker position, last two choices, iteration counter, completed jumps |

Rules inside the loop:

- **Burn-in:** the first 30 iterations are not plotted (the walker is still travelling in). This is why step mode exists: the fractal
  view never shows the start.
- **Pixel mapping:** `px = floor((x - cx) * sc + W/2)`, `py = floor(H/2 - (y - cy) * sc)`; points outside the canvas are dropped.
- **Class value:** for modes 1 and 2 each visit adds `0.12 + 0.88 * index / (count - 1)`. The 0.12 lift keeps the first class from
  being nearly black on the dark background. Because the renderer divides by `dens`, a pixel shows the **average** class value, so
  pixels visited by several classes show a blended colour.
- `denom = max(1, count - 1)` avoids a division by zero for a single map.

### 5.4 Other engine functions

| Function | Use |
|---|---|
| `generate(p, count, seed)` | returns point arrays for small tutorial diagrams |
| `stepper(p, seed, x0, y0)` | one polygon jump at a time (`next()` returns `{fx, fy, j, x, y}`) |
| `simulate(state, count)` | runs `count` jumps for either kind of state |

### 5.5 Worker entry point

`chaosWorkerMain()` is the function whose source runs inside the worker. See section 6.

## 6. Rendering pipeline and the worker protocol

```mermaid
sequenceDiagram
  participant UI as UI event
  participant V as Viewer / main.js
  participant W as Worker (engine copy)
  participant R as Render
  UI->>V: parameter changed
  V->>V: build job (params or ifs, view, mode, total, seed)
  V->>W: postMessage(job)
  loop batches 150k, 300k, ... up to 2M points
    W->>W: Chaos.simulate(state, n)
    W-->>V: postMessage({id, dens, hue, done, last, words, limited}, transfer)
    V->>R: Render.toImage(imageData, dens, hue, mode, display)
    V->>V: putImageData + onDraw overlay
  end
  UI->>V: parameter changed again
  V->>W: postMessage(newJob)  (older job stops: generation counter)
```

### Messages

Job (main thread to worker):

```js
{ id, W, H, view: {cx, cy, sc}, mode, total, seed,
  kind: 'ifs', ifs: { maps: [{a,b,c,d,e,f,p}] },  // IFS jobs (also polygon games without rules, via polygonToIfs)
  bounds: {minx, maxx, miny, maxy}                // optional, IFS jobs only: enables deep zoom
  // or
  params: { n, r, rotation, midpoints, center, forbid }   // polygon jobs (no kind)
}
{ cmd: 'stop' }                                  // cancel the current job
```

Frame (worker to main thread): `{ id, dens, hue, done, last, words, limited }` (`words` = number of deep-zoom parts, 0 without a plan;
`limited` = the deep-zoom enumeration hit a limit). The buffers are copies (`slice()`) transferred to the main thread.
The receiver ignores frames whose `id` is not the latest job id (`jobId` in `main.js`, `Viewer.jobId`).

Inside the worker a generation counter (`gen`) is incremented on every message; the batch loop stops as soon as its generation
is outdated. Batches double from 150 000 up to 2 000 000 points, with `setTimeout(loop, 0)` between them so that new messages
can be received.

### Fallback

If the worker cannot be created, or raises an error, `workerOK` becomes false and the same loop runs on the main thread in
chunks (`runLocal` in `main.js`, `Viewer._runLocal`). The UI works but blocks briefly between chunks.

### Renderer (`render.js`)

`Render.toImage(imageData, dens, hue, mode, {cmap, gamma, bright})`:

1. `max = max(dens)`; for each pixel `v = ln(1 + d) / ln(1 + max)` (log scale keeps thin structures visible),
   then `v = min(1, v * bright) ^ gamma`.
2. Mode 0: colour = `lut[round((0.1 + 0.9 v) * 255)]`.
   Modes 1 and 2: colour = `lut[round(clamp(hue / d) * 255)]`, scaled by intensity `0.25 + 0.75 v` towards the background colour.
3. Pixels with `d == 0` get the background colour `(11, 13, 18)`.

Colour maps are defined by 2 to 8 hex stops and expanded to a 256-entry look-up table on first use. `Render.names` lists them;
`Render.colorAt` and `Render.css` return a colour for a value in [0, 1] (used for swatches, discs, overlays and step dots).

Because the display step is separate from the simulation, changing colour map, gamma or brightness only calls `Render.toImage` again
on the buffers that are already in memory (`redraw`); changing the colour mode, points or any model parameter recomputes.

## 7. The Polygon lab (`js/main.js`)

State (private to the IIFE): `params`, `view` (`cx, cy, sc`), `ui` (points, colour mode, colour map, gamma, brightness), `mode`
(`'fractal'` or `'step'`), `currentId` (selected preset), `userPresets`, the worker and the current buffers.

Typical event flow:

```
control event -> params updated -> userChanged() -> currentId = null, select shows "- custom -"
              -> update() -> updateFacts(); fractal mode: scheduleRender() (30 ms debounce) / step mode: stepReset()
              -> renderFractal() -> worker job -> onFrame() -> redraw()
```

Other parts:

- **Presets:** `allPresets()` = `PRESETS` + user presets (group "My presets"). `applyPreset(pr)` copies the params, sets the colour mode,
  resets the view and syncs all controls. User presets are persisted by `persistUser()` and exchanged through `sanitize()`d JSON.
- **Rule checkboxes:** rebuilt by `buildRules()` whenever `n` changes; offsets that are no longer valid are dropped.
- **Zoom and pan:** wheel handler keeps the world point under the cursor fixed; drag moves the view; both call `viewChanged()`, which
  re-renders (fractal) or replays the dots (step mode). Zoom is clamped to 0.5x .. 1e12x of the initial scale.
- **Step mode:** `Chaos.stepper` produces jumps on the main thread. Dots are drawn incrementally on an offscreen layer canvas; every
  frame redraws background, layer and overlays (`drawStep`). The array `step.pts` (x, y, class triples) allows the layer to be rebuilt
  after zoom, pan or a colour change. Playing is a `requestAnimationFrame` loop that accumulates fractional jumps by speed and stops
  at 300 000 points. The **Show marks** checkbox (`#smarks`) skips the polygon outline, last-jump graphics and vertex discs.
- **View as IFS:** converts the game to maps `a = d = 1 - r`, `b = c = 0`, `(e, f) = r * target`, `p = 1 / total` and calls
  `IfsLab.load()`; refused when `forbid` is not empty.
- **Tab switching:** `switchTab(name)` toggles `hidden` on the three `<section id="view-...">` elements; `document` has one delegated click
  handler for `[data-open]` (load a polygon preset) and `[data-tab-go]` (go to a tab).

`main.js` does **not** use `Viewer`; it contains its own copy of the worker/zoom/pan code (see known limitations). Its `renderFractal()`
sends an IFS job (`Chaos.polygonToIfs(params)` plus `bounds`, so deep zoom works) when `forbid` is empty, and a polygon `params` job otherwise.

## 8. The IFS lab (`js/ifslab.js`, `js/viewer.js`)

### Viewer (`viewer.js`)

`new Viewer(canvas, statusElement)` bundles what the Polygon lab does inline: worker management, progressive rendering, wheel zoom,
drag pan and PNG export. The owner configures it by assigning:

| Member | Role |
|---|---|
| `getJob()` | returns the model part of a job (`{kind:'ifs', ifs:{maps}}`); the viewer adds `id`, `W`, `H`, `view`, `mode`, `total`, `seed` |
| `onDraw(ctx, viewer)` | optional overlay called after every redraw (used for the map boxes) |
| `onViewChange()` | optional; if set, zoom/pan/reset call it instead of re-rendering (used by step mode) |
| `display`, `points`, `colorMode` | settings used by `render()` and `redraw()` |
| `bounds` | attractor bounding box; when set it is sent with each job and enables deep zoom (null = plain rendering) |
| `interact` | optional `{down(p, e) -> bool, move(p, e), up(), hover(p) -> cursor}`; `down` returning true takes the mouse from panning |

Methods: `fit(bounds)` (set the home view to show a bounding box with 12 % margin), `resetView()`, `render()`, `schedule()` (debounced),
`redraw()`, `stop()` (cancel a running job; used when step mode takes over the canvas), `toPx(x, y)`, `toWorld(px, py)`, `png(name)`.
`fit(bounds, keepView)`: with `keepView` true only the home view changes, the current view stays.

### Draggable map boxes (`ifslab.js`)

An affine map is fixed by the images of three corners of the reference box (the frozen attractor bounds): A' (lower-left), B'
(lower-right) and D' (upper-left). `mapCorners` and `setFromCorners` convert both ways: `(a, c) = (B' - A') / w`, `(b, d) = (D' - A') / h`,
`(e, f) = A' - L(A)`. Grips: red B', green D', white C' (rotate and scale about A' by complex division of both edge vectors), dot at A' or
the body (move). `hit(p)` tests grips of all maps (last first), then bodies. While dragging, the reference box and view are frozen and
`viewer.bounds` is null (no deep zoom); table cells are refreshed (`refreshRow`), the overlay is redrawn and a normal render is
scheduled. On release `changed(true)` recomputes the bounds and keeps the user's view. Grips only exist in fractal mode with *Show maps* on.

### IFS lab state and flow

State: `ifs = { maps: [{a..f, p}], auto }`, `color`, `currentId`, `bounds`, `mode`, `step` and the user presets.

```
edit table cell -> ifs.maps[i][key] updated -> userChanged() -> changed()
changed(keepView): updateFacts() (contraction warnings) -> bounds = Chaos.ifsBounds(job) -> viewer.bounds = bounds
           -> viewer.fit(bounds, keepView) -> step mode ? stepReset() : viewer.render()
```

- **Switching maps off:** a map object may have `on: false` (absent = on). `isOn`, `activeIdx` and `allProbs` in `ifslab.js` are the helpers.
  `viewer.getJob()` passes only the maps that are on, with their probabilities renormalised over those maps (`ifsProbs` on the active subset), plus
  `ci` (the map's own class index) per map and `ifs.classes` (the number of table rows). The engine builds `state.cls` from them, so colour classes
  are stable when a map is switched off (without `ci` a map's class is its position). Bounds, deep zoom and the overlay reference box therefore describe
  the attractor of the maps that are on; a switched-off map is drawn as a dashed outline and gets no grips (`hit` skips it). If every map is off the job is one
  degenerate map (a single dot) and a warning is shown. The step-mode stepper only knows the active maps; `stepReset` stores `step.idx` (stepper index to table row)
  and `stepOnce` translates `r.j`, so dots, log and status use table numbers. The toggle (`[data-tog]`) rebuilds the table and calls `changed(true)`; it does not
  reset the preset menu to "custom".
- **Contraction check:** the largest singular value of the linear part, `sigma = sqrt((S + sqrt(S^2 - 4 D^2)) / 2)` with
  `S = a^2 + b^2 + c^2 + d^2`, `D = a d - b c`. A map with `sigma >= 1` produces a warning.
- **Map overlay (`drawOverlay`):** draws the dashed bounding box and, for each map, the image of the box's corners as a filled,
  outlined, numbered quadrilateral in the map's colour.
- **Step mode:** same design as the polygon step mode, with `Chaos.ifsStepper`, an editable start point, numbered first 12 points,
  an on-page log of the last 8 jumps and the **Show marks** checkbox (`#imarks`). On every reset the view is fitted to the union of the
  attractor bounds, the start point and the images of the start point under all maps, so that the early jumps are visible.
- **Entry points:** `IfsLab.load(maps, description, colour)` (used by "View as IFS"), and a delegated click handler for
  `[data-open-ifs]`.

## 9. Tutorial and diagrams

The Tutorial is static HTML in `<section id="view-tutorial">`. Dynamic content is requested with data attributes and filled by
`Diagrams.build()` at start-up:

| Attribute | Result |
|---|---|
| `data-diagram="rule"` | SVG: first six jumps of a triangle game, with a table |
| `data-diagram="emerge"` | four canvases with 50, 500, 5 000 and 100 000 points |
| `data-diagram="selfsim"` | SVG: three half-scale copies of a triangle |
| `data-diagram="affine"` | SVG: unit square and its image under an affine map |
| `data-ratios="0.3,0.5,..."` | thumbnails of a triangle with each `r` |
| `data-presets="id1,id2,..."` | thumbnails of polygon presets with an "Open in lab" button (`data-open`) |
| `data-ifs="id1,id2,..."` | thumbnails of IFS presets with an "Open in lab" button (`data-open-ifs`) |

Thumbnails are 380 x 380 canvases (shown at 190 px) rendered synchronously on the main thread with the same engine and renderer
(`drawDensity`, `drawIfs`). Start-up therefore does several hundred thousand iterations per thumbnail; this is imperceptible on
current machines.

## 9a. Languages (`js/i18n.js`, `js/lang-*.js`)

The app is bilingual (English default, Hungarian) with a switch in the header (`EN | HU`, `[data-lang]` buttons). The choice is stored in
`localStorage` (`chaosgame.lang`); the first visit uses the browser language (`hu*` gives Hungarian, anything else English).
Everything works from `file://`: the dictionaries are plain scripts, not JSON files.

Three kinds of text, three mechanisms:

| Text | Mechanism | Where the English / Hungarian text lives |
|---|---|---|
| Static page (Tutorial, labels, buttons, tooltips) | `data-i18n="key"` replaces the element's `innerHTML`; `data-i18n-title="key"` replaces its `title` | English: **in `index.html` itself** (read once by `I18n.init()` and stored as the English dictionary). Hungarian: `lang-hu.js` |
| Text built by the scripts (status lines, messages, facts, diagram captions) | `I18n.t('key', {name: value})` with `{name}` placeholders | `lang-en.js` and `lang-hu.js` |
| Preset data (names, descriptions, group names) | `I18n.presetName(p)`, `presetDesc(p)`, `groupName(g)`; fall back to the English data | Hungarian only, in `lang-hu.js` as `preset.<id>.name`, `preset.<id>.desc`, `group.<group>` |

Keys of the static page are numbered per area (`tut.N`, `pol.N`, `ifs.N`, plus `footer` and `btn.play`); the number has no meaning, only
uniqueness does. A missing Hungarian key falls back to English, then to the key itself. `I18n.missing('hu')` in the browser console lists
the keys that have no Hungarian text (presets are not covered; compare `preset.<id>.*` by hand).

Flow of a language change (`I18n.setLang`): store the choice, set `<html lang>`, mark the active button, re-apply all `data-i18n` elements,
then call every function registered with `I18n.onChange`. Each lab registers one that rebuilds what the HTML mechanism cannot reach: the preset
menu and description (`fillPresetSelect`/`fillSelect` + `showDesc`), the rule check boxes, the facts box, the table's button titles, the status
line (the last frame is kept: `lastFrame`, `Viewer._lastF`), the step-mode text and log, and the play button. The Polygon lab also calls
`Diagrams.build()` again (it clears every diagram host first, so it can run repeatedly). `I18n.start()` runs the same sequence once at start-up.

Notes: numbers in generated text go through `I18n.num(x, digits)` (decimal comma in Hungarian); the input boxes use the browser's own format.
The IFS lab step log stores raw numbers (`{n, j, fx, fy, x, y}`) and formats them when drawn, so it can be shown in either language. A game
sent from the Polygon lab to the IFS lab carries its description as a function (`IfsLab.load(maps, descFn, colour)`) for the same reason.
User presets keep an empty `desc` when the user gave none; `presetDesc` then shows the translated "My own preset." Names the user typed
are never translated.

## 10. Data formats

### Polygon preset (`PRESETS`)

```js
{ id: 'sierpinski', group: 'Classic', name: 'Sierpinski triangle', color: 'last',   // 'density' | 'last' | 'two'
  desc: 'Short description shown in the panel.',
  params: { n: 3, r: 0.5, rotation: 0, midpoints: false, center: false, forbid: [] } }
```

### IFS preset (`IFS_PRESETS`)

```js
{ id: 'ifs-fern', group: 'Nature', name: 'Barnsley fern', color: 'last', desc: '...',
  maps: [ [a, b, c, d, e, f, p], ... ] }      // optional: auto: true
// user presets and exports may carry an 8th number per row: 0 = the map is switched off (rows without it are on)
```

### User presets (localStorage and export files)

Same shapes plus `id` (`user-<timestamp>` / `uifs-<timestamp>`). Export files are JSON:

```json
{ "app": "chaos-game-lab", "presets": [ { "id": "...", "name": "...", "desc": "...", "color": "last", "params": {...} } ] }
{ "app": "chaos-game-lab-ifs", "presets": [ { "id": "...", "name": "...", "color": "last", "auto": false, "maps": [[...]] } ] }
```

Imports accept either that object or a bare array. Every imported entry is validated (`sanitize` for polygon params:
`n` 3..12, `r` 0.01..0.99, offsets within `0..n-1`; `sanitizeMaps` for IFS: 1..12 rows of at least 6 finite numbers). Invalid entries are skipped;
names and descriptions are truncated. Imported data is never evaluated as code.

## 11. Design decisions and trade-offs

| Decision | Reason | Cost |
|---|---|---|
| Plain scripts + globals | `file://` compatibility, zero tooling | Load order matters; no encapsulation between files except the IIFEs |
| Worker from Blob of the engine source | One copy of the algorithms; works from `file://` | Engine code must be self-contained; no minifier |
| Density buffers, log scaling | Smooth, glowing look; independent of point count | Two `Float32Array`s per canvas pixel; averaged class colours blur where classes overlap |
| One walker in one worker | The chaos game is inherently sequential; a single JS loop handles millions of points per second | No multi-worker speed-up; a single seed per render |
| Progressive frames | The UI shows something within milliseconds | Each frame copies both buffers (about 5 MB at 800 x 800) |
| Presets as data | Easy to extend without logic changes | Preset list is global and in-memory |
| Step mode on the main thread | Small numbers of jumps; needs per-jump information | Capped at 300 000 points |
| Fixed 800 x 800 canvas, CSS-scaled | Simple coordinate mapping | No HiDPI sharpening; PNG export is 800 x 800 |

## 12. Known limitations and technical debt

1. **Duplicated viewer code:** `main.js` contains its own worker/zoom/pan/redraw code while the IFS lab uses `Viewer`. Migrating the
   Polygon lab to `Viewer` would remove about 100 lines and make later features (e.g. HiDPI, resolution choice) one-place changes.
   The polygon lab's step mode would use `viewer.onViewChange`, as the IFS lab does.
2. **No automated tests.** Verification is manual plus the Node smoke test in [development.md](development.md#4-testing).
3. **Class colours are averaged**, so overlapping classes blend (visible with overlapping copies, e.g. r < 0.5 on a triangle).
4. **Duplicated preset UI code:** save/delete/export/import exist twice (polygon: `main.js`, IFS: `ifslab.js`) with different formats.
5. **Native dialogs** (`prompt`, `confirm`, `alert`) are used for naming and confirmations.
6. **No supersampling / anti-aliasing:** pixels are nearest-neighbour hits. Deep zoom is exact only for IFS and restriction-free polygon games, and can report `limited` for strongly overlapping systems.
7. **`localStorage` on `file://`** is keyed per browser and per file origin; behaviour differs between browsers (hence export/import).
8. **Accessibility:** controls have labels and tooltips, but the canvas pictures have no text alternative and there is no keyboard
   zoom/pan.
9. **Limits:** 3..12 polygon vertices, 1..12 IFS maps, one 800 x 800 canvas per lab.
