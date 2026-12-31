import { clamp, damp, lerp, sat } from "../core/util";
import type { Difficulty } from "../world/data";
import type { Pack } from "./pack";
import type { Vehicle } from "./vehicle";

/**
 * Pacing layer. It sees everything but never hands coordinates to a creature:
 * it only turns dials (senses, attack tokens, supply) and asks an over-eager
 * hunter to back off when a level has been too tense for too long.
 */
export class Director {
  readonly diff: Difficulty;
  adaptive: boolean;
  /** 0.6 = mercy, 1 = as authored, 1.5 = relentless */
  pressure = 1;
  /** Estimated driver ability, 0..1 */
  skill = 0.5;
  tension = 0;
  relief = 0;
  constructor(diff: Difficulty, adaptive: boolean) {
    this.diff = diff;
    this.adaptive = adaptive;
  }
  update(dt: number, runners: Vehicle[], packs: Pack[]) {
    let s = 0,
      n = 0,
      lead = 0,
      last = 1e9;
    for (const v of runners) {
      const st = v.stats;
      // Fast decay: skill is about the last couple of minutes, not the whole run.
      const evade = st.evades / (st.evades + st.hits * 2.2 + 1.5);
      const raw = sat(0.15 + evade * 0.75 + clamp(v.progress / Math.max(60, v.clock), 0, 0.02) * 14 - st.wrecks * 0.07);
      v.skillEst = damp(v.skillEst, raw, 0.05, dt);
      s += v.skillEst;
      n++;
      lead = Math.max(lead, v.progress);
      last = Math.min(last, v.progress);
    }
    this.skill = n ? s / n : 0.5;
    const spread = Math.max(1, lead - last);
    for (const v of runners) {
      const rank = (v.progress - last) / spread;
      // Leaders and confident drivers draw attention, stragglers get room.
      v.focus = this.adaptive ? lerp(0.72, 1.3, rank) * lerp(0.8, 1.2, v.skillEst) : 1;
    }
    let down = 0;
    for (const v of runners) if (!v.alive) down++;
    const want = this.adaptive ? clamp(1 + (this.skill - 0.45) * 1.5 - (down / Math.max(1, n)) * 0.6, 0.6, 1.5) : 1;
    this.pressure = damp(this.pressure, want, 0.08, dt);
    this.tension = 0;
    for (const p of packs) {
      this.tension = Math.max(this.tension, p.menace);
      if (p.menace > 1 && this.adaptive) {
        // Release valve: someone still casting about slinks off. A creature with prey is never called away.
        const eager = p.members.filter((m) => m.relax <= 0 && !m.lock && (m.act === "search" || m.act === "investigate"));
        if (eager.length) {
          eager[0].relax = 14 / this.pressure;
          this.relief++;
        }
        p.menace = 0.45;
      }
    }
  }
  senses() {
    return clamp(0.82 + 0.2 * this.pressure, 0.9, 1.15);
  }
  /** Seconds before a collected pickup returns: struggling fields are resupplied faster. */
  supply() {
    return 30 * this.pressure;
  }
}
