/*
 * lang-en.js - English texts that the scripts build (messages, status lines, facts, labels in diagrams).
 * The English text of the static page is in index.html itself (data-i18n); preset names and descriptions are in
 * presets.js. {name} marks a value that the program fills in. Keep the same keys and placeholders in lang-hu.js.
 */
I18n.add('en', {
  // ---- buttons whose text the scripts also set
  'btn.play': '&#9654; Play',
  'btn.pause': '&#10074;&#10074; Pause',

  // ---- progress line under the pictures
  'status.computing': 'Computing...',
  'status.line': '{done} M of {total} M points{state} · zoom ×{zoom}',
  'status.done': ' (done)',
  'status.deep': ' · deep zoom: {n} parts',
  'status.limited': ' · detail limited at this depth',
  'status.needNoRules': ' · (deep zoom needs no restriction rules)',
  'status.mouse': ' · wheel = zoom, drag = move',

  // ---- presets (both labs)
  'preset.custom': '- custom -',
  'preset.customDesc': 'Custom settings.',
  'preset.ownDesc': 'My own preset.',
  'group.My presets': 'My presets',
  'preset.saveFail': 'This browser blocks saving. Use Export to keep your presets.',
  'preset.askName': 'Name for your preset:',
  'preset.onlyOwn': 'Only your own presets can be deleted.',
  'preset.confirmDelete': 'Delete preset "{name}"?',
  'preset.none': 'You have no saved presets yet. Use "Save as..." first.',
  'preset.imported': 'Imported {n} preset(s).',
  'preset.badFile': 'This file is not a valid preset file.',
  'preset.badFileIfs': 'This file is not a valid IFS preset file.',

  // ---- Polygon lab
  'rule.same': 'same',
  'rule.titleSame': 'The previous vertex again',
  'rule.titleK': 'The vertex {k} place(s) counter-clockwise after the previous one',
  'facts.noDim': 'Dimension: not shown (the rule changes how many copies appear).',
  'facts.filled': 'Copies overlap or tile the area, so the shape is filled (D = 2).',
  'facts.dim': 'Similarity dimension ln m / ln(1/s) = <b>{d}</b> <span title="exact when the copies do not overlap">(if copies do not overlap)</span>',
  'facts.targets': 'Targets m = <b>{m}</b> &middot; copy scale s = 1 &minus; r = <b>{s}</b><br>{d}',
  'step.jump': 'Jump {n}: picked target {j} and moved {pct}% of the way towards it.',
  'step.hint': 'Press Step or Play. The start point is arbitrary; the first jumps just bring it into the pattern.',
  'toifs.refused': 'An IFS cannot express restriction rules (they depend on the previous choice). Untick the rules first.',
  'toifs.desc': 'From the polygon game: every map shrinks by 1 - r = {s} towards one target.',

  // ---- IFS lab
  'ifs.removeMap': 'Remove this map',
  'ifs.switchOff': 'Switch this map off (it stays in the table)',
  'ifs.switchOn': 'Switch this map on',
  'ifs.noneOn': 'All maps are switched off, so there is nothing to draw.',
  'ifs.someOff': ' &middot; {k} switched off',
  'ifs.alertMin': 'At least one map is needed.',
  'ifs.alertMax': 'At most 12 maps.',
  'ifs.warn': 'Map {i} is not contractive (largest stretch = {s} ≥ 1): the picture may not settle.',
  'ifs.facts': 'Maps: <b>{n}</b>',
  'ifs.sum': ' &middot; sum of p = <b>{s}</b>',
  'ifs.rescaled': ' (will be rescaled to 1)',
  'ifs.p0': 'P0 (start)',
  'ifs.stepJump': 'Jump {n}: map {j} was chosen (probability {p}) and moved the point to ({x}, {y}).',
  'ifs.stepHint': 'Press Step or Play. The orange ring is the start point P0; any start works, the first jumps bring it onto the picture.',
  'ifs.logMap': 'map',
  'ifs.logHead': 'jump: chosen map   (from x, y)  ->  (to x, y)',

  // ---- tutorial diagrams and thumbnails
  'diag.openInLab': 'Open in lab',
  'diag.overlap': 'copies overlap',
  'diag.touch': 'copies touch',
  'diag.separate': 'copies separate',
  'diag.restricted': 'with restriction',
  'diag.nMaps': '{n} maps',
  'diag.points': '{n} points',
  'diag.jump': 'Jump',
  'diag.pick': 'Random pick',
  'diag.move': 'Move',
  'diag.empty': 'the empty middle triangle is never visited'
});
