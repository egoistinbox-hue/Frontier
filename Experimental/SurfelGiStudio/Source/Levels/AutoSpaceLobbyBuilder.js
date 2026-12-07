/*====================================================================================================================================
                                                        AUTOSPACELOBBYBUILDER.JS
====================================================================================================================================*/
// Exact 1:1 WebGPU scene assembly for the 3 AutoSpace Studio Demonstration Lobbies from Frontier- (arena/1552dd30-frontier):
//   0: "Lobby 1: Cyclorama Studio"
//   1: "Lobby 2: Forest Soundstage"
//   2: "Lobby 3: Racing Pit Garage"

import {
  StudioMaterialRegister,
  BlackbodyKelvinToLinearRgb,
  SrgbHexToLinearRgb,
} from "./StudioMaterialPalette.js";
import {
  computeHtmlAimAngles,
  computeTripodMountHeight,
  buildCycloramaSurface,
  buildTiledFloorSurface,
  buildCeilingTrussSurface,
  buildTripodSurface,
  buildCinemaCameraSurface,
  buildLightFixtureSurface,
  buildWorkstationSurface,
  buildForestBackdropSurface,
  buildStudioFanSurface,
  buildGarageShellSurface,
  buildCarLiftSurface,
  buildGaragePropsSurface,
  buildGarageCablesSurface,
  buildRaceTrackSurface,
  mergeLocalMeshes,
  buildBurnishedConcreteFloorSurface,
  buildStagePadCycloramaSurface,
  buildArchitecturalSilkLightboxSurface,
  buildBounceBoardFloodRigSurface,
  buildArriHmiStandSurface,
  buildCornerCycloramaSurface,
  buildIndustrialHvacCeilingSurface,
  buildChamferedOverheadSoftboxSurface,
} from "../Geometry/StudioProceduralSurface.js";
import {
  LuminaireCategory,
  makeAimedAreaQuadLight,
  makeAimedPhotometricLight,
  makeLinearTubeLight,
} from "../Lighting/EmissiveLightHierarchy.js";
import { IesProfileId } from "../Lighting/PhotometricCatalog.js";

const DegToRad = Math.PI / 180.0;

function scaleRgb(c, s) {
  return [c[0] * s, c[1] * s, c[2] * s];
}

function add3(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function normalize3(v, fb = [0, -1, 0]) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return l > 1e-7 ? [v[0] / l, v[1] / l, v[2] / l] : fb;
}

function rotateYaw3(localPt, scale, yawRad) {
  const c = Math.cos(yawRad), s = Math.sin(yawRad);
  const x = localPt[0] * scale;
  const y = localPt[1] * scale;
  const z = localPt[2] * scale;
  return [x * c + z * s, y, -x * s + z * c];
}

/**
 * Appends automotive emissive lamps (ECE Low-Beam headlamps + Linear DRL strips + Ruby Tail linear bars)
 * transformed from vehicle local lampSockets (`headLeft, headRight, tailLeft, tailRight`) into world space.
 */
export function buildVehicleOpticLuminaires(vehicleSpec, vehicleIdx, lampSockets) {
  const out = [];
  if (!vehicleSpec.lampsActive) return out;

  const { translation: T, yawRad, scale } = vehicleSpec;
  const fwd = rotateYaw3([1, 0, 0], 1.0, yawRad);
  const right = rotateYaw3([0, 0, 1], 1.0, yawRad);
  const worldPt = (lp) => add3(T, rotateYaw3(lp, scale, yawRad));

  const hlLeft  = worldPt(lampSockets.headLeft);
  const hlRight = worldPt(lampSockets.headRight);
  const tlLeft  = worldPt(lampSockets.tailLeft);
  const tlRight = worldPt(lampSockets.tailRight);

  const aimDist = 8.5;
  const dropY = -0.34;
  const hlColor = scaleRgb(BlackbodyKelvinToLinearRgb(6000.0), 32.0);

  out.push(
    makeAimedPhotometricLight({
      id: `veh_${vehicleIdx}_hl_l`,
      name: `${vehicleSpec.name} · Left ECE Headlamp`,
      group: "vehicle",
      position: add3(hlLeft, scaleRgb(fwd, 0.08)),
      aimTarget: [hlLeft[0] + fwd[0] * aimDist, hlLeft[1] + dropY, hlLeft[2] + fwd[2] * aimDist],
      intensityRgb: hlColor,
      range: 20.0,
      lensRadius: 0.075,
      profileId: IesProfileId.LowBeamHeadlamp,
    }),
    makeAimedPhotometricLight({
      id: `veh_${vehicleIdx}_hl_r`,
      name: `${vehicleSpec.name} · Right ECE Headlamp`,
      group: "vehicle",
      position: add3(hlRight, scaleRgb(fwd, 0.08)),
      aimTarget: [hlRight[0] + fwd[0] * aimDist, hlRight[1] + dropY, hlRight[2] + fwd[2] * aimDist],
      intensityRgb: hlColor,
      range: 20.0,
      lensRadius: 0.075,
      profileId: IesProfileId.LowBeamHeadlamp,
    })
  );

  // Crisp LED DRL linear signature bars
  const drlHalf = scaleRgb(right, 0.13);
  const drlRad = scaleRgb(BlackbodyKelvinToLinearRgb(6400.0), 16.0);
  out.push(
    makeLinearTubeLight({
      id: `veh_${vehicleIdx}_drl_l`,
      name: `${vehicleSpec.name} · Left DRL Bar`,
      group: "vehicle",
      pointA: add3(add3(hlLeft, scaleRgb(fwd, 0.07)), scaleRgb(drlHalf, -1.0)),
      pointB: add3(add3(hlLeft, scaleRgb(fwd, 0.07)), drlHalf),
      emitNormal: fwd,
      tubeRadius: 0.022,
      range: 8.5,
      radiance: drlRad,
    }),
    makeLinearTubeLight({
      id: `veh_${vehicleIdx}_drl_r`,
      name: `${vehicleSpec.name} · Right DRL Bar`,
      group: "vehicle",
      pointA: add3(add3(hlRight, scaleRgb(fwd, 0.07)), scaleRgb(drlHalf, -1.0)),
      pointB: add3(add3(hlRight, scaleRgb(fwd, 0.07)), drlHalf),
      emitNormal: fwd,
      tubeRadius: 0.022,
      range: 8.5,
      radiance: drlRad,
    })
  );

  // Ruby LED rear light bars casting deep crimson emissive floor & wall GI + shadows
  const bwd = [-fwd[0], -fwd[1], -fwd[2]];
  const tailHalf = scaleRgb(right, 0.21);
  const rubyRadiance = [30.0, 1.10, 0.52];
  out.push(
    makeLinearTubeLight({
      id: `veh_${vehicleIdx}_tail_l`,
      name: `${vehicleSpec.name} · Left Ruby Tail Bar`,
      group: "vehicle",
      pointA: add3(add3(tlLeft, scaleRgb(bwd, 0.07)), scaleRgb(tailHalf, -1.0)),
      pointB: add3(add3(tlLeft, scaleRgb(bwd, 0.07)), tailHalf),
      emitNormal: bwd,
      tubeRadius: 0.028,
      range: 9.5,
      radiance: rubyRadiance,
    }),
    makeLinearTubeLight({
      id: `veh_${vehicleIdx}_tail_r`,
      name: `${vehicleSpec.name} · Right Ruby Tail Bar`,
      group: "vehicle",
      pointA: add3(add3(tlRight, scaleRgb(bwd, 0.07)), scaleRgb(tailHalf, -1.0)),
      pointB: add3(add3(tlRight, scaleRgb(bwd, 0.07)), tailHalf),
      emitNormal: bwd,
      tubeRadius: 0.028,
      range: 9.5,
      radiance: rubyRadiance,
    })
  );

  return out;
}

/**
 * Merges individual StudioMeshBuilder outputs while recording per-triangle shadow flags and semantic object ranges
 * so WorldSurfelCompiler enforces minimum surfel quotas on every thin object!
 */
function createTaggedSceneBuilder() {
  const chunks = [];
  const objectRanges = [];
  let runningTriCount = 0;

  const addMesh = (name, category, castShadows, mesh) => {
    if (!mesh || mesh.triangleCount <= 0) return;
    const startTri = runningTriCount;
    const triCount = mesh.triangleCount;
    runningTriCount += triCount;
    chunks.push({ mesh, castShadows: castShadows ? 1 : 0 });
    objectRanges.push({
      name,
      category,
      castShadows: !!castShadows,
      startTri,
      triCount,
    });
  };

  const finalize = () => {
    const positions = new Float32Array(runningTriCount * 9);
    const normals = new Float32Array(runningTriCount * 9);
    const materialSlots = new Uint16Array(runningTriCount);
    const castShadowsFlags = new Uint8Array(runningTriCount);

    let cursor = 0;
    for (const { mesh, castShadows } of chunks) {
      const tc = mesh.triangleCount;
      positions.set(mesh.positions, cursor * 9);
      normals.set(mesh.normals, cursor * 9);
      materialSlots.set(mesh.materialSlots, cursor);
      castShadowsFlags.fill(castShadows, cursor, cursor + tc);
      cursor += tc;
    }

    return {
      staticMesh: {
        triangleCount: runningTriCount,
        positions,
        normals,
        materialSlots,
      },
      staticCastShadows: castShadowsFlags,
      objectRanges,
    };
  };

  return { addMesh, finalize };
}

/*------------------------------------------------------------------------------------------------------------------------------------
  LOBBY 1: CYCLORAMA STUDIO (Exact 1:1 port of Lobby1CycloramaLevel.cpp)
------------------------------------------------------------------------------------------------------------------------------------*/
export function buildLobby1Cyclorama(lampSockets) {
  const materials = new StudioMaterialRegister();
  const builder = createTaggedSceneBuilder();
  const heroAim = [0.0, 0.88, -0.15];

  // 1. Studio Architecture
  builder.addMesh(
    "Cyclorama Infinity Cove",
    "architecture",
    true,
    buildCycloramaSurface({ coveWidth: 18.0, floorDepth: 13.5, wallHeight: 7.0, coveRadius: 2.2 }, {}, [0.0, 0.0, -0.8])
  );
  builder.addMesh(
    "Glossy Tiled Studio Floor",
    "architecture",
    false,
    buildTiledFloorSurface({ floorWidth: 48.0, floorDepth: 40.0, tilePitch: 1.5, checkerTiles: true }, {}, [0.0, 0.0, 0.0])
  );
  builder.addMesh(
    "Ribbed Ceiling & Truss",
    "rigging",
    true,
    buildCeilingTrussSurface({ spanWidth: 34.0, spanDepth: 28.0, ceilingHeight: 7.25, ribCount: 16, trussGrid: true }, {}, [0.0, 0.0, -0.5])
  );

  // 2. Hierarchical Lighting Rigs (5 physical rigs + luminaires)
  const luminaires = [];

  // Overhead Softbox Bank (7.2 x 4.0 m)
  builder.addMesh(
    "Overhead Softbox Bank",
    "luminaire_shell",
    false,
    buildLightFixtureSurface({ fixtureStyle: "Overhead Softbox", apertureWidth: 7.2, apertureHeight: 4.0, housingDepth: 0.30 }, {}, [0.0, 4.22, -0.25])
  );
  luminaires.push(
    makeAimedAreaQuadLight({
      id: "l1_overhead_softbox",
      name: "Overhead Softbox Area Light (7.2x4.0m)",
      group: "studio",
      center: [0.0, 3.98, -0.25],
      aimTarget: [0.0, 0.40, -0.25],
      width: 7.2,
      height: 4.0,
      radiance: [3.25, 3.42, 3.70],
    })
  );

  // Key Fresnel Tripod + Barn-Door Fresnel + Key Fresnel IES Light
  {
    const base = [-3.65, 0.0, 1.55];
    const tp = { standHeight: 1.58, columnLift: 0.34, legSpreadDeg: 27.0, tubeRadius: 0.017, legSegments: 3, spreader: true, casters: true, floorMat: false, powerCable: true };
    const mountH = computeTripodMountHeight(tp);
    const aim = computeHtmlAimAngles([base[0], mountH, base[2]], heroAim);
    tp.headTiltDeg = aim.pitchDeg;
    builder.addMesh("Key Fresnel Tripod", "thin_prop", true, buildTripodSurface(tp, { yawDeg: aim.yawDeg }, base));
    const fixPos = [base[0], mountH, base[2]];
    builder.addMesh(
      "Barn-Door Fresnel Fixture",
      "luminaire_shell",
      false,
      buildLightFixtureSurface({ fixtureStyle: "Barn-Door Fresnel", apertureWidth: 0.48, apertureHeight: 0.48, housingDepth: 0.42, yokeTiltDeg: aim.pitchDeg }, { yawDeg: aim.yawDeg }, fixPos)
    );
    const aimDir = normalize3([heroAim[0] - fixPos[0], heroAim[1] - fixPos[1], heroAim[2] - fixPos[2]]);
    const lampPos = [fixPos[0] + aimDir[0] * 0.34, fixPos[1] + 0.28 + aimDir[1] * 0.34, fixPos[2] + aimDir[2] * 0.34];
    luminaires.push(
      makeAimedPhotometricLight({
        id: "l1_key_fresnel",
        name: "Key Fresnel IES Light (5400K)",
        group: "studio",
        position: lampPos,
        aimTarget: heroAim,
        intensityRgb: [64.0, 59.0, 52.0],
        range: 22.0,
        lensRadius: 0.16,
        profileId: IesProfileId.StudioFresnel,
      })
    );
  }

  // Umbrella Fill Tripod + Parabolic Umbrella + Umbrella Bounce Area Light
  {
    const base = [3.45, 0.0, 1.85];
    const tp = { standHeight: 1.56, columnLift: 0.32, legSpreadDeg: 28.0, tubeRadius: 0.016, legSegments: 3, spreader: true, casters: false, floorMat: false, powerCable: true };
    const mountH = computeTripodMountHeight(tp);
    const aim = computeHtmlAimAngles([base[0], mountH, base[2]], heroAim);
    tp.headTiltDeg = aim.pitchDeg;
    builder.addMesh("Umbrella Fill Tripod", "thin_prop", true, buildTripodSurface(tp, { yawDeg: aim.yawDeg }, base));
    const fixPos = [base[0], mountH, base[2]];
    builder.addMesh(
      "Parabolic Umbrella Modifier",
      "luminaire_shell",
      false,
      buildLightFixtureSurface({ fixtureStyle: "Parabolic Umbrella", apertureWidth: 1.48, apertureHeight: 1.48, housingDepth: 0.48, yokeTiltDeg: aim.pitchDeg }, { yawDeg: aim.yawDeg }, fixPos)
    );
    const aimDir = normalize3([heroAim[0] - fixPos[0], heroAim[1] - fixPos[1], heroAim[2] - fixPos[2]]);
    const lampPos = [fixPos[0] + aimDir[0] * 0.28, fixPos[1] + 0.24 + aimDir[1] * 0.28, fixPos[2] + aimDir[2] * 0.28];
    luminaires.push(
      makeAimedAreaQuadLight({
        id: "l1_umbrella_fill",
        name: "Umbrella Bounce Area Light (5800K)",
        group: "studio",
        center: lampPos,
        aimTarget: heroAim,
        width: 1.55,
        height: 1.55,
        radiance: [4.8, 5.15, 5.75],
      })
    );
  }

  // Back-Left Rim Tripod + Rim LED Panel + Rim LED Area Light
  {
    const base = [-4.35, 0.0, -2.65];
    const tp = { standHeight: 1.72, columnLift: 0.38, legSpreadDeg: 26.0, tubeRadius: 0.017, legSegments: 3, spreader: true, casters: true, floorMat: false, powerCable: true };
    const mountH = computeTripodMountHeight(tp);
    const aim = computeHtmlAimAngles([base[0], mountH, base[2]], heroAim);
    tp.headTiltDeg = aim.pitchDeg;
    builder.addMesh("Back-Left Rim Tripod", "thin_prop", true, buildTripodSurface(tp, { yawDeg: aim.yawDeg }, base));
    const fixPos = [base[0], mountH, base[2]];
    builder.addMesh(
      "Rim LED Panel Fixture",
      "luminaire_shell",
      false,
      buildLightFixtureSurface({ fixtureStyle: "Studio LED Panel", apertureWidth: 1.15, apertureHeight: 0.68, housingDepth: 0.14, yokeTiltDeg: aim.pitchDeg }, { yawDeg: aim.yawDeg }, fixPos)
    );
    const aimDir = normalize3([heroAim[0] - fixPos[0], heroAim[1] - fixPos[1], heroAim[2] - fixPos[2]]);
    const lampPos = [fixPos[0] + aimDir[0] * 0.22, fixPos[1] + 0.34 + aimDir[1] * 0.22, fixPos[2] + aimDir[2] * 0.22];
    luminaires.push(
      makeAimedAreaQuadLight({
        id: "l1_rim_led",
        name: "Rim LED Area Light (6300K)",
        group: "emissive",
        center: lampPos,
        aimTarget: heroAim,
        width: 1.15,
        height: 0.68,
        radiance: [8.2, 9.4, 11.4],
      })
    );
  }

  // Back-Right Accent Tripod + Octa Softbox Strobe + Accent Strobe IES Light
  {
    const base = [4.55, 0.0, -2.40];
    const tp = { standHeight: 1.66, columnLift: 0.36, legSpreadDeg: 26.0, tubeRadius: 0.016, legSegments: 3, spreader: true, casters: true, floorMat: false, powerCable: true };
    const mountH = computeTripodMountHeight(tp);
    const aim = computeHtmlAimAngles([base[0], mountH, base[2]], heroAim);
    tp.headTiltDeg = aim.pitchDeg;
    builder.addMesh("Back-Right Accent Tripod", "thin_prop", true, buildTripodSurface(tp, { yawDeg: aim.yawDeg }, base));
    const fixPos = [base[0], mountH, base[2]];
    builder.addMesh(
      "Octa Softbox Strobe",
      "luminaire_shell",
      false,
      buildLightFixtureSurface({ fixtureStyle: "Octa Softbox", apertureWidth: 0.96, apertureHeight: 0.96, housingDepth: 0.42, yokeTiltDeg: aim.pitchDeg }, { yawDeg: aim.yawDeg }, fixPos)
    );
    const aimDir = normalize3([heroAim[0] - fixPos[0], heroAim[1] - fixPos[1], heroAim[2] - fixPos[2]]);
    const lampPos = [fixPos[0] + aimDir[0] * 0.32, fixPos[1] + 0.22 + aimDir[1] * 0.32, fixPos[2] + aimDir[2] * 0.32];
    luminaires.push(
      makeAimedPhotometricLight({
        id: "l1_accent_strobe",
        name: "Accent Strobe IES Light (5600K)",
        group: "studio",
        position: lampPos,
        aimTarget: heroAim,
        intensityRgb: [48.0, 50.0, 56.0],
        range: 22.0,
        lensRadius: 0.18,
        profileId: IesProfileId.FocusedSunStrobe,
      })
    );
  }

  // Outer-bay studio downlights so Left/Right companion cars on outer glossy slate also cast crisp shadows + GI
  luminaires.push(
    makeAimedAreaQuadLight({
      id: "l1_left_bay_panel",
      name: "Outer Left Bay Overhead Diffuser",
      group: "emissive",
      center: [-12.0, 6.65, 4.6],
      aimTarget: [-12.2, 0.4, 4.8],
      width: 3.8,
      height: 2.2,
      radiance: [3.2, 3.4, 3.7],
    }),
    makeAimedAreaQuadLight({
      id: "l1_right_bay_panel",
      name: "Outer Right Bay Overhead Diffuser",
      group: "emissive",
      center: [12.0, 6.65, 4.6],
      aimTarget: [12.2, 0.4, 4.8],
      width: 3.8,
      height: 2.2,
      radiance: [3.2, 3.4, 3.7],
    })
  );

  // 3. Mounted Studio Camera Rigs
  {
    const camABase = [-3.25, 0.0, 5.75];
    const tpA = { standHeight: 1.38, columnLift: 0.20, legSpreadDeg: 24.0, tubeRadius: 0.020, legSegments: 3, spreader: true, casters: false, floorMat: true, powerCable: true };
    const mA = computeTripodMountHeight(tpA);
    const aimA = computeHtmlAimAngles([camABase[0], mA, camABase[2]], heroAim);
    tpA.headTiltDeg = aimA.pitchDeg;
    builder.addMesh("Cinema Tripod A", "thin_prop", true, buildTripodSurface(tpA, { yawDeg: aimA.yawDeg }, camABase));
    builder.addMesh("Cinema Camera A", "prop", true, buildCinemaCameraSurface({ cameraStyle: "Cinema Matte Box", lensLength: 0.34, reelRadius: 0.13, pitchDeg: aimA.pitchDeg }, { yawDeg: aimA.yawDeg }, [camABase[0], mA, camABase[2]]));

    const camBBase = [2.55, 0.0, 5.65];
    const tpB = { standHeight: 1.24, columnLift: 0.18, legSpreadDeg: 25.0, tubeRadius: 0.018, legSegments: 3, spreader: true, casters: false, floorMat: true, powerCable: true };
    const mB = computeTripodMountHeight(tpB);
    const aimB = computeHtmlAimAngles([camBBase[0], mB, camBBase[2]], heroAim);
    tpB.headTiltDeg = aimB.pitchDeg;
    builder.addMesh("Cinema Tripod B", "thin_prop", true, buildTripodSurface(tpB, { yawDeg: aimB.yawDeg }, camBBase));
    builder.addMesh("Medium Format Camera B", "prop", true, buildCinemaCameraSurface({ cameraStyle: "Medium Format Tether", lensLength: 0.24, reelRadius: 0.08, pitchDeg: aimB.pitchDeg }, { yawDeg: aimB.yawDeg }, [camBBase[0], mB, camBBase[2]]));
  }

  // 4. Studio Props & Crew + Emissive Tether Laptop Display
  builder.addMesh(
    "Tether Workstation & Desk",
    "prop",
    true,
    buildWorkstationSurface({ deskWidth: 1.48, deskDepth: 0.72, deskHeight: 0.78, hasDesk: true, flightCases: true, coiledCables: true }, { yawDeg: -28.0 }, [5.9, 0.0, 6.45])
  );
  builder.addMesh(
    "Grip Cases & Floor Mats",
    "prop",
    true,
    buildWorkstationSurface({ deskWidth: 1.0, deskDepth: 0.55, deskHeight: 0.65, hasDesk: false, flightCases: true, coiledCables: true }, { yawDeg: 24.0 }, [-6.2, 0.0, 6.1])
  );
  luminaires.push(
    makeAimedAreaQuadLight({
      id: "l1_tether_lcd",
      name: "Tether Laptop Emissive Screen",
      group: "emissive",
      center: [5.74, 0.94, 6.36],
      aimTarget: [5.10, 0.92, 7.15],
      width: 0.40,
      height: 0.24,
      radiance: [2.2, 3.8, 6.4],
    })
  );

  // 5. Vehicles (Exact 3 vehicles from Lobby1CycloramaLevel.cpp)
  const heroBrake = materials.registerCaliperPaint("HeroCrimsonCaliper", SrgbHexToLinearRgb(0xb81d24));
  const goldBrake = materials.registerCaliperPaint("GoldCaliper", SrgbHexToLinearRgb(0xd49b24));
  const vehicles = [
    {
      name: "Hero Coupe · Cyclorama (Obsidian Gloss)",
      isVehicle: true,
      translation: [0.0, 0.026, -0.15],
      yawRad: -16.0 * DegToRad,
      scale: 0.76,
      bodyPaintSlot: materials.registerVehiclePaint("ObsidianGloss", SrgbHexToLinearRgb(0x111319), 0.84, 0.13),
      caliperSlot: heroBrake,
      lampsActive: true,
      driveable: true,
    },
    {
      name: "Alpine GT · Outer Left Bay",
      isVehicle: true,
      translation: [-12.2, 0.0, 4.8],
      yawRad: -24.0 * DegToRad,
      scale: 0.74,
      bodyPaintSlot: materials.registerVehiclePaint("AlpineGT3White", SrgbHexToLinearRgb(0xeceff3), 0.18, 0.16),
      caliperSlot: heroBrake,
      lampsActive: true,
      driveable: false,
    },
    {
      name: "Liquid Tourer · Outer Right Bay",
      isVehicle: true,
      translation: [12.2, 0.0, 4.8],
      yawRad: -156.0 * DegToRad,
      scale: 0.74,
      bodyPaintSlot: materials.registerVehiclePaint("LiquidTitanium", SrgbHexToLinearRgb(0x9ca5b4), 0.92, 0.18),
      caliperSlot: goldBrake,
      lampsActive: true,
      driveable: false,
    },
  ];

  vehicles.forEach((v, idx) => {
    luminaires.push(...buildVehicleOpticLuminaires(v, idx, lampSockets));
  });

  const built = builder.finalize();
  return {
    id: 0,
    title: "Lobby 1: Cyclorama Studio",
    subtitle: "Seamless White Infinity Cove, 7.2x4.0m Silk Softbox, 5 Studio Lighting Rigs & 3 Clearcoat GT Cars",
    worldBounds: { min: [-24.0, -0.4, -18.0], max: [24.0, 7.6, 18.0] },
    skyAmbientTop: [0.045, 0.050, 0.060],
    skyAmbientGround: [0.018, 0.020, 0.024],
    dustMotes: false,
    exposureEv: 0.18,
    materials,
    ...built,
    vehicles,
    luminaires,
    cameraPresets: [
      { name: "Hero 3/4 · Cyclorama", position: [5.75, 1.62, 6.45], target: [0.0, 0.88, -0.15], fovDeg: 36 },
      { name: "Stand Legs & Emissive Softbox Shadows", position: [-4.85, 1.48, 5.35], target: [0.15, 0.78, -0.25], fovDeg: 40 },
      { name: "Wide Studio Cove, Truss & Crew", position: [8.85, 3.10, 10.60], target: [-0.25, 1.25, -0.35], fovDeg: 44 },
      { name: "Ruby Taillights & Rim Panel GI", position: [-4.15, 1.18, -4.35], target: [0.05, 0.72, -0.15], fovDeg: 40 },
    ],
  };
}

/*------------------------------------------------------------------------------------------------------------------------------------
  LOBBY 2: FOREST SOUNDSTAGE (Exact 1:1 port of Lobby2ForestStageLevel.cpp)
------------------------------------------------------------------------------------------------------------------------------------*/
export function buildLobby2ForestStage(lampSockets) {
  const materials = new StudioMaterialRegister();
  const builder = createTaggedSceneBuilder();
  const heroAim = [0.0, 1.10, -0.35];

  // 1. Forest Soundstage Set (Backlit LED Volume + V-Flags, Concrete Floor, Ceiling Truss)
  builder.addMesh(
    "Forest LED Backdrop & V-Flags",
    "emissive_architecture",
    true,
    buildForestBackdropSurface({ screenWidth: 12.4, screenHeight: 6.2, prosceniumWidth: 20.5, wallHeight: 7.25 }, {}, [0.0, 0.0, -5.65])
  );
  builder.addMesh(
    "Studio Concrete Floor",
    "architecture",
    false,
    buildTiledFloorSurface({ floorWidth: 46.0, floorDepth: 40.0, tilePitch: 1.8, checkerTiles: true }, {}, [0.0, 0.0, 1.5])
  );
  builder.addMesh(
    "Ribbed Ceiling & Truss",
    "rigging",
    true,
    buildCeilingTrussSurface({ spanWidth: 26.0, spanDepth: 22.0, ceilingHeight: 7.25, ribCount: 14, trussGrid: true }, {}, [0.0, 0.0, -0.8])
  );

  // 2. Studio Wind Fan (Blower)
  {
    const fanBase = [-5.25, 0.0, 1.65];
    const aimFan = computeHtmlAimAngles([fanBase[0], 1.28, fanBase[2]], heroAim);
    builder.addMesh(
      "Studio Wind Fan (Blower)",
      "prop",
      true,
      buildStudioFanSurface({ standHeight: 1.28, fanRadius: 0.52, tiltDeg: -4.0 }, { yawDeg: aimFan.yawDeg }, fanBase)
    );
  }

  // 3. Lighting Rigs + Emissive Forest LED Volume Panels
  const luminaires = [
    // Backlit 12.4m x 6.2m Forest LED Volume Screen at Z = -5.63m (3 contiguous emerald/canopy panels casting huge green emissive shadows!)
    makeAimedAreaQuadLight({
      id: "l2_forest_led_center",
      name: "Forest LED Volume · Center Glade",
      group: "emissive",
      center: [0.0, 3.18, -5.58],
      aimTarget: [0.0, 2.20, 2.0],
      width: 4.4,
      height: 6.0,
      radiance: [1.45, 4.95, 1.65],
    }),
    makeAimedAreaQuadLight({
      id: "l2_forest_led_left",
      name: "Forest LED Volume · Left Pine Canopy",
      group: "emissive",
      center: [-4.15, 3.18, -5.58],
      aimTarget: [-3.2, 2.10, 2.0],
      width: 3.9,
      height: 6.0,
      radiance: [0.72, 3.65, 1.20],
    }),
    makeAimedAreaQuadLight({
      id: "l2_forest_led_right",
      name: "Forest LED Volume · Right Moss Wall",
      group: "emissive",
      center: [4.15, 3.18, -5.58],
      aimTarget: [3.2, 2.10, 2.0],
      width: 3.9,
      height: 6.0,
      radiance: [0.92, 3.95, 1.30],
    }),
  ];

  // Overhead Softbox Bank (6.4 x 3.8 m)
  builder.addMesh(
    "Overhead Softbox Bank",
    "luminaire_shell",
    false,
    buildLightFixtureSurface({ fixtureStyle: "Overhead Softbox", apertureWidth: 6.4, apertureHeight: 3.8, housingDepth: 0.30 }, {}, [0.0, 4.42, -0.45])
  );
  luminaires.push(
    makeAimedAreaQuadLight({
      id: "l2_overhead_softbox",
      name: "Overhead Softbox Area Light (6.4x3.8m)",
      group: "studio",
      center: [0.0, 4.18, -0.45],
      aimTarget: heroAim,
      width: 6.4,
      height: 3.8,
      radiance: [3.10, 3.35, 3.55],
    }),
    makeAimedPhotometricLight({
      id: "l2_sun_fresnel",
      name: "Key Sun Fresnel IES Light (3450K)",
      group: "studio",
      position: [-4.75, 2.70, 1.45],
      aimTarget: heroAim,
      intensityRgb: [76.0, 56.0, 34.0],
      range: 24.0,
      lensRadius: 0.18,
      profileId: IesProfileId.StudioFresnel,
    }),
    makeAimedAreaQuadLight({
      id: "l2_umbrella_fill",
      name: "Umbrella Bounce Area Light",
      group: "studio",
      center: [4.85, 2.35, 2.15],
      aimTarget: heroAim,
      width: 1.55,
      height: 1.55,
      radiance: [4.2, 4.65, 4.95],
    }),
    makeAimedAreaQuadLight({
      id: "l2_rim_led",
      name: "Canopy Edge Rim LED Light",
      group: "emissive",
      center: [-4.95, 2.75, -2.55],
      aimTarget: heroAim,
      width: 1.05,
      height: 0.62,
      radiance: [6.8, 7.8, 9.2],
    }),
    makeAimedPhotometricLight({
      id: "l2_accent_strobe",
      name: "Warm Sun-Rim Backlight IES (3250K)",
      group: "studio",
      position: [5.05, 2.65, -2.25],
      aimTarget: heroAim,
      intensityRgb: [62.0, 44.0, 26.5],
      range: 22.0,
      lensRadius: 0.18,
      profileId: IesProfileId.FocusedSunStrobe,
    })
  );

  // Physical stands for the stage key & rim lights so thin legs cast woodland shadows
  {
    const keyBase = [-4.75, 0.0, 1.45];
    const tp = { standHeight: 2.10, columnLift: 0.42, legSpreadDeg: 27.0, tubeRadius: 0.017, legSegments: 3, spreader: true, casters: true, floorMat: false, powerCable: true };
    const aim = computeHtmlAimAngles([keyBase[0], 2.60, keyBase[2]], heroAim);
    tp.headTiltDeg = aim.pitchDeg;
    builder.addMesh("Sun Fresnel Stand", "thin_prop", true, buildTripodSurface(tp, { yawDeg: aim.yawDeg }, keyBase));
    builder.addMesh("Sun Fresnel Housing", "luminaire_shell", false, buildLightFixtureSurface({ fixtureStyle: "Barn-Door Fresnel", apertureWidth: 0.50, apertureHeight: 0.50, housingDepth: 0.42, yokeTiltDeg: aim.pitchDeg }, { yawDeg: aim.yawDeg }, [-4.75, 2.60, 1.45]));
  }

  // 4. Crew Props
  builder.addMesh(
    "Tether Workstation & Desk",
    "prop",
    true,
    buildWorkstationSurface({ deskWidth: 1.48, deskDepth: 0.72, deskHeight: 0.78, hasDesk: true, flightCases: true, coiledCables: true }, { yawDeg: -28.0 }, [6.4, 0.0, 6.85])
  );
  builder.addMesh(
    "Grip Cases & Cables",
    "prop",
    true,
    buildWorkstationSurface({ deskWidth: 1.0, deskDepth: 0.55, deskHeight: 0.65, hasDesk: false, flightCases: true, coiledCables: true }, { yawDeg: 22.0 }, [-6.8, 0.0, 6.55])
  );

  // 5. 4 Vehicles (Exact from Lobby2ForestStageLevel.cpp)
  const sageBrake = materials.registerCaliperPaint("SageCaliper", SrgbHexToLinearRgb(0x8c9c7a));
  const redBrake  = materials.registerCaliperPaint("CrimsonCaliper", SrgbHexToLinearRgb(0xb81d24));
  const vehicles = [
    {
      name: "Hero Vehicle · Forest Sage",
      isVehicle: true,
      translation: [0.0, 0.0, -0.35],
      yawRad: -22.0 * DegToRad,
      scale: 0.78,
      bodyPaintSlot: materials.registerVehiclePaint("ForestSage", SrgbHexToLinearRgb(0x7ea689), 0.42, 0.16),
      caliperSlot: sageBrake,
      lampsActive: true,
      driveable: true,
    },
    {
      name: "Obsidian Coupe · Left Stage",
      isVehicle: true,
      translation: [-11.8, 0.0, 4.2],
      yawRad: -24.0 * DegToRad,
      scale: 0.74,
      bodyPaintSlot: materials.registerVehiclePaint("ObsidianGloss", SrgbHexToLinearRgb(0x111319), 0.84, 0.14),
      caliperSlot: redBrake,
      lampsActive: true,
      driveable: false,
    },
    {
      name: "Alpine GT · Right Stage",
      isVehicle: true,
      translation: [11.8, 0.0, 4.2],
      yawRad: -156.0 * DegToRad,
      scale: 0.74,
      bodyPaintSlot: materials.registerVehiclePaint("AlpineWhite", SrgbHexToLinearRgb(0xeceff3), 0.18, 0.16),
      caliperSlot: redBrake,
      lampsActive: true,
      driveable: false,
    },
    {
      name: "Liquid Tourer · Reserve Bay",
      isVehicle: true,
      translation: [10.8, 0.0, 9.4],
      yawRad: -138.0 * DegToRad,
      scale: 0.74,
      bodyPaintSlot: materials.registerVehiclePaint("LiquidTitanium", SrgbHexToLinearRgb(0x9ca5b4), 0.92, 0.18),
      caliperSlot: redBrake,
      lampsActive: true,
      driveable: false,
    },
  ];

  vehicles.forEach((v, idx) => {
    luminaires.push(...buildVehicleOpticLuminaires(v, idx, lampSockets));
  });

  const built = builder.finalize();
  return {
    id: 1,
    title: "Lobby 2: Forest Soundstage",
    subtitle: "Backlit 12.4x6.2m Emissive Forest LED Volume, V-Flags, Wind Fan, Dust Motes & 4 Stage Vehicles",
    worldBounds: { min: [-23.0, -0.4, -18.5], max: [23.0, 7.8, 21.5] },
    skyAmbientTop: [0.018, 0.028, 0.022],
    skyAmbientGround: [0.008, 0.014, 0.010],
    dustMotes: true,
    exposureEv: 0.25,
    materials,
    ...built,
    vehicles,
    luminaires,
    cameraPresets: [
      { name: "Hero 3/4 · Forest Stage", position: [5.45, 2.05, 7.15], target: [0.0, 1.10, -0.35], fovDeg: 36 },
      { name: "Wind Fan & Forest LED Emissive Shadows", position: [-6.85, 1.72, 5.25], target: [-0.45, 1.15, -1.65], fovDeg: 40 },
      { name: "Wide Proscenium, V-Flags & 4 Cars", position: [9.45, 3.25, 11.80], target: [0.25, 1.35, -0.85], fovDeg: 45 },
      { name: "Low Stage Floor Emerald LED Bounce", position: [-3.15, 0.78, 4.45], target: [0.10, 1.15, -2.25], fovDeg: 38 },
    ],
  };
}

/*------------------------------------------------------------------------------------------------------------------------------------
  LOBBY 3: RACING PIT GARAGE (Exact 1:1 port of Lobby3RacingGarageLevel.cpp)
------------------------------------------------------------------------------------------------------------------------------------*/
export function buildLobby3RacingGarage(lampSockets) {
  const materials = new StudioMaterialRegister();
  const builder = createTaggedSceneBuilder();
  const heroAim = [0.35, 0.88, 0.35];

  // 1. 3D FIA Racing Track + Stadium + Pit Garage + Hydraulic 4-Post Lift + Concrete Pit Floor
  builder.addMesh(
    "3D Racing Track & Stadium",
    "exterior",
    true,
    buildRaceTrackSurface({ trackLength: 150.0, trackLanes: 3, showGrandstands: true, showSkyDome: true }, {}, [0.0, 0.0, 0.0])
  );
  builder.addMesh(
    "Pit Garage, Cages, Mezzanine & 9 Linear LEDs",
    "architecture",
    true,
    buildGarageShellSurface({ garageWidth: 22.0, garageDepth: 18.0, garageHeight: 7.15, showMezzanine: true, showLinearLeds: true }, {}, [0.0, 0.0, 0.0])
  );
  builder.addMesh(
    "Hydraulic 4-Post Car Lift (Y=2.12m)",
    "thin_prop",
    true,
    buildCarLiftSurface({ liftHeight: 2.12, postHeight: 3.85 }, { yawDeg: 90.0 }, [-5.55, 0.0, -1.55])
  );
  builder.addMesh(
    "Polished Concrete Pit Floor",
    "architecture",
    false,
    buildTiledFloorSurface({ floorWidth: 44.0, floorDepth: 24.8, tilePitch: 2.2, checkerTiles: true }, {}, [0.0, 0.0, 6.2])
  );

  // 2. Mechanics Equipment & Serpentine Hoses
  builder.addMesh("Double-Bank Cherry-Red Tool Chest", "prop", true, buildGaragePropsSurface({ propVariant: "tool-chest" }, { yawDeg: -85.0 }, [7.10, 0.0, -2.40]));
  builder.addMesh("Rolling Cherry-Red Tool Cart", "prop", true, buildGaragePropsSurface({ propVariant: "tool-cart" }, { yawDeg: -32.0 }, [5.35, 0.0, 2.20]));
  builder.addMesh("Mechanic's Workbench & Pegboard", "prop", true, buildGaragePropsSurface({ propVariant: "workbench" }, { yawDeg: -90.0 }, [9.75, 0.0, -0.35]));
  builder.addMesh("Air Compressor & Welding Cart", "prop", true, buildGaragePropsSurface({ propVariant: "air-compressor" }, { yawDeg: 90.0 }, [-9.65, 0.0, 3.85]));
  builder.addMesh("Racing Slick Tire Rack & Jack", "prop", true, buildGaragePropsSurface({ propVariant: "tire-rack" }, { yawDeg: 0.0 }, [4.05, 0.0, -4.55]));
  builder.addMesh("Diagnostic Telemetry Cabinet", "prop", true, buildGaragePropsSurface({ propVariant: "diag-cabinet" }, { yawDeg: 18.0 }, [-1.55, 0.0, -4.65]));
  builder.addMesh("Floor Air Hoses & Cable Ramp", "thin_prop", true, buildGarageCablesSurface({ cableSpan: 11.5 }, {}, [0.0, 0.0, 0.0]));

  // 3. Unified Emissive & Direct Luminaires
  const luminaires = [];

  // Exact 9 Ceiling Linear LED Tubes matching buildGarageShellSurface (`lx in [-5.8, 0, +5.8]`, `lz in [-3.6, 0.4, 4.4]`, diffuser bottom Y = 6.096 -> place emitter at Y = 6.070)
  const ledRadiance = scaleRgb(BlackbodyKelvinToLinearRgb(5850.0), 22.0);
  for (const lz of [-3.6, 0.4, 4.4]) {
    for (const lx of [-5.8, 0.0, 5.8]) {
      const halfLen = (lx === 0.0 ? 2.15 : 1.55) * 0.94;
      luminaires.push(
        makeLinearTubeLight({
          id: `l3_led_${lx}_${lz}`,
          name: `Garage Linear LED Bar (${lx.toFixed(1)}, ${lz.toFixed(1)})`,
          group: "emissive",
          pointA: [lx - halfLen, 6.065, lz],
          pointB: [lx + halfLen, 6.065, lz],
          emitNormal: [0.0, -1.0, 0.0],
          tubeRadius: 0.085,
          range: 18.0,
          radiance: ledRadiance,
        })
      );
    }
  }

  // Afternoon Stadium Sunlight + Open Pit Archway Sky Fill + Mechanic Bay Overhead Lamp + Exterior Track Daylight + Telemetry Screen
  luminaires.push(
    makeAimedPhotometricLight({
      id: "l3_stadium_sun",
      name: "Afternoon Stadium Sunlight (IES)",
      group: "studio",
      position: [-9.4, 8.2, -13.5],
      aimTarget: heroAim,
      intensityRgb: [135.0, 108.0, 72.0],
      range: 36.0,
      lensRadius: 0.30,
      profileId: IesProfileId.FocusedSunStrobe,
    }),
    makeAimedAreaQuadLight({
      id: "l3_pit_portal",
      name: "Open Pit Archway Sky Fill (7.5x3.6m)",
      group: "studio",
      center: [-4.2, 2.55, -6.28],
      aimTarget: heroAim,
      width: 7.5,
      height: 3.6,
      radiance: [3.25, 3.55, 4.10],
    }),
    makeAimedPhotometricLight({
      id: "l3_mechanic_bay",
      name: "Mechanic Bay Warm Worklamp (3400K)",
      group: "studio",
      position: [5.2, 5.4, 1.4],
      aimTarget: heroAim,
      intensityRgb: [68.0, 49.0, 31.0],
      range: 22.0,
      lensRadius: 0.16,
      profileId: IesProfileId.StudioFresnel,
    }),
    makeLinearTubeLight({
      id: "l3_workbench_strip",
      name: "Workbench Task Emissive Strip",
      group: "emissive",
      pointA: [9.35, 1.62, -1.35],
      pointB: [9.35, 1.62, 0.65],
      emitNormal: [-0.72, -0.69, 0.0],
      tubeRadius: 0.032,
      range: 7.5,
      radiance: scaleRgb(BlackbodyKelvinToLinearRgb(5000.0), 18.0),
    }),
    makeAimedAreaQuadLight({
      id: "l3_diag_screen",
      name: "Diagnostic Telemetry Cabinet Screen",
      group: "emissive",
      center: [-1.48, 1.28, -4.42],
      aimTarget: [-0.85, 1.20, -2.50],
      width: 0.48,
      height: 0.30,
      radiance: [1.8, 4.6, 7.8],
    }),
    makeAimedAreaQuadLight({
      id: "l3_outdoor_circuit_sky",
      name: "Outdoor FIA Circuit Daylight Sky",
      group: "studio",
      center: [0.0, 15.0, -22.0],
      aimTarget: [0.0, 0.0, -22.0],
      width: 28.0,
      height: 24.0,
      radiance: [2.8, 3.1, 3.6],
    })
  );

  // 4. 4 Vehicles (Exact from Lobby3RacingGarageLevel.cpp — including Elevated Track Coupe on Hydraulic Lift at Y = 2.12m!)
  const orangePaint  = materials.registerVehiclePaint("SignalOrange", SrgbHexToLinearRgb(0xe86512), 0.62, 0.14);
  const obsidianPaint = materials.registerVehiclePaint("ObsidianGloss", SrgbHexToLinearRgb(0x111319), 0.86, 0.14);
  const whitePaint   = materials.registerVehiclePaint("AlpineWhite", SrgbHexToLinearRgb(0xeceff3), 0.18, 0.15);
  const cobaltPaint  = materials.registerVehiclePaint("MidnightCobalt", SrgbHexToLinearRgb(0x13294b), 0.85, 0.16);
  const orangeBrake  = materials.registerCaliperPaint("OrangeCaliper", SrgbHexToLinearRgb(0xe86512));
  const redBrake     = materials.registerCaliperPaint("CrimsonCaliper", SrgbHexToLinearRgb(0xb81d24));

  const vehicles = [
    {
      name: "Hero GT · Signal Orange (Pit Bay Center)",
      isVehicle: true,
      translation: [0.35, 0.0, 0.25],
      yawRad: -146.0 * DegToRad,
      scale: 0.78,
      bodyPaintSlot: orangePaint,
      caliperSlot: orangeBrake,
      lampsActive: true,
      driveable: true,
    },
    {
      name: "Alpine GT · Right Pit Bay",
      isVehicle: true,
      translation: [5.45, 0.0, 8.65],
      yawRad: -142.0 * DegToRad,
      scale: 0.75,
      bodyPaintSlot: whitePaint,
      caliperSlot: redBrake,
      lampsActive: true,
      driveable: false,
    },
    {
      name: "Midnight Cobalt · Outer Paddock",
      isVehicle: true,
      translation: [-5.35, 0.0, 8.75],
      yawRad: -36.0 * DegToRad,
      scale: 0.75,
      bodyPaintSlot: cobaltPaint,
      caliperSlot: orangeBrake,
      lampsActive: true,
      driveable: false,
    },
    {
      name: "Track Coupe · Elevated on Hydraulic Lift (Y=2.12m)",
      isVehicle: true,
      translation: [-5.55, 2.12, -1.55],
      yawRad: 90.0 * DegToRad,
      scale: 0.74,
      bodyPaintSlot: obsidianPaint,
      caliperSlot: redBrake,
      lampsActive: true,
      driveable: false,
    },
  ];

  vehicles.forEach((v, idx) => {
    luminaires.push(...buildVehicleOpticLuminaires(v, idx, lampSockets));
  });

  const built = builder.finalize();
  return {
    id: 5,
    title: "Classic 3: Racing Pit Garage",
    subtitle: "9 Emissive Linear LED Bars, Open Pit Archway to 150m FIA Circuit, Hydraulic Lift (Y=2.12m) & 4 Cars",
    worldBounds: { min: [-22.0, -0.4, -18.0], max: [22.0, 7.6, 19.5] },
    skyAmbientTop: [0.18, 0.24, 0.36],
    skyAmbientGround: [0.045, 0.050, 0.055],
    dustMotes: true,
    exposureEv: 0.15,
    materials,
    ...built,
    movableProps: [],
    vehicles,
    luminaires,
    cameraPresets: [
      { name: "Hero 3/4 · Racing Garage", position: [4.95, 1.52, 5.85], target: [0.35, 0.88, 0.35], fovDeg: 36 },
      { name: "Hydraulic Lift Underside GI & Dual Shadows", position: [-1.25, 1.32, 3.85], target: [-5.45, 1.42, -1.55], fovDeg: 42 },
      { name: "Workbench Emissive Strip, Tool Chests & Cages", position: [3.25, 1.58, 3.45], target: [7.65, 1.15, -1.65], fovDeg: 43 },
      { name: "Open Pit Archway & 150m FIA Grandstands", position: [-2.85, 1.65, 1.85], target: [-4.45, 1.45, -18.50], fovDeg: 40 },
    ],
  };
}

/*====================================================================================================================================
  MOVABLE STUDIO RIGS & COUPLED LUMINAIRE TRANSFORM ENGINE
====================================================================================================================================*/
function transformPropLocalPoint(localPt, prop) {
  return add3(prop.translation, rotateYaw3(localPt, prop.scale, prop.yawRad));
}

function transformPropLocalDir(localDir, prop) {
  return normalize3(rotateYaw3(localDir, 1.0, prop.yawRad));
}

export function buildMovablePropLuminaires(prop) {
  const specs = prop.attachedLights;
  if (!specs || specs.length === 0) return [];
  const sc = prop.scale;
  const out = [];
  for (const spec of specs) {
    let lum = null;
    const grp = (spec.group === "practical" || spec.group === "emissive") ? "emissive" : "studio";
    if (spec.kind === "areaDown") {
      const center = transformPropLocalPoint(spec.localPos || [0, 0, 0], prop);
      const uDir   = transformPropLocalDir([1, 0, 0], prop);
      const vDir   = transformPropLocalDir([0, 0, 1], prop);
      const w = spec.width * sc;
      const d = spec.depth * sc;
      const halfW = w * 0.5;
      const halfD = d * 0.5;
      const rad = spec.radiance;
      lum = {
        id: spec.id,
        name: spec.name,
        group: grp,
        enabled: true,
        category: LuminaireCategory.AreaQuad,
        center: [...center],
        axisU: [uDir[0] * halfW, uDir[1] * halfW, uDir[2] * halfW],
        paramU: halfW,
        axisV: [vDir[0] * halfD, vDir[1] * halfD, vDir[2] * halfD],
        paramV: halfD,
        emitNormal: [0.0, spec.upward ? 1.0 : -1.0, 0.0],
        radiance: [...rad],
        extra: spec.twoSided ? 1.0 : 0.0,
        fluxPower: (rad[0] * 0.2126 + rad[1] * 0.7152 + rad[2] * 0.0722) * w * d * Math.PI,
        boundRadius: Math.hypot(halfW, halfD),
      };
    } else if (spec.kind === "areaAimed") {
      const center    = transformPropLocalPoint(spec.localPos || [0, 0, 0], prop);
      const aimTarget = transformPropLocalPoint(spec.localTarget || [0, 0, 1], prop);
      lum = makeAimedAreaQuadLight({
        id: spec.id,
        name: spec.name,
        group: grp,
        center,
        aimTarget,
        width: spec.width * sc,
        height: spec.height * sc,
        radiance: spec.radiance,
        twoSided: !!spec.twoSided,
      });
    } else if (spec.kind === "iesAimed") {
      const position  = transformPropLocalPoint(spec.localPos || [0, 0, 0], prop);
      const aimTarget = transformPropLocalPoint(spec.localTarget || [0, 0, 1], prop);
      lum = makeAimedPhotometricLight({
        id: spec.id,
        name: spec.name,
        group: grp,
        position,
        aimTarget,
        profileId: spec.iesProfileId ?? IesProfileId.StudioFresnelSpot,
        lensRadius: (spec.sourceRadius ?? 0.14) * sc,
        range: (spec.range ?? 18.0) * Math.max(0.75, sc),
        intensityRgb: spec.intensity,
      });
    } else if (spec.kind === "tube") {
      lum = makeLinearTubeLight({
        id: spec.id,
        name: spec.name,
        group: grp,
        pointA: transformPropLocalPoint(spec.localA, prop),
        pointB: transformPropLocalPoint(spec.localB, prop),
        emitNormal: transformPropLocalDir(spec.localNormal || [0, -1, 0], prop),
        tubeRadius: (spec.tubeRadius ?? 0.025) * sc,
        range: (spec.range ?? 9.0) * Math.max(0.75, sc),
        radiance: spec.radiance,
      });
    }
    if (lum) {
      if (prop.hidden) lum.enabled = false;
      out.push(lum);
    }
  }
  return out;
}

/**
 * Re-evaluates all movable-prop + vehicle coupled luminaires in world space while preserving manual UI toggles.
 */
export function syncLobbyDynamicLuminaires(lobby, lampSockets) {
  const prevById = new Map();
  if (lobby.luminaires) {
    for (const l of lobby.luminaires) {
      prevById.set(l.id, l.userEnabled !== undefined ? l.userEnabled : l.enabled !== false);
    }
  }
  if (!lobby.staticLuminaires) {
    // Capture static base luminaires once on first sync
    const dynamicIds = new Set();
    for (const p of (lobby.movableProps || [])) {
      for (const s of (p.attachedLights || [])) dynamicIds.add(s.id);
    }
    lobby.staticLuminaires = (lobby.luminaires || []).filter(
      (l) => l.group !== "vehicle" && !dynamicIds.has(l.id)
    );
  }

  const next = [];
  for (const sl of lobby.staticLuminaires) {
    const u = prevById.has(sl.id) ? prevById.get(sl.id) : (sl.enabled !== false);
    sl.userEnabled = u;
    sl.enabled = u;
    next.push(sl);
  }
  for (const prop of (lobby.movableProps || [])) {
    for (const pl of buildMovablePropLuminaires(prop)) {
      const u = prevById.has(pl.id) ? prevById.get(pl.id) : true;
      pl.userEnabled = u;
      pl.enabled = u && !prop.hidden;
      next.push(pl);
    }
  }
  (lobby.vehicles || []).forEach((veh, idx) => {
    for (const vl of buildVehicleOpticLuminaires(veh, idx, lampSockets)) {
      const u = prevById.has(vl.id) ? prevById.get(vl.id) : true;
      vl.userEnabled = u;
      vl.enabled = u && !veh.hidden;
      next.push(vl);
    }
  });
  lobby.luminaires = next;
  return next;
}

function finalizeEntityDefaults(lobby, lampSockets) {
  lobby.movableProps = (lobby.movableProps || []).map((p, idx) => ({
    id: p.id || `prop_${idx}`,
    name: p.name,
    category: p.category || "prop",
    castShadows: p.castShadows !== false,
    translation: [...p.translation],
    prevTranslation: [...p.translation],
    initialTranslation: [...p.translation],
    yawRad: p.yawRad ?? 0.0,
    prevYawRad: p.yawRad ?? 0.0,
    initialYawRad: p.yawRad ?? 0.0,
    scale: p.scale ?? 1.0,
    initialScale: p.scale ?? 1.0,
    hidden: !!p.hidden,
    gizmoPivotLocal: p.gizmoPivotLocal || [0.0, 0.65, 0.0],
    attachedLights: p.attachedLights || [],
    mesh: p.mesh,
  }));
  lobby.vehicles = (lobby.vehicles || []).map((v, idx) => ({
    ...v,
    id: v.id || `veh_${idx}`,
    hidden: !!v.hidden,
    initialTranslation: [...v.translation],
    initialYawRad: v.yawRad ?? 0.0,
    initialScale: v.scale ?? 1.0,
    gizmoPivotLocal: v.gizmoPivotLocal || [0.0, 0.68, 0.0],
  }));
  lobby.staticLuminaires = [...(lobby.luminaires || [])];
  syncLobbyDynamicLuminaires(lobby, lampSockets);
  return lobby;
}

/*====================================================================================================================================
  STUDIO 1: EDITORIAL BTS CYCLORAMA (Modeled after Reference Photo 1)
  - Micro-cement grey plaster cyclorama + crisp rectangular white stage pad inset on dark burnished concrete floor
  - Razor-thin 9.8m x 4.6m suspended overhead silk lightbox
  - Foreground left cinema tripod + matte-box camera & flight cases; left LED barn-door panel; right wheeled Fresnel;
    foreground right hairpin-leg tethering desk with glowing laptop & dual strobe rig
  - Hero Chalk Alpine White sports coupe (side/rear-quarter GT pose on stage pad)
====================================================================================================================================*/
export function buildStudio1EditorialBts(lampSockets) {
  const materials = new StudioMaterialRegister();

  const microCementSlot = materials.registerCustomMaterial({
    name: "MicroCementCove",
    albedo: SrgbHexToLinearRgb(0xcfd3d8),
    roughness: 0.80,
    metalness: 0.0,
    coatWeight: 0.02,
    coatRoughness: 0.45,
  });
  const stagePadWhiteSlot = materials.registerCustomMaterial({
    name: "EditorialStagePadWhite",
    albedo: SrgbHexToLinearRgb(0xebedf0),
    roughness: 0.58,
    metalness: 0.0,
    coatWeight: 0.08,
    coatRoughness: 0.35,
  });
  const darkBurnishedConcreteSlot = materials.registerCustomMaterial({
    name: "EditorialDarkConcrete",
    albedo: SrgbHexToLinearRgb(0x373a3e),
    roughness: 0.34,
    metalness: 0.02,
    coatWeight: 0.24,
    coatRoughness: 0.28,
  });
  const silkDiffuserSlot = materials.registerCustomMaterial({
    name: "EditorialSilkDiffuser",
    albedo: [0.96, 0.97, 0.99],
    roughness: 0.90,
    metalness: 0.0,
    emission: scaleRgb(BlackbodyKelvinToLinearRgb(5650), 4.8),
  });
  const chalkWhitePaint = materials.registerVehiclePaint("Chalk Alpine White", SrgbHexToLinearRgb(0xf1f3f5), 0.08, 0.13, 0.98);
  const crimsonCaliper  = materials.registerCaliperPaint("Guards Red Caliper", SrgbHexToLinearRgb(0xc81d25));

  const builder = createTaggedSceneBuilder();

  builder.addMesh("Dark Burnished Concrete Studio Floor", "room", false, buildBurnishedConcreteFloorSurface({
    floorWidth: 46.0,
    floorDepth: 40.0,
    floorMat: darkBurnishedConcreteSlot,
    expansionJoints: true,
    jointPitch: 5.2,
    jointStartZ: 4.15,
  }));

  builder.addMesh("Micro-Cement Cyclorama & White Stage Pad", "room", true, buildStagePadCycloramaSurface({
    wallWidth: 23.0,
    wallHeight: 6.95,
    backZ: -6.4,
    coveRadius: 1.95,
    wallMat: microCementSlot,
    padMat: stagePadWhiteSlot,
    padWidth: 12.6,
    padDepth: 8.2,
    padCenterZ: -0.25,
  }));

  builder.addMesh("Acoustic Black Studio Ceiling", "truss", false, buildCeilingTrussSurface({
    spanWidth: 24.0,
    spanDepth: 22.0,
    ceilingHeight: 6.95,
    beamCols: 5,
    beamRows: 5,
    beamThickness: 0.038,
    catwalk: false,
  }));

  // Movable Studio Props & Rigs (every single one pickable & gizmo-manipulable!)
  const overheadSilkMesh = buildArchitecturalSilkLightboxSurface({
    width: 9.8,
    depth: 4.6,
    frameHeight: 0.11,
    rimThickness: 0.068,
    suspensionDrop: 2.95,
    diffuserMat: silkDiffuserSlot,
  });

  // Foreground Left Cinema Tripod + Matte-Box Camera (frames left side of Photo 1!)
  const fgCamParams = { standHeight: 1.56, columnLift: 0.24, legSpreadDeg: 27, tubeRadius: 0.017, spreader: true, headTiltDeg: 4 };
  const fgCamMountY = computeTripodMountHeight(fgCamParams);
  const fgTripodAndCam = mergeLocalMeshes([
    buildTripodSurface(fgCamParams),
    buildCinemaCameraSurface(
      { bodyLength: 0.34, lensLength: 0.24, matteBoxWidth: 0.26, topHandle: true, monitorTiltDeg: 18 },
      {},
      [0, fgCamMountY + 0.02, 0]
    ),
  ]);

  // Foreground Left Pelican / Ballast Cases
  const leftCasesMesh = buildGaragePropsSurface({
    includeChest: false,
    includeTires: false,
    includeExtinguisher: false,
    includeCones: false,
    includeCases: true,
  });

  // Left Cove Square LED Barn-Door Rig on C-Stand
  const ledStandParams = { standHeight: 1.72, columnLift: 0.32, legSpreadDeg: 25, tubeRadius: 0.016, spreader: true, powerCable: true, headTiltDeg: 12 };
  const ledMountY = computeTripodMountHeight(ledStandParams);
  const leftLedRigMesh = mergeLocalMeshes([
    buildTripodSurface(ledStandParams),
    buildLightFixtureSurface(
      { fixtureStyle: "LED Flat Panel", apertureWidth: 0.68, apertureHeight: 0.62, housingDepth: 0.14, yokeTiltDeg: 12, barnDoorFlare: 36 },
      {},
      [0, ledMountY, 0]
    ),
  ]);

  // Right Cove Wheeled Fresnel Spot on Rolling Stand
  const rightFresnelParams = { standHeight: 1.48, columnLift: 0.28, legSpreadDeg: 25, tubeRadius: 0.016, casters: true, spreader: true, powerCable: true, headTiltDeg: 8 };
  const rightFresnelMountY = computeTripodMountHeight(rightFresnelParams);
  const rightFresnelRigMesh = mergeLocalMeshes([
    buildTripodSurface(rightFresnelParams),
    buildLightFixtureSurface(
      { fixtureStyle: "Barn-Door Fresnel", apertureWidth: 0.44, apertureHeight: 0.44, housingDepth: 0.36, yokeTiltDeg: 8, barnDoorFlare: 34 },
      {},
      [0, rightFresnelMountY, 0]
    ),
  ]);

  // Foreground Right Hairpin-Leg Tethering Desk + Glowing Laptop (signature foreground right element in Photo 1!)
  const tetherDeskMesh = buildWorkstationSurface({
    deskWidth: 1.24,
    deskDepth: 0.66,
    deskHeight: 0.76,
    screenOpenDeg: 110,
    includeChair: false,
    flightCase: false,
    coffeeMug: true,
  });

  // Right Dual Strobe / Octabox Stand
  const rightStrobeParams = { standHeight: 1.62, columnLift: 0.34, legSpreadDeg: 24, tubeRadius: 0.015, spreader: true, powerCable: true, headTiltDeg: 10 };
  const rightStrobeMountY = computeTripodMountHeight(rightStrobeParams);
  const rightStrobeMesh = mergeLocalMeshes([
    buildTripodSurface(rightStrobeParams),
    buildLightFixtureSurface(
      { fixtureStyle: "Octabox Softbox", apertureWidth: 0.92, apertureHeight: 0.92, housingDepth: 0.34, yokeTiltDeg: 10 },
      {},
      [0, rightStrobeMountY, 0]
    ),
  ]);

  const silkNeutral = BlackbodyKelvinToLinearRgb(5650);
  const coolRim     = BlackbodyKelvinToLinearRgb(6100);
  const keyWarm     = BlackbodyKelvinToLinearRgb(5350);

  const movableProps = [
    {
      id: "s1_overhead_silk",
      name: "Overhead Silk Lightbox (9.8×4.6m)",
      category: "softbox",
      castShadows: false, // emissive silk casts area illumination without self-occluding its own quad!
      translation: [0.0, 3.82, -0.25],
      yawRad: 0.0,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.06, 0.0],
      mesh: overheadSilkMesh,
      attachedLights: [
        {
          id: "s1_silk_down",
          name: "Overhead Silk Key (5650K · 9.8×4.6m)",
          group: "rig",
          kind: "areaDown",
          localPos: [0.0, -0.02, 0.0],
          width: 9.7,
          depth: 4.5,
          range: 20.0,
          radiance: scaleRgb(silkNeutral, 4.35),
          twoSided: false,
        },
        {
          id: "s1_silk_cove_wash",
          name: "Cyclorama Wall Wash (5650K)",
          group: "rig",
          kind: "areaAimed",
          localPos: [0.0, 0.25, 1.8],
          localTarget: [0.0, 2.4, -6.2],
          width: 7.5,
          height: 1.4,
          range: 18.0,
          radiance: scaleRgb(silkNeutral, 1.65),
          twoSided: false,
        },
      ],
    },
    {
      id: "s1_fg_camera",
      name: "BTS Cinema Tripod & Matte-Box",
      category: "tripod",
      castShadows: true,
      translation: [-2.05, 0.0, 4.18],
      yawRad: 26.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.15, 0.0],
      mesh: fgTripodAndCam,
      attachedLights: [],
    },
    {
      id: "s1_tether_desk",
      name: "Tethering Desk & Capture Laptop",
      category: "workstation",
      castShadows: true,
      translation: [2.15, 0.0, 4.05],
      yawRad: -158.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.76, 0.0],
      mesh: tetherDeskMesh,
      attachedLights: [
        {
          id: "s1_laptop_glow",
          name: "Capture Laptop Display Glow",
          group: "practical",
          kind: "areaAimed",
          localPos: [-0.14, 0.90, -0.14],
          localTarget: [-0.14, 0.85, 0.65],
          width: 0.34,
          height: 0.22,
          range: 3.4,
          radiance: [1.8, 3.2, 5.8],
          twoSided: false,
        },
      ],
    },
    {
      id: "s1_left_led_stand",
      name: "Left Cove Barn-Door LED Panel",
      category: "fixture",
      castShadows: true,
      translation: [-5.35, 0.015, -1.15],
      yawRad: 72.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      mesh: leftLedRigMesh,
      attachedLights: [
        {
          id: "s1_left_led_light",
          name: "Left LED Rear-Quarter Rim (6100K)",
          group: "key",
          kind: "areaAimed",
          localPos: [0.0, ledMountY + 0.12, 0.22],
          localTarget: [0.0, ledMountY - 0.55, 4.5],
          width: 0.68,
          height: 0.62,
          range: 16.0,
          radiance: scaleRgb(coolRim, 11.5),
          twoSided: false,
        },
      ],
    },
    {
      id: "s1_right_fresnel",
      name: "Right Wheeled Barn-Door Fresnel",
      category: "fixture",
      castShadows: true,
      translation: [4.25, 0.015, -1.45],
      yawRad: -70.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.25, 0.0],
      mesh: rightFresnelRigMesh,
      attachedLights: [
        {
          id: "s1_right_fresnel_ies",
          name: "Right Fresnel Nose Accent (5350K)",
          group: "key",
          kind: "iesAimed",
          localPos: [0.0, rightFresnelMountY + 0.14, 0.26],
          localTarget: [0.0, rightFresnelMountY - 0.35, 4.4],
          iesProfileId: IesProfileId.StudioFresnelSpot,
          outerConeDeg: 34.0,
          innerConeDeg: 18.0,
          sourceRadius: 0.14,
          range: 16.0,
          intensity: scaleRgb(keyWarm, 78.0),
        },
      ],
    },
    {
      id: "s1_right_strobe",
      name: "Right Foreground Octabox Stand",
      category: "fixture",
      castShadows: true,
      translation: [3.65, 0.0, 2.05],
      yawRad: -116.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      mesh: rightStrobeMesh,
      attachedLights: [
        {
          id: "s1_right_strobe_fill",
          name: "Right Foreground Octabox Fill",
          group: "rig",
          kind: "areaAimed",
          localPos: [0.0, rightStrobeMountY + 0.10, 0.28],
          localTarget: [0.0, rightStrobeMountY - 0.45, 4.2],
          width: 0.88,
          height: 0.88,
          range: 14.0,
          radiance: scaleRgb(silkNeutral, 4.8),
          twoSided: false,
        },
      ],
    },
    {
      id: "s1_flight_cases",
      name: "Foreground Pelican & Ballast Cases",
      category: "prop",
      castShadows: true,
      translation: [-3.95, 0.0, 3.65],
      yawRad: 18.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.6, 0.35, 0.0],
      mesh: leftCasesMesh,
      attachedLights: [],
    },
  ];

  const vehicles = [
    {
      id: "s1_hero_car",
      name: "Hero Coupe · Chalk Alpine White",
      controllable: true,
      translation: [0.05, 0.016, -0.32],
      prevTranslation: [0.05, 0.016, -0.32],
      yawRad: 17.5 * DegToRad,
      prevYawRad: 17.5 * DegToRad,
      scale: 1.0,
      bodyPaintSlot: chalkWhitePaint,
      caliperSlot: crimsonCaliper,
      castShadows: true,
    },
  ];

  const built = builder.finalize();
  return finalizeEntityDefaults({
    id: 0,
    title: "Studio 1: Editorial BTS Cyclorama",
    subtitle: "Micro-Cement Cove, Inset White Stage Pad, 9.8×4.6m Thin Silk Lightbox, Foreground Tripod & Tethering Desk",
    worldBounds: { min: [-16.0, -0.3, -10.0], max: [16.0, 7.3, 12.0] },
    skyAmbientTop: [0.16, 0.17, 0.19],
    skyAmbientGround: [0.06, 0.062, 0.066],
    dustMotes: false,
    exposureEv: 0.02,
    materials,
    ...built,
    movableProps,
    vehicles,
    luminaires: [],
    cameraPresets: [
      { name: "BTS Framing · Tripod & Tethering Desk", position: [0.18, 1.34, 6.85], target: [0.05, 1.12, -0.30], fovDeg: 40 },
      { name: "Stage Pad Profile · Chalk White GT", position: [-0.35, 1.18, 4.55], target: [0.05, 0.86, -0.32], fovDeg: 36 },
      { name: "Rear-Quarter Clearcoat & Silk Specular", position: [-3.95, 1.24, 3.15], target: [0.15, 0.78, -0.35], fovDeg: 35 },
      { name: "Wide Production Soundstage Overview", position: [5.45, 2.45, 7.65], target: [-0.25, 1.10, -0.45], fovDeg: 43 },
    ],
  }, lampSockets);
}

/*====================================================================================================================================
  STUDIO 2: SYMMETRICAL TWIN-BOUNCE HMI CYCLORAMA (Modeled after Reference Photo 2)
  - Pure white 3-wall wrap-around infinity cove meeting dark expansion-joint concrete forecourt + front cable snake
  - Full-span 11.2m x 5.4m skirted overhead space silk with center mast
  - Symmetrical Left & Right 38-deg white poly bounce boards on slotted black apple-boxes + twin low-floor barn-door HMI floods
  - Symmetrical Left & Right tall blue-anodized Arri HMI Fresnel stands
  - Deep Obsidian Metallic hero coupe (-32 deg 3/4 front-right pose)
====================================================================================================================================*/
export function buildStudio2SymmetricalBounceHmi(lampSockets) {
  const materials = new StudioMaterialRegister();

  const pureWhiteCoveSlot = materials.registerCustomMaterial({
    name: "PureWhiteStudioCove",
    albedo: SrgbHexToLinearRgb(0xf3f5f8),
    roughness: 0.72,
    metalness: 0.0,
    coatWeight: 0.04,
    coatRoughness: 0.42,
  });
  const bounceBoardWhiteSlot = materials.registerCustomMaterial({
    name: "PolyBounceBoardWhite",
    albedo: [0.95, 0.95, 0.96],
    roughness: 0.62,
    metalness: 0.0,
    emission: [0.42, 0.43, 0.45], // subtle self-luminous front scatter from the twin HMI floods!
  });
  const rawForecourtSlot = materials.registerCustomMaterial({
    name: "ExpansionJointConcrete",
    albedo: SrgbHexToLinearRgb(0x464a50),
    roughness: 0.48,
    metalness: 0.01,
    coatWeight: 0.14,
    coatRoughness: 0.36,
  });
  const arriAnodizedBlueSlot = materials.registerCustomMaterial({
    name: "ArriAnodizedBlue",
    albedo: SrgbHexToLinearRgb(0x28649c),
    roughness: 0.34,
    metalness: 0.72,
    coatWeight: 0.25,
    coatRoughness: 0.22,
  });
  const spaceSilkSlot = materials.registerCustomMaterial({
    name: "FullSpanSpaceSilk",
    albedo: [0.97, 0.98, 1.0],
    roughness: 0.88,
    metalness: 0.0,
    emission: scaleRgb(BlackbodyKelvinToLinearRgb(5600), 4.6),
  });
  const obsidianBlackPaint = materials.registerVehiclePaint("Obsidian Metallic Black", SrgbHexToLinearRgb(0x111317), 0.78, 0.09, 1.0);
  const silverCaliper      = materials.registerCaliperPaint("Titanium Silver Caliper", SrgbHexToLinearRgb(0xc8cdd4));

  const builder = createTaggedSceneBuilder();

  // Dark expansion-joint concrete forecourt + front horizontal power cable snake (Z = +5.15m, exact match to Photo 2!)
  builder.addMesh("Expansion-Joint Concrete Forecourt & Cable Snake", "room", false, buildBurnishedConcreteFloorSurface({
    floorWidth: 48.0,
    floorDepth: 42.0,
    floorMat: rawForecourtSlot,
    expansionJoints: true,
    jointPitch: 4.5,
    jointStartZ: 4.75,
    frontCableSnake: true,
    cableSnakeZ: 5.05,
    cableSnakeSpan: 11.4,
  }));

  // Pure white 3-wall wrap-around infinity cyclorama (floor apron ends cleanly at Z = +4.75m meeting the dark concrete!)
  const coveRaw = buildCycloramaSurface(
    { coveWidth: 19.6, floorDepth: 11.2, wallHeight: 6.85, coveRadius: 2.35, curveSegments: 22, wrapWalls: "3-Wall U-Cove", entranceLip: true },
    {},
    [0, 0.014, -0.85]
  );
  coveRaw.materialSlots.fill(pureWhiteCoveSlot);
  builder.addMesh("Pure White 3-Wall Infinity Cyclorama", "room", true, coveRaw);

  // White studio ceiling above the cove so overhead silk softly illuminates the upper volume (just like Photo 2!)
  builder.addMesh("White Studio Ceiling & Rigging Grid", "truss", false, buildCeilingTrussSurface({
    spanWidth: 22.0,
    spanDepth: 18.0,
    ceilingHeight: 6.85,
    beamCols: 5,
    beamRows: 4,
    beamThickness: 0.035,
    catwalk: false,
  }));

  const spaceSilkMesh = buildArchitecturalSilkLightboxSurface({
    width: 11.2,
    depth: 5.4,
    frameHeight: 0.24,
    rimThickness: 0.085,
    suspensionDrop: 2.65,
    centerMast: true,
    diffuserMat: spaceSilkSlot,
  });

  const bounceRigMesh = buildBounceBoardFloodRigSurface({
    boardWidth: 2.45,
    boardLength: 1.85,
    tiltDeg: 38.0,
    boardMat: bounceBoardWhiteSlot,
  });

  const arriHmiMesh = buildArriHmiStandSurface({
    standHeight: 1.92,
    columnLift: 0.44,
    headPitchDeg: 10.0,
    blueMat: arriAnodizedBlueSlot,
  });

  const daylight5600 = BlackbodyKelvinToLinearRgb(5600);
  const bounce5400   = BlackbodyKelvinToLinearRgb(5450);

  const movableProps = [
    {
      id: "s2_space_silk",
      name: "Full-Span Overhead Space Silk (11.2×5.4m)",
      category: "softbox",
      castShadows: false,
      translation: [0.0, 4.02, -0.35],
      yawRad: 0.0,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.12, 0.0],
      mesh: spaceSilkMesh,
      attachedLights: [
        {
          id: "s2_silk_down",
          name: "Full-Span Space Silk Key (11.2×5.4m)",
          group: "rig",
          kind: "areaDown",
          localPos: [0.0, -0.02, 0.0],
          width: 11.0,
          depth: 5.2,
          range: 22.0,
          radiance: scaleRgb(daylight5600, 4.45),
          twoSided: false,
        },
        {
          id: "s2_cove_horizon_wash",
          name: "Back Cyclorama Horizon Wash (5600K)",
          group: "rig",
          kind: "areaAimed",
          localPos: [0.0, 0.35, 1.5],
          localTarget: [0.0, 2.6, -6.4],
          width: 9.6,
          height: 1.8,
          range: 19.0,
          radiance: scaleRgb(daylight5600, 2.35),
          twoSided: false,
        },
      ],
    },
    {
      id: "s2_left_bounce_rig",
      name: "Left Angled Bounce Board & Dual Floor Floods",
      category: "fixture",
      castShadows: true,
      translation: [-4.25, 0.015, 1.05],
      yawRad: 62.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.65, 0.0],
      mesh: bounceRigMesh,
      attachedLights: [
        {
          id: "s2_left_bounce_quad",
          name: "Left Angled Poly Bounce Fill (2.4×1.8m)",
          group: "key",
          kind: "areaAimed",
          localPos: [0.0, 0.68, 0.25],
          localTarget: [0.0, 0.62, 4.2],
          width: 2.35,
          height: 1.45,
          range: 16.0,
          radiance: scaleRgb(bounce5400, 4.65),
          twoSided: false,
        },
      ],
    },
    {
      id: "s2_right_bounce_rig",
      name: "Right Angled Bounce Board & Dual Floor Floods",
      category: "fixture",
      castShadows: true,
      translation: [4.25, 0.015, 1.05],
      yawRad: -62.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.65, 0.0],
      mesh: bounceRigMesh,
      attachedLights: [
        {
          id: "s2_right_bounce_quad",
          name: "Right Angled Poly Bounce Fill (2.4×1.8m)",
          group: "key",
          kind: "areaAimed",
          localPos: [0.0, 0.68, 0.25],
          localTarget: [0.0, 0.62, 4.2],
          width: 2.35,
          height: 1.45,
          range: 16.0,
          radiance: scaleRgb(bounce5400, 4.65),
          twoSided: false,
        },
      ],
    },
    {
      id: "s2_left_arri_hmi",
      name: "Left Blue Arri HMI Fresnel Stand",
      category: "fixture",
      castShadows: true,
      translation: [-5.15, 0.015, -1.05],
      yawRad: 56.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.45, 0.0],
      mesh: arriHmiMesh,
      attachedLights: [
        {
          id: "s2_left_hmi_ies",
          name: "Left Arri 1.8kW HMI Rim & Cove Kick",
          group: "key",
          kind: "iesAimed",
          localPos: [0.0, 2.55, 0.34],
          localTarget: [0.0, 1.15, 5.2],
          iesProfileId: IesProfileId.StudioFresnelSpot,
          outerConeDeg: 38.0,
          innerConeDeg: 20.0,
          sourceRadius: 0.16,
          range: 19.0,
          intensity: scaleRgb(daylight5600, 95.0),
        },
      ],
    },
    {
      id: "s2_right_arri_hmi",
      name: "Right Blue Arri HMI Fresnel Stand",
      category: "fixture",
      castShadows: true,
      translation: [5.15, 0.015, -1.05],
      yawRad: -56.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.45, 0.0],
      mesh: arriHmiMesh,
      attachedLights: [
        {
          id: "s2_right_hmi_ies",
          name: "Right Arri 1.8kW HMI Nose & Cove Kick",
          group: "key",
          kind: "iesAimed",
          localPos: [0.0, 2.55, 0.34],
          localTarget: [0.0, 1.15, 5.2],
          iesProfileId: IesProfileId.StudioFresnelSpot,
          outerConeDeg: 38.0,
          innerConeDeg: 20.0,
          sourceRadius: 0.16,
          range: 19.0,
          intensity: scaleRgb(daylight5600, 95.0),
        },
      ],
    },
  ];

  const vehicles = [
    {
      id: "s2_hero_car",
      name: "Hero Coupe · Deep Obsidian Metallic",
      controllable: true,
      translation: [0.0, 0.016, -0.42],
      prevTranslation: [0.0, 0.016, -0.42],
      yawRad: -32.0 * DegToRad,
      prevYawRad: -32.0 * DegToRad,
      scale: 1.0,
      bodyPaintSlot: obsidianBlackPaint,
      caliperSlot: silverCaliper,
      castShadows: true,
    },
  ];

  const built = builder.finalize();
  return finalizeEntityDefaults({
    id: 1,
    title: "Studio 2: Symmetrical Bounce HMI",
    subtitle: "Pure White 3-Wall Cove, Concrete Seam & Cable Snake, Twin 38° Poly Bounce Boards + Dual Floor Floods & Blue Arri HMIs",
    worldBounds: { min: [-16.0, -0.3, -10.5], max: [16.0, 7.2, 12.5] },
    skyAmbientTop: [0.26, 0.28, 0.31],
    skyAmbientGround: [0.09, 0.095, 0.105],
    dustMotes: false,
    exposureEv: 0.06,
    materials,
    ...built,
    movableProps,
    vehicles,
    luminaires: [],
    cameraPresets: [
      { name: "Symmetrical Wide · Concrete Seam & Twin Bounce Rigs", position: [0.0, 1.18, 8.45], target: [0.0, 1.12, -0.45], fovDeg: 42 },
      { name: "Hero 3/4 · Obsidian Clearcoat Horizon Beltline", position: [2.85, 1.10, 4.45], target: [-0.05, 0.78, -0.42], fovDeg: 35 },
      { name: "Left 38° Bounce Board, Apple-Boxes & Floor Floods", position: [-1.45, 1.15, 4.55], target: [-4.15, 0.85, 0.75], fovDeg: 40 },
      { name: "Elevated Soundstage Symmetry Overview", position: [0.0, 2.95, 9.65], target: [0.0, 1.05, -0.60], fovDeg: 44 },
    ],
  }, lampSockets);
}

/*====================================================================================================================================
  STUDIO 3: WAREHOUSE HVAC CORNER COVE (Modeled after Reference Photo 3)
  - Freestanding sculptural L-corner curved white infinity cove (0.22m wall thickness) on dark burnished concrete warehouse floor
  - Exposed industrial timber/steel roof trusses + galvanized rectangular & twin spiral round HVAC ductwork
  - Deep 7.5m x 4.25m x 0.52m chamfered matte-black overhead softbox bank hung on 4 steel rods
  - British Racing Heritage Green hero coupe (-146 deg 3/4 front-left pose) + movable warehouse gaffer rigs
====================================================================================================================================*/
export function buildStudio3WarehouseCornerCove(lampSockets) {
  const materials = new StudioMaterialRegister();

  const warehouseFloorSlot = materials.registerCustomMaterial({
    name: "DarkWarehouseBurnishedConcrete",
    albedo: SrgbHexToLinearRgb(0x282b2f),
    roughness: 0.30,
    metalness: 0.03,
    coatWeight: 0.28,
    coatRoughness: 0.24,
  });
  const cornerCoveWhiteSlot = materials.registerCustomMaterial({
    name: "SculpturalCornerCoveWhite",
    albedo: SrgbHexToLinearRgb(0xf0f1ee),
    roughness: 0.76,
    metalness: 0.0,
    coatWeight: 0.03,
    coatRoughness: 0.45,
  });
  const galvanizedHvacSlot = materials.registerCustomMaterial({
    name: "GalvanizedSheetMetalHvac",
    albedo: SrgbHexToLinearRgb(0x9aa1a8),
    roughness: 0.32,
    metalness: 0.86,
    coatWeight: 0.12,
    coatRoughness: 0.28,
  });
  const chamferSilkSlot = materials.registerCustomMaterial({
    name: "ChamferSoftboxDiffuser",
    albedo: [0.97, 0.97, 0.96],
    roughness: 0.90,
    metalness: 0.0,
    emission: scaleRgb(BlackbodyKelvinToLinearRgb(5450), 5.0),
  });
  const racingGreenPaint = materials.registerVehiclePaint("British Racing Heritage Green", SrgbHexToLinearRgb(0x152e20), 0.46, 0.11, 1.0);
  const goldBronzeCaliper = materials.registerCaliperPaint("Champagne Gold Caliper", SrgbHexToLinearRgb(0xc6a355));

  const builder = createTaggedSceneBuilder();

  builder.addMesh("Dark Burnished Warehouse Concrete Floor", "room", false, buildBurnishedConcreteFloorSurface({
    floorWidth: 52.0,
    floorDepth: 44.0,
    floorMat: warehouseFloorSlot,
    expansionJoints: true,
    jointPitch: 5.5,
    jointStartZ: -8.0,
  }));

  builder.addMesh("Freestanding L-Corner White Infinity Cove", "room", true, buildCornerCycloramaSurface({
    leftX: -7.2,
    rightX: 10.4,
    backZ: -5.6,
    frontZ: 4.85,
    wallHeight: 4.95,
    cornerRadius: 3.25,
    coveRadius: 1.75,
    wallThickness: 0.22,
    coveMat: cornerCoveWhiteSlot,
  }));

  builder.addMesh("Warehouse Timber/Steel Trusses & Galvanized HVAC Ducts", "truss", true, buildIndustrialHvacCeilingSurface({
    spanWidth: 34.0,
    spanDepth: 28.0,
    ceilingHeight: 7.35,
    ductMat: galvanizedHvacSlot,
  }));

  const chamferSoftboxMesh = buildChamferedOverheadSoftboxSurface({
    width: 7.5,
    depth: 4.25,
    housingDepth: 0.52,
    bevel: 0.24,
    suspensionDrop: 3.30,
    diffuserMat: chamferSilkSlot,
  });

  // Movable Warehouse Studio Rigs outside the cove perimeter (ready to drag onto the stage with the 3D Gizmo!)
  const dollyCamParams = { standHeight: 1.48, columnLift: 0.22, legSpreadDeg: 26, tubeRadius: 0.017, casters: true, spreader: true, headTiltDeg: 5 };
  const dollyMountY = computeTripodMountHeight(dollyCamParams);
  const dollyCameraMesh = mergeLocalMeshes([
    buildTripodSurface(dollyCamParams),
    buildCinemaCameraSurface(
      { bodyLength: 0.34, lensLength: 0.22, matteBoxWidth: 0.25, topHandle: true, monitorTiltDeg: 15 },
      {},
      [0, dollyMountY + 0.02, 0]
    ),
  ]);

  const cornerSpotMesh = buildArriHmiStandSurface({
    standHeight: 1.80,
    columnLift: 0.36,
    casters: true,
    headPitchDeg: 12.0,
  });

  const gafferCartMesh = buildGaragePropsSurface({
    includeChest: true,
    includeTires: false,
    includeExtinguisher: true,
    includeCones: false,
    includeCases: true,
  });

  const warmDay5450 = BlackbodyKelvinToLinearRgb(5450);
  const warehouseSkylight = BlackbodyKelvinToLinearRgb(6200);

  const movableProps = [
    {
      id: "s3_chamfer_softbox",
      name: "Chamfered Overhead Softbox (7.5×4.25m)",
      category: "softbox",
      castShadows: false,
      translation: [0.35, 3.56, -0.45],
      yawRad: -12.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.24, 0.0],
      mesh: chamferSoftboxMesh,
      attachedLights: [
        {
          id: "s3_softbox_key",
          name: "Chamfered Softbox Key (5450K · 7.5×4.25m)",
          group: "rig",
          kind: "areaDown",
          localPos: [0.0, -0.02, 0.0],
          width: 7.4,
          depth: 4.15,
          range: 21.0,
          radiance: scaleRgb(warmDay5450, 5.15),
          twoSided: false,
        },
        {
          id: "s3_cove_corner_wash",
          name: "L-Corner Infinity Cove Bounce Wash",
          group: "rig",
          kind: "areaAimed",
          localPos: [1.2, 0.25, 1.4],
          localTarget: [-2.8, 2.2, -3.6],
          width: 6.4,
          height: 1.6,
          range: 18.0,
          radiance: scaleRgb(warmDay5450, 2.05),
          twoSided: false,
        },
      ],
    },
    {
      id: "s3_wing_kicker_hmi",
      name: "Warehouse Wing Kicker HMI Stand",
      category: "fixture",
      castShadows: true,
      translation: [-8.65, 0.0, 3.85],
      yawRad: 112.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      mesh: cornerSpotMesh,
      attachedLights: [
        {
          id: "s3_wing_kicker_ies",
          name: "Warehouse Wing Rim Kicker (5450K)",
          group: "key",
          kind: "iesAimed",
          localPos: [0.0, 2.38, 0.34],
          localTarget: [0.0, 1.05, 6.2],
          iesProfileId: IesProfileId.StudioFresnelSpot,
          outerConeDeg: 36.0,
          innerConeDeg: 18.0,
          sourceRadius: 0.15,
          range: 18.0,
          intensity: scaleRgb(warmDay5450, 72.0),
        },
      ],
    },
    {
      id: "s3_dolly_camera",
      name: "Rolling Cinema Dolly Camera",
      category: "tripod",
      castShadows: true,
      translation: [-2.85, 0.0, 7.25],
      yawRad: 158.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.15, 0.0],
      mesh: dollyCameraMesh,
      attachedLights: [],
    },
    {
      id: "s3_gaffer_cart",
      name: "Warehouse Gaffer Chest & Flight Cases",
      category: "prop",
      castShadows: true,
      translation: [11.65, 0.0, 2.85],
      yawRad: -90.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.65, 0.0],
      mesh: gafferCartMesh,
      attachedLights: [],
    },
  ];

  // Subtle overhead warehouse ambient rafters bounce so galvanized HVAC ducts gleam just like Photo 3!
  const staticRafterLights = [
    makeAimedAreaQuadLight({
      id: "s3_warehouse_rafter_fill",
      name: "Warehouse Rafters & Galvanized HVAC Fill",
      group: "emissive",
      center: [2.2, 6.95, 4.5],
      aimTarget: [1.5, 5.2, -1.5],
      width: 10.0,
      height: 4.0,
      radiance: scaleRgb(warehouseSkylight, 0.85),
    }),
  ];

  const vehicles = [
    {
      id: "s3_hero_car",
      name: "Hero Coupe · British Racing Green",
      controllable: true,
      translation: [0.35, 0.020, -0.45],
      prevTranslation: [0.35, 0.020, -0.45],
      yawRad: -146.0 * DegToRad,
      prevYawRad: -146.0 * DegToRad,
      scale: 1.0,
      bodyPaintSlot: racingGreenPaint,
      caliperSlot: goldBronzeCaliper,
      castShadows: true,
    },
  ];

  const built = builder.finalize();
  return finalizeEntityDefaults({
    id: 2,
    title: "Studio 3: Warehouse HVAC Corner Cove",
    subtitle: "Sculptural L-Corner White Infinity Cove, Dark Burnished Warehouse Floor, Galvanized HVAC Ducts & Chamfered Softbox",
    worldBounds: { min: [-15.5, -0.3, -11.5], max: [16.5, 7.7, 13.0] },
    skyAmbientTop: [0.19, 0.21, 0.23],
    skyAmbientGround: [0.065, 0.070, 0.072],
    dustMotes: false,
    exposureEv: 0.08,
    materials,
    ...built,
    movableProps,
    vehicles,
    luminaires: staticRafterLights,
    cameraPresets: [
      { name: "Warehouse L-Corner Cove & Exposed HVAC", position: [-4.55, 1.38, 8.35], target: [0.75, 1.62, -0.85], fovDeg: 43 },
      { name: "Hero 3/4 · British Racing Green Clearcoat", position: [-3.15, 1.14, 3.85], target: [0.35, 0.78, -0.45], fovDeg: 36 },
      { name: "Galvanized Spiral HVAC Ducts & Chamfered Softbox", position: [-3.85, 1.55, 6.45], target: [1.65, 4.35, -1.25], fovDeg: 44 },
      { name: "Right Sculptural Cove Return & Warehouse Floor", position: [6.85, 1.52, 7.85], target: [0.25, 1.25, -0.85], fovDeg: 42 },
    ],
  }, lampSockets);
}

export const StudioLobbyCatalog = [
  { index: 0, shortLabel: "Studio 1 · Editorial BTS", title: "Studio 1: Editorial BTS Cyclorama" },
  { index: 1, shortLabel: "Studio 2 · Twin Bounce HMI", title: "Studio 2: Symmetrical Bounce HMI" },
  { index: 2, shortLabel: "Studio 3 · Warehouse HVAC", title: "Studio 3: Warehouse HVAC Corner Cove" },
  { index: 3, shortLabel: "Classic 1 · 3-Car Cyclorama", title: "Classic 1: Cyclorama Studio" },
  { index: 4, shortLabel: "Classic 2 · Forest Stage", title: "Classic 2: Forest Soundstage" },
  { index: 5, shortLabel: "Classic 3 · Pit Garage", title: "Classic 3: Racing Pit Garage" },
];

export function buildLobbyByIndex(lobbyIndex, lampSockets) {
  switch (lobbyIndex) {
    case 0: return buildStudio1EditorialBts(lampSockets);
    case 1: return buildStudio2SymmetricalBounceHmi(lampSockets);
    case 2: return buildStudio3WarehouseCornerCove(lampSockets);
    case 3: return finalizeEntityDefaults({ ...buildLobby1Cyclorama(lampSockets), id: 3, title: "Classic 1: Cyclorama Studio" }, lampSockets);
    case 4: return finalizeEntityDefaults({ ...buildLobby2ForestStage(lampSockets), id: 4, title: "Classic 2: Forest Soundstage" }, lampSockets);
    case 5:
    default: return finalizeEntityDefaults(buildLobby3RacingGarage(lampSockets), lampSockets);
  }
}
