/* =========================================================================
 * GALACTIC STACK: CHAOS CARGO
 * audio.js — WebAudio ile prosedürel synth ses motoru
 * Harici ses dosyası yok; her efekt canlı sentezlenir.
 * ========================================================================= */
(function (global) {
  'use strict';

  const Audio = {
    ctx: null,
    master: null,
    muted: false,
    // Do-Re-Mi-Fa-Sol yükselen combo dizisi (majör pentatonik + oktav çıkışları)
    scale: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33, 36],
    baseFreq: 261.63, // C4
  };

  Audio.init = function () {
    if (this.ctx) return;
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    this.master.connect(this.ctx.destination);
  };

  Audio.resume = function () {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  };

  Audio.setMuted = function (m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.32;
  };

  Audio._noteFreq = function (semitones) {
    return this.baseFreq * Math.pow(2, semitones / 12);
  };

  // Genel amaçlı ton üretici (ADSR benzeri zarf)
  Audio._blip = function (opts) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = opts.type || 'sine';
    o.frequency.setValueAtTime(opts.freq, t);
    if (opts.glideTo) {
      o.frequency.exponentialRampToValueAtTime(opts.glideTo, t + (opts.dur || 0.2));
    }
    const peak = opts.gain != null ? opts.gain : 0.6;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + (opts.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + (opts.dur || 0.2));
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + (opts.dur || 0.2) + 0.02);
  };

  // "Perfect" — combo sayısına göre skalada yukarı tırmanan parlak nota
  Audio.perfect = function (comboIndex) {
    if (!this.ctx) return;
    const idx = Math.min(comboIndex, this.scale.length - 1);
    const semi = this.scale[idx];
    const f = this._noteFreq(semi);
    this._blip({ type: 'triangle', freq: f, dur: 0.28, gain: 0.5, attack: 0.004 });
    // üstte hafif "parıltı" oktavı
    this._blip({ type: 'sine', freq: f * 2, dur: 0.18, gain: 0.18, attack: 0.004 });
  };

  // Normal yerleşme "tık"
  Audio.place = function () {
    this._blip({ type: 'sine', freq: 180, glideTo: 120, dur: 0.12, gain: 0.4 });
  };

  // Plazma jilet kesimi — kısa gürültülü zzt
  Audio.slice = function () {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const dur = 0.16;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2600, t);
    bp.frequency.exponentialRampToValueAtTime(900, t + dur);
    bp.Q.value = 4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t);
  };

  // Combo bozulunca düşen ıskalama sesi
  Audio.miss = function () {
    this._blip({ type: 'sawtooth', freq: 220, glideTo: 70, dur: 0.35, gain: 0.35 });
  };

  // Patlama (kırılgan kargo / oyun sonu)
  Audio.boom = function () {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const dur = 0.5;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.5);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(60, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(lp).connect(g).connect(this.master);
    src.start(t);
    this._blip({ type: 'sine', freq: 90, glideTo: 40, dur: 0.4, gain: 0.5 });
  };

  // Kalkan / aura belirme sesi
  Audio.shield = function () {
    this._blip({ type: 'sine', freq: 400, glideTo: 900, dur: 0.4, gain: 0.25 });
    this._blip({ type: 'triangle', freq: 600, glideTo: 1200, dur: 0.4, gain: 0.15 });
  };

  // UI dokunuş
  Audio.ui = function () {
    this._blip({ type: 'triangle', freq: 520, dur: 0.08, gain: 0.3 });
  };

  global.GS = global.GS || {};
  global.GS.Audio = Audio;
})(window);
