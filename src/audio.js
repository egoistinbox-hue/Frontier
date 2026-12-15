// audio.js — Fully procedural WebAudio soundscape: wind, water, rain,
// frogs, crickets, splashes, chimes, thunder, the alligator's roar.
// No audio assets; everything is synthesized on the fly.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.rainGain = null;
    this.windGain = null;
    this.cricketTimer = 1;
    this._noiseBuf = null;
  }

  init() {
    if (this.ctx) return;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(this.ctx.destination);
    // Shared noise buffer (2s white noise).
    const len = this.ctx.sampleRate * 2;
    this._noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this._noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this._startAmbience();
  }

  _loopNoise(filterType, freq, gainVal) {
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = gainVal;
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    return gain;
  }

  _startAmbience() {
    // Wind + water bed.
    this.windGain = this._loopNoise('lowpass', 380, 0.05);
    // Rain layer.
    this.rainGain = this._loopNoise('highpass', 1400, 0);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.8;
  }

  update(dt, env) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(0.035 + env.windAmp * 0.05, t, 0.4);
    this.rainGain.gain.setTargetAtTime(env.rainI * 0.14, t, 0.3);
    // Crickets at night.
    if (env.nightFactor > 0.35) {
      this.cricketTimer -= dt;
      if (this.cricketTimer <= 0) {
        this.cricketTimer = 0.25 + Math.random() * 0.9;
        this._blip(4200 + Math.random() * 300, 0.045, 0.018 * env.nightFactor, Math.random() * 2 - 1);
      }
    }
  }

  _out(dist, pan) {
    const g = this.ctx.createGain();
    g.gain.value = Math.max(0, 1 - dist / 36) * 0.6;
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = clampPan(pan || 0);
      g.connect(p).connect(this.master);
    } else {
      g.connect(this.master);
    }
    return g;
  }

  _blip(freq, dur, vol, pan) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noiseBurst(dur, filterType, freqFrom, freqTo, vol, dist, pan) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    src.playbackRate.value = 0.7 + Math.random() * 0.6;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqFrom, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(freqTo, 20), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this._out(dist, pan));
    src.start(t, Math.random() * 1.5, dur + 0.05);
  }

  croak(dist, pan) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, t);
    osc.frequency.exponentialRampToValueAtTime(58, t + 0.16);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 320;
    filter.Q.value = 2.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(filter).connect(g).connect(this._out(dist, pan));
    osc.start(t);
    osc.stop(t + 0.25);
  }

  plop(dist, pan) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(g).connect(this._out(dist, pan));
    osc.start(t);
    osc.stop(t + 0.2);
  }

  splash(dist, strength = 1) {
    this._noiseBurst(0.28, 'bandpass', 900, 280, 0.5 * strength, dist, 0);
  }

  footstep(mode) {
    if (!this.ctx) return;
    if (mode === 'land') this._noiseBurst(0.09, 'lowpass', 500, 180, 0.22, 0, 0);
    else if (mode === 'wade') this._noiseBurst(0.16, 'bandpass', 700, 300, 0.3, 0, 0);
    else this._noiseBurst(0.3, 'bandpass', 500, 200, 0.25, 0, 0);
  }

  chime() {
    if (!this.ctx) return;
    const notes = [659.25, 987.77, 1318.5];
    notes.forEach((f, i) => {
      const t = this.ctx.currentTime + i * 0.07;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.28, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + 1);
    });
  }

  spore() {
    if (!this.ctx) return;
    this._blip(1568, 0.3, 0.12, 0);
    this._blip(2093, 0.4, 0.08, 0);
  }

  roar(dist) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(62, t);
    osc.frequency.linearRampToValueAtTime(48, t + 0.7);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.85, t + 0.08);
    g.gain.setValueAtTime(0.85, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    // Growl AM.
    const am = this.ctx.createOscillator();
    am.frequency.value = 22;
    const amGain = this.ctx.createGain();
    amGain.gain.value = 0.3;
    am.connect(amGain).connect(g.gain);
    osc.connect(filter).connect(g).connect(this._out(dist, 0));
    osc.start(t); am.start(t);
    osc.stop(t + 0.9); am.stop(t + 0.9);
  }

  thunder(delay) {
    if (!this.ctx) return;
    setTimeout(() => {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this._noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(160, t);
      filter.frequency.exponentialRampToValueAtTime(55, t + 2.2);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.7, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
      src.connect(filter).connect(g).connect(this.master);
      src.start(t, Math.random(), 2.8);
    }, delay * 1000);
  }

  uiClick() {
    this._blip(880, 0.06, 0.1, 0);
  }
}

function clampPan(v) {
  return Math.max(-1, Math.min(1, v));
}
