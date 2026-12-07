# Extending the project

Recipes for the most common modifications, followed by a backlog of ideas. Read [architecture.md](architecture.md) first.
After every change run the checklist in [development.md](development.md#43-manual-regression-checklist-browser).

## 1. Add a polygon preset

Edit `js/presets.js`, append an object to `PRESETS`:

```js
{ id: 'my-pentagon', group: 'Restriction rules', name: 'Pentagon, no +2', color: 'last',
  desc: 'Golden-ratio jumps; the vertex two places after the previous one is forbidden.',
  params: { n: 5, r: 0.6180339887, rotation: 0, midpoints: false, center: false, forbid: [2] } }
```

- `id` must be unique; `group` creates a new drop-down group if the name is new.
- For `n = 4`, use `rotation: 45` to get an upright square (vertex 0 is at the top, so 0 gives a diamond).
- To show it in the Tutorial, add its id to a `data-presets="..."` list in `index.html`.
- Try it in the lab first: unknown combinations may give an empty or very dim picture (for example only opposite vertices allowed confines
  the walk to a diagonal line).

## 2. Add an IFS preset

Append to the array in `IFS_PRESETS` (also `js/presets.js`). A map row is `[a, b, c, d, e, f, p]`:

```js
{ id: 'ifs-my', group: 'Curves', name: 'My curve', color: 'last', desc: '...',
  maps: [[0.5, 0, 0, 0.5, 0, 0, 0.5], [0.5, 0, 0, 0.5, 0.5, 0.5, 0.5]] }
```

- Probabilities are rescaled to sum to 1; use `auto: true` to compute them from `|det|` instead.
- Check that every map is contractive (the lab shows a warning otherwise). Deep zoom and the draggable boxes work for every IFS preset without extra code.
- Rotation by angle `t` and scale `s`: `a = d = s cos t`, `b = -s sin t`, `c = s sin t`.
- To list it in the Tutorial, add its id to `data-ifs="..."`.

## 3. Add a colour map

In `js/render.js` add an entry to `MAPS` with two or more hex stops (dark to bright works best on the dark background):

```js
sunset: ['#0b0620', '#5c1a6b', '#c03a5a', '#f59e42', '#fff3c4'],
```

It appears automatically in both colour-map drop-downs (they are filled from `Render.names`). The look-up table is built on first use.

## 4. Add a colour mode

Colour modes are numbers: 0 density, 1 last choice, 2 choice two steps back. To add, for instance, "choice three steps back":

1. `engine.js`: keep `prev3` in the state of both `simulate` and `simulateIFS` (and initialise it in `createState`/`createIfsState`), and add
   `else if (mode === 3) hue[i] += 0.12 + 0.88 * ... / denom;` next to the existing branches.
2. `render.js`: nothing, as long as the mode uses the class-value path (any mode other than 0).
3. `index.html`: add an `<option>` to `#color` and `#icolor`.
4. `main.js` (`colorIndex`) and `ifslab.js` (`changed`, where `viewer.colorMode` is set): map the option value to the number 3.
5. Step-mode dot colours use the last choice only; extend them if you want the mode shown there too.

## 5. Add a restriction rule type (polygon lab)

Rules are evaluated only in `buildAllowed()` (engine). To add a new rule kind (for example "never the vertex that was chosen two steps
ago"), note that the current precomputed table depends on *one* previous choice. A rule over two previous choices needs
`table[prev2][prev]` or a rejection loop in `simulate`/`generate`/`stepper`. Keep all three in sync and extend `analyze()` if it affects the dimension.
Add UI in the "Restriction rule" panel and put the new field into `params`, `DEFAULTS`, `sanitize()`, `applyPreset()` and the preset format.

## 6. Add or change tutorial content

- Text: edit the `<section id="view-tutorial">` block in `index.html`. Sections are `<h2><span class="num">N</span>Title</h2>`; renumber by hand.
- Math: plain HTML with the `.math` class and entities (`&times;`, `&minus;`, `&frac12;`, `&prop;`); `.formula` is the highlighted box.
- Live content: place `<div data-diagram="...">`, `data-ratios`, `data-presets` or `data-ifs` inside a `<figure>`.
- New diagram type: add a builder function in `diagrams.js` and one `else if` branch in `build()`.
- Buttons that jump into a lab: `data-open="polygon-preset-id"`, `data-open-ifs="ifs-preset-id"`, `data-tab-go="polygon|ifs|tutorial"`.

## 7. Add a new tab (a new lab)

1. `index.html`: add a button `<button data-tab="name">` in `<nav>`, a `<section id="view-name" hidden>`, and `<script src="js/name.js">` after `main.js`.
2. `main.js`: add `'name'` to the array in `switchTab()`.
3. Write `js/name.js` as an IIFE. Reuse `Viewer` for a density canvas (set `getJob`, `onDraw`, `onViewChange` as needed; set `viewer.bounds` to enable deep zoom for IFS jobs and `viewer.interact` for your own mouse handling). Use unique element ids (prefix them).
4. Style it in `style.css`; reuse `.panel`, `.stage`, `.toolbar`, `.row`, `.btns`, `.checks`.
5. Document it in the user guide and the architecture document.

## 8. Add a new fractal family (a new "kind" of simulation)

The engine and the pipeline are designed for density pictures, so any system that produces points in the plane fits (for example strange
attractors such as Clifford or de Jong maps). Escape-time sets (Mandelbrot, Julia) are per-pixel instead of per-point and need a different
buffer; see the note at the end.

For a point-based family, for example `kind: 'attractor'`:

1. **Engine:** inside `chaosEngine()` add `createAttractorState(model, view, W, H, colorMode, seed)` that returns a state with the same
   `W, H, cx, cy, sc, dens, hue, mode, done` fields and `kind: 'attractor'`, and `simulateAttractor(state, count)` that updates those buffers.
   Dispatch it at the top of `simulate()` (`if (s.kind === 'attractor') return simulateAttractor(s, count);`) and add the new functions to the returned API.
2. **Worker:** in `chaosWorkerMain` choose the creator by `m.kind` (add a branch next to the `'ifs'` one). Make the same choice in `Viewer._runLocal` and in
   `main.js` `runLocal`, because the fallback runs the same code on the main thread.
3. **Model and bounds:** provide a bounds function like `ifsBounds` so the view can be fitted. Deep zoom (`zw`, `bounds`) is specific to affine maps; a new family
   zooms only by recomputing at the new view unless it gets its own plan.
4. **UI:** a new tab (section 7) with a `Viewer`; `getJob()` returns `{kind: 'attractor', model: {...}, ...}`.
5. **Presets:** a new array in `presets.js` and a preset drop-down like the IFS lab.
6. Add engine smoke tests and update the documents.

Escape-time fractals: the buffer is "iteration count per pixel", computed by looping over pixels instead of over random jumps. Add a second
state kind with its own `simulate`-like function that processes rows/blocks per batch, and let `Render.toImage` accept a different mapping for it
(for example a smooth-colouring formula and a cyclic colour map).

## 9. Change the canvas resolution

The canvases are `width="800" height="800"` in `index.html` and are scaled by CSS. The size is also used as `W`, `H` in `main.js` and read from the
canvas in `Viewer`. To offer other resolutions, expose `W`/`H` as settings and recreate the buffers and the offscreen step layers when they change.
The number of points should scale with the pixel count to keep the same smoothness.

## 10. Merge the Polygon lab onto `Viewer` (recommended refactoring)

`main.js` duplicates what `Viewer` does. Steps:

1. Create `var viewer = new Viewer($('#canvas'), $('#status'))`; set `viewer.getJob` to the same decision as `renderFractal()` in `main.js` (an IFS job from
   `Chaos.polygonToIfs(params)` when there are no rules, otherwise `{ params: clone(params) }`), `viewer.bounds` (null when rules are present),
   `viewer.colorMode`, `viewer.points`, `viewer.display`.
2. Replace `renderFractal`, `scheduleRender`, `onFrame`, `redraw`, the worker code and the zoom/pan handlers with `viewer.render()`, `viewer.schedule()`, `viewer.redraw()`.
3. Fit the home view with `viewer.fit({minx:-1.15, maxx:1.15, miny:-1.15, maxy:1.15})`; use `viewer.view`/`toPx` in `drawStep`.
4. Set `viewer.onViewChange` in step mode exactly like `ifslab.js`'s `setMode`.
5. Delete the old code and run the whole checklist.

## 11. Texts and languages

**Change or add a visible text.**

- Static HTML: write the English text in `index.html` on an element with `data-i18n="area.N"` (use a new, unused number; for a title use
  `data-i18n-title`), then add `'area.N': '...'` to `lang-hu.js`. Keep inline tags (`<b>`, `<span class="math">`, entities) identical.
  A label that contains an `<input>` needs its text in its own `<span data-i18n>`, because the whole `innerHTML` is replaced.
- Text built in a script: add the key to `lang-en.js` and `lang-hu.js` and use `I18n.t('key', { name: value })`. If the text is shown
  persistently (status line, facts), make sure the lab's `I18n.onChange` handler rebuilds it.
- Preset: add `preset.<id>.name`, `preset.<id>.desc` (and `group.<name>` for a new group) to `lang-hu.js`.

**Add a language** (for example German, code `de`):

1. Create `js/lang-de.js` with `I18n.add('de', { ... })`, copying the keys of `lang-hu.js` (a missing key falls back to English).
2. `i18n.js`: add `'de'` to `LANGS`; in `init()` adapt the browser-language detection if you want it to be chosen automatically; in `num()` set the decimal separator.
3. `index.html`: load the new script after `lang-hu.js` and add `<button data-lang="de">DE</button>` to the `.lang` box in the header.
4. The user guide and the Tutorial are separate documents/texts: translate `docs/user-guide.md` into a new file if needed.

## 12. Backlog ideas

| Idea | Notes |
|---|---|
| More fractal families | Strange attractors, Newton and escape-time fractals (see section 8) |
| Animated zoom or parameter sweeps (GIF/MP4 export) | A `requestAnimationFrame` loop that sweeps `r`; recording needs `MediaRecorder` on the canvas |
| Deep zoom for restriction rules | Needs a plan over (previous choice, word) pairs; today the rules fall back to plain, grainy zooming |
| Higher quality output | Supersampling (render at 2x and downscale), PNG at user-chosen resolution |
| Share a configuration as a link | Encode `params` or `maps` in the URL hash and restore on load |
| Randomised experiments | "Random preset" button; "perturb the maps" slider |
| Parameter explanations in the UI | Inline help panels linked to tutorial sections |
| Automated tests | A `tests/` folder run with `node --test`, plus a Playwright smoke test against `index.html` |
| More languages / translated user guide | Section 11; the user guide is available in English only |
| Tutorial exercises with solutions | A hidden "show solution" section per exercise |
| Accessibility | Keyboard zoom/pan, text alternatives for pictures, a high-contrast theme |
| Unify preset UI | A shared preset-manager module for both labs |
