/*============================================================================================================================================
                                                      FLUIDVOLUMEMARCHCOMPUTE.SLANG
============================================================================================================================================*/
// Half-resolution, AABB-clipped, SurfelGi G-Buffer depth-occluded volumetric raymarch for Frontier's existing
// FluidVulkanGpuExecutor (MacCormack + vorticity + infinite rolling grid).
// Brings VehicleHmiPrototype's visual realism & speed directly onto Frontier's fluid solver:
//   - Exact SurfelPrimaryCameraRay parity + 2x2 min-depth occlusion against GBufPosMat (smoke stays behind the car!)
//   - Zero nested shadow rays: reads pre-integrated ImgSunLight (sunT, zenithT, fireGlow) in 1 tap
//   - 3-octave Wrenninge multiple scattering + dual-lobe Henyey-Greenstein + powder darkening
//   - 32^3 periodic Value+Worley sub-cell edge erosion for billowy drifting rubber clouds
//   - Helland blackbody fire emission + fire-lit smoke scattering -> linear HDR (inScatter.rgb, transmittance)

import FluidVolumeAccess;

/// Matches C++ FluidVolumeMarchUniformBlock byte-for-byte (368 bytes, 16-byte aligned).
public struct FluidVolumeMarchUniformBlock
{
    public FluidVolumeUniformBlock Volume;                 // 160 B (Fluid Y-Up grid)
    public float4                  CamOriginFovTan;        // xyz = camera world origin (Z-Up), w = tan(fovY * 0.5)
    public float4                  CamRightAspect;         // xyz = camera right (Z-Up), w = aspect (fullW / fullH)
    public float4                  CamUpNear;              // xyz = camera up (Z-Up), w = nearClip
    public float4                  CamForwardFar;          // xyz = camera forward (Z-Up), w = farClip
    public uint4                   DimsFrameGBuf;          // x = fullW, y = fullH, z = frameIndex, w = depth source (0 none, 1 texture, 2 buffers)
    public uint4                   LightGridSteps;         // xyz = half-res light grid cells, w = marchSteps
    public float4                  SunDirIntensity;        // xyz = normalized sun dir (Y-Up), w = sunIntensity
    public float4                  SunColorAnisotropy;     // xyz = sun RGB, w = anisotropy g
    public float4                  AlbedoDensityScale;     // xyz = smoke albedo, w = densityScale
    public float4                  AmbientAbsorption;      // xyz = ambient sky RGB, w = absorption
    public float4                  FireParams;             // x = fireIntensity, y = fireThreshold, z = fireSoftness, w = fireLightStrength
    public float4                  DetailGroundTime;       // x = detailStrength, y = detailFreq, z = groundHeightYUp, w = simTimeSec
    public float4                  ExposureOpacity;        // x = exposure, y = fireOpacity, z = multiScatterGain, w = unused
};

[[vk::binding(0, 0)]] ConstantBuffer<FluidVolumeMarchUniformBlock> uParams;
[[vk::binding(1, 0)]] Texture3D<float4>                            gState;
[[vk::binding(2, 0)]] Texture3D<float4>                            gSunLight;
[[vk::binding(3, 0)]] SamplerState                                 gLinearClamp;
[[vk::binding(4, 0)]] Texture2D<float4>                            gGBufPosMat; // Full-res SurfelGi RGBA32F (xyz=WorldPos Z-Up, w==0 sky)
[[vk::binding(5, 0)]] StructuredBuffer<int>                        bCoverage;   // [0..2]=minXYZ, [4..6]=maxXYZ in light-grid cells
[[vk::binding(6, 0)]] Texture3D<float4>                            gDetailNoise;
[[vk::binding(7, 0)]] SamplerState                                 gDetailRepeat;
[[vk::binding(8, 0)]] [format("rgba16f")] RWTexture2D<float4>      gMarchOut;   // Half-res linear HDR (inScatter.rgb, transmittance)

static const float kInvPi = 0.31830988618;

[[vk::binding(9, 0)]] StructuredBuffer<float4> WorldPositions;
[[vk::binding(10, 0)]] StructuredBuffer<float4> WorldNormals;

float4 LoadFluidOpaqueWorldPosition(int2 Pixel)
{
    if (uParams.DimsFrameGBuf.w == 2u)
    {
        uint Index = uint(Pixel.y) * uParams.DimsFrameGBuf.x + uint(Pixel.x);
        float4 Position = WorldPositions[Index];
        // Radiometric sky uses a negative position mask; opaque zero masks remain valid via normal.w's instance token.
        bool OpaqueHit = Position.w >= 0.0 && asuint(WorldNormals[Index].w) != 0u;
        return float4(Position.xyz, OpaqueHit ? 1.0 : 0.0);
    }
    return gGBufPosMat.Load(int3(Pixel, 0));
}

// Frontier Z-Up (X=fwd, Y=left, Z=up) -> Fluid Y-Up (X=fwd, Y=up, Z=-left)
float3 WorldZUpToFluidYUp(float3 zUp)
{
    return float3(zUp.x, zUp.z, -zUp.y);
}

float2 IntersectAabb(float3 origin, float3 dir, float3 boxMin, float3 boxMax)
{
    float3 safeDir = float3(
        (abs(dir.x) < 1.0e-5) ? 1.0e-5 : dir.x,
        (abs(dir.y) < 1.0e-5) ? 1.0e-5 : dir.y,
        (abs(dir.z) < 1.0e-5) ? 1.0e-5 : dir.z);
    float3 inv  = 1.0 / safeDir;
    float3 t0   = (boxMin - origin) * inv;
    float3 t1   = (boxMax - origin) * inv;
    float3 tmin = min(t0, t1);
    float3 tmax = max(t0, t1);
    return float2(max(max(tmin.x, tmin.y), tmin.z), min(min(tmax.x, tmax.y), tmax.z));
}

float HenyeyGreenstein(float cosTheta, float g)
{
    float g2 = g * g;
    return (1.0 - g2) * (0.25 * kInvPi) / max(1.0e-4, pow(max(1.0 + g2 - 2.0 * g * cosTheta, 1.0e-4), 1.5));
}

float DualLobePhase(float cosTheta, float g)
{
    return lerp(HenyeyGreenstein(cosTheta, -0.22), HenyeyGreenstein(cosTheta, g), 0.74) * (4.0 * 3.14159265);
}

// Helland Planckian blackbody (1000-6600 K) decoded to linear Rec.709
float3 ResolveBlackbodyColour(float tempK)
{
    float hecto = clamp(tempK, 1000.0, 6600.0) * 0.01;
    float green = clamp((99.4708025861 * log(hecto) - 161.1195681661) / 255.0, 0.0, 1.0);
    float blue  = (hecto <= 19.0)
        ? 0.0
        : clamp((138.5177312231 * log(max(hecto - 10.0, 1.0)) - 305.0447927307) / 255.0, 0.0, 1.0);
    return pow(float3(1.0, green, blue), float3(2.2, 2.2, 2.2));
}

float3 ResolveFluidFireRadiance(float fluidTemp)
{
    float threshold = max(uParams.FireParams.y, 0.05);
    float softness  = max(uParams.FireParams.z, 0.05);
    float norm      = clamp((fluidTemp - threshold) / softness, 0.0, 1.0);
    float tempK     = lerp(1250.0, 2950.0, norm);
    float r         = tempK / 1500.0;
    return ResolveBlackbodyColour(tempK) * (r * r * r * r) * (0.18 + 2.8 * norm * norm);
}

float StableIgnJitter(uint2 px, uint cycleIdx)
{
    uint h = (px.x * 1664525u) ^ (px.y * 1013904223u) ^ ((cycleIdx & 63u) * 374761393u);
    h ^= h >> 15u;
    h *= 2246822519u;
    h ^= h >> 13u;
    float r2 = frac(0.5 + float(px.x) * 0.7548776662 + float(px.y) * 0.5698402910 + float(cycleIdx & 63u) * 0.6180339887);
    return frac(r2 + float(h & 0x0000FFFFu) * (0.28 / 65535.0));
}

float4 SampleSunLightVolume(float3 worldPosYUp, float3 boxMin, float3 boxMax)
{
    float3 uvw = clamp((worldPosYUp - boxMin) / max(boxMax - boxMin, float3(1.0e-4, 1.0e-4, 1.0e-4)),
                       float3(0.0, 0.0, 0.0), float3(1.0, 1.0, 1.0));
    return gSunLight.SampleLevel(gLinearClamp, uvw, 0.0);
}

[shader("compute")]
[numthreads(8, 8, 1)]
void MarchFluidVolumeEntry(uint3 tid : SV_DispatchThreadID)
{
    uint fullW = max(uParams.DimsFrameGBuf.x, 1u);
    uint fullH = max(uParams.DimsFrameGBuf.y, 1u);
    uint halfW = max((fullW + 1u) >> 1u, 1u);
    uint halfH = max((fullH + 1u) >> 1u, 1u);
    if (tid.x >= halfW || tid.y >= halfH) return;

    // Early-out if Coverage AABB is empty (zero active smoke or fire)
    int3 covMin = int3(bCoverage[0], bCoverage[1], bCoverage[2]);
    int3 covMax = int3(bCoverage[4], bCoverage[5], bCoverage[6]);
    if (covMin.x > covMax.x || covMin.y > covMax.y || covMin.z > covMax.z)
    {
        gMarchOut[int2(tid.xy)] = float4(0.0, 0.0, 0.0, 1.0);
        return;
    }

    // Exact SurfelPrimaryCameraRay parity at the centre of the 2x2 full-res block
    float2 fullCenter = (float2(tid.xy) + 0.5) * 2.0;
    float  ndcX       = (fullCenter.x / float(fullW)) * 2.0 - 1.0;
    float  ndcY       = 1.0 - (fullCenter.y / float(fullH)) * 2.0;
    float  tanHalfFov = uParams.CamOriginFovTan.w;
    float  aspect     = uParams.CamRightAspect.w;
    float3 camOriginZ = uParams.CamOriginFovTan.xyz;
    float3 rayDirZ    = normalize(
        uParams.CamForwardFar.xyz +
        uParams.CamRightAspect.xyz * (ndcX * aspect * tanHalfFov) +
        uParams.CamUpNear.xyz      * (ndcY * tanHalfFov));

    // Minimum opaque depth across the 2x2 full-res G-Buffer block so smoke never bleeds in front of car fenders/wheels
    float sceneDepth = uParams.CamForwardFar.w;
    if (uParams.DimsFrameGBuf.w != 0u)
    {
        uint baseX = tid.x * 2u;
        uint baseY = tid.y * 2u;
        for (uint dy = 0u; dy < 2u; ++dy)
        {
            for (uint dx = 0u; dx < 2u; ++dx)
            {
                int2 sp = int2(min(baseX + dx, fullW - 1u), min(baseY + dy, fullH - 1u));
                float4 pm = LoadFluidOpaqueWorldPosition(sp);
                if (asuint(pm.w) != 0u)
                {
                    float d = length(pm.xyz - camOriginZ);
                    if (d > 0.05) sceneDepth = min(sceneDepth, d);
                }
            }
        }
    }
    else
    {
        // Fallback analytic ground plane (z = groundHeight) when SurfelGi G-Buffer is unavailable
        float groundZ = uParams.DetailGroundTime.z;
        if (rayDirZ.z < -1.0e-4)
        {
            float tFloor = (groundZ - camOriginZ.z) / rayDirZ.z;
            if (tFloor > 0.05) sceneDepth = min(sceneDepth, tFloor);
        }
    }

    // Transform camera ray to Fluid Y-Up space (exact rigid rotation -> distances identical!)
    float3 originY = WorldZUpToFluidYUp(camOriginZ);
    float3 dirY    = WorldZUpToFluidYUp(rayDirZ);

    float3 gridCentre = uParams.Volume.GridCentreCellSize.xyz;
    float3 halfExt    = GridHalf(uParams.Volume);
    float3 volMin     = gridCentre - halfExt;
    float3 volMax     = gridCentre + halfExt;

    // Tight world-space AABB from GPU atomic Coverage (padded by 1 light cell on each face for trilinear safety)
    float3 lightExtentF = float3(max(uParams.LightGridSteps.xyz, uint3(1u, 1u, 1u)));
    float3 minUvw       = clamp((float3(covMin) - 3.0) / lightExtentF, float3(0.0, 0.0, 0.0), float3(1.0, 1.0, 1.0));
    float3 maxUvw       = clamp((float3(covMax) + 4.0) / lightExtentF, float3(0.0, 0.0, 0.0), float3(1.0, 1.0, 1.0));
    float3 activeMin    = lerp(volMin, volMax, minUvw);
    float3 activeMax    = lerp(volMin, volMax, maxUvw);

    float2 span  = IntersectAabb(originY, dirY, activeMin, activeMax);
    float  tNear = max(span.x, uParams.CamUpNear.w);
    float  tFar  = min(span.y, sceneDepth);
    if (tFar <= tNear + 1.0e-4)
    {
        gMarchOut[int2(tid.xy)] = float4(0.0, 0.0, 0.0, 1.0);
        return;
    }

    float  cellSize     = max(uParams.Volume.GridCentreCellSize.w, 1.0e-4);
    uint   maxSteps     = clamp(uParams.LightGridSteps.w, 16u, 72u);
    float  raySpan      = tFar - tNear;
    float  stepLen      = max(cellSize * 0.78, raySpan / float(maxSteps));
    uint   steps        = min(maxSteps, uint(ceil(raySpan / stepLen)));
    float  jitter       = StableIgnJitter(tid.xy, uParams.DimsFrameGBuf.z);

    float3 sunDirY      = normalize(uParams.SunDirIntensity.xyz + float3(0.0, 1.0e-5, 0.0));
    float3 sunLight     = uParams.SunColorAnisotropy.xyz * uParams.SunDirIntensity.w;
    float  anisotropy   = clamp(uParams.SunColorAnisotropy.w, -0.75, 0.85);
    float  cosTheta     = dot(dirY, sunDirY);
    float3 octavePhase  = float3(
        DualLobePhase(cosTheta, anisotropy),
        DualLobePhase(cosTheta, anisotropy * 0.5),
        DualLobePhase(cosTheta, anisotropy * 0.25));

    float3 albedo       = uParams.AlbedoDensityScale.xyz;
    float  densityScale = uParams.AlbedoDensityScale.w;
    float3 ambientCol   = uParams.AmbientAbsorption.xyz;
    float  absorption   = uParams.AmbientAbsorption.w;
    float  fireInt      = uParams.FireParams.x;
    float  fireThresh   = uParams.FireParams.y;
    float  fireLightStr = uParams.FireParams.w;
    float  detailStr    = uParams.DetailGroundTime.x;
    float  detailFreq   = uParams.DetailGroundTime.y;
    float  groundY      = uParams.DetailGroundTime.z;
    float  simTime      = uParams.DetailGroundTime.w;
    float  fireOpacity  = uParams.ExposureOpacity.y;
    float  multiScat    = max(uParams.ExposureOpacity.z, 0.2);
    float  nyquistFade  = clamp((cellSize * 1.45) / max(stepLen, 1.0e-3), 0.55, 1.0);

    float3 accumulated   = float3(0.0, 0.0, 0.0);
    float  transmittance = 1.0;

    for (uint i = 0u; i < 72u; ++i)
    {
        if (i >= steps) break;
        float  t = tNear + (float(i) + jitter) * stepLen;
        if (t >= tFar || transmittance < 0.008) break;
        float  ds = min(stepLen, tFar - t);
        float3 p  = originY + dirY * t;

        float3 coord = CellFromWorld(uParams.Volume, p);
        float  windowFade  = EvaluateWindowSpongeFade(uParams.Volume, coord);
        if (windowFade <= 0.001) continue;

        float  chassisSdf  = SolidSignedDistanceMeters(uParams.Volume, p);
        float  chassisFade = smoothstep(-0.02, max(cellSize * 1.45, 0.14), chassisSdf);
        float  softBound   = windowFade * chassisFade;
        if (softBound <= 0.001) continue;

        // 2-octave divergence-free 3D curl offset (GBA) + Schneider cumulus Worley-FBM (R)
        float3 warpedP = p;
        float4 det0    = float4(0.8, 0.5, 0.5, 0.5);
        float4 det1    = float4(0.8, 0.5, 0.5, 0.5);
        if (detailStr > 0.001)
        {
            float3 uv0 = p * (detailFreq * 0.44) + float3(0.03 * simTime, -simTime * 0.24, -0.03 * simTime);
            float3 uv1 = p.zyx * (detailFreq * 1.18) + float3(-0.06 * simTime, -simTime * 0.48, 0.05 * simTime);
            det0 = gDetailNoise.SampleLevel(gDetailRepeat, uv0, 0.0);
            det1 = gDetailNoise.SampleLevel(gDetailRepeat, uv1, 0.0);
            float3 curlDisp  = (det0.gba * 2.0 - 1.0) * 0.72 + (det1.gba * 2.0 - 1.0) * (0.28 * nyquistFade);
            float  warpScale = cellSize * 3.10 * clamp(detailStr, 0.0, 1.0) * (0.72 + 0.28 * nyquistFade);
            warpedP = clamp(p + curlDisp * warpScale, volMin + cellSize * 0.5, volMax - cellSize * 0.5);
            warpedP.y = max(warpedP.y, groundY + 0.03);
        }

        float3 sampleCoord = CellFromWorld(uParams.Volume, warpedP);
        float4 state       = SampleVolumeDense(gState, gLinearClamp, uParams.Volume, sampleCoord);
        float  rawStateD   = max(state.x, 0.0);
        float  lowFade     = smoothstep(0.010, 0.052, rawStateD);
        float  rawDensity  = rawStateD * lowFade * densityScale * softBound;
        float  temp        = state.y;
        float  fire        = smoothstep(fireThresh * 0.78, fireThresh * 1.20, temp) * softBound;
        if (rawDensity < 0.003 && fire < 0.002) continue;

        // Subtractive-only Schneider cumulus Worley-FBM billow carving (zero Worley dots in empty air!)
        float density = rawDensity;
        if (detailStr > 0.001 && density > 0.003)
        {
            float  billow   = clamp(det0.r * 0.68 + det1.r * 0.32, 0.0, 1.0);
            float  edgeMask = 1.0 - smoothstep(0.10, 1.95, density);
            float  carve    = (1.0 - billow) * clamp(detailStr, 0.0, 0.92) * (0.36 + 0.60 * edgeMask);
            density *= max(0.0, 1.0 - carve);
        }

        float sigmaSmoke = density * absorption;
        float sigmaFire  = fire * fireOpacity;
        if (sigmaSmoke < 1.0e-4 && fire < 0.002) continue;

        float3 emission = (fire > 0.002)
            ? (ResolveFluidFireRadiance(temp) * fireInt * fire)
            : float3(0.0, 0.0, 0.0);

        float3 scattering = float3(0.0, 0.0, 0.0);
        if (sigmaSmoke > 1.0e-4)
        {
            // Coarse pre-integrated transmittance + Worley-sculpted directional self-shadow across billow crests!
            float4 lightSample  = SampleSunLightVolume(warpedP, volMin, volMax);
            float3 sunSamplePos = clamp(warpedP + sunDirY * (cellSize * 2.15), volMin + cellSize * 0.5, volMax - cellSize * 0.5);
            float  sunRawD      = max(SampleVolumeDense(gState, gLinearClamp, uParams.Volume, CellFromWorld(uParams.Volume, sunSamplePos)).x, 0.0);
            float  sunBillow    = (detailStr > 0.001)
                ? gDetailNoise.SampleLevel(gDetailRepeat, sunSamplePos * (detailFreq * 0.44) + float3(0.03 * simTime, -simTime * 0.24, -0.03 * simTime), 0.0).r
                : 1.0;
            float  sunSculptD   = sunRawD * lerp(1.0, sunBillow, 0.65);
            float  localSunOcc  = exp(-sunSculptD * densityScale * absorption * cellSize * 3.65);
            float  sunT         = clamp(lightSample.r, 0.0, 1.0) * localSunOcc;
            float  zenithT      = clamp(lightSample.g, 0.0, 1.0);
            float  fireGlow     = max(lightSample.b, 0.0);

            // High-contrast dual-octave scattering (preserves deep slate shadow creases between sunlit cumulus billows!)
            float sunTSoft   = pow(max(sunT, 1.0e-5), 0.72);
            float sunScatter = (octavePhase.x * sunT + 0.22 * octavePhase.y * sunTSoft * multiScat) / 1.22;

            float  powder      = 1.0 - 0.45 * exp(-sigmaSmoke * 2.1);
            float  sootBlend   = smoothstep(fireThresh * 0.72, fireThresh * 1.45, temp) * 0.72;
            float3 localAlbedo = lerp(albedo, float3(0.14, 0.14, 0.15), sootBlend);
            float3 skyTerm     = ambientCol * (0.14 + 0.72 * zenithT * (0.36 + 0.64 * localSunOcc));
            float3 warmFireCol = float3(1.0, 0.42, 0.09) * fireGlow * fireLightStr * max(fireInt, 0.5) * 0.36;
            scattering = localAlbedo * (skyTerm + sunLight * sunScatter * powder + warmFireCol);
        }

        // Energy-conserving scattering + direct optical-path flame emission (avoids 1/sigma blow-out on thin flames!)
        float  depthFade    = clamp((sceneDepth - t) / max(ds * 1.15, 0.08), 0.0, 1.0);
        float  effSmokeSig  = sigmaSmoke * depthFade;
        float  stepSmokeT   = exp(-effSmokeSig * ds);
        float3 stepScatter  = scattering * (1.0 - stepSmokeT);
        float3 stepEmission = emission * ds * depthFade * exp(-effSmokeSig * ds * 0.50);
        float  stepFireT    = exp(-sigmaFire * depthFade * ds * 0.38);

        accumulated   += transmittance * (stepScatter + stepEmission);
        transmittance *= stepSmokeT * stepFireT;
    }

    gMarchOut[int2(tid.xy)] = float4(accumulated, clamp(transmittance, 0.0, 1.0));
}
