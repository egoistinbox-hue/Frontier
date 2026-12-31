/*============================================================================================================================================
                                                           EAVESCONSTRUCTION.CPP
============================================================================================================================================*/
// 🧩 Bracket tiers, tile rolls laid along the slope, hip ridges, rafters and moulded stone courses

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/EavesConstruction.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr std::array<Axis3D, 3> WorldDirections { Axis3D { 1.0f, 0.0f, 0.0f }, Axis3D { 0.0f, 1.0f, 0.0f }, Axis3D { 0.0f, 0.0f, 1.0f } };

constexpr float BlockRise = 1.35f; // [-] - Bearing block height in timber grades
constexpr float ArmRise   = 1.50f; // [-] - Arm height in timber grades
constexpr float StepReach = 2.40f; // [-] - Outward step of each tier in timber grades

// Bearing block, 斗: sloped below, square above.
void AuthorBearingBlock(BuildingSurface& Surface, const PlaneSeat& Seat, float Breadth, float Height)
{
    const std::array<Axis3D, 2> Lower { Seat.Locate(0.0f, 0.0f), Seat.Locate(0.0f, Height * 0.46f) }, Upper { Seat.Locate(0.0f, Height * 0.44f), Seat.Locate(0.0f, Height) };
    SweepDirective Directive {};
    Directive.Upright     = Seat.Outward;
    Directive.FinishScale = 1.38f;
    AuthorSweep(Surface, Lower, FormulateRectangleSection(Breadth / 1.38f, Breadth / 1.38f, Breadth * 0.03f), Directive);
    Directive.FinishScale = 1.0f;
    AuthorSweep(Surface, Upper, FormulateRectangleSection(Breadth, Breadth, Breadth * 0.04f), Directive);
}

// Boat-shaped arm, 栱, centred on a seat and running along its Right direction.
void AuthorBracketArm(BuildingSurface& Surface, const PlaneSeat& Seat, float Before, float After, float Height, float Breadth)
{
    const std::array<Axis2D, 8> Lower { Axis2D { -Before, Height * 0.55f }, { -Before * 0.92f, Height * 0.26f }, { -Before * 0.78f, Height * 0.08f }, { -Before * 0.55f, 0.0f }, { After * 0.55f, 0.0f }, { After * 0.78f, Height * 0.08f }, { After * 0.92f, Height * 0.26f }, { After, Height * 0.55f } };
    std::array<Axis2D, 8> Upper {};
    for (size_t Index = 0u; Index < Lower.size(); ++Index) Upper[Index] = { Lower[Index].X, Height };
    AuthorSilhouette(Surface, Seat, Lower, Upper, Breadth);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                        BRACKETS
//------------------------------------------------------------------------------------------------------------------------

float MeasureBracketHeight(const BracketSpecification& Specification) noexcept
{
    return Specification.TimberGrade * (BlockRise * 1.25f + static_cast<float>(Specification.TierCount) * (ArmRise + BlockRise * 0.72f));
}

float MeasureBracketReach(const BracketSpecification& Specification) noexcept { return Specification.TimberGrade * StepReach * static_cast<float>(Specification.TierCount); }

void AdmitBracketCluster(JoineryBench& Bench, const PlaneSeat& Seat, const BracketSpecification& Specification)
{
    const float G = Specification.TimberGrade;
    // 📝 The seat turned a quarter, so an arm can run outward instead of along the wall
    const PlaneSeat Turned { Seat.Origin, Seat.Outward, Seat.Upright, -Seat.Right };
    const uint32_t  Component = Bench.Assembly.AdmitShaped("Bracket cluster", StockCategory::CarvedTimber, LoadDuty::Fitting, Seat.Directions(), Bench.Group, Bench.Timber, [&](BuildingSurface& Surface)
    {
        AuthorBearingBlock(Surface, Seat, G * 2.6f, G * BlockRise * 1.25f);
        float Height = G * BlockRise * 1.25f;
        for (uint32_t Tier = 0u; Tier < Specification.TierCount; ++Tier)
        {
            const float Out = G * StepReach * static_cast<float>(Tier + 1u), Top = Height + G * ArmRise;
            for (const float Lateral : { -Specification.LateralReach * 0.86f, 0.0f, Specification.LateralReach * 0.86f }) AuthorBearingBlock(Surface, Seat.Shift(Lateral * G, Top - G * 0.12f, Out - G * StepReach), G * 1.55f, G * BlockRise * 0.72f + G * 0.12f);
            AuthorBearingBlock(Surface, Seat.Shift(0.0f, Top - G * 0.12f, Out), G * 1.55f, G * BlockRise * 0.72f + G * 0.12f);
            Height = Top + G * BlockRise * 0.72f;
        }
    });
    Bench.Assembly.DecorateShaped(Component, Specification.ArmPigment, [&](BuildingSurface& Surface)
    {
        float Height = G * BlockRise * 1.25f;
        for (uint32_t Tier = 0u; Tier < Specification.TierCount; ++Tier)
        {
            const float Out = G * StepReach * static_cast<float>(Tier + 1u);
            AuthorBracketArm(Surface, Seat.Shift(0.0f, Height - G * 0.15f, Out - G * StepReach), G * Specification.LateralReach, G * Specification.LateralReach, G * (ArmRise + 0.15f), G);
            AuthorBracketArm(Surface, Turned.Shift(0.0f, Height - G * 0.15f), G * 1.6f, Out + G * 0.75f, G * (ArmRise + 0.10f), G);
            Height += G * (ArmRise + BlockRise * 0.72f);
        }
    });
}

void AdmitBracketRing(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Height, uint32_t IntermediateCount, const BracketSpecification& Specification)
{
    for (const uint32_t Corner : Plan.ListPostCorners()) AdmitBracketCluster(Bench, Plan.SeatCorner(Corner, Offset, Height), Specification);
    for (uint32_t Side = 0u; Side < Plan.CountCorners(); ++Side)
    {
        const PlaneSeat Seat    = Plan.SeatSide(Side, Offset, Height);
        const float     HalfRun = Plan.MeasureSide(Side, Offset) * 0.5f;
        for (uint32_t Step = 1u; Step <= IntermediateCount; ++Step) AdmitBracketCluster(Bench, Seat.Shift(Blend(-HalfRun, HalfRun, static_cast<float>(Step) / static_cast<float>(IntermediateCount + 1u)), 0.0f), Specification);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          EAVES
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Corner of the roof outline. The two end corners of a lean-to slide along the wall instead of growing into it.
[[nodiscard]] Axis2D LocateEavesCorner(const PlanFigure& Plan, const EavesSpecification& Specification, uint32_t Corner, float Offset) noexcept
{
    const uint32_t Count = Plan.CountCorners(), Index = Corner % Count, First = Specification.FirstSide % Count, Last = (Specification.FirstSide + Specification.SideCount) % Count;
    if (Specification.SideCount == 0u || Specification.SideCount >= Count || (Index != First && Index != Last)) return Plan.LocateCorner(Corner, Offset);
    const PlaneSeat Covered = Plan.SeatSide(Index == First ? Index : Index + Count - 1u, 0.0f, 0.0f), Closing = Plan.SeatSide(Index == First ? Index + Count - 1u : Index, 0.0f, 0.0f);
    const float     Slide   = Offset / std::max(0.2f, std::fabs(EvaluateDot(Closing.Right, Covered.Outward))) * (EvaluateDot(Closing.Right, Covered.Outward) < 0.0f ? -1.0f : 1.0f);
    const Axis2D    Seat    = Plan.LocateCorner(Index);
    return { Seat.X + Closing.Right.X * Slide, Seat.Y + Closing.Right.Y * Slide };
}

} // namespace

Axis3D EvaluateEaves(const PlanFigure& Plan, const EavesSpecification& Specification, uint32_t Side, float Lateral, float Descent) noexcept
{
    const float  Offset = Blend(Specification.CrownOffset, Specification.EavesOffset, Descent);
    const float  Corner = std::pow(std::fabs(Lateral), 2.6f) * Descent * Descent * Descent;
    const Axis2D Start  = LocateEavesCorner(Plan, Specification, Side, Offset), Finish = LocateEavesCorner(Plan, Specification, Side + 1u, Offset);
    const Axis2D Middle = Start * (0.5f - Lateral * 0.5f) + Finish * (0.5f + Lateral * 0.5f);
    const Axis2D Tip    = Lateral < 0.0f ? LocateEavesCorner(Plan, Specification, Side, Offset + 1.0f) - Start : LocateEavesCorner(Plan, Specification, Side + 1u, Offset + 1.0f) - Finish;
    const float  Reach  = Specification.CornerFlare * (Specification.EavesOffset - Specification.CrownOffset) * Corner; // 📝 Tips grow along the mitre
    const float  Rise   = 1.0f - Descent;
    const float  Height = Specification.EavesHeight + (Specification.CrownHeight - Specification.EavesHeight) * (Specification.Straightness * Rise + (1.0f - Specification.Straightness) * Rise * Rise);
    return { Middle.X + Tip.X * Reach, Middle.Y + Tip.Y * Reach, Height + Specification.CornerLift * Corner };
}

EavesOutline AdmitEaves(JoineryBench& Bench, const PlanFigure& Plan, const EavesSpecification& Specification)
{
    const uint32_t Corners   = Plan.CountCorners();
    const uint32_t Covered   = Specification.SideCount == 0u ? Corners : Specification.SideCount;
    const bool     LoopCondition = Covered == Corners;
    float          Longest   = 0.0f;
    for (uint32_t Side = 0u; Side < Covered; ++Side) Longest = std::max(Longest, Plan.MeasureSide(Specification.FirstSide + Side, Specification.EavesOffset));
    const float  Pitch = Longest / static_cast<float>(std::max(3u, Specification.TileCount));
    const float  Roll  = Pitch * 0.27f, Board = Specification.BoardThickness;
    EavesOutline Outline {};
    Outline.RollRadius = Roll;
    const auto Locate = [&](uint32_t Side, float Lateral, float Descent, float Lift)
    {
        Axis3D Point = EvaluateEaves(Plan, Specification, Side, Lateral, Descent);
        Point.Z     += Lift;
        return Point;
    };

    for (uint32_t Step = 0u; Step < Covered; ++Step)
    {
        const uint32_t  Side = (Specification.FirstSide + Step) % Corners;
        const PlaneSeat Seat = Plan.SeatSide(Side, 0.0f, 0.0f);
        const float     Run  = Plan.MeasureSide(Side, Specification.EavesOffset);

        // ① Boarding under the tiles
        const uint32_t Slope = Bench.Assembly.AdmitShaped("Roof slope", StockCategory::RoofTile, LoadDuty::Cladding, Seat.Directions(), Bench.Group, Specification.Tile, [&](BuildingSurface& Surface)
        {
            AuthorSheet(Surface, 26u, 16u, Run, Specification.EavesOffset - Specification.CrownOffset, Board, false, [&](float s, float t) { return Locate(Side, s * 2.0f - 1.0f, 1.0f - t, 0.0f); });
        });

        // ② Tile rolls, laid parallel down the slope and closed by round caps with drip tiles between them
        Bench.Assembly.DecorateShaped(Slope, Specification.Tile, [&](BuildingSurface& Surface)
        {
            const uint32_t Count = std::max(2u, static_cast<uint32_t>(std::lround(Run / Pitch)));
            for (uint32_t Tile = 0u; Tile < Count; ++Tile)
            {
                const float Position = -Run * 0.5f + Run * (static_cast<float>(Tile) + 0.5f) / static_cast<float>(Count);
                const auto  HalfRun  = [&](float Descent) { return Plan.MeasureSide(Side, Blend(Specification.CrownOffset, Specification.EavesOffset, Descent)) * 0.5f; };
                float       Start    = 0.0f;
                while (Start < 0.97f && HalfRun(Start) * 0.97f < std::fabs(Position)) Start += 0.02f;
                const uint32_t      Rows = std::max(4u, static_cast<uint32_t>((1.0f - Start) * 18.0f));
                std::vector<Axis3D> Path {};
                for (uint32_t Row = 0u; Row <= Rows; ++Row)
                {
                    const float Descent = Blend(Start, 1.0f, static_cast<float>(Row) / static_cast<float>(Rows));
                    Path.push_back(Locate(Side, std::clamp(Position / std::max(1.0e-5f, HalfRun(Descent)), -1.0f, 1.0f), Descent, Roll * 0.35f));
                }
                AuthorTube(Surface, Path, Roll, 7u);
                const Axis3D Nose = Path.back();
                const std::array<Axis2D, 6> Cap { Axis2D { Roll * 1.16f, -Roll * 0.55f }, { Roll * 1.16f, Roll * 0.16f }, { Roll * 0.86f, Roll * 0.24f }, { Roll * 0.78f, Roll * 0.10f }, { Roll * 0.40f, Roll * 0.12f }, { Roll * 0.30f, Roll * 0.26f } };
                AuthorTurning(Surface, Nose, Cap, { 14u, 0u, 0.0f }, Seat.Outward);
                if (Tile == 0u) continue;
                const Axis3D    Drip = Locate(Side, (Position - Run * 0.5f / static_cast<float>(Count)) / (Run * 0.5f), 1.0f, -Board * 0.5f);
                const PlaneSeat Hang { Drip + Seat.Outward * (Roll * 0.1f), Seat.Right, Seat.Upright, Seat.Outward };
                const float     A = Pitch * 0.27f;
                const std::array<Axis2D, 5> Lower { Axis2D { -A, -A * 0.35f }, { -A * 0.55f, -A * 0.78f }, { 0.0f, -A * 1.30f }, { A * 0.55f, -A * 0.78f }, { A, -A * 0.35f } }, Upper { Axis2D { -A, A * 0.5f }, { -A * 0.55f, A * 0.3f }, { 0.0f, A * 0.2f }, { A * 0.55f, A * 0.3f }, { A, A * 0.5f } };
                AuthorSilhouette(Surface, Hang, Lower, Upper, Roll * 0.26f);
            }
        });

        // ③ Rafters beneath the boarding
        if (Specification.RaftersEnabled)
        {
            const uint32_t Count = std::max(3u, static_cast<uint32_t>(std::lround(Run / Pitch * 1.4f)));
            Bench.Assembly.AdmitShaped("Rafters", StockCategory::CarvedTimber, LoadDuty::Fitting, Seat.Directions(), Bench.Group, Bench.Timber, [&](BuildingSurface& Surface)
            {
                for (uint32_t Rafter = 0u; Rafter < Count; ++Rafter)
                {
                    const float Lateral = (static_cast<float>(Rafter) + 0.5f) / static_cast<float>(Count) * 2.0f - 1.0f;
                    AuthorBar(Surface, Locate(Side, Lateral * 0.94f, 0.55f, -Board - Roll * 0.34f), Locate(Side, Lateral * 0.985f, 0.965f, -Board - Roll * 0.34f), Roll * 0.75f, Roll * 0.9f, { 0.0f, 0.0f, 1.0f });
                }
            });
        }
    }

    // ④ Hip ridges with a curled tip. A lean-to has one more hip than it has sides
    for (uint32_t Step = 0u; Step < (LoopCondition ? Covered : Covered + 1u); ++Step)
    {
        const bool     LastCondition = !LoopCondition && Step == Covered;
        const uint32_t Side    = (Specification.FirstSide + (LastCondition ? Step - 1u : Step)) % Corners;
        const float    Lateral = LastCondition ? 1.0f : -1.0f;
        std::vector<Axis3D> Path {};
        for (int Row = 0; Row <= 16; ++Row) Path.push_back(Locate(Side, Lateral, static_cast<float>(Row) / 16.0f, Roll * 0.8f));
        const Axis3D Tip     = Path.back();
        const Axis3D Outward = NormalizeAxis({ Tip.X - Path[14].X, Tip.Y - Path[14].Y, 0.0f }, { 1.0f, 0.0f, 0.0f });
        for (int Curl = 1; Curl <= 6; ++Curl)
        {
            const float θ = static_cast<float>(Curl) / 6.0f * 1.5f;
            Path.push_back(Tip + Outward * (std::sin(θ) * Roll * 1.6f) + Axis3D { 0.0f, 0.0f, (1.0f - std::cos(θ)) * Roll * 2.4f });
        }
        SweepDirective Directive {};
        Directive.FinishScale   = 0.5f;
        Directive.ScaleExponent = 5.0f;
        const uint32_t Hip = Bench.Assembly.AdmitShaped("Hip ridge", StockCategory::RoofTile, LoadDuty::Cladding, { Outward, EvaluateCross({ 0, 0, 1 }, Outward), Axis3D { 0, 0, 1 } }, Bench.Group, Specification.Ridge,
            [&](BuildingSurface& Surface) { AuthorSweep(Surface, Path, FormulateRectangleSection(Roll * 1.6f, Roll * 2.5f, Roll * 0.35f), Directive); });
        if (Specification.BeastsEnabled)
        {
            const Axis3D Perch = Locate(Side, Lateral, 0.74f, Roll * 1.7f);
            Bench.Assembly.DecorateShaped(Hip, Specification.Ridge, [&](BuildingSurface& Surface) { (void)AuthorSculpture(Surface, RetrieveDragonHead(), Perch, Tip - Path[11], { 0.0f, 0.0f, 1.0f }, Roll * 7.0f); });
        }
        Outline.CornerTips.push_back(Locate(Side, Lateral, 0.97f, -Board - Roll * 0.1f));
    }
    return Outline;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        PEDESTAL
//------------------------------------------------------------------------------------------------------------------------

float AdmitPedestal(JoineryBench& Bench, const PlanFigure& Plan, float Low, const PedestalSpecification& Specification)
{
    const float H = Specification.Height, W = Specification.WaistInset;
    const auto  Course = [&](const char* Label, std::vector<Axis2D> Profile)
    {
        for (Axis2D& Point : Profile) Point = { Point.X * W, Low + Point.Y * H };
        Bench.Assembly.AdmitShaped(Label, StockCategory::CarvedStone, LoadDuty::Masonry, WorldDirections, Bench.Group, Specification.Stone, [&](BuildingSurface& Surface) { AuthorCourse(Surface, Plan, Profile); });
    };
    Course("Plinth course", { { 0.55f, 0.0f }, { 0.55f, 0.13f }, { 0.48f, 0.15f }, { 0.10f, 0.15f }, { 0.10f, 0.20f }, { 0.0f, 0.23f } });
    Course("Falling lotus", { { -0.10f, 0.23f }, { -0.20f, 0.27f }, { -0.55f, 0.36f }, { -0.72f, 0.38f } });
    Course("Waist", { { -1.0f, 0.38f }, { -1.0f, 0.62f } });
    Course("Rising lotus", { { -0.72f, 0.62f }, { -0.55f, 0.64f }, { -0.20f, 0.73f }, { -0.10f, 0.77f } });
    Course("Cornice course", { { 0.0f, 0.77f }, { 0.12f, 0.80f }, { 0.12f, 0.86f }, { 0.28f, 0.88f }, { 0.28f, 0.97f }, { 0.20f, 1.0f } });
    if (Specification.PetalCount == 0u) return Low + H;
    for (const float Direction : { -1.0f, 1.0f })
    {
        // 📝 Petals follow the plan; their feet are let into the course behind
        const float Seat = Low + H * (Direction < 0.0f ? 0.375f : 0.625f);
        Bench.Assembly.AdmitShaped(Direction < 0.0f ? "Falling petals" : "Rising petals", StockCategory::CarvedStone, LoadDuty::Fitting, WorldDirections, Bench.Group, Specification.Stone,
            [&](BuildingSurface& Surface) { AuthorLotusCourse(Surface, Plan, Specification.PetalCount, -W * 0.72f, Seat, H * 0.128f, Direction, W * 0.66f, W * 0.27f); });
    }
    return Low + H;
}

} // namespace Frontier::GeometrySpace::EastAsian
