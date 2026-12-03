/*============================================================================================================================================
                                                        VEHICLEPLUMEPRESSURE.SLANG
============================================================================================================================================*/
// 1:1 Frontier Z-Up Slang port of Experimental/VehicleHmiPrototype PlumePressure.wgsl.
// Warm-started toroidal Jacobi pressure projection on the coarse 2h velocity lattice.

import VehiclePlumeCommon;

[[vk::binding(0, 0)]] ConstantBuffer<VehiclePlumeRecord>          uPlume;
[[vk::binding(1, 0)]] Texture3D<float4>                           tVelocityState;
[[vk::binding(2, 0)]] RWStructuredBuffer<float>                   bDivergence;
[[vk::binding(3, 0)]] RWStructuredBuffer<float>                   bPressureSource;
[[vk::binding(4, 0)]] RWStructuredBuffer<float>                   bPressureTarget;
[[vk::binding(5, 0)]] [format("rgba16f")] RWTexture3D<float4>     uLatticeTarget;

bool ClassifyInside(int3 localCell)
{
    int3 ext = int3(uPlume.VelocityExtent.xyz);
    return (localCell.x >= 0 && localCell.y >= 0 && localCell.z >= 0) &&
           (localCell.x < ext.x && localCell.y < ext.y && localCell.z < ext.z);
}

float4 LoadVelocityLocal(int3 localCell)
{
    int3 clamped = clamp(localCell, int3(0, 0, 0), int3(uPlume.VelocityExtent.xyz) - int3(1, 1, 1));
    int3 texel   = ResolveVelocityTexel(uPlume, clamped);
    return tVelocityState.Load(int4(texel, 0));
}

uint ResolveLocalIndex(int3 localCell)
{
    int3 ext = int3(uPlume.VelocityExtent.xyz);
    return uint((localCell.z * ext.y + localCell.y) * ext.x + localCell.x);
}

uint ResolvePressureIndex(int3 localCell)
{
    int3 ext   = int3(uPlume.VelocityExtent.xyz);
    int3 texel = ResolveVelocityTexel(uPlume, localCell);
    return uint((texel.z * ext.y + texel.y) * ext.x + texel.x);
}

// Neumann at ground & solid cells; Dirichlet (0) at open sides/top
float ResolveNeighbourPressure(int3 localCell, float centre)
{
    if (localCell.z < 0)
    {
        return centre;
    }
    if (!ClassifyInside(localCell))
    {
        return 0.0;
    }
    if (LoadVelocityLocal(localCell).w > 0.5)
    {
        return centre;
    }
    return bPressureSource[ResolvePressureIndex(localCell)];
}

[shader("compute")]
[numthreads(4, 4, 4)]
void ResolveDivergenceEntry(uint3 invocation : SV_DispatchThreadID)
{
    if (invocation.x >= uPlume.VelocityExtent.x ||
        invocation.y >= uPlume.VelocityExtent.y ||
        invocation.z >= uPlume.VelocityExtent.z)
    {
        return;
    }
    int3   loc   = int3(invocation);
    float4 own   = LoadVelocityLocal(loc);
    float  scale = 0.5 / uPlume.Lattice.y;
    float  flux  = (LoadVelocityLocal(loc + int3(1, 0, 0)).x - LoadVelocityLocal(loc - int3(1, 0, 0)).x)
                 + (LoadVelocityLocal(loc + int3(0, 1, 0)).y - LoadVelocityLocal(loc - int3(0, 1, 0)).y)
                 + (LoadVelocityLocal(loc + int3(0, 0, 1)).z - LoadVelocityLocal(loc - int3(0, 0, 1)).z);
    bDivergence[ResolveLocalIndex(loc)] = (own.w > 0.5) ? 0.0 : (flux * scale);

    float3 pos = ProjectVelocityWorld(uPlume, invocation);
    if (!ClassifyWindowInterior(pos, uPlume.PriorVelocityOrigin.xyz, uPlume.VelocityExtent.xyz, uPlume.Lattice.y, uPlume.Lattice.z))
    {
        uint idx = ResolvePressureIndex(loc);
        bPressureSource[idx] = 0.0;
        bPressureTarget[idx] = 0.0;
    }
}

[shader("compute")]
[numthreads(4, 4, 4)]
void RelaxPressureEntry(uint3 invocation : SV_DispatchThreadID)
{
    if (invocation.x >= uPlume.VelocityExtent.x ||
        invocation.y >= uPlume.VelocityExtent.y ||
        invocation.z >= uPlume.VelocityExtent.z)
    {
        return;
    }
    int3  loc    = int3(invocation);
    uint  idx    = ResolvePressureIndex(loc);
    float centre = bPressureSource[idx];
    if (LoadVelocityLocal(loc).w > 0.5)
    {
        bPressureTarget[idx] = centre;
        return;
    }
    float sum  = ResolveNeighbourPressure(loc + int3(1, 0, 0), centre)
               + ResolveNeighbourPressure(loc - int3(1, 0, 0), centre)
               + ResolveNeighbourPressure(loc + int3(0, 1, 0), centre)
               + ResolveNeighbourPressure(loc - int3(0, 1, 0), centre)
               + ResolveNeighbourPressure(loc + int3(0, 0, 1), centre)
               + ResolveNeighbourPressure(loc - int3(0, 0, 1), centre);
    float edge = uPlume.Lattice.y;
    bPressureTarget[idx] = (sum - bDivergence[ResolveLocalIndex(loc)] * edge * edge) / 6.0;
}

[shader("compute")]
[numthreads(4, 4, 4)]
void ProjectVelocityEntry(uint3 invocation : SV_DispatchThreadID)
{
    if (invocation.x >= uPlume.VelocityExtent.x ||
        invocation.y >= uPlume.VelocityExtent.y ||
        invocation.z >= uPlume.VelocityExtent.z)
    {
        return;
    }
    int3   loc = int3(invocation);
    float4 own = LoadVelocityLocal(loc);
    if (own.w > 0.5)
    {
        uLatticeTarget[ResolveVelocityTexel(uPlume, loc)] = own;
        return;
    }
    float  centre = bPressureSource[ResolvePressureIndex(loc)];
    float  scale  = 0.5 / uPlume.Lattice.y;
    float3 grad   = float3(
        ResolveNeighbourPressure(loc + int3(1, 0, 0), centre) - ResolveNeighbourPressure(loc - int3(1, 0, 0), centre),
        ResolveNeighbourPressure(loc + int3(0, 1, 0), centre) - ResolveNeighbourPressure(loc - int3(0, 1, 0), centre),
        ResolveNeighbourPressure(loc + int3(0, 0, 1), centre) - ResolveNeighbourPressure(loc - int3(0, 0, 1), centre)) * scale;
    float3 velocity = own.xyz - grad;
    float  spd      = length(velocity);
    if (spd > kPlumeSpeedCeiling)
    {
        velocity *= (kPlumeSpeedCeiling / spd);
    }
    uLatticeTarget[ResolveVelocityTexel(uPlume, loc)] = float4(velocity, 0.0);
}
