/*====================================================================================================================================
                                                        VISIBILITYGBUFFER.WGSL
====================================================================================================================================*/
// Hardware raster primary visibility G-Buffer pass (exact 32 bytes/pixel MRT within WebGPU baseline limits):
//   @location(0) PosAndMat      : rgba32float (16B) -> (WorldPos.xyz, bitcast<f32>(ResolvedMatSlot | (InstanceIdx << 16)))
//   @location(1) NormAndDepth   : rgba16float  (8B) -> (ShadingNormal.xyz, LinearCamDist)
//   @location(2) GeomNormRough  : rgba16float  (8B) -> (GeometricNormal.xyz, Roughness)

// Expects CommonMathBvh4.wgsl prepended (provides uFrame, sSceneBvh, sSceneTriangles, sMaterialsAndLights).

struct VsIn {
  @location(0) posAndSlot   : vec4f,
  @location(1) normAndAlign : vec4f,
  @builtin(instance_index) instanceIdx : u32,
};

struct VsOut {
  @builtin(position) clipPos : vec4f,
  @location(0) worldPos      : vec3f,
  @location(1) worldNormal   : vec3f,
  @location(2) @interpolate(flat) packedMeta : u32,
};

@vertex
fn vsMain(in: VsIn) -> VsOut {
  let inst = LoadInstanceRecord(in.instanceIdx);
  let scaled = in.posAndSlot.xyz * inst.scale;
  var worldPos = inst.translation + vec3f(
    dot(inst.rotRow0, scaled),
    dot(inst.rotRow1, scaled),
    dot(inst.rotRow2, scaled)
  );
  var wn = ObjectNormalToWorld(in.normAndAlign.xyz, inst);

  var rawSlot = u32(in.posAndSlot.w + 0.5);
  if (rawSlot == VEHICLE_PAINT_SENTINEL) {
    rawSlot = inst.paintSlot;
  } else if (rawSlot == VEHICLE_CALIPER_SENTINEL) {
    rawSlot = inst.caliperSlot;
  }

  let mat = LoadMaterial(rawSlot);
  if ((mat.flags & MAT_FLAG_OCEAN_WATER) != 0u) {
    let time = uFrame.CameraPosAndTime.w;
    let camDist = length(uFrame.CameraPosAndTime.xyz - worldPos);
    let disp = ComputeOceanWaveDisplacement(worldPos.xz, time, camDist);
    worldPos = vec3f(worldPos.x + disp.x, MARITIME_OCEAN_Y + disp.y, worldPos.z + disp.z);
    wn = ComputeMaritimeOceanState(worldPos.xz, time, camDist).normal;
  } else if ((mat.flags & MAT_FLAG_SKYDOME) == 0u && IsMaritimeEnv()) {
    let pose = uFrame.Cascade0Min.xyz;
    worldPos = ShipLocalToWorldPos(worldPos, pose.x, pose.y, pose.z);
    wn = ShipRotateLocalToWorld(wn, pose.y, pose.z);
  } else if (IsForestStageEnv() && rawSlot >= 53u && rawSlot <= 55u) {
    // Wind-blown swaying 3D ferns (stem bases anchored in moss, tips flutter in fan breeze)
    let time = uFrame.CameraPosAndTime.w;
    let bend = smoothstep(0.08, 0.72, worldPos.y);
    let phase = worldPos.x * 1.45 + worldPos.z * 1.75;
    let gust = 0.65 + 0.35 * sin(time * 1.45 + worldPos.x * 0.42 - worldPos.z * 0.38);
    let sway1 = sin(time * 4.6 + phase) * 0.058 * gust;
    let sway2 = sin(time * 10.4 + phase * 1.85 + worldPos.y * 3.2) * 0.022;
    let windDir = normalize(vec2f(-0.36, -0.88) + 0.24 * vec2f(cos(phase * 0.75 + time * 0.8), sin(phase * 0.65)));
    worldPos.x += (windDir.x * sway1 + sway2 * 0.65) * bend;
    worldPos.z += (windDir.y * sway1 - sway2 * 0.45) * bend;
    worldPos.y -= abs(sway1) * 0.24 * bend;
    wn = normalize(wn + vec3f(windDir.x * sway1 * 1.6, 0.0, windDir.y * sway1 * 1.6) * bend);
  }

  var out : VsOut;
  out.clipPos     = uFrame.ViewProj * vec4f(worldPos, 1.0);
  out.worldPos    = worldPos;
  out.worldNormal = wn;
  out.packedMeta  = (rawSlot & 0xffffu) | ((in.instanceIdx & 0xffffu) << 16u);
  return out;
}

struct FsOut {
  @location(0) posAndMat     : vec4f,
  @location(1) normAndDepth  : vec4f,
  @location(2) geomNormRough : vec4f,
};

@fragment
fn fsMain(in: VsOut, @builtin(front_facing) isFront: bool) -> FsOut {
  let dpdxPos = dpdx(in.worldPos);
  let dpdyPos = dpdy(in.worldPos);
  // In WebGPU framebuffer Y-down screen coordinates, cross(dpdy, dpdx) points outward towards the camera
  var geomN = normalize(cross(dpdyPos, dpdxPos));
  let toCam = uFrame.CameraPosAndTime.xyz - in.worldPos;
  let camDist = length(toCam);
  let viewDir = toCam / max(1e-5, camDist);

  if (dot(geomN, viewDir) < 0.0) {
    geomN = -geomN;
  }

  var shadeN = normalize(in.worldNormal);
  if (!isFront || dot(shadeN, geomN) < -0.15) {
    shadeN = -shadeN;
  }
  // Clamp grazing shading normal horizon so shadow rays never dip beneath the geometric triangle
  if (dot(shadeN, viewDir) < 0.02) {
    shadeN = normalize(mix(shadeN, geomN, 0.55));
  }

  let slot = in.packedMeta & 0xffffu;
  let mat  = LoadMaterial(slot);
  // Store exact linear clip-space W (1.0 / in.clipPos.w == (ViewProj * vec4f(worldPos, 1.0)).w)
  // so PrevViewProj reprojection matches tPrevNormDep.w with 0.0% camera-motion rejection!
  let clipW = 1.0 / max(1e-6, in.clipPos.w);

  var out : FsOut;
  out.posAndMat     = vec4f(in.worldPos, bitcast<f32>(in.packedMeta));
  out.normAndDepth  = vec4f(shadeN, clipW);
  out.geomNormRough = vec4f(geomN, mat.roughness);
  return out;
}
