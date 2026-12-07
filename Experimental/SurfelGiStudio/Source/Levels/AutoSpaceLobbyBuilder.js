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
 * Computes yawRad so a StudioKit .glb prop (+X forward optical/lens axis) aims horizontally from `fromPos` toward `toTarget`.
 */
function aimStudioKitYawRad(fromPos, toTarget) {
  const dx = toTarget[0] - fromPos[0];
  const dz = toTarget[2] - fromPos[2];
  return Math.atan2(-dz, dx);
}

const STUDIO_KIT_RIGS = Object.freeze({
  FresnelSpot: { rigKey: "FresnelSpotLight", file: "FresnelSpotLight.glb" },
  CobMonolightFresnel: { rigKey: "CobMonolightFresnel", file: "CobMonolightFresnel.glb" },
  EllipsoidalSpot: { rigKey: "EllipsoidalProfileSpot", file: "EllipsoidalProfileSpot.glb" },
  LedPanel: { rigKey: "LedPanelLight", file: "LedPanelLight.glb" },
  ParabolicSoftbox: { rigKey: "ParabolicSoftbox", file: "ParabolicSoftbox.glb" },
  RectangularSoftbox: { rigKey: "RectangularSoftbox", file: "RectangularSoftbox.glb" },
  SlimSoftbox: { rigKey: "SlimSoftbox", file: "SlimSoftbox.glb" },
  StripSoftbox: { rigKey: "StripSoftbox", file: "StripSoftbox.glb" },
  RoundReflector: { rigKey: "RoundReflector", file: "RoundReflector.glb" },
  TwinHeadWorkLight: { rigKey: "TwinHeadWorkLight", file: "TwinHeadWorkLight.glb" },
  VideoVillageCart: { rigKey: "VideoVillageCart", file: "VideoVillageCart.glb" },
  LargeDrumSetFan: { rigKey: "LargeDrumSetFan", file: "LargeDrumSetFan.glb" },
  PedestalSetFan: { rigKey: "PedestalSetFan", file: "PedestalSetFan.glb" },
  FloorTurboFan: { rigKey: "FloorTurboFan", file: "FloorTurboFan.glb" },
  TwoPostVehicleLift: { rigKey: "TwoPostVehicleLift", file: "TwoPostVehicleLift.glb" },
  Workbench: { rigKey: "Workbench", file: "Workbench.glb" },
  RollingToolCabinet: { rigKey: "RollingToolCabinet", file: "RollingToolCabinet.glb" },
  TyreCarouselRack: { rigKey: "TyreCarouselRack", file: "TyreCarouselRack.glb" },
  HydraulicFloorJack: { rigKey: "HydraulicFloorJack", file: "HydraulicFloorJack.glb" },
  GasCylinderTrolley: { rigKey: "GasCylinderTrolley", file: "GasCylinderTrolley.glb" },
  RacingPylon: { rigKey: "RacingPylon", file: "RacingPylon.glb" },
  WarningCone: { rigKey: "WarningCone", file: "WarningCone.glb" },
  TripodProductionCamera: {
    rigKey: "Tripod_ProductionCinemaCamera",
    parts: [
      { file: "CameraTripod.glb", offset: [0.0, 0.0, 0.0], yawDeg: 0.0 },
      { file: "ProductionCinemaCamera.glb", offset: [0.0, 1.415, 0.0], yawDeg: 0.0 },
    ],
  },
  TripodMediumFormatCamera: {
    rigKey: "Tripod_MediumFormatStudioCamera",
    parts: [
      { file: "BallHeadTravelTripod.glb", offset: [0.0, 0.0, 0.0], yawDeg: 0.0 },
      { file: "MediumFormatStudioCamera.glb", offset: [0.0, 1.475, 0.0], yawDeg: 0.0 },
    ],
  },
  SliderCompactCinemaCamera: {
    rigKey: "Slider_CompactCinemaCamera",
    parts: [
      { file: "CameraSliderTrack.glb", offset: [0.0, 0.0, 0.0], yawDeg: 90.0 },
      { file: "CompactCinemaCamera.glb", offset: [0.0, 0.568, 0.300], yawDeg: 0.0 },
    ],
  },
  CStandCutterFlag: {
    rigKey: "CStand_SolidFlag",
    parts: [
      { file: "CStandGripArm.glb", offset: [0.0, 0.0, 0.0], yawDeg: 0.0 },
      { file: "SolidFlag.glb", offset: [0.96, 1.24, 0.0], yawDeg: 90.0 },
      { file: "SandBag.glb", offset: [-0.22, 0.02, 0.14], yawDeg: 28.0 },
    ],
  },
  GripAppleBoxPack: {
    rigKey: "Grip_AppleBox_SandBag_CableCoil",
    parts: [
      { file: "AppleBox.glb", offset: [0.0, 0.0, 0.0], yawDeg: 0.0 },
      { file: "AppleBox.glb", offset: [0.02, 0.202, 0.01], yawDeg: 14.0 },
      { file: "SandBag.glb", offset: [0.42, 0.0, -0.18], yawDeg: -22.0 },
      { file: "CableCoil.glb", offset: [-0.46, 0.0, 0.24], yawDeg: 18.0 },
    ],
  },
  TwinTrussRiggingBar: {
    rigKey: "Twin_LightingTruss_Span",
    parts: [
      { file: "LightingTruss.glb", offset: [-1.57, 0.0, -1.35], yawDeg: 0.0 },
      { file: "LightingTruss.glb", offset: [1.57, 0.0, -1.35], yawDeg: 0.0 },
      { file: "LightingTruss.glb", offset: [-1.57, 0.0, 1.35], yawDeg: 0.0 },
      { file: "LightingTruss.glb", offset: [1.57, 0.0, 1.35], yawDeg: 0.0 },
    ],
  },
  ForecourtCableSandbag: {
    rigKey: "Forecourt_CableCoil_SandBag",
    parts: [
      { file: "CableCoil.glb", offset: [-0.28, 0.0, 0.0], yawDeg: 10.0 },
      { file: "SandBag.glb", offset: [0.28, 0.0, 0.06], yawDeg: -16.0 },
    ],
  },
});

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

  // 2. StudioKit Lighting Rigs, Camera Rigs & Video Village (All Gizmo-Movable!)
  const luminaires = [];
  const overheadSilkMesh = buildLightFixtureSurface(
    { fixtureStyle: "Overhead Softbox", apertureWidth: 7.2, apertureHeight: 4.0, housingDepth: 0.30 },
    {},
    [0.0, 0.0, 0.0]
  );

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

  const movableProps = [
    {
      id: "c1_overhead_softbox",
      name: "Overhead Softbox & StudioKit Truss (7.2×4.0m)",
      category: "softbox",
      castShadows: false,
      translation: [0.0, 4.22, -0.25],
      yawRad: 0.0,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.15, 0.0],
      extraMesh: overheadSilkMesh,
      studioKitRig: STUDIO_KIT_RIGS.TwinTrussRiggingBar,
      kitOffset: [0.0, 0.34, 0.0],
      attachedLights: [
        {
          id: "l1_overhead_softbox",
          name: "Overhead Softbox Area Light (7.2×4.0m)",
          group: "studio",
          kind: "areaDown",
          localPos: [0.0, -0.22, 0.0],
          width: 7.2,
          depth: 4.0,
          range: 20.0,
          radiance: [3.25, 3.42, 3.70],
          twoSided: false,
        },
      ],
    },
    {
      id: "c1_key_fresnel",
      name: "StudioKit 2kW Fresnel Spot Light",
      category: "fixture",
      castShadows: true,
      translation: [-3.65, 0.0, 1.55],
      yawRad: aimStudioKitYawRad([-3.65, 0.0, 1.55], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.25, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.FresnelSpot,
      attachedLights: [
        {
          id: "l1_key_fresnel",
          name: "Key Fresnel IES Light (5400K)",
          group: "studio",
          kind: "iesAimed",
          localPos: [0.58, 1.54, 0.0],
          localTarget: [4.50, 0.88, 0.0],
          iesProfileId: IesProfileId.StudioFresnel,
          sourceRadius: 0.16,
          range: 22.0,
          intensity: [64.0, 59.0, 52.0],
        },
      ],
    },
    {
      id: "c1_parabolic_fill",
      name: "StudioKit Deep Parabolic Softbox",
      category: "fixture",
      castShadows: true,
      translation: [3.45, 0.0, 1.85],
      yawRad: aimStudioKitYawRad([3.45, 0.0, 1.85], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.ParabolicSoftbox,
      attachedLights: [
        {
          id: "l1_umbrella_fill",
          name: "Parabolic Softbox Area Light (5800K)",
          group: "studio",
          kind: "areaAimed",
          localPos: [0.90, 1.54, 0.0],
          localTarget: [4.40, 0.88, 0.0],
          width: 1.35,
          height: 1.35,
          range: 18.0,
          radiance: [4.8, 5.15, 5.75],
        },
      ],
    },
    {
      id: "c1_rim_led",
      name: "StudioKit Barn-Door Bi-Color LED Panel",
      category: "fixture",
      castShadows: true,
      translation: [-4.35, 0.0, -2.65],
      yawRad: aimStudioKitYawRad([-4.35, 0.0, -2.65], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.LedPanel,
      attachedLights: [
        {
          id: "l1_rim_led",
          name: "Rim LED Area Light (6300K)",
          group: "emissive",
          kind: "areaAimed",
          localPos: [0.54, 1.54, 0.0],
          localTarget: [5.10, 0.88, 0.0],
          width: 1.05,
          height: 0.68,
          range: 18.0,
          radiance: [8.2, 9.4, 11.4],
        },
      ],
    },
    {
      id: "c1_accent_strip",
      name: "StudioKit Strip Softbox Rim Strobe",
      category: "fixture",
      castShadows: true,
      translation: [4.55, 0.0, -2.40],
      yawRad: aimStudioKitYawRad([4.55, 0.0, -2.40], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.StripSoftbox,
      attachedLights: [
        {
          id: "l1_accent_strobe",
          name: "Accent Strip Strobe IES Light (5600K)",
          group: "studio",
          kind: "iesAimed",
          localPos: [0.74, 1.52, 0.0],
          localTarget: [5.10, 0.88, 0.0],
          iesProfileId: IesProfileId.FocusedSunStrobe,
          sourceRadius: 0.18,
          range: 22.0,
          intensity: [48.0, 50.0, 56.0],
        },
      ],
    },
    {
      id: "c1_cinema_cam_a",
      name: "StudioKit Production Cinema Camera & Tripod",
      category: "tripod",
      castShadows: true,
      translation: [-3.25, 0.0, 5.75],
      yawRad: aimStudioKitYawRad([-3.25, 0.0, 5.75], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.15, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.TripodProductionCamera,
      attachedLights: [],
    },
    {
      id: "c1_medium_format_b",
      name: "StudioKit Medium-Format Camera & Tripod",
      category: "tripod",
      castShadows: true,
      translation: [2.55, 0.0, 5.65],
      yawRad: aimStudioKitYawRad([2.55, 0.0, 5.65], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.15, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.TripodMediumFormatCamera,
      attachedLights: [],
    },
    {
      id: "c1_video_village",
      name: "StudioKit Video Village Monitor Cart",
      category: "workstation",
      castShadows: true,
      translation: [5.90, 0.0, 6.45],
      yawRad: aimStudioKitYawRad([5.90, 0.0, 6.45], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.95, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.VideoVillageCart,
      attachedLights: [
        {
          id: "l1_tether_lcd",
          name: "Video Village 24-Inch Monitor Glow",
          group: "emissive",
          kind: "areaAimed",
          localPos: [-0.42, 1.42, 0.0],
          localTarget: [-1.60, 1.32, 0.0],
          width: 0.52,
          height: 0.32,
          range: 4.5,
          radiance: [2.2, 3.8, 6.4],
        },
      ],
    },
    {
      id: "c1_grip_pack",
      name: "StudioKit Apple-Boxes, Sandbag & Cable Coil",
      category: "prop",
      castShadows: true,
      translation: [-5.65, 0.0, 5.85],
      yawRad: 24.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.25, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.GripAppleBoxPack,
      attachedLights: [],
    },
  ];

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
    movableProps,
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

  // 2. Emissive Forest LED Volume Panels + Gizmo-Movable StudioKit Set Fans, Rigs & Video Village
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

  const forestSoftboxMesh = buildLightFixtureSurface(
    { fixtureStyle: "Overhead Softbox", apertureWidth: 6.4, apertureHeight: 3.8, housingDepth: 0.30 },
    {},
    [0.0, 0.0, 0.0]
  );

  const movableProps = [
    {
      id: "c2_overhead_softbox",
      name: "Overhead Softbox & StudioKit Truss (6.4×3.8m)",
      category: "softbox",
      castShadows: false,
      translation: [0.0, 4.42, -0.45],
      yawRad: 0.0,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.15, 0.0],
      extraMesh: forestSoftboxMesh,
      studioKitRig: STUDIO_KIT_RIGS.TwinTrussRiggingBar,
      kitOffset: [0.0, 0.34, 0.0],
      attachedLights: [
        {
          id: "l2_overhead_softbox",
          name: "Overhead Softbox Area Light (6.4×3.8m)",
          group: "studio",
          kind: "areaDown",
          localPos: [0.0, -0.22, 0.0],
          width: 6.4,
          depth: 3.8,
          range: 20.0,
          radiance: [3.10, 3.35, 3.55],
        },
      ],
    },
    {
      id: "c2_drum_wind_fan",
      name: "StudioKit Large Drum Set Wind Machine",
      category: "prop",
      castShadows: true,
      translation: [-5.25, 0.0, 1.65],
      yawRad: aimStudioKitYawRad([-5.25, 0.0, 1.65], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.72, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.LargeDrumSetFan,
      attachedLights: [],
    },
    {
      id: "c2_pedestal_fan",
      name: "StudioKit Pedestal Set Wind Fan",
      category: "prop",
      castShadows: true,
      translation: [-3.95, 0.0, 3.15],
      yawRad: aimStudioKitYawRad([-3.95, 0.0, 3.15], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.05, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.PedestalSetFan,
      attachedLights: [],
    },
    {
      id: "c2_sun_fresnel",
      name: "StudioKit Warm Sun COB Fresnel",
      category: "fixture",
      castShadows: true,
      translation: [-4.75, 0.0, 1.45],
      yawRad: aimStudioKitYawRad([-4.75, 0.0, 1.45], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.CobMonolightFresnel,
      attachedLights: [
        {
          id: "l2_sun_fresnel",
          name: "Key Sun Fresnel IES Light (3450K)",
          group: "studio",
          kind: "iesAimed",
          localPos: [0.58, 1.56, 0.0],
          localTarget: [5.10, 1.10, 0.0],
          iesProfileId: IesProfileId.StudioFresnel,
          sourceRadius: 0.18,
          range: 24.0,
          intensity: [76.0, 56.0, 34.0],
        },
      ],
    },
    {
      id: "c2_parabolic_fill",
      name: "StudioKit Parabolic Fill Softbox",
      category: "fixture",
      castShadows: true,
      translation: [4.85, 0.0, 2.15],
      yawRad: aimStudioKitYawRad([4.85, 0.0, 2.15], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.ParabolicSoftbox,
      attachedLights: [
        {
          id: "l2_umbrella_fill",
          name: "Parabolic Bounce Area Light",
          group: "studio",
          kind: "areaAimed",
          localPos: [0.90, 1.54, 0.0],
          localTarget: [5.40, 1.10, 0.0],
          width: 1.45,
          height: 1.45,
          range: 20.0,
          radiance: [4.2, 4.65, 4.95],
        },
      ],
    },
    {
      id: "c2_canopy_rim_led",
      name: "StudioKit Canopy Edge Rim LED",
      category: "fixture",
      castShadows: true,
      translation: [-4.95, 0.0, -2.55],
      yawRad: aimStudioKitYawRad([-4.95, 0.0, -2.55], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.LedPanel,
      attachedLights: [
        {
          id: "l2_rim_led",
          name: "Canopy Edge Rim LED Light",
          group: "emissive",
          kind: "areaAimed",
          localPos: [0.54, 1.54, 0.0],
          localTarget: [5.40, 1.10, 0.0],
          width: 1.05,
          height: 0.62,
          range: 18.0,
          radiance: [6.8, 7.8, 9.2],
        },
      ],
    },
    {
      id: "c2_warm_backlight",
      name: "StudioKit Warm Sun-Rim Ellipsoidal Spot",
      category: "fixture",
      castShadows: true,
      translation: [5.05, 0.0, -2.25],
      yawRad: aimStudioKitYawRad([5.05, 0.0, -2.25], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.45, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.EllipsoidalSpot,
      attachedLights: [
        {
          id: "l2_accent_strobe",
          name: "Warm Sun-Rim Backlight IES (3250K)",
          group: "studio",
          kind: "iesAimed",
          localPos: [0.50, 1.62, 0.0],
          localTarget: [5.40, 1.10, 0.0],
          iesProfileId: IesProfileId.FocusedSunStrobe,
          sourceRadius: 0.18,
          range: 22.0,
          intensity: [62.0, 44.0, 26.5],
        },
      ],
    },
    {
      id: "c2_video_village",
      name: "StudioKit Video Village Monitor Cart",
      category: "workstation",
      castShadows: true,
      translation: [6.40, 0.0, 6.85],
      yawRad: aimStudioKitYawRad([6.40, 0.0, 6.85], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.95, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.VideoVillageCart,
      attachedLights: [],
    },
    {
      id: "c2_cinema_camera",
      name: "StudioKit Production Cinema Camera & Tripod",
      category: "tripod",
      castShadows: true,
      translation: [-2.85, 0.0, 6.35],
      yawRad: aimStudioKitYawRad([-2.85, 0.0, 6.35], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.15, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.TripodProductionCamera,
      attachedLights: [],
    },
  ];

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
    movableProps,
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
    "Polished Concrete Pit Floor",
    "architecture",
    false,
    buildTiledFloorSurface({ floorWidth: 44.0, floorDepth: 24.8, tilePitch: 2.2, checkerTiles: true }, {}, [0.0, 0.0, 6.2])
  );

  // 2. Gizmo-Movable StudioKit Pit Garage Equipment (Rotary Two-Post Lift, Workbench, Rolling Tool Cabinets, Tyre Carousel, Floor Jack, Gas Trolley, Fans & Cones)
  const garageMovableProps = [
    {
      id: "c3_two_post_lift",
      name: "StudioKit Rotary Two-Post Vehicle Lift",
      category: "prop",
      castShadows: true,
      translation: [-5.55, 0.0, -1.55],
      yawRad: 0.0,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.65, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.TwoPostVehicleLift,
      attachedLights: [],
    },
    {
      id: "c3_workbench",
      name: "StudioKit Mechanic Workbench & Vice",
      category: "workstation",
      castShadows: true,
      translation: [9.55, 0.0, -0.35],
      yawRad: -90.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.55, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.Workbench,
      attachedLights: [],
    },
    {
      id: "c3_tool_cabinet_a",
      name: "StudioKit Rolling Tool Cabinet · Main Bay",
      category: "prop",
      castShadows: true,
      translation: [7.10, 0.0, -2.40],
      yawRad: -85.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.55, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.RollingToolCabinet,
      attachedLights: [],
    },
    {
      id: "c3_tool_cabinet_b",
      name: "StudioKit Rolling Tool Cabinet · Pit Apron",
      category: "prop",
      castShadows: true,
      translation: [5.35, 0.0, 2.20],
      yawRad: -32.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.55, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.RollingToolCabinet,
      attachedLights: [],
    },
    {
      id: "c3_tyre_carousel",
      name: "StudioKit Racing Slick Tyre Carousel Rack",
      category: "prop",
      castShadows: true,
      translation: [4.05, 0.0, -4.55],
      yawRad: 0.0,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.15, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.TyreCarouselRack,
      attachedLights: [],
    },
    {
      id: "c3_floor_jack",
      name: "StudioKit Low-Profile Hydraulic Floor Jack",
      category: "prop",
      castShadows: true,
      translation: [2.35, 0.0, 1.55],
      yawRad: 148.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.25, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.HydraulicFloorJack,
      attachedLights: [],
    },
    {
      id: "c3_gas_trolley",
      name: "StudioKit Twin-Bottle Welding Gas Trolley",
      category: "prop",
      castShadows: true,
      translation: [-9.45, 0.0, 3.65],
      yawRad: 72.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.72, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.GasCylinderTrolley,
      attachedLights: [],
    },
    {
      id: "c3_telemetry_cart",
      name: "StudioKit Pit Telemetry Monitor Cart",
      category: "workstation",
      castShadows: true,
      translation: [-1.55, 0.0, -4.55],
      yawRad: aimStudioKitYawRad([-1.55, 0.0, -4.55], [-2.55, 0.0, -9.5]),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.95, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.VideoVillageCart,
      attachedLights: [],
    },
    {
      id: "c3_floor_blower",
      name: "StudioKit Pit Brake-Cooling Turbo Fan",
      category: "prop",
      castShadows: true,
      translation: [-2.15, 0.0, 2.05],
      yawRad: aimStudioKitYawRad([-2.15, 0.0, 2.05], heroAim),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.40, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.FloorTurboFan,
      attachedLights: [],
    },
    {
      id: "c3_pylon_left",
      name: "StudioKit Pit Lane Racing Pylon · Left",
      category: "prop",
      castShadows: true,
      translation: [-7.25, 0.0, -5.85],
      yawRad: 0.0,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.RacingPylon,
      attachedLights: [],
    },
    {
      id: "c3_pylon_right",
      name: "StudioKit Pit Lane Warning Cone · Right",
      category: "prop",
      castShadows: true,
      translation: [-1.15, 0.0, -5.85],
      yawRad: 18.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.WarningCone,
      attachedLights: [],
    },
  ];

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
      name: "Track Coupe · Elevated on Rotary Two-Post Lift (Y=1.06m)",
      isVehicle: true,
      translation: [-5.55, 1.06, -1.55],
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
    subtitle: "9 Emissive Linear LED Bars, Open Pit Archway to 150m FIA Circuit, StudioKit Two-Post Lift, Tyre Carousel & 4 Cars",
    worldBounds: { min: [-22.0, -0.4, -18.0], max: [22.0, 7.6, 19.5] },
    skyAmbientTop: [0.18, 0.24, 0.36],
    skyAmbientGround: [0.045, 0.050, 0.055],
    dustMotes: true,
    exposureEv: 0.15,
    materials,
    ...built,
    movableProps: garageMovableProps,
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
    ...p,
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
    mesh: p.mesh || null,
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
  lobby.staticLuminaires = (lobby.luminaires || []).filter((l) => l.group !== "vehicle");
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

  // Movable StudioKit CAD Props & Overhead Silk Lightbox (every single one pickable & 3D-gizmo-manipulable!)
  const overheadSilkMesh = buildArchitecturalSilkLightboxSurface({
    width: 9.8,
    depth: 4.6,
    frameHeight: 0.11,
    rimThickness: 0.068,
    suspensionDrop: 2.95,
    diffuserMat: silkDiffuserSlot,
  });

  const silkNeutral = BlackbodyKelvinToLinearRgb(5650);
  const coolRim     = BlackbodyKelvinToLinearRgb(6100);
  const keyWarm     = BlackbodyKelvinToLinearRgb(5350);
  const heroTargetS1 = [0.05, 0.82, -0.32];

  const movableProps = [
    {
      id: "s1_overhead_silk",
      name: "Overhead Silk Lightbox & StudioKit Truss (9.8×4.6m)",
      category: "softbox",
      castShadows: false, // emissive silk casts area illumination without self-occluding its own quad!
      translation: [0.0, 3.82, -0.25],
      yawRad: 0.0,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.06, 0.0],
      extraMesh: overheadSilkMesh,
      studioKitRig: STUDIO_KIT_RIGS.TwinTrussRiggingBar,
      kitOffset: [0.0, 0.14, 0.0],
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
      name: "StudioKit Production Cinema Camera & Fluid Tripod",
      category: "tripod",
      castShadows: true,
      translation: [-2.05, 0.0, 4.18],
      yawRad: aimStudioKitYawRad([-2.05, 0.0, 4.18], heroTargetS1),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.15, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.TripodProductionCamera,
      attachedLights: [],
    },
    {
      id: "s1_tether_desk",
      name: "StudioKit Video Village Monitor Cart",
      category: "workstation",
      castShadows: true,
      translation: [2.15, 0.0, 4.05],
      yawRad: aimStudioKitYawRad([2.15, 0.0, 4.05], heroTargetS1),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.95, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.VideoVillageCart,
      attachedLights: [
        {
          id: "s1_laptop_glow",
          name: "Video Village 24-Inch Monitor Glow",
          group: "practical",
          kind: "areaAimed",
          localPos: [-0.42, 1.42, 0.0],
          localTarget: [-1.55, 1.32, 0.0],
          width: 0.52,
          height: 0.32,
          range: 4.2,
          radiance: [1.8, 3.2, 5.8],
          twoSided: false,
        },
      ],
    },
    {
      id: "s1_left_led_stand",
      name: "StudioKit Barn-Door Bi-Color LED Panel",
      category: "fixture",
      castShadows: true,
      translation: [-5.15, 0.015, -1.15],
      yawRad: aimStudioKitYawRad([-5.15, 0.015, -1.15], heroTargetS1),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.LedPanel,
      attachedLights: [
        {
          id: "s1_left_led_light",
          name: "Left LED Rear-Quarter Rim (6100K)",
          group: "key",
          kind: "areaAimed",
          localPos: [0.54, 1.54, 0.0],
          localTarget: [5.25, 0.85, 0.0],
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
      name: "StudioKit 2kW Stepped-Lens Fresnel Spot",
      category: "fixture",
      castShadows: true,
      translation: [4.25, 0.015, -1.45],
      yawRad: aimStudioKitYawRad([4.25, 0.015, -1.45], heroTargetS1),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.25, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.FresnelSpot,
      attachedLights: [
        {
          id: "s1_right_fresnel_ies",
          name: "Right Fresnel Nose Accent (5350K)",
          group: "key",
          kind: "iesAimed",
          localPos: [0.58, 1.54, 0.0],
          localTarget: [4.40, 0.85, 0.0],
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
      name: "StudioKit Deep Parabolic Softbox",
      category: "fixture",
      castShadows: true,
      translation: [3.65, 0.0, 2.05],
      yawRad: aimStudioKitYawRad([3.65, 0.0, 2.05], heroTargetS1),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.ParabolicSoftbox,
      attachedLights: [
        {
          id: "s1_right_strobe_fill",
          name: "Right Parabolic Softbox Fill",
          group: "rig",
          kind: "areaAimed",
          localPos: [0.90, 1.54, 0.0],
          localTarget: [4.30, 0.85, 0.0],
          width: 0.96,
          height: 0.96,
          range: 14.0,
          radiance: scaleRgb(silkNeutral, 4.8),
          twoSided: false,
        },
      ],
    },
    {
      id: "s1_cstand_flag",
      name: "StudioKit 40-Inch C-Stand & Cutter Flag",
      category: "prop",
      castShadows: true,
      translation: [-3.95, 0.0, 1.95],
      yawRad: aimStudioKitYawRad([-3.95, 0.0, 1.95], heroTargetS1),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.25, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.CStandCutterFlag,
      attachedLights: [],
    },
    {
      id: "s1_flight_cases",
      name: "StudioKit Apple-Boxes, Sandbag & Cable Coil",
      category: "prop",
      castShadows: true,
      translation: [-3.65, 0.0, 3.85],
      yawRad: 18.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.25, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.GripAppleBoxPack,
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

  const daylight5600 = BlackbodyKelvinToLinearRgb(5600);
  const bounce5400   = BlackbodyKelvinToLinearRgb(5450);
  const heroTargetS2 = [0.0, 0.78, -0.42];

  const movableProps = [
    {
      id: "s2_space_silk",
      name: "Full-Span Space Silk & StudioKit Truss (11.2×5.4m)",
      category: "softbox",
      castShadows: false,
      translation: [0.0, 4.02, -0.35],
      yawRad: 0.0,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.12, 0.0],
      extraMesh: spaceSilkMesh,
      studioKitRig: STUDIO_KIT_RIGS.TwinTrussRiggingBar,
      kitOffset: [0.0, 0.28, 0.0],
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
      name: "StudioKit Left Rectangular Softbox Bank",
      category: "fixture",
      castShadows: true,
      translation: [-4.25, 0.015, 1.05],
      yawRad: aimStudioKitYawRad([-4.25, 0.015, 1.05], heroTargetS2),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.25, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.RectangularSoftbox,
      attachedLights: [
        {
          id: "s2_left_bounce_quad",
          name: "Left Rectangular Softbox Fill",
          group: "key",
          kind: "areaAimed",
          localPos: [0.68, 1.48, 0.0],
          localTarget: [4.40, 0.78, 0.0],
          width: 2.05,
          height: 1.35,
          range: 16.0,
          radiance: scaleRgb(bounce5400, 4.65),
          twoSided: false,
        },
      ],
    },
    {
      id: "s2_right_bounce_rig",
      name: "StudioKit Right Rectangular Softbox Bank",
      category: "fixture",
      castShadows: true,
      translation: [4.25, 0.015, 1.05],
      yawRad: aimStudioKitYawRad([4.25, 0.015, 1.05], heroTargetS2),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.25, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.RectangularSoftbox,
      attachedLights: [
        {
          id: "s2_right_bounce_quad",
          name: "Right Rectangular Softbox Fill",
          group: "key",
          kind: "areaAimed",
          localPos: [0.68, 1.48, 0.0],
          localTarget: [4.40, 0.78, 0.0],
          width: 2.05,
          height: 1.35,
          range: 16.0,
          radiance: scaleRgb(bounce5400, 4.65),
          twoSided: false,
        },
      ],
    },
    {
      id: "s2_left_reflector",
      name: "StudioKit Left 1.1m Silver Round Reflector",
      category: "fixture",
      castShadows: true,
      translation: [-3.35, 0.015, 2.25],
      yawRad: aimStudioKitYawRad([-3.35, 0.015, 2.25], heroTargetS2),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.RoundReflector,
      attachedLights: [],
    },
    {
      id: "s2_right_reflector",
      name: "StudioKit Right 1.1m Silver Round Reflector",
      category: "fixture",
      castShadows: true,
      translation: [3.35, 0.015, 2.25],
      yawRad: aimStudioKitYawRad([3.35, 0.015, 2.25], heroTargetS2),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.RoundReflector,
      attachedLights: [],
    },
    {
      id: "s2_left_arri_hmi",
      name: "StudioKit Left Blue COB HMI Fresnel Stand",
      category: "fixture",
      castShadows: true,
      translation: [-5.15, 0.015, -1.05],
      yawRad: aimStudioKitYawRad([-5.15, 0.015, -1.05], heroTargetS2),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.CobMonolightFresnel,
      attachedLights: [
        {
          id: "s2_left_hmi_ies",
          name: "Left COB 1.8kW HMI Rim & Cove Kick",
          group: "key",
          kind: "iesAimed",
          localPos: [0.58, 1.56, 0.0],
          localTarget: [5.20, 0.90, 0.0],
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
      name: "StudioKit Right Blue COB HMI Fresnel Stand",
      category: "fixture",
      castShadows: true,
      translation: [5.15, 0.015, -1.05],
      yawRad: aimStudioKitYawRad([5.15, 0.015, -1.05], heroTargetS2),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.CobMonolightFresnel,
      attachedLights: [
        {
          id: "s2_right_hmi_ies",
          name: "Right COB 1.8kW HMI Nose & Cove Kick",
          group: "key",
          kind: "iesAimed",
          localPos: [0.58, 1.56, 0.0],
          localTarget: [5.20, 0.90, 0.0],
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
      id: "s2_forecourt_cable",
      name: "StudioKit Forecourt Cable Coil & Sandbag",
      category: "prop",
      castShadows: true,
      translation: [0.0, 0.0, 5.18],
      yawRad: 8.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.10, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.ForecourtCableSandbag,
      attachedLights: [],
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
  STUDIO 3: WAREHOUSE HVAC CORNER COVE
  - Freestanding sculptural L-corner curved white infinity cove (0.22m wall thickness) with Studio 1 Editorial stage-pad finish & trim
  - Studio 1 Dark Burnished Concrete floor (0x373a3e, foreground expansion joints)
  - Exposed industrial timber/steel roof trusses + galvanized rectangular & twin spiral round HVAC ductwork
  - Studio 1 Razor-thin 9.8m x 4.6m suspended overhead silk lightbox + Studio 1 StudioKit photography prop set (no fan, table, or garage gear)
  - British Racing Heritage Green hero coupe (-146 deg 3/4 front-left pose)
====================================================================================================================================*/
export function buildStudio3WarehouseCornerCove(lampSockets) {
  const materials = new StudioMaterialRegister();

  // Exact Studio 1 floor & stage-pad material calibration
  const darkBurnishedConcreteSlot = materials.registerCustomMaterial({
    name: "EditorialDarkConcrete",
    albedo: SrgbHexToLinearRgb(0x373a3e),
    roughness: 0.34,
    metalness: 0.02,
    coatWeight: 0.24,
    coatRoughness: 0.28,
  });
  const stagePadWhiteSlot = materials.registerCustomMaterial({
    name: "EditorialStagePadWhite",
    albedo: SrgbHexToLinearRgb(0xebedf0),
    roughness: 0.58,
    metalness: 0.0,
    coatWeight: 0.08,
    coatRoughness: 0.35,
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
  const silkDiffuserSlot = materials.registerCustomMaterial({
    name: "EditorialSilkDiffuser",
    albedo: [0.96, 0.97, 0.99],
    roughness: 0.90,
    metalness: 0.0,
    emission: scaleRgb(BlackbodyKelvinToLinearRgb(5650), 4.8),
  });
  const racingGreenPaint = materials.registerVehiclePaint("British Racing Heritage Green", SrgbHexToLinearRgb(0x152e20), 0.46, 0.11, 1.0);
  const goldBronzeCaliper = materials.registerCaliperPaint("Champagne Gold Caliper", SrgbHexToLinearRgb(0xc6a355));

  const builder = createTaggedSceneBuilder();

  // Studio 1 Dark Burnished Concrete Floor (clean stage area, foreground expansion joints starting at Z = 4.80m)
  builder.addMesh("Dark Burnished Concrete Studio Floor", "room", false, buildBurnishedConcreteFloorSurface({
    floorWidth: 52.0,
    floorDepth: 44.0,
    floorMat: darkBurnishedConcreteSlot,
    expansionJoints: true,
    jointPitch: 5.2,
    jointStartZ: 4.80,
  }));

  // Warehouse Freestanding L-Corner White Infinity Cove with Studio 1 White Stage Pad & Dark Metal Perimeter Trim
  builder.addMesh("Freestanding L-Corner White Infinity Cove", "room", true, buildCornerCycloramaSurface({
    leftX: -7.2,
    rightX: 8.6,
    backZ: -5.6,
    frontZ: 4.65,
    wallHeight: 4.95,
    cornerRadius: 3.25,
    coveRadius: 1.75,
    wallThickness: 0.22,
    coveMat: cornerCoveWhiteSlot,
    padMat: stagePadWhiteSlot,
    edgeTrim: true,
  }));

  builder.addMesh("Warehouse Timber/Steel Trusses & Galvanized HVAC Ducts", "truss", true, buildIndustrialHvacCeilingSurface({
    spanWidth: 34.0,
    spanDepth: 28.0,
    ceilingHeight: 7.35,
    ductMat: galvanizedHvacSlot,
  }));

  // Studio 1 Razor-Thin 9.8m x 4.6m Suspended Overhead Silk Lightbox (replaces chamfered softbox)
  const overheadSilkMesh = buildArchitecturalSilkLightboxSurface({
    width: 9.8,
    depth: 4.6,
    frameHeight: 0.11,
    rimThickness: 0.068,
    suspensionDrop: 3.40,
    diffuserMat: silkDiffuserSlot,
  });

  const silkNeutral       = BlackbodyKelvinToLinearRgb(5650);
  const coolRim           = BlackbodyKelvinToLinearRgb(6100);
  const keyWarm           = BlackbodyKelvinToLinearRgb(5350);
  const warehouseSkylight = BlackbodyKelvinToLinearRgb(6200);
  const heroTargetS3      = [0.35, 0.82, -0.45];

  // Studio 1 StudioKit Prop Set + Overhead Silk Lightbox (zero fan, zero workbench/table, zero garage equipment)
  const movableProps = [
    {
      id: "s3_overhead_silk",
      name: "Overhead Silk Lightbox & StudioKit Truss (9.8×4.6m)",
      category: "softbox",
      castShadows: false,
      translation: [0.35, 3.82, -0.45],
      yawRad: 0.0,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.06, 0.0],
      extraMesh: overheadSilkMesh,
      studioKitRig: STUDIO_KIT_RIGS.TwinTrussRiggingBar,
      kitOffset: [0.0, 0.14, 0.0],
      attachedLights: [
        {
          id: "s3_silk_down",
          name: "Overhead Silk Key (5650K · 9.8×4.6m)",
          group: "rig",
          kind: "areaDown",
          localPos: [0.0, -0.02, 0.0],
          width: 9.7,
          depth: 4.5,
          range: 21.0,
          radiance: scaleRgb(silkNeutral, 4.45),
          twoSided: false,
        },
        {
          id: "s3_cove_corner_wash",
          name: "L-Corner Infinity Cove Bounce Wash (5650K)",
          group: "rig",
          kind: "areaAimed",
          localPos: [0.8, 0.25, 1.6],
          localTarget: [-2.6, 2.3, -3.8],
          width: 7.5,
          height: 1.5,
          range: 18.0,
          radiance: scaleRgb(silkNeutral, 1.85),
          twoSided: false,
        },
      ],
    },
    {
      id: "s3_fg_camera",
      name: "StudioKit Production Cinema Camera & Fluid Tripod",
      category: "tripod",
      castShadows: true,
      translation: [-2.05, 0.0, 5.15],
      yawRad: aimStudioKitYawRad([-2.05, 0.0, 5.15], heroTargetS3),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.15, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.TripodProductionCamera,
      attachedLights: [],
    },
    {
      id: "s3_video_village",
      name: "StudioKit Video Village Monitor Cart",
      category: "workstation",
      castShadows: true,
      translation: [2.45, 0.0, 5.05],
      yawRad: aimStudioKitYawRad([2.45, 0.0, 5.05], heroTargetS3),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.95, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.VideoVillageCart,
      attachedLights: [
        {
          id: "s3_monitor_glow",
          name: "Video Village 24-Inch Monitor Glow",
          group: "practical",
          kind: "areaAimed",
          localPos: [-0.42, 1.42, 0.0],
          localTarget: [-1.55, 1.32, 0.0],
          width: 0.52,
          height: 0.32,
          range: 4.2,
          radiance: [1.8, 3.2, 5.8],
          twoSided: false,
        },
      ],
    },
    {
      id: "s3_left_led_stand",
      name: "StudioKit Barn-Door Bi-Color LED Panel",
      category: "fixture",
      castShadows: true,
      translation: [-4.85, 0.019, -1.15],
      yawRad: aimStudioKitYawRad([-4.85, 0.019, -1.15], heroTargetS3),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.LedPanel,
      attachedLights: [
        {
          id: "s3_left_led_light",
          name: "Left LED Rear-Quarter Rim (6100K)",
          group: "key",
          kind: "areaAimed",
          localPos: [0.54, 1.54, 0.0],
          localTarget: [5.25, 0.85, 0.0],
          width: 0.68,
          height: 0.62,
          range: 16.0,
          radiance: scaleRgb(coolRim, 11.5),
          twoSided: false,
        },
      ],
    },
    {
      id: "s3_right_fresnel",
      name: "StudioKit 2kW Stepped-Lens Fresnel Spot",
      category: "fixture",
      castShadows: true,
      translation: [4.65, 0.019, -1.45],
      yawRad: aimStudioKitYawRad([4.65, 0.019, -1.45], heroTargetS3),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.25, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.FresnelSpot,
      attachedLights: [
        {
          id: "s3_right_fresnel_ies",
          name: "Right Fresnel Nose Accent (5350K)",
          group: "key",
          kind: "iesAimed",
          localPos: [0.58, 1.54, 0.0],
          localTarget: [4.40, 0.85, 0.0],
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
      id: "s3_right_strobe",
      name: "StudioKit Deep Parabolic Softbox",
      category: "fixture",
      castShadows: true,
      translation: [4.05, 0.019, 2.05],
      yawRad: aimStudioKitYawRad([4.05, 0.019, 2.05], heroTargetS3),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.35, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.ParabolicSoftbox,
      attachedLights: [
        {
          id: "s3_right_strobe_fill",
          name: "Right Parabolic Softbox Fill",
          group: "rig",
          kind: "areaAimed",
          localPos: [0.90, 1.54, 0.0],
          localTarget: [4.30, 0.85, 0.0],
          width: 0.96,
          height: 0.96,
          range: 14.0,
          radiance: scaleRgb(silkNeutral, 4.8),
          twoSided: false,
        },
      ],
    },
    {
      id: "s3_cstand_flag",
      name: "StudioKit 40-Inch C-Stand & Cutter Flag",
      category: "prop",
      castShadows: true,
      translation: [-3.85, 0.019, 1.95],
      yawRad: aimStudioKitYawRad([-3.85, 0.019, 1.95], heroTargetS3),
      scale: 1.0,
      gizmoPivotLocal: [0.0, 1.25, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.CStandCutterFlag,
      attachedLights: [],
    },
    {
      id: "s3_flight_cases",
      name: "StudioKit Apple-Boxes, Sandbag & Cable Coil",
      category: "prop",
      castShadows: true,
      translation: [-3.65, 0.0, 4.95],
      yawRad: 18.0 * DegToRad,
      scale: 1.0,
      gizmoPivotLocal: [0.0, 0.25, 0.0],
      studioKitRig: STUDIO_KIT_RIGS.GripAppleBoxPack,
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
    subtitle: "Sculptural L-Corner White Cove, Studio 1 Burnished Concrete Floor, Galvanized HVAC Ducts & 9.8×4.6m Silk Lightbox",
    worldBounds: { min: [-15.5, -0.3, -11.5], max: [16.5, 7.7, 13.0] },
    skyAmbientTop: [0.19, 0.21, 0.23],
    skyAmbientGround: [0.065, 0.070, 0.072],
    dustMotes: false,
    exposureEv: 0.06,
    materials,
    ...built,
    movableProps,
    vehicles,
    luminaires: staticRafterLights,
    cameraPresets: [
      { name: "Warehouse L-Corner Cove & Exposed HVAC", position: [-4.55, 1.38, 8.35], target: [0.75, 1.62, -0.85], fovDeg: 43 },
      { name: "Hero 3/4 · British Racing Green Clearcoat", position: [-3.15, 1.14, 3.85], target: [0.35, 0.78, -0.45], fovDeg: 36 },
      { name: "Galvanized Spiral HVAC Ducts & Overhead Silk", position: [-3.85, 1.55, 6.45], target: [1.65, 4.35, -1.25], fovDeg: 44 },
      { name: "Right Sculptural Cove Return & Studio Floor", position: [6.85, 1.52, 7.85], target: [0.25, 1.25, -0.85], fovDeg: 42 },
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
