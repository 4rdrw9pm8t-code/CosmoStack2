/* =========================================================================
 * GALACTIC STACK: CHAOS CARGO
 * background.js — "evden uzaya" katmanlı paralaks sahne (referans yönü)
 *   0-15  : Koloni yüzeyi (kumullar, dok platformları, istasyonlar, halkalı gezegen)
 *   15-40 : Yörünge (yüzey geri çekilir, yıldızlar çoğalır)
 *   40+   : Derin uzay (nebula, uzak gezegenler, kara delik)
 * ========================================================================= */
(function (global) {
  'use strict';
  const U = global.GS.U;
  const MAT = global.GS.Cargo.MAT;
  const PAL = global.GS.Cargo.PAL;

  // gece + derin uzay gradyan durakları
  const SKY = {
    colony: ['#15294a', '#1d3352', '#3b3a5e', '#6a5570'],
    orbit: ['#0c1c38', '#122444', '#1a2f55', '#243a66'],
    deep: ['#050912', '#0a1024', '#0e0a28', '#160a34'],
  };

  class Background {
    constructor(rng) {
      this.rng = rng;
      this.t = 0; this.bhPhase = 0;
      this.stars = [];
      for (let i = 0; i < 150; i++) {
        this.stars.push({ x: rng(), y: rng(), z: 0.2 + rng() * 1.3, r: 0.4 + rng() * 1.7, tw: rng() * Math.PI * 2 });
      }
      // nebula clouds (deep-space richness)
      this.nebula = [
        { x: 0.28, y: 0.35, r: 150, hue: '#3a2a6a' },
        { x: 0.7, y: 0.6, r: 190, hue: '#2a4a6a' },
        { x: 0.5, y: 0.15, r: 120, hue: '#5a2a5a' },
      ];
      // shooting star
      this.shoot = null; this.shootTimer = 2 + rng() * 4;
      // foreground dust motes (parallax depth)
      this.dust = [];
      for (let i = 0; i < 26; i++) this.dust.push({ x: rng(), y: rng(), r: 0.5 + rng() * 2.4, sp: 0.3 + rng() * 0.9, ph: rng() * 6.28 });
      // mid-ground space stations (silhouettes)
      this.stations = [
        { x: 0.14, y: 0.52, s: 1.0, kind: 'saucer' },
        { x: 0.86, y: 0.44, s: 0.8, kind: 'tower' },
        { x: 0.72, y: 0.6, s: 0.6, kind: 'ship' },
      ];
      this.planet = { x: 0.8, y: 0.2, r: 62 };
    }

    _zone(floor) {
      if (floor <= 15) return { a: 'colony', b: 'orbit', t: U.clamp(U.map(floor, 9, 17, 0, 1), 0, 1) };
      if (floor <= 40) return { a: 'orbit', b: 'deep', t: U.clamp(U.map(floor, 33, 44, 0, 1), 0, 1) };
      return { a: 'deep', b: 'deep', t: 1 };
    }

    zoneName(floor) {
      if (floor < 15) return 'Colony Surface';
      if (floor < 40) return 'Orbit';
      if (floor < 70) return 'Deep Space';
      return 'Event Horizon';
    }

    update(dt) {
      this.t += dt; this.bhPhase += dt * 0.3;
      // shooting star lifecycle
      if (this.shoot) {
        this.shoot.x += this.shoot.vx * dt; this.shoot.y += this.shoot.vy * dt; this.shoot.life -= dt;
        if (this.shoot.life <= 0) this.shoot = null;
      } else {
        this.shootTimer -= dt;
        if (this.shootTimer <= 0) {
          this.shootTimer = 3 + this.rng() * 6;
          const fromLeft = this.rng() > 0.5;
          this.shoot = {
            x: fromLeft ? -0.1 : 1.1, y: 0.05 + this.rng() * 0.4,
            vx: (fromLeft ? 1 : -1) * (0.5 + this.rng() * 0.4), vy: 0.25 + this.rng() * 0.2,
            life: 0.8, maxLife: 0.8,
          };
        }
      }
    }

    _drawNebula(ctx, W, H, camScroll, vis) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const n of this.nebula) {
        const cy = ((n.y + camScroll * 0.00007) % 1.3) * H;
        const g = ctx.createRadialGradient(n.x * W, cy, 4, n.x * W, cy, n.r);
        g.addColorStop(0, U.rgba(n.hue, 0.28 * vis));
        g.addColorStop(1, U.rgba(n.hue, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(n.x * W, cy, n.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    _drawShoot(ctx, W, H) {
      if (!this.shoot) return;
      const s = this.shoot, a = U.clamp(s.life / s.maxLife, 0, 1);
      const x = s.x * W, y = s.y * H, tx = x - s.vx * W * 0.08, ty = y - s.vy * H * 0.08;
      ctx.save();
      const g = ctx.createLinearGradient(x, y, tx, ty);
      g.addColorStop(0, U.rgba('#eaf6f2', a)); g.addColorStop(1, U.rgba('#eaf6f2', 0));
      ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.shadowColor = '#eaf6f2'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.restore();
    }

    // drifting dust motes in front of the tower (call after the tower is drawn)
    drawForeground(ctx, W, H) {
      ctx.save();
      for (const d of this.dust) {
        const py = ((d.y - this.t * 0.02 * d.sp) % 1 + 1) % 1;
        const px = (d.x + Math.sin(this.t * 0.3 + d.ph) * 0.012);
        ctx.globalAlpha = 0.08 + 0.09 * (0.5 + 0.5 * Math.sin(this.t + d.ph));
        ctx.fillStyle = '#eaf6f2';
        ctx.beginPath(); ctx.arc(((px % 1) + 1) % 1 * W, py * H, d.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    draw(ctx, W, H, floor, camScroll) {
      const z = this._zone(floor);
      const A = SKY[z.a], B = SKY[z.b];
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, U.mix(A[0], B[0], z.t));
      g.addColorStop(0.42, U.mix(A[1], B[1], z.t));
      g.addColorStop(0.72, U.mix(A[2], B[2], z.t));
      g.addColorStop(1, U.mix(A[3], B[3], z.t));
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      // upper-left light source glow — motivates the global top-left key light
      const lg = ctx.createRadialGradient(W * 0.22, H * 0.08, 8, W * 0.22, H * 0.08, W * 0.95);
      lg.addColorStop(0, U.rgba('#5a7296', 0.16)); lg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);

      // nebula clouds (grow in with altitude)
      const nebVis = U.clamp(U.map(floor, 25, 55, 0, 1), 0, 1);
      if (nebVis > 0) this._drawNebula(ctx, W, H, camScroll, nebVis);

      // stars
      const starVis = U.clamp(U.map(floor, 2, 16, 0.35, 1), 0.35, 1);
      ctx.save();
      for (const s of this.stars) {
        const py = ((s.y + camScroll * 0.00016 * s.z) % 1 + 1) % 1;
        const tw = 0.5 + 0.5 * Math.sin(this.t * 2 + s.tw);
        ctx.globalAlpha = starVis * (0.3 + tw * 0.6);
        ctx.fillStyle = '#eaf6f2';
        ctx.beginPath(); ctx.arc(s.x * W, py * H, s.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      this._drawShoot(ctx, W, H);

      // halkalı gezegen (paralaks, yavaş yükselir)
      this._planet(ctx, W, H, camScroll);

      // orta plan istasyonlar (koloni/yörüngede)
      const stVis = U.clamp(U.map(floor, 30, 52, 1, 0.15), 0.15, 1);
      ctx.save();
      ctx.globalAlpha = stVis;
      for (const st of this.stations) {
        const sy = st.y + camScroll * 0.00022;
        this._station(ctx, st.x * W, (sy % 1.3) * H, st.s, st.kind);
      }
      ctx.restore();

      // kara delik (yüksekte)
      const bhVis = U.clamp(U.map(floor, 55, 75, 0, 1), 0, 1);
      if (bhVis > 0) this._blackhole(ctx, W, H, bhVis);

      // yüzey kumulları + dok platformları (düşük katlar, ön plan çerçeve)
      const groundVis = U.clamp(U.map(floor, 8, 20, 1, 0), 0, 1);
      if (groundVis > 0) this._surface(ctx, W, H, camScroll, groundVis);
    }

    _planet(ctx, W, H, camScroll) {
      const p = this.planet;
      const cx = p.x * W, cy = p.y * H - camScroll * 0.00006 * H;
      ctx.save();
      // halka (arka)
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(-0.35); ctx.scale(1, 0.3);
      ctx.strokeStyle = U.rgba('#e8d0a0', 0.55); ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(0, 0, p.r * 1.75, Math.PI, Math.PI * 2); ctx.stroke();
      ctx.restore();
      // gövde
      const pg = ctx.createLinearGradient(cx, cy - p.r, cx, cy + p.r);
      pg.addColorStop(0, '#e6c184'); pg.addColorStop(0.5, '#c79a5e'); pg.addColorStop(1, '#9c6f3e');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(cx, cy, p.r, 0, Math.PI * 2); ctx.fill();
      // bantlar
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, p.r, 0, Math.PI * 2); ctx.clip();
      ctx.strokeStyle = 'rgba(120,80,40,0.35)'; ctx.lineWidth = 5;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.ellipse(cx, cy + i * 14, p.r, 6, 0, 0, Math.PI * 2); ctx.stroke();
      }
      // gölge terminatörü
      const sh = ctx.createLinearGradient(cx - p.r, 0, cx + p.r, 0);
      sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(10,6,20,0.45)');
      ctx.fillStyle = sh; ctx.fillRect(cx - p.r, cy - p.r, p.r * 2, p.r * 2);
      ctx.restore();
      // halka (ön)
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(-0.35); ctx.scale(1, 0.3);
      ctx.strokeStyle = U.rgba('#f0dcb0', 0.75); ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(0, 0, p.r * 1.75, 0, Math.PI); ctx.stroke();
      ctx.restore();
      ctx.restore();
    }

    _station(ctx, cx, cy, s, kind) {
      ctx.save();
      ctx.translate(cx, cy); ctx.scale(s, s);
      const body = '#3f4e68', edge = '#5a6b86', win = MAT.cyan;
      ctx.lineJoin = 'round';
      if (kind === 'saucer') {
        // kule + saucer
        ctx.fillStyle = body;
        U.roundRect(ctx, -8, -10, 16, 90, 4); ctx.fill();
        ctx.beginPath(); ctx.ellipse(0, -14, 48, 16, 0, 0, Math.PI * 2); ctx.fillStyle = body; ctx.fill();
        ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, -20, 26, 9, 0, 0, Math.PI * 2); ctx.fillStyle = edge; ctx.fill();
        // pencereler
        ctx.fillStyle = win;
        for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * 16, -14, 2, 0, Math.PI * 2); ctx.fill(); }
        // anten
        ctx.strokeStyle = edge; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, -46); ctx.stroke();
        ctx.fillStyle = PAL.red; ctx.beginPath(); ctx.arc(0, -47, 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 'tower') {
        ctx.fillStyle = body; U.roundRect(ctx, -10, -30, 20, 110, 5); ctx.fill();
        ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = win;
        for (let i = 0; i < 5; i++) { U.roundRect(ctx, -5, -22 + i * 18, 10, 6, 1.5); ctx.fill(); }
        ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(0, -50); ctx.strokeStyle = edge; ctx.stroke();
      } else { // ship
        ctx.fillStyle = body;
        U.roundRect(ctx, -46, -12, 92, 24, 12); ctx.fill();
        ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = win;
        for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.arc(i * 12, 0, 2, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = MAT.magenta; U.roundRect(ctx, 30, -3, 14, 6, 3); ctx.fill();
      }
      ctx.restore();
    }

    _surface(ctx, W, H, camScroll, vis) {
      ctx.save();
      ctx.globalAlpha = vis;
      const baseY = H * 0.86 + camScroll * 0.28;
      // uzak kumul
      ctx.fillStyle = U.mix('#4a3f5e', '#2a2440', 0.3);
      ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, baseY);
      for (let x = 0; x <= W; x += 40) ctx.lineTo(x, baseY - 22 * Math.sin(x * 0.016) - 12 * Math.sin(x * 0.05));
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      // yakın zemin
      ctx.fillStyle = U.mix('#3a3350', '#1e1a30', 0.4);
      const b2 = baseY + 26;
      ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, b2);
      for (let x = 0; x <= W; x += 30) ctx.lineTo(x, b2 - 10 * Math.sin(x * 0.03 + 2));
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

      // yan dok platformları (ön plan çerçeve)
      this._dock(ctx, 0, baseY - 4, 1, vis);
      this._dock(ctx, W, baseY - 30, -1, vis);
      ctx.restore();
    }

    _dock(ctx, edgeX, topY, dir, vis) {
      ctx.save();
      ctx.translate(edgeX, topY);
      ctx.scale(dir, 1);
      const c = '#2e3348', e = '#454f66', win = MAT.cyan;
      ctx.fillStyle = c; ctx.strokeStyle = '#1a1622'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
      U.roundRect(ctx, -2, 0, 78, 240, 6); ctx.fill(); ctx.stroke();
      // pencere/panel ışıkları
      ctx.fillStyle = win;
      for (let i = 0; i < 6; i++) { U.roundRect(ctx, 10, 16 + i * 34, 20, 5, 2); ctx.fill(); }
      ctx.fillStyle = MAT.magenta;
      for (let i = 0; i < 6; i++) { U.roundRect(ctx, 40, 16 + i * 34, 12, 5, 2); ctx.fill(); }
      // yeşil kargo ikonu paneli (referanstaki gibi)
      ctx.fillStyle = e; U.roundRect(ctx, 8, 6, 26, 20, 4); ctx.fill();
      ctx.fillStyle = PAL.green; ctx.beginPath();
      U.roundRect(ctx, 15, 10, 12, 12, 2); ctx.fill();
      ctx.restore();
    }

    _blackhole(ctx, W, H, vis) {
      ctx.save();
      ctx.globalAlpha = vis;
      const cx = W * 0.5, cy = H * 0.22;
      for (let i = 6; i >= 0; i--) {
        const rr = 28 + i * 16;
        ctx.strokeStyle = U.rgba(i % 2 ? PAL.blue : MAT.magenta, 0.16);
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, cy, rr, this.bhPhase + i * 0.5, this.bhPhase + i * 0.5 + Math.PI * 1.4); ctx.stroke();
      }
      const bg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 32);
      bg.addColorStop(0, '#000'); bg.addColorStop(0.82, '#000'); bg.addColorStop(1, 'rgba(18,9,43,0)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, 32, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  global.GS = global.GS || {};
  global.GS.Background = Background;
})(window);
