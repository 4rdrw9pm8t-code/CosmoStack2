/* =========================================================================
 * GALACTIC STACK: CHAOS CARGO
 * game.js — çekirdek oyun motoru: durum makinesi, fizik, kesim, combo, juice
 * ========================================================================= */
(function (global) {
  'use strict';
  const U = global.GS.U;
  const Cargo = global.GS.Cargo;
  const PAL = Cargo.PAL;
  const MAT_CYAN = Cargo.MAT.cyan;
  const MAT_MAGENTA = Cargo.MAT.magenta;

  // Sabit mantıksal çözünürlük (fizik bu koordinatlarda çalışır)
  const W = 480, H = 800;
  const BLOCK_H = 46;           // karakterli yaşam modülleri için daha yüksek
  const BASE_W = 132;
  const MIN_W = 10;             // bu genişliğin altına düşülemez
  const PERFECT_EPS = 5;        // mükemmel hizalama toleransı (px)
  // Perfect adalet koruması: merkezden geçerken yatay hız (px/s) bununla sınırlanır.
  // Kare-başı adım ≈ MAX_CENTER_SPEED/60 ≈ 9.3px < perfect bandı (2·EPS=10px) → yüksek
  // katta bile perfect fiziksel olarak yakalanabilir kalır (P1). Yalnız ~kat 37+ etkilenir.
  const MAX_CENTER_SPEED = 560;
  const RAIL_Y = 62;
  const HANG_TOP_Y = 168;       // salınan kutunun üst kenarı
  const DESIRED_TOP_Y = 430;    // kule tepesinin hedef ekran Y'si
  const REGEN_AT_COMBO = 3;     // perfects needed for a shield reward
  // --- Balance model (no cutting; blocks keep full width) ---
  // Forgiving by design (Tower-Bloxx lesson): a slip only nudges the lean; several bad
  // drops (or one wild miss) topple. A perfect drop straightens the tower (recovery).
  const LEAN_LIMIT = 100;       // |lean| past which the tower topples (dramatic but reachable)
  const MAX_OVERHANG = 96;      // a badly missed drop (offset beyond this) falls off immediately

  const STATE = { MENU: 'menu', AIMING: 'aiming', DROPPING: 'dropping', OVER: 'over' };

  class Game {
    constructor(audio, particles) {
      this.audio = audio;
      this.particles = particles;
      this.W = W; this.H = H;
      this.best = parseInt(localStorage.getItem('gs_best') || '0', 10) || 0;
      this.onScore = null; this.onOver = null; this.onState = null; this.onBanner = null;
      this.reset(true);
    }

    _resolveSeed() {
      if (this.fixedSeed != null) return (this.fixedSeed >>> 0);
      try {
        const q = new URLSearchParams(global.location ? global.location.search : '');
        const s = q.get('seed');
        if (s != null && s !== '') {
          const n = parseInt(s, 10);
          if (!isNaN(n)) return (n >>> 0);
        }
      } catch (e) { /* location yoksa sorun değil */ }
      return (Date.now() & 0xffffffff) >>> 0;
    }

    reset(toMenu) {
      // Injectable seed: (1) this.fixedSeed, (2) URL ?seed=, (3) wall clock.
      // A fixed seed makes the whole run (cargo type, swing, wind, meteors) reproducible
      // → daily seed / replay / leaderboard verification. (crane-swing Open Q #1)
      const seed = this._resolveSeed();
      this.seed = seed;
      // GAMEPLAY rng: only game-deterministic draws (type, phase, wind, meteor, cosmetics).
      this.rng = U.makeRng(seed);
      // FX rng: cosmetics/juice only (screen shake, debris) — every PER-FRAME draw comes from
      // here so the gameplay rng stream is not coupled to frame count / FPS. (crane-swing Open Q #2)
      this.fxRng = U.makeRng((seed ^ 0x1b56c4e9) >>> 0);
      this.bg = new global.GS.Background(U.makeRng(seed ^ 0x9e3779b1));
      this.particles.clear();

      this.blocks = [{ x: W / 2, w: BASE_W, type: Cargo.TYPES.metal, cut: 0, born: 0, cosmetic: this._makeCosmetic(Cargo.TYPES.metal) }];
      this.floor = 0;
      this.score = 0;
      this.credits = parseInt(localStorage.getItem('gs_credits') || '0', 10) || 0;
      this.runCredits = 0;
      this.combo = 0;
      this.bestCombo = 0;
      this.perfects = 0;
      this.lives = 3;
      this.shield = false;
      this.camIndex = 0;
      this.lean = 0;                      // signed tower drift (px): top.x - baseCenter

      // features
      this.continues = 1;                 // one free continue per run (revive)
      this._lastZone = this.bg.zoneName(0);
      this.nextWidthBonus = 0;            // clutch reward widens the next module
      this.floaters = [];                 // rising "+N cr" / label popups

      // juice
      this.shake = 0; this.shakeX = 0; this.shakeY = 0;
      this.flash = 0; this.flashColor = '#ffffff';
      this.hitStop = 0;                   // brief freeze on impact for weight
      this.t = 0;

      // sway / stabilize
      this.stabilizeTimer = 0;
      this.swayX = 0;

      // çevre
      this.wind = 0; this.windTarget = 0; this.windTimer = 3;
      this.meteors = [];
      this.meteorTimer = 6;
      this.jolt = 0; this.joltV = 0;

      // combo popup
      this.popup = null;

      this.state = toMenu ? STATE.MENU : STATE.AIMING;
      if (!toMenu) this._spawnActive();
      this._setState(this.state);
    }

    start() {
      // normal (random-seed) run
      this.dailyMode = false;
      this.fixedSeed = null;
      this.reset(false);
    }

    startDaily() {
      // Daily Challenge: one fixed tower per calendar day (uses the seeded RNG).
      const d = new Date();
      this.dailyMode = true;
      this.fixedSeed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
      this.reset(false);
    }

    // Revive at the exact height you fell (one free continue per run).
    continueRun() {
      if (this.state !== STATE.OVER || this.continues <= 0) return false;
      this.continues--;
      this.lives = Math.max(this.lives, 1);
      this.shield = true;                 // safety shield on return
      this.combo = 0;
      this.lean *= 0.3;                   // steadied on revive
      this.stabilizeTower(1.6);           // brief grace: tower steadied
      this.flash = 0.4; this.flashColor = PAL.blue;
      this._spawnActive();
      this._setState(STATE.AIMING);
      if (this.onScore) this.onScore(this);
      return true;
    }

    _setState(s) { this.state = s; if (this.onState) this.onState(s); }

    // --- yardımcı ekran koordinatı ---------------------------------------
    screenYtop(i) { return DESIRED_TOP_Y + (this.camIndex - i) * BLOCK_H; }

    // zorluk eğrisi
    _amplitude() { return U.clamp(U.map(this.floor, 0, 45, W * 0.14, W * 0.44), W * 0.14, W * 0.46); }
    _swingSpeed(type) {
      let s = U.clamp(U.map(this.floor, 0, 45, 1.5, 3.3), 1.5, 3.6);
      if (type && type.id === 'liquid') s *= 1.25;
      return s;
    }

    _makeCosmetic(type) {
      const L = 'ABCDEFGHJKLMNPRSTXYZ';
      const rng = this.rng || Math.random;
      const code = U.pick(rng, L.split('')) + U.pick(rng, L.split('')) + '-' +
        (10 + Math.floor(rng() * 89));
      const kinds = ['alien', 'robot', 'astro'];
      // canlı kargoda uzaylı ağırlıklı
      const charKind = type && type.id === 'living'
        ? (rng() < 0.7 ? 'alien' : U.pick(rng, kinds))
        : U.pick(rng, kinds);
      return {
        code,
        charKind,
        windowKind: U.pick(rng, kinds),
        charSide: rng() < 0.5 ? 1 : 0,
        hasBalcony: rng() < 0.72,
        phase: rng() * Math.PI * 2,
        streak: Math.floor(rng() * 100),
        // gövde ton çeşitliliği (referanstaki tan/gri/mavi/mor karışımı)
        bodyTint: U.pick(rng, ['#8f99a8', '#9c8f7a', '#7c8a9c', '#8a8498', '#94867a']),
      };
    }

    _spawnActive() {
      const top = this.blocks[this.blocks.length - 1];
      const type = Cargo.pickType(this.rng, this.floor + 1);
      // clutch reward: the next module is slightly wider (forgiveness)
      const w = Math.min(BASE_W, top.w + (this.nextWidthBonus || 0));
      this.nextWidthBonus = 0;
      this.active = {
        w,
        type,
        phase: this.rng() * Math.PI * 2,
        x: W / 2,
        y: HANG_TOP_Y,
        vy: 0,
        cosmetic: this._makeCosmetic(type),
      };
      this.jolt = 0; this.joltV = 0;
    }

    // --- girdi -----------------------------------------------------------
    onTap() {
      this.audio.resume();
      if (this.state === STATE.MENU || this.state === STATE.OVER) { this.start(); return; }
      if (this.state !== STATE.AIMING) return;
      // bırak
      this.active.vy = 4;
      this._setState(STATE.DROPPING);
    }

    // --- kule stabilizasyonu (anti-graviti kargo) ------------------------
    stabilizeTower(sec) { this.stabilizeTimer = Math.max(this.stabilizeTimer, sec); }

    // --- main update -----------------------------------------------------
    update(dt) {
      dt = Math.min(dt, 1 / 30); // spiral-of-death guard
      this.t += dt;
      this._updateFloaters(dt);
      // hit-stop: brief freeze on impact for weight (background still drifts)
      if (this.hitStop > 0) { this.hitStop -= dt; this.bg.update(dt); return; }
      this.bg.update(dt);
      this.particles.update(dt);

      // smooth camera follow
      this.camIndex = U.approach(this.camIndex, this.blocks.length - 1, dt, 6);

      // juice damping
      this.shake = U.approach(this.shake, 0, dt, 6);
      const sm = this.shake;
      this.shakeX = (this.fxRng() * 2 - 1) * sm;
      this.shakeY = (this.fxRng() * 2 - 1) * sm;
      this.flash = U.approach(this.flash, 0, dt, 8);
      if (this.stabilizeTimer > 0) this.stabilizeTimer -= dt;
      if (this.popup) { this.popup.life -= dt; if (this.popup.life <= 0) this.popup = null; }

      // tower wobble driven by imbalance (lean): the more off-balance, the bigger/faster
      // the sway — and it biases toward the lean direction (it wants to fall that way).
      this.instab = U.clamp(Math.abs(this.lean) / LEAN_LIMIT, 0, 1);
      const baseWobble = U.map(this.floor, 0, 60, 1.5, 3.5);
      const swaySpd = 1.4 + this.floor * 0.006 + this.instab * 4;
      // static lean (the tower tilts toward its imbalance) + oscillation ∝ instability.
      // Applied height-weighted at draw time so the base stays put and the top leans/wobbles.
      let targetSway = this.lean * 0.62 + Math.sin(this.t * swaySpd) * (baseWobble + this.instab * 26);
      if (this.stabilizeTimer > 0) targetSway = 0;
      this.swayX = U.approach(this.swayX, targetSway, dt, this.stabilizeTimer > 0 ? 8 : 5);

      // rüzgar
      if (this.floor >= 8) {
        this.windTimer -= dt;
        if (this.windTimer <= 0) {
          this.windTimer = U.range(this.rng, 2.5, 5);
          this.windTarget = U.range(this.rng, -1, 1) * U.map(this.floor, 8, 60, 0.4, 1.4);
        }
        this.wind = U.approach(this.wind, this.windTarget, dt, 1.2);
      }

      // meteorlar
      this._updateMeteors(dt);

      if (this.state === STATE.AIMING) this._updateAiming(dt);
      else if (this.state === STATE.DROPPING) this._updateDropping(dt);
    }

    _updateAiming(dt) {
      const a = this.active;

      // Efektif amplitüdü, modül grafiği ekran kenarını taşmayacak şekilde sınırla.
      // Bütçe: yarı-genişlik + tür sway'i (~14) + jolt payı (~8) + kenar boşluğu.
      // (crane-swing Open Q #4) — kesim mantığı hâlâ merkez a.x kullanır, oynanış değişmez.
      const maxAmp = W / 2 - a.w / 2 - 24;
      const amp = Math.min(this._amplitude(), Math.max(20, maxAmp));

      // Perfect adalet koruması: merkez-hızını (amp·açısal_hız) sınırla → yüksek katta
      // kutu perfect bandını tek karede atlamaz, perfect yakalanabilir kalır (P1).
      const rawSpeed = this._swingSpeed(a.type);
      const speed = Math.min(rawSpeed, MAX_CENTER_SPEED / amp);
      a.phase += speed * dt;

      // jolt yayı (meteor darbesi geri yaylanır)
      const k = 60, c = 6;
      const acc = -k * this.jolt - c * this.joltV;
      this.joltV += acc * dt; this.jolt += this.joltV * dt;

      const swing = amp * Math.sin(a.phase);
      const typeSway = a.type.swayFn ? a.type.swayFn(a.phase) : 0;
      a.x = W / 2 + swing + typeSway + this.jolt;
    }

    _updateDropping(dt) {
      const a = this.active;
      a.vy += 46 * dt;           // yerçekimi
      a.y += a.vy * BLOCK_H * dt;
      // uzay rüzgarı düşerken yatay sapma verir
      a.x += this.wind * 26 * dt;

      const targetTop = this.screenYtop(this.blocks.length - 1) - BLOCK_H;
      if (a.y >= targetTop) {
        a.y = targetTop;
        this._resolvePlacement();
      }
    }

    // --- balance placement resolution (no cutting) ----------------------
    _resolvePlacement() {
      const a = this.active;
      const below = this.blocks[this.blocks.length - 1];
      const offset = a.x - below.x;               // horizontal error vs the floor below
      const isPerfect = Math.abs(offset) <= PERFECT_EPS;

      // fragile cargo: a non-perfect drop detonates
      if (a.type.risk === 'fragile' && !isPerfect) {
        if (this.shield) { this._consumeShield(below); this._placeBalanced(below.x, a, false); return; }
        this._explodeFragile(a);
        return;
      }

      // shield auto-corrects one imperfect drop (snaps aligned, no lean added)
      if (!isPerfect && this.shield) {
        this._consumeShield(below);
        this._placeBalanced(below.x, a, false);
        return;
      }

      // hangs off more than the block can bear → tips off immediately
      if (Math.abs(offset) > MAX_OVERHANG) { this._toppleOver(a, offset); return; }

      if (isPerfect) this._perfectPlace(below, a);
      else this._leanPlace(below, a, offset);
    }

    // commit a full-width block at its real landing x (lean is managed by callers)
    _placeBalanced(x, a, perfect) { this._commit(x, BASE_W, a.type, perfect); }

    // early floors are forgiving (near-unlosable onboarding), later drops count fully
    _leanGain() { return U.clamp(U.map(this.floor, 0, 8, 0.3, 0.6), 0.3, 0.6); }

    _perfectPlace(below, a) {
      this.combo++;
      this.perfects++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.audio.perfect(this.combo);
      this._haptic(15);
      const cx = below.x;
      const topY = this.screenYtop(this.blocks.length - 1) - BLOCK_H + BLOCK_H / 2;
      this.particles.perfect(cx, topY, PAL.gold);
      this.flash = 0.5; this.flashColor = PAL.gold;
      this.shake = Math.max(this.shake, 3);
      // RECOVERY: a perfect drop straightens the tower (comeback fantasy / relief)
      const wasLeaning = Math.abs(this.lean) > 18;
      this.lean *= 0.5;
      this._popup(wasLeaning ? 'STEADIED!' : (this.combo >= 2 ? `PERFECT ×${this.combo}` : 'PERFECT'),
        wasLeaning ? PAL.green : PAL.gold);
      this._placeBalanced(cx, a, true);
      // combo reward: shield (auto-corrects the next slip) + extra straighten
      if (this.combo > 0 && this.combo % REGEN_AT_COMBO === 0) {
        this.shield = true; this.lean *= 0.4;
        this.audio.shield();
        this.particles.perfect(cx, topY, PAL.blue);
        this._popup('SHIELD!', PAL.blue);
      }
    }

    _leanPlace(below, a, offset) {
      // imperfect: full-width block sits offset → the tower leans that way and wobbles.
      // Forgiving: one slip only nudges the lean; it takes several bad drops (or one
      // wild miss) to topple. Correct by dropping toward the opposite side.
      this.combo = 0;
      this.audio.place();
      this._haptic(24);
      const cx = below.x + offset;
      const topScreen = this.screenYtop(this.blocks.length - 1) - BLOCK_H;
      this.particles.slice(cx, topScreen + BLOCK_H / 2, PAL.blue);
      this.shake = Math.max(this.shake, 3 + Math.abs(offset) * 0.04);

      const prevAbs = Math.abs(this.lean);
      this.lean += offset * this._leanGain();
      const nowAbs = Math.abs(this.lean);

      this._placeBalanced(cx, a, false);

      if (nowAbs > LEAN_LIMIT) { this._toppleOver(a, offset, true); return; }
      if (nowAbs > LEAN_LIMIT * 0.72) { this._popup('WOBBLING!', PAL.red); this.flash = Math.max(this.flash, 0.25); this.flashColor = PAL.red; this._haptic(40); }
      else if (nowAbs < prevAbs - 5) { this._popup('BALANCED!', PAL.green); }
    }

    _consumeShield(below) {
      this.shield = false;
      this.audio.shield();
      this._popup('SHIELD USED', PAL.blue);
      const topY = this.screenYtop(this.blocks.length - 1) - BLOCK_H + BLOCK_H / 2;
      this.particles.perfect(below.x, topY, PAL.blue);
      this.flash = 0.3; this.flashColor = PAL.blue;
      this.combo = 0;
    }

    // tower collapses (over-overhang or too much lean)
    _toppleOver(a, offset, leaned) {
      this.audio.miss();
      this._haptic(70);
      const topScreen = this.screenYtop(this.blocks.length - 1) - BLOCK_H;
      // scatter the top few floors as tumbling debris
      const dir = U.sign(offset || this.lean || 1);
      for (let k = 0; k < Math.min(4, this.blocks.length); k++) {
        const b = this.blocks[this.blocks.length - 1 - k];
        this.particles.spawn({
          x: b.x, y: this.screenYtop(this.blocks.length - 1 - k) + BLOCK_H / 2,
          vx: dir * (1 + k) + this.fxRng() * 2, vy: -2 - this.fxRng() * 2,
          life: 2.6, maxLife: 2.6, size: BASE_W * 0.42, color: b.type.color,
          gravity: 0.5, drag: 0.995, shape: 'rect', vr: (this.fxRng() - 0.5) * 0.4, rot: 0,
        });
      }
      // also the active piece
      this.particles.spawn({
        x: a.x, y: topScreen + BLOCK_H / 2, vx: dir * 2, vy: -2,
        life: 2.6, maxLife: 2.6, size: BASE_W * 0.42, color: a.type.color,
        gravity: 0.5, drag: 0.995, shape: 'rect', vr: (this.fxRng() - 0.5) * 0.4, rot: 0,
      });
      this.flash = 0.5; this.flashColor = PAL.red;
      this.shake = Math.max(this.shake, 12);
      this._popup(leaned ? 'TOPPLED!' : 'FELL OFF!', PAL.red);
      this._gameOver();
    }

    _commit(cx, w, type, perfect) {
      w = Math.max(MIN_W, w);
      const cos = this.active ? this.active.cosmetic : this._makeCosmetic(type);
      const topScreenY = this.screenYtop(this.blocks.length) - BLOCK_H + BLOCK_H / 2;
      this.blocks.push({ x: cx, w, type, cut: 0, born: this.t, panic: 0, cosmetic: cos });
      this.floor++;
      this.score = this.floor;
      // credit economy: +5 per floor, +10×combo on perfect
      const earn = 5 + (perfect ? 10 * Math.max(1, this.combo) : 0);
      this.runCredits += earn;
      this.credits += earn;
      localStorage.setItem('gs_credits', String(this.credits));
      this._floater('+' + earn, cx, topScreenY, perfect ? PAL.gold : PAL.cyan);
      // hit-stop + landing haptic for weight
      this.hitStop = 0.045;
      if (!perfect) { this.audio.place(); this._haptic(12); }
      if (type.onPlace) type.onPlace(this);
      if (this.floor > this.best) { this.best = this.floor; localStorage.setItem('gs_best', String(this.best)); }
      // milestone + zone-entry banners
      if (this.floor % 10 === 0 && this.onBanner) this.onBanner('FLOOR ' + this.floor, 'Keep climbing');
      const zone = this.bg.zoneName(this.floor);
      if (zone !== this._lastZone) {
        this._lastZone = zone;
        if (this.onBanner) this.onBanner('ENTERING', zone);
        this.credits += 25; this.runCredits += 25;
        this._floater('+25 zone', cx, topScreenY - 22, PAL.magenta);
      }
      if (this.onScore) this.onScore(this);
      // next module
      this._spawnActive();
      this._setState(STATE.AIMING);
    }

    _spawnDebris(l, r, topScreen, type, dir) {
      const w = r - l;
      if (w <= 0.5) return;
      const rnd = this.fxRng; // kozmetik → fx kanalı (gameplay rng'yi kirletme)
      // debris'i basit parçacık kümesi olarak ele al (düşer)
      this.particles.spawn({
        x: (l + r) / 2, y: topScreen + BLOCK_H / 2,
        vx: dir * (1 + rnd() * 2), vy: -1,
        life: 1.4, maxLife: 1.4, size: Math.max(6, w * 0.5),
        color: type.color, gravity: 0.5, drag: 0.99, shape: 'rect', glow: true,
      });
      for (let i = 0; i < 5; i++) {
        this.particles.spawn({
          x: (l + r) / 2, y: topScreen + BLOCK_H / 2,
          vx: dir * (1 + rnd() * 2), vy: -rnd() * 2,
          life: 1 + rnd(), maxLife: 2, size: 2 + rnd() * 3,
          color: type.color, gravity: 0.4, drag: 0.98, shape: 'rect',
        });
      }
    }

    _explodeFragile(a) {
      this.audio.boom();
      this._haptic(80);
      const topScreen = this.screenYtop(this.blocks.length - 1) - BLOCK_H + BLOCK_H / 2;
      this.particles.explosion(a.x, topScreen);
      this.flash = 0.7; this.flashColor = PAL.red;
      this.shake = Math.max(this.shake, 14);
      this.lives--;
      this._popup('BOOM! -1 LIFE', PAL.red);
      if (this.lives <= 0) { this._gameOver(); return; }
      // canlıysa aynı katı yeni kutuyla tekrar dener
      this._spawnActive();
      this._setState(STATE.AIMING);
      if (this.onScore) this.onScore(this);
    }

    _tumbleAndOver(a) {
      this.audio.miss();
      this._haptic(60);
      // kutuyu düşen debris olarak göster
      const topScreen = this.screenYtop(this.blocks.length - 1) - BLOCK_H;
      this.particles.spawn({
        x: a.x, y: topScreen + BLOCK_H / 2,
        vx: U.sign(a.x - W / 2) * 2 + this.wind, vy: -2,
        life: 2.5, maxLife: 2.5, size: a.w * 0.5, color: a.type.color,
        gravity: 0.5, drag: 0.995, shape: 'rect', vr: (this.fxRng() - 0.5) * 0.3, rot: 0,
      });
      this.shake = Math.max(this.shake, 8);
      this._gameOver();
    }

    _gameOver() {
      this._setState(STATE.OVER);
      if (this.onOver) this.onOver(this);
    }

    _popup(text, color) { this.popup = { text, color, life: 1.1, born: this.t }; }

    _floater(text, x, y, color) {
      this.floaters.push({ text, x, y, vy: -34, life: 1.0, color });
      if (this.floaters.length > 24) this.floaters.shift();
    }
    _updateFloaters(dt) {
      for (let i = this.floaters.length - 1; i >= 0; i--) {
        const f = this.floaters[i];
        f.y += f.vy * dt; f.vy *= Math.pow(0.9, dt * 60); f.life -= dt * 1.1;
        if (f.life <= 0) this.floaters.splice(i, 1);
      }
    }
    _haptic(ms) { if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } }

    // --- meteorlar -------------------------------------------------------
    _updateMeteors(dt) {
      if (this.floor >= 14) {
        this.meteorTimer -= dt;
        if (this.meteorTimer <= 0) {
          this.meteorTimer = U.range(this.rng, 3, 6.5);
          const fromLeft = this.rng() > 0.5;
          this.meteors.push({
            x: fromLeft ? -30 : W + 30,
            y: U.range(this.rng, HANG_TOP_Y - 40, HANG_TOP_Y + 60),
            vx: (fromLeft ? 1 : -1) * U.range(this.rng, 220, 340),
            vy: U.range(this.rng, -20, 40),
            r: U.range(this.rng, 6, 12),
            hit: false,
          });
        }
      }
      for (let i = this.meteors.length - 1; i >= 0; i--) {
        const m = this.meteors[i];
        m.x += m.vx * dt; m.y += m.vy * dt;
        // salınan kutuya çarpma
        if (!m.hit && this.state === STATE.AIMING && this.active) {
          const a = this.active;
          if (Math.abs(m.x - a.x) < a.w / 2 + m.r && Math.abs(m.y - (a.y + BLOCK_H / 2)) < BLOCK_H) {
            m.hit = true;
            this.joltV += U.sign(m.vx) * 40; // ani salınım darbesi
            this.shake = Math.max(this.shake, 6);
            this.particles.slice(m.x, m.y, PAL.gold);
            this._haptic(20);
          }
        }
        if (m.x < -60 || m.x > W + 60 || m.y > H + 60) this.meteors.splice(i, 1);
      }
    }

    // =====================================================================
    // DRAWING
    // =====================================================================
    draw(ctx) {
      ctx.clearRect(0, 0, W, H);
      const camScrollPx = this.camIndex * BLOCK_H;
      this.bg.draw(ctx, W, H, this.floor, camScrollPx);

      // screen shake is uniform; the lean/wobble (swayX) is applied height-weighted per block
      ctx.save();
      ctx.translate(this.shakeX, this.shakeY);

      this._drawBestLine(ctx);
      this._drawTower(ctx);
      if (this.state === STATE.AIMING || this.state === STATE.DROPPING) this._drawActive(ctx);
      this.particles.draw(ctx);

      ctx.restore();

      // environment (outside the translation)
      this._drawWind(ctx);
      this._drawMeteors(ctx);

      // flash
      if (this.flash > 0.01) {
        ctx.fillStyle = U.rgba(this.flashColor, this.flash * 0.35);
        ctx.fillRect(0, 0, W, H);
      }

      // crane (fixed at screen top)
      if (this.state === STATE.AIMING || this.state === STATE.DROPPING) this._drawCrane(ctx);

      // foreground dust motes (parallax depth over the tower)
      this.bg.drawForeground(ctx, W, H);

      // zone progress bar + balance meter + floaters + combo popup
      if (this.state === STATE.AIMING || this.state === STATE.DROPPING) {
        this._drawZoneBar(ctx);
        this._drawBalanceMeter(ctx);
      }
      this._drawFloaters(ctx);
      if (this.popup) this._drawPopup(ctx);
    }

    _drawBalanceMeter(ctx) {
      // legible center-of-gravity indicator: needle drifts to the lean side, red near the edge
      const bw = 190, bx = W / 2 - bw / 2, by = 150, bh = 9;
      const p = U.clamp(this.lean / LEAN_LIMIT, -1, 1);
      const danger = Math.abs(p);
      ctx.save();
      // track
      ctx.fillStyle = U.rgba('#0a1220', 0.6);
      U.roundRect(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
      // green safe zone in the middle
      ctx.fillStyle = U.rgba(PAL.green, 0.25);
      U.roundRect(ctx, W / 2 - bw * 0.16, by, bw * 0.32, bh, bh / 2); ctx.fill();
      // center tick
      ctx.strokeStyle = U.rgba(PAL.white, 0.4); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(W / 2, by - 2); ctx.lineTo(W / 2, by + bh + 2); ctx.stroke();
      // needle
      const nx = W / 2 + p * (bw / 2 - 6);
      const col = danger > 0.72 ? PAL.red : danger > 0.4 ? PAL.gold : PAL.green;
      ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(nx, by + bh / 2, 8, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      // label
      ctx.fillStyle = U.rgba(col, 0.9); ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('BALANCE', W / 2, by - 4);
      ctx.restore();
    }

    _drawBestLine(ctx) {
      if (this.best <= this.floor || this.best <= 0) return;
      const by = this.screenYtop(this.best);
      if (by < 40 || by > H - 20) return;
      ctx.save();
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = U.rgba(PAL.gold, 0.6 + 0.25 * Math.sin(this.t * 4));
      ctx.lineWidth = 2; ctx.shadowColor = PAL.gold; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.moveTo(0, by); ctx.lineTo(W, by); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PAL.gold; ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
      ctx.fillText('BEST ' + this.best, W - 10, by - 3);
      ctx.restore();
    }

    _drawZoneBar(ctx) {
      // vertical progress toward the next architecture tier (home→apt→pod)
      let start = 0, end = 15, next = 'Orbit';
      if (this.floor >= 40) { return; } // top tier: no next
      else if (this.floor >= 15) { start = 15; end = 40; next = 'Deep Space'; }
      else { start = 0; end = 15; next = 'Orbit'; }
      const p = U.clamp(U.inv(start, end, this.floor), 0, 1);
      const x = W - 12, y0 = 180, y1 = H - 150, h = y1 - y0;
      ctx.save();
      ctx.fillStyle = U.rgba('#0a1220', 0.5);
      U.roundRect(ctx, x - 3, y0, 6, h, 3); ctx.fill();
      ctx.fillStyle = U.rgba(PAL.cyan, 0.85); ctx.shadowColor = PAL.cyan; ctx.shadowBlur = 8;
      U.roundRect(ctx, x - 3, y1 - h * p, 6, h * p, 3); ctx.fill();
      ctx.restore();
    }

    _drawFloaters(ctx) {
      ctx.save();
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const f of this.floaters) {
        ctx.globalAlpha = U.clamp(f.life * 1.4, 0, 1);
        const y = f.y + this.shakeY;
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.55)';
        ctx.strokeText(f.text, f.x + this.shakeX + this.swayX, y);
        ctx.fillStyle = f.color; ctx.shadowColor = f.color; ctx.shadowBlur = 10;
        ctx.fillText(f.text, f.x + this.shakeX + this.swayX, y);
      }
      ctx.restore();
    }

    _drawTower(ctx) {
      const n = this.blocks.length;
      const top = Math.max(1, n - 1);
      // draw only visible blocks
      for (let i = 0; i < n; i++) {
        const b = this.blocks[i];
        const yTop = this.screenYtop(i);
        if (yTop > H + 60) continue;
        if (yTop + BLOCK_H < -60) break;
        const isTop = i === n - 1;
        // height-weighted lean/wobble: base stays put, higher floors sway more
        const bsway = this.swayX * (i / top);
        ctx.save();
        ctx.translate(bsway, 0);
        // living-tower panic: bigger sway → balcony residents panic
        const panic = U.clamp(Math.abs(this.swayX) / 6, 0, 1);
        // squash & stretch on a freshly placed floor (~0.24s)
        const age = this.t - (b.born || 0);
        let sx = 1, sy = 1;
        if (age < 0.24) {
          const e = U.easeOutBack(U.clamp(age / 0.24, 0, 1));
          sx = U.lerp(1.14, 1, e); sy = U.lerp(0.82, 1, e);
        }
        const drawBlock = () => Cargo.drawCargo(ctx, b.x - b.w / 2, yTop, b.w, BLOCK_H, b.type, {
          mode: 'habitat', zoneStyle: Cargo.styleForFloor(i), cosmetic: b.cosmetic, panic, t: this.t,
        });
        if (sx !== 1 || sy !== 1) {
          ctx.save();
          ctx.translate(b.x, yTop + BLOCK_H);   // pivot at bottom center
          ctx.scale(sx, sy);
          ctx.translate(-b.x, -(yTop + BLOCK_H));
          drawBlock();
          ctx.restore();
        } else drawBlock();
        // tepe bloğun kalkan aurası
        if (isTop && this.shield) {
          const cx = b.x, cy = yTop + BLOCK_H / 2;
          ctx.save();
          ctx.globalAlpha = 0.6 + 0.3 * Math.sin(this.t * 6);
          ctx.strokeStyle = PAL.blue; ctx.lineWidth = 2.5;
          ctx.shadowColor = PAL.blue; ctx.shadowBlur = 16;
          U.roundRect(ctx, b.x - b.w / 2 - 6, yTop - 6, b.w + 12, BLOCK_H + 12, 10);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore(); // close per-block height-weighted sway translate
      }
      // base ground line
      const groundY = this.screenYtop(0) + BLOCK_H;
      if (groundY < H + 40 && this.floor < 8) {
        ctx.strokeStyle = U.rgba(PAL.blue, 0.25);
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(W, groundY); ctx.stroke();
      }
    }

    _drawActive(ctx) {
      const a = this.active;
      // the active module and the tower top share the full sway so logical alignment
      // (a.x vs below.x) reads as visual alignment
      ctx.save();
      ctx.translate(this.swayX, 0);
      const x = a.x - a.w / 2;
      const below = this.blocks[this.blocks.length - 1];
      const topScreen = this.screenYtop(this.blocks.length - 1) - BLOCK_H;
      const off = Math.abs(a.x - below.x);
      const good = off <= PERFECT_EPS;
      // drop guide
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = good ? U.rgba(PAL.gold, 0.9) : U.rgba(PAL.white, 0.25);
      ctx.lineWidth = good ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + BLOCK_H);
      ctx.lineTo(a.x, topScreen + BLOCK_H);
      ctx.stroke();
      ctx.setLineDash([]);

      Cargo.drawCargo(ctx, x, a.y, a.w, BLOCK_H, a.type, { mode: 'delivery', zoneStyle: Cargo.styleForFloor(this.floor + 1), cosmetic: a.cosmetic, glow: true, t: this.t });
      ctx.restore();
    }

    _drawCrane(ctx) {
      const a = this.active;
      const cx = a.x + this.shakeX + this.swayX; // pençe kutuyla birlikte hareket eder
      const OUT = '#1a1622';

      ctx.save();
      // --- üst mekanik gövde (ekran üstüne sabit gantry) ---
      ctx.fillStyle = '#2e3348'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
      U.roundRect(ctx, cx - 34, -26, 68, 34, 8); ctx.fill(); ctx.stroke();
      // gövde ışık şeritleri
      ctx.fillStyle = PAL.blue;
      U.roundRect(ctx, cx - 24, -4, 48, 4, 2); ctx.fill();
      ctx.fillStyle = MAT_MAGENTA;
      U.roundRect(ctx, cx - 12, -18, 24, 3, 1.5); ctx.fill();

      // kablo
      ctx.strokeStyle = OUT; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(cx, 8); ctx.lineTo(cx, RAIL_Y - 6); ctx.stroke();

      // --- robotik pençe (mafsallı 3 parmak) ---
      const clawY = RAIL_Y - 2;
      // pençe tabanı
      ctx.fillStyle = '#454f66'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4;
      U.roundRect(ctx, cx - 16, clawY - 8, 32, 14, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = PAL.blue;
      ctx.beginPath(); ctx.arc(cx, clawY - 1, 3, 0, Math.PI * 2); ctx.fill();
      // parmaklar (kutuyu kavrar)
      const grip = this.state === STATE.AIMING ? 1 : 0.4;
      ctx.strokeStyle = OUT; ctx.lineWidth = 4; ctx.lineCap = 'round';
      const finger = (dx) => {
        ctx.beginPath();
        ctx.moveTo(cx + dx * 4, clawY + 4);
        ctx.lineTo(cx + dx * 14, clawY + 12);
        ctx.lineTo(cx + dx * 10 * grip, clawY + 22);
        ctx.strokeStyle = '#5a6b86'; ctx.lineWidth = 5; ctx.stroke();
        ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();
      };
      finger(-1); finger(1);
      // orta parmak
      ctx.strokeStyle = '#5a6b86'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(cx, clawY + 5); ctx.lineTo(cx, clawY + 20 * grip); ctx.stroke();
      ctx.strokeStyle = OUT; ctx.lineWidth = 2; ctx.stroke();

      // --- tractor beam ışın konisi (salınırken) ---
      if (this.state === STATE.AIMING) {
        const topY = clawY + 12, botY = a.y - 2;
        const beam = ctx.createLinearGradient(0, topY, 0, botY);
        beam.addColorStop(0, U.rgba(MAT_CYAN, 0.55));
        beam.addColorStop(1, U.rgba(MAT_CYAN, 0.08));
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(cx - 6, topY); ctx.lineTo(cx + 6, topY);
        ctx.lineTo(cx + a.w * 0.42, botY); ctx.lineTo(cx - a.w * 0.42, botY);
        ctx.closePath(); ctx.fill();
        // enerji halkaları
        ctx.strokeStyle = U.rgba(MAT_CYAN, 0.5); ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const p = ((this.t * 0.9 + i / 3) % 1);
          const yy = U.lerp(topY, botY, p);
          const rw = U.lerp(8, a.w * 0.4, p);
          ctx.globalAlpha = (1 - p) * 0.6;
          ctx.beginPath(); ctx.ellipse(cx, yy, rw, 3, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    _drawWind(ctx) {
      if (Math.abs(this.wind) < 0.15) return;
      ctx.save();
      ctx.globalAlpha = U.clamp(Math.abs(this.wind) * 0.4, 0, 0.4);
      ctx.strokeStyle = PAL.white; ctx.lineWidth = 1.5;
      const dir = U.sign(this.wind);
      for (let i = 0; i < 10; i++) {
        const y = (i * 83 + (this.t * 120 * Math.abs(this.wind)) % 800) % H;
        const len = 18 + Math.abs(this.wind) * 22;
        ctx.beginPath();
        ctx.moveTo((i * 57) % W, y);
        ctx.lineTo((i * 57) % W + dir * len, y + 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawMeteors(ctx) {
      ctx.save();
      for (const m of this.meteors) {
        // kuyruk
        const tg = ctx.createLinearGradient(m.x, m.y, m.x - U.sign(m.vx) * 40, m.y);
        tg.addColorStop(0, U.rgba(PAL.gold, 0.9));
        tg.addColorStop(1, U.rgba(PAL.red, 0));
        ctx.strokeStyle = tg; ctx.lineWidth = m.r;
        ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - U.sign(m.vx) * 40, m.y - m.vy * 0.1); ctx.stroke();
        ctx.fillStyle = U.mix(PAL.gold, '#ffffff', 0.3);
        ctx.shadowColor = PAL.gold; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    _drawPopup(ctx) {
      const p = this.popup;
      const k = 1 - p.life / 1.1;
      const y = DESIRED_TOP_Y - 70 - k * 40;
      const scale = U.easeOutBack(U.clamp(k * 3, 0, 1));
      ctx.save();
      ctx.globalAlpha = U.clamp(p.life * 1.6, 0, 1);
      ctx.translate(W / 2, y);
      ctx.scale(scale, scale);
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color; ctx.shadowBlur = 18;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
  }

  Game.W = W; Game.H = H; Game.STATE = STATE;
  global.GS = global.GS || {};
  global.GS.Game = Game;
})(window);
