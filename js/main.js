/* =========================================================================
 * GALACTIC STACK: CHAOS CARGO
 * main.js — bootstrap, responsive canvas, input, game loop, UI bridge
 * ========================================================================= */
(function (global) {
  'use strict';
  const GS = global.GS;
  const Game = GS.Game;
  const W = Game.W, H = Game.H;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: false });

  const audio = GS.Audio;
  const particles = new GS.Particles();
  const game = new Game(audio, particles);
  GS.game = game; // debug / automation hook

  // --- DOM references ---
  const $ = (id) => document.getElementById(id);
  const elScore = $('score'), elBest = $('best'), elCombo = $('combo');
  const elLives = $('lives'), elZone = $('zone'), elCredits = $('credits'), elMeters = $('meters');
  const menu = $('menu'), over = $('over'), pause = $('pause');
  const overScore = $('overScore'), overBest = $('overBest');
  const overPerfect = $('overPerfect'), overCombo = $('overCombo'), overMsg = $('overMsg');
  const muteBtn = $('muteBtn'), pauseBtn = $('pauseBtn');
  const banner = $('banner'), bMain = banner.querySelector('.b-main'), bSub = banner.querySelector('.b-sub');
  const continueBtn = $('continueBtn'), continueCount = $('continueCount');

  let paused = false;

  // --- responsive scaling (letterbox, DPR) ---
  let scale = 1, offX = 0, offY = 0, dpr = 1;
  function resize() {
    dpr = Math.min(global.devicePixelRatio || 1, 2.5);
    const vw = global.innerWidth, vh = global.innerHeight;
    scale = Math.min(vw / W, vh / H);
    const cw = Math.round(W * scale), ch = Math.round(H * scale);
    canvas.style.width = cw + 'px';
    canvas.style.height = ch + 'px';
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
    offX = Math.round((vw - cw) / 2);
    offY = Math.round((vh - ch) / 2);
    canvas.style.left = offX + 'px';
    canvas.style.top = offY + 'px';
  }
  global.addEventListener('resize', resize);
  resize();

  // --- input ---
  function tap(e) {
    if (e && e.target && e.target.closest && e.target.closest('.btn, .iconbtn, a')) return;
    if (paused) return;
    if (e) e.preventDefault();
    audio.init();
    game.onTap();
  }
  canvas.addEventListener('pointerdown', tap);
  $('overlayTap').addEventListener('pointerdown', tap);
  global.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'Enter') { e.preventDefault(); tap(); }
    if (e.code === 'KeyM') toggleMute();
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  });

  // --- HUD sync ---
  function syncHud() {
    elScore.textContent = game.floor;
    elBest.textContent = game.best;
    elCredits.textContent = game.credits;
    elMeters.textContent = game.floor * 3;
    elCombo.textContent = game.combo > 1 ? '×' + game.combo : '';
    elZone.textContent = (game.dailyMode ? '🗓 ' : '') + game.bg.zoneName(game.floor);
    let hearts = '';
    for (let i = 0; i < 3; i++) hearts += i < game.lives ? '♥' : '♡';
    elLives.textContent = hearts;
  }

  game.onScore = syncHud;
  game.onState = (s) => {
    menu.classList.toggle('show', s === Game.STATE.MENU);
    over.classList.toggle('show', s === Game.STATE.OVER);
    document.body.classList.toggle('playing', s === Game.STATE.AIMING || s === Game.STATE.DROPPING);
    if (s === Game.STATE.OVER) {
      continueBtn.style.display = game.continues > 0 ? '' : 'none';
      continueCount.textContent = game.continues;
    }
    if (s !== Game.STATE.MENU && s !== Game.STATE.OVER) syncHud();
  };
  game.onOver = (g) => {
    overScore.textContent = g.floor;
    overBest.textContent = g.best;
    overPerfect.textContent = g.perfects;
    overCombo.textContent = g.bestCombo;
    const msgs = [
      'Your cargo tumbled into the void!',
      'The tower collapsed — the crew made it out (we think).',
      'Gravity 1 — You 0.',
      'So close to the stars... next time.',
    ];
    overMsg.textContent = msgs[(g.floor + g.perfects) % msgs.length];
    if (g.floor >= g.best && g.floor > 0) overMsg.textContent = '🏆 NEW BEST! ' + overMsg.textContent;
  };

  // --- banner (milestones / zones) ---
  let bannerTimer = 0;
  game.onBanner = (main, sub) => {
    bMain.textContent = main; bSub.textContent = sub || '';
    banner.classList.add('show');
    bannerTimer = 1.7;
  };
  function tickBanner(dt) {
    if (bannerTimer > 0) { bannerTimer -= dt; if (bannerTimer <= 0) banner.classList.remove('show'); }
  }

  // --- mute ---
  let muted = localStorage.getItem('gs_muted') === '1';
  function applyMute() {
    audio.setMuted(muted);
    muteBtn.textContent = muted ? '🔇' : '🔊';
    muteBtn.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  }
  function toggleMute() { muted = !muted; localStorage.setItem('gs_muted', muted ? '1' : '0'); applyMute(); }
  muteBtn.addEventListener('click', (e) => { e.stopPropagation(); audio.init(); toggleMute(); });
  applyMute();

  // --- pause ---
  function setPaused(p) {
    paused = p;
    pause.classList.toggle('show', p);
    last = performance.now();
  }
  function togglePause() {
    if (game.state !== Game.STATE.AIMING && game.state !== Game.STATE.DROPPING && !paused) return;
    setPaused(!paused);
  }
  pauseBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePause(); });
  $('resumeBtn').addEventListener('click', (e) => { e.stopPropagation(); setPaused(false); });
  $('restartBtn').addEventListener('click', (e) => { e.stopPropagation(); audio.ui(); setPaused(false); game.start(); syncHud(); });
  $('homeBtn').addEventListener('click', (e) => { e.stopPropagation(); audio.ui(); setPaused(false); game.reset(true); });
  $('overHome').addEventListener('click', (e) => { e.stopPropagation(); audio.ui(); game.reset(true); });

  // --- start / daily / continue ---
  document.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation(); audio.init(); audio.ui(); game.start(); syncHud();
  }));
  $('dailyBtn').addEventListener('click', (e) => { e.stopPropagation(); audio.init(); audio.ui(); game.startDaily(); syncHud(); });
  continueBtn.addEventListener('click', (e) => { e.stopPropagation(); audio.init(); audio.ui(); game.continueRun(); syncHud(); });

  // offscreen buffer for a cheap global bloom (bright neon/windows spill light)
  const bloom = document.createElement('canvas');
  const bctx = bloom.getContext('2d');

  // --- game loop ---
  let last = performance.now();
  function frame(now) {
    const dt = (now - last) / 1000;
    last = now;
    if (!paused) { game.update(dt || 0.016); tickBanner(dt || 0.016); }

    ctx.save();
    ctx.scale(scale * dpr, scale * dpr);
    game.draw(ctx);
    ctx.restore();

    // global bloom: downscale → blur → add back with 'lighter'
    const bw = Math.max(1, Math.round(canvas.width / 3)), bh = Math.max(1, Math.round(canvas.height / 3));
    if (bloom.width !== bw) { bloom.width = bw; bloom.height = bh; }
    bctx.clearRect(0, 0, bw, bh);
    bctx.filter = 'blur(3px)';
    bctx.drawImage(canvas, 0, 0, bw, bh);
    bctx.filter = 'none';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // reactive bloom: pulses brighter on perfect drops / flashes
    ctx.globalAlpha = 0.2 + Math.min(0.22, (game.flash || 0) * 0.4);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bloom, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // emit initial state (callbacks are now wired) and build the HUD
  game.onState(game.state);
  syncHud();

  // reset the frame clock on tab return (avoid a dt jump)
  document.addEventListener('visibilitychange', () => { last = performance.now(); });
})(window);
