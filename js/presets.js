/*
 * presets.js - the built-in dictionary of examples.
 * Add a new example by adding an object to this list. "forbid" is a list of forbidden
 * offsets relative to the previous vertex (see engine.js). "color" is 'density',
 * 'last' or 'two'.
 */
var PRESETS = [
  // --- Classic -------------------------------------------------------------
  { id: 'sierpinski', group: 'Classic', name: 'Sierpinski triangle', color: 'last',
    desc: 'Three vertices, jump half-way. The famous triangle appears out of pure randomness.',
    params: { n: 3, r: 0.5, rotation: 0, midpoints: false, center: false, forbid: [] } },
  { id: 'triangle-fat', group: 'Classic', name: 'Triangle, r = 0.3 (filled)', color: 'density',
    desc: 'Small jumps: the three copies overlap, so the whole triangle fills in.',
    params: { n: 3, r: 0.3, rotation: 0, midpoints: false, center: false, forbid: [] } },
  { id: 'triangle-dust', group: 'Classic', name: 'Triangle, r = 0.7 (dust)', color: 'last',
    desc: 'Big jumps: the copies are separated, leaving a cloud of dust (dimension below 1).',
    params: { n: 3, r: 0.7, rotation: 0, midpoints: false, center: false, forbid: [] } },
  { id: 'square-fill', group: 'Classic', name: 'Square, r = 0.5 (no fractal)', color: 'density',
    desc: 'Four half-size copies exactly tile the square, so nothing fractal appears.',
    params: { n: 4, r: 0.5, rotation: 45, midpoints: false, center: false, forbid: [] } },

  // --- Polygons with extra points -----------------------------------------
  { id: 'carpet', group: 'Polygons + extra points', name: 'Sierpinski carpet', color: 'last',
    desc: 'Square corners plus edge midpoints (8 targets), jump 2/3 of the way.',
    params: { n: 4, r: 2 / 3, rotation: 45, midpoints: true, center: false, forbid: [] } },
  { id: 'vicsek', group: 'Polygons + extra points', name: 'Vicsek fractal', color: 'last',
    desc: 'Square corners plus the centre (5 targets), jump 2/3 of the way.',
    params: { n: 4, r: 2 / 3, rotation: 45, midpoints: false, center: true, forbid: [] } },
  { id: 'pentaflake', group: 'Polygons + extra points', name: 'Pentaflake', color: 'last',
    desc: 'Pentagon, jump by the golden ratio 0.618 so the copies just touch.',
    params: { n: 5, r: 0.6180339887, rotation: 0, midpoints: false, center: false, forbid: [] } },
  { id: 'hexaflake', group: 'Polygons + extra points', name: 'Hexaflake', color: 'last',
    desc: 'Hexagon plus its centre (7 targets), jump 2/3 of the way.',
    params: { n: 6, r: 2 / 3, rotation: 0, midpoints: false, center: true, forbid: [] } },
  { id: 'heptaflake', group: 'Polygons + extra points', name: 'Heptagon, touching copies', color: 'last',
    desc: 'Seven vertices; r chosen so that neighbouring copies just touch.',
    params: { n: 7, r: 0.6920, rotation: 0, midpoints: false, center: false, forbid: [] } },
  { id: 'octagon', group: 'Polygons + extra points', name: 'Octagon, touching copies', color: 'last',
    desc: 'Eight vertices; r chosen so that neighbouring copies just touch.',
    params: { n: 8, r: 0.7071, rotation: 0, midpoints: false, center: false, forbid: [] } },

  // --- Restriction rules ---------------------------------------------------
  { id: 'square-no-repeat', group: 'Restriction rules', name: 'Square, no repeat', color: 'last',
    desc: 'r = 0.5, the same vertex may not be chosen twice in a row.',
    params: { n: 4, r: 0.5, rotation: 45, midpoints: false, center: false, forbid: [0] } },
  { id: 'square-no-next', group: 'Restriction rules', name: 'Square, no +1 vertex', color: 'last',
    desc: 'r = 0.5, the vertex right after the previous one (counter-clockwise) is forbidden.',
    params: { n: 4, r: 0.5, rotation: 45, midpoints: false, center: false, forbid: [1] } },
  { id: 'square-no-opposite', group: 'Restriction rules', name: 'Square, no opposite vertex', color: 'last',
    desc: 'r = 0.5, the vertex diagonally opposite the previous one is forbidden. A hole opens in the middle.',
    params: { n: 4, r: 0.5, rotation: 45, midpoints: false, center: false, forbid: [2] } },
  { id: 'pentagon-no-neighbour', group: 'Restriction rules', name: 'Pentagon, no neighbours', color: 'last',
    desc: 'Golden-ratio jumps; neither neighbour of the previous vertex may be chosen.',
    params: { n: 5, r: 0.6180339887, rotation: 0, midpoints: false, center: false, forbid: [1, 4] } },
  { id: 'pentagon-no-repeat', group: 'Restriction rules', name: 'Pentagon, no repeat', color: 'last',
    desc: 'Golden-ratio jumps, the same vertex may not be chosen twice in a row.',
    params: { n: 5, r: 0.6180339887, rotation: 0, midpoints: false, center: false, forbid: [0] } },
  { id: 'hexagon-no-repeat', group: 'Restriction rules', name: 'Hexagon, no repeat', color: 'last',
    desc: 'r = 0.5 on a hexagon, never the same vertex twice in a row.',
    params: { n: 6, r: 0.5, rotation: 0, midpoints: false, center: false, forbid: [0] } }
];
