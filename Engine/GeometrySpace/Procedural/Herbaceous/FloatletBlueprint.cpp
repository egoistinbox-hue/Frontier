/*============================================================================================================================================
                                                           FLOATLETBLUEPRINT.CPP
============================================================================================================================================*/
// 🧩 Construction of duckweeds, watermeal, mosquito fern and water spangles

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/FloatletBlueprint.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"

#include <algorithm>
#include <array>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Hang one hair-thin rootlet below the film as a tapering ribbon.
void AppendRootlet(PlantSite& Site, Axis3D Foot, float Length, float Width, Axis3D Pigment, uint32_t OrganIndex, GrowthRandom& Random)
{
    const uint32_t RowCount = Site.ResolveSegments(4u, 2u);
    const Axis3D   Across   = FormulateHorizontal(Random.NextUnit() * τ) * (0.5f * Width);
    const Axis3D   Drift    = FormulateHorizontal(Random.NextUnit() * τ) * (0.22f * Length);
    uint32_t       Left     = 0u;
    uint32_t       Right    = 0u;
    for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
    {
        const float    Fraction = static_cast<float>(RowIndex) / static_cast<float>(RowCount);
        const Axis3D   Axis     = Foot - SkywardAxis * (Length * Fraction) + Drift * (Fraction * Fraction);
        const uint32_t NewLeft  = Site.AppendSheetVertex(Axis - Across * (1.0f - 0.7f * Fraction), Pigment, { 0.0f, Fraction }, OrganIndex);
        const uint32_t NewRight = Site.AppendSheetVertex(Axis + Across * (1.0f - 0.7f * Fraction), Pigment, { 1.0f, Fraction }, OrganIndex);
        if (RowIndex > 0u) Site.Foliage.AppendQuad(Left, Right, NewRight, NewLeft);
        Left  = NewLeft;
        Right = NewRight;
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                     LENS FLOATLET
//------------------------------------------------------------------------------------------------------------------------

void LensFloatlet::ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t OrganIndex  = Site.RegisterOrgan(OrganCategory::Lamina, Leaf.ShootIndex);
    const uint32_t SideCount   = Site.ResolveSegments(Profile.SideCount, 5u);
    const uint32_t FrondCount  = Random.SampleCount(Profile.FrondCount, 1u);

    // Loft one frond: crown vertex, shoulder ring, rim ring and a keel below, so it stays a solid little lens from every side
    const auto ConstructFrond = [&](Axis3D Foot, Axis3D Heading, float Length, Axis3D Pigment)
    {
        const Axis3D   Sideways { Heading.Y, -Heading.X, 0.0f };
        const Axis3D   Middle   = Foot + Heading * (0.5f * Length);
        const float    Tilt     = 0.05f * Length * Random.NextSigned();
        const float    Dome     = Profile.Convexity * Length;
        const uint32_t Crown    = Site.AppendSheetVertex(Middle + SkywardAxis * Dome, Pigment * 1.10f, { 0.5f, 0.5f }, OrganIndex);
        const auto     Ring     = [&](float Share, float Height, Axis3D Tint)
        {
            const uint32_t First = static_cast<uint32_t>(Site.Foliage.Vertices.size());
            for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
            {
                const float θ      = τ * static_cast<float>(SideIndex) / static_cast<float>(SideCount);
                const float Across = Profile.WidthRatio * (1.0f + 0.12f * std::cos(θ)); // 📝 Slightly broader toward the free end
                const float Vein   = 0.015f * Length * std::cos(3.0f * θ);
                (void)Site.AppendSheetVertex(Middle + Heading * (0.5f * Length * Share * std::cos(θ)) + Sideways * (0.5f * Length * Across * Share * std::sin(θ)) + SkywardAxis * (Height + Vein * Share + Tilt * Share * std::cos(θ)), Tint, { 0.5f + 0.5f * Share * std::sin(θ), 0.5f + 0.5f * Share * std::cos(θ) }, OrganIndex);
            }
            return First;
        };
        const uint32_t Shoulder = Ring(0.66f, 0.66f * Dome, Pigment * 1.03f);
        const uint32_t Rim      = Ring(1.0f, 0.0f, HadamardMultiply(Pigment, Profile.RimTint));
        const uint32_t Keel     = Site.AppendSheetVertex(Middle - SkywardAxis * (Profile.Thickness * Length), Profile.UnderPigment, { 0.5f, 0.5f }, OrganIndex);
        for (uint32_t SideIndex = 0u; SideIndex < SideCount; ++SideIndex)
        {
            const uint32_t Successor = (SideIndex + 1u) % SideCount;
            Site.Foliage.AppendTriangle(Crown, Shoulder + Successor, Shoulder + SideIndex);
            Site.Foliage.AppendQuad(Shoulder + SideIndex, Shoulder + Successor, Rim + Successor, Rim + SideIndex);
            Site.Foliage.AppendTriangle(Keel, Rim + SideIndex, Rim + Successor);
        }
        for (uint32_t RootIndex = 0u; RootIndex < Profile.RootCount; ++RootIndex)
        {
            const Axis3D Offset = (Heading * Random.NextSigned() + Sideways * Random.NextSigned()) * (0.08f * Length);
            AppendRootlet(Site, Foot + Heading * (0.34f * Length) + Offset - SkywardAxis * (0.7f * Profile.Thickness * Length), Profile.RootLength * Leaf.Scale * Random.NextBetween(0.5f, 1.2f), 0.00026f * Leaf.Scale, Profile.UnderPigment * 1.4f, OrganIndex, Random);
        }
    };

    const Axis3D Heading = Leaf.Basis.Heading;
    const float  Length  = Profile.Length * Leaf.Scale;
    if (Profile.Arrangement == LensArrangement::Chain)
    {
        // 📝 Each frond sits on a slender stalk; daughters leave to both sides at right angles
        Axis3D Foot      = Leaf.Basis.Origin;
        Axis3D Direction = Heading;
        for (uint32_t FrondIndex = 0u; FrondIndex < FrondCount; ++FrondIndex)
        {
            const float  Size    = Length * Random.NextBetween(0.80f, 1.10f);
            const Axis3D Lateral { Direction.Y, -Direction.X, 0.0f };
            const auto   Stalk   = [&](Axis3D From, Axis3D Along, float Extent)
            {
                const Axis3D   Across { Along.Y * 0.05f * Length, -Along.X * 0.05f * Length, 0.0f };
                const uint32_t First = Site.AppendSheetVertex(From - Across, Leaf.Pigment, { 0.0f, 0.0f }, OrganIndex);
                (void)Site.AppendSheetVertex(From + Across, Leaf.Pigment, { 1.0f, 0.0f }, OrganIndex);
                (void)Site.AppendSheetVertex(From + Along * Extent + Across, Leaf.Pigment, { 1.0f, 1.0f }, OrganIndex);
                (void)Site.AppendSheetVertex(From + Along * Extent - Across, Leaf.Pigment, { 0.0f, 1.0f }, OrganIndex);
                Site.Foliage.AppendQuad(First, First + 1u, First + 2u, First + 3u);
            };
            Stalk(Foot, Direction, 0.55f * Size);
            const Axis3D Blade = Foot + Direction * (0.5f * Size);
            ConstructFrond(Blade, Direction, Size, Leaf.Pigment * Random.NextBetween(0.9f, 1.1f));
            const float Side = (FrondIndex & 1u) != 0u ? 1.0f : -1.0f;
            const Axis3D Bud = Blade + Direction * (0.30f * Size);
            Stalk(Bud, Lateral * Side, 0.62f * Size);
            ConstructFrond(Bud + Lateral * (Side * 0.55f * Size), Lateral * Side, 0.72f * Size, Leaf.Pigment * Random.NextBetween(0.95f, 1.15f));
            Foot      = Blade + Direction * (0.45f * Size) - Lateral * (Side * 0.12f * Size);
            Direction = NormalizeAxis(Direction - Lateral * (Side * Random.NextBetween(0.3f, 0.9f)), Direction);
        }
    }
    else
    {
        const Axis3D Lateral { Heading.Y, -Heading.X, 0.0f };
        const Axis3D Joint = Leaf.Basis.Origin - Heading * (FrondCount > 1u ? 0.16f * Length : 0.5f * Length);
        for (uint32_t FrondIndex = 0u; FrondIndex < FrondCount; ++FrondIndex)
        {
            // 📝 Mother frond first, then daughters of decreasing age squeezed out to its left and right
            const float  Side      = (FrondIndex & 1u) != 0u ? 1.0f : -1.0f;
            const float  Swing     = FrondIndex == 0u ? 0.0f : Side * (1.55f + 0.75f * static_cast<float>((FrondIndex - 1u) / 2u)) + 0.18f * Random.NextSigned();
            const Axis3D Direction = Heading * std::cos(Swing) + Lateral * std::sin(Swing);
            const float  Size      = Length * (FrondIndex == 0u ? 1.0f : Blend(0.88f, 0.42f, static_cast<float>(FrondIndex) / static_cast<float>(FrondCount + 1u))) * Random.NextBetween(0.93f, 1.05f);
            ConstructFrond(Joint, Direction, Size, Leaf.Pigment * (FrondIndex == 0u ? 0.96f : Random.NextBetween(1.0f, 1.14f)));
        }
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.LaminaCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     SCALE FLOATLET
//------------------------------------------------------------------------------------------------------------------------

void ScaleFloatlet::ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t OrganIndex  = Site.RegisterOrgan(OrganCategory::Lamina, Leaf.ShootIndex);
    const float    Length      = Profile.Length * Leaf.Scale;
    const float    ScaleLength = Profile.ScaleLength * Leaf.Scale / std::sqrt(Site.Resolution);
    const Axis3D   Heading     = Leaf.Basis.Heading;
    const Axis3D   Lateral     { Heading.Y, -Heading.X, 0.0f };
    const Axis3D   Rear        = Leaf.Basis.Origin - Heading * (0.5f * Length);

    // Cover one stem with two overlapping ranks of keeled scales.
    const auto ConstructStem = [&](Axis3D Foot, Axis3D Direction, float Extent)
    {
        const uint32_t Count = std::max(2u, static_cast<uint32_t>(Extent / (0.62f * ScaleLength)));
        const Axis3D   Side  { Direction.Y, -Direction.X, 0.0f };
        for (uint32_t ScaleIndex = 0u; ScaleIndex < Count; ++ScaleIndex)
        {
            const float  Fraction = static_cast<float>(ScaleIndex) / static_cast<float>(Count);
            const Axis3D Position = Foot + Direction * (Extent * Fraction);
            const float  Outer    = Mathematics::EvaluateDistance({ Position.X, Position.Y, 0.0f }, { Leaf.Basis.Origin.X, Leaf.Basis.Origin.Y, 0.0f }) / (0.55f * Length);
            const Axis3D Tint     = Blend(Leaf.Pigment, Profile.EdgePigment, EvaluateRamp(1.05f - Profile.EdgeShare, 1.15f, Outer + 0.16f * Random.NextSigned())) * Random.NextBetween(0.86f, 1.14f);
            for (const float Flank : { 1.0f, -1.0f })
            {
                const float    Size  = ScaleLength * Random.NextBetween(0.85f, 1.15f);
                const Axis3D   Along = NormalizeAxis(Direction * 0.75f + Side * (0.65f * Flank) + SkywardAxis * 0.26f, Direction);
                const Axis3D   Wide  = NormalizeAxis(RejectFrom(Side * Flank, Along), Side) * (0.42f * Size);
                const uint32_t Base  = Site.AppendSheetVertex(Position, Tint * 0.80f, { 0.5f, 0.0f }, OrganIndex);
                const uint32_t Right = Site.AppendSheetVertex(Position + Along * (0.55f * Size) + Wide, Tint, { 1.0f, 0.5f }, OrganIndex);
                const uint32_t Tip   = Site.AppendSheetVertex(Position + Along * Size, Tint * 1.12f, { 0.5f, 1.0f }, OrganIndex);
                const uint32_t Left  = Site.AppendSheetVertex(Position + Along * (0.55f * Size) - Wide + SkywardAxis * (0.12f * Size), Tint * 1.05f, { 0.0f, 0.5f }, OrganIndex);
                Site.Foliage.AppendQuad(Base, Right, Tip, Left);
            }
        }
    };
    ConstructStem(Rear, Heading, Length);
    const uint32_t BranchCount = Site.ResolveSegments(Profile.BranchCount, 3u);
    for (uint32_t BranchIndex = 0u; BranchIndex < BranchCount; ++BranchIndex)
    {
        const float  Fraction  = (static_cast<float>(BranchIndex) + 0.4f) / static_cast<float>(BranchCount);
        const float  Side      = (BranchIndex & 1u) != 0u ? 1.0f : -1.0f;
        const Axis3D Direction = NormalizeAxis(Heading * 0.72f + Lateral * (Side * Random.NextBetween(0.72f, 0.98f)), Heading);
        const Axis3D Foot      = Rear + Heading * (Length * 0.88f * Fraction);
        const float  Extent    = 0.60f * Length * Blend(1.0f, 0.34f, Fraction);
        ConstructStem(Foot, Direction, Extent);
        if (Site.Resolution > 0.5f && Extent > 3.0f * ScaleLength)
        {
            ConstructStem(Foot + Direction * (0.42f * Extent), NormalizeAxis(Direction - Heading * 0.25f + Lateral * (Side * 0.7f), Direction), 0.42f * Extent);
        }
    }
    for (uint32_t RootIndex = 0u; RootIndex < Profile.RootCount; ++RootIndex)
    {
        AppendRootlet(Site, Rear + Heading * (Length * Random.NextBetween(0.2f, 0.8f)) - SkywardAxis * 0.0006f, Profile.RootLength * Leaf.Scale * Random.NextBetween(0.5f, 1.2f), 0.0003f, { 0.10f, 0.07f, 0.035f }, OrganIndex, Random);
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.LaminaCount;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PAIRED FLOATLET
//------------------------------------------------------------------------------------------------------------------------

void PairedFloatlet::ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t OrganIndex  = Site.RegisterOrgan(OrganCategory::Lamina, Leaf.ShootIndex);
    const uint32_t RowCount    = Site.ResolveSegments(6u, 3u);
    const float    Extent      = Profile.PairSpacing * Leaf.Scale * static_cast<float>(Profile.PairCount);
    const float    Fold        = Profile.FoldAngle * RadiansPerDegree;
    Axis3D         Heading     = Leaf.Basis.Heading;
    Axis3D         Foot        = Leaf.Basis.Origin - Heading * (0.5f * Extent);

    for (uint32_t PairIndex = 0u; PairIndex < Profile.PairCount; ++PairIndex)
    {
        const float  Youth   = static_cast<float>(PairIndex) / static_cast<float>(Profile.PairCount);
        const Axis3D Lateral { Heading.Y, -Heading.X, 0.0f };
        for (const float Side : { 1.0f, -1.0f })
        {
            const float  Length    = Profile.LeafLength * Leaf.Scale * Blend(1.0f, 0.55f, Youth * Youth) * Random.NextBetween(0.90f, 1.08f);
            const Axis3D Direction = NormalizeAxis(Lateral * Side + Heading * (0.20f + 0.35f * Youth) + SkywardAxis * (0.05f + 0.22f * Youth), Lateral * Side);
            const Axis3D Upper     = NormalizeAxis(RejectFrom(SkywardAxis, Direction), SkywardAxis);
            const Axis3D Breadth   = EvaluateCross(Direction, Upper);
            const float  HalfWidth = 0.5f * Profile.WidthRatio * Length;
            const Axis3D Pigment   = Leaf.Pigment * Random.NextBetween(0.90f, 1.10f) * Blend(1.0f, 1.2f, Youth);
            const auto   Place     = [&](float Along, float Across)
            {
                const float Outline = std::sqrt(std::max(0.0f, 1.0f - std::pow(std::abs(2.0f * Along - 1.0f), 2.6f)));
                const float Reach   = Across * HalfWidth * Outline;
                return Foot + Direction * (Length * (0.03f + Along) - 0.10f * Length * std::abs(Across) * Along) + Breadth * (Reach * std::cos(Fold)) + Upper * (std::abs(Reach) * std::sin(Fold) + 0.0009f);
            };
            std::array<uint32_t, 5u> Preceding {};
            for (uint32_t RowIndex = 0u; RowIndex <= RowCount; ++RowIndex)
            {
                const float Along = 0.5f - 0.5f * std::cos(π * static_cast<float>(RowIndex) / static_cast<float>(RowCount)); // 📝 Dense rows at both ends keep them round
                std::array<uint32_t, 5u> Present {};
                for (uint32_t ColumnIndex = 0u; ColumnIndex < 5u; ++ColumnIndex)
                {
                    const float Across = 0.5f * (static_cast<float>(ColumnIndex) - 2.0f);
                    Present[ColumnIndex] = Site.AppendSheetVertex(Place(Along, Across), Pigment * (ColumnIndex == 2u ? 0.80f : ((RowIndex & 1u) != 0u ? 1.05f : 0.96f)), { 0.5f + 0.5f * Across, Along }, OrganIndex);
                }
                for (uint32_t ColumnIndex = 0u; ColumnIndex < 4u && RowIndex > 0u; ++ColumnIndex)
                {
                    Site.Foliage.AppendQuad(Preceding[ColumnIndex], Preceding[ColumnIndex + 1u], Present[ColumnIndex + 1u], Present[ColumnIndex]);
                }
                Preceding = Present;
            }
            for (uint32_t HairIndex = 0u; HairIndex < Site.ResolveSegments(Profile.HairCount, 0u) && Site.Resolution > 0.5f; ++HairIndex)
            {
                const float    Across = 1.7f * (Random.NextUnit() - 0.5f);
                const Axis3D   Root   = Place(Random.NextBetween(0.12f, 0.88f), Across);
                const Axis3D   Wide   = Direction * (0.00016f * Leaf.Scale);
                const Axis3D   Rise   = (Upper - Breadth * (0.35f * Across)) * (Profile.HairLength * Leaf.Scale);
                const uint32_t First  = Site.AppendSheetVertex(Root - Wide, Pigment * 1.25f, { 0.0f, 0.0f }, OrganIndex);
                (void)Site.AppendSheetVertex(Root + Wide, Pigment * 1.25f, { 1.0f, 0.0f }, OrganIndex);
                (void)Site.AppendSheetVertex(Root + Rise, Axis3D { 0.62f, 0.68f, 0.56f }, { 0.5f, 1.0f }, OrganIndex);
                Site.Foliage.AppendTriangle(First, First + 1u, First + 2u);
            }
        }
        for (uint32_t TuftIndex = 0u; TuftIndex < Site.ResolveSegments(Profile.TuftCount, 2u); ++TuftIndex)
        {
            AppendRootlet(Site, Foot, Profile.TuftLength * Leaf.Scale * Random.NextBetween(0.4f, 1.1f) * Blend(1.0f, 0.3f, Youth), 0.00035f * Leaf.Scale, Profile.TuftPigment * Random.NextBetween(0.8f, 1.2f), OrganIndex, Random);
        }
        Foot    = Foot + Heading * (Profile.PairSpacing * Leaf.Scale * Blend(1.0f, 0.72f, Youth));
        Heading = NormalizeAxis(RotateAround(Heading, SkywardAxis, 0.22f * Random.NextSigned()), Heading);
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.LaminaCount;
}

} // namespace Frontier::GeometrySpace::Herbaceous
