/*============================================================================================================================================
                                                          VEHICLEPLUMEMARCH.SLANG
============================================================================================================================================*/
// 1:1 Frontier Z-Up Slang port of Experimental/VehicleHmiPrototype PlumeMarch.wgsl:
//   - Half-resolution coverage-clipped scattering quadrature with exact G-Buffer opaque depth occlusion
//   - 3-octave Wrenninge multiple scattering weighted by Albedo (white rubber smoke glows through; black soot absorbs)
//   - Dual-lobe Henyey-Greenstein phase (g = 0.38 forward + -0.65*g backward, 72/28 mix)
//   - Precomputed coarse 3D LightState self-shadowing (sun + zenith sky occlusion -> sculpted dark bellies)
//   - 32^3 periodic Value+Worley DetailTexture drifting with wind/rise + ErodeDensity() wispy edges
//   - Up to 4 softened FireLights scattering orange light inside the plume
//   - Helland Planckian blackbody flame emission (1150 K tip -> 1800 K core, T^4 radiance)

import VehiclePlumeCommon;

// 112 bytes (7 x 16B vectors), matched byte-for-byte in C++ VehiclePlumeCameraRecord
public struct VehiclePlumeCameraRecord
{
    public float4 CamOriginTanX;   // xyz world origin (Z-Up), w TanHalfFovX
    public float4 CamRightTanY;    // xyz right axis (Z-Up),   w TanHalfFovY
    public float4 CamUpNearZ;      // xyz up axis (Z-Up),      w near clip
    public float4 CamForwardFarZ;  // xyz forward axis (Z-Up), w far clip
    public float4 SkyAmbientPad;   // xyz linear ambient sky radiance, w hasGBufPosMat (1.0 or 0.0)
    public uint4  ExtentsAndFrame; // x screenW, y screenH, z traceW, w traceH
    public uint4  FrameAndScale;   // x frameIndex, y traceScale (2), z unused, w unused
};

[[vk::binding(0, 0)]] ConstantBuffer<VehiclePlumeCameraRecord>  uCamera;
[[vk::binding(1, 0)]] ConstantBuffer<VehiclePlumeRecord>        uPlume;
[[vk::binding(2, 0)]] Texture3D<float4>                         tThermoState;
[[vk::binding(3, 0)]] SamplerState                              sLatticeSampler;
[[vk::binding(4, 0)]] Texture2D<float4>                         tGBufPosMat;
[[vk::binding(5, 0)]] StructuredBuffer<int>                     bCoverage;
[[vk::binding(6, 0)]] [format("rgba16f")] RWTexture2D<float4>   uPlumeTarget;
[[vk::binding(7, 0)]] Texture3D<float4>                         tLightState;
[[vk::binding(8, 0)]] ConstantBuffer<VehiclePlumeFireLights>    uFireLights;
[[vk::binding(9, 0)]] Texture3D<float4>                         tDetailState;
[[vk::binding(10, 0)]] SamplerState                             sDetailSampler;

float4 SampleThermo(float3 position)
{
    return max(tThermoState.SampleLevel(sLatticeSampler, ProjectThermoCoordinates(uPlume, position), 0.0), float4(0.0, 0.0, 0.0, 0.0));
}

float ResolveHenyeyGreenstein(float cosine, float anisotropy)
{
    float sq = anisotropy * anisotropy;
    return (1.0 - sq) / (12.56637061436 * pow(max(1.0 + sq - 2.0 * anisotropy * cosine, 1.0e-4), 1.5));
}

// Dual-lobe smoke phase: forward lobe (g) mixed 72% with backward lobe (-0.65 * g) for back-lit silver lining
float ResolvePhase(float cosine, float anisotropy)
{
    return lerp(ResolveHenyeyGreenstein(cosine, -0.65 * anisotropy), ResolveHenyeyGreenstein(cosine, anisotropy), 0.72);
}

// Precomputed sun (x) and zenith (y) transmittance through the plume (single filtered 3D tap!)
float2 ResolveSelfShadow(float3 position)
{
    return clamp(tLightState.SampleLevel(sLatticeSampler, ProjectVelocityCoordinates(uPlume, position), 0.0).xy, float2(0.0, 0.0), float2(1.0, 1.0));
}

// Softened point fire lights inside the volume (irradiance / 4*pi, isotropic phase)
float3 ResolveFireLight(float3 position)
{
    float3 light = float3(0.0, 0.0, 0.0);
    uint count = min(uFireLights.Count.x, 4u);
    for (uint i = 0u; i < count; ++i)
    {
        float3 offset = uFireLights.PositionRadius[i].xyz - position;
        float  radius = uFireLights.PositionRadius[i].w;
        light += uFireLights.Radiance[i].rgb / (dot(offset, offset) + radius * radius);
    }
    return light * (0.0795774715 * uPlume.Scattering.w);
}

// Drifting periodic 32^3 Value+Worley sub-cell detail volume
float4 ResolveDetail(float3 position)
{
    float  time  = uPlume.Wind.w;
    float3 drift = float3(-uPlume.Wind.x * 0.35, -uPlume.Wind.y * 0.35, -0.55) * time;
    float3 uv    = (position + drift) * uPlume.Detail.y;
    return tDetailState.SampleLevel(sDetailSampler, uv, 0.0);
}

// Erodes thin edges into rolling wisps while dense cores retain mass
float ErodeDensity(float density, float noise)
{
    float strength = uPlume.Detail.x;
    float thin     = 1.0 - clamp(density * 0.8, 0.0, 1.0);
    return max(0.0, density * (1.0 + strength * (noise - 0.5) * 1.6) - strength * thin * (1.0 - noise) * 0.35 * min(density, 1.0));
}

[shader("compute")]
[numthreads(8, 8, 1)]
void MarchPlumeEntry(uint3 invocation : SV_DispatchThreadID)
{
    int2 tracePixel = int2(invocation.xy);
    if (invocation.x >= uCamera.ExtentsAndFrame.z || invocation.y >= uCamera.ExtentsAndFrame.w)
    {
        return;
    }

    int3 low  = int3(bCoverage[0], bCoverage[1], bCoverage[2]);
    int3 high = int3(bCoverage[4], bCoverage[5], bCoverage[6]);
    if (low.x > high.x || low.y > high.y || low.z > high.z)
    {
        uPlumeTarget[tracePixel] = float4(0.0, 0.0, 0.0, 1.0);
        return;
    }

    // 1. Exact Frontier PerspectiveCameraBasis ray + G-Buffer opaque depth occlusion
    float2 screenDims = float2(max(1u, uCamera.ExtentsAndFrame.x), max(1u, uCamera.ExtentsAndFrame.y));
    int    traceScale = int(max(1u, uCamera.FrameAndScale.y));
    int2   screenPx   = min(tracePixel * traceScale + int2(traceScale / 2, traceScale / 2), int2(screenDims) - int2(1, 1));
    float  ndcX       = ((float(screenPx.x) + 0.5) / screenDims.x) * 2.0 - 1.0;
    float  ndcY       = 1.0 - ((float(screenPx.y) + 0.5) / screenDims.y) * 2.0;

    float3 camOrigin = uCamera.CamOriginTanX.xyz;
    float3 direction = normalize(
        uCamera.CamForwardFarZ.xyz +
        uCamera.CamRightTanY.xyz * (ndcX * uCamera.CamOriginTanX.w) +
        uCamera.CamUpNearZ.xyz   * (ndcY * uCamera.CamRightTanY.w));

    float opaqueDist = 1.0e5;
    if (uCamera.SkyAmbientPad.w > 0.5)
    {
        // Take the minimum opaque depth across the 2x2 full-res block so car silhouettes never leak behind-car smoke
        float minDist = 1.0e5;
        int2 basePx = tracePixel * traceScale;
        for (int dy = 0; dy < 2; ++dy)
        {
            for (int dx = 0; dx < 2; ++dx)
            {
                int2 sp = min(basePx + int2(dx, dy), int2(screenDims) - int2(1, 1));
                float4 pm = tGBufPosMat.Load(int3(sp, 0));
                if (asuint(pm.w) != 0u)
                {
                    minDist = min(minDist, length(pm.xyz - camOrigin));
                }
            }
        }
        opaqueDist = minDist;
    }
    else if (direction.z < -1.0e-4)
    {
        float groundT = -camOrigin.z / direction.z;
        if (groundT > 0.0)
        {
            opaqueDist = groundT;
        }
    }

    // Clip ray against tight atomic Coverage AABB (grown by 1 cell for trilinear filter footprint)
    float  edge       = uPlume.Lattice.x;
    float3 boxOrigin  = float3(float(2 * uPlume.VelocityOrigin.x) * edge, float(2 * uPlume.VelocityOrigin.y) * edge, uPlume.Lattice.z);
    float3 boxMin     = boxOrigin + (float3(low) - 1.0) * edge;
    float3 boxMax     = boxOrigin + (float3(high) + 2.0) * edge;
    float3 safeDir    = float3(
        abs(direction.x) < 1.0e-9 ? 1.0e-9 : direction.x,
        abs(direction.y) < 1.0e-9 ? 1.0e-9 : direction.y,
        abs(direction.z) < 1.0e-9 ? 1.0e-9 : direction.z);
    float3 invDir     = 1.0 / safeDir;
    float3 tNear      = (boxMin - camOrigin) * invDir;
    float3 tFar       = (boxMax - camOrigin) * invDir;
    float  enterDist  = max(max(min(tNear.x, tFar.x), min(tNear.y, tFar.y)), max(min(tNear.z, tFar.z), 0.0));
    float  exitDist   = min(min(max(tNear.x, tFar.x), max(tNear.y, tFar.y)), min(max(tNear.z, tFar.z), opaqueDist));
    if (exitDist <= enterDist)
    {
        uPlumeTarget[tracePixel] = float4(0.0, 0.0, 0.0, 1.0);
        return;
    }

    // 2. ~1 sample per fine cell, IGN offset rotated by golden ratio each frame
    uint  count  = uint(clamp(ceil((exitDist - enterDist) / (0.9 * edge)), 4.0, max(uPlume.Optical.w, 4.0)));
    float stepSz = (exitDist - enterDist) / float(count);
    float offset = frac(
        52.9829189 * frac(0.06711056 * float(tracePixel.x) + 0.00583715 * float(tracePixel.y))
        + 0.61803398875 * float(uCamera.FrameAndScale.x & 255u));

    float  cosine       = dot(direction, uPlume.Sun.xyz);
    float  anisotropy   = uPlume.Scattering.y;
    float3 phaseOctaves = float3(
        ResolvePhase(cosine, anisotropy),
        ResolvePhase(cosine, 0.50 * anisotropy),
        ResolvePhase(cosine, 0.25 * anisotropy));
    float3 sunIlluminance = uPlume.SunRadianceExposure.xyz;
    float3 skyAmbient     = uCamera.SkyAmbientPad.xyz * uPlume.Scattering.z;
    float3 groundBounce   = sunIlluminance * (max(uPlume.Sun.z, 0.0) * 0.12 * kPlumeInversePi * uPlume.Scattering.z);
    float  strength       = uPlume.Scattering.x;
    float  flicker        = 0.5 + 0.5 * sin(uPlume.Wind.w * 23.0);

    float3 radiance      = float3(0.0, 0.0, 0.0);
    float  transmittance = 1.0;

    for (uint idx = 0u; idx < count; ++idx)
    {
        if (transmittance < 0.01)
        {
            break;
        }
        float3 pos    = camOrigin + direction * (enterDist + (float(idx) + offset) * stepSz);
        float4 thermo = SampleThermo(pos);
        if (thermo.r < 1.0e-3 && thermo.a < 1.0e-3 && thermo.b < 1.0e-3)
        {
            continue;
        }

        // 3. Sub-cell periodic Value+Worley erosion + flame flicker
        if (uPlume.Detail.x > 0.0)
        {
            float4 noise  = ResolveDetail(pos);
            float  folded = dot(noise.rgb, float3(0.5, 0.3, 0.2));
            thermo.r      = ErodeDensity(thermo.r, folded);
            thermo.a      = ErodeDensity(thermo.a, folded);
            thermo.b     *= lerp(1.0, 0.45 + 1.1 * lerp(noise.a, flicker, 0.25), min(uPlume.Detail.x, 1.0));
        }

        // 4. Two-particulate optical mixture (white vapourised rubber smoke vs black burning-rubber soot)
        float smokeExt    = thermo.r * uPlume.Optical.x;
        float sootExt     = thermo.a * uPlume.Optical.z;
        float particulate = smokeExt + sootExt;
        float extinction  = particulate + thermo.b * 0.8;
        if (extinction < 1.0e-4)
        {
            continue;
        }
        float absorbed = 1.0 - exp(-extinction * stepSz);
        float albedo   = (smokeExt * uPlume.Optical.y + sootExt * uPlume.Sun.w) / max(particulate, 1.0e-5);
        float share    = particulate / extinction;

        // 5. Three-octave Wrenninge multiple scattering, zenith-occluded sky + ground bounce, fire light from within
        float2 shadow   = ResolveSelfShadow(pos);
        float  octaves  = phaseOctaves.x * shadow.x
                        + strength * albedo * (0.60 * phaseOctaves.y * pow(shadow.x, 0.25)
                                             + 0.36 * phaseOctaves.z * pow(shadow.x, 0.0625));
        float3 sunlight  = sunIlluminance * octaves;
        float3 sky       = skyAmbient * (0.18 + 0.82 * pow(shadow.y, 0.6)) + groundBounce;
        float3 scattered = (sunlight + sky + ResolveFireLight(pos)) * (albedo * share * absorbed);

        // 6. Blackbody flame emission (tip -> core by gas heat)
        float  heatFrac    = thermo.g / (thermo.g + max(uPlume.Flame.z, 1.0));
        float  tempK       = lerp(uPlume.Flame.y, uPlume.Flame.x, heatFrac);
        float3 emission    = ResolveBlackbodyRadiance(tempK) * (uPlume.SourceMaximum.w * min(thermo.b, 1.5) * stepSz);

        radiance      += transmittance * (scattered + emission);
        transmittance *= (1.0 - absorbed);
    }

    uPlumeTarget[tracePixel] = float4(radiance, transmittance);
}
