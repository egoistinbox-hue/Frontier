import { TAU, clamp, lerp, rand } from './math';

/** Everything is synthesised: a galloping-herd loop built from hundreds of hoof thuds, engine, impacts, voices and drums. */
export class Sound {
  private c: AudioContext | null = null;
  private out!: GainNode;
  private sfx!: GainNode;
  private music!: GainNode;
  private noise!: AudioBuffer;
  private herd!: { near: GainNode; low: GainNode; lp: BiquadFilterNode };
  private eng!: { a: OscillatorNode; b: OscillatorNode; s: OscillatorNode; lp: BiquadFilterNode; g: GainNode; n: GainNode; nf: BiquadFilterNode };
  private wind!: { g: GainNode; f: BiquadFilterNode };
  private pad!: { g: GainNode; f: BiquadFilterNode };
  private beat = 0;
  private nextBeat = 0;
  private gear = 1;
  private rpm = 0.2;
  private thuds = 0;
  intensity = 0;
  muted = false;

  /** Must be called from a user gesture. */
  start() {
    if (this.c) { void this.c.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const c = (this.c = new AC());
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.85; this.out.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = 0; this.sfx.connect(this.out);
    this.music = c.createGain(); this.music.gain.value = 0.55; this.music.connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    const loop = c.createBufferSource(); loop.buffer = this.gallop(); loop.loop = true;
    const near = c.createGain(), low = c.createGain(), lp = c.createBiquadFilter(), lp2 = c.createBiquadFilter();
    near.gain.value = low.gain.value = 0; lp.type = lp2.type = 'lowpass'; lp.frequency.value = 900; lp2.frequency.value = 85; lp2.Q.value = 1.1;
    loop.connect(lp); lp.connect(near); near.connect(this.sfx); loop.connect(lp2); lp2.connect(low); low.connect(this.sfx); loop.start();
    this.herd = { near, low, lp };

    const osc = (t: OscillatorType, f: number) => { const o = c.createOscillator(); o.type = t; o.frequency.value = f; o.start(); return o; };
    const a = osc('sawtooth', 50), b = osc('square', 50.7), s = osc('triangle', 25), elp = c.createBiquadFilter(), g = c.createGain(), mix = c.createGain(), shaper = c.createWaveShaper();
    const curve = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(x * 2.6); } shaper.curve = curve;
    elp.type = 'lowpass'; elp.frequency.value = 400; elp.Q.value = 2.2; g.gain.value = 0; mix.gain.value = 0.34;
    a.connect(mix); b.connect(mix); s.connect(mix); mix.connect(shaper); shaper.connect(elp); elp.connect(g); g.connect(this.sfx);
    const ns = this.loopNoise(), nf = c.createBiquadFilter(), n = c.createGain(); nf.type = 'bandpass'; nf.frequency.value = 700; nf.Q.value = 0.7; n.gain.value = 0; ns.connect(nf); nf.connect(n); n.connect(this.sfx);
    this.eng = { a, b, s, lp: elp, g, n, nf };
    const ws = this.loopNoise(), wf = c.createBiquadFilter(), wg = c.createGain(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = 0.5; wg.gain.value = 0.02; ws.connect(wf); wf.connect(wg); wg.connect(this.sfx);
    this.wind = { g: wg, f: wf };

    // sustained low strings under the drums
    const pf = c.createBiquadFilter(), pg = c.createGain(); pf.type = 'lowpass'; pf.frequency.value = 260; pf.Q.value = 0.8; pg.gain.value = 0.05;
    for (const f of [36.7, 36.95, 55, 55.2, 73.4, 87.3]) { const o = osc('sawtooth', f), q = c.createGain(); q.gain.value = f > 80 ? 0.1 : 0.17; o.connect(q); q.connect(pf); }
    pf.connect(pg); pg.connect(this.music); this.pad = { g: pg, f: pf };
    this.nextBeat = c.currentTime + 0.1;
  }
  private loopNoise() { const s = this.c!.createBufferSource(); s.buffer = this.noise; s.loop = true; s.start(0, Math.random()); return s; }
  /** 4 s of ~26 animals in a transverse gallop, each hoof a pitched thud plus grit. */
  private gallop() {
    const c = this.c!, sr = c.sampleRate, L = Math.floor(sr * 4), b = c.createBuffer(2, L, sr), ch = [b.getChannelData(0), b.getChannelData(1)];
    for (let k = 0; k < 26; k++) {
      const strides = Math.round(rand(8.6, 10.4)), pan = rand(0.15, 0.85), amp = rand(0.25, 1) ** 2, off = Math.random(), pitch = rand(46, 74);
      for (let s = 0; s < strides; s++) for (const o of [0, 0.125, 0.42, 0.56]) {
        const at = Math.floor((((s + off + o + rand(-0.012, 0.012)) / strides) % 1) * L), len = Math.floor(sr * rand(0.07, 0.13)), a = amp * rand(0.6, 1), f = pitch * rand(0.9, 1.12);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const t = i / sr, e = Math.exp(-t * 38), n = Math.random() * 2 - 1; lp += (n - lp) * 0.14;
          const v = a * (Math.sin(TAU * (f * t + 0.9 * (1 - Math.exp(-t * 60)))) * e * 0.5 + lp * Math.exp(-t * 55) * 0.6), j = (at + i) % L;
          ch[0][j] += v * (1 - pan); ch[1][j] += v * pan;
        }
      }
    }
    for (const d of ch) { let m = 0; for (let i = 0; i < L; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < L; i++) d[i] = Math.tanh((d[i] / m) * 1.7) * 0.9; }
    return b;
  }

  setMuted(m: boolean) { this.muted = m; if (this.c) this.out.gain.setTargetAtTime(m ? 0 : 0.85, this.c.currentTime, 0.05); }
  /** World sounds fade out in menus and pause. */
  world(on: number) { if (this.c) this.sfx.gain.setTargetAtTime(on, this.c.currentTime, 0.15); }
  setMusic(v: number) { if (this.c) this.music.gain.setTargetAtTime(v, this.c.currentTime, 0.3); }

  update(dt: number, s: { rumble: number; speed: number; throttle: number; boost: boolean; air: boolean; slow: number; engine: boolean }) {
    if (!this.c) return;
    const t = this.c.currentTime, k = 0.06, pitch = lerp(0.62, 1, s.slow);
    this.thuds = Math.max(0, this.thuds - dt * 16);
    this.herd.near.gain.setTargetAtTime(s.rumble ** 0.8 * 0.95, t, k); this.herd.low.gain.setTargetAtTime(s.rumble ** 0.7 * 2.1, t, k); this.herd.lp.frequency.setTargetAtTime((350 + s.rumble * 1900) * pitch, t, k);
    const v = Math.abs(s.speed), span = 9.2, want = clamp(Math.floor(v / span) + 1, 1, 5);
    if (want !== this.gear) { this.gear = want; if (s.throttle > 0.5) this.rpm *= 0.72; }
    const r = s.air ? 0.98 : clamp(0.2 + ((v - (this.gear - 1) * span) / span) * 0.62 + (this.gear > 1 ? 0.16 : 0) + s.throttle * 0.08, 0.16, 1);
    this.rpm += (r - this.rpm) * Math.min(1, dt * 7);
    const f = (32 + this.rpm * 88) * pitch * (s.boost ? 1.08 : 1);
    this.eng.a.frequency.setTargetAtTime(f, t, 0.03); this.eng.b.frequency.setTargetAtTime(f * 1.507, t, 0.03); this.eng.s.frequency.setTargetAtTime(f * 0.5, t, 0.03);
    this.eng.lp.frequency.setTargetAtTime((240 + this.rpm * 900 + s.throttle * 700 + (s.boost ? 900 : 0)) * pitch, t, 0.05);
    this.eng.g.gain.setTargetAtTime(s.engine ? 0.085 + s.throttle * 0.09 + (s.boost ? 0.04 : 0) : 0, t, 0.06);
    this.eng.n.gain.setTargetAtTime(s.engine ? (s.boost ? 0.16 : 0) + clamp(v / 45) * 0.045 * (s.air ? 0.2 : 1) : 0, t, 0.08); this.eng.nf.frequency.setTargetAtTime(s.boost ? 1500 : 420 + v * 14, t, 0.08);
    this.wind.g.gain.setTargetAtTime(0.012 + clamp(v / 45) ** 2 * 0.11, t, 0.2); this.wind.f.frequency.setTargetAtTime(380 + v * 22, t, 0.2);
    this.pad.g.gain.setTargetAtTime(0.05 + this.intensity * 0.09, t, 0.5); this.pad.f.frequency.setTargetAtTime(190 + this.intensity * 520, t, 0.5);
    this.drums();
  }
  /** Procedural war drums; density follows intensity. */
  private drums() {
    const c = this.c!, step = 60 / 138 / 4;
    if (this.nextBeat < c.currentTime - 0.5) this.nextBeat = c.currentTime + 0.05;
    while (this.nextBeat < c.currentTime + 0.12) {
      const b = this.beat % 32, I = this.intensity, t = this.nextBeat;
      const lowPat = [0, 6, 12, 16, 22, 26, 28], hi = [3, 7, 10, 14, 19, 23, 27, 30, 31];
      if (b === 0 || (I > 0.12 && lowPat.includes(b))) this.drum(t, 58, 0.5, 0.4 + 0.35 * I, 0.3);
      if (I > 0.35 && hi.includes(b)) this.drum(t, 128, 0.16, 0.16 * I, 0.12);
      if (I > 0.6 && b % 2 === 0) this.drum(t, 210, 0.07, 0.07 * I, 0.05);
      if (I > 0.2 && b % 8 === 4) this.hiss(t, 0.05, 5200, 0.035 * I, this.music);
      if (I > 0.28 && b % 4 === 0) { const n = [36.7, 36.7, 43.65, 36.7, 36.7, 49, 43.65, 41.2][(this.beat >> 2) % 8]; this.tone(t, n * 2, 0.2, 'sawtooth', 0.075 * I, 420, this.music); }
      this.beat++; this.nextBeat += step;
    }
  }
  private drum(t: number, f: number, len: number, g: number, grit: number) {
    const c = this.c!, o = c.createOscillator(), a = c.createGain();
    o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.045); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o.connect(a); a.connect(this.music); o.start(t); o.stop(t + len); this.hiss(t, 0.03, f * 9, g * grit, this.music);
  }
  private tone(t: number, f: number, len: number, type: OscillatorType, g: number, cut: number, to: AudioNode = this.sfx, f2 = f) {
    const c = this.c!, o = c.createOscillator(), a = c.createGain(), l = c.createBiquadFilter();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + len); l.type = 'lowpass'; l.frequency.value = cut;
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(l); l.connect(a); a.connect(to); o.start(t); o.stop(t + len + 0.02);
  }
  private hiss(t: number, len: number, f: number, g: number, to: AudioNode = this.sfx, q = 0.8, f2 = f, type: BiquadFilterType = 'bandpass', pan = 0) {
    const c = this.c!, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(), p = c.createStereoPanner();
    s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2 !== f) b.frequency.exponentialRampToValueAtTime(f2, t + len);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0006, t + len); p.pan.value = clamp(pan, -1, 1);
    s.connect(b); b.connect(a); a.connect(p); p.connect(to); s.start(t, Math.random() * 1.5, len + 0.05);
  }

  hoof(dist: number, pan: number, power: number) {
    if (!this.c || dist > 16 || this.thuds > 7) return;
    this.thuds++;
    const t = this.c.currentTime, g = (0.34 * power) / (1 + dist * 0.28);
    this.tone(t, rand(80, 100), 0.13, 'sine', g, 400, this.sfx, 42); this.hiss(t, 0.06, rand(500, 1100), g * 0.7, this.sfx, 0.7, 260, 'bandpass', pan);
  }
  impact(power: number, metal: boolean) {
    if (!this.c) return;
    const t = this.c.currentTime, p = clamp(power, 0.15, 1.4);
    this.tone(t, 120, 0.42, 'sine', 0.75 * p, 500, this.sfx, 34); this.hiss(t, 0.24, 900, 0.62 * p, this.sfx, 0.5, 130, 'lowpass');
    if (metal) { for (const f of [311, 487, 733, 1180, 1735]) this.tone(t + rand(0, 0.012), f * rand(0.94, 1.06), rand(0.12, 0.45), 'triangle', 0.085 * p, 5200); this.hiss(t, 0.35, 3400, 0.2 * p, this.sfx, 0.6, 1500); }
  }
  wood(power: number, dist: number) {
    if (!this.c || dist > 90) return;
    const t = this.c.currentTime, g = clamp(power, 0.2, 1.2) / (1 + dist * 0.045);
    for (let i = 0; i < 3 + power * 5; i++) this.hiss(t + rand(0, 0.05 + power * 0.35), rand(0.02, 0.09), rand(500, 2600), 0.3 * g, this.sfx, 1.6);
    this.tone(t, 160, 0.16, 'triangle', 0.3 * g, 900, this.sfx, 70);
  }
  rock(power: number, dist: number) { if (!this.c || dist > 160) return; const t = this.c.currentTime, g = clamp(power) / (1 + dist * 0.03); this.tone(t, 70, 0.8, 'sine', 0.8 * g, 200, this.sfx, 26); this.hiss(t, 0.7, 420, 0.7 * g, this.sfx, 0.4, 90, 'lowpass'); }
  snort(dist: number, pan: number, big: boolean) {
    if (!this.c) return;
    const t = this.c.currentTime, g = 0.5 / (1 + dist * 0.03);
    this.hiss(t, 0.16, 620, g, this.sfx, 1.4, 260, 'bandpass', pan); this.hiss(t + 0.21, 0.3, 700, g * 1.15, this.sfx, 1.2, 190, 'bandpass', pan);
    if (big) this.bellow(g * 1.6);
  }
  bellow(g = 0.6) {
    if (!this.c) return;
    const c = this.c, t = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), a = c.createGain(), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), m = c.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; for (const [x, k] of [[o, 1], [o2, 0.503]] as const) { x.frequency.setValueAtTime(74 * k, t); x.frequency.linearRampToValueAtTime(118 * k, t + 0.35); x.frequency.linearRampToValueAtTime(58 * k, t + 1.5); }
    f1.type = f2.type = 'bandpass'; f1.frequency.value = 320; f1.Q.value = 2.4; f2.frequency.value = 720; f2.Q.value = 3; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.12); a.gain.setValueAtTime(g, t + 0.7); a.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    o.connect(m); o2.connect(m); m.connect(f1); m.connect(f2); f1.connect(a); f2.connect(a); a.connect(this.sfx); o.start(t); o2.start(t); o.stop(t + 1.65); o2.stop(t + 1.65); this.hiss(t, 1.1, 300, g * 0.4, this.sfx, 0.8, 170);
  }
  horn() { if (!this.c) return; const t = this.c.currentTime; for (const f of [233, 293.7, 349.2]) this.tone(t, f, 0.75, 'sawtooth', 0.12, 1900); }
  bang() { if (!this.c) return; const t = this.c.currentTime; this.hiss(t, 0.09, 3500, 1, this.out, 0.3, 700, 'lowpass'); this.hiss(t + 0.04, 2.4, 900, 0.5, this.out, 0.3, 60, 'lowpass'); this.tone(t, 90, 1.6, 'sine', 0.9, 200, this.out, 24); }
  beep(hi: boolean) { if (this.c) this.tone(this.c.currentTime, hi ? 880 : 440, hi ? 0.5 : 0.16, 'square', 0.09, 2600, this.out); }
  chime(n: number) { if (this.c) { const t = this.c.currentTime, f = 392 * 2 ** ([0, 3, 5, 7, 10, 12, 15, 17][Math.min(7, n)] / 12); this.tone(t, f, 0.22, 'triangle', 0.12, 4200, this.out); this.tone(t + 0.055, f * 1.5, 0.26, 'triangle', 0.08, 4200, this.out); } }
  whoosh() { if (this.c) this.hiss(this.c.currentTime, 0.65, 300, 0.5, this.sfx, 0.9, 2400); }
  tick() { if (this.c) this.tone(this.c.currentTime, 620, 0.05, 'triangle', 0.09, 3000, this.out); }
  sting() { if (!this.c) return; const t = this.c.currentTime; this.drum(t, 46, 1.4, 1, 0.4); for (const f of [73.4, 110, 146.8, 174.6]) this.tone(t, f, 1.7, 'sawtooth', 0.09, 900, this.out); }
}
