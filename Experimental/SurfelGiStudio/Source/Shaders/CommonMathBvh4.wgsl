/*====================================================================================================================================
                                                        COMMONMATHBVH4.WGSL
====================================================================================================================================*/
// Strict WGSL 1.0 shared library (zero ptr<storage> arguments for universal WebGPU compatibility):
//   - FrameUniforms (@group(0) @binding(0))
//   - Two-Level 64-byte 4-Wide Quantized BVH4 (TLAS4 + BLAS4) (@binding(1) sSceneBvh, @binding(2) sSceneTriangles)
//   - Unified Materials + AreaQuad + LinearTube + 128x32 Type-C IES Luminaires (@binding(3) sMaterialsAndLights)

const PI      : f32 = 3.141592653589793;
const INV_PI  : f32 = 0.3183098861837907;
const TAU     : f32 = 6.283185307179586;
const EMPTY_LINK : u32 = 0xffffffffu;

const VEHICLE_PAINT_SENTINEL   : u32 = 62u;
const VEHICLE_CALIPER_SENTINEL : u32 = 63u;

const MAT_FLAG_THIN_GLASS  : u32 = 1u;
const MAT_FLAG_EMISSIVE    : u32 = 2u;
const MAT_FLAG_SKYDOME     : u32 = 4u;
const MAT_FLAG_OCEAN_WATER : u32 = 8u;
const MAT_FLAG_FOREST_LED  : u32 = 16u;

const MARITIME_OCEAN_Y : f32   = -13.5;
const MARITIME_SUN_DIR : vec3f = vec3f(-0.624695, 0.341882, -0.702081);

// Camera-centred toroidal surfel clipmap (must match Source/SurfelGI/ToroidalSurfelClipmap.js)
const CLIPMAP_LEVELS          : i32 = 6;
const CLIPMAP_RES             : i32 = 32;
const CLIPMAP_MASK            : i32 = 31;
const CLIPMAP_CELLS_PER_LEVEL : u32 = 32768u;
const CLIPMAP_TOTAL_CELLS     : u32 = 196608u;

struct FrameUniforms {
  ViewProj          : mat4x4f,
  PrevViewProj      : mat4x4f,
  InvViewProj       : mat4x4f,
  CameraPosAndTime  : vec4f,   // xyz = CameraPos, w = TimeSec
  ViewportAndFrame  : vec4u,   // x = Width, y = Height, z = FrameIndex, w = RenderMode
  BvhAndLightMeta   : vec4u,   // x = TlasRootNode, y = InstanceTableVec4Offset, z = LuminaireCount, w = LuminaireBaseVec4
  TreeAndIesMeta    : vec4u,   // x = LightTreeBaseVec4, y = LightTreeNodeCount, z = IesBaseVec4, w = SurfelCount
  Cascade0Min       : vec4f,   // xyz = reserved, w = f32(GridHeaderWordCount)
  Cascade0InvCell   : vec4f,   // xyz = reserved, w = HistoryValidFlag (0 or 1)
  Cascade1Min       : vec4f,   // xyz = reserved, w = SubSurfelContactRange
  Cascade1InvCell   : vec4f,   // xyz = reserved, w = SurfelWarmupBurstFlag
  SkyTopAndExposure : vec4f,   // xyz = SkyTopAmbient, w = ExposureScale
  SkyGroundAndFlags : vec4f,   // xyz = SkyGroundAmbient, w = FlagsBitmaskF (bit0=DustMotes, bit1=EnableReflections, bit2=EnableContactRay)
  QualityKnobs      : vec4f,   // x = GiMultiplier, y = ShadowSoftness, z = SpecularMultiplier, w = SplitScreenNormX
  GiTraceKnobs      : vec4f,   // x = GiRaysPerSurfel, y = GiMaxTraceDist, z = SurfelDiffusionStrength, w = ReflMaxTraceDist
  ClipmapMeta       : vec4f,   // x = Level-0 cell size (m), y = 1 / Level-0 cell size, z = LOD detail, w = reserved
  ClipmapOrigin     : array<vec4i, 6>, // xyz = world-cell origin of each toroidal clipmap window (level L cell = x * 2^L)
};

@group(0) @binding(0) var<uniform> uFrame : FrameUniforms;
@group(0) @binding(1) var<storage, read> sSceneBvh : array<vec4u>;
@group(0) @binding(2) var<storage, read> sSceneTriangles : array<vec4f>;
@group(0) @binding(3) var<storage, read> sMaterialsAndLights : array<vec4f>;

/*------------------------------------------------------------------------------------------------------------------------------------
  HASHING, QUASI-RANDOM SAMPLING & BASIS HELPERS
------------------------------------------------------------------------------------------------------------------------------------*/
fn PcgHash(input: u32) -> u32 {
  let state = input * 747796405u + 2891336453u;
  let word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}

fn HashToUnitFloat(seed: u32) -> f32 {
  return f32(PcgHash(seed)) * (1.0 / 4294967296.0);
}

fn SampleR2Sequence(index: u32, jitter: vec2f) -> vec2f {
  let f = f32(index + 1u);
  return fract(jitter + vec2f(f * 0.7548776662, f * 0.5698402910));
}

fn BuildOrthonormalBasis(n: vec3f) -> mat3x3f {
  let signZ = select(-1.0, 1.0, n.z >= 0.0);
  let a = -1.0 / (signZ + n.z);
  let b = n.x * n.y * a;
  let t = vec3f(1.0 + signZ * n.x * n.x * a, signZ * b, -signZ * n.x);
  let btan = vec3f(b, signZ + n.y * n.y * a, -n.y);
  return mat3x3f(normalize(t), normalize(btan), n);
}

fn SampleCosineHemisphere(u: vec2f, n: vec3f) -> vec3f {
  let phi = TAU * u.x;
  let cosTheta = sqrt(clamp(1.0 - u.y, 0.0, 1.0));
  let sinTheta = sqrt(clamp(u.y, 0.0, 1.0));
  let basis = BuildOrthonormalBasis(n);
  return normalize(basis[0] * (cos(phi) * sinTheta) + basis[1] * (sin(phi) * sinTheta) + basis[2] * cosTheta);
}

fn UnpackOctNormal(packedF32: f32) -> vec3f {
  let u = bitcast<u32>(packedF32);
  let qx = f32(i32(u << 16u) >> 16) * (1.0 / 32767.0);
  let qz = f32(i32(u) >> 16) * (1.0 / 32767.0);
  var n = vec3f(qx, 1.0 - abs(qx) - abs(qz), qz);
  if (n.y < 0.0) {
    let ox = (1.0 - abs(n.z)) * select(-1.0, 1.0, n.x >= 0.0);
    let oz = (1.0 - abs(n.x)) * select(-1.0, 1.0, n.z >= 0.0);
    n.x = ox;
    n.z = oz;
  }
  return normalize(n);
}

fn SafeInverseRayDir(d: vec3f) -> vec3f {
  let eps = 1e-8;
  let sx = select(-1.0, 1.0, d.x >= 0.0);
  let sy = select(-1.0, 1.0, d.y >= 0.0);
  let sz = select(-1.0, 1.0, d.z >= 0.0);
  return vec3f(
    1.0 / select(d.x, sx * eps, abs(d.x) < eps),
    1.0 / select(d.y, sy * eps, abs(d.y) < eps),
    1.0 / select(d.z, sz * eps, abs(d.z) < eps)
  );
}

fn MaritimeHash21(p: vec2f) -> f32 {
  var p3 = fract(vec3f(p.x, p.y, p.x) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

fn MaritimeNoise2(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  let a = MaritimeHash21(i);
  let b = MaritimeHash21(i + vec2f(1.0, 0.0));
  let c = MaritimeHash21(i + vec2f(0.0, 1.0));
  let d = MaritimeHash21(i + vec2f(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

fn MaritimeFbm4(pIn: vec2f) -> f32 {
  var p = pIn;
  var acc : f32 = 0.0;
  var amp : f32 = 0.52;
  let rot = mat2x2f(0.80, -0.60, 0.60, 0.80);
  for (var k = 0u; k < 4u; k += 1u) {
    acc += amp * MaritimeNoise2(p);
    p = (rot * p) * 2.03 + vec2f(17.1, 31.7);
    amp *= 0.50;
  }
  return acc;
}

fn IsMaritimeEnv() -> bool {
  return (u32(uFrame.SkyGroundAndFlags.w + 0.5) & 8u) != 0u;
}

fn IsForestStageEnv() -> bool {
  return (u32(uFrame.SkyGroundAndFlags.w + 0.5) & 16u) != 0u;
}

fn IsForestGladeVariant() -> bool {
  return (u32(uFrame.SkyGroundAndFlags.w + 0.5) & 32u) != 0u;
}

fn ShipRotateLocalToWorld(v: vec3f, pitch: f32, roll: f32) -> vec3f {
  let cr = cos(roll);  let sr = sin(roll);
  let cp = cos(pitch); let sp = sin(pitch);
  let x1 = v.x * cr - v.y * sr;
  let y1 = v.x * sr + v.y * cr;
  let y2 = y1 * cp - v.z * sp;
  let z2 = y1 * sp + v.z * cp;
  return vec3f(x1, y2, z2);
}

fn ShipRotateWorldToLocal(v: vec3f, pitch: f32, roll: f32) -> vec3f {
  let cr = cos(roll);  let sr = sin(roll);
  let cp = cos(pitch); let sp = sin(pitch);
  let y1 =  v.y * cp + v.z * sp;
  let z1 = -v.y * sp + v.z * cp;
  let x2 =  v.x * cr + y1 * sr;
  let y2 = -v.x * sr + y1 * cr;
  return vec3f(x2, y2, z1);
}

fn ShipLocalToWorldPos(p: vec3f, heave: f32, pitch: f32, roll: f32) -> vec3f {
  return ShipRotateLocalToWorld(p, pitch, roll) + vec3f(0.0, heave, 0.0);
}

fn ShipWorldToLocalPos(p: vec3f, heave: f32, pitch: f32, roll: f32) -> vec3f {
  return ShipRotateWorldToLocal(p - vec3f(0.0, heave, 0.0), pitch, roll);
}

fn CarrierWaterlineHalfBeamWgsl(z: f32) -> f32 {
  let u = clamp((z + 102.0) / 206.0, 0.0, 1.0);
  let bowGrow = pow(sin(min(1.0, u / 0.36) * (PI * 0.5)), 0.80);
  let sternTaper = 1.0 - 0.175 * smoothstep(0.74, 1.0, u);
  return 0.42 + 16.78 * bowGrow * sternTaper;
}

struct MaritimeOceanState {
  normal    : vec3f,
  foam      : f32,
  crest     : f32,
  propTurb  : f32,
  distRough : f32,
};

// Evaluates 3D Gerstner trochoidal surface displacement (dx, dy, dz, crestHeight) driven by live wind + swell
fn ComputeOceanWaveDisplacement(xz: vec2f, time: f32, camDist: f32) -> vec4f {
  let windVec = uFrame.Cascade0InvCell.xy;
  let windLen = length(windVec);
  let wDir = select(vec2f(0.814, 0.581), windVec / max(1e-4, windLen), windLen > 0.05);
  let wSpeed = select(10.5, uFrame.Cascade0InvCell.z, windLen > 0.05);
  let wScale = clamp(wSpeed / 10.5, 0.65, 1.55);

  // Align primary swell & cross-chop dirs dynamically with wind
  let wPerp = vec2f(-wDir.y, wDir.x);
  let dirs = array<vec2f, 5>(
    normalize(wDir * 0.92 + wPerp * 0.39),
    normalize(wDir * 0.85 - wPerp * 0.52),
    normalize(wDir * 0.48 + wPerp * 0.88),
    normalize(-wDir * 0.35 + wPerp * 0.94),
    normalize(wDir * 0.72 - wPerp * 0.69)
  );
  let freqs  = array<f32, 5>(0.095, 0.175, 0.310, 0.560, 0.980);
  let amps   = array<f32, 5>(0.62,  0.38,  0.22,  0.115, 0.052);
  let speeds = array<f32, 5>(1.28,  1.72,  2.28,  2.95,  3.75);
  let steep  = array<f32, 5>(0.42,  0.38,  0.32,  0.24,  0.18);

  let meshAtten = clamp(1.0 - smoothstep(220.0, 560.0, length(xz)), 0.0, 1.0);
  var disp = vec3f(0.0);
  var crestAcc : f32 = 0.0;
  for (var i = 0u; i < 5u; i += 1u) {
    let k = freqs[i];
    let atten = meshAtten / (1.0 + camDist * k * 0.0045);
    let ph = dot(xz, dirs[i]) * k - time * speeds[i] * sqrt(wScale);
    let s = sin(ph);
    let c = cos(ph);
    let a = amps[i] * wScale * atten;
    let q = steep[i];
    disp.x += dirs[i].x * q * a * c;
    disp.z += dirs[i].y * q * a * c;
    disp.y += a * s;
    crestAcc += max(0.0, s) * amps[i] * wScale;
  }
  return vec4f(disp, clamp(crestAcc, 0.0, 1.5));
}

fn ComputeMaritimeOceanState(xz: vec2f, time: f32, camDist: f32) -> MaritimeOceanState {
  var slope = vec2f(0.0);
  var crestAcc : f32 = 0.0;

  let windVec = uFrame.Cascade0InvCell.xy;
  let windLen = length(windVec);
  let wDir = select(vec2f(0.814, 0.581), windVec / max(1e-4, windLen), windLen > 0.05);
  let wSpeed = select(10.5, uFrame.Cascade0InvCell.z, windLen > 0.05);
  let wScale = clamp(wSpeed / 10.5, 0.65, 1.55);
  let wPerp = vec2f(-wDir.y, wDir.x);

  // 6 directional open-ocean swell + cross-sea + wind-chop wave trains (filtered smoothly by distance to prevent horizon aliasing)
  let dirs = array<vec2f, 6>(
    normalize(wDir * 0.92 + wPerp * 0.39),
    normalize(wDir * 0.85 - wPerp * 0.52),
    normalize(wDir * 0.48 + wPerp * 0.88),
    normalize(-wDir * 0.35 + wPerp * 0.94),
    normalize(wDir * 0.72 - wPerp * 0.69),
    normalize(wDir * 0.28 + wPerp * 0.96)
  );
  let freqs  = array<f32, 6>(0.095, 0.175, 0.340, 0.720, 1.650, 3.600);
  let amps   = array<f32, 6>(0.54,  0.34,  0.195, 0.095, 0.042, 0.017);
  let speeds = array<f32, 6>(1.28,  1.72,  2.35,  3.15,  4.30,  5.65);

  for (var i = 0u; i < 6u; i += 1u) {
    let k = freqs[i];
    let atten = 1.0 / (1.0 + camDist * k * 0.0115);
    let ph = dot(xz, dirs[i]) * k - time * speeds[i] * sqrt(wScale);
    let s  = sin(ph);
    let c  = cos(ph);
    // Trochoidal sharpened crest: exp(0.46 * s) steepens crests and broadens troughs like real deep-water gravity waves
    let sharp = exp(s * 0.46);
    let amp = amps[i] * wScale;
    let dHdPhase = amp * k * c * sharp * atten;
    slope += dirs[i] * dHdPhase;
    crestAcc += max(0.0, s) * amp * atten;
  }

  // Fine capillary wind ripples driven by wind direction
  let capFade = 1.0 / (1.0 + camDist * 0.028);
  if (capFade > 0.03) {
    let uvA = xz * 0.66 - wDir * (time * 0.62 * wScale);
    let uvB = xz * 1.56 + wPerp * (time * 0.54 * wScale);
    let nx = (MaritimeNoise2(uvA + vec2f(0.32, 0.0)) - MaritimeNoise2(uvA - vec2f(0.32, 0.0))) * 0.26 * wScale
           + (MaritimeNoise2(uvB + vec2f(0.32, 0.0)) - MaritimeNoise2(uvB - vec2f(0.32, 0.0))) * 0.16 * wScale;
    let nz = (MaritimeNoise2(uvA + vec2f(0.0, 0.32)) - MaritimeNoise2(uvA - vec2f(0.0, 0.32))) * 0.26 * wScale
           + (MaritimeNoise2(uvB + vec2f(0.0, 0.32)) - MaritimeNoise2(uvB - vec2f(0.0, 0.32))) * 0.16 * wScale;
    slope += vec2f(nx, nz) * capFade;
  }

  // Hydrodynamic warship interaction coupled to live ship pitch & heave!
  let heave = uFrame.Cascade0Min.x;
  let pitch = uFrame.Cascade0Min.y;
  let bowPlunge = clamp(1.0 + (-heave * 0.85 + pitch * 26.0), 0.65, 1.55);

  let ax = abs(xz.x);
  let z  = xz.y;
  let wlHalf = CarrierWaterlineHalfBeamWgsl(z);
  let inHullLen = smoothstep(-105.0, -99.0, z) * (1.0 - smoothstep(102.0, 107.0, z));
  let dSide = ax - wlHalf;

  let foamFbmA = MaritimeFbm4(xz * 0.26 + vec2f(0.0, -time * 1.45));
  let foamFbmB = MaritimeFbm4(xz * 0.82 + vec2f(time * 0.24, -time * 2.25));
  let foamFbmC = MaritimeFbm4(xz * 2.15 - wDir * (time * 1.10));
  let laceMask = clamp(foamFbmA * 0.48 + foamFbmB * 0.36 + foamFbmC * 0.28, 0.0, 1.0);

  var foam : f32 = 0.0;
  var propTurb : f32 = 0.0;

  // 1. Dynamic churning bow wave crest & outward spray responding to bow pitch/heave
  let bowZone = smoothstep(-112.0, -102.0, z) * (1.0 - smoothstep(-86.0, -58.0, z));
  if (bowZone > 0.001 && dSide > -1.5 && dSide < 14.5) {
    let bowEnv = exp(-max(0.0, dSide) * 0.23) * bowZone * bowPlunge;
    let outSign = select(-1.0, 1.0, xz.x >= 0.0);
    let bowRipple = cos(max(0.0, dSide) * 1.45 - time * 5.6);
    slope.x += outSign * bowEnv * bowRipple * 0.46;
    slope.y -= bowEnv * 0.32;
    foam += bowEnv * smoothstep(0.20, 0.68, laceMask + 0.34) * 1.25;
  }

  // 2. Continuous turbulent white hull-contact wash along port & starboard waterlines (flares when hull rolls into wave)
  if (inHullLen > 0.01 && dSide > -1.0 && dSide < 6.8) {
    let rollSide = select(-uFrame.Cascade0Min.z, uFrame.Cascade0Min.z, xz.x >= 0.0);
    let rollBoost = clamp(1.0 + rollSide * 14.0 - heave * 0.65, 0.75, 1.45);
    let sideWash = exp(-max(0.0, dSide) * 0.52) * inHullLen * rollBoost;
    foam = max(foam, sideWash * smoothstep(0.22, 0.74, laceMask + 0.28) * 0.96);
  }

  // 3. 19.5-degree Kelvin V-wake diverging arms streaming hundreds of meters astern
  if (z > -104.0 && z < 560.0) {
    let zRel = z + 104.0;
    let wakeArmX = 1.4 + zRel * 0.354;
    let dWake = abs(ax - wakeArmX);
    let wakeWidth = 2.4 + zRel * 0.048;
    let wakeDecay = exp(-zRel * 0.0038);
    if (dWake < wakeWidth * 2.5) {
      let wEnv = exp(-(dWake * dWake) / max(1.0, wakeWidth * wakeWidth)) * wakeDecay;
      let wOsc = sin((ax - wakeArmX) * 1.35 - time * 4.4);
      let outSign = select(-1.0, 1.0, xz.x >= 0.0);
      slope.x += outSign * wEnv * wOsc * 0.30;
      slope.y -= wEnv * wOsc * 0.14;
      foam = max(foam, wEnv * smoothstep(0.36, 0.80, laceMask + 0.18) * 0.72);
    }
  }

  // 4. 4-Shaft Supercarrier Stern Propeller Wash Plume (turbulent aerated turquoise-white boil astern of z = +103m)
  if (z > 101.0 && z < 520.0) {
    let zAstern = z - 101.0;
    let plumeHalfW = 12.0 + zAstern * 0.078;
    if (ax < plumeHalfW * 1.55) {
      let lat = ax / max(1.0, plumeHalfW);
      let twinScrew = 0.68 * exp(-pow((ax - 4.6) / (3.8 + zAstern * 0.04), 2.0))
                    + 0.58 * exp(-pow((ax - 10.0) / (3.8 + zAstern * 0.05), 2.0))
                    + 0.45 * exp(-lat * lat * 1.35);
      let sternDecay = exp(-zAstern * 0.0052) * smoothstep(101.0, 106.5, z);
      propTurb = clamp(twinScrew * sternDecay, 0.0, 1.0);
      let boil = MaritimeFbm4(vec2f(xz.x * 0.42, xz.y * 0.24 - time * 2.9));
      foam = max(foam, propTurb * smoothstep(0.22, 0.74, boil + 0.26 * sternDecay) * 0.98);
      slope += vec2f(boil - 0.5, foamFbmB - 0.5) * propTurb * 0.34;
    }
  }

  // 5. Wind-amplified breaking wave whitecaps & sea-spray streaks on open ocean crests
  let whitecapThresh = clamp(0.68 - 0.16 * (wScale - 0.65), 0.40, 0.72);
  let whitecap = smoothstep(whitecapThresh, whitecapThresh + 0.32, crestAcc + foamFbmA * 0.28) * smoothstep(0.38, 0.76, laceMask);
  let streak = smoothstep(0.62, 0.88, MaritimeFbm4(vec2f(dot(xz, wDir) * 0.08, dot(xz, wPerp) * 0.42 - time * 0.2))) * clamp((wScale - 0.85) * 0.55, 0.0, 0.38);
  foam = clamp(max(foam, max(whitecap * 0.68, streak)), 0.0, 1.0);

  var out : MaritimeOceanState;
  out.normal    = normalize(vec3f(-slope.x, 1.0, -slope.y));
  out.foam      = foam;
  out.crest     = clamp(crestAcc, 0.0, 1.0);
  out.propTurb  = propTurb;
  out.distRough = clamp(0.036 + 0.14 * (1.0 - 1.0 / (1.0 + camDist * 0.0060)), 0.036, 0.19);
  return out;
}

fn EvaluateSkyEnvironment(dir: vec3f) -> vec3f {
  let flagsMask = u32(uFrame.SkyGroundAndFlags.w + 0.5);
  if ((flagsMask & 8u) != 0u) {
    let d = normalize(dir);
    let sunDir = normalize(MARITIME_SUN_DIR);
    let cosSun = dot(d, sunDir);
    let elev = max(0.0, d.y);

    // Physical Rayleigh zenith-to-horizon scattering + warm golden-hour Mie forward scatter
    let zenithCol  = vec3f(0.042, 0.128, 0.345);
    let midSkyCol  = vec3f(0.145, 0.315, 0.620);
    let horizonCol = vec3f(0.560, 0.510, 0.455);
    var sky = mix(horizonCol, midSkyCol, smoothstep(0.0, 0.22, elev));
    sky = mix(sky, zenithCol, smoothstep(0.16, 0.78, elev));

    // Warm golden-amber horizon band & solar azimuth glow
    let hGlow = exp(-abs(d.y) * 7.5);
    let sunAzimuth = pow(max(0.0, cosSun), 3.0);
    let mieHalo    = pow(max(0.0, cosSun), 24.0);
    sky += vec3f(0.72, 0.40, 0.16) * hGlow * (0.28 + 0.72 * sunAzimuth);
    sky += vec3f(1.85, 1.12, 0.52) * mieHalo * 0.65;

    // Illuminated 3D maritime stratocumulus & high cirrus cloud banks
    if (d.y > 0.008) {
      let time = uFrame.CameraPosAndTime.w;
      let cloudPlane = d.xz / (d.y + 0.11);
      let uvCloud = cloudPlane * 0.26 + vec2f(time * 0.0032, time * 0.0018);
      let cBase = MaritimeFbm4(uvCloud);
      let cDetail = MaritimeFbm4(uvCloud * 2.7 + vec2f(4.2, -3.1));
      let density = smoothstep(0.47, 0.79, cBase * 0.74 + cDetail * 0.32);
      if (density > 0.002) {
        let sunStep = normalize(sunDir.xz) * 0.16;
        let occSample = MaritimeFbm4(uvCloud + sunStep);
        let sunLit = clamp(1.0 - max(0.0, occSample - cBase) * 3.4, 0.18, 1.0);
        let warmRim = vec3f(1.68, 1.24, 0.86) * (0.65 + 0.55 * sunAzimuth);
        let shadowBase = vec3f(0.15, 0.20, 0.30);
        let cloudCol = mix(shadowBase, warmRim, sunLit);
        let horizonFade = smoothstep(0.008, 0.13, d.y);
        sky = mix(sky, cloudCol, density * horizonFade * 0.78);
      }
    }

    // Crisp solar disk & inner corona
    let sunDisk = smoothstep(0.99968, 0.99992, cosSun);
    sky += vec3f(24.0, 17.5, 10.5) * sunDisk;

    // Below-horizon mirror fallback for downward ambient queries
    if (d.y < 0.0) {
      let seaBounce = vec3f(0.022, 0.062, 0.115) + vec3f(0.12, 0.08, 0.04) * sunAzimuth * exp(d.y * 6.0);
      sky = mix(seaBounce, sky, exp(d.y * 18.0));
    }
    return sky;
  }

  let skyTop = uFrame.SkyTopAndExposure.xyz;
  let skyGround = uFrame.SkyGroundAndFlags.xyz;
  let upT = smoothstep(-0.18, 0.65, dir.y);
  let horizon = mix(skyGround, skyTop, 0.55) * 1.15;
  let dome = mix(skyGround, skyTop, upT);
  let hBand = exp(-abs(dir.y) * 5.0);
  return mix(dome, horizon, hBand * 0.35);
}

/*------------------------------------------------------------------------------------------------------------------------------------
  MATERIAL UNPACKING (`sMaterialsAndLights` [0 .. 255] = 64 materials * 4 vec4f)
------------------------------------------------------------------------------------------------------------------------------------*/
struct GpuMaterial {
  albedo        : vec3f,
  roughness     : f32,
  emission      : vec3f,
  metalness     : f32,
  coatWeight    : f32,
  coatRoughness : f32,
  specWeight    : f32,
  ior           : f32,
  transmission  : f32,
  flags         : u32,
};

fn LoadMaterial(slot: u32) -> GpuMaterial {
  let base = min(slot, 63u) * 4u;
  let v0 = sMaterialsAndLights[base + 0u];
  let v1 = sMaterialsAndLights[base + 1u];
  let v2 = sMaterialsAndLights[base + 2u];
  let v3 = sMaterialsAndLights[base + 3u];
  var m : GpuMaterial;
  m.albedo        = v0.xyz;
  m.roughness     = clamp(v0.w, 0.035, 1.0);
  m.emission      = v1.xyz;
  m.metalness     = clamp(v1.w, 0.0, 1.0);
  m.coatWeight    = clamp(v2.x, 0.0, 1.0);
  m.coatRoughness = clamp(v2.y, 0.025, 1.0);
  m.specWeight    = clamp(v2.z, 0.0, 1.0);
  m.ior           = max(1.01, v2.w);
  m.transmission  = v3.x;
  m.flags         = u32(v3.y + 0.5);
  return m;
}

/*------------------------------------------------------------------------------------------------------------------------------------
  96-BYTE 4-WIDE QUANTIZED BVH4 TRAVERSAL (TLAS4 + BLAS4, FULL 3x3 ROTATION MATRIX)
------------------------------------------------------------------------------------------------------------------------------------*/
struct InstanceData {
  translation : vec3f,
  scale       : f32,
  rotRow0     : vec3f,
  invScale    : f32,
  blasRoot    : u32,
  triOffset   : u32,
  paintSlot   : u32,
  caliperSlot : u32,
  prevTrans   : vec3f,
  prevYaw     : f32,
  rotRow1     : vec3f,
  castShadow  : f32,
  rotRow2     : vec3f,
  isAnimated  : f32,
};

fn LoadInstanceRecord(instIdx: u32) -> InstanceData {
  let base = uFrame.BvhAndLightMeta.y + instIdx * 6u;
  let r0 = bitcast<vec4f>(sSceneBvh[base + 0u]);
  let r1 = bitcast<vec4f>(sSceneBvh[base + 1u]);
  let r2 = sSceneBvh[base + 2u];
  let r3 = bitcast<vec4f>(sSceneBvh[base + 3u]);
  let r4 = bitcast<vec4f>(sSceneBvh[base + 4u]);
  let r5 = bitcast<vec4f>(sSceneBvh[base + 5u]);
  var d : InstanceData;
  d.translation = r0.xyz;
  d.scale       = r0.w;
  d.rotRow0     = r1.xyz;
  d.invScale    = r1.w;
  d.blasRoot    = r2.x;
  d.triOffset   = r2.y;
  d.paintSlot   = r2.z;
  d.caliperSlot = r2.w;
  d.prevTrans   = r3.xyz;
  d.prevYaw     = r3.w;
  d.rotRow1     = r4.xyz;
  d.castShadow  = r4.w;
  d.rotRow2     = r5.xyz;
  d.isAnimated  = r5.w;
  return d;
}

fn WorldPointToObject(p: vec3f, inst: InstanceData) -> vec3f {
  let d = p - inst.translation;
  return (inst.rotRow0 * d.x + inst.rotRow1 * d.y + inst.rotRow2 * d.z) * inst.invScale;
}

fn WorldDirToObjectUnnorm(dir: vec3f, inst: InstanceData) -> vec3f {
  return (inst.rotRow0 * dir.x + inst.rotRow1 * dir.y + inst.rotRow2 * dir.z) * inst.invScale;
}

fn ObjectNormalToWorld(nObj: vec3f, inst: InstanceData) -> vec3f {
  return normalize(vec3f(
    dot(inst.rotRow0, nObj),
    dot(inst.rotRow1, nObj),
    dot(inst.rotRow2, nObj)
  ));
}

struct WideChildHits {
  tNear  : vec4f,
  valid  : vec4<bool>,
  counts : vec4u,
  links  : vec4u,
};

fn IntersectWideNode4(nodeIdx: u32, rayOrig: vec3f, invDir: vec3f, tMax: f32) -> WideChildHits {
  let base = nodeIdx * 4u;
  let w0 = sSceneBvh[base + 0u];
  let w1 = sSceneBvh[base + 1u];
  let w2 = sSceneBvh[base + 2u];
  let w3 = sSceneBvh[base + 3u];

  let parentOrig = vec3f(bitcast<f32>(w0.x), bitcast<f32>(w0.y), bitcast<f32>(w0.z));
  let expPack = w0.w;
  let stepX = ldexp(1.0, i32(expPack & 0xffu) - 127);
  let stepY = ldexp(1.0, i32((expPack >> 8u) & 0xffu) - 127);
  let stepZ = ldexp(1.0, i32((expPack >> 16u) & 0xffu) - 127);

  let qMinX = vec4f(f32(w1.x & 0xffu), f32((w1.x >> 8u) & 0xffu), f32((w1.x >> 16u) & 0xffu), f32(w1.x >> 24u));
  let qMaxX = vec4f(f32(w1.y & 0xffu), f32((w1.y >> 8u) & 0xffu), f32((w1.y >> 16u) & 0xffu), f32(w1.y >> 24u));
  let qMinY = vec4f(f32(w1.z & 0xffu), f32((w1.z >> 8u) & 0xffu), f32((w1.z >> 16u) & 0xffu), f32(w1.z >> 24u));
  let qMaxY = vec4f(f32(w1.w & 0xffu), f32((w1.w >> 8u) & 0xffu), f32((w1.w >> 16u) & 0xffu), f32(w1.w >> 24u));
  let qMinZ = vec4f(f32(w2.x & 0xffu), f32((w2.x >> 8u) & 0xffu), f32((w2.x >> 16u) & 0xffu), f32(w2.x >> 24u));
  let qMaxZ = vec4f(f32(w2.y & 0xffu), f32((w2.y >> 8u) & 0xffu), f32((w2.y >> 16u) & 0xffu), f32(w2.y >> 24u));

  let relOrig = parentOrig - rayOrig;
  let tx0 = (relOrig.x + qMinX * stepX) * invDir.x;
  let tx1 = (relOrig.x + qMaxX * stepX) * invDir.x;
  let ty0 = (relOrig.y + qMinY * stepY) * invDir.y;
  let ty1 = (relOrig.y + qMaxY * stepY) * invDir.y;
  let tz0 = (relOrig.z + qMinZ * stepZ) * invDir.z;
  let tz1 = (relOrig.z + qMaxZ * stepZ) * invDir.z;

  let tEnter = max(max(min(tx0, tx1), min(ty0, ty1)), max(min(tz0, tz1), vec4f(0.0)));
  let tExit  = min(min(max(tx0, tx1), max(ty0, ty1)), min(max(tz0, tz1), vec4f(tMax)));

  let counts = vec4u(w2.z & 0xffffu, w2.z >> 16u, w2.w & 0xffffu, w2.w >> 16u);
  let valid  = (w3 != vec4u(EMPTY_LINK)) & (tExit >= tEnter);

  var out : WideChildHits;
  out.tNear  = tEnter;
  out.valid  = valid;
  out.counts = counts;
  out.links  = w3;
  return out;
}

fn SortFourByDistanceDesc(dists: ptr<function, vec4f>, payloads: ptr<function, vec4u>) {
  if ((*dists).x < (*dists).y) { let td = (*dists).x; (*dists).x = (*dists).y; (*dists).y = td; let tp = (*payloads).x; (*payloads).x = (*payloads).y; (*payloads).y = tp; }
  if ((*dists).z < (*dists).w) { let td = (*dists).z; (*dists).z = (*dists).w; (*dists).w = td; let tp = (*payloads).z; (*payloads).z = (*payloads).w; (*payloads).w = tp; }
  if ((*dists).x < (*dists).z) { let td = (*dists).x; (*dists).x = (*dists).z; (*dists).z = td; let tp = (*payloads).x; (*payloads).x = (*payloads).z; (*payloads).z = tp; }
  if ((*dists).y < (*dists).w) { let td = (*dists).y; (*dists).y = (*dists).w; (*dists).w = td; let tp = (*payloads).y; (*payloads).y = (*payloads).w; (*payloads).w = tp; }
  if ((*dists).y < (*dists).z) { let td = (*dists).y; (*dists).y = (*dists).z; (*dists).z = td; let tp = (*payloads).y; (*payloads).y = (*payloads).z; (*payloads).z = tp; }
}

struct ShadowTraceResult {
  transmittance : vec3f,
  firstBlockerT : f32,
};

fn TraceShadowTransmittance(worldOrig: vec3f, worldDir: vec3f, tMin: f32, tMax: f32) -> ShadowTraceResult {
  var res : ShadowTraceResult;
  res.transmittance = vec3f(1.0);
  res.firstBlockerT = -1.0;

  let worldInvDir = SafeInverseRayDir(worldDir);
  var tlasStack : array<u32, 16>;
  var tlasPtr : i32 = 0;
  tlasStack[0] = uFrame.BvhAndLightMeta.x;

  var guardTlas : u32 = 0u;
  while (tlasPtr >= 0 && guardTlas < 64u) {
    guardTlas += 1u;
    let tlasItem = tlasStack[tlasPtr];
    tlasPtr -= 1;

    let tlasCnt = tlasItem >> 28u;
    let tlasIdx = tlasItem & 0x0fffffffu;

    if (tlasCnt == 0u) {
      let hits = IntersectWideNode4(tlasIdx, worldOrig, worldInvDir, tMax);
      var dists = select(vec4f(-1.0), hits.tNear, hits.valid);
      var links = (min(hits.counts, vec4u(15u)) << vec4u(28u)) | (hits.links & vec4u(0x0fffffffu));
      SortFourByDistanceDesc(&dists, &links);
      for (var c = 0u; c < 4u; c += 1u) {
        if (dists[c] >= 0.0 && tlasPtr < 15) {
          tlasPtr += 1;
          tlasStack[tlasPtr] = links[c];
        }
      }
      continue;
    }

    let inst = LoadInstanceRecord(tlasIdx);
    if (inst.castShadow < 0.5) {
      continue;
    }

    let objOrig = WorldPointToObject(worldOrig, inst);
    let objDir  = WorldDirToObjectUnnorm(worldDir, inst);
    let objInv  = SafeInverseRayDir(objDir);

    var blasStack : array<u32, 24>;
    var blasPtr : i32 = 0;
    blasStack[0] = inst.blasRoot;

    var guardBlas : u32 = 0u;
    while (blasPtr >= 0 && guardBlas < 160u) {
      guardBlas += 1u;
      let item = blasStack[blasPtr];
      blasPtr -= 1;

      let primCnt = item >> 28u;
      let linkIdx = item & 0x0fffffffu;

      if (primCnt == 0u) {
        let ch = IntersectWideNode4(linkIdx, objOrig, objInv, tMax);
        var dists = select(vec4f(-1.0), ch.tNear, ch.valid);
        var links = (min(ch.counts, vec4u(15u)) << vec4u(28u)) | (ch.links & vec4u(0x0fffffffu));
        SortFourByDistanceDesc(&dists, &links);
        for (var c = 0u; c < 4u; c += 1u) {
          if (dists[c] >= 0.0 && blasPtr < 23) {
            blasPtr += 1;
            blasStack[blasPtr] = links[c];
          }
        }
      } else {
        let triStart = inst.triOffset + linkIdx;
        for (var k = 0u; k < primCnt; k += 1u) {
          let tb = (triStart + k) * 4u;
          let v0 = sSceneTriangles[tb + 0u];
          let metaWord = bitcast<u32>(v0.w);
          if ((metaWord & (1u << 17u)) == 0u) {
            continue;
          }
          let e1 = sSceneTriangles[tb + 1u].xyz;
          let e2 = sSceneTriangles[tb + 2u].xyz;

          let pvec = cross(objDir, e2);
          let det  = dot(e1, pvec);
          if (abs(det) <= 1e-9) {
            continue;
          }
          let signDet = select(-1.0, 1.0, det > 0.0);
          let absDet  = abs(det);
          let tvec    = objOrig - v0.xyz;
          let uScaled = dot(tvec, pvec) * signDet;
          if (uScaled < 0.0 || uScaled > absDet) {
            continue;
          }
          let qvec    = cross(tvec, e1);
          let vScaled = dot(objDir, qvec) * signDet;
          if (vScaled < 0.0 || (uScaled + vScaled) > absDet) {
            continue;
          }
          let tScaled = dot(e2, qvec) * signDet;
          if (tScaled <= tMin * absDet || tScaled >= tMax * absDet) {
            continue;
          }

          let hitT = tScaled / absDet;
          if ((metaWord & (1u << 16u)) != 0u) {
            let gNormObj = sSceneTriangles[tb + 3u].xyz;
            let cosIn = clamp(abs(dot(normalize(objDir), gNormObj)), 0.05, 1.0);
            let f0 = 0.042;
            let fresnel = f0 + (1.0 - f0) * pow(1.0 - cosIn, 5.0);
            let sheetPass = clamp(1.0 - fresnel, 0.15, 0.96);
            res.transmittance *= vec3f(0.82, 0.87, 0.89) * sheetPass;
            if (res.firstBlockerT < 0.0) {
              res.firstBlockerT = hitT;
            }
            if (max(res.transmittance.x, max(res.transmittance.y, res.transmittance.z)) < 0.02) {
              res.transmittance = vec3f(0.0);
              return res;
            }
          } else {
            res.transmittance = vec3f(0.0);
            res.firstBlockerT = hitT;
            return res;
          }
        }
      }
    }
  }
  return res;
}

struct ClosestHitResult {
  hit         : bool,
  distance    : f32,
  worldPos    : vec3f,
  worldNormal : vec3f,
  geomNormal  : vec3f,
  matSlot     : u32,
  instanceIdx : u32,
};

fn TraceClosestHit(worldOrig: vec3f, worldDir: vec3f, tMin: f32, tMaxInit: f32, skipThinGlass: bool) -> ClosestHitResult {
  var best : ClosestHitResult;
  best.hit = false;
  best.distance = tMaxInit;
  best.worldPos = worldOrig + worldDir * tMaxInit;
  best.worldNormal = -worldDir;
  best.geomNormal = -worldDir;
  best.matSlot = 0u;
  best.instanceIdx = 0u;

  let worldInvDir = SafeInverseRayDir(worldDir);
  var tlasStack : array<u32, 16>;
  var tlasTNear : array<f32, 16>;
  var tlasPtr : i32 = 0;
  tlasStack[0] = uFrame.BvhAndLightMeta.x;
  tlasTNear[0] = 0.0;

  var guardTlas : u32 = 0u;
  while (tlasPtr >= 0 && guardTlas < 64u) {
    guardTlas += 1u;
    let tlasItem = tlasStack[tlasPtr];
    let tlasEnter = tlasTNear[tlasPtr];
    tlasPtr -= 1;

    if (tlasEnter >= best.distance) {
      continue;
    }

    let tlasCnt = tlasItem >> 28u;
    let tlasIdx = tlasItem & 0x0fffffffu;

    if (tlasCnt == 0u) {
      let hits = IntersectWideNode4(tlasIdx, worldOrig, worldInvDir, best.distance);
      var dists = select(vec4f(-1.0), hits.tNear, hits.valid);
      var links = (min(hits.counts, vec4u(15u)) << vec4u(28u)) | (hits.links & vec4u(0x0fffffffu));
      SortFourByDistanceDesc(&dists, &links);
      for (var c = 0u; c < 4u; c += 1u) {
        if (dists[c] >= 0.0 && dists[c] < best.distance && tlasPtr < 15) {
          tlasPtr += 1;
          tlasStack[tlasPtr] = links[c];
          tlasTNear[tlasPtr] = dists[c];
        }
      }
      continue;
    }

    let inst = LoadInstanceRecord(tlasIdx);
    let objOrig = WorldPointToObject(worldOrig, inst);
    let objDir  = WorldDirToObjectUnnorm(worldDir, inst);
    let objInv  = SafeInverseRayDir(objDir);

    var blasStack : array<u32, 24>;
    var blasTNear : array<f32, 24>;
    var blasPtr : i32 = 0;
    blasStack[0] = inst.blasRoot;
    blasTNear[0] = tlasEnter;

    var guardBlas : u32 = 0u;
    while (blasPtr >= 0 && guardBlas < 192u) {
      guardBlas += 1u;
      let item = blasStack[blasPtr];
      let nodeEnter = blasTNear[blasPtr];
      blasPtr -= 1;

      if (nodeEnter >= best.distance) {
        continue;
      }

      let primCnt = item >> 28u;
      let linkIdx = item & 0x0fffffffu;

      if (primCnt == 0u) {
        let ch = IntersectWideNode4(linkIdx, objOrig, objInv, best.distance);
        var dists = select(vec4f(-1.0), ch.tNear, ch.valid);
        var links = (min(ch.counts, vec4u(15u)) << vec4u(28u)) | (ch.links & vec4u(0x0fffffffu));
        SortFourByDistanceDesc(&dists, &links);
        for (var c = 0u; c < 4u; c += 1u) {
          if (dists[c] >= 0.0 && dists[c] < best.distance && blasPtr < 23) {
            blasPtr += 1;
            blasStack[blasPtr] = links[c];
            blasTNear[blasPtr] = dists[c];
          }
        }
      } else {
        let triStart = inst.triOffset + linkIdx;
        for (var k = 0u; k < primCnt; k += 1u) {
          let tb = (triStart + k) * 4u;
          let v0 = sSceneTriangles[tb + 0u];
          let metaWord = bitcast<u32>(v0.w);
          if (skipThinGlass && ((metaWord & (1u << 16u)) != 0u)) {
            continue;
          }
          let v1 = sSceneTriangles[tb + 1u];
          let v2 = sSceneTriangles[tb + 2u];
          let e1 = v1.xyz;
          let e2 = v2.xyz;

          let pvec = cross(objDir, e2);
          let det  = dot(e1, pvec);
          if (abs(det) <= 1e-9) {
            continue;
          }
          let invDet = 1.0 / det;
          let tvec   = objOrig - v0.xyz;
          let u      = dot(tvec, pvec) * invDet;
          if (u < 0.0 || u > 1.0) {
            continue;
          }
          let qvec   = cross(tvec, e1);
          let v      = dot(objDir, qvec) * invDet;
          if (v < 0.0 || (u + v) > 1.0) {
            continue;
          }
          let t      = dot(e2, qvec) * invDet;
          if (t <= tMin || t >= best.distance) {
            continue;
          }

          let v3 = sSceneTriangles[tb + 3u];
          let w  = 1.0 - u - v;
          let nA = UnpackOctNormal(v1.w);
          let nB = UnpackOctNormal(v2.w);
          let nC = UnpackOctNormal(v3.w);
          var smoothObjN = normalize(nA * w + nB * u + nC * v);
          var geomObjN   = v3.xyz;
          if (dot(geomObjN, objDir) > 0.0) {
            geomObjN = -geomObjN;
          }
          if (dot(smoothObjN, geomObjN) < 0.0) {
            smoothObjN = -smoothObjN;
          }

          var rawSlot = metaWord & 0xffffu;
          if (rawSlot == VEHICLE_PAINT_SENTINEL) {
            rawSlot = inst.paintSlot;
          } else if (rawSlot == VEHICLE_CALIPER_SENTINEL) {
            rawSlot = inst.caliperSlot;
          }
          if (IsMaritimeEnv() && (LoadMaterial(rawSlot).flags & MAT_FLAG_OCEAN_WATER) != 0u) {
            continue;
          }

          best.hit         = true;
          best.distance    = t;
          best.worldPos    = worldOrig + worldDir * t;
          best.worldNormal = ObjectNormalToWorld(smoothObjN, inst);
          best.geomNormal  = ObjectNormalToWorld(geomObjN, inst);
          best.matSlot     = rawSlot;
          best.instanceIdx = tlasIdx;
        }
      }
    }
  }
  return best;
}

/*------------------------------------------------------------------------------------------------------------------------------------
  UNIFIED LUMINAIRE & EMISSIVE HIERARCHY EVALUATION (AREA QUAD, LINEAR TUBE, TYPE-C 128x32 IES)
------------------------------------------------------------------------------------------------------------------------------------*/
struct LuminaireData {
  center   : vec3f,
  category : u32,
  axisU    : vec3f,
  paramU   : f32,
  axisV    : vec3f,
  paramV   : f32,
  radiance : vec3f,
  extra    : f32,
};

fn LoadLuminaire(lumIdx: u32) -> LuminaireData {
  let b = uFrame.BvhAndLightMeta.w + lumIdx * 4u;
  let v0 = sMaterialsAndLights[b + 0u];
  let v1 = sMaterialsAndLights[b + 1u];
  let v2 = sMaterialsAndLights[b + 2u];
  let v3 = sMaterialsAndLights[b + 3u];
  var l : LuminaireData;
  l.center   = v0.xyz;
  l.category = u32(v0.w + 0.5);
  l.axisU    = v1.xyz;
  l.paramU   = v1.w;
  l.axisV    = v2.xyz;
  l.paramV   = v2.w;
  l.radiance = v3.xyz;
  l.extra    = v3.w;
  return l;
}

fn SampleIesCandela(profileId: u32, thetaRad: f32, phiRad: f32) -> f32 {
  let iesBaseVec4 = uFrame.TreeAndIesMeta.z;
  let profBaseFloat = (iesBaseVec4 + min(profileId, 4u) * 1024u) * 4u;
  let ft = clamp(thetaRad * INV_PI, 0.0, 1.0) * 127.0;
  let fp = fract(phiRad / TAU) * 32.0;
  let t0 = u32(floor(ft));
  let t1 = min(127u, t0 + 1u);
  let p0 = u32(floor(fp)) & 31u;
  let p1 = (p0 + 1u) & 31u;
  let wt = ft - f32(t0);
  let wp = fp - floor(fp);

  let readTexel = array<u32, 4>(
    profBaseFloat + t0 * 32u + p0,
    profBaseFloat + t0 * 32u + p1,
    profBaseFloat + t1 * 32u + p0,
    profBaseFloat + t1 * 32u + p1
  );
  var vals : vec4f;
  for (var k = 0u; k < 4u; k += 1u) {
    let fIdx = readTexel[k];
    vals[k] = sMaterialsAndLights[fIdx >> 2u][fIdx & 3u];
  }
  let c0 = mix(vals.x, vals.y, wp);
  let c1 = mix(vals.z, vals.w, wp);
  return mix(c0, c1, wt);
}

fn ClippedEdgeFormFactor(a: vec3f, b: vec3f) -> vec3f {
  let cosTheta = clamp(dot(a, b), -0.9999, 0.9999);
  let theta = acos(cosTheta);
  let crossVec = cross(a, b);
  let sinLen = length(crossVec);
  if (sinLen <= 1e-6) {
    return vec3f(0.0);
  }
  return crossVec * (theta / sinLen);
}

fn EvaluateAreaQuadIrradiance(p: vec3f, n: vec3f, lum: LuminaireData) -> vec3f {
  let emitN = normalize(cross(lum.axisU, lum.axisV));
  let toCenter = lum.center - p;
  let facingEmit = dot(-toCenter, emitN);
  if (lum.extra < 0.5 && facingEmit <= 0.0) {
    return vec3f(0.0);
  }

  var poly : array<vec3f, 8>;
  poly[0] = (lum.center - lum.axisU - lum.axisV) - p;
  poly[1] = (lum.center + lum.axisU - lum.axisV) - p;
  poly[2] = (lum.center + lum.axisU + lum.axisV) - p;
  poly[3] = (lum.center - lum.axisU + lum.axisV) - p;

  var clipped : array<vec3f, 8>;
  var outCount : u32 = 0u;
  for (var i = 0u; i < 4u; i += 1u) {
    let cur = poly[i];
    let nxt = poly[(i + 1u) & 3u];
    let dCur = dot(cur, n);
    let dNxt = dot(nxt, n);
    if (dCur >= 0.0) {
      clipped[outCount] = cur;
      outCount += 1u;
    }
    if ((dCur >= 0.0) != (dNxt >= 0.0)) {
      let t = dCur / (dCur - dNxt);
      clipped[outCount] = mix(cur, nxt, t);
      outCount += 1u;
    }
  }
  if (outCount < 3u) {
    return vec3f(0.0);
  }

  for (var i = 0u; i < outCount; i += 1u) {
    clipped[i] = normalize(clipped[i]);
  }
  var vecSum = vec3f(0.0);
  for (var i = 0u; i < outCount; i += 1u) {
    let nxt = select(i + 1u, 0u, i + 1u == outCount);
    vecSum += ClippedEdgeFormFactor(clipped[i], clipped[nxt]);
  }
  let formFactor = max(0.0, abs(dot(vecSum, n)) * (0.5 * INV_PI));
  return lum.radiance * (formFactor * PI);
}

struct DirectEvalPair {
  diffuseIrradiance : vec3f,
  specularRadiance  : vec3f,
  importance        : f32,
};

fn D_GGX(nDotH: f32, alpha: f32) -> f32 {
  let a2 = alpha * alpha;
  let d  = (nDotH * nDotH) * (a2 - 1.0) + 1.0;
  return a2 / max(1e-6, PI * d * d);
}

fn V_SmithGGXCorrelatedFast(nDotV: f32, nDotL: f32, alpha: f32) -> f32 {
  let a = alpha;
  let ggxV = nDotL * (nDotV * (1.0 - a) + a);
  let ggxL = nDotV * (nDotL * (1.0 - a) + a);
  return 0.5 / max(1e-5, ggxV + ggxL);
}

fn F_Schlick(cosTheta: f32, f0: vec3f) -> vec3f {
  return f0 + (vec3f(1.0) - f0) * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
}

fn EvaluateLuminaireUnoccluded(lum: LuminaireData, p: vec3f, n: vec3f, v: vec3f, mat: GpuMaterial, computeSpec: bool) -> DirectEvalPair {
  var out : DirectEvalPair;
  out.diffuseIrradiance = vec3f(0.0);
  out.specularRadiance  = vec3f(0.0);
  out.importance        = 0.0;

  let reflDir = reflect(-v, n);
  var specDir = vec3f(0.0, 1.0, 0.0);
  var specAngularRadius : f32 = 0.02;
  var specLi = vec3f(0.0);

  if (lum.category == 0u) {
    // Fast horizon & range reject before 8-vertex Sutherland-Hodgman polygon clip
    let emitN = normalize(cross(lum.axisU, lum.axisV));
    let toCenter = lum.center - p;
    if (lum.extra < 0.5 && dot(-toCenter, emitN) <= 0.0) {
      return out;
    }
    let maxSpan = lum.paramU + lum.paramV;
    if (dot(toCenter, n) + maxSpan <= 0.0) {
      return out;
    }
    out.diffuseIrradiance = EvaluateAreaQuadIrradiance(p, n, lum);
    if (computeSpec) {
      let uUnit = lum.axisU / max(1e-4, lum.paramU);
      let vUnit = lum.axisV / max(1e-4, lum.paramV);
      let denom = dot(reflDir, emitN);
      var mrp = lum.center;
      if (abs(denom) > 1e-4) {
        let tPlane = dot(lum.center - p, emitN) / denom;
        if (tPlane > 0.0) {
          let hitPlane = p + reflDir * tPlane - lum.center;
          let cu = clamp(dot(hitPlane, uUnit), -lum.paramU, lum.paramU);
          let cv = clamp(dot(hitPlane, vUnit), -lum.paramV, lum.paramV);
          mrp = lum.center + uUnit * cu + vUnit * cv;
        } else {
          let toC = p - lum.center;
          mrp = lum.center + uUnit * clamp(dot(toC, uUnit), -lum.paramU, lum.paramU) + vUnit * clamp(dot(toC, vUnit), -lum.paramV, lum.paramV);
        }
      }
      let toMrp = mrp - p;
      let distSq = max(0.04, dot(toMrp, toMrp));
      specDir = toMrp * inverseSqrt(distSq);
      let emitCos = select(max(0.0, dot(-specDir, emitN)), abs(dot(-specDir, emitN)), lum.extra > 0.5);
      let solidAngle = clamp((4.0 * lum.paramU * lum.paramV * emitCos) / distSq, 0.0, 2.0);
      specLi = lum.radiance * solidAngle;
      specAngularRadius = clamp(sqrt(solidAngle * INV_PI), 0.02, 0.85);
    }
  } else if (lum.category == 2u) {
    let range = lum.paramV;
    let toC = lum.center - p;
    let dCenter = length(toC);
    if (dCenter < range) {
      let a = lum.center - lum.axisU;
      let b = lum.center + lum.axisU;
      let ab = b - a;
      let abLenSq = max(1e-5, dot(ab, ab));
      let abLen = sqrt(abLenSq);

      var tubeIrr = vec3f(0.0);
      let weights = vec3f(0.2777778, 0.4444444, 0.2777778);
      let nodes   = vec3f(-0.7745967, 0.0, 0.7745967);
      for (var g = 0u; g < 3u; g += 1u) {
        let gp = lum.center + lum.axisU * nodes[g];
        let gv = gp - p;
        let gdSq = max(0.04, dot(gv, gv));
        let gDir = gv * inverseSqrt(gdSq);
        let nDotL = max(0.0, dot(n, gDir));
        let emitFace = clamp(0.35 + 0.65 * max(0.0, dot(-gDir, lum.axisV)), 0.0, 1.0);
        tubeIrr += lum.radiance * (weights[g] * nDotL * emitFace * (2.0 * abLen * lum.paramU * 2.2) / gdSq);
      }
      let win = pow(clamp(1.0 - pow(dCenter / range, 4.0), 0.0, 1.0), 2.0);
      out.diffuseIrradiance = tubeIrr * win;

      if (computeSpec) {
        let l0 = a - p;
        let ld = ab;
        let rDotLd = dot(reflDir, ld);
        let denomT = abLenSq - rDotLd * rDotLd;
        let numT = dot(l0, reflDir) * rDotLd - dot(l0, ld);
        let tSpec = clamp(numT / max(1e-5, denomT), 0.0, 1.0);
        let qSpec = a + ld * tSpec;
        let sv = qSpec - p;
        let sdSq = max(0.04, dot(sv, sv));
        specDir = sv * inverseSqrt(sdSq);
        let emitFace = clamp(0.35 + 0.65 * max(0.0, dot(-specDir, lum.axisV)), 0.0, 1.0);
        let tubeSolid = clamp((2.0 * abLen * lum.paramU * 2.0 * emitFace) / sdSq, 0.0, 1.4);
        specLi = lum.radiance * (tubeSolid * win);
        specAngularRadius = clamp(sqrt(tubeSolid * INV_PI), 0.02, 0.65);
      }
    }
  } else if (lum.category == 3u) {
    let sunDir = normalize(lum.axisV);
    let nDotL = max(0.0, dot(n, sunDir));
    out.diffuseIrradiance = lum.radiance * nDotL;
    if (computeSpec && nDotL > 0.0) {
      specDir = sunDir;
      specLi  = lum.radiance;
      specAngularRadius = clamp(lum.paramU, 0.008, 0.12);
    }
  } else {
    let toLamp = lum.center - p;
    let rangeSq = lum.paramV * lum.paramV;
    let distSq = max(0.04, dot(toLamp, toLamp));
    if (distSq < rangeSq) {
      let dist = sqrt(distSq);
      let lDir = toLamp / dist;
      let outDir = -lDir;
      let cosPolar = clamp(dot(outDir, lum.axisV), -1.0, 1.0);
      // Fast forward-hemisphere cone cull before acos/atan2/IES gather
      if (cosPolar > -0.05) {
        let nDotL = max(0.0, dot(n, lDir));
        if (nDotL > 0.0 || computeSpec) {
          let theta = acos(cosPolar);
          let bitan = cross(lum.axisV, lum.axisU);
          let phi = atan2(dot(outDir, bitan), dot(outDir, lum.axisU));
          let candela = SampleIesCandela(u32(lum.extra + 0.5), theta, select(phi + TAU, phi, phi >= 0.0));
          let win = pow(clamp(1.0 - pow(dist / lum.paramV, 4.0), 0.0, 1.0), 2.0);
          let li = lum.radiance * (candela * win / distSq);
          out.diffuseIrradiance = li * nDotL;
          if (computeSpec) {
            specDir = lDir;
            specLi  = li;
            specAngularRadius = clamp(lum.paramU / max(0.35, dist), 0.015, 0.35);
          }
        }
      }
    }
  }

  if (computeSpec && max(specLi.x, max(specLi.y, specLi.z)) > 1e-5) {
    let nDotL = max(0.0, dot(n, specDir));
    let nDotV = max(1e-4, dot(n, v));
    if (nDotL > 0.0) {
      let h = normalize(v + specDir);
      let nDotH = max(0.0, dot(n, h));
      let vDotH = max(0.0, dot(v, h));

      let dielecF0 = pow((mat.ior - 1.0) / (mat.ior + 1.0), 2.0) * mat.specWeight;
      let f0 = mix(vec3f(dielecF0), mat.albedo, mat.metalness);

      // Karis Representative-Point Area GGX Normalization (strictly bounded radiance even as roughness -> 0!)
      let alpha = max(0.035, mat.roughness * mat.roughness);
      let alphaPrime = clamp(alpha + specAngularRadius * 0.55, 0.035, 1.0);
      let areaNorm = (alpha * alpha) / (alphaPrime * alphaPrime);
      let D = D_GGX(nDotH, alphaPrime) * areaNorm;
      let Vis = V_SmithGGXCorrelatedFast(nDotV, nDotL, alpha);
      let F = F_Schlick(vDotH, f0);
      var brdfSpec = F * (D * Vis * nDotL);

      if (mat.coatWeight > 0.01) {
        let alphaC = max(0.03, mat.coatRoughness * mat.coatRoughness);
        let alphaCPrime = clamp(alphaC + specAngularRadius * 0.55, 0.03, 1.0);
        let areaNormC = (alphaC * alphaC) / (alphaCPrime * alphaCPrime);
        let Dc = D_GGX(nDotH, alphaCPrime) * areaNormC;
        let Vc = V_SmithGGXCorrelatedFast(nDotV, nDotL, alphaC);
        let Fc = F_Schlick(vDotH, vec3f(0.04)) * mat.coatWeight;
        brdfSpec = brdfSpec * (vec3f(1.0) - Fc) + Fc * (Dc * Vc * nDotL);
      }
      out.specularRadiance = min(vec3f(14.0), specLi * brdfSpec);
    }
  }

  let lumaDiff = dot(out.diffuseIrradiance, vec3f(0.2126, 0.7152, 0.0722));
  let lumaSpec = dot(out.specularRadiance,  vec3f(0.2126, 0.7152, 0.0722));
  out.importance = lumaDiff + lumaSpec * 0.85;
  return out;
}

struct EmitterSamplePoint {
  worldPos     : vec3f,
  sourceRadius : f32,
};

fn SampleLuminairePhysicalPoint(lum: LuminaireData, xi: vec2f, softnessScale: f32) -> EmitterSamplePoint {
  var out : EmitterSamplePoint;
  let s = clamp(softnessScale, 0.1, 2.0);
  if (lum.category == 0u) {
    let su = (xi.x * 2.0 - 1.0) * min(1.0, s);
    let sv = (xi.y * 2.0 - 1.0) * min(1.0, s);
    out.worldPos = lum.center + lum.axisU * su + lum.axisV * sv;
    out.sourceRadius = length(vec2f(lum.paramU, lum.paramV)) * 0.5 * s;
  } else if (lum.category == 2u) {
    let su = (xi.x * 2.0 - 1.0) * min(1.0, s);
    let perp = normalize(cross(lum.axisU, lum.axisV) + vec3f(1e-5, 0.0, 0.0));
    let sv = (xi.y * 2.0 - 1.0) * lum.paramU * s;
    out.worldPos = lum.center + lum.axisU * su + perp * sv;
    out.sourceRadius = max(lum.paramU, length(lum.axisU) * 0.45) * s;
  } else if (lum.category == 3u) {
    let r = sqrt(xi.x) * lum.paramU * lum.paramV * s;
    let phi = TAU * xi.y;
    let basis = BuildOrthonormalBasis(lum.axisV);
    out.worldPos = lum.center + (basis[0] * cos(phi) + basis[1] * sin(phi)) * r;
    out.sourceRadius = 0.085 * s;
  } else {
    let r = sqrt(xi.x) * lum.paramU * s;
    let phi = TAU * xi.y;
    let basis = BuildOrthonormalBasis(lum.axisV);
    out.worldPos = lum.center + (basis[0] * cos(phi) + basis[1] * sin(phi)) * r;
    out.sourceRadius = lum.paramU * s;
  }
  return out;
}

/*------------------------------------------------------------------------------------------------------------------------------------
  FOREST SOUNDSTAGE: PURE PHOTOGRAPHIC LED FOREST WALL + CELESTIAL-STYLE LOCALIZED FOG & GODRAY SHAFTS
------------------------------------------------------------------------------------------------------------------------------------*/
fn ForestNoise3(p: vec3f) -> f32 {
  let fl = floor(p);
  let fr = fract(p);
  let u = fr * fr * (3.0 - 2.0 * fr);
  let n00 = MaritimeHash21(fl.xz + fl.y * vec2f(37.0, 17.0));
  let n10 = MaritimeHash21(fl.xz + vec2f(1.0, 0.0) + fl.y * vec2f(37.0, 17.0));
  let n01 = MaritimeHash21(fl.xz + vec2f(0.0, 1.0) + fl.y * vec2f(37.0, 17.0));
  let n11 = MaritimeHash21(fl.xz + vec2f(1.0, 1.0) + fl.y * vec2f(37.0, 17.0));
  let m00 = MaritimeHash21(fl.xz + (fl.y + 1.0) * vec2f(37.0, 17.0));
  let m10 = MaritimeHash21(fl.xz + vec2f(1.0, 0.0) + (fl.y + 1.0) * vec2f(37.0, 17.0));
  let m01 = MaritimeHash21(fl.xz + vec2f(0.0, 1.0) + (fl.y + 1.0) * vec2f(37.0, 17.0));
  let m11 = MaritimeHash21(fl.xz + vec2f(1.0, 1.0) + (fl.y + 1.0) * vec2f(37.0, 17.0));
  let a = mix(mix(n00, n10, u.x), mix(n01, n11, u.x), u.y);
  let b = mix(mix(m00, m10, u.x), mix(m01, m11, u.x), u.y);
  return mix(a, b, u.z);
}

fn ForestFbm3(p: vec3f) -> f32 {
  return ForestNoise3(p) * 0.56 + ForestNoise3(p * 2.13 + vec3f(2.3, 4.7, 1.1)) * 0.30 + ForestNoise3(p * 4.35 + vec3f(6.1, 0.9, 3.8)) * 0.14;
}

fn ForestLedWallUv(worldPos: vec3f) -> vec2f {
  let u = clamp((worldPos.x + 6.2) / 12.4, 0.001, 0.999);
  let v = clamp(1.0 - (worldPos.y - 0.08) / 6.2, 0.001, 0.999);
  return vec2f(u, v);
}

fn EvaluateForestLedWallFromSample(texSrgb: vec3f) -> vec3f {
  // Pure photographic forest backdrop with zero baked fog or light shafts
  return pow(max(texSrgb, vec3f(0.0)), vec3f(2.2)) * 1.38;
}

// Celestial-style bounded ellipsoidal local fog volume density (strictly zero outside volume!)
fn EvaluateLocalStageFogEllipsoid(p: vec3f, center: vec3f, halfExt: vec3f, densityScale: f32, edgeSoft: f32, timeSec: f32, windVel: vec3f) -> f32 {
  let u = (p - center) / max(halfExt, vec3f(0.1));
  let d = length(u);
  if (d >= 1.0) {
    return 0.0;
  }
  let margin = 1.0 - d;
  let mask = pow(smoothstep(0.0, 1.0, margin), mix(0.65, 2.2, edgeSoft));
  let heightNorm = clamp(0.5 * (u.y + 1.0), 0.0, 1.0);

  // Wind-advected billowing curl noise + cold-pool vertical settling
  var advP = p - windVel * timeSec;
  let swirl = ForestNoise3(advP * 0.55 + vec3f(timeSec * 0.08, 0.0, -timeSec * 0.06));
  advP += vec3f(swirl - 0.5, (swirl - 0.5) * 0.25, 0.5 - swirl) * 0.95;
  let n = ForestFbm3(advP * 0.85 + vec3f(0.0, timeSec * 0.04, 0.0));
  let hetero = smoothstep(0.22, 0.82, n) * 1.45;
  let grav = 1.0 - 0.52 * heightNorm;
  return densityScale * mask * hetero * grav;
}

fn EvaluateForestStageVolumetrics(camPos: vec3f, rayDir: vec3f, maxDist: f32, bnJitter: f32) -> vec4f {
  // Strictly localized stage bounding box around the moss glade, cars, fog machine plume, and light cones
  let boxMin = vec3f(-6.2, -0.05, -5.2);
  let boxMax = vec3f( 6.2,  4.85,  4.8);
  let invD = 1.0 / select(rayDir, vec3f(1e-6), abs(rayDir) < vec3f(1e-6));
  let t0 = (boxMin - camPos) * invD;
  let t1 = (boxMax - camPos) * invD;
  let tNear = max(0.08, max(min(t0.x, t1.x), max(min(t0.y, t1.y), min(t0.z, t1.z))));
  let tFar  = min(maxDist, min(max(t0.x, t1.x), min(max(t0.y, t1.y), max(t0.z, t1.z))));
  if (tFar <= tNear + 0.04) {
    return vec4f(0.0, 0.0, 0.0, 1.0);
  }

  let isGlade = IsForestGladeVariant();
  let t = uFrame.CameraPosAndTime.w;
  let steps : u32 = 16u;
  let segLen = tFar - tNear;
  let stepLen = segLen / f32(steps);

  // Studio lights projecting real BVH4-shadowed volumetric godrays into the localized fog
  let sunDir = normalize(select(vec3f(0.28, 0.62, -0.73), vec3f(-0.20, 0.68, -0.70), isGlade));
  let keySpotPos = vec3f(-4.40, 1.56, 0.90);
  let keyAimDir  = normalize(vec3f(0.35, 0.88, -0.35) - keySpotPos);
  let rimSpotPos = vec3f( 4.60, 1.62, -2.05);
  let rimAimDir  = normalize(vec3f(0.35, 0.88, -0.35) - rimSpotPos);

  let sunCos = dot(rayDir, sunDir);
  let hgSun = (1.0 - 0.66 * 0.66) / (4.0 * PI * pow(max(0.06, 1.0 + 0.66 * 0.66 - 2.0 * 0.66 * sunCos), 1.5));
  let keyCos = dot(rayDir, -keyAimDir);
  let hgKey = (1.0 - 0.62 * 0.62) / (4.0 * PI * pow(max(0.08, 1.0 + 0.62 * 0.62 - 2.0 * 0.62 * keyCos), 1.5));

  var accumLight = vec3f(0.0);
  var transmittance : f32 = 1.0;

  let fogTint  = select(vec3f(0.32, 0.36, 0.31), vec3f(0.26, 0.38, 0.32), isGlade);
  let keyTint  = select(vec3f(1.55, 1.12, 0.62), vec3f(1.38, 1.18, 0.78), isGlade);
  let rimTint  = select(vec3f(1.45, 0.96, 0.52), vec3f(0.88, 1.25, 0.86), isGlade);
  let sunTint  = select(vec3f(1.35, 1.12, 0.72), vec3f(0.82, 1.22, 0.88), isGlade);

  for (var i = 0u; i < steps; i += 1u) {
    let dist = tNear + (f32(i) + 0.15 + 0.72 * bnJitter) * stepLen;
    let p = camPos + rayDir * dist;

    // 1. Localized bounded Celestial-style fog banks ONLY over the moss glade + StageFogMachine plume
    let rhoGlade = EvaluateLocalStageFogEllipsoid(
      p,
      vec3f(0.05, 0.42, 0.05),
      vec3f(5.15, 0.92, 4.25),
      0.32,
      0.72,
      t,
      vec3f(-0.32, 0.03, -0.22)
    );
    let rhoPlume = EvaluateLocalStageFogEllipsoid(
      p,
      vec3f(0.32, 0.44, 1.65),
      vec3f(2.45, 0.78, 2.55),
      0.44,
      0.58,
      t,
      vec3f(-0.18, 0.08, -0.88)
    );
    let rhoShaftPocket = EvaluateLocalStageFogEllipsoid(
      p,
      vec3f(0.0, 1.65, -0.35),
      vec3f(4.65, 2.25, 3.85),
      0.036,
      0.85,
      t,
      vec3f(-0.18, 0.04, -0.10)
    );
    let fogDensity = rhoGlade + rhoPlume + rhoShaftPocket;

    // 2. Real BVH4-occluded volumetric godray shafts cutting through the localized fog & stage air
    var beamScatter = vec3f(0.0);
    if (fogDensity > 0.002 || (p.y > 0.05 && p.y < 4.5 && abs(p.x) < 5.5)) {
      let shSun = TraceShadowTransmittance(p, sunDir, 0.08, 12.0);
      if (shSun.transmittance.x > 0.02) {
        let gobo = 0.55 + 0.45 * sin(p.x * 2.6 + p.z * 1.4 + 1.2 * ForestNoise3(p * 0.65));
        beamScatter += sunTint * (0.28 + 1.65 * hgSun) * shSun.transmittance.x * gobo * (0.018 + fogDensity * 1.35);
      }

      // Key Sun Fresnel spotlight cone casting crisp car/fern godrays
      let toKey = keySpotPos - p;
      let keyDist = length(toKey);
      let keyDir = toKey / max(1e-4, keyDist);
      let spotCone = smoothstep(0.56, 0.94, dot(-keyDir, keyAimDir));
      if (spotCone > 0.02 && keyDist < 11.5) {
        let shKey = TraceShadowTransmittance(p, keyDir, 0.06, keyDist - 0.12);
        if (shKey.transmittance.x > 0.02) {
          let falloff = 1.0 / (1.0 + 0.10 * keyDist * keyDist);
          beamScatter += keyTint * spotCone * shKey.transmittance.x * falloff * (0.35 + 1.15 * hgKey) * (0.042 + fogDensity * 3.8);
        }
      }

      // Warm Ellipsoidal Backlight cone casting rim shafts across the hood/spoilers & moss log
      let toRim = rimSpotPos - p;
      let rimDist = length(toRim);
      let rimDir = toRim / max(1e-4, rimDist);
      let rimCone = smoothstep(0.58, 0.95, dot(-rimDir, rimAimDir));
      if (rimCone > 0.02 && rimDist < 11.5) {
        let shRim = TraceShadowTransmittance(p, rimDir, 0.06, rimDist - 0.12);
        if (shRim.transmittance.x > 0.02) {
          let falloff = 1.0 / (1.0 + 0.11 * rimDist * rimDist);
          beamScatter += rimTint * rimCone * shRim.transmittance.x * falloff * (0.036 + fogDensity * 3.2);
        }
      }
    }

    let stepScatter = (fogTint * fogDensity * 0.34 + beamScatter) * stepLen;
    accumLight += transmittance * stepScatter;
    transmittance *= exp(-fogDensity * stepLen * 0.85);
    if (transmittance < 0.06) {
      break;
    }
  }
  return vec4f(accumLight, transmittance);
}

