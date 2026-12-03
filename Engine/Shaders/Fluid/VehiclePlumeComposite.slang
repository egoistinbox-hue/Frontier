/*============================================================================================================================================
                                                        VEHICLEPLUMECOMPOSITE.SLANG
============================================================================================================================================*/
// Full-resolution energy-conserving bilinear composite of half-res PlumeMarch (premultiplied Radiance, Transmittance)
// onto the live world display viewport, plus tarmac volumetric smoke sun shadow & fire floor bounce via LightState.

import VehiclePlumeCommon;

public struct VehiclePlumeCompositeCamera
{
    public float4 CamOriginTanX;
    public float4 CamRightTanY;
    public float4 CamUpNearZ;
    public float4 CamForwardFarZ;
    public float4 SkyAmbientPad;   // w = hasGBufPosMat
    public uint4  ExtentsAndFrame; // x screenW, y screenH, z traceW, w traceH
    public uint4  FrameAndScale;
};

[[vk::binding(0, 0)]] ConstantBuffer<VehiclePlumeCompositeCamera> uCamera;
[[vk::binding(1, 0)]] ConstantBuffer<VehiclePlumeRecord>          uPlume;
[[vk::binding(2, 0)]] Texture2D<float4>                           tWorldDisplay;
[[vk::binding(3, 0)]] Texture2D<float4>                           tPlumeMarch;
[[vk::binding(4, 0)]] SamplerState                                sLinearClamp;
[[vk::binding(5, 0)]] Texture2D<float4>                           tGBufPosMat;
[[vk::binding(6, 0)]] Texture3D<float4>                           tLightState;
[[vk::binding(7, 0)]] SamplerState                                sLatticeSampler;
[[vk::binding(8, 0)]] ConstantBuffer<VehiclePlumeFireLights>      uFireLights;
[[vk::binding(9, 0)]] [format("rgba8")] RWTexture2D<float4>       uOutputDisplay;

float3 AcesFilm(float3 x)
{
    return saturate((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14));
}

// Exact analytical inverse of Narkowicz ACES so untouched background pixels are preserved bit-for-bit
float3 InvAcesFilm(float3 yIn)
{
    float3 y = clamp(yIn, float3(0.0, 0.0, 0.0), float3(0.985, 0.985, 0.985));
    float3 a = 2.51 - 2.43 * y;
    float3 b = 0.03 - 0.59 * y;
    float3 c = -0.14 * y;
    float3 disc = max(b * b - 4.0 * a * c, float3(0.0, 0.0, 0.0));
    return max((-b + sqrt(disc)) / max(2.0 * a, float3(1.0e-5, 1.0e-5, 1.0e-5)), float3(0.0, 0.0, 0.0));
}

float3 SrgbToLinear(float3 s)
{
    return pow(max(s, float3(0.0, 0.0, 0.0)), float3(2.2, 2.2, 2.2));
}

float3 LinearToSrgb(float3 l)
{
    return pow(clamp(l, float3(0.0, 0.0, 0.0), float3(1.0, 1.0, 1.0)), float3(1.0 / 2.2, 1.0 / 2.2, 1.0 / 2.2));
}

[shader("compute")]
[numthreads(8, 8, 1)]
void CompositePlumeEntry(uint3 invocation : SV_DispatchThreadID)
{
    if (invocation.x >= uCamera.ExtentsAndFrame.x || invocation.y >= uCamera.ExtentsAndFrame.y)
    {
        return;
    }

    int2 px = int2(invocation.xy);
    float2 screenDims = float2(max(1u, uCamera.ExtentsAndFrame.x), max(1u, uCamera.ExtentsAndFrame.y));
    float2 uv = (float2(px) + 0.5) / screenDims;

    float4 worldSrgb = tWorldDisplay.Load(int3(px, 0));
    float4 plume     = tPlumeMarch.SampleLevel(sLinearClamp, uv, 0.0);

    float  transmittance = clamp(plume.a, 0.0, 1.0);
    float3 plumeRad      = max(plume.rgb, float3(0.0, 0.0, 0.0));

    // Volumetric smoke sun shadow & warm fire bounce on road pixels directly under the plume
    float  groundShade = 1.0;
    float3 groundFire  = float3(0.0, 0.0, 0.0);
    if (uCamera.SkyAmbientPad.w > 0.5)
    {
        float4 pm = tGBufPosMat.Load(int3(px, 0));
        if (asuint(pm.w) != 0u && pm.z > -0.15 && pm.z < 0.18)
        {
            float3 sampleP = pm.xyz + float3(0.0, 0.0, 0.35);
            if (ClassifyWindowInterior(sampleP, uPlume.VelocityOrigin.xyz, uPlume.VelocityExtent.xyz, uPlume.Lattice.y, uPlume.Lattice.z))
            {
                float sunT = clamp(tLightState.SampleLevel(sLatticeSampler, ProjectVelocityCoordinates(uPlume, sampleP), 0.0).x, 0.0, 1.0);
                groundShade = lerp(0.52, 1.0, sunT);
            }
            uint count = min(uFireLights.Count.x, 4u);
            for (uint i = 0u; i < count; ++i)
            {
                float3 d = uFireLights.PositionRadius[i].xyz - pm.xyz;
                float  r = uFireLights.PositionRadius[i].w;
                float  att = 1.0 / (dot(d, d) + r * r + 0.25);
                groundFire += uFireLights.Radiance[i].rgb * (att * 0.035);
            }
        }
    }

    // Fast-path: untouched background pixel when no plume, no tarmac shadow, and no fire bounce
    if (transmittance > 0.999 &&
        dot(plumeRad, plumeRad) < 1.0e-7 &&
        groundShade > 0.995 &&
        dot(groundFire, groundFire) < 1.0e-7)
    {
        uOutputDisplay[px] = worldSrgb;
        return;
    }

    float3 worldLinear = SrgbToLinear(worldSrgb.rgb);
    float3 sceneHdr    = InvAcesFilm(worldLinear) * groundShade + groundFire;
    float  exposure    = max(uPlume.SunRadianceExposure.w, 0.1);
    float3 finalHdr    = sceneHdr * transmittance + plumeRad * exposure;
    float3 finalSrgb   = LinearToSrgb(AcesFilm(finalHdr));
    uOutputDisplay[px] = float4(finalSrgb, 1.0);
}
