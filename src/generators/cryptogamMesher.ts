/**
 * Procedural 3D Cryptogam & Microbe Mesher (`CryptogamMesher`).
 *
 * Sculptural companion to `FungiMesher`, carrying the spore-bearing lineage down
 * the evolutionary ladder. Every species drives four anatomical PartMeshes
 * (`holdfast` / `stipe` / `caps` / `hymenium`) so the Outliner, visibility grid,
 * display modes and exporters work exactly as they do for macrofungi.
 *
 *   LICHENS — fungus + photobiont symbioses (9)
 *     1. `cladonia_rangiferina`  — Reindeer lichen: welded dichotomous, watertight,
 *                                  sponge-tipped hollow cups (closed 2-manifold, V − E + F = 2)
 *     2. `usnea_barbata`         — Beard lichen: terete branches with a pale central axis
 *                                  cord, sorediate fibril veil & ciliate disc apothecia
 *     3. `xanthoria_parietina`   — Sunburst orange foliose rosette, layered lobed rays &
 *                                  cupped orange apothecia with thalline margins
 *     4. `cetraria_islandica`    — Iceland moss: upright channeled strap blades with a
 *                                  marginal ciliate fringe & chestnut pycnidia
 *     5. `physcia_stellaris`     — Narrow-rayed grey star rosette with pruinose soredia
 *     6. `parmelia_sulcata`      — Hammered shield lichen: reticulate crack network with
 *                                  raised white maculae & brown laminal apothecia
 *     7. `lobaria_pulmonaria`    — Lungwort: inflated thallus, alveolar reticulate ridges,
 *                                  tomentose underside & marginal sorediate lips
 *     8. `peltigera_canina`      — Felt pelt: broad rounded lobes, dark under-veins and
 *                                  erect saddle apothecia on reflexed lobe tips
 *     9. `graphis_scripta`       — Script lichen: pale endophloeic crust scored with
 *                                  black branching lirellae (raised, slit-like fruits)
 *
 *   BACTERIA & CYANOBACTERIA (5)
 *    10. `nostoc_commune`        — Star jelly: writhing olive gelatinous lobes & chains
 *    11. `oscillatoria_princeps` — Swaying cyanobacterial filament turf with hormogonia
 *    12. `thermus_aquaticus`     — Stepped hot-spring sinter terraces with rust mats
 *    13. `halobacterium_salinarum` — Cubic halite crystals in a rose brine bloom
 *    14. `bacillus_subtilis`     — Wrinkled dendritic spreading pellicle with iridescent sheen
 *
 *   PRIMITIVE EUKARYOTES, DIATOMS & VIRIONS (4)
 *    15. `trentepohlia_aurea`    — Golden-orange felted algal crust & erect sporangiophores
 *    16. `chaetoceros_diatom`    — Glassy silica frustule chain with long setae spines
 *    17. `t4_bacteriophage`      — Icosahedral capsid, contractile sheath, baseplate & fibres
 *    18. `slime_mold_physarum`   — Plasmodial vein network & stalked sporangia
 *
 * Every cortex, disc, frustule valve, crystal face and pellicle fold is an explicit
 * closed shell; fruticose / foliose / terete / filamentous organs are drawn with the
 * closed tube & ovoid primitives so caps, gills and ornaments form watertight volumes.
 * Wind is a unified isometric SO(3) Rodrigues kernel about `groundOrigin`: crustose
 * lichens, sinter and crystals stay rigid while beard strands, straps, filaments,
 * awns and sporangia sway.
 */

import {
  CurveLine,
  DEG2RAD,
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
  growCurve,
  hexToLinearRgb,
  lengthSq,
  lerp1,
  lerp as lerpV3,
  mixRgb,
  normalize,
  projectOnPlane,
  saturate,
  scale,
  smoothstep,
  sub,
  v3,
} from '../core/math';
import { PartMesh } from '../core/mesh';
import { fbm3 } from '../core/noise';
import { Random } from '../core/random';
import {
  WeldedMeshConfig,
  WeldedMesher,
  WeldedNode,
  WeldedStem,
  validateWeldedManifold,
} from '../core/weldedManifold';
import { HostSubstrate } from '../substrates/substrate';
import { CryptogamParams } from './cryptogamParams';

export interface CryptogamStats {
  /** Radices — holdfast lobes, colonies, islands or crystal seeds. */
  holdings: number;
  /** Fruticose stands, straps, branches, filaments, crystals or virions. */
  stands: number;
  /** Apothecia, perithecia, cups, sporangia, discs, plaques or capsids. */
  fruitingBodies: number;
  /** Lobes, rays, cilia, setae, fibrils, gems or spines. */
  organs: number;
  weldedJunctions: number;
  closedManifold: boolean;
}

export interface BuiltCryptogam {
  parts: PartMesh[];
  stats: CryptogamStats;
}

type WindVec = [number, number, number, number];

const SPECIES_GENITIVE: Record<string, string> = {
  cladonia_rangiferina: 'Reindeer Lichen',
  usnea_barbata: 'Beard Lichen',
  xanthoria_parietina: 'Sunburst Lichen',
  cetraria_islandica: 'Iceland Moss Lichen',
  physcia_stellaris: 'Star Rosette Lichen',
  parmelia_sulcata: 'Hammered Shield Lichen',
  lobaria_pulmonaria: 'Lungwort Lichen',
  peltigera_canina: 'Felt Pelt Lichen',
  graphis_scripta: 'Script Lichen',
  nostoc_commune: 'Star Jelly Cyanobacterium',
  oscillatoria_princeps: 'Oscillatoria Cyanobacterium',
  thermus_aquaticus: 'Hot-Spring Sinter Terrace',
  halobacterium_salinarum: 'Rose Brine Salt Bloom',
  bacillus_subtilis: 'Pellicle Colony',
  trentepohlia_aurea: 'Gold Felt Algal Crust',
  chaetoceros_diatom: 'Silica Diatom Chain',
  t4_bacteriophage: 'T4 Bacteriophage Virion',
  slime_mold_physarum: 'Plasmodial Slime Mould',
};

export class CryptogamMesher {
  private readonly p: CryptogamParams;
  private readonly rng: Random;
  private readonly substrate: HostSubstrate;
  private readonly colonyPhase: number;
  private groundOrigin: V3 = v3(0, 0, 0);
  private nextStemId = 1;
  private stats: CryptogamStats = {
    holdings: 0,
    stands: 0,
    fruitingBodies: 0,
    organs: 0,
    weldedJunctions: 0,
    closedManifold: true,
  };

  constructor(params: CryptogamParams, seed: number, substrate: HostSubstrate) {
    this.p = params;
    this.rng = new Random((seed ^ 0x7c19e3b5) >>> 0);
    this.substrate = substrate;
    this.colonyPhase = this.rng.range(0.05, 0.12);
  }

  // ---------------------------------------------------------------------------
  // Build dispatch
  // ---------------------------------------------------------------------------

  build(layerId: string): BuiltCryptogam {
    const p = this.p;
    const tier = clamp(Math.round(p.detailTier), 1, 4);
    const label = SPECIES_GENITIVE[p.species] ?? 'Cryptogam';

    const holdfastMesh = new PartMesh(`${layerId}:holdfast`, `${label} · Holdfast & Substrate`, 'botanical', layerId, 'roots', p.hueHoldfast);
    const stipeMesh = new PartMesh(`${layerId}:stipe`, `${label} · Stalks & Axis`, 'botanical', layerId, 'tussock', p.hueHoldfast);
    const capsMesh = new PartMesh(`${layerId}:caps`, `${label} · Thallus & Body`, 'botanical', layerId, 'leaf', p.huePrimary);
    const hymeniumMesh = new PartMesh(`${layerId}:hymenium`, `${label} · Fruiting & Ornament`, 'botanical', layerId, 'sparkles', p.hueAccent);

    this.groundOrigin = clone(this.substrate.sampleSurface(0.5, 0.5).pos);

    switch (p.species) {
      case 'cladonia_rangiferina':
        this.buildCladoniaRangiferina(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'usnea_barbata':
        this.buildUsneaBarbata(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'xanthoria_parietina':
        this.buildFolioseRosette(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh, 'xanthoria');
        break;
      case 'cetraria_islandica':
        this.buildCetrariaIslandica(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'physcia_stellaris':
        this.buildFolioseRosette(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh, 'physcia');
        break;
      case 'parmelia_sulcata':
        this.buildParmeliaSulcata(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'lobaria_pulmonaria':
        this.buildLobariaPulmonaria(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'peltigera_canina':
        this.buildPeltigeraCanina(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'graphis_scripta':
        this.buildGraphisScripta(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'nostoc_commune':
        this.buildNostocCommune(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'oscillatoria_princeps':
        this.buildOscillatoriaPrinceps(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'thermus_aquaticus':
        this.buildThermusAquaticus(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'halobacterium_salinarum':
        this.buildHalobacteriumSalinarum(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'bacillus_subtilis':
        this.buildBacillusSubtilis(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'trentepohlia_aurea':
        this.buildTrentepohliaAurea(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'chaetoceros_diatom':
        this.buildChaetocerosDiatom(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 't4_bacteriophage':
        this.buildT4Bacteriophage(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
      case 'slime_mold_physarum':
        this.buildSlimeMoldPhysarum(tier, holdfastMesh, stipeMesh, capsMesh, hymeniumMesh);
        break;
    }

    holdfastMesh.metaLabel = `${this.stats.holdings} anchors`;
    stipeMesh.metaLabel = `${this.stats.stands} stands`;
    capsMesh.metaLabel = `${this.stats.fruitingBodies} fruiting bodies`;
    hymeniumMesh.metaLabel = `${this.stats.organs.toLocaleString('en-US')} organs`;

    return {
      parts: [holdfastMesh, stipeMesh, capsMesh, hymeniumMesh],
      stats: this.stats,
    };
  }

  // ---------------------------------------------------------------------------
  // Layout & wind helpers
  // ---------------------------------------------------------------------------

  private layoutColony(reach: number, siteCount?: number): { pos: V3; yaw: number; scale: number; idx: number }[] {
    const p = this.p;
    const count = Math.max(1, Math.round(siteCount ?? p.colonyCount));
    const S = Math.max(0.3, this.substrate.params.size);
    const sites: { pos: V3; yaw: number; scale: number; idx: number }[] = [];
    for (let i = 0; i < count; i++) {
      const sRng = this.rng.fork(0x6a20 + i * 83);
      const az = i * GOLDEN_ANGLE + sRng.range(-0.3, 0.3);
      const rr = count === 1 ? 0 : reach * Math.sqrt((i + 0.5) / count) * sRng.vary(1.0, 0.24);
      const dx = Math.cos(az) * rr;
      const dz = Math.sin(az) * rr;
      const u = clamp(0.5 + dx / (2.3 * S), 0.05, 0.95);
      const v = clamp(0.5 + dz / (2.3 * S), 0.05, 0.95);
      const gp = this.substrate.sampleSurface(u, v).pos;
      sites.push({
        pos: v3(gp.x, gp.y + 0.0015, gp.z),
        yaw: sRng.range(0, TAU),
        scale: count === 1 ? 1.0 : sRng.vary(1.0, 0.24),
        idx: i,
      });
    }
    return sites;
  }

  /** Height-factored wind flex: 0 at the crust anchor → tipGain at the organ apex. */
  private evalFlex(pos: V3, H: number, tipGain: number): number {
    const h01 = saturate((pos.y - this.groundOrigin.y) / Math.max(0.02, H));
    return smoothstep(0.02, 0.16, h01) * Math.pow(h01, 1.4) * tipGain;
  }

  /** Colony scatter reach multiplier from host substrate footprint. */
  private siteScale(): number {
    return clamp(Math.sqrt(Math.max(0.3, this.substrate.params.size)) * 0.8, 0.7, 1.5);
  }

  /** Rigid wind vector for crustose / crystalline organs (micro-quiver only). */
  private rigidWind(h01: number): WindVec {
    return [saturate(h01), this.p.windSway * 0.02 * saturate(h01), this.colonyPhase, 0];
  }

  // ---------------------------------------------------------------------------
  // 1. REINDEER LICHEN — welded dichotomous hollow cups (closed 2-manifold)
  // ---------------------------------------------------------------------------

  private buildCladoniaRangiferina(
    tier: number,
    holdfastMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colThallus = hexToLinearRgb(p.huePrimary);
    const colHi = hexToLinearRgb(p.hueAccent);
    const colCortex = hexToLinearRgb(p.huePolyp);
    const colMedulla = hexToLinearRgb(p.hueSecondary);

    const H = Math.max(0.03, p.colonyHeight);
    const swayGain = 0.34 * p.windSway;
    const tierF = tier >= 3;
    const maxOrder = clamp(Math.round(p.branchOrder), 1, 3);

    const cfg: WeldedMeshConfig = {
      trunkRadialSegments: tierF ? 14 : 10,
      minRadialSegments: tierF ? 8 : 6,
      collarScale: 1.18,
      collarLength: 1.0,
      collarRings: tierF ? 2 : 1,
      collarFillet: 0.8,
      collarMitre: 0.5,
      minRadius: 0.0022,
      capTips: true,
    };

    // Podetia = hollow upright stalks. Thick waxy cortex, slightly spongy medulla.
    const makeStand = (
      origin: V3,
      dir0: V3,
      len: number,
      r0: number,
      r1: number,
      level: number,
      seedOff: number,
    ): WeldedStem => {
      const nRng = this.rng.fork(seedOff);
      const steps = Math.max(5, Math.round(len / Math.max(0.008, H * 0.1)));
      const nodes: WeldedNode[] = [];
      let pos = clone(origin);
      let dir = normalize(dir0);
      let right = anyPerpendicular(dir);
      const ds = len / steps;
      let sAcc = 0;
      for (let i = 0; i <= steps; i++) {
        nodes.push({ pos: clone(pos), dir: clone(dir), right: clone(right), s: sAcc });
        if (i < steps) {
          pos = addScaled(pos, dir, ds);
          sAcc += ds;
          const wobble = nRng.range(-0.16, 0.16);
          const nextDir = normalize(
            add(dir, add(scale(UP, 0.06 / steps), add(scale(right, wobble / steps), scale(anyPerpendicular(dir), wobble * 0.4 / steps)))),
          );
          right = projectOnPlane(right, nextDir);
          right = lengthSq(right) > 1e-9 ? normalize(right) : anyPerpendicular(nextDir);
          dir = nextDir;
        }
      }
      const realLen = nodes[nodes.length - 1].s;
      const stem: WeldedStem = {
        id: this.nextStemId++,
        level,
        role: 'shoot',
        parent: null,
        attach: level === 0 ? 'root' : 'fork',
        attachS: 0,
        attachDir: clone(nodes[0].dir),
        nodes,
        length: realLen,
        children: [],
        forks: [],
        dropped: false,
        radiusDrop: 1,
        windowCols: 2,
        minRing: level === 0 ? cfg.trunkRadialSegments : tierF ? 9 : 7,
        ringSpacing: clamp(r0 * 0.65, 0.006, 0.02),
        baseRadiusAt: (sVal: number) => {
          const z = clamp(sVal / Math.max(1e-5, realLen), 0, 1);
          return Math.max(cfg.minRadius, lerp1(r0, r1, Math.pow(z, 0.85)));
        },
        profileFactor: (sVal: number, th: number) => {
          const z = clamp(sVal / Math.max(1e-5, realLen), 0, 1);
          // Spongy-reticulate reindeer podetia: fine areolate pitting, no spines.
          const pit = fbm3(Math.cos(th) * 3.1, z * realLen * 55.0, Math.sin(th) * 3.1, seedOff & 0xffff, 2);
          return 1 + 0.06 * pit + 0.03 * p.ruffleWave * Math.cos(th * 7 + z * 5.0);
        },
        styleAt: (sVal: number, _th: number, pos2: V3, _dir: V3, isJunc: boolean) => {
          const z = clamp(sVal / Math.max(1e-5, realLen), 0, 1);
          const h01 = saturate((pos2.y - this.groundOrigin.y) / H);
          let col = mixRgb(colBase, colThallus, smoothstep(0.0, 0.16, h01));
          col = mixRgb(col, colCortex, 0.18 + 0.22 * smoothstep(0.3, 0.9, z));
          col = mixRgb(col, colHi, smoothstep(0.72, 1.0, z) * 0.4);
          return {
            color: col,
            roughness: 0.66,
            translucency: Math.max(0.25, p.translucency * 0.7),
            detailMetric: isJunc ? 0.95 : 0.4 + 0.3 * z,
            anatomyLevel: level + 1,
            wind: [h01, this.evalFlex(pos2, H, swayGain), this.colonyPhase, 0],
            pivot: this.groundOrigin,
          };
        },
      };
      return stem;
    };

    const roots: WeldedStem[] = [];
    const allStands: WeldedStem[] = [];
    const sites = this.layoutColony(0.26 * p.canopySpread * this.siteScale());
    for (const site of sites) {
      const sRng = this.rng.fork(0xc100 + site.idx * 59);
      const h = H * site.scale * sRng.vary(1.0, 0.14);
      const lean = p.windLeanDeg * DEG2RAD * 0.4 + sRng.range(-0.05, 0.05);
      const leanDir = normalize(v3(Math.cos(site.yaw + 0.9), 0, Math.sin(site.yaw + 0.9)));
      const dir0 = normalize(add(scale(UP, Math.cos(lean)), scale(leanDir, Math.sin(lean))));
      const r0 = Math.max(0.0032, h * 0.078);
      // Each thallus is a clump of 2–4 podetia so the stand reads as a cushion.
      const nCulms = tier >= 3 ? 5 : tier >= 2 ? 4 : 3;
      for (let c = 0; c < nCulms; c++) {
        const cRng = sRng.fork(0xc180 + c * 31);
        const off = v3(cRng.range(-0.012, 0.012) * site.scale, 0, cRng.range(-0.012, 0.012) * site.scale);
        const culmH = h * cRng.vary(1.0, 0.16);
        const cDir = normalize(add(dir0, v3(cRng.range(-0.22, 0.22), 0.18, cRng.range(-0.22, 0.22))));
        const root = makeStand(add(site.pos, off), cDir, culmH, r0, r0 * 0.72, 0, 0xc200 + site.idx * 71 + c * 13);
        roots.push(root);
        allStands.push(root);

        // Dichotomous (and, at order 3, trichotomous) forks at each tip.
        let level1: WeldedStem[] = [root];
        for (let lv = 1; lv <= maxOrder; lv++) {
          const next: WeldedStem[] = [];
          for (const par of level1) {
            const tip = par.nodes[par.nodes.length - 1];
            const nFork = lv === 1 && maxOrder >= 3 && par === level1[0] ? 3 : 2;
            const azBase = sRng.range(0, TAU);
            for (let f = 0; f < nFork; f++) {
              const az = azBase + (f / nFork) * TAU;
              const outward = v3(Math.cos(az), 0, Math.sin(az));
              const spread = 0.36 + 0.16 * p.canopySpread;
              const fDir = normalize(add(scale(tip.dir, 0.92), scale(outward, spread)));
              const fLen = par.length * 0.62 * this.rng.vary(1.0, 0.12);
              const child = makeStand(
                tip.pos,
                fDir,
                fLen,
                Math.max(cfg.minRadius * 1.4, par.baseRadiusAt(par.length) * 0.88),
                par.baseRadiusAt(par.length) * 0.6,
                lv,
                0xc300 + site.idx * 97 + lv * 37 + f * 11 + c * 5,
              );
              child.parent = par;
              child.attachS = par.length;
              par.forks.push(child);
              next.push(child);
              allStands.push(child);
            }
          }
          level1 = next;
          if (level1.length === 0) break;
        }
      }
      this.stats.holdings++;
    }

    const wStats = new WeldedMesher(capsMesh, roots, cfg).build();
    const topo = validateWeldedManifold(capsMesh);
    this.stats.weldedJunctions = wStats.junctions + wStats.forks;
    // A lichen *colony* is a set of independently welded podetia, so the exact
    // invariant is Euler's `V - E + F = 2C` (one closed genus-0 shell per stand).
    this.stats.closedManifold =
      topo.closed &&
      topo.manifold &&
      topo.boundaryEdges === 0 &&
      topo.nonManifoldEdges === 0 &&
      topo.eulerCharacteristic === 2 * topo.components;
    this.stats.stands = allStands.length;

    // Sponge-tipped terminal cups: a closed shell whose inner wall folds back up the
    // tip, leaving the classic reindeer-lichen areolate cup mouth. Rigid with the stalk.
    for (const st of allStands) {
      if (st.level < 1 || st.dropped) continue;
      const tip = st.nodes[st.nodes.length - 1];
      const rTip = st.baseRadiusAt(st.length);
      const h01 = saturate((tip.pos.y - this.groundOrigin.y) / Math.max(0.02, H));
      const flex = this.evalFlex(tip.pos, H, swayGain);
      const cupR = rTip * 4.4;
      const cupRows = [
        { r: 0.55, y: rTip * 0.5, inset: 0 },
        { r: 1.0, y: rTip * 0.9, inset: 0 },
        { r: 0.92, y: rTip * 0.25, inset: 0.35 },
        { r: 0.6, y: rTip * 0.02, inset: 0.6 },
        { r: 0.22, y: -rTip * 0.5, inset: 0.85 },
      ];
      const cols = tierF ? 22 : 15;
      const gridPos: V3[][] = [];
      const gridCol: RGB[][] = [];
      const gridWind: WindVec[][] = [];
      for (const row of cupRows) {
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: WindVec[] = [];
        for (let c = 0; c <= cols; c++) {
          const th = (c / cols) * TAU;
          const areole = 1 + 0.07 * Math.cos(th * 6 + row.y * 900) + 0.04 * Math.cos(th * 13);
          const radial = normalize(add(scale(tip.right, Math.cos(th)), scale(normalize(cross(tip.dir, tip.right)), Math.sin(th))));
          const twist = row.inset * 0.35;
          const ringPt = add(
            add(tip.pos, scale(radial, cupR * row.r * areole)),
            add(scale(tip.dir, row.y), add(scale(tip.right, Math.cos(th + twist) * cupR * row.inset * 0.12), v3(0, 0, 0))),
          );
          pRow.push(ringPt);
          const inner = row.inset > 0.1;
          const col = inner
            ? mixRgb(colMedulla, colHi, 0.35 * row.inset)
            : mixRgb(colThallus, colHi, 0.28 * row.r);
          cRow.push(col);
          wRow.push([h01, flex, this.colonyPhase, 0]);
        }
        gridPos.push(pRow);
        gridCol.push(cRow);
        gridWind.push(wRow);
      }
      this.emitClosedGridShell(hymeniumMesh, gridPos, gridCol, gridWind, 0.7, Math.max(0.3, p.translucency));
      this.stats.fruitingBodies++;
      this.stats.organs += 3;
    }

    // Sorediate granules dusting the cortices & areolate pits on the podetia.
    const nGran = Math.round((tierF ? 90 : 48) * p.vesicleAbundance);
    for (let i = 0; i < nGran; i++) {
      const gRng = this.rng.fork(0xc600 + i * 27);
      const st = allStands[2 + (i % Math.max(1, allStands.length - 2))];
      if (!st || st.dropped || st.length < 1e-4) continue;
      const sf = gRng.range(0.15, 0.95);
      const smp = this.sampleStem(st, st.length * sf);
      const rHere = st.baseRadiusAt(st.length * sf);
      const radial = this.radialAt(smp.right, smp.dir, i * GOLDEN_ANGLE + st.id);
      const base = addScaled(smp.pos, radial, rHere * 0.98);
      const grain = rHere * 0.34 * gRng.vary(1.0, 0.4);
      this.emitClosedOvoid(
        hymeniumMesh,
        base,
        radial,
        grain,
        grain * 0.72,
        4,
        3,
        mixRgb(colHi, colCortex, 0.35),
        colHi,
        0.5,
        0.55,
        [saturate((base.y - this.groundOrigin.y) / H), this.evalFlex(base, H, swayGain), this.colonyPhase, 0],
      );
      this.stats.organs++;
    }
  }

  // ---------------------------------------------------------------------------
  // 2. BEARD LICHEN — pendulous terete branches with a central axis cord
  // ---------------------------------------------------------------------------

  private buildUsneaBarbata(
    tier: number,
    holdfastMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colThallus = hexToLinearRgb(p.huePrimary);
    const colCord = hexToLinearRgb(p.hueAccent);
    const colSoredia = hexToLinearRgb(p.huePolyp);
    const colMedulla = hexToLinearRgb(p.hueSecondary);

    const H = Math.max(0.05, p.colonyHeight);
    const swayGain = 0.62 * p.windSway;
    const tierF = tier >= 3;
    const maxOrder = clamp(Math.round(p.branchOrder) + 1, 2, 3);

    // Anchor crust: a small pad of cortex where the fruticose thallus grips bark.
    const sites = this.layoutColony(0.22 * p.canopySpread * this.siteScale());
    for (const site of sites) {
      const aRng = this.rng.fork(0xd100 + site.idx * 43);
      const padR = H * 0.06 * aRng.vary(1.0, 0.2);
      this.emitClosedOvoid(
        holdfastMesh,
        add(site.pos, v3(0, -padR * 0.5, 0)),
        UP,
        padR * 1.1,
        padR,
        9,
        5,
        mixRgb(colBase, hexToLinearRgb('#241d15'), 0.28),
        colBase,
        0.74,
        0.2,
        [0, 0, this.colonyPhase, 0],
      );
      this.stats.holdings++;
    }

    // Pendulous terete branches: a thick jelly cortex tube carries an ivory axis cord.
    const swayStems: { pos: V3; dir: V3; side: V3; r: number; h01: number }[] = [];
    for (const site of sites) {
      const sRng = this.rng.fork(0xd200 + site.idx * 67);
      const nTrunk = tierF ? 3 : 2;
      for (let t = 0; t < nTrunk; t++) {
        const tRng = sRng.fork(0xd280 + t * 29);
        const baseAz = t * TAU / nTrunk + tRng.range(-0.3, 0.3);
        const basePos = add(site.pos, v3(Math.cos(baseAz) * 0.006, 0.004 + tRng.range(0, 0.006), Math.sin(baseAz) * 0.006));
        // Beard lichen hangs: start up & out, then droop to vertical.
        const out = v3(Math.cos(baseAz), 0, Math.sin(baseAz));
        const dir0 = normalize(add(scale(UP, 0.72), scale(out, 0.68)));
        const len = H * tRng.vary(1.0, 0.22);
        const r0 = Math.max(0.0022, H * 0.028 * clamp(p.organWidth / 0.2, 0.6, 1.6));
        const curve = growCurve(
          basePos,
          dir0,
          anyPerpendicular(dir0),
          len,
          tierF ? 15 : 10,
          (t0, t1) => ({
            // progressive droop toward gravity plus a lazy pendulum arc
            pitch: (-1.55 * (t1 - t0) * (0.35 + 0.65 * t1) + 0.16 * Math.sin(t1 * 3.1) * (t1 - t0)),
            yaw: 0.22 * Math.cos(t1 * 2.2) * (t1 - t0),
          }),
        );

        let par = curve;
        let parR = r0;
        for (let lv = 0; lv <= maxOrder; lv++) {
          const uCurve = par;
          const segLen = lv === 0 ? len : len * Math.pow(0.66, lv);
          // cortex tube
          this.emitClosedTube(
            capsMesh,
            uCurve,
            (u) => Math.max(0.0011, parR * (1.0 - 0.42 * u)),
            tierF ? 10 : 7,
            (u) => mixRgb(colThallus, colSoredia, smoothstep(0.55, 1.0, u) * 0.34),
            0,
            swayGain,
            this.colonyPhase,
            0.58,
            Math.max(0.35, p.translucency),
          );
          this.stats.stands++;
          // ivory central axis cord (Usnea's diagnostic chondroid axis), slightly proud
          // of the cortex tip so the paler cord reads at every fork.
          this.emitClosedTube(
            hymeniumMesh,
            uCurve,
            (u) => Math.max(0.0008, parR * (1.0 - 0.3 * u) * 0.52),
            tierF ? 8 : 6,
            (u) => mixRgb(colCord, mixRgb(colCord, colMedulla, 0.4), u),
            0,
            swayGain * 1.02,
            this.colonyPhase,
            0.4,
            0.6,
          );
          this.stats.organs++;

          // Sorediate fibrils fanning off the cortex
          const nFibrils = Math.round((tierF ? 16 : 9) * p.organDensity);
          for (let f = 0; f < nFibrils; f++) {
            const fRng = this.rng.fork(0xd300 + site.idx * 131 + t * 41 + lv * 17 + f * 7);
            const uf = clamp((f + 0.6) / (nFibrils + 1), 0.08, 0.96);
            const fr = uCurve.atT(uf);
            const az = f * GOLDEN_ANGLE + fRng.range(-0.4, 0.4);
            const radial = this.radialAt(fr.right, fr.dir, az);
            const rHere = parR * (1.0 - 0.42 * uf);
            const fLen = H * 0.13 * fRng.vary(1.0, 0.45);
            const fDir = normalize(add(add(scale(radial, 0.86), scale(fr.dir, 0.18)), scale(UP, -0.42)));
            const fCurve = growCurve(
              addScaled(fr.pos, radial, rHere * 0.72),
              fDir,
              anyPerpendicular(fDir),
              fLen,
              tierF ? 5 : 4,
              (t0, t1) => ({ pitch: -0.3 * (t1 - t0), yaw: 0.1 * Math.sin(t1 * 3) * (t1 - t0) }),
            );
            this.emitClosedTube(
              hymeniumMesh,
              fCurve,
              (u) => Math.max(0.0005, rHere * 0.2 * (1 - 0.72 * u)),
              4,
              () => mixRgb(colSoredia, colThallus, 0.35),
              0,
              swayGain * 1.35,
              this.colonyPhase + f * 0.03,
              0.62,
              0.66,
            );
            this.stats.organs++;
          }

          if (lv === maxOrder) break;

          // Fork into two pendulous daughter branches from the tip, and record the
          // drooping tip so apothecia/discs can hang from the terminals.
          const tip = uCurve.atT(1.0);
          const perp = anyPerpendicular(tip.dir);
          const childLv: CurveLine[] = [];
          for (const sign of [-1, 1]) {
            const cRng = this.rng.fork(0xd400 + site.idx * 149 + t * 53 + lv * 19 + (sign > 0 ? 9 : 3));
            const cDir = normalize(add(add(scale(tip.dir, 0.88), scale(perp, sign * 0.42)), scale(UP, sign * 0.05)));
            const cLen = segLen * cRng.vary(0.86, 0.12);
            const cCurve = growCurve(
              tip.pos,
              cDir,
              anyPerpendicular(cDir),
              cLen,
              tierF ? 9 : 6,
              (t0, t1) => ({ pitch: -0.55 * (t1 - t0), yaw: sign * 0.16 * Math.sin(t1 * 2.4) * (t1 - t0) }),
            );
            childLv.push(cCurve);
          }
          if (childLv.length === 0) break;
          // recurse on the first daughter, draw the sibling breadth-first at this level
          for (let ci = 0; ci < childLv.length; ci++) {
            const cc = childLv[ci];
            const cR = parR * 0.72;
            this.emitClosedTube(
              capsMesh,
              cc,
              (u) => Math.max(0.0009, cR * (1.0 - 0.45 * u)),
              tierF ? 9 : 6,
              (u) => mixRgb(colThallus, colSoredia, smoothstep(0.5, 1.0, u) * 0.4),
              0,
              swayGain * 1.1,
              this.colonyPhase + ci * 0.02,
              0.58,
              Math.max(0.35, p.translucency),
            );
            this.stats.stands++;
            this.emitClosedTube(
              hymeniumMesh,
              cc,
              (u) => Math.max(0.0006, cR * 0.5 * (1.0 - 0.3 * u)),
              tierF ? 7 : 5,
              () => colCord,
              0,
              swayGain * 1.12,
              this.colonyPhase,
              0.4,
              0.6,
            );
            const cTip = cc.atT(1.0);
            swayStems.push({
              pos: cTip.pos,
              dir: cTip.dir,
              side: cTip.right,
              r: Math.max(0.0015, cR * 0.55),
              h01: saturate((cTip.pos.y - this.groundOrigin.y) / H),
            });
          }
          par = childLv[0];
          parR *= 0.72;
        }
      }
    }
    this.stats.fruitingBodies = 0;

    // Ciliate disc apothecia: flat orange discs ringed with pale fibrils, canted
    // downward at the hanging tips.
    for (let i = 0; i < swayStems.length; i++) {
      const tip = swayStems[i];
      const aRng = this.rng.fork(0xd500 + i * 37);
      if (aRng.next() > 0.62) continue;
      const discR = tip.r * 3.1 * aRng.vary(1.0, 0.25);
      const flex = this.evalFlex(tip.pos, H, swayGain * 1.2);
      const ndisc = aRng.range(0.55, 0.9);
      const normal = normalize(add(scale(UP, ndisc), scale(tip.dir, 1 - ndisc)));
      const cols = tierF ? 20 : 13;
      const rows = 3;
      const gridPos: V3[][] = [];
      const gridCol: RGB[][] = [];
      const gridWind: WindVec[][] = [];
      for (let r = 0; r <= rows; r++) {
        const rf = r / rows;
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: WindVec[] = [];
        for (let c = 0; c <= cols; c++) {
          const th = (c / cols) * TAU;
          const scallop = 1 + 0.11 * Math.cos(th * 6) * rf;
          const right = anyPerpendicular(normal);
          const up2 = normalize(cross(normal, right));
          const radial = add(scale(right, Math.cos(th) * discR * rf * scallop), scale(up2, Math.sin(th) * discR * rf * scallop));
          const pt = add(addScaled(tip.pos, normal, discR * 0.12 * (1 - rf * rf)), radial);
          pRow.push(pt);
          cRow.push(mixRgb(colSoredia, colThallus, 0.25 + 0.45 * rf));
          wRow.push([tip.h01, flex, this.colonyPhase, 0]);
        }
        gridPos.push(pRow);
        gridCol.push(cRow);
        gridWind.push(wRow);
      }
      this.emitClosedGridShell(hymeniumMesh, gridPos, gridCol, gridWind, 0.55, Math.max(0.4, p.translucency));
      this.stats.fruitingBodies++;
      // ciliate fringe
      const nCil = Math.round((tierF ? 18 : 11) * p.vesicleAbundance);
      for (let cIdx = 0; cIdx < nCil; cIdx++) {
        const cRng = this.rng.fork(0xd600 + i * 61 + cIdx * 13);
        const th = (cIdx / nCil) * TAU;
        const right = anyPerpendicular(normal);
        const up2 = normalize(cross(normal, right));
        const radial = normalize(add(scale(right, Math.cos(th)), scale(up2, Math.sin(th))));
        const base = addScaled(tip.pos, radial, discR * 1.02);
        const cLen = discR * 0.34 * cRng.vary(1.0, 0.35);
        const cDir = normalize(add(add(scale(radial, 0.9), scale(normal, 0.2)), scale(UP, -0.15)));
        const cCurve = this.curveFromPoints([base, addScaled(base, cDir, cLen * 0.55), addScaled(addScaled(base, cDir, cLen), UP, -cLen * 0.22)]);
        this.emitClosedTube(hymeniumMesh, cCurve, (u) => Math.max(0.0004, tip.r * 0.16 * (1 - 0.8 * u)), 4, () => mixRgb(colSoredia, colThallus, 0.2), 0, flex * 0.95, this.colonyPhase + cIdx * 0.02, 0.6, 0.6);
        this.stats.organs++;
      }
    }

    // Sub-terminal apical papillae give the beard its spiny silhouette.
    const nPap = Math.round((tierF ? 120 : 60) * p.organDensity);
    for (let i = 0; i < nPap; i++) {
      const pRng = this.rng.fork(0xd700 + i * 23);
      const tip = swayStems[i % Math.max(1, swayStems.length)];
      if (!tip) break;
      const dir = normalize(add(add(scale(tip.dir, 0.6), scale(tip.side, pRng.range(-0.4, 0.4))), scale(anyPerpendicular(tip.side), pRng.range(-0.4, 0.4))));
      const base = addScaled(tip.pos, dir, -pRng.range(0.001, 0.004));
      const pLen = tip.r * pRng.range(0.6, 1.6);
      this.emitClosedOvoid(
        hymeniumMesh,
        base,
        dir,
        pLen,
        tip.r * 0.34,
        4,
        3,
        colThallus,
        colCord,
        0.55,
        0.5,
        [tip.h01, this.evalFlex(base, H, swayGain * 1.2), this.colonyPhase, 0],
      );
      this.stats.organs++;
    }
    void colMedulla;
  }

  // ---------------------------------------------------------------------------
  // 3 & 5. FOLIOSE ROSETTES — Xanthoria sunburst & Physcia star
  // ---------------------------------------------------------------------------

  private buildFolioseRosette(
    tier: number,
    holdfastMesh: PartMesh,
    _stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
    flavour: 'xanthoria' | 'physcia',
  ): void {
    const p = this.p;
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colUpper = hexToLinearRgb(p.huePrimary);
    const colLower = hexToLinearRgb(p.hueSecondary);
    const colDisc = hexToLinearRgb(p.hueAccent);
    const colSoredia = hexToLinearRgb(p.huePolyp);
    const tierF = tier >= 3;
    const H = Math.max(0.012, p.colonyHeight);
    const isXanthoria = flavour === 'xanthoria';

    const sites = this.layoutColony(0.2 * p.canopySpread * this.siteScale());
    for (const site of sites) {
      const rRng = this.rng.fork(0xe100 + site.idx * 53);
      const rosetteR = H * (isXanthoria ? 7.2 : 10.5) * site.scale * rRng.vary(1.0, 0.12);
      const lobeR = H * (isXanthoria ? 2.4 : 2.9);
      const nLobes = Math.round((tierF ? 42 : 27) * p.organDensity);

      // Prothallus pad: the dark fungal base gluing the rosette to bark/stone.
      this.emitClosedOvoid(
        holdfastMesh,
        add(site.pos, v3(0, -H * 0.16, 0)),
        UP,
        H * 0.26,
        rosetteR * 0.42,
        11,
        4,
        mixRgb(colBase, hexToLinearRgb('#221d18'), 0.4),
        colBase,
        0.82,
        0.14,
        [0, 0, this.colonyPhase, 0],
      );
      this.stats.holdings++;

      // Radial lobes: each is a closed lamina built from a spine of stations, with
      // a lifted, undulating margin. Two shells (upper cortex, lower cortex) are
      // stitched at the rim by `emitLobeLamina` into one watertight volume.
      const lobeGrid = isXanthoria ? 2 : 1;
      for (let rr = 0; rr < lobeGrid; rr++) {
        const gridRand = isXanthoria ? 0.62 + 0.38 * rr : 1.0;
        const angleOffset = rr * 0.5;
        for (let l = 0; l < nLobes; l++) {
          const lRng = this.rng.fork(0xe200 + site.idx * 71 + rr * 400 + l * 19);
          const az = (l / nLobes) * TAU + angleOffset + lRng.range(-0.09, 0.09);
          const startR = rosetteR * (isXanthoria ? [0.12, 0.5][rr] : 0.1);
          const len = (rosetteR - startR) * gridRand * lRng.vary(1.0, 0.12);
          const widthBase = lobeR * lRng.vary(1.0, 0.2);
          const curls = isXanthoria ? 0.7 : 1.15;
          // Distal lobe lift & margin curl keeps the rosette reading as radiating
          // fingers rather than a solid adnate disc.
          const lift = H * (2.4 + 1.5 * lRng.next()) * curls;

          const arcPts: V3[] = [];
          const nSt = tierF ? 8 : 5;
          for (let sIdx = 0; sIdx <= nSt; sIdx++) {
            const sf = sIdx / nSt;
            const radial = startR + len * sf;
            const wobble = 0.12 * Math.sin(sf * 5.2 + l) * p.ruffleWave;
            const a = az + wobble * sf;
            const yy =
              site.pos.y +
              lift * Math.pow(sf, 2.0) * (isXanthoria ? 1.0 : 0.82) +
              H * 0.06 * Math.sin(sf * 9.0) * p.ruffleWave -
              H * 0.24 * Math.pow(smoothstep(0.72, 1.0, sf), 2.0);
            arcPts.push(v3(site.pos.x + Math.cos(a) * radial, yy, site.pos.z + Math.sin(a) * radial));
          }
          const wProfile = (sf: number) =>
            widthBase *
            Math.pow(1 - sf, 0.8) *
            (0.5 + 0.5 * Math.sin(Math.PI * clamp(sf * 1.25, 0, 1))) *
            (0.55 + 0.45 * Math.pow(1 - sf, 0.5));
          this.emitLobeLamina(
            capsMesh,
            arcPts,
            wProfile,
            (sf, side) => {
              const bend = side > 0 ? 1 : 0.86;
              let col = mixRgb(colUpper, colSoredia, 0.12 + 0.18 * (1 - sf));
              if (isXanthoria) col = mixRgb(col, colDisc, 0.16 * smoothstep(0.7, 1.0, sf) * bend);
              return col;
            },
            (sf) => mixRgb(colLower, colUpper, 0.35 + 0.25 * sf),
            H,
            0.11 * p.windSway,
            isXanthoria ? 2.2 : 1.9,
            Math.max(0.3, p.translucency),
          );
          this.stats.organs++;
        }
      }

      // Apothecia: cupped discs with a thalline margin, densest near the centre.
      const nCups = Math.round((tierF ? 12 : 7) * p.vesicleAbundance);
      for (let a = 0; a < nCups; a++) {
        const aRng = this.rng.fork(0xe300 + site.idx * 89 + a * 29);
        const rad = rosetteR * 0.7 * Math.sqrt(aRng.range(0.02, 1.0));
        const az = a * GOLDEN_ANGLE;
        const centre = v3(
          site.pos.x + Math.cos(az) * rad,
          site.pos.y + H * 0.16 + H * 0.1 * aRng.next(),
          site.pos.z + Math.sin(az) * rad,
        );
        const cupR = H * (isXanthoria ? 1.5 : 1.2) * aRng.vary(1.0, 0.3);
        this.emitApothecium(
          hymeniumMesh,
          centre,
          UP,
          cupR,
          mixRgb(colSoredia, colUpper, 0.45),
          mixRgb(colDisc, colUpper, isXanthoria ? 0.12 : 0.28),
          mixRgb(colUpper, colLower, 0.4),
          tierF ? 18 : 12,
          H,
          0.05,
          this.colonyPhase,
        );
        this.stats.fruitingBodies++;
      }

      // Pruinose soredia / maculae speckle across the upper cortex.
      const nMac = Math.round((tierF ? 80 : 40) * p.vesicleAbundance);
      for (let m = 0; m < nMac; m++) {
        const mRng = this.rng.fork(0xe400 + site.idx * 97 + m * 31);
        const rad = rosetteR * Math.sqrt(mRng.range(0.02, 1.0));
        const az = m * GOLDEN_ANGLE + mRng.range(-0.2, 0.2);
        const base = v3(
          site.pos.x + Math.cos(az) * rad,
          site.pos.y + H * 0.14 + H * 0.06 * Math.sin(az * 5),
          site.pos.z + Math.sin(az) * rad,
        );
        const grain = H * (isXanthoria ? 0.2 : 0.16) * mRng.vary(1.0, 0.4);
        this.emitClosedOvoid(
          capsMesh,
          addScaled(base, UP, -grain * 0.4),
          UP,
          grain,
          grain * 0.9,
          5,
          3,
          mixRgb(colSoredia, colUpper, 0.3),
          colSoredia,
          0.66,
          0.5,
          [0.1, this.p.windSway * 0.02, this.colonyPhase, 0],
        );
        this.stats.organs++;
      }

      // Basal cilia (xanthoria curls its lobe margins up into frilly ridges).
      if (isXanthoria) {
        const nCil = Math.round((tierF ? 40 : 22) * p.organDensity);
        for (let c = 0; c < nCil; c++) {
          const cRng = this.rng.fork(0xe500 + site.idx * 103 + c * 17);
          const az = (c / nCil) * TAU + cRng.range(-0.05, 0.05);
          const rad = rosetteR * cRng.range(0.55, 0.98);
          const base = v3(site.pos.x + Math.cos(az) * rad, site.pos.y + H * 0.1, site.pos.z + Math.sin(az) * rad);
          const cLen = H * 0.7 * cRng.vary(1.0, 0.3);
          const dir = normalize(add(add(scale(v3(Math.cos(az), 0, Math.sin(az)), 0.55), scale(UP, 0.7)), v3(0, 0, 0)));
          const curve = this.curveFromPoints([base, addScaled(base, dir, cLen * 0.55), addScaled(addScaled(base, dir, cLen), UP, cLen * 0.16)]);
          this.emitClosedTube(hymeniumMesh, curve, (u) => Math.max(0.0004, H * 0.06 * (1 - 0.8 * u)), 4, () => mixRgb(colSoredia, colUpper, 0.25), 0, 0.02, this.colonyPhase, 0.6, 0.5);
          this.stats.organs++;
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 4. ICELAND MOSS — upright channeled strap blades with ciliate margins
  // ---------------------------------------------------------------------------

  private buildCetrariaIslandica(
    tier: number,
    holdfastMesh: PartMesh,
    _stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colBlade = hexToLinearRgb(p.huePrimary);
    const colMedulla = hexToLinearRgb(p.hueSecondary);
    const colMargin = hexToLinearRgb(p.hueAccent);
    const colPycn = hexToLinearRgb(p.huePolyp);
    const tierF = tier >= 3;
    const H = Math.max(0.03, p.colonyHeight);

    const sites = this.layoutColony(0.22 * p.canopySpread * this.siteScale());
    for (const site of sites) {
      const sRng = this.rng.fork(0xf100 + site.idx * 61);
      // Small basal pad of decaying humus-bound medulla
      this.emitClosedOvoid(
        holdfastMesh,
        add(site.pos, v3(0, -H * 0.05, 0)),
        UP,
        H * 0.12,
        H * 0.16,
        9,
        4,
        mixRgb(colBase, hexToLinearRgb('#241d14'), 0.35),
        colBase,
        0.8,
        0.16,
        [0, 0, this.colonyPhase, 0],
      );
      this.stats.holdings++;

      const nStrap = Math.round((tierF ? 16 : 10) * p.organDensity);
      for (let sIdx = 0; sIdx < nStrap; sIdx++) {
        const bRng = sRng.fork(0xf180 + sIdx * 23);
        const az = (sIdx / nStrap) * TAU + bRng.range(-0.4, 0.4);
        const outward = v3(Math.cos(az), 0, Math.sin(az));
        const tilt = bRng.range(0.18, 0.6) * p.canopySpread;
        const start = add(site.pos, scale(outward, H * 0.06 * bRng.next()));
        const len = H * bRng.vary(1.0, 0.3);
        const dir0 = normalize(add(scale(UP, Math.cos(tilt)), scale(outward, Math.sin(tilt))));
        const curve = growCurve(
          start,
          dir0,
          anyPerpendicular(dir0),
          len,
          tierF ? 9 : 6,
          (t0, t1) => ({
            pitch: (0.18 * Math.sin(t1 * 2.4) + 0.1 * t1) * (t1 - t0),
            yaw: 0.24 * Math.cos(t1 * 1.8) * (t1 - t0),
          }),
        );
        const halfW = H * 0.1 * clamp(p.organWidth / 0.28, 0.6, 1.7) * bRng.vary(1.0, 0.25);
        const pts: V3[] = [];
        for (let i = 0; i < curve.count; i++) pts.push(curve.frameAtIndex(i).pos);
        // Channeled (U-grooved) strap: the lamina folds along its spine.
        this.emitStrapLamina(
          capsMesh,
          curve,
          (u) => halfW * (1 - 0.55 * Math.pow(u, 1.4)) * (0.7 + 0.3 * Math.sin(Math.PI * clamp(u * 1.1, 0, 1))),
          0.42,
          (u, side) => (side > 0 ? mixRgb(colBlade, colMargin, 0.18 * u) : mixRgb(colMedulla, colBlade, 0.3)),
          H,
          0.4 * p.windSway,
          Math.max(0.3, p.translucency),
        );
        this.stats.stands++;
        this.stats.organs++;

        // Marginal ciliate fringe: stiff spines projecting from the strap edges.
        const nCil = Math.round((tierF ? 26 : 14) * p.vesicleAbundance);
        for (let c = 0; c < nCil; c++) {
          const cRng = bRng.fork(0xf200 + c * 11);
          const uf = (c + 0.5) / nCil;
          const fr = curve.atT(uf);
          const sideSign = c % 2 === 0 ? 1 : -1;
          const edge = addScaled(fr.pos, fr.right, halfW * (1 - 0.55 * Math.pow(uf, 1.4)) * sideSign);
          const cLen = halfW * cRng.range(0.4, 1.1);
          const cDir = normalize(add(add(scale(fr.right, sideSign * 0.86), scale(fr.dir, 0.3)), scale(UP, 0.18)));
          const cTip = addScaled(edge, cDir, cLen);
          this.emitClosedOvoid(
            hymeniumMesh,
            addScaled(edge, cDir, -cLen * 0.12),
            cDir,
            cLen,
            halfW * 0.14,
            5,
            3,
            mixRgb(colMargin, colBlade, 0.35),
            colMargin,
            0.6,
            0.45,
            [saturate((edge.y - this.groundOrigin.y) / H), this.evalFlex(edge, H, 0.4 * p.windSway), this.colonyPhase, 0],
          );
          void cTip;
          this.stats.organs++;
        }

        // Chestnut pycnidia along the margins & a marginal apothecium on some straps.
        const nPyc = Math.round((tierF ? 14 : 8) * p.vesicleAbundance);
        for (let q = 0; q < nPyc; q++) {
          const qRng = bRng.fork(0xf300 + q * 13);
          const uf = qRng.range(0.2, 0.92);
          const fr = curve.atT(uf);
          const sideSign = q % 2 === 0 ? 1 : -1;
          const base = addScaled(fr.pos, fr.right, halfW * 0.9 * sideSign);
          const g = halfW * 0.22 * qRng.vary(1.0, 0.3);
          this.emitClosedOvoid(
            hymeniumMesh,
            base,
            fr.right,
            g,
            g * 0.8,
            4,
            3,
            mixRgb(colPycn, colBlade, 0.2),
            colPycn,
            0.5,
            0.35,
            [saturate((base.y - this.groundOrigin.y) / H), this.evalFlex(base, H, 0.4 * p.windSway), this.colonyPhase, 0],
          );
          this.stats.organs++;
        }
        if (sIdx % 3 === 0) {
          const tipFr = curve.atT(0.92);
          this.emitApothecium(
            hymeniumMesh,
            tipFr.pos,
            normalize(add(scale(tipFr.dir, 0.4), scale(tipFr.right, 0.9))),
            halfW * 1.1,
            mixRgb(colMargin, colPycn, 0.35),
            mixRgb(colPycn, colMargin, 0.4),
            mixRgb(colBlade, colMedulla, 0.4),
            tierF ? 14 : 9,
            H,
            0.36 * p.windSway,
            this.colonyPhase,
          );
          this.stats.fruitingBodies++;
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 6. HAMMERED SHIELD LICHEN — reticulate crack network & laminal apothecia
  // ---------------------------------------------------------------------------

  private buildParmeliaSulcata(
    tier: number,
    holdfastMesh: PartMesh,
    _stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colUpper = hexToLinearRgb(p.huePrimary);
    const colLower = hexToLinearRgb(p.hueSecondary);
    const colMacula = hexToLinearRgb(p.hueAccent);
    const colDisc = hexToLinearRgb(p.huePolyp);
    const tierF = tier >= 3;
    const H = Math.max(0.012, p.colonyHeight);

    const sites = this.layoutColony(0.2 * p.canopySpread * this.siteScale());
    for (const site of sites) {
      const rRng = this.rng.fork(0x1200 + site.idx * 47);
      const rosetteR = H * 8.4 * site.scale * rRng.vary(1.0, 0.14);
      const nRays = Math.round((tierF ? 20 : 14) * p.organDensity);

      this.emitClosedOvoid(
        holdfastMesh,
        add(site.pos, v3(0, -H * 0.14, 0)),
        UP,
        H * 0.22,
        rosetteR * 0.44,
        11,
        4,
        mixRgb(colBase, hexToLinearRgb('#211d18'), 0.4),
        colBase,
        0.84,
        0.12,
        [0, 0, this.colonyPhase, 0],
      );
      this.stats.holdings++;

      // Broad overlapping lobes
      for (let l = 0; l < nRays; l++) {
        const lRng = this.rng.fork(0x1280 + l * 17);
        const az = (l / nRays) * TAU + lRng.range(-0.08, 0.08);
        const startR = rosetteR * 0.1;
        const len = rosetteR * 0.92 * lRng.vary(1.0, 0.12);
        const baseW = H * 2.1 * lRng.vary(1.0, 0.18);
        const arcPts: V3[] = [];
        const nSt = tierF ? 8 : 5;
        for (let sIdx = 0; sIdx <= nSt; sIdx++) {
          const sf = sIdx / nSt;
          const radial = startR + len * sf;
          const a = az + 0.1 * Math.sin(sf * 4.4 + l) * p.ruffleWave * sf;
          // hammered / maculate relief: shallow reticulate depressions
          const hammer = H * 0.09 * Math.cos(sf * 11.0 + l * 1.7) * (0.4 + 0.6 * p.ruffleWave);
          const yy = site.pos.y + H * 0.08 + hammer + H * 1.35 * Math.pow(sf, 2.1);
          arcPts.push(v3(site.pos.x + Math.cos(a) * radial, yy, site.pos.z + Math.sin(a) * radial));
        }
        this.emitLobeLamina(
          capsMesh,
          arcPts,
          (sf) => baseW * Math.pow(1 - sf, 0.5) * (0.6 + 0.4 * Math.sin(Math.PI * clamp(sf * 1.1, 0, 1))),
          (sf, side) => {
            const streak = 0.5 + 0.5 * Math.cos(sf * 14.0);
            let col = mixRgb(colUpper, colMacula, 0.1 + 0.22 * streak);
            if (side < 0) col = mixRgb(col, colLower, 0.3);
            return col;
          },
          (sf) => mixRgb(colLower, hexToLinearRgb('#1b1712'), 0.25 * (1 - sf)),
          H,
          0.12 * p.windSway,
          1.9,
          Math.max(0.3, p.translucency),
        );
        this.stats.organs++;
      }

      // Reticulate crack network scored into the upper cortex (pseudocyphellae)
      const nCrack = Math.round((tierF ? 46 : 26) * p.vesicleAbundance);
      for (let c = 0; c < nCrack; c++) {
        const cRng = this.rng.fork(0x1300 + c * 19);
        const rad = rosetteR * Math.sqrt(cRng.range(0.04, 1.0));
        const az = c * GOLDEN_ANGLE;
        const nSeg = 3;
        const pts: V3[] = [];
        let cx = site.pos.x + Math.cos(az) * rad;
        let cz = site.pos.z + Math.sin(az) * rad;
        let cAngle = cRng.range(0, TAU);
        for (let sIdx = 0; sIdx <= nSeg; sIdx++) {
          pts.push(v3(cx, site.pos.y + H * 0.16, cz));
          cAngle += cRng.range(-1.1, 1.1);
          cx += Math.cos(cAngle) * rosetteR * 0.11;
          cz += Math.sin(cAngle) * rosetteR * 0.11;
        }
        const curve = this.curveFromPoints(pts);
        this.emitClosedTube(
          hymeniumMesh,
          curve,
          (u) => Math.max(0.0004, H * 0.055 * (1 - 0.5 * u)),
          4,
          () => mixRgb(colMacula, colUpper, 0.4),
          0,
          0.02,
          this.colonyPhase,
          0.6,
          0.4,
        );
        this.stats.organs++;
      }

      // Brown laminal apothecia with thalline margins
      const nCups = Math.round((tierF ? 9 : 5) * p.vesicleAbundance);
      for (let a = 0; a < nCups; a++) {
        const aRng = this.rng.fork(0x1380 + a * 31);
        const rad = rosetteR * 0.62 * Math.sqrt(aRng.range(0.02, 1));
        const az = a * GOLDEN_ANGLE + 0.3;
        const cupR = H * 1.35 * aRng.vary(1.0, 0.3);
        this.emitApothecium(
          hymeniumMesh,
          v3(site.pos.x + Math.cos(az) * rad, site.pos.y + H * 0.18, site.pos.z + Math.sin(az) * rad),
          UP,
          cupR,
          mixRgb(colUpper, colMacula, 0.5),
          mixRgb(colDisc, hexToLinearRgb('#3a2416'), 0.45),
          mixRgb(colUpper, colLower, 0.4),
          tierF ? 16 : 11,
          H,
          0.05,
          this.colonyPhase,
        );
        this.stats.fruitingBodies++;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 7. LUNGWORT — inflated thallus with alveolar ridges & tomentose underside
  // ---------------------------------------------------------------------------

  private buildLobariaPulmonaria(
    tier: number,
    holdfastMesh: PartMesh,
    _stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colUpper = hexToLinearRgb(p.huePrimary);
    const colRib = hexToLinearRgb(p.huePolyp);
    const colLower = hexToLinearRgb(p.hueSecondary);
    const colSoredia = hexToLinearRgb(p.hueAccent);
    const tierF = tier >= 3;
    const H = Math.max(0.02, p.colonyHeight);

    const sites = this.layoutColony(0.18 * p.canopySpread * this.siteScale());
    for (const site of sites) {
      const rRng = this.rng.fork(0x1400 + site.idx * 53);

      // Broad inflated lobe: a low dome of thallus held just off the bark.
      const domeR = H * 4.6 * site.scale * rRng.vary(1.0, 0.12);
      const cols = tierF ? 34 : 22;
      const rows = tierF ? 12 : 8;
      const gridPos: V3[][] = [];
      const gridCol: RGB[][] = [];
      const gridWind: WindVec[][] = [];
      for (let r = 0; r <= rows; r++) {
        const rf = r / rows;
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: WindVec[] = [];
        for (let c = 0; c <= cols; c++) {
          const th = (c / cols) * TAU;
          const rr = domeR * Math.pow(rf, 0.86);
          // alveolar (lung-like) relief: hexagonal pillows of air trapped under the cortex
          const alveoli =
            0.5 +
            0.5 * Math.cos(th * 11 + rf * 4.0) * Math.cos(rf * Math.PI * 4.2) * (0.4 + 0.6 * p.ruffleWave);
          const z = domeR * 0.24 * Math.sqrt(Math.max(0, 1 - rf * rf)) + domeR * 0.19 * alveoli;
          const pt = v3(site.pos.x + Math.cos(th) * rr, site.pos.y + H * 0.1 + z, site.pos.z + Math.sin(th) * rr);
          pRow.push(pt);
          const rib = Math.pow(alveoli, 3.0);
          cRow.push(mixRgb(mixRgb(colUpper, colRib, 0.24), colSoredia, rib * 0.24));
          wRow.push([rf * 0.3, this.evalFlex(pt, H, 0.12 * p.windSway), this.colonyPhase, 0]);
        }
        gridPos.push(pRow);
        gridCol.push(cRow);
        gridWind.push(wRow);
      }
      this.emitClosedGridShell(capsMesh, gridPos, gridCol, gridWind, 0.6, Math.max(0.4, p.translucency));
      this.stats.stands++;

      // Tomentose underside sheet (a membrane just under the dome)
      const uRows = tierF ? 8 : 5;
      const ugridPos: V3[][] = [];
      const ugridCol: RGB[][] = [];
      const ugridWind: WindVec[][] = [];
      for (let r = 0; r <= uRows; r++) {
        const rf = r / uRows;
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: WindVec[] = [];
        for (let c = 0; c <= cols; c++) {
          const th = (c / cols) * TAU;
          const rr = domeR * 0.98 * Math.pow(rf, 0.86);
          const z = domeR * 0.34 * Math.sqrt(Math.max(0, 1 - rf * rf));
          const pt = v3(site.pos.x + Math.cos(th) * rr, site.pos.y + H * 0.06 + z * 0.8, site.pos.z + Math.sin(th) * rr);
          pRow.push(pt);
          cRow.push(mixRgb(colLower, hexToLinearRgb('#cbbfa4'), 0.3 * rf));
          wRow.push([0.05, 0, this.colonyPhase, 0]);
        }
        ugridPos.push(pRow);
        ugridCol.push(cRow);
        ugridWind.push(wRow);
      }
      this.emitClosedGridShell(hymeniumMesh, ugridPos, ugridCol, ugridWind, 0.86, 0.2);
      this.stats.organs++;

      // Radiating marginal lobes: broad rounded fingers giving Lobaria its
      // unmistakable lung-lobe outline over the alveolar dome.
      const nRainLobe = tierF ? 9 : 5;
      for (let rl = 0; rl < nRainLobe; rl++) {
        const rlRng = this.rng.fork(0x1450 + site.idx * 61 + rl * 17);
        const az = (rl / nRainLobe) * TAU + rlRng.range(-0.18, 0.18);
        const lobeR0 = domeR * 0.42;
        const lobeR1 = domeR * rlRng.range(1.06, 1.34);
        const arcPts: V3[] = [];
        const nSt = tierF ? 7 : 5;
        for (let sIdx = 0; sIdx <= nSt; sIdx++) {
          const sf = sIdx / nSt;
          const radial = lobeR0 + (lobeR1 - lobeR0) * sf;
          const a = az + 0.1 * Math.sin(sf * 4.0 + rl) * p.ruffleWave;
          const yy =
            site.pos.y +
            H * 0.12 +
            domeR * 0.2 * (1 - sf) +
            H * 0.16 * Math.pow(sf, 2.2) -
            H * 0.1 * Math.pow(smoothstep(0.8, 1.0, sf), 2);
          arcPts.push(v3(site.pos.x + Math.cos(a) * radial, yy, site.pos.z + Math.sin(a) * radial));
        }
        this.emitLobeLamina(
          capsMesh,
          arcPts,
          (sf) => H * 0.75 * Math.pow(1 - sf, 0.55) * (0.5 + 0.5 * Math.sin(Math.PI * clamp(sf * 1.2, 0, 1))),
          (sf, side) => {
            const rib = 0.5 + 0.5 * Math.cos(sf * 16.0);
            let col = mixRgb(colUpper, colRib, 0.18 + 0.26 * rib);
            if (side < 0) col = mixRgb(col, colLower, 0.35);
            return col;
          },
          (sf) => mixRgb(colLower, hexToLinearRgb('#cbbfa4'), 0.28 + 0.2 * sf),
          H,
          0.16 * p.windSway,
          2.0,
          Math.max(0.4, p.translucency),
        );
        this.stats.organs++;
      }

      // Alveolar reticulate ridges laid over the cortex (raised net veins)
      const nRidge = Math.round((tierF ? 26 : 15) * p.organDensity);
      for (let v = 0; v < nRidge; v++) {
        const vRng = this.rng.fork(0x1480 + v * 23);
        const az = (v / nRidge) * TAU;
        const pts: V3[] = [];
        for (let sIdx = 0; sIdx <= 4; sIdx++) {
          const sf = sIdx / 4;
          const rr = domeR * (0.12 + 0.86 * sf);
          const th = az + 0.22 * Math.sin(sf * 3.4 + v) * p.ruffleWave;
          const z = domeR * 0.42 * Math.sqrt(Math.max(0, 1 - Math.pow(rr / domeR, 2))) + H * 0.11;
          pts.push(v3(site.pos.x + Math.cos(th) * rr, site.pos.y + z, site.pos.z + Math.sin(th) * rr));
        }
        const curve = this.curveFromPoints(pts);
        this.emitClosedTube(hymeniumMesh, curve, (u) => Math.max(0.0005, H * 0.1 * (1 - 0.4 * u)), 5, () => mixRgb(colRib, colUpper, 0.35), 0, 0.05, this.colonyPhase, 0.55, 0.4);
        this.stats.organs++;
      }

      // Marginal sorediate lips (powdery pale blisters on the lobe edge)
      const nLip = Math.round((tierF ? 30 : 18) * p.vesicleAbundance);
      for (let s2 = 0; s2 < nLip; s2++) {
        const sRng = this.rng.fork(0x1500 + s2 * 13);
        const az = (s2 / nLip) * TAU + sRng.range(-0.06, 0.06);
        const rr = domeR * sRng.range(0.9, 1.0);
        const base = v3(site.pos.x + Math.cos(az) * rr, site.pos.y + H * 0.14, site.pos.z + Math.sin(az) * rr);
        const g = H * 0.16 * sRng.vary(1.0, 0.3);
        this.emitClosedOvoid(hymeniumMesh, base, UP, g, g * 0.9, 5, 3, colSoredia, mixRgb(colSoredia, colRib, 0.3), 0.6, 0.6, [0.1, 0.01, this.colonyPhase, 0]);
        this.stats.organs++;
      }
      this.stats.holdings++;
      void colBase;
    }
  }

  // ---------------------------------------------------------------------------
  // 8. FELT PELT LICHEN — broad felted lobes, dark under-veins, saddle apothecia
  // ---------------------------------------------------------------------------

  private buildPeltigeraCanina(
    tier: number,
    holdfastMesh: PartMesh,
    _stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colUpper = hexToLinearRgb(p.huePrimary);
    const colFelt = hexToLinearRgb(p.hueHoldfast);
    const colVein = hexToLinearRgb(p.huePolyp);
    const colSaddle = hexToLinearRgb(p.hueAccent);
    const tierF = tier >= 3;
    const H = Math.max(0.015, p.colonyHeight);

    const sites = this.layoutColony(0.2 * p.canopySpread * this.siteScale());
    for (const site of sites) {
      const rRng = this.rng.fork(0x1600 + site.idx * 59);
      const nLobe = Math.round((tierF ? 9 : 6) * p.organDensity);

      // Rhizine mat: the felted holdfast anchoring the pelt to soil
      this.emitClosedOvoid(
        holdfastMesh,
        add(site.pos, v3(0, -H * 0.06, 0)),
        UP,
        H * 0.12,
        H * 1.9,
        11,
        3,
        mixRgb(colBase, hexToLinearRgb('#20180f'), 0.4),
        colBase,
        0.9,
        0.1,
        [0, 0, this.colonyPhase, 0],
      );
      const nRhiz = Math.round((tierF ? 18 : 10) * p.organDensity);
      for (let rz = 0; rz < nRhiz; rz++) {
        const zRng = rRng.fork(0x1640 + rz * 11);
        const az = rz * GOLDEN_ANGLE;
        const rr = H * zRng.range(0.8, 2.6);
        const base = v3(site.pos.x + Math.cos(az) * rr, site.pos.y + 0.001, site.pos.z + Math.sin(az) * rr);
        const tip = addScaled(base, normalize(v3(Math.cos(az), -0.05, Math.sin(az))), H * zRng.range(0.5, 1.6));
        const curve = this.curveFromPoints([base, lerpV3(base, tip, 0.5), tip]);
        this.emitClosedTube(hymeniumMesh, curve, (u) => Math.max(0.0003, H * 0.055 * (1 - 0.7 * u)), 4, () => colVein, 0, 0, this.colonyPhase, 0.7, 0.2);
        this.stats.organs++;
      }
      this.stats.holdings++;

      // Broad felted lobes splaying out from the mat
      for (let l = 0; l < nLobe; l++) {
        const lRng = rRng.fork(0x1680 + l * 19);
        const az = (l / nLobe) * TAU + lRng.range(-0.25, 0.25);
        const lobeLen = H * 3.6 * lRng.vary(1.0, 0.2);
        const start = add(site.pos, v3(Math.cos(az) * H * 0.3, H * 0.02, Math.sin(az) * H * 0.3));
        const droop = lRng.range(0.04, 0.16);
        const pts: V3[] = [];
        const nSt = tierF ? 8 : 5;
        for (let sIdx = 0; sIdx <= nSt; sIdx++) {
          const sf = sIdx / nSt;
          const radial = H * 0.3 + lobeLen * sf;
          // Peltigera lobes rise then curl over at the tip
          const yy = start.y + H * 0.7 * Math.sin(Math.PI * Math.min(1, sf * 0.9)) - H * droop * Math.pow(sf, 2.4) + H * 0.18 * Math.pow(sf, 2.0);
          const a = az + 0.1 * Math.sin(sf * 3.0) * p.ruffleWave;
          pts.push(v3(site.pos.x + Math.cos(a) * radial, yy, site.pos.z + Math.sin(a) * radial));
        }
        const halfW = H * 1.6 * lRng.vary(1.0, 0.18) * clamp(p.organWidth / 0.52, 0.6, 1.5);
        this.emitLobeLamina(
          capsMesh,
          pts,
          (sf) => halfW * Math.pow(1 - sf * 0.72, 0.6) * (0.6 + 0.4 * Math.sin(Math.PI * clamp(sf * 1.2, 0, 1))),
          (sf, side) => {
            // felted upper cortex with faint laminar tomentum streaks
            const streak = 0.5 + 0.5 * Math.sin(sf * 18);
            let col = mixRgb(colUpper, colFelt, 0.14 + 0.1 * streak);
            if (side < 0) col = mixRgb(col, colVein, 0.3);
            return col;
          },
          (sf) => mixRgb(colVein, colUpper, 0.22 * sf),
          H,
          0.5 * p.windSway,
          2.4,
          Math.max(0.35, p.translucency),
        );
        this.stats.organs++;

        // Under-vein network on each lobe (dark raised branching veins)
        const nVein = tierF ? 5 : 3;
        for (let v = 0; v < nVein; v++) {
          const vRng = lRng.fork(0x1700 + v * 13);
          const vPts: V3[] = [];
          const a = az + vRng.range(-0.22, 0.22);
          for (let sIdx = 0; sIdx <= 3; sIdx++) {
            const sf = (sIdx / 3) * 0.8 + 0.1;
            const radial = H * 0.3 + lobeLen * sf;
            const yy = start.y + H * 0.2 * Math.sin(Math.PI * Math.min(1, sf * 0.9)) - H * droop * Math.pow(sf, 2.4) - H * 0.09;
            vPts.push(v3(site.pos.x + Math.cos(a) * radial, yy, site.pos.z + Math.sin(a) * radial));
          }
          const curve = this.curveFromPoints(vPts);
          this.emitClosedTube(hymeniumMesh, curve, (u) => Math.max(0.0004, H * 0.085 * (1 - 0.55 * u)), 4, () => colVein, 0, 0.2 * p.windSway, this.colonyPhase, 0.62, 0.3);
          this.stats.organs++;
        }

        // Reflexed saddle apothecia at some lobe tips
        if (l % 2 === 0) {
          const tip = pts[pts.length - 1];
          const nrm = normalize(v3(0, 1, 0));
          const cupR = H * 0.95 * lRng.vary(1.0, 0.25);
          this.emitApothecium(
            hymeniumMesh,
            add(tip, v3(0, H * 0.12, 0)),
            nrm,
            cupR,
            mixRgb(colVein, colUpper, 0.3),
            mixRgb(colSaddle, colVein, 0.25),
            mixRgb(colUpper, colFelt, 0.5),
            tierF ? 16 : 10,
            H,
            0.5 * p.windSway,
            this.colonyPhase,
          );
          this.stats.fruitingBodies++;
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 9. SCRIPT LICHEN — pale crust scored with black branching lirellae
  // ---------------------------------------------------------------------------

  private buildGraphisScripta(
    tier: number,
    holdfastMesh: PartMesh,
    _stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colCrust = hexToLinearRgb(p.huePrimary);
    const colCrust2 = hexToLinearRgb(p.hueSecondary);
    const colInk = hexToLinearRgb(p.hueAccent);
    const colRim = hexToLinearRgb(p.huePolyp);
    const tierF = tier >= 3;
    const H = Math.max(0.008, p.colonyHeight);

    const sites = this.layoutColony(0.2 * p.canopySpread * this.siteScale(), 3);
    for (const site of sites) {
      const rRng = this.rng.fork(0x1800 + site.idx * 61);
      const patchR = H * 11 * site.scale * rRng.vary(1.0, 0.14);

      // Endophloeic crust: a very flat, slightly cracked plaque on the bark.
      const cols = tierF ? 34 : 20;
      const rows = tierF ? 7 : 5;
      const gridPos: V3[][] = [];
      const gridCol: RGB[][] = [];
      const gridWind: WindVec[][] = [];
      for (let r = 0; r <= rows; r++) {
        const rf = r / rows;
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: WindVec[] = [];
        for (let c = 0; c <= cols; c++) {
          const th = (c / cols) * TAU;
          const lobed = 1 + 0.09 * Math.cos(th * 7) + 0.05 * Math.cos(th * 13);
          const rr = patchR * Math.pow(rf, 0.92) * lobed;
          const crack = 0.5 + 0.5 * Math.cos(th * 17 + rf * 6);
          const yy = site.pos.y + H * (0.16 * Math.sqrt(Math.max(0, 1 - rf * rf)) + 0.06 * crack * p.ruffleWave);
          const pt = v3(site.pos.x + Math.cos(th) * rr, yy, site.pos.z + Math.sin(th) * rr);
          pRow.push(pt);
          cRow.push(mixRgb(colCrust, colCrust2, 0.3 + 0.4 * crack * rf));
          wRow.push([0, 0, this.colonyPhase, 0]);
        }
        gridPos.push(pRow);
        gridCol.push(cRow);
        gridWind.push(wRow);
      }
      this.emitClosedGridShell(capsMesh, gridPos, gridCol, gridWind, 0.82, 0.2);
      this.stats.stands++;

      // Marginal prothallus line
      this.emitClosedOvoid(holdfastMesh, add(site.pos, v3(0, -H * 0.1, 0)), UP, H * 0.16, patchR * 0.96, 11, 3, mixRgb(colBase, hexToLinearRgb('#1a1712'), 0.35), colBase, 0.86, 0.1, [0, 0, this.colonyPhase, 0]);
      this.stats.holdings++;

      // Lirellae: labiate slit fruits. Each is a raised black ridge with a groove,
      // often branching ("script") — modelled as a chain of tapered ridge segments.
      const nScript = Math.round((tierF ? 44 : 24) * p.organDensity);
      for (let s2 = 0; s2 < nScript; s2++) {
        const sRng = rRng.fork(0x1880 + s2 * 23);
        const rad = patchR * Math.sqrt(sRng.range(0.05, 0.95));
        const az = s2 * GOLDEN_ANGLE;
        let cx = site.pos.x + Math.cos(az) * rad;
        let cz = site.pos.z + Math.sin(az) * rad;
        let angle = sRng.range(0, TAU);
        let branchAngle = angle + sRng.range(-0.9, 0.9);
        const nSeg = tierF ? 4 : 3;
        const stepLen = patchR * 0.1 * sRng.range(0.7, 1.3);
        for (let k = 0; k < nSeg; k++) {
          const a1 = k < 2 ? angle : branchAngle;
          const len = stepLen * (1 - 0.16 * k);
          const a0 = a1 + sRng.range(-0.3, 0.3);
          const p0 = v3(cx, site.pos.y + H * 0.2, cz);
          const p1 = v3(cx + Math.cos(a0) * len, site.pos.y + H * 0.2, cz + Math.sin(a0) * len);
          const curve = this.curveFromPoints([p0, lerpV3(p0, p1, 0.5), p1]);
          // ridge shell (raised rim) then the ink groove inside it
          this.emitClosedTube(
            hymeniumMesh,
            curve,
            (u) => Math.max(0.00025, H * 0.09 * (1 - 0.35 * u)),
            tierF ? 6 : 4,
            () => mixRgb(colRim, colCrust, 0.2),
            0,
            0,
            this.colonyPhase,
            0.55,
            0.2,
          );
          const groove = this.curveFromPoints([
            add(p0, v3(0, H * 0.055, 0)),
            add(lerpV3(p0, p1, 0.5), v3(0, H * 0.055, 0)),
            add(p1, v3(0, H * 0.055, 0)),
          ]);
          this.emitClosedTube(
            hymeniumMesh,
            groove,
            (u) => Math.max(0.0002, H * 0.045 * (1 - 0.5 * u)),
            tierF ? 5 : 4,
            () => colInk,
            0,
            0,
            this.colonyPhase + k * 0.04,
            0.3,
            0.15,
          );
          cx = p1.x;
          cz = p1.z;
          angle = a0;
          branchAngle = a0 + sRng.range(-1.2, 1.2);
          this.stats.organs += 2;
        }
        this.stats.fruitingBodies++;
      }

      // White-pruinose marginal soredia
      const nS = Math.round((tierF ? 22 : 12) * p.vesicleAbundance);
      for (let q = 0; q < nS; q++) {
        const qRng = rRng.fork(0x1900 + q * 11);
        const az = (q / nS) * TAU;
        const rr = patchR * qRng.range(0.94, 1.02);
        const base = v3(site.pos.x + Math.cos(az) * rr, site.pos.y + H * 0.18, site.pos.z + Math.sin(az) * rr);
        const g = H * 0.13 * qRng.vary(1.0, 0.3);
        this.emitClosedOvoid(hymeniumMesh, base, UP, g, g, 5, 3, mixRgb(colCrust, colInk, 0.08), colCrust, 0.6, 0.2, [0, 0, this.colonyPhase, 0]);
        this.stats.organs++;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 10. NOSTOC — writhing olive gelatinous star-jelly colonies
  // ---------------------------------------------------------------------------

  private buildNostocCommune(
    tier: number,
    holdfastMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colGel = hexToLinearRgb(p.huePrimary);
    const colDeep = hexToLinearRgb(p.hueSecondary);
    const colChain = hexToLinearRgb(p.hueAccent);
    const colSheath = hexToLinearRgb(p.huePolyp);
    const tierF = tier >= 3;
    const H = Math.max(0.008, p.colonyHeight);

    const sites = this.layoutColony(0.2 * p.canopySpread * this.siteScale());
    for (const site of sites) {
      const sRng = this.rng.fork(0x1a00 + site.idx * 47);
      // The colony is a mass of coalesced gelatinous lobes; each is a low closed ovoid.
      const nLobes = Math.round((tierF ? 16 : 10) * p.organDensity);
      for (let l = 0; l < nLobes; l++) {
        const lRng = sRng.fork(0x1a40 + l * 17);
        const az = l * GOLDEN_ANGLE;
        const rr = H * 0.9 * Math.sqrt((l + 0.5) / nLobes) * lRng.vary(1.0, 0.2);
        const base = v3(site.pos.x + Math.cos(az) * rr, site.pos.y + H * 0.02, site.pos.z + Math.sin(az) * rr);
        const lobeR = H * 0.42 * lRng.vary(1.0, 0.22);
        // squashed, low-domed callus
        this.emitClosedOvoid(
          capsMesh,
          base,
          normalize(v3(lRng.range(-0.2, 0.2), 1, lRng.range(-0.2, 0.2))),
          lobeR * 1.5,
          lobeR,
          tierF ? 12 : 8,
          5,
          mixRgb(colDeep, colGel, 0.35),
          mixRgb(colGel, colChain, 0.25),
          0.34,
          Math.max(0.65, p.translucency),
          [0.1, this.evalFlex(base, H, 0.34 * p.windSway), this.colonyPhase + l * 0.03, 0],
        );
        this.stats.stands++;
      }

      // Writhing bead-chain filaments on the surface (Nostoc's trichomes in mucilage)
      const nChain = Math.round((tierF ? 26 : 15) * p.organDensity);
      for (let c = 0; c < nChain; c++) {
        const cRng = sRng.fork(0x1a80 + c * 19);
        const az0 = c * GOLDEN_ANGLE;
        const r0 = H * 0.9 * Math.sqrt(cRng.range(0.02, 0.9));
        let cx = site.pos.x + Math.cos(az0) * r0;
        let cz = site.pos.z + Math.sin(az0) * r0;
        let cy = site.pos.y + H * 0.16;
        let ang = cRng.range(0, TAU);
        const beadR = H * 0.16 * cRng.range(0.75, 1.3);
        const nBead = tierF ? 11 : 6;
        for (let b = 0; b < nBead; b++) {
          const bRng = cRng.fork(0x1ac0 + b * 7);
          ang += bRng.range(-0.8, 0.8);
          cx += Math.cos(ang) * beadR * 1.75;
          cz += Math.sin(ang) * beadR * 1.75;
          cy = site.pos.y + H * (0.14 + 0.06 * Math.sin(b * 0.9 + c));
          const cyl = 0.42 * Math.sqrt(Math.max(0, 1 - Math.pow(r0 / (H * 0.9), 2)));
          const pt = v3(cx, cy + site.pos.y * 0 + cyl * H, cz);
          this.emitClosedOvoid(
            hymeniumMesh,
            pt,
            normalize(v3(bRng.range(-0.3, 0.3), 1, bRng.range(-0.3, 0.3))),
            beadR * 1.1,
            beadR * 0.78,
            tierF ? 7 : 5,
            4,
            mixRgb(colChain, colSheath, 0.3),
            mixRgb(colChain, colGel, 0.3),
            0.3,
            Math.max(0.7, p.translucency),
            [0.2, this.evalFlex(pt, H, 0.55 * p.windSway), this.colonyPhase + b * 0.05, 0],
          );
          this.stats.organs++;
        }
      }

      // Sheath envelope: the shared mucilaginous rind under the lobes
      this.emitClosedOvoid(
        holdfastMesh,
        add(site.pos, v3(0, -H * 0.1, 0)),
        UP,
        H * 0.16,
        H * 0.72,
        13,
        4,
        mixRgb(colBase, colDeep, 0.3),
        mixRgb(colSheath, colGel, 0.55),
        0.5,
        Math.max(0.6, p.translucency),
        [0, 0, this.colonyPhase, 0],
      );
      this.stats.holdings++;
    }
    void stipeMesh;

    // Dry-state crust ring: Nostoc shrivels to a black sheet between rains.
    const nDry = Math.round((tierF ? 22 : 12) * p.vesicleAbundance);
    for (let d = 0; d < nDry; d++) {
      const dRng = this.rng.fork(0x1b00 + d * 13);
      const site = sites[d % Math.max(1, sites.length)];
      if (!site) break;
      const az = d * GOLDEN_ANGLE;
      const rr = H * dRng.range(1.1, 2.4);
      const base = v3(site.pos.x + Math.cos(az) * rr, site.pos.y + 0.0008, site.pos.z + Math.sin(az) * rr);
      const g = H * 0.12 * dRng.vary(1.0, 0.4);
      this.emitClosedOvoid(hymeniumMesh, base, UP, g * 0.5, g, 5, 3, mixRgb(colSheath, hexToLinearRgb('#191408'), 0.4), colSheath, 0.7, 0.2, [0, 0, this.colonyPhase, 0]);
      this.stats.organs++;
    }
  }

  // ---------------------------------------------------------------------------
  // 11. OSCILLATORIA — swaying cyanobacterial filament turf
  // ---------------------------------------------------------------------------

  private buildOscillatoriaPrinceps(
    tier: number,
    holdfastMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colFil = hexToLinearRgb(p.huePrimary);
    const colDeep = hexToLinearRgb(p.hueSecondary);
    const colGlow = hexToLinearRgb(p.hueAccent);
    const colHormo = hexToLinearRgb(p.huePolyp);
    const tierF = tier >= 3;
    const H = Math.max(0.015, p.colonyHeight);
    const swayGain = 0.8 * p.windSway;

    // A cyanobacterial mat: a soft low dome of mucilage with filaments rising from it.
    const matR = H * 3.1;
    const cols = tierF ? 32 : 20;
    const rows = tierF ? 10 : 7;
    const gridPos: V3[][] = [];
    const gridCol: RGB[][] = [];
    const gridWind: WindVec[][] = [];
    for (let r = 0; r <= rows; r++) {
      const rf = r / rows;
      const pRow: V3[] = [];
      const cRow: RGB[] = [];
      const wRow: WindVec[] = [];
      for (let c = 0; c <= cols; c++) {
        const th = (c / cols) * TAU;
        const rr = matR * Math.pow(rf, 0.9);
        const z = H * 0.3 * Math.sqrt(Math.max(0, 1 - rf * rf)) * (1 + 0.16 * Math.sin(th * 9 + rf * 7));
        const pt = v3(this.groundOrigin.x + Math.cos(th) * rr, this.groundOrigin.y + H * 0.02 + z, this.groundOrigin.z + Math.sin(th) * rr);
        pRow.push(pt);
        cRow.push(mixRgb(colDeep, colFil, 0.35 + 0.3 * Math.cos(th * 7 + rf * 9)));
        wRow.push([0.05, 0.02, this.colonyPhase, 0]);
      }
      gridPos.push(pRow);
      gridCol.push(cRow);
      gridWind.push(wRow);
    }
    this.emitClosedGridShell(capsMesh, gridPos, gridCol, gridWind, 0.45, Math.max(0.5, p.translucency));
    this.stats.stands++;

    this.emitClosedOvoid(
      holdfastMesh,
      add(this.groundOrigin, v3(0, -H * 0.1, 0)),
      UP,
      H * 0.2,
      matR * 1.04,
      13,
      4,
      mixRgb(colBase, colDeep, 0.45),
      colBase,
      0.7,
      0.3,
      [0, 0, this.colonyPhase, 0],
    );
    this.stats.holdings++;

    // Filament tufts: long, whip-like, swaying trichomes with faint septa.
    const nTufts = Math.round((tierF ? 110 : 62) * p.organDensity);
    for (let t = 0; t < nTufts; t++) {
      const tRng = this.rng.fork(0x1c00 + t * 23);
      const az = t * GOLDEN_ANGLE;
      const rr = matR * Math.sqrt((t + 0.5) / nTufts) * tRng.vary(1.0, 0.2);
      const base = v3(this.groundOrigin.x + Math.cos(az) * rr, this.groundOrigin.y + H * 0.14, this.groundOrigin.z + Math.sin(az) * rr);
      const len = H * tRng.range(1.6, 3.2);
      const dir0 = normalize(v3(tRng.range(-0.35, 0.35), 1, tRng.range(-0.35, 0.35)));
      const curve = growCurve(
        base,
        dir0,
        anyPerpendicular(dir0),
        len,
        tierF ? 9 : 6,
        (t0, t1) => ({ pitch: 0.5 * Math.sin(t1 * 4.2 + t) * (t1 - t0), yaw: 0.9 * Math.cos(t1 * 3.1 + t) * (t1 - t0) }),
      );
      const r0 = H * (tierF ? 0.05 : 0.06) * clamp(p.organWidth / 0.18, 0.7, 1.5);
      this.emitCappedTentacleTube(
        hymeniumMesh,
        curve,
        tierF ? 6 : 5,
        (u) => Math.max(0.00018, r0 * (1 - 0.85 * Math.pow(u, 1.2))),
        (u) => {
          // septa banding + terminal hormogonium glow
          const band = 0.5 + 0.5 * Math.sin(u * 34 + t);
          let col = mixRgb(colFil, colDeep, 0.24 + 0.3 * band);
          if (u > 0.9) col = mixRgb(col, colGlow, (u - 0.9) * 6.0);
          return col;
        },
        0,
        swayGain,
        0.22,
        this.colonyPhase + t * 0.02,
        0.42,
        Math.max(0.5, p.translucency),
      );
      this.stats.organs++;
      this.stats.stands++;

      // Septum beads along a third of the trichomes for a segmented cyanobacterial read
      if (t % 3 === 0) {
        const nBead = tierF ? 7 : 4;
        for (let b = 1; b <= nBead; b++) {
          const u = b / (nBead + 1);
          const fr = curve.atT(u);
          const rb = Math.max(0.0003, r0 * (1 - 0.85 * Math.pow(u, 1.2)) * 1.25);
          this.emitClosedOvoid(
            hymeniumMesh,
            addScaled(fr.pos, fr.dir, -rb * 0.6),
            fr.dir,
            rb * 1.6,
            rb,
            tierF ? 6 : 4,
            3,
            mixRgb(colHormo, colFil, 0.3),
            mixRgb(colHormo, colDeep, 0.4),
            0.42,
            Math.max(0.5, p.translucency),
            [u, swayGain * u * u, this.colonyPhase + b * 0.03, 0],
          );
          this.stats.organs++;
        }
      }
    }
    void stipeMesh;
  }

  // ---------------------------------------------------------------------------
  // 12. THERMUS — stepped hot-spring sinter terraces with rust mats
  // ---------------------------------------------------------------------------

  private buildThermusAquaticus(
    tier: number,
    holdfastMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colSinter = hexToLinearRgb(p.huePrimary);
    const colSinter2 = hexToLinearRgb(p.hueSecondary);
    const colMat = hexToLinearRgb(p.hueAccent);
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colEddy = hexToLinearRgb(p.huePolyp);
    const tierF = tier >= 3;
    const H = Math.max(0.02, p.colonyHeight);

    const sites = this.layoutColony(0.18 * p.canopySpread * this.siteScale(), 2);
    for (const site of sites) {
      const sRng = this.rng.fork(0x1d00 + site.idx * 53);
      const nSteps = tierF ? 5 : 4;
      let prevY = site.pos.y;
      let prevR = H * 2.9 * sRng.range(0.9, 1.2);
      for (let st = 0; st < nSteps; st++) {
        const stRng = sRng.fork(0x1d40 + st * 19);
        const stepH = H * (0.16 + 0.1 * stRng.next());
        const r = prevR * stRng.range(0.66, 0.84);
        const cx = site.pos.x + stRng.range(-H * 0.18, H * 0.18);
        const cz = site.pos.z + stRng.range(-H * 0.18, H * 0.18);
        // Sinter terrace: a shallow closed dome (calcite travertine rim).
        const cols = tierF ? 30 : 18;
        const rows = tierF ? 8 : 5;
        const gridPos: V3[][] = [];
        const gridCol: RGB[][] = [];
        const gridWind: WindVec[][] = [];
        for (let rr2 = 0; rr2 <= rows; rr2++) {
          const rf = rr2 / rows;
          const pRow: V3[] = [];
          const cRow: RGB[] = [];
          const wRow: WindVec[] = [];
          for (let c = 0; c <= cols; c++) {
            const th = (c / cols) * TAU;
            const rimLift = 1 + 0.1 * Math.cos(th * 8 + st) * (1 - rf);
            const rad = r * Math.pow(rf, 0.92) * rimLift;
            const dome = stepH * Math.sqrt(Math.max(0, 1 - rf * rf)) + H * 0.05 * Math.cos(rf * 7 + th * 3);
            const pt = v3(cx + Math.cos(th) * rad, prevY + dome, cz + Math.sin(th) * rad);
            pRow.push(pt);
            const streak = 0.5 + 0.5 * Math.cos(th * 5 + rf * 4);
            cRow.push(mixRgb(mixRgb(colSinter, colSinter2, 0.35), colMat, 0.72 * Math.pow(streak, 1.8) * (0.25 + 0.75 * rf)));
            wRow.push([0, 0, this.colonyPhase, 0]);
          }
          gridPos.push(pRow);
          gridCol.push(cRow);
          gridWind.push(wRow);
        }
        this.emitClosedGridShell(capsMesh, gridPos, gridCol, gridWind, 0.72, 0.24);
        this.stats.stands++;

        // Orange/rust microbial mat painting the terrace rim (thick biofilm shell)
        // Rust-orange thermophile mat painting the terrace *rim* (an annular band,
        // left open over the sinter crown so the white travertine reads through).
        const matRows = tierF ? 6 : 4;
        const matGrid: V3[][] = [];
        const matCol: RGB[][] = [];
        const matWind: WindVec[][] = [];
        for (let mr = 0; mr <= matRows; mr++) {
          const mf = 0.62 + 0.38 * (mr / matRows);
          const pRow: V3[] = [];
          const cRow: RGB[] = [];
          const wRow: WindVec[] = [];
          for (let c = 0; c <= cols; c++) {
            const th = (c / cols) * TAU;
            const rimLift = 1 + 0.1 * Math.cos(th * 8 + st) * (1 - mf);
            const rad = r * mf * rimLift;
            const dome = stepH * Math.sqrt(Math.max(0, 1 - mf * mf)) * 0.98;
            const pt = v3(cx + Math.cos(th) * rad, prevY + dome + H * 0.012, cz + Math.sin(th) * rad);
            pRow.push(pt);
            const band = 0.5 + 0.5 * Math.cos(th * 7 + mr * 1.3 + st);
            cRow.push(mixRgb(colMat, mixRgb(colEddy, colSinter, 0.35), 0.35 * band));
            wRow.push([0, 0, this.colonyPhase, 0]);
          }
          matGrid.push(pRow);
          matCol.push(cRow);
          matWind.push(wRow);
        }
        this.emitClosedGridShell(hymeniumMesh, matGrid, matCol, matWind, 0.5, Math.max(0.45, p.translucency));
        this.stats.organs++;

        // Eddy streamers: filamentous Thermus wisps trailing down the step lip
        const nWisp = Math.round((tierF ? 22 : 12) * p.organDensity);
        for (let w2 = 0; w2 < nWisp; w2++) {
          const wRng = stRng.fork(0x1d80 + w2 * 13);
          const az = (w2 / nWisp) * TAU + wRng.range(-0.1, 0.1);
          const rimPt = v3(cx + Math.cos(az) * r * 0.96, prevY + H * 0.05, cz + Math.sin(az) * r * 0.96);
          const len = H * 0.2 * wRng.range(0.6, 1.4);
          const outward = v3(Math.cos(az), 0, Math.sin(az));
          const curve = this.curveFromPoints([
            rimPt,
            addScaled(rimPt, normalize(add(scale(outward, 0.7), v3(0, -0.7, 0))), len * 0.5),
            add(rimPt, v3(outward.x * len * 0.8, -len, outward.z * len * 0.8)),
          ]);
          this.emitClosedTube(hymeniumMesh, curve, (u) => Math.max(0.00025, H * 0.028 * (1 - 0.6 * u)), 4, () => mixRgb(colMat, colEddy, 0.4), 0, 0.02, this.colonyPhase + w2 * 0.03, 0.5, 0.5);
          this.stats.organs++;
        }

        prevY += stepH * 0.82;
        prevR = r;
      }
      // Travertine apron at the base
      this.emitClosedOvoid(
        holdfastMesh,
        add(site.pos, v3(0, -H * 0.09, 0)),
        UP,
        H * 0.2,
        H * 3.1,
        15,
        4,
        mixRgb(colBase, hexToLinearRgb('#241d14'), 0.3),
        colBase,
        0.8,
        0.16,
        [0, 0, this.colonyPhase, 0],
      );
      this.stats.holdings++;
    }
    void stipeMesh;
  }

  // ---------------------------------------------------------------------------
  // 13. HALOBACTERIUM — cubic halite crystals in a rose brine bloom
  // ---------------------------------------------------------------------------

  private buildHalobacteriumSalinarum(
    tier: number,
    holdfastMesh: PartMesh,
    _stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colCrystal = hexToLinearRgb(p.huePrimary);
    const colCrystal2 = hexToLinearRgb(p.hueSecondary);
    const colBrine = hexToLinearRgb(p.hueAccent);
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colFacet = hexToLinearRgb(p.huePolyp);
    const tierF = tier >= 3;
    const H = Math.max(0.01, p.colonyHeight);

    // Brine pool sheet: a rose-tinted shallow basin holding the salt bloom.
    const poolR = H * 4.6 * this.siteScale();
    const cols = tierF ? 34 : 20;
    const rows = tierF ? 9 : 6;
    const gridPos: V3[][] = [];
    const gridCol: RGB[][] = [];
    const gridWind: WindVec[][] = [];
    for (let r = 0; r <= rows; r++) {
      const rf = r / rows;
      const pRow: V3[] = [];
      const cRow: RGB[] = [];
      const wRow: WindVec[] = [];
      for (let c = 0; c <= cols; c++) {
        const th = (c / cols) * TAU;
        const rr = poolR * Math.pow(rf, 0.92);
        const crust = 0.5 + 0.5 * Math.cos(th * 6 + rf * 8);
        const pt = v3(
          this.groundOrigin.x + Math.cos(th) * rr,
          this.groundOrigin.y + H * 0.02 + H * 0.06 * crust * (1 - rf * 0.5),
          this.groundOrigin.z + Math.sin(th) * rr,
        );
        pRow.push(pt);
        cRow.push(mixRgb(colCrystal, mixRgb(colBrine, colCrystal2, 0.5), 0.4 + 0.4 * crust));
        wRow.push([0, 0, this.colonyPhase, 0]);
      }
      gridPos.push(pRow);
      gridCol.push(cRow);
      gridWind.push(wRow);
    }
    this.emitClosedGridShell(capsMesh, gridPos, gridCol, gridWind, 0.3, Math.max(0.5, p.translucency));
    this.stats.stands++;

    this.emitClosedOvoid(
      holdfastMesh,
      add(this.groundOrigin, v3(0, -H * 0.07, 0)),
      UP,
      H * 0.16,
      poolR * 1.03,
      15,
      4,
      mixRgb(colBase, hexToLinearRgb('#2a1a1c'), 0.35),
      colBase,
      0.42,
      0.4,
      [0, 0, this.colonyPhase, 0],
    );
    this.stats.holdings++;

    // Cubic / hopper halite crystals — real rock-salt habits: stacked square steps.
    const nCry = Math.round((tierF ? 54 : 32) * p.organDensity);
    for (let q = 0; q < nCry; q++) {
      const qRng = this.rng.fork(0x1e00 + q * 29);
      const az = q * GOLDEN_ANGLE;
      const rr = poolR * Math.sqrt(qRng.range(0.02, 0.9)) * 0.92;
      const base = v3(this.groundOrigin.x + Math.cos(az) * rr, this.groundOrigin.y + H * 0.01, this.groundOrigin.z + Math.sin(az) * rr);
      const size = H * qRng.range(1.5, 3.2);
      const yaw = qRng.range(0, TAU);
      const tiltAmt = qRng.range(-0.22, 0.22);
      const up = normalize(v3(Math.cos(yaw) * tiltAmt, 1, Math.sin(yaw) * tiltAmt));
      const rightA = normalize(v3(Math.cos(yaw), 0, Math.sin(yaw)));
      const upA = normalize(cross(up, rightA));

      // Cube: 6 quad facets, welded by shared corner vertices.
      const corners: number[] = [];
      const hh = size * 0.5;
      const offs: V3[] = [];
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          for (const sz of [-1, 1]) {
            offs.push(add(base, add(add(scale(rightA, sx * hh), scale(up, sy * hh)), scale(upA, sz * hh))));
          }
        }
      }
      // index chart: (sx,sy,sz) → 0..7 in order [(-,-,-),(-,-,+),(-,+,-),(-,+,+),(+,-,-),(+,-,+),(+,+,-),(+,+,+)]
      for (const o of offs) {
        corners.push(
          hymeniumMesh.addVertex({
            x: o.x, y: o.y, z: o.z,
            nx: up.x, ny: up.y, nz: up.z,
            tx: rightA.x, ty: rightA.y, tz: rightA.z,
            u: 0.5, v: 0.5,
            color: mixRgb(colCrystal, colFacet, qRng.next() * 0.4),
            wind: [0.02, 0.004, this.colonyPhase, 0],
            pivot: this.groundOrigin,
            roughness: 0.16,
            translucency: Math.max(0.6, p.translucency),
            detailMetric: 0.8,
            anatomyLevel: 3,
          }),
        );
      }
      const idx = (sx: number, sy: number, sz: number): number =>
        corners[(sx < 0 ? 0 : 4) + (sy < 0 ? 0 : 2) + (sz < 0 ? 0 : 1)];
      // six faces, wound outward
      hymeniumMesh.addQuad(idx(1, -1, -1), idx(1, 1, -1), idx(1, 1, 1), idx(1, -1, 1));
      hymeniumMesh.addQuad(idx(-1, -1, 1), idx(-1, 1, 1), idx(-1, 1, -1), idx(-1, -1, -1));
      hymeniumMesh.addQuad(idx(-1, 1, -1), idx(-1, 1, 1), idx(1, 1, 1), idx(1, 1, -1));
      hymeniumMesh.addQuad(idx(-1, -1, 1), idx(-1, -1, -1), idx(1, -1, -1), idx(1, -1, 1));
      hymeniumMesh.addQuad(idx(-1, -1, 1), idx(1, -1, 1), idx(1, 1, 1), idx(-1, 1, 1));
      hymeniumMesh.addQuad(idx(-1, 1, -1), idx(1, 1, -1), idx(1, -1, -1), idx(-1, -1, -1));
      this.stats.fruitingBodies++;

      // Hopper step: a smaller cube perched on the top face
      if (q % 3 === 0) {
        const s2 = size * 0.46;
        const topBase = addScaled(base, up, hh + s2 * 0.45);
        const c2: number[] = [];
        const o2: V3[] = [];
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
          o2.push(add(topBase, add(add(scale(rightA, sx * s2 * 0.5), scale(up, sy * s2 * 0.5)), scale(upA, sz * s2 * 0.5))));
        }
        for (const o of o2) {
          c2.push(
            hymeniumMesh.addVertex({
              x: o.x, y: o.y, z: o.z,
              nx: up.x, ny: up.y, nz: up.z,
              tx: rightA.x, ty: rightA.y, tz: rightA.z,
              u: 0.5, v: 0.5,
              color: mixRgb(colFacet, colCrystal, 0.4),
              wind: [0.02, 0.004, this.colonyPhase, 0],
              pivot: this.groundOrigin,
              roughness: 0.14,
              translucency: Math.max(0.7, p.translucency),
              detailMetric: 0.9,
              anatomyLevel: 3,
            }),
          );
        }
        const i2 = (sx: number, sy: number, sz: number): number => c2[(sx < 0 ? 0 : 4) + (sy < 0 ? 0 : 2) + (sz < 0 ? 0 : 1)];
        hymeniumMesh.addQuad(i2(1, -1, -1), i2(1, 1, -1), i2(1, 1, 1), i2(1, -1, 1));
        hymeniumMesh.addQuad(i2(-1, -1, 1), i2(-1, 1, 1), i2(-1, 1, -1), i2(-1, -1, -1));
        hymeniumMesh.addQuad(i2(-1, 1, -1), i2(-1, 1, 1), i2(1, 1, 1), i2(1, 1, -1));
        hymeniumMesh.addQuad(i2(-1, -1, 1), i2(-1, -1, -1), i2(1, -1, -1), i2(1, -1, 1));
        hymeniumMesh.addQuad(i2(-1, -1, 1), i2(1, -1, 1), i2(1, 1, 1), i2(-1, 1, 1));
        hymeniumMesh.addQuad(i2(-1, 1, -1), i2(1, 1, -1), i2(1, -1, -1), i2(-1, -1, -1));
        this.stats.fruitingBodies++;
      }
      this.stats.organs += 6;
    }

    // Rose brine bloom vesicles: the pink Halobacterium pigment cells themselves
    const nCell = Math.round((tierF ? 70 : 40) * p.vesicleAbundance);
    for (let c = 0; c < nCell; c++) {
      const cRng = this.rng.fork(0x1f00 + c * 17);
      const az = c * GOLDEN_ANGLE;
      const rr = poolR * Math.sqrt(cRng.range(0.02, 0.98));
      const base = v3(this.groundOrigin.x + Math.cos(az) * rr, this.groundOrigin.y + H * cRng.range(0.02, 0.09), this.groundOrigin.z + Math.sin(az) * rr);
      const g = H * cRng.range(0.06, 0.16);
      this.emitClosedOvoid(
        hymeniumMesh,
        base,
        UP,
        g * 1.2,
        g * 0.62,
        tierF ? 6 : 4,
        3,
        mixRgb(colBrine, colCrystal, 0.4),
        colBrine,
        0.28,
        Math.max(0.6, p.translucency),
        [0, 0, this.colonyPhase, 0],
      );
      this.stats.organs++;
    }
  }

  // ---------------------------------------------------------------------------
  // 14. BACILLUS SUBTILIS — wrinkled dendritic spreading pellicle
  // ---------------------------------------------------------------------------

  private buildBacillusSubtilis(
    tier: number,
    holdfastMesh: PartMesh,
    _stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colPellicle = hexToLinearRgb(p.huePrimary);
    const colThin = hexToLinearRgb(p.hueSecondary);
    const colSheen = hexToLinearRgb(p.hueAccent);
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colWrinkle = hexToLinearRgb(p.huePolyp);
    const tierF = tier >= 3;
    const H = Math.max(0.008, p.colonyHeight);
    const R = H * 7.6 * this.siteScale();

    // The pellicle itself: a sheet with a characteristic branching wrinkle network.
    const cols = tierF ? 64 : 38;
    const rows = tierF ? 26 : 16;
    const gridPos: V3[][] = [];
    const gridCol: RGB[][] = [];
    const gridWind: WindVec[][] = [];
    const seed = this.rng.range(0, 1000);
    for (let r = 0; r <= rows; r++) {
      const rf = r / rows;
      const pRow: V3[] = [];
      const cRow: RGB[] = [];
      const wRow: WindVec[] = [];
      for (let c = 0; c <= cols; c++) {
        const th = (c / cols) * TAU;
        const rr = R * Math.pow(rf, 0.94) * (1 + 0.14 * Math.cos(th * 5 + rf * 3.0));
        const th01 = rf;
        // Dendritic wrinkle field: radial folds branching outward (Eden-like)
        const branch = Math.cos(th * 9 + Math.sin(rf * 4.2 + seed) * 2.0);
        const ridge = Math.pow(0.5 + 0.5 * branch, 2.4);
        const fine = fbm3(Math.cos(th) * 3.2, rf * 5.5, Math.sin(th) * 3.2, (seed * 97) & 0xffff, 3);
        const relief =
          H *
          (1.35 * Math.pow(1 - rf, 0.55) * Math.pow(ridge, 1.7) * p.ruffleWave +
            0.62 * fine +
            0.4 * Math.sin(rf * Math.PI));
        const pt = v3(this.groundOrigin.x + Math.cos(th) * rr, this.groundOrigin.y + H * 0.05 + Math.max(-H * 0.03, relief), this.groundOrigin.z + Math.sin(th) * rr);
        pRow.push(pt);
        let col = mixRgb(colThin, colPellicle, 0.2 + 0.8 * Math.pow(ridge, 0.7));
        // thin-film interference sheen on the highest crests
        col = mixRgb(col, colSheen, smoothstep(0.55, 1.0, ridge) * 0.7);
        cRow.push(col);
        wRow.push([th01 * 0.2, 0.02 * p.windSway, this.colonyPhase, 0]);
      }
      gridPos.push(pRow);
      gridCol.push(cRow);
      gridWind.push(wRow);
    }
    this.emitClosedGridShell(capsMesh, gridPos, gridCol, gridWind, 0.34, Math.max(0.6, p.translucency));
    this.stats.stands++;

    // Agar/petri base disc
    this.emitClosedOvoid(
      holdfastMesh,
      add(this.groundOrigin, v3(0, -H * 0.16, 0)),
      UP,
      H * 0.3,
      R * 1.02,
      15,
      4,
      mixRgb(colBase, colWrinkle, 0.25),
      colBase,
      0.6,
      0.3,
      [0, 0, this.colonyPhase, 0],
    );
    this.stats.holdings++;

    // Raised wrinkle ridges tracing the dendritic folds
    const nRidge = Math.round((tierF ? 34 : 18) * p.organDensity);
    for (let w = 0; w < nRidge; w++) {
      const wRng = this.rng.fork(0x2000 + w * 23);
      const az0 = wRng.range(0, TAU);
      let az = az0;
      const pts: V3[] = [];
      for (let sIdx = 0; sIdx <= 6; sIdx++) {
        const sf = sIdx / 6;
        az += wRng.range(-0.14, 0.14);
        const rr = R * (0.06 + 0.86 * sf);
        const ridge = H * 0.36 * Math.pow(1 - sf, 0.7) + H * 0.18 * Math.sin(sf * Math.PI);
        pts.push(v3(this.groundOrigin.x + Math.cos(az) * rr, this.groundOrigin.y + H * 0.05 + ridge, this.groundOrigin.z + Math.sin(az) * rr));
      }
      const curve = this.curveFromPoints(pts);
      this.emitClosedTube(hymeniumMesh, curve, (u) => Math.max(0.0006, H * 0.16 * (1 - 0.7 * u)), tierF ? 6 : 5, (u) => mixRgb(colPellicle, colSheen, 0.25 + 0.4 * u), 0, 0.03, this.colonyPhase + w * 0.02, 0.3, Math.max(0.55, p.translucency));
      this.stats.organs++;
    }

    // Bright satellite colonies budding off the spreading front
    const nSat = Math.round((tierF ? 26 : 14) * p.vesicleAbundance);
    for (let s2 = 0; s2 < nSat; s2++) {
      const sRng = this.rng.fork(0x2080 + s2 * 13);
      const az = s2 * GOLDEN_ANGLE;
      const rr = R * sRng.range(0.9, 1.35);
      const base = v3(this.groundOrigin.x + Math.cos(az) * rr, this.groundOrigin.y + H * 0.03, this.groundOrigin.z + Math.sin(az) * rr);
      const g = H * sRng.range(0.12, 0.34);
      this.emitClosedOvoid(
        hymeniumMesh,
        base,
        UP,
        g * 0.5,
        g,
        tierF ? 9 : 6,
        4,
        mixRgb(colSheen, colPellicle, 0.35),
        colSheen,
        0.32,
        Math.max(0.6, p.translucency),
        [0, 0, this.colonyPhase, 0],
      );
      this.stats.organs++;
    }
  }

  // ---------------------------------------------------------------------------
  // 15. TRENTEPOHLIA — golden-orange felted algal crust
  // ---------------------------------------------------------------------------

  private buildTrentepohliaAurea(
    tier: number,
    holdfastMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colGold = hexToLinearRgb(p.huePrimary);
    const colDeep = hexToLinearRgb(p.hueSecondary);
    const colTip = hexToLinearRgb(p.hueAccent);
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colSpor = hexToLinearRgb(p.huePolyp);
    const tierF = tier >= 3;
    const H = Math.max(0.008, p.colonyHeight);
    const swayGain = 0.4 * p.windSway;

    const sites = this.layoutColony(0.2 * p.canopySpread * this.siteScale(), 3);
    for (const site of sites) {
      const sRng = this.rng.fork(0x2100 + site.idx * 47);
      const patchR = H * 6.6 * site.scale * sRng.vary(1.0, 0.16);

      // Felted velvety crust: dense low-pile mat with a soft rolling edge.
      const cols = tierF ? 40 : 24;
      const rows = tierF ? 12 : 8;
      const gridPos: V3[][] = [];
      const gridCol: RGB[][] = [];
      const gridWind: WindVec[][] = [];
      for (let r = 0; r <= rows; r++) {
        const rf = r / rows;
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: WindVec[] = [];
        for (let c = 0; c <= cols; c++) {
          const th = (c / cols) * TAU;
          const rr = patchR * Math.pow(rf, 0.9) * (1 + 0.08 * Math.cos(th * 6));
          const pile = 0.5 + 0.5 * Math.cos(th * 22 + rf * 9);
          const yy = site.pos.y + H * (0.2 * Math.sqrt(Math.max(0, 1 - rf * rf)) + 0.05 * pile * p.ruffleWave);
          const pt = v3(site.pos.x + Math.cos(th) * rr, yy, site.pos.z + Math.sin(th) * rr);
          pRow.push(pt);
          cRow.push(mixRgb(colDeep, colGold, 0.6 + 0.4 * pile));
          wRow.push([0, 0, this.colonyPhase, 0]);
        }
        gridPos.push(pRow);
        gridCol.push(cRow);
        gridWind.push(wRow);
      }
      this.emitClosedGridShell(capsMesh, gridPos, gridCol, gridWind, 0.78, Math.max(0.35, p.translucency));
      this.stats.stands++;
      this.emitClosedOvoid(holdfastMesh, add(site.pos, v3(0, -H * 0.06, 0)), UP, H * 0.14, patchR * 1.02, 13, 3, mixRgb(colBase, colDeep, 0.4), colBase, 0.84, 0.16, [0, 0, this.colonyPhase, 0]);
      this.stats.holdings++;

      // Filament felt: short erect orange-green filaments packed across the crust
      const nFil = Math.round((tierF ? 190 : 105) * p.organDensity);
      for (let f = 0; f < nFil; f++) {
        const fRng = sRng.fork(0x2180 + f * 17);
        const az = f * GOLDEN_ANGLE;
        const rr = patchR * Math.sqrt((f + 0.5) / nFil) * fRng.vary(1.0, 0.14);
        const base = v3(site.pos.x + Math.cos(az) * rr, site.pos.y + H * 0.14, site.pos.z + Math.sin(az) * rr);
        const len = H * fRng.range(0.7, 1.7);
        const dir0 = normalize(v3(fRng.range(-0.28, 0.28), 1, fRng.range(-0.28, 0.28)));
        const curve = growCurve(base, dir0, anyPerpendicular(dir0), len, tierF ? 5 : 4, (t0, t1) => ({ pitch: 0.22 * Math.sin(t1 * 3.4 + f) * (t1 - t0), yaw: 0.3 * Math.cos(t1 * 2.6 + f) * (t1 - t0) }));
        const r0 = H * 0.055 * clamp(p.organWidth / 0.16, 0.7, 1.4);
        this.emitCappedTentacleTube(
          hymeniumMesh,
          curve,
          tierF ? 5 : 4,
          (u) => Math.max(0.00014, r0 * (1 - 0.8 * u)),
          (u) => mixRgb(colDeep, u > 0.7 ? colTip : colGold, 0.45 + 0.5 * u),
          0,
          swayGain,
          0.16,
          this.colonyPhase + f * 0.02,
          0.5,
          Math.max(0.4, p.translucency),
        );
        this.stats.organs++;
      }

      // Erect sporangiophores ending in orange zoosporangia (the diagnostic Trentepohlia look)
      const nSpor = Math.round((tierF ? 22 : 12) * p.vesicleAbundance);
      for (let s2 = 0; s2 < nSpor; s2++) {
        const spRng = sRng.fork(0x2200 + s2 * 23);
        const az = s2 * GOLDEN_ANGLE + spRng.range(-0.2, 0.2);
        const rr = patchR * Math.sqrt(spRng.range(0.05, 0.9)) * 0.9;
        const basePos = v3(site.pos.x + Math.cos(az) * rr, site.pos.y + H * 0.16, site.pos.z + Math.sin(az) * rr);
        const stalkLen = H * spRng.range(0.4, 0.9);
        const d0 = normalize(v3(spRng.range(-0.18, 0.18), 1, spRng.range(-0.18, 0.18)));
        const stalk = growCurve(basePos, d0, anyPerpendicular(d0), stalkLen, tierF ? 6 : 4, (t0, t1) => ({ pitch: 0.1 * (t1 - t0), yaw: 0 }));
        this.emitClosedTube(stipeMesh, stalk, (u) => Math.max(0.0004, H * 0.07 * (1 - 0.4 * u)), tierF ? 6 : 5, () => mixRgb(colSpor, colGold, 0.3), 0, swayGain, this.colonyPhase, 0.55, 0.4);
        const tip = stalk.atT(1.0);
        const sapR = H * 0.11 * spRng.range(0.7, 1.3);
        this.emitClosedOvoid(
          hymeniumMesh,
          addScaled(tip.pos, tip.dir, -sapR * 0.4),
          tip.dir,
          sapR * 2.1,
          sapR,
          tierF ? 9 : 6,
          5,
          mixRgb(colSpor, colGold, 0.2),
          colTip,
          0.4,
          Math.max(0.5, p.translucency),
          [saturate((tip.pos.y - this.groundOrigin.y) / H), this.evalFlex(tip.pos, H, swayGain), this.colonyPhase, 0],
        );
        this.stats.fruitingBodies++;
        this.stats.organs++;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 16. CHAETOCEROS — silica frustule chain with long setae
  // ---------------------------------------------------------------------------

  private buildChaetocerosDiatom(
    tier: number,
    holdfastMesh: PartMesh,
    _stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colGlass = hexToLinearRgb(p.huePrimary);
    const colGlass2 = hexToLinearRgb(p.hueSecondary);
    const colChloro = hexToLinearRgb(p.hueAccent);
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colSeta = hexToLinearRgb(p.huePolyp);
    const tierF = tier >= 3;
    const H = Math.max(0.008, p.colonyHeight);
    const swayGain = 0.45 * p.windSway;

    const sites = this.layoutColony(0.18 * p.canopySpread * this.siteScale(), 3);
    for (const site of sites) {
      const sRng = this.rng.fork(0x2300 + site.idx * 41);
      // Each colony is a floating chain of frustules joined corner-to-corner.
      const nChain = Math.round((tierF ? 9 : 6) * p.organDensity);
      for (let ch = 0; ch < nChain; ch++) {
        const cRng = sRng.fork(0x2340 + ch * 17);
        const az = ch * GOLDEN_ANGLE;
        const startR = H * cRng.range(0.2, 2.2);
        const start = v3(site.pos.x + Math.cos(az) * startR, site.pos.y + H * cRng.range(0.05, 0.3), site.pos.z + Math.sin(az) * startR);
        const nCell = tierF ? 5 : 4;
        let cur = start;
        const heading = cRng.range(0, TAU);
        const chainDir = normalize(v3(Math.cos(heading), cRng.range(0.05, 0.35), Math.sin(heading)));
        const cellHalf = H * cRng.range(0.5, 0.85);
        for (let cell = 0; cell < nCell; cell++) {
          const cellRng = cRng.fork(0x2380 + cell * 13);
          const centre = addScaled(cur, chainDir, cellHalf * 1.02);
          const axisDir = normalize(add(chainDir, v3(0, cellRng.range(-0.1, 0.1), 0)));
          const radius = cellHalf * 0.72;
          // Frustule: two shallow thecae meeting at a cingulum. Build as a closed
          // "barrel" (cylinder of curved wall + top & bottom valves) using a grid.
          const cols = tierF ? 18 : 11;
          const rows = 4;
          const gridPos: V3[][] = [];
          const gridCol: RGB[][] = [];
          const gridWind: WindVec[][] = [];
          const right = anyPerpendicular(axisDir);
          const up2 = normalize(cross(axisDir, right));
          for (let r = 0; r <= rows; r++) {
            const rf = r / rows;
            const pRow: V3[] = [];
            const cRow: RGB[] = [];
            const wRow: WindVec[] = [];
            // profile: valve, waist, waist, valve
            const prof = Math.sin(Math.PI * rf * 0.5 + 0.0001) ** 0.6;
            const half = rf < 0.5 ? rf * 2 : (1 - rf) * 2;
            const rad = radius * (0.62 + 0.38 * Math.sqrt(Math.max(0.02, prof))) * (0.88 + 0.12 * Math.cos(rf * Math.PI));
            const along = (rf - 0.5) * cellHalf * 2;
            for (let c = 0; c <= cols; c++) {
              const th = (c / cols) * TAU;
              const ridge = 1 + 0.06 * Math.cos(th * 8);
              const pt = add(
                addScaled(centre, axisDir, along),
                add(scale(right, Math.cos(th) * rad * ridge), scale(up2, Math.sin(th) * rad * ridge)),
              );
              pRow.push(pt);
              const band = 0.5 + 0.5 * Math.cos(th * 6 + rf * 4);
              const waist = 1 - Math.abs(rf - 0.5) * 1.7;
              cRow.push(
                mixRgb(
                  mixRgb(colGlass, colGlass2, 0.45 + 0.3 * band),
                  colChloro,
                  0.48 * Math.pow(clamp(waist, 0, 1), 1.9) * (0.45 + 0.55 * band),
                ),
              );
              wRow.push([saturate((pt.y - this.groundOrigin.y) / H), this.evalFlex(pt, H, swayGain), this.colonyPhase + cell * 0.05, 0]);
            }
            gridPos.push(pRow);
            gridCol.push(cRow);
            gridWind.push(wRow);
          }
          this.emitClosedGridShell(capsMesh, gridPos, gridCol, gridWind, 0.12, Math.max(0.8, p.translucency));
          this.stats.stands++;

          // Long siliceous setae: straight spines radiating from each valve rim.
          const nSeta = tierF ? 4 : 2;
          for (let s2 = 0; s2 < nSeta; s2++) {
            const setaRng = cellRng.fork(0x2400 + s2 * 7);
            const th = (s2 / nSeta) * TAU + cellRng.range(-0.3, 0.3) + cell * 0.4;
            const biphasic = s2 % 2 === 0 ? 1 : -1;
            const rimPt = add(
              addScaled(centre, axisDir, (setaRng.next() - 0.5) * cellHalf * 1.5),
              add(scale(right, Math.cos(th) * radius * 0.92), scale(up2, Math.sin(th) * radius * 0.92)),
            );
            const setaLen = H * setaRng.range(1.2, 2.6);
            const sDir = normalize(add(add(scale(right, Math.cos(th) * 0.92), scale(up2, Math.sin(th) * 0.92)), v3(0, biphasic * 0.5, 0)));
            // graceful curve out then away from the chain axis
            const p1 = addScaled(rimPt, sDir, setaLen * 0.5);
            const p2 = add(addScaled(rimPt, sDir, setaLen), v3(0, biphasic * setaLen * 0.3, 0));
            const curve = this.curveFromPoints([rimPt, p1, p2]);
            this.emitCappedTentacleTube(
              hymeniumMesh,
              curve,
              tierF ? 5 : 4,
              (u) => Math.max(0.00018, H * 0.03 * (1 - 0.9 * u)),
              (u) => mixRgb(colSeta, colGlass, 0.3 * u),
              0,
              swayGain * 1.2,
              0.24,
              this.colonyPhase + cell * 0.03,
              0.2,
              Math.max(0.75, p.translucency),
            );
            this.stats.organs++;
          }

          // One chloroplast plaque per frustule (golden-brown, the diatom signature)
          const chloroR = radius * 0.46;
          this.emitClosedOvoid(
            hymeniumMesh,
            addScaled(centre, right, -chloroR * 0.2),
            right,
            chloroR * 2.2,
            chloroR * 0.8,
            tierF ? 10 : 7,
            4,
            mixRgb(colChloro, colGlass, 0.25),
            mixRgb(colChloro, colGlass2, 0.4),
            0.3,
            Math.max(0.6, p.translucency),
            [saturate((centre.y - this.groundOrigin.y) / H), this.evalFlex(centre, H, swayGain), this.colonyPhase + cell * 0.05, 0],
          );
          this.stats.organs++;
          this.stats.fruitingBodies++;

          cur = addScaled(centre, chainDir, cellHalf * 1.0);
        }
      }
      this.stats.holdings++;
    }

    // The diatom mucus stalk anchoring the colony (a transparent closed tether)
    for (const site of sites) {
      const sRng = this.rng.fork(0x2500 + site.idx * 29);
      const base = add(site.pos, v3(0, 0.002, 0));
      const top = add(site.pos, v3(sRng.range(-0.01, 0.01), H * 0.22, sRng.range(-0.01, 0.01)));
      const curve = this.curveFromPoints([base, lerpV3(base, top, 0.5), top]);
      this.emitClosedTube(holdfastMesh, curve, (u) => Math.max(0.0004, H * 0.04 * (1 - 0.4 * u)), 5, () => mixRgb(colBase, colGlass, 0.4), 0, 0.1, this.colonyPhase, 0.2, Math.max(0.6, p.translucency));
      this.stats.organs++;
    }
  }

  // ---------------------------------------------------------------------------
  // 17. T4 BACTERIOPHAGE — icosahedral capsid, sheath, baseplate & tail fibres
  // ---------------------------------------------------------------------------

  private buildT4Bacteriophage(
    tier: number,
    holdfastMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colCapsid = hexToLinearRgb(p.huePrimary);
    const colCapsid2 = hexToLinearRgb(p.hueSecondary);
    const colGlow = hexToLinearRgb(p.hueAccent);
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colSteel = hexToLinearRgb(p.huePolyp);
    const tierF = tier >= 3;
    const H = Math.max(0.02, p.colonyHeight);
    const swayGain = 0.25 * p.windSway;

    const sites = this.layoutColony(0.16 * p.canopySpread * this.siteScale());
    for (const site of sites) {
      const sRng = this.rng.fork(0x2600 + site.idx * 43);
      const virH = H * sRng.vary(1.0, 0.14);
      const lean = p.windLeanDeg * DEG2RAD * 0.5 + sRng.range(-0.06, 0.06);
      const leanDir = normalize(v3(Math.cos(site.yaw), 0, Math.sin(site.yaw)));
      const axisDir = normalize(add(scale(UP, Math.cos(lean)), scale(leanDir, Math.sin(lean))));

      // Landing pad: host membrane patch the virion is docked to.
      const padR = virH * 0.26;
      this.emitClosedOvoid(
        holdfastMesh,
        add(site.pos, v3(0, -virH * 0.02, 0)),
        UP,
        virH * 0.09,
        padR,
        15,
        4,
        mixRgb(colBase, hexToLinearRgb('#141a1c'), 0.35),
        colBase,
        0.5,
        0.4,
        [0, 0, this.colonyPhase, 0],
      );
      this.stats.holdings++;

      // ---- TAIL SHEATH: the contractile ribbed tube ----
      const sheathLen = virH * 0.42;
      const sheathR = virH * 0.1;
      const sheathStart = add(site.pos, v3(0, virH * 0.06, 0));
      const sheathCurve = growCurve(sheathStart, axisDir, anyPerpendicular(axisDir), sheathLen, tierF ? 12 : 8, () => ({ pitch: 0, yaw: 0 }));
      this.emitClosedTube(
        stipeMesh,
        sheathCurve,
        (u) => sheathR * (1 + 0.12 * Math.sin(u * Math.PI * 9)) * (1 - 0.06 * u),
        tierF ? 12 : 8,
        (u) => mixRgb(colSteel, colCapsid2, 0.2 + 0.3 * (0.5 + 0.5 * Math.sin(u * Math.PI * 9))),
        0,
        swayGain * 0.35,
        this.colonyPhase,
        0.3,
        0.4,
      );
      this.stats.stands++;

      // 24 collar rings for the contractile sheath (discrete annuli)
      const nCollar = tierF ? 24 : 14;
      for (let c = 0; c < nCollar; c++) {
        const u = (c + 0.5) / nCollar;
        const fr = sheathCurve.atT(u);
        const rr = sheathR * 1.24 * (1 - 0.06 * u);
        const ring = this.ringCurve(fr.pos, fr.dir, rr);
        this.emitClosedTube(
          hymeniumMesh,
          ring,
          () => sheathR * 0.16,
          tierF ? 6 : 5,
          () => mixRgb(colSteel, colGlow, 0.25),
          0,
          0,
          this.colonyPhase + c * 0.02,
          0.3,
          0.35,
        );
        this.stats.organs++;
      }

      // ---- BASE PLATE + 6 LONG TAIL FIBRES + 6 SHORT FIBRES ----
      const basePlatePos = add(site.pos, v3(0, virH * 0.05, 0));
      const bpRight = anyPerpendicular(axisDir);
      const bpUp = normalize(cross(axisDir, bpRight));
      // hexagonal baseplate
      const hexR = sheathR * 1.8;
      const bpGrid: V3[][] = [];
      const bpCol: RGB[][] = [];
      const bpWind: WindVec[][] = [];
      for (let r = 0; r <= 2; r++) {
        const rf = r / 2;
        const pRow: V3[] = [];
        const cRow: RGB[] = [];
        const wRow: WindVec[] = [];
        for (let c = 0; c <= 6; c++) {
          const th = (c / 6) * TAU;
          const radial = add(scale(bpRight, Math.cos(th)), scale(bpUp, Math.sin(th)));
          const pt = add(addScaled(basePlatePos, axisDir, -rf * sheathR * 0.5), scale(radial, hexR * rf));
          pRow.push(pt);
          cRow.push(mixRgb(colSteel, colCapsid, 0.3));
          wRow.push([0.02, swayGain * 0.2, this.colonyPhase, 0]);
        }
        bpGrid.push(pRow);
        bpCol.push(cRow);
        bpWind.push(wRow);
      }
      this.emitClosedGridShell(hymeniumMesh, bpGrid, bpCol, bpWind, 0.28, 0.4);
      this.stats.organs++;

      const nFibre = 6;
      for (let f = 0; f < nFibre; f++) {
        const fRng = sRng.fork(0x2680 + f * 13);
        const th = (f / nFibre) * TAU;
        const radial = normalize(add(scale(bpRight, Math.cos(th)), scale(bpUp, Math.sin(th))));
        const colPt = addScaled(basePlatePos, radial, hexR * 0.94);
        // Long tail fibre: elbows out then down, kinked like a real T4
        const longLen = virH * 0.6 * fRng.range(0.85, 1.15);
        const p0 = colPt;
        const p1 = add(addScaled(colPt, radial, longLen * 0.42), v3(0, -longLen * 0.28, 0));
        const p2 = add(addScaled(colPt, radial, longLen * 0.58), v3(0, -longLen * 0.72, 0));
        const p3 = add(addScaled(colPt, radial, longLen * 0.85), v3(0, -longLen * 0.86, 0));
        const curve = this.curveFromPoints([p0, p1, p2, p3]);
        this.emitCappedTentacleTube(
          hymeniumMesh,
          curve,
          tierF ? 6 : 4,
          (u) => Math.max(0.00024, sheathR * 0.16 * (1 - 0.45 * u)),
          (u) => mixRgb(colSteel, colGlow, 0.2 + 0.3 * u),
          0,
          swayGain * 1.4,
          0.3,
          this.colonyPhase + f * 0.03,
          0.3,
          0.4,
        );
        this.stats.organs++;
        // terminal fibre plate
        const tip = curve.atT(1.0);
        this.emitClosedOvoid(hymeniumMesh, tip.pos, tip.dir, sheathR * 0.34, sheathR * 0.2, tierF ? 6 : 4, 3, colGlow, colSteel, 0.3, 0.4, [0.9, swayGain * 1.4, this.colonyPhase, 0]);
        this.stats.organs++;

        // short fibre interleaved between the longs
        const th2 = th + Math.PI / nFibre;
        const radial2 = normalize(add(scale(bpRight, Math.cos(th2)), scale(bpUp, Math.sin(th2))));
        const sBase = addScaled(basePlatePos, radial2, hexR * 0.8);
        const sLen = virH * 0.13;
        const sCurve = this.curveFromPoints([sBase, addScaled(sBase, radial2, sLen * 0.5), add(addScaled(sBase, radial2, sLen), v3(0, -sLen * 1.1, 0))]);
        this.emitCappedTentacleTube(hymeniumMesh, sCurve, tierF ? 5 : 4, (u) => Math.max(0.0002, sheathR * 0.1 * (1 - 0.5 * u)), () => colSteel, 0, swayGain * 0.9, 0.2, this.colonyPhase, 0.3, 0.4);
        this.stats.organs++;
      }

      // ---- ICOSAHEDRAL CAPSID + COLLAR ----
      const capsidCentre = add(sheathCurve.atT(1.0).pos, scale(axisDir, virH * 0.1));
      const capsidR = virH * 0.33;
      this.emitIcosahedron(
        capsMesh,
        capsidCentre,
        axisDir,
        capsidR,
        mixRgb(colCapsid, colCapsid2, 0.35),
        colGlow,
        tierF,
        this.colonyPhase,
        swayGain,
      );
      this.stats.fruitingBodies++;

      // collar (whisker) ring where sheath meets capsid
      const collarFr = sheathCurve.atT(1.0);
      const collarRing = this.ringCurve(collarFr.pos, collarFr.dir, sheathR * 1.9);
      this.emitClosedTube(hymeniumMesh, collarRing, () => sheathR * 0.28, tierF ? 8 : 6, () => mixRgb(colCapsid2, colGlow, 0.3), 0, 0, this.colonyPhase, 0.26, 0.4);
      this.stats.organs++;

      // capsid face 'whiskers' — 12 vertices studding neon protein spikes
      const icoVertCount = 12;
      for (let v = 0; v < icoVertCount; v++) {
        const vRng = sRng.fork(0x2700 + v * 7);
        const vDir = this.icoVertexDir(v);
        const world = this.icoFrame(axisDir, vDir);
        const base = addScaled(capsidCentre, world, capsidR * 0.96);
        const spikeLen = capsidR * vRng.range(0.3, 0.6);
        this.emitClosedOvoid(
          hymeniumMesh,
          base,
          world,
          spikeLen,
          capsidR * 0.09,
          tierF ? 6 : 4,
          3,
          colGlow,
          mixRgb(colGlow, colCapsid, 0.3),
          0.22,
          0.5,
          [0.6, swayGain, this.colonyPhase, 0],
        );
        this.stats.organs++;
      }
    }
    void colBase;
  }

  private icoVertexDir(i: number): V3 {
    const t = (1 + Math.sqrt(5)) / 2;
    const raw: V3[] = [
      v3(-1, t, 0), v3(1, t, 0), v3(-1, -t, 0), v3(1, -t, 0),
      v3(0, -1, t), v3(0, 1, t), v3(0, -1, -t), v3(0, 1, -t),
      v3(t, 0, -1), v3(t, 0, 1), v3(-t, 0, -1), v3(-t, 0, 1),
    ];
    return normalize(raw[i % 12]);
  }

  private icoFrame(axis: V3, localDir: V3): V3 {
    const right = anyPerpendicular(axis);
    const up = normalize(cross(axis, right));
    return normalize(add(add(scale(right, localDir.x), scale(axis, localDir.y)), scale(up, localDir.z)));
  }

  /** Closed icosahedron: 12 shared vertices, 20 tri faces, welded edges. */
  private emitIcosahedron(
    mesh: PartMesh,
    centre: V3,
    axis: V3,
    radius: number,
    colBody: RGB,
    colFacet: RGB,
    tierF: boolean,
    phase: number,
    swayGain: number,
  ): void {
    const t = (1 + Math.sqrt(5)) / 2;
    const verts: V3[] = [
      v3(-1, t, 0), v3(1, t, 0), v3(-1, -t, 0), v3(1, -t, 0),
      v3(0, -1, t), v3(0, 1, t), v3(0, -1, -t), v3(0, 1, -t),
      v3(t, 0, -1), v3(t, 0, 1), v3(-t, 0, -1), v3(-t, 0, 1),
    ];
    const faces: [number, number, number][] = [
      [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
      [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
      [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
    ];
    const world = verts.map((vd) => add(centre, scale(this.icoFrame(axis, normalize(vd)), radius)));
    // subdivide once at high tier for a rounder capsid while keeping it welded
    const ids: number[] = [];
    for (const w of world) {
      const nrm = normalize(sub(w, centre));
      const h01 = saturate((w.y - this.groundOrigin.y) / Math.max(0.02, radius * 8));
      ids.push(
        mesh.addVertex({
          x: w.x, y: w.y, z: w.z,
          nx: nrm.x, ny: nrm.y, nz: nrm.z,
          tx: 1, ty: 0, tz: 0,
          u: 0.5, v: 0.5,
          color: mixRgb(colBody, colFacet, 0.15),
          wind: [h01, swayGain * 0.4, phase, 0],
          pivot: this.groundOrigin,
          roughness: 0.24,
          translucency: 0.55,
          detailMetric: 0.8,
          anatomyLevel: 3,
        }),
      );
    }
    for (const [a, b, c] of faces) {
      mesh.addTri(ids[a], ids[b], ids[c]);
    }
    void tierF;
  }

  /** A small closed ring torus polyline helper for collars & annuli. */
  private ringCurve(centre: V3, axis: V3, radius: number): CurveLine {
    const pts: V3[] = [];
    const ax = normalize(axis);
    const right = anyPerpendicular(ax);
    const up = normalize(cross(ax, right));
    const n = 14;
    for (let i = 0; i < n; i++) {
      const th = (i / n) * TAU;
      pts.push(add(centre, add(scale(right, Math.cos(th) * radius), scale(up, Math.sin(th) * radius))));
    }
    pts.push(pts[0]);
    return this.curveFromPoints(pts);
  }

  // ---------------------------------------------------------------------------
  // 18. PHYSARUM — plasmodial vein network & stalked sporangia
  // ---------------------------------------------------------------------------

  private buildSlimeMoldPhysarum(
    tier: number,
    holdfastMesh: PartMesh,
    stipeMesh: PartMesh,
    capsMesh: PartMesh,
    hymeniumMesh: PartMesh,
  ): void {
    const p = this.p;
    const colVein = hexToLinearRgb(p.huePrimary);
    const colVein2 = hexToLinearRgb(p.hueSecondary);
    const colSpore = hexToLinearRgb(p.hueAccent);
    const colBase = hexToLinearRgb(p.hueHoldfast);
    const colPeridium = hexToLinearRgb(p.huePolyp);
    const tierF = tier >= 3;
    const H = Math.max(0.01, p.colonyHeight);
    const swayGain = 0.3 * p.windSway;
    const R = H * 6.0 * this.siteScale();

    // 1. Plasmodial fan: a venous network of thickened protoplasmic strands.
    const nVein = Math.round((tierF ? 34 : 20) * p.organDensity);
    for (let v = 0; v < nVein; v++) {
      const vRng = this.rng.fork(0x2800 + v * 19);
      const az0 = vRng.range(0, TAU);
      let cx = this.groundOrigin.x + Math.cos(az0) * R * 0.06;
      let cz = this.groundOrigin.z + Math.sin(az0) * R * 0.06;
      let heading = az0 + vRng.range(-0.3, 0.3);
      const nSeg = tierF ? 7 : 5;
      let width = H * 0.13 * vRng.range(0.7, 1.5);
      for (let s2 = 0; s2 < nSeg; s2++) {
        const sRng = vRng.fork(0x2880 + s2 * 13);
        heading += sRng.range(-0.42, 0.42);
        const step = R * sRng.range(0.1, 0.2);
        const nx = cx + Math.cos(heading) * step;
        const nz = cz + Math.sin(heading) * step;
        const cy = this.groundOrigin.y + H * 0.05 + H * 0.05 * Math.sin(s2 * 0.9 + v);
        const a = v3(cx, cy, cz);
        const b = v3(nx, this.groundOrigin.y + H * 0.05 + H * 0.05 * Math.sin((s2 + 1) * 0.9 + v), nz);
        const mid = add(lerpV3(a, b, 0.5), v3(sRng.range(-0.002, 0.002), H * 0.02, sRng.range(-0.002, 0.002)));
        const curve = this.curveFromPoints([a, mid, b]);
        const wHere = width * (1 - 0.45 * (s2 / nSeg));
        this.emitClosedTube(
          capsMesh,
          curve,
          (u) => Math.max(0.0008, wHere * (0.6 + 0.4 * Math.sin(Math.PI * u))),
          tierF ? 8 : 6,
          (u) => mixRgb(colVein2, colVein, 0.3 + 0.5 * u),
          0,
          swayGain * 0.25,
          this.colonyPhase + v * 0.02,
          0.4,
          Math.max(0.5, p.translucency),
        );
        this.stats.organs++;
        cx = nx;
        cz = nz;
        width *= 0.86;
      }
    }
    this.stats.stands = nVein;

    // 2. Mucilaginous sheet under the veins
    const cols = tierF ? 30 : 18;
    const rows = tierF ? 8 : 5;
    const gridPos: V3[][] = [];
    const gridCol: RGB[][] = [];
    const gridWind: WindVec[][] = [];
    for (let r = 0; r <= rows; r++) {
      const rf = r / rows;
      const pRow: V3[] = [];
      const cRow: RGB[] = [];
      const wRow: WindVec[] = [];
      for (let c = 0; c <= cols; c++) {
        const th = (c / cols) * TAU;
        const rr = R * Math.pow(rf, 0.94) * (1 + 0.14 * Math.cos(th * 5 + rf * 4));
        const pt = v3(this.groundOrigin.x + Math.cos(th) * rr, this.groundOrigin.y + H * 0.02 + H * 0.05 * Math.sin(rf * 5 + th * 3), this.groundOrigin.z + Math.sin(th) * rr);
        pRow.push(pt);
        cRow.push(mixRgb(colBase, colVein2, 0.16 + 0.22 * rf));
        wRow.push([0, 0, this.colonyPhase, 0]);
      }
      gridPos.push(pRow);
      gridCol.push(cRow);
      gridWind.push(wRow);
    }
    this.emitClosedGridShell(holdfastMesh, gridPos, gridCol, gridWind, 0.7, Math.max(0.5, p.translucency));
    this.stats.holdings++;

    // 3. Stalked sporangia (Physarum's bead-on-a-hair fruiting bodies)
    const nSpor = Math.round((tierF ? 34 : 20) * p.vesicleAbundance);
    for (let s2 = 0; s2 < nSpor; s2++) {
      const sRng = this.rng.fork(0x2900 + s2 * 23);
      const az = s2 * GOLDEN_ANGLE;
      const rr = R * Math.sqrt(sRng.range(0.04, 0.86));
      const base = v3(this.groundOrigin.x + Math.cos(az) * rr, this.groundOrigin.y + H * 0.06, this.groundOrigin.z + Math.sin(az) * rr);
      const stalkLen = H * sRng.range(1.6, 3.1);
      const d0 = normalize(v3(sRng.range(-0.3, 0.3), 1, sRng.range(-0.3, 0.3)));
      const stalk = growCurve(base, d0, anyPerpendicular(d0), stalkLen, tierF ? 7 : 5, (t0, t1) => ({ pitch: 0.18 * Math.sin(t1 * 3) * (t1 - t0), yaw: 0.3 * Math.cos(t1 * 2.2) * (t1 - t0) }));
      this.emitClosedTube(stipeMesh, stalk, (u) => Math.max(0.0004, H * 0.035 * (1 - 0.3 * u)), tierF ? 6 : 5, (u) => mixRgb(colSpore, colPeridium, 0.3 + 0.3 * u), 0, swayGain * 1.4, this.colonyPhase, 0.6, 0.4);
      const tip = stalk.atT(1.0);
      const nodeR = H * 0.22 * sRng.range(0.75, 1.3);
      // peridial sphere with granular spore mass inside
      this.emitClosedOvoid(
        capsMesh,
        addScaled(tip.pos, tip.dir, -nodeR * 0.55),
        tip.dir,
        nodeR * 2.0,
        nodeR,
        tierF ? 14 : 9,
        6,
        mixRgb(colPeridium, colSpore, 0.25),
        mixRgb(colPeridium, colVein, 0.3),
        0.34,
        Math.max(0.5, p.translucency),
        [saturate((tip.pos.y - this.groundOrigin.y) / H), this.evalFlex(tip.pos, H, swayGain * 1.4), this.colonyPhase, 0],
      );
      this.stats.fruitingBodies++;

      // Spore granules clustered beneath the peridium (the broken-open bead)
      const nSpore = Math.round((tierF ? 16 : 9) * p.vesicleAbundance);
      for (let g = 0; g < nSpore; g++) {
        const gRng = sRng.fork(0x2980 + g * 7);
        const local = this.radialAt(anyPerpendicular(tip.dir), tip.dir, g * GOLDEN_ANGLE);
        const grainBase = add(addScaled(tip.pos, tip.dir, -nodeR * 0.9), scale(local, nodeR * gRng.range(0.4, 1.1)));
        const gr = nodeR * gRng.range(0.1, 0.24);
        this.emitClosedOvoid(
          hymeniumMesh,
          grainBase,
          local,
          gr * 1.2,
          gr,
          tierF ? 6 : 4,
          3,
          colSpore,
          mixRgb(colSpore, colVein, 0.4),
          0.5,
          0.4,
          [0.8, this.evalFlex(tip.pos, H, swayGain * 1.4), this.colonyPhase, 0],
        );
        this.stats.organs++;
      }
      // lime (calcium carbonate) nodes on the stalk — Physarum's diagnostic white dots
      for (let c = 0; c < 3; c++) {
        const u = 0.25 + c * 0.24;
        const fr = stalk.atT(u);
        const nodeG = H * 0.035;
        this.emitClosedOvoid(hymeniumMesh, addScaled(fr.pos, fr.right, H * 0.03), fr.right, nodeG, nodeG * 0.85, 5, 3, mixRgb(colPeridium, hexToLinearRgb('#fffdf6'), 0.6), colPeridium, 0.4, 0.4, [u, this.evalFlex(fr.pos, H, swayGain * 1.2), this.colonyPhase, 0]);
        this.stats.organs++;
      }
    }
  }

  // ===========================================================================
  // Reusable Sculptural Primitives
  // ===========================================================================

  private curveFromPoints(pts: V3[]): CurveLine {
    const c = new CurveLine();
    let right = v3(1, 0, 0);
    for (let i = 0; i < pts.length; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[Math.min(pts.length - 1, i + 1)];
      const dRaw = sub(p1, p0);
      const dir = lengthSq(dRaw) > 1e-12 ? normalize(dRaw) : UP;
      let rProj = projectOnPlane(right, dir);
      rProj = lengthSq(rProj) > 1e-9 ? normalize(rProj) : anyPerpendicular(dir);
      right = rProj;
      c.push(pts[i], dir, right);
    }
    return c;
  }

  private sampleStem(stem: WeldedStem, s: number): { pos: V3; dir: V3; right: V3 } {
    const nodes = stem.nodes;
    if (nodes.length === 0) return { pos: clone(this.groundOrigin), dir: clone(UP), right: v3(1, 0, 0) };
    const sClamped = clamp(s, 0, stem.length);
    let i = 0;
    while (i < nodes.length - 2 && nodes[i + 1].s < sClamped) i++;
    const a = nodes[i];
    const b = nodes[Math.min(nodes.length - 1, i + 1)];
    const span = Math.max(1e-9, b.s - a.s);
    const t = clamp((sClamped - a.s) / span, 0, 1);
    const pos = lerpV3(a.pos, b.pos, t);
    const dir = normalize(lerpV3(a.dir, b.dir, t));
    let right = projectOnPlane(lerpV3(a.right, b.right, t), dir);
    right = lengthSq(right) > 1e-9 ? normalize(right) : anyPerpendicular(dir);
    return { pos, dir, right };
  }

  private radialAt(right: V3, dir: V3, az: number): V3 {
    const up = normalize(cross(dir, right));
    return normalize(add(scale(right, Math.cos(az)), scale(up, Math.sin(az))));
  }

  /** Emit a closed surface grid (a shell), auto-welding the wrap & collapsing poles. */
  private emitClosedGridShell(
    mesh: PartMesh,
    posGrid: V3[][],
    colGrid: RGB[][],
    windGrid: WindVec[][],
    roughness: number,
    translucency: number,
  ): void {
    const rows = posGrid.length - 1;
    const cols = posGrid[0].length - 1;
    const idxGrid: number[][] = [];
    for (let r = 0; r <= rows; r++) {
      const rowIds: number[] = [];
      for (let c = 0; c <= cols; c++) {
        const pU0 = posGrid[Math.max(0, r - 1)][c];
        const pU1 = posGrid[Math.min(rows, r + 1)][c];
        const pV0 = posGrid[r][Math.max(0, c - 1)];
        const pV1 = posGrid[r][Math.min(cols, c + 1)];
        let nrm = cross(sub(pU1, pU0), sub(pV1, pV0));
        nrm = lengthSq(nrm) > 1e-12 ? normalize(nrm) : UP;
        const tang = lengthSq(sub(pV1, pV0)) > 1e-12 ? normalize(sub(pV1, pV0)) : v3(1, 0, 0);
        const pt = posGrid[r][c];
        rowIds.push(
          mesh.addVertex({
            x: pt.x, y: pt.y, z: pt.z,
            nx: nrm.x, ny: nrm.y, nz: nrm.z,
            tx: tang.x, ty: tang.y, tz: tang.z,
            u: c / cols, v: r / rows,
            color: colGrid[r][c],
            wind: windGrid[r][c],
            pivot: this.groundOrigin,
            roughness,
            translucency,
            detailMetric: r / rows,
            anatomyLevel: 1,
          }),
        );
      }
      idxGrid.push(rowIds);
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = idxGrid[r][c];
        const b = idxGrid[r + 1][c];
        const cc = idxGrid[r + 1][c + 1];
        const d = idxGrid[r][c + 1];
        if (a === b && cc === d) continue;
        if (a === b) mesh.addTri(a, cc, d);
        else if (cc === d) mesh.addTri(a, b, cc);
        else mesh.addQuad(a, b, cc, d);
      }
    }
  }

  /**
   * Emit a closed lichen lobe lamina: a spine polyline swept with a width profile,
   * given thickness, and closed along the margin with a thin rounded rim.
   */
  private emitLobeLamina(
    mesh: PartMesh,
    spine: V3[],
    widthAt: (sf: number) => number,
    upperCol: (sf: number, side: number) => RGB,
    lowerCol: (sf: number) => RGB,
    H: number,
    swayGain: number,
    thicknessFactor: number,
    translucency: number,
  ): void {
    const n = spine.length;
    const upAxis = v3(0, 1, 0);
    const rows: { p: V3; c: RGB; w: WindVec; normal: V3 }[][] = [];
    for (let i = 0; i < n; i++) {
      const sf = i / (n - 1);
      const p0 = spine[Math.max(0, i - 1)];
      const p1 = spine[Math.min(n - 1, i + 1)];
      const dir = normalize(sub(p1, p0));
      let side = cross(dir, upAxis);
      side = lengthSq(side) > 1e-9 ? normalize(side) : v3(1, 0, 0);
      const halfW = Math.max(0.0004, widthAt(sf));
      const thick = Math.max(0.0004, halfW * thicknessFactor * 0.34);
      const flex = this.evalFlex(spine[i], Math.max(0.02, H * 2.4), swayGain);
      const h01 = saturate((spine[i].y - this.groundOrigin.y) / Math.max(0.02, H * 2.4));
      const ring: { p: V3; c: RGB; w: WindVec; normal: V3 }[] = [];
      const ringN = 8;
      for (let k = 0; k < ringN; k++) {
        // ellipsoidal cross-section: wide & flat on top, narrower beneath
        const th = (k / ringN) * TAU;
        const cs = Math.cos(th);
        const sn = Math.sin(th);
        const lateral = halfW * Math.sign(cs) * Math.pow(Math.abs(cs), 0.72);
        const vertical = thick * Math.sign(sn) * Math.pow(Math.abs(sn), 0.82);
        const pt = add(spine[i], add(scale(side, lateral), scale(upAxis, vertical)));
        const normal = normalize(add(scale(side, cs / Math.max(1e-4, halfW)), scale(upAxis, sn / Math.max(1e-4, thick))));
        const isUpper = sn >= 0;
        const baseCol = isUpper ? (cs >= 0 ? upperCol(sf, 1) : upperCol(sf, -1)) : lowerCol(sf);
        ring.push({ p: pt, c: baseCol, w: [h01, flex, this.colonyPhase, 0], normal });
      }
      rows.push(ring);
    }
    const ids: number[][] = [];
    for (let i = 0; i < rows.length; i++) {
      const rowIds: number[] = [];
      for (const v of rows[i]) {
        rowIds.push(
          mesh.addVertex({
            x: v.p.x, y: v.p.y, z: v.p.z,
            nx: v.normal.x, ny: v.normal.y, nz: v.normal.z,
            tx: 1, ty: 0, tz: 0,
            u: i / (rows.length - 1), v: 0.5,
            color: v.c,
            wind: v.w,
            pivot: this.groundOrigin,
            roughness: 0.6,
            translucency,
            detailMetric: i / (rows.length - 1),
            anatomyLevel: 2,
          }),
        );
      }
      ids.push(rowIds);
    }
    const ringN = ids[0].length;
    for (let i = 0; i < ids.length - 1; i++) {
      for (let k = 0; k < ringN; k++) {
        const k1 = (k + 1) % ringN;
        mesh.addQuad(ids[i][k], ids[i][k1], ids[i + 1][k1], ids[i + 1][k]);
      }
    }
    // Close base & tip with fans
    const baseCentre = spine[0];
    const tipCentre = spine[spine.length - 1];
    const bId = mesh.addVertex({
      x: baseCentre.x, y: baseCentre.y, z: baseCentre.z,
      nx: 0, ny: -1, nz: 0, tx: 1, ty: 0, tz: 0, u: 0, v: 0.5,
      color: lowerCol(0), wind: [0, 0, this.colonyPhase, 0], pivot: this.groundOrigin,
      roughness: 0.65, translucency, detailMetric: 0, anatomyLevel: 2,
    });
    const tId = mesh.addVertex({
      x: tipCentre.x, y: tipCentre.y, z: tipCentre.z,
      nx: 0, ny: 1, nz: 0, tx: 1, ty: 0, tz: 0, u: 1, v: 0.5,
      color: upperCol(1, 1), wind: [1, swayGain, this.colonyPhase, 0], pivot: this.groundOrigin,
      roughness: 0.6, translucency, detailMetric: 1, anatomyLevel: 2,
    });
    for (let k = 0; k < ringN; k++) {
      const k1 = (k + 1) % ringN;
      mesh.addTri(bId, ids[0][k1], ids[0][k]);
      mesh.addTri(ids[ids.length - 1][k], ids[ids.length - 1][k1], tId);
    }
  }

  /** Emit a flat strap lamina with a U-groove (Iceland-moss / Cetraria blades). */
  private emitStrapLamina(
    mesh: PartMesh,
    curve: CurveLine,
    halfWidthAt: (u: number) => number,
    grooveDepth: number,
    colorAt: (u: number, side: number) => RGB,
    H: number,
    swayGain: number,
    translucency: number,
  ): void {
    const rows: number[][] = [];
    const n = curve.count;
    const lateralN = 5; // -2..2 across the strap
    for (let i = 0; i < n; i++) {
      const fr = curve.frameAtIndex(i);
      const u = fr.t;
      const halfW = Math.max(0.0004, halfWidthAt(u));
      const thick = halfW * 0.13;
      const flex = this.evalFlex(fr.pos, Math.max(0.03, H), swayGain);
      const h01 = saturate((fr.pos.y - this.groundOrigin.y) / Math.max(0.03, H));
      const row: number[] = [];
      for (let k = 0; k < lateralN; k++) {
        const lf = (k / (lateralN - 1)) * 2 - 1; // -1..1
        const groove = -grooveDepth * halfW * (1 - lf * lf);
        const pt = add(fr.pos, add(scale(fr.right, lf * halfW), scale(fr.up, groove)));
        row.push(
          mesh.addVertex({
            x: pt.x, y: pt.y, z: pt.z,
            nx: fr.up.x, ny: fr.up.y, nz: fr.up.z,
            tx: fr.dir.x, ty: fr.dir.y, tz: fr.dir.z,
            u, v: (lf + 1) / 2,
            color: colorAt(u, lf >= 0 ? 1 : -1),
            wind: [h01, flex, this.colonyPhase, 0],
            pivot: this.groundOrigin,
            roughness: 0.55,
            translucency,
            detailMetric: u,
            anatomyLevel: 2,
          }),
        );
      }
      rows.push(row);
    }
    for (let i = 0; i < rows.length - 1; i++) {
      for (let k = 0; k < lateralN - 1; k++) {
        mesh.addQuad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
      }
    }
    const thick = Math.max(0.0003, halfWidthAt(0.5) * 0.09);
    // underline of the strap (a slightly offset copy) welded at both margins
    for (let i = 0; i < rows.length - 1; i++) {
      const u0 = i / (rows.length - 1);
      const f0 = curve.frameAtIndex(i);
      const f1 = curve.frameAtIndex(Math.min(n - 1, i + 1));
      const hw0 = Math.max(0.0004, halfWidthAt(u0));
      const hw1 = Math.max(0.0004, halfWidthAt((i + 1) / (rows.length - 1)));
      const flex0 = this.evalFlex(f0.pos, Math.max(0.03, H), swayGain);
      const p00 = addScaled(addScaled(f0.pos, f0.right, -hw0), f0.up, -thick);
      const p01 = addScaled(addScaled(f0.pos, f0.right, hw0), f0.up, -thick);
      const p10 = addScaled(addScaled(f1.pos, f1.right, -hw1), f1.up, -thick);
      const p11 = addScaled(addScaled(f1.pos, f1.right, hw1), f1.up, -thick);
      const ids = [p00, p01, p11, p10].map((pt) =>
        mesh.addVertex({
          x: pt.x, y: pt.y, z: pt.z,
          nx: -f0.up.x, ny: -f0.up.y, nz: -f0.up.z,
          tx: f0.dir.x, ty: f0.dir.y, tz: f0.dir.z,
          u: u0, v: 0.5,
          color: mixRgb(colorAt(u0, -1), hexToLinearRgb('#1d1a14'), 0.2),
          wind: [saturate((pt.y - this.groundOrigin.y) / Math.max(0.03, H)), flex0, this.colonyPhase, 0],
          pivot: this.groundOrigin,
          roughness: 0.72,
          translucency: translucency * 0.7,
          detailMetric: u0,
          anatomyLevel: 2,
        }),
      );
      mesh.addQuad(ids[0], ids[2], ids[3], ids[1]);
    }
  }

  /** Emit a closed apothecium cup: raised thalline rim + concave hymenium disc. */
  private emitApothecium(
    mesh: PartMesh,
    centre: V3,
    normal: V3,
    radius: number,
    rimCol: RGB,
    discCol: RGB,
    sideCol: RGB,
    cols: number,
    H: number,
    swayGain: number,
    phase: number,
  ): void {
    const nrm = normalize(normal);
    const right = anyPerpendicular(nrm);
    const up = normalize(cross(nrm, right));
    const h01 = saturate((centre.y - this.groundOrigin.y) / Math.max(0.02, H * 2.4));
    const flex = this.evalFlex(centre, Math.max(0.02, H * 2.4), swayGain);
    const rows: V3[][] = [];
    const rowCols: RGB[][] = [];
    // profile: side wall → rim → concave disc → centre
    const profile: { r: number; y: number; col: RGB }[] = [
      { r: 0.72, y: -radius * 0.7, col: sideCol },
      { r: 1.0, y: -radius * 0.16, col: rimCol },
      { r: 1.05, y: 0.0, col: rimCol },
      { r: 0.94, y: radius * 0.12, col: mixRgb(rimCol, discCol, 0.5) },
      { r: 0.62, y: radius * 0.03, col: discCol },
      { r: 0.26, y: -radius * 0.04, col: mixRgb(discCol, sideCol, 0.2) },
      { r: 0.02, y: -radius * 0.06, col: discCol },
    ];
    for (const pr of profile) {
      const ring: V3[] = [];
      const colRing: RGB[] = [];
      for (let c = 0; c <= cols; c++) {
        const th = (c / cols) * TAU;
        const scallop = 1 + 0.03 * Math.cos(th * 7);
        const pt = add(centre, add(add(scale(right, Math.cos(th) * radius * pr.r * scallop), scale(up, Math.sin(th) * radius * pr.r * scallop)), scale(nrm, pr.y)));
        ring.push(pt);
        colRing.push(pr.col);
      }
      rows.push(ring);
      rowCols.push(colRing);
    }
    const wind: WindVec[][] = rows.map((ring) => ring.map(() => [h01, flex, phase, 0]));
    this.emitClosedGridShell(mesh, rows, rowCols, wind, 0.5, 0.4);
  }

  private emitClosedTube(
    mesh: PartMesh,
    curve: CurveLine,
    radiusAt: (t: number) => number,
    sides: number,
    colorAt: (t: number) => RGB,
    baseFlex: number,
    extraFlex: number,
    phase: number,
    roughness: number,
    translucency: number,
  ): void {
    const rings: number[][] = [];
    for (let i = 0; i < curve.count; i++) {
      const fr = curve.frameAtIndex(i);
      const t = fr.t;
      const r = Math.max(0.0006, radiusAt(t));
      const col = colorAt(t);
      const flex = baseFlex + Math.pow(t, 1.4) * extraFlex;
      const row: number[] = [];
      for (let j = 0; j < sides; j++) {
        const th = (j / sides) * TAU;
        const pt = add(fr.pos, add(scale(fr.right, Math.cos(th) * r), scale(fr.up, Math.sin(th) * r)));
        row.push(
          mesh.addVertex({
            x: pt.x, y: pt.y, z: pt.z,
            tx: fr.dir.x, ty: fr.dir.y, tz: fr.dir.z,
            u: j / sides, v: t,
            color: col,
            wind: [t, flex, phase, 0],
            pivot: this.groundOrigin,
            roughness,
            translucency,
            detailMetric: 0.5,
            anatomyLevel: 2,
          }),
        );
      }
      rings.push(row);
    }
    const f0 = curve.frameAtIndex(0);
    const cap0 = mesh.addVertex({
      x: f0.pos.x, y: f0.pos.y, z: f0.pos.z,
      tx: f0.dir.x, ty: f0.dir.y, tz: f0.dir.z,
      u: 0.5, v: 0, color: colorAt(0), wind: [0, baseFlex, phase, 0], pivot: this.groundOrigin,
      roughness, translucency, detailMetric: 0.4, anatomyLevel: 2,
    });
    for (let j = 0; j < sides; j++) {
      mesh.addTri(cap0, rings[0][(j + 1) % sides], rings[0][j]);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < sides; j++) {
        const j1 = (j + 1) % sides;
        mesh.addQuad(rings[i][j], rings[i][j1], rings[i + 1][j1], rings[i + 1][j]);
      }
    }
    const f1 = curve.atT(1.0);
    const cap1 = mesh.addVertex({
      x: f1.pos.x, y: f1.pos.y, z: f1.pos.z,
      tx: f1.dir.x, ty: f1.dir.y, tz: f1.dir.z,
      u: 0.5, v: 1, color: colorAt(1), wind: [1, baseFlex + extraFlex, phase, 0], pivot: this.groundOrigin,
      roughness, translucency, detailMetric: 0.8, anatomyLevel: 2,
    });
    const last = rings[rings.length - 1];
    for (let j = 0; j < sides; j++) {
      mesh.addTri(last[j], last[(j + 1) % sides], cap1);
    }
  }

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
    rigidWind: WindVec,
  ): void {
    const ax = lengthSq(axisDir) > 1e-12 ? normalize(axisDir) : UP;
    const right = anyPerpendicular(ax);
    const up = normalize(cross(ax, right));

    const vStart = mesh.addVertex({
      x: basePos.x, y: basePos.y, z: basePos.z,
      tx: ax.x, ty: ax.y, tz: ax.z,
      u: 0.5, v: 0,
      color: colBase,
      wind: rigidWind,
      pivot: this.groundOrigin,
      roughness,
      translucency,
      detailMetric: 0.5,
      anatomyLevel: 3,
    });

    const rings: number[][] = [];
    for (let r = 1; r < vRings; r++) {
      const t = r / vRings;
      const sinP = Math.sin(t * Math.PI) * (0.88 + 0.22 * t);
      const rad = Math.max(0.0004, maxRad * sinP);
      const center = addScaled(basePos, ax, len * t);
      const col = mixRgb(colBase, colApex, smoothstep(0.15, 0.9, t));
      const row: number[] = [];
      for (let j = 0; j < uSegs; j++) {
        const th = (j / uSegs) * TAU;
        const pt = add(center, add(scale(right, Math.cos(th) * rad), scale(up, Math.sin(th) * rad)));
        row.push(
          mesh.addVertex({
            x: pt.x, y: pt.y, z: pt.z,
            tx: ax.x, ty: ax.y, tz: ax.z,
            u: j / uSegs, v: t,
            color: col,
            wind: rigidWind,
            pivot: this.groundOrigin,
            roughness,
            translucency,
            detailMetric: 0.78,
            anatomyLevel: 3,
          }),
        );
      }
      rings.push(row);
    }

    const apexPt = addScaled(basePos, ax, len);
    const vEnd = mesh.addVertex({
      x: apexPt.x, y: apexPt.y, z: apexPt.z,
      tx: ax.x, ty: ax.y, tz: ax.z,
      u: 0.5, v: 1,
      color: colApex,
      wind: rigidWind,
      pivot: this.groundOrigin,
      roughness,
      translucency,
      detailMetric: 0.95,
      anatomyLevel: 3,
    });

    for (let j = 0; j < uSegs; j++) {
      mesh.addTri(vStart, rings[0][(j + 1) % uSegs], rings[0][j]);
    }
    for (let r = 0; r < rings.length - 1; r++) {
      for (let j = 0; j < uSegs; j++) {
        const j1 = (j + 1) % uSegs;
        mesh.addQuad(rings[r][j], rings[r][j1], rings[r + 1][j1], rings[r + 1][j]);
      }
    }
    const last = rings[rings.length - 1];
    for (let j = 0; j < uSegs; j++) {
      mesh.addTri(last[j], last[(j + 1) % uSegs], vEnd);
    }
  }

  private emitCappedTentacleTube(
    mesh: PartMesh,
    curve: CurveLine,
    sides: number,
    radiusAt: (u: number) => number,
    colorAt: (u: number) => RGB,
    attachFlex: number,
    extraFlex: number,
    maxFlutter: number,
    phase: number,
    roughness: number,
    translucency: number,
  ): void {
    const rings: number[][] = [];
    for (let i = 0; i < curve.count; i++) {
      const fr = curve.frameAtIndex(i);
      const u = fr.t;
      const r = Math.max(0.00012, radiusAt(u));
      const col = colorAt(u);
      const flex = attachFlex + Math.pow(u, 1.4) * extraFlex;
      const flut = maxFlutter * u * u;
      const wVec: WindVec = [u, flex, phase, flut];

      const row: number[] = [];
      for (let j = 0; j < sides; j++) {
        const th = (j / sides) * TAU;
        const rad = add(scale(fr.right, Math.cos(th)), scale(fr.up, Math.sin(th)));
        const pt = addScaled(fr.pos, rad, r);
        const nrm = normalize(add(rad, scale(fr.dir, u > 0.85 ? 0.38 : 0.06)));
        row.push(
          mesh.addVertex({
            x: pt.x, y: pt.y, z: pt.z,
            nx: nrm.x, ny: nrm.y, nz: nrm.z,
            tx: fr.dir.x, ty: fr.dir.y, tz: fr.dir.z,
            u: j / sides, v: u,
            color: col,
            wind: wVec,
            pivot: this.groundOrigin,
            roughness,
            translucency,
            detailMetric: smoothstep(0.6, 1.0, u),
            anatomyLevel: 3,
          }),
        );
      }
      rings.push(row);
    }

    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < sides; j++) {
        const j1 = (j + 1) % sides;
        mesh.addQuad(rings[i][j], rings[i][j1], rings[i + 1][j1], rings[i + 1][j]);
      }
    }

    const fEnd = curve.atT(1.0);
    const rEnd = Math.max(0.0001, radiusAt(1.0));
    const tipPt = addScaled(fEnd.pos, fEnd.dir, rEnd * 0.65);
    const vCap = mesh.addVertex({
      x: tipPt.x, y: tipPt.y, z: tipPt.z,
      nx: fEnd.dir.x, ny: fEnd.dir.y, nz: fEnd.dir.z,
      tx: fEnd.right.x, ty: fEnd.right.y, tz: fEnd.right.z,
      u: 0.5, v: 1.0,
      color: colorAt(1.0),
      wind: [1.0, attachFlex + extraFlex, phase, maxFlutter],
      pivot: this.groundOrigin,
      roughness,
      translucency,
      detailMetric: 1.0,
      anatomyLevel: 3,
    });
    const last = rings[rings.length - 1];
    for (let j = 0; j < sides; j++) {
      mesh.addTri(last[j], last[(j + 1) % sides], vCap);
    }
  }
}
