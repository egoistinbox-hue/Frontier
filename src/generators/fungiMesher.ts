/**
 * Procedural 3D Fungi, Lichen, Cyanobacteria & Bacterial Colony Mesher (`FungiMesher`).
 *
 * Synthesizes 21 anatomically distinct spore-bearing & prokaryote organisms:
 *
 *   MACROFUNGI (basidiomycete / ascomycete fruiting bodies)
 *     1. `fly_agaric_amanita`      — closed-lathe volva, skirted annulus, domed warted pileus & free lamellae
 *     2. `death_cap_amanita`       — satin olive pileus, sac-like volva, membranous ring & crowded gills
 *     3. `golden_chanterelle`      — revolved trumpet pileus with decurrent forking false-gill ridges
 *     4. `morel_esculenta`         — pitted honeycomb ascocarp lattice on a fluted stipe
 *     5. `turkey_tail_bracket`     — imbricated bracket shelves with concentric multi-hue zones
 *     6. `lions_mane_hericium`     — branching core with cascading tapered icicle spines
 *     7. `shaggy_ink_cap`          — shingled cream cylinder with deliquescing jet-black gill margin
 *     8. `giant_puffball`          — tessellated leathery gasterocarp with a torn apical pore
 *     9. `cordyceps_militaris`     — tangerine club stromata studded with perithecial ostioles
 *    10. `jack_olantern_biolum`    — clustered bioluminescent caps with glowing decurrent lamellae
 *    11. `stinkhorn_phallus`       — reticulate spongy stipe, pitted olive gleba head & volva sack
 *    12. `birds_nest_nidularia`    — flared splash cups cradling lentil peridioles
 *    13. `scarlet_elf_cup`         — crimson apothecial cups with cream excipulum
 *    14. `coral_fungus_clavaria`   — dichotomously branching apricot coral boughs
 *
 *   LICHEN (mycobiont × photobiont thalli)
 *    15. `reindeer_lichen_cladonia`  — hollow sponge-branching fruticose mat
 *    16. `beard_lichen_usnea`        — pendulous radial medulla strands with fibril lace
 *    17. `map_lichen_rhizocarpon`    — crustose mosaic areolae with black prothallus seams
 *    18. `sunburst_lichen_xanthoria` — foliose marigold rosette lobes with apothecial cups
 *
 *   CYANOBACTERIA & BACTERIA (prokaryote mats, colonies & stromatolites)
 *    19. `cyanobacteria_stromatolite` — laminated accreting domes with filament turfs
 *    20. `nostoc_jelly_globules`      — translucent olive jelly globules with coiled trichomes
 *    21. `bacterial_colony_swarm`     — spread agar colony swarm with iridescent sheen
 *
 * Every specimen sits on the host substrate, shares one unified `groundOrigin`
 * pivot per layer (rigid isometric SO(3) damp-air sway, `flutter = 0` at every
 * stipe cap junction), and reports anatomy counts for the Outliner telemetry.
 */

import {
  CurveLine,
  GOLDEN_ANGLE,
  RGB,
  TAU,
  UP,
  V3,
  add,
  addScaled,
  anyPerpendicular,
  clamp,
  clone,
  cross,
  curveFromPoints,
  growCurve,
  hexToLinearRgb,
  lengthSq,
  lerp as lerpV3,
  lerp1,
  mixRgb,
  normalize,
  rgb,
  projectOnPlane,
  rotateAxis,
  saturate,
  scale,
  smoothstep,
  sub,
  v3,
} from '../core/math';
import { PartMesh } from '../core/mesh';
import { fbm3 } from '../core/noise';
import { Random } from '../core/random';
import { HostSubstrate } from '../substrates/substrate';
import { FungiParams } from './fungiParams';

export interface FungiStats {
  /** Fruit bodies / thalli / colonies emitted. */
  fruitingBodies: number;
  /** Pilei, funnels, shelves, cups, lobes or domes. */
  caps: number;
  /** Gills, pores, ridges, spines, lattice pits or laminae. */
  gillsOrPores: number;
  /** Warts, perithecia, apothecia, peridioles, areolae or spore beads. */
  ornaments: number;
  /** Welded stipe→pileus junctions. */
  weldedJunctions: number;
  closedManifold: boolean;
}

export interface BuiltFungi {
  parts: PartMesh[];
  stats: FungiStats;
}

interface LathePoint {
  r: number;
  y: number;
}

/** A single fruiting body / thallus / colony placement on the host substrate. */
interface HostAnchor {
  pos: V3;
  normal: V3;
  upFacing: boolean;
  radius: number;
}

interface SpecimenSpot {
  pos: V3;
  normal: V3;
  rng: Random;
  scale: number;
  yaw: number;
}

export class FungiMesher {
  private readonly p: FungiParams;
  private anchorCache: HostAnchor[] | null = null;
  /** Lignicolous / saxicolous species also colonise vertical faces. */
  private sideAnchors = false;
  private readonly rng: Random;
  private readonly substrate: HostSubstrate;
  private readonly colonyPhase: number;
  private groundOrigin: V3 = v3(0, 0, 0);
  private stats: FungiStats = {
    fruitingBodies: 0,
    caps: 0,
    gillsOrPores: 0,
    ornaments: 0,
    weldedJunctions: 0,
    closedManifold: true,
  };

  constructor(params: FungiParams, seed: number, substrate: HostSubstrate) {
    this.p = params;
    this.rng = new Random((seed ^ 0x9d3f17b5) >>> 0);
    this.substrate = substrate;
    this.colonyPhase = this.rng.range(0.05, 0.14);
  }

  // ===========================================================================
  // PUBLIC ENTRY
  // ===========================================================================
  build(layerId: string): BuiltFungi {
    const p = this.p;
    const tier = clamp(Math.round(p.detailTier), 1, 4);

    const myceliumMesh = new PartMesh(
      `${layerId}:mycelium`,
      'Mycelium, Volva & Crust Anchor',
      'botanical',
      layerId,
      'roots',
      p.hueStipe,
    );
    const stipeMesh = new PartMesh(
      `${layerId}:stipes`,
      'Stipes, Stromata & Medullae',
      'botanical',
      layerId,
      'grass',
      p.hueStipe,
    );
    const capsMesh = new PartMesh(
      `${layerId}:caps`,
      'Pilei, Cups & Shelves',
      'botanical',
      layerId,
      'flower',
      p.hueCap,
    );
    const gillsMesh = new PartMesh(
      `${layerId}:gills`,
      'Hymenial Gills, Pores & Spines',
      'botanical',
      layerId,
      'sparkles',
      p.hueHymenium,
    );
    const ornamentMesh = new PartMesh(
      `${layerId}:ornaments`,
      'Warts, Apothecia & Spore Glow',
      'botanical',
      layerId,
      'sparkles',
      p.hueOrnament,
    );

    this.groundOrigin = clone(this.substrate.sampleSurface(0.5, 0.5).pos);

    switch (p.species) {
      case 'fly_agaric_amanita':
        this.buildAmanita(tier, { myceliumMesh, stipeMesh, capsMesh, gillsMesh, ornamentMesh }, {
          warty: true,
          sacVolva: false,
        });
        break;
      case 'death_cap_amanita':
        this.buildAmanita(tier, { myceliumMesh, stipeMesh, capsMesh, gillsMesh, ornamentMesh }, {
          warty: false,
          sacVolva: true,
        });
        break;
      case 'golden_chanterelle':
        this.buildChanterelle(tier, myceliumMesh, stipeMesh, capsMesh, gillsMesh);
        break;
      case 'morel_esculenta':
        this.buildMorel(tier, myceliumMesh, stipeMesh, capsMesh);
        break;
      case 'turkey_tail_bracket':
        this.buildTurkeyTail(tier, myceliumMesh, capsMesh, gillsMesh, ornamentMesh);
        break;
      case 'lions_mane_hericium':
        this.buildLionsMane(tier, myceliumMesh, capsMesh, gillsMesh);
        break;
      case 'shaggy_ink_cap':
        this.buildShaggyInkCap(tier, myceliumMesh, stipeMesh, capsMesh, gillsMesh, ornamentMesh);
        break;
      case 'giant_puffball':
        this.buildGiantPuffball(tier, myceliumMesh, capsMesh, ornamentMesh);
        break;
      case 'cordyceps_militaris':
        this.buildCordyceps(tier, myceliumMesh, stipeMesh, ornamentMesh);
        break;
      case 'jack_olantern_biolum':
        this.buildJackOLantern(tier, myceliumMesh, stipeMesh, capsMesh, gillsMesh);
        break;
      case 'stinkhorn_phallus':
        this.buildStinkhorn(tier, myceliumMesh, stipeMesh, capsMesh, ornamentMesh);
        break;
      case 'birds_nest_nidularia':
        this.buildBirdsNest(tier, myceliumMesh, capsMesh, ornamentMesh);
        break;
      case 'scarlet_elf_cup':
        this.buildElfCup(tier, myceliumMesh, stipeMesh, capsMesh);
        break;
      case 'coral_fungus_clavaria':
        this.buildCoralFungus(tier, myceliumMesh, stipeMesh, gillsMesh);
        break;
      case 'reindeer_lichen_cladonia':
        this.buildReindeerLichen(tier, myceliumMesh, stipeMesh, gillsMesh);
        break;
      case 'beard_lichen_usnea':
        this.buildBeardLichen(tier, myceliumMesh, stipeMesh, gillsMesh);
        break;
      case 'map_lichen_rhizocarpon':
        this.buildMapLichen(tier, myceliumMesh, capsMesh, ornamentMesh);
        break;
      case 'sunburst_lichen_xanthoria':
        this.buildSunburstLichen(tier, myceliumMesh, capsMesh, ornamentMesh);
        break;
      case 'cyanobacteria_stromatolite':
        this.buildStromatolite(tier, myceliumMesh, capsMesh, gillsMesh, ornamentMesh);
        break;
      case 'nostoc_jelly_globules':
        this.buildNostoc(tier, myceliumMesh, capsMesh, gillsMesh);
        break;
      case 'bacterial_colony_swarm':
        this.buildBacterialSwarm(tier, myceliumMesh, stipeMesh, capsMesh, ornamentMesh);
        break;
    }

    myceliumMesh.metaLabel = `${this.stats.fruitingBodies} bases`;
    stipeMesh.metaLabel = `${this.stats.weldedJunctions} stipe junctions`;
    capsMesh.metaLabel = `${this.stats.caps} ${this.stats.caps === 1 ? 'body' : 'bodies'}`;
    gillsMesh.metaLabel = `${this.stats.gillsOrPores.toLocaleString('en-US')} hymenial units`;
    ornamentMesh.metaLabel = `${this.stats.ornaments.toLocaleString('en-US')} ornaments`;

    return {
      parts: [myceliumMesh, stipeMesh, capsMesh, gillsMesh, ornamentMesh],
      stats: this.stats,
    };
  }

  // ===========================================================================
  // LOW-LEVEL EMITTERS
  // ===========================================================================

  /** Closed surface-of-revolution (pole → rings → pole) ⇒ genus-0 watertight shell. */
  private emitClosedLathe(
    mesh: PartMesh,
    origin: V3,
    profile: LathePoint[],
    segments: number,
    colorAt: (t: number, theta: number) => RGB,
    flexAt: (t: number) => number,
    roughness: number,
    translucency: number,
    radiusDetail?: (t: number, theta: number) => number,
    yDetail?: (t: number, theta: number) => number,
    phase = this.colonyPhase,
  ): void {
    const seg = Math.max(6, Math.round(segments));
    const n = profile.length;
    if (n < 2) return;
    const rings: number[][] = [];

    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const row: number[] = [];
      for (let j = 0; j < seg; j++) {
        const th = (j / seg) * TAU;
        const radScale = radiusDetail ? radiusDetail(t, th) : 1;
        const rad = Math.max(1e-4, profile[i].r * Math.max(0.05, radScale));
        const y = profile[i].y + (yDetail ? yDetail(t, th) : 0);
        row.push(
          mesh.addVertex({
            x: origin.x + Math.cos(th) * rad,
            y: origin.y + y,
            z: origin.z + Math.sin(th) * rad,
            tx: -Math.sin(th),
            ty: 0,
            tz: Math.cos(th),
            u: j / seg,
            v: t,
            color: colorAt(t, th),
            wind: [t, flexAt(t), phase, 0],
            pivot: this.groundOrigin,
            roughness,
            translucency,
            detailMetric: t,
            anatomyLevel: t > 0.62 ? 2 : t > 0.3 ? 1 : 0,
          }),
        );
      }
      rings.push(row);
    }

    const botCol = colorAt(0, 0);
    const bot = mesh.addVertex({
      x: origin.x,
      y: origin.y + profile[0].y,
      z: origin.z,
      tx: 0,
      ty: -1,
      tz: 0,
      u: 0.5,
      v: 0,
      color: botCol,
      wind: [0, flexAt(0), phase, 0],
      pivot: this.groundOrigin,
      roughness,
      translucency,
      detailMetric: 0,
      anatomyLevel: 0,
    });
    for (let j = 0; j < seg; j++) {
      mesh.addTri(bot, rings[0][(j + 1) % seg], rings[0][j]);
    }
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < seg; j++) {
        const j1 = (j + 1) % seg;
        mesh.addQuad(rings[i][j], rings[i][j1], rings[i + 1][j1], rings[i + 1][j]);
      }
    }
    const topCol = colorAt(1, 0);
    const top = mesh.addVertex({
      x: origin.x,
      y: origin.y + profile[n - 1].y,
      z: origin.z,
      tx: 0,
      ty: 1,
      tz: 0,
      u: 0.5,
      v: 1,
      color: topCol,
      wind: [1, flexAt(1), phase, 0],
      pivot: this.groundOrigin,
      roughness,
      translucency,
      detailMetric: 1,
      anatomyLevel: 3,
    });
    for (let j = 0; j < seg; j++) {
      const j1 = (j + 1) % seg;
      mesh.addTri(rings[n - 1][j], rings[n - 1][j1], top);
    }
  }

  /** Closed tube swept along a parallel-transported `CurveLine` (cap → rings → cap). */
  private emitTube(
    mesh: PartMesh,
    curve: CurveLine,
    radiusAt: (t: number) => number,
    sides: number,
    colorAt: (t: number) => RGB,
    flexBase: number,
    flexGain: number,
    roughness: number,
    translucency: number,
    radialFn?: (t: number, theta: number) => number,
    phase = this.colonyPhase,
  ): void {
    if (curve.count < 2) return;
    const seg = Math.max(3, Math.round(sides));
    const rings: number[][] = [];

    for (let i = 0; i < curve.count; i++) {
      const fr = curve.frameAtIndex(i);
      const t = fr.t;
      const baseR = Math.max(0.0004, radiusAt(t));
      const flex = flexBase + Math.pow(t, 1.4) * flexGain;
      const row: number[] = [];
      for (let j = 0; j < seg; j++) {
        const th = (j / seg) * TAU;
        const r = baseR * (radialFn ? Math.max(0.15, radialFn(t, th)) : 1);
        const pt = add(fr.pos, add(scale(fr.right, Math.cos(th) * r), scale(fr.up, Math.sin(th) * r)));
        row.push(
          mesh.addVertex({
            x: pt.x,
            y: pt.y,
            z: pt.z,
            tx: fr.dir.x,
            ty: fr.dir.y,
            tz: fr.dir.z,
            u: j / seg,
            v: t,
            color: colorAt(t),
            wind: [t, flex, phase, 0],
            pivot: this.groundOrigin,
            roughness,
            translucency,
            detailMetric: t,
            anatomyLevel: 2,
          }),
        );
      }
      rings.push(row);
    }

    const f0 = curve.frameAtIndex(0);
    const cap0 = mesh.addVertex({
      x: f0.pos.x,
      y: f0.pos.y,
      z: f0.pos.z,
      tx: f0.dir.x,
      ty: f0.dir.y,
      tz: f0.dir.z,
      u: 0.5,
      v: 0,
      color: colorAt(0),
      wind: [0, flexBase, phase, 0],
      pivot: this.groundOrigin,
      roughness,
      translucency,
      detailMetric: 0,
      anatomyLevel: 1,
    });
    for (let j = 0; j < seg; j++) {
      mesh.addTri(cap0, rings[0][(j + 1) % seg], rings[0][j]);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < seg; j++) {
        const j1 = (j + 1) % seg;
        mesh.addQuad(rings[i][j], rings[i][j1], rings[i + 1][j1], rings[i + 1][j]);
      }
    }
    const f1 = curve.atT(1);
    const cap1 = mesh.addVertex({
      x: f1.pos.x,
      y: f1.pos.y,
      z: f1.pos.z,
      tx: f1.dir.x,
      ty: f1.dir.y,
      tz: f1.dir.z,
      u: 0.5,
      v: 1,
      color: colorAt(1),
      wind: [1, flexBase + flexGain, phase, 0],
      pivot: this.groundOrigin,
      roughness,
      translucency,
      detailMetric: 1,
      anatomyLevel: 3,
    });
    const last = rings[rings.length - 1];
    for (let j = 0; j < seg; j++) {
      mesh.addTri(last[j], last[(j + 1) % seg], cap1);
    }
  }

  /** Closed ovoid / ellipsoid capsule (spores, warts, perithecia, peridioles, colonies). */
  private emitClosedOvoid(
    mesh: PartMesh,
    basePos: V3,
    axisDir: V3,
    len: number,
    maxRad: number,
    uSegs: number,
    vRings: number,
    colBase: RGB,
    colApex: RGB,
    roughness: number,
    translucency: number,
    windVec: [number, number, number, number],
    radialFn?: (t: number, theta: number) => number,
  ): void {
    const ax = normalize(axisDir);
    const right = anyPerpendicular(ax);
    const up = normalize(cross(ax, right));
    const seg = Math.max(3, Math.round(uSegs));
    const rows = Math.max(2, Math.round(vRings));

    const start = mesh.addVertex({
      x: basePos.x,
      y: basePos.y,
      z: basePos.z,
      tx: ax.x,
      ty: ax.y,
      tz: ax.z,
      u: 0.5,
      v: 0,
      color: colBase,
      wind: windVec,
      pivot: this.groundOrigin,
      roughness,
      translucency,
      detailMetric: 0.4,
      anatomyLevel: 2,
    });

    const rings: number[][] = [];
    for (let r = 1; r < rows; r++) {
      const t = r / rows;
      const profile = Math.sin(t * Math.PI) * (0.9 + 0.2 * t);
      const center = addScaled(basePos, ax, len * t);
      const col = mixRgb(colBase, colApex, smoothstep(0.15, 0.92, t));
      const row: number[] = [];
      for (let j = 0; j < seg; j++) {
        const th = (j / seg) * TAU;
        const rad = maxRad * profile * (radialFn ? Math.max(0.1, radialFn(t, th)) : 1);
        const pt = add(center, add(scale(right, Math.cos(th) * rad), scale(up, Math.sin(th) * rad)));
        row.push(
          mesh.addVertex({
            x: pt.x,
            y: pt.y,
            z: pt.z,
            tx: ax.x,
            ty: ax.y,
            tz: ax.z,
            u: j / seg,
            v: t,
            color: col,
            wind: windVec,
            pivot: this.groundOrigin,
            roughness,
            translucency,
            detailMetric: t,
            anatomyLevel: 2,
          }),
        );
      }
      rings.push(row);
    }

    const apexPt = addScaled(basePos, ax, len);
    const end = mesh.addVertex({
      x: apexPt.x,
      y: apexPt.y,
      z: apexPt.z,
      tx: ax.x,
      ty: ax.y,
      tz: ax.z,
      u: 0.5,
      v: 1,
      color: colApex,
      wind: windVec,
      pivot: this.groundOrigin,
      roughness,
      translucency,
      detailMetric: 0.9,
      anatomyLevel: 3,
    });

    for (let j = 0; j < seg; j++) {
      mesh.addTri(start, rings[0][(j + 1) % seg], rings[0][j]);
    }
    for (let r = 0; r < rings.length - 1; r++) {
      for (let j = 0; j < seg; j++) {
        const j1 = (j + 1) % seg;
        mesh.addQuad(rings[r][j], rings[r][j1], rings[r + 1][j1], rings[r + 1][j]);
      }
    }
    const lastRow = rings[rings.length - 1];
    for (let j = 0; j < seg; j++) {
      mesh.addTri(lastRow[j], lastRow[(j + 1) % seg], end);
    }
  }

  /** Open quad sheet from a positional grid (blades, shelves, cups rims, crusts, lamellae). */
  private emitGrid(
    mesh: PartMesh,
    pos: V3[][],
    cols: RGB[][],
    winds: [number, number, number, number][][],
    roughness: number,
    translucency: number,
    closeU = false,
    anatomyLevel = 2,
  ): void {
    const rows = pos.length;
    const colsN = pos[0]?.length ?? 0;
    if (rows < 2 || colsN < 2) return;
    const idx: number[][] = [];
    for (let r = 0; r < rows; r++) {
      const row: number[] = [];
      for (let c = 0; c < colsN; c++) {
        const p0 = pos[Math.max(0, r - 1)][c];
        const p1 = pos[Math.min(rows - 1, r + 1)][c];
        const q0 = pos[r][Math.max(0, c - 1)];
        const q1 = pos[r][Math.min(colsN - 1, c + 1)];
        let nrm = cross(sub(p1, p0), sub(q1, q0));
        nrm = lengthSq(nrm) > 1e-14 ? normalize(nrm) : UP;
        const tang = lengthSq(sub(q1, q0)) > 1e-14 ? normalize(sub(q1, q0)) : v3(1, 0, 0);
        const pt = pos[r][c];
        row.push(
          mesh.addVertex({
            x: pt.x,
            y: pt.y,
            z: pt.z,
            nx: nrm.x,
            ny: nrm.y,
            nz: nrm.z,
            tx: tang.x,
            ty: tang.y,
            tz: tang.z,
            u: c / (colsN - 1),
            v: r / (rows - 1),
            color: cols[r][c],
            wind: winds[r][c],
            pivot: this.groundOrigin,
            roughness,
            translucency,
            detailMetric: r / (rows - 1),
            anatomyLevel,
          }),
        );
      }
      idx.push(row);
    }
    const cMax = closeU ? colsN : colsN - 1;
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cMax; c++) {
        const c1 = (c + 1) % colsN;
        mesh.addQuad(idx[r][c], idx[r + 1][c], idx[r + 1][c1], idx[r][c1]);
      }
    }
  }

  /** Free lamellae: radial vertical gill blades hanging beneath a pileus. */
  private emitRadialGills(
    mesh: PartMesh,
    origin: V3,
    innerR: number,
    outerR: number,
    topY: (rFrac: number) => number,
    depth: number,
    count: number,
    colAttach: RGB,
    colEdge: RGB,
    flex: number,
    roughness: number,
    translucency: number,
    forkEvery = 3,
  ): void {
    const n = clamp(Math.round(count), 8, 190);
    const rSteps = 5;
    const phase = this.colonyPhase;
    for (let k = 0; k < n; k++) {
      const th = (k / n) * TAU;
      // Every `forkEvery`-th lamella is a short partial gill (lamellula) that stops midway.
      const partial = k % forkEvery === 1;
      const rEnd = partial ? lerp1(innerR, outerR, 0.62) : outerR;
      const pos: V3[][] = [];
      const cols: RGB[][] = [];
      const winds: [number, number, number, number][][] = [];
      for (let side = 0; side < 2; side++) {
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: [number, number, number, number][] = [];
        for (let i = 0; i <= rSteps; i++) {
          const rf = i / rSteps;
          const r = lerp1(innerR, rEnd, rf);
          const yTop = topY(rf);
          // Bastardised sinusoid so alternate gills sit slightly deeper, like true lamellae.
          const wobble = Math.sin(rf * 9 + k * 1.7) * depth * 0.05;
          // Deepest at mid-blade, vanishing at both ends so no blade pokes past the margin.
          const dropShape = Math.pow(Math.sin(Math.PI * clamp(rf * 0.94 + 0.03, 0, 1)), 0.55);
          const drop = depth * (0.25 + 0.95 * dropShape) + wobble;
          const y = side === 0 ? yTop : yTop - drop;
          const thick = side === 0 ? 0 : Math.sin(rf * Math.PI) * 0.0004;
          pRow.push(
            v3(
              origin.x + Math.cos(th) * (r + thick),
              origin.y + y,
              origin.z + Math.sin(th) * (r + thick),
            ),
          );
          cRow.push(mixRgb(colAttach, colEdge, side === 0 ? rf * 0.55 : 0.35 + rf * 0.6));
          wRow.push([rf, flex * (0.25 + 0.75 * rf), phase, 0]);
        }
        pos.push(pRow);
        cols.push(cRow);
        winds.push(wRow);
      }
      this.emitGrid(mesh, pos, cols, winds, roughness, translucency, false, 2);
      this.stats.gillsOrPores++;
    }
  }

  /** Squashed warts / veil remnants sitting on a domed pileus. */
  private emitCapWarts(
    mesh: PartMesh,
    origin: V3,
    capR: number,
    capH: number,
    count: number,
    colA: RGB,
    colB: RGB,
    flex: number,
    sizeScale: number,
  ): void {
    const n = clamp(Math.round(count), 0, 420);
    for (let i = 0; i < n; i++) {
      const rng = this.rng.fork(0x5aa1 + i * 131);
      const a = Math.acos(clamp(1 - ((i + 0.5) / n) * 0.92, -1, 1));
      const th = i * GOLDEN_ANGLE + rng.range(-0.06, 0.06);
      const sinA = Math.sin(a);
      const cosA = Math.cos(a);
      const r = capR * sinA;
      const y = capH * cosA;
      const pos = add(origin, v3(Math.cos(th) * r, y, Math.sin(th) * r));
      const nrm = normalize(v3(Math.cos(th) * cosA * 1.1, sinA * 0.85, Math.sin(th) * cosA * 1.1));
      const wLen = capR * sizeScale * rng.range(0.7, 1.25);
      this.emitClosedOvoid(
        mesh,
        addScaled(pos, nrm, -wLen * 0.35),
        nrm,
        wLen,
        wLen * rng.range(0.52, 0.78),
        6,
        4,
        colA,
        colB,
        0.72,
        0.18,
        [0.8, flex * 0.6, this.colonyPhase, 0],
        (t, g) => 1 + 0.16 * Math.sin(g * 3 + t * 2),
      );
      this.stats.ornaments++;
    }
  }

  // ===========================================================================
  // HOST SEATING HELPERS
  // ===========================================================================

  /** True for substrates whose (u, v) domain is a top-down heightfield. */
  private isHeightfieldHost(): boolean {
    const kind = this.substrate.params.kind;
    return (
      kind === 'none' ||
      kind === 'forest_carpet' ||
      kind === 'humus_mound' ||
      kind === 'rippled_seabed_sand' ||
      kind === 'swatch_pad' ||
      kind === 'coral_reef_ledge' ||
      kind === 'wet_basalt_crag'
    );
  }

  /**
   * Sampled host surface anchors. Boulder / log / bust parametrizations are
   * spherical or cylindrical, so a plain (x, z) → height map is meaningless
   * there; instead we pre-sample the real (u, v) domain and look up the closest
   * upward-facing point.
   */
  private hostAnchors(): HostAnchor[] {
    if (this.anchorCache) return this.anchorCache;
    const N = 44;
    const out: HostAnchor[] = [];
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const u = (i + 0.5) / N;
        const v = (j + 0.5) / N;
        const sample = this.substrate.sampleSurface(u, v);
        out.push({
          pos: sample.pos,
          normal: sample.normal,
          upFacing: sample.normal.y > 0.18,
          radius: Math.hypot(sample.pos.x, sample.pos.z),
        });
      }
    }
    this.anchorCache = out;
    return out;
  }

  /** Closest upward-facing host point to the requested (x, z) column. */
  private hostPointNear(x: number, z: number): { pos: V3; normal: V3 } {
    if (this.isHeightfieldHost()) {
      const S = Math.max(0.1, this.substrate.params.size);
      const u = clamp(0.5 + x / (2.3 * S), 0.02, 0.98);
      const v = clamp(0.5 + z / (2.3 * S), 0.02, 0.98);
      const s = this.substrate.sampleSurface(u, v);
      return { pos: s.pos, normal: s.normal };
    }
    let best: HostAnchor | null = null;
    let bestD = Infinity;
    for (const a of this.hostAnchors()) {
      if (!a.upFacing) continue;
      const d = (a.pos.x - x) * (a.pos.x - x) + (a.pos.z - z) * (a.pos.z - z) - a.pos.y * 0.02;
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    if (!best) {
      const S = Math.max(0.1, this.substrate.params.size);
      const s = this.substrate.sampleSurface(clamp(0.5 + x / (2.3 * S), 0.02, 0.98), 0.3);
      return { pos: s.pos, normal: s.normal };
    }
    return { pos: best.pos, normal: best.normal };
  }

  private groundOffsetAt(x: number, z: number): number {
    return this.hostPointNear(x, z).pos.y - this.groundOrigin.y;
  }

  /** Fairy-ring / thallus layout of `count` specimens inside `spread` radius. */
  private specimenSpots(count: number, spread: number): SpecimenSpot[] {
    const n = clamp(Math.round(count), 1, 80);
    // Never spill specimens past the host's usable footprint.
    const usable = 0.5 * Math.max(0.1, this.substrate.params.size);
    spread = Math.min(spread, usable);
    const out: SpecimenSpot[] = [];

    if (!this.isHeightfieldHost()) {
      // Pick well-spread upward-facing anchors so nothing floats off the host.
      const usableAnchors = this.hostAnchors().filter(
        (a) => a.upFacing || (this.sideAnchors && a.normal.y > -0.45),
      );
      const candidates = usableAnchors.filter((a) => a.radius < spread * 1.45);
      const pool = candidates.length >= n ? candidates : usableAnchors;
      const chosen: HostAnchor[] = [];
      const table = (i: number): number => (i * 2654435761) % pool.length;
      let cursor = 0;
      for (let i = 0; i < n && pool.length > 0; i++) {
        let pick: HostAnchor | null = null;
        for (let tries = 0; tries < 24 && !pick; tries++) {
          const cand = pool[table(cursor * 7 + tries * 13 + 1) % pool.length] ?? pool[0];
          const ok = chosen.every(
            (c) => Math.hypot(c.pos.x - cand.pos.x, c.pos.z - cand.pos.z) > usable * 0.28,
          );
          if (ok || tries === 23) pick = cand;
        }
        cursor++;
        if (!pick) break;
        chosen.push(pick);
        const rng = this.rng.fork(0x1f3a + i * 977);
        out.push({
          pos: pick.pos,
          normal: pick.normal,
          rng,
          scale: rng.range(0.82, 1.16),
          yaw: rng.range(0, TAU),
        });
      }
      return out;
    }

    for (let i = 0; i < n; i++) {
      const rng = this.rng.fork(0x1f3a + i * 977);
      let x = 0;
      let z = 0;
      if (n > 1) {
        const rr = spread * Math.sqrt((i + 0.5) / n) * rng.range(0.62, 1.12);
        const th = i * GOLDEN_ANGLE + rng.range(-0.22, 0.22);
        x = Math.cos(th) * rr;
        z = Math.sin(th) * rr;
      }
      const host = this.hostPointNear(x, z);
      out.push({
        pos: host.pos,
        normal: host.normal,
        rng,
        scale: rng.range(0.82, 1.16),
        yaw: rng.range(0, TAU),
      });
    }
    return out;
  }

  /** A slightly S-curved upright stipe curve anchored on the substrate. */
  private stipeCurve(
    base: V3,
    height: number,
    leanDeg: number,
    leanAz: number,
    steps: number,
    wobble: number,
    rng: Random,
  ): CurveLine {
    const lean = (leanDeg * Math.PI) / 180;
    const dir = normalize(
      add(v3(Math.cos(leanAz) * Math.sin(lean), Math.cos(lean), Math.sin(leanAz) * Math.sin(lean)), v3(0, 0.0001, 0)),
    );
    const right = normalize(projectOnPlane(v3(Math.cos(leanAz + 1.57), 0, Math.sin(leanAz + 1.57)), dir));
    const ph = rng.range(0, TAU);
    return growCurve(add(base, v3(0, -0.004, 0)), dir, right, height, steps, (t0, t1) => ({
      yaw: Math.sin((t0 + ph) * 5.1) * wobble * (t1 - t0),
      pitch: Math.cos((t0 + ph) * 4.3) * wobble * 0.7 * (t1 - t0),
    }));
  }

  // ===========================================================================
  // 1-2. AMANITA · FLY AGARIC & DEATH CAP
  // ===========================================================================
  private buildAmanita(
    tier: number,
    m: { myceliumMesh: PartMesh; stipeMesh: PartMesh; capsMesh: PartMesh; gillsMesh: PartMesh; ornamentMesh: PartMesh },
    opts: { warty: boolean; sacVolva: boolean },
  ): void {
    const p = this.p;
    const colCap = hexToLinearRgb(p.hueCap);
    const colCapDeep = mixRgb(colCap, hexToLinearRgb('#000000'), 0.34);
    const colGill = hexToLinearRgb(p.hueHymenium);
    const colStipe = hexToLinearRgb(p.hueStipe);
    const colOrn = hexToLinearRgb(p.hueOrnament);
    const colSpore = hexToLinearRgb(p.hueSpore);

    const H = Math.max(0.04, p.fruitingHeight);
    const capR = Math.max(0.012, p.capDiameter * 0.5);
    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.26 * p.swayCompliance;

    for (let si = 0; si < spots.length; si++) {
      const spot = spots[si];
      const rng = spot.rng;
      const sH = H * spot.scale;
      const sR = capR * spot.scale;
      const capH = sR * (0.66 * p.capCurvature + 0.2);
      const stipeLen = Math.max(0.02, sH - capH * 0.42);
      const stipeBaseR = Math.max(0.0035, sR * p.stipeGauge * 1.15);

      // --- (a) Volva: closed lathe sack hugging the stipe foot -----------------
      const volvaH = stipeLen * (opts.sacVolva ? 0.3 : 0.16);
      const volvaR = stipeBaseR * (opts.sacVolva ? 3.1 : 2.3);
      const volvaProfile: LathePoint[] = [
        { r: stipeBaseR * 0.9, y: -0.004 },
        { r: volvaR * 0.72, y: volvaH * 0.18 },
        { r: volvaR * 0.98, y: volvaH * 0.52 },
        { r: volvaR * 0.9, y: volvaH * 0.86 },
        { r: volvaR * 0.66, y: volvaH },
        { r: stipeBaseR * 1.02, y: volvaH * 0.96 },
      ];
      this.emitClosedLathe(
        m.myceliumMesh,
        spot.pos,
        volvaProfile,
        tier >= 3 ? 30 : 18,
        (t, th) => mixRgb(mixRgb(colStipe, colOrn, 0.35), colGill, 0.25 + 0.35 * t),
        () => flex * 0.08,
        0.82,
        0.22,
        (t, th) =>
          1 + (opts.sacVolva ? 0.16 : 0.08) * Math.sin(th * 5 + t * 2.5) +
          (opts.sacVolva ? 0.1 : 0.05) * Math.cos(th * 9 - 1.2) * t,
      );

      // Universal-veil remnants (guttation flecks) clinging to the volva lobes.
      const lobeCount = Math.round((opts.sacVolva ? 9 : 6) * p.ornamentAbundance);
      for (let k = 0; k < lobeCount; k++) {
        const th = (k / Math.max(1, lobeCount)) * TAU + rng.range(-0.2, 0.2);
        const rr = volvaR * rng.range(0.72, 0.98);
        const dir = normalize(v3(Math.cos(th) * 0.6, 1, Math.sin(th) * 0.6));
        this.emitClosedOvoid(
          m.ornamentMesh,
          add(spot.pos, v3(Math.cos(th) * rr, volvaH * rng.range(0.3, 0.8), Math.sin(th) * rr)),
          dir,
          volvaH * rng.range(0.28, 0.5),
          volvaH * rng.range(0.14, 0.24),
          5,
          3,
          colOrn,
          colGill,
          0.8,
          0.2,
          [0.1, flex * 0.1, this.colonyPhase, 0],
        );
        this.stats.ornaments++;
      }

      // --- (b) Mycelial cords radiating through the litter -------------------
      const cordCount = tier >= 3 ? 7 : 4;
      for (let k = 0; k < cordCount; k++) {
        const th = spot.yaw + (k / cordCount) * TAU + rng.range(-0.3, 0.3);
        const len = sR * rng.range(0.45, 0.95);
        const pts: V3[] = [];
        for (let i = 0; i <= 5; i++) {
          const f = i / 5;
          const ang = th + Math.sin(f * 3.1 + k) * 0.26;
          const rr = len * f;
          const x = spot.pos.x + Math.cos(ang) * rr;
          const z = spot.pos.z + Math.sin(ang) * rr;
          pts.push(v3(x, this.groundOffsetAt(x, z) + 0.0035 + Math.sin(f * 4) * 0.0009, z));
        }
        const cord = curveFromPoints(pts);
        this.emitTube(
          m.myceliumMesh,
          cord,
          (t) => lerp1(stipeBaseR * 0.3, stipeBaseR * 0.06, t),
          4,
          (t) => mixRgb(colStipe, colGill, 0.25 + 0.4 * t),
          0.0,
          0.0,
          0.9,
          0.3,
        );
      }

      // --- (c) Stipe: closed tube with a shaggy floccose surface -------------
      const stipeCurve = this.stipeCurve(
        spot.pos,
        stipeLen,
        5 + p.swayCompliance * 3,
        spot.yaw,
        tier >= 3 ? 16 : 10,
        0.05,
        rng,
      );
      this.emitTube(
        m.stipeMesh,
        stipeCurve,
        (t) => stipeBaseR * (1.28 * Math.exp(-t * 3.4) + lerp1(0.94, 0.72, t)) * (1 + 0.14 * Math.sin(t * 6.4)),
        tier >= 3 ? 18 : 12,
        (t) => mixRgb(mixRgb(colStipe, colGill, 0.18), colOrn, 0.12 + 0.22 * Math.sin(t * 9)),
        0.16 * flex,
        0.84 * flex,
        0.62,
        0.32,
        (t, th) => 1 + 0.05 * Math.sin(th * 7 + t * 12) + 0.03 * Math.cos(th * 3 - t * 5),
      );
      this.stats.fruitingBodies++;
      this.stats.weldedJunctions++;
      const capOrigin = stipeCurve.atT(1).pos;

      // --- (d) Annulus / skirt ring ------------------------------------------
      if (!opts.sacVolva) {
        const ringT = 0.72;
        const ringFrame = stipeCurve.atT(ringT);
        const ringIn = stipeBaseR * lerp1(0.94, 0.78, ringT) * 1.02;
        const ringOut = ringIn * rng.range(3.0, 3.6);
        const ringRows = tier >= 3 ? 4 : 3;
        const ringCols = tier >= 3 ? 24 : 16;
        const pos: V3[][] = [];
        const cols: RGB[][] = [];
        const winds: [number, number, number, number][][] = [];
        for (let r = 0; r < ringRows; r++) {
          const rf = r / (ringRows - 1);
          const pRow: V3[] = [];
          const cRow: RGB[] = [];
          const wRow: [number, number, number, number][] = [];
          for (let c = 0; c <= ringCols; c++) {
            const th = (c / ringCols) * TAU;
            const scallop = 1 + 0.2 * Math.sin(th * 11 + r * 0.9) + 0.08 * Math.cos(th * 4);
            const rr = lerp1(ringIn, ringOut * scallop, Math.pow(rf, 0.8));
            const drop = -Math.pow(rf, 1.6) * ringOut * 0.42;
            pRow.push(
              add(
                addScaled(ringFrame.pos, ringFrame.right, Math.cos(th) * rr),
                add(scale(ringFrame.up, Math.sin(th) * rr), v3(0, drop, 0)),
              ),
            );
            cRow.push(mixRgb(colGill, colOrn, 0.25 + 0.4 * rf));
            wRow.push([ringT + rf * 0.06, flex * (0.4 + 0.3 * rf), this.colonyPhase, 0]);
          }
          pos.push(pRow);
          cols.push(cRow);
          winds.push(wRow);
        }
        this.emitGrid(m.myceliumMesh, pos, cols, winds, 0.7, 0.34, true, 2);
      }

      // --- (e) Pileus: closed lathe (apex → dome → margin → inrolled underside) ---
      const profile: LathePoint[] = [];
      const domeSteps = tier >= 3 ? 13 : 8;
      for (let i = 0; i <= domeSteps; i++) {
        const s = i / domeSteps;
        const ang = (s * Math.PI) / 2;
        profile.push({
          r: sR * Math.pow(Math.sin(ang), 0.86),
          y: capH * Math.cos(ang) * (1 - 0.06 * s),
        });
      }
      const lipSteps = tier >= 3 ? 4 : 3;
      for (let i = 1; i <= lipSteps; i++) {
        const s = i / lipSteps;
        profile.push({
          r: sR * lerp1(0.985, 0.9, s),
          y: -capH * 0.075 * s,
        });
      }
      const underSteps = tier >= 3 ? 5 : 3;
      for (let i = 1; i <= underSteps; i++) {
        const s = i / underSteps;
        profile.push({
          r: lerp1(sR * 0.9, stipeBaseR * 0.86, Math.pow(s, 0.75)),
          y: -capH * 0.075 - capH * 0.26 * Math.sin(s * Math.PI * 0.5),
        });
      }
      this.emitClosedLathe(
        m.capsMesh,
        capOrigin,
        profile,
        tier >= 3 ? 52 : 30,
        (t, th) => {
          const radial = Math.cos(th) * 0.5 + 0.5;
          if (t < 0.72) {
            // Radial fibril streaks & a faint sun-bleached apex.
            const streak = 0.5 + 0.5 * Math.sin(th * 26 + t * 4);
            const fade = smoothstep(0.05, 0.75, t);
            return mixRgb(mixRgb(colCap, colCapDeep, streak * 0.28), colGill, (1 - fade) * 0.1 * radial);
          }
          return mixRgb(colGill, colCapDeep, 0.18 * radial);
        },
        (t) => 0.06 * flex + 0.94 * flex * t,
        0.5,
        0.24 + p.translucency * 0.3,
        (t, th) => 1 + 0.018 * Math.sin(th * 12 + t * 3) + 0.01 * Math.cos(th * 21) * smoothstep(0.6, 1, t),
      );
      this.stats.caps++;

      // --- (f) Free lamellae beneath the pileus ------------------------------
      const gillCount = Math.round(38 * p.gillDensity * clamp(sR / 0.09, 0.5, 2.2));
      const innerR = stipeBaseR * 0.92;
      const outerR = sR * 0.86;
      this.emitRadialGills(
        m.gillsMesh,
        capOrigin,
        innerR,
        outerR,
        (rf) => -capH * 0.085 - capH * 0.2 * Math.sin((1 - rf) * Math.PI * 0.5) - capH * 0.03 * rf,
        capH * (0.2 + 0.05 * p.capCurvature),
        gillCount,
        colGill,
        mixRgb(colGill, colSpore, 0.35),
        flex * 0.5,
        0.44,
        0.5,
      );

      // --- (g) Veil warts on the pileus -------------------------------------
      if (opts.warty) {
        const wartCount = Math.round(24 * p.ornamentAbundance * clamp(sR / 0.1, 0.6, 2.4));
        this.emitCapWarts(
          m.ornamentMesh,
          capOrigin,
          sR * 0.94,
          capH * 0.98,
          wartCount,
          colOrn,
          colGill,
          flex,
          0.115,
        );
      } else {
        // Death cap: sparse satin blotches rather than warts.
        const blotch = Math.round(7 * p.ornamentAbundance);
        this.emitCapWarts(m.ornamentMesh, capOrigin, sR * 0.9, capH * 0.95, blotch, colOrn, colOrn, flex, 0.05);
      }
    }
  }

  // ===========================================================================
  // 3. GOLDEN CHANTERELLE (Cantharellus cibarius)
  // ===========================================================================
  private buildChanterelle(
    tier: number,
    myceliumMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
    gillsMesh: PartMesh,
  ): void {
    const p = this.p;
    const colCap = hexToLinearRgb(p.hueCap);
    const colGill = hexToLinearRgb(p.hueHymenium);
    const colStipe = hexToLinearRgb(p.hueStipe);
    const colSpore = hexToLinearRgb(p.hueSpore);

    const H = Math.max(0.03, p.fruitingHeight);
    const capR = Math.max(0.012, p.capDiameter * 0.5);
    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.14 * p.swayCompliance;

    for (const spot of spots) {
      const rng = spot.rng;
      const sH = H * spot.scale;
      const sR = capR * spot.scale;
      const stipeR = Math.max(0.0028, sR * p.stipeGauge * 1.4);
      const funnelDepth = sH * (0.42 + 0.2 * p.capCurvature);

      // Mycelial pad at the foot.
      const padSteps = 10;
      for (let k = 0; k < 4; k++) {
        const th = spot.yaw + k * 1.6;
        const pts: V3[] = [];
        for (let i = 0; i <= 4; i++) {
          const f = i / 4;
          const x = spot.pos.x + Math.cos(th) * sR * 1.0 * f;
          const z = spot.pos.z + Math.sin(th) * sR * 1.0 * f;
          pts.push(v3(x, this.groundOffsetAt(x, z) + 0.001, z));
        }
        this.emitTube(
          myceliumMesh,
          curveFromPoints(pts),
          (t) => stipeR * lerp1(0.36, 0.08, t),
          4,
          () => mixRgb(colStipe, colSpore, 0.4),
          0,
          0,
          0.9,
          0.34,
        );
      }

      // Trumpet profile (stipe → flared funnel → rolled lip → hollow throat).
      const profile: LathePoint[] = [
        { r: stipeR * 0.62, y: 0 },
        { r: stipeR * 1.0, y: sH * 0.12 },
        { r: stipeR * 1.18, y: sH * 0.26 },
        { r: stipeR * 1.5, y: sH * 0.42 },
        { r: lerp1(stipeR * 1.5, sR * 0.55, 0.5), y: sH * 0.56 },
        { r: sR * 0.7, y: sH * 0.72 },
        { r: sR * 0.9, y: sH * 0.86 },
        { r: sR * 0.98, y: sH * 0.94 },
        { r: sR, y: sH * 0.985 },
        { r: sR * 0.93, y: sH * 0.995 },
        { r: sR * 0.72, y: sH * 0.9 },
        { r: sR * 0.46, y: sH * 0.78 },
        { r: sR * 0.24, y: sH * 0.66 },
        { r: sR * 0.08, y: funnelDepth },
      ];
      this.emitClosedLathe(
        capsMesh,
        spot.pos,
        profile,
        tier >= 3 ? 40 : 24,
        (t, th) => {
          const inThroat = t > 0.66;
          const streak = 0.5 + 0.5 * Math.sin(th * 18 + t * 3);
          if (inThroat) return mixRgb(colGill, mixRgb(colSpore, colCap, 0.4), 0.3 + 0.35 * streak);
          return mixRgb(mixRgb(colCap, colGill, t * 0.5), colStipe, smoothstep(0.5, 0.02, t) * 0.5);
        },
        (t) => flex * t,
        0.66,
        0.34 + p.translucency * 0.34,
        (t, th) =>
          1 +
          0.05 * Math.sin(th * 7 + 1.1) * smoothstep(0.45, 1, t) +
          0.022 * Math.sin(th * 17 - t * 4) +
          0.014 * Math.cos(th * 29) * smoothstep(0.7, 1, t),
        (t, th) => (t > 0.62 ? 0.0012 * Math.sin(th * 13 + t * 8) : 0),
      );
      this.stats.caps++;
      this.stats.fruitingBodies++;

      // Decurrent forking false-gill ridges running down the funnel exterior.
      const ridgeCount = clamp(Math.round(22 * p.gillDensity), 8, 60);
      for (let k = 0; k < ridgeCount; k++) {
        const th = (k / ridgeCount) * TAU + rng.range(-0.02, 0.02);
        const crest = Math.max(0.0016, sR * 0.045);
        const rows = tier >= 3 ? 6 : 4;
        const pos: V3[][] = [];
        const cols: RGB[][] = [];
        const winds: [number, number, number, number][][] = [];
        const span = 0.62 + 0.22 * Math.abs(Math.sin(k * 2.3));
        for (let r = 0; r < 2; r++) {
          const pRow: V3[] = [];
          const cRow: RGB[] = [];
          const wRow: [number, number, number, number][] = [];
          for (let i = 0; i <= rows; i++) {
            const f = i / rows;
            const t = lerp1(0.98, 0.34, f * span / 0.84);
            const idx = clamp(Math.round(t * (profile.length - 1)), 0, profile.length - 2);
            const tt = t;
            const rr = lerp1(profile[idx].r, profile[idx + 1].r, (tt * (profile.length - 1)) % 1) * 1.005;
            const yy = lerp1(profile[idx].y, profile[idx + 1].y, (tt * (profile.length - 1)) % 1);
            const offset = r === 0 ? 0 : crest * (0.6 + 0.4 * Math.sin(f * Math.PI));
            // Fork: ridges split near the margin into two wavy sub-ridges.
            const thh = th + (r === 0 ? 0 : Math.sin(f * 7 + k) * 0.03);
            pRow.push(
              v3(
                spot.pos.x + Math.cos(thh) * (rr + offset),
                spot.pos.y + yy + (r === 0 ? 0 : crest * 0.3),
                spot.pos.z + Math.sin(thh) * (rr + offset),
              ),
            );
            cRow.push(mixRgb(colGill, colSpore, r === 0 ? 0.2 + 0.3 * f : 0.4 + 0.4 * f));
            wRow.push([t, flex * t, this.colonyPhase, 0]);
          }
          pos.push(pRow);
          cols.push(cRow);
          winds.push(wRow);
        }
        this.emitGrid(gillsMesh, pos, cols, winds, 0.55, 0.2, false, 2);
        this.stats.gillsOrPores++;
      }

      // Short stipe part (visible below the funnel) — closed tube.
      const stub = growCurve(spot.pos, normalize(add(UP, v3(0.06 * Math.cos(spot.yaw), 0, 0.06 * Math.sin(spot.yaw)))), v3(1, 0, 0), sH * 0.34, 5, () => ({ pitch: 0 }));
      this.emitTube(
        stipeMesh,
        stub,
        (t) => stipeR * lerp1(1.5, 1.1, t) * (1 + 0.06 * Math.sin(t * 12)),
        tier >= 3 ? 14 : 10,
        (t) => mixRgb(colStipe, colCap, 0.2 + 0.4 * t),
        flex * 0.2,
        flex * 0.6,
        0.7,
        0.3,
      );
      this.stats.weldedJunctions++;
    }
  }

  // ===========================================================================
  // 4. HONEYCOMB MOREL (Morchella esculenta)
  // ===========================================================================
  private buildMorel(tier: number, myceliumMesh: PartMesh, stipeMesh: PartMesh, capsMesh: PartMesh): void {
    const p = this.p;
    const colCap = hexToLinearRgb(p.hueCap);
    const colPit = hexToLinearRgb(p.hueHymenium);
    const colRidge = hexToLinearRgb(p.hueOrnament);
    const colStipe = hexToLinearRgb(p.hueStipe);

    const H = Math.max(0.05, p.fruitingHeight);
    const capR = Math.max(0.012, p.capDiameter * 0.5);
    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.1 * p.swayCompliance;

    for (const spot of spots) {
      const rng = spot.rng;
      const sH = H * spot.scale;
      const sR = capR * spot.scale;
      const stipeR = Math.max(0.0035, sR * p.stipeGauge * 1.1);
      const stipeLen = sH * 0.46;
      const capLen = sH * 0.62;

      // Reticulate mycelial pad.
      for (let k = 0; k < 5; k++) {
        const th = spot.yaw + (k / 5) * TAU;
        const pts: V3[] = [];
        for (let i = 0; i <= 4; i++) {
          const f = i / 4;
          const x = spot.pos.x + Math.cos(th) * sR * 1.1 * f;
          const z = spot.pos.z + Math.sin(th) * sR * 1.1 * f;
          pts.push(v3(x, this.groundOffsetAt(x, z) + 0.001, z));
        }
        this.emitTube(
          myceliumMesh,
          curveFromPoints(pts),
          (t) => stipeR * lerp1(0.4, 0.1, t),
          4,
          () => mixRgb(colStipe, colRidge, 0.35),
          0,
          0,
          0.9,
          0.3,
        );
      }

      // Fluted hollow stipe.
      const stipeCurve = this.stipeCurve(spot.pos, stipeLen, 3, spot.yaw, tier >= 3 ? 12 : 8, 0.03, rng);
      this.emitTube(
        stipeMesh,
        stipeCurve,
        (t) => stipeR * (1.1 * Math.exp(-t * 2.6) + lerp1(0.9, 1.02, t)),
        tier >= 3 ? 22 : 14,
        (t) => mixRgb(colStipe, colRidge, 0.12 + 0.16 * Math.sin(t * 7)),
        0.1 * flex,
        0.7 * flex,
        0.78,
        0.24,
        (t, th) => 1 + 0.14 * Math.pow(Math.abs(Math.sin(th * 4 + t * 1.2)), 1.4) + 0.03 * Math.sin(th * 9),
      );
      this.stats.weldedJunctions++;
      this.stats.fruitingBodies++;
      const capOrigin = stipeCurve.atT(1).pos;

      // Honeycomb ascocarp: pitted cone lattice.
      const cellsU = Math.max(8, Math.round(6 * p.latticeOrder));
      const cellsV = Math.max(4, Math.round(3.4 * p.latticeOrder));
      const pitDepth = 0.3 + 0.24 * p.capCurvature;
      const profile: LathePoint[] = [];
      const steps = tier >= 3 ? 56 : 34;
      for (let i = 0; i <= steps; i++) {
        const s = i / steps;
        // Ellipsoid-cone ascocarp, widest around 45 % height.
        const width = Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.94 + 0.06)), 0.62);
        profile.push({
          r: sR * Math.max(0.06, width) * (1 - 0.24 * s * s),
          y: capLen * s,
        });
      }
      this.emitClosedLathe(
        capsMesh,
        capOrigin,
        profile,
        tier >= 3 ? 64 : 40,
        (t, th) => {
          const u = (th / TAU) * cellsU;
          const v = t * cellsV;
          const rowIdx = Math.floor(v);
          const uu = u + (rowIdx % 2) * 0.5;
          const cu = uu - Math.round(uu);
          const cv = (v - rowIdx) - 0.5;
          const d = Math.max(Math.abs(cu), Math.abs(cv) * 1.05);
          const pitShade = smoothstep(0.48, 0.12, d);
          // Honey-gold ridge network with deep umber pit floors.
          return mixRgb(mixRgb(colRidge, colCap, 0.55), mixRgb(colPit, colRidge, 0.25), pitShade * 0.9);
        },
        (t) => flex * t,
        0.72,
        0.2 + p.translucency * 0.26,
        (t, th) => {
          const u = (th / TAU) * cellsU;
          const v = t * cellsV;
          const rowIdx = Math.floor(v);
          const uu = u + (rowIdx % 2) * 0.5;
          const cu = uu - Math.round(uu);
          const cv = (v - rowIdx) - 0.5;
          const d = Math.max(Math.abs(cu), Math.abs(cv) * 1.05);
          const inPit = smoothstep(0.5, 0.12, d);
          return 1 - pitDepth * inPit * (0.55 + 0.45 * Math.sin(t * Math.PI));
        },
      );
      this.stats.caps++;
      this.stats.gillsOrPores += cellsU * cellsV;

      // A few raised honeycomb rim spurs along the apex for silhouette break-up.
      const spurCount = Math.round(10 * p.ornamentAbundance);
      for (let k = 0; k < spurCount; k++) {
        const th = rng.range(0, TAU);
        const t = rng.range(0.55, 0.95);
        const rr = sR * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.06)) * (1 - 0.24 * t * t) * 0.98;
        this.emitClosedOvoid(
          myceliumMesh,
          add(capOrigin, v3(Math.cos(th) * rr, capLen * t, Math.sin(th) * rr)),
          normalize(v3(Math.cos(th), 0.5, Math.sin(th))),
          sR * 0.1,
          sR * 0.05,
          5,
          3,
          colRidge,
          colCap,
          0.8,
          0.24,
          [t, flex, this.colonyPhase, 0],
        );
      }
    }
  }

  // ===========================================================================
  // 5. ZONATE TURKEY TAIL BRACKET (Trametes versicolor)
  // ===========================================================================
  /** One imbricated bracket shelf: domed top surface, thin underside and a welded rim. */
  private emitBracketShelf(
    mesh: PartMesh,
    attach: V3,
    yaw: number,
    R: number,
    arc: number,
    dome: number,
    thickness: number,
    ruffle: number,
    droop: number,
    colTop: (v: number, u: number) => RGB,
    colBottom: (v: number) => RGB,
    colRim: (u: number) => RGB,
    flex: number,
    tier: number,
  ): void {
    const rows = tier >= 3 ? 6 : 4;
    const cols = tier >= 3 ? 34 : 22;
    const e1 = v3(Math.cos(yaw), 0, Math.sin(yaw));
    const e2 = v3(-Math.sin(yaw), 0, Math.cos(yaw));
    const rInner = R * 0.13;

    const evalPt = (v: number, u: number, side: 0 | 1): V3 => {
      const ang = u * arc;
      const dir = add(scale(e1, Math.cos(ang)), scale(e2, Math.sin(ang)));
      const rr = lerp1(rInner, R * (1 + 0.1 * Math.sin(u * 7.3)), Math.pow(v, 0.78));
      const lift =
        (side === 0 ? 1 : -1) * (thickness * (0.5 + 0.5 * Math.sin(Math.PI * v))) +
        dome * Math.sin(Math.PI * Math.min(1, v * 0.94)) * (side === 0 ? 1 : 0.55) -
        droop * R * Math.pow(v, 1.55);
      const wave = ruffle * R * 0.16 * Math.pow(v, 2.6) * Math.sin(u * 9.5 + 1.2);
      return add(attach, add(scale(dir, rr), v3(0, lift + wave, 0)));
    };

    const topPos: V3[][] = [];
    const topCol: RGB[][] = [];
    const topWind: [number, number, number, number][][] = [];
    for (let r = 0; r < rows; r++) {
      const v = r / (rows - 1);
      const pRow: V3[] = [];
      const cRow: RGB[] = [];
      const wRow: [number, number, number, number][] = [];
      for (let c = 0; c <= cols; c++) {
        const u = (c / cols) * 2 - 1;
        pRow.push(evalPt(v, u, 0));
        cRow.push(colTop(v, u));
        wRow.push([v, flex * (0.2 + 0.8 * v), this.colonyPhase, 0]);
      }
      topPos.push(pRow);
      topCol.push(cRow);
      topWind.push(wRow);
    }
    this.emitGrid(mesh, topPos, topCol, topWind, 0.68, 0.16, false, 2);

    const botPos: V3[][] = [];
    const botCol: RGB[][] = [];
    const botWind: [number, number, number, number][][] = [];
    for (let r = 0; r < rows; r++) {
      const v = 1 - r / (rows - 1) * 0.999;
      const pRow: V3[] = [];
      const cRow: RGB[] = [];
      const wRow: [number, number, number, number][] = [];
      for (let c = 0; c <= cols; c++) {
        const u = (c / cols) * 2 - 1;
        pRow.push(evalPt(v, u, 1));
        cRow.push(colBottom(v));
        wRow.push([v, flex * (0.2 + 0.8 * v), this.colonyPhase, 0]);
      }
      botPos.push(pRow);
      botCol.push(cRow);
      botWind.push(wRow);
    }
    this.emitGrid(mesh, botPos, botCol, botWind, 0.86, 0.12, false, 2);

    // Welded outer rim closing the two shells.
    const rimPos: V3[][] = [];
    const rimCol: RGB[][] = [];
    const rimWind: [number, number, number, number][][] = [];
    for (let r = 0; r < 2; r++) {
      const pRow: V3[] = [];
      const cRow: RGB[] = [];
      const wRow: [number, number, number, number][] = [];
      for (let c = 0; c <= cols; c++) {
        const u = (c / cols) * 2 - 1;
        pRow.push(evalPt(1, u, r === 0 ? 0 : 1));
        cRow.push(colRim(u));
        wRow.push([1, flex, this.colonyPhase, 0]);
      }
      rimPos.push(pRow);
      rimCol.push(cRow);
      rimWind.push(wRow);
    }
    this.emitGrid(mesh, rimPos, rimCol, rimWind, 0.6, 0.14, false, 3);
  }

  private buildTurkeyTail(
    tier: number,
    myceliumMesh: PartMesh,
    capsMesh: PartMesh,
    gillsMesh: PartMesh,
    ornamentMesh: PartMesh,
  ): void {
    const p = this.p;
    this.sideAnchors = true;
    const colCap = hexToLinearRgb(p.hueCap);
    const colZone = hexToLinearRgb(p.hueOrnament);
    const colPore = hexToLinearRgb(p.hueHymenium);
    const colDark = hexToLinearRgb(p.hueStipe);
    const colSpore = hexToLinearRgb(p.hueSpore);

    const H = Math.max(0.05, p.fruitingHeight);
    const capR = Math.max(0.02, p.capDiameter * 0.5);
    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.02 * p.swayCompliance;

    for (const spot of spots) {
      const rng = spot.rng;
      const sH = H * spot.scale;
      const sR = capR * spot.scale;

      // Low velvety cushion fusing the rosette to the host wood.
      this.emitClosedOvoid(
        myceliumMesh,
        addScaled(spot.pos, UP, -sR * 0.05),
        UP,
        sR * 0.16,
        sR * 0.4,
        12,
        4,
        mixRgb(colDark, colCap, 0.35),
        colCap,
        0.9,
        0.14,
        [0, flex, this.colonyPhase, 0],
      );

      // Imbricated shelf rosette: successive fans climb a shared outward axis.
      const shelves = 3 + rng.int(3);
      // Fans grow out of the bark face: yaw follows the host normal.
      const outward = Math.hypot(spot.normal.x, spot.normal.z) > 1e-3
        ? Math.atan2(spot.normal.z, spot.normal.x)
        : spot.yaw;
      const baseYaw = outward;
      for (let sh = 0; sh < shelves; sh++) {
        const t = shelves === 1 ? 0 : sh / (shelves - 1);
        // Lower shelves are the widest — classic Trametes imbrication.
        const shelfR = sR * (1.18 - 0.5 * t) * rng.range(0.92, 1.08);
        const yaw = baseYaw + 0.34 * t + rng.range(-0.18, 0.18);
        const rise = sH * (0.05 + 0.36 * t);
        const attach = add(
          spot.pos,
          add(v3(0, rise, 0), v3(Math.cos(outward) * sR * 0.12, 0, Math.sin(outward) * sR * 0.12)),
        );
        const arc = 1.05 + 0.26 * p.capCurvature;
        const dome = shelfR * (0.05 + 0.07 * p.capCurvature);
        const thick = Math.max(0.0014, shelfR * 0.05);
        const ruffle = 0.35 + 0.65 * p.capCurvature;
        const droop = 0.16 + 0.14 * p.capCurvature;
        const bands = Math.max(4, Math.round(5 * p.latticeOrder));

        const colTop = (v: number, u: number): RGB => {
          // Concentric multi-hue zonation: slate, rust, buff and cyan-metallic rims.
          const band = (v * bands + Math.sin(u * 3.6 + sh) * 0.18 + 0.35) % 1;
          const bandIdx = Math.floor(band * 4) % 4;
          const base =
            bandIdx === 0
              ? colCap
              : bandIdx === 1
                ? colZone
                : bandIdx === 2
                  ? mixRgb(colPore, colCap, 0.35)
                  : mixRgb(colDark, colSpore, 0.35);
          const velvety = 0.5 + 0.5 * Math.sin(u * 15 + v * 30);
          const rimGlow = smoothstep(0.84, 1.0, v) * 0.4;
          return mixRgb(mixRgb(base, velvety > 0.55 ? colZone : colCap, 0.2), colSpore, rimGlow);
        };
        const colBottom = (v: number): RGB => mixRgb(mixRgb(colPore, colSpore, 0.18), colDark, 0.1 + 0.22 * (1 - v));
        const colRim = (u: number): RGB => mixRgb(colZone, colSpore, 0.35 + 0.3 * Math.sin(u * 6));

        // Stub fusing the shelf back onto the bark so no shelf floats free.
        const backDir = normalize(sub(spot.pos, attach));
        if (lengthSq(backDir) > 1e-12) {
          this.emitTube(
            myceliumMesh,
            curveFromPoints([attach, add(attach, scale(backDir, sR * 0.16)), spot.pos]),
            (t) => shelfR * lerp1(0.1, 0.3, t),
            8,
            (t) => mixRgb(colDark, colCap, 0.4 + 0.3 * t),
            0,
            flex * 2,
            0.85,
            0.2,
          );
          this.stats.weldedJunctions++;
        }
        this.emitBracketShelf(
          capsMesh,
          attach,
          yaw,
          shelfR,
          arc,
          dome,
          thick,
          ruffle,
          droop,
          colTop,
          colBottom,
          colRim,
          flex,
          tier,
        );
        this.stats.caps++;
        this.stats.fruitingBodies++;
        this.stats.gillsOrPores += Math.round(52 * p.gillDensity);

        // Fuzzy marginal cilia along the growth rim.
        const cilia = Math.round(11 * p.ornamentAbundance);
        for (let k = 0; k < cilia; k++) {
          const u = rng.range(-0.95, 0.95);
          const ang = u * arc;
          const dir = add(
            scale(v3(Math.cos(yaw), 0, Math.sin(yaw)), Math.cos(ang)),
            scale(v3(-Math.sin(yaw), 0, Math.cos(yaw)), Math.sin(ang)),
          );
          const pos = add(
            attach,
            add(scale(dir, shelfR * 0.97), v3(0, -droop * shelfR * 0.95, 0)),
          );
          this.emitClosedOvoid(
            ornamentMesh,
            pos,
            normalize(add(dir, v3(0, 0.2, 0))),
            shelfR * 0.07,
            shelfR * 0.016,
            4,
            3,
            mixRgb(colZone, colPore, 0.3),
            colSpore,
            0.85,
            0.14,
            [1, flex, this.colonyPhase, 0],
          );
          this.stats.ornaments++;
        }
      }
    }
  }

  // ===========================================================================
  // 6. LION'S MANE ICICLE FUNGUS (Hericium erinaceus)
  // ===========================================================================
  private buildLionsMane(
    tier: number,
    myceliumMesh: PartMesh,
    capsMesh: PartMesh,
    gillsMesh: PartMesh,
  ): void {
    this.sideAnchors = true;
    const p = this.p;
    const colBody = hexToLinearRgb(p.hueCap);
    const colSpine = hexToLinearRgb(p.hueHymenium);
    const colTip = hexToLinearRgb(p.hueOrnament);
    const colBase = hexToLinearRgb(p.hueStipe);

    const H = Math.max(0.05, p.fruitingHeight);
    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.06 * p.swayCompliance;

    for (const spot of spots) {
      const rng = spot.rng;
      const sH = H * spot.scale;
      const lobeR = Math.max(0.022, p.capDiameter * 0.5 * spot.scale);

      // Mycelial foot: short, stout rhizomorphs hugging the log.
      for (let k = 0; k < 4; k++) {
        const th = spot.yaw + (k / 4) * TAU;
        const pts: V3[] = [];
        for (let i = 0; i <= 3; i++) {
          const f = i / 3;
          const x = spot.pos.x + Math.cos(th) * lobeR * 0.85 * f;
          const z = spot.pos.z + Math.sin(th) * lobeR * 0.85 * f;
          pts.push(v3(x, this.groundOffsetAt(x, z) + 0.001, z));
        }
        this.emitTube(
          myceliumMesh,
          curveFromPoints(pts),
          (t) => lobeR * lerp1(0.2, 0.05, t),
          4,
          () => mixRgb(colBase, colBody, 0.5),
          0,
          0,
          0.9,
          0.28,
        );
      }

      // One cohesive branched fleshy mass (2–3 fused lobes, no gap between them).
      const lobes = 2 + rng.int(2);
      const lobeAnchors: { pos: V3; r: number; h: number }[] = [];
      for (let l = 0; l < lobes; l++) {
        const lr = lobeR * (l === 0 ? 1.0 : rng.range(0.66, 0.86));
        const ang = (l / lobes) * TAU + rng.range(-0.3, 0.3);
        const off = v3(
          Math.cos(ang) * lobeR * (l === 0 ? 0 : rng.range(0.28, 0.52)),
          0,
          Math.sin(ang) * lobeR * (l === 0 ? 0 : rng.range(0.28, 0.52)),
        );
        const lift = sH * (l === 0 ? 0.3 : rng.range(0.16, 0.3));
        const anchor = add(spot.pos, add(off, v3(0, lift, 0)));
        const lobeH = sH * rng.range(0.3, 0.46);
        lobeAnchors.push({ pos: anchor, r: lr, h: lobeH });

        const profile: LathePoint[] = [];
        const steps = tier >= 3 ? 14 : 9;
        for (let i = 0; i <= steps; i++) {
          const sv = i / steps;
          // Nodular "pom-pom" core: bulging, slightly bilobed and lobulate.
          profile.push({
            r: lr * Math.pow(Math.sin(Math.PI * (0.06 + sv * 0.9)), 0.58) * (1 - 0.12 * sv),
            y: lobeH * sv,
          });
        }
        this.emitClosedLathe(
          capsMesh,
          add(anchor, v3(0, -lobeH * 0.18, 0)),
          profile,
          tier >= 3 ? 30 : 18,
          (t, th) =>
            mixRgb(
              mixRgb(colBody, colSpine, 0.35 + 0.2 * Math.sin(th * 6 + t * 3)),
              mixRgb(colTip, colSpine, 0.4),
              0.12 + 0.18 * t,
            ),
          (t) => flex * t,
          0.84,
          0.36,
          (t, th) => 1 + 0.06 * Math.sin(th * 7 + t * 5) + 0.04 * Math.cos(th * 12 - t * 4),
        );
        this.stats.caps++;
        this.stats.fruitingBodies++;
        this.stats.weldedJunctions++;
      }

      // Cascading icicle spines across the whole lower hemisphere of the mass.
      const spineCount = Math.round(
        (tier >= 3 ? 260 : tier === 2 ? 150 : 84) * p.gillDensity * p.ornamentAbundance,
      );
      for (let k = 0; k < spineCount; k++) {
        const sRng = rng.fork(0x3311 + k * 53);
        const anchor = lobeAnchors[sRng.int(lobeAnchors.length)];
        const th = sRng.range(0, TAU);
        const phi = Math.acos(sRng.range(-0.55, 1));
        const surf = v3(
          anchor.pos.x + Math.cos(th) * Math.sin(phi) * anchor.r * 0.93,
          anchor.pos.y + Math.cos(phi) * anchor.h * 0.42,
          anchor.pos.z + Math.sin(th) * Math.sin(phi) * anchor.r * 0.93,
        );
        const outDir = normalize(v3(Math.cos(th) * 0.34, -1, Math.sin(th) * 0.34));
        const len = anchor.h * sRng.range(0.34, 0.78) * (0.55 + 0.75 * Math.sin(phi));
        const rad = Math.max(0.0011, anchor.r * sRng.range(0.055, 0.125));
        const curl = sRng.range(0.06, 0.2);
        const curve = growCurve(surf, outDir, anyPerpendicular(outDir), len, tier >= 3 ? 5 : 3, (t0, t1) => ({
          gravity: curl * (t1 - t0) * (0.4 + t0),
          yaw: Math.sin(t0 * 4 + k) * 0.07,
        }));
        this.emitTube(
          gillsMesh,
          curve,
          (t) => rad * Math.pow(1 - t, 0.72),
          tier >= 3 ? 5 : 4,
          (t) => mixRgb(mixRgb(colSpine, colTip, t * 0.65), colBody, 0.1),
          flex * 0.3,
          flex * 1.5,
          0.6,
          0.46,
          (t, g) => 1 + 0.14 * Math.sin(g * 5 + t * 3),
        );
        this.stats.gillsOrPores++;
      }
    }
  }

  // ===========================================================================
  // 7. SHAGGY MANE INK CAP (Coprinus comatus)
  // ===========================================================================
  private buildShaggyInkCap(
    tier: number,
    myceliumMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
    gillsMesh: PartMesh,
    ornamentMesh: PartMesh,
  ): void {
    const p = this.p;
    const colCap = hexToLinearRgb(p.hueCap);
    const colInk = hexToLinearRgb(p.hueHymenium);
    const colScale = hexToLinearRgb(p.hueOrnament);
    const colStipe = hexToLinearRgb(p.hueStipe);
    const colSpore = hexToLinearRgb(p.hueSpore);

    const H = Math.max(0.06, p.fruitingHeight);
    const capR = Math.max(0.015, p.capDiameter * 0.5);
    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.2 * p.swayCompliance;

    for (const spot of spots) {
      const rng = spot.rng;
      const sH = H * spot.scale;
      const sR = capR * spot.scale;
      const stipeR = Math.max(0.0035, sR * p.stipeGauge * 1.3);
      const stipeLen = sH * 0.56;
      const capLen = sH * 0.6;

      for (let k = 0; k < 5; k++) {
        const th = spot.yaw + (k / 5) * TAU;
        const pts: V3[] = [];
        for (let i = 0; i <= 4; i++) {
          const f = i / 4;
          const x = spot.pos.x + Math.cos(th) * sR * 1.2 * f;
          const z = spot.pos.z + Math.sin(th) * sR * 1.2 * f;
          pts.push(v3(x, this.groundOffsetAt(x, z) + 0.001, z));
        }
        this.emitTube(
          myceliumMesh,
          curveFromPoints(pts),
          (t) => stipeR * lerp1(0.5, 0.1, t),
          4,
          () => mixRgb(colStipe, colSpore, 0.3),
          0,
          0,
          0.9,
          0.32,
        );
      }

      const stipeCurve = this.stipeCurve(spot.pos, stipeLen, 6, spot.yaw, tier >= 3 ? 14 : 9, 0.05, rng);
      this.emitTube(
        stipeMesh,
        stipeCurve,
        (t) => stipeR * (1.2 * Math.exp(-t * 3.0) + lerp1(0.86, 0.78, t)) * (1 + 0.06 * Math.sin(t * 8)),
        tier >= 3 ? 16 : 11,
        (t) => mixRgb(mixRgb(colStipe, colSpore, 0.22), colCap, 0.18 * Math.sin(t * 11)),
        0.12 * flex,
        0.82 * flex,
        0.7,
        0.3,
        (t, th) => 1 + 0.05 * Math.sin(th * 6 + t * 10),
      );
      this.stats.weldedJunctions++;
      this.stats.fruitingBodies++;
      const capOrigin = stipeCurve.atT(1).pos;

      // Movable ring on the stipe.
      const ringFrame = stipeCurve.atT(0.55);
      const ringR = stipeR * 1.05;
      const rPos: V3[][] = [];
      const rCol: RGB[][] = [];
      const rWind: [number, number, number, number][][] = [];
      for (let r = 0; r < 2; r++) {
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: [number, number, number, number][] = [];
        for (let c = 0; c <= 16; c++) {
          const th = (c / 16) * TAU;
          const rr = ringR * (r === 0 ? 1.0 : 2.1) * (1 + 0.12 * Math.sin(th * 7));
          pRow.push(
            add(
              addScaled(ringFrame.pos, ringFrame.right, Math.cos(th) * rr),
              add(scale(ringFrame.up, Math.sin(th) * rr), v3(0, r === 0 ? 0 : -ringR * 0.9, 0)),
            ),
          );
          cRow.push(mixRgb(colStipe, colScale, 0.4 + 0.3 * r));
          wRow.push([0.55, flex * 0.5, this.colonyPhase, 0]);
        }
        rPos.push(pRow);
        rCol.push(cRow);
        rWind.push(wRow);
      }
      this.emitGrid(myceliumMesh, rPos, rCol, rWind, 0.74, 0.3, true, 2);

      // Elongated cylindrical pileus with a rounded crown.
      const profile: LathePoint[] = [];
      const steps = tier >= 3 ? 18 : 12;
      for (let i = 0; i <= steps; i++) {
        const s = i / steps;
        // Bottom rim (s=0) → straight barrel → dome crown (s=1).
        let width: number;
        if (s < 0.68) {
          width = lerp1(0.92, 1.0, s / 0.68);
        } else {
          const a = (s - 0.68) / 0.32;
          width = Math.cos(a * Math.PI * 0.5);
        }
        profile.push({ r: sR * Math.max(0.03, width), y: capLen * s });
      }
      const inkFront = 0.34;
      this.emitClosedLathe(
        capsMesh,
        capOrigin,
        profile,
        tier >= 3 ? 46 : 28,
        (t, th) => {
          const isInk = t < inkFront * (0.85 + 0.3 * Math.sin(th * 3));
          const scaleBand = 0.5 + 0.5 * Math.sin(th * 13 + t * 22);
          if (isInk) return mixRgb(colInk, mixRgb(colInk, colSpore, 0.25), 0.25 + 0.35 * scaleBand);
          return mixRgb(mixRgb(colCap, colScale, 0.22 + 0.3 * scaleBand), colInk, smoothstep(0.62, 0.2, t) * 0.35);
        },
        (t) => flex * (0.55 + 0.45 * t),
        0.66,
        0.26 + p.translucency * 0.3,
        (t, th) => 1 + 0.03 * Math.sin(th * 9 + t * 6) + 0.018 * Math.cos(th * 17 - t * 9),
      );
      this.stats.caps++;

      // Shingled recurved scales across the barrel.
      const scaleRows = Math.max(3, Math.round(4 * p.latticeOrder));
      const perRow = Math.max(6, Math.round(7 * p.gillDensity));
      for (let r = 0; r < scaleRows; r++) {
        const t = lerp1(0.12, 0.9, r / (scaleRows - 1));
        const idx = clamp(Math.round(t * (profile.length - 1)), 0, profile.length - 1);
        const rr = profile[idx].r;
        for (let c = 0; c < perRow; c++) {
          const th = (c / perRow) * TAU + r * 0.42 + rng.range(-0.08, 0.08);
          const base = add(capOrigin, v3(Math.cos(th) * rr * 0.99, profile[idx].y, Math.sin(th) * rr * 0.99));
          const nrm = normalize(v3(Math.cos(th), 0.42, Math.sin(th)));
          const len = sR * rng.range(0.16, 0.26);
          this.emitClosedOvoid(
            ornamentMesh,
            addScaled(base, nrm, -len * 0.2),
            nrm,
            len,
            len * rng.range(0.36, 0.5),
            5,
            3,
            colScale,
            mixRgb(colSpore, colCap, 0.2),
            0.8,
            0.2,
            [t, flex, this.colonyPhase, 0],
            (tt, g) => 1 + 0.2 * Math.sin(g * 3 + tt * 4),
          );
          this.stats.ornaments++;
        }
      }

      // Jet-black lamellae at the deliquescing margin.
      this.emitRadialGills(
        gillsMesh,
        capOrigin,
        stipeR * 0.95,
        sR * 0.92,
        (rf) => capLen * 0.03 + capLen * 0.09 * (1 - rf),
        capLen * 0.05,
        Math.round(34 * p.gillDensity),
        mixRgb(colInk, colSpore, 0.08),
        mixRgb(colInk, hexToLinearRgb('#000000'), 0.4),
        flex * 0.4,
        0.5,
        0.4,
      );

      // Inky drips hanging from the margin.
      const drips = Math.round(6 * p.ornamentAbundance);
      for (let k = 0; k < drips; k++) {
        const th = rng.range(0, TAU);
        const start = add(capOrigin, v3(Math.cos(th) * sR * 0.95, capLen * 0.04, Math.sin(th) * sR * 0.95));
        const len = capLen * rng.range(0.08, 0.22);
        const dr = growCurve(start, v3(0, -1, 0), anyPerpendicular(UP), len, 3, (t0, t1) => ({ gravity: 0.05 * (t1 - t0) }));
        this.emitTube(
          gillsMesh,
          dr,
          (t) => sR * 0.05 * (1 - 0.55 * t),
          4,
          (t) => mixRgb(colInk, colSpore, 0.05 + 0.12 * t),
          flex * 0.3,
          flex * 0.6,
          0.28,
          0.5,
        );
        this.stats.gillsOrPores++;
      }
    }
  }

  // ===========================================================================
  // 8. GIANT TESSELLATED PUFFBALL (Calvatia gigantea)
  // ===========================================================================
  private buildGiantPuffball(
    tier: number,
    myceliumMesh: PartMesh,
    capsMesh: PartMesh,
    ornamentMesh: PartMesh,
  ): void {
    const p = this.p;
    const colSkin = hexToLinearRgb(p.hueCap);
    const colSeam = hexToLinearRgb(p.hueHymenium);
    const colDust = hexToLinearRgb(p.hueOrnament);
    const colSpore = hexToLinearRgb(p.hueSpore);

    const H = Math.max(0.05, p.fruitingHeight);
    const bodyR = Math.max(0.03, p.capDiameter * 0.5);
    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.01 * p.swayCompliance;

    for (const spot of spots) {
      const rng = spot.rng;
      const sH = H * spot.scale;
      const sR = bodyR * spot.scale;

      // Radial rhizomorph cords pinning the gasterocarp down.
      for (let k = 0; k < 6; k++) {
        const th = spot.yaw + (k / 6) * TAU;
        const pts: V3[] = [];
        for (let i = 0; i <= 4; i++) {
          const f = i / 4;
          const x = spot.pos.x + Math.cos(th) * sR * 1.1 * f;
          const z = spot.pos.z + Math.sin(th) * sR * 1.1 * f;
          pts.push(v3(x, this.groundOffsetAt(x, z) + 0.001, z));
        }
        this.emitTube(
          myceliumMesh,
          curveFromPoints(pts),
          (t) => sR * lerp1(0.07, 0.015, t),
          4,
          () => mixRgb(colDust, colSkin, 0.4),
          0,
          0,
          0.92,
          0.2,
        );
      }

      const cellsU = Math.max(6, Math.round(5 * p.latticeOrder));
      const cellsV = Math.max(3, Math.round(3 * p.latticeOrder));
      // Squashed leathery gasterocarp.
      const profile: LathePoint[] = [];
      const steps = tier >= 3 ? 46 : 28;
      for (let i = 0; i <= steps; i++) {
        const s = i / steps;
        profile.push({
          r: sR * Math.pow(Math.sin(Math.PI * (0.02 + s * 0.96)), 0.72) * (1 + 0.03 * Math.sin(s * 9)),
          y: sH * s,
        });
      }
      this.emitClosedLathe(
        capsMesh,
        spot.pos,
        profile,
        tier >= 3 ? 56 : 34,
        (t, th) => {
          const u = (th / TAU) * cellsU;
          const v = t * cellsV;
          const cu = u - Math.round(u);
          const cv = v - Math.round(v);
          const edge = Math.min(Math.abs(cu), Math.abs(cv) * 0.9);
          const seam = smoothstep(0.1, 0.0, edge);
          const plate = smoothstep(0.42, 0.06, Math.max(Math.abs(cu), Math.abs(cv)));
          return mixRgb(mixRgb(colSkin, colDust, plate * 0.45), colSeam, seam * 0.9);
        },
        (t) => flex * t,
        0.88,
        0.14,
        (t, th) => {
          const u = (th / TAU) * cellsU;
          const v = t * cellsV;
          const cu = u - Math.round(u);
          const cv = v - Math.round(v);
          const edge = Math.min(Math.abs(cu), Math.abs(cv) * 0.9);
          const seam = smoothstep(0.12, 0.0, edge);
          const plate = smoothstep(0.45, 0.05, Math.max(Math.abs(cu), Math.abs(cv)));
          return 1 - 0.1 * seam + 0.04 * plate;
        },
      );
      this.stats.caps++;
      this.stats.fruitingBodies++;
      this.stats.gillsOrPores += cellsU * cellsV;

      // Torn apical pore crater with a ragged rim.
      const poreR = sR * (0.16 + 0.07 * p.capCurvature);
      const poreRing = tier >= 3 ? 26 : 16;
      const pos: V3[][] = [];
      const cols: RGB[][] = [];
      const winds: [number, number, number, number][][] = [];
      for (let r = 0; r < 3; r++) {
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: [number, number, number, number][] = [];
        for (let c = 0; c <= poreRing; c++) {
          const th = (c / poreRing) * TAU;
          const jag = 1 + 0.34 * Math.sin(th * 5 + 0.7) * (r / 2);
          const rr = poreR * lerp1(1.0, r === 2 ? 0.32 : 0.7, r / 2) * jag;
          const y = sH * (0.995 - r * 0.02);
          pRow.push(v3(spot.pos.x + Math.cos(th) * rr, spot.pos.y + y, spot.pos.z + Math.sin(th) * rr));
          cRow.push(r === 0 ? mixRgb(colSkin, colSeam, 0.7) : mixRgb(colSeam, colSpore, 0.25 + 0.2 * r));
          wRow.push([1, flex, this.colonyPhase, 0]);
        }
        pos.push(pRow);
        cols.push(cRow);
        winds.push(wRow);
      }
      this.emitGrid(capsMesh, pos, cols, winds, 0.7, 0.2, true, 3);
      this.stats.ornaments++;

      // Drifting spore puff above the pore.
      const sporeCount = Math.round(16 * p.ornamentAbundance);
      for (let k = 0; k < sporeCount; k++) {
        const sRng = rng.fork(0x77ab + k * 31);
        const th = sRng.range(0, TAU);
        const rad = poreR * sRng.range(0.2, 1.1);
        const lift = sH * sRng.range(0.0, 0.26);
        this.emitClosedOvoid(
          ornamentMesh,
          v3(spot.pos.x + Math.cos(th) * rad, spot.pos.y + sH * 0.99 + lift, spot.pos.z + Math.sin(th) * rad),
          normalize(v3(Math.cos(th) * 0.4, 1, Math.sin(th) * 0.4)),
          sR * sRng.range(0.02, 0.045),
          sR * sRng.range(0.012, 0.026),
          5,
          3,
          mixRgb(colSpore, colDust, 0.35),
          colDust,
          0.9,
          0.55,
          [1, flex, this.colonyPhase, 0],
        );
        this.stats.ornaments++;
      }
    }
  }

  // ===========================================================================
  // 9. TANGERINE CORDYCEPS CLUB (Cordyceps militaris)
  // ===========================================================================
  private buildCordyceps(
    tier: number,
    myceliumMesh: PartMesh,
    stipeMesh: PartMesh,
    ornamentMesh: PartMesh,
  ): void {
    const p = this.p;
    const colStroma = hexToLinearRgb(p.hueCap);
    const colRidge = hexToLinearRgb(p.hueOrnament);
    const colStipe = hexToLinearRgb(p.hueStipe);
    const colSpore = hexToLinearRgb(p.hueSpore);

    const H = Math.max(0.06, p.fruitingHeight);
    const clubR = Math.max(0.004, p.capDiameter * 0.5);
    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.3 * p.swayCompliance;

    for (const spot of spots) {
      const rng = spot.rng;
      const sH = H * spot.scale;
      const sClubR = clubR * spot.scale;

      // Mycelial mat binding the buried host.
      const matR = sClubR * 6;
      const padPos: V3[][] = [];
      const padCol: RGB[][] = [];
      const padWind: [number, number, number, number][][] = [];
      const padSteps = 8;
      for (let r = 0; r < 3; r++) {
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: [number, number, number, number][] = [];
        for (let c = 0; c <= padSteps; c++) {
          const th = (c / padSteps) * TAU;
          const rr = matR * lerp1(0.35, 1, r / 2) * (1 + 0.18 * Math.sin(th * 4 + r));
          const x = spot.pos.x + Math.cos(th) * rr;
          const z = spot.pos.z + Math.sin(th) * rr;
          pRow.push(v3(x, this.groundOffsetAt(x, z) + 0.004 + r * 0.0004, z));
          cRow.push(mixRgb(colStipe, colRidge, 0.2 + 0.3 * (r / 2)));
          wRow.push([0.0, 0.02, this.colonyPhase, 0]);
        }
        padPos.push(pRow);
        padCol.push(cRow);
        padWind.push(wRow);
      }
      this.emitGrid(myceliumMesh, padPos, padCol, padWind, 0.9, 0.24, true, 1);

      const lean = rng.range(4, 16);
      const curve = this.stipeCurve(spot.pos, sH, lean, spot.yaw, tier >= 3 ? 14 : 9, 0.06, rng);
      // Stroma: slender base swelling into a clavate perithecial head.
      this.emitTube(
        stipeMesh,
        curve,
        (t) => {
          const clavate = 1 + 0.85 * smoothstep(0.42, 0.88, t) * (1 - smoothstep(0.9, 1.0, t) * 0.55);
          return sClubR * lerp1(0.5, 0.34, t) * clavate;
        },
        tier >= 3 ? 16 : 10,
        (t) => mixRgb(mixRgb(colStipe, colStroma, smoothstep(0.2, 0.6, t)), colRidge, 0.18 * Math.sin(t * 13)),
        0.2 * flex,
        0.85 * flex,
        0.6,
        0.32,
        (t, th) => 1 + 0.09 * Math.sin(th * 5 + t * 12) + 0.05 * Math.cos(th * 9 - t * 6),
      );
      this.stats.weldedJunctions++;
      this.stats.fruitingBodies++;

      // Perithecial ostioles studding the clavate head.
      const ostioles = Math.round((tier >= 3 ? 60 : 30) * p.ornamentAbundance);
      for (let k = 0; k < ostioles; k++) {
        const kRng = rng.fork(0x2c71 + k * 67);
        const t = kRng.range(0.42, 0.97);
        const th = kRng.range(0, TAU);
        const fr = curve.atT(t);
        const clavate = 1 + 0.85 * smoothstep(0.42, 0.88, t) * (1 - smoothstep(0.9, 1.0, t) * 0.55);
        const rr = sClubR * lerp1(0.5, 0.34, t) * clavate;
        const pos = add(fr.pos, add(scale(fr.right, Math.cos(th) * rr), scale(fr.up, Math.sin(th) * rr)));
        const nrm = normalize(add(scale(fr.right, Math.cos(th)), scale(fr.up, Math.sin(th))));
        this.emitClosedOvoid(
          ornamentMesh,
          pos,
          nrm,
          sClubR * kRng.range(0.16, 0.3),
          sClubR * kRng.range(0.1, 0.18),
          5,
          3,
          colRidge,
          colSpore,
          0.78,
          0.28,
          [t, flex, this.colonyPhase, 0],
        );
        this.stats.ornaments++;
        this.stats.gillsOrPores++;
      }
    }
  }

  // ===========================================================================
  // 10. BIOLUMINESCENT JACK-O'-LANTERN (Omphalotus olearius)
  // ===========================================================================
  private buildJackOLantern(
    tier: number,
    myceliumMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
    gillsMesh: PartMesh,
  ): void {
    this.sideAnchors = true;
    const p = this.p;
    const colCap = hexToLinearRgb(p.hueCap);
    const colGill = hexToLinearRgb(p.hueHymenium);
    const colStipe = hexToLinearRgb(p.hueStipe);
    const colGlow = hexToLinearRgb(p.hueSpore);

    const H = Math.max(0.05, p.fruitingHeight);
    const capR = Math.max(0.015, p.capDiameter * 0.5);
    const spots = this.specimenSpots(Math.max(2, p.specimenCount), p.colonySpread);
    const flex = 0.14 * p.swayCompliance;
    const glow = clamp(p.bioluminescence, 0, 1);

    // Shared wood-decay mycelial stroma.
    for (let k = 0; k < 7; k++) {
      const th = (k / 7) * TAU;
      const pts: V3[] = [];
      for (let i = 0; i <= 4; i++) {
        const f = i / 4;
        const x = Math.cos(th) * p.colonySpread * 0.9 * f;
        const z = Math.sin(th) * p.colonySpread * 0.9 * f;
        pts.push(v3(x, this.groundOffsetAt(x, z) + 0.0035, z));
      }
      this.emitTube(
        myceliumMesh,
        curveFromPoints(pts),
        (t) => capR * lerp1(0.18, 0.03, t),
        5,
        () => mixRgb(colStipe, colGlow, 0.25 + 0.2 * glow),
        0,
        0,
        0.8,
        0.42,
      );
    }

    for (const spot of spots) {
      const rng = spot.rng;
      const sH = H * spot.scale;
      const sR = capR * spot.scale;
      const capH = sR * (0.34 + 0.3 * p.capCurvature);
      const stipeR = Math.max(0.0035, sR * p.stipeGauge * 1.2);
      const stipeLen = Math.max(0.02, sH - capH * 0.4);

      const stipeCurve = this.stipeCurve(spot.pos, stipeLen, 8 + rng.range(-4, 8), spot.yaw, tier >= 3 ? 12 : 8, 0.06, rng);
      this.emitTube(
        stipeMesh,
        stipeCurve,
        (t) => stipeR * (1.3 * Math.exp(-t * 3.2) + lerp1(0.9, 0.82, t)),
        tier >= 3 ? 14 : 10,
        (t) => mixRgb(mixRgb(colStipe, colCap, 0.3), colGill, 0.2 * t),
        0.2 * flex,
        0.8 * flex,
        0.6,
        0.4,
      );
      this.stats.weldedJunctions++;
      this.stats.fruitingBodies++;
      const capOrigin = stipeCurve.atT(1).pos;

      // Funnel pileus with a depressed centre.
      const profile: LathePoint[] = [];
      const domeSteps = tier >= 3 ? 12 : 8;
      for (let i = 0; i <= domeSteps; i++) {
        const s = i / domeSteps;
        profile.push({ r: sR * Math.pow(Math.sin((s * Math.PI) / 2), 0.9), y: capH * Math.cos((s * Math.PI) / 2) });
      }
      for (let i = 1; i <= 3; i++) {
        const s = i / 3;
        profile.push({ r: sR * lerp1(0.99, 0.94, s), y: -capH * 0.06 * s });
      }
      for (let i = 1; i <= 3; i++) {
        const s = i / 3;
        profile.push({ r: lerp1(sR * 0.94, stipeR * 0.9, s), y: -capH * 0.06 - capH * 0.16 * s });
      }
      const radialRidges = 17;
      this.emitClosedLathe(
        capsMesh,
        capOrigin,
        profile,
        tier >= 3 ? 46 : 28,
        (t, th) => {
          const rib = 0.5 + 0.5 * Math.sin(th * radialRidges);
          if (t < 0.7) return mixRgb(mixRgb(colCap, mixRgb(colCap, colGlow, 0.5 * glow), rib * 0.4), colGill, 0.1);
          return mixRgb(colGill, colGlow, 0.3 + 0.4 * glow);
        },
        (t) => flex * t,
        0.55,
        0.42 + p.translucency * 0.3,
        (t, th) => 1 + 0.04 * Math.sin(th * radialRidges + 0.4) * smoothstep(0.2, 1, t) + 0.015 * Math.sin(th * 23),
        (t, th) => (t > 0.55 ? 0.0009 * Math.sin(th * 11) : 0),
      );
      this.stats.caps++;

      // Strongly decurrent glowing lamellae.
      const gillCount = Math.round(42 * p.gillDensity);
      this.emitRadialGills(
        gillsMesh,
        capOrigin,
        stipeR * 0.9,
        sR * 0.95,
        (rf) => -capH * 0.07 - capH * 0.14 * (1 - rf),
        capH * 0.22,
        gillCount,
        colGill,
        mixRgb(colGlow, colGill, 0.35),
        flex * 0.5,
        0.4,
        0.6 + 0.3 * glow,
      );

      // Bioluminescent spore beads hanging off the gill edges.
      if (glow > 0.1) {
        const beads = Math.round(26 * glow * p.gillDensity);
        for (let k = 0; k < beads; k++) {
          const bRng = rng.fork(0x9f21 + k * 43);
          const th = bRng.range(0, TAU);
          const rf = bRng.range(0.45, 1.0);
          const rr = lerp1(stipeR * 0.9, sR * 0.95, rf);
          this.emitClosedOvoid(
            gillsMesh,
            v3(
              capOrigin.x + Math.cos(th) * rr * 0.98,
              capOrigin.y - capH * 0.07 - capH * 0.14 * (1 - rf) - capH * 0.2,
              capOrigin.z + Math.sin(th) * rr * 0.98,
            ),
            v3(0, -1, 0),
            sR * 0.035,
            sR * 0.02,
            5,
            3,
            colGlow,
            mixRgb(colGlow, colGill, 0.4),
            0.3,
            0.8,
            [rf, flex, this.colonyPhase, 0],
          );
          this.stats.ornaments++;
        }
      }
    }
  }

  // ===========================================================================
  // 11. RETICULATE STINKHORN (Phallus impudicus)
  // ===========================================================================
  private buildStinkhorn(
    tier: number,
    myceliumMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
    ornamentMesh: PartMesh,
  ): void {
    const p = this.p;
    const colGleba = hexToLinearRgb(p.hueCap);
    const colPore = hexToLinearRgb(p.hueHymenium);
    const colStipe = hexToLinearRgb(p.hueStipe);
    const colOrn = hexToLinearRgb(p.hueOrnament);
    const colSpore = hexToLinearRgb(p.hueSpore);

    const H = Math.max(0.06, p.fruitingHeight);
    const headR = Math.max(0.008, p.capDiameter * 0.5);
    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.12 * p.swayCompliance;

    for (const spot of spots) {
      const rng = spot.rng;
      const sH = H * spot.scale;
      const sHeadR = headR * spot.scale;
      const stipeR = Math.max(0.004, sHeadR * p.stipeGauge * 2.2);
      const stipeLen = sH * 0.68;
      const headLen = sH * 0.34;

      // Volva egg-sack at the base with rhizomorph cords.
      const volvaR = stipeR * 2.6;
      const volvaProfile: LathePoint[] = [
        { r: stipeR * 0.9, y: -0.004 },
        { r: volvaR * 0.82, y: volvaR * 0.5 },
        { r: volvaR, y: volvaR * 1.0 },
        { r: volvaR * 0.86, y: volvaR * 1.5 },
        { r: volvaR * 0.5, y: volvaR * 1.75 },
        { r: stipeR * 1.1, y: volvaR * 1.7 },
      ];
      this.emitClosedLathe(
        myceliumMesh,
        spot.pos,
        volvaProfile,
        tier >= 3 ? 26 : 16,
        (t, th) => mixRgb(mixRgb(colStipe, colOrn, 0.2 + 0.25 * Math.sin(th * 6)), colGleba, 0.12 * t),
        () => flex * 0.05,
        0.8,
        0.3,
        (t, th) => 1 + 0.12 * Math.sin(th * 6 + t * 3) * smoothstep(0.2, 0.9, t),
      );
      for (let k = 0; k < 6; k++) {
        const th = spot.yaw + (k / 6) * TAU;
        const pts: V3[] = [];
        for (let i = 0; i <= 4; i++) {
          const f = i / 4;
          const x = spot.pos.x + Math.cos(th) * volvaR * 1.5 * f;
          const z = spot.pos.z + Math.sin(th) * volvaR * 1.5 * f;
          pts.push(v3(x, this.groundOffsetAt(x, z) + 0.001, z));
        }
        this.emitTube(
          myceliumMesh,
          curveFromPoints(pts),
          (t) => volvaR * lerp1(0.16, 0.02, t),
          4,
          () => mixRgb(colStipe, colOrn, 0.4),
          0,
          0,
          0.9,
          0.3,
        );
      }

      // Spongy reticulate stipe.
      const stipeCurve = this.stipeCurve(spot.pos, stipeLen, 2, spot.yaw, tier >= 3 ? 16 : 10, 0.02, rng);
      const reticU = Math.max(6, Math.round(4 * p.latticeOrder));
      this.emitTube(
        stipeMesh,
        stipeCurve,
        (t) => stipeR * (1 + 0.12 * Math.pow(t, 2.2)),
        tier >= 3 ? 26 : 16,
        (t) => mixRgb(mixRgb(colStipe, colOrn, 0.1 + 0.1 * Math.sin(t * 9)), colGleba, 0.05),
        0.1 * flex,
        0.85 * flex,
        0.76,
        0.34,
        (t, th) => {
          const cell = Math.abs(Math.sin((th / TAU) * reticU * Math.PI * 2)) * Math.abs(Math.sin(t * reticU * 3.4));
          return 1 + 0.1 * Math.pow(cell, 1.5) - 0.05 * Math.pow(1 - cell, 3);
        },
      );
      this.stats.weldedJunctions++;
      this.stats.fruitingBodies++;
      const headBase = stipeCurve.atT(1).pos;

      // Pitted olive gleba head.
      const profile: LathePoint[] = [];
      const steps = tier >= 3 ? 38 : 22;
      for (let i = 0; i <= steps; i++) {
        const s = i / steps;
        const w = Math.pow(Math.sin(Math.PI * (0.08 + s * 0.9)), 0.6) * (1 - 0.35 * s * s);
        profile.push({ r: sHeadR * Math.max(0.1, w), y: headLen * s });
      }
      const cellsU = Math.max(8, Math.round(7 * p.latticeOrder));
      const cellsV = Math.max(4, Math.round(4 * p.latticeOrder));
      this.emitClosedLathe(
        capsMesh,
        headBase,
        profile,
        tier >= 3 ? 48 : 30,
        (t, th) => {
          const u = (th / TAU) * cellsU;
          const v = t * cellsV;
          const cu = u - Math.round(u);
          const cv = v - Math.round(v);
          const d = Math.max(Math.abs(cu), Math.abs(cv));
          const pit = smoothstep(0.46, 0.1, d);
          return mixRgb(mixRgb(colOrn, colGleba, 0.35), mixRgb(colPore, colGleba, 0.25), pit * 0.85);
        },
        (t) => flex * (0.5 + 0.5 * t),
        0.72,
        0.4,
        (t, th) => {
          const u = (th / TAU) * cellsU;
          const v = t * cellsV;
          const cu = u - Math.round(u);
          const cv = v - Math.round(v);
          const d = Math.max(Math.abs(cu), Math.abs(cv));
          const pit = smoothstep(0.46, 0.12, d);
          return 1 - 0.22 * pit * Math.sin(t * Math.PI * 0.95);
        },
      );
      this.stats.caps++;
      this.stats.gillsOrPores += cellsU * cellsV;

      // Apical gleba pore + spore-scent droplets.
      const apicalY = headBase.y + headLen;
      const dropCount = Math.round(14 * p.ornamentAbundance);
      for (let k = 0; k < dropCount; k++) {
        const dRng = rng.fork(0x4b1f + k * 29);
        const th = dRng.range(0, TAU);
        const rr = sHeadR * dRng.range(0.15, 0.95);
        const tt = dRng.range(0.2, 0.95);
        this.emitClosedOvoid(
          ornamentMesh,
          v3(headBase.x + Math.cos(th) * rr, headBase.y + headLen * tt, headBase.z + Math.sin(th) * rr),
          normalize(v3(Math.cos(th), 0.30, Math.sin(th))),
          sHeadR * dRng.range(0.1, 0.2),
          sHeadR * dRng.range(0.06, 0.11),
          5,
          3,
          colPore,
          colSpore,
          0.3,
          0.7,
          [tt, flex, this.colonyPhase, 0],
        );
        this.stats.ornaments++;
      }
      this.emitClosedOvoid(
        ornamentMesh,
        v3(headBase.x, apicalY - sHeadR * 0.1, headBase.z),
        UP,
        sHeadR * 0.24,
        sHeadR * 0.2,
        10,
        4,
        mixRgb(colPore, colGleba, 0.4),
        colSpore,
        0.26,
        0.6,
        [1, flex, this.colonyPhase, 0],
      );
      this.stats.ornaments++;
    }
  }

  // ===========================================================================
  // 12. SPLASH-CUP BIRD'S NEST FUNGUS (Nidularia deformis)
  // ===========================================================================
  private buildBirdsNest(
    tier: number,
    myceliumMesh: PartMesh,
    capsMesh: PartMesh,
    ornamentMesh: PartMesh,
  ): void {
    this.sideAnchors = true;
    const p = this.p;
    const colNest = hexToLinearRgb(p.hueCap);
    const colInner = hexToLinearRgb(p.hueHymenium);
    const colEgg = hexToLinearRgb(p.hueOrnament);
    const colSpore = hexToLinearRgb(p.hueSpore);

    const cupR = Math.max(0.006, p.capDiameter * 0.5);
    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.05 * p.swayCompliance;

    for (const spot of spots) {
      const rng = spot.rng;
      const sR = cupR * spot.scale;
      const sH = Math.max(0.006, p.fruitingHeight * spot.scale);
      const steps = tier >= 3 ? 12 : 8;
      const profile: LathePoint[] = [
        { r: sR * 0.3, y: 0 },
        { r: sR * 0.62, y: sH * 0.16 },
        { r: sR * 0.86, y: sH * 0.52 },
        { r: sR * 1.0, y: sH * 0.84 },
        { r: sR * 0.97, y: sH },
        { r: sR * 0.84, y: sH * 0.86 },
        { r: sR * 0.56, y: sH * 0.46 },
        { r: sR * 0.2, y: sH * 0.14 },
      ];
      this.emitClosedLathe(
        capsMesh,
        spot.pos,
        profile,
        tier >= 3 ? Math.max(steps * 2, 24) : 16,
        (t, th) => {
          const outer = t < 0.5;
          const streak = 0.5 + 0.5 * Math.sin(th * 11 + t * 6);
          return outer
            ? mixRgb(mixRgb(colNest, colInner, 0.2), colSpore, 0.12 + 0.14 * streak)
            : mixRgb(colInner, colEgg, 0.25 + 0.3 * streak) ;
        },
        (t) => flex * t,
        0.8,
        0.3,
        (t, th) => 1 + 0.06 * Math.sin(th * 7 + t * 4) + (t > 0.4 && t < 0.6 ? 0.05 * Math.sin(th * 12) : 0),
      );
      this.stats.caps++;
      this.stats.fruitingBodies++;

      // Lentil-shaped peridioles ("eggs") resting on the cup floor.
      const eggs = 3 + rng.int(4);
      for (let k = 0; k < eggs; k++) {
        const th = (k / eggs) * TAU + rng.range(-0.25, 0.25);
        const rr = sR * rng.range(0.18, 0.5);
        const eggR = sR * rng.range(0.13, 0.22);
        this.emitClosedOvoid(
          ornamentMesh,
          v3(
            spot.pos.x + Math.cos(th) * rr,
            spot.pos.y + sH * (0.18 + rng.range(0, 0.06)),
            spot.pos.z + Math.sin(th) * rr,
          ),
          normalize(v3(Math.cos(th) * 0.2, 1, Math.sin(th) * 0.2)),
          eggR * 1.5,
          eggR,
          7,
          4,
          mixRgb(colEgg, colSpore, 0.2),
          colEgg,
          0.7,
          0.36,
          [0.3, flex, this.colonyPhase, 0],
          (tt, g) => 1 + 0.06 * Math.sin(g * 2 + tt * 3),
        );
        this.stats.ornaments++;
      }

      // Funicular cord anchoring the nest to the host.
      const padR = sR * 1.5;
      const padPos: V3[][] = [];
      const padCol: RGB[][] = [];
      const padWind: [number, number, number, number][][] = [];
      for (let r = 0; r < 2; r++) {
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: [number, number, number, number][] = [];
        for (let c = 0; c <= 10; c++) {
          const th = (c / 10) * TAU;
          const rr = padR * (r === 0 ? 0.6 : 1) * (1 + 0.16 * Math.sin(th * 5));
          const x = spot.pos.x + Math.cos(th) * rr;
          const z = spot.pos.z + Math.sin(th) * rr;
          pRow.push(v3(x, this.groundOffsetAt(x, z) + 0.001, z));
          cRow.push(mixRgb(colSpore, colNest, 0.4));
          wRow.push([0, 0.015, this.colonyPhase, 0]);
        }
        padPos.push(pRow);
        padCol.push(cRow);
        padWind.push(wRow);
      }
      this.emitGrid(myceliumMesh, padPos, padCol, padWind, 0.9, 0.24, true, 1);
    }
  }

  // ===========================================================================
  // 13. SCARLET ELF CUP (Sarcoscypha coccinea)
  // ===========================================================================
  private buildElfCup(
    tier: number,
    myceliumMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
  ): void {
    this.sideAnchors = true;
    const p = this.p;
    const colHymenium = hexToLinearRgb(p.hueCap);
    const colExcipulum = hexToLinearRgb(p.hueStipe);
    const colInner = hexToLinearRgb(p.hueHymenium);
    const colSpore = hexToLinearRgb(p.hueSpore);

    const cupR = Math.max(0.008, p.capDiameter * 0.5);
    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.06 * p.swayCompliance;

    for (const spot of spots) {
      const rng = spot.rng;
      const sR = cupR * spot.scale;
      const sH = Math.max(0.008, p.fruitingHeight * spot.scale);
      const stalkH = sH * 0.34;

      // Short pale stalk.
      const stalk = this.stipeCurve(spot.pos, stalkH, 10, spot.yaw, 5, 0.04, rng);
      this.emitTube(
        stipeMesh,
        stalk,
        (t) => sR * lerp1(0.2, 0.32, t),
        tier >= 3 ? 12 : 8,
        (t) => mixRgb(colExcipulum, colSpore, 0.2 + 0.3 * t),
        flex * 0.1,
        flex * 0.5,
        0.86,
        0.34,
      );
      this.stats.weldedJunctions++;
      this.stats.fruitingBodies++;
      const cupBase = stalk.atT(1).pos;

      const rimWave = 0.1 + 0.16 * p.capCurvature;
      const profile: LathePoint[] = [
        { r: sR * 0.26, y: 0 },
        { r: sR * 0.46, y: sH * 0.22 },
        { r: sR * 0.72, y: sH * 0.55 },
        { r: sR * 0.94, y: sH * 0.86 },
        { r: sR, y: sH },
        { r: sR * 0.9, y: sH * 0.88 },
        { r: sR * 0.64, y: sH * 0.56 },
        { r: sR * 0.34, y: sH * 0.2 },
        { r: sR * 0.12, y: sH * 0.06 },
      ];
      this.emitClosedLathe(
        capsMesh,
        cupBase,
        profile,
        tier >= 3 ? 44 : 26,
        (t, th) => {
          const inner = t > 0.5;
          const streak = 0.5 + 0.5 * Math.sin(th * 9 + t * 5);
          if (inner) return mixRgb(colHymenium, mixRgb(colHymenium, colSpore, 0.5), 0.18 + 0.35 * streak);
          return mixRgb(mixRgb(colExcipulum, colInner, 0.2), colHymenium, 0.1 + 0.12 * streak);
        },
        (t) => flex * t,
        0.6,
        0.42 + p.translucency * 0.3,
        (t, th) => 1 + rimWave * Math.sin(th * 6 + 0.4) * smoothstep(0.3, 1, t) + 0.02 * Math.sin(th * 13),
        (t, th) => (t > 0.62 ? sH * 0.02 * Math.sin(th * 7) * smoothstep(0.62, 1, t) : 0),
      );
      this.stats.caps++;

      // Ascal spore sheen flecks on the hymenium.
      const flecks = Math.round(10 * p.ornamentAbundance);
      for (let k = 0; k < flecks; k++) {
        const fRng = rng.fork(0x71c3 + k * 17);
        const th = fRng.range(0, TAU);
        const rr = sR * fRng.range(0.3, 0.86);
        this.emitClosedOvoid(
          myceliumMesh,
          v3(
            cupBase.x + Math.cos(th) * rr,
            cupBase.y + sH * (0.25 + 0.5 * (rr / sR)),
            cupBase.z + Math.sin(th) * rr,
          ),
          normalize(v3(Math.cos(th) * 0.4, 1, Math.sin(th) * 0.4)),
          sR * 0.05,
          sR * 0.03,
          4,
          3,
          colSpore,
          colHymenium,
          0.5,
          0.7,
          [0.4, flex, this.colonyPhase, 0],
        );
        this.stats.ornaments++;
      }
    }
  }

  // ===========================================================================
  // 14. APRICOT CORAL FUNGUS (Ramaria stricta)
  // ===========================================================================
  private emitCoralBranch(
    mesh: PartMesh,
    base: V3,
    dir: V3,
    len: number,
    rad: number,
    depth: number,
    rng: Random,
    colA: RGB,
    colB: RGB,
    flexBase: number,
    tier: number,
  ): void {
    const curve = growCurve(base, dir, anyPerpendicular(dir), len, tier >= 3 ? 6 : 4, (t0, t1) => ({
      gravity: 0.05 * (t1 - t0),
      yaw: rng.range(-0.04, 0.04),
      pitch: Math.sin(t0 * 5 + rng.next()) * 0.02,
    }));
    this.emitTube(
      mesh,
      curve,
      (t) => rad * (1 - 0.18 * t),
      5,
      (t) => mixRgb(colA, colB, 0.25 + 0.6 * t),
      flexBase,
      flexBase * 0.9,
      0.6,
      0.4,
      (t, th) => 1 + 0.14 * Math.sin(th * 4 + t * 3) + 0.06 * Math.cos(th * 7),
    );
    this.stats.gillsOrPores++;

    if (depth <= 0) {
      // Terminal dichotomous tip swell.
      const tip = curve.atT(1);
      this.emitClosedOvoid(
        mesh,
        addScaled(tip.pos, tip.dir, -rad * 1.4),
        tip.dir,
        rad * 3.4,
        rad * 1.5,
        6,
        4,
        colB,
        mixRgb(colB, colA, 0.3),
        0.6,
        0.44,
        [1, flexBase * 1.6, this.colonyPhase, 0],
      );
      this.stats.ornaments++;
      return;
    }

    const kids = 2 + (rng.next() > 0.62 ? 1 : 0);
    for (let k = 0; k < kids; k++) {
      const attachT = 0.82 + 0.16 * (k / Math.max(1, kids - 1));
      const fr = curve.atT(attachT);
      const swing = rng.range(0.34, 0.6);
      const az = rng.range(0, TAU);
      let newDir = rotateAxis(fr.dir, fr.right, swing * (k % 2 === 0 ? 1 : -0.6));
      newDir = rotateAxis(newDir, fr.up, Math.cos(az) * 0.5 + 0.2);
      newDir = normalize(add(newDir, v3(0, 0.22, 0)));
      this.emitCoralBranch(
        mesh,
        addScaled(fr.pos, fr.dir, -rad * 0.4),
        newDir,
        len * rng.range(0.6, 0.76),
        rad * rng.range(0.58, 0.74),
        depth - 1,
        rng,
        colA,
        colB,
        flexBase * 1.12,
        tier,
      );
    }
    this.stats.weldedJunctions++;
  }

  private buildCoralFungus(
    tier: number,
    myceliumMesh: PartMesh,
    stipeMesh: PartMesh,
    gillsMesh: PartMesh,
  ): void {
    this.sideAnchors = true;
    const p = this.p;
    const colTrunk = hexToLinearRgb(p.hueStipe);
    const colBranch = hexToLinearRgb(p.hueCap);
    const colTip = hexToLinearRgb(p.hueOrnament);
    const colSpore = hexToLinearRgb(p.hueSpore);

    const H = Math.max(0.05, p.fruitingHeight);
    const trunkR = Math.max(0.004, p.capDiameter * 0.5 * p.stipeGauge * 2.4);
    const spots = this.specimenSpots(Math.max(2, p.specimenCount), p.colonySpread);
    const flex = 0.1 * p.swayCompliance;
    const depth = clamp(Math.round(p.latticeOrder) + 1, 2, 5);

    for (const spot of spots) {
      const rng = spot.rng;
      const sH = H * spot.scale;

      // Basal mycelial mat.
      for (let k = 0; k < 5; k++) {
        const th = spot.yaw + (k / 5) * TAU;
        const pts: V3[] = [];
        for (let i = 0; i <= 3; i++) {
          const f = i / 3;
          const x = spot.pos.x + Math.cos(th) * trunkR * 3.2 * f;
          const z = spot.pos.z + Math.sin(th) * trunkR * 3.2 * f;
          pts.push(v3(x, this.groundOffsetAt(x, z) + 0.001, z));
        }
        this.emitTube(
          myceliumMesh,
          curveFromPoints(pts),
          (t) => trunkR * lerp1(0.8, 0.2, t),
          4,
          () => mixRgb(colTrunk, colSpore, 0.3),
          0,
          0,
          0.9,
          0.34,
        );
      }

      // Main trunk.
      const trunk = this.stipeCurve(spot.pos, sH * 0.34, 6, spot.yaw, tier >= 3 ? 8 : 5, 0.04, rng);
      this.emitTube(
        stipeMesh,
        trunk,
        (t) => trunkR * (1.4 * Math.exp(-t * 2.4) + lerp1(1.0, 0.8, t)),
        tier >= 3 ? 12 : 8,
        (t) => mixRgb(colTrunk, colBranch, 0.3 + 0.5 * t),
        flex * 0.15,
        flex * 0.7,
        0.66,
        0.4,
        (t, th) => 1 + 0.12 * Math.sin(th * 5 + t * 4),
      );
      this.stats.fruitingBodies++;

      const top = trunk.atT(1);
      const forks = 3;
      for (let k = 0; k < forks; k++) {
        const az = (k / forks) * TAU + rng.range(-0.3, 0.3);
        let dir = normalize(add(top.dir, v3(Math.cos(az) * 0.55, 0.14, Math.sin(az) * 0.55)));
        this.emitCoralBranch(
          gillsMesh,
          addScaled(top.pos, top.dir, -trunkR * 0.6),
          dir,
          sH * 0.3,
          trunkR * 0.72,
          depth - 1,
          rng.fork(0x51c0 + k * 71),
          colBranch,
          colTip,
          flex * 1.1,
          tier,
        );
      }
    }
  }

  // ===========================================================================
  // LICHEN HELPERS
  // ===========================================================================
  /** Sample the host substrate at a local XZ offset (for crustose/fruticose thalli). */
  private surfacePointAt(x: number, z: number): { pos: V3; normal: V3 } {
    return this.hostPointNear(x, z);
  }

  /** Chaotic sponge-lichen branching (Cladonia) with hollow tapered internodes. */
  private emitSpongeBranch(
    mesh: PartMesh,
    base: V3,
    dir: V3,
    len: number,
    rad: number,
    depth: number,
    rng: Random,
    colA: RGB,
    colB: RGB,
    flexBase: number,
    tier: number,
  ): void {
    const curve = growCurve(base, dir, anyPerpendicular(dir), len, tier >= 3 ? 5 : 3, (t0, t1) => ({
      yaw: Math.sin(t0 * 7.3 + rng.next() * 0.4) * 0.09 * (t1 - t0) * 6,
      pitch: Math.cos(t0 * 5.7) * 0.06 * (t1 - t0) * 6,
    }));
    this.emitTube(
      mesh,
      curve,
      (t) => rad * (1 - 0.22 * t) * (1 + 0.16 * Math.sin(t * 14)),
      5,
      (t) => mixRgb(colA, colB, 0.2 + 0.65 * t),
      flexBase,
      flexBase * 1.3,
      0.82,
      0.28,
      (t, th) => 1 + 0.18 * Math.sin(th * 5 + t * 6) + 0.1 * Math.cos(th * 9 - t * 3),
    );
    this.stats.gillsOrPores++;

    if (depth <= 0) {
      // Forked pair of terminal branchlets (the characteristic Cladonia "reindeer" tips).
      const tip = curve.atT(1);
      for (let k = 0; k < 2; k++) {
        const d = rotateAxis(tip.dir, tip.right, (k === 0 ? 1 : -1) * rng.range(0.28, 0.55));
        const cu = growCurve(addScaled(tip.pos, tip.dir, -rad * 0.5), normalize(d), anyPerpendicular(d), len * 0.34, 3, () => ({ gravity: 0.03 }));
        this.emitTube(
          mesh,
          cu,
          (t) => rad * lerp1(0.7, 0.18, t),
          4,
          (t) => mixRgb(colB, colA, 0.2 + 0.3 * t),
          flexBase * 1.5,
          flexBase * 0.8,
          0.84,
          0.3,
        );
        this.stats.ornaments++;
      }
      return;
    }

    const kids = 2 + (rng.next() > 0.55 ? 1 : 0);
    for (let k = 0; k < kids; k++) {
      const attachT = 0.55 + 0.4 * (k / Math.max(1, kids - 1));
      const fr = curve.atT(attachT);
      const az = rng.range(0, TAU);
      let nd = rotateAxis(fr.dir, fr.right, rng.range(0.3, 0.7) * (k % 2 === 0 ? 1 : -1));
      nd = rotateAxis(nd, fr.up, Math.cos(az) * 0.4);
      nd = normalize(add(nd, v3(0, 0.1, 0)));
      this.emitSpongeBranch(
        mesh,
        addScaled(fr.pos, fr.dir, -rad * 0.3),
        nd,
        len * rng.range(0.62, 0.8),
        rad * rng.range(0.6, 0.78),
        depth - 1,
        rng,
        colA,
        colB,
        flexBase * 1.1,
        tier,
      );
    }
    this.stats.weldedJunctions++;
  }

  // ===========================================================================
  // 15. REINDEER SPONGE LICHEN (Cladonia rangiferina)
  // ===========================================================================
  private buildReindeerLichen(
    tier: number,
    myceliumMesh: PartMesh,
    stipeMesh: PartMesh,
    gillsMesh: PartMesh,
  ): void {
    this.sideAnchors = true;
    const p = this.p;
    const colPodetium = hexToLinearRgb(p.hueCap);
    const colTip = hexToLinearRgb(p.hueOrnament);
    const colBase = hexToLinearRgb(p.hueStipe);
    const colFrost = hexToLinearRgb(p.hueSpore);

    const H = Math.max(0.03, p.fruitingHeight);
    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.06 * p.swayCompliance;
    const depth = clamp(Math.round(p.latticeOrder), 2, 4);


    for (const spot of spots) {
      const rng = spot.rng;
      const sH = H * spot.scale;
      const prothallusR = Math.max(0.004, p.capDiameter * 0.5 * spot.scale);

      // Squamulose prothallus pad: a small, ragged pale cushion under each clump
      // (Cladonia mats are made of discrete clumps, not one continuous sheet).
      {
        const padRows: V3[][] = [];
        const padCols: RGB[][] = [];
        const padWind: [number, number, number, number][][] = [];
        const padSteps = 14;
        const padR = prothallusR * 3.4;
        for (let r = 0; r < 3; r++) {
          const pRow: V3[] = [];
          const cRow: RGB[] = [];
          const wRow: [number, number, number, number][] = [];
          for (let c = 0; c <= padSteps; c++) {
            const th = (c / padSteps) * TAU;
            const lobed =
              1 + 0.24 * Math.sin(th * 5.0 + spot.scale * 7) + 0.13 * Math.cos(th * 9.0);
            const rr = padR * lerp1(0.34, 1, r / 2) * lobed;
            const x = spot.pos.x + Math.cos(th) * rr;
            const z = spot.pos.z + Math.sin(th) * rr;
            pRow.push(v3(x, this.groundOffsetAt(x, z) + 0.004 + r * 0.0011 * (1 - r / 3), z));
            cRow.push(
              mixRgb(mixRgb(colBase, colPodetium, 0.3), colFrost, 0.12 + 0.18 * (r / 2)),
            );
            wRow.push([0, 0.008, this.colonyPhase, 0]);
          }
          padRows.push(pRow);
          padCols.push(cRow);
          padWind.push(wRow);
        }
        this.emitGrid(myceliumMesh, padRows, padCols, padWind, 0.94, 0.2, true, 0);
      }

      // Squamules at the base.
      for (let k = 0; k < 3; k++) {
        const th = rng.range(0, TAU);
        this.emitClosedOvoid(
          myceliumMesh,
          v3(spot.pos.x + Math.cos(th) * prothallusR * 0.8, spot.pos.y + 0.0035, spot.pos.z + Math.sin(th) * prothallusR * 0.8),
          normalize(v3(Math.cos(th) * 0.4, 0.25, Math.sin(th) * 0.4)),
          prothallusR * 1.4,
          prothallusR * 0.8,
          6,
          4,
          mixRgb(colBase, colPodetium, 0.4),
          colTip,
          0.9,
          0.26,
          [0, 0.01, this.colonyPhase, 0],
        );
        this.stats.ornaments++;
      }

      const stems = 3 + rng.int(3);
      for (let s = 0; s < stems; s++) {
        const sRng = rng.fork(0x3ab1 + s * 59);
        const th = (s / stems) * TAU + sRng.range(-0.4, 0.4);
        const rr = prothallusR * sRng.range(0.1, 0.6);
        const base = v3(spot.pos.x + Math.cos(th) * rr, spot.pos.y + 0.001, spot.pos.z + Math.sin(th) * rr);
        const dir = normalize(v3(Math.cos(th) * 0.32, 1, Math.sin(th) * 0.32));
        this.emitSpongeBranch(
          gillsMesh,
          base,
          dir,
          sH * sRng.range(0.5, 0.72),
          prothallusR * sRng.range(0.38, 0.54),
          depth,
          sRng,
          colPodetium,
          colTip,
          flex,
          tier,
        );
        this.stats.fruitingBodies++;
        this.emitTube(
          stipeMesh,
          growCurve(base, dir, anyPerpendicular(dir), sH * 0.2, 3, () => ({})),
          (t) => prothallusR * lerp1(0.5, 0.34, t),
          5,
          (t) => mixRgb(colBase, colPodetium, 0.3 + 0.4 * t),
          0,
          flex * 0.8,
          0.9,
          0.24,
        );
      }
    }
  }

  // ===========================================================================
  // 16. PENDULOUS BEARD LICHEN (Usnea barbata)
  // ===========================================================================
  private buildBeardLichen(
    tier: number,
    myceliumMesh: PartMesh,
    stipeMesh: PartMesh,
    gillsMesh: PartMesh,
  ): void {
    this.sideAnchors = true;
    const p = this.p;
    const colCortex = hexToLinearRgb(p.hueCap);
    const colMedulla = hexToLinearRgb(p.hueOrnament);
    const colBark = hexToLinearRgb(p.hueStipe);
    const colFibril = hexToLinearRgb(p.hueSpore);

    const H = Math.max(0.1, p.fruitingHeight);
    const spots = this.specimenSpots(Math.max(1, Math.round(p.specimenCount / 4)), p.colonySpread * 0.6);
    const flex = 0.34 * p.swayCompliance;

    for (const spot of spots) {
      const rng = spot.rng;
      // Supporting twig spanning the anchor point.
      const twigLen = p.colonySpread * 1.4;
      const twigDir = v3(Math.cos(spot.yaw), 0.06, Math.sin(spot.yaw));
      const twig = growCurve(
        addScaled(spot.pos, twigDir, -twigLen * 0.5),
        normalize(twigDir),
        anyPerpendicular(twigDir),
        twigLen,
        tier >= 3 ? 12 : 8,
        (t0, t1) => ({ pitch: Math.sin(t0 * 3.6) * 0.06 * (t1 - t0) * 4 }),
      );
      this.emitTube(
        myceliumMesh,
        twig,
        (t) => twigLen * 0.018 * (0.7 + 0.5 * Math.sin(t * Math.PI)),
        tier >= 3 ? 12 : 8,
        (t) => mixRgb(mixRgb(colBark, colCortex, 0.15), hexToLinearRgb('#2a2119'), 0.45 + 0.2 * Math.sin(t * 9)),
        0,
        0.02,
        0.86,
        0.2,
        (t, th) => 1 + 0.12 * Math.sin(th * 6 + t * 8),
      );

      const strandCount = clamp(Math.round(p.specimenCount), 2, 40);
      for (let k = 0; k < strandCount; k++) {
        const sRng = rng.fork(0x6d1a + k * 83);
        const at = sRng.range(0.12, 0.88);
        const fr = twig.atT(at);
        const anchor = addScaled(fr.pos, v3(0, -twigLen * 0.014, 0), 1);
        const outBias = sRng.range(0.1, 0.5);
        const startDir = normalize(v3(Math.cos(sRng.range(0, TAU)) * outBias, -1, Math.sin(sRng.range(0, TAU)) * outBias));
        const len = H * sRng.range(0.45, 1.0) * spot.scale;
        const rad = Math.max(0.0012, p.capDiameter * 0.5 * sRng.range(0.7, 1.4));

        const strand = growCurve(anchor, startDir, anyPerpendicular(startDir), len, tier >= 3 ? 10 : 6, (t0, t1) => ({
          gravity: 0.16 * (t1 - t0) * (0.6 + t0),
          yaw: Math.sin(t0 * 5.4 + k) * 0.05,
          pitch: Math.cos(t0 * 6.1 + k) * 0.04,
        }));
        this.emitTube(
          stipeMesh,
          strand,
          (t) => rad * (1 - 0.45 * t) * (1 + 0.2 * Math.sin(t * 9 + k)),
          tier >= 3 ? 8 : 5,
          (t) => mixRgb(mixRgb(colCortex, colMedulla, 0.2 + 0.5 * t), colFibril, 0.08 * Math.sin(t * 12)),
          flex * 0.4,
          flex * 1.2,
          0.86,
          0.34,
          (t, th) => 1 + 0.22 * Math.sin(th * 4 + t * 7) + 0.1 * Math.cos(th * 7),
        );
        this.stats.fruitingBodies++;

        // Lateral fibril lace — short perpendicular branchlets along the medulla.
        const fibrils = Math.round((tier >= 3 ? 16 : 9) * p.gillDensity);
        for (let f = 0; f < fibrils; f++) {
          const fRng = sRng.fork(0x2a19 + f * 37);
          const t = fRng.range(0.12, 0.96);
          const sf = strand.atT(t);
          const az = fRng.range(0, TAU);
          const perp = normalize(
            add(scale(sf.right, Math.cos(az) * 0.8), scale(sf.up, Math.sin(az) * 0.8)),
          );
          const fd = normalize(add(perp, scale(sf.dir, -0.35)));
          const flen = len * fRng.range(0.08, 0.2);
          const fc = growCurve(sf.pos, fd, anyPerpendicular(fd), flen, 3, () => ({ gravity: 0.1 }));
          this.emitTube(
            gillsMesh,
            fc,
            (tt) => rad * fRng.range(0.16, 0.3) * (1 - 0.5 * tt),
            4,
            (tt) => mixRgb(colMedulla, colFibril, 0.2 + 0.6 * tt),
            flex * 0.6,
            flex * 1.6,
            0.9,
            0.3,
          );
          this.stats.gillsOrPores++;
        }
      }
    }
  }

  // ===========================================================================
  // 17. MAP LICHEN CRUST (Rhizocarpon geographicum)
  // ===========================================================================
  private buildMapLichen(
    tier: number,
    myceliumMesh: PartMesh,
    capsMesh: PartMesh,
    ornamentMesh: PartMesh,
  ): void {
    this.sideAnchors = true;
    const p = this.p;
    const colAreola = hexToLinearRgb(p.hueCap);
    const colProthallus = hexToLinearRgb(p.hueOrnament);
    const colApothecia = hexToLinearRgb(p.hueHymenium);
    const colSheen = hexToLinearRgb(p.hueSpore);

    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.002 * p.swayCompliance;
    const cells = clamp(Math.round(2.2 * p.latticeOrder), 3, 9);

    for (const spot of spots) {
      const rng = spot.rng;
      const usableR = 0.5 * Math.max(0.1, this.substrate.params.size);
      const patchR = clamp(
        p.capDiameter * 0.5 * spot.scale * 3.1,
        0.015,
        Math.max(0.02, usableR * 0.62),
      );
      const th = rng.range(0, TAU);
      const cx = spot.pos.x;
      const cz = spot.pos.z;

      // Continuous black prothallus crust underneath the areolae.
      const proPos: V3[][] = [];
      const proCol: RGB[][] = [];
      const proWind: [number, number, number, number][][] = [];
      const proCols = tier >= 3 ? 20 : 12;
      for (let r = 0; r < 3; r++) {
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: [number, number, number, number][] = [];
        for (let c = 0; c <= proCols; c++) {
          const a = (c / proCols) * TAU;
          const rr = patchR * lerp1(0.45, 1.0, r / 2) * (1 + 0.2 * Math.sin(a * 4 + th) + 0.1 * Math.cos(a * 9));
          const x = cx + Math.cos(a) * rr;
          const z = cz + Math.sin(a) * rr;
          const sp = this.surfacePointAt(x, z);
          pRow.push(addScaled(sp.pos, sp.normal, 0.0035 + r * 0.0002));
          cRow.push(mixRgb(colProthallus, colApothecia, 0.25 + 0.2 * Math.sin(a * 6)));
          wRow.push([0, flex, this.colonyPhase, 0]);
        }
        proPos.push(pRow);
        proCol.push(cRow);
        proWind.push(wRow);
      }
      this.emitGrid(myceliumMesh, proPos, proCol, proWind, 0.95, 0.1, true, 0);

      // Mosaic areolae plates — each a slightly domed polygon of the crust.
      for (let i = 0; i < cells; i++) {
        for (let j = 0; j < cells; j++) {
          const cRng = rng.fork(0x81c7 + i * 131 + j * 37);
          const gx = (i + 0.5) / cells * 2 - 1;
          const gz = (j + 0.5) / cells * 2 - 1;
          const rad = Math.hypot(gx, gz);
          if (rad > 1.02) continue;
          if (cRng.next() < 0.16) continue; // natural gaps between parcels
          const rot = th + cRng.range(-0.2, 0.2);
          const x = cx + (gx * Math.cos(rot) - gz * Math.sin(rot)) * patchR;
          const z = cz + (gx * Math.sin(rot) + gz * Math.cos(rot)) * patchR;
          const size = (patchR / cells) * cRng.range(0.72, 0.98);
          const corners = 5 + cRng.int(3);
          const mapHue = cRng.next();
          const base =
            mapHue < 0.42
              ? colAreola
              : mapHue < 0.7
                ? mixRgb(colAreola, colSheen, 0.3)
                : mapHue < 0.88
                  ? mixRgb(colAreola, rgb(0.42, 0.44, 0.16), 0.45)
                  : mixRgb(colSheen, colAreola, 0.4);
          const margin = mixRgb(base, colProthallus, 0.55);
          const domeH = size * (0.3 + 0.22 * p.capCurvature);

          // Outer skirt ring lying on the prothallus, then a raised plate rim
          // and an apex — a solid areola parcel with a dark fracture margin.
          const skirt: number[] = [];
          const rimRing: number[] = [];
          for (let c = 0; c < corners; c++) {
            const a = (c / corners) * TAU + (cRng.next() - 0.5) * 0.18;
            const jitter = cRng.range(0.88, 1.06);
            const ox = x + Math.cos(a) * size * 1.06 * jitter;
            const oz = z + Math.sin(a) * size * 1.06 * jitter;
            const spO = this.surfacePointAt(ox, oz);
            skirt.push(
              capsMesh.addVertex({
                ...addScaled(spO.pos, spO.normal, 0.0035),
                color: margin,
                nx: spO.normal.x,
                ny: spO.normal.y,
                nz: spO.normal.z,
                wind: [0, flex, this.colonyPhase, 0],
                pivot: this.groundOrigin,
                roughness: 0.95,
                translucency: 0.1,
                anatomyLevel: 2,
              }),
            );
            const ix = x + Math.cos(a) * size * jitter * 0.82;
            const iz = z + Math.sin(a) * size * jitter * 0.82;
            const spI = this.surfacePointAt(ix, iz);
            rimRing.push(
              capsMesh.addVertex({
                ...addScaled(spI.pos, spI.normal, 0.0035 + domeH * 0.45),
                color: base,
                nx: spI.normal.x,
                ny: spI.normal.y,
                nz: spI.normal.z,
                wind: [0, flex, this.colonyPhase, 0],
                pivot: this.groundOrigin,
                roughness: 0.95,
                translucency: 0.12,
                anatomyLevel: 2,
              }),
            );
          }
          const spC = this.surfacePointAt(x, z);
          const apex = capsMesh.addVertex({
            ...addScaled(spC.pos, spC.normal, 0.0035 + domeH),
            color: mixRgb(base, colSheen, 0.18),
            nx: spC.normal.x,
            ny: spC.normal.y,
            nz: spC.normal.z,
            wind: [0, flex, this.colonyPhase, 0],
            pivot: this.groundOrigin,
            roughness: 0.9,
            translucency: 0.12,
            anatomyLevel: 2,
          });
          for (let c = 0; c < corners; c++) {
            const c1 = (c + 1) % corners;
            capsMesh.addQuad(skirt[c], skirt[c1], rimRing[c1], rimRing[c]);
            capsMesh.addTri(rimRing[c], rimRing[c1], apex);
          }
          this.stats.ornaments++;
        }
      }
      this.stats.caps++;
      this.stats.fruitingBodies++;

      // Black apothecial discs with pale margins.
      const apothecia = Math.round((tier >= 3 ? 9 : 5) * p.ornamentAbundance);
      for (let k = 0; k < apothecia; k++) {
        const aRng = rng.fork(0x4d2b + k * 53);
        const aAng = aRng.range(0, TAU);
        const aRad = patchR * aRng.range(0.15, 0.85);
        const x = cx + Math.cos(aAng) * aRad;
        const z = cz + Math.sin(aAng) * aRad;
        const sp = this.surfacePointAt(x, z);
        const nrm = sp.normal;
        const apR = patchR * aRng.range(0.06, 0.13);
        const base = addScaled(sp.pos, nrm, 0.0045);
        const right = anyPerpendicular(nrm);
        const up = normalize(cross(nrm, right));
        const ringPos: V3[][] = [];
        const ringCol: RGB[][] = [];
        const ringWind: [number, number, number, number][][] = [];
        for (let r = 0; r < 3; r++) {
          const pRow: V3[] = [];
          const cRow: RGB[] = [];
          const wRow: [number, number, number, number][] = [];
          for (let c = 0; c <= 12; c++) {
            const a = (c / 12) * TAU;
            const rr = apR * lerp1(1.0, 0.25, r / 2);
            pRow.push(add(base, add(scale(right, Math.cos(a) * rr), scale(up, Math.sin(a) * rr))));
            cRow.push(r === 0 ? mixRgb(colApothecia, colSheen, 0.45) : mixRgb(colApothecia, colProthallus, 0.4));
            wRow.push([0, flex, this.colonyPhase, 0]);
          }
          ringPos.push(pRow);
          ringCol.push(cRow);
          ringWind.push(wRow);
        }
        this.emitGrid(ornamentMesh, ringPos, ringCol, ringWind, 0.6, 0.16, true, 3);
        this.stats.ornaments++;
      }
    }
  }

  // ===========================================================================
  // 18. MARIGOLD SUNBURST LICHEN (Xanthoria parietina)
  // ===========================================================================
  private buildSunburstLichen(
    tier: number,
    myceliumMesh: PartMesh,
    capsMesh: PartMesh,
    ornamentMesh: PartMesh,
  ): void {
    this.sideAnchors = true;
    const p = this.p;
    const colLobe = hexToLinearRgb(p.hueCap);
    const colMargin = hexToLinearRgb(p.hueHymenium);
    const colCup = hexToLinearRgb(p.hueOrnament);
    const colSpore = hexToLinearRgb(p.hueSpore);

    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.008 * p.swayCompliance;

    for (const spot of spots) {
      const rng = spot.rng;
      const rosetteR = Math.max(0.015, p.capDiameter * 0.5 * spot.scale * 1.5);
      const lobes = clamp(Math.round(16 * p.gillDensity), 8, 48);
      const lift = rosetteR * (0.1 + 0.2 * p.capCurvature);

      // Adpressed central areolate patch.
      const cPos: V3[][] = [];
      const cCol: RGB[][] = [];
      const cWind: [number, number, number, number][][] = [];
      for (let r = 0; r < 2; r++) {
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: [number, number, number, number][] = [];
        for (let c = 0; c <= 12; c++) {
          const a = (c / 12) * TAU;
          const rr = rosetteR * (r === 0 ? 0.3 : 0.55) * (1 + 0.16 * Math.sin(a * 5));
          const sp = this.surfacePointAt(spot.pos.x + Math.cos(a) * rr, spot.pos.z + Math.sin(a) * rr);
          pRow.push(addScaled(sp.pos, sp.normal, 0.0035));
          cRow.push(mixRgb(colLobe, colCup, 0.35 + 0.2 * Math.sin(a * 4)));
          wRow.push([0, flex, this.colonyPhase, 0]);
        }
        cPos.push(pRow);
        cCol.push(cRow);
        cWind.push(wRow);
      }
      this.emitGrid(myceliumMesh, cPos, cCol, cWind, 0.86, 0.16, true, 0);

      // Radiating foliose lobes with raised, wavy margins.
      for (let k = 0; k < lobes; k++) {
        const lRng = rng.fork(0x6f13 + k * 61);
        const a = (k / lobes) * TAU + lRng.range(-0.05, 0.05);
        const dir = v3(Math.cos(a), 0, Math.sin(a));
        const perp = v3(-Math.sin(a), 0, Math.cos(a));
        const len = rosetteR * lRng.range(0.7, 1.05);
        const width = rosetteR * lRng.range(0.16, 0.26);
        const rows = tier >= 3 ? 6 : 4;
        const cols = 5;
        const pos: V3[][] = [];
        const colsC: RGB[][] = [];
        const winds: [number, number, number, number][][] = [];
        for (let r = 0; r < rows; r++) {
          const v = r / (rows - 1);
          const pRow: V3[] = [];
          const cRow: RGB[] = [];
          const wRow: [number, number, number, number][] = [];
          for (let c = 0; c < cols; c++) {
            const u = (c / (cols - 1)) * 2 - 1;
            const rr = len * (0.18 + 0.82 * v);
            const halfW = width * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, v * 1.05))) * (1 - 0.25 * v);
            const x = spot.pos.x + dir.x * rr + perp.x * halfW * u;
            const z = spot.pos.z + dir.z * rr + perp.z * halfW * u;
            const sp = this.surfacePointAt(x, z);
            const liftY =
              lift * Math.pow(v, 1.7) * (0.6 + 0.6 * Math.abs(u)) +
              lift * 0.25 * Math.sin(u * 4 + k);
            pRow.push(addScaled(sp.pos, sp.normal, 0.0035 + liftY));
            const margin = Math.abs(u) > 0.6 ? smoothstep(0.6, 1, Math.abs(u)) : 0;
            cRow.push(
              mixRgb(
                mixRgb(colLobe, colMargin, v * 0.3 + 0.1 * Math.sin(k)),
                colSpore,
                margin * 0.35 + smoothstep(0.75, 1, v) * 0.18,
              ),
            );
            wRow.push([v, flex * (0.2 + v), this.colonyPhase, 0]);
          }
          pos.push(pRow);
          colsC.push(cRow);
          winds.push(wRow);
        }
        this.emitGrid(capsMesh, pos, colsC, winds, 0.7, 0.24, false, 2);
        this.stats.ornaments++;
        this.stats.gillsOrPores++;
      }
      this.stats.caps++;
      this.stats.fruitingBodies++;

      // Apothecial cups clustered near the thallus centre.
      const cups = Math.round((tier >= 3 ? 7 : 4) * p.ornamentAbundance);
      for (let k = 0; k < cups; k++) {
        const cupRng = rng.fork(0x9c31 + k * 47);
        const aAng = cupRng.range(0, TAU);
        const aRad = rosetteR * cupRng.range(0.1, 0.45);
        const sp = this.surfacePointAt(
          spot.pos.x + Math.cos(aAng) * aRad,
          spot.pos.z + Math.sin(aAng) * aRad,
        );
        const cupR = rosetteR * cupRng.range(0.1, 0.18);
        const cupH = cupR * 0.55;
        const profile: LathePoint[] = [
          { r: cupR * 0.3, y: 0 },
          { r: cupR * 0.72, y: cupH * 0.4 },
          { r: cupR, y: cupH * 0.86 },
          { r: cupR * 0.92, y: cupH },
          { r: cupR * 0.66, y: cupH * 0.62 },
          { r: cupR * 0.26, y: cupH * 0.2 },
        ];
        this.emitClosedLathe(
          ornamentMesh,
          addScaled(sp.pos, sp.normal, 0.0045),
          profile,
          tier >= 3 ? 18 : 12,
          (t, th) => {
            const inner = t > 0.5;
            const streak = 0.5 + 0.5 * Math.sin(th * 7 + t * 5);
            return inner
              ? mixRgb(colCup, mixRgb(colMargin, colSpore, 0.3), 0.25 + 0.3 * streak)
              : mixRgb(colMargin, colLobe, 0.3 + 0.25 * streak);
          },
          () => flex,
          0.66,
          0.3,
          (t, th) => 1 + 0.1 * Math.sin(th * 5 + 0.6) * smoothstep(0.4, 1, t),
        );
        this.stats.ornaments++;
      }
    }
  }

  // ===========================================================================
  // 19. LAMINATED CYANOBACTERIA STROMATOLITE
  // ===========================================================================
  private buildStromatolite(
    tier: number,
    myceliumMesh: PartMesh,
    capsMesh: PartMesh,
    gillsMesh: PartMesh,
    ornamentMesh: PartMesh,
  ): void {
    const p = this.p;
    const colDome = hexToLinearRgb(p.hueCap);
    const colLamina = hexToLinearRgb(p.hueOrnament);
    const colDeep = hexToLinearRgb(p.hueHymenium);
    const colFilament = hexToLinearRgb(p.hueSpore);

    const H = Math.max(0.03, p.fruitingHeight);
    const domeR = Math.max(0.02, p.capDiameter * 0.5);
    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.004 * p.swayCompliance;
    const layers = clamp(Math.round(2 + p.latticeOrder), 3, 7);
    const glow = clamp(p.bioluminescence, 0, 1);

    for (const spot of spots) {
      const rng = spot.rng;
      const sH = H * spot.scale;
      const sR = domeR * spot.scale;
      const th = spot.yaw;

      for (let l = 0; l < layers; l++) {
        const lr = sR * Math.pow(1 - l / (layers + 0.6), 0.72) * (0.68 + 0.42 * (l / layers));
        const ly = sH * (l / layers) * 0.92;
        const lh = sH * (0.32 + 0.1 * Math.sin(l * 2.1));
        const cells = 5 + l;
        const profile: LathePoint[] = [];
        const steps = tier >= 3 ? 22 : 13;
        for (let i = 0; i <= steps; i++) {
          const s = i / steps;
          // Flat-bottomed convex microbial dome (conical stromatolite growth habit).
          profile.push({
            r: lr * Math.pow(Math.sin(Math.PI * (0.06 + s * 0.92)), 0.62),
            y: ly + lh * s,
          });
        }
        const laminaBand = l % 2 === 0;
        this.emitClosedLathe(
          capsMesh,
          add(spot.pos, v3(Math.cos(th + l) * sR * 0.06, 0, Math.sin(th + l) * sR * 0.06)),
          profile,
          tier >= 3 ? 34 : 20,
          (t, a) => {
            const ripple = 0.5 + 0.5 * Math.sin(t * 16 + a * 3);
            const base = laminaBand ? colDome : mixRgb(colDome, colLamina, 0.6);
            return mixRgb(mixRgb(base, colDeep, 0.22 + 0.2 * ripple), colFilament, 0.08 + 0.16 * glow);
          },
          (t) => flex + 0.01 * t,
          0.9,
          0.26,
          (t, a) => 1 + 0.05 * Math.sin(t * 34 + a * 5) + 0.03 * Math.cos(a * 8 - t * 6),
        );
        this.stats.caps++;
        this.stats.gillsOrPores += cells;
      }
      this.stats.fruitingBodies++;

      // Thin microbial apron fringing the dome foot (a collar, not a sheet).
      const matPos: V3[][] = [];
      const matCol: RGB[][] = [];
      const matWind: [number, number, number, number][][] = [];
      for (let r = 0; r < 2; r++) {
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: [number, number, number, number][] = [];
        for (let c = 0; c <= 16; c++) {
          const a = (c / 16) * TAU;
          const rr = sR * (r === 0 ? 0.94 : 1.2) * (1 + 0.1 * Math.sin(a * 6 + th));
          const x = spot.pos.x + Math.cos(a) * rr;
          const z = spot.pos.z + Math.sin(a) * rr;
          const sp = this.surfacePointAt(x, z);
          pRow.push(addScaled(sp.pos, sp.normal, 0.0035 + r * 0.0002));
          cRow.push(mixRgb(mixRgb(colDeep, colDome, 0.35), colFilament, 0.05));
          wRow.push([0, flex, this.colonyPhase, 0]);
        }
        matPos.push(pRow);
        matCol.push(cRow);
        matWind.push(wRow);
      }
      this.emitGrid(myceliumMesh, matPos, matCol, matWind, 0.94, 0.2, false, 0);

      // Filament turfs standing on the summit.
      const turfs = Math.round((tier >= 3 ? 120 : 54) * p.gillDensity);
      for (let k = 0; k < turfs; k++) {
        const tRng = rng.fork(0x1d77 + k * 41);
        const a = tRng.range(0, TAU);
        const rr = sR * Math.sqrt(tRng.next()) * 0.86;
        const base = v3(
          spot.pos.x + Math.cos(a) * rr,
          spot.pos.y + sH * (0.9 - 0.35 * (rr / sR) * (rr / sR)) + 0.001,
          spot.pos.z + Math.sin(a) * rr,
        );
        const dir = normalize(v3(Math.cos(a) * 0.22, 1, Math.sin(a) * 0.22));
        const len = sH * tRng.range(0.08, 0.22);
        const fil = growCurve(base, dir, anyPerpendicular(dir), len, 3, (t0, t1) => ({
          yaw: Math.sin(t0 * 9 + k) * 0.1 * (t1 - t0) * 4,
        }));
        this.emitTube(
          gillsMesh,
          fil,
          (t) => sR * 0.006 * (1 - 0.55 * t),
          3,
          (t) => mixRgb(colFilament, colDome, 0.3 + 0.4 * t),
          0,
          0.02,
          0.7,
          0.6,
        );
        this.stats.gillsOrPores++;
      }

      // Ochre mineral encrustations & gas bubbles from photosynthetic activity.
      const bubbles = Math.round(10 * p.ornamentAbundance);
      for (let k = 0; k < bubbles; k++) {
        const bRng = rng.fork(0x3f19 + k * 23);
        const a = bRng.range(0, TAU);
        const rr = sR * bRng.range(0.2, 0.95);
        const by = spot.pos.y + sH * bRng.range(0.15, 0.85);
        this.emitClosedOvoid(
          ornamentMesh,
          v3(spot.pos.x + Math.cos(a) * rr, by, spot.pos.z + Math.sin(a) * rr),
          normalize(v3(Math.cos(a), 0.4, Math.sin(a))),
          sR * bRng.range(0.05, 0.11),
          sR * bRng.range(0.04, 0.075),
          6,
          4,
          mixRgb(colLamina, colFilament, 0.3 + 0.3 * glow),
          colFilament,
          0.5,
          0.7,
          [0.4, flex, this.colonyPhase, 0],
        );
        this.stats.ornaments++;
      }
    }
  }

  // ===========================================================================
  // 20. NOSTOC JELLY GLOBULE COLONY (Nostoc commune)
  // ===========================================================================
  private buildNostoc(
    tier: number,
    myceliumMesh: PartMesh,
    capsMesh: PartMesh,
    gillsMesh: PartMesh,
  ): void {
    const p = this.p;
    const colJelly = hexToLinearRgb(p.hueCap);
    const colSheen = hexToLinearRgb(p.hueOrnament);
    const colDeep = hexToLinearRgb(p.hueHymenium);
    const colTrichome = hexToLinearRgb(p.hueSpore);

    const spots = this.specimenSpots(p.specimenCount, p.colonySpread);
    const flex = 0.02 * p.swayCompliance;
    const glow = clamp(p.bioluminescence, 0, 1);

    // Translucent dried-mucilage film connecting the colonies.
    const filmPos: V3[][] = [];
    const filmCol: RGB[][] = [];
    const filmWind: [number, number, number, number][][] = [];
    const filmR = Math.max(0.03, p.colonySpread * 0.72);
    for (let r = 0; r < 2; r++) {
      const pRow: V3[] = [];
      const cRow: RGB[] = [];
      const wRow: [number, number, number, number][] = [];
      for (let c = 0; c <= 22; c++) {
        const a = (c / 22) * TAU;
        const rr = filmR * (r === 0 ? 0.55 : 1.0) * (1 + 0.3 * Math.sin(a * 3.7) + 0.16 * Math.cos(a * 8.1));
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        pRow.push(v3(x, this.groundOffsetAt(x, z) + 0.0035, z));
        cRow.push(mixRgb(mixRgb(colDeep, colJelly, 0.4), colSheen, 0.12 + 0.1 * glow));
        wRow.push([0, flex, this.colonyPhase, 0]);
      }
      filmPos.push(pRow);
      filmCol.push(cRow);
      filmWind.push(wRow);
    }
    this.emitGrid(myceliumMesh, filmPos, filmCol, filmWind, 0.35, 0.8, true, 0);

    for (const spot of spots) {
      const rng = spot.rng;
      const globR = Math.max(0.004, p.capDiameter * 0.5 * spot.scale);
      const blobs = 1 + rng.int(3);
      for (let b = 0; b < blobs; b++) {
        const bRng = rng.fork(0x2b91 + b * 67);
        const off = v3(bRng.range(-0.5, 0.5) * globR, 0, bRng.range(-0.5, 0.5) * globR);
        const br = globR * bRng.range(0.7, 1.25);
        const profile: LathePoint[] = [];
        const steps = tier >= 3 ? 12 : 8;
        for (let i = 0; i <= steps; i++) {
          const s = i / steps;
          // Flattened jelly cushion: wide, low and lumpy.
          profile.push({
            r: br * Math.pow(Math.sin(Math.PI * (0.03 + s * 0.94)), 0.5) * (1 - 0.12 * s),
            y: br * 0.72 * s,
          });
        }
        this.emitClosedLathe(
          capsMesh,
          add(spot.pos, off),
          profile,
          tier >= 3 ? 32 : 20,
          (t, a) => {
            const lump = 0.5 + 0.5 * Math.sin(a * 5 + t * 6);
            return mixRgb(
              mixRgb(mixRgb(colJelly, colDeep, 0.18 * lump), colSheen, 0.2 + 0.2 * t),
              colTrichome,
              0.06 + 0.14 * glow + 0.08 * t,
            );
          },
          (t) => flex + 0.02 * t,
          0.18,
          0.82,
          (t, a) => 1 + 0.16 * Math.sin(a * 6 + t * 4) + 0.09 * Math.cos(a * 11 - t * 7) + 0.05 * Math.sin(t * 15),
        );
        this.stats.caps++;
        this.stats.fruitingBodies++;

        // Coiled trichome filaments looping over the jelly surface.
        const coils = Math.round((tier >= 3 ? 9 : 5) * p.gillDensity);
        for (let k = 0; k < coils; k++) {
          const cRng = bRng.fork(0x5e13 + k * 29);
          const a0 = cRng.range(0, TAU);
          const turns = cRng.range(1.2, 3.4);
          const pts: V3[] = [];
          const segs = 10;
          for (let i = 0; i <= segs; i++) {
            const f = i / segs;
            const a = a0 + f * turns * TAU;
            const rr = br * lerp1(0.2, 0.95, f);
            pts.push(
              v3(
                spot.pos.x + off.x + Math.cos(a) * rr,
                spot.pos.y + br * (0.16 + 0.5 * Math.sin(Math.PI * f) + 0.05 * Math.sin(a * 3)),
                spot.pos.z + off.z + Math.sin(a) * rr,
              ),
            );
          }
          this.emitTube(
            gillsMesh,
            curveFromPoints(pts),
            (t) => br * 0.045 * (1 - 0.25 * t),
            4,
            (t) => mixRgb(colTrichome, colSheen, 0.2 + 0.5 * t),
            0,
            0.03,
            0.5,
            0.7,
          );
          this.stats.gillsOrPores++;
        }
      }
    }
  }

  // ===========================================================================
  // 21. IRIDESCENT BACTERIAL COLONY SWARM
  // ===========================================================================
  private buildBacterialSwarm(
    tier: number,
    myceliumMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
    ornamentMesh: PartMesh,
  ): void {
    const p = this.p;
    const colAgar = hexToLinearRgb(p.hueCap);
    const colColony = hexToLinearRgb(p.hueOrnament);
    const colRing = hexToLinearRgb(p.hueHymenium);
    const colIridescent = hexToLinearRgb(p.hueSpore);
    const colStipe = hexToLinearRgb(p.hueStipe);

    const R = Math.min(
      0.56 * Math.max(0.1, this.substrate.params.size),
      Math.max(0.06, p.colonySpread * 0.85),
    );
    const flex = 0.001 * p.swayCompliance;
    const glow = clamp(p.bioluminescence, 0, 1);

    // Nutrient agar / biofilm substrate disc with a wavy spreading margin.
    const agarPos: V3[][] = [];
    const agarCol: RGB[][] = [];
    const agarWind: [number, number, number, number][][] = [];
    const agarRings = tier >= 3 ? 5 : 3;
    const agarCols = tier >= 3 ? 44 : 26;
    for (let r = 0; r < agarRings; r++) {
      const rf = r / (agarRings - 1);
      const pRow: V3[] = [];
      const cRow: RGB[] = [];
      const wRow: [number, number, number, number][] = [];
      for (let c = 0; c <= agarCols; c++) {
        const a = (c / agarCols) * TAU;
        const rr = R * rf * (1 + 0.12 * Math.sin(a * 5 + 0.4) + 0.06 * Math.cos(a * 11));
        const x = Math.cos(a) * rr;
        const z = Math.sin(a) * rr;
        const swell = Math.sin(Math.PI * rf) * R * 0.006 * p.capCurvature;
        pRow.push(v3(x, this.groundOffsetAt(x, z) + 0.004 + swell, z));
        const ring = 0.5 + 0.5 * Math.sin(rf * 12);
        cRow.push(mixRgb(mixRgb(colAgar, colStipe, 0.18 + 0.12 * ring), colIridescent, 0.04 + 0.1 * glow));
        wRow.push([0, flex, this.colonyPhase, 0]);
      }
      agarPos.push(pRow);
      agarCol.push(cRow);
      agarWind.push(wRow);
    }
    this.emitGrid(myceliumMesh, agarPos, agarCol, agarWind, 0.24, 0.6, true, 0);

    /** One glossy dome colony with concentric growth rings and an iridescent highlight. */
    const emitColony = (mesh: PartMesh, cx: number, cz: number, cRad: number, salt: number): void => {
      const cRng = this.rng.fork(salt);
      const segs = tier >= 3 ? 24 : 14;
      const rings = tier >= 3 ? 6 : 4;
      const rrFrac = Math.min(1, Math.hypot(cx, cz) / Math.max(1e-5, R));
      const agarY =
        this.groundOffsetAt(cx, cz) + 0.0045 + Math.sin(Math.PI * rrFrac) * R * 0.006 * p.capCurvature;
      const base = v3(cx, agarY, cz);
      const ringsIdx: number[][] = [];
      for (let r = 0; r <= rings; r++) {
        const rf = r / rings;
        const row: number[] = [];
        for (let c = 0; c < segs; c++) {
          const a = (c / segs) * TAU;
          const lobed = 1 + 0.1 * Math.sin(a * 5 + salt) + 0.05 * Math.cos(a * 9 - salt);
          const rr = cRad * rf * lobed;
          const y = base.y + cRad * 1.05 * Math.sqrt(Math.max(0, 1 - rf * rf)) * (0.85 + 0.3 * p.capCurvature);
          const ring = 0.5 + 0.5 * Math.sin(rf * 9 + a * 2);
          row.push(
            mesh.addVertex({
              x: cx + Math.cos(a) * rr,
              y,
              z: cz + Math.sin(a) * rr,
              nx: Math.cos(a) * rf,
              ny: 0.7,
              nz: Math.sin(a) * rf,
              u: c / segs,
              v: rf,
              color: mixRgb(
                mixRgb(mixRgb(colColony, colRing, 0.35 * ring), colIridescent, 0.18 + 0.25 * glow),
                colAgar,
                rf * 0.35,
              ),
              wind: [0, flex, this.colonyPhase, 0],
              pivot: this.groundOrigin,
              roughness: 0.12,
              translucency: 0.5,
              detailMetric: rf,
              anatomyLevel: 3,
            }),
          );
        }
        ringsIdx.push(row);
      }
      for (let r = 0; r < rings; r++) {
        for (let c = 0; c < segs; c++) {
          const c1 = (c + 1) % segs;
          mesh.addQuad(ringsIdx[r][c], ringsIdx[r + 1][c], ringsIdx[r + 1][c1], ringsIdx[r][c1]);
        }
      }
      const apex = mesh.addVertex({
        x: cx,
        y: base.y + cRad * 1.15 * (0.85 + 0.3 * p.capCurvature),
        z: cz,
        nx: 0,
        ny: 1,
        nz: 0,
        u: 0.5,
        v: 1,
        color: mixRgb(colColony, colIridescent, 0.4 + 0.3 * glow),
        wind: [0, flex, this.colonyPhase, 0],
        pivot: this.groundOrigin,
        roughness: 0.1,
        translucency: 0.62,
        detailMetric: 1,
        anatomyLevel: 3,
      });
      for (let c = 0; c < segs; c++) {
        mesh.addTri(ringsIdx[rings][c], ringsIdx[rings][(c + 1) % segs], apex);
      }
      this.stats.caps++;
      this.stats.fruitingBodies++;
    };

    const colonies = clamp(Math.round(p.specimenCount), 6, 90);
    for (let k = 0; k < colonies; k++) {
      const cRng = this.rng.fork(0x77d1 + k * 89);
      const a = cRng.range(0, TAU);
      const rr = R * 0.86 * Math.sqrt(cRng.next());
      const cx = Math.cos(a) * rr;
      const cz = Math.sin(a) * rr;
      const cRad = Math.max(0.0035, R * cRng.range(0.06, 0.2));
      emitColony(capsMesh, cx, cz, cRad, 0x1b2c + k * 13);

      // Satellite micro-colonies orbiting larger colonies.
      if (cRad > R * 0.09) {
        const sats = 2 + cRng.int(4);
        for (let s = 0; s < sats; s++) {
          const sRng = cRng.fork(0x3c7a + s * 19);
          const sa = sRng.range(0, TAU);
          const sr = cRad * sRng.range(1.2, 2.6);
          emitColony(
            ornamentMesh,
            cx + Math.cos(sa) * sr,
            cz + Math.sin(sa) * sr,
            Math.max(0.0012, cRad * sRng.range(0.1, 0.26)),
            0x5d31 + k * 7 + s * 97,
          );
          this.stats.ornaments++;
        }

        // Swarm tendrils creeping away from the mother colony.
        const tendrils = Math.round(5 * p.gillDensity);
        for (let t = 0; t < tendrils; t++) {
          const tRng = cRng.fork(0x6e21 + t * 53);
          const ta = tRng.range(0, TAU);
          const pts: V3[] = [];
          for (let i = 0; i <= 6; i++) {
            const f = i / 6;
            const wob = Math.sin(f * 6 + t) * cRad * 0.4;
            const px = cx + Math.cos(ta) * (cRad + R * 0.16 * f) + Math.cos(ta + 1.57) * wob;
            const pz = cz + Math.sin(ta) * (cRad + R * 0.16 * f) + Math.sin(ta + 1.57) * wob;
            pts.push(v3(px, this.groundOffsetAt(px, pz) + 0.0045, pz));
          }
          this.emitTube(
            stipeMesh,
            curveFromPoints(pts),
            (t2) => cRad * 0.1 * (1 - 0.6 * t2),
            4,
            (t2) => mixRgb(colColony, colIridescent, 0.2 + 0.6 * t2 + 0.1 * glow),
            0,
            0.01,
            0.2,
            0.55,
          );
          this.stats.gillsOrPores++;
        }
      }
    }

    // Surface sheen flecks: individual micro-colony specular beads.
    const beads = Math.round((tier >= 3 ? 120 : 54) * p.ornamentAbundance);
    for (let k = 0; k < beads; k++) {
      const bRng = this.rng.fork(0x1a3d + k * 71);
      const a = bRng.range(0, TAU);
      const rr = R * 0.95 * Math.sqrt(bRng.next());
      const cx = Math.cos(a) * rr;
      const cz = Math.sin(a) * rr;
      this.emitClosedOvoid(
        ornamentMesh,
        v3(cx, this.groundOffsetAt(cx, cz) + 0.0045, cz),
        UP,
        R * bRng.range(0.012, 0.03),
        R * bRng.range(0.008, 0.02),
        6,
        3,
        mixRgb(colIridescent, colColony, 0.3),
        colRing,
        0.14,
        0.7,
        [0, flex, this.colonyPhase, 0],
      );
      this.stats.ornaments++;
    }
  }
}
