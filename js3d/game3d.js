/* =========================================================================
 * GALACTIC STACK: CHAOS CARGO — 3D (Three.js)
 * A modern 3D balance-stacking tower. Game design preserved from the 2D
 * prototype (balance lean, combo, credits, zones, daily, continue).
 * ========================================================================= */
(function (global) {
  'use strict';
  const U = global.GS.U;
  const Audio = global.GS.Audio;
  const T = global.THREE;

  // ---- units & tuning ----
  const BW = 1.0, BH = 0.52, BD = 1.0;        // block width / height / depth
  const PERFECT_EPS = 0.05;                    // perfect alignment tolerance (units)
  const MAX_OVERHANG = 0.66;                   // a wild miss beyond this falls off
  const LEAN_LIMIT = 0.92;                      // |lean| past which the tower topples
  const MAX_CENTER_SPEED = 3.4;                // fairness cap on center-crossing speed
  const REGEN_AT_COMBO = 3;

  const $ = (id) => document.getElementById(id);
  const rnd = (rng) => rng();

  // ---- cargo types (color coding preserved) ----
  const TYPES = {
    metal: { id: 'metal', name: 'Standard', accent: '#3fe0d0', warm: '#ffd07a' },
    living: { id: 'living', name: 'Live', accent: '#4fe07a', warm: '#bff59a' },
    liquid: { id: 'liquid', name: 'Liquid N2', accent: '#7fe9ff', warm: '#bfefff', speed: 1.25 },
    blackhole: { id: 'blackhole', name: 'Anti-Grav', accent: '#c08bff', warm: '#e6d2ff', freeze: true },
    fragile: { id: 'fragile', name: 'Explosive', accent: '#ff5d3d', warm: '#ffd0c0', fragile: true },
  };
  function pickType(rng, floor) {
    if (floor < 4) return TYPES.metal;
    const chaos = U.clamp(U.map(floor, 4, 60, 0.15, 0.6), 0.15, 0.6);
    if (rng() > 1 - chaos) {
      const s = [TYPES.living, TYPES.liquid, TYPES.blackhole, TYPES.fragile];
      const w = [0.34, 0.30, 0.18, 0.18]; let r = rng(), a = 0;
      for (let i = 0; i < s.length; i++) { a += w[i]; if (r <= a) return s[i]; }
    }
    return TYPES.metal;
  }

  // zone by floor → material palette + sky
  const ZONES = [
    { max: 15, name: 'Colony Surface', wall: '#b78a5e', roof: '#4a3a2e', sky: ['#26406a', '#3a3a5c', '#6a5566'], fog: '#33324e', style: 'home' },
    { max: 40, name: 'Orbit', wall: '#7f8794', roof: '#4a5666', sky: ['#0e2044', '#16294c', '#22385f'], fog: '#16213c', style: 'apt' },
    { max: 70, name: 'Deep Space', wall: '#8893a6', roof: '#3a4356', sky: ['#070c1a', '#0c1230', '#161033'], fog: '#0a0e22', style: 'pod' },
    { max: 9999, name: 'Event Horizon', wall: '#8a90a6', roof: '#33384a', sky: ['#04060f', '#08061c', '#100826'], fog: '#06060f', style: 'pod' },
  ];
  const zoneFor = (f) => ZONES.find((z) => f < z.max) || ZONES[ZONES.length - 1];

  // ---------------------------------------------------------------------
  // Facade / roof textures (canvas → CanvasTexture) — gives 3D blocks the
  // living-home window look with emissive glow.
  // ---------------------------------------------------------------------
  const texCache = {};
  function facadeMaterials(zone, type, code, rng, tint) {
    const S = 128;
    const col = document.createElement('canvas'); col.width = col.height = S;
    const emi = document.createElement('canvas'); emi.width = emi.height = S;
    const g = col.getContext('2d'), e = emi.getContext('2d');
    const wall = U.mix(zone.wall, tint, 0.4);
    // wall
    const wg = g.createLinearGradient(0, 0, S, S);
    wg.addColorStop(0, U.mix(wall, '#ffffff', 0.14)); wg.addColorStop(1, U.mix(wall, '#000000', 0.28));
    g.fillStyle = wg; g.fillRect(0, 0, S, S);
    e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
    // panel seams
    g.strokeStyle = 'rgba(0,0,0,0.10)'; g.lineWidth = 1;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo((S / 4) * i, 0); g.lineTo((S / 4) * i, S); g.stroke(); }
    // top accent stripe
    g.fillStyle = type.accent; g.fillRect(S * 0.08, S * 0.12, S * 0.84, S * 0.05);
    e.fillStyle = type.accent; e.fillRect(S * 0.08, S * 0.12, S * 0.84, S * 0.05);
    // windows
    const warm = type.warm;
    const cols = 2, rows = 2, m = S * 0.14, gap = S * 0.06;
    const wcw = (S - m * 2 - gap) / cols, wch = (S * 0.5 - gap) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const lit = rng() > 0.28;
      const wx = m + c * (wcw + gap), wy = S * 0.28 + r * (wch + gap);
      g.fillStyle = lit ? warm : '#12212e';
      roundRect(g, wx, wy, wcw, wch, 3); g.fill();
      // mullion
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(wx + wcw / 2, wy); g.lineTo(wx + wcw / 2, wy + wch); g.moveTo(wx, wy + wch / 2); g.lineTo(wx + wcw, wy + wch / 2); g.stroke();
      if (lit) { e.fillStyle = warm; roundRect(e, wx, wy, wcw, wch, 3); e.fill(); }
    }
    // number plaque
    g.fillStyle = '#232a38'; roundRect(g, S * 0.3, S * 0.86, S * 0.4, S * 0.1, 3); g.fill();
    g.fillStyle = '#cdd7e2'; g.font = 'bold 13px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(code, S * 0.5, S * 0.915);

    const map = new T.CanvasTexture(col); map.anisotropy = 4; map.encoding = T.sRGBEncoding;
    const emap = new T.CanvasTexture(emi); emap.encoding = T.sRGBEncoding;
    const facade = new T.MeshStandardMaterial({ map, emissiveMap: emap, emissive: 0xffffff, emissiveIntensity: 1.15, roughness: type.id === 'pod' ? 0.35 : 0.8, metalness: type.id === 'pod' ? 0.35 : 0.08 });
    const roof = new T.MeshStandardMaterial({ color: new T.Color(zone.roof), roughness: 0.85, metalness: 0.1 });
    // accent trim on roof
    const bottom = new T.MeshStandardMaterial({ color: 0x0c0f18, roughness: 1 });
    return [facade, facade, roof, bottom, facade, facade];
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2); ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ---------------------------------------------------------------------
  // Game
  // ---------------------------------------------------------------------
  class Game3D {
    constructor() {
      this.container = $('scene');
      this._initThree();
      this.best = parseInt(localStorage.getItem('gs_best') || '0', 10) || 0;
      this.onState = this.onScore = this.onOver = this.onBanner = null;
      this.geo = new T.BoxGeometry(BW, BH, BD);
      this.state = 'menu';
      this.reset(true);
    }

    _initThree() {
      const r = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
      r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
      r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
      r.outputEncoding = T.sRGBEncoding;
      this.container.appendChild(r.domElement);
      this.renderer = r;

      const scene = new T.Scene();
      this.scene = scene;
      this.camera = new T.PerspectiveCamera(42, 1, 0.1, 200);

      // lights
      this.hemi = new T.HemisphereLight(0xbfd6ff, 0x2a2438, 0.75); scene.add(this.hemi);
      const key = new T.DirectionalLight(0xffffff, 1.35);
      key.position.set(-6, 12, 6); key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      const sc = key.shadow.camera; sc.left = -6; sc.right = 6; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 60;
      key.shadow.bias = -0.0006;
      scene.add(key); scene.add(key.target); this.key = key;
      const rim = new T.DirectionalLight(0x66ccff, 0.5); rim.position.set(5, 3, -6); scene.add(rim);

      // background gradient (fullscreen texture) + fog
      this.skyTex = null; this._setSky(ZONES[0]);
      scene.fog = new T.Fog(new T.Color(ZONES[0].fog), 10, 34);

      // base platform
      const plat = new T.Mesh(new T.CylinderGeometry(1.9, 2.3, 0.6, 40),
        new T.MeshStandardMaterial({ color: 0x161d2c, roughness: 0.95, metalness: 0.25 }));
      plat.position.y = -0.3 - BH / 2; plat.receiveShadow = true; scene.add(plat); this.platform = plat;

      // distant planet (Saturn-like)
      this.planet = this._makePlanet(); scene.add(this.planet);

      // tower group (leans/wobbles as a rigid body about its base)
      this.tower = new T.Group(); scene.add(this.tower);

      // claw + tractor beam
      this.claw = this._makeClaw(); this.tower.add(this.claw);

      // particle pool (perfect bursts / topple debris)
      this.parts = []; this.partPool = [];

      // bloom overlay (2D canvas, screen-blend) — cheap glow over the 3D
      this.bloomCanvas = $('bloom'); this.bctx = this.bloomCanvas.getContext('2d');
      this.bloomSrc = document.createElement('canvas'); this.bsctx = this.bloomSrc.getContext('2d');

      this._resize(); global.addEventListener('resize', () => this._resize());
    }

    _setSky(zone) {
      const c = document.createElement('canvas'); c.width = 16; c.height = 256; const g = c.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, zone.sky[0]); grad.addColorStop(0.55, zone.sky[1]); grad.addColorStop(1, zone.sky[2]);
      g.fillStyle = grad; g.fillRect(0, 0, 16, 256);
      const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding;
      this.scene.background = tex;
      if (this.scene.fog) this.scene.fog.color = new T.Color(zone.fog);
      this.hemi && (this.hemi.groundColor = new T.Color(zone.sky[2]));
    }

    _makePlanet() {
      const grp = new T.Group();
      const body = new T.Mesh(new T.SphereGeometry(3.2, 32, 24),
        new T.MeshStandardMaterial({ color: 0xd0a460, roughness: 1, metalness: 0, emissive: 0x3a2a10, emissiveIntensity: 0.15 }));
      grp.add(body);
      const ring = new T.Mesh(new T.RingGeometry(4.2, 6, 48),
        new T.MeshBasicMaterial({ color: 0xe8d0a0, side: T.DoubleSide, transparent: true, opacity: 0.6 }));
      ring.rotation.x = Math.PI * 0.42; ring.rotation.y = 0.3; grp.add(ring);
      grp.position.set(11, 7, -14); grp.scale.setScalar(1.1);
      return grp;
    }

    _makeClaw() {
      const grp = new T.Group();
      const body = new T.Mesh(new T.BoxGeometry(0.7, 0.28, 0.7), new T.MeshStandardMaterial({ color: 0x39445c, roughness: 0.5, metalness: 0.6 }));
      grp.add(body);
      const fmat = new T.MeshStandardMaterial({ color: 0x54607a, roughness: 0.5, metalness: 0.6 });
      for (let i = 0; i < 3; i++) {
        const f = new T.Mesh(new T.BoxGeometry(0.08, 0.34, 0.08), fmat);
        const a = (i / 3) * Math.PI * 2;
        f.position.set(Math.cos(a) * 0.26, -0.28, Math.sin(a) * 0.26);
        f.rotation.z = Math.cos(a) * 0.4; f.rotation.x = -Math.sin(a) * 0.4;
        grp.add(f);
      }
      // tractor beam
      const beam = new T.Mesh(new T.ConeGeometry(0.6, 2.4, 24, 1, true),
        new T.MeshBasicMaterial({ color: 0x3fe0d0, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
      beam.position.y = -1.4; beam.rotation.x = Math.PI; grp.add(beam); this.beam = beam;
      return grp;
    }

    // ---- lifecycle ----
    _resolveSeed() {
      if (this.fixedSeed != null) return (this.fixedSeed >>> 0);
      try { const q = new URLSearchParams(location.search); const s = q.get('seed'); if (s) { const n = parseInt(s, 10); if (!isNaN(n)) return n >>> 0; } } catch (e) {}
      return (Date.now() & 0xffffffff) >>> 0;
    }

    reset(toMenu) {
      const seed = this._resolveSeed(); this.seed = seed;
      this.rng = U.makeRng(seed); this.fxRng = U.makeRng((seed ^ 0x1b56c4e9) >>> 0);
      // clear meshes
      if (this.blocks) for (const b of this.blocks) this.tower.remove(b.mesh);
      if (this.active) this.tower.remove(this.active.mesh);
      for (const p of this.parts) this.scene.remove(p.mesh); this.parts.length = 0;

      this.blocks = [];
      this.floor = 0; this.credits = parseInt(localStorage.getItem('gs_credits') || '0', 10) || 0;
      this.combo = 0; this.bestCombo = 0; this.perfects = 0; this.lives = 3;
      this.shield = false; this.lean = 0; this.instab = 0; this.continues = 1;
      this.camY = 0; this.camYt = 0; this.shake = 0; this.flash = 0; this.hitStop = 0;
      this.stabilize = 0; this.wobble = 0; this.t = 0;
      this._lastZone = zoneFor(0).name;
      this._setSky(zoneFor(0));

      // base block
      this._addBlock(0, TYPES.metal, this._code());
      this.tower.rotation.z = 0;

      this.state = toMenu ? 'menu' : 'aiming';
      if (!toMenu) this._spawnActive();
      if (this.onState) this.onState(this.state);
    }

    start() { this.dailyMode = false; this.fixedSeed = null; this.reset(false); }
    startDaily() { const d = new Date(); this.dailyMode = true; this.fixedSeed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); this.reset(false); }
    continueRun() {
      if (this.state !== 'over' || this.continues <= 0) return false;
      this.continues--; this.lives = Math.max(this.lives, 1); this.shield = true; this.combo = 0;
      this.lean *= 0.3; this.stabilize = 1.6; this.flash = 0.4;
      this._spawnActive(); this.state = 'aiming'; if (this.onState) this.onState(this.state); if (this.onScore) this.onScore(this);
      return true;
    }

    _code() { const L = 'ABCDEFGHJKLMNPRSTXYZ'; const r = this.rng; return U.pick(r, L.split('')) + U.pick(r, L.split('')) + '-' + (10 + Math.floor(r() * 89)); }

    _addBlock(xOff, type, code) {
      const i = this.blocks.length;
      const below = this.blocks[i - 1];
      const x = below ? below.x + xOff : 0;
      const zone = zoneFor(i);
      const tint = U.pick(this.rng, ['#8f99a8', '#9c8f7a', '#7c8a9c', '#8a8498', '#94867a']);
      const mats = facadeMaterials(zone, type, code, this.rng, tint);
      const mesh = new T.Mesh(this.geo, mats);
      mesh.position.set(x, i * BH + BH / 2, 0);
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.tower.add(mesh);
      const b = { x, type, mesh, born: this.t, mats };
      this.blocks.push(b);
      return b;
    }

    _amp() { return U.clamp(U.map(this.floor, 0, 45, 0.85, 2.5), 0.85, 2.6); }
    _speed(type) { let s = U.clamp(U.map(this.floor, 0, 45, 1.4, 3.1), 1.4, 3.4); if (type && type.speed) s *= type.speed; return s; }

    _spawnActive() {
      const top = this.blocks[this.blocks.length - 1];
      const type = pickType(this.rng, this.floor + 1);
      const zone = zoneFor(this.blocks.length);
      const tint = U.pick(this.rng, ['#8f99a8', '#9c8f7a', '#7c8a9c', '#8a8498', '#94867a']);
      const mats = facadeMaterials(zone, type, this._code(), this.rng, tint);
      const mesh = new T.Mesh(this.geo, mats);
      const topY = (this.blocks.length) * BH + BH / 2;
      mesh.position.set(0, topY + 2.0, 0); mesh.castShadow = true;
      this.tower.add(mesh);
      this.active = { type, mesh, phase: this.rng() * Math.PI * 2, x: 0, vy: 0, dropping: false, restY: topY + 2.0, targetY: topY };
      this.claw.visible = true;
    }

    onTap() {
      Audio.resume();
      if (this.state === 'menu' || this.state === 'over') { this.start(); return; }
      if (this.state !== 'aiming' || !this.active || this.active.dropping) return;
      this.active.dropping = true; this.active.vy = 0.6; this.state = 'dropping';
    }

    stabilizeTower(s) { this.stabilize = Math.max(this.stabilize, s); }

    // ---- update ----
    update(dt) {
      dt = Math.min(dt, 1 / 30); this.t += dt;
      if (this.stabilize > 0) this.stabilize -= dt;
      this.flash = U.approach(this.flash, 0, dt, 8);
      this.shake = U.approach(this.shake, 0, dt, 6);
      this._updateParts(dt);
      if (this.hitStop > 0) { this.hitStop -= dt; this._render(); return; }

      // lean → wobble (height-weighted rigid tilt), calms on stabilize
      this.instab = U.clamp(Math.abs(this.lean) / LEAN_LIMIT, 0, 1);
      const wSpd = 1.5 + this.floor * 0.006 + this.instab * 4;
      let targetWob = Math.sin(this.t * wSpd) * (0.02 + this.instab * 0.10);
      if (this.stabilize > 0) targetWob = 0;
      this.wobble = U.approach(this.wobble, targetWob, dt, this.stabilize > 0 ? 8 : 5);
      const leanAngle = -(U.clamp(this.lean, -LEAN_LIMIT, LEAN_LIMIT) * 0.16 + this.wobble);
      this.tower.rotation.z = U.approach(this.tower.rotation.z, leanAngle, dt, 10);

      if (this.state === 'aiming') this._aim(dt);
      else if (this.state === 'dropping') this._drop(dt);

      // camera follow — look just above the top so the incoming block + top sit
      // in the upper-centre and the tower recedes below (classic stacker framing)
      const topY = this.blocks.length * BH;
      this.camYt = topY + 0.5;
      this.camY = U.approach(this.camY, this.camYt, dt, 4);
      const sx = (this.fxRng() * 2 - 1) * this.shake, sy = (this.fxRng() * 2 - 1) * this.shake;
      const orb = Math.sin(this.t * 0.35) * 0.4;
      this.camera.position.set(2.2 + orb + sx, this.camY + 0.6 + sy, 10.6);
      this.camera.lookAt(0, this.camY, 0);
      this.key.target.position.set(0, this.camY - 1.5, 0);
      this.key.position.set(-6, this.camY + 10, 6);

      // claw + active follow
      if (this.active) {
        const a = this.active;
        this.claw.position.set(a.x, a.mesh.position.y + 1.9, 0);
        this.beam.material.opacity = (this.state === 'aiming') ? 0.14 + 0.05 * Math.sin(this.t * 12) : 0;
      }
      // planet slow spin
      this.planet.rotation.y += dt * 0.04;
      this._render();
    }

    _aim(dt) {
      const a = this.active;
      const amp = this._amp();
      const raw = this._speed(a.type);
      const spd = Math.min(raw, MAX_CENTER_SPEED / amp);
      a.phase += spd * dt;
      let sway = Math.sin(a.phase) * amp;
      if (a.type.id === 'living') sway += Math.sin(a.phase * 7.3) * 0.12;
      if (a.type.id === 'liquid') sway += Math.sin(a.phase * 3.7 + Math.sin(a.phase * 1.3)) * 0.16;
      a.x = sway;
      a.mesh.position.x = a.x;
      a.mesh.rotation.y = Math.sin(a.phase) * 0.15;
    }

    _drop(dt) {
      const a = this.active;
      a.vy += 3.4 * dt;
      a.mesh.position.y -= a.vy;
      if (a.mesh.position.y <= a.targetY) { a.mesh.position.y = a.targetY; this._resolve(); }
    }

    _resolve() {
      const a = this.active, below = this.blocks[this.blocks.length - 1];
      const offset = a.x - below.x;
      const perfect = Math.abs(offset) <= PERFECT_EPS;
      if (a.type.fragile && !perfect) {
        if (this.shield) { this._consumeShield(); this._commit(below.x, a, false); return; }
        this._explode(a); return;
      }
      if (!perfect && this.shield) { this._consumeShield(); this._commit(below.x, a, false); return; }
      if (Math.abs(offset) > MAX_OVERHANG) { this._topple(a, offset); return; }
      if (perfect) this._perfect(below, a); else this._lean(below, a, offset);
    }

    _leanGain() { return U.clamp(U.map(this.floor, 0, 8, 0.3, 0.6), 0.3, 0.6); }

    _perfect(below, a) {
      this.combo++; this.perfects++; this.bestCombo = Math.max(this.bestCombo, this.combo);
      Audio.perfect(this.combo); this._haptic(15);
      this.flash = 0.5; this.shake = Math.max(this.shake, 0.05);
      const wasLean = Math.abs(this.lean) > 0.2; this.lean *= 0.5;
      this._popup(wasLean ? 'STEADIED!' : (this.combo >= 2 ? 'PERFECT ×' + this.combo : 'PERFECT'));
      this._commit(below.x, a, true);
      this._burst(below.x, this.blocks.length * BH, 0xffcf4d, 16);
      if (this.combo % REGEN_AT_COMBO === 0) { this.shield = true; this.lean *= 0.4; Audio.shield(); this._popup('SHIELD!'); }
    }

    _lean(below, a, offset) {
      this.combo = 0; Audio.place(); this._haptic(24);
      this.shake = Math.max(this.shake, 0.03 + Math.abs(offset) * 0.05);
      const prev = Math.abs(this.lean);
      this.lean += offset * this._leanGain();
      const now = Math.abs(this.lean);
      this._commit(below.x + offset, a, false);
      if (now > LEAN_LIMIT) { this._topple(a, offset, true); return; }
      if (now > LEAN_LIMIT * 0.72) { this._popup('WOBBLING!'); this.flash = Math.max(this.flash, 0.25); this._haptic(40); }
      else if (now < prev - 0.05) this._popup('BALANCED!');
    }

    _consumeShield() { this.shield = false; Audio.shield(); this._popup('SHIELD USED'); this.flash = 0.3; this.combo = 0; }

    _commit(x, a, perfect) {
      // turn the active mesh into a placed block
      this.tower.remove(a.mesh);
      const type = a.type;
      // reuse its materials by creating a placed block
      const i = this.blocks.length;
      const mesh = a.mesh; mesh.position.set(x, i * BH + BH / 2, 0); mesh.rotation.y = 0; mesh.receiveShadow = true;
      this.tower.add(mesh);
      this.blocks.push({ x, type, mesh, born: this.t, mats: a.mats, pop: 1 });
      this.floor++;
      const earn = 5 + (perfect ? 10 * Math.max(1, this.combo) : 0);
      this.credits += earn; localStorage.setItem('gs_credits', String(this.credits));
      this._floater('+' + earn, x, i * BH);
      this.hitStop = 0.04;
      if (!perfect) { Audio.place(); this._haptic(10); }
      if (type.freeze) { this.stabilizeTower(2.0); Audio.shield(); }
      if (this.floor > this.best) { this.best = this.floor; localStorage.setItem('gs_best', String(this.best)); }
      // banners + zone
      if (this.floor % 10 === 0 && this.onBanner) this.onBanner('FLOOR ' + this.floor, 'Keep climbing');
      const zone = zoneFor(this.floor);
      if (zone.name !== this._lastZone) { this._lastZone = zone.name; this._setSky(zone); if (this.onBanner) this.onBanner('ENTERING', zone.name); this.credits += 25; }
      if (this.onScore) this.onScore(this);
      this._spawnActive(); this.state = 'aiming';
    }

    _explode(a) {
      Audio.boom(); this._haptic(80); this.flash = 0.7; this.shake = Math.max(this.shake, 0.14);
      this._burst(a.x, this.blocks.length * BH, 0xff4030, 30);
      this.tower.remove(a.mesh); this.lives--; this._popup('BOOM! -1 LIFE');
      if (this.lives <= 0) { this._gameOver(); return; }
      this._spawnActive(); this.state = 'aiming'; if (this.onScore) this.onScore(this);
    }

    _topple(a, offset, leaned) {
      Audio.miss(); this._haptic(70); this.flash = 0.5; this.shake = Math.max(this.shake, 0.16);
      const dir = U.sign(offset || this.lean || 1);
      // let the top blocks tumble as physics debris
      for (let k = 0; k < Math.min(5, this.blocks.length); k++) {
        const b = this.blocks[this.blocks.length - 1 - k];
        b.tumble = { vx: dir * (0.02 + k * 0.01) + (this.fxRng() - 0.5) * 0.02, vy: 0.04, vr: (this.fxRng() - 0.5) * 0.2 };
      }
      if (a && a.mesh) this.tower.remove(a.mesh);
      this._popup(leaned ? 'TOPPLED!' : 'FELL OFF!');
      this._gameOver();
    }

    _gameOver() { this.state = 'over'; this.claw.visible = false; if (this.onOver) this.onOver(this); }

    // ---- particles / juice ----
    _burst(x, y, color, n) {
      for (let i = 0; i < n; i++) {
        const m = this.partPool.pop() || new T.Mesh(new T.SphereGeometry(0.05, 6, 6), new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
        m.material.color.setHex(color); m.material.opacity = 1; m.visible = true;
        m.position.set(x, y, (this.fxRng() - 0.5) * 0.4);
        const a = this.fxRng() * Math.PI * 2, sp = 0.03 + this.fxRng() * 0.06;
        this.scene.add(m);
        this.parts.push({ mesh: m, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 0.02, life: 0.6 + this.fxRng() * 0.4 });
      }
    }
    _updateParts(dt) {
      const step = dt * 60;
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i]; p.vy -= 0.004 * step; p.mesh.position.x += p.vx * step; p.mesh.position.y += p.vy * step;
        p.life -= dt; p.mesh.material.opacity = Math.max(0, p.life);
        if (p.life <= 0) { this.scene.remove(p.mesh); p.mesh.visible = false; this.partPool.push(p.mesh); this.parts.splice(i, 1); }
      }
      // tumble toppled blocks
      for (const b of this.blocks) if (b.tumble) {
        b.mesh.position.x += b.tumble.vx * step; b.mesh.position.y -= b.tumble.vy * step; b.tumble.vy += 0.003 * step;
        b.mesh.rotation.z += b.tumble.vr * step;
      }
      // settle pop on freshly placed
      for (const b of this.blocks) if (b.pop > 0) {
        b.pop = Math.max(0, b.pop - dt * 4);
        const s = 1 + Math.sin(b.pop * Math.PI) * 0.06; b.mesh.scale.set(1 / s, s, 1 / s);
      } else if (b.mesh.scale.y !== 1) b.mesh.scale.set(1, 1, 1);
    }

    _popup(text) { if (this.onBanner) {/* small popups go through floaters */} this._floaterText = text; if (this._onPopup) this._onPopup(text); }
    _floater(text, x, y) { if (this._onFloater) this._onFloater(text, x, y); }
    _haptic(ms) { if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} } }

    // ---- render + bloom ----
    _render() { this.renderer.render(this.scene, this.camera); this._bloom(); }
    _bloom() {
      const w = this.bloomCanvas.width, h = this.bloomCanvas.height;
      if (!w || !h) return;
      const sw = Math.max(1, w >> 2), sh = Math.max(1, h >> 2);
      if (this.bloomSrc.width !== sw) { this.bloomSrc.width = sw; this.bloomSrc.height = sh; }
      this.bsctx.clearRect(0, 0, sw, sh);
      this.bsctx.filter = 'blur(2px)';
      try { this.bsctx.drawImage(this.renderer.domElement, 0, 0, sw, sh); } catch (e) { return; }
      this.bsctx.filter = 'none';
      this.bctx.clearRect(0, 0, w, h);
      this.bctx.globalAlpha = 0.3 + Math.min(0.3, this.flash * 0.6);
      this.bctx.imageSmoothingEnabled = true;
      this.bctx.drawImage(this.bloomSrc, 0, 0, w, h);
      this.bctx.globalAlpha = 1;
    }

    _resize() {
      const w = innerWidth, h = innerHeight;
      this.renderer.setSize(w, h);
      this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
      const px = this.renderer.getPixelRatio();
      this.bloomCanvas.width = Math.round(w * px * 0.5); this.bloomCanvas.height = Math.round(h * px * 0.5);
      this.bloomCanvas.style.width = w + 'px'; this.bloomCanvas.style.height = h + 'px';
    }
  }

  global.GS = global.GS || {};
  global.GS.Game3D = Game3D;

  // ---------------------------------------------------------------------
  // Bootstrap + HUD wiring
  // ---------------------------------------------------------------------
  function boot() {
    const game = new Game3D();
    global.GS.game = game;

    const elScore = $('score'), elBest = $('best'), elCombo = $('combo'), elLives = $('lives');
    const elZone = $('zone'), elCredits = $('credits'), elMeters = $('meters');
    const menu = $('menu'), over = $('over'), pause = $('pause');
    const banner = $('banner'), bMain = banner.querySelector('.b-main'), bSub = banner.querySelector('.b-sub');
    const needle = $('balanceNeedle');
    let paused = false, bannerT = 0;

    function hud() {
      elScore.textContent = game.floor; elBest.textContent = game.best; elCredits.textContent = game.credits;
      elMeters.textContent = game.floor * 3; elCombo.textContent = game.combo > 1 ? '×' + game.combo : '';
      elZone.textContent = (game.dailyMode ? '🗓 ' : '') + zoneFor(game.floor).name;
      let hearts = ''; for (let i = 0; i < 3; i++) hearts += i < game.lives ? '♥' : '♡'; elLives.textContent = hearts;
    }
    game.onScore = hud;
    game.onState = (s) => {
      menu.classList.toggle('show', s === 'menu'); over.classList.toggle('show', s === 'over');
      document.body.classList.toggle('playing', s === 'aiming' || s === 'dropping');
      if (s === 'over') { $('continueBtn').style.display = game.continues > 0 ? '' : 'none'; $('continueCount').textContent = game.continues; }
      if (s !== 'menu' && s !== 'over') hud();
    };
    game.onOver = (g) => {
      $('overScore').textContent = g.floor; $('overBest').textContent = g.best;
      $('overPerfect').textContent = g.perfects; $('overCombo').textContent = g.bestCombo;
      const msgs = ['The tower toppled into the void!', 'Gravity won this round.', 'So close to the stars…', 'The crew bailed out just in time.'];
      $('overMsg').textContent = (g.floor >= g.best && g.floor > 0 ? '🏆 NEW BEST! ' : '') + msgs[(g.floor + g.perfects) % msgs.length];
    };
    game.onBanner = (m, s) => { bMain.textContent = m; bSub.textContent = s || ''; banner.classList.add('show'); bannerT = 1.7; };
    game._onPopup = (txt) => { bMain.textContent = txt; bSub.textContent = ''; banner.classList.add('show'); bannerT = 0.8; };
    game._onFloater = () => {};

    // input
    function tap(e) { if (e && e.target && e.target.closest && e.target.closest('.btn,.iconbtn,a')) return; if (paused) return; if (e) e.preventDefault(); Audio.init(); game.onTap(); }
    $('overlayTap').addEventListener('pointerdown', tap);
    game.renderer.domElement.addEventListener('pointerdown', tap);
    global.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowDown') { e.preventDefault(); tap(); } if (e.code === 'KeyM') toggleMute(); if (e.code === 'KeyP' || e.code === 'Escape') togglePause(); });

    // mute
    let muted = localStorage.getItem('gs_muted') === '1';
    const muteBtn = $('muteBtn');
    function applyMute() { Audio.setMuted(muted); muteBtn.textContent = muted ? '🔇' : '🔊'; }
    function toggleMute() { muted = !muted; localStorage.setItem('gs_muted', muted ? '1' : '0'); applyMute(); }
    muteBtn.addEventListener('click', (e) => { e.stopPropagation(); Audio.init(); toggleMute(); }); applyMute();

    // pause
    function setPaused(p) { paused = p; pause.classList.toggle('show', p); last = performance.now(); }
    function togglePause() { if (game.state !== 'aiming' && game.state !== 'dropping' && !paused) return; setPaused(!paused); }
    $('pauseBtn').addEventListener('click', (e) => { e.stopPropagation(); togglePause(); });
    $('resumeBtn').addEventListener('click', (e) => { e.stopPropagation(); setPaused(false); });
    $('restartBtn').addEventListener('click', (e) => { e.stopPropagation(); Audio.ui(); setPaused(false); game.start(); hud(); });
    $('homeBtn').addEventListener('click', (e) => { e.stopPropagation(); Audio.ui(); setPaused(false); game.reset(true); });
    $('overHome').addEventListener('click', (e) => { e.stopPropagation(); Audio.ui(); game.reset(true); });
    document.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); Audio.init(); Audio.ui(); game.start(); hud(); }));
    $('dailyBtn').addEventListener('click', (e) => { e.stopPropagation(); Audio.init(); Audio.ui(); game.startDaily(); hud(); });
    $('continueBtn').addEventListener('click', (e) => { e.stopPropagation(); Audio.init(); Audio.ui(); game.continueRun(); hud(); });

    // balance meter
    function updateBalance() {
      const p = U.clamp(game.lean / LEAN_LIMIT, -1, 1); const d = Math.abs(p);
      needle.style.left = (50 + p * 45) + '%';
      needle.style.background = d > 0.72 ? '#ff3d6e' : d > 0.4 ? '#ffcf4d' : '#3fe06a';
    }

    let last = performance.now();
    function frame(now) {
      const dt = (now - last) / 1000; last = now;
      if (!paused) { game.update(dt || 0.016); if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) banner.classList.remove('show'); } }
      else { game._render(); }
      updateBalance();
      requestAnimationFrame(frame);
    }
    game.onState(game.state); hud(); requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', () => { last = performance.now(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
