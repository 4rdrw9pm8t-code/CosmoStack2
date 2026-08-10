/* =========================================================================
 * GALACTIC STACK: CHAOS CARGO
 * utils.js — matematik, rastgelelik ve yardımcı fonksiyonlar
 * ========================================================================= */
(function (global) {
  'use strict';

  const U = {};

  // --- Temel matematik -----------------------------------------------------
  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.inv = (a, b, v) => (b - a === 0 ? 0 : (v - a) / (b - a));
  U.map = (v, a, b, c, d) => U.lerp(c, d, U.inv(a, b, v));
  U.sign = (v) => (v < 0 ? -1 : 1);
  U.approach = (cur, target, dt, speed) => {
    // çerçeve bağımsız yumuşak yaklaşma (exponential smoothing)
    const t = 1 - Math.exp(-speed * dt);
    return cur + (target - cur) * t;
  };

  // --- Easing --------------------------------------------------------------
  U.easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  U.easeInCubic = (t) => t * t * t;
  U.easeOutBack = (t) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  U.easeOutElastic = (t) => {
    const c4 = (2 * Math.PI) / 3;
    return t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  };

  // --- Deterministik RNG (mulberry32) --------------------------------------
  U.makeRng = (seed) => {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.range = (rng, a, b) => a + (b - a) * rng();
  U.pick = (rng, arr) => arr[(rng() * arr.length) | 0];

  // --- Renk yardımcıları ---------------------------------------------------
  // Hem "#rrggbb"/"#rgb" hem "rgb(r,g,b)" girişini [r,g,b] olarak ayrıştırır
  U.parseColor = (c) => {
    if (Array.isArray(c)) return c;
    if (typeof c !== 'string') return [255, 255, 255];
    const s = c.trim();
    if (s[0] === '#') {
      let h = s.slice(1);
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return [parseInt(h.substring(0, 2), 16), parseInt(h.substring(2, 4), 16), parseInt(h.substring(4, 6), 16)];
    }
    const m = s.match(/rgba?\(([^)]+)\)/i);
    if (m) { const p = m[1].split(',').map((v) => parseFloat(v)); return [p[0] | 0, p[1] | 0, p[2] | 0]; }
    return [255, 255, 255];
  };
  U.rgba = (col, a) => { const [r, g, b] = U.parseColor(col); return `rgba(${r},${g},${b},${a})`; };
  U.mix = (colA, colB, t) => {
    const a = U.parseColor(colA), b = U.parseColor(colB);
    return `rgb(${Math.round(U.lerp(a[0], b[0], t))},${Math.round(U.lerp(a[1], b[1], t))},${Math.round(U.lerp(a[2], b[2], t))})`;
  };

  // --- Yuvarlatılmış dikdörtgen path ---------------------------------------
  U.roundRect = (ctx, x, y, w, h, r) => {
    const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  };

  global.GS = global.GS || {};
  global.GS.U = U;
})(window);
