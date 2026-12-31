/** Synthesised race audio. Silent until switched on; nothing is downloaded. */
import type * as T from "three";
import { clamp } from "./core";
import { BURROW } from "./leviathan/spine";
import type { Sim } from "./sim";

export type Cue = "burst" | "crash" | "tower" | "roar" | "ping" | "call" | "clash" | "bite";
const GAP: Record<Cue, number> = { burst: 0.12, crash: 0.09, tower: 0.4, roar: 0.35, ping: 0.12, call: 0.3, clash: 0.2, bite: 0.15 };

interface Voice {
  a: OscillatorNode;
  b: OscillatorNode;
  f: BiquadFilterNode;
  g: GainNode;
  p: StereoPannerNode;
}

export class Sound {
  on = false;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private echo!: DelayNode;
  private noise!: AudioBuffer;
  private rumble!: { g: GainNode; f: BiquadFilterNode; p: StereoPannerNode };
  private engines: Voice[] = [];
  private last = new Map<Cue, number>();
  private camera: T.PerspectiveCamera | null = null;

  /** Must be called from a user gesture the first time. */
  toggle(): boolean {
    this.on = !this.on;
    if (this.on && !this.ctx) this.build();
    if (this.ctx) {
      void this.ctx.resume();
      this.master.gain.setTargetAtTime(this.on ? 0.55 : 0, this.ctx.currentTime, 0.12);
    }
    return this.on;
  }

  private build() {
    const c = (this.ctx = new AudioContext());
    this.master = c.createGain();
    this.master.gain.value = 0;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    this.master.connect(comp).connect(c.destination);
    this.echo = c.createDelay(1);
    this.echo.delayTime.value = 0.31;
    const fb = c.createGain();
    fb.gain.value = 0.34;
    this.echo.connect(fb).connect(this.echo);
    fb.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = this.noise.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      brown = (brown + 0.03 * w) / 1.03;
      d[i] = brown * 2.6 + w * 0.22;
    }
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = c.createBiquadFilter(),
      g = c.createGain(),
      p = c.createStereoPanner();
    f.type = "lowpass";
    f.frequency.value = 90;
    g.gain.value = 0;
    src.connect(f).connect(g).connect(p).connect(this.master);
    src.start();
    this.rumble = { g, f, p };
    for (let i = 0; i < 4; i++) {
      const a = c.createOscillator(),
        b = c.createOscillator(),
        q = c.createBiquadFilter(),
        e = c.createGain(),
        n = c.createStereoPanner();
      a.type = "sawtooth";
      b.type = "triangle";
      a.frequency.value = b.frequency.value = 90;
      q.type = "lowpass";
      q.frequency.value = 600;
      q.Q.value = 2;
      e.gain.value = 0;
      a.connect(q);
      b.connect(q);
      q.connect(e).connect(n).connect(this.master);
      a.start();
      b.start();
      this.engines.push({ a, b, f: q, g: e, p: n });
    }
  }

  private place(x: number, z: number, near: number): { g: number; pan: number } {
    const c = this.camera;
    if (!c) return { g: 0, pan: 0 };
    const e = c.matrixWorld.elements,
      dx = x - c.position.x,
      dz = z - c.position.z,
      d = Math.hypot(dx, dz) || 1;
    return { g: 1 / (1 + (d / near) ** 2), pan: clamp((dx * e[0] + dz * e[2]) / d, -1, 1) * Math.min(1, d / 18) * 0.8 };
  }

  update(sim: Sim, camera: T.PerspectiveCamera, running: boolean) {
    this.camera = camera;
    const c = this.ctx;
    if (!c || !this.on) return;
    const t = c.currentTime;
    let best = 0,
      pan = 0,
      freq = 80;
    for (const l of sim.levis) {
      if (l.v < 1) continue;
      const q = this.place(l.H.x, l.H.z, 42),
        k = q.g * clamp(l.v / 45, 0.1, 1.2);
      if (k > best) {
        best = k;
        pan = q.pan;
        freq = l.medium === BURROW ? 62 : 85 + l.v * 2.1;
      }
    }
    this.rumble.g.gain.setTargetAtTime(running ? best * 1.5 : 0, t, 0.12);
    this.rumble.f.frequency.setTargetAtTime(freq, t, 0.2);
    this.rumble.p.pan.setTargetAtTime(pan, t, 0.12);
    const cars = sim.racers
      .filter((r) => r.alive && !r.held)
      .map((r) => ({ r, q: this.place(r.x, r.z, 15) }))
      .sort((a, b) => b.q.g - a.q.g);
    this.engines.forEach((v, i) => {
      const o = cars[i];
      if (!o || !running) {
        v.g.gain.setTargetAtTime(0, t, 0.08);
        return;
      }
      const s = o.r.speed,
        h = 54 + s * 1.75 + (o.r.boosting > 0 ? 34 : 0) + (o.r.id % 5) * 5;
      v.a.frequency.setTargetAtTime(h, t, 0.06);
      v.b.frequency.setTargetAtTime(h * 2.51, t, 0.06);
      v.f.frequency.setTargetAtTime(320 + s * 15 + (o.r.boosting > 0 ? 900 : 0), t, 0.08);
      v.g.gain.setTargetAtTime(o.q.g * 0.16 * (o.r.cloak > 0 ? 0.15 : 1), t, 0.07);
      v.p.pan.setTargetAtTime(o.q.pan, t, 0.07);
    });
  }

  cue(kind: Cue, x: number, z: number, k = 1) {
    const c = this.ctx;
    if (!c || !this.on) return;
    const t = c.currentTime;
    if (t - (this.last.get(kind) ?? -9) < GAP[kind]) return;
    const { g, pan } = this.place(x, z, kind === "tower" || kind === "roar" ? 75 : 48),
      vol = g * k;
    if (vol < 0.02) return;
    this.last.set(kind, t);
    const out = c.createStereoPanner();
    out.pan.value = pan;
    out.connect(this.master);
    const noise = (type: BiquadFilterType, f0: number, f1: number, len: number, amp: number, q = 0.8, at = 0) => {
      const s = c.createBufferSource(),
        f = c.createBiquadFilter(),
        e = c.createGain();
      s.buffer = this.noise;
      f.type = type;
      f.Q.value = q;
      f.frequency.setValueAtTime(f0, t + at);
      f.frequency.exponentialRampToValueAtTime(f1, t + at + len);
      e.gain.setValueAtTime(0.0001, t + at);
      e.gain.exponentialRampToValueAtTime(amp * vol + 0.0002, t + at + 0.02);
      e.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
      s.connect(f).connect(e).connect(out);
      s.start(t + at, Math.random() * 1.4, len + 0.05);
    };
    const tone = (type: OscillatorType, f0: number, f1: number, len: number, amp: number, wet = false, at = 0) => {
      const o = c.createOscillator(),
        e = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t + at);
      o.frequency.exponentialRampToValueAtTime(f1, t + at + len);
      e.gain.setValueAtTime(0.0001, t + at);
      e.gain.exponentialRampToValueAtTime(amp * vol + 0.0002, t + at + 0.015);
      e.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
      o.connect(e).connect(out);
      if (wet) e.connect(this.echo);
      o.start(t + at);
      o.stop(t + at + len + 0.05);
    };
    switch (kind) {
      case "burst":
        noise("lowpass", 1500, 110, 1.5, 1.5);
        tone("sine", 74, 27, 0.9, 0.9);
        break;
      case "crash":
        noise("bandpass", 2300, 420, 0.5, 1.1, 0.6);
        tone("triangle", 150, 48, 0.32, 0.5);
        break;
      case "tower":
        noise("lowpass", 950, 90, 3, 1.7);
        for (let i = 0; i < 5; i++) tone("sine", 78 - i * 6, 28, 0.55, 0.8, false, 0.35 + i * 0.27);
        break;
      case "clash":
        noise("bandpass", 520, 130, 0.7, 1.4, 0.7);
        tone("sine", 96, 34, 0.55, 1);
        break;
      case "bite":
        noise("highpass", 1700, 900, 0.16, 0.8);
        tone("square", 190, 60, 0.13, 0.28);
        break;
      case "ping":
        tone("sine", 1180, 1120, 1, 0.2, true);
        break;
      case "call":
        tone("sine", 330, 250, 0.7, 0.32, true);
        tone("sine", 495, 370, 0.5, 0.14, true, 0.09);
        break;
      case "roar": {
        // Two rough voices through a sweeping throat.
        const f = c.createBiquadFilter(),
          e = c.createGain(),
          m = c.createOscillator(),
          mg = c.createGain(),
          len = 1.7;
        f.type = "bandpass";
        f.Q.value = 1.6;
        f.frequency.setValueAtTime(260, t);
        f.frequency.linearRampToValueAtTime(820, t + 0.38);
        f.frequency.exponentialRampToValueAtTime(190, t + len);
        e.gain.setValueAtTime(0.0001, t);
        e.gain.exponentialRampToValueAtTime(1.5 * vol, t + 0.14);
        e.gain.exponentialRampToValueAtTime(0.0001, t + len);
        m.frequency.value = 27;
        mg.gain.value = 34;
        m.connect(mg);
        for (const n of [61, 92.5, 138]) {
          const o = c.createOscillator();
          o.type = "sawtooth";
          o.frequency.setValueAtTime(n * 1.35, t);
          o.frequency.exponentialRampToValueAtTime(n * 0.72, t + len);
          mg.connect(o.frequency);
          o.connect(f);
          o.start(t);
          o.stop(t + len + 0.1);
        }
        f.connect(e).connect(out);
        e.connect(this.echo);
        m.start(t);
        m.stop(t + len + 0.1);
        noise("bandpass", 420, 230, 1.4, 0.8, 1.2);
        break;
      }
    }
    setTimeout(() => out.disconnect(), 4200);
  }

  dispose() {
    void this.ctx?.close();
    this.ctx = null;
    this.on = false;
  }
}
