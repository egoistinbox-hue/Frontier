/*====================================================================================================================================
                                                     FORESTLEAFPARTICLES.WGSL
====================================================================================================================================*/
// Hardware-rasterized 3D curled/fluttering botanical leaves driven by Frontier's leaves.ParticleSpace wind-fan simulation.
// Renders directly into ResolvedHdr (`rgba16float`) using `tGBufNormDep.w` linear depth occlusion prior to AgX DisplayPresent.

struct FrameUniforms {
  ViewProj          : mat4x4f,
  PrevViewProj      : mat4x4f,
  InvViewProj       : mat4x4f,
  CameraPosAndTime  : vec4f,
  ViewportAndFrame  : vec4u,
  BvhAndLightMeta   : vec4u,
  TreeAndIesMeta    : vec4u,
  Cascade0Min       : vec4f,
  Cascade0InvCell   : vec4f,
  Cascade1Min       : vec4f,
  Cascade1InvCell   : vec4f,
  SkyTopAndExposure : vec4f,
  SkyGroundAndFlags : vec4f,
  QualityKnobs      : vec4f,
  GiTraceKnobs      : vec4f,
};

@group(0) @binding(0) var<uniform> uFrame : FrameUniforms;
@group(0) @binding(1) var<storage, read> sLeafParticles : array<vec4f>;
@group(0) @binding(2) var tGBufNormDep : texture_2d<f32>;

struct VsOut {
  @builtin(position) clipPos : vec4f,
  @location(0) leafUv        : vec2f,
  @location(1) worldNormal   : vec3f,
  @location(2) worldPos      : vec3f,
  @location(3) tintMix       : f32,
};

fn LeafRotateEuler(v: vec3f, yaw: f32, pitch: f32, roll: f32) -> vec3f {
  let cy = cos(yaw);   let sy = sin(yaw);
  let cp = cos(pitch); let sp = sin(pitch);
  let cr = cos(roll);  let sr = sin(roll);
  // Roll around Z
  let x1 = v.x * cr - v.y * sr;
  let y1 = v.x * sr + v.y * cr;
  let z1 = v.z;
  // Pitch around X
  let y2 = y1 * cp - z1 * sp;
  let z2 = y1 * sp + z1 * cp;
  // Yaw around Y
  let x3 = x1 * cy + z2 * sy;
  let z3 = -x1 * sy + z2 * cy;
  return vec3f(x3, y2, z3);
}

@vertex
fn vsMain(@builtin(vertex_index) vid: u32, @builtin(instance_index) iid: u32) -> VsOut {
  // 2 triangles forming a folded/quad leaf card in local XZ (u in [-1..1], v in [-1..1])
  var uvs = array<vec2f, 6>(
    vec2f(-1.0, -1.0),
    vec2f( 1.0, -1.0),
    vec2f( 1.0,  1.0),
    vec2f(-1.0, -1.0),
    vec2f( 1.0,  1.0),
    vec2f(-1.0,  1.0)
  );
  let uv = uvs[vid];

  let p0 = sLeafParticles[iid * 2u + 0u];
  let p1 = sLeafParticles[iid * 2u + 1u];
  let center = p0.xyz;
  let scale  = p0.w;

  // Natural botanical camber + midrib V-fold
  let camberY = (0.14 * (1.0 - uv.y * uv.y) - 0.16 * abs(uv.x)) * scale;
  let localP = vec3f(uv.x * scale * 0.62, camberY, uv.y * scale);
  let localN = normalize(vec3f(-uv.x * 0.25, 1.0, -uv.y * 0.18));

  let worldOff = LeafRotateEuler(localP, p1.x, p1.y, p1.z);
  let worldN   = normalize(LeafRotateEuler(localN, p1.x, p1.y, p1.z));
  let worldPos = center + worldOff;

  var out : VsOut;
  out.clipPos     = uFrame.ViewProj * vec4f(worldPos, 1.0);
  out.leafUv      = uv;
  out.worldNormal = worldN;
  out.worldPos    = worldPos;
  out.tintMix     = p1.w;
  return out;
}

@fragment
fn fsMain(in: VsOut, @builtin(front_facing) isFront: bool) -> @location(0) vec4f {
  let dims = vec2i(textureDimensions(tGBufNormDep));
  let px   = clamp(vec2i(in.clipPos.xy), vec2i(0), dims - vec2i(1));
  let sceneClipW = textureLoad(tGBufNormDep, px, 0).w;
  let leafClipW  = 1.0 / max(1e-6, in.clipPos.w);
  if (sceneClipW > 0.0 && sceneClipW < 1e5 && leafClipW >= sceneClipW) {
    discard;
  }

  // Organic pointed ovate botanical leaf silhouette in UV [-1..1]
  let lx = in.leafUv.x;
  let ly = in.leafUv.y;
  let bladeCurve = sin(clamp((ly * 0.5 + 0.5), 0.0, 1.0) * 3.14159265);
  let halfWidth  = pow(max(0.0, bladeCurve), 0.68) * 0.88;
  // Subtle natural leaf margin serration
  let serr = 1.0 - 0.08 * (0.5 + 0.5 * sin(ly * 22.0));
  let distEdge = abs(lx) - halfWidth * serr;
  let stemMask = step(abs(lx), 0.055) * step(ly, -0.78) * step(-1.0, ly);
  if (distEdge > 0.0 && stemMask < 0.5) {
    discard;
  }

  let flagsMask = u32(uFrame.SkyGroundAndFlags.w + 0.5);
  let isGlade   = (flagsMask & 32u) != 0u;

  // Foliage palette drawn from leaves.ParticleSpace (emerald forest leaf, olive moss leaf, warm golden leaf & stage-1 blossom petal)
  let colGreen  = vec3f(0.14, 0.34, 0.08);
  let colOlive  = vec3f(0.28, 0.44, 0.11);
  let colGold   = vec3f(0.62, 0.34, 0.07);
  let colBlossom = vec3f(0.84, 0.46, 0.56);

  var albedo = mix(colGreen, colOlive, clamp(in.tintMix * 2.0, 0.0, 1.0));
  if (in.tintMix > 0.52) {
    let warmT = (in.tintMix - 0.52) / 0.48;
    albedo = mix(colOlive, select(colGold, colBlossom, !isGlade && in.tintMix > 0.86), warmT);
  }

  // Midrib & lateral leaf venation detail
  let midrib = exp(-abs(lx) * 18.0) * 0.25;
  let lateralVein = exp(-abs(sin((ly - abs(lx) * 0.55) * 14.0)) * 6.0) * 0.12;
  albedo *= (1.0 - midrib * 0.25 + lateralVein);

  let n = select(-normalize(in.worldNormal), normalize(in.worldNormal), isFront);
  let keyDir = normalize(vec3f(-0.45, 0.78, 0.42));
  let rimDir = normalize(vec3f(0.35, 0.45, -0.82));
  let ndl = max(0.18, abs(dot(n, keyDir)) * 0.85);
  let translucency = pow(max(0.0, dot(normalize(in.worldPos - uFrame.CameraPosAndTime.xyz), rimDir)), 2.5) * 0.55;

  let lit = albedo * (vec3f(0.32, 0.42, 0.26) + vec3f(1.35, 1.24, 0.98) * ndl)
          + albedo * select(vec3f(1.3, 1.05, 0.65), vec3f(0.75, 1.25, 0.82), isGlade) * translucency;

  return vec4f(lit, 1.0);
}
