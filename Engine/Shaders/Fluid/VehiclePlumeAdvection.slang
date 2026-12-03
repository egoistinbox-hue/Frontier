/*============================================================================================================================================
                                                        VEHICLEPLUMEADVECTION.SLANG
============================================================================================================================================*/
// 1:1 Frontier Z-Up Slang port of Experimental/VehicleHmiPrototype PlumeAdvection.wgsl:
//   - AdvectVelocityEntry          (coarse 2h velocity lattice)
//   - AdvectThermoEntry            (fine h thermo lattice [smoke, heat, flame, soot] + atomic Coverage AABB)
//   - ResolveSunTransmittanceEntry (coarse 2h light lattice [sunTransmittance, zenithTransmittance])

import VehiclePlumeCommon;

[[vk::binding(0, 0)]] ConstantBuffer<VehiclePlumeRecord>          uPlume;
[[vk::binding(1, 0)]] Texture3D<float4>                           tVelocityState;
[[vk::binding(2, 0)]] Texture3D<float4>                           tThermoState;
[[vk::binding(3, 0)]] SamplerState                                sLatticeSampler;
[[vk::binding(4, 0)]] [format("rgba16f")] RWTexture3D<float4>     uLatticeTarget;
[[vk::binding(5, 0)]] StructuredBuffer<VehiclePlumeSource>        bSources;
[[vk::binding(6, 0)]] RWStructuredBuffer<int>                     bCoverage;

static const float kVelocitySolidReach = 0.0;
static const float kThermoSolidReach   = -0.25;
static const float kSubgridHeatRise    = 1.4; // [m/s] at 40 K+
static const float kSubgridFlameRise   = 1.1; // [m/s] at unit flame+

groupshared int gCoverageLow[3];
groupshared int gCoverageHigh[3];

//------------------------------------------------------------------------------------------------------------------------
//                                                  VELOCITY ADVECTION
//------------------------------------------------------------------------------------------------------------------------

[shader("compute")]
[numthreads(4, 4, 4)]
void AdvectVelocityEntry(uint3 invocation : SV_DispatchThreadID)
{
    if (invocation.x >= uPlume.VelocityExtent.x ||
        invocation.y >= uPlume.VelocityExtent.y ||
        invocation.z >= uPlume.VelocityExtent.z)
    {
        return;
    }

    float  edge     = uPlume.Lattice.y;
    float  seconds  = uPlume.Lattice.w;
    float3 position = ProjectVelocityWorld(uPlume, invocation);
    int3   texel    = ResolveVelocityTexel(uPlume, int3(invocation));

    float4 solid = ResolvePlumeSolid(uPlume, position, edge, kVelocitySolidReach);
    if (solid.w > 0.5)
    {
        uLatticeTarget[texel] = solid;
        return;
    }

    // 1. Self-advection; departure outside prior window brings ambient wind
    float3 wind     = uPlume.Wind.xyz;
    float3 velocity = wind;
    if (ClassifyPriorVelocity(uPlume, position))
    {
        float3 own       = tVelocityState.SampleLevel(sLatticeSampler, ProjectVelocityCoordinates(uPlume, position), 0.0).xyz;
        float3 departure = position - own * seconds;
        if (ClassifyPriorVelocity(uPlume, departure))
        {
            velocity = tVelocityState.SampleLevel(sLatticeSampler, ProjectVelocityCoordinates(uPlume, departure), 0.0).xyz;
        }
    }

    // 2. Viscous wind relaxation + saturating buoyancy (hot gas rises, dense smoke/soot has mild weight)
    velocity = wind + (velocity - wind) * uPlume.Retention.w;
    if (ClassifyPriorThermo(uPlume, position))
    {
        float4 thermo = tThermoState.SampleLevel(sLatticeSampler, ProjectThermoCoordinates(uPlume, position), 0.0);
        float  lift   = uPlume.Forces.x * thermo.g / (1.0 + 0.125 * max(thermo.g, 0.0));
        velocity.z   += (lift - uPlume.Forces.y * (thermo.r + thermo.a)) * seconds;
    }

    // 3. Source momentum injection as exponential relaxation toward source velocity (no overshoot)
    if (ClassifySourceBounds(uPlume, position))
    {
        uint count = uint(max(0, uPlume.PriorVelocityOrigin.w));
        for (uint i = 0u; i < count; ++i)
        {
            VehiclePlumeSource src = bSources[i];
            float weight = ResolveSourceWeight(src, position, edge);
            if (weight > 0.0)
            {
                float push = 1.0 - exp(-weight * seconds * (4.0 + 0.15 * (src.Rates.x + src.Rates.w) + 0.05 * src.Rates.z));
                velocity   = lerp(velocity, src.Velocity.xyz, push);
            }
        }
    }

    float spd = length(velocity);
    if (spd > kPlumeSpeedCeiling)
    {
        velocity *= (kPlumeSpeedCeiling / spd);
    }
    uLatticeTarget[texel] = float4(velocity, 0.0);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   THERMO ADVECTION
//------------------------------------------------------------------------------------------------------------------------

// Coarse velocity + 2-octave divergence-free world-anchored curl turbulence (clean air stays still, plume churns)
float3 SampleLatticeVelocity(float3 position, float activity)
{
    float3 vel  = tVelocityState.SampleLevel(sLatticeSampler, ProjectVelocityCoordinates(uPlume, position), 0.0).xyz;
    float  time = uPlume.Wind.w;
    float  freq = uPlume.Detail.z;
    float3 first  = position * freq + float3(0.43, -0.31, 0.27) * time;
    float3 second = position * (freq * 2.37) + float3(-0.61, 0.53, -0.89) * time + float3(1.7, 4.1, 2.9);
    float3 swirl  = float3(sin(first.y) - sin(first.z), sin(first.z) - sin(first.x), sin(first.x) - sin(first.y))
                  + 0.45 * float3(sin(second.y) - sin(second.z), sin(second.z) - sin(second.x), sin(second.x) - sin(second.y));
    return vel + uPlume.Forces.w * (0.3 + 0.7 * activity) * swirl;
}

[shader("compute")]
[numthreads(4, 4, 4)]
void AdvectThermoEntry(uint3 invocation : SV_DispatchThreadID, uint lane : SV_GroupIndex)
{
    if (lane < 3u)
    {
        gCoverageLow[lane]  = 2147483647;
        gCoverageHigh[lane] = -2147483647;
    }
    GroupMemoryBarrierWithGroupSync();

    if (invocation.x < uPlume.ThermoExtent.x &&
        invocation.y < uPlume.ThermoExtent.y &&
        invocation.z < uPlume.ThermoExtent.z)
    {
        float  edge     = uPlume.Lattice.x;
        float  seconds  = uPlume.Lattice.w;
        float3 position = ProjectThermoWorld(uPlume, invocation);
        float4 thermo   = float4(0.0, 0.0, 0.0, 0.0);

        bool hitVehicle = false;
        if (SampleVehicleSceneSdf(uPlume, position, hitVehicle) >= kThermoSolidReach * edge)
        {
            // 1. 2nd-order midpoint backtrace through final velocity + sub-grid curl + buoyant rise
            float  activity = 0.0;
            float2 rise     = float2(0.0, 0.0);
            if (ClassifyPriorThermo(uPlume, position))
            {
                float4 here = tThermoState.SampleLevel(sLatticeSampler, ProjectThermoCoordinates(uPlume, position), 0.0);
                activity = clamp(0.6 * (here.r + here.a) + 0.02 * here.g + here.b, 0.0, 1.0);
                rise     = clamp(float2(here.g / 40.0, here.b), float2(0.0, 0.0), float2(1.0, 1.0));
            }
            float3 slip      = float3(0.0, 0.0, kSubgridHeatRise * rise.x + kSubgridFlameRise * rise.y);
            float3 midpoint  = position - (SampleLatticeVelocity(position, activity) + slip) * (0.5 * seconds);
            float3 departure = position - (SampleLatticeVelocity(midpoint, activity) + slip) * seconds;
            if (ClassifyPriorThermo(uPlume, departure))
            {
                thermo = tThermoState.SampleLevel(sLatticeSampler, ProjectThermoCoordinates(uPlume, departure), 0.0);
            }

            // 2. Combustion: active flame keeps heating gas and sheds black soot
            float burning = max(thermo.b, 0.0) * seconds;
            thermo.g += burning * uPlume.Combustion.y;
            thermo.a += burning * uPlume.Combustion.x;

            // 3. Per-step exponential decay + continuous FadeCeiling fade
            thermo = float4(
                thermo.r * uPlume.Retention.x,
                thermo.g * uPlume.Retention.y,
                thermo.b * uPlume.Retention.z,
                thermo.a * uPlume.Combustion.z);

            // 4. Gaussian sources: white rubber smoke, heat, flame, black soot
            if (ClassifySourceBounds(uPlume, position))
            {
                uint count = uint(max(0, uPlume.PriorVelocityOrigin.w));
                for (uint i = 0u; i < count; ++i)
                {
                    VehiclePlumeSource src = bSources[i];
                    float w = ResolveSourceWeight(src, position, edge);
                    if (w > 0.0)
                    {
                        thermo += src.Rates * (w * seconds);
                    }
                }
            }
            thermo = clamp(thermo, float4(0.0, 0.0, 0.0, 0.0), float4(64.0, 4096.0, 16.0, 64.0));
        }

        uLatticeTarget[ResolveThermoTexel(uPlume, int3(invocation))] = thermo;

        // 5. Tight GPU atomic coverage AABB so the march skips 100% of empty cells
        if (thermo.r > 0.002 || thermo.a > 0.002 || thermo.b > 0.01)
        {
            int3 loc = int3(invocation);
            int unusedPrev = 0;
            InterlockedMin(gCoverageLow[0],  loc.x, unusedPrev);
            InterlockedMin(gCoverageLow[1],  loc.y, unusedPrev);
            InterlockedMin(gCoverageLow[2],  loc.z, unusedPrev);
            InterlockedMax(gCoverageHigh[0], loc.x, unusedPrev);
            InterlockedMax(gCoverageHigh[1], loc.y, unusedPrev);
            InterlockedMax(gCoverageHigh[2], loc.z, unusedPrev);
        }
    }

    GroupMemoryBarrierWithGroupSync();
    if (lane < 3u)
    {
        int low  = gCoverageLow[lane];
        int high = gCoverageHigh[lane];
        if (low <= high)
        {
            int unusedPrev = 0;
            InterlockedMin(bCoverage[lane],      low,  unusedPrev);
            InterlockedMax(bCoverage[4u + lane], high, unusedPrev);
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  SUN TRANSMITTANCE
//------------------------------------------------------------------------------------------------------------------------

float ResolveOpticalDepth(float3 position, float3 toward)
{
    float depth  = 0.0;
    float travel = 0.25 * uPlume.Lattice.y;
    int3  fineOrigin = int3(2 * uPlume.VelocityOrigin.x, 2 * uPlume.VelocityOrigin.y, 0);
    for (uint step = 0u; step < 8u; ++step)
    {
        float  len    = uPlume.Lattice.x * (1.0 + 0.6 * float(step));
        float3 sampleP = position + toward * (travel + 0.5 * len);
        if (!ClassifyWindowInterior(sampleP, fineOrigin, uPlume.ThermoExtent.xyz, uPlume.Lattice.x, uPlume.Lattice.z))
        {
            break;
        }
        float4 thermo = max(tThermoState.SampleLevel(sLatticeSampler, ProjectThermoCoordinates(uPlume, sampleP), 0.0), float4(0.0, 0.0, 0.0, 0.0));
        depth  += (thermo.r * uPlume.Optical.x + thermo.a * uPlume.Optical.z) * len;
        travel += len;
    }
    return depth;
}

[shader("compute")]
[numthreads(4, 4, 4)]
void ResolveSunTransmittanceEntry(uint3 invocation : SV_DispatchThreadID)
{
    if (invocation.x >= uPlume.VelocityExtent.x ||
        invocation.y >= uPlume.VelocityExtent.y ||
        invocation.z >= uPlume.VelocityExtent.z)
    {
        return;
    }
    float3 position = ProjectVelocityWorld(uPlume, invocation);
    float  sunT     = exp(-ResolveOpticalDepth(position, uPlume.Sun.xyz) * 0.65);
    float  zenithT  = exp(-ResolveOpticalDepth(position, float3(0.0, 0.0, 1.0)) * 0.50);
    uLatticeTarget[ResolveVelocityTexel(uPlume, int3(invocation))] = float4(sunT, zenithT, 0.0, 1.0);
}
