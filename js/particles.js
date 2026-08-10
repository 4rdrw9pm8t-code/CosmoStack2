/* =========================================================================
 * GALACTIC STACK: CHAOS CARGO
 * particles.js — parçacık sistemi (kıvılcım, kesim parçaları, yıldızlar)
 * ========================================================================= */
(function (global) {
  'use strict';
  const U = global.GS.U;

  class Particles {
    constructor() { this.list = []; }
    clear() { this.list.length = 0; }

    spawn(p) { this.list.push(Object.assign({
      x: 0, y: 0, vx: 0, vy: 0, life: 1, maxLife: 1,
      size: 3, color: '#ffffff', gravity: 0, drag: 0.98,
      glow: true, shape: 'rect', rot: 0, vr: 0,
    }, p)); }

    // Plazma jilet kıvılcımları
    slice(x, y, color) {
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 2 + Math.random() * 6;
        this.spawn({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
          life: 0.5 + Math.random() * 0.4, maxLife: 0.9,
          size: 1.5 + Math.random() * 2.5, color, gravity: 0.25, shape: 'spark',
        });
      }
    }

    // Perfect yıldız patlaması
    perfect(x, y, color) {
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const sp = 3 + Math.random() * 4;
        this.spawn({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 0.6 + Math.random() * 0.5, maxLife: 1.1,
          size: 2 + Math.random() * 3, color, gravity: 0.02, drag: 0.94, shape: 'star',
          rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4,
        });
      }
    }

    // Patlama bulutu
    explosion(x, y) {
      const cols = ['#ff0055', '#ff8800', '#ffdd00', '#ffffff'];
      for (let i = 0; i < 46; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 2 + Math.random() * 9;
        this.spawn({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 0.5 + Math.random() * 0.6, maxLife: 1.1,
          size: 2 + Math.random() * 5, color: U.pick(Math.random, cols),
          gravity: 0.12, drag: 0.93, shape: 'spark',
        });
      }
    }

    // Combo/aura toplanan enerji izi
    trail(x, y, color) {
      this.spawn({
        x, y, vx: (Math.random() - 0.5) * 0.6, vy: -0.4 - Math.random(),
        life: 0.6, maxLife: 0.6, size: 1.5 + Math.random() * 2, color,
        gravity: -0.02, drag: 0.96, shape: 'spark',
      });
    }

    update(dt) {
      const step = dt * 60;
      for (let i = this.list.length - 1; i >= 0; i--) {
        const p = this.list[i];
        p.vy += p.gravity * step;
        p.vx *= Math.pow(p.drag, step);
        p.vy *= Math.pow(p.drag, step);
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.rot += p.vr * step;
        p.life -= dt;
        if (p.life <= 0) this.list.splice(i, 1);
      }
    }

    draw(ctx) {
      ctx.save();
      for (const p of this.list) {
        const a = U.clamp(p.life / p.maxLife, 0, 1);
        ctx.globalAlpha = a;
        if (p.glow) { ctx.shadowColor = p.color; ctx.shadowBlur = 8; }
        ctx.fillStyle = p.color;
        if (p.shape === 'star') {
          this._star(ctx, p.x, p.y, p.size * (0.5 + a), p.rot);
        } else if (p.shape === 'spark') {
          ctx.save();
          ctx.translate(p.x, p.y);
          const ang = Math.atan2(p.vy, p.vx);
          ctx.rotate(ang);
          const len = p.size * (1 + Math.min(4, Math.hypot(p.vx, p.vy) * 0.5));
          U.roundRect(ctx, -len / 2, -p.size / 2, len, p.size, p.size / 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
      }
      ctx.restore();
    }

    _star(ctx, x, y, r, rot) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const o = (i / 5) * Math.PI * 2 - Math.PI / 2;
        const inr = (i + 0.5) / 5 * Math.PI * 2 - Math.PI / 2;
        ctx.lineTo(Math.cos(o) * r, Math.sin(o) * r);
        ctx.lineTo(Math.cos(inr) * r * 0.45, Math.sin(inr) * r * 0.45);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  global.GS = global.GS || {};
  global.GS.Particles = Particles;
})(window);
