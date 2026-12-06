# Chaos Game Lab

An interactive, offline teaching tool for the **chaos game**: a built-in tutorial with
live diagrams, plus a visualizer where every parameter can be changed from the UI.

## Run

Double-click `index.html`. No server, no installation, no internet needed.
(Tested in Chrome / Edge; Firefox works too.)

## Features (v0.1 - polygon chaos game)

- **Tutorial** tab: the rule, order from randomness, the effect of the jump ratio,
  self-similarity and dimension, polygons with extra points, restriction rules.
- **Polygon** tab: number of vertices, jump ratio, rotation, midpoints / centre,
  restriction rules, colour modes, colour maps, zoom and pan, step-by-step mode, PNG export.
- **Presets**: built-in dictionary of famous examples; save your own, export / import as JSON.
- **IFS** tab: planned (Barnsley fern, dragon curve, ...).

## Layout

```
index.html        page + tutorial text
css/style.css
js/engine.js      chaos game engine (also runs inside the Web Worker)
js/render.js      density buffer -> colours
js/presets.js     the preset dictionary
js/diagrams.js    live diagrams for the tutorial
js/main.js        UI wiring
```

Plain `<script>` files only (no ES modules, no fetch) so that everything works from `file://`.

## License

MIT, see `LICENSE`.
