/* =========================================================================
 * GALACTIC STACK: CHAOS CARGO
 * main.js — başlatma, responsive canvas, girdi, oyun döngüsü, UI köprüsü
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
  GS.game = game; // hata ayıklama / otomasyon kancası

  // --- DOM referansları ---
  const $ = (id) => document.getElementById(id);
  const elScore = $('score'), elBest = $('best'), elCombo = $('combo');
  const elLives = $('lives'), elZone = $('zone'), elCredits = $('credits');
  const menu = $('menu'), over = $('over');
  const overScore = $('overScore'), overBest = $('overBest');
  const overPerfect = $('overPerfect'), overCombo = $('overCombo');
  const overMsg = $('overMsg');
  const muteBtn = $('muteBtn');

  // --- responsive ölçekleme (letterbox, DPR) ---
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

  // --- girdi ---
  function tap(e) {
    if (e && e.target && e.target.closest && e.target.closest('.btn, .iconbtn, a')) return;
    if (e) e.preventDefault();
    audio.init();
    game.onTap();
  }
  canvas.addEventListener('pointerdown', tap);
  document.getElementById('overlayTap').addEventListener('pointerdown', tap);
  global.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowDown' || e.code === 'Enter') { e.preventDefault(); tap(); }
    if (e.code === 'KeyM') toggleMute();
  });

  // --- UI güncelleme ---
  function syncHud() {
    elScore.textContent = game.floor;
    elBest.textContent = game.best;
    elCredits.textContent = game.credits;
    elCombo.textContent = game.combo > 1 ? '×' + game.combo : '';
    elZone.textContent = game.bg.zoneName(game.floor);
    let hearts = '';
    for (let i = 0; i < 3; i++) hearts += i < game.lives ? '♥' : '♡';
    elLives.textContent = hearts;
  }

  game.onScore = syncHud;
  game.onState = (s) => {
    menu.classList.toggle('show', s === Game.STATE.MENU);
    over.classList.toggle('show', s === Game.STATE.OVER);
    document.body.classList.toggle('playing', s === Game.STATE.AIMING || s === Game.STATE.DROPPING);
    if (s !== Game.STATE.MENU && s !== Game.STATE.OVER) syncHud();
  };
  game.onOver = (g) => {
    overScore.textContent = g.floor;
    overBest.textContent = g.best;
    overPerfect.textContent = g.perfects;
    overCombo.textContent = g.bestCombo;
    const msgs = [
      'Kargo uzay boşluğuna savruldu!',
      'Kule çöktü — mürettebat kurtuldu (sanırız).',
      'Yerçekimi 1 - Sen 0.',
      'Daha yükseğe... bir dahaki sefere.',
    ];
    overMsg.textContent = msgs[(g.floor + g.perfects) % msgs.length];
    if (g.floor >= g.best && g.floor > 0) overMsg.textContent = '🏆 YENİ REKOR! ' + overMsg.textContent;
  };

  // --- ses aç/kapa ---
  let muted = localStorage.getItem('gs_muted') === '1';
  function applyMute() {
    audio.setMuted(muted);
    muteBtn.textContent = muted ? '🔇' : '🔊';
    muteBtn.setAttribute('aria-label', muted ? 'Sesi aç' : 'Sesi kapat');
  }
  function toggleMute() { muted = !muted; localStorage.setItem('gs_muted', muted ? '1' : '0'); applyMute(); }
  muteBtn.addEventListener('click', (e) => { e.stopPropagation(); audio.init(); toggleMute(); });
  applyMute();

  // menü/gameover butonları
  document.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation(); audio.init(); audio.ui(); game.start(); syncHud();
  }));

  // --- oyun döngüsü ---
  let last = performance.now();
  function frame(now) {
    const dt = (now - last) / 1000;
    last = now;
    game.update(dt || 0.016);

    ctx.save();
    ctx.scale(scale * dpr, scale * dpr);
    game.draw(ctx);
    ctx.restore();

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // başlangıç durumunu yayınla (callback'ler artık bağlı) ve HUD'u kur
  game.onState(game.state);
  syncHud();

  // görünürlük değişiminde last'ı sıfırla (sekme dönüşü sıçraması olmasın)
  document.addEventListener('visibilitychange', () => { last = performance.now(); });
})(window);
