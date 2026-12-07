# Chaos Game Lab

An interactive, offline teaching tool for the **chaos game**: a built-in tutorial with
live diagrams, plus a visualizer where every parameter can be changed from the UI.

## Run

Double-click `index.html`. No server, no installation, no internet needed.
(Tested in Chrome / Edge; Firefox works too.)

## Features

- **English and Hungarian** interface, switch in the header (`EN | HU`); the choice is remembered.
- **Tutorial** tab: the rule, order from randomness, the effect of the jump ratio,
  self-similarity and dimension, polygons with extra points, restriction rules.
- **Polygon** tab: number of vertices, jump ratio, rotation, midpoints / centre,
  restriction rules, colour modes, colour maps, zoom into the fractal itself (deep zoom, without restriction rules), pan, step-by-step mode, PNG export.
- **Presets**: built-in dictionary of famous examples; save your own, export / import as JSON.
- **IFS lab**: a table of affine maps (a-f) with probabilities, automatic probabilities, contraction warnings,
  an overlay showing how every map transforms the picture, boxes you can drag to edit the maps visually, deep zoom, a step-by-step mode with an editable start point and a jump log, and presets (fern, dragon, tree, Koch, carpet, ...).
- **View as IFS** button in the Polygon lab converts a polygon game into its table of maps.

## Documentation

See [`docs/`](docs/README.md): [user guide](docs/user-guide.md), [architecture](docs/architecture.md),
[development guide](docs/development.md) and [extending the project](docs/extending.md).

## Layout

```
docs/             user guide and technical documentation
index.html        page + tutorial text
css/style.css
js/i18n.js        language switch (English / Hungarian)
js/lang-en.js     English texts built by the scripts
js/lang-hu.js     Hungarian texts
js/engine.js      chaos game + IFS engine (also runs inside the Web Worker)
js/viewer.js      canvas with progressive rendering, zoom, pan, mouse hooks (IFS lab)
js/ifslab.js      IFS lab UI (map table, draggable boxes, step mode)
js/render.js      density buffer -> colours
js/presets.js     the preset dictionaries (polygon and IFS)
js/diagrams.js    live diagrams for the tutorial
js/main.js        UI wiring
```

Plain `<script>` files only (no ES modules, no fetch) so that everything works from `file://`.

## License

MIT License, Copyright (c) 2026 István Szatmári. See `LICENSE`.
