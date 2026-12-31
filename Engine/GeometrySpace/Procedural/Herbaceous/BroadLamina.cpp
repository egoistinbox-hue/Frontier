/*============================================================================================================================================
                                                              BROADLAMINA.CPP
============================================================================================================================================*/
// 🧩 Construction of vein-ruled blades: venation builders, strips between tears or sinuses, relief, patterns, rolled vernation and ribs

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/BroadLamina.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/SegmentSurface.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/SheathSurface.h"

#include <algorithm>
#include <cmath>

namespace Frontier::GeometrySpace::Herbaceous
{

using namespace Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

struct VeinRow
{
    float Station = 0.0f; // [-]   - Position between the vein stations
    float Phase   = 0.0f; // [0-1] - Position between two pleats; 0 and 1 lie on a vein
    float Local   = 0.0f; // [0-1] - Position across its strip
};

// 📝 One opening that separates two strips: a wind tear, a natural sinus, a window beside the midrib, or sinus and window together
struct BladeOpening
{
    float Start        = 2.0f; // [0-1] - Inner end along the vein; above 1 the strips stay joined
    float Width        = 0.0f; // [-]   - Greatest width in stations
    float WindowStart  = 2.0f; // [0-1] - Inner end of the window
    float WindowFinish = 2.0f; // [0-1] - Outer end of the window
    float WindowWidth  = 0.0f; // [-]   - Width in stations
    float RippleDepth  = 0.0f; // [-]   - Secondary lobes in stations
    float RipplePhase  = 0.0f; // [rad] - Position of the secondary lobes
    float RippleCount  = 0.0f; // [cnt] - Secondary lobes

    [[nodiscard]] float EvaluateWidth(float t) const noexcept
    {
        float Opening = 0.0f;
        if (t > Start)
        {
            const float w = (t - Start) / std::max(0.01f, 1.0f - Start);
            Opening = Width * (0.62f * std::sqrt(std::min(1.0f, w / 0.14f)) + 0.38f * w);
            Opening += RippleDepth * EvaluateRamp(0.12f, 0.45f, w) * (0.5f + 0.5f * std::cos(τ * RippleCount * w + RipplePhase));
        }
        if (t > WindowStart && t < WindowFinish)
        {
            const float Offset = (2.0f * t - WindowStart - WindowFinish) / (WindowFinish - WindowStart);
            Opening = std::max(Opening, WindowWidth * std::sqrt(std::max(0.0f, 1.0f - Offset * Offset)));
        }
        return Opening;
    }
};

struct BladeStrip
{
    std::vector<VeinRow> Rows      {};     // [-]   - From foot to tip
    BladeOpening         Proximal  {};     // [-]   - Opening toward the foot
    BladeOpening         Distal    {};     // [-]   - Opening toward the tip
    float                Hinge     = 2.0f; // [0-1] - Position along the vein from which the strip hangs on its own
    float                Droop     = 0.0f; // [rad] - Extra hang
    float                Slant     = 0.0f; // [-]   - Rotation about the vein
    float                Curl      = 0.0f; // [-]   - Rolled edges
};

[[nodiscard]] VeinStation EvaluateStation(const std::vector<VeinStation>& Venation, float Row) noexcept
{
    const std::size_t Last    = Venation.size() - 1u;
    const float       Bounded = std::clamp(Row, 0.0f, static_cast<float>(Last));
    const std::size_t Second  = std::min(static_cast<std::size_t>(Bounded), Last - 1u);
    const std::size_t First   = Second > 0u ? Second - 1u : 0u;
    const std::size_t Fourth  = std::min(Second + 2u, Last);
    const float       w       = Bounded - static_cast<float>(Second);
    const float       Square  = w * w;
    const float       Cube    = Square * w;
    const float       A       = -0.5f * w + Square - 0.5f * Cube;
    const float       B       = 1.0f - 2.5f * Square + 1.5f * Cube;
    const float       C       = 0.5f * w + 2.0f * Square - 1.5f * Cube;
    const float       D       = 0.5f * (Cube - Square);
    const auto        Weigh   = [&](float VeinStation::* Field) { return Venation[First].*Field * A + Venation[Second].*Field * B + Venation[Second + 1u].*Field * C + Venation[Fourth].*Field * D; };
    return { Weigh(&VeinStation::RibAlong), Weigh(&VeinStation::RibAcross), Weigh(&VeinStation::MarginAlong), Weigh(&VeinStation::MarginAcross) };
}

[[nodiscard]] float MeasureVein(const VeinStation& Station) noexcept
{
    return std::hypot(Station.MarginAlong - Station.RibAlong, Station.MarginAcross - Station.RibAcross);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                        VENATION
//------------------------------------------------------------------------------------------------------------------------

std::vector<VeinStation> FormulatePaddleVenation(const PaddleOutline& Outline)
{
    std::vector<VeinStation> Venation;
    Venation.reserve(Outline.StationCount + 1u);
    for (uint32_t StationIndex = 0u; StationIndex <= Outline.StationCount; ++StationIndex)
    {
        // 📝 Stations gather at both ends, where the outline turns fastest
        const float s      = static_cast<float>(StationIndex) / static_cast<float>(Outline.StationCount);
        const float x      = s - 0.075f * std::sin(τ * s);
        const float Reach  = EvaluateReach(x, Outline.FootWidth, Outline.WidestPosition, Outline.FootShape, Outline.TipShape, Outline.TipPoint);
        const float Behind = Outline.FootDrop * std::exp(-std::pow(x / 0.05f, 2.0f));
        Venation.push_back({ x, 0.0f, std::min(1.0f, x + Outline.Advance * (1.0f - x) * EvaluateRamp(0.0f, 0.10f, x)) - Behind, Outline.HalfWidth * Reach * EvaluateRamp(-0.02f, 0.012f, x) });
    }
    Venation.back() = { 1.0f, 0.0f, 1.0f, 0.0f };
    return Venation;
}

std::vector<VeinStation> FormulateArrowVenation(const ArrowOutline& Outline)
{
    // ① Rear lobe: inner edge, lobe tip and outer edge of the tissue around the rear rib
    const float Length    = Outline.LobeLength;
    const float Fusion    = Outline.Fusion;
    const float RibEnd    = -0.74f * Length;
    const float RibOffset = 0.86f * Outline.LobeAxis;
    const float Outer     = Outline.LobeAxis + Outline.LobeWidth;
    const float Broad     = Outline.HalfWidth;
    std::vector<VeinStation> Venation
    {
        { 0.0f, 0.0f, -Fusion, 0.0f },
        { 0.40f * RibEnd, 0.42f * RibOffset, -Fusion - 0.40f * (Length - Fusion), Outline.SinusWidth * 0.80f + 0.004f },
        { 0.82f * RibEnd, 0.84f * RibOffset, -Fusion - 0.86f * (Length - Fusion), Outline.SinusWidth + 0.24f * (Outline.LobeAxis - Outline.SinusWidth) },
        { RibEnd, RibOffset, -Length, Outline.LobeAxis },
        { 0.84f * RibEnd, 0.86f * RibOffset, -0.86f * Length, Outline.LobeAxis + 0.66f * Outline.LobeWidth },
        { 0.44f * RibEnd, 0.46f * RibOffset, -0.52f * Length, Blend(Outer, Broad, 0.35f) },
        { 0.10f * RibEnd, 0.10f * RibOffset, -0.16f * Length, Blend(Outer, Broad, 0.82f) },
    };

    // ② Front part: primary veins leave the midrib in pairs and run forward to the margin
    for (uint32_t VeinIndex = 0u; VeinIndex < Outline.VeinCount; ++VeinIndex)
    {
        const float s      = (static_cast<float>(VeinIndex) + 0.35f) / static_cast<float>(Outline.VeinCount);
        const float x      = 0.90f * std::pow(s, 1.05f);
        const float Margin = std::min(0.985f, x + Outline.Advance * (1.0f - 0.72f * x));
        const float Reach  = Margin < Outline.WidestPosition ? 1.0f : EvaluateReach(Margin, 1.0f, Outline.WidestPosition, 1.0f, Outline.TipShape, Outline.TipPoint);
        Venation.push_back({ x, 0.0f, Margin, Broad * Reach });
    }
    Venation.push_back({ 1.0f, 0.0f, 1.0f, 0.0f });
    return Venation;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      BROAD LAMINA
//------------------------------------------------------------------------------------------------------------------------

void BroadLamina::ConstructLamina(PlantSite& Site, const LaminaSite& Leaf, GrowthRandom Random) const
{
    const std::vector<VeinStation>& Venation = Profile.Venation;
    if (Venation.size() < 3u) return;

    const uint32_t FirstVertex = static_cast<uint32_t>(Site.Foliage.Vertices.size());
    const uint32_t FirstFace   = static_cast<uint32_t>(Site.Foliage.Faces.size());
    const uint32_t OrganIndex  = Site.RegisterOrgan(OrganCategory::Lamina, Leaf.ShootIndex);
    const uint32_t RibOrgan    = Site.RegisterOrgan(OrganCategory::Petiole, Leaf.ShootIndex);
    Site.Organs[OrganIndex].Underside      = Blend(Profile.Underside, Leaf.WitheredTint, Saturate(Leaf.Withering));
    Site.Organs[OrganIndex].UndersideShare = Profile.UndersideShare;

    // ① Posture. A leaf that is still rolled stands straight; a dead one hangs folded
    const float Length    = Profile.Length * Leaf.Scale * Random.NextBetween(0.95f, 1.05f);
    const float Wildness  = Site.Configuration.Variation;
    const float Openness  = Profile.VernationAge > 0.0f ? EvaluateRamp(0.10f * Profile.VernationAge, Profile.VernationAge, Leaf.Age) : 1.0f;
    const float Dead      = EvaluateRamp(0.80f, 1.10f, Leaf.Withering);
    const float Breadth   = Length * Leaf.Breadth * Site.Configuration.LeafWidth * Random.NextBetween(0.95f, 1.05f);
    AxisPosture Posture   {};
    Posture.Fall   = Random.SampleInterval(Profile.Fall) * Site.Configuration.Arch * RadiansPerDegree * Blend(0.12f, 1.0f, Openness);
    Posture.Onset  = Profile.FallOnset;
    Posture.Twist  = Random.SampleInterval(Profile.Twist) * Wildness * RadiansPerDegree * Openness;
    Posture.Sweep  = 0.07f * Random.NextSigned() * Wildness;
    Posture.Wander = 0.06f * Wildness;
    const AxisTrace Axis  = TraceAxis(Leaf.Basis, Length, Site.ResolveDivisions(Length, 10u, 72u, 7.0f), Posture, Random);
    const float     Fold  = Blend(Random.SampleInterval(Profile.Fold), -78.0f, Dead) * RadiansPerDegree;
    const float     Sag   = Random.SampleInterval(Profile.Sag) * Site.Configuration.Arch * RadiansPerDegree;
    const float     Wave  = Profile.Undulation * Blend(1.0f, 3.2f, Dead) * Random.NextBetween(0.7f, 1.3f);
    const float     Phase = τ * Random.NextUnit();
    const uint32_t  Seed  = Random.NextBits();
    const float     RibOpening = Profile.RibOpening * RadiansPerDegree;
    float           Widest     = 0.01f;
    float           LongestVein = 0.01f;
    float           Spacing    = 0.0f;
    for (std::size_t StationIndex = 0u; StationIndex + 1u < Venation.size(); ++StationIndex)
    {
        const VeinStation Near = EvaluateStation(Venation, static_cast<float>(StationIndex));
        const VeinStation Far  = EvaluateStation(Venation, static_cast<float>(StationIndex) + 1.0f);
        Widest      = std::max(Widest, Near.MarginAcross);
        LongestVein = std::max(LongestVein, MeasureVein(Near));
        Spacing    += 0.5f * std::hypot(Near.RibAlong + Near.MarginAlong - Far.RibAlong - Far.MarginAlong, Near.RibAcross + Near.MarginAcross - Far.RibAcross - Far.MarginAcross);
    }
    Widest      *= Breadth;
    LongestVein *= Length;
    const uint32_t PanelCount = static_cast<uint32_t>(Venation.size() - 1u);
    const float    Panel      = Spacing * Length / static_cast<float>(PanelCount);
    const float    Edge       = Site.EdgeTarget * Profile.Coarseness;

    const auto EvaluateRibRadius = [&](float x) { return Profile.RibRadius * Leaf.Scale * Blend(1.0f, Profile.RibTaper, std::pow(Saturate(x), 0.85f)) * (1.0f - EvaluateRamp(0.90f, 1.02f, x)); };
    const auto EvaluateOpenness  = [&](float x) { return Saturate(1.7f * Openness - 0.7f * (1.0f - Saturate(x))); };

    // Position of tissue Extent metres beside the midrib. Rolled leaves follow a spiral whose halves wind inside one another
    struct SectionPoint
    {
        float Lateral = 0.0f; // [m] - Beside the midrib
        float Height  = 0.0f; // [m] - Above the midrib
    };
    const auto EvaluateSection = [&](float Extent, float x, float Side)
    {
        const float  Open = EvaluateOpenness(x);
        SectionPoint Point {};
        if (Open < 0.985f)
        {
            const float Coil   = Profile.RollRadius * Leaf.Scale * (Side > 0.0f ? 1.18f : 1.0f) / std::max(0.02f, 1.0f - Open);
            const float Drift  = (Side > 0.0f ? 1.0f : -1.0f) * 0.00055f;
            const float Square = std::max(1.0e-8f, Coil * Coil + 2.0f * Drift * Extent);
            const float ψ      = (std::sqrt(Square) - Coil) / Drift;
            const float Reach  = Coil + Drift * ψ;
            Point = { Reach * std::sin(ψ), Coil - Reach * std::cos(ψ) };
            const float Tilt = Fold * Open;
            return SectionPoint { Point.Lateral * std::cos(Tilt) - Point.Height * std::sin(Tilt), Point.Lateral * std::sin(Tilt) + Point.Height * std::cos(Tilt) };
        }
        const float Curvature = Sag / Widest;
        if (std::abs(Curvature) < 1.0e-4f) return SectionPoint { Extent * std::cos(Fold), Extent * std::sin(Fold) };
        const float Turned = Fold + Curvature * Extent;
        return SectionPoint { (std::sin(Turned) - std::sin(Fold)) / Curvature, (std::cos(Fold) - std::cos(Turned)) / Curvature };
    };

    // Flat position of a point t along the vein at Row: midrib direction and distance beside it, both in metres.
    struct FlatPoint
    {
        float Along  = 0.0f; // [-] - Along the midrib relative to the length
        float Across = 0.0f; // [m] - Beside the midrib
    };
    const auto EvaluateFlat = [&](const VeinStation& Station, float t)
    {
        const float Reach   = MeasureVein(Station);
        const float Lean    = std::clamp(3.0f * Station.MarginAlong, -1.0f, 1.0f);
        const float Weight  = 2.0f * t * (1.0f - t);
        const float Forward = Blend(Station.RibAlong, Station.MarginAlong, t) - Weight * Profile.VeinBow * Reach * Lean;
        return FlatPoint { Forward, Blend(Station.RibAcross, Station.MarginAcross, t) * Breadth };
    };
    const auto EvaluatePosition = [&](FlatPoint Flat, SectionPoint Section, float Side, float Lift)
    {
        LeafBasis   Pose   = Axis.EvaluatePose(Flat.Along);
        const float Behind = std::min(0.0f, Flat.Along) * Length;
        const float Radius = EvaluateRibRadius(Flat.Along) * EvaluateRamp(-0.05f, 0.0f, Flat.Along);
        const float Seat   = EvaluateRibRadius(Flat.Along) * EvaluateRamp(-0.30f, 0.04f, Flat.Along); // 📝 Rear lobes leave the height of the midrib gradually
        const float Drop   = Profile.LobeFall * Behind * Behind / Length;
        return Pose.Origin + Pose.Heading * Behind + Pose.Sideways * (Side * (0.94f * Radius * std::sin(RibOpening) + Section.Lateral)) + Pose.Facing * (Seat * (1.0f - std::cos(RibOpening)) + Section.Height + Lift - Drop);
    };

    // ② Rows follow the veins. Pleats too fine for the active tier are merged instead of being sampled badly
    const float    Pleat         = Panel / static_cast<float>(std::max(1u, Profile.PleatCount));
    const float    Resolved      = Pleat / Edge;
    const uint32_t RowsPerPleat  = Resolved > 11.0f ? 10u : (Resolved > 5.5f ? 8u : (Resolved > 3.4f ? 6u : (Resolved > 1.5f ? 4u : 2u)));
    const uint32_t PleatCount    = Resolved > 0.8f ? std::max(1u, Profile.PleatCount) : std::max(1u, static_cast<uint32_t>(static_cast<float>(Profile.PleatCount) * Resolved / 0.8f + 0.5f));
    const uint32_t ColumnCount   = std::max(Openness < 0.98f ? 44u : 0u, Site.ResolveDivisions(LongestVein, 7u, 60u, Profile.Division.SplitDepth > 0.0f ? 2.4f * Profile.Coarseness : 4.6f * Profile.Coarseness));
    const auto     Gather        = [&](float s) { return s - Profile.PleatGathering / τ * std::sin(τ * s); };
    const bool     SplitCondition = Profile.Division.SplitDepth > 0.0f && Leaf.Scale > Profile.Division.JuvenileScale;

    const auto PartitionHalf = [&](GrowthRandom& Stream)
    {
        std::vector<BladeStrip> Strips;
        const DivisionProfile&  Division = Profile.Division;
        if (SplitCondition)
        {
            // Natural lobes: one strip around every primary vein, separated by openings halfway between the veins
            const float Maturity = Division.AdultScale > Division.JuvenileScale ? EvaluateRamp(Division.JuvenileScale, Division.AdultScale, Leaf.Scale) : 1.0f;
            std::vector<BladeOpening> Openings(PanelCount);
            for (uint32_t PanelIndex = 0u; PanelIndex < PanelCount; ++PanelIndex)
            {
                BladeOpening& Opening = Openings[PanelIndex];
                const bool    Outer   = PanelIndex < Division.IntactPanels || PanelIndex + 2u > PanelCount;
                const bool    Divided = !Outer && Stream.NextChance(0.15f + 0.95f * Maturity);
                const float   Depth   = Division.SplitDepth * (1.0f - 0.35f * EvaluateRamp(static_cast<float>(PanelCount) - 4.0f, static_cast<float>(PanelCount), static_cast<float>(PanelIndex))) + Division.SplitSpread * Stream.NextSigned();
                if (Divided)
                {
                    Opening.Start       = std::clamp(1.0f - Depth * Blend(0.45f, 1.0f, Maturity), 0.10f, 0.95f);
                    Opening.Width       = Division.SplitWidth * Stream.NextBetween(0.72f, 1.28f);
                    Opening.RippleDepth = Division.RippleDepth * Stream.NextBetween(0.7f, 1.3f);
                    Opening.RippleCount = Division.RippleCount * Stream.NextBetween(0.8f, 1.2f);
                    Opening.RipplePhase = τ * Stream.NextUnit();
                }
                if (!Outer && Stream.NextChance(Division.WindowShare * Maturity * Maturity))
                {
                    const float Extent = Stream.NextBetween(0.7f, 1.25f);
                    Opening.WindowStart  = Division.WindowStart * Stream.NextBetween(0.8f, 1.3f);
                    Opening.WindowFinish = std::min(Opening.WindowStart + (Division.WindowFinish - Division.WindowStart) * Extent, std::min(Opening.Start, 1.0f) - 0.07f);
                    Opening.WindowWidth  = Division.WindowWidth * Stream.NextBetween(0.75f, 1.2f);
                    if (Opening.WindowFinish < Opening.WindowStart + 0.04f) Opening.WindowStart = Opening.WindowFinish = 2.0f;
                }
            }
            const uint32_t RowsPerLobe = std::max(6u, 2u * Site.ResolveDivisions(0.5f * Panel, 3u, 14u, 1.5f * Profile.Coarseness));
            for (uint32_t LobeIndex = 0u; LobeIndex <= PanelCount; ++LobeIndex)
            {
                BladeStrip  Strip  {};
                const float Vein   = static_cast<float>(LobeIndex);
                const float Lower  = LobeIndex == 0u ? 0.0f : Vein - 0.5f;
                const float Upper  = LobeIndex == PanelCount ? Vein : Vein + 0.5f;
                for (uint32_t RowIndex = 0u; RowIndex <= RowsPerLobe; ++RowIndex)
                {
                    const float z       = 2.0f * static_cast<float>(RowIndex) / static_cast<float>(RowsPerLobe) - 1.0f;
                    const float Local   = 0.5f + 0.5f * (z < 0.0f ? -1.0f : 1.0f) * std::pow(std::abs(z), 1.35f);
                    const float Station = Blend(Lower, Upper, Local);
                    Strip.Rows.push_back({ Station, Station - std::floor(Station), Local });
                }
                if (LobeIndex > 0u) Strip.Proximal = Openings[LobeIndex - 1u];
                if (LobeIndex < PanelCount) Strip.Distal = Openings[LobeIndex];
                Strips.push_back(std::move(Strip));
            }
            return Strips;
        }

        // Entire blade, shredded by wind where the profile allows it. Tears start on a vein and may reach the midrib
        std::vector<VeinRow> Rows;
        Rows.reserve(static_cast<std::size_t>(PanelCount) * PleatCount * RowsPerPleat + 1u);
        for (uint32_t PanelIndex = 0u; PanelIndex < PanelCount; ++PanelIndex)
        {
            for (uint32_t PleatIndex = 0u; PleatIndex < PleatCount; ++PleatIndex)
            {
                for (uint32_t RowIndex = 0u; RowIndex < RowsPerPleat; ++RowIndex)
                {
                    const float Offset = Gather(static_cast<float>(RowIndex) / static_cast<float>(RowsPerPleat));
                    Rows.push_back({ static_cast<float>(PanelIndex) + (static_cast<float>(PleatIndex) + Offset) / static_cast<float>(PleatCount), Offset, 0.0f });
                }
            }
        }
        Rows.push_back({ static_cast<float>(PanelCount), 0.0f, 0.0f });

        const uint32_t VeinCount = PanelCount * PleatCount;
        const float    Expected  = Division.TearDensity * Length * Site.Configuration.WindDamage * (0.30f + 1.25f * Leaf.Age) * Stream.NextBetween(0.5f, 1.5f) * (Openness < 0.98f ? 0.0f : 1.0f);
        const uint32_t TearCount = std::min(static_cast<uint32_t>(Expected + 0.5f), VeinCount / 3u);
        std::vector<std::pair<std::size_t, BladeOpening>> Tears;
        for (uint32_t TearIndex = 0u; TearIndex < TearCount; ++TearIndex)
        {
            // 📝 Every tear receives its own share of the blade, so shreds differ in width without collapsing into threads
            const float       Share = 0.035f + 0.93f * (static_cast<float>(TearIndex) + Stream.NextBetween(0.08f, 0.92f)) / static_cast<float>(TearCount);
            const std::size_t Row   = static_cast<std::size_t>(Share * static_cast<float>(VeinCount)) * RowsPerPleat;
            if (Row == 0u || Row + 1u >= Rows.size() || (!Tears.empty() && Row <= Tears.back().first)) continue;
            BladeOpening Opening {};
            Opening.Start = std::clamp(1.0f - Stream.SampleInterval(Division.TearDepth), 0.025f, 0.94f);
            Opening.Width = 0.05f;
            Tears.push_back({ Row, Opening });
        }
        std::size_t  Cursor  = 0u;
        BladeOpening Pending {};
        for (std::size_t TearIndex = 0u; TearIndex <= Tears.size(); ++TearIndex)
        {
            const std::size_t Finish = TearIndex < Tears.size() ? Tears[TearIndex].first : Rows.size() - 1u;
            BladeStrip        Strip  {};
            Strip.Proximal = Pending;
            if (TearIndex < Tears.size()) Strip.Distal = Tears[TearIndex].second;
            Strip.Rows.assign(Rows.begin() + static_cast<std::ptrdiff_t>(Cursor), Rows.begin() + static_cast<std::ptrdiff_t>(Finish) + 1);
            const float Lower = Strip.Rows.front().Station;
            const float Upper = Strip.Rows.back().Station;
            for (VeinRow& Row : Strip.Rows) Row.Local = (Row.Station - Lower) / std::max(1.0e-4f, Upper - Lower);
            Strip.Hinge = std::max(Strip.Proximal.Start > 1.0f ? 0.0f : Strip.Proximal.Start, Strip.Distal.Start > 1.0f ? 0.0f : Strip.Distal.Start);
            if (Strip.Proximal.Start > 1.0f || Strip.Distal.Start > 1.0f) Strip.Hinge = std::max(Strip.Hinge, 0.45f);
            if (Tears.empty()) Strip.Hinge = 2.0f;
            Strip.Droop = std::max(0.0f, Stream.SampleInterval(Division.StripDroop)) * RadiansPerDegree;
            Strip.Slant = Division.StripTwist * Stream.NextSigned();
            Strip.Curl  = Division.StripTwist * Stream.NextBetween(0.0f, 1.1f);
            Strips.push_back(std::move(Strip));
            Cursor  = Finish;
            if (TearIndex < Tears.size()) Pending = Tears[TearIndex].second;
        }
        return Strips;
    };

    // ③ Tissue of both halves
    const DivisionProfile& Division = Profile.Division;
    const PatternProfile&  Pattern  = Profile.Pattern;
    std::vector<uint32_t>  Preceding(ColumnCount + 1u);
    std::vector<uint32_t>  Present(ColumnCount + 1u);
    std::vector<uint32_t>  Border(ColumnCount + 1u);
    for (const float Side : { -1.0f, 1.0f })
    {
        GrowthRandom                  Stream = Random.Derive(Side > 0.0f ? 11u : 12u);
        const float                   Share  = 1.0f + Side * Profile.Asymmetry * 0.5f;
        const std::vector<BladeStrip> Strips = PartitionHalf(Stream);
        for (std::size_t StripIndex = 0u; StripIndex < Strips.size(); ++StripIndex)
        {
            const BladeStrip& Strip   = Strips[StripIndex];
            const float       Lower   = Strip.Rows.front().Station;
            const float       Upper   = Strip.Rows.back().Station;
            const float       Extent  = (Upper - Lower) * Panel;
            for (std::size_t RowIndex = 0u; RowIndex < Strip.Rows.size(); ++RowIndex)
            {
                const VeinRow& Row = Strip.Rows[RowIndex];
                for (uint32_t ColumnIndex = 0u; ColumnIndex <= ColumnCount; ++ColumnIndex)
                {
                    const float c        = static_cast<float>(ColumnIndex) / static_cast<float>(ColumnCount);
                    const float Rounding = SplitCondition ? 1.0f - Division.LobeRounding * std::pow(std::abs(2.0f * Row.Local - 1.0f), 3.0f) : 1.0f;
                    const float t        = c * Rounding * (1.0f - Division.Scallop * std::pow(std::sin(π * Row.Phase), 2.0f));
                    const float Near     = Strip.Proximal.EvaluateWidth(c);
                    const float Far      = Strip.Distal.EvaluateWidth(c);

                    // 📝 Strips stay welded wherever no opening separates them
                    if (RowIndex == 0u && StripIndex > 0u && Near <= 0.0f)
                    {
                        Present[ColumnIndex] = Border[ColumnIndex];
                        continue;
                    }
                    const float        Station = Blend(Lower + 0.5f * Near, Upper - 0.5f * Far, Row.Local);
                    const VeinStation  Vein    = EvaluateStation(Venation, Station);
                    FlatPoint          Flat    = EvaluateFlat(Vein, t);
                    Flat.Across *= Share;
                    SectionPoint       Section = EvaluateSection(Flat.Across, Flat.Along, Side);

                    // Relief: grooves along the veins, swellings between them, fine cross veins, margin waves
                    const float Distance = 2.0f * std::min(Row.Phase, 1.0f - Row.Phase);
                    const float Groove   = Profile.PleatCount > 1u ? 0.5f + 0.5f * std::cos(π * Distance) : std::exp(-std::pow(Distance / 0.13f, 2.0f));
                    const float Bulge    = Profile.PleatCount > 1u ? 1.0f - Groove : std::sin(0.5f * π * Distance) * std::sin(0.5f * π * Distance);
                    const float Fade     = EvaluateRamp(0.0f, 0.10f, t) * (1.0f - 0.62f * t);
                    const float Cross    = Profile.CrossRelief > 0.0f ? std::sin(τ * Profile.CrossCount * MeasureVein(Vein) * Length / LongestVein * (t + 0.10f * Distance)) * Bulge : 0.0f;
                    const float Climb    = Station / static_cast<float>(PanelCount);
                    const float Ruffle   = Wave * Widest * std::pow(t, 2.3f) * std::sin(τ * Profile.WaveCount * Climb + Phase + 1.7f * Side) * EvaluateRamp(1.0f, 0.93f, Climb) * EvaluateOpenness(Flat.Along);
                    const float Lump     = 0.012f * Widest * EvaluateLatticeNoise({ 5.0f * Flat.Along, Side * 4.0f * Flat.Across / Widest, 0.5f }, Seed);
                    float       Lift     = Leaf.Scale * (Fade * (Profile.Quilting * Bulge - Profile.VeinRelief * Groove) + Profile.CrossRelief * Cross * Fade) + Ruffle + Lump * t;
                    if (Dead > 0.0f) Lift += Dead * Widest * t * (0.34f * EvaluateLatticeNoise({ 9.0f * Flat.Along, Side * 3.0f * t, 0.2f }, Seed + 3u) + 0.14f * EvaluateLatticeNoise({ 31.0f * Flat.Along, Side * 9.0f * t, 0.7f }, Seed + 6u));

                    // Strips between two tears bend at their own hinge
                    const float Freed = Strip.Hinge < 1.0f ? Saturate((c - Strip.Hinge) / (1.0f - Strip.Hinge)) : 0.0f;
                    if (Freed > 0.0f)
                    {
                        const SectionPoint Hinge = EvaluateSection(EvaluateFlat(Vein, Strip.Hinge).Across * Share, Flat.Along, Side);
                        const float        Turn  = -Strip.Droop * EvaluateRamp(0.0f, 0.75f, Freed);
                        const float        X     = Section.Lateral - Hinge.Lateral;
                        const float        Y     = Section.Height - Hinge.Height;
                        const float        Local = Row.Local - 0.5f;
                        Section.Lateral = Hinge.Lateral + X * std::cos(Turn) - Y * std::sin(Turn);
                        Section.Height  = Hinge.Height + X * std::sin(Turn) + Y * std::cos(Turn);
                        Lift           += Freed * std::min(Extent, 0.22f) * (Strip.Slant * Local + Strip.Curl * (Local * Local - 0.08f));
                        Flat.Along     -= Local * 0.10f * Freed * Extent / Length;
                    }
                    const Axis3D Position = EvaluatePosition(Flat, Section, Side, Lift);

                    // Pigment: tissue, veins, pattern, margin, withering, dry edges of tears
                    const float Beside = Distance * 0.5f * Pleat;
                    const float Remote = LongestVein * (1.0f - t);
                    Axis3D      Living = Leaf.Pigment * (Blend(1.05f, 0.97f, t) * (1.0f + 0.05f * EvaluateLatticeNoise({ 9.0f * Flat.Along, Side * 7.0f * t, 0.9f }, Seed + 1u)));
                    if (Pattern.CentreShare > 0.0f) Living = Blend(Living, Pattern.Pigment, EvaluateRamp(Pattern.CentreShare + 0.18f, Pattern.CentreShare - 0.18f, t + 0.10f * EvaluateLatticeNoise({ 6.0f * Flat.Along, 9.0f * t, Side }, Seed + 4u)));
                    if (Pattern.BlotchWidth > 0.0f)
                    {
                        const bool  Longer = (static_cast<uint32_t>(Station + 0.5f) & 1u) == (Side > 0.0f ? 1u : 0u);
                        const float Reach  = Pattern.BlotchReach * (Longer ? 1.0f : 0.62f);
                        const float Middle = 0.52f * Reach + 0.05f;
                        const float Oval   = std::hypot((t - Middle) / (0.52f * Reach), Distance / Pattern.BlotchWidth);
                        const float Rim    = EvaluateRamp(0.80f, 0.97f, t);
                        Living = Blend(Living, Pattern.Pigment, std::max(EvaluateRamp(1.10f, 0.92f, Oval), Rim));
                    }
                    Living = HadamardMultiply(Living, Blend(Axis3D { 1.0f, 1.0f, 1.0f }, Profile.VeinTint, Groove * (1.0f - 0.55f * t)));
                    if (Pattern.VeinBand > 0.0f) Living = Blend(Living, Pattern.Pigment, EvaluateRamp(1.25f, 0.45f, Beside / (Pattern.VeinBand * Leaf.Scale * (1.0f - 0.74f * t))) * EvaluateRamp(1.0f, 0.95f, t));
                    if (Pattern.RibBand > 0.0f) Living = Blend(Living, Pattern.Pigment, EvaluateRamp(1.25f, 0.55f, t * MeasureVein(Vein) * Length / (Pattern.RibBand * Leaf.Scale)));
                    if (Pattern.MarginBand > 0.0f) Living = Blend(Living, Pattern.Pigment, EvaluateRamp(1.2f, 0.5f, Remote / (Pattern.MarginBand * Leaf.Scale)));
                    if (Pattern.SpeckleShare > 0.0f)
                    {
                        const float Spot = EvaluateFractalNoise({ Flat.Along * Length / Pattern.SpeckleExtent, Side * Flat.Across / Pattern.SpeckleExtent, 0.3f }, 2u, Seed + 5u);
                        Living = Blend(Living, Pattern.Pigment, EvaluateRamp(0.0f, 0.06f, Spot - Blend(0.52f, -0.10f, Pattern.SpeckleShare)));
                    }
                    if (Pattern.JunctionSpot > 0.0f) Living = Blend(Living, Pattern.Pigment, 0.8f * EvaluateRamp(1.3f, 0.5f, std::hypot(Flat.Along * Length, Flat.Across) / (Pattern.JunctionSpot * Leaf.Scale)));
                    if (c > 0.985f) Living = HadamardMultiply(Living, Profile.MarginTint);
                    Axis3D Tissue = WitherToward(Leaf, Living, 0.92f * Saturate(Flat.Along) + 0.08f * t * t);
                    if (Freed > 0.0f || (c > Strip.Proximal.Start && Strip.Proximal.Start < 1.0f && !SplitCondition))
                    {
                        const float Dry = Extent * std::min(c > Strip.Proximal.Start ? Row.Local : 1.0f, c > Strip.Distal.Start ? 1.0f - Row.Local : 1.0f);
                        Tissue = Blend(Tissue, Leaf.WitheredTint, 0.75f * std::exp(-std::pow(Dry / 0.0045f, 2.0f)));
                    }
                    Present[ColumnIndex] = Site.AppendSheetVertex(Position, Tissue, { 0.5f + 0.5f * Side * t, Saturate(Climb) }, OrganIndex);
                }
                for (uint32_t ColumnIndex = 0u; ColumnIndex < ColumnCount && RowIndex > 0u; ++ColumnIndex)
                {
                    if (Side > 0.0f) Site.Foliage.AppendQuad(Preceding[ColumnIndex], Preceding[ColumnIndex + 1u], Present[ColumnIndex + 1u], Present[ColumnIndex]);
                    else             Site.Foliage.AppendQuad(Preceding[ColumnIndex + 1u], Preceding[ColumnIndex], Present[ColumnIndex], Present[ColumnIndex + 1u]);
                }
                std::swap(Preceding, Present);
            }
            Border = Preceding;
        }
    }

    // ④ Midrib: the gutter of the petiole runs on to the tip and carries both halves on its margins
    const Axis3D               LowerRib = Blend(Profile.RibPigment, Leaf.WitheredTint, Saturate(Leaf.Withering));
    const Axis3D               UpperRib = Blend(Profile.GroovePigment, Leaf.WitheredTint, Saturate(Leaf.Withering));
    std::vector<SheathStation> Ribs;
    for (uint32_t PoseIndex = 0u; PoseIndex < Axis.PoseCount; ++PoseIndex)
    {
        const float   x       = static_cast<float>(PoseIndex) / static_cast<float>(Axis.PoseCount - 1u);
        const float   Radius  = std::max(0.0002f, EvaluateRibRadius(x));
        SheathStation Station {};
        Station.Pose            = Axis.Poses[PoseIndex];
        Station.Radius          = Radius;
        Station.HalfOpening     = RibOpening;
        Station.Thickness       = Profile.RibWall * Radius;
        Station.MarginThickness = 0.16f * Radius;
        Station.OuterPigment    = Blend(LowerRib, WitherToward(Leaf, LowerRib, x), 0.8f);
        Station.InnerPigment    = Blend(UpperRib, WitherToward(Leaf, UpperRib, x), 0.8f);
        Ribs.push_back(Station);
    }
    ConstructSheath(Site, Ribs, Site.ResolveSegments(Profile.RibRadius * Leaf.Scale > 0.006f ? 9u : 6u, 3u), RibOrgan);

    // ⑤ Rear ribs and primary veins stand out as cords on the lower side
    if (Profile.CordRadius > 0.0f && Openness > 0.9f)
    {
        const auto TraceCord = [&](float Side, const auto& Resolve, uint32_t StepCount, float FootRadius, float TipRadius)
        {
            AxisTrace Cord {};
            Cord.PoseCount = StepCount + 1u;
            for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
            {
                const float     s    = static_cast<float>(StepIndex) / static_cast<float>(StepCount);
                const FlatPoint Flat = Resolve(s);
                const LeafBasis Pose = Axis.EvaluatePose(Flat.Along);
                LeafBasis&      Step = Cord.Poses[StepIndex];
                Step.Origin = EvaluatePosition(Flat, EvaluateSection(Flat.Across, Flat.Along, Side), Side, -Leaf.Scale * Profile.VeinRelief - 0.35f * Blend(FootRadius, TipRadius, s));
                Step.Facing = Pose.Facing;
            }
            for (uint32_t StepIndex = 0u; StepIndex <= StepCount; ++StepIndex)
            {
                LeafBasis& Step = Cord.Poses[StepIndex];
                Step.Heading  = NormalizeAxis(Cord.Poses[std::min(StepIndex + 1u, StepCount)].Origin - Cord.Poses[StepIndex > 0u ? StepIndex - 1u : 0u].Origin, Leaf.Basis.Heading);
                Step.Facing   = NormalizeAxis(RejectFrom(Step.Facing, Step.Heading), SelectPerpendicular(Step.Heading));
                Step.Sideways = EvaluateCross(Step.Heading, Step.Facing);
            }
            AppendCosta(Site, Cord, FootRadius, TipRadius, Blend(LowerRib, Leaf.Pigment, 0.25f), Blend(LowerRib, Leaf.Pigment, 0.65f), 5u, RibOrgan);
        };
        const uint32_t StepCount = Site.ResolveSegments(12u, 5u);
        const float    Girth     = Profile.CordRadius * Leaf.Scale;
        for (const float Side : { -1.0f, 1.0f })
        {
            const float Share = 1.0f + Side * Profile.Asymmetry * 0.5f;
            std::size_t RearEnd = 0u;
            for (std::size_t StationIndex = 1u; StationIndex + 1u < Venation.size(); ++StationIndex)
            {
                const VeinStation Vein = Venation[StationIndex];
                if (Vein.RibAcross > Venation[RearEnd].RibAcross) RearEnd = StationIndex;
                TraceCord(Side, [&](float s) { FlatPoint Flat = EvaluateFlat(Vein, 0.01f + 0.93f * s); Flat.Across *= Share; return Flat; }, StepCount, Girth, 0.18f * Girth);
            }
            if (RearEnd == 0u) continue;
            const VeinStation End = Venation[RearEnd];
            TraceCord(Side, [&](float s) { return FlatPoint { End.RibAlong * s, End.RibAcross * s * Breadth * Share }; }, StepCount, 1.7f * Girth, 0.7f * Girth);
        }
    }
    Site.Foliage.EvaluateNormals(FirstVertex, FirstFace);
    ++Site.Statistics.LaminaCount;
}

} // namespace Frontier::GeometrySpace::Herbaceous
