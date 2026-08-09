/* =========================================================================
 * GALACTIC STACK: CHAOS CARGO
 * background.js — yüksekliğe göre değişen paralaks atmosfer
 *   0-20 kat : çöl gezegeni yüzeyi
 *   20-50 kat: uzay istasyonu / yörünge
 *   50+ kat  : derin uzay, meteor kuşakları, kara delikler
 * ========================================================================= */
(function (global) {
  'use strict';
  const U = global.GS.U;
  const PAL = global.GS.Cargo.PAL;

  // Katman renk paletleri (üstten alta gradyan)
  const ZONES = [
    { top: '#3a1d5e', mid: '#5b2a4a', bot: '#c26a3a', name: 'Çöl Gezegeni' },   // desert dusk
    { top: '#0a1c3a', mid: '#12294f', bot: '#1d3a6b', name: 'Yörünge' },        // station orbit
    { top: '#050212', mid: '#0a0524', mid2: '#12092b', bot: '#1a0836', name: 'Derin Uzay' },
  ];

  class Background {
    constructor(rng) {
      this.rng = rng;
      this.stars = [];
      for (let i = 0; i < 140; i++) {
        this.stars.push({
          x: rng(), y: rng(),
          z: 0.2 + rng() * 1.2, // paralaks derinliği
          r: 0.4 + rng() * 1.6,
          tw: rng() * Math.PI * 2,
        });
      }
      // uzak gezegenler
      this.planets = [
        { x: 0.78, y: 0.22, r: 46, hue: PAL.green, ring: false },
        { x: 0.2, y: 0.4, r: 30, hue: PAL.red, ring: true },
        { x: 0.62, y: 0.62, r: 66, hue: PAL.blue, ring: false },
      ];
      this.t = 0;
      this.blackholePhase = 0;
    }

    // yükseklik → bölge karışım faktörü
    _zoneBlend(floor) {
      // 0..20 zone0, 20..50 zone1, 50+ zone2 — yumuşak geçiş
      if (floor <= 20) return { a: 0, b: 1, t: U.clamp(U.map(floor, 12, 22, 0, 1), 0, 1) };
      if (floor <= 50) return { a: 1, b: 2, t: U.clamp(U.map(floor, 42, 54, 0, 1), 0, 1) };
      return { a: 2, b: 2, t: 1 };
    }

    zoneName(floor) {
      if (floor < 20) return ZONES[0].name;
      if (floor < 50) return ZONES[1].name;
      return ZONES[2].name;
    }

    update(dt) { this.t += dt; this.blackholePhase += dt * 0.3; }

    draw(ctx, W, H, floor, camScroll) {
      const bl = this._zoneBlend(floor);
      const za = ZONES[bl.a], zb = ZONES[bl.b];
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, U.mix(za.top, zb.top, bl.t));
      g.addColorStop(0.5, U.mix(za.mid, zb.mid, bl.t));
      g.addColorStop(1, U.mix(za.bot, zb.bot, bl.t));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // yıldızlar (yörünge+ görünür)
      const starVis = U.clamp(U.map(floor, 8, 24, 0, 1), 0, 1);
      if (starVis > 0) {
        ctx.save();
        for (const s of this.stars) {
          const py = ((s.y + (camScroll * 0.00018 * s.z)) % 1 + 1) % 1;
          const tw = 0.5 + 0.5 * Math.sin(this.t * 2 + s.tw);
          ctx.globalAlpha = starVis * (0.35 + tw * 0.65);
          ctx.fillStyle = '#eaffff';
          ctx.beginPath();
          ctx.arc(s.x * W, py * H, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // uzak gezegenler (derin uzayda)
      const planetVis = U.clamp(U.map(floor, 30, 55, 0, 1), 0, 1);
      if (planetVis > 0) {
        ctx.save();
        ctx.globalAlpha = planetVis * 0.9;
        for (const p of this.planets) {
          const py = ((p.y + camScroll * 0.00009) % 1.4);
          const cx = p.x * W, cy = py * H;
          ctx.shadowColor = p.hue; ctx.shadowBlur = 30;
          const pg = ctx.createRadialGradient(cx - p.r * 0.3, cy - p.r * 0.3, p.r * 0.1, cx, cy, p.r);
          pg.addColorStop(0, U.mix(p.hue, '#ffffff', 0.4));
          pg.addColorStop(1, U.mix(p.hue, '#000000', 0.55));
          ctx.fillStyle = pg;
          ctx.beginPath(); ctx.arc(cx, cy, p.r, 0, Math.PI * 2); ctx.fill();
          if (p.ring) {
            ctx.shadowBlur = 0;
            ctx.strokeStyle = U.rgba('#ffffff', 0.25);
            ctx.lineWidth = 3;
            ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.32);
            ctx.beginPath(); ctx.arc(0, 0, p.r * 1.7, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }
        }
        ctx.restore();
      }

      // kara delik (çok yüksekte, arkada dönen girdap)
      const bhVis = U.clamp(U.map(floor, 55, 75, 0, 1), 0, 1);
      if (bhVis > 0) {
        ctx.save();
        ctx.globalAlpha = bhVis;
        const cx = W * 0.5, cy = H * 0.26;
        for (let i = 6; i >= 0; i--) {
          const rr = 30 + i * 16;
          ctx.strokeStyle = U.rgba(i % 2 ? PAL.blue : PAL.red, 0.18);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, cy, rr, this.blackholePhase + i * 0.5, this.blackholePhase + i * 0.5 + Math.PI * 1.4);
          ctx.stroke();
        }
        const bg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
        bg.addColorStop(0, '#000000');
        bg.addColorStop(0.8, '#000000');
        bg.addColorStop(1, U.rgba(PAL.purple, 0));
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // çöl yüzeyi silueti (düşük katlarda alt kısımda)
      const groundVis = U.clamp(U.map(floor, 6, 16, 1, 0), 0, 1);
      if (groundVis > 0) {
        ctx.save();
        ctx.globalAlpha = groundVis;
        ctx.fillStyle = U.mix('#c26a3a', '#3a1d2a', 0.4);
        const baseY = H * 0.82 + camScroll * 0.2;
        ctx.beginPath();
        ctx.moveTo(0, H);
        ctx.lineTo(0, baseY);
        for (let x = 0; x <= W; x += 40) {
          ctx.lineTo(x, baseY - 18 * Math.sin(x * 0.02) - 10 * Math.sin(x * 0.061));
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  global.GS = global.GS || {};
  global.GS.Background = Background;
})(window);
