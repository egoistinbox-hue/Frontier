/** One seeded race: world, racers, packs, contact resolution, abilities and the event feed. */
import * as T from "three";
import { clamp, hashSeed, lerp, Rng, smooth, TAU } from "./core";
import type { Cue } from "./audio";
import { DUST, Fx, RGB, STONE } from "./fx";
import { patch } from "./gfx";
import { Mind, Pack, PURSUIT, STATE_LABEL } from "./leviathan/brain";
import { Leviathan } from "./leviathan/entity";
import { Ability, ABILITY_LABEL, SPECIES, SpeciesId } from "./leviathan/species";
import { AIR, BURROW, K, SpineAtlas } from "./leviathan/spine";
import { Fleet, Kit, KIT_LABEL, Racer } from "./racers";
import { MOODS, Scenery } from "./scenery";
import { BIOMES, WATER, World } from "./world";

export const RACERS = 20;
export interface Plan {
  seed: string;
  difficulty: number;
  biomes: number[];
  mood: number;
  packs: { species: SpeciesId; count: number; abilities: Ability[] }[];
}
export interface FeedItem {
  id: number;
  time: number;
  kind: "wake" | "ambush" | "wreck" | "clash" | "tower" | "shield" | "lap" | "info";
  text: string;
}

export function makePlan(seed: string, difficulty: number): Plan {
  const rng = new Rng(hashSeed(seed + "/plan"));
  const biomes = rng.shuffle([0, 1, 2, 3, 4]).slice(0, 4);
  const mood = rng.chance(0.75) ? [0, 2, 1, 3, 4][biomes[0]] : rng.int(0, MOODS.length - 1);
  const d = clamp(Math.round(difficulty), 1, 5);
  const pool = rng.shuffle(Object.values(SPECIES).filter((s) => s.biomes.some((b) => biomes.includes(b))));
  const nPacks = Math.min(pool.length, [3, 3, 4, 4, 5][d - 1]);
  let budget = [6, 7, 9, 11, 13][d - 1];
  // At most two water packs, so most of the circuit always has land hunters.
  let water = 0;
  const packs: Plan["packs"] = [];
  for (const s of pool) {
    if (packs.length >= nPacks || budget <= 0) break;
    if (s.aquatic && water >= (d > 3 ? 2 : 1)) continue;
    if (s.aquatic) water++;
    const left = nPacks - packs.length - 1,
      count = clamp(rng.int(s.pack[0], s.pack[1]), 1, Math.max(1, budget - left));
    budget -= count;
    packs.push({ species: s.id, count, abilities: rng.shuffle([...s.abilities]).slice(0, d > 2 ? 2 : 1) });
  }
  return { seed, difficulty: d, biomes, mood, packs };
}

interface Shot {
  p: T.Vector3;
  v: T.Vector3;
  kind: "spit" | "quills";
  life: number;
  owner: Leviathan;
}

export class Sim {
  readonly world: World;
  readonly fx: Fx;
  readonly scenery: Scenery;
  readonly racers: Racer[] = [];
  readonly levis: Leviathan[] = [];
  readonly packs: Pack[] = [];
  readonly fleet: Fleet;
  readonly scene = new T.Scene();
  readonly atlas = new SpineAtlas();
  readonly frustum = new T.Frustum();
  readonly sphere = new T.Sphere();
  readonly tint = new T.Color();
  readonly eye = new T.Vector3();
  readonly difficulty: number;
  time = 0;
  countdown = 3.4;
  midS = 0;
  detail = 1;
  decoys: { id: number; x: number; z: number; until: number }[] = [];
  items: FeedItem[] = [];
  onFeed: (() => void) | null = null;
  onCue: ((kind: Cue, x: number, z: number, k?: number) => void) | null = null;
  stats = { wrecks: 0, wrecked: 0, ambushes: 0, strikes: 0, bites: 0, escapes: 0, portals: 0, diverted: 0, hides: 0, stuns: 0, pings: 0, bumps: 0, clashes: 0, overlap: 0 };
  private feedId = 0;
  private shots: Shot[] = [];
  private shotMesh: T.InstancedMesh;
  private clash = new Map<number, number>();
  private lagoon = { a: 0, b: 0, on: false };
  private decoyId = 0;
  private rng: Rng;

  constructor(
    readonly plan: Plan,
    renderer: T.WebGLRenderer,
    scaleTex: T.Texture,
  ) {
    const seed = hashSeed(plan.seed);
    this.rng = new Rng(seed ^ 0x77f1);
    this.difficulty = plan.difficulty;
    this.world = new World(seed, plan.biomes);
    this.fx = new Fx(this.world);
    this.scenery = new Scenery(this.world, MOODS[plan.mood], renderer, seed);
    this.scene.fog = this.scenery.fog;
    this.scene.environment = this.scenery.env!.texture;
    this.scene.environmentIntensity = 0.75;
    this.scene.add(this.scenery.group, this.fx.group);
    this.findLagoon();

    const L = this.world.main.length,
      kits: Kit[] = ["shield", "pulse", "cloak", "decoy", "hop", "sonar"];
    const deal = this.rng.shuffle(Array.from({ length: RACERS }, (_, i) => kits[i % kits.length]));
    for (let i = 0; i < RACERS; i++) {
      const r = new Racer(i, new Rng(seed + i * 977 + 5), deal[i]);
      this.racers.push(r);
      r.start(this, L - 14 - Math.floor(i / 3) * 11 - (i % 3) * 3, ((i % 3) - 1) * 7);
      r.progress = -(14 + Math.floor(i / 3) * 11 + (i % 3) * 3);
      r.lap = 0;
    }
    this.fleet = new Fleet(this.racers);
    this.scene.add(this.fleet.group);

    const prng = this.rng.fork("packs");
    let row = 0;
    const used: number[] = [];
    plan.packs.forEach((p, pi) => {
      const pack = new Pack(pi, p.species, RACERS, prng.fork("pack" + pi));
      this.packs.push(pack);
      const sp = SPECIES[p.species];
      // Each pack lies buried around its own stretch of road; the first one is close to the grid.
      const base = pi === 0 && !sp.aquatic ? 330 : ((pi + prng.range(0.2, 0.7)) / plan.packs.length) * L;
      for (let q = 0; q < p.count; q++) {
        const l = new Leviathan(this.levis.length, p.species, prng.range(0.9, 1.12), p.abilities, row++, this.atlas, scaleTex);
        l.mind = new Mind(l, pack, seed + this.levis.length * 131);
        let s = (base + q * 130) % L;
        if (sp.aquatic) s = this.lagoon.on ? this.clampLagoon(this.lagoon.a + ((q + 0.5) / p.count) * this.world.gap(this.lagoon.a, this.lagoon.b)) : s;
        for (let t = 0; t < 12 && used.some((u) => Math.abs(this.world.gap(u, s)) < 105); t++) s = (s + 37) % L;
        used.push(s);
        const side = prng.chance(0.5) ? 1 : -1,
          at = this.world.at(this.world.main, s, side * (this.world.main.half + 10));
        l.depth = l.R * 1.7 + 3.2;
        l.stealth = 1;
        // All lie the same way along the road, so neighbouring sleepers can never overlap.
        const yaw = this.world.yawAt(this.world.main, s) + Math.PI + prng.range(-0.08, 0.08);
        l.place(this, at.x, at.z, yaw, sp.burrow);
        l.mind.s = s;
        l.mind.wakeAt = (pi === 0 ? 7 : 11) + q * prng.range(5, 9) + pi * prng.range(3, 8);
        pack.add(l);
        this.levis.push(l);
        this.scene.add(l.group);
      }
    });

    const spike = new T.ConeGeometry(0.16, 2.4, 6).rotateX(Math.PI / 2);
    this.shotMesh = new T.InstancedMesh(spike, patch(new T.MeshStandardMaterial({ roughness: 0.25, metalness: 0 }), { key: "shot" }), 60);
    this.shotMesh.frustumCulled = false;
    this.shotMesh.count = 0;
    this.shotMesh.setColorAt(0, new T.Color(1, 1, 1));
    this.scene.add(this.shotMesh);
    this.feed("info", `${RACERS} racers, ${this.levis.length} Leviathans underground`);
  }

  // ------------------------------------------------------------- services
  feed(kind: FeedItem["kind"], text: string) {
    this.items.push({ id: this.feedId++, time: this.time, kind, text });
    if (this.items.length > 40) this.items.shift();
    this.onFeed?.();
  }
  placeName(x: number, z: number, route = 0) {
    return route ? this.world.routes[route].name : BIOMES[this.world.dominantBiome(x, z)].name;
  }
  stone(x: number, z: number): RGB {
    return STONE[this.world.dominantBiome(x, z)];
  }
  quake(x: number, z: number, k: number) {
    const d = Math.hypot(x - this.eye.x, z - this.eye.z);
    this.fx.shake = Math.min(1.5, this.fx.shake + k * smooth(170, 12, d));
  }
  private findLagoon() {
    const m = this.world.main,
      b = [0, 0, 0, 0, 0];
    let first = -1;
    const wet: boolean[] = [];
    for (let i = 0; i < m.n; i++) {
      this.world.biomeAt(m.x[i], m.z[i], b);
      wet.push(b[2] > 0.5);
    }
    for (let i = 0; i < m.n; i++)
      if (wet[i] && !wet[(i - 1 + m.n) % m.n]) {
        first = i;
        break;
      }
    if (first < 0) return;
    let n = 0;
    while (wet[(first + n) % m.n] && n < m.n) n++;
    this.lagoon = { a: first * m.step, b: ((first + n) % m.n) * m.step, on: true };
  }
  /** pad shrinks the zone at both ends so hunts stop short of the shore. */
  inLagoon(s: number, pad = 0) {
    if (!this.lagoon.on) return false;
    const w = this.world,
      span = (this.lagoon.b - this.lagoon.a + w.main.length) % w.main.length,
      d = (s - this.lagoon.a + w.main.length) % w.main.length;
    return d > pad && d < span - pad;
  }
  clampLagoon(s: number) {
    if (!this.lagoon.on) return s;
    const L = this.world.main.length,
      span = (this.lagoon.b - this.lagoon.a + L) % L;
    let d = (s - this.lagoon.a + L) % L;
    if (d > span) d = d - span < L - d ? span - 35 : 35;
    return (this.lagoon.a + clamp(d, 35, span - 35)) % L;
  }
  nearestLeviathan(x: number, z: number): Leviathan | null {
    let best = 1e9,
      pick: Leviathan | null = null;
    for (const l of this.levis) {
      if (l.mind.state === "dormant") continue;
      const d = Math.hypot(l.H.x - x, l.H.z - z);
      if (d < best) {
        best = d;
        pick = l;
      }
    }
    return pick;
  }
  onLap(r: Racer) {
    if (r.place === 1) this.feed("lap", `${r.name} leads lap ${r.lap + 1}`);
    // Every lap the leader completes stirs another sleeper.
    if (r.place === 1) this.levis.find((l) => l.mind.state === "dormant")?.mind.rouse(this);
  }
  onImpact(l: Leviathan, x: number, z: number) {
    for (const r of this.racers) {
      if (!r.alive || r.held) continue;
      const dx = r.x - x,
        dz = r.z - z,
        d = Math.hypot(dx, dz) || 1;
      if (d > l.R * 6) continue;
      const k = 1 - d / (l.R * 6);
      r.kick((dx / d) * 13 * k, 8 * k, (dz / d) * 13 * k);
      r.hit(this, 14 * k, `caught by ${l.sp.name} landing`, 1);
    }
  }
  decoy(r: Racer) {
    this.decoys.push({ id: this.decoyId++, x: r.x, z: r.z, until: this.time + 4 });
    this.fx.sparks(r.x, r.y, r.z, 14, 12, [0.95, 0.85, 0.5]);
    this.fx.ping(r.x, r.z, 60, 60, [0.42, 0.36, 0.16]);
  }

  // ------------------------------------------------------------- abilities
  shock(x: number, z: number, range: number, kind: "roar" | "quake" | "surge", l: Leviathan) {
    const b = this.world.dominantBiome(x, z),
      g = Math.max(WATER, this.world.height(x, z)),
      n = kind === "roar" ? 26 : 22;
    const dir = Math.atan2(l.headF.x, l.headF.z);
    for (let i = 0; i < n; i++) {
      const a = kind === "roar" ? dir + (i / n - 0.5) * 1.6 : (i / n) * TAU,
        s = Math.sin(a),
        c = Math.cos(a),
        q = kind === "roar" ? 5 : l.R * 2;
      if (kind === "surge") this.fx.sparks(x + s * q * (1 + Math.random() * 3), g + 1 + Math.random() * 3, z + c * q * (1 + Math.random() * 3), 2, 26, [0.55, 0.95, 1]);
      else this.fx.puff(x + s * q, g + 1, z + c * q, s * range * 1.15, 1.5 + Math.random() * 3, c * range * 1.15, 1.1 + Math.random() * 0.5, 1.4, 6.5, DUST[b], 0.38, 0.3, 1.6);
    }
    if (kind === "surge") this.fx.ping(x, z, range, 90, [0.3, 0.6, 0.62]);
    this.quake(x, z, kind === "quake" ? 0.9 : 0.4);
    for (const r of this.racers) {
      if (!r.alive || r.held) continue;
      const dx = r.x - x,
        dz = r.z - z,
        d = Math.hypot(dx, dz) || 1;
      if (d > range) continue;
      const k = 1 - 0.7 * (d / range);
      if (kind === "roar") {
        if ((dx * l.headF.x + dz * l.headF.z) / d < 0.5) continue;
        r.kick((dx / d) * 17 * k, 3.5 * k, (dz / d) * 17 * k);
        r.hit(this, 6 * k, `blown out by ${l.sp.name}`, 1);
      } else if (kind === "quake") {
        if (!r.grounded) continue;
        r.kick((dx / d) * 5 * k, 11 * k, (dz / d) * 5 * k);
        r.hit(this, 7 * k, `shaken loose by ${l.sp.name}`, 1);
      } else {
        r.energy = 0;
        r.boosting = 0;
        r.vx *= 0.62;
        r.vz *= 0.62;
        r.hit(this, 11 * k, `shorted by ${l.sp.name}`, 1);
      }
    }
  }
  lob(l: Leviathan, r: Racer, kind: "spit" | "quills", n: number) {
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(r.x - l.mouth.x, r.z - l.mouth.z),
        t = clamp(d / (kind === "spit" ? 46 : 68), 0.35, 1.8),
        a = r.ahead(t),
        j = kind === "spit" ? 1.5 : 5;
      const p = l.mouth.clone(),
        tx = a.x + (Math.random() - 0.5) * j,
        tz = a.z + (Math.random() - 0.5) * j,
        ty = this.world.surface(tx, tz) + 0.4;
      const v = new T.Vector3((tx - p.x) / t, (ty - p.y) / t + 0.5 * 16 * t, (tz - p.z) / t);
      this.shots.push({ p, v, kind, life: 3, owner: l });
    }
    if (this.shots.length > 60) this.shots.splice(0, this.shots.length - 60);
    l.gapeGoal = 1;
  }
  veil(l: Leviathan) {
    const s = l.spine;
    for (let k = 0; k < K; k += 5) {
      const b = this.world.dominantBiome(s.nx[k], s.nz[k]);
      this.fx.dust(s.nx[k], s.ny[k], s.nz[k], 3, l.R * 2, 5, b === 2 ? [0.5, 0.58, 0.58] : DUST[b], l.R * 5, 0.6);
    }
  }
  private shotsStep(dt: number) {
    const m = new T.Matrix4(),
      q = new T.Quaternion(),
      z = new T.Vector3(0, 0, 1),
      s = new T.Vector3(),
      c = new T.Color();
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const o = this.shots[i];
      o.life -= dt;
      o.v.y -= 16 * dt;
      o.p.addScaledVector(o.v, dt);
      const col = o.owner.sp.spit;
      if (o.kind === "spit") this.fx.puff(o.p.x, o.p.y, o.p.z, o.v.x * 0.2, o.v.y * 0.2, o.v.z * 0.2, 0.5, 0.8, 1.8, col, 0.5, 5, 1);
      let hit = o.life <= 0 || o.p.y < this.world.surface(o.p.x, o.p.z);
      const rad = o.kind === "spit" ? 5.5 : 2.3;
      for (const r of this.racers) if (r.alive && !r.held && Math.hypot(r.x - o.p.x, r.y - o.p.y, r.z - o.p.z) < 2.4) hit = true;
      if (!hit) continue;
      for (const r of this.racers) {
        if (!r.alive || r.held) continue;
        const d = Math.hypot(r.x - o.p.x, r.y - o.p.y, r.z - o.p.z);
        if (d < rad) {
          r.hit(this, o.kind === "spit" ? 24 : 12, o.kind === "spit" ? `burned by ${o.owner.sp.name} venom` : `pinned by ${o.owner.sp.name} quills`, 1);
          r.vx *= 0.75;
          r.vz *= 0.75;
        }
      }
      if (o.kind === "spit") {
        this.fx.dust(o.p.x, o.p.y, o.p.z, 9, 2, 9, col, 4.4, 0.6);
        this.fx.stamp(o.p.x, o.p.z, 4.5, 0.7, 1);
      } else this.fx.chunks(o.p.x, o.p.y, o.p.z, 3, 0.5, 9, col, 0.25);
      this.shots.splice(i, 1);
    }
    this.shotMesh.count = this.shots.length;
    this.shots.forEach((o, i) => {
      q.setFromUnitVectors(z, s.copy(o.v).normalize());
      this.shotMesh.setMatrixAt(i, m.compose(o.p, q, s.setScalar(o.kind === "spit" ? 2.6 : 1)));
      const k = o.owner.sp.spit;
      this.shotMesh.setColorAt(i, c.setRGB(k[0], k[1], k[2]));
    });
    this.shotMesh.instanceMatrix.needsUpdate = true;
    if (this.shotMesh.instanceColor) this.shotMesh.instanceColor.needsUpdate = true;
  }

  // ------------------------------------------------------------- creature contact
  /** Sphere-chain contact between Leviathans, weighted by mass, with a shove wave and a stagger. */
  private collide() {
    const n = this.levis.length;
    let deepest = 0;
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const a = this.levis[i],
          b = this.levis[j],
          A = a.spine,
          B = b.spine,
          m = a.R + b.R + 1;
        if (A.minX > B.maxX + m || A.maxX < B.minX - m || A.minZ > B.maxZ + m || A.maxZ < B.minZ - m || A.minY > B.maxY + m || A.maxY < B.minY - m) continue;
        const ma = a.R ** 2 * a.L,
          mb = b.R ** 2 * b.L,
          wa = mb / (ma + mb);
        let hard = 0,
          hx = 0,
          hy = 0,
          hz = 0,
          head = false;
        for (let p = 0; p < K; p++) {
          const x = A.nx[p],
            y = A.ny[p],
            z = A.nz[p],
            ra = A.r[p] * (p < 2 ? 1.2 : 1.04);
          if (x < B.minX - m || x > B.maxX + m || z < B.minZ - m || z > B.maxZ + m) continue;
          let bd = 1e9,
            bq = -1;
          for (let q = 0; q < K; q++) {
            const dx = x - B.nx[q],
              dy = y - B.ny[q],
              dz = z - B.nz[q],
              rr = ra + B.r[q] * (q < 2 ? 1.2 : 1.04),
              d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < rr * rr) {
              const d = Math.sqrt(d2) - rr;
              if (d < bd) {
                bd = d;
                bq = q;
              }
            }
          }
          if (bq < 0) continue;
          let nx = x - B.nx[bq],
            ny = y - B.ny[bq],
            nz = z - B.nz[bq];
          const l = Math.hypot(nx, ny, nz) || 1;
          nx /= l;
          ny /= l;
          nz /= l;
          const pen = -bd;
          deepest = Math.max(deepest, pen);
          const ta = [this.tan(A, p), this.tan(B, bq)];
          const rel = -((ta[0][0] * a.v - ta[1][0] * b.v) * nx + (ta[0][1] * a.v - ta[1][1] * b.v) * ny + (ta[0][2] * a.v - ta[1][2] * b.v) * nz);
          // The moving head yields most; a flank that is hit still gives and carries the wave.
          const ha = p < 5 ? 0.35 : 0,
            hb = bq < 5 ? 0.35 : 0,
            fa = clamp(wa + ha - hb, 0.15, 0.85),
            fb = 1 - fa;
          a.shove(p, nx, ny, nz, pen * fa * 0.62, Math.max(0, rel));
          b.shove(bq, -nx, -ny, -nz, pen * fb * 0.62, Math.max(0, rel));
          if (rel > hard) {
            hard = rel;
            hx = (x + B.nx[bq]) / 2;
            hy = (y + B.ny[bq]) / 2;
            hz = (z + B.nz[bq]) / 2;
            head = p < 6 || bq < 6;
          }
        }
        if (hard > 9 && head) {
          const key = i * 100 + j;
          if (this.time - (this.clash.get(key) ?? -9) > 1.4) {
            this.clash.set(key, this.time);
            const k = clamp(hard / 50, 0.25, 1);
            a.stun = Math.max(a.stun, 0.35 + k * 0.75);
            b.stun = Math.max(b.stun, 0.35 + k * 0.75);
            this.stats.clashes++;
            if (hy > this.world.height(hx, hz) - 1) {
              this.fx.dust(hx, hy, hz, 16 * k, 3, 14, this.fx.biomeDust(hx, hz), 7, 0.5);
              this.fx.sparks(hx, hy, hz, 16 * k, 22);
              this.quake(hx, hz, 0.6 * k);
              this.onCue?.("clash", hx, hz, 0.5 + k * 0.5);
              this.feed("clash", a.sp === b.sp ? `Two ${a.sp.name}s collide` : `${a.sp.name} and ${b.sp.name} collide`);
            }
          }
        }
      }
    this.stats.overlap = lerp(this.stats.overlap, deepest, 0.1);
  }
  private tan(s: { nx: Float32Array; ny: Float32Array; nz: Float32Array; seg: number }, k: number): [number, number, number] {
    const a = Math.max(0, k - 1),
      b = Math.min(K - 1, k + 1),
      d = (b - a) * s.seg;
    return [(s.nx[a] - s.nx[b]) / d, (s.ny[a] - s.ny[b]) / d, (s.nz[a] - s.nz[b]) / d];
  }

  // ------------------------------------------------------------- step
  step(dt: number, camera: T.PerspectiveCamera | null) {
    this.time += dt;
    if (this.countdown > 0) {
      this.countdown -= dt;
      if (this.countdown <= 0) this.feed("lap", "Race is live");
    }
    this.fx.beginFrame();
    // Field centre for light rubber-banding.
    let sx = 0,
      sz = 0,
      n = 0;
    const L = this.world.main.length;
    for (const r of this.racers) {
      if (!r.alive) continue;
      const a = (r.mainS / L) * TAU;
      sx += Math.cos(a);
      sz += Math.sin(a);
      n++;
    }
    if (n) this.midS = ((Math.atan2(sz, sx) / TAU + 1) % 1) * L;
    for (const r of this.racers) r.hunters = 0;
    this.decoys = this.decoys.filter((d) => d.until > this.time);
    for (const p of this.packs) p.update(this, dt);
    for (const l of this.levis) l.mind.step(this, dt);
    for (const l of this.levis) {
      l.move(this, dt);
      l.present(this, dt, camera);
    }
    this.collide();
    for (const r of this.racers) r.update(this, dt);
    this.shotsStep(dt);
    for (const l of this.levis) l.effects(this, dt);
    this.scenery.update(dt, this.fx, (x, _y, z, rad) => {
      for (const r of this.racers) if (r.alive && Math.hypot(r.x - x, r.z - z) < rad * 0.8) r.hit(this, 90, "buried by a falling tower", 1);
    });
    this.fx.update(dt, this.time);
    this.atlas.tex.needsUpdate = true;
    const order = [...this.racers].sort((a, b) => b.progress - a.progress);
    order.forEach((r, i) => (r.place = i + 1));
  }

  // ------------------------------------------------------------- readouts
  /** Plain-language account of what a Leviathan is doing right now. */
  private describe(l: Leviathan): string {
    const m = l.mind,
      prey = m.target >= 0 && m.chasing;
    if (m.state === "ambush" && l.v > 8) return "Moving into ambush";
    if (m.state === "climb" && !l.climb) return "Heading for high ground";
    if (l.medium === AIR && m.state !== "breach") return prey ? "Leaping at" : "In the air";
    if (l.medium === BURROW && m.state !== "dormant" && m.state !== "ambush" && m.state !== "waking") return prey ? "Tunnelling after" : "Tunnelling";
    if (prey && m.state === "herd") return "Herding";
    if (prey && m.state === "intercept") return "Cutting off";
    if (prey && m.state === "breach") return "Breaching near";
    return STATE_LABEL[m.state];
  }
  pursuitShare() {
    let a = 0,
      b = 0;
    for (const l of this.levis)
      for (const [k, v] of Object.entries(l.mind.time)) {
        if (k === "dormant") continue;
        b += v;
        if (PURSUIT.has(k as never)) a += v;
      }
    return b > 0 ? a / b : 0;
  }
  snapshot() {
    const w = this.world;
    return {
      time: this.time,
      countdown: this.countdown,
      racers: [...this.racers]
        .sort((a, b) => a.place - b.place)
        .map((r) => ({
          id: r.id,
          name: r.name,
          place: r.place,
          lap: r.lap + 1,
          hp: Math.max(0, Math.round(r.hp)),
          alive: r.alive,
          held: !!r.held,
          hunted: r.threat > 0.45,
          hidden: r.hidden,
          kit: KIT_LABEL[r.kit],
          route: r.route,
          speed: Math.round(r.speed * 3.6),
          paint: r.paint,
        })),
      levis: this.levis.map((l) => ({
        id: l.id,
        species: l.sp.id,
        name: l.sp.name,
        pack: l.mind.pack.id,
        state: l.mind.state,
        label: this.describe(l),
        role: l.mind.role,
        speed: Math.round(l.v * 3.6),
        target: l.mind.target >= 0 && l.mind.chasing ? this.racers[l.mind.target].name : null,
        length: Math.round(l.L),
        place: this.placeName(l.H.x, l.H.z),
        abilities: l.abilities.map((a) => ABILITY_LABEL[a]),
        hot: PURSUIT.has(l.mind.state),
        air: l.medium === AIR,
      })),
      packs: this.packs.map((p) => ({ id: p.id, species: p.species, name: SPECIES[p.species].name, n: p.members.length, plan: p.members.every((m) => m.mind.state === "dormant") ? "Asleep" : p.plan, conf: p.focus.conf })),
      share: this.pursuitShare(),
      stats: { ...this.stats },
      lead: this.racers.reduce((a, b) => (a.place < b.place ? a : b)).lap + 1,
      length: Math.round(w.main.length),
    };
  }

  dispose() {
    this.scenery.dispose();
    this.fx.dispose();
    this.fleet.dispose();
    this.levis.forEach((l) => l.dispose());
    this.atlas.tex.dispose();
    this.shotMesh.dispose();
  }
}
export type Snapshot = ReturnType<Sim["snapshot"]>;
