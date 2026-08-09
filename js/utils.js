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
  U.rgba = (hex, a) => {
    const h = hex.replace('#', '');
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r},${g},${b},${a})`;
  };
  U.mix = (hexA, hexB, t) => {
    const pa = hexA.replace('#', ''), pb = hexB.replace('#', '');
    const ra = parseInt(pa.substring(0, 2), 16), ga = parseInt(pa.substring(2, 4), 16), ba = parseInt(pa.substring(4, 6), 16);
    const rb = parseInt(pb.substring(0, 2), 16), gb = parseInt(pb.substring(2, 4), 16), bb = parseInt(pb.substring(4, 6), 16);
    const r = Math.round(U.lerp(ra, rb, t)), g = Math.round(U.lerp(ga, gb, t)), b = Math.round(U.lerp(ba, bb, t));
    return `rgb(${r},${g},${b})`;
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
