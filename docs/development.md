# Development guide

How to set up, run, debug, test, change and release Chaos Game Lab.

## 1. Prerequisites

| Tool | Needed for | Required? |
|---|---|---|
| A current browser (Chrome, Edge or Firefox) | running and debugging | yes |
| A text editor | editing | yes |
| git | version control | yes |
| Node.js (v18 or newer; developed with v22) | syntax checks and engine smoke tests | optional |
| Python 3 | `python -m http.server` as a throw-away static server | optional |

There is **nothing to install** for the project itself: no `npm install`, no virtual environment.

```powershell
git clone <repository-url> chaos-game
cd chaos-game
```

## 2. Running the app

**Normal way (what students do):** double-click `index.html`.

**For development**, `file://` works for everything the app does, but a local server is convenient for the browser DevTools and for
tools that cannot open local files:

```powershell
python -m http.server 8790 --bind 127.0.0.1
```

then open <http://127.0.0.1:8790/index.html>. Stop the server with Ctrl+C (or by killing the process listening on that port).
Use a port that is free on your machine.

Always test the final result at least once by double-clicking `index.html` as well, because a server hides `file://` problems
(the Blob worker, `localStorage`, file import). Only plain scripts and relative URLs may be used.

OneDrive note: if the repository lives in a OneDrive-synced folder, git's `.git` directory can be corrupted or locked by the sync
client. Prefer a folder outside OneDrive (this project is developed in `C:\dev\chaos-game`) and push to the remote regularly.

## 3. Coding conventions

- **No modules, no build:** every script is a classic `<script>`; share things through the documented globals only
  (see [architecture.md](architecture.md#4-modules-load-order-and-globals)). New files go into `index.html` in dependency order.
- **No external libraries and no network access at run time.** If you ever need one, copy it into the repository.
- **Engine code is self-contained** (see the worker note in the architecture document): inside `chaosEngine()` and `chaosWorkerMain()`
  use no globals other than the language built-ins.
- **Style:** two-space indentation, single quotes, semicolons, `'use strict'`. `engine.js` uses `const`/`let`; the UI files use `var` and
  function declarations. Keep functions short and comment *why*, not *what*. Each file starts with a header comment that says what it is for.
- **UI text exists in English and Hungarian** (see [architecture.md](architecture.md#9a-languages-jsi18njs-jslang-js)); never put a visible string into the code without a key. Every control has a `title` tooltip or a hint text. Students never edit code, so a feature that cannot be
  reached from the UI does not exist for them.
- **IDs:** Polygon-lab elements use plain ids (`#n`, `#r`, `#stepPlay`, ...); IFS-lab elements are prefixed with `i` (`#ipreset`, `#istepPlay`, ...).
- **No frameworks for state:** each lab keeps a few variables and re-reads or re-writes the DOM by hand. Follow the existing flow
  (change a variable, call `userChanged()`/`changed()`, which updates facts and re-renders).
- Never evaluate imported data; validate and copy fields explicitly (see `sanitize`, `sanitizeMaps`).

## 4. Testing

There is no automated test suite or CI yet. Use the following layers.

### 4.1 Syntax check (fast, always)

```powershell
foreach ($f in Get-ChildItem js\*.js) { node --check $f.FullName }
```

### 4.2 Engine smoke tests (Node)

`engine.js` exports `Chaos` when loaded by Node, so the maths can be tested without a browser. Example:

```powershell
node -e "const {Chaos}=require('./js/engine.js'); console.log(Chaos.analyze({n:3,r:0.5,forbid:[]}).dimension.toFixed(4)); console.log([3,4,5,6,7,8].map(n=>Chaos.touchRatio(n).toFixed(4)).join(' '))"
```

Expected: `1.5850` and `0.5000 0.5000 0.6180 0.6667 0.6920 0.7071`. Useful checks to add in a test file:

- polygon: `analyze()` dimensions of the carpet (ln 8 / ln 3 = 1.8928), Vicsek (1.4650), hexaflake (1.7712);
- IFS: `ifsProbs(sierpinskiMaps, true)` returns thirds; `ifsBounds()` of the Sierpinski maps is about `x in [0, 1]`, `y in [0, 0.866]`;
- determinism: two `createState`/`simulate` runs with the same seed give identical `dens` buffers;
- deep zoom: `createIfsState(ifs, {cx: 0, cy: 0, sc: 4e8}, 800, 800, 0, 1, Chaos.ifsBounds(ifs))` on the Sierpinski maps gives a state with `zw`
  (`zw.limited === false`) whose density buffer still has lit pixels after `simulate(state, 200000)` (the view is centred on a corner of the triangle,
  which is on the attractor; a view on a hole would legitimately stay empty).

### 4.3 Manual regression checklist (browser)

Run after every change that touches the engine, renderer or UI. Open the app from disk and from a server if you changed loading code.

1. Console has **no errors** on load (DevTools, F12) and while using every tab.
2. **Tutorial:** all diagrams and thumbnails appear (rule, emerge, selfsim, affine, ratios, preset and IFS thumbnails); "Open in lab" buttons
   load the right preset and switch tab.
3. **Polygon lab:** each preset renders; changing n, r, rotation, midpoints, centre, rules re-renders; *Touch* and quick-r buttons work;
   the facts box shows 1.585 for the Sierpinski triangle; the rule warning appears when all offsets are forbidden.
4. **Display:** colour map, gamma, brightness update instantly; *Colour by* recomputes; *Points* recomputes.
5. **View:** wheel zoom (deep zoom: the fractal is recomputed, test Sierpinski at x1e8 and the dragon at any zoom), drag, *Reset view*; *Save PNG* downloads an 800 x 800 image.
   IFS lab: drag a box grip (move, red, green, white) and check the table follows and the picture updates on release.
6. **Step mode (both labs):** Step, +10, Play/Pause, Reset, speed; *Show marks* hides all construction marks; zoom/pan keeps the dots.
   (In the IFS lab the box grips and their hint line are hidden in step mode.)
7. **IFS lab:** switching a map off/on (round button) removes/restores its part of the picture, keeps the other colours, shows the dashed outline and
   the "switched off" note, and step mode never picks it; every preset renders; editing a number updates the picture; add/remove map; automatic probabilities locks the p column;
   `a = 1.1` shows the warning; *Show maps* overlay matches the maps; step mode shows P0 at the chosen start and the log.
8. **Bridge:** Polygon lab to *View as IFS* creates the right number of maps; refused with a rule active.
9. **Presets:** save, delete, export, import (both labs); reload the page and check persistence.
10. **Languages:** switch EN and HU on every tab and in step mode; nothing stays in the old language (labels, tooltips, preset menu and description,
    facts, status line, step log, tutorial thumbnails); `I18n.missing('hu')` in the console returns `[]`; reload and check that the choice is remembered.
11. **Fallback:** temporarily make `ensureWorker()` in `main.js` and `Viewer._ensureWorker` in `viewer.js` throw (inside their `try`), reload, and confirm both labs
    still render on the main thread. Revert afterwards.

### 4.4 Using the Claude browser pane

If you verify with an in-app browser pane that cannot open `file://` pages, serve the folder with `python -m http.server` as above, then
stop the server afterwards.

## 5. Debugging tips

- **Blank picture:** check the console. Common causes: a typo in a script (a syntax error stops *all* following scripts), a wrong script order,
  or an id that no longer exists in `index.html` (`$('#x')` returns `null`, then `.addEventListener` throws at start-up).
- **Worker problems:** an exception inside the worker appears as a worker error, which switches the app to the main-thread fallback. To debug engine
  code, call `Chaos` directly in the page console, for example
  `var s = Chaos.createState({n:3,r:.5,rotation:0,midpoints:false,center:false,forbid:[]},{cx:0,cy:0.25,sc:300},800,800,1,1); Chaos.simulate(s,1e6)`.
- **Something is stale after an edit:** hard-reload (Ctrl+F5); browsers cache scripts aggressively.
- **Frames from an old job appear:** check that you compare `f.id` with the latest job id and that the worker receives `{cmd:'stop'}` when a custom mode
  takes over.
- **Performance:** the dominant costs are the simulation loop (about 5 to 20 M points per render) and `Render.toImage` (one pass over 640 000 pixels per frame).
  Deep zoom adds the plan computation (`ifsZoomPlan`, capped at 3 M visited words) to the first frame of every zoom step. Lower `ui.points` defaults or the maximum batch size (`batch * 2` cap in `chaosWorkerMain`) to trade smoothness for speed.

## 6. Release and distribution

This describes the intended procedure (GitHub Pages plus an offline ZIP). The Pages site and the releases have **not been set up yet**; do it once, then repeat per release.

### Git workflow

- `main` is always releasable (the app works from `index.html`).
- Commit messages: a short imperative subject line, a blank line, then bullet points of the notable changes (see `git log`). The maintainer commits and pushes manually.
- Do not commit generated PNGs or exports (they are in `.gitignore`).
- Tag releases `vMAJOR.MINOR.PATCH`, for example `git tag v0.3.0`.

### Publishing with GitHub Pages

1. Make the repository public (students need no account).
2. GitHub, *Settings*, *Pages*: deploy from the branch `main`, folder `/ (root)`.
3. Share `https://<user>.github.io/<repository>/`. Because the app is plain static files it works unchanged.

### Offline ZIP for classrooms

Create a ZIP of the tracked files only:

```powershell
git archive --format=zip --prefix=chaos-game/ -o chaos-game-v0.3.0.zip HEAD
```

Attach it to a GitHub Release. Tell students to **extract before opening** `index.html` (Windows marks downloaded ZIPs and does not run code from inside the ZIP preview).
If you do not want the documentation in the student ZIP, add the line `docs export-ignore` to a `.gitattributes` file in the repository root.

### Pre-release checklist

1. Run the checks in [4](#4-testing) (syntax, smoke tests, manual checklist).
2. Update `README.md` and the documents in `docs/` ([7](#7-documentation-upkeep)).
3. Commit, tag, push, create the release and the ZIP; open the live Pages URL once to confirm it works.

## 7. Documentation upkeep

| If you change... | update... |
|---|---|
| a control, button or workflow visible to students | [user-guide.md](user-guide.md) and, if needed, the Tutorial text in `index.html`, **plus the Hungarian text in `lang-hu.js`** |
| any visible text | `index.html` (`data-i18n`) or `lang-en.js`, **and** `lang-hu.js`; run `I18n.missing('hu')` |
| the engine API, worker messages, state fields, file formats | [architecture.md](architecture.md) (sections 5, 6, 10) |
| script order, globals, file names | [architecture.md](architecture.md) (sections 3, 4) and `README.md` |
| how to run, test or release | this file |
| you add a recurring modification pattern | [extending.md](extending.md) |

The architecture document deliberately quotes no line counts. Before a release re-read it against the code: function names, state fields,
worker messages (job and frame), element ids and file formats are the parts that drift.
