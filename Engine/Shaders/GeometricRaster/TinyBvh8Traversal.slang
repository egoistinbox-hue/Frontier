/*============================================================================================================================================
                                                        TINYBVH8TRAVERSAL.SLANG
============================================================================================================================================*/
// 🧩 Native Slang two-level TLAS + 8-wide quantized CWBVH8 traversal (tinybvh Ylitie-Karras-Laine 2017) with split 48 B / 64 B triangle streams

#ifndef FRONTIER_TINYBVH8_TRAVERSAL_SLANG
#define FRONTIER_TINYBVH8_TRAVERSAL_SLANG

static const uint kCwbvhInstanceFlagVisible          = 1u << 0u;                                                      // [mask]     - Instance bit0: participates in camera / primary rays
static const uint kCwbvhInstanceFlagCastShadows      = 1u << 1u;                                                      // [mask]     - Instance bit1: casts solar shadow rays
static const uint kCwbvhInstanceFlagOverrideMaterial = 1u << 2u;                                                      // [mask]     - Instance bit2: InstanceFlags.y replaces the per-triangle material slot
static const uint kCwbvhInstanceThinGlassShadowBit   = 1u << 3u;                                                      // [mask]     - Instance bit3: glass transmits tinted light instead of blocking (shadow traversal)
static const uint kCwbvhOpaqueShadowBit              = 1u << 31u;                                                     // [mask]     - Triangle tag bit31: opaque blocker; 0 => thin glass (accumulate transmittance, never terminate)

struct GpuCwbvhTriShading64
{
    float4 Normal0AndMeta;      // xyz = Local smooth Normal0, w = asfloat(MetaWord)
    float4 Normal1AndUvA;       // xyz = Local smooth Normal1, w = asfloat(UvWordA)
    float4 Normal2AndUvB;       // xyz = Local smooth Normal2, w = asfloat(UvWordB)
    uint4  MaterialClusterPack; // x = MaterialSlot|(OpaqueBit<<16), y = LocalClusterOrd, z = PackedGeomN, w = asuint(SelfErr)
};

struct GpuCwbvhTlasNode32
{
    float4 BoundsMinLeftFirst;  // xyz = World AABB min, w = asfloat(LeftChildOrFirstPrim)
    float4 BoundsMaxCount;      // xyz = World AABB max, w = asfloat(PrimCount: 0 => internal, >0 => leaf)
};

struct GpuCwbvhTlasInstance128
{
    float4 WorldToLocalRow0;
    float4 WorldToLocalRow1;
    float4 WorldToLocalRow2;
    float4 LocalToWorldRow0;
    float4 LocalToWorldRow1;
    float4 LocalToWorldRow2;
    uint4  BlasOffsets;         // x = NodeBaseIndex (in 80 B nodes), y = TriBaseFloat4, z = ShadingBaseIndex, w = ClusterBase
    uint4  InstanceFlags;       // x = Flags, y = OverrideMatSlot, z = InstOrd, w = BlasNodeCount
};

// 💡 CWBVH stores each child-box coordinate as one byte holding only an IEEE-754 exponent. Decoding is a pure bit
//    shuffle into the exponent field (no multiply): the byte already encodes 2^(e-127) relative to the node scale E4.
float4 CwbvhUnpackQ8x4(uint Word)
{
    const uint M = 0x007F8000u;                                                                                       // [mask]     - IEEE-754 exponent field (bits 23..30): strips sign + mantissa of each packed byte
    const uint B = 0x3F800000u;                                                                                       // [mask]     - 1.0f bit pattern (bias 127): OR-ing restores the exponent bias so byte e decodes as 2^(e-127)
    return asfloat((uint4(Word << 15u, Word << 7u, Word >> 1u, Word >> 9u) & M) | B);                                 // [-]         - Shifts 0/8/16/24 bit up by 7 into the exponent slot of each lane (byte k -> bits 23+8k)
}

// 💡 Tests all 8 quantized child boxes of one node with 2 x 4-wide SIMD slab tests. Meta byte layout per child:
//    bits 0..4 slot index | bit 5 'inner' pair | bits 5..7 default child. Returns a 32-bit mask: bits 24..31 =
//    child hits, bits 0..23 = triangle hits (matches tinybvh CWBVH 'HitMask' packing).
uint CwbvhChildHits4(
    uint   Meta4,
    uint   OctInv4,
    float4 LoX4,
    float4 HiX4,
    float4 LoY4,
    float4 HiY4,
    float4 LoZ4,
    float4 HiZ4,
    float3 IDir,
    float3 Orig,
    float  TMax)
{
    uint   IsInner4   = (Meta4 & (Meta4 << 1u)) & 0x10101010u;                                                        // [mask]     - Bit4 of each meta byte = CWBVH 'inner node' marker; (m & m<<1) tests bits 4+5 so only both-set bytes survive
    uint   InnerMask4 = (IsInner4 << 4u) - (IsInner4 >> 4u);                                                          // [-]         - 0x10 -> (0x100 - 0x1) = 0xFF per byte: expands the marker into a full-byte mask with zero branches
    uint   BitIndex4  = (Meta4 ^ (OctInv4 & InnerMask4)) & 0x1F1F1F1Fu;                                               // [mask]     - Low 5 bits per byte = child slot index; XOR flips the 3 octant bits for inner nodes (ray-direction ordering)
    uint   ChildBits4 = (Meta4 >> 5u) & 0x07070707u;                                                                  // [mask]     - Bits 5..7 per byte = 3-bit default child used when the ray misses all quantized children
    float4 TMin4      = max(max(max(mad(LoX4, IDir.x, Orig.x), mad(LoY4, IDir.y, Orig.y)), mad(LoZ4, IDir.z, Orig.z)), 0.0);
    float4 TMax4      = min(min(min(mad(HiX4, IDir.x, Orig.x), mad(HiY4, IDir.y, Orig.y)), mad(HiZ4, IDir.z, Orig.z)), TMax);
    uint4  Shift8     = uint4(0u, 8u, 16u, 24u);                                                                      // [-]         - Byte lane selectors 0..3
    uint4  LaneBits   = ((uint4(ChildBits4) >> Shift8) & 255u) << ((uint4(BitIndex4) >> Shift8) & 31u);               // [mask]     - 255 = one byte; 31 = keep 5-bit shift amount inside a 32-bit word
    uint4  Masked     = select(TMin4 <= TMax4, LaneBits, uint4(0u));
    return (Masked.x | Masked.y) | (Masked.z | Masked.w);
}

bool CwbvhIntersectAabbSlab(float3 O, float3 InvD, float3 BMin, float3 BMax, float MinT, float MaxT, out float OutEntryT)
{
    float3 T0   = (BMin - O) * InvD;
    float3 T1   = (BMax - O) * InvD;
    float3 Lo   = min(T0, T1);
    float3 Hi   = max(T0, T1);
    float  TMin = max(max(Lo.x, max(Lo.y, Lo.z)), MinT);
    float  TMax = min(min(Hi.x, min(Hi.y, Hi.z)), MaxT);
    OutEntryT   = TMin;
    return TMin <= TMax;
}

float3 CwbvhUnpackOctNormal32(uint Packed)
{
    float Ox = float(Packed & 0xFFFFu) * (2.0 / 65535.0) - 1.0;                                                       // [-]         - 16-bit octahedral axis: [0,65535] -> [-1,+1]
    float Oy = float((Packed >> 16u) & 0xFFFFu) * (2.0 / 65535.0) - 1.0;                                              // [-]         - High 16 bits = second octahedral axis
    float Oz = 1.0 - abs(Ox) - abs(Oy);
    if (Oz < 0.0)
    {
        float Nx = (1.0 - abs(Oy)) * (Ox >= 0.0 ? 1.0 : -1.0);
        float Ny = (1.0 - abs(Ox)) * (Oy >= 0.0 ? 1.0 : -1.0);
        Ox = Nx;
        Oy = Ny;
    }
    return normalize(float3(Ox, Oy, Oz));
}

// Traverses a single 8-wide quantized CWBVH8 BLAS in object space.
// Note: D is untransformed-length M^-1 * WorldDir, so hit t equals exact world-space distance in meters!
[noinline]
// 📝 Ray setup below mirrors tinybvh's CWBVH 'precompute': SafeD floor -> reciprocal RD -> quantized RDs (x256),
//    3-bit octant from sign bits (OctInv4) and three all-ones sign masks for branch-free min/max swaps.
bool TraverseSingleBlasCwbvh8(
    StructuredBuffer<float4> CwbvhNodes,
    StructuredBuffer<float4> CwbvhTris,
    uint                     NodeBaseIdx,
    uint                     TriBaseFloat4,
    float3                   O,
    float3                   D,
    float                    MinT,
    inout float              InOutTMax,
    bool                     AnyHit,
    out float2               OutUV,
    out uint                 OutLocalPrim,
    out float3               OutLocalGeomN)
{
    OutUV         = float2(0.0, 0.0);
    OutLocalPrim  = 0u;
    OutLocalGeomN = float3(0.0, 0.0, 1.0);

    float3 SafeD   = select(abs(D) > float3(1.0e-12), D, float3(1.0e-12));                                            // [-]         - 1e-12 floor on |D| components before reciprocal: blocks Inf/NaN for axis-aligned rays
    float3 RD      = 1.0 / SafeD;
    float3 RDs     = RD * 256.0;                                                                                      // [1/m]      - Scales the reciprocal into CWBVH quantized node space (256 levels per unit extent)
    uint   OctInv4 = (7u - (((asuint(SafeD.x) >> 29u) & 4u) | ((asuint(SafeD.y) >> 30u) & 2u) | (asuint(SafeD.z) >> 31u))) * 0x01010101u; // [-]         - Sign bits x@29(->4) y@30(->2) z@31(->1) build a 3-bit octant; 7-x inverts it; *0x01010101 replicates to 4 bytes
    uint   SignMx  = 0u - (asuint(RD.x) >> 31u);                                                                      // [mask]     - 0xFFFFFFFF when RD.x < 0 (else 0): branch-free sign mask for min/max swap
    uint   SignMy  = 0u - (asuint(RD.y) >> 31u);                                                                      // [mask]     - Same for y
    uint   SignMz  = 0u - (asuint(RD.z) >> 31u);                                                                      // [mask]     - Same for z

    static const uint kBlasStackMax = 24u;                                                                            // [count]    - Max deferred child groups per ray (tinybvh default); deeper trees drop extra siblings, trading exactness for registers
    uint Stack[kBlasStackMax];
    Stack[0]        = 0u;
    uint StackPtr   = 0u;
    uint2 NGroup    = uint2(0u, 0x80000000u);                                                                         // [-]         - Bit31 sentinel = 'visit child 0' so the first loop iteration fetches the root node
    uint2 TGroup    = uint2(0u, 0u);
    uint ParentNode = 0u;
    bool HitAny     = false;

    [loop]
    while (true)
    {
        if (NGroup.y > 0x00FFFFFFu)                                                                                   // [mask]     - Bits 24..31 hold child-hit mask; low 24 bits hold triangle-hit mask (CWBVH 8 child / 24 tri packing)
        {
            uint IMask         = NGroup.y;
            uint ChildBitIdx   = firstbithigh(NGroup.y);
            uint ChildNodeBase = NGroup.x;
            NGroup.y &= ~(1u << ChildBitIdx);                                                                         // [-]         - Consume exactly one child per iteration (closest-first via firstbithigh)
            if (NGroup.y > 0x00FFFFFFu && StackPtr < kBlasStackMax)                                                   // [mask]     - Bits 24..31 hold child-hit mask; low 24 bits hold triangle-hit mask (CWBVH 8 child / 24 tri packing)
            {
                Stack[StackPtr++] = (ParentNode << 8u) | (NGroup.y >> 24u);                                           // [-]         - Pack: parent index << 8 | remaining 8-bit child mask (revisited on pop)
            }
            uint SlotIdx    = (ChildBitIdx - 24u) ^ (OctInv4 & 255u);                                                 // [-]         - Child slot 0..7, XOR-flipped by ray octant => front-to-back traversal order
            uint RelIdx     = countbits(IMask & ~(0xFFFFFFFFu << SlotIdx));                                           // [-]         - Relative child index = popcount of lower-present children (compressed child layout)
            uint LocalNode  = ChildNodeBase + RelIdx;
            uint GlobalAddr = (NodeBaseIdx + LocalNode) * 5u;                                                         // [idx]      - Each CWBVH8 node = 5 x float4 = 80 B (N0 bounds/E4, N1 indices/meta, N2..N4 quantized child boxes)

            float4 N0 = CwbvhNodes[GlobalAddr + 0u];
            float4 N1 = CwbvhNodes[GlobalAddr + 1u];
            float4 N2 = CwbvhNodes[GlobalAddr + 2u];
            float4 N3 = CwbvhNodes[GlobalAddr + 3u];
            float4 N4 = CwbvhNodes[GlobalAddr + 4u];

            uint E4    = asuint(N0.w);
            ParentNode = LocalNode;
            NGroup.x   = asuint(N1.x);                                                                                // [idx]      - N1.x = first child node index (asuint: stored as raw bits)
            TGroup     = uint2(asuint(N1.y), 0u);                                                                     // [idx]      - N1.y = first triangle index

            float3 IDir = float3(
                asfloat((E4 & 255u) << 23u) * RDs.x,                                                                  // [-]         - E4 bytes 0..2 = per-axis quantized scale exponents; <<23 builds the float from the exponent field
                asfloat(((E4 >> 8u) & 255u) << 23u) * RDs.y,                                                          // [-]         - y-axis scale exponent
                asfloat(((E4 >> 16u) & 255u) << 23u) * RDs.z);                                                        // [-]         - z-axis scale exponent
            float3 Orig = (N0.xyz - O) * RD - IDir;                                                                   // [q]        - Ray origin translated into node-local quantized coordinates (q = quantized space units)

            uint U2x = asuint(N2.x), U3z = asuint(N3.z), Dx0 = (U2x ^ U3z) & SignMx;                                  // [-]         - XOR min/max child-box bounds when RD.x < 0 (branch-free slab swap)
            uint U2z = asuint(N2.z), U4x = asuint(N4.x), Dy0 = (U2z ^ U4x) & SignMy;                                  // [-]         - Same for y
            uint U3x = asuint(N3.x), U4z = asuint(N4.z), Dz0 = (U3x ^ U4z) & SignMz;                                  // [-]         - Same for z
            uint HitMask = CwbvhChildHits4(
                asuint(N1.z), OctInv4,
                CwbvhUnpackQ8x4(U2x ^ Dx0), CwbvhUnpackQ8x4(U3z ^ Dx0),
                CwbvhUnpackQ8x4(U2z ^ Dy0), CwbvhUnpackQ8x4(U4x ^ Dy0),
                CwbvhUnpackQ8x4(U3x ^ Dz0), CwbvhUnpackQ8x4(U4z ^ Dz0),
                IDir, Orig, InOutTMax);
            uint U2y = asuint(N2.y), U3w = asuint(N3.w), Dx1 = (U2y ^ U3w) & SignMx;                                  // [-]         - Second child group (slots 4..7): same XOR slab swap per axis
            uint U2w = asuint(N2.w), U4y = asuint(N4.y), Dy1 = (U2w ^ U4y) & SignMy;
            uint U3y = asuint(N3.y), U4w = asuint(N4.w), Dz1 = (U3y ^ U4w) & SignMz;
            HitMask |= CwbvhChildHits4(
                asuint(N1.w), OctInv4,
                CwbvhUnpackQ8x4(U2y ^ Dx1), CwbvhUnpackQ8x4(U3w ^ Dx1),
                CwbvhUnpackQ8x4(U2w ^ Dy1), CwbvhUnpackQ8x4(U4y ^ Dy1),
                CwbvhUnpackQ8x4(U3y ^ Dz1), CwbvhUnpackQ8x4(U4w ^ Dz1),
                IDir, Orig, InOutTMax);

            NGroup.y = (HitMask & 0xFF000000u) | (E4 >> 24u);                                                         // [mask]     - Hit children (bits 24..31) | E4 default child (high byte) for children the ray skipped
            TGroup.y = HitMask & 0x00FFFFFFu;                                                                         // [mask]     - Up to 24 triangle hits per leaf
        }

        // 📝 Triangle loop: Moeller-Trumbore with ONE reciprocal (F = 1/A) shared by U, V, T. Edge stream = 48 B (E1, E2, V0+tag).
        while (TGroup.y != 0u)
        {
            uint TriBit  = firstbithigh(TGroup.y);
            uint TriAddr = TriBaseFloat4 + TGroup.x + TriBit * 3u;                                                    // [idx]      - Each triangle = 3 x float4 = 48 B (E1, E2, V0 + tag)
            TGroup.y &= ~(1u << TriBit);

            float3 E1 = CwbvhTris[TriAddr + 0u].xyz; // v2 - v0
            float3 E2 = CwbvhTris[TriAddr + 1u].xyz; // v1 - v0
            float4 V0 = CwbvhTris[TriAddr + 2u];     // xyz = v0, w = asfloat(OpaqueBit | LocalPrimIdx)

            uint TaggedPrim = asuint(V0.w);
            if (AnyHit && ((TaggedPrim & kCwbvhOpaqueShadowBit) == 0u))
            {
                continue;
            }

            float3 R = cross(D, E1);
            float  A = dot(E2, R);
            if (abs(A) <= 1.0e-11)                                                                                    // [m^2]      - Degenerate reject: |det(E2, cross(D,E1))| below this = parallel or zero-area triangle
            {
                continue;
            }
            float  F = 1.0 / A;                                                                                       // [1/m^2]    - Single reciprocal of the determinant, reused for U, V and T (one DIV, three MAD)
            float3 S = O - V0.xyz;
            float  U = F * dot(S, R);
            if (U < 0.0 || U > 1.0)                                                                                   // [-]        - Barycentric u outside [0,1] => miss
            {
                continue;
            }
            float3 Q = cross(S, E2);
            float  V = F * dot(D, Q);
            if (V < 0.0 || (U + V) > 1.0)                                                                             // [-]        - Barycentric v / u+v outside triangle => miss
            {
                continue;
            }
            float T = F * dot(E1, Q);
            if (T > MinT && T < InOutTMax)                                                                            // [m]        - Hit must beat the current closest distance
            {
                InOutTMax     = T;
                OutUV         = float2(U, V);
                OutLocalPrim  = TaggedPrim & 0x7FFFFFFFu;                                                             // [mask]     - Strip the opaque bit31 to recover the local primitive index
                OutLocalGeomN = cross(E2, E1);
                if (AnyHit)
                {
                    return true;
                }
                HitAny        = true;
            }
        }

        if (NGroup.y <= 0x00FFFFFFu)                                                                                  // [mask]     - No child hits left => pop a deferred sibling group or finish
        {
            if (StackPtr == 0u)
            {
                break;
            }
            uint Entry      = Stack[--StackPtr];                                                                      // [-]        - Pop deferred siblings
            ParentNode      = Entry >> 8u;                                                                            // [idx]      - High 24 bits = enclosing node index
            uint ParentAddr = (NodeBaseIdx + ParentNode) * 5u;                                                        // [idx]      - Each CWBVH8 node = 5 x float4 = 80 B
            NGroup.x = asuint(CwbvhNodes[ParentAddr + 1u].x);
            NGroup.y = ((Entry & 255u) << 24u) | (asuint(CwbvhNodes[ParentAddr + 0u].w) >> 24u);                      // [-]         - Restore: remaining child mask | enclosing default child
        }
    }
    return HitAny;
}

// Shadow-specific CWBVH8 traversal:
//   - Front-to-back octant ordering (OctInv4) immediately exits on first opaque triangle hit while recording FirstBlockerT.
//   - Accumulates grazing-aware Schlick Fresnel with tinted crown-glass transmittance across ThinGlass triangles
//     ((TaggedPrim & kCwbvhOpaqueShadowBit) == 0u) rather than treating automotive glass as invisible or solid black.
// 📝 Shares the ray precompute and node-fetch block with TraverseSingleBlasCwbvh8 (factorization candidate: hoist into one
//    inlined helper). Differences: shallower stack (16 vs 24), first-opaque-hit exit, and thin-glass transmittance accumulation.
bool IntersectBlasShadowTransmittanceCwbvh8(
    StructuredBuffer<float4> CwbvhNodes,
    StructuredBuffer<float4> CwbvhTris,
    uint                     SectionStartIdx,
    uint                     TriStartFloat4,
    float3                   O,
    float3                   D,
    float                    MinT,
    bool                     ForceThinGlass,
    bool                     HeroGlassAndClosest,
    inout float              InOutTMax,
    inout float3             InOutGlassTransmittance,
    inout uint               InOutGlassHits)
{
    float3 SafeD    = select(abs(D) > float3(1.0e-12), D, float3(1.0e-12));                                           // [-]        - 1e-12 floor on |D| components before reciprocal: blocks Inf/NaN for axis-aligned rays
    float3 RD       = 1.0 / SafeD;
    float3 RDs      = RD * 256.0;                                                                                     // [1/m]      - Scales the reciprocal into CWBVH quantized node space (256 levels per unit extent)
    uint   OctInv4  = (7u - (((asuint(SafeD.x) >> 29u) & 4u) | ((asuint(SafeD.y) >> 30u) & 2u) | (asuint(SafeD.z) >> 31u))) * 0x01010101u; // [-]        - Sign bits x@29(->4) y@30(->2) z@31(->1) build a 3-bit octant; 7-x inverts it; *0x01010101 replicates to 4 bytes
    uint   SignMx   = 0u - (asuint(RD.x) >> 31u);                                                                     // [mask]     - 0xFFFFFFFF when RD.x < 0 (else 0): branch-free sign mask for min/max swap
    uint   SignMy   = 0u - (asuint(RD.y) >> 31u);                                                                     // [mask]     - Same for y
    uint   SignMz   = 0u - (asuint(RD.z) >> 31u);                                                                     // [mask]     - Same for z
    float  InvDirSq = rsqrt(max(1.0e-16, dot(SafeD, SafeD)));                                                         // [1/m]      - 1/|D| (D is M^-1-scaled, not unit): normalizes TriN without a second rsqrt; 1e-16 guards zero length

    static const uint kBlasStackMax = 16u;                                                                            // [count]    - Shadow rays exit on the first opaque hit, so a shallower sibling stack suffices (fewer VGPRs)
    uint Stack[kBlasStackMax];
    Stack[0]            = 0u;
    uint StackPtr       = 0u;
    uint2 NGroup        = uint2(0u, 0x80000000u);                                                                     // [-]         - Bit31 sentinel = 'visit child 0' so the first loop iteration fetches the root node
    uint2 TGroup        = uint2(0u, 0u);
    uint EnclosingIndex = 0u;                                                                                         // [idx]      - renamed parent index

    [loop]
    while (true)
    {
        if (NGroup.y > 0x00FFFFFFu)                                                                                   // [mask]     - Bits 24..31 = child hits, low 24 = triangle hits
        {
            uint IMask            = NGroup.y;
            uint NestedBitIdx     = firstbithigh(NGroup.y);
            uint NestedEntryStart = NGroup.x;
            NGroup.y &= ~(1u << NestedBitIdx);
            if (NGroup.y > 0x00FFFFFFu && StackPtr < kBlasStackMax)
            {
                Stack[StackPtr++] = (EnclosingIndex << 8u) | (NGroup.y >> 24u);                                       // [-]         - Pack: enclosing index << 8 | remaining 8-bit child mask (revisited on pop)
            }
            uint SlotIdx    = (NestedBitIdx - 24u) ^ (OctInv4 & 255u);                                                // [-]         - Child slot 0..7, XOR-flipped by ray octant => front-to-back traversal order
            uint RelIdx     = countbits(IMask & ~(0xFFFFFFFFu << SlotIdx));                                           // [-]         - Relative child index = popcount of lower-present children (compressed child layout)
            uint LocalEntry = NestedEntryStart + RelIdx;
            uint GlobalAddr = (SectionStartIdx + LocalEntry) * 5u;                                                    // [idx]      - Each CWBVH8 node = 5 x float4 = 80 B

            float4 N0 = CwbvhNodes[GlobalAddr + 0u];
            float4 N1 = CwbvhNodes[GlobalAddr + 1u];
            float4 N2 = CwbvhNodes[GlobalAddr + 2u];
            float4 N3 = CwbvhNodes[GlobalAddr + 3u];
            float4 N4 = CwbvhNodes[GlobalAddr + 4u];

            uint E4        = asuint(N0.w);
            EnclosingIndex = LocalEntry;
            NGroup.x       = asuint(N1.x);                                                                            // [idx]      - N1.x = first child node index (raw bits)
            TGroup         = uint2(asuint(N1.y), 0u);                                                                 // [idx]      - N1.y = first triangle index

            float3 IDir = float3(
                asfloat((E4 & 255u) << 23u) * RDs.x,                                                                  // [-]         - E4 bytes 0..2 = per-axis quantized scale exponents; <<23 builds the float from the exponent field
                asfloat(((E4 >> 8u) & 255u) << 23u) * RDs.y,                                                          // [-]         - y-axis scale exponent
                asfloat(((E4 >> 16u) & 255u) << 23u) * RDs.z);                                                        // [-]         - z-axis scale exponent
            float3 Orig = (N0.xyz - O) * RD - IDir;

            uint U2x = asuint(N2.x), U3z = asuint(N3.z), Dx0 = (U2x ^ U3z) & SignMx;
            uint U2z = asuint(N2.z), U4x = asuint(N4.x), Dy0 = (U2z ^ U4x) & SignMy;
            uint U3x = asuint(N3.x), U4z = asuint(N4.z), Dz0 = (U3x ^ U4z) & SignMz;
            uint HitMask = CwbvhChildHits4(
                asuint(N1.z), OctInv4,
                CwbvhUnpackQ8x4(U2x ^ Dx0), CwbvhUnpackQ8x4(U3z ^ Dx0),
                CwbvhUnpackQ8x4(U2z ^ Dy0), CwbvhUnpackQ8x4(U4x ^ Dy0),
                CwbvhUnpackQ8x4(U3x ^ Dz0), CwbvhUnpackQ8x4(U4z ^ Dz0),
                IDir, Orig, InOutTMax);
            uint U2y = asuint(N2.y), U3w = asuint(N3.w), Dx1 = (U2y ^ U3w) & SignMx;
            uint U2w = asuint(N2.w), U4y = asuint(N4.y), Dy1 = (U2w ^ U4y) & SignMy;
            uint U3y = asuint(N3.y), U4w = asuint(N4.w), Dz1 = (U3y ^ U4w) & SignMz;
            HitMask |= CwbvhChildHits4(
                asuint(N1.w), OctInv4,
                CwbvhUnpackQ8x4(U2y ^ Dx1), CwbvhUnpackQ8x4(U3w ^ Dx1),
                CwbvhUnpackQ8x4(U2w ^ Dy1), CwbvhUnpackQ8x4(U4y ^ Dy1),
                CwbvhUnpackQ8x4(U3y ^ Dz1), CwbvhUnpackQ8x4(U4w ^ Dz1),
                IDir, Orig, InOutTMax);

            NGroup.y = (HitMask & 0xFF000000u) | (E4 >> 24u);                                                         // [mask]     - Hit children (bits 24..31) | E4 default child (high byte) for children the ray skipped
            TGroup.y = HitMask & 0x00FFFFFFu;                                                                         // [mask]     - Up to 24 triangle hits per leaf
        }

        while (TGroup.y != 0u)
        {
            uint TriBit  = firstbithigh(TGroup.y);
            uint TriAddr = TriStartFloat4 + TGroup.x + TriBit * 3u;                                                   // [idx]      - Each triangle = 3 x float4 = 48 B
            TGroup.y &= ~(1u << TriBit);

            float4 V0         = CwbvhTris[TriAddr + 2u];
            uint   TaggedPrim = asuint(V0.w);
            bool   IsOpaque   = !ForceThinGlass && ((TaggedPrim & kCwbvhOpaqueShadowBit) != 0u);
            if (!HeroGlassAndClosest && !IsOpaque) continue;

            float3 E1 = CwbvhTris[TriAddr + 0u].xyz;
            float3 E2 = CwbvhTris[TriAddr + 1u].xyz;

            float3 R = cross(D, E1);
            float  A = dot(E2, R);
            if (abs(A) <= 1.0e-11) continue;                                                                          // [m^2]      - Degenerate reject (see TraverseSingleBlasCwbvh8)
            float  F = 1.0 / A;
            float3 S = O - V0.xyz;
            float  U = F * dot(S, R);
            if (U < 0.0 || U > 1.0) continue;                                                                         // [-]        - Barycentric u outside [0,1] => miss
            float3 Q = cross(S, E2);
            float  V = F * dot(D, Q);
            if (V < 0.0 || (U + V) > 1.0) continue;                                                                   // [-]        - Barycentric v / u+v outside triangle => miss
            float  T = F * dot(E1, Q);                                                                                // [m]        - Ray parameter: all three barycentric terms share the single reciprocal F
            if (T <= MinT || T >= InOutTMax) continue;                                                                // [m]        - Behind origin or beyond current closest => skip

            if (IsOpaque)
            {
                InOutTMax = T;
                return true;
            }
            else if (InOutGlassHits < 4u)                                                                             // [count]    - Max thin-glass layers per shadow ray (windshield + 2 side windows + roof); beyond this the pane is ignored
            {
                float3 TriN   = cross(E2, E1);
                float  InvTri = rsqrt(max(1.0e-16, dot(TriN, TriN)));                                                 // [1/m^2]    - 1/|tri normal|; 1e-16 guards zero-area triangles
                float  CosI   = saturate(abs(dot(SafeD, TriN)) * InvDirSq * InvTri);
                float  OneMC  = 1.0 - CosI;
                float  Omc2   = OneMC * OneMC;
                float  Fres   = 0.05 + 0.82 * (Omc2 * Omc2);                                                          // [0-1]      - Schlick: 0.05 = crown-glass F0 (IOR 1.5), 0.82 scales so grazing reflectance ~0.87; (1-cos)^4 = cheaper than ^5
                InOutGlassTransmittance *= float3(0.72, 0.77, 0.81) * (1.0 - Fres);                                   // [0-1]      - Per-pane tinted transmittance (automotive green glass absorbs red most), reduced by Fresnel reflection
                InOutGlassHits += 1u;
            }
        }

        if (NGroup.y <= 0x00FFFFFFu)                                                                                  // [mask]     - No child hits left => pop a deferred sibling group or finish
        {
            if (StackPtr == 0u) break;
            uint Entry          = Stack[--StackPtr];                                                                  // [-]        - Pop deferred siblings
            EnclosingIndex      = Entry >> 8u;                                                                        // [idx]      - High 24 bits = enclosing node index
            uint EnclosingAddr  = (SectionStartIdx + EnclosingIndex) * 5u;                                            // [idx]      - Each CWBVH8 node = 5 x float4 = 80 B
            NGroup.x = asuint(CwbvhNodes[EnclosingAddr + 1u].x);
            NGroup.y = ((Entry & 255u) << 24u) | (asuint(CwbvhNodes[EnclosingAddr + 0u].w) >> 24u);                   // [-]         - Restore: remaining child mask | enclosing default child
        }
    }
    return false;
}

#endif // FRONTIER_TINYBVH8_TRAVERSAL_SLANG
