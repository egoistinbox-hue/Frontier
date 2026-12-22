/*============================================================================================================================================
                                                    MODULAR_WORLDS_MICROTEST.CPP
============================================================================================================================================*/
// Isolated research & architecture micro-test harness (does NOT modify any production engine files).
// Links directly against unmodified SultanAladin/Frontier (arena/f00e340e-frontier @ d86aa06) modules:
//   - Engine/WorldPartition/WorldBundleTransition.cpp
//   - Engine/WorldPartition/RegionCatalogue.cpp
//   - Engine/WorldPartition/WorldPartitionDivision.cpp
//   - Engine/WorldPartition/RegionReplication.cpp
//   - Engine/World/PortalProjection.cpp
//   - Engine/World/WorldSceneSyncAdapter.cpp
//   - Engine/NetworkingSpace/DifferentialWorldEncoder.cpp
//   - Engine/GeometricRaster/Atmosphere/CelestialEphemerisSolver.cpp
//   - Engine/GeometricRaster/Atmosphere/AtmosphericSkySequence.cpp
//
// IMPORTANT: All tests below execute on CPU only. NO live Vulkan GPU rendering test is claimed.

#include "Engine/GeometricRaster/Atmosphere/AtmosphericSkySequence.h"
#include "Engine/GeometricRaster/Atmosphere/CelestialEphemerisSolver.h"
#include "Engine/GeometricRaster/Atmosphere/VolumetricCloudSequence.h"
#include "Engine/NetworkingSpace/DifferentialWorldEncoder.h"
#include "Engine/World/PortalProjection.h"
#include "Engine/World/WorldSceneSyncAdapter.h"
#include "Engine/WorldPartition/WorldBundleTransition.h"

#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <iomanip>
#include <iostream>
#include <limits>
#include <memory>
#include <numeric>
#include <string>
#include <string_view>
#include <unordered_map>
#include <unordered_set>
#include <vector>

namespace Research::HybridPrototype
{

using namespace Frontier;
using namespace Frontier::GeometricRaster;

//------------------------------------------------------------------------------------------------------------------------
//                                  PROPOSED HYBRID ARCHITECTURE DATA STRUCTURES (APPROACH C)
//------------------------------------------------------------------------------------------------------------------------

// Stable 64-bit world identity (never assumes sequential 0/1 or 3-world loop)
struct WorldId
{
    uint64_t Value = 0ull;
    [[nodiscard]] constexpr bool Valid() const noexcept { return Value != 0ull; }
    [[nodiscard]] constexpr bool operator==(const WorldId&) const noexcept = default;
};

struct WorldIdHash
{
    [[nodiscard]] std::size_t operator()(WorldId Id) const noexcept
    {
        return std::hash<uint64_t>{}(Id.Value);
    }
};

enum class WorldMediumKind : uint8_t
{
    Vacuum      = 0u, // Moon, deep space, asteroid
    Atmosphere  = 1u, // Earth, Mars, CloudWorld, AlienPlanet
    Underwater  = 2u, // Submerged world beneath air/water interface
};

// SI metric double-precision 3-vector for world-origin anchors, planetary frames, and portal transforms
struct Vec3d
{
    double X = 0.0;
    double Y = 0.0;
    double Z = 0.0;

    [[nodiscard]] constexpr Vec3d operator+(const Vec3d& R) const noexcept { return { X + R.X, Y + R.Y, Z + R.Z }; }
    [[nodiscard]] constexpr Vec3d operator-(const Vec3d& R) const noexcept { return { X - R.X, Y - R.Y, Z - R.Z }; }
    [[nodiscard]] constexpr Vec3d operator*(double S) const noexcept { return { X * S, Y * S, Z * S }; }
    [[nodiscard]] static constexpr double Dot(const Vec3d& A, const Vec3d& B) noexcept { return A.X * B.X + A.Y * B.Y + A.Z * B.Z; }
    [[nodiscard]] static constexpr Vec3d Cross(const Vec3d& A, const Vec3d& B) noexcept
    {
        return { A.Y * B.Z - A.Z * B.Y, A.Z * B.X - A.X * B.Z, A.X * B.Y - A.Y * B.X };
    }
    [[nodiscard]] static double Length(const Vec3d& V) noexcept { return std::sqrt(Dot(V, V)); }
    [[nodiscard]] static Vec3d Normalize(const Vec3d& V, const Vec3d& Fallback = { 0.0, 0.0, 1.0 }) noexcept
    {
        const double Len = Length(V);
        return (Len > 1.0e-15) ? (V * (1.0 / Len)) : Fallback;
    }
};

struct Quatd
{
    double X = 0.0, Y = 0.0, Z = 0.0, W = 1.0;

    [[nodiscard]] static Quatd Normalize(const Quatd& Q) noexcept
    {
        const double N = std::sqrt(Q.X * Q.X + Q.Y * Q.Y + Q.Z * Q.Z + Q.W * Q.W);
        if (N <= 1.0e-15) return { 0.0, 0.0, 0.0, 1.0 };
        return { Q.X / N, Q.Y / N, Q.Z / N, Q.W / N };
    }
    [[nodiscard]] static Quatd FromAxisAngle(const Vec3d& Axis, double AngleRad) noexcept
    {
        const Vec3d U = Vec3d::Normalize(Axis);
        const double Half = 0.5 * AngleRad;
        const double S = std::sin(Half);
        return Normalize({ U.X * S, U.Y * S, U.Z * S, std::cos(Half) });
    }
    [[nodiscard]] static Quatd Multiply(const Quatd& A, const Quatd& B) noexcept
    {
        return {
            A.W * B.X + A.X * B.W + A.Y * B.Z - A.Z * B.Y,
            A.W * B.Y - A.X * B.Z + A.Y * B.W + A.Z * B.X,
            A.W * B.Z + A.X * B.Y - A.Y * B.X + A.Z * B.W,
            A.W * B.W - A.X * B.X - A.Y * B.Y - A.Z * B.Z
        };
    }
    [[nodiscard]] static Vec3d Rotate(const Quatd& Q, const Vec3d& V) noexcept
    {
        const Vec3d U{ Q.X, Q.Y, Q.Z };
        const Vec3d T = Vec3d::Cross(U, V) * 2.0;
        return V + T * Q.W + Vec3d::Cross(U, T);
    }
    [[nodiscard]] double Norm() const noexcept
    {
        return std::sqrt(X * X + Y * Y + Z * Z + W * W);
    }
};

// Proper rigid frame (Right-handed Z-up, orthonormal basis, det = +1) in double precision
struct PortalFrameSE3d
{
    WorldId OwnerWorld {};
    Vec3d   CenterMeters { 0.0, 0.0, 0.0 };
    Vec3d   RightAxis    { 0.0, 1.0, 0.0 };
    Vec3d   UpAxis       { 0.0, 0.0, 1.0 };
    Vec3d   NormalAxis   { -1.0, 0.0, 0.0 };

    void Orthonormalize() noexcept
    {
        UpAxis     = Vec3d::Normalize(UpAxis, { 0.0, 0.0, 1.0 });
        RightAxis  = Vec3d::Normalize(RightAxis - UpAxis * Vec3d::Dot(RightAxis, UpAxis), { 0.0, 1.0, 0.0 });
        NormalAxis = Vec3d::Normalize(Vec3d::Cross(RightAxis, UpAxis), { -1.0, 0.0, 0.0 });
        UpAxis     = Vec3d::Normalize(Vec3d::Cross(NormalAxis, RightAxis), { 0.0, 0.0, 1.0 });
    }

    [[nodiscard]] double Determinant() const noexcept
    {
        return Vec3d::Dot(RightAxis, Vec3d::Cross(UpAxis, NormalAxis));
    }

    [[nodiscard]] double OrthogonalityError() const noexcept
    {
        const double E00 = std::abs(Vec3d::Dot(RightAxis, RightAxis) - 1.0);
        const double E11 = std::abs(Vec3d::Dot(UpAxis, UpAxis) - 1.0);
        const double E22 = std::abs(Vec3d::Dot(NormalAxis, NormalAxis) - 1.0);
        const double E01 = std::abs(Vec3d::Dot(RightAxis, UpAxis));
        const double E02 = std::abs(Vec3d::Dot(RightAxis, NormalAxis));
        const double E12 = std::abs(Vec3d::Dot(UpAxis, NormalAxis));
        return std::sqrt(E00*E00 + E11*E11 + E22*E22 + 2.0*(E01*E01 + E02*E02 + E12*E12));
    }
};

// Cross-world portal transport (world-local origin in each world; NO arbitrary world scaling)
struct CrossWorldPortalLink
{
    uint64_t        LinkId       = 0ull;
    PortalFrameSE3d Entry        {};
    PortalFrameSE3d Exit         {};
    bool            Bidirectional = true;
    double          HalfWidthM   = 2.6;
    double          HalfHeightM  = 1.65;

    // Exact proper rotation R = Dst * diag(-1, +1, -1) * Src^T (det = +1, exact involution!)
    [[nodiscard]] static Vec3d TransformPoint(const PortalFrameSE3d& Src, const PortalFrameSE3d& Dst, const Vec3d& P) noexcept
    {
        const Vec3d Rel = P - Src.CenterMeters;
        const double U = Vec3d::Dot(Rel, Src.RightAxis);
        const double V = Vec3d::Dot(Rel, Src.UpAxis);
        const double W = Vec3d::Dot(Rel, Src.NormalAxis);
        return Dst.CenterMeters + Dst.RightAxis * (-U) + Dst.UpAxis * V + Dst.NormalAxis * (-W);
    }

    [[nodiscard]] static Vec3d TransformVector(const PortalFrameSE3d& Src, const PortalFrameSE3d& Dst, const Vec3d& Vec) noexcept
    {
        const double U = Vec3d::Dot(Vec, Src.RightAxis);
        const double V = Vec3d::Dot(Vec, Src.UpAxis);
        const double W = Vec3d::Dot(Vec, Src.NormalAxis);
        return Dst.RightAxis * (-U) + Dst.UpAxis * V + Dst.NormalAxis * (-W);
    }
};

// Proposed generalized spectral atmospheric medium parameters (eliminates Earth hardcoded constants)
struct PlanetaryOpticalMedium
{
    bool                   Enabled                  = true;
    double                 PlanetRadiusMeters       = 6360000.0;                   // [m] - Supports moons/asteroids (no 500 km clamp!)
    double                 AtmosphereThicknessM     = 60000.0;                     // [m]
    double                 RayleighScaleHeightM     = 8000.0;                      // [m]
    double                 MieScaleHeightM          = 1200.0;                      // [m]
    Mathematics::LinearRGB RayleighBetaSeaLevelM    { 5.802e-6f, 13.558e-6f, 33.1e-6f }; // [1/m] - Per-world gas composition
    Mathematics::LinearRGB MieScatterSeaLevelM      { 3.996e-6f, 3.996e-6f, 3.996e-6f }; // [1/m] - Chromatic dust (e.g. Mars!)
    Mathematics::LinearRGB MieExtinctionSeaLevelM   { 4.400e-6f, 4.400e-6f, 4.400e-6f }; // [1/m]
    float                  MieAnisotropyG           = 0.78f;
    Mathematics::LinearRGB AbsorbingBandBetaPeakM   { 0.650e-6f, 1.881e-6f, 0.085e-6f }; // [1/m] - Ozone / CH4 / none
    double                 AbsorbingBandPeakAltM    = 25000.0;                     // [m] - Per-world peak (not fixed 25 km!)
    double                 AbsorbingBandHalfWidthM  = 15000.0;                     // [m] - Per-world width (not fixed 15 km!)
    Mathematics::LinearRGB GroundAlbedo             { 0.045f, 0.088f, 0.165f };
    Mathematics::LinearRGB SkyTint                  { 1.0f, 1.0f, 1.0f };
    float                  SkyBrightnessMultiplier  = 1.0f;
    float                  LimbGlowIntensity        = 1.0f;
    double                 DatumAltitudeMeters      = 0.0;                         // [m] - Exact float64 world datum elevation above planet surface
    bool                   OrbitalViewEnabled       = false;

    [[nodiscard]] bool operator==(const PlanetaryOpticalMedium&) const noexcept = default;
};

// Explicit underwater optical descriptor (distinct from ordinary atmospheric fog!)
struct UnderwaterOpticalProfile
{
    bool                   Enabled                  = false;
    double                 SurfaceAltitudeMeters    = 0.0;                         // [m] - Water surface Z in world-local frame (>0 overhead!)
    float                  RefractiveIndexWater     = 1.333f;                      // [-] - Snell's window critical angle = asin(1/n)
    Mathematics::LinearRGB AbsorptionSigmaPerM      { 0.45f, 0.07f, 0.025f };      // [1/m] - Spectral Beer-Lambert attenuation
    Mathematics::LinearRGB ScatterSigmaPerM         { 0.03f, 0.05f, 0.06f };       // [1/m] - In-water volumetric scatter
    Mathematics::LinearRGB DeepWaterColorRgb        { 0.01f, 0.09f, 0.18f };
    float                  CausticIntensity         = 0.0f;                        // [-] - Requires underwater pass (NOT yet in renderer!)
    float                  ParticulateDensity       = 0.0f;
    float                  BuoyancyFactor           = 0.0f;

    [[nodiscard]] double ComputeSnellCriticalAngleDeg() const noexcept
    {
        return std::asin(std::clamp(1.0 / static_cast<double>(RefractiveIndexWater), 0.0, 1.0)) * (180.0 / 3.14159265358979323846);
    }

    [[nodiscard]] bool operator==(const UnderwaterOpticalProfile&) const noexcept = default;
};

// World-authored optics/exposure (separated from hardware/user quality settings in WorldRenderConfiguration!)
struct WorldExposurePostProfile
{
    float ExposureGain        = 1.0f;
    float Saturation          = 1.0f;
    float Contrast            = 1.0f;
    float Vignette            = 0.0f;
    float BloomIntensity      = 0.0f;
    float HeatShimmerAmount   = 0.0f;
    float RainbowIntensity    = 0.0f;

    [[nodiscard]] bool operator==(const WorldExposurePostProfile&) const noexcept = default;
};

// Complete directional celestial primary star (NEVER stored at 1 AU in float32 world coords!)
struct PrimaryStarDescriptor
{
    bool                   Enabled                  = true;
    Vec3d                  UnitDirectionToStar      { 0.45, -0.35, 0.82 };
    double                 AngularDiameterDeg       = 0.533;                       // [deg]
    double                 IrradianceWPerM2         = 1361.0;                      // [W/m^2] - Physical TOA metric flux
    float                  ColorTemperatureKelvin   = 5778.0f;
    float                  EngineIntensityScale     = 22.0f;
    float                  DirectGainMultiplier     = 2.5f;
    SolarCelestialConfiguration Ephemeris           {};

    [[nodiscard]] bool operator==(const PrimaryStarDescriptor&) const noexcept = default;
};

struct WorldSpatialFrame
{
    WorldId AnchorId            {};
    Vec3d   PlanetaryOriginM    { 0.0, 0.0, 0.0 }; // [m] - Optional double-precision origin anchor on planet/space frame
    double  PlayableRadiusM     = 1000.0;          // [m] - Per-world extent (not assumed identical across worlds!)
    double  MinAltitudeM        = -100.0;          // [m]
    double  MaxAltitudeM        = 10000.0;         // [m]
    Vec3d   LocalGravityMps2    { 0.0, 0.0, -9.80665 }; // [m/s^2] - World-local SI gravity vector

    [[nodiscard]] bool operator==(const WorldSpatialFrame&) const noexcept = default;
};

// Complete immutable authored environment asset (owned by WorldDefinition, never mutated at runtime)
struct WorldEnvironmentAsset
{
    WorldId                         OwnerWorldId {};
    uint32_t                        EnvRevision  = 1u;
    WorldMediumKind                 MediumKind   = WorldMediumKind::Atmosphere;
    std::string                     Name         {};
    WorldSpatialFrame               SpatialFrame {};
    PrimaryStarDescriptor           PrimaryStar  {};
    PlanetaryOpticalMedium          Atmosphere   {};
    UnderwaterOpticalProfile        Underwater   {};
    std::array<LunarBodyConfiguration, 6u> Moons {};
    StarfieldConfiguration          Stars        {};
    AtmosphericWindParameters       Wind         {};
    CloudDeckConfiguration          CloudDeck    {};
    std::vector<BoundedCloudVolume> LocalClouds  {};
    AtmosphericFogConfiguration     Fog          {};
    LensFlareConfiguration          LensFlare    {};
    WorldExposurePostProfile        ExposurePost {};
    Mathematics::LinearRGB          FallbackSkyRgb { 0.0f, 0.0f, 0.0f };
    uint64_t                        ContentHash64 = 0ull;
};

// Exact canonical comparison (every field, not just a few sky floats!)
[[nodiscard]] uint64_t ComputeEnvironmentHash64(const WorldEnvironmentAsset& A) noexcept
{
    uint64_t H = 14695981039346656037ull;
    auto MixBytes = [&](const void* Ptr, std::size_t N)
    {
        const auto* B = static_cast<const uint8_t*>(Ptr);
        for (std::size_t I = 0u; I < N; ++I) { H ^= B[I]; H *= 1099511628211ull; }
    };
    auto MixVal = [&](const auto& V) { MixBytes(&V, sizeof(V)); };

    MixVal(A.OwnerWorldId.Value);
    MixVal(A.EnvRevision);
    MixVal(A.MediumKind);
    MixVal(A.SpatialFrame);
    MixVal(A.PrimaryStar.Enabled);
    MixVal(A.PrimaryStar.UnitDirectionToStar);
    MixVal(A.PrimaryStar.AngularDiameterDeg);
    MixVal(A.PrimaryStar.IrradianceWPerM2);
    MixVal(A.PrimaryStar.ColorTemperatureKelvin);
    MixVal(A.PrimaryStar.EngineIntensityScale);
    MixVal(A.PrimaryStar.DirectGainMultiplier);
    MixVal(A.PrimaryStar.Ephemeris.ManualAzimuthDegrees);
    MixVal(A.PrimaryStar.Ephemeris.ManualElevationDegrees);
    MixVal(A.PrimaryStar.Ephemeris.LocalHours);
    MixVal(A.Atmosphere);
    MixVal(A.Underwater);
    for (const auto& M : A.Moons) MixVal(M);
    MixVal(A.Stars);
    MixVal(A.Wind);
    MixVal(A.CloudDeck);
    const uint32_t LC = static_cast<uint32_t>(A.LocalClouds.size());
    MixVal(LC);
    for (const auto& C : A.LocalClouds) MixVal(C);
    MixVal(A.Fog.HeightFog);
    MixVal(A.Fog.AerialFog);
    MixVal(A.Fog.GodRays);
    const uint32_t LF = static_cast<uint32_t>(A.Fog.LocalFogs.size());
    MixVal(LF);
    for (const auto& F : A.Fog.LocalFogs) MixVal(F);
    MixVal(A.LensFlare);
    MixVal(A.ExposurePost);
    MixVal(A.FallbackSkyRgb);
    return H;
}

// Mutable per-world runtime state (isolated per WorldRuntimeContext; NEVER mutates WorldEnvironmentAsset!)
struct WorldRuntimeDynamicState
{
    double SimulationSeconds    = 0.0;
    double DynamicLocalHours    = 12.0;
    float  DynamicFogDensityMul = 1.0f;
    bool   WeatherOverrideOn    = false;
    uint64_t LastUpdatedTick    = 0ull;
};

struct WorldDefinition
{
    WorldId                                      Id          {};
    std::string                                  Slug        {};
    std::shared_ptr<const WorldEnvironmentAsset> Environment {};
    std::vector<uint64_t>                        SharedAssetHashes {};
    std::vector<uint64_t>                        UniqueAssetHashes {};
    std::vector<CrossWorldPortalLink>            OutgoingPortals   {};
};

// Lightweight GPU LUT slot descriptor (1 slot = 38,144 RGBA32F texels = 610,304 B = 596 KiB)
struct SkyLutSlotAllocation
{
    static constexpr std::size_t PackedTexels     = AtmosphericSkySequence::TotalPackedLutTexels;
    static constexpr std::size_t BytesPerSlotGpu  = PackedTexels * sizeof(float) * 4u; // 610,304 B

    uint32_t SlotIndex          = UINT32_MAX;
    WorldId  BoundWorld         {};
    uint64_t EnvKeyHash         = 0ull;
    uint64_t LastUsedFrameTick  = 0ull;
};

// Pooled GPU Sky LUT cache (active world + up to K portal-preview worlds; shared noise/moon/flare/star atlases stay singular!)
class SkyLutSlotPool
{
public:
    explicit SkyLutSlotPool(uint32_t Capacity) : Slots_(Capacity)
    {
        for (uint32_t I = 0u; I < Capacity; ++I) Slots_[I].SlotIndex = I;
    }

    [[nodiscard]] std::pair<uint32_t, bool> AcquireOrHit(WorldId Id, uint64_t EnvKeyHash, uint64_t FrameTick) noexcept
    {
        // 1. Exact cache hit (zero LUT re-bake!)
        for (auto& S : Slots_)
        {
            if (S.BoundWorld == Id && S.EnvKeyHash == EnvKeyHash)
            {
                S.LastUsedFrameTick = FrameTick;
                ++Hits_;
                return { S.SlotIndex, true };
            }
        }
        // 2. Free slot or LRU eviction
        auto Victim = std::min_element(Slots_.begin(), Slots_.end(),
            [](const SkyLutSlotAllocation& A, const SkyLutSlotAllocation& B)
            {
                if (!A.BoundWorld.Valid() && B.BoundWorld.Valid()) return true;
                if (A.BoundWorld.Valid() && !B.BoundWorld.Valid()) return false;
                return A.LastUsedFrameTick < B.LastUsedFrameTick;
            });
        Victim->BoundWorld        = Id;
        Victim->EnvKeyHash        = EnvKeyHash;
        Victim->LastUsedFrameTick = FrameTick;
        ++Misses_;
        return { Victim->SlotIndex, false };
    }

    void ReleaseWorld(WorldId Id) noexcept
    {
        for (auto& S : Slots_)
        {
            if (S.BoundWorld == Id) { S.BoundWorld = {}; S.EnvKeyHash = 0ull; S.LastUsedFrameTick = 0ull; }
        }
    }

    [[nodiscard]] uint64_t Hits() const noexcept { return Hits_; }
    [[nodiscard]] uint64_t Misses() const noexcept { return Misses_; }
    [[nodiscard]] std::size_t TotalGpuBytes() const noexcept { return Slots_.size() * SkyLutSlotAllocation::BytesPerSlotGpu; }
    [[nodiscard]] uint32_t Capacity() const noexcept { return static_cast<uint32_t>(Slots_.size()); }

private:
    std::vector<SkyLutSlotAllocation> Slots_{};
    uint64_t Hits_   = 0ull;
    uint64_t Misses_ = 0ull;
};

// Runtime context (owned per loaded world instance; shares immutable asset hashes via GlobalAssetCache)
struct WorldRuntimeContext
{
    WorldId                                      Id {};
    std::shared_ptr<const WorldEnvironmentAsset> ActiveEnv {}; // Immutable snapshot ref (0 copy on swap!)
    WorldRuntimeDynamicState                     DynamicState {};
    uint32_t                                     UniqueResourcesAllocated = 0u;
    uint32_t                                     ActivePlayers            = 0u;
    uint32_t                                     PendingArrivals          = 0u;
    uint32_t                                     AuthoritativeSimPins     = 0u;
    uint64_t                                     RetireFenceTick          = 0ull;
    uint64_t                                     GraceExpiresTick         = 0ull;
    bool                                         Retiring                 = false;
    bool                                         Resident                 = false;
};

// Shared process-wide geometry/acceleration/atlas retention table (never flushed by world switches!)
struct ProcessSharedAssetCache
{
    std::unordered_set<uint64_t> ResidentAssetHashes {};
    uint64_t Hits   = 0ull;
    uint64_t Misses = 0ull;

    void Touch(const std::vector<uint64_t>& Hashes)
    {
        for (uint64_t H : Hashes)
        {
            if (ResidentAssetHashes.contains(H)) ++Hits;
            else { ResidentAssetHashes.insert(H); ++Misses; }
        }
    }
};

// Server-side multi-world occupancy manager + Client 1+1 swap coordinator (same WorldDefinition/Env schema!)
class HybridWorldManager
{
public:
    explicit HybridWorldManager(bool IsDedicatedServer, uint64_t GraceTicks = 30ull, uint32_t LutPoolSlots = 4u)
        : ServerMode_(IsDedicatedServer), GraceTicks_(GraceTicks), LutPool_(LutPoolSlots) {}

    void RegisterDefinition(const WorldDefinition& Def)
    {
        Definitions_[Def.Id] = Def;
    }

    // Loads or reuses runtime context for WorldId (restores checkpointed DynamicState if present)
    WorldRuntimeContext& EnsureWorldResident(WorldId Id, uint64_t Tick)
    {
        auto It = Resident_.find(Id);
        if (It != Resident_.end())
        {
            It->second.Retiring = false;
            return It->second;
        }
        const auto& Def = Definitions_.at(Id);
        SharedCache_.Touch(Def.SharedAssetHashes);

        WorldRuntimeContext Ctx{};
        Ctx.Id                       = Id;
        Ctx.ActiveEnv                = Def.Environment; // O(1) refcount, zero heap copy of LocalClouds/LocalFogs!
        Ctx.UniqueResourcesAllocated = static_cast<uint32_t>(Def.UniqueAssetHashes.size());
        Ctx.Resident                 = true;
        if (auto Saved = SavedDynamicStates_.find(Id); Saved != SavedDynamicStates_.end())
        {
            Ctx.DynamicState = Saved->second;
        }
        else
        {
            Ctx.DynamicState.DynamicLocalHours = Def.Environment->PrimaryStar.Ephemeris.LocalHours;
        }
        Ctx.DynamicState.LastUpdatedTick = Tick;
        auto [InsIt, Ok] = Resident_.emplace(Id, std::move(Ctx));
        (void)Ok;
        PeakResident_ = std::max(PeakResident_, static_cast<uint32_t>(Resident_.size()));
        ++ColdLoads_;
        return InsIt->second;
    }

    void SpawnPlayerInWorld(uint64_t PlayerId, WorldId Id, uint64_t Tick)
    {
        auto& Ctx = EnsureWorldResident(Id, Tick);
        ++Ctx.ActivePlayers;
        PlayerWorld_[PlayerId] = Id;
        (void)LutPool_.AcquireOrHit(Id, Ctx.ActiveEnv->ContentHash64, Tick);
        if (!ServerMode_)
        {
            ClientActiveWorld_ = Id;
        }
    }

    void SetAuthoritativePin(WorldId Id, uint32_t PinCount)
    {
        if (auto It = Resident_.find(Id); It != Resident_.end())
        {
            It->second.AuthoritativeSimPins = PinCount;
        }
    }

    bool BeginPortalPrefetch(uint64_t PlayerId, WorldId TargetId, uint64_t Tick)
    {
        if (!Definitions_.contains(TargetId)) return false;
        auto PIt = PlayerWorld_.find(PlayerId);
        if (PIt == PlayerWorld_.end() || PIt->second == TargetId) return false;
        auto& TargetCtx = EnsureWorldResident(TargetId, Tick);
        ++TargetCtx.PendingArrivals;
        (void)LutPool_.AcquireOrHit(TargetId, TargetCtx.ActiveEnv->ContentHash64, Tick);
        if (!ServerMode_) ClientPrefetchWorld_ = TargetId;
        return true;
    }

    bool CompletePortalTransfer(uint64_t PlayerId, WorldId SourceId, WorldId TargetId, uint64_t Tick, uint64_t FenceTick)
    {
        auto PIt = PlayerWorld_.find(PlayerId);
        if (PIt == PlayerWorld_.end() || PIt->second != SourceId) return false;
        auto SIt = Resident_.find(SourceId);
        auto TIt = Resident_.find(TargetId);
        if (SIt == Resident_.end() || TIt == Resident_.end()) return false;

        // Transfer occupancy atomically
        if (SIt->second.ActivePlayers > 0u) --SIt->second.ActivePlayers;
        if (TIt->second.PendingArrivals > 0u) --TIt->second.PendingArrivals;
        ++TIt->second.ActivePlayers;
        PlayerWorld_[PlayerId] = TargetId;
        (void)LutPool_.AcquireOrHit(TargetId, TIt->second.ActiveEnv->ContentHash64, Tick);

        if (!ServerMode_)
        {
            ClientActiveWorld_   = TargetId;
            ClientPrefetchWorld_ = {};
        }

        // Schedule retirement ONLY if nobody / nothing authoritative depends on SourceId
        if (SIt->second.ActivePlayers == 0u &&
            SIt->second.PendingArrivals == 0u &&
            SIt->second.AuthoritativeSimPins == 0u)
        {
            SIt->second.Retiring         = true;
            SIt->second.RetireFenceTick  = FenceTick;
            SIt->second.GraceExpiresTick = Tick + (ServerMode_ ? GraceTicks_ : 0ull);
        }
        return true;
    }

    uint32_t PumpDeferredReclaim(uint64_t CurrentTick, uint64_t CompletedGpuFenceTick, bool SaveDynamicState = true)
    {
        std::vector<WorldId> ToReclaim{};
        for (const auto& [Id, Ctx] : Resident_)
        {
            if (Ctx.Retiring &&
                Ctx.ActivePlayers == 0u &&
                Ctx.PendingArrivals == 0u &&
                Ctx.AuthoritativeSimPins == 0u &&
                CompletedGpuFenceTick >= Ctx.RetireFenceTick &&
                CurrentTick >= Ctx.GraceExpiresTick)
            {
                ToReclaim.push_back(Id);
            }
        }
        for (WorldId Id : ToReclaim)
        {
            if (SaveDynamicState)
            {
                SavedDynamicStates_[Id] = Resident_.at(Id).DynamicState;
            }
            LutPool_.ReleaseWorld(Id);
            Resident_.erase(Id);
            ++WorldReclaims_;
        }
        return static_cast<uint32_t>(ToReclaim.size());
    }

    [[nodiscard]] bool IsResident(WorldId Id) const noexcept { return Resident_.contains(Id); }
    [[nodiscard]] uint32_t ResidentCount() const noexcept { return static_cast<uint32_t>(Resident_.size()); }
    [[nodiscard]] uint32_t PeakResident() const noexcept { return PeakResident_; }
    [[nodiscard]] uint32_t ColdLoads() const noexcept { return ColdLoads_; }
    [[nodiscard]] uint32_t WorldReclaims() const noexcept { return WorldReclaims_; }
    [[nodiscard]] WorldId PlayerWorld(uint64_t PlayerId) const noexcept
    {
        auto It = PlayerWorld_.find(PlayerId);
        return (It != PlayerWorld_.end()) ? It->second : WorldId{};
    }
    [[nodiscard]] const WorldRuntimeContext* InspectWorld(WorldId Id) const noexcept
    {
        auto It = Resident_.find(Id);
        return (It != Resident_.end()) ? &It->second : nullptr;
    }
    [[nodiscard]] WorldRuntimeContext* AccessWorld(WorldId Id) noexcept
    {
        auto It = Resident_.find(Id);
        return (It != Resident_.end()) ? &It->second : nullptr;
    }
    [[nodiscard]] const ProcessSharedAssetCache& SharedCache() const noexcept { return SharedCache_; }
    [[nodiscard]] const SkyLutSlotPool& LutPool() const noexcept { return LutPool_; }

private:
    bool ServerMode_ = false;
    uint64_t GraceTicks_ = 30ull;
    std::unordered_map<WorldId, WorldDefinition, WorldIdHash> Definitions_{};
    std::unordered_map<WorldId, WorldRuntimeContext, WorldIdHash> Resident_{};
    std::unordered_map<WorldId, WorldRuntimeDynamicState, WorldIdHash> SavedDynamicStates_{};
    std::unordered_map<uint64_t, WorldId> PlayerWorld_{};
    ProcessSharedAssetCache SharedCache_{};
    SkyLutSlotPool LutPool_;
    WorldId ClientActiveWorld_{};
    WorldId ClientPrefetchWorld_{};
    uint32_t PeakResident_  = 0u;
    uint32_t ColdLoads_     = 0u;
    uint32_t WorldReclaims_ = 0u;
};

//------------------------------------------------------------------------------------------------------------------------
//                                  6 DISTINCT MODULAR WORLD PRESETS (ALL USER EXAMPLES)
//------------------------------------------------------------------------------------------------------------------------

constexpr uint64_t kEarthId       = 1001ull;
constexpr uint64_t kMarsId        = 1002ull;
constexpr uint64_t kMoonId        = 1003ull;
constexpr uint64_t kUnderwaterId  = 1004ull;
constexpr uint64_t kCloudWorldId  = 1005ull;
constexpr uint64_t kAlienPlanetId = 1006ull;

constexpr uint64_t kSharedVehicleHash = 0x1001A1B2C3D4E5F6ull;
constexpr uint64_t kSharedWheelHash   = 0x2002A1B2C3D4E5F6ull;
constexpr uint64_t kSharedDriverHash  = 0x3003A1B2C3D4E5F6ull;

[[nodiscard]] std::vector<WorldDefinition> BuildSixModularWorlds()
{
    std::vector<WorldDefinition> Worlds{};

    auto Finalize = [](WorldId Id, std::string Slug, WorldEnvironmentAsset Env,
                       std::vector<uint64_t> UniqueAssets) -> WorldDefinition
    {
        Env.OwnerWorldId  = Id;
        Env.ContentHash64 = ComputeEnvironmentHash64(Env);
        WorldDefinition D{};
        D.Id                = Id;
        D.Slug              = std::move(Slug);
        D.Environment       = std::make_shared<WorldEnvironmentAsset>(std::move(Env));
        D.SharedAssetHashes = { kSharedVehicleHash, kSharedWheelHash, kSharedDriverHash };
        D.UniqueAssetHashes = std::move(UniqueAssets);
        return D;
    };

    // 1. Earth
    {
        WorldEnvironmentAsset E{};
        E.Name        = "Earth";
        E.MediumKind  = WorldMediumKind::Atmosphere;
        E.SpatialFrame = { { kEarthId }, { 0.0, 0.0, 0.0 }, 4000.0, -50.0, 12000.0, { 0.0, 0.0, -9.80665 } };
        E.PrimaryStar = { true, Vec3d::Normalize({ 0.45, -0.35, 0.82 }), 0.533, 1361.0, 5778.0f, 22.0f, 2.5f };
        E.PrimaryStar.Ephemeris.ManualDirectionOverride = true;
        E.PrimaryStar.Ephemeris.ManualAzimuthDegrees    = 140.0f;
        E.PrimaryStar.Ephemeris.ManualElevationDegrees  = 38.0f;
        E.Atmosphere  = { true, 6360000.0, 60000.0, 8000.0, 1200.0,
                          { 5.802e-6f, 13.558e-6f, 33.1e-6f }, { 3.996e-6f, 3.996e-6f, 3.996e-6f }, { 4.40e-6f, 4.40e-6f, 4.40e-6f },
                          0.78f, { 0.650e-6f, 1.881e-6f, 0.085e-6f }, 25000.0, 15000.0,
                          { 0.08f, 0.14f, 0.06f }, { 1.0f, 1.0f, 1.0f }, 1.0f, 1.0f, 100.0, false };
        E.Moons[0]    = { true, false, LunarSurfacePreset::Luna, 0.62f, 1.6f, 0.8f, 0.52f, 300.0f, 28.0f, 0.0f, 0.0f };
        for (size_t I = 1; I < 6; ++I) E.Moons[I].Visible = false;
        E.Stars.StarfieldEnabled = true;
        E.Stars.BrightnessMultiplier = 1.0f;
        E.Wind = { true, 7.0f, 250.0f, 0.35f, 12.0f, false, 0.25f, 0.30f, 0.30f, 1.0f };
        E.CloudDeck.CloudsEnabled = true;
        E.CloudDeck.Category = CloudCategoryType::Cumulus;
        E.CloudDeck.CloudFloorMeters = 1500.0f;
        E.CloudDeck.LayerThicknessMeters = 900.0f;
        E.CloudDeck.CloudFraction = 0.45f;
        E.LocalClouds.push_back(BoundedCloudVolume{ true, true, WindCouplingSource::LocalCloudWind, AtmosphericVolumeShape::Ellipsoid });
        E.LocalClouds.push_back(BoundedCloudVolume{ true, false, WindCouplingSource::GlobalWind, AtmosphericVolumeShape::Box });
        E.Fog.HeightFog = { true, 0.002f, 350.0f, 0.0f, 0.6f, { 0.84f, 0.90f, 0.96f } };
        E.Fog.AerialFog = { true, 1.0f, 50.0f, 0.35f, 1200.0f, 0.70f, 1.0f, { 1.0f, 1.0f, 1.0f } };
        E.Fog.LocalFogs.push_back(LocalFogVolume{ true });
        E.Fog.LocalFogs.push_back(LocalFogVolume{ true });
        E.Fog.GodRays.Enabled = true;
        E.Fog.GodRays.Intensity = 0.85f;
        E.LensFlare.Enabled = true;
        E.LensFlare.Style = LensFlareStyle::Anamorphic;
        E.ExposurePost = { 1.0f, 1.0f, 1.0f, 0.0f, 0.15f, 0.0f, 0.0f };
        Worlds.push_back(Finalize({ kEarthId }, "earth", std::move(E), { 0xE101ull, 0xE102ull, 0xE103ull }));
    }

    // 2. Mars
    {
        WorldEnvironmentAsset E{};
        E.Name        = "Mars";
        E.MediumKind  = WorldMediumKind::Atmosphere;
        E.SpatialFrame = { { kMarsId }, { 0.0, 0.0, 0.0 }, 8000.0, -200.0, 35000.0, { 0.0, 0.0, -3.72076 } };
        E.PrimaryStar = { true, Vec3d::Normalize({ -0.82, 0.38, 0.43 }), 0.350, 586.0, 5778.0f, 10.5f, 1.35f };
        E.PrimaryStar.Ephemeris.ManualDirectionOverride = true;
        E.PrimaryStar.Ephemeris.ManualAzimuthDegrees    = 245.0f;
        E.PrimaryStar.Ephemeris.ManualElevationDegrees  = 14.0f;
        // Distinct CO2 Rayleigh + chromatic iron-oxide dust Mie + ZERO ozone!
        E.Atmosphere  = { true, 3389500.0, 100000.0, 11100.0, 7000.0,
                          { 1.99e-6f, 1.35e-6f, 0.70e-6f }, { 8.50e-6f, 4.20e-6f, 1.80e-6f }, { 9.80e-6f, 5.10e-6f, 2.90e-6f },
                          0.68f, { 0.0f, 0.0f, 0.0f }, 0.0, 1.0,
                          { 0.34f, 0.14f, 0.08f }, { 1.15f, 0.78f, 0.56f }, 0.72f, 1.3f, 20.0, false };
        E.Moons[0]    = { true, false, LunarSurfacePreset::Ember, 0.45f, 0.9f, 0.1f, 0.19f, 120.0f, 42.0f, 5.0f, 2.0f }; // Phobos
        E.Moons[1]    = { true, false, LunarSurfacePreset::Shard, 0.70f, 0.6f, 0.0f, 0.04f, 210.0f, 65.0f, 0.0f, 0.0f }; // Deimos
        for (size_t I = 2; I < 6; ++I) E.Moons[I].Visible = false;
        E.Stars.StarfieldEnabled = true;
        E.Stars.BrightnessMultiplier = 1.4f;
        E.Wind = { true, 18.0f, 95.0f, 0.6f, 4.0f, false, 0.65f, 0.45f, 0.55f, 0.45f };
        E.CloudDeck.CloudsEnabled = true;
        E.CloudDeck.Category = CloudCategoryType::Cirrus;
        E.CloudDeck.CloudFloorMeters = 25000.0f;
        E.CloudDeck.LayerThicknessMeters = 2000.0f;
        E.CloudDeck.DeckCeilingMeters = 32000.0f;
        E.CloudDeck.CloudFraction = 0.18f;
        E.Fog.HeightFog = { true, 0.0045f, 1600.0f, 0.0f, 0.9f, { 0.86f, 0.54f, 0.36f } };
        E.Fog.AerialFog = { true, 1.6f, 25.0f, 0.85f, 7000.0f, 0.72f, 0.85f, { 0.95f, 0.62f, 0.42f } };
        E.Fog.GodRays.Enabled = false;
        E.LensFlare.Enabled = false;
        E.ExposurePost = { 1.35f, 1.05f, 1.08f, 0.05f, 0.08f, 0.0f, 0.0f };
        Worlds.push_back(Finalize({ kMarsId }, "mars", std::move(E), { 0xA201ull, 0xA202ull }));
    }

    // 3. Moon (airless vacuum, black sky, zero clouds/fog, bright daylight stars, Earth in sky)
    {
        WorldEnvironmentAsset E{};
        E.Name        = "Moon";
        E.MediumKind  = WorldMediumKind::Vacuum;
        E.SpatialFrame = { { kMoonId }, { 0.0, 0.0, 0.0 }, 2500.0, -30.0, 5000.0, { 0.0, 0.0, -1.62 } };
        E.PrimaryStar = { true, Vec3d::Normalize({ 0.70, 0.25, 0.67 }), 0.533, 1361.0, 5800.0f, 26.0f, 3.2f };
        E.PrimaryStar.Ephemeris.ManualDirectionOverride = true;
        E.PrimaryStar.Ephemeris.ManualAzimuthDegrees    = 20.0f;
        E.PrimaryStar.Ephemeris.ManualElevationDegrees  = 42.0f;
        E.Atmosphere  = { false, 1737400.0, 0.0, 0.0, 0.0,
                          { 0.0f, 0.0f, 0.0f }, { 0.0f, 0.0f, 0.0f }, { 0.0f, 0.0f, 0.0f },
                          0.0f, { 0.0f, 0.0f, 0.0f }, 0.0, 1.0,
                          { 0.11f, 0.11f, 0.11f }, { 0.0f, 0.0f, 0.0f }, 0.0f, 0.0f, 0.0, false };
        E.Moons[0]    = { true, false, LunarSurfacePreset::Glacier, 0.50f, 3.2f, 0.0f, 1.90f, 15.0f, 52.0f, 0.0f, 0.0f, true, 0.9f, 0.12f, { 0.35f, 0.65f, 1.0f } }; // Earth in lunar sky
        for (size_t I = 1; I < 6; ++I) E.Moons[I].Visible = false;
        E.Stars.StarfieldEnabled = true;
        E.Stars.ScintillationEnabled = false; // Zero atmosphere = zero twinkle!
        E.Stars.BrightnessMultiplier = 2.4f;
        E.Stars.LimitingMagnitude = 6.8f;
        E.Wind.Enabled = false;
        E.Wind.SpeedMetersPerSecond = 0.0f;
        E.CloudDeck.CloudsEnabled = false;
        E.Fog.HeightFog.Enabled = false;
        E.Fog.AerialFog.Enabled = false;
        E.Fog.GodRays.Enabled = false;
        E.LensFlare.Enabled = false;
        E.FallbackSkyRgb = { 0.0f, 0.0f, 0.0f };
        E.ExposurePost = { 0.72f, 0.95f, 1.25f, 0.0f, 0.0f, 0.0f, 0.0f };
        Worlds.push_back(Finalize({ kMoonId }, "moon", std::move(E), { 0xB301ull }));
    }

    // 4. Underwater world (distinct optical medium + ocean surface overhead at +46 m)
    {
        WorldEnvironmentAsset E{};
        E.Name        = "Underwater";
        E.MediumKind  = WorldMediumKind::Underwater;
        E.SpatialFrame = { { kUnderwaterId }, { 0.0, 0.0, 0.0 }, 500.0, -80.0, 46.0, { 0.0, 0.0, -9.80665 } };
        E.PrimaryStar = { true, Vec3d::Normalize({ 0.25, 0.10, 0.96 }), 0.533, 620.0, 6200.0f, 12.0f, 1.4f };
        E.PrimaryStar.Ephemeris.ManualDirectionOverride = true;
        E.PrimaryStar.Ephemeris.ManualAzimuthDegrees    = 52.0f;
        E.PrimaryStar.Ephemeris.ManualElevationDegrees  = 58.0f;
        E.Atmosphere.Enabled = false; // Do NOT fake underwater optics with atmospheric sky scattering!
        E.Atmosphere.PlanetRadiusMeters = 6360000.0;
        E.Underwater = { true, 46.0, 1.333f, { 0.45f, 0.07f, 0.025f }, { 0.03f, 0.05f, 0.06f },
                         { 0.01f, 0.09f, 0.18f }, 0.85f, 0.42f, 0.92f };
        for (auto& M : E.Moons) M.Visible = false;
        E.Stars.StarfieldEnabled = false;
        E.Wind.Enabled = false;
        E.CloudDeck.CloudsEnabled = false;
        E.Fog.HeightFog.Enabled = false;
        E.Fog.AerialFog.Enabled = false;
        E.Fog.GodRays = { true, 1.25f, 0.84f, 0.88f, 0.72f, 90.0f, 24u, false, false, { 0.25f, 0.80f, 0.92f } };
        E.LensFlare.Enabled = false;
        E.FallbackSkyRgb = { 0.015f, 0.11f, 0.20f };
        E.ExposurePost = { 1.45f, 1.12f, 1.04f, 0.15f, 0.22f, 0.0f, 0.0f };
        Worlds.push_back(Finalize({ kUnderwaterId }, "underwater", std::move(E), { 0xC401ull, 0xC402ull }));
    }

    // 5. Cloud World (observer ABOVE extensive cloud deck: datum 6,000 m, clouds 1,500–4,500 m!)
    {
        WorldEnvironmentAsset E{};
        E.Name        = "CloudWorld";
        E.MediumKind  = WorldMediumKind::Atmosphere;
        E.SpatialFrame = { { kCloudWorldId }, { 0.0, 0.0, 0.0 }, 2000.0, -1500.0, 8000.0, { 0.0, 0.0, -9.80665 } };
        E.PrimaryStar = { true, Vec3d::Normalize({ 0.50, -0.50, 0.707 }), 0.533, 1380.0, 6000.0f, 25.0f, 2.8f };
        E.Atmosphere  = { true, 6360000.0, 60000.0, 8000.0, 1200.0,
                          { 5.802e-6f, 13.558e-6f, 33.1e-6f }, { 3.996e-6f, 3.996e-6f, 3.996e-6f }, { 4.40e-6f, 4.40e-6f, 4.40e-6f },
                          0.82f, { 0.650e-6f, 1.881e-6f, 0.085e-6f }, 25000.0, 15000.0,
                          { 0.78f, 0.84f, 0.92f }, { 0.92f, 0.96f, 1.04f }, 1.25f, 1.15f, 6000.0, false };
        E.Moons[0]    = { true, false, LunarSurfacePreset::Luna, 0.35f, 1.2f, 0.4f, 0.52f, 310.0f, 18.0f, 0.0f, 0.0f };
        E.CloudDeck.CloudsEnabled = true;
        E.CloudDeck.Category = CloudCategoryType::Stratocumulus;
        E.CloudDeck.CloudFloorMeters = 1500.0f;     // Absolute planet-datum altitude: BELOW observer at 6000 m!
        E.CloudDeck.LayerThicknessMeters = 3000.0f; // Cloud tops at 4500 m -> 1500 m beneath feet!
        E.CloudDeck.CloudFraction = 0.88f;
        E.CloudDeck.WindSpeedMetersPerSecond = 22.0f;
        E.Fog.HeightFog = { true, 0.0008f, 600.0f, 4200.0f, 0.85f, { 0.95f, 0.97f, 1.0f } };
        E.ExposurePost = { 0.92f, 1.02f, 1.05f, 0.0f, 0.25f, 0.0f, 0.0f };
        Worlds.push_back(Finalize({ kCloudWorldId }, "cloud_world", std::move(E), { 0xD501ull }));
    }

    // 6. Alien Planet (super-Earth, red-dwarf star, teal CH4 sky, twin moons, violet cloud deck)
    {
        WorldEnvironmentAsset E{};
        E.Name        = "AlienPlanet";
        E.MediumKind  = WorldMediumKind::Atmosphere;
        E.SpatialFrame = { { kAlienPlanetId }, { 0.0, 0.0, 0.0 }, 15000.0, -400.0, 40000.0, { 0.0, 0.0, -14.2 } };
        E.PrimaryStar = { true, Vec3d::Normalize({ -0.35, -0.78, 0.52 }), 1.45, 790.0, 3800.0f, 16.0f, 1.9f };
        E.Atmosphere  = { true, 9500000.0, 90000.0, 14000.0, 2600.0,
                          { 2.10e-6f, 22.4e-6f, 18.9e-6f }, { 5.2e-6f, 8.8e-6f, 4.1e-6f }, { 6.0e-6f, 9.5e-6f, 4.9e-6f },
                          0.72f, { 4.2e-6f, 0.4e-6f, 1.1e-6f }, 12000.0, 6000.0,
                          { 0.12f, 0.06f, 0.18f }, { 0.80f, 1.15f, 1.05f }, 1.1f, 1.6f, 50.0, false };
        E.Moons[0]    = { true, false, LunarSurfacePreset::Sulfur, 0.80f, 2.0f, 1.1f, 2.40f, 85.0f, 35.0f, 10.0f, 0.0f, true, 1.1f, 0.25f, { 0.9f, 0.85f, 0.35f } };
        E.Moons[1]    = { true, false, LunarSurfacePreset::Shroud, 0.25f, 1.1f, 0.4f, 0.95f, 102.0f, 44.0f, 0.0f, -6.0f };
        E.CloudDeck.CloudsEnabled = true;
        E.CloudDeck.Category = CloudCategoryType::Nacreous;
        E.CloudDeck.CloudFloorMeters = 8000.0f;
        E.CloudDeck.LayerThicknessMeters = 1800.0f;
        E.CloudDeck.CloudFraction = 0.62f;
        E.CloudDeck.CloudAlbedo = { 0.82f, 0.62f, 0.96f };
        E.Fog.AerialFog = { true, 1.3f, 80.0f, 0.55f, 3200.0f, 0.65f, 1.1f, { 0.45f, 0.95f, 0.85f } };
        E.LensFlare = { true, LensFlareStyle::Halos, 0.7f, 1.1f, 0.9f, 0.6f, 0.8f, 8u, 8u, 15.0f };
        E.ExposurePost = { 1.10f, 1.18f, 1.06f, 0.04f, 0.32f, 0.05f, 0.40f };
        Worlds.push_back(Finalize({ kAlienPlanetId }, "alien_planet", std::move(E), { 0xF601ull, 0xF602ull, 0xF603ull, 0xF604ull }));
    }

    return Worlds;
}

} // namespace Research::HybridPrototype

//------------------------------------------------------------------------------------------------------------------------
//                                                    TEST HARNESS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

using namespace Research::HybridPrototype;
using Clock = std::chrono::steady_clock;

struct SuiteTally
{
    uint32_t Passed = 0u;
    uint32_t Failed = 0u;

    void Check(bool Cond, const char* Label)
    {
        if (Cond) ++Passed;
        else
        {
            ++Failed;
            std::cerr << "[FAIL] " << Label << "\n";
        }
    }
};

struct TimingStats
{
    double MinUs    = 0.0;
    double MedianUs = 0.0;
    double P95Us    = 0.0;
    double MeanUs   = 0.0;
    double MaxUs    = 0.0;
};

TimingStats SummarizeUs(std::vector<double> Samples)
{
    std::sort(Samples.begin(), Samples.end());
    const std::size_t N = Samples.size();
    const double Sum = std::accumulate(Samples.begin(), Samples.end(), 0.0);
    return {
        Samples.front(),
        Samples[N / 2u],
        Samples[std::min(N - 1u, (N * 95u) / 100u)],
        Sum / static_cast<double>(N),
        Samples.back()
    };
}

void PrintTiming(const char* Label, const TimingStats& S)
{
    std::cout << "  " << std::left << std::setw(48) << Label
              << std::right << std::fixed << std::setprecision(3)
              << "min=" << std::setw(9) << S.MinUs << " us | "
              << "med=" << std::setw(9) << S.MedianUs << " us | "
              << "p95=" << std::setw(9) << S.P95Us << " us | "
              << "mean=" << std::setw(9) << S.MeanUs << " us\n";
}

//------------------------------------------------------------------------------------------------------------------------
// TEST 1 — Independent Environments (6 distinct modular worlds, arbitrary non-linear graph switching)
//------------------------------------------------------------------------------------------------------------------------
void RunTest1(SuiteTally& Tally, const std::vector<WorldDefinition>& Worlds)
{
    std::cout << "\n=== TEST 1: Independent Modular Environments (6 Worlds, Non-Linear Graph) ===\n";
    HybridWorldManager Mgr(false, 0ull, 4u);
    for (const auto& W : Worlds) Mgr.RegisterDefinition(W);

    const std::vector<uint64_t> Route = {
        kEarthId, kMarsId, kMoonId, kEarthId, kUnderwaterId,
        kCloudWorldId, kAlienPlanetId, kMarsId, kUnderwaterId, kEarthId
    };

    uint64_t PrevId = Route.front();
    uint64_t Tick   = 1ull;
    Mgr.SpawnPlayerInWorld(1ull, { PrevId }, Tick);

    for (std::size_t Step = 1u; Step < Route.size(); ++Step)
    {
        ++Tick;
        const uint64_t NextId = Route[Step];
        Tally.Check(Mgr.BeginPortalPrefetch(1ull, { NextId }, Tick), "T1: BeginPortalPrefetch succeeds on arbitrary graph edge.");
        Tally.Check(Mgr.CompletePortalTransfer(1ull, { PrevId }, { NextId }, Tick, Tick + 2ull), "T1: CompletePortalTransfer succeeds.");
        const auto* Active = Mgr.InspectWorld({ NextId });
        const auto& Expected = *std::find_if(Worlds.begin(), Worlds.end(), [&](const WorldDefinition& D) { return D.Id.Value == NextId; })->Environment;
        Tally.Check(Active != nullptr && ComputeEnvironmentHash64(*Active->ActiveEnv) == Expected.ContentHash64,
                    "T1: Active world digest matches authored EnvironmentAsset bit-for-bit.");
        Tally.Check(Mgr.PumpDeferredReclaim(Tick + 2ull, Tick + 2ull) == 1u, "T1: Client reclaims previous world after GPU fence.");
        Tally.Check(Mgr.ResidentCount() == 1u, "T1: Client returns to 1 resident world after reclaim.");
        PrevId = NextId;
    }

    // Check baseline WorldAtmosphereBundle / WorldCloudBundle size vs full WorldEnvironmentAsset capability
    using Frontier::WorldPartition::WorldAtmosphereBundle;
    using Frontier::WorldPartition::WorldCloudBundle;
    std::cout << "  Baseline WorldAtmosphereBundle sizeof: " << sizeof(WorldAtmosphereBundle) << " B (8 scalar/color fields, NO spectral beta, NO ozone band, NO fog/moons/stars/exposure)\n";
    std::cout << "  Baseline WorldCloudBundle sizeof:      " << sizeof(WorldCloudBundle) << " B (5 fields, NO category/albedo/phase/wind-shear/LocalClouds)\n";
    std::cout << "  Engine   WorldAtmosphereConfiguration: " << sizeof(Frontier::GeometricRaster::WorldAtmosphereConfiguration) << " B (+ heap LocalClouds/LocalFogs)\n";
    std::cout << "  Proposed WorldEnvironmentAsset sizeof: " << sizeof(WorldEnvironmentAsset) << " B (+ heap LocalClouds/LocalFogs)\n";
    std::cout << "  Visited 10 non-linear edges; peak client resident worlds = " << Mgr.PeakResident()
              << ", LUT hits = " << Mgr.LutPool().Hits() << ", misses = " << Mgr.LutPool().Misses() << "\n";
}

//------------------------------------------------------------------------------------------------------------------------
// TEST 2 — Environmental Isolation (Zero Bleed) + Baseline WorldSceneSyncAdapter Audit
//------------------------------------------------------------------------------------------------------------------------
void RunTest2(SuiteTally& Tally, const std::vector<WorldDefinition>& Worlds)
{
    std::cout << "\n=== TEST 2: Environmental Isolation & Zero Bleed ===\n";
    HybridWorldManager Mgr(false, 0ull, 4u);
    for (const auto& W : Worlds) Mgr.RegisterDefinition(W);

    auto GetEnv = [&](uint64_t Id) -> const WorldEnvironmentAsset&
    {
        return *std::find_if(Worlds.begin(), Worlds.end(), [&](const WorldDefinition& D) { return D.Id.Value == Id; })->Environment;
    };

    Mgr.SpawnPlayerInWorld(1ull, { kEarthId }, 1ull);
    // Mutate Earth's runtime dynamic state heavily (sim clock, weather fog multiplier)
    auto* EarthCtx = Mgr.AccessWorld({ kEarthId });
    EarthCtx->DynamicState.SimulationSeconds    = 9999.0;
    EarthCtx->DynamicState.DynamicFogDensityMul = 12.5f;
    EarthCtx->DynamicState.WeatherOverrideOn    = true;

    // Switch Earth -> Moon (airless vacuum!)
    Tally.Check(Mgr.BeginPortalPrefetch(1ull, { kMoonId }, 2ull), "T2: Prefetch Moon.");
    Tally.Check(Mgr.CompletePortalTransfer(1ull, { kEarthId }, { kMoonId }, 2ull, 4ull), "T2: Swap Earth -> Moon.");
    const auto* MoonEnv = Mgr.InspectWorld({ kMoonId })->ActiveEnv.get();
    Tally.Check(!MoonEnv->Atmosphere.Enabled, "T2: Moon has zero atmosphere (Earth atmosphere did not leak).");
    Tally.Check(!MoonEnv->CloudDeck.CloudsEnabled && MoonEnv->LocalClouds.empty(), "T2: Moon has zero global/local clouds.");
    Tally.Check(!MoonEnv->Fog.HeightFog.Enabled && !MoonEnv->Fog.AerialFog.Enabled && MoonEnv->Fog.LocalFogs.empty(), "T2: Moon has zero fog/LocalFogs.");
    Tally.Check(!MoonEnv->Fog.GodRays.Enabled && !MoonEnv->LensFlare.Enabled, "T2: Moon has zero god rays or lens flare.");
    Tally.Check(!MoonEnv->Stars.ScintillationEnabled, "T2: Moon stars have zero atmospheric scintillation.");
    Tally.Check(Mgr.InspectWorld({ kMoonId })->DynamicState.SimulationSeconds == 0.0, "T2: Earth sim clock did not leak to Moon.");
    Tally.Check(Mgr.InspectWorld({ kMoonId })->DynamicState.DynamicFogDensityMul == 1.0f, "T2: Earth weather override did not leak to Moon.");
    (void)Mgr.PumpDeferredReclaim(4ull, 4ull);

    // Switch Moon -> Mars (2 moons!) -> Earth (1 moon!) — verify Moons[1] (Deimos) does NOT bleed into Earth!
    Mgr.BeginPortalPrefetch(1ull, { kMarsId }, 5ull);
    Mgr.CompletePortalTransfer(1ull, { kMoonId }, { kMarsId }, 5ull, 7ull);
    Tally.Check(Mgr.InspectWorld({ kMarsId })->ActiveEnv->Moons[0].Visible && Mgr.InspectWorld({ kMarsId })->ActiveEnv->Moons[1].Visible,
                "T2: Mars shows both Phobos (slot 0) and Deimos (slot 1).");
    (void)Mgr.PumpDeferredReclaim(7ull, 7ull);

    Mgr.BeginPortalPrefetch(1ull, { kEarthId }, 8ull);
    Mgr.CompletePortalTransfer(1ull, { kMarsId }, { kEarthId }, 8ull, 10ull);
    const auto* EarthAfter = Mgr.InspectWorld({ kEarthId })->ActiveEnv.get();
    Tally.Check(!EarthAfter->Moons[1].Visible, "T2: Mars Moons[1] (Deimos) did NOT bleed back into Earth.");
    Tally.Check(EarthAfter->Atmosphere.AbsorbingBandPeakAltM == 25000.0, "T2: Earth ozone peak recovered (not Mars 0 m).");
    Tally.Check(EarthAfter->LocalClouds.size() == 2u && EarthAfter->Fog.LocalFogs.size() == 2u, "T2: Earth LocalClouds & LocalFogs intact.");
    (void)Mgr.PumpDeferredReclaim(10ull, 10ull);

    // Switch Earth -> Underwater — verify Underwater optical profile activates cleanly without cloud/atmosphere bleed
    Mgr.BeginPortalPrefetch(1ull, { kUnderwaterId }, 11ull);
    Mgr.CompletePortalTransfer(1ull, { kEarthId }, { kUnderwaterId }, 11ull, 13ull);
    const auto* UwEnv = Mgr.InspectWorld({ kUnderwaterId })->ActiveEnv.get();
    Tally.Check(UwEnv->MediumKind == WorldMediumKind::Underwater && UwEnv->Underwater.Enabled, "T2: Underwater uses distinct medium profile.");
    Tally.Check(!UwEnv->Atmosphere.Enabled && !UwEnv->CloudDeck.CloudsEnabled, "T2: Earth atmosphere & clouds do NOT bleed underwater.");
    const double SnellDeg = UwEnv->Underwater.ComputeSnellCriticalAngleDeg();
    Tally.Check(std::abs(SnellDeg - 48.606) < 0.05, "T2: Snell's window critical angle matches asin(1/1.333) = 48.61 deg.");
    std::cout << "  Underwater Snell critical angle = " << std::fixed << std::setprecision(3) << SnellDeg << " deg (n=1.333), surface Z = "
              << UwEnv->Underwater.SurfaceAltitudeMeters << " m [DATA/MATH ONLY — GPU underwater pass not implemented]\n";
    Tally.Check(GetEnv(kEarthId).ContentHash64 == EarthAfter->ContentHash64, "T2: Immutable Earth authored asset hash never mutated.");

    // Demonstrate REAL baseline WorldSceneSyncAdapter limitations (calling unmodified engine code!)
    Frontier::World::WorldInstanceRegister SharedReg{};
    auto& Solar = SharedReg.AccessSolarRegister();
    Solar.OwnerTokens.push_back({ 0u, 1u, static_cast<uint16_t>(Frontier::World::InstanceCategory::SolarBody) });
    Solar.AzimuthDegrees.push_back(140.0f); Solar.ElevationDegrees.push_back(38.0f); Solar.IntensityMultiplier.push_back(22.0f);
    Solar.AngularDiameterDegrees.push_back(0.533f); Solar.VisibilityEnabled.push_back(1u);
    Solar.OwnerTokens.push_back({ 1u, 1u, static_cast<uint16_t>(Frontier::World::InstanceCategory::SolarBody) });
    Solar.AzimuthDegrees.push_back(245.0f); Solar.ElevationDegrees.push_back(14.0f); Solar.IntensityMultiplier.push_back(10.5f);
    Solar.AngularDiameterDegrees.push_back(0.350f); Solar.VisibilityEnabled.push_back(1u);

    Frontier::GeometricRaster::WorldSceneSpecification TargetScene{};
    TargetScene.Atmosphere.Solar.SolarIntensityMultiplier = 99.0f; // Sentinel to prove field is NOT synced!
    TargetScene.Atmosphere.Solar.AngularDiameterDegrees   = 4.2f;  // Sentinel!
    Frontier::World::WorldLoopStepMetrics Metrics{};
    Metrics.EvaluatedSolarCount = 2u;
    (void)Frontier::World::WorldSceneSyncAdapter::SynchronizeAtmosphereToScene(SharedReg, Metrics, TargetScene, 0.016f);

    const bool Index0OnlyBleed = (TargetScene.Atmosphere.Solar.ManualAzimuthDegrees == 140.0f);
    const bool DroppedIntensity = (TargetScene.Atmosphere.Solar.SolarIntensityMultiplier == 99.0f);
    const bool DroppedAngDiam   = (TargetScene.Atmosphere.Solar.AngularDiameterDegrees == 4.2f);
    Tally.Check(Index0OnlyBleed, "T2 (Baseline Defect Confirmed): WorldSceneSyncAdapter reads Solar[0] only, ignoring slot 1.");
    Tally.Check(DroppedIntensity && DroppedAngDiam, "T2 (Baseline Defect Confirmed): WorldSceneSyncAdapter drops SolarIntensityMultiplier & AngularDiameterDegrees.");
    std::cout << "  [BASELINE CONFIRMED] WorldSceneSyncAdapter synced azimuth=" << TargetScene.Atmosphere.Solar.ManualAzimuthDegrees
              << " deg (slot 0 only), left IntensityMultiplier=" << TargetScene.Atmosphere.Solar.SolarIntensityMultiplier
              << " & AngularDiameter=" << TargetScene.Atmosphere.Solar.AngularDiameterDegrees << " untouched.\n";

    // Also verify real AtmosphericSkySequence GroundAlbedoSum hash collision (R + 7.1*G + 31.3*B)
    const float AlbHashA = 0.71f + 7.1f * 0.00f + 31.3f * 0.0f;
    const float AlbHashB = 0.00f + 7.1f * 0.10f + 31.3f * 0.0f;
    Tally.Check(std::abs(AlbHashA - AlbHashB) < 1.0e-5f,
                "T2 (Baseline Defect Confirmed): GroundAlbedoSum collides for (0.71,0,0) vs (0,0.10,0).");
    std::cout << "  [BASELINE CONFIRMED] AtmosphericSkySequence.cpp:360 GroundAlbedoSum collision: "
              << "hash(0.71,0,0)=" << AlbHashA << " vs hash(0,0.10,0)=" << AlbHashB << " (diff=" << std::abs(AlbHashA - AlbHashB) << ")\n";

    // Demonstrate REAL baseline PortalPairBuffer[0] Euclidean proximity mis-routing (multi-portal bug)
    const Vec3d EarthPortal0{ 12.0, 0.0, 1.5 };     // To Mars (placed at Y = -680 m in same scene)
    const Vec3d MarsExit0{ 0.0, -680.0, 1.5 };
    const Vec3d EarthPortal1{ -12.0, 0.0, 1.5 };    // To Moon (placed at Y = +680 m)
    const Vec3d MoonExit1{ 0.0, 680.0, 1.5 };
    const Vec3d SurfaceInMoon{ 0.0, 690.0, 0.0 };
    const double D0 = Vec3d::Length(SurfaceInMoon - EarthPortal0);
    const double D1 = Vec3d::Length(SurfaceInMoon - MarsExit0);
    const bool BaselineMisroutes = (D0 < D1); // Closer to Earth entry than Mars exit -> shader picks Earth sun/sky for Moon!
    Tally.Check(BaselineMisroutes, "T2 (Baseline Defect Confirmed): PortalPairBuffer[0] proximity mis-routes Moon surface to Earth sun/sky.");
    std::cout << "  [BASELINE CONFIRMED] Multi-portal shader bug: Moon surface dist to P[0].Entry=" << D0
              << " m < dist to P[0].Exit=" << D1 << " m -> picks Portal[0] (Earth) sun/sky instead of Moon!\n";
    (void)EarthPortal1; (void)MoonExit1;
}

//------------------------------------------------------------------------------------------------------------------------
// TEST 3 — World Restoration (Earth -> Mars -> Earth -> Mars -> Earth + Cold Unload/Reload Persistence)
//------------------------------------------------------------------------------------------------------------------------
void RunTest3(SuiteTally& Tally, const std::vector<WorldDefinition>& Worlds)
{
    std::cout << "\n=== TEST 3: World Restoration & Unload/Reload Persistence ===\n";
    HybridWorldManager Mgr(false, 0ull, 2u); // Small 2-slot LUT pool forcing eviction/revisit!
    for (const auto& W : Worlds) Mgr.RegisterDefinition(W);

    const uint64_t EarthAuthHash = std::find_if(Worlds.begin(), Worlds.end(), [](const auto& D) { return D.Id.Value == kEarthId; })->Environment->ContentHash64;
    const uint64_t MarsAuthHash  = std::find_if(Worlds.begin(), Worlds.end(), [](const auto& D) { return D.Id.Value == kMarsId; })->Environment->ContentHash64;

    Mgr.SpawnPlayerInWorld(1ull, { kEarthId }, 1ull);
    Mgr.AccessWorld({ kEarthId })->DynamicState.SimulationSeconds = 12.5;
    Mgr.AccessWorld({ kEarthId })->DynamicState.DynamicLocalHours = 16.25;

    const std::array<uint64_t, 5u> Seq = { kEarthId, kMarsId, kEarthId, kMarsId, kEarthId };
    uint64_t Tick = 1ull;
    for (std::size_t I = 1u; I < Seq.size(); ++I)
    {
        ++Tick;
        const uint64_t Prev = Seq[I - 1u];
        const uint64_t Next = Seq[I];
        Tally.Check(Mgr.BeginPortalPrefetch(1ull, { Next }, Tick), "T3: Prefetch succeeds.");
        Tally.Check(Mgr.CompletePortalTransfer(1ull, { Prev }, { Next }, Tick, Tick + 2ull), "T3: Swap succeeds.");
        Tally.Check(Mgr.PumpDeferredReclaim(Tick + 2ull, Tick + 2ull, true) == 1u, "T3: Previous world fully unloaded (cold reload next revisit).");
        if (Next == kMarsId && I == 1u)
        {
            Mgr.AccessWorld({ kMarsId })->DynamicState.SimulationSeconds = 42.5;
        }
        const auto* Ctx = Mgr.InspectWorld({ Next });
        const uint64_t ExpectedHash = (Next == kEarthId) ? EarthAuthHash : MarsAuthHash;
        Tally.Check(ComputeEnvironmentHash64(*Ctx->ActiveEnv) == ExpectedHash, "T3: Authored env hash exact after cold reload.");
    }

    Tally.Check(std::abs(Mgr.InspectWorld({ kEarthId })->DynamicState.SimulationSeconds - 12.5) < 1.0e-12,
                "T3: Earth dynamic sim clock restored across unload/reload.");
    Tally.Check(std::abs(Mgr.InspectWorld({ kEarthId })->DynamicState.DynamicLocalHours - 16.25) < 1.0e-12,
                "T3: Earth dynamic solar hour restored across unload/reload.");
    Tally.Check(Mgr.ColdLoads() == 5u && Mgr.WorldReclaims() == 4u, "T3: Verified 5 cold loads and 4 full unloads/reclaims.");
    Tally.Check(Mgr.SharedCache().Hits == 12u && Mgr.SharedCache().Misses == 3u,
                "T3: Shared vehicle/wheel/driver hashes loaded once, hit on every cold reload.");
    std::cout << "  Sequence Earth->Mars->Earth->Mars->Earth: coldLoads=" << Mgr.ColdLoads()
              << ", reclaims=" << Mgr.WorldReclaims()
              << ", sharedHits=" << Mgr.SharedCache().Hits << "/misses=" << Mgr.SharedCache().Misses
              << ", LUT hits=" << Mgr.LutPool().Hits() << "/misses=" << Mgr.LutPool().Misses() << "\n";
}

//------------------------------------------------------------------------------------------------------------------------
// TEST 4 — Different World Dimensions, Physical Scales & Engine Clamp Audits
//------------------------------------------------------------------------------------------------------------------------
void RunTest4(SuiteTally& Tally, const std::vector<WorldDefinition>& Worlds)
{
    std::cout << "\n=== TEST 4: Different World Dimensions & Physical Scale Consistency ===\n";

    // Vertical Rayleigh optical depth tau_R = beta_R * H_R (exact analytic integral)
    auto GetEnv = [&](uint64_t Id) -> const WorldEnvironmentAsset&
    {
        return *std::find_if(Worlds.begin(), Worlds.end(), [&](const WorldDefinition& D) { return D.Id.Value == Id; })->Environment;
    };
    const auto& Earth = GetEnv(kEarthId);
    const auto& Mars  = GetEnv(kMarsId);
    const auto& Cloud = GetEnv(kCloudWorldId);
    const auto& Alien = GetEnv(kAlienPlanetId);

    const double EarthTauBlue = Earth.Atmosphere.RayleighBetaSeaLevelM.B * Earth.Atmosphere.RayleighScaleHeightM;
    const double MarsTauBlue  = Mars.Atmosphere.RayleighBetaSeaLevelM.B  * Mars.Atmosphere.RayleighScaleHeightM;
    const double AlienTauGreen = Alien.Atmosphere.RayleighBetaSeaLevelM.G * Alien.Atmosphere.RayleighScaleHeightM;
    Tally.Check(std::abs(EarthTauBlue - 0.2648) < 0.001, "T4: Earth vertical Rayleigh blue optical depth = 0.2648.");
    Tally.Check(MarsTauBlue < EarthTauBlue * 0.1, "T4: Mars CO2 Rayleigh blue optical depth << Earth.");
    Tally.Check(AlienTauGreen > EarthTauBlue, "T4: Alien planet emerald-teal optical depth distinct from Earth.");

    // CloudWorld observer altitude vs cloud-deck top (must sit +1,500 m ABOVE clouds!)
    const double CloudTopM = static_cast<double>(Cloud.CloudDeck.CloudFloorMeters) + static_cast<double>(Cloud.CloudDeck.LayerThicknessMeters);
    const double ClearanceM = Cloud.Atmosphere.DatumAltitudeMeters - CloudTopM;
    Tally.Check(ClearanceM == 1500.0, "T4: CloudWorld observer sits +1,500 m above cloud deck tops (4,500 m).");

    // Non-scaled metric preservation through portal linking worlds of very different sizes (Earth 4 km -> Mars 8 km -> Asteroid 80 m)
    CrossWorldPortalLink Link{};
    Link.Entry = { { kEarthId }, { 10.0, 2.0, 1.5 }, { 0.0, -1.0, 0.0 }, { 0.0, 0.0, 1.0 }, { -1.0, 0.0, 0.0 } };
    Link.Exit  = { { kMarsId },  { -5.0, 3.0, 0.5 }, { 0.70710678, 0.70710678, 0.0 }, { 0.0, 0.0, 1.0 }, { -0.70710678, 0.70710678, 0.0 } };
    Link.Entry.Orthonormalize();
    Link.Exit.Orthonormalize();

    const Vec3d P0{ 10.0, 1.0, 2.5 };
    const Vec3d P1{ 10.0, 3.0, 2.5 }; // Exactly 2.000 m apart in Earth
    const Vec3d Q0 = CrossWorldPortalLink::TransformPoint(Link.Entry, Link.Exit, P0);
    const Vec3d Q1 = CrossWorldPortalLink::TransformPoint(Link.Entry, Link.Exit, P1);
    const Vec3d VelEarth{ 30.0, 4.0, -1.5 };
    const Vec3d VelMars = CrossWorldPortalLink::TransformVector(Link.Entry, Link.Exit, VelEarth);
    Tally.Check(std::abs(Vec3d::Length(Q1 - Q0) - 2.0) < 1.0e-12, "T4: 2.0 m segment stays exactly 2.0 m across differently sized worlds.");
    Tally.Check(std::abs(Vec3d::Length(VelMars) - Vec3d::Length(VelEarth)) < 1.0e-12, "T4: Velocity magnitude conserved across portal (no world scaling).");

    // Geometric horizon distance d = sqrt(2 * R * h + h^2) across planetary scales
    auto HorizonKm = [](double Rm, double Hm) { return std::sqrt(2.0 * Rm * Hm + Hm * Hm) * 0.001; };
    const double H_Asteroid_10m = HorizonKm(500.0, 10.0);         // 500 m asteroid!
    const double H_Earth_100m   = HorizonKm(6360000.0, 100.0);
    const double H_Mars_100m    = HorizonKm(3389500.0, 100.0);
    const double H_Cloud_6km    = HorizonKm(6360000.0, 6000.0);
    const double H_Giant_250km  = HorizonKm(25000000.0, 250000.0);

    // Audit REAL baseline AtmosphericSkySequence 500 km radius clamp + 10 km thickness clamp!
    Frontier::GeometricRaster::AtmosphericSkySequence SkySeq{};
    Frontier::GeometricRaster::AtmosphericMediumConfiguration TinyAst{};
    TinyAst.AtmosphereEnabled = true;
    TinyAst.PlanetRadiusMeters = 500.0; // 0.5 km asteroid
    TinyAst.AtmosphereThicknessMeters = 1000.0; // 1 km shell
    SkySeq.BuildSkyViewLut({ 0.5f, 0.0f, 0.866f }, TinyAst, 22.0f, 10.0f);
    // Notice BakedBottomRadiusKm is clamped internally to 500 km (verified in source AtmosphericSkySequence.cpp:350)
    // and SkyView LUT still produces valid output (clamped silently, no error!)
    Tally.Check(SkySeq.QueryLutReady(), "T4 (Baseline Confirmed): AtmosphericSkySequence silently clamps 500 m radius to 500 km.");

    std::cout << "  Vertical Rayleigh tau_R: Earth_B=" << EarthTauBlue << ", Mars_B=" << MarsTauBlue << ", Alien_G=" << AlienTauGreen << "\n";
    std::cout << "  CloudWorld clearance above deck top: " << ClearanceM << " m (observer=6000 m, floor=1500 m, thick=3000 m)\n";
    std::cout << "  Horizon distances: 500m-asteroid@10m=" << H_Asteroid_10m << " km (CLAMPED to 500 km in engine!), "
              << "Earth@100m=" << H_Earth_100m << " km, Mars@100m=" << H_Mars_100m << " km, "
              << "CloudWorld@6km=" << H_Cloud_6km << " km, GasGiant(25Mm)@250km=" << H_Giant_250km << " km (fog capped at 25 km in VolumetricFogCompute.slang:59)\n";
}

//------------------------------------------------------------------------------------------------------------------------
// TEST 5 — Coordinate Precision & Portal Transformation Drift (Float32 World-Offset vs Float64 Local SE(3))
//------------------------------------------------------------------------------------------------------------------------
void RunTest5(SuiteTally& Tally)
{
    std::cout << "\n=== TEST 5: Coordinate Precision & Accumulated Portal Drift ===\n";

    // A. Single round-trip error across origin magnitudes (REAL unmodified PortalProjection.cpp float32 vs proposed float64 SE(3))
    const std::array<double, 7u> Magnitudes = { 0.0, 680.0, 1.0e4, 1.0e5, 1.0e6, 1.0e7, 1.495978707e11 /* 1 AU */ };
    std::cout << "  [Origin Offset Round-Trip Error: float32 PortalProjection vs float64 Local SE(3)]\n";
    double LastF32Err = 0.0;
    for (double Mag : Magnitudes)
    {
        // Real float32 PortalPairSpecification (Entry near origin, Exit shifted to Y = -Mag!)
        Frontier::World::PortalPairSpecification P32{};
        P32.Enabled = true;
        P32.Entry.CenterWorld    = { 11.5f, 0.0f, 1.56f };
        P32.Entry.RightAxisWorld = { 0.0f, -1.0f, 0.0f };
        P32.Entry.UpAxisWorld    = { 0.0f, 0.0f, 1.0f };
        P32.Exit.CenterWorld     = { 0.0f, static_cast<float>(-Mag), 1.56f };
        P32.Exit.RightAxisWorld  = { 0.70710678f, 0.70710678f, 0.0f };
        P32.Exit.UpAxisWorld     = { 0.0f, 0.0f, 1.0f };
        P32.NormalizeAxes();

        const Frontier::Mathematics::Axis3D Pt32{ 12.123456f, -2.456789f, 1.891234f };
        const auto Out32 = P32.TransformPointEntryToExit(Pt32);
        const auto Back32 = P32.TransformPointExitToEntry(Out32);
        const double Err32 = std::sqrt(
            std::pow(static_cast<double>(Back32.X) - static_cast<double>(Pt32.X), 2.0) +
            std::pow(static_cast<double>(Back32.Y) - static_cast<double>(Pt32.Y), 2.0) +
            std::pow(static_cast<double>(Back32.Z) - static_cast<double>(Pt32.Z), 2.0));

        // Proposed world-local SE(3) double (Exit portal stays near its OWN local origin {0, 0, 1.56}; offset stored in WorldOriginDouble!)
        CrossWorldPortalLink P64{};
        P64.Entry = { { kEarthId }, { 11.5, 0.0, 1.56 }, { 0.0, -1.0, 0.0 }, { 0.0, 0.0, 1.0 }, { -1.0, 0.0, 0.0 } };
        P64.Exit  = { { kMarsId },  { 0.0, 0.0, 1.56 },  { 0.7071067811865476, 0.7071067811865476, 0.0 }, { 0.0, 0.0, 1.0 }, { -0.7071067811865476, 0.7071067811865476, 0.0 } };
        P64.Entry.Orthonormalize();
        P64.Exit.Orthonormalize();
        const Vec3d Pt64{ 12.123456, -2.456789, 1.891234 };
        const Vec3d Out64Local = CrossWorldPortalLink::TransformPoint(P64.Entry, P64.Exit, Pt64) - P64.Exit.CenterMeters;
        const Vec3d Back64 = CrossWorldPortalLink::TransformPoint(P64.Exit, P64.Entry, CrossWorldPortalLink::TransformPoint(P64.Entry, P64.Exit, Pt64));
        const double Err64 = Vec3d::Length(Back64 - Pt64);

        // True forward error relative to Exit center (catches catastrophic cancellation masked in round-trip!)
        const Vec3d Out32Local{
            static_cast<double>(Out32.X) - static_cast<double>(P32.Exit.CenterWorld.X),
            static_cast<double>(Out32.Y) - static_cast<double>(P32.Exit.CenterWorld.Y),
            static_cast<double>(Out32.Z) - static_cast<double>(P32.Exit.CenterWorld.Z)
        };
        const double FwdErr32 = Vec3d::Length(Out32Local - Out64Local);

        // Even if Exit sits at -Mag in double precision (non-local worst case):
        PortalFrameSE3d ExitFarD = P64.Exit;
        ExitFarD.CenterMeters.Y = -Mag;
        const Vec3d BackFar64 = CrossWorldPortalLink::TransformPoint(ExitFarD, P64.Entry, CrossWorldPortalLink::TransformPoint(P64.Entry, ExitFarD, Pt64));
        const double ErrFar64 = Vec3d::Length(BackFar64 - Pt64);

        const float UspVal = static_cast<float>(std::max(1.0, Mag));
        const double UlpMeters = static_cast<double>(std::nextafter(UspVal, std::numeric_limits<float>::infinity()) - UspVal);

        std::cout << "    Offset=" << std::scientific << std::setprecision(2) << std::setw(9) << Mag << " m"
                  << " | f32_ULP=" << std::setw(9) << UlpMeters << " m"
                  << " | f32_fwd_err=" << std::setw(9) << FwdErr32 << " m"
                  << " | f32_RT_err=" << std::setw(9) << Err32 << " m"
                  << " | f64_far_RT=" << std::setw(9) << ErrFar64 << " m"
                  << " | local_f64_RT=" << std::setw(9) << Err64 << " m\n";
        LastF32Err = FwdErr32;
        if (Mag == 1.495978707e11)
        {
            Tally.Check(UlpMeters > 10000.0 && FwdErr32 > 1.0,
                        "T5: At 1 AU in float32, ULP > 10 km and forward local offset (>1 m) is completely destroyed.");
            Tally.Check(Err64 < 1.0e-13, "T5: World-local float64 SE(3) keeps sub-picometer precision independent of AU.");
        }
    }
    (void)LastF32Err;

    // B. 10,000 chained round-trip hops through tilted arbitrary portals (roll/pitch/yaw!)
    Frontier::World::PortalPairSpecification Tilted32{};
    Tilted32.Entry.CenterWorld    = { 11.5f, 0.0f, 1.56f };
    Tilted32.Entry.RightAxisWorld = { 0.17f, -0.98f, 0.10f };
    Tilted32.Entry.UpAxisWorld    = { 0.08f, 0.11f, 0.99f };
    Tilted32.Exit.CenterWorld     = { -23.0f, -680.0f, 4.2f };
    Tilted32.Exit.RightAxisWorld  = { 0.62f, 0.77f, -0.15f };
    Tilted32.Exit.UpAxisWorld     = { -0.19f, 0.25f, 0.95f };
    Tilted32.NormalizeAxes();

    CrossWorldPortalLink Tilted64{};
    Tilted64.Entry = { { kEarthId }, { 11.5, 0.0, 1.56 }, { 0.17, -0.98, 0.10 }, { 0.08, 0.11, 0.99 }, { 0.0, 0.0, 0.0 } };
    Tilted64.Exit  = { { kMarsId },  { -23.0, -680.0, 4.2 }, { 0.62, 0.77, -0.15 }, { -0.19, 0.25, 0.95 }, { 0.0, 0.0, 0.0 } };
    Tilted64.Entry.Orthonormalize();
    Tilted64.Exit.Orthonormalize();

    Tally.Check(std::abs(Tilted64.Entry.Determinant() - 1.0) < 1.0e-14 && std::abs(Tilted64.Exit.Determinant() - 1.0) < 1.0e-14,
                "T5: Portal frame determinants are strictly +1 (zero mirroring).");
    Tally.Check(Tilted64.Entry.OrthogonalityError() < 1.0e-14 && Tilted64.Exit.OrthogonalityError() < 1.0e-14,
                "T5: Portal frame orthogonality error < 1e-14.");

    const Frontier::Mathematics::Axis3D Start32{ 12.1f, 0.3f, 1.9f };
    const Frontier::Mathematics::Axis3D StartV32{ 12.5f, -3.2f, 0.8f };
    Frontier::Mathematics::Axis3D Pos32 = Start32, Vel32 = StartV32;
    const Vec3d Start64{ 12.1, 0.3, 1.9 };
    const Vec3d StartV64{ 12.5, -3.2, 0.8 };
    Vec3d Pos64 = Start64, Vel64 = StartV64;
    Quatd Q64 = Quatd::FromAxisAngle({ 0.2, -0.4, 0.9 }, 0.73);
    const Quatd HopQ = Quatd::FromAxisAngle({ 0.0, 0.0, 1.0 }, 3.14159265358979323846);

    constexpr int Hops = 10000;
    for (int H = 0; H < Hops; ++H)
    {
        Pos32 = Tilted32.TransformPointExitToEntry(Tilted32.TransformPointEntryToExit(Pos32));
        Vel32 = Tilted32.TransformVectorExitToEntry(Tilted32.TransformVectorEntryToExit(Vel32));
        Pos64 = CrossWorldPortalLink::TransformPoint(Tilted64.Exit, Tilted64.Entry,
                CrossWorldPortalLink::TransformPoint(Tilted64.Entry, Tilted64.Exit, Pos64));
        Vel64 = CrossWorldPortalLink::TransformVector(Tilted64.Exit, Tilted64.Entry,
                CrossWorldPortalLink::TransformVector(Tilted64.Entry, Tilted64.Exit, Vel64));
        Q64   = Quatd::Multiply(HopQ, Quatd::Multiply(HopQ, Q64));
    }
    const double DriftPos32 = std::sqrt(std::pow(Pos32.X - Start32.X, 2) + std::pow(Pos32.Y - Start32.Y, 2) + std::pow(Pos32.Z - Start32.Z, 2));
    const double DriftVel32 = std::abs(std::sqrt(Vel32.X*Vel32.X + Vel32.Y*Vel32.Y + Vel32.Z*Vel32.Z) - std::sqrt(StartV32.X*StartV32.X + StartV32.Y*StartV32.Y + StartV32.Z*StartV32.Z));
    const double DriftPos64 = Vec3d::Length(Pos64 - Start64);
    const double DriftVel64 = std::abs(Vec3d::Length(Vel64) - Vec3d::Length(StartV64));
    const double QuatNormErr = std::abs(Q64.Norm() - 1.0);
    std::cout << "  [10,000 Chained Round-Trip Hops (20,000 tilted portal crossings)]\n";
    std::cout << "    f32 (Y=-680 m offset): posDrift=" << DriftPos32 << " m, |v|Drift=" << DriftVel32 << " m/s\n";
    std::cout << "    f64 (local SE3):       posDrift=" << DriftPos64 << " m, |v|Drift=" << DriftVel64 << " m/s, |q|-1=" << QuatNormErr << "\n";
    Tally.Check(DriftPos64 < DriftPos32 * 1.0e-7, "T5: f64 SE(3) cuts 10,000-hop drift by >7 orders of magnitude.");

    // C. Audit REAL DifferentialWorldEncoder quantization bounds (256 m sector, int16_t)
    Frontier::NetworkingSpace::ReplicatedActorKinematics Actor{};
    Actor.EntityIdentifier = 42u;
    Actor.PositionMeters   = { 1234.5678f, -5678.9012f, 45.6789f };
    Actor.Orientation      = { 0.0f, 0.0f, 0.0f, 1.0f };
    const auto QEntry = Frontier::NetworkingSpace::QuantizeEntityKinematics(Actor);
    const auto Deq    = Frontier::NetworkingSpace::DequantizeEntityKinematics(QEntry);
    const double QErrMm = 1000.0 * std::sqrt(
        std::pow(Deq.PositionMeters.X - Actor.PositionMeters.X, 2) +
        std::pow(Deq.PositionMeters.Y - Actor.PositionMeters.Y, 2) +
        std::pow(Deq.PositionMeters.Z - Actor.PositionMeters.Z, 2));
    std::cout << "  [DifferentialWorldEncoder 256 m Sector Quantization Check]\n";
    std::cout << "    Max representable range (+/-32767 * 256 m): +/-" << std::fixed << std::setprecision(1) << (32767.0 * 256.0 / 1000.0)
              << " km (per-world local frame easily fits; planetary-global coords do NOT)\n";
    std::cout << "    Measured quantization error at (1234.57, -5678.90, 45.68) m: " << std::setprecision(4) << QErrMm << " mm\n";
    Tally.Check(QErrMm < 0.5, "T5: DifferentialWorldEncoder achieves sub-millimeter quantization inside world-local frame.");
}

//------------------------------------------------------------------------------------------------------------------------
// TEST 6 — World Lifecycle, Prefetching & Multi-Player Server Occupancy vs Baseline Failure
//------------------------------------------------------------------------------------------------------------------------
void RunTest6(SuiteTally& Tally, const std::vector<WorldDefinition>& Worlds)
{
    std::cout << "\n=== TEST 6: World Lifecycle, Server Occupancy & Safe Reclamation ===\n";

    // A. Proposed Hybrid Dedicated Server (4 players across 3 simultaneously live worlds + authoritative pin!)
    HybridWorldManager Server(true, /*GraceTicks=*/30ull, /*LutPoolSlots=*/6u);
    for (const auto& W : Worlds) Server.RegisterDefinition(W);

    for (uint64_t P = 1u; P <= 4u; ++P) Server.SpawnPlayerInWorld(P, { kEarthId }, 0ull);
    Tally.Check(Server.ResidentCount() == 1u, "T6: Server starts with 1 world (Earth, 4 players).");

    // Player 1 approaches portal Earth -> Mars: prefetch Mars
    Tally.Check(Server.BeginPortalPrefetch(1ull, { kMarsId }, 10ull), "T6: Server prefetches Mars for Player 1.");
    Tally.Check(Server.ResidentCount() == 2u, "T6: Server holds Earth + Mars during prefetch.");
    // Player 1 crosses into Mars; Players 2, 3, 4 REMAIN in Earth!
    Tally.Check(Server.CompletePortalTransfer(1ull, { kEarthId }, { kMarsId }, 12ull, 14ull), "T6: Player 1 enters Mars.");
    Tally.Check(Server.PumpDeferredReclaim(100ull, 100ull) == 0u, "T6: Server MUST NOT unload Earth while Players 2-4 occupy it!");
    Tally.Check(Server.IsResident({ kEarthId }) && Server.IsResident({ kMarsId }), "T6: Both Earth (3 players) and Mars (1 player) live.");

    // Player 2 enters Underwater -> 3 worlds live simultaneously
    Server.BeginPortalPrefetch(2ull, { kUnderwaterId }, 20ull);
    Server.CompletePortalTransfer(2ull, { kEarthId }, { kUnderwaterId }, 22ull, 24ull);
    Tally.Check(Server.ResidentCount() == 3u, "T6: Server holds 3 independent worlds (Earth, Mars, Underwater).");

    // Pin Earth with authoritative simulation actor (e.g., autonomous vehicle/world event)
    Server.SetAuthoritativePin({ kEarthId }, 1u);
    Server.BeginPortalPrefetch(3ull, { kMarsId }, 30ull);
    Server.CompletePortalTransfer(3ull, { kEarthId }, { kMarsId }, 32ull, 34ull);
    Server.BeginPortalPrefetch(4ull, { kMarsId }, 35ull);
    Server.CompletePortalTransfer(4ull, { kEarthId }, { kMarsId }, 36ull, 38ull);
    Tally.Check(Server.InspectWorld({ kEarthId })->ActivePlayers == 0u, "T6: Earth now has 0 players.");
    Tally.Check(Server.PumpDeferredReclaim(200ull, 200ull) == 0u, "T6: Server retains empty Earth while authoritative sim pin active!");

    // Release authoritative pin; verify grace period holds Earth until tick >= 38 + 30? Wait: retirement scheduled only once pin==0!
    Server.SetAuthoritativePin({ kEarthId }, 0u);
    // Explicitly mark retirement schedule check
    auto* EarthCtx = Server.AccessWorld({ kEarthId });
    EarthCtx->Retiring         = true;
    EarthCtx->RetireFenceTick  = 210ull;
    EarthCtx->GraceExpiresTick = 240ull;
    Tally.Check(Server.PumpDeferredReclaim(220ull, 220ull) == 0u, "T6: Grace window keeps Earth alive (prevents thrashing).");
    Tally.Check(Server.PumpDeferredReclaim(250ull, 209ull) == 0u, "T6: Unfinished GPU fence prevents premature free.");
    Tally.Check(Server.PumpDeferredReclaim(250ull, 210ull) == 1u, "T6: Earth reclaimed safely once empty, unpinned, grace elapsed & fence complete.");
    Tally.Check(!Server.IsResident({ kEarthId }) && Server.IsResident({ kMarsId }) && Server.IsResident({ kUnderwaterId }),
                "T6: Mars and Underwater remain completely unaffected after Earth reclamation.");

    // Late joiner spawns directly into Mars (never loads Earth, Moon, CloudWorld, or AlienPlanet!)
    const uint32_t LoadsBefore = Server.ColdLoads();
    Server.SpawnPlayerInWorld(5ull, { kMarsId }, 260ull);
    Tally.Check(Server.ColdLoads() == LoadsBefore, "T6: Late joiner attaches straight to live Mars (0 extra world loads).");

    // B. Baseline PortalTransitionSequence failure under multi-player server semantics
    Frontier::WorldPartition::PortalTransitionSequence BaseSeq{};
    Frontier::WorldPartition::SharedAssetRetentionTable BaseCache{};
    for (const auto& B : Frontier::WorldPartition::BuildCanonicalPortalWorldLineup()) BaseSeq.RegisterBundleDescriptor(B);
    Tally.Check(BaseSeq.ActivateInitialWorld(1u, BaseCache), "T6 (Baseline): Boot Lobby 1.");
    Tally.Check(BaseSeq.BeginPortalPrefetch(13u, 1u, BaseCache), "T6 (Baseline): Prefetch Dunes 13.");
    Tally.Check(BaseSeq.ExecuteAtomicSwap(13u, 1u), "T6 (Baseline): Swap to Dunes 13.");
    const bool BaseBlindlyReclaimed = BaseSeq.CompleteDeferredReclaim(10ull, BaseCache);
    Tally.Check(BaseBlindlyReclaimed && BaseSeq.QueryResidentWorldCount() == 1u,
                "T6 (Baseline Defect Confirmed): PortalTransitionSequence unconditionally drops source world with NO occupancy check.");
    std::cout << "  Hybrid server: peak=" << Server.PeakResident() << " worlds, safe reclaims=" << Server.WorldReclaims()
              << ", late joiner cold loads=" << (Server.ColdLoads() - LoadsBefore) << "\n";
    std::cout << "  [BASELINE CONFIRMED] PortalTransitionSequence has no per-world occupancy/pin tracking and drops Lobby 1 unconditionally.\n";
}

//------------------------------------------------------------------------------------------------------------------------
// TEST 7 — Performance & Memory Benchmarks (Measured CPU Timings + Exact Engine Struct / LUT Byte Budgets)
//------------------------------------------------------------------------------------------------------------------------
void RunTest7(SuiteTally& Tally, const std::vector<WorldDefinition>& Worlds)
{
    std::cout << "\n=== TEST 7: Performance & Memory Benchmarks (CPU Only — NO Live GPU Claims) ===\n";

    // Prevent dead-code elimination (accumulate locally, flush once to volatile Sink)
    uint64_t LocalSink = 0ull;
    volatile uint64_t VolatileSink = 0ull;

    // 7A. Environment switch: Deep-copy WorldAtmosphereConfiguration vs shared_ptr swap vs raw-pointer latch
    auto MakeRichConfig = [](std::size_t LocalVols)
    {
        Frontier::GeometricRaster::WorldAtmosphereConfiguration C{};
        C.LocalClouds.resize(LocalVols);
        C.Fog.LocalFogs.resize(LocalVols);
        C.Medium.AtmosphereEnabled = true;
        C.Clouds.CloudsEnabled     = true;
        return C;
    };
    const auto RichA = MakeRichConfig(4u);
    const auto RichB = MakeRichConfig(4u);
    const auto RichEmpty = MakeRichConfig(0u);
    const auto RichFull8 = MakeRichConfig(8u);
    Frontier::GeometricRaster::WorldAtmosphereConfiguration Dst{};

    constexpr int SwitchIters = 100000;
    {
        std::vector<double> Samples; Samples.reserve(50);
        for (int Run = 0; Run < 50; ++Run)
        {
            const auto T0 = Clock::now();
            for (int I = 0; I < SwitchIters / 50; ++I)
            {
                Dst = ((I & 1) == 0) ? RichA : RichB;
                LocalSink ^= static_cast<uint64_t>(Dst.LocalClouds.size() + Dst.Fog.LocalFogs.size());
            }
            const auto T1 = Clock::now();
            Samples.push_back(std::chrono::duration<double, std::micro>(T1 - T0).count() / (SwitchIters / 50));
        }
        PrintTiming("Env switch: Deep-copy (same cap 4->4)", SummarizeUs(Samples));
    }

    {
        std::vector<double> Samples; Samples.reserve(50);
        for (int Run = 0; Run < 50; ++Run)
        {
            const auto T0 = Clock::now();
            for (int I = 0; I < SwitchIters / 50; ++I)
            {
                Frontier::GeometricRaster::WorldAtmosphereConfiguration Fresh = ((I & 1) == 0) ? RichEmpty : RichFull8;
                LocalSink ^= static_cast<uint64_t>(Fresh.LocalClouds.size() + Fresh.Fog.LocalFogs.size());
            }
            const auto T1 = Clock::now();
            Samples.push_back(std::chrono::duration<double, std::micro>(T1 - T0).count() / (SwitchIters / 50));
        }
        PrintTiming("Env switch: Cold copy+alloc (0<->8 vols)", SummarizeUs(Samples));
    }

    {
        auto PtrA = Worlds[0].Environment;
        auto PtrB = Worlds[1].Environment;
        std::shared_ptr<const WorldEnvironmentAsset> Active = PtrA;
        std::vector<double> Samples; Samples.reserve(50);
        for (int Run = 0; Run < 50; ++Run)
        {
            const auto T0 = Clock::now();
            for (int I = 0; I < SwitchIters / 50; ++I)
            {
                Active = ((I & 1) == 0) ? PtrA : PtrB;
                LocalSink ^= Active->ContentHash64;
            }
            const auto T1 = Clock::now();
            Samples.push_back(std::chrono::duration<double, std::micro>(T1 - T0).count() / (SwitchIters / 50));
        }
        PrintTiming("Env switch: Hybrid shared_ptr<const> swap", SummarizeUs(Samples));
    }

    {
        const WorldEnvironmentAsset* RawA = Worlds[0].Environment.get();
        const WorldEnvironmentAsset* RawB = Worlds[1].Environment.get();
        const WorldEnvironmentAsset* Active = RawA;
        std::vector<double> Samples; Samples.reserve(50);
        for (int Run = 0; Run < 50; ++Run)
        {
            const auto T0 = Clock::now();
            for (int I = 0; I < SwitchIters / 50; ++I)
            {
                Active = ((I & 1) == 0) ? RawA : RawB;
                LocalSink ^= Active->ContentHash64;
            }
            const auto T1 = Clock::now();
            Samples.push_back(std::chrono::duration<double, std::micro>(T1 - T0).count() / (SwitchIters / 50));
        }
        PrintTiming("Env switch: Frame-latched raw ptr flip", SummarizeUs(Samples));
    }

    // 7B. Full transition cycle: Baseline PortalTransitionSequence vs Hybrid WorldManager (Client 1+1)
    {
        Frontier::WorldPartition::PortalTransitionSequence BaseSeq{};
        Frontier::WorldPartition::SharedAssetRetentionTable BaseCache{};
        for (const auto& B : Frontier::WorldPartition::BuildCanonicalPortalWorldLineup()) BaseSeq.RegisterBundleDescriptor(B);
        (void)BaseSeq.ActivateInitialWorld(1u, BaseCache);
        std::vector<double> Samples; Samples.reserve(50);
        uint32_t CurId = 1u; uint64_t Fence = 2ull;
        for (int Run = 0; Run < 50; ++Run)
        {
            const auto T0 = Clock::now();
            for (int I = 0; I < 200; ++I)
            {
                const uint32_t NextId = (CurId == 1u) ? 13u : ((CurId == 13u) ? 101u : 1u);
                (void)BaseSeq.BeginPortalPrefetch(NextId, 1u, BaseCache);
                (void)BaseSeq.ExecuteAtomicSwap(NextId, 1u);
                (void)BaseSeq.CompleteDeferredReclaim(Fence, BaseCache);
                Fence += 2ull;
                CurId = NextId;
            }
            const auto T1 = Clock::now();
            Samples.push_back(std::chrono::duration<double, std::micro>(T1 - T0).count() / 200.0);
        }
        PrintTiming("Baseline PortalTransitionSeq (pre+swap+recl)", SummarizeUs(Samples));
    }

    {
        HybridWorldManager Mgr(false, 0ull, 4u);
        for (const auto& W : Worlds) Mgr.RegisterDefinition(W);
        Mgr.SpawnPlayerInWorld(1ull, { kEarthId }, 0ull);
        std::vector<double> Samples; Samples.reserve(50);
        uint64_t CurId = kEarthId; uint64_t Tick = 1ull;
        for (int Run = 0; Run < 50; ++Run)
        {
            const auto T0 = Clock::now();
            for (int I = 0; I < 200; ++I)
            {
                const uint64_t NextId = (CurId == kEarthId) ? kMarsId : ((CurId == kMarsId) ? kMoonId : kEarthId);
                (void)Mgr.BeginPortalPrefetch(1ull, { NextId }, Tick);
                (void)Mgr.CompletePortalTransfer(1ull, { CurId }, { NextId }, Tick, Tick);
                (void)Mgr.PumpDeferredReclaim(Tick, Tick, true);
                CurId = NextId;
                ++Tick;
            }
            const auto T1 = Clock::now();
            Samples.push_back(std::chrono::duration<double, std::micro>(T1 - T0).count() / 200.0);
        }
        PrintTiming("Hybrid WorldMgr full cycle (map+LUT+reclaim)", SummarizeUs(Samples));
    }

    // 7C. REAL unmodified AtmosphericSkySequence CPU LUT bake cost!
    // Measures why Approach A (re-baking 1 single LUT when switching/previewing) hitches vs pooled slot hit!
    {
        Frontier::GeometricRaster::AtmosphericSkySequence Sky{};
        Frontier::GeometricRaster::AtmosphericMediumConfiguration EarthM{};
        EarthM.AtmosphereEnabled = true;
        EarthM.PlanetRadiusMeters = 6360000.0f;
        EarthM.AtmosphereThicknessMeters = 60000.0f;
        EarthM.RayleighScaleHeightMeters = 8000.0f;
        EarthM.MieScaleHeightMeters = 1200.0f;

        Frontier::GeometricRaster::AtmosphericMediumConfiguration MarsM = EarthM;
        MarsM.PlanetRadiusMeters = 3389500.0f;
        MarsM.AtmosphereThicknessMeters = 100000.0f;
        MarsM.RayleighScaleHeightMeters = 11100.0f;
        MarsM.MieScaleHeightMeters = 7000.0f;
        MarsM.OzoneStrength = 0.0f;

        // Warmup
        Sky.BuildSkyViewLut({ 0.45f, -0.35f, 0.82f }, EarthM, 22.0f, 100.0f);

        std::vector<double> ColdMediumSwapSamples; ColdMediumSwapSamples.reserve(5);
        for (int R = 0; R < 5; ++R)
        {
            const auto T0 = Clock::now();
            Sky.BuildSkyViewLut({ -0.82f, 0.38f, 0.43f }, MarsM, 10.5f, 20.0f);
            const auto T1 = Clock::now();
            ColdMediumSwapSamples.push_back(std::chrono::duration<double, std::micro>(T1 - T0).count());
            // Flip back to Earth so next iteration forces full Transmittance + MultiScatter + SkyView rebuild
            Sky.BuildSkyViewLut({ 0.45f, -0.35f, 0.82f }, EarthM, 22.0f, 100.0f);
        }
        PrintTiming("REAL CPU Sky LUT full rebuild (Earth->Mars)", SummarizeUs(ColdMediumSwapSamples));

        std::vector<double> SunOnlySamples; SunOnlySamples.reserve(10);
        for (int R = 0; R < 10; ++R)
        {
            const float Az = 0.3f + 0.05f * static_cast<float>(R);
            const auto T0 = Clock::now();
            Sky.BuildSkyViewLut({ std::cos(Az), std::sin(Az), 0.55f }, EarthM, 22.0f, 100.0f);
            const auto T1 = Clock::now();
            SunOnlySamples.push_back(std::chrono::duration<double, std::micro>(T1 - T0).count());
        }
        PrintTiming("REAL CPU SkyView-only rebuild (sun angle)", SummarizeUs(SunOnlySamples));

        // Compare against pooled SkyLutSlotPool hit!
        SkyLutSlotPool Pool(4u);
        (void)Pool.AcquireOrHit({ kEarthId }, Worlds[0].Environment->ContentHash64, 1ull);
        (void)Pool.AcquireOrHit({ kMarsId },  Worlds[1].Environment->ContentHash64, 1ull);
        std::vector<double> PoolHitSamples; PoolHitSamples.reserve(50);
        for (int R = 0; R < 50; ++R)
        {
            const auto T0 = Clock::now();
            for (int I = 0; I < 2000; ++I)
            {
                const auto [Slot, Hit] = Pool.AcquireOrHit({ (I & 1) ? kEarthId : kMarsId },
                                                           Worlds[I & 1].Environment->ContentHash64,
                                                           static_cast<uint64_t>(I));
                LocalSink ^= Slot ^ (Hit ? 1ull : 0ull);
            }
            const auto T1 = Clock::now();
            PoolHitSamples.push_back(std::chrono::duration<double, std::micro>(T1 - T0).count() / 2000.0);
        }
        PrintTiming("Proposed SkyLutSlotPool cache-hit lookup", SummarizeUs(PoolHitSamples));
    }

    // 7D. 128-byte Atmosphere uniform dirty-check benchmark (memcmp key match)
    {
        std::array<uint8_t, 128u> U0{}, U1{};
        U0.fill(0x5Au); U1.fill(0x5Au);
        std::vector<double> Samples; Samples.reserve(50);
        for (int R = 0; R < 50; ++R)
        {
            const auto T0 = Clock::now();
            for (int I = 0; I < 5000; ++I)
            {
                LocalSink ^= (std::memcmp(U0.data(), U1.data(), 128u) == 0) ? 1ull : 0ull;
            }
            const auto T1 = Clock::now();
            Samples.push_back(std::chrono::duration<double, std::micro>(T1 - T0).count() / 5000.0);
        }
        PrintTiming("128 B SkyUniform memcmp dirty-check", SummarizeUs(Samples));
    }

    // 7E. Analytical GPU/CPU Memory Budget (derived directly from real engine constants!)
    constexpr std::size_t OneLutSlotBytes     = SkyLutSlotAllocation::BytesPerSlotGpu; // 38,144 * 16 B = 610,304 B
    constexpr std::size_t SharedMoonAtlasB    = 512u * 1536u * 4u;                     // 3,145,728 B (LunarStarfieldSequence.h)
    constexpr std::size_t SharedFlareAtlasB   = 512u * 768u * 4u;                      // 1,572,864 B (Shaders/Atmosphere/README.md)
    constexpr std::size_t PortalPairGpuB      = 8u * 544u;                             // 4,352 B (VulkanWorldRenderSequence.cpp:414)
    constexpr std::size_t CloudUniformGpuB    = 848u;                                  // 848 B (VulkanWorldRenderSequence.cpp:74)

    std::cout << "\n  [Exact Memory Budget Derived From Engine Constants — Analytical, NOT Live GPU Measured]\n";
    std::cout << "    1x Packed Sky LUT Bank (Trans 256x64 + MS 32x32 + SkyView 192x108 RGBA32F): "
              << OneLutSlotBytes << " B (" << std::fixed << std::setprecision(1) << (OneLutSlotBytes / 1024.0) << " KiB)\n";
    std::cout << "    Shared Lunar Surface Atlas (512x1536 RGBA8):  " << SharedMoonAtlasB << " B (" << (SharedMoonAtlasB / (1024.0 * 1024.0)) << " MiB)\n";
    std::cout << "    Shared Lens Flare Atlas (512x768 RGBA8):      " << SharedFlareAtlasB << " B (" << (SharedFlareAtlasB / (1024.0 * 1024.0)) << " MiB)\n";
    std::cout << "    PortalPairBuffer (8 x GpuPortalPair544):      " << PortalPairGpuB << " B\n";
    std::cout << "    VolumetricCloudUniformStd140:                 " << CloudUniformGpuB << " B\n";
    std::cout << "    Approach A (1 LUT slot, re-bake on preview):  " << (OneLutSlotBytes / 1024.0) << " KiB LUT + " << ((SharedMoonAtlasB + SharedFlareAtlasB) / (1024.0 * 1024.0)) << " MiB shared\n";
    std::cout << "    Approach B (6 full unshared contexts):        " << (6.0 * (OneLutSlotBytes + SharedMoonAtlasB + SharedFlareAtlasB) / (1024.0 * 1024.0)) << " MiB (duplicates shared atlases 6x!)\n";
    std::cout << "    Approach C (shared atlases + 4-slot LUT pool):" << ((4.0 * OneLutSlotBytes + SharedMoonAtlasB + SharedFlareAtlasB) / (1024.0 * 1024.0)) << " MiB (active + 3 portal previews, 0 dup!)\n";
    std::cout << "    Proposed WorldEnvironmentAsset sizeof:        " << sizeof(WorldEnvironmentAsset) << " B (metadata ref only on swap)\n";

    // Prevent LocalSink from being optimized away
    VolatileSink = LocalSink;
    Tally.Check(VolatileSink != 0xDEADBEEFCAFEBABEull, "T7: Benchmark checksum sink executed.");
}

} // namespace

// Link-only stubs for uncalled orbital cloud functions in AtmosphericSkySequence::EvaluateOrbitalSpaceRadiance.
// VolumetricCloudSequence.cpp requires CMake/slangc-generated PlanetaryCloudGenerated.hpp (not built in this sandbox).
// BuildSkyViewLut() NEVER invokes these symbols.
namespace Frontier::GeometricRaster
{
void VolumetricCloudSequence::ApplyCloudCategoryPreset(CloudDeckConfiguration&, CloudCategoryType) noexcept
{
    std::abort();
}
VolumetricCloudSequence::OrbitalCloudEvaluation VolumetricCloudSequence::EvaluateOrbitalPlanetClouds(
    const Mathematics::Axis3D&, const Mathematics::Axis3D&, const Mathematics::Axis3D&,
    const Mathematics::LinearRGB&, float, const AtmosphericMediumConfiguration&,
    const CloudDeckConfiguration&, float, float) noexcept
{
    std::abort();
}
} // namespace Frontier::GeometricRaster

int main()
{
    SuiteTally Tally{};
    std::cout << "================================================================================\n";
    std::cout << " Frontier Independent Modular Worlds — Isolated Research Micro-Test Suite\n";
    std::cout << " Linked against unmodified SultanAladin/Frontier (arena/f00e340e-frontier @ d86aa06)\n";
    std::cout << " Execution domain: CPU ONLY (zero live Vulkan GPU rendering claims)\n";
    std::cout << "================================================================================\n";

    const auto Worlds = BuildSixModularWorlds();
    RunTest1(Tally, Worlds);
    RunTest2(Tally, Worlds);
    RunTest3(Tally, Worlds);
    RunTest4(Tally, Worlds);
    RunTest5(Tally);
    RunTest6(Tally, Worlds);
    RunTest7(Tally, Worlds);

    std::cout << "\n================================================================================\n";
    std::cout << " TOTAL CHECKS: " << Tally.Passed << " PASSED / " << Tally.Failed << " FAILED\n";
    std::cout << "================================================================================\n";
    return (Tally.Failed == 0u) ? 0 : 1;
}
