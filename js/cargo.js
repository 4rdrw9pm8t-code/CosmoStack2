/* =========================================================================
 * GALACTIC STACK: CHAOS CARGO
 * cargo.js — kargo türleri + karakterli yaşam modülü çizimi
 *
 * Sanat yönü: elle-çizilmiş chunky çizgi-roman (Apple Arcade temizliği).
 *   • Asılı kargo  → temiz endüstriyel sandık (XJ-42 etiketi, yıpranmış çelik)
 *   • Yerleşen blok → içinde uzaylı/robot/astronot yaşayan yaşam modülü (balkon)
 * ========================================================================= */
(function (global) {
  'use strict';
  const U = global.GS.U;

  // Oynanış/juice accent paleti (tür kodlaması + efektler)
  const PAL = {
    green: '#3fe06a',   // canlı / başarı
    blue: '#33d9e6',    // standart / kalkan
    red: '#ff3d6e',     // kesim / tehlike
    purple: '#12092b',  // uzay zemini
    gold: '#ffcf4d',    // perfect
    white: '#eaf6f2',
  };

  // Sahne/materyal paleti (referanstan)
  const MAT = {
    steel1: '#9aa4b2', steel2: '#6c7686', steelDark: '#3f4655',
    rust: '#7a5a48', panel: '#2b3242', rim: '#c7d2de',
    glass: '#1d3a4a', glassLit: '#6fe6d8',
    magenta: '#ff3fa0', cyan: '#3fe0d0',
    balcony: '#4a5364', railing: '#7f8b9a',
  };

  const OUTLINE = '#1a1622';
  const OW = 2.2; // outline kalınlığı

  const TYPES = {
    metal: {
      id: 'metal', name: 'Standart Kargo', color: PAL.blue, accent: MAT.cyan,
      weight: 1.0, glyph: 'box', tint: '#8f99a8',
      swayFn: () => 0,
      desc: 'Güvenilir çelik konteyner. Öngörülebilir.',
    },
    living: {
      id: 'living', name: 'Canlı Kargo', color: PAL.green, accent: '#4fe07a',
      weight: 1.0, glyph: 'bio', tint: '#7c9a72',
      swayFn: (t) => Math.sin(t * 7.3) * 10 + Math.sin(t * 2.1) * 4,
      desc: 'İçindeki yaratık panikleyip ağırlık merkezini kaydırır.',
    },
    liquid: {
      id: 'liquid', name: 'Sıvı Azot', color: '#7fe9ff', accent: '#7fe9ff',
      weight: 0.55, glyph: 'cryo', tint: '#7a92a6',
      swayFn: (t) => Math.sin(t * 3.7 + Math.sin(t * 1.3)) * 14,
      desc: 'Çok hafif, düzensiz yalpalar. Momentum yönetimi zor.',
    },
    blackhole: {
      id: 'blackhole', name: 'Anti-Graviti', color: '#b06bff', accent: '#c08bff',
      weight: 1.3, glyph: 'grav', tint: '#6a5a86',
      onPlace: (game) => { game.stabilizeTower(2.0); game.audio.shield(); },
      swayFn: () => 0,
      desc: 'Yerleştiğinde kule sallantısını 2 sn dondurur — nefes al.',
    },
    fragile: {
      id: 'fragile', name: 'Patlayıcı Kargo', color: PAL.red, accent: '#ff5d3d',
      weight: 0.9, glyph: 'haz', risk: 'fragile', tint: '#9a6a5a',
      swayFn: () => 0,
      desc: 'Mükemmele yakın oturmazsa patlar ve can götürür.',
    },
  };

  function pickType(rng, floor) {
    if (floor < 4) return TYPES.metal;
    const roll = rng();
    const chaos = U.clamp(U.map(floor, 4, 60, 0.15, 0.62), 0.15, 0.62);
    if (roll > 1 - chaos) {
      const specials = [TYPES.living, TYPES.liquid, TYPES.blackhole, TYPES.fragile];
      const w = [0.34, 0.30, 0.18, 0.18];
      let r = rng(), acc = 0;
      for (let i = 0; i < specials.length; i++) { acc += w[i]; if (r <= acc) return specials[i]; }
      return specials[0];
    }
    return TYPES.metal;
  }

  // ---------------------------------------------------------------------
  // Küçük yardımcılar
  // ---------------------------------------------------------------------
  function strokePath(ctx, color, w) {
    ctx.strokeStyle = color || OUTLINE; ctx.lineWidth = w || OW;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  }

  // tür glifi (etiket ikonu)
  function drawGlyph(ctx, cx, cy, s, glyph, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = color; ctx.fillStyle = color;
    if (glyph === 'box') {
      U.roundRect(ctx, -s, -s * 0.8, s * 2, s * 1.6, 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s, -s * 0.3); ctx.lineTo(s, -s * 0.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -s * 0.3); ctx.lineTo(0, s * 0.8); ctx.stroke();
    } else if (glyph === 'bio') {
      ctx.beginPath(); ctx.arc(0, 0, s * 0.9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, s * 0.35, 0, Math.PI * 2); ctx.fill();
    } else if (glyph === 'cryo') {
      for (let i = 0; i < 3; i++) {
        ctx.save(); ctx.rotate((i / 3) * Math.PI);
        ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.stroke();
        ctx.restore();
      }
    } else if (glyph === 'grav') {
      ctx.beginPath(); ctx.arc(0, 0, s * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.4, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (glyph === 'haz') {
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s, s * 0.7); ctx.lineTo(-s, s * 0.7); ctx.closePath(); ctx.stroke();
      ctx.font = `bold ${Math.floor(s * 1.1)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, s * 0.15);
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------
  // Karakterler: uzaylı / robot / astronot — el sallar, panikler
  // ---------------------------------------------------------------------
  function drawChar(ctx, cx, footY, kind, o) {
    o = o || {};
    const s = o.scale || 1;
    const flip = o.flip ? -1 : 1;
    const panic = o.panic || 0;
    const t = o.t || 0;
    const ph = o.phase || 0;
    const wob = panic > 0.3 ? Math.sin(t * 16 + ph) * 2 * panic : 0;

    ctx.save();
    ctx.translate(cx + wob, footY);
    ctx.scale(s * flip, s);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    const bodyH = 9, headR = 4.2;
    // suit renkleri
    let suit, skin, visor;
    if (kind === 'alien') { suit = '#ff8a3d'; skin = '#7fd86a'; visor = null; }
    else if (kind === 'robot') { suit = '#aeb8c6'; skin = '#c9d3df'; visor = MAT.cyan; }
    else { suit = '#eef3f8'; skin = '#eef3f8'; visor = '#3a6ea5'; }

    // bacaklar
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-1.6, -0.5); ctx.lineTo(-1.6, -3.5); ctx.moveTo(1.6, -0.5); ctx.lineTo(1.6, -3.5); ctx.stroke();

    // gövde
    ctx.fillStyle = suit;
    U.roundRect(ctx, -3, -bodyH - 3, 6, bodyH, 2.4); ctx.fill(); strokePath(ctx, OUTLINE, 1.8);

    // kollar — panik: iki kol yukarı; normal: bir kol sallar
    const shoulderY = -bodyH - 1;
    const wave = Math.sin(t * 6 + ph) * 0.5 + 0.5; // 0..1
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 2.2;
    if (panic > 0.4) {
      const a = 2 + wave * 1.5;
      ctx.beginPath(); ctx.moveTo(-2.5, shoulderY); ctx.lineTo(-4.5, shoulderY - 3 - a); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2.5, shoulderY); ctx.lineTo(4.5, shoulderY - 3 - a); ctx.stroke();
    } else {
      // sağ kol el sallar
      const wy = shoulderY - 3 - wave * 3;
      ctx.beginPath(); ctx.moveTo(2, shoulderY); ctx.lineTo(4.5, wy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, shoulderY); ctx.lineTo(-3.5, shoulderY + 2); ctx.stroke();
    }

    // baş
    const hy = -bodyH - 3 - headR;
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(0, hy, headR, 0, Math.PI * 2); ctx.fill(); strokePath(ctx, OUTLINE, 1.8);

    if (kind === 'astro' || kind === 'robot') {
      // vizör
      ctx.fillStyle = visor;
      U.roundRect(ctx, -headR * 0.7, hy - headR * 0.4, headR * 1.4, headR * 0.9, 1.6); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      U.roundRect(ctx, -headR * 0.5, hy - headR * 0.25, headR * 0.5, headR * 0.35, 1); ctx.fill();
    }
    if (kind === 'alien') {
      // gözler
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.ellipse(-1.5, hy - 0.3, 1, 1.5, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(1.5, hy - 0.3, 1, 1.5, -0.3, 0, Math.PI * 2); ctx.fill();
      // anten
      ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, hy - headR); ctx.lineTo(0, hy - headR - 3); ctx.stroke();
      ctx.fillStyle = PAL.green; ctx.beginPath(); ctx.arc(0, hy - headR - 3.5, 1.3, 0, Math.PI * 2); ctx.fill();
    }
    if (kind === 'robot') {
      ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, hy - headR); ctx.lineTo(0, hy - headR - 3); ctx.stroke();
      ctx.fillStyle = PAL.red; ctx.beginPath(); ctx.arc(0, hy - headR - 3.5, 1.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // pencereden bakan kafa
  function drawWindowFace(ctx, x, y, w, h, kind, lit) {
    ctx.save();
    // cam
    ctx.fillStyle = lit ? MAT.glassLit : MAT.glass;
    U.roundRect(ctx, x, y, w, h, 3); ctx.fill();
    strokePath(ctx, OUTLINE, 1.8);
    if (lit) {
      // kafa
      ctx.save();
      ctx.beginPath(); U.roundRect(ctx, x, y, w, h, 3); ctx.clip();
      const cx = x + w / 2, cy = y + h * 0.75, r = Math.min(w, h) * 0.32;
      ctx.fillStyle = kind === 'alien' ? '#7fd86a' : kind === 'robot' ? '#c9d3df' : '#eef3f8';
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(cx - r * 0.4, cy - r * 0.1, 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + r * 0.4, cy - r * 0.1, 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------------
  // Ana modül çizimi
  //   mode: 'crate' (asılı) | 'habitat' (yerleşik)
  // ---------------------------------------------------------------------
  function drawCargo(ctx, x, y, w, h, type, opts) {
    opts = opts || {};
    const mode = opts.mode || 'habitat';
    const cos = opts.cosmetic || {};
    const r = Math.min(9, h * 0.22);
    const acc = type.accent;
    const t = opts.t || 0;
    const panic = opts.panic || 0;

    ctx.save();

    // yumuşak zemin gölgesi
    if (opts.glow !== false) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(x + w / 2, y + h + 3, w * 0.46, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // --- gövde (yıpranmış çelik, kozmetik ton çeşitliliğiyle) ---
    const tint = cos.bodyTint || type.tint || MAT.steel1;
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, U.mix(MAT.steel1, tint, 0.5));
    g.addColorStop(0.55, U.mix(MAT.steel2, tint, 0.45));
    g.addColorStop(1, U.mix(MAT.steelDark, tint, 0.2));
    ctx.fillStyle = g;
    U.roundRect(ctx, x, y, w, h, r); ctx.fill();

    // yıpranma çizgileri (hafif)
    ctx.save();
    ctx.beginPath(); U.roundRect(ctx, x, y, w, h, r); ctx.clip();
    ctx.strokeStyle = U.rgba(MAT.rust, 0.22); ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const sx = x + w * (0.2 + i * 0.3) + ((cos.streak || 0) % 7) * 2;
      ctx.beginPath(); ctx.moveTo(sx, y + 2); ctx.lineTo(sx + 2, y + h - 2); ctx.stroke();
    }
    // üst ışık paneli
    const topShine = ctx.createLinearGradient(0, y, 0, y + h * 0.4);
    topShine.addColorStop(0, 'rgba(255,255,255,0.18)'); topShine.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = topShine; ctx.fillRect(x, y, w, h * 0.4);
    ctx.restore();

    // dış outline
    U.roundRect(ctx, x, y, w, h, r); strokePath(ctx, OUTLINE, OW);

    // --- üst kapak rimi + kelepçeler ---
    const rimH = Math.max(5, h * 0.16);
    ctx.fillStyle = MAT.steelDark;
    U.roundRect(ctx, x + 2, y + 1.5, w - 4, rimH, r * 0.6); ctx.fill(); strokePath(ctx, OUTLINE, 1.6);
    ctx.fillStyle = acc;
    const clampN = Math.max(2, Math.floor(w / 42));
    for (let i = 0; i < clampN; i++) {
      const cxp = x + (i + 0.5) * (w / clampN);
      U.roundRect(ctx, cxp - 3, y + 2.5, 6, rimH - 2, 1.5); ctx.fill();
    }

    // --- yan cyan accent barlar ---
    ctx.fillStyle = acc;
    ctx.globalAlpha = 0.9;
    U.roundRect(ctx, x + 3, y + rimH + 2, 3, h - rimH - 8, 1.5); ctx.fill();
    U.roundRect(ctx, x + w - 6, y + rimH + 2, 3, h - rimH - 8, 1.5); ctx.fill();
    ctx.globalAlpha = 1;

    // --- alt magenta şerit ---
    ctx.fillStyle = MAT.magenta;
    U.roundRect(ctx, x + 6, y + h - 5, w - 12, 3, 1.5); ctx.fill();

    if (mode === 'crate') {
      // asılı sandık: merkezi etiket plakası + glif + kod
      const pw = Math.min(w * 0.5, 54), pcx = x + w / 2, pcy = y + h * 0.54;
      ctx.fillStyle = MAT.panel;
      U.roundRect(ctx, pcx - pw / 2, pcy - h * 0.2, pw, h * 0.4, 4); ctx.fill(); strokePath(ctx, OUTLINE, 1.6);
      drawGlyph(ctx, pcx - pw * 0.22, pcy, Math.min(7, h * 0.16), type.glyph, acc);
      if (w > 70) {
        ctx.fillStyle = MAT.rim; ctx.font = `bold ${Math.max(9, Math.floor(h * 0.2))}px system-ui, sans-serif`;
        ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(cos.code || 'XJ-42', pcx - pw * 0.05, pcy);
      }
    } else {
      // yaşam modülü: pencere + balkon + karakterler
      const winY = y + rimH + 4, winH = h - rimH - 12;
      if (w > 46) {
        // pencere (bir karakter içeri bakar)
        const ww = Math.min(w * 0.34, 34);
        const wx = x + w * 0.5 - ww * 0.5 + (cos.charSide ? -w * 0.14 : w * 0.14);
        drawWindowFace(ctx, wx, winY + 2, ww, Math.max(10, winH - 4), cos.windowKind || 'alien', true);
        // yan etiket kodu (küçük)
        ctx.fillStyle = U.rgba(MAT.rim, 0.8);
        ctx.font = `bold ${Math.max(7, Math.floor(h * 0.14))}px system-ui`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(cos.code || 'XJ-42', x + w * 0.5 + (cos.charSide ? w * 0.22 : -w * 0.22), y + h - 9);
      } else {
        // dar blok: sadece küçük ışık paneli
        ctx.fillStyle = MAT.glassLit;
        U.roundRect(ctx, x + w * 0.5 - 4, winY + winH * 0.3, 8, 4, 1.5); ctx.fill();
      }

      // balkon + duran karakter
      if (cos.hasBalcony && w > 54) {
        const side = cos.charSide ? -1 : 1;
        const bx = side > 0 ? x + w - 2 : x - 12 + 2;
        const balY = y + h * 0.62;
        // platform
        ctx.fillStyle = MAT.balcony;
        U.roundRect(ctx, bx - (side > 0 ? 0 : 2), balY, 16, 4, 1.5); ctx.fill(); strokePath(ctx, OUTLINE, 1.6);
        // korkuluk
        ctx.strokeStyle = OUTLINE; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx, balY); ctx.lineTo(bx, balY - 7);
        ctx.moveTo(bx + 14 * (side > 0 ? 1 : 1) - (side > 0 ? 0 : 0), balY);
        ctx.lineTo(bx + 14, balY - 7);
        ctx.moveTo(bx, balY - 7); ctx.lineTo(bx + 14, balY - 7);
        ctx.stroke();
        // karakter
        drawChar(ctx, bx + 7, balY - 1, cos.charKind || 'alien',
          { scale: 1.05, panic, t, phase: cos.phase || 0, flip: side < 0 });
      }
    }

    // --- kalkan parıltısı (opsiyonel, game.js dışarıdan da çiziyor) ---
    if (opts.shieldT) {
      ctx.strokeStyle = U.rgba(PAL.blue, 0.6 + 0.3 * Math.sin(t * 6));
      ctx.lineWidth = 2.5; ctx.shadowColor = PAL.blue; ctx.shadowBlur = 14;
      U.roundRect(ctx, x - 5, y - 5, w + 10, h + 10, r + 4); ctx.stroke();
    }

    ctx.restore();
  }

  global.GS = global.GS || {};
  global.GS.Cargo = { TYPES, PAL, MAT, pickType, drawCargo, drawChar };
})(window);
