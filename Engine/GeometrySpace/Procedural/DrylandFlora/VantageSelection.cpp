/*============================================================================================================================================
                                                              VANTAGESELECTION.CPP
============================================================================================================================================*/
// 🧩 Scores candidate places by the number of vertices between organ and lens

//----------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//----------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/VantageSelection.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::DrylandFlora
{

//----------------------------------------------------------------------------------------------------------------------
//                                                  INTERNAL FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

namespace
{

using namespace Contiguous;

struct RankedVantage
{
    Vantage Place    {};
    float   Penalty  = 0.0f; // [-] - Obstruction, tilt and depth; lower is better
};

[[nodiscard]] FeatureCategory ResolveFeature(TissueCategory Tissue) noexcept
{
    switch (Tissue)
    {
        case TissueCategory::Thorn:     return FeatureCategory::Thorn;
        case TissueCategory::Petal:
        case TissueCategory::Anther:    return FeatureCategory::Flower;
        case TissueCategory::Fruit:     return FeatureCategory::Fruit;
        case TissueCategory::Lamina:    return FeatureCategory::Leaf;
        default:                        return FeatureCategory::Habit;
    }
}

// Share of thinned vertices inside the cone between organ and lens
[[nodiscard]] float EvaluateObstruction(const std::vector<Axis3D>& Thinned, Axis3D Focus, Axis3D Outward, float Extent)
{
    const float Distance = 4.4f * Extent;
    uint32_t    Blocked  = 0u;
    for (const Axis3D& Position : Thinned)
    {
        const Axis3D Offset = Position - Focus;
        const float  Ahead  = EvaluateDot(Offset, Outward);
        if (Ahead < 0.75f * Extent || Ahead > Distance) continue;
        const float Width = 0.80f * Extent * (1.0f - Ahead / Distance) + 0.03f * Extent;
        if (EvaluateDot(Offset, Offset) - Ahead * Ahead < Width * Width) ++Blocked;
    }
    return static_cast<float>(Blocked);
}

[[nodiscard]] float MeasureCluster(const ContiguousSurface& Skin, FeatureCategory Feature, Axis3D Focus, uint32_t Wanted)
{
    std::vector<float> Distances {};
    for (const SkinVertex& Entry : Skin.Vertices)
    {
        if (ResolveFeature(Entry.Tissue) == Feature) Distances.push_back(EvaluateLength(Entry.Position - Focus));
    }
    if (Distances.empty()) return 0.0f;
    const std::size_t Rank = std::min<std::size_t>(Wanted, Distances.size() - 1u);
    std::nth_element(Distances.begin(), Distances.begin() + static_cast<std::ptrdiff_t>(Rank), Distances.end());
    return Distances[Rank];
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

void SelectVantages(ContiguousSurface& Skin)
{
    if (Skin.Vertices.empty()) return;
    Axis3D Lower {  1.0e9f,  1.0e9f,  1.0e9f };
    Axis3D Upper { -1.0e9f, -1.0e9f, -1.0e9f };
    for (const SkinVertex& Entry : Skin.Vertices)
    {
        const Axis3D& P = Entry.Position;
        if (P.Z > 0.0f)
        {
            Lower.X = std::min(Lower.X, P.X); Lower.Y = std::min(Lower.Y, P.Y);
            Upper.X = std::max(Upper.X, P.X); Upper.Y = std::max(Upper.Y, P.Y);
        }
        Lower.Z = std::min(Lower.Z, P.Z); Upper.Z = std::max(Upper.Z, P.Z);
    }
    const float Size = std::max({ Upper.X - Lower.X, Upper.Y - Lower.Y, Upper.Z, 1.0e-3f });

    std::vector<Axis3D> Thinned {};
    const std::size_t   Stride = std::max<std::size_t>(1u, Skin.Vertices.size() / 90000u);
    for (std::size_t Index = 0u; Index < Skin.Vertices.size(); Index += Stride) Thinned.push_back(Skin.Vertices[Index].Position);

    std::vector<Vantage> Selected {};
    Selected.push_back({ FeatureCategory::Habit, { 0.5f * (Lower.X + Upper.X), 0.5f * (Lower.Y + Upper.Y), 0.5f * Upper.Z }, { -0.45f, -0.88f, 0.16f }, 0.5f * Size });

    // Root collar: the girth of the plant where it enters the soil
    std::vector<float> Girths {};
    const float        Band = std::max(0.012f * Size, 0.003f);
    for (const SkinVertex& Entry : Skin.Vertices)
    {
        if (std::abs(Entry.Position.Z) < Band && Entry.Tissue != TissueCategory::Lamina && Entry.Tissue != TissueCategory::Petal) Girths.push_back(std::hypot(Entry.Position.X, Entry.Position.Y));
    }
    float Girth = 0.05f * Size;
    if (!Girths.empty())
    {
        const std::size_t Rank = Girths.size() / 3u;
        std::nth_element(Girths.begin(), Girths.begin() + static_cast<std::ptrdiff_t>(Rank), Girths.end());
        Girth = Girths[Rank];
    }
    const float Collar = std::clamp(2.4f * Girth, 0.03f * Size, 0.40f * Size);
    const Axis3D CollarFocus { 0.0f, 0.0f, -0.18f * Collar };
    Vantage     Foot    { FeatureCategory::Collar, CollarFocus, { -0.45f, -0.88f, 0.10f }, Collar };
    float       Least   = 1.0e9f;
    for (const float Height : { 0.10f, -0.12f, -0.38f })
    {
        for (uint32_t Turn = 0u; Turn < 10u; ++Turn)
        {
            const float  θ       = -2.043f + 0.628318f * static_cast<float>(Turn);
            const Axis3D Outward = NormalizeAxis({ std::cos(θ), std::sin(θ), Height }, { 0.0f, -1.0f, 0.0f });
            const float  Penalty = EvaluateObstruction(Thinned, CollarFocus, Outward, Collar) + 60.0f * std::abs(Height - 0.10f) + 0.5f * static_cast<float>(Turn);
            if (Penalty < Least) { Least = Penalty; Foot.Outward = Outward; }
        }
    }
    Selected.push_back(Foot);

    for (const FeatureCategory Feature : { FeatureCategory::Junction, FeatureCategory::Leaf, FeatureCategory::Thorn, FeatureCategory::Flower, FeatureCategory::Fruit })
    {
        std::vector<Vantage> Candidates {};
        for (const Vantage& Entry : Skin.Vantages)
        {
            if (Entry.Feature == Feature && Entry.Extent > 1.0e-5f && Entry.Focus.Z > 0.0f) Candidates.push_back(Entry);
        }
        constexpr std::size_t Limit = 26u;
        if (Candidates.size() > Limit)
        {
            std::vector<Vantage> Fewer {};
            for (std::size_t Index = 0u; Index < Limit; ++Index) Fewer.push_back(Candidates[Index * Candidates.size() / Limit]);
            Candidates = std::move(Fewer);
        }
        if (Candidates.size() < 3u && Feature != FeatureCategory::Junction)
        {
            std::vector<std::size_t> TissueIndices {};
            for (std::size_t Index = 0u; Index < Skin.Vertices.size(); ++Index)
            {
                const SkinVertex& Entry = Skin.Vertices[Index];
                if (Entry.Position.Z > 0.02f * Upper.Z && ResolveFeature(Entry.Tissue) == Feature) TissueIndices.push_back(Index);
            }
            const std::size_t Count = std::min<std::size_t>(TissueIndices.size() > 60u ? 14u : 0u, TissueIndices.size());
            float             Extent = 0.0f;
            for (std::size_t Index = 0u; Index < Count; ++Index)
            {
                const SkinVertex& Entry = Skin.Vertices[TissueIndices[(2u * Index + 1u) * TissueIndices.size() / (2u * Count)]];
                if (Extent == 0.0f) Extent = std::clamp(1.35f * MeasureCluster(Skin, Feature, Entry.Position, Feature == FeatureCategory::Leaf ? 900u : 420u), 0.004f * Size, 0.16f * Size);
                Candidates.push_back({ Feature, Entry.Position, Entry.Normal, Extent });
            }
        }
        std::vector<RankedVantage> Ranked {};
        for (const Vantage& Entry : Candidates)
        {
            const Axis3D Planar  = NormalizeAxis({ Entry.Outward.X, Entry.Outward.Y, 0.0f }, { -0.45f, -0.88f, 0.0f });
            RankedVantage Best { Entry, 1.0e9f };
            for (const Axis3D& Turned : { NormalizeAxis(Entry.Outward, Planar), NormalizeAxis(Entry.Outward + Axis3D { 0.0f, 0.0f, 0.6f }, Planar), NormalizeAxis(RotateAround(Planar, SkywardAxis, 0.6f) + Axis3D { 0.0f, 0.0f, 0.25f }, Planar),
                                         NormalizeAxis(RotateAround(Planar, SkywardAxis, -0.6f) + Axis3D { 0.0f, 0.0f, 0.25f }, Planar), NormalizeAxis(Planar + Axis3D { 0.0f, 0.0f, 0.9f }, Planar) })
            {
                const float Eye     = Entry.Focus.Z + Turned.Z * 4.0f * Entry.Extent;
                const float Turn    = 1.0f - EvaluateDot(Turned, NormalizeAxis(Entry.Outward, Planar));
                const float Penalty = EvaluateObstruction(Thinned, Entry.Focus, Turned, Entry.Extent) + 14.0f * Turn + (Eye < 0.0f ? 4000.0f : 0.0f) + 40.0f * std::max(0.0f, Turned.Z - 0.85f);
                if (Penalty < Best.Penalty) { Best.Penalty = Penalty; Best.Place.Outward = Turned; }
            }
            Ranked.push_back(Best);
        }
        std::stable_sort(Ranked.begin(), Ranked.end(), [](const RankedVantage& First, const RankedVantage& Second) { return First.Penalty < Second.Penalty; });
        uint32_t Kept = 0u;
        for (const RankedVantage& Entry : Ranked)
        {
            bool Repeated = false;
            for (const Vantage& Earlier : Selected) Repeated = Repeated || (Earlier.Feature == Feature && EvaluateLength(Earlier.Focus - Entry.Place.Focus) < 0.8f * Entry.Place.Extent);
            if (Repeated) continue;
            Selected.push_back(Entry.Place);
            if (++Kept == 3u) break;
        }
    }

    const float Depth = std::max(-Lower.Z, 1.0e-3f);
    Selected.push_back({ FeatureCategory::Root, { 0.0f, 0.0f, -0.42f * Depth }, { -0.45f, -0.88f, 0.12f }, 0.68f * Depth + 0.6f * Girth });
    Skin.Vantages = std::move(Selected);
}

} // namespace Frontier::GeometrySpace::DrylandFlora
