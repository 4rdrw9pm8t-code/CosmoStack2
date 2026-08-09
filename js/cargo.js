/* =========================================================================
 * GALACTIC STACK: CHAOS CARGO
 * cargo.js — kargo türleri, fizik profilleri ve prosedürel çizimleri
 *
 * Her kargo türü çekirdek "salınım + kesim" mekaniğini korur ama
 * kendine has bir fizik/görsel davranış katarak kaos üretir.
 * ========================================================================= */
(function (global) {
  'use strict';
  const U = global.GS.U;

  // Tema renk paleti (GDD ile birebir)
  const PAL = {
    green: '#00ff88',
    blue: '#00e1ff',
    red: '#ff0055',
    purple: '#12092b',
    gold: '#ffcc00',
    white: '#eaffff',
  };

  /*
   * swayFn(t, base, height): salınan kutunun ekstra yatay ofsetini döndürür.
   * onPlace(game): kutu yerleştiğinde tetiklenen özel etki.
   * risk: 'fragile' ise mükemmel-değil yerleşme patlamayla sonuçlanır.
   */
  const TYPES = {
    metal: {
      id: 'metal', name: 'Standart Kargo', color: PAL.blue, accent: '#0088aa',
      weight: 1.0, glyph: '▢',
      swayFn: () => 0,
      desc: 'Güvenilir çelik konteyner. Öngörülebilir.',
    },
    living: {
      id: 'living', name: 'Canlı Kargo', color: PAL.green, accent: '#00aa55',
      weight: 1.0, glyph: '◉',
      // içindeki yaratık koşturur → ağırlık merkezi kayar (yüksek frekanslı ikinci sinüs)
      swayFn: (t) => Math.sin(t * 7.3) * 10 + Math.sin(t * 2.1) * 4,
      desc: 'İçindeki yaratık panikleyip ağırlık merkezini kaydırır.',
    },
    liquid: {
      id: 'liquid', name: 'Sıvı Azot', color: '#66f0ff', accent: '#22aacc',
      weight: 0.55, glyph: '≈',
      // hafif ve düzensiz yalpalar
      swayFn: (t) => Math.sin(t * 3.7 + Math.sin(t * 1.3)) * 14,
      desc: 'Çok hafif, düzensiz yalpalar. Momentum yönetimi zor.',
    },
    blackhole: {
      id: 'blackhole', name: 'Anti-Graviti', color: '#b06bff', accent: '#6a2bd9',
      weight: 1.3, glyph: '⊛',
      swayFn: () => 0,
      // yerleştiğinde kuleyi 2 saniye stabilize eder (nefes anı)
      onPlace: (game) => { game.stabilizeTower(2.0); game.audio.shield(); },
      desc: 'Yerleştiğinde kule sallantısını 2 sn dondurur — nefes al.',
    },
    fragile: {
      id: 'fragile', name: 'Patlayıcı Kargo', color: PAL.red, accent: '#aa0033',
      weight: 0.9, glyph: '☢', risk: 'fragile',
      swayFn: () => 0,
      desc: 'Mükemmele yakın oturmazsa patlar ve can götürür.',
    },
  };

  // Yüksekliğe göre ağırlıklı kargo seçimi (zorluk eğrisi)
  function pickType(rng, floor) {
    if (floor < 4) return TYPES.metal; // ilk katlar hep güvenli (öğretici)
    const roll = rng();
    // yükseldikçe kaos artar
    const chaos = U.clamp(U.map(floor, 4, 60, 0.15, 0.62), 0.15, 0.62);
    if (roll > 1 - chaos) {
      const specials = [TYPES.living, TYPES.liquid, TYPES.blackhole, TYPES.fragile];
      // fragile ve blackhole biraz daha nadir
      const w = [0.34, 0.30, 0.18, 0.18];
      let r = rng(), acc = 0;
      for (let i = 0; i < specials.length; i++) { acc += w[i]; if (r <= acc) return specials[i]; }
      return specials[0];
    }
    return TYPES.metal;
  }

  // --- Kargo görseli çizimi (neon konteyner + tür rozeti) ------------------
  function drawCargo(ctx, x, y, w, h, type, opts) {
    opts = opts || {};
    const r = Math.min(8, h * 0.28);
    const col = type.color, acc = type.accent;

    ctx.save();
    // gövde
    if (opts.glow !== false) { ctx.shadowColor = col; ctx.shadowBlur = opts.shieldT ? 26 : 14; }
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, U.mix(col, '#ffffff', 0.25));
    grad.addColorStop(0.5, col);
    grad.addColorStop(1, U.mix(col, '#000000', 0.35));
    ctx.fillStyle = grad;
    U.roundRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.shadowBlur = 0;

    // koyu iç panel
    ctx.fillStyle = U.rgba(acc, 0.35);
    U.roundRect(ctx, x + 3, y + 3, w - 6, h - 6, Math.max(2, r - 3));
    ctx.fill();

    // teknik çizgiler / paneller
    ctx.strokeStyle = U.rgba('#000000', 0.30);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, y + 4); ctx.lineTo(x + w * 0.5, y + h - 4);
    ctx.stroke();
    ctx.strokeStyle = U.rgba(U.mix(col, '#ffffff', 0.5), 0.5);
    ctx.beginPath();
    ctx.moveTo(x + 5, y + h * 0.5); ctx.lineTo(x + w - 5, y + h * 0.5);
    ctx.stroke();

    // üst kenar parlak neon şerit
    ctx.fillStyle = U.mix(col, '#ffffff', 0.6);
    U.roundRect(ctx, x + 4, y + 2, w - 8, 2.5, 1);
    ctx.fill();

    // tür rozeti (ortada)
    if (w > 26) {
      ctx.fillStyle = U.rgba('#000000', 0.5);
      const bs = Math.min(h * 0.6, 20);
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, bs / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = U.mix(col, '#ffffff', 0.7);
      ctx.font = `bold ${Math.floor(bs * 0.8)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(type.glyph, x + w / 2, y + h / 2 + 1);
    }

    // yerleşik "canlı kule" pencereleri (yaratık paniği için)
    if (opts.windows && w > 40) {
      const cols = Math.max(2, Math.floor(w / 26));
      const panic = opts.panic || 0;
      for (let i = 0; i < cols; i++) {
        const wx = x + 8 + (i + 0.5) * ((w - 16) / cols) - 3;
        const wy = y + h * 0.28;
        const lit = ((i * 7 + Math.floor(x)) % 3) !== 0;
        ctx.fillStyle = lit ? U.rgba(PAL.gold, 0.85 - panic * 0.3) : U.rgba('#000', 0.4);
        U.roundRect(ctx, wx, wy, 6, 6, 1.5);
        ctx.fill();
        // panik halinde cama yapışan minik uzaylı
        if (lit && panic > 0.4 && ((i + Math.floor(opts.t || 0)) % 2 === 0)) {
          ctx.fillStyle = U.rgba('#0a0a0a', 0.8);
          ctx.beginPath();
          ctx.arc(wx + 3, wy + 3, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  global.GS = global.GS || {};
  global.GS.Cargo = { TYPES, PAL, pickType, drawCargo };
})(window);
