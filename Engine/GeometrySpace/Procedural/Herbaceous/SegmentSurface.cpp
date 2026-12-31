/*============================================================================================================================================
                                                             SEGMENTSURFACE.CPP
============================================================================================================================================*/
// 🧩 Construction of vein-aligned fern tissue and the spores, scales and hairs it carries

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/SegmentSurface.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"

#include <algorithm>
#include <array>
#include <cmath>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr uint32_t ColumnCeiling = 13u; // [cnt] - Largest number of vertices across one segment

// Append a domed sorus on the lower side of a blade.
void AppendSorus(
    PlantSite& Site,
    Axis3D     Centre,
    Axis3D     Outward,
    Axis3D     Along,
    float      Radius,
    float      Elongation,
    Axis3D     Pigment,
    uint32_t   OrganIndex)
{
    const uint32_t SideCount = Radius > 0.40f * Site.EdgeTarget ? 7u : 5u;
    const Axis3D   Across    = EvaluateCross(Outward, Along);
    const uint32_t First     = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    for (uint32_t RingIndex = 0u; RingIndex < 2u; ++RingIndex)
    {
        const float Spread = RingIndex == 0u ? 1.0f : 0.72f;
        const float Height = RingIndex == 0u ? 0.0f : 0.52f;
        for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
        {
            const float θ = τ * static_cast<float>(SideIndex) / static_cast<float>(SideCount);
            (void)Site.AppendSheetVertex(Centre + (Along * (std::cos(θ) * Elongation) + Across * std::sin(θ)) * (Radius * Spread) + Outward * (Radius * Height), Pigment * (RingIndex == 0u ? 0.72f : 1.0f), { 0.5f, 0.5f }, OrganIndex);
        }
    }
    const uint32_t Crest = Site.AppendSheetVertex(Centre + Outward * (0.74f * Radius), Pigment * 1.18f, { 0.5f, 0.5f }, OrganIndex);
    for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
    {
        const uint32_t Successor = (SideIndex + 1u) % SideCount;
        Site.Foliage.AppendQuad(First + SideIndex, First + Successor, First + SideCount + Successor, First + SideCount + SideIndex);
        Site.Foliage.AppendTriangle(First + SideCount + SideIndex, First + SideCount + Successor, Crest);
    }
}

// Fan segment of southern maidenhair: veins fork outward from the stalk and end in rounded, incised lobes.
void AppendFanSegment(
    PlantSite&              Site,
    const LaminaSite&       Leaf,
    const SegmentProfile&   Profile,
    const SegmentPlacement& Place,
    GrowthRandom&           Random,
    uint32_t                TissueOrgan,
    uint32_t                FertileOrgan)
{
    const float    Opening    = Profile.FanAngle * RadiansPerDegree * Random.NextBetween(0.86f, 1.12f);
    const uint32_t LobeCount  = std::max(2u, Profile.VeinPairs);
    const uint32_t PerLobe    = Site.ResolveDivisions(2.0f * Opening * Place.Length / static_cast<float>(LobeCount), 2u, 6u);
    const uint32_t SpokeCount = LobeCount * PerLobe;
    const uint32_t RingCount  = Site.ResolveDivisions(Place.Length, 2u, 6u, 1.4f);
    const uint32_t LobeSeed   = Random.NextBits();
    const uint32_t Foot       = Site.AppendSheetVertex(Place.Basis.Origin, Place.Pigment * 1.05f, { 0.5f, 0.0f }, TissueOrgan);
    const uint32_t First      = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    for (uint32_t RingIndex = 1u; RingIndex <= RingCount; ++RingIndex)
    {
        const float Share = static_cast<float>(RingIndex) / static_cast<float>(RingCount);
        for (uint32_t SpokeIndex = 0u; SpokeIndex <= SpokeCount; ++SpokeIndex)
        {
            const float    Turn     = static_cast<float>(SpokeIndex) / static_cast<float>(SpokeCount);
            const float    Bearing  = (2.0f * Turn - 1.0f) * Opening;
            const uint32_t Lobe     = std::min(SpokeIndex / PerLobe, LobeCount - 1u);
            const float    Local    = Turn * static_cast<float>(LobeCount) - static_cast<float>(Lobe);
            const float    Scallop  = std::pow(std::max(0.0f, std::sin(π * std::clamp(Local, 0.02f, 0.98f))), 0.34f);
            const float    Uneven   = 1.0f + 0.12f * EvaluateLatticeNoise({ static_cast<float>(Lobe) * 1.7f + 0.4f, 0.3f, 0.8f }, LobeSeed);
            const float    Margin   = Uneven * (1.0f - Profile.CutDepth * (1.0f - Scallop)) * Blend(1.0f, 0.80f, std::abs(2.0f * Turn - 1.0f) * std::abs(2.0f * Turn - 1.0f));
            const float    Reach    = Place.Length * Margin * Share;
            const float    Vein     = 0.5f + 0.5f * std::cos(τ * Local * 2.0f);
            const float    Height   = Place.Length * (-Profile.Droop * Share * Share + 0.10f * Profile.Convexity * std::sin(π * Share) - Profile.VeinRelief * 0.12f * Vein * Share);
            const Axis3D   Position = Place.Basis.Origin + (Place.Basis.Heading * std::cos(Bearing) + Place.Basis.Sideways * std::sin(Bearing)) * Reach + Place.Basis.Facing * Height;
            const Axis3D   Living   = Place.Pigment * (Blend(1.08f, 0.98f, Share) * (1.0f + 0.05f * (Vein - 0.5f)));
            (void)Site.AppendSheetVertex(Position, WitherToward(Leaf, Living, Place.Wither), { Turn, Share }, TissueOrgan);
        }
    }
    const uint32_t Stride = SpokeCount + 1u;
    for (uint32_t SpokeIndex = 0u; SpokeIndex < SpokeCount; ++SpokeIndex)
    {
        Site.Foliage.AppendTriangle(Foot, First + SpokeIndex + 1u, First + SpokeIndex);
        for (uint32_t RingIndex = 0u; RingIndex + 1u < RingCount; ++RingIndex)
        {
            const uint32_t Inner = First + RingIndex * Stride + SpokeIndex;
            Site.Foliage.AppendQuad(Inner, Inner + 1u, Inner + Stride + 1u, Inner + Stride);
        }
    }
    if (Place.Sorus == nullptr) return;
    for (uint32_t Lobe = 0u; Lobe < LobeCount; ++Lobe)
    {
        const float  Bearing = ((2.0f * static_cast<float>(Lobe) + 1.0f) / static_cast<float>(LobeCount) - 1.0f) * Opening;
        const Axis3D Outward = Place.Basis.Heading * std::cos(Bearing) + Place.Basis.Sideways * std::sin(Bearing);
        const Axis3D Along   = EvaluateCross(Place.Basis.Facing, Outward);
        AppendSorus(Site, Place.Basis.Origin + Outward * (0.88f * Place.Length) - Place.Basis.Facing * (Place.Length * (0.80f * Profile.Droop + 0.02f)), Place.Basis.Facing * -1.0f, Along, Place.Sorus->Radius, 1.9f, Place.Sorus->Pigment, FertileOrgan);
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      LEAF TISSUE
//------------------------------------------------------------------------------------------------------------------------

float EvaluateReach(
    float Fraction,
    float FootShare,
    float WidestPosition,
    float FootShape,
    float TipShape,
    float TipPoint) noexcept
{
    if (Fraction < WidestPosition)
    {
        const float Climb = Saturate(Fraction / std::max(0.001f, WidestPosition));
        return Blend(FootShare, 1.0f, std::pow(Climb * (2.0f - Climb), FootShape));
    }
    const float Climb = Saturate((Fraction - WidestPosition) / std::max(0.001f, 1.0f - WidestPosition));
    return std::pow(std::max(0.0f, 1.0f - std::pow(Climb, TipShape)), TipPoint);
}

void AppendSegment(
    PlantSite&              Site,
    const LaminaSite&       Leaf,
    const SegmentProfile&   Profile,
    const SegmentPlacement& Place,
    GrowthRandom&           Random,
    uint32_t                TissueOrgan,
    uint32_t                FertileOrgan)
{
    if (Profile.FanAngle > 0.0f)
    {
        AppendFanSegment(Site, Leaf, Profile, Place, Random, TissueOrgan, FertileOrgan);
        return;
    }

    // ① Resolution follows the size of the tissue. Rows fall on veins and between them once both can be resolved
    const float    Edge        = Site.EdgeTarget * Profile.Coarseness;
    const bool     Veined      = Profile.VeinPairs > 0u && Place.Length > 1.1f * Edge * static_cast<float>(Profile.VeinPairs);
    const uint32_t RowsPerVein = Veined && Place.Length > 3.4f * Edge * static_cast<float>(Profile.VeinPairs) ? 4u : 2u;
    const uint32_t RowCount    = Veined ? RowsPerVein * Profile.VeinPairs : Site.ResolveDivisions(Place.Length, 3u, 12u, Profile.Coarseness);
    const uint32_t Flank       = Site.ResolveDivisions(Place.HalfWidth, 1u, (ColumnCeiling - 1u) / 2u, Profile.Coarseness);
    const uint32_t ColumnCount = 2u * Flank + 1u;
    const LeafBasis& Basis     = Place.Basis;
    const Axis3D   Forward     = Basis.Sideways * Place.Acroscopic;
    const float    Fold        = std::tan(std::min(1.25f, Profile.Fold * RadiansPerDegree + 1.1f * Place.Crumple));
    const float    Fall        = Place.Length * (Profile.Droop * Random.NextBetween(0.55f, 1.45f) + 0.9f * Place.Crumple * Random.NextBetween(0.4f, 1.2f));
    const float    Sickle      = Place.Length * Profile.Sickle * Random.NextBetween(0.7f, 1.3f);
    const float    WavePhase   = τ * Random.NextUnit();
    const float    FootReach   = Place.FootHalf > 0.0f ? Place.FootHalf / Place.HalfWidth : Profile.FootWidth;
    const Axis3D   Tint        = Place.Pigment * Random.NextBetween(0.95f, 1.05f);

    const auto EvaluateMidrib = [&](float Along)
    {
        return Basis.Origin + Basis.Heading * (Place.Length * Along) - Basis.Facing * (Fall * Along * Along) + Forward * (Sickle * Along * Along);
    };
    const auto EvaluateHalfWidth = [&](float Along, bool AcroscopicHalf)
    {
        const float Tip  = EvaluateReach(Along, 1.0f, Profile.WidestPosition, 1.0f, Profile.TipShape, Profile.TipPoint);
        const float Foot = Place.FootHalf > 0.0f ? Blend(FootReach, 1.0f, EvaluateRamp(0.0f, 0.16f, Along)) : EvaluateReach(std::min(Along, Profile.WidestPosition), FootReach, Profile.WidestPosition, 0.8f, 1.0f, 1.0f);
        const float Ear  = AcroscopicHalf && Profile.Auricle > 0.0f ? Profile.Auricle * std::exp(-std::pow((Along - 0.055f) / 0.042f, 2.0f)) : 0.0f;
        return Place.HalfWidth * (Tip * Foot * (AcroscopicHalf ? Profile.Acroscopic : 2.0f - Profile.Acroscopic) + Ear);
    };

    // ② Grid from foot to tip; the last row is a single vertex
    std::array<uint32_t, ColumnCeiling> Preceding {};
    std::array<uint32_t, ColumnCeiling> Present   {};
    for (uint32_t RowIndex = 0u; RowIndex < RowCount; ++RowIndex)
    {
        const float Row   = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
        const float Along = 1.0f - std::pow(1.0f - Row, 1.18f);
        const float Vein  = Veined ? 0.5f + 0.5f * std::cos(τ * static_cast<float>(RowIndex) / static_cast<float>(RowsPerVein)) : 0.5f;
        const float Crest = std::pow(Vein, Blend(1.0f, 0.26f, Profile.CutRoundness));
        for (uint32_t ColumnIndex = 0u; ColumnIndex < ColumnCount; ++ColumnIndex)
        {
            const float Across   = static_cast<float>(ColumnIndex) / static_cast<float>(Flank) - 1.0f;
            const float Outward  = std::abs(Across);
            const bool  Leading  = Across * Place.Acroscopic > 0.0f;
            const float Slanted  = std::min(1.0f, Along + Profile.VeinSlant * Outward * (1.0f - Along) * std::min(1.0f, 7.0f * Along));
            const float Bulge    = 4.0f * Outward * (1.0f - Outward);
            float       Width    = EvaluateHalfWidth(Slanted, Leading) * Outward;
            float       Advance  = 0.0f;
            if (ColumnIndex == 0u || ColumnIndex + 1u == ColumnCount)
            {
                const float Depth = Profile.CutDepth * (Leading ? 1.0f : Profile.CutBias) * (Veined ? 1.0f : 0.25f) * EvaluateRamp(0.0f, 0.06f, Along);
                Advance = Profile.CutLean * Depth * Width * Crest;
                Width  *= 1.0f - Depth * (1.0f - Crest);
            }
            const float Height = Width * Fold + Place.HalfWidth * (Profile.Convexity * Bulge - Profile.VeinRelief * (Veined ? Vein - 0.5f : 0.0f) * (0.35f + Bulge)
                               - Profile.MarginRoll * EvaluateRamp(0.55f, 1.0f, Outward) + Profile.Undulation * Outward * Outward * std::sin(τ * Profile.WaveCount * Along + WavePhase + (Leading ? 1.9f : 0.0f)));
            const Axis3D Position = EvaluateMidrib(Slanted) + Basis.Sideways * (Across < 0.0f ? -Width : Width) + Basis.Heading * Advance + Basis.Facing * Height;
            Axis3D Living = Tint * (1.0f + 0.055f * (Vein - 0.5f) + 0.04f * Bulge);
            if (Outward < 0.01f) Living = HadamardMultiply(Living, Blend(Profile.VeinTint, { 1.0f, 1.0f, 1.0f }, 0.75f * Along));
            if (Outward > 0.99f) Living = HadamardMultiply(Living, Profile.MarginTint);
            Present[ColumnIndex] = Site.AppendSheetVertex(Position, WitherToward(Leaf, Living, Place.Wither + 0.05f * Along + 0.03f * Outward), { 0.5f + 0.5f * Across, Along }, TissueOrgan);
        }
        for (uint32_t ColumnIndex = 0u; ColumnIndex + 1u < ColumnCount && RowIndex > 0u; ++ColumnIndex)
        {
            Site.Foliage.AppendQuad(Preceding[ColumnIndex], Preceding[ColumnIndex + 1u], Present[ColumnIndex + 1u], Present[ColumnIndex]);
        }
        Preceding = Present;
    }
    const uint32_t Tip = Site.AppendSheetVertex(EvaluateMidrib(1.0f), WitherToward(Leaf, Tint * 1.04f, Place.Wither + 0.08f), { 0.5f, 1.0f }, TissueOrgan);
    for (uint32_t ColumnIndex = 0u; ColumnIndex + 1u < ColumnCount; ++ColumnIndex) Site.Foliage.AppendTriangle(Preceding[ColumnIndex], Preceding[ColumnIndex + 1u], Tip);

    // ③ Spores sit on the lower side, always bound to a vein
    if (Place.Sorus == nullptr || Place.Crumple > 0.5f || Place.Length < 0.0035f) return;
    const SorusProfile& Sorus   = *Place.Sorus;
    const Axis3D        Beneath = Basis.Facing * -1.0f;
    const uint32_t      Count   = std::max(1u, Profile.VeinPairs);
    for (uint32_t VeinIndex = 0u; VeinIndex < Count; ++VeinIndex)
    {
        const float Along = (static_cast<float>(VeinIndex) + 0.65f) / static_cast<float>(Count);
        if (Along > 0.90f) break;
        for (const float Flanking : { -1.0f, 1.0f })
        {
            const bool   Leading = Flanking * Place.Acroscopic > 0.0f;
            const float  Extent  = EvaluateHalfWidth(Along, Leading);
            if (Extent < 1.5f * Sorus.Radius) continue;
            const Axis3D Lateral = Basis.Sideways * Flanking;
            const auto   Locate  = [&](float Share, float Lift)
            {
                const float Slanted = std::min(1.0f, Along + Profile.VeinSlant * Share * (1.0f - Along));
                return EvaluateMidrib(Slanted) + Lateral * (Extent * Share) + Basis.Facing * (Extent * Share * Fold) + Beneath * (Place.HalfWidth * 0.05f + Lift);
            };
            const float  Size = Sorus.Radius * Random.NextBetween(0.85f, 1.12f) * std::min(1.0f, 1.3f * (1.0f - Along) + 0.45f);
            const Axis3D Ripe = Sorus.Pigment * Random.NextBetween(0.78f, 1.22f);
            switch (Sorus.Arrangement)
            {
                case SorusArrangement::Marginal:
                    AppendSorus(Site, Locate(0.90f, 0.0f), Beneath, Basis.Heading, Size, 1.0f, Ripe, FertileOrgan);
                    break;
                case SorusArrangement::Costal:
                    AppendSorus(Site, Locate(0.16f, 0.0f), Beneath, Basis.Heading, Size, 2.6f, Ripe, FertileOrgan);
                    break;
                case SorusArrangement::Reflexed:
                {
                    // 📝 The leaf margin itself folds under and shields the spores
                    const Axis3D   Outer  = Locate(0.97f, 0.0f);
                    const Axis3D   Inner  = Locate(0.74f, 0.10f * Place.HalfWidth);
                    const Axis3D   Run    = Basis.Heading * (0.42f * Place.Length / static_cast<float>(Count));
                    const uint32_t First  = Site.AppendSheetVertex(Outer - Run, Place.Pigment * 0.92f, { 0.0f, Along }, FertileOrgan);
                    const uint32_t Second = Site.AppendSheetVertex(Outer + Run, Place.Pigment * 0.92f, { 1.0f, Along }, FertileOrgan);
                    const uint32_t Third  = Site.AppendSheetVertex(Inner + Run * 0.8f, Ripe, { 1.0f, Along }, FertileOrgan);
                    const uint32_t Fourth = Site.AppendSheetVertex(Inner - Run * 0.8f, Ripe, { 0.0f, Along }, FertileOrgan);
                    Site.Foliage.AppendQuad(First, Second, Third, Fourth);
                    break;
                }
                case SorusArrangement::Linear:
                    AppendSorus(Site, (Locate(0.18f, 0.0f) + Locate(Sorus.Position + 0.25f, 0.0f)) * 0.5f, Beneath, NormalizeAxis(Locate(Sorus.Position + 0.25f, 0.0f) - Locate(0.18f, 0.0f), Lateral), Size, 0.5f * Extent * (Sorus.Position + 0.07f) / Size, Ripe, FertileOrgan);
                    break;
                default:
                    AppendSorus(Site, Locate(Sorus.Position, 0.0f), Beneath, Basis.Heading, Size, 1.0f, Ripe, FertileOrgan);
                    break;
            }
        }
    }
}

void AppendLobedRibbon(
    PlantSite&            Site,
    const LaminaSite&     Leaf,
    const SegmentProfile& Profile,
    const AxisTrace&      Axis,
    float                 StartFraction,
    uint32_t              LobeCount,
    float                 LobeLength,
    float                 LobeAngle,
    float                 FootShare,
    float                 WidestPosition,
    float                 TipShape,
    float                 Wither,
    float                 Crumple,
    Axis3D                Pigment,
    uint32_t              OrganIndex)
{
    // 📝 A lobe is drawn with a sinus, two shoulders and a crest; coarse tiers keep only sinus and crest
    constexpr std::array<std::array<float, 2u>, 4u> Fine   {{ {{ 0.00f, 0.17f }}, {{ 0.20f, 0.90f }}, {{ 0.52f, 1.00f }}, {{ 0.86f, 0.78f }} }}; // [-] - Position inside the lobe, share of the reach
    constexpr std::array<std::array<float, 2u>, 3u> Medium {{ {{ 0.00f, 0.16f }}, {{ 0.30f, 1.00f }}, {{ 0.80f, 0.86f }} }};
    constexpr std::array<std::array<float, 2u>, 2u> Coarse {{ {{ 0.00f, 0.22f }}, {{ 0.52f, 1.00f }} }};
    const float    Edge        = Site.EdgeTarget * Profile.Coarseness;
    const float    Pitch       = Axis.Length * (1.0f - StartFraction) / static_cast<float>(LobeCount);
    const uint32_t RowsPerLobe = Pitch > 1.05f * Edge ? 4u : (Pitch > 0.62f * Edge ? 3u : 2u);
    const float    Forward     = std::cos(LobeAngle);
    const float    Outward     = std::sin(LobeAngle);
    const float    Fold        = std::tan(std::min(1.2f, Profile.Fold * RadiansPerDegree + Crumple));

    std::array<uint32_t, 3u> Preceding {};
    for (uint32_t RowIndex = 0u; RowIndex < LobeCount * RowsPerLobe; ++RowIndex)
    {
        const std::array<float, 2u>& Shape = RowsPerLobe == 4u ? Fine[RowIndex % 4u] : (RowsPerLobe == 3u ? Medium[RowIndex % 3u] : Coarse[RowIndex % 2u]);
        const float     Local  = (static_cast<float>(RowIndex / RowsPerLobe) + Shape[0]) / static_cast<float>(LobeCount);
        const LeafBasis Pose   = Axis.EvaluatePose(StartFraction + (1.0f - StartFraction) * Local);
        const float     Reach  = LobeLength * EvaluateReach(Local, FootShare, WidestPosition, 1.0f, TipShape, 0.9f) * Shape[1];
        const Axis3D    Run    = Pose.Heading * (Reach * Forward * Shape[1]) - Pose.Facing * (Reach * (Profile.Droop - Fold) + 0.5f * Profile.MarginRoll * Reach);
        const Axis3D    Margin = Pigment * Blend(0.86f, 1.04f, Shape[1]);
        const float     Aging  = Wither + 0.10f * Local;
        const std::array<uint32_t, 3u> Present
        {
            Site.AppendSheetVertex(Pose.Origin - Pose.Sideways * (Reach * Outward) + Run, WitherToward(Leaf, Margin, Aging + 0.03f), { 0.0f, Local }, OrganIndex),
            Site.AppendSheetVertex(Pose.Origin, WitherToward(Leaf, HadamardMultiply(Pigment, Profile.VeinTint), Aging), { 0.5f, Local }, OrganIndex),
            Site.AppendSheetVertex(Pose.Origin + Pose.Sideways * (Reach * Outward) + Run, WitherToward(Leaf, Margin, Aging + 0.03f), { 1.0f, Local }, OrganIndex),
        };
        if (RowIndex > 0u)
        {
            Site.Foliage.AppendQuad(Preceding[0], Preceding[1], Present[1], Present[0]);
            Site.Foliage.AppendQuad(Preceding[1], Preceding[2], Present[2], Present[1]);
        }
        Preceding = Present;
    }
    const LeafBasis Last = Axis.EvaluatePose(1.0f);
    const uint32_t  Tip  = Site.AppendSheetVertex(Last.Origin + Last.Heading * (0.5f * Pitch), WitherToward(Leaf, Pigment * 1.05f, Wither + 0.12f), { 0.5f, 1.0f }, OrganIndex);
    Site.Foliage.AppendTriangle(Preceding[0], Preceding[1], Tip);
    Site.Foliage.AppendTriangle(Preceding[1], Preceding[2], Tip);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     SLENDER ORGANS
//------------------------------------------------------------------------------------------------------------------------

void AppendCosta(
    PlantSite&       Site,
    const AxisTrace& Axis,
    float            FootRadius,
    float            TipRadius,
    Axis3D           FootPigment,
    Axis3D           TipPigment,
    uint32_t         SideCount,
    uint32_t         OrganIndex)
{
    uint32_t Preceding = 0u;
    for (uint32_t PoseIndex = 0u; PoseIndex < Axis.PoseCount; ++PoseIndex)
    {
        const LeafBasis& Pose     = Axis.Poses[PoseIndex];
        const float      Fraction = static_cast<float>(PoseIndex) / static_cast<float>(Axis.PoseCount - 1u);
        const float      Radius   = Blend(FootRadius, TipRadius, Fraction);
        const Axis3D     Pigment  = Blend(FootPigment, TipPigment, Fraction);
        const uint32_t   Present  = static_cast<uint32_t>(Site.Foliage.Vertices.size());
        for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
        {
            // 📝 The first corner points down, so an odd section keeps a flat face on the upper side
            const float θ = π + τ * static_cast<float>(SideIndex) / static_cast<float>(SideCount);
            (void)Site.AppendSheetVertex(Pose.Origin + (Pose.Facing * std::cos(θ) + Pose.Sideways * std::sin(θ)) * Radius, Pigment, { 0.5f, Fraction }, OrganIndex);
        }
        for (uint32_t SideIndex = 0u; SideIndex < SideCount && PoseIndex > 0u; ++SideIndex)
        {
            const uint32_t Successor = (SideIndex + 1u) % SideCount;
            Site.Foliage.AppendQuad(Preceding + SideIndex, Preceding + Successor, Present + Successor, Present + SideIndex);
        }
        Preceding = Present;
    }
}

void AppendChaff(
    PlantSite& Site,
    Axis3D     Foot,
    Axis3D     Direction,
    Axis3D     Normal,
    float      Length,
    float      Width,
    float      Curl,
    Axis3D     Pigment,
    uint32_t   OrganIndex)
{
    const Axis3D Across = NormalizeAxis(EvaluateCross(Direction, Normal), SelectPerpendicular(Direction)) * (0.5f * Width);
    const Axis3D Belly  = Foot + Direction * (0.42f * Length) + Normal * (0.18f * Curl * Length);
    const Axis3D Point  = Foot + Direction * (0.94f * Length) + Normal * (0.62f * Curl * Length);
    const uint32_t First  = Site.AppendSheetVertex(Foot - Across * 0.7f, Pigment * 0.80f, { 0.0f, 0.0f }, OrganIndex);
    const uint32_t Second = Site.AppendSheetVertex(Foot + Across * 0.7f, Pigment * 0.80f, { 1.0f, 0.0f }, OrganIndex);
    const uint32_t Third  = Site.AppendSheetVertex(Belly + Across, Pigment, { 1.0f, 0.5f }, OrganIndex);
    const uint32_t Fourth = Site.AppendSheetVertex(Belly - Across, Pigment, { 0.0f, 0.5f }, OrganIndex);
    const uint32_t Tip    = Site.AppendSheetVertex(Point, Pigment * 1.22f, { 0.5f, 1.0f }, OrganIndex);
    Site.Foliage.AppendQuad(First, Second, Third, Fourth);
    Site.Foliage.AppendTriangle(Fourth, Third, Tip);
}

void AppendGrain(
    PlantSite& Site,
    Axis3D     Centre,
    Axis3D     Heading,
    float      Radius,
    float      Elongation,
    Axis3D     Pigment,
    uint32_t   OrganIndex)
{
    const bool     Refined   = Radius > 0.50f * Site.EdgeTarget;
    const uint32_t SideCount = Refined ? 8u : 4u;
    const uint32_t RingCount = Refined ? 3u : 1u;
    const Axis3D   Right     = SelectPerpendicular(Heading);
    const Axis3D   Upward    = EvaluateCross(Heading, Right);
    const uint32_t Foot      = Site.AppendSheetVertex(Centre - Heading * (Radius * Elongation), Pigment * 0.84f, { 0.5f, 0.0f }, OrganIndex);
    const uint32_t First     = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    for (uint32_t RingIndex = 0u; RingIndex < RingCount; ++RingIndex)
    {
        const float φ = π * static_cast<float>(RingIndex + 1u) / static_cast<float>(RingCount + 1u);
        for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
        {
            const float θ = τ * static_cast<float>(SideIndex) / static_cast<float>(SideCount);
            (void)Site.AppendSheetVertex(Centre + (Right * std::cos(θ) + Upward * std::sin(θ)) * (Radius * std::sin(φ)) - Heading * (Radius * Elongation * std::cos(φ)), Pigment, { 0.5f, 0.5f }, OrganIndex);
        }
    }
    const uint32_t Tip  = Site.AppendSheetVertex(Centre + Heading * (Radius * Elongation), Pigment * 1.12f, { 0.5f, 1.0f }, OrganIndex);
    const uint32_t Last = First + (RingCount - 1u) * SideCount;
    for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
    {
        const uint32_t Successor = (SideIndex + 1u) % SideCount;
        Site.Foliage.AppendTriangle(Foot, First + Successor, First + SideIndex);
        for (uint32_t RingIndex = 0u; RingIndex + 1u < RingCount; ++RingIndex)
        {
            const uint32_t Lower = First + RingIndex * SideCount;
            Site.Foliage.AppendQuad(Lower + SideIndex, Lower + Successor, Lower + SideCount + Successor, Lower + SideCount + SideIndex);
        }
        Site.Foliage.AppendTriangle(Last + SideIndex, Last + Successor, Tip);
    }
}

} // namespace Frontier::GeometrySpace::Herbaceous
