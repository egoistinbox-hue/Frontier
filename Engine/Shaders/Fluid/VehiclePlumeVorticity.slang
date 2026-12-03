/*============================================================================================================================================
                                                        VEHICLEPLUMEVORTICITY.SLANG
============================================================================================================================================*/
// 1:1 Frontier Z-Up Slang port of Experimental/VehicleHmiPrototype PlumeVorticity.wgsl.
// Fedkiw-Stam-Jensen vorticity confinement on the coarse 2h velocity lattice.

import VehiclePlumeCommon;

[[vk::binding(0, 0)]] ConstantBuffer<VehiclePlumeRecord>          uPlume;
[[vk::binding(1, 0)]] Texture3D<float4>                           tVelocityState;
[[vk::binding(2, 0)]] RWStructuredBuffer<float4>                  bCurl;
[[vk::binding(3, 0)]] [format("rgba16f")] RWTexture3D<float4>     uLatticeTarget;

float4 LoadVelocityLocal(int3 localCell)
{
    int3 clamped = clamp(localCell, int3(0, 0, 0), int3(uPlume.VelocityExtent.xyz) - int3(1, 1, 1));
    int3 texel   = ResolveVelocityTexel(uPlume, clamped);
    return tVelocityState.Load(int4(texel, 0));
}

uint ResolveLocalIndex(int3 localCell)
{
    int3 ext     = int3(uPlume.VelocityExtent.xyz);
    int3 clamped = clamp(localCell, int3(0, 0, 0), ext - int3(1, 1, 1));
    return uint((clamped.z * ext.y + clamped.y) * ext.x + clamped.x);
}

[shader("compute")]
[numthreads(4, 4, 4)]
void ResolveCurlEntry(uint3 invocation : SV_DispatchThreadID)
{
    if (invocation.x >= uPlume.VelocityExtent.x ||
        invocation.y >= uPlume.VelocityExtent.y ||
        invocation.z >= uPlume.VelocityExtent.z)
    {
        return;
    }
    int3   loc   = int3(invocation);
    float  scale = 0.5 / uPlume.Lattice.y;
    float3 xp = LoadVelocityLocal(loc + int3(1, 0, 0)).xyz;
    float3 xm = LoadVelocityLocal(loc - int3(1, 0, 0)).xyz;
    float3 yp = LoadVelocityLocal(loc + int3(0, 1, 0)).xyz;
    float3 ym = LoadVelocityLocal(loc - int3(0, 1, 0)).xyz;
    float3 zp = LoadVelocityLocal(loc + int3(0, 0, 1)).xyz;
    float3 zm = LoadVelocityLocal(loc - int3(0, 0, 1)).xyz;
    float3 omega = float3((yp.z - ym.z) - (zp.y - zm.y),
                          (zp.x - zm.x) - (xp.z - xm.z),
                          (xp.y - xm.y) - (yp.x - ym.x)) * scale;
    bCurl[ResolveLocalIndex(loc)] = float4(omega, length(omega));
}

[shader("compute")]
[numthreads(4, 4, 4)]
void ConfineVorticityEntry(uint3 invocation : SV_DispatchThreadID)
{
    if (invocation.x >= uPlume.VelocityExtent.x ||
        invocation.y >= uPlume.VelocityExtent.y ||
        invocation.z >= uPlume.VelocityExtent.z)
    {
        return;
    }
    int3   loc      = int3(invocation);
    float4 own      = LoadVelocityLocal(loc);
    float3 velocity = own.xyz;
    if (own.w < 0.5 && uPlume.Forces.z > 0.0)
    {
        float  scale = 0.5 / uPlume.Lattice.y;
        float3 eta   = float3(
            bCurl[ResolveLocalIndex(loc + int3(1, 0, 0))].w - bCurl[ResolveLocalIndex(loc - int3(1, 0, 0))].w,
            bCurl[ResolveLocalIndex(loc + int3(0, 1, 0))].w - bCurl[ResolveLocalIndex(loc - int3(0, 1, 0))].w,
            bCurl[ResolveLocalIndex(loc + int3(0, 0, 1))].w - bCurl[ResolveLocalIndex(loc - int3(0, 0, 1))].w) * scale;
        float len = length(eta);
        if (len > 1.0e-5)
        {
            float3 omega = bCurl[ResolveLocalIndex(loc)].xyz;
            velocity += uPlume.Forces.z * uPlume.Lattice.y * cross(eta / len, omega) * uPlume.Lattice.w;
        }
    }
    uLatticeTarget[ResolveVelocityTexel(uPlume, loc)] = float4(velocity, own.w);
}
