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
  const BW = 1.0, BH = 0.66, BD = 1.0;        // block width / height / depth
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
    // windows (with occasional resident silhouette → living tower)
    const warm = type.warm;
    const cols = 2, rows = 2, m = S * 0.14, gap = S * 0.06;
    const wcw = (S - m * 2 - gap) / cols, wch = (S * 0.42 - gap) / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const lit = rng() > 0.26;
      const wx = m + c * (wcw + gap), wy = S * 0.26 + r * (wch + gap);
      // recessed frame
      g.fillStyle = '#0c1622'; roundRect(g, wx - 2, wy - 2, wcw + 4, wch + 4, 4); g.fill();
      const wg2 = g.createLinearGradient(wx, wy, wx, wy + wch);
      wg2.addColorStop(0, lit ? U.mix(warm, '#ffffff', 0.2) : '#16283a'); wg2.addColorStop(1, lit ? U.mix(warm, '#c8791f', 0.3) : '#0e1a26');
      g.fillStyle = wg2; roundRect(g, wx, wy, wcw, wch, 3); g.fill();
      if (lit && rng() > 0.55) { g.fillStyle = 'rgba(20,12,6,0.55)'; g.beginPath(); g.arc(wx + wcw * (rng() > 0.5 ? 0.66 : 0.34), wy + wch * 0.72, wch * 0.22, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(wx + wcw / 2, wy); g.lineTo(wx + wcw / 2, wy + wch); g.moveTo(wx, wy + wch / 2); g.lineTo(wx + wcw, wy + wch / 2); g.stroke();
      if (lit) { e.fillStyle = warm; roundRect(e, wx, wy, wcw, wch, 3); e.fill(); }
    }
    // habitat balcony: ledge + railing + a lit door (echoes the hand-drawn modules)
    const by = S * 0.70;
    g.fillStyle = '#10161f'; g.fillRect(S * 0.06, by, S * 0.88, S * 0.05);            // ledge slab
    g.strokeStyle = 'rgba(40,54,72,0.95)'; g.lineWidth = 2;                            // balusters
    for (let bx = S * 0.12; bx <= S * 0.9; bx += S * 0.1) { g.beginPath(); g.moveTo(bx, by + S * 0.05); g.lineTo(bx, by + S * 0.13); g.stroke(); }
    g.fillStyle = U.mix(type.accent, '#ffffff', 0.25); g.fillRect(S * 0.06, by - 2, S * 0.88, S * 0.022);  // neon handrail
    e.fillStyle = type.accent; e.fillRect(S * 0.06, by - 2, S * 0.88, S * 0.022);
    const dw = S * 0.17, dh = S * 0.2, dx = S * 0.7;                                   // door
    g.fillStyle = '#0b131e'; roundRect(g, dx, by - dh, dw, dh, 5); g.fill();
    const doorLit = rng() > 0.45;
    g.fillStyle = doorLit ? U.mix(warm, '#000', 0.05) : '#132234'; roundRect(g, dx + 3, by - dh + 3, dw - 6, dh - 6, 4); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(dx + dw * 0.5 - 1, by - dh + 4, 2, dh - 8);
    if (doorLit) { e.fillStyle = warm; roundRect(e, dx + 3, by - dh + 3, dw - 6, dh - 6, 4); e.fill(); }
    // zone signage: pod → cyan panel lines
    if (zone.style === 'pod') { g.strokeStyle = 'rgba(120,230,255,0.5)'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const yy = S * (0.3 + i * 0.12); g.beginPath(); g.moveTo(S * 0.16, yy); g.lineTo(S * 0.4, yy); g.stroke(); } e.strokeStyle = 'rgba(120,230,255,0.6)'; e.lineWidth = 1.5; for (let i = 0; i < 3; i++) { const yy = S * (0.3 + i * 0.12); e.beginPath(); e.moveTo(S * 0.16, yy); e.lineTo(S * 0.4, yy); e.stroke(); } }
    // number plaque
    g.fillStyle = '#1b2130'; roundRect(g, S * 0.3, S * 0.85, S * 0.4, S * 0.1, 3); g.fill();
    g.strokeStyle = 'rgba(63,224,208,0.35)'; g.lineWidth = 1; roundRect(g, S * 0.3, S * 0.85, S * 0.4, S * 0.1, 3); g.stroke();
    g.fillStyle = '#cdd7e2'; g.font = 'bold 13px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(code, S * 0.5, S * 0.905);

    const map = new T.CanvasTexture(col); map.anisotropy = 8; map.encoding = T.sRGBEncoding;
    const emap = new T.CanvasTexture(emi); emap.encoding = T.sRGBEncoding;
    const isPod = zone.style === 'pod';
    const facade = new T.MeshStandardMaterial({ map, emissiveMap: emap, emissive: 0xffffff, emissiveIntensity: 1.2, roughness: isPod ? 0.32 : 0.72, metalness: isPod ? 0.5 : 0.12, envMapIntensity: isPod ? 1.1 : 0.5 });
    const roof = new T.MeshStandardMaterial({ color: new T.Color(zone.roof), roughness: 0.7, metalness: 0.25, envMapIntensity: 0.7 });
    const bottom = new T.MeshStandardMaterial({ color: 0x0a0d16, roughness: 1 });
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
      this.edgeGeo = new T.EdgesGeometry(this.geo, 20);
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
      const rim = new T.DirectionalLight(0x66ccff, 0.55); rim.position.set(6, 2, -6); scene.add(rim); this.rim = rim;
      const fill = new T.DirectionalLight(0xffd9a0, 0.35); fill.position.set(4, -2, 5); scene.add(fill);

      // env map (gradient PMREM) — soft reflections / premium sheen on materials
      const ec = document.createElement('canvas'); ec.width = 128; ec.height = 64; const eg = ec.getContext('2d');
      const egr = eg.createLinearGradient(0, 0, 0, 64);
      egr.addColorStop(0, '#a6bce0'); egr.addColorStop(0.5, '#3a4560'); egr.addColorStop(1, '#0a0e1c');
      eg.fillStyle = egr; eg.fillRect(0, 0, 128, 64);
      const envTex = new T.CanvasTexture(ec); envTex.mapping = T.EquirectangularReflectionMapping;
      const pmrem = new T.PMREMGenerator(r); pmrem.compileEquirectangularShader();
      this.env = pmrem.fromEquirectangular(envTex).texture; scene.environment = this.env;
      envTex.dispose(); pmrem.dispose();

      // smooth sky (one reusable canvas texture, repainted from lerped colours) + fog
      this.skyCanvas = document.createElement('canvas'); this.skyCanvas.width = 16; this.skyCanvas.height = 256;
      this.skyTex = new T.CanvasTexture(this.skyCanvas); this.skyTex.encoding = T.sRGBEncoding;
      scene.background = this.skyTex;
      const z0 = ZONES[0];
      this.col = { s0: new T.Color(z0.sky[0]), s1: new T.Color(z0.sky[1]), s2: new T.Color(z0.sky[2]), fog: new T.Color(z0.fog) };
      scene.fog = new T.Fog(this.col.fog.clone(), 13, 42);
      this._paintSky();

      // base platform
      const plat = new T.Mesh(new T.CylinderGeometry(1.9, 2.3, 0.6, 40),
        new T.MeshStandardMaterial({ color: 0x161d2c, roughness: 0.95, metalness: 0.25 }));
      plat.position.y = -0.3 - BH / 2; plat.receiveShadow = true; scene.add(plat); this.platform = plat;

      // distant planet (Saturn-like)
      this.planet = this._makePlanet(); scene.add(this.planet);

      // starfield (Points) — deep parallax field
      const N = 900, sp = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        const rr = 40 + Math.random() * 50, a = Math.random() * Math.PI * 2, b = (Math.random() - 0.5) * Math.PI;
        sp[i * 3] = Math.cos(a) * Math.cos(b) * rr; sp[i * 3 + 1] = Math.sin(b) * rr; sp[i * 3 + 2] = Math.sin(a) * Math.cos(b) * rr - 10;
      }
      const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
      this.stars = new T.Points(sg, new T.PointsMaterial({ color: 0xeaf6f2, size: 0.28, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false }));
      scene.add(this.stars);

      // drifting asteroids (foreground parallax life)
      this.asteroids = [];
      const ageo = new T.IcosahedronGeometry(0.4, 0);
      const amat = new T.MeshStandardMaterial({ color: 0x3a4152, roughness: 1, flatShading: true });
      for (let i = 0; i < 7; i++) {
        const m = new T.Mesh(ageo, amat); m.scale.setScalar(0.2 + Math.random() * 0.7);
        m.position.set((Math.random() - 0.5) * 16, Math.random() * 20, -4 - Math.random() * 8);
        m.userData = { vy: -0.2 - Math.random() * 0.3, vr: (Math.random() - 0.5) * 0.6, sx: Math.random() * 6 };
        scene.add(m); this.asteroids.push(m);
      }

      // atmosphere (nebula backdrop + drifting dust) and rooftop prop kit
      this._buildAtmosphere();
      this._propKit();

      // warm landing light — pulses at the point of each placed block
      this.landLight = new T.PointLight(0xfff0d0, 0, 6, 2); this.scene.add(this.landLight);
      this.landPulse = 0;

      // tower group (leans/wobbles as a rigid body about its base)
      this.tower = new T.Group(); scene.add(this.tower);

      // perfect-drop target footprint on the top block
      const sq = 0.52, pts = [[-sq, -sq], [sq, -sq], [sq, sq], [-sq, sq], [-sq, -sq]].map((p) => new T.Vector3(p[0], 0, p[1]));
      this.targetRing = new T.Line(new T.BufferGeometry().setFromPoints(pts),
        new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
      this.targetRing.visible = false; this.tower.add(this.targetRing);

      // vertical centre guide (plumb line at world x=0) — reads the tower's drift
      // from true centre so the balance is legible; brightens as instability rises.
      const gpts = [new T.Vector3(0, -BH, 0), new T.Vector3(0, 60, 0)];
      this.centerGuide = new T.Line(new T.BufferGeometry().setFromPoints(gpts),
        new T.LineBasicMaterial({ color: 0x3fe0d0, transparent: true, opacity: 0.12 }));
      this.centerGuide.raycast = function () {}; this.scene.add(this.centerGuide);

      // claw + tractor beam
      this.claw = this._makeClaw(); this.tower.add(this.claw);

      // particle pool (perfect bursts / topple debris)
      this.parts = []; this.partPool = [];

      // bloom overlay (2D canvas, screen-blend) — cheap glow over the 3D
      this.bloomCanvas = $('bloom'); this.bctx = this.bloomCanvas.getContext('2d');
      this.bloomSrc = document.createElement('canvas'); this.bsctx = this.bloomSrc.getContext('2d');

      this._resize(); global.addEventListener('resize', () => this._resize());
    }

    _paintSky() {
      const g = this.skyCanvas.getContext('2d');
      const grad = g.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, '#' + this.col.s0.getHexString());
      grad.addColorStop(0.55, '#' + this.col.s1.getHexString());
      grad.addColorStop(1, '#' + this.col.s2.getHexString());
      g.fillStyle = grad; g.fillRect(0, 0, 16, 256);
      this.skyTex.needsUpdate = true;
    }
    _updateEnv(dt) {
      // smooth cross-fade of sky / fog / lights toward the current zone palette
      const z = zoneFor(this.floor); const k = 1 - Math.exp(-2.5 * dt);
      this.col.s0.lerp(new T.Color(z.sky[0]), k); this.col.s1.lerp(new T.Color(z.sky[1]), k);
      this.col.s2.lerp(new T.Color(z.sky[2]), k); this.col.fog.lerp(new T.Color(z.fog), k);
      this._paintSky();
      this.scene.fog.color.copy(this.col.fog);
      this.hemi.groundColor.copy(this.col.s2);
      this.hemi.color.lerp(new T.Color(z.sky[0]).lerp(new T.Color('#ffffff'), 0.4), k);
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

    // nebula backdrop, drifting dust motes, ground glow disc + neon launch rings
    _buildAtmosphere() {
      const scene = this.scene;
      const nc = document.createElement('canvas'); nc.width = nc.height = 512;
      const ng = nc.getContext('2d'); ng.clearRect(0, 0, 512, 512);
      const blobs = [['rgba(120,80,220,0.50)', 150, 170, 190], ['rgba(40,180,200,0.42)', 360, 300, 210],
        ['rgba(220,70,150,0.30)', 260, 120, 150], ['rgba(60,100,240,0.34)', 170, 380, 220], ['rgba(30,200,160,0.28)', 410, 420, 170]];
      for (const [c, x, y, r] of blobs) { const rg = ng.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(0,0,0,0)'); ng.fillStyle = rg; ng.fillRect(0, 0, 512, 512); }
      for (let i = 0; i < 220; i++) { ng.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.5) + ')'; ng.fillRect(Math.random() * 512, Math.random() * 512, 1.3, 1.3); }
      const tex = new T.CanvasTexture(nc); tex.encoding = T.sRGBEncoding;
      this.nebula = new T.Mesh(new T.PlaneGeometry(170, 170), new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }));
      this.nebula.position.set(0, 8, -72); scene.add(this.nebula);

      const N = 150, dp = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { dp[i * 3] = (Math.random() - 0.5) * 22; dp[i * 3 + 1] = Math.random() * 34 - 6; dp[i * 3 + 2] = (Math.random() - 0.5) * 9 + 2; }
      const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(dp, 3));
      this.dust = new T.Points(dg, new T.PointsMaterial({ color: 0xbfeaff, size: 0.06, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending }));
      scene.add(this.dust);

      const baseY = -0.3 - BH / 2;
      const disc = new T.Mesh(new T.CircleGeometry(7, 48), new T.MeshBasicMaterial({ color: 0x0c1830, transparent: true, opacity: 0.5, depthWrite: false }));
      disc.rotation.x = -Math.PI / 2; disc.position.y = baseY - 0.28; scene.add(disc);
      this.padRings = [];
      for (const [rad, op, col] of [[2.5, 0.5, 0x3fe0d0], [3.5, 0.28, 0x33d9e6]]) {
        const ring = new T.Mesh(new T.RingGeometry(rad, rad + 0.055, 72), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
        ring.rotation.x = -Math.PI / 2; ring.position.y = baseY + 0.02; scene.add(ring); this.padRings.push({ mesh: ring, base: op });
      }
    }

    // shared small geometries + materials for rooftop props (built once)
    _propKit() {
      const K = this.propKit = {
        roofCap: new T.ConeGeometry(0.66, 0.18, 4), box: new T.BoxGeometry(0.13, 0.22, 0.13),
        tank: new T.CylinderGeometry(0.12, 0.12, 0.17, 14), rod: new T.CylinderGeometry(0.014, 0.014, 0.42, 6),
        slab: new T.BoxGeometry(0.9, 0.05, 0.9), ac: new T.BoxGeometry(0.18, 0.12, 0.18),
        dish: new T.CylinderGeometry(0.13, 0.13, 0.02, 16), panel: new T.BoxGeometry(0.44, 0.02, 0.3),
        beacon: new T.SphereGeometry(0.032, 8, 8),
        matDark: new T.MeshStandardMaterial({ color: 0x171d29, roughness: 0.8, metalness: 0.3 }),
        matMetal: new T.MeshStandardMaterial({ color: 0x5a6678, roughness: 0.4, metalness: 0.7, envMapIntensity: 1 }),
        matPod: new T.MeshStandardMaterial({ color: 0x2a3244, roughness: 0.35, metalness: 0.6, envMapIntensity: 1.1 }),
        matPanel: new T.MeshStandardMaterial({ color: 0x0a1830, roughness: 0.2, metalness: 0.9, emissive: 0x0a2a4a, emissiveIntensity: 0.5, envMapIntensity: 1.2 }),
        matBeacon: new T.MeshStandardMaterial({ color: 0xffb347, emissive: 0xffb347, emissiveIntensity: 0.9 }),
      };
      K.roofCap.rotateY(Math.PI / 4);
      return K;
    }

    // add rooftop details to a block mesh (shown only while it is the top floor)
    _decorate(mesh, i, type) {
      const K = this.propKit, rng = this.rng, style = zoneFor(i).style;
      const grp = new T.Group(); grp.position.y = BH / 2;
      const add = (geo, mat, x, y, z, s) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (s) m.scale.setScalar(s); m.castShadow = true; grp.add(m); return m; };
      if (style === 'home') {
        add(K.roofCap, K.matDark, 0, 0.07, 0, 1);
        if (rng() > 0.4) add(K.box, K.matDark, 0.28, 0.12, -0.2, 1);
        if (rng() > 0.5) add(K.tank, K.matMetal, -0.26, 0.15, 0.22, 1);
        if (rng() > 0.55) { add(K.rod, K.matMetal, 0.14, 0.22, 0.3, 1); }
      } else if (style === 'apt') {
        add(K.slab, K.matDark, 0, 0.02, 0, 1);
        if (rng() > 0.3) add(K.ac, K.matMetal, 0.22, 0.09, 0.18, 1);
        if (rng() > 0.5) add(K.ac, K.matMetal, -0.2, 0.09, -0.16, 0.8);
        if (rng() > 0.5) { const d = add(K.dish, K.matMetal, -0.26, 0.14, 0.24, 1); d.rotation.z = 0.5; d.rotation.x = 0.3; }
        add(K.rod, K.matMetal, 0.3, 0.24, -0.28, 1.1);
      } else {
        add(K.slab, K.matPod, 0, 0.02, 0, 1);
        add(K.rod, K.matMetal, 0.28, 0.26, 0.28, 1.3);
        add(K.rod, K.matMetal, -0.26, 0.22, -0.24, 1.05);
        if (rng() > 0.35) add(K.panel, K.matPanel, 0, 0.07, 0.25, 1);
      }
      const bx = (rng() - 0.5) * 0.4, bz = (rng() - 0.5) * 0.4;
      add(K.beacon, K.matBeacon, bx, 0.26, bz, 1);
      mesh.add(grp); mesh.userData.props = grp;
    }

    // vertical light column shot on a perfect drop
    _beamColumn(x, y, hex) {
      const m = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 6, 20, 1, true),
        new T.MeshBasicMaterial({ color: new T.Color(hex), transparent: true, opacity: 0.5, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
      m.position.set(x, y + 3, 0); this.tower.add(m);
      (this.columns = this.columns || []).push({ mesh: m, life: 0.5, max: 0.5 });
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
      const beam = new T.Mesh(new T.ConeGeometry(0.62, 1.5, 24, 1, true),
        new T.MeshBasicMaterial({ color: 0x3fe0d0, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
      beam.position.y = -0.9; beam.rotation.x = Math.PI; grp.add(beam); this.beam = beam;
      return grp;
    }

    _edges(mesh, hex) {
      const l = new T.LineSegments(this.edgeGeo, new T.LineBasicMaterial({ color: new T.Color(hex), transparent: true, opacity: 0.5 }));
      l.raycast = function () {}; mesh.add(l); mesh.userData.edge = l;
    }

    _shockwave(x, y, hex) {
      const m = new T.Mesh(new T.RingGeometry(0.5, 0.62, 40),
        new T.MeshBasicMaterial({ color: new T.Color(hex), transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
      m.position.set(x, y, 0); m.rotation.x = -Math.PI / 2; this.tower.add(m);
      (this.rings = this.rings || []).push({ mesh: m, life: 0.55, max: 0.55 });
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
      if (this.columns) { for (const c of this.columns) { c.mesh.removeFromParent(); c.mesh.geometry.dispose(); c.mesh.material.dispose(); } this.columns.length = 0; }
      if (this.rings) { for (const r of this.rings) r.mesh.removeFromParent(); this.rings.length = 0; }
      if (this.landLight) { this.landPulse = 0; this.landLight.intensity = 0; }

      this.blocks = [];
      this.floor = 0; this.credits = parseInt(localStorage.getItem('gs_credits') || '0', 10) || 0;
      this.combo = 0; this.bestCombo = 0; this.perfects = 0; this.lives = 3;
      this.shield = false; this.lean = 0; this.instab = 0; this.continues = 1; this.nextGolden = false;
      this.camY = 0; this.camYt = 0; this.shake = 0; this.flash = 0; this.hitStop = 0;
      this.stabilize = 0; this.wobble = 0; this.t = 0;
      this._lastZone = zoneFor(0).name;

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
      // catch the fall: un-tumble the tower and shed unstable top floors until safe
      for (const b of this.blocks) { b.tumble = null; b.wob = 0; b.wobV = 0; b.mesh.rotation.set(0, 0, 0); b.mesh.scale.set(1, 1, 1); }
      while (this.blocks.length > 1 && Math.abs(this.blocks[this.blocks.length - 1].x) > LEAN_LIMIT * 0.6) {
        const b = this.blocks.pop(); this.tower.remove(b.mesh); this.floor = Math.max(0, this.floor - 1);
      }
      this._restack();
      this.lean = this.blocks[this.blocks.length - 1].x;
      this.stabilize = 1.6; this.flash = 0.4;
      this._spawnActive(); this.state = 'aiming'; if (this.onState) this.onState(this.state); if (this.onScore) this.onScore(this);
      return true;
    }
    // snap every block back to its committed slot (used after a caught topple)
    _restack() { for (let i = 0; i < this.blocks.length; i++) { const b = this.blocks[i]; b.mesh.position.set(b.x, i * BH + BH / 2, 0); } }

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
      this._edges(mesh, type.accent);
      this._decorate(mesh, i, type);
      this.tower.add(mesh);
      const b = { x, type, mesh, born: this.t, mats };
      this.blocks.push(b);
      return b;
    }

    _amp() { return U.clamp(U.map(this.floor, 0, 45, 0.8, 1.7), 0.8, 1.75); }
    _speed(type) { let s = U.clamp(U.map(this.floor, 0, 45, 1.4, 3.1), 1.4, 3.4); if (type && type.speed) s *= type.speed; return s; }

    _spawnActive() {
      const top = this.blocks[this.blocks.length - 1];
      const type = pickType(this.rng, this.floor + 1);
      const zone = zoneFor(this.blocks.length);
      const tint = U.pick(this.rng, ['#8f99a8', '#9c8f7a', '#7c8a9c', '#8a8498', '#94867a']);
      const mats = facadeMaterials(zone, type, this._code(), this.rng, tint);
      const mesh = new T.Mesh(this.geo, mats);
      this._edges(mesh, type.accent);
      this._decorate(mesh, this.blocks.length, type);
      const topY = (this.blocks.length) * BH + BH / 2;
      mesh.position.set(0, topY + 0.8, 0); mesh.castShadow = true;
      this.tower.add(mesh);
      this.active = { type, mesh, phase: this.rng() * Math.PI * 2, x: 0, vy: 0, dropping: false, restY: topY + 0.8, targetY: topY, golden: this.nextGolden };
      if (this.nextGolden) {
        this.nextGolden = false;
        if (mesh.userData.edge) { mesh.userData.edge.material.color.setHex(0xffcf4d); mesh.userData.edge.material.opacity = 0.95; }
        for (const mm of mats) if (mm.emissive) { mm.emissive.setHex(0xffcf4d); mm.emissiveIntensity = 0.6; }
      }
      this.claw.visible = true;
    }

    onTap() {
      Audio.resume();
      if (this.state === 'menu' || this.state === 'over') { this.start(); return; }
      if (this.state !== 'aiming' || !this.active || this.active.dropping) return;
      this.active.dropping = true; this.active.vy = 0.6; this.state = 'dropping';
      this.targetRing.visible = false;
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

      // Instability = how far the tower top has drifted from the base centre.
      // The lean is shown by the blocks' real positions (a staircase); we do NOT
      // rotate the aiming frame, so dropping stays logical. Instability only adds a
      // gentle camera wobble as juice.
      this.instab = U.clamp(Math.abs(this.lean) / LEAN_LIMIT, 0, 1);
      const wSpd = 1.4 + this.floor * 0.006 + this.instab * 3;
      let targetWob = Math.sin(this.t * wSpd) * this.instab * 0.12;
      if (this.stabilize > 0) targetWob = 0;
      this.wobble = U.approach(this.wobble, targetWob, dt, this.stabilize > 0 ? 8 : 5);
      this.tower.rotation.z = 0;
      if (this.centerGuide) {
        const playing = this.state === 'aiming' || this.state === 'dropping';
        this.centerGuide.visible = playing;
        this.centerGuide.material.opacity = 0.1 + this.instab * 0.4;
        this.centerGuide.material.color.setHex(this.instab > 0.72 ? 0xff3d6e : this.instab > 0.4 ? 0xffcf4d : 0x3fe0d0);
      }

      if (this.state === 'aiming') this._aim(dt);
      else if (this.state === 'dropping') this._drop(dt);

      // elastic tower sway (visual only — settles back to the logical staircase)
      if (this.state !== 'over') this._flex(dt);

      // camera follows the top; pans slightly toward the lean so a drifting tower
      // stays framed, but the swing centre stays at world x=0 (stable aiming).
      const topY = this.blocks.length * BH;
      this.camYt = topY - 0.15;
      this.camY = U.approach(this.camY, this.camYt, dt, 4.5);
      this.camLeanX = U.approach(this.camLeanX || 0, this.lean * 0.2, dt, 4);
      const sx = (this.fxRng() * 2 - 1) * this.shake, sy = (this.fxRng() * 2 - 1) * this.shake;
      const orb = Math.sin(this.t * 0.3) * 0.3;
      this.camera.position.set(2.0 + orb + this.wobble + this.camLeanX + sx, this.camY + 0.85 + sy, 9.4);
      this.camera.lookAt(this.camLeanX, this.camY, 0);
      this.key.target.position.set(0, this.camY - 1.5, 0);
      this.key.position.set(-6, this.camY + 10, 6);

      // claw + active follow
      if (this.active) {
        const a = this.active;
        this.claw.position.set(a.x, a.mesh.position.y + 1.25, 0);
        this.beam.material.opacity = (this.state === 'aiming') ? 0.14 + 0.05 * Math.sin(this.t * 12) : 0;
      }
      // planet slow spin + environment cross-fade + drifting bodies
      this.planet.rotation.y += dt * 0.04;
      this._updateEnv(dt);
      if (this.stars) { this.stars.position.y = this.camY * 0.4; this.stars.rotation.y += dt * 0.004; }
      // atmosphere: beacon breathe, dust drift, nebula parallax, launch-ring pulse, landing light decay
      this.propKit.matBeacon.emissiveIntensity = 0.6 + Math.sin(this.t * 3) * 0.35;
      if (this.dust) { this.dust.position.y = this.camY * 0.6 - (this.t * 0.15 % 6); this.dust.rotation.y += dt * 0.02; }
      if (this.nebula) { this.nebula.position.y = 8 + this.camY * 0.15; this.nebula.material.opacity = 0.5 + Math.sin(this.t * 0.4) * 0.06; }
      if (this.padRings) for (const r of this.padRings) r.mesh.material.opacity = r.base * (0.7 + 0.3 * Math.sin(this.t * 1.5));
      this.landPulse = U.approach(this.landPulse, 0, dt, 3); this.landLight.intensity = this.landPulse * 3.4;
      // rooftop props: only the current top floor shows its details (avoids poking through)
      const topi = this.blocks.length - 1;
      for (let i = 0; i < this.blocks.length; i++) { const pr = this.blocks[i].mesh.userData.props; if (pr) pr.visible = (i === topi); }
      for (const m of this.asteroids) {
        m.position.y += m.userData.vy * dt; m.rotation.x += m.userData.vr * dt; m.rotation.y += m.userData.vr * 0.7 * dt;
        if (m.position.y < this.camY - 12) { m.position.y = this.camY + 14; m.position.x = (this.fxRng() - 0.5) * 16; }
      }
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
      a.mesh.rotation.y = Math.sin(a.phase) * 0.12;
      // hanging-from-the-cable pendulum: tilt opposite to the swing velocity
      a.mesh.rotation.z = -Math.cos(a.phase) * 0.17 * (amp / 1.2);
      // perfect-drop target footprint on the top block
      const below = this.blocks[this.blocks.length - 1];
      const good = Math.abs(a.x - below.x) <= PERFECT_EPS;
      this.targetRing.visible = true;
      this.targetRing.position.set(below.x, this.blocks.length * BH, 0);
      this.targetRing.material.color.setHex(good ? 0xffcf4d : 0xffffff);
      this.targetRing.material.opacity = good ? 0.9 : 0.28;
      this.targetRing.scale.setScalar(good ? 1.0 : 1.04);
    }

    _drop(dt) {
      const a = this.active;
      a.vy += 3.4 * dt;
      a.mesh.position.y -= a.vy;
      a.mesh.rotation.z = U.approach(a.mesh.rotation.z, 0, dt, 10);   // level out as it falls
      if (this.fxRng() < 0.7) this._trail(a.x, a.mesh.position.y - BH * 0.5, a.golden ? 0xffcf4d : a.type.accent);
      if (a.mesh.position.y <= a.targetY) { a.mesh.position.y = a.targetY; this._resolve(); }
    }

    // Elastic tower: each floor is a damped torsional spring coupled to the floor
    // below (a whip), driven by a faint idle wind that grows with instability. It
    // settles back to the logical staircase within ~0.5s, so aiming stays honest.
    _flex(dt) {
      const B = this.blocks; if (!B.length) return;
      const K = 55, DAMP = 6.0, COUP = 20, LIM = 0.26;
      const idle = 0.0035 + this.instab * 0.02;
      B[0].wob = 0; B[0].wobV = 0;
      B[0].mesh.position.set(B[0].x, BH / 2, 0); B[0].mesh.rotation.z = 0;
      let below = 0, shiftX = 0;
      for (let i = 1; i < B.length; i++) {
        const b = B[i];
        if (b.wob === undefined) { b.wob = 0; b.wobV = 0; }
        const drive = Math.sin(this.t * 1.7 + i * 0.6) * idle * Math.min(i, 6);
        const acc = -K * b.wob - DAMP * b.wobV + COUP * (below - b.wob) + K * drive;
        b.wobV += acc * dt; b.wob += b.wobV * dt;
        if (b.wob > LIM) { b.wob = LIM; b.wobV *= -0.3; } else if (b.wob < -LIM) { b.wob = -LIM; b.wobV *= -0.3; }
        b.mesh.rotation.z = b.wob;
        b.mesh.position.x = b.x + shiftX;
        b.mesh.position.y = i * BH + BH / 2;
        shiftX += Math.sin(b.wob) * BH;
        below = b.wob;
      }
    }
    _trail(x, y, hex) {
      const m = this.partPool.pop() || new T.Mesh(new T.SphereGeometry(0.05, 6, 6), new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      m.material.color.setHex(hex); m.material.opacity = 0.5; m.visible = true; m.scale.setScalar(1.6);
      m.position.set(x + (this.fxRng() - 0.5) * 0.2, y, (this.fxRng() - 0.5) * 0.2);
      this.tower.add(m); this.parts.push({ mesh: m, vx: 0, vy: -0.004, life: 0.3, inTower: true });
    }

    // Logic: the block lands where you drop it (full size).
    //  • It must sit on the block below — hang off by more than MAX_OVERHANG → it
    //    tips off and the tower is lost.
    //  • The tower's balance = the TOP block's drift from the base centre (x=0).
    //    Drift past LEAN_LIMIT → it topples. Keep dropping near centre to stay safe;
    //    if you've drifted, correct by dropping back toward centre.
    _resolve() {
      const a = this.active, below = this.blocks[this.blocks.length - 1];
      const offset = a.x - below.x;              // vs the block below (overlap / perfect)
      const perfect = Math.abs(offset) <= PERFECT_EPS;

      // fragile detonates on a non-perfect drop
      if (a.type.fragile && !perfect) {
        if (this.shield) { this._consumeShield(); this._commit(below.x, a, false); return; }
        this._explode(a); return;
      }
      // hangs off the block below → falls off (shield snaps it back onto the block)
      if (Math.abs(offset) > MAX_OVERHANG) {
        if (this.shield) { this._consumeShield(); this._commit(below.x, a, false); return; }
        this._topple(a, offset, false); return;
      }
      // shield auto-aligns any other imperfect drop
      if (!perfect && this.shield) { this._consumeShield(); this._commit(below.x, a, false); return; }

      const landX = perfect ? below.x : a.x;      // perfect snaps exactly onto the block below
      if (perfect) this._perfect(below, a, landX);
      else this._lean(below, a, landX);
    }

    _perfect(below, a, landX) {
      this.combo++; this.perfects++; this.bestCombo = Math.max(this.bestCombo, this.combo);
      Audio.perfect(this.combo); this._haptic(15);
      this.flash = 0.5; this.shake = Math.max(this.shake, 0.05);
      this._popup(this.combo >= 2 ? 'PERFECT ×' + this.combo : 'PERFECT');
      if (this.combo % 5 === 0) { this.nextGolden = true; this._popup('GOLD CHARGED!'); }
      this._commit(landX, a, true);            // lean unchanged (aligned with the block below)
      if (this.combo % REGEN_AT_COMBO === 0) { this.shield = true; Audio.shield(); }
      this._checkTopple(false);
    }

    _lean(below, a, landX) {
      this.combo = 0; Audio.place(); this._haptic(22);
      this.shake = Math.max(this.shake, 0.03 + Math.abs(landX - below.x) * 0.05);
      const prevDrift = Math.abs(this.lean);
      this._commit(landX, a, false);           // lean := landX (top's drift from centre)
      const nowDrift = Math.abs(this.lean);
      if (this._checkTopple(true)) return;
      if (nowDrift > LEAN_LIMIT * 0.72) { this._popup('WOBBLING!'); this.flash = Math.max(this.flash, 0.25); this._haptic(40); }
      else if (nowDrift < prevDrift - 0.05) this._popup('BALANCED!');
    }

    // topple if the tower has drifted too far from the base centre
    _checkTopple() {
      if (Math.abs(this.lean) > LEAN_LIMIT) { this._topple(null, this.lean, true); return true; }
      return false;
    }

    _consumeShield() { this.shield = false; Audio.shield(); this._popup('SHIELD USED'); this.flash = 0.3; this.combo = 0; }

    _commit(x, a, perfect) {
      // turn the active mesh into a placed block
      this.tower.remove(a.mesh);
      const type = a.type;
      // reuse its materials by creating a placed block
      const i = this.blocks.length;
      const mesh = a.mesh; mesh.position.set(x, i * BH + BH / 2, 0); mesh.rotation.set(0, 0, 0); mesh.receiveShadow = true;
      this.tower.add(mesh);
      const prev = this.blocks[i - 1];
      const nb = { x, type, mesh, born: this.t, mats: a.mats, pop: 1, wob: 0, wobV: 0 };
      this.blocks.push(nb);
      // impulse: the fresh floor whips back toward centre, rippling down the stack
      const off = x - (prev ? prev.x : 0);
      nb.wobV = perfect ? (this.fxRng() - 0.5) * 0.35 : U.clamp(-off * 3.4, -1.5, 1.5);
      for (let k = 1; k <= 3; k++) { const bb = this.blocks[i - k]; if (bb) bb.wobV = (bb.wobV || 0) + nb.wobV * (0.3 / k); }
      this.lean = x;                            // tower balance = top block's drift from centre
      this.floor++;
      let earn = 5 + (perfect ? 10 * Math.max(1, this.combo) : 0);
      // landing shockwave + dust + warm point-light pulse
      this._shockwave(x, i * BH, perfect ? 0xffcf4d : 0x9fd4e0);
      this._burst(x, i * BH, perfect ? 0xffcf4d : 0xbfe0ea, perfect ? 10 : 6);
      this.landLight.position.set(x, i * BH + 0.3, 0.4); this.landLight.color.setHex(perfect ? 0xffcf4d : 0x9fd4e0); this.landPulse = 1;
      if (perfect) this._beamColumn(x, i * BH, 0xffcf4d);
      // golden cargo bonus
      if (a.golden) { earn += 60; this._burst(x, i * BH, 0xffcf4d, 26); this._popup('GOLDEN CARGO!'); Audio.perfect(7); }
      this.credits += earn; localStorage.setItem('gs_credits', String(this.credits));
      this._floater('+' + earn + (a.golden ? ' ★' : ''), x, i * BH);
      this.hitStop = 0.04;
      if (!perfect) { Audio.place(); this._haptic(10); }
      if (type.freeze) { this.stabilizeTower(2.0); Audio.shield(); }
      if (this.floor > this.best) { this.best = this.floor; localStorage.setItem('gs_best', String(this.best)); }
      // banners + zone
      if (this.floor % 10 === 0 && this.onBanner) this.onBanner('FLOOR ' + this.floor, 'Keep climbing');
      const zone = zoneFor(this.floor);
      if (zone.name !== this._lastZone) { this._lastZone = zone.name; if (this.onBanner) this.onBanner('ENTERING', zone.name); this.credits += 25; }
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
        const p = this.parts[i]; if (!p.inTower) p.vy -= 0.004 * step;
        p.mesh.position.x += p.vx * step; p.mesh.position.y += p.vy * step;
        p.life -= dt; p.mesh.material.opacity = Math.max(0, p.life * (p.inTower ? 1.6 : 1));
        if (p.life <= 0) { p.mesh.removeFromParent(); p.mesh.visible = false; this.partPool.push(p.mesh); this.parts.splice(i, 1); }
      }
      // expanding shockwave rings
      if (this.rings) for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i]; r.life -= dt; const k = 1 - r.life / r.max;
        r.mesh.scale.setScalar(1 + k * 2.4); r.mesh.material.opacity = Math.max(0, 0.85 * (1 - k));
        if (r.life <= 0) { r.mesh.removeFromParent(); r.mesh.geometry.dispose(); r.mesh.material.dispose(); this.rings.splice(i, 1); }
      }
      // perfect-drop light columns (rise + fade)
      if (this.columns) for (let i = this.columns.length - 1; i >= 0; i--) {
        const c = this.columns[i]; c.life -= dt; const k = 1 - c.life / c.max;
        c.mesh.scale.set(1 - k * 0.3, 1 + k * 0.6, 1 - k * 0.3); c.mesh.material.opacity = Math.max(0, 0.5 * (1 - k));
        if (c.life <= 0) { c.mesh.removeFromParent(); c.mesh.geometry.dispose(); c.mesh.material.dispose(); this.columns.splice(i, 1); }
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
