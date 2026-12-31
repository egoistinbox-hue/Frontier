/*============================================================================================================================================
                                                      WORLDCLUSTERCULLCOMPUTE.SLANG
============================================================================================================================================*/
// Two-Phase GPU-Driven Instanced Cluster Culler:
//   - Binary-searches InstanceClusterPrefix -> (InstanceIdx, GlobalClusterIdx) in O(log N)
//   - Exact crack-free Continuous Monotonic DAG LOD cut (1:1 parity with ClusterPyramid::SelectMonotonicCut)
//   - 6-plane camera frustum + conservative normal-cone backface cull
//   - Phase 1: Prev-Frame Reversed-Z Hi-Z occlusion test -> visible clusters write VkDrawIndexedIndirectCommand,
//              occluded clusters append to Phase2CandidateBuf
//   - Phase 2: Dispatched via vkCmdDispatchIndirect -> re-tests Phase2CandidateBuf against fresh Current-Frame Phase-1 Hi-Z
//              so newly revealed clusters NEVER pop or disappear!

struct GpuClusterHeader128
{
    float4 SphereCenterRadius;   // xyz = local bounding sphere center, w = radius [m]
    float4 BoundsMinTriStart;    // xyz = local AABB min, w = asfloat(GlobalTriStartOffset)
    float4 BoundsMaxMeta;        // xyz = local AABB max, w = asfloat(TriCount | (Lod<<16) | (DomMat<<24))
    float4 NormalConeSinCutoff;  // xyz = unit cone axis, w = sin(cutoff) (>= 0.99 disables)
    float4 SelfLodSphere;        // xyz = producing-group LOD sphere center, w = radius [m]
    float4 CoarserLodSphere;     // xyz = coarser-group LOD sphere center, w = radius [m]
    float4 ErrorsAndGroups;      // x = FinerSelfErrorMeters, y = CoarserThresholdErrorMeters, z = asfloat(ProdGroup), w = asfloat(EnclGroup)
    uint4  PoolOffsets;          // x = MeshVertexBase, y = MaxHierarchyLevel, z = ClusterOrdInAsset, w = AssetCoarsestAllowedLevel
};

struct GpuClusterInstance128
{
    float4 LocalToWorldRow0;     // (Xx, Yx, Zx, Tx)
    float4 LocalToWorldRow1;     // (Xy, Yy, Zy, Ty)
    float4 LocalToWorldRow2;     // (Xz, Yz, Zz, Tz)
    float4 NormalToWorldRow0;    // (N00, N01, N02, MaxAxisScale)
    float4 NormalToWorldRow1;    // (N10, N11, N12, MinAxisScale)
    float4 NormalToWorldRow2;    // (N20, N21, N22, asfloat(DefaultMaterialSlot))
    uint4  ClusterSpanMeta;      // x = AssetClusterBase, y = AssetClusterCount, z = GlobalClusterPrefixStart, w = Flags
    float4 PrevTranslationPad;   // xyz = PreviousWorldTranslation, w = asfloat(InstanceOrdinal)
};

struct VkDrawIndirectCmd16
{
    uint vertexCount;
    uint instanceCount;
    uint firstVertex;
    uint firstInstance;
};

struct ClusterCullUniforms256
{
    float4 CamOriginTanX;         // Current camera: xyz = Origin,  w = TanHalfFovX
    float4 CamRightTanY;          // Current camera: xyz = Right,   w = TanHalfFovY
    float4 CamUpNearZ;            // Current camera: xyz = Up,      w = NearZ
    float4 CamForwardFarZ;        // Current camera: xyz = Forward, w = FarZ
    float4 PrevCamOriginTanX;     // Previous camera for Phase-1 Hi-Z reprojection
    float4 PrevCamRightTanY;
    float4 PrevCamUpNearZ;
    float4 PrevCamForwardFarZ;
    float4 LodAndViewportParams;  // x = PixelsPerRadian, y = MaxLodErrorPx (<=0 => Level 0), z = ViewportW, w = ViewportH
    uint4  CountsAndFlags;        // x = InstanceCount, y = TotalCandidateWorkItems, z = MaxVisibleDraws, w = HiZMipCount
    uint4  ControlMask;           // x = PrevHiZValid (0/1), y = EnableBackfaceCull (0/1), z = ForcedLodLevel (0xFFFFFFFF=auto), w = EnableHiZ (0/1)
    uint4  ReservedPad;           // x = merged commands (0/1)
};

[[vk::binding(0, 0)]] ConstantBuffer<ClusterCullUniforms256>    CullUni;
[[vk::binding(1, 0)]] StructuredBuffer<GpuClusterHeader128>     ClusterHeaders;
[[vk::binding(2, 0)]] StructuredBuffer<GpuClusterInstance128>   InstanceTable;
[[vk::binding(3, 0)]] StructuredBuffer<uint>                    InstanceClusterPrefix;
[[vk::binding(4, 0)]] Sampler2D<float>                          HiZPyramidTex;
[[vk::binding(5, 0)]] RWStructuredBuffer<VkDrawIndirectCmd16>   Phase1IndirectCmds;
[[vk::binding(6, 0)]] RWStructuredBuffer<VkDrawIndirectCmd16>   Phase2IndirectCmds;
[[vk::binding(7, 0)]] RWStructuredBuffer<uint4>                       VisibleDrawTable;      // (InstIdx, GlobalClusterIdx, GlobalClusterOrd, 0)
[[vk::binding(8, 0)]] RWStructuredBuffer<uint4>                       Phase2CandidateTable;  // (InstIdx, GlobalClusterIdx, GlobalClusterOrd, 0)
[[vk::binding(9, 0)]] RWStructuredBuffer<uint>                        IndirectCounters;      // [0]=P1Draws,[1]=P2Draws,[2]=TotalSlots,[3]=P2Cands,[4]=Lod,[5]=Frust,[6]=Backf,[7]=HiZ
[[vk::binding(10, 0)]] RWStructuredBuffer<uint>                       Phase2DispatchIndirect;// [0]=GroupsX, [1]=1, [2]=1

float3 TransformPointAffine(GpuClusterInstance128 Inst, float3 P)
{
    return float3(
        dot(Inst.LocalToWorldRow0.xyz, P) + Inst.LocalToWorldRow0.w,
        dot(Inst.LocalToWorldRow1.xyz, P) + Inst.LocalToWorldRow1.w,
        dot(Inst.LocalToWorldRow2.xyz, P) + Inst.LocalToWorldRow2.w);
}

float3 TransformNormalAffine(GpuClusterInstance128 Inst, float3 N)
{
    float3 W = float3(
        dot(Inst.NormalToWorldRow0.xyz, N),
        dot(Inst.NormalToWorldRow1.xyz, N),
        dot(Inst.NormalToWorldRow2.xyz, N));
    float L2 = dot(W, W);
    return (L2 > 1.0e-10) ? (W * rsqrt(L2)) : float3(0.0, 0.0, 1.0);
}

bool TestSphereInCameraFrustum(
    float3 CenterW,
    float  RadiusW,
    float3 CamO,
    float3 CamR,
    float3 CamU,
    float3 CamF,
    float  TanX,
    float  TanY,
    float  NearZ,
    float  FarZ)
{
    float3 Rel = CenterW - CamO;
    float  Vx  = dot(Rel, CamR);
    float  Vy  = dot(Rel, CamU);
    float  Vz  = dot(Rel, CamF);

    if (Vz + RadiusW < NearZ || Vz - RadiusW > FarZ)
    {
        return false;
    }
    // Exact plane distance tests against left/right/bottom/top frustum planes
    float InvLenX = rsqrt(1.0 + TanX * TanX);
    float InvLenY = rsqrt(1.0 + TanY * TanY);
    if ((abs(Vx) - Vz * TanX) * InvLenX > RadiusW)
    {
        return false;
    }
    if ((abs(Vy) - Vz * TanY) * InvLenY > RadiusW)
    {
        return false;
    }
    return true;
}

// Conservative Reversed-Z Hi-Z occlusion query over projected 8-corner world AABB.
// Returns true ONLY when the entire cluster AABB is strictly farther than the farthest occluder in its Hi-Z footprint.
bool TestClusterOccludedByHiZ(
    GpuClusterInstance128 Inst,
    float3                LocalMin,
    float3                LocalMax,
    float3                CamO,
    float3                CamR,
    float3                CamU,
    float3                CamF,
    float                 TanX,
    float                 TanY,
    float                 NearZ,
    float                 FarZ)
{
    uint MipCount = CullUni.CountsAndFlags.w;
    if (MipCount == 0u)
    {
        return false;
    }

    float2 UvMin = float2( 1.0e9,  1.0e9);
    float2 UvMax = float2(-1.0e9, -1.0e9);
    float  MinVz = 1.0e9;

    [unroll]
    for (uint C = 0u; C < 8u; ++C)
    {
        float3 LP = float3(
            ((C & 1u) != 0u) ? LocalMax.x : LocalMin.x,
            ((C & 2u) != 0u) ? LocalMax.y : LocalMin.y,
            ((C & 4u) != 0u) ? LocalMax.z : LocalMin.z);
        float3 WP  = TransformPointAffine(Inst, LP);
        float3 Rel = WP - CamO;
        float  Vz  = dot(Rel, CamF);
        // Any corner near or behind near plane -> conservatively visible
        if (Vz <= NearZ + 0.05)
        {
            return false;
        }
        MinVz = min(MinVz, Vz);
        float NdcX =  dot(Rel, CamR) / (Vz * TanX);
        float NdcY = -dot(Rel, CamU) / (Vz * TanY);
        float2 Uv  = float2(0.5 + 0.5 * NdcX, 0.5 + 0.5 * NdcY);
        UvMin      = min(UvMin, Uv);
        UvMax      = max(UvMax, Uv);
    }

    // If completely offscreen in the test camera (e.g. fast rotation vs PrevCam), conservatively treat as visible
    if (UvMax.x < 0.0 || UvMin.x > 1.0 || UvMax.y < 0.0 || UvMin.y > 1.0)
    {
        return false;
    }
    UvMin = saturate(UvMin);
    UvMax = saturate(UvMax);

    float ViewW = max(1.0, CullUni.LodAndViewportParams.z);
    float ViewH = max(1.0, CullUni.LodAndViewportParams.w);
    float RectW = max(1.0, (UvMax.x - UvMin.x) * ViewW);
    float RectH = max(1.0, (UvMax.y - UvMin.y) * ViewH);
    float MaxDim = max(RectW, RectH);

    // Choose mip where the footprint spans <= 2x2 texels so 4 corner taps cover 100% of the AABB footprint
    uint Mip = uint(clamp(ceil(log2(max(1.0, MaxDim * 0.5))), 0.0, float(MipCount - 1u)));
    int  MipW = max(1, int(ViewW) >> int(Mip));
    int  MipH = max(1, int(ViewH) >> int(Mip));

    int X0 = clamp(int(floor(UvMin.x * float(MipW))), 0, MipW - 1);
    int X1 = clamp(int(floor(UvMax.x * float(MipW))), 0, MipW - 1);
    int Y0 = clamp(int(floor(UvMin.y * float(MipH))), 0, MipH - 1);
    int Y1 = clamp(int(floor(UvMax.y * float(MipH))), 0, MipH - 1);

    float D00 = HiZPyramidTex.Load(int3(X0, Y0, int(Mip)));
    float D10 = HiZPyramidTex.Load(int3(X1, Y0, int(Mip)));
    float D01 = HiZPyramidTex.Load(int3(X0, Y1, int(Mip)));
    float D11 = HiZPyramidTex.Load(int3(X1, Y1, int(Mip)));
    float MinOccluderZ = min(min(D00, D10), min(D01, D11));

    // Closest possible Reversed-Z NDC depth of this cluster (ClipZ / ClipW, with scale-invariant conservative pull)
    float SafeMinVz   = max(NearZ, MinVz * 0.995 - 0.01);
    float ClusterMaxZ = (NearZ * (FarZ - SafeMinVz)) / max(1.0e-4, SafeMinVz * (FarZ - NearZ));
    return ClusterMaxZ < MinOccluderZ;
}

uint FindInstanceIndexByWorkItem(uint WorkIdx, uint InstanceCount)
{
    uint Lo = 0u;
    uint Hi = InstanceCount;
    while (Lo + 1u < Hi)
    {
        uint Mid = (Lo + Hi) >> 1u;
        if (InstanceClusterPrefix[Mid] <= WorkIdx)
        {
            Lo = Mid;
        }
        else
        {
            Hi = Mid;
        }
    }
    return Lo;
}

void EmitIndirectClusterDraw(
    uint                PhaseIdx,
    uint                InstIdx,
    uint                GlobalClusterIdx,
    uint                GlobalClusterOrd,
    GpuClusterHeader128 Cl,
    uint                BlendCode)
{
    uint MaxDraws = CullUni.CountsAndFlags.z;
    uint DrawSlot = 0u;
    InterlockedAdd(IndirectCounters[2], 1u, DrawSlot);
    if (DrawSlot >= MaxDraws)
    {
        return;
    }

    uint CmdIdx = 0u;
    InterlockedAdd(IndirectCounters[PhaseIdx], 1u, CmdIdx);
    if (CmdIdx >= MaxDraws)
    {
        return;
    }

    uint MetaWord       = asuint(Cl.BoundsMaxMeta.w);
    uint TriCount       = MetaWord & 0xFFFFu;

    VisibleDrawTable[DrawSlot] = uint4(InstIdx, GlobalClusterIdx, GlobalClusterOrd, BlendCode);

    // Merged mode: one command per phase, one instance per cluster. The slots keep their order, so overlapping coplanar
    // surfaces resolve exactly as with one command per cluster
    if (CullUni.ReservedPad.x != 0u)
    {
        if (PhaseIdx != 0u)
        {
            uint Unused = 0u;
            InterlockedAdd(Phase2IndirectCmds[0].instanceCount, 1u, Unused);
        } // End if (second phase check)
        return;
    } // End if (merged mode check)

    VkDrawIndirectCmd16 Cmd;
    Cmd.vertexCount   = TriCount * 3u;
    Cmd.instanceCount = 1u;
    Cmd.firstVertex   = 0u;
    Cmd.firstInstance = DrawSlot;

    if (PhaseIdx == 0u)
    {
        Phase1IndirectCmds[CmdIdx] = Cmd;
    }
    else
    {
        Phase2IndirectCmds[CmdIdx] = Cmd;
    }
}

// Continuous crack-free detail cut, restricted to the levels in VRAM. FinestLevel zero gives the full-detail cut of
// ClusterPyramid::SelectMonotonicCut. Clusters without a coarser replacement are always in VRAM.
bool SelectsCluster(GpuClusterHeader128 Cl, GpuClusterInstance128 Inst, uint LodLevel, uint MaxHierLvl, uint CoarsestAllowed, uint FinestLevel)
{
    float PixelsPerRad = max(1.0, CullUni.LodAndViewportParams.x);
    float MaxErrorPx   = CullUni.LodAndViewportParams.y;
    uint  ForcedLod    = CullUni.ControlMask.z;
    bool  Topmost      = LodLevel >= CoarsestAllowed || Cl.ErrorsAndGroups.y >= 1.0e20;
    if (LodLevel < FinestLevel && !Topmost)
    {
        return false;
    } // End if (missing triangles check)
    bool FullDetailOnly = MaxErrorPx <= 0.0 || CoarsestAllowed == 0u || MaxHierLvl == 0u;
    if (ForcedLod != 0xFFFFFFFFu || FullDetailOnly)
    {
        uint TargetLvl = max((ForcedLod != 0xFFFFFFFFu) ? ForcedLod : 0u, FinestLevel);
        TargetLvl      = min(TargetLvl, min(MaxHierLvl, CoarsestAllowed));
        return (LodLevel == TargetLvl) || (LodLevel < TargetLvl && Topmost);
    } // End if (fixed level check)
    if (LodLevel > CoarsestAllowed)
    {
        return false;
    } // End if (coarse limit check)
    // Exact inverse affine transform into local space via transpose(NormalToWorld3x3) = diag(1/S) * R_z^T
    float3 DeltaW   = CullUni.CamOriginTanX.xyz - float3(Inst.LocalToWorldRow0.w, Inst.LocalToWorldRow1.w, Inst.LocalToWorldRow2.w);
    float3 LocalCam = float3(
        dot(float3(Inst.NormalToWorldRow0.x, Inst.NormalToWorldRow1.x, Inst.NormalToWorldRow2.x), DeltaW),
        dot(float3(Inst.NormalToWorldRow0.y, Inst.NormalToWorldRow1.y, Inst.NormalToWorldRow2.y), DeltaW),
        dot(float3(Inst.NormalToWorldRow0.z, Inst.NormalToWorldRow1.z, Inst.NormalToWorldRow2.z), DeltaW));
    float SelfDist  = max(1.0e-4, length(Cl.SelfLodSphere.xyz - LocalCam) - max(0.0, Cl.SelfLodSphere.w));
    float SelfErrPx = (Cl.ErrorsAndGroups.x <= 0.0) ? 0.0 : ((Cl.ErrorsAndGroups.x / SelfDist) * PixelsPerRad);
    float UpperErrPx = 1.0e30;
    if (LodLevel < CoarsestAllowed && Cl.ErrorsAndGroups.y < 1.0e20)
    {
        float UpperDist = max(1.0e-4, length(Cl.CoarserLodSphere.xyz - LocalCam) - max(0.0, Cl.CoarserLodSphere.w));
        UpperErrPx      = (Cl.ErrorsAndGroups.y / UpperDist) * PixelsPerRad;
    } // End if (coarser replacement check)
    // The finer clusters are not in VRAM at or below FinestLevel, so this one has to stand in for them
    bool SelfAcceptable = (LodLevel <= FinestLevel) || (SelfErrPx <= MaxErrorPx);
    return SelfAcceptable && (UpperErrPx > MaxErrorPx);
}

[shader("compute")]
[numthreads(64, 1, 1)]
void ClusterCullPhase1Entry(uint3 Tid : SV_DispatchThreadID)
{
    uint TotalWork = CullUni.CountsAndFlags.y;
    uint WorkIdx   = Tid.x;
    if (WorkIdx >= TotalWork)
    {
        return;
    }

    uint InstCount        = CullUni.CountsAndFlags.x;
    uint InstIdx          = FindInstanceIndexByWorkItem(WorkIdx, InstCount);
    GpuClusterInstance128 Inst = InstanceTable[InstIdx];

    // Flags: bit 0 = Visible, bit 2 = TransparentGlass (opaque primary VisBuffer skips transparent glass shells)
    uint InstFlags = Inst.ClusterSpanMeta.w;
    if ((InstFlags & 1u) == 0u || (InstFlags & 4u) != 0u)
    {
        return;
    }

    uint LocalClusterIdx  = WorkIdx - InstanceClusterPrefix[InstIdx];
    uint GlobalClusterIdx = Inst.ClusterSpanMeta.x + LocalClusterIdx;
    uint GlobalClusterOrd = Inst.ClusterSpanMeta.z + LocalClusterIdx;
    GpuClusterHeader128 Cl = ClusterHeaders[GlobalClusterIdx];

    uint MetaWord = asuint(Cl.BoundsMaxMeta.w);
    uint TriCount = MetaWord & 0xFFFFu;
    uint LodLevel = (MetaWord >> 16u) & 0xFFu;
    if (TriCount == 0u)
    {
        return;
    }

    // 1. Continuous Crack-Free Monotonic DAG LOD Cut (exact 1:1 parity with ClusterPyramid::SelectMonotonicCut)
    float MaxScale        = max(1.0e-4, Inst.NormalToWorldRow0.w);
    uint  MaxHierLvl      = Cl.PoolOffsets.y;
    uint  CoarsestAllowed = Cl.PoolOffsets.w;
    uint  InstCapByte     = (InstFlags >> 8u) & 0xFFu;
    if (InstCapByte < 0xFFu)
    {
        CoarsestAllowed = min(CoarsestAllowed, InstCapByte);
    }

    // Streamed objects carry the finest level in VRAM, and while new detail blends in also the level shown before
    uint FinestLevel  = (InstFlags >> 16u) & 0xFu;
    uint EarlierLevel = (InstFlags >> 20u) & 0xFu;
    uint BlendWeight  = InstFlags >> 24u;
    bool PassLod      = SelectsCluster(Cl, Inst, LodLevel, MaxHierLvl, CoarsestAllowed, FinestLevel);
    uint BlendCode    = 0u;
    if (BlendWeight != 0u)
    {
        bool PassedBefore = EarlierLevel != 15u && SelectsCluster(Cl, Inst, LodLevel, MaxHierLvl, CoarsestAllowed, EarlierLevel);
        BlendCode         = (PassLod == PassedBefore) ? 0u : (PassLod ? BlendWeight : (256u + BlendWeight));
        PassLod           = PassLod || PassedBefore;
    } // End if (running blend check)

    if (!PassLod)
    {
        InterlockedAdd(IndirectCounters[4], 1u);
        return;
    }

    // 2. 6-Plane Camera Frustum Cull
    float3 SphereCenterW = TransformPointAffine(Inst, Cl.SphereCenterRadius.xyz);
    float  SphereRadW    = Cl.SphereCenterRadius.w * MaxScale;
    if (!TestSphereInCameraFrustum(
            SphereCenterW,
            SphereRadW,
            CullUni.CamOriginTanX.xyz,
            CullUni.CamRightTanY.xyz,
            CullUni.CamUpNearZ.xyz,
            CullUni.CamForwardFarZ.xyz,
            CullUni.CamOriginTanX.w,
            CullUni.CamRightTanY.w,
            CullUni.CamUpNearZ.w,
            CullUni.CamForwardFarZ.w))
    {
        InterlockedAdd(IndirectCounters[5], 1u);
        return;
    }

    // 3. Conservative Normal-Cone Backface Cull (only when cone is strictly narrower than hemisphere)
    if (CullUni.ControlMask.y != 0u && Cl.NormalConeSinCutoff.w < 0.92)
    {
        float3 ToCenter = SphereCenterW - CullUni.CamOriginTanX.xyz;
        float  Dist     = length(ToCenter);
        if (Dist > SphereRadW * 1.05 + 0.05)
        {
            float3 ConeDirW = TransformNormalAffine(Inst, Cl.NormalConeSinCutoff.xyz);
            float  SinBound = Cl.NormalConeSinCutoff.w + (SphereRadW / Dist);
            if (dot(ConeDirW, ToCenter / Dist) >= SinBound)
            {
                InterlockedAdd(IndirectCounters[6], 1u);
                return;
            }
        }
    }

    // 4. Phase-1 Prev-Frame Reversed-Z Hi-Z Occlusion Test (deferred to Phase 2 if occluded -> ZERO popping!)
    if (CullUni.ControlMask.w != 0u && CullUni.ControlMask.x != 0u)
    {
        if (TestClusterOccludedByHiZ(
                Inst,
                Cl.BoundsMinTriStart.xyz,
                Cl.BoundsMaxMeta.xyz,
                CullUni.PrevCamOriginTanX.xyz,
                CullUni.PrevCamRightTanY.xyz,
                CullUni.PrevCamUpNearZ.xyz,
                CullUni.PrevCamForwardFarZ.xyz,
                CullUni.PrevCamOriginTanX.w,
                CullUni.PrevCamRightTanY.w,
                CullUni.PrevCamUpNearZ.w,
                CullUni.PrevCamForwardFarZ.w))
        {
            uint CandIdx = 0u;
            InterlockedAdd(IndirectCounters[3], 1u, CandIdx);
            if (CandIdx < CullUni.CountsAndFlags.z)
            {
                Phase2CandidateTable[CandIdx] = uint4(InstIdx, GlobalClusterIdx, GlobalClusterOrd, BlendCode);
            }
            return;
        }
    }

    EmitIndirectClusterDraw(0u, InstIdx, GlobalClusterIdx, GlobalClusterOrd, Cl, BlendCode);
}

[shader("compute")]
[numthreads(1, 1, 1)]
void FinalizePhase2DispatchEntry(uint3 Tid : SV_DispatchThreadID)
{
    uint MaxDraws = CullUni.CountsAndFlags.z;
    IndirectCounters[0] = min(IndirectCounters[0], MaxDraws);
    IndirectCounters[2] = min(IndirectCounters[2], MaxDraws);
    uint CandCount      = min(IndirectCounters[3], MaxDraws);
    IndirectCounters[3] = CandCount;

    // Phase 2 continues behind the slots that phase 1 used
    if (CullUni.ReservedPad.x != 0u)
    {
        Phase1IndirectCmds[0].instanceCount = IndirectCounters[0];
        Phase2IndirectCmds[0].firstInstance = IndirectCounters[0];
    } // End if (merged mode check)

    Phase2DispatchIndirect[0] = (CandCount + 63u) / 64u;
    Phase2DispatchIndirect[1] = 1u;
    Phase2DispatchIndirect[2] = 1u;
}

[shader("compute")]
[numthreads(64, 1, 1)]
void ClusterCullPhase2Entry(uint3 Tid : SV_DispatchThreadID)
{
    uint CandIdx   = Tid.x;
    uint CandCount = IndirectCounters[3];
    if (CandIdx >= CandCount)
    {
        return;
    }

    uint4 CandRec           = Phase2CandidateTable[CandIdx];
    uint  InstIdx           = CandRec.x;
    uint  GlobalClusterIdx  = CandRec.y;
    uint  GlobalClusterOrd  = CandRec.z;
    GpuClusterInstance128 Inst = InstanceTable[InstIdx];
    GpuClusterHeader128   Cl   = ClusterHeaders[GlobalClusterIdx];

    // Re-test against fresh CURRENT-FRAME Phase-1 Reversed-Z Hi-Z pyramid with CURRENT camera!
    if (CullUni.ControlMask.w != 0u &&
        TestClusterOccludedByHiZ(
            Inst,
            Cl.BoundsMinTriStart.xyz,
            Cl.BoundsMaxMeta.xyz,
            CullUni.CamOriginTanX.xyz,
            CullUni.CamRightTanY.xyz,
            CullUni.CamUpNearZ.xyz,
            CullUni.CamForwardFarZ.xyz,
            CullUni.CamOriginTanX.w,
            CullUni.CamRightTanY.w,
            CullUni.CamUpNearZ.w,
            CullUni.CamForwardFarZ.w))
    {
        InterlockedAdd(IndirectCounters[7], 1u);
        return;
    }

    EmitIndirectClusterDraw(1u, InstIdx, GlobalClusterIdx, GlobalClusterOrd, Cl, CandRec.w);
}
