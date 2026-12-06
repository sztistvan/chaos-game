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

/*
 * IFS presets. Each map is [a, b, c, d, e, f, p]:
 *   x' = a*x + b*y + e,   y' = c*x + d*y + f,   chosen with probability p.
 */
var IFS_PRESETS = (function () {
  var s3 = Math.sqrt(3);
  var carpet = [];
  for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) if (i !== 1 || j !== 1) carpet.push([1 / 3, 0, 0, 1 / 3, i / 3, j / 3, 1 / 8]);
  return [
    { id: 'ifs-sierpinski', group: 'Classic', name: 'Sierpinski triangle', color: 'last',
      desc: 'Three maps, each shrinking by 1/2 towards a corner: the polygon game of tab 1, written as an IFS.',
      maps: [[0.5, 0, 0, 0.5, 0, 0, 1 / 3], [0.5, 0, 0, 0.5, 0.5, 0, 1 / 3], [0.5, 0, 0, 0.5, 0.25, s3 / 4, 1 / 3]] },
    { id: 'ifs-carpet', group: 'Classic', name: 'Sierpinski carpet', color: 'last',
      desc: 'Eight maps, each shrinking by 1/3 into one cell of a 3x3 grid (the centre cell is left out).',
      maps: carpet },
    { id: 'ifs-koch', group: 'Classic', name: 'Koch curve', color: 'last',
      desc: 'Four maps. The two middle ones also rotate by +60 and -60 degrees: the bump of the Koch curve.',
      maps: [[1 / 3, 0, 0, 1 / 3, 0, 0, 0.25], [1 / 6, -s3 / 6, s3 / 6, 1 / 6, 1 / 3, 0, 0.25],
             [1 / 6, s3 / 6, -s3 / 6, 1 / 6, 0.5, s3 / 6, 0.25], [1 / 3, 0, 0, 1 / 3, 2 / 3, 0, 0.25]] },
    { id: 'ifs-dragon', group: 'Curves', name: 'Heighway dragon', color: 'last',
      desc: 'Two maps: rotate by +45 or +135 degrees and shrink by 0.707 (the paper-folding dragon).',
      maps: [[0.5, -0.5, 0.5, 0.5, 0, 0, 0.5], [-0.5, -0.5, 0.5, -0.5, 1, 0, 0.5]] },
    { id: 'ifs-levy', group: 'Curves', name: 'Levy C curve', color: 'last',
      desc: 'Two maps rotating by +45 and -45 degrees and shrinking by 0.707.',
      maps: [[0.5, -0.5, 0.5, 0.5, 0, 0, 0.5], [0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 0.5]] },
    { id: 'ifs-fern', group: 'Nature', name: 'Barnsley fern', color: 'last',
      desc: 'Four maps: stem, a slightly rotated copy of the whole fern, and the left and right leaflets. Map 1 collapses everything to a line (det = 0).',
      maps: [[0, 0, 0, 0.16, 0, 0, 0.01], [0.85, 0.04, -0.04, 0.85, 0, 1.6, 0.85],
             [0.2, -0.26, 0.23, 0.22, 0, 1.6, 0.07], [-0.15, 0.28, 0.26, 0.24, 0, 0.44, 0.07]] },
    { id: 'ifs-tree', group: 'Nature', name: 'Fractal tree', color: 'last',
      desc: 'A trunk map and two branch maps that rotate by +45 and -45 degrees, plus a small map for the twigs.',
      maps: [[0, 0, 0, 0.5, 0, 0, 0.05], [0.42, -0.42, 0.42, 0.42, 0, 0.2, 0.4],
             [0.42, 0.42, -0.42, 0.42, 0, 0.2, 0.4], [0.1, 0, 0, 0.1, 0, 0.2, 0.15]] },
    { id: 'ifs-maple', group: 'Nature', name: 'Maple leaf', color: 'last',
      desc: 'Four maps with rotation and shear, equal probabilities.',
      maps: [[0.14, 0.01, 0, 0.51, -0.08, -1.31, 0.25], [0.43, 0.52, -0.45, 0.5, 1.49, -0.75, 0.25],
             [0.45, -0.49, 0.47, 0.47, -1.62, -0.74, 0.25], [0.49, 0, 0, 0.51, 0.02, 1.62, 0.25]] },
    { id: 'ifs-spiral', group: 'Nature', name: 'Spiral', color: 'last',
      desc: 'One big map that rotates and shrinks slightly (probability 0.9) with two small maps that decorate it.',
      maps: [[0.787879, -0.424242, 0.242424, 0.859848, 1.758647, 1.408065, 0.9],
             [-0.121212, 0.257576, 0.151515, 0.05303, -6.721654, 1.377236, 0.05],
             [0.181818, -0.136364, 0.090909, 0.181818, 6.086107, 1.568035, 0.05]] }
  ];
})();
