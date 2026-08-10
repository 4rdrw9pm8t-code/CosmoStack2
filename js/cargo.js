/* =========================================================================
 * GALACTIC STACK: CHAOS CARGO
 * cargo.js — kargo türleri + "ev katı" modül çizimi
 *
 * Sanat yönü: "evden uzaya" — her yerleşen modül bir bina katıdır.
 *   home (0-15)  : cozy ev katı (sıcak pencere ışığı, çiçeklik, tente)
 *   apt  (15-40) : apartman bloğu (pencere ızgarası, klima, tabela)
 *   pod  (40+)   : uzay habitat pod'u (lombozlar, cyan paneller, anten)
 * İçlerinde uzaylı/robot/astronot yaşar; kule sallandıkça panikler.
 * ========================================================================= */
(function (global) {
  'use strict';
  const U = global.GS.U;

  const PAL = {
    green: '#3fe06a', blue: '#33d9e6', red: '#ff3d6e',
    purple: '#12092b', gold: '#ffcf4d', white: '#eaf6f2',
  };

  const MAT = {
    cyan: '#3fe0d0', magenta: '#ff3fa0',
    warm: '#ffd07a', warm2: '#ff9d3c', curtain: '#f0e6d2',
    roof: '#4a3a2e', door: '#6a4632', railing: '#7f8b9a',
    glassDark: '#12212e', plaque: '#2b3242', rim: '#d3dce6',
  };

  const OUTLINE = '#171320';
  const OW = 2.4;

  // zoneStyle facade taban tonları
  const FACADE = {
    home: '#b98a5e',
    apt: '#7f8794',
    pod: '#8893a6',
  };

  const TYPES = {
    metal: { id: 'metal', name: 'Standart', color: PAL.blue, accent: MAT.cyan, weight: 1.0, glyph: 'box', swayFn: () => 0, desc: 'Güvenilir, öngörülebilir kat.' },
    living: { id: 'living', name: 'Canlı Kargo', color: PAL.green, accent: '#4fe07a', weight: 1.0, glyph: 'bio', swayFn: (t) => Math.sin(t * 7.3) * 10 + Math.sin(t * 2.1) * 4, desc: 'İçindeki yaratık ağırlık merkezini kaydırır.' },
    liquid: { id: 'liquid', name: 'Sıvı Azot', color: '#7fe9ff', accent: '#7fe9ff', weight: 0.55, glyph: 'cryo', swayFn: (t) => Math.sin(t * 3.7 + Math.sin(t * 1.3)) * 14, desc: 'Çok hafif, düzensiz yalpalar.' },
    blackhole: { id: 'blackhole', name: 'Anti-Graviti', color: '#c08bff', accent: '#c08bff', weight: 1.3, glyph: 'grav', onPlace: (game) => { game.stabilizeTower(2.0); game.audio.shield(); }, swayFn: () => 0, desc: 'Kuleyi 2 sn dondurur — nefes al.' },
    fragile: { id: 'fragile', name: 'Patlayıcı', color: PAL.red, accent: '#ff5d3d', weight: 0.9, glyph: 'haz', risk: 'fragile', swayFn: () => 0, desc: 'Mükemmele yakın oturmazsa patlar.' },
  };

  function pickType(rng, floor) {
    if (floor < 4) return TYPES.metal;
    const chaos = U.clamp(U.map(floor, 4, 60, 0.15, 0.62), 0.15, 0.62);
    if (rng() > 1 - chaos) {
      const specials = [TYPES.living, TYPES.liquid, TYPES.blackhole, TYPES.fragile];
      const w = [0.34, 0.30, 0.18, 0.18];
      let r = rng(), acc = 0;
      for (let i = 0; i < specials.length; i++) { acc += w[i]; if (r <= acc) return specials[i]; }
      return specials[0];
    }
    return TYPES.metal;
  }

  function styleForFloor(f) { return f < 15 ? 'home' : f < 40 ? 'apt' : 'pod'; }

  // --- yardımcılar ---
  function strokePath(ctx, c, w) { ctx.strokeStyle = c || OUTLINE; ctx.lineWidth = w || OW; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); }

  function drawGlyph(ctx, cx, cy, s, glyph, color) {
    ctx.save(); ctx.translate(cx, cy); ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = color; ctx.fillStyle = color;
    if (glyph === 'box') { U.roundRect(ctx, -s, -s * 0.8, s * 2, s * 1.6, 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s, -s * 0.3); ctx.lineTo(s, -s * 0.3); ctx.stroke(); }
    else if (glyph === 'bio') { ctx.beginPath(); ctx.arc(0, 0, s * 0.9, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, s * 0.32, 0, Math.PI * 2); ctx.fill(); }
    else if (glyph === 'cryo') { for (let i = 0; i < 3; i++) { ctx.save(); ctx.rotate((i / 3) * Math.PI); ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.stroke(); ctx.restore(); } }
    else if (glyph === 'grav') { ctx.beginPath(); ctx.arc(0, 0, s * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.4, 0, 0, Math.PI * 2); ctx.stroke(); }
    else if (glyph === 'haz') { ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s, s * 0.7); ctx.lineTo(-s, s * 0.7); ctx.closePath(); ctx.stroke(); ctx.font = `bold ${Math.floor(s * 1.1)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', 0, s * 0.15); }
    ctx.restore();
  }

  // karakter: uzaylı/robot/astronot
  function drawChar(ctx, cx, footY, kind, o) {
    o = o || {}; const s = o.scale || 1; const flip = o.flip ? -1 : 1;
    const panic = o.panic || 0; const t = o.t || 0; const ph = o.phase || 0;
    const wob = panic > 0.3 ? Math.sin(t * 16 + ph) * 2 * panic : 0;
    ctx.save(); ctx.translate(cx + wob, footY); ctx.scale(s * flip, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const bodyH = 9, headR = 4.2;
    let suit, skin, visor;
    if (kind === 'alien') { suit = '#ff8a3d'; skin = '#7fd86a'; visor = null; }
    else if (kind === 'robot') { suit = '#aeb8c6'; skin = '#c9d3df'; visor = MAT.cyan; }
    else { suit = '#eef3f8'; skin = '#eef3f8'; visor = '#3a6ea5'; }
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-1.6, -0.5); ctx.lineTo(-1.6, -3.5); ctx.moveTo(1.6, -0.5); ctx.lineTo(1.6, -3.5); ctx.stroke();
    ctx.fillStyle = suit; U.roundRect(ctx, -3, -bodyH - 3, 6, bodyH, 2.4); ctx.fill(); strokePath(ctx, OUTLINE, 1.8);
    const shoulderY = -bodyH - 1; const wave = Math.sin(t * 6 + ph) * 0.5 + 0.5;
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2.2;
    if (panic > 0.4) {
      const a = 2 + wave * 1.5;
      ctx.beginPath(); ctx.moveTo(-2.5, shoulderY); ctx.lineTo(-4.5, shoulderY - 3 - a); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2.5, shoulderY); ctx.lineTo(4.5, shoulderY - 3 - a); ctx.stroke();
    } else {
      const wy = shoulderY - 3 - wave * 3;
      ctx.beginPath(); ctx.moveTo(2, shoulderY); ctx.lineTo(4.5, wy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, shoulderY); ctx.lineTo(-3.5, shoulderY + 2); ctx.stroke();
    }
    const hy = -bodyH - 3 - headR; ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, hy, headR, 0, Math.PI * 2); ctx.fill(); strokePath(ctx, OUTLINE, 1.8);
    if (kind === 'astro' || kind === 'robot') {
      ctx.fillStyle = visor; U.roundRect(ctx, -headR * 0.7, hy - headR * 0.4, headR * 1.4, headR * 0.9, 1.6); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; U.roundRect(ctx, -headR * 0.5, hy - headR * 0.25, headR * 0.5, headR * 0.35, 1); ctx.fill();
    }
    if (kind === 'alien') {
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(-1.5, hy - 0.3, 1, 1.5, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(1.5, hy - 0.3, 1, 1.5, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, hy - headR); ctx.lineTo(0, hy - headR - 3); ctx.stroke();
      ctx.fillStyle = PAL.green; ctx.beginPath(); ctx.arc(0, hy - headR - 3.5, 1.3, 0, Math.PI * 2); ctx.fill();
    }
    if (kind === 'robot') {
      ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, hy - headR); ctx.lineTo(0, hy - headR - 3); ctx.stroke();
      ctx.fillStyle = PAL.red; ctx.beginPath(); ctx.arc(0, hy - headR - 3.5, 1.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // pencere: sıcak ışık + kayıt (mullion) + perde + opsiyonel silüet + lomboz(pod)
  function drawWindow(ctx, x, y, w, h, style, warmCol, face) {
    ctx.save();
    if (style === 'pod') {
      // lomboz (yuvarlak)
      const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2;
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
      g.addColorStop(0, U.mix(MAT.cyan, '#ffffff', 0.4)); g.addColorStop(1, MAT.glassDark);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = U.rgba('#ffffff', 0.35); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.7, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
      if (face) { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip(); ctx.fillStyle = face.col; ctx.beginPath(); ctx.arc(cx, cy + r * 0.4, r * 0.55, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx - r * 0.25, cy + r * 0.25, 1, 0, Math.PI * 2); ctx.arc(cx + r * 0.25, cy + r * 0.25, 1, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      ctx.restore(); return;
    }
    // square window (home/apartment) — warm light with a soft bloom
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bloom = ctx.createRadialGradient(x + w / 2, y + h / 2, 1, x + w / 2, y + h / 2, w * 0.95);
    bloom.addColorStop(0, U.rgba(warmCol, 0.35)); bloom.addColorStop(1, U.rgba(warmCol, 0));
    ctx.fillStyle = bloom;
    ctx.fillRect(x - w * 0.5, y - h * 0.5, w * 2, h * 2);
    ctx.restore();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, U.mix(warmCol, '#ffffff', 0.25)); g.addColorStop(1, U.mix(warmCol, '#c8791f', 0.35));
    ctx.fillStyle = g; U.roundRect(ctx, x, y, w, h, 2.5); ctx.fill();
    // silüet (içeride biri)
    if (face) {
      ctx.save(); ctx.beginPath(); U.roundRect(ctx, x, y, w, h, 2.5); ctx.clip();
      ctx.fillStyle = U.rgba('#3a2a12', 0.55);
      const hx = x + w * (face.side ? 0.34 : 0.66), r = Math.min(w, h) * 0.24;
      ctx.beginPath(); ctx.arc(hx, y + h * 0.62, r, 0, Math.PI * 2); ctx.fill();
      U.roundRect(ctx, hx - r, y + h * 0.8, r * 2, h * 0.3, 1); ctx.fill();
      ctx.restore();
    }
    // perde (üst iki kavis)
    ctx.fillStyle = U.rgba(MAT.curtain, 0.9);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w * 0.25, y + h * 0.28, x + w * 0.5, y); ctx.quadraticCurveTo(x + w * 0.75, y + h * 0.28, x + w, y); ctx.lineTo(x + w, y); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
    // frame + mullion
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2; U.roundRect(ctx, x, y, w, h, 2.5); ctx.stroke();
    ctx.strokeStyle = U.rgba(OUTLINE, 0.7); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2); ctx.stroke();
    // recess: dark inset top-left, bright sill bottom-right → window punched into a wall with thickness
    ctx.strokeStyle = U.rgba('#000000', 0.28); ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(x + 1, y + h - 1); ctx.lineTo(x + 1, y + 1); ctx.lineTo(x + w - 1, y + 1); ctx.stroke();
    ctx.strokeStyle = U.rgba('#ffffff', 0.26);
    ctx.beginPath(); ctx.moveTo(x + w - 1, y + 2); ctx.lineTo(x + w - 1, y + h - 1); ctx.lineTo(x + 2, y + h - 1); ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------------------
  // Ana kat çizimi
  // ---------------------------------------------------------------------
  function drawCargo(ctx, x, y, w, h, type, opts) {
    opts = opts || {};
    const cos = opts.cosmetic || {};
    const style = opts.zoneStyle || 'home';
    const delivery = opts.mode === 'delivery' || opts.mode === 'crate';
    const acc = type.accent;
    const t = opts.t || 0;
    const panic = opts.panic || 0;
    const r = Math.min(5, h * 0.13);   // boxier corners read as solid 3D
    const warm = type.id === 'living' ? '#bff59a' : type.id === 'liquid' ? '#bfefff' : MAT.warm;
    const base = FACADE[style] || FACADE.home;
    const tint = U.mix(base, cos.bodyTint || base, 0.4);

    ctx.save();

    // ground contact shadow
    if (opts.glow !== false) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(x + w / 2 + 5, y + h + 4, w * 0.48, 5, 0, 0, Math.PI * 2); ctx.fill();
    }

    // --- 2.5D extrusion: top face (lightest) + right side face (darkest), top-left key light ---
    const DEPTH = h * 0.34, edx = DEPTH * 0.87, edy = -DEPTH * 0.5;
    // right side face
    ctx.fillStyle = U.mix(tint, '#000000', 0.42);
    ctx.beginPath();
    ctx.moveTo(x + w, y + 2); ctx.lineTo(x + w, y + h - 1);
    ctx.lineTo(x + w + edx, y + h - 1 + edy); ctx.lineTo(x + w + edx, y + 2 + edy);
    ctx.closePath(); ctx.fill(); strokePath(ctx, OUTLINE, 1.6);
    // top face
    ctx.fillStyle = U.mix(tint, '#ffffff', 0.30);
    ctx.beginPath();
    ctx.moveTo(x + 1, y); ctx.lineTo(x + w, y);
    ctx.lineTo(x + w + edx, y + edy); ctx.lineTo(x + 1 + edx, y + edy);
    ctx.closePath(); ctx.fill(); strokePath(ctx, OUTLINE, 1.6);
    // accent stripe wraps onto the top face corner (material turns the corner)
    ctx.fillStyle = U.mix(acc, '#ffffff', 0.1);
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 2); ctx.lineTo(x + w - 6, y + 2);
    ctx.lineTo(x + w - 6 + edx, y + 2 + edy); ctx.lineTo(x + 6 + edx, y + 2 + edy);
    ctx.closePath(); ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1;

    // per-zone surface finish on the 3D faces
    if (style === 'apt') {
      // brushed metal: faint horizontal lines on the side face
      ctx.strokeStyle = U.rgba('#000000', 0.16); ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) { const yy = y + (h / 4) * i; ctx.beginPath(); ctx.moveTo(x + w, yy); ctx.lineTo(x + w + edx, yy + edy); ctx.stroke(); }
    } else if (style === 'pod') {
      // glossy composite: bright highlight streak along the front edge of the top face
      ctx.strokeStyle = U.rgba('#ffffff', 0.35); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + w * 0.15, y - 0.5); ctx.lineTo(x + w * 0.6, y - 0.5); ctx.stroke();
      ctx.strokeStyle = U.rgba(MAT.cyan, 0.3);
      ctx.beginPath(); ctx.moveTo(x + w, y + h * 0.4); ctx.lineTo(x + w + edx, y + h * 0.4 + edy); ctx.stroke();
    }

    // --- facade (front face) ---
    const g = ctx.createLinearGradient(x, y, x + w * 0.5, y + h);
    g.addColorStop(0, U.mix(tint, '#ffffff', 0.16));
    g.addColorStop(0.6, tint);
    g.addColorStop(1, U.mix(tint, '#000000', 0.3));
    ctx.fillStyle = g;
    U.roundRect(ctx, x, y, w, h, r); ctx.fill();

    // hafif doku (dikey panel çizgileri)
    ctx.save(); ctx.beginPath(); U.roundRect(ctx, x, y, w, h, r); ctx.clip();
    ctx.strokeStyle = U.rgba('#000000', 0.08); ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) { const sx = x + (w / 4) * i; ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx, y + h); ctx.stroke(); }
    ctx.restore();

    U.roundRect(ctx, x, y, w, h, r); strokePath(ctx, OUTLINE, OW);

    // contact shadow at the base — grounds each floor onto the one below (AO)
    ctx.save(); ctx.beginPath(); U.roundRect(ctx, x, y, w, h, r); ctx.clip();
    const csh = ctx.createLinearGradient(0, y + h - 9, 0, y + h);
    csh.addColorStop(0, 'rgba(0,0,0,0)'); csh.addColorStop(1, 'rgba(0,0,0,0.30)');
    ctx.fillStyle = csh; ctx.fillRect(x, y + h - 9, w, 9);
    ctx.restore();
    // cool rim light on the top-left silhouette — separates the tower from the sky
    ctx.strokeStyle = U.rgba('#dfeeff', 0.42); ctx.lineWidth = 1.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + r, y + 1.3); ctx.lineTo(x + w - r, y + 1.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 1.3, y + r); ctx.lineTo(x + 1.3, y + h - r); ctx.stroke();

    // --- üst korniş (kat ayrımı) ---
    ctx.fillStyle = U.mix(tint, '#000000', 0.28);
    U.roundRect(ctx, x + 2, y + 2, w - 4, Math.max(4, h * 0.12), 3); ctx.fill();
    // tür accent şerit (tente / işaret) — tür okunurluğu
    ctx.fillStyle = acc;
    U.roundRect(ctx, x + 6, y + h * 0.12 + 2, w - 12, 3.5, 1.5); ctx.fill();

    // --- stile göre çatı/üst detay ---
    if (style === 'home' && !delivery) {
      // küçük eğimli saçak
      ctx.fillStyle = MAT.roof;
      ctx.beginPath(); ctx.moveTo(x - 2, y + 3); ctx.lineTo(x + w * 0.5, y - 5); ctx.lineTo(x + w + 2, y + 3); ctx.closePath();
      ctx.fill(); strokePath(ctx, OUTLINE, 1.8);
    } else if (style === 'apt' && !delivery) {
      // çatı klima ünitesi + anten
      ctx.fillStyle = '#5a6270'; U.roundRect(ctx, x + w * 0.6, y - 5, 14, 6, 1.5); ctx.fill(); strokePath(ctx, OUTLINE, 1.6);
      ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + w * 0.25, y); ctx.lineTo(x + w * 0.25, y - 8); ctx.stroke();
      ctx.fillStyle = PAL.red; ctx.beginPath(); ctx.arc(x + w * 0.25, y - 9, 1.6, 0, Math.PI * 2); ctx.fill();
    } else if (style === 'pod' && !delivery) {
      // pod anteni + cyan ışık
      ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x + w * 0.7, y); ctx.lineTo(x + w * 0.78, y - 9); ctx.stroke();
      ctx.fillStyle = MAT.cyan; ctx.beginPath(); ctx.arc(x + w * 0.78, y - 10, 2, 0, Math.PI * 2); ctx.fill();
    }

    // --- pencereler ---
    const winY = y + h * 0.3, winH = h * 0.42;
    if (delivery) {
      // teslim edilen oda: tek büyük pencere + kapı + numara
      const ww = Math.min(w * 0.4, 46);
      drawWindow(ctx, x + w * 0.5 - ww * 0.5, winY, ww, winH, style, warm, { side: 1, col: '#7fd86a' });
      // kapı
      ctx.fillStyle = MAT.door; U.roundRect(ctx, x + w * 0.16, y + h * 0.42, 12, h * 0.5, 2); ctx.fill(); strokePath(ctx, OUTLINE, 1.6);
      ctx.fillStyle = MAT.warm2; ctx.beginPath(); ctx.arc(x + w * 0.16 + 9, y + h * 0.68, 1.2, 0, Math.PI * 2); ctx.fill();
      // tür rozeti
      ctx.fillStyle = U.rgba('#000', 0.45); ctx.beginPath(); ctx.arc(x + w * 0.82, y + h * 0.5, 8, 0, Math.PI * 2); ctx.fill();
      drawGlyph(ctx, x + w * 0.82, y + h * 0.5, 5, type.glyph, acc);
    } else {
      // yaşam katı: 1-2 pencere (içinde silüet), balkon karakteri
      if (w > 46) {
        const ww = Math.min(w * 0.26, 26);
        const gap = w > 84 ? w * 0.22 : 0;
        const midx = x + w * (cos.charSide ? 0.4 : 0.6);
        drawWindow(ctx, midx - ww / 2 - gap / 2, winY, ww, winH, style, warm, { side: cos.charSide, col: cos.windowKind === 'alien' ? '#7fd86a' : '#dfe8f2' });
        if (gap > 0) drawWindow(ctx, midx - ww / 2 + gap / 2, winY, ww, winH, style, warm, null);
        // kapı (ev/apartman)
        if (style !== 'pod') {
          const dx = x + (cos.charSide ? w - 16 : 6);
          ctx.fillStyle = U.mix(MAT.door, tint, 0.2); U.roundRect(ctx, dx, y + h * 0.44, 10, h * 0.5, 2); ctx.fill(); strokePath(ctx, OUTLINE, 1.6);
        }
      } else {
        // dar kat: küçük ışık
        ctx.fillStyle = warm; U.roundRect(ctx, x + w * 0.5 - 5, winY + 3, 10, winH * 0.5, 2); ctx.fill(); strokePath(ctx, OUTLINE, 1.6);
      }

      // numara plakası
      if (w > 40) {
        ctx.fillStyle = MAT.plaque; U.roundRect(ctx, x + w * 0.5 - 16, y + h - 11, 32, 9, 3); ctx.fill();
        ctx.fillStyle = MAT.rim; ctx.font = `bold ${Math.max(7, Math.floor(h * 0.14))}px system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(cos.code || 'No.24', x + w * 0.5, y + h - 6);
      }

      // balkon + karakter
      if (cos.hasBalcony && w > 54) {
        const side = cos.charSide ? -1 : 1;
        const bx = side > 0 ? x + w - 2 : x - 12 + 2;
        const balY = y + h * 0.6;
        // saksı/çiçeklik (ev) veya panel (pod)
        ctx.fillStyle = MAT.railing;
        U.roundRect(ctx, bx - (side > 0 ? 0 : 2), balY, 16, 4, 1.5); ctx.fill(); strokePath(ctx, OUTLINE, 1.6);
        ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(bx, balY); ctx.lineTo(bx, balY - 7); ctx.moveTo(bx + 14, balY); ctx.lineTo(bx + 14, balY - 7); ctx.moveTo(bx, balY - 7); ctx.lineTo(bx + 14, balY - 7); ctx.stroke();
        if (style === 'home') { // saksı
          ctx.fillStyle = '#7a4a30'; U.roundRect(ctx, bx + 1, balY - 4, 4, 4, 1); ctx.fill();
          ctx.fillStyle = PAL.green; ctx.beginPath(); ctx.arc(bx + 3, balY - 5, 2.4, 0, Math.PI * 2); ctx.fill();
        }
        drawChar(ctx, bx + 9, balY - 1, cos.charKind || 'alien', { scale: 1.05, panic, t, phase: cos.phase || 0, flip: side < 0 });
      }
    }

    // kalkan parıltısı (game.js dışarıdan da çiziyor)
    if (opts.shieldT) {
      ctx.strokeStyle = U.rgba(PAL.blue, 0.6 + 0.3 * Math.sin(t * 6));
      ctx.lineWidth = 2.5; ctx.shadowColor = PAL.blue; ctx.shadowBlur = 14;
      U.roundRect(ctx, x - 5, y - 5, w + 10, h + 10, r + 4); ctx.stroke();
    }

    ctx.restore();
  }

  global.GS = global.GS || {};
  global.GS.Cargo = { TYPES, PAL, MAT, pickType, drawCargo, drawChar, styleForFloor };
})(window);
