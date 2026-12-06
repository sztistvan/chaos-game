/*
 * render.js - turns the density buffers produced by the engine into pixels.
 *
 * Density is shown on a logarithmic scale (so thin structures stay visible), then
 * brightness and gamma are applied, then a colour map.
 */
var Render = (function () {
  'use strict';

  var MAPS = {
    viridis: ['#440154', '#3b528b', '#21918c', '#5ec962', '#fde725'],
    magma:   ['#000004', '#51127c', '#b73779', '#fc8961', '#fcfdbf'],
    fire:    ['#1a0000', '#7a0c00', '#e8420c', '#ffb300', '#fff6c8'],
    ice:     ['#031a3a', '#0b4f8a', '#2aa1d6', '#9be4f2', '#ffffff'],
    rainbow: ['#30123b', '#4662d7', '#36aaf9', '#1ae4b6', '#a4fc3c', '#fabb39', '#e4460a', '#7a0403'],
    mono:    ['#2a2f3a', '#ffffff']
  };
  var BG = [11, 13, 18];
  var LUTS = {};

  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }

  function lut(name) {
    if (LUTS[name]) return LUTS[name];
    var st = MAPS[name].map(hex), out = new Uint8Array(256 * 3);
    for (var i = 0; i < 256; i++) {
      var t = i / 255 * (st.length - 1);
      var k = Math.min(st.length - 2, Math.floor(t)), f = t - k;
      for (var c = 0; c < 3; c++) out[i * 3 + c] = Math.round(st[k][c] + (st[k + 1][c] - st[k][c]) * f);
    }
    return (LUTS[name] = out);
  }

  // Colour for t in [0,1] as [r,g,b].
  function colorAt(name, t) {
    var l = lut(name), i = Math.max(0, Math.min(255, Math.round(t * 255)));
    return [l[i * 3], l[i * 3 + 1], l[i * 3 + 2]];
  }

  function css(name, t) { var c = colorAt(name, t); return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }

  // Fill an ImageData from the density (and hue-sum) buffers.
  // opts: { cmap, gamma, bright }; mode 0 = density colours, 1/2 = class colours.
  function toImage(img, dens, hue, mode, opts) {
    var data = img.data, n = dens.length, max = 0, i;
    for (i = 0; i < n; i++) if (dens[i] > max) max = dens[i];
    var lmax = Math.log(1 + max) || 1, l = lut(opts.cmap);
    for (i = 0; i < n; i++) {
      var d = dens[i], p = i * 4;
      if (d === 0) { data[p] = BG[0]; data[p + 1] = BG[1]; data[p + 2] = BG[2]; data[p + 3] = 255; continue; }
      var v = Math.log(1 + d) / lmax;
      v = Math.pow(Math.min(1, v * opts.bright), opts.gamma);
      var ci, inten;
      if (mode === 0) { ci = Math.round((0.1 + 0.9 * v) * 255); inten = 1; }
      else { ci = Math.round(Math.min(1, Math.max(0, hue[i] / d)) * 255); inten = 0.25 + 0.75 * v; }
      var q = ci * 3;
      data[p]     = BG[0] + (l[q]     - BG[0]) * inten;
      data[p + 1] = BG[1] + (l[q + 1] - BG[1]) * inten;
      data[p + 2] = BG[2] + (l[q + 2] - BG[2]) * inten;
      data[p + 3] = 255;
    }
  }

  return { BG: BG, colorAt: colorAt, css: css, toImage: toImage,
           names: Object.keys(MAPS) };
})();
