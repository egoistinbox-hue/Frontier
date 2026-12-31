/*============================================================================================================================================
                                                            SHANTYGENERATOR.CPP
============================================================================================================================================*/
// 🧩 Seven structural programmes, seeded plan and stock choices, plastic covers, roof ballast, signs and household fittings

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Shanty/ShantyGenerator.h"
#include "Engine/GeometrySpace/Procedural/Structural/EnclosureConstruction.h"

namespace Frontier::GeometrySpace::Shanty
{

using namespace Structural;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STOCK CHOICES
//------------------------------------------------------------------------------------------------------------------------

constexpr Axis3D Turquoise { 0.03f, 0.33f, 0.36f };
constexpr Axis3D Cobalt    { 0.02f, 0.09f, 0.42f };
constexpr Axis3D SkyBlue   { 0.10f, 0.33f, 0.58f };
constexpr Axis3D Vermilion { 0.50f, 0.045f, 0.025f };
constexpr Axis3D Ochre     { 0.62f, 0.33f, 0.03f };
constexpr Axis3D Leaf      { 0.05f, 0.27f, 0.09f };
constexpr Axis3D Mint      { 0.24f, 0.50f, 0.33f };
constexpr Axis3D Rose      { 0.60f, 0.13f, 0.22f };
constexpr Axis3D Lilac     { 0.28f, 0.17f, 0.44f };
constexpr Axis3D Cream     { 0.64f, 0.54f, 0.34f };
constexpr Axis3D Tangerine { 0.66f, 0.18f, 0.02f };
constexpr Axis3D Maroon    { 0.22f, 0.03f, 0.03f };

[[nodiscard]] MaterialPalette DrawPalette(ConstructionRandom& Random)
{
    static const std::array<std::vector<Axis3D>, 9> Coats {{
        { Turquoise, Vermilion, Cream }, { Cobalt, Ochre, SkyBlue }, { Leaf, Mint, Vermilion }, { Rose, Turquoise, Cream }, { SkyBlue, Maroon, Ochre },
        { Lilac, Ochre, Mint }, { Tangerine, Cobalt, Cream }, { Vermilion, SkyBlue, Leaf }, { Ochre, Rose, Turquoise }
    }};
    const std::array<Axis3D, 4> Timbers { Axis3D{ 0.30f, 0.20f, 0.11f }, Axis3D{ 0.33f, 0.28f, 0.22f }, Axis3D{ 0.24f, 0.14f, 0.07f }, Axis3D{ 0.40f, 0.26f, 0.13f } };
    const std::array<Axis3D, 3> Bricks  { Axis3D{ 0.36f, 0.11f, 0.055f }, Axis3D{ 0.42f, 0.19f, 0.09f }, Axis3D{ 0.27f, 0.09f, 0.06f } };
    MaterialPalette Palette {};
    Palette.PaintPigments = Coats[Random.NextBits() % 9u];
    Palette.TimberPigment = Timbers[Random.NextBits() % 4u];
    Palette.BrickPigment  = Bricks[Random.NextBits() % 3u];
    Palette.PaintChance   = Random.NextBetween(0.28f, 0.68f);
    Palette.Weathering    = Random.NextBetween(0.32f, 0.72f);
    return Palette;
}

[[nodiscard]] CladdingCategory DrawCladding(ConstructionRandom& Random)
{
    const float Pick = Random.NextUnit();
    if (Pick < 0.24f) return CladdingCategory::CorrugatedTiers;
    if (Pick < 0.44f) return CladdingCategory::MixedPatchwork;
    if (Pick < 0.54f) return CladdingCategory::BoxRibTall;
    if (Pick < 0.68f) return CladdingCategory::HorizontalPlanks;
    if (Pick < 0.79f) return CladdingCategory::VerticalBoards;
    if (Pick < 0.87f) return CladdingCategory::PlywoodPanels;
    if (Pick < 0.94f) return CladdingCategory::PalletSlats;
    return CladdingCategory::PlasticMembrane;
}

[[nodiscard]] const char* DescribeCladding(CladdingCategory Category) noexcept
{
    static constexpr const char* Names[] { "tiered corrugated", "tall box-rib sheet", "horizontal planks", "vertical boards", "plywood panels", "pallet slats", "stretched plastic", "mixed patchwork", "open" };
    return Names[static_cast<size_t>(Category)];
}

[[nodiscard]] OpeningCategory DrawDoor(ConstructionRandom& Random)
{
    const float Pick = Random.NextUnit();
    return Pick < 0.30f ? OpeningCategory::PlasticCurtain : (Pick < 0.55f ? OpeningCategory::PanelDoor : (Pick < 0.80f ? OpeningCategory::PlankDoor : OpeningCategory::MetalDoor));
}

[[nodiscard]] OpeningCategory DrawWindow(ConstructionRandom& Random)
{
    const float Pick = Random.NextUnit();
    return Pick < 0.42f ? OpeningCategory::GlazedWindow : (Pick < 0.75f ? OpeningCategory::PlasticWindow : OpeningCategory::BarredVoid);
}

struct SheetStock
{
    SheetCategory Category = SheetCategory::WovenTarpaulin;
    Axis3D        Pigment  {};
};

[[nodiscard]] SheetStock DrawSheetStock(ConstructionRandom& Random)
{
    static const std::array<SheetStock, 9> Choices {{
        { SheetCategory::WovenTarpaulin, { 0.015f, 0.13f, 0.52f } }, { SheetCategory::WovenTarpaulin, { 0.02f, 0.16f, 0.50f } }, { SheetCategory::WovenTarpaulin, { 0.025f, 0.22f, 0.11f } },
        { SheetCategory::WovenTarpaulin, { 0.62f, 0.15f, 0.02f } }, { SheetCategory::WovenTarpaulin, { 0.50f, 0.53f, 0.56f } }, { SheetCategory::BlackPolythene, { 0.018f, 0.018f, 0.02f } },
        { SheetCategory::ClearPolythene, { 0.60f, 0.66f, 0.66f } }, { SheetCategory::PrintedVinyl, { 0.58f, 0.40f, 0.05f } }, { SheetCategory::WovenSack, { 0.58f, 0.55f, 0.47f } }
    }};
    return Choices[Random.NextBits() % Choices.size()];
}

[[nodiscard]] PitchField FormPitch(const EnclosureSpecification& Enclosure, float Slope, bool RidgeCondition) noexcept
{
    PitchField Pitch {};
    Pitch.Slope          = Slope;
    Pitch.PivotY         = Enclosure.Depth * 0.5f;
    Pitch.RampLow        = Enclosure.PlateHeight - 0.92f;
    Pitch.RampHigh       = Enclosure.PlateHeight - 0.075f;
    Pitch.RunLimit       = Enclosure.Depth * 0.5f + 0.55f;
    Pitch.RidgeCondition = RidgeCondition;
    return Pitch;
}

// Draw wall coverings: one dominant material, one second material, and sometimes a wall that was rebuilt later.
void DrawWalls(ConstructionRandom& Random, EnclosureSpecification& Enclosure, std::vector<std::string>& Traits)
{
    const CladdingCategory Dominant = DrawCladding(Random);
    const CladdingCategory Second   = DrawCladding(Random);
    for (uint32_t Index = 0u; Index < 4u; ++Index)
    {
        Enclosure.Walls[Index].Cladding   = Random.NextChance(0.6f) ? Dominant : Second;
        Enclosure.Walls[Index].PatchCount = Random.NextBits() % 3u;
    }
    if (Enclosure.Walls[0].Cladding == CladdingCategory::PlasticMembrane) Enclosure.Walls[0].Cladding = CladdingCategory::MixedPatchwork;
    Traits.push_back(std::string("Walls: ") + DescribeCladding(Enclosure.Walls[0].Cladding) + (Enclosure.Walls[1].Cladding != Enclosure.Walls[0].Cladding ? std::string(" and ") + DescribeCladding(Enclosure.Walls[1].Cladding) : std::string()));
}

// Place a door and any windows that fit on the front, then windows on the sides.
void DrawOpenings(ConstructionRandom& Random, EnclosureSpecification& Enclosure, bool DoorLeft, float Bottom)
{
    const float S     = Enclosure.PostBreadth + 0.06f;
    const float Head  = std::min(1.86f, Enclosure.PlateHeight - 0.40f);
    const float Door  = Random.NextBetween(0.70f, 0.84f);
    const float DoorU = DoorLeft ? S + 0.12f + Random.NextUnit() * 0.12f : Enclosure.Width - S - Door - 0.12f - Random.NextUnit() * 0.12f;
    Enclosure.Walls[0].Openings.push_back({ DrawDoor(Random), DoorU, Door, 0.0f, Head });
    const float FreeLow  = DoorLeft ? DoorU + Door + 0.22f : S + 0.1f;
    const float FreeHigh = DoorLeft ? Enclosure.Width - S - 0.1f : DoorU - 0.22f;
    if (FreeHigh - FreeLow > 0.75f)
    {
        const float Run = std::min(FreeHigh - FreeLow, Random.NextBetween(0.62f, 0.98f));
        Enclosure.Walls[0].Openings.push_back({ DrawWindow(Random), Blend(FreeLow, FreeHigh - Run, Random.NextUnit()), Run, std::max(Bottom + 0.1f, 0.92f), std::min(Head, 1.62f) });
    }
    for (const uint32_t Side : { 1u, 3u })
    {
        if (!Random.NextChance(0.6f)) continue;
        const float Run = Random.NextBetween(0.5f, 0.8f);
        Enclosure.Walls[Side].Openings.push_back({ DrawWindow(Random), Random.NextBetween(0.5f, Enclosure.Depth - Run - 0.5f), Run, std::max(Bottom + 0.1f, 1.0f), 1.58f });
    }
}

[[nodiscard]] int32_t FindNearestComponent(const BuildingAssembly& Assembly, Axis3D Local)
{
    OrientedBlock Probe {};
    Probe.Centre     = Assembly.ActiveVolume().Placement.SeatPoint(Local);
    Probe.Half       = { 0.01f, 0.01f, 0.01f };
    int32_t Nearest  = -1;
    float   Shortest = 1.0e9f;
    for (size_t Index = 0u; Index < Assembly.Components.size(); ++Index)
    {
        if (Assembly.Components[Index].Duty == LoadDuty::Sheet) continue;
        const float Gap = EvaluateSeparation(Probe, Assembly.Components[Index].Envelope);
        if (Gap < Shortest) { Shortest = Gap; Nearest = static_cast<int32_t>(Index); }
    }
    return Nearest;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  ROOF PLASTIC AND BALLAST
//------------------------------------------------------------------------------------------------------------------------

struct BallastPlacement
{
    int32_t Component = -1;
    float   X = 0.0f, Y = 0.0f;
};

[[nodiscard]] std::vector<BallastPlacement> PlaceBallast(BuildingAssembly& Assembly, const RoofOutcome& Roof, const MaterialPalette& Palette, uint32_t Wanted, bool TyreOnly, std::string& Summary)
{
    ConstructionRandom&           Random = Assembly.Random;
    std::vector<BallastPlacement> Placed {};
    const float                   Dominant = Random.NextUnit();
    std::array<uint32_t, 4>       Tally {};
    for (uint32_t Attempt = 0u; Attempt < Wanted * 5u && Placed.size() < Wanted; ++Attempt)
    {
        // Weights gather near the eaves and corners, where wind lifts a sheet first
        const bool  EdgeX = Random.NextChance(0.55f);
        const float s     = EdgeX ? (Random.NextChance(0.5f) ? Random.NextBetween(0.10f, 0.2f) : Random.NextBetween(0.8f, 0.90f)) : Random.NextBetween(0.15f, 0.85f);
        const float t     = EdgeX ? Random.NextBetween(0.12f, 0.88f) : (Random.NextChance(0.6f) ? Random.NextBetween(0.10f, 0.2f) : Random.NextBetween(0.78f, 0.9f));
        const float X     = Blend(Roof.LowX, Roof.HighX, s);
        const float Y     = Blend(Roof.LowY, Roof.HighY, t);
        const float Pick  = TyreOnly ? 0.0f : (Random.NextChance(0.55f) ? Dominant : Random.NextUnit());
        const float Turn  = Random.NextUnit() * π;
        StockCategory   Category = StockCategory::Tyre;
        OrientedBlock   Block    {};
        StockAppearance Coat     { { 0.022f, 0.021f, 0.020f }, FinishCategory::Rubber, 0.5f };
        const char*     Label    = "Roof tyre";
        uint32_t        Bin      = 0u;
        if (Pick < 0.42f)
        {
            const float R = Random.NextBetween(0.285f, 0.325f);
            Block.Half    = { R, R, Random.NextBetween(0.085f, 0.105f) };
        }
        else if (Pick < 0.62f)
        {
            Category = StockCategory::Brick; Label = "Roof brick"; Bin = 1u;
            Block.Half = { 0.111f, 0.053f, 0.0365f };
            Coat = Palette.DrawBrick(Random);
        }
        else if (Pick < 0.80f)
        {
            Category = StockCategory::ConcreteBlock; Label = "Roof block"; Bin = 2u;
            Block.Half = { 0.195f, 0.095f, 0.095f };
            Coat = { { 0.35f, 0.34f, 0.31f }, FinishCategory::Concrete, 0.6f };
        }
        else
        {
            Category = StockCategory::Stone; Label = "Roof stone"; Bin = 3u;
            Block.Half = { Random.NextBetween(0.11f, 0.17f), Random.NextBetween(0.09f, 0.13f), Random.NextBetween(0.06f, 0.09f) };
            Coat = { { 0.30f, 0.25f, 0.20f }, FinishCategory::Stone, 0.5f };
        }
        Block.Centre = { X, Y, 0.0f };
        SkewWithinPlane(Block, Turn);
        const float Reach = Block.ReachAlong({ 0, 1, 0 });
        if (Roof.RidgeCondition && std::fabs(Y - Roof.RidgeY) < Reach + 0.03f) continue;
        if (Y - Reach < Roof.LowY + 0.05f || Y + Reach > Roof.HighY - 0.05f || X - Block.ReachAlong({ 1, 0, 0 }) < Roof.LowX + 0.03f || X + Block.ReachAlong({ 1, 0, 0 }) > Roof.HighX - 0.03f) continue;
        if (!Assembly.RestUpon(Block, { Roof.Group }, PlasticThickness)) continue;
        OrientedBlock Clearance = Block;
        Clearance.Half[0] += 0.015f;
        Clearance.Half[1] += 0.015f;
        if (Block.Centre.Z - Block.Half[2] > Roof.Top + PlasticThickness + 0.004f || Assembly.ObstructedCondition(Clearance, 0.001f)) continue;
        const uint32_t Index = Assembly.Admit(Label, Category, LoadDuty::Ballast, Block, Roof.Group, Coat);
        Placed.push_back({ static_cast<int32_t>(Index), X, Y });
        ++Tally[Bin];
    }
    const std::array<const char*, 4> Names { "tyres", "bricks", "blocks", "stones" };
    for (uint32_t Bin = 0u; Bin < 4u; ++Bin)
    {
        if (Tally[Bin] > 0u) Summary += (Summary.empty() ? "" : ", ") + std::to_string(Tally[Bin]) + " " + Names[Bin];
    }
    return Placed;
}

// Cover a roof with one or two overlapping sheets, clamp them with battens, weigh them down, and tie the loose corners.
void DressRoof(BuildingAssembly& Assembly, const EnclosureSpecification& Enclosure, const RoofOutcome& Roof, const MaterialPalette& Palette, uint32_t SheetCount, bool PoleCondition, float CellSize)
{
    ConstructionRandom& Random = Assembly.Random;
    struct Cover { float X0 = 0, X1 = 0, Y0 = 0, Y1 = 0; LooseSheetEntry Sheet {}; };
    std::vector<Cover> Covers {};
    const float        Split = Random.NextBetween(0.4f, 0.6f);
    for (uint32_t Index = 0u; Index < SheetCount; ++Index)
    {
        Cover Entry {};
        const auto Hang = [&]() { return Random.NextBetween(0.14f, 0.42f); };
        Entry.X0 = Roof.LowX - Hang() * 0.8f;
        Entry.X1 = Roof.HighX + Hang() * 0.8f;
        Entry.Y0 = Roof.LowY - Hang();
        Entry.Y1 = Roof.HighY + Hang() * 0.7f;
        if (SheetCount > 1u)
        {
            // Two pieces found separately: the second laps 30–50 cm over the first
            const float Seam = Blend(Roof.LowX, Roof.HighX, Split);
            if (Index == 0u) Entry.X1 = Seam + 0.22f;
            else             Entry.X0 = Seam - 0.22f;
        }
        else if (!PoleCondition && Random.NextChance(0.5f))
        {
            // One sheet over the leaking part only
            if (Random.NextChance(0.5f)) Entry.X0 = Blend(Roof.LowX, Roof.HighX, Random.NextBetween(0.18f, 0.4f));
            else                         Entry.X1 = Blend(Roof.LowX, Roof.HighX, Random.NextBetween(0.6f, 0.82f));
        }
        const SheetStock Stock = DrawSheetStock(Random);
        Entry.Sheet.Category   = Stock.Category;
        Entry.Sheet.Pigment    = Stock.Pigment * Random.NextBetween(0.8f, 1.2f);
        Entry.Sheet.Duty       = SheetDuty::RoofCover;
        Entry.Sheet.Layer      = Index;
        Entry.Sheet.Slack      = PoleCondition ? Random.NextBetween(0.03f, 0.05f) : Random.NextBetween(0.022f, 0.045f);
        Entry.Sheet.CellSize   = CellSize;
        Entry.Sheet.Weathering = Random.NextBetween(0.25f, 0.8f);
        const uint32_t Rips    = Random.NextBits() % 3u;
        for (uint32_t Rip = 0u; Rip < Rips; ++Rip)
        {
            const bool Hole = Random.NextChance(0.45f);
            Entry.Sheet.Tears.push_back({ Random.NextChance(0.4f) ? (Random.NextChance(0.5f) ? 0.0f : 1.0f) : Random.NextBetween(0.15f, 0.85f), Random.NextBetween(0.08f, 0.9f), Hole ? Random.NextUnit() * π : (Random.NextChance(0.5f) ? 0.0f : 1.57f),
                Random.NextBetween(0.35f, 0.75f), Hole ? Random.NextBetween(0.14f, 0.28f) : 0.0f });
        }
        Covers.push_back(Entry);
    }

    // ① Battens nailed through the plastic into the purlins
    if (!Covers.empty())
    {
        const int   Battens = PoleCondition ? 3 : 2 + static_cast<int>(Random.NextBits() % 2u);
        const float Length  = Roof.HighX - Roof.LowX - 0.12f;
        for (int Index = 0; Index < Battens; ++Index)
        {
            const float t = Blend(0.10f, 0.90f, static_cast<float>(Index) / static_cast<float>(Battens - 1));
            float       Y = Blend(Roof.LowY, Roof.HighY, t) + Random.NextSigned() * 0.05f;
            if (Roof.RidgeCondition && std::fabs(Y - Roof.RidgeY) < 0.09f) Y = Roof.RidgeY + 0.12f;
            OrientedBlock Block = PoleCondition
                ? SpanBlock({ Blend(Roof.LowX + 0.12f, Roof.HighX - 0.17f, static_cast<float>(Index) * 0.5f), Roof.LowY + 0.1f, 0.0f }, { Blend(Roof.LowX + 0.12f, Roof.HighX - 0.17f, static_cast<float>(Index) * 0.5f) + 0.045f, Roof.RidgeCondition ? Roof.RidgeY - 0.05f : Roof.HighY - 0.1f, 0.02f }, 1)
                : SpanBlock({ (Roof.LowX + Roof.HighX - Length) * 0.5f, Y - 0.022f, 0.0f }, { (Roof.LowX + Roof.HighX + Length) * 0.5f, Y + 0.022f, 0.02f });
            if (!Assembly.RestUpon(Block, { Roof.Group }, PlasticThickness) || Assembly.ObstructedCondition(Block)) continue;
            const int32_t Batten = static_cast<int32_t>(Assembly.Admit("Batten", StockCategory::Plank, LoadDuty::Cladding, Block, Roof.Group, Palette.DrawTimber(Random), 0.02f));
            for (Cover& Entry : Covers) Entry.Sheet.Anchors.push_back({ AnchorCategory::Batten, Batten, {} });
        }
    }

    // ② Ballast on plastic and metal alike
    std::string Summary {};
    const std::vector<BallastPlacement> Weights = PlaceBallast(Assembly, Roof, Palette, 5u + Random.NextBits() % 6u, PoleCondition, Summary);
    for (const BallastPlacement& Weight : Weights)
    {
        for (Cover& Entry : Covers)
        {
            if (Weight.X > Entry.X0 + 0.1f && Weight.X < Entry.X1 - 0.1f && Weight.Y > Entry.Y0 && Weight.Y < Entry.Y1) Entry.Sheet.Anchors.push_back({ AnchorCategory::Ballast, Weight.Component, {} });
        }
    }
    if (!Summary.empty()) Assembly.Traits.push_back("Roof held down by " + Summary);

    // ③ Corner cords pull the hanging edge towards the wall
    for (Cover& Entry : Covers)
    {
        Entry.Sheet.Corner = { Entry.X0, Entry.Y0, Roof.Top };
        Entry.Sheet.AlongA = { Entry.X1 - Entry.X0, 0.0f, 0.0f };
        Entry.Sheet.AlongB = { 0.0f, Entry.Y1 - Entry.Y0, 0.0f };
        const float TieZ = Enclosure.PlateHeight - 0.62f;
        if (Entry.X0 < Roof.LowX && Random.NextChance(0.6f))
        {
            const Axis3D Tie { -0.10f, 0.12f, TieZ };
            Entry.Sheet.Cords.push_back({ 0.0f, 0.02f, Tie, FindNearestComponent(Assembly, { -0.02f, 0.12f, TieZ }) });
        }
        if (Entry.X1 > Roof.HighX && Random.NextChance(0.6f))
        {
            const Axis3D Tie { Enclosure.Width + 0.10f, 0.12f, TieZ };
            Entry.Sheet.Cords.push_back({ 1.0f, 0.02f, Tie, FindNearestComponent(Assembly, { Enclosure.Width + 0.02f, 0.12f, TieZ }) });
        }
        Assembly.Traits.push_back(std::string("Roof plastic: ") + DescribeSheet(Entry.Sheet.Category));
        Assembly.AdmitSheet(std::string("Roof cover, ") + DescribeSheet(Entry.Sheet.Category), Entry.Sheet);
    }
    if (!Covers.empty())
    {
        Assembly.AppendInspection("Plastic over the eaves", "Sheet folding over the front edge, free below the last anchor", { Blend(Covers[0].X0, Covers[0].X1, 0.25f), Roof.LowY, Roof.Top - 0.05f }, NormalizeAxis({ -0.55f, -1.0f, 0.42f }), 1.7f);
        if (SheetCount > 1u) Assembly.AppendInspection("Overlapping sheets", "Second sheet lapped over the first and clamped by the same battens", { Blend(Roof.LowX, Roof.HighX, Split), Blend(Roof.LowY, Roof.HighY, 0.35f), Roof.Top }, NormalizeAxis({ 0.35f, -0.9f, 0.75f }), 2.2f);
    }
    if (!Weights.empty())
    {
        Assembly.AppendInspection("Roof weights", "Each weight bears on the sheets below; plastic is pinched under it", { Weights[0].X, Weights[0].Y, Roof.Top + 0.08f }, NormalizeAxis({ -0.5f, -0.9f, 0.6f }), 1.5f);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    AWNINGS AND SIGNS
//------------------------------------------------------------------------------------------------------------------------

// Stretch a sheet between a ledger nailed to the front wall and a beam on poles.
void StretchAwning(BuildingAssembly& Assembly, const EnclosureSpecification& Enclosure, const EnclosureOutcome& Host, const MaterialPalette& Palette, float X0, float X1, float Reach, bool GroundedCondition)
{
    ConstructionRandom& Random = Assembly.Random;
    const float LedgerZ = Enclosure.PlateHeight - 0.09f;
    const float BeamZ   = LedgerZ - Reach * Random.NextBetween(0.10f, 0.17f);
    OrientedBlock Ledger = WallBlock(Enclosure, 0u, X0, X1, LedgerZ - 0.06f, LedgerZ, 0.0f, 0.03f);
    if (!Assembly.RestUpon(Ledger, { Host.WallGroups[0] })) return;
    const uint32_t LedgerIndex = Assembly.Admit("Awning ledger", StockCategory::Plank, LoadDuty::Cladding, Ledger, Host.WallGroups[0], Palette.DrawTimber(Random));
    const uint32_t Group       = Assembly.IssueGroup();
    const int      Poles       = X1 - X0 > 2.4f ? 3 : 2;
    for (int Index = 0; Index < Poles; ++Index)
    {
        const float X = Blend(X0 + 0.08f, X1 - 0.08f, static_cast<float>(Index) / static_cast<float>(Poles - 1));
        Assembly.Admit("Awning pole", StockCategory::Pole, LoadDuty::Upright, SpanBlock({ X - 0.035f, -Reach - 0.035f, GroundedCondition ? -0.35f : 0.0f }, { X + 0.035f, -Reach + 0.035f, BeamZ - 0.055f }, 2), Group, Palette.DrawTimber(Random));
    }
    const uint32_t BeamIndex = Assembly.Admit("Awning beam", StockCategory::Pole, LoadDuty::Span, SpanBlock({ X0 - 0.05f, -Reach - 0.0275f, BeamZ - 0.055f }, { X1 + 0.05f, -Reach + 0.0275f, BeamZ }), Group, Palette.DrawTimber(Random));

    const float  WallY   = Ledger.Centre.Y - Ledger.Half[2];
    const float  Flap    = Random.NextBetween(0.16f, 0.34f);
    const float  Fall    = (LedgerZ - BeamZ) / (WallY + Reach);
    const Axis3D Slope   { 0.0f, WallY + Reach + Flap + 0.028f, Fall * (WallY + Reach + Flap + 0.028f) };
    const SheetStock Stock = DrawSheetStock(Random);
    LooseSheetEntry Sheet {};
    Sheet.Category   = Stock.Category;
    Sheet.Pigment    = Stock.Pigment;
    Sheet.Duty       = SheetDuty::Awning;
    Sheet.Slack      = Random.NextBetween(0.035f, 0.07f);
    Sheet.CellSize   = 0.066f;
    Sheet.Weathering = Random.NextBetween(0.2f, 0.7f);
    Sheet.Corner     = { X0, -Reach - Flap, BeamZ - Fall * Flap + 0.004f };
    Sheet.AlongA     = { X1 - X0, 0.0f, 0.0f };
    Sheet.AlongB     = Slope;
    const auto Nail = [&](float Y, float Z, uint32_t Component, float Spacing)
    {
        const int Count = std::max(2, static_cast<int>((X1 - X0) / Spacing + 1.5f));
        for (int Index = 0; Index < Count; ++Index)
        {
            OrientedBlock Spike {};
            Spike.Centre = { Blend(X0 + 0.02f, X1 - 0.02f, static_cast<float>(Index) / static_cast<float>(Count - 1)), Y, Z };
            Spike.Half   = { 0.01f, 0.01f, 0.01f };
            Sheet.Anchors.push_back({ AnchorCategory::NailWasher, static_cast<int32_t>(Component), Spike });
        }
    };
    Nail(WallY + 0.012f, LedgerZ, LedgerIndex, 0.32f);
    Nail(-Reach, BeamZ, BeamIndex, 0.62f);
    if (Random.NextChance(0.6f)) Sheet.Tears.push_back({ Random.NextChance(0.5f) ? 0.0f : 1.0f, 0.05f, 0.0f, 0.5f, 0.0f });
    if (Random.NextChance(0.4f)) Sheet.Tears.push_back({ Random.NextBetween(0.3f, 0.7f), Random.NextBetween(0.4f, 0.7f), Random.NextUnit() * π, Random.NextBetween(0.25f, 0.45f), Random.NextBetween(0.10f, 0.18f) });
    Assembly.AdmitSheet(std::string("Awning, ") + DescribeSheet(Stock.Category), Sheet);
    Assembly.Traits.push_back(std::string("Awning of ") + DescribeSheet(Stock.Category));
    Assembly.AppendInspection("Sagging awning", "Nailed along the ledger and at intervals on the beam; the belly hangs between them", { (X0 + X1) * 0.5f, -Reach, BeamZ }, NormalizeAxis({ -0.75f, -1.0f, 0.12f }), 2.6f);
}

[[nodiscard]] std::string DrawTradeName(ConstructionRandom& Random, bool ShopCondition)
{
    static const std::array<const char*, 14> Shops { "TUCK SHOP", "COLD DRINKS", "HAIR SALON", "FRESH VEG", "PHONE REPAIR", "TYRE REPAIR", "SPAZA SHOP", "AIRTIME", "BUTCHERY", "TAILOR", "HOT CHIPS", "SHOE REPAIR", "GENERAL DEALER", "BARBER" };
    static const std::array<const char*, 8>  Homes { "ROOM TO LET", "NO PARKING", "ICE 5", "SEWING", "BEWARE OF DOG", "EGGS", "CALL 555 0142", "PARAFFIN" };
    return ShopCondition ? Shops[Random.NextBits() % Shops.size()] : Homes[Random.NextBits() % Homes.size()];
}

// Nail a painted board to a wall face. Orientation 0 reads normally; other values show reuse as mere cladding.
bool HangSign(BuildingAssembly& Assembly, const EnclosureSpecification& Enclosure, const EnclosureOutcome& Host, const MaterialPalette& Palette, uint32_t WallIndex, float U0, float U1, float Z0, float Z1, const std::string& Text, float Turn)
{
    ConstructionRandom& Random = Assembly.Random;
    OrientedBlock Board = WallBlock(Enclosure, WallIndex, U0, U1, Z0, Z1, 0.0f, 0.012f);
    SkewWithinPlane(Board, Turn);
    if (!Assembly.RestUpon(Board, { Host.WallGroups[WallIndex] }) || Assembly.ObstructedCondition(Board)) return false;
    const StockAppearance Ground = Palette.DrawPainted(Random, FinishCategory::Plywood);
    const float           Tone   = Ground.Pigment.X * 0.3f + Ground.Pigment.Y * 0.6f + Ground.Pigment.Z * 0.1f;
    const Axis3D          Ink    = Tone > 0.2f ? (Random.NextChance(0.5f) ? Axis3D{ 0.02f, 0.03f, 0.10f } : Axis3D{ 0.32f, 0.02f, 0.02f }) : (Random.NextChance(0.6f) ? Axis3D{ 0.72f, 0.68f, 0.56f } : Axis3D{ 0.75f, 0.48f, 0.04f });
    const uint32_t Index = Assembly.Admit("Sign: " + Text, StockCategory::SignBoard, LoadDuty::Cladding, Board, Host.WallGroups[WallIndex], { Ground.Pigment, FinishCategory::PaintedTimber, 0.3f }, 0.006f);
    const OrientedBlock Seated = Assembly.Components[Index].Envelope;
    ConstructionRandom  Brush  = Random.Derive(Index);
    Assembly.AppendDecoration(Index, { Ink, FinishCategory::Lettering, 0.35f }, [&](BuildingSurface& Surface)
    {
        const float Height = Board.Half[1] * 2.0f;
        if (Height > 0.36f && Text.find(' ') != std::string::npos && Text.size() > 8u && Board.Half[0] < 0.75f)
        {
            const size_t Gap = Text.find(' ');
            AuthorLettering(Surface, Seated, std::string_view(Text).substr(0u, Gap), Height * 0.21f, Height * 0.32f, Brush);
            AuthorLettering(Surface, Seated, std::string_view(Text).substr(Gap + 1u), -Height * 0.21f, Height * 0.32f, Brush.Derive(2u));
        }
        else AuthorLettering(Surface, Seated, Text, 0.0f, std::min(Height * 0.6f, 0.30f), Brush);
    });
    return true;
}

// Reuse a retired signboard as cladding on a side or back wall, sideways or upside down.
void ReuseSign(BuildingAssembly& Assembly, const EnclosureSpecification& Enclosure, const EnclosureOutcome& Host, const MaterialPalette& Palette)
{
    ConstructionRandom& Random = Assembly.Random;
    for (int Attempt = 0; Attempt < 6; ++Attempt)
    {
        const uint32_t Wall   = 1u + Random.NextBits() % 3u;
        const float    Length = ResolveWallLength(Enclosure, Wall);
        const float    U      = Random.NextBetween(0.25f, Length - 1.1f);
        const float    Z      = Random.NextBetween(0.45f, 1.15f);
        if (Enclosure.Walls[Wall].Cladding == CladdingCategory::PlasticMembrane || Enclosure.Masonry != MasonryCategory::Vacant) continue;
        const bool Overlaps = std::any_of(Enclosure.Walls[Wall].Openings.begin(), Enclosure.Walls[Wall].Openings.end(), [&](const OpeningSpecification& Opening)
        {
            return U < Opening.Offset + Opening.Width + 0.2f && U + 0.9f > Opening.Offset - 0.2f;
        });
        if (Overlaps) continue;
        const float Turn = Random.NextChance(0.5f) ? π + Random.NextSigned() * 0.05f : Random.NextSigned() * 0.12f;
        if (!HangSign(Assembly, Enclosure, Host, Palette, Wall, U, U + 0.85f, Z, Z + 0.42f, DrawTradeName(Random, true), Turn)) continue;
        Assembly.Traits.push_back("Retired shop sign reused as cladding");
        Assembly.AppendInspection("Reused signboard", "An old shop board nailed on as a wall patch", LocateOnWall(Enclosure, Wall, U + 0.42f, Z + 0.21f, 0.05f), NormalizeAxis(LocateOnWall(Enclosure, Wall, 0.0f, 0.0f, 1.0f) - LocateOnWall(Enclosure, Wall, 0.4f, -0.1f, 0.0f)), 1.7f);
        return;
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    HOUSEHOLD FITTINGS
//------------------------------------------------------------------------------------------------------------------------

void MountDish(BuildingAssembly& Assembly, const EnclosureSpecification& Enclosure, const EnclosureOutcome& Host)
{
    ConstructionRandom& Random = Assembly.Random;
    const uint32_t Wall = Random.NextChance(0.5f) ? 1u : 3u;
    const float    U    = Enclosure.Depth * (Wall == 1u ? 0.18f : 0.82f);
    OrientedBlock  Arm  {};
    Arm.Axes            = { LocateOnWall(Enclosure, Wall, 0, 0, 1) - LocateOnWall(Enclosure, Wall, 0, 0, 0), LocateOnWall(Enclosure, Wall, 1, 0, 0) - LocateOnWall(Enclosure, Wall, 0, 0, 0), { 0, 0, 1 } };
    Arm.Axes[2]         = EvaluateCross(Arm.Axes[0], Arm.Axes[1]);
    const bool Covered = std::any_of(Enclosure.Walls[Wall].Openings.begin(), Enclosure.Walls[Wall].Openings.end(), [&](const OpeningSpecification& Opening) { return U > Opening.Offset - 0.36f && U < Opening.Offset + Opening.Width + 0.36f; });
    if (Covered) return;
    // The bracket plate rests on the cladding; its arm carries the dish
    OrientedBlock Plate = WallBlock(Enclosure, Wall, U - 0.05f, U + 0.05f, 1.70f, 1.82f, 0.0f, 0.012f);
    if (!Assembly.RestUpon(Plate, { Host.WallGroups[Wall] }) || Assembly.ObstructedCondition(Plate)) return;
    Arm.Half            = { 0.16f, 0.014f, 0.014f };
    Arm.Centre          = Plate.Centre + Plate.Axes[2] * (Plate.Half[2] + Arm.Half[0]);
    if (Assembly.ObstructedCondition(Arm)) return;
    const uint32_t Group = Assembly.IssueGroup();
    Assembly.Admit("Dish bracket", StockCategory::FlatSheet, LoadDuty::Fitting, Plate, Group, { { 0.35f, 0.36f, 0.37f }, FinishCategory::Galvanised, 0.4f });
    const uint32_t ArmIndex = Assembly.Admit("Satellite dish arm", StockCategory::Rod, LoadDuty::Fitting, Arm, Group, { { 0.35f, 0.36f, 0.37f }, FinishCategory::Galvanised, 0.4f });
    const bool     Vivid    = Random.NextChance(0.35f);
    Assembly.AppendDecoration(ArmIndex, { Vivid ? Axis3D{ 0.66f, 0.46f, 0.02f } : Axis3D{ 0.46f, 0.47f, 0.48f }, FinishCategory::PaintedMetal, 0.25f }, [&](BuildingSurface& Surface)
    {
        const VolumePlacement& Placement = Assembly.ActiveVolume().Placement;
        AuthorDish(Surface, Placement.SeatPoint(Arm.Centre + Arm.Axes[0] * Arm.Half[0]), Placement.RotateForward(NormalizeAxis(Arm.Axes[0] + Axis3D{ 0.35f, -0.5f, 0.75f })), 0.30f);
    });
    Assembly.Traits.push_back("Satellite dish");
}

void PlaceDrum(BuildingAssembly& Assembly, float X, float Y)
{
    ConstructionRandom& Random = Assembly.Random;
    const uint32_t      Group  = Assembly.IssueGroup();
    const std::array<Axis3D, 3> Pigments { Axis3D{ 0.02f, 0.12f, 0.42f }, Axis3D{ 0.02f, 0.02f, 0.022f }, Axis3D{ 0.05f, 0.25f, 0.10f } };
    std::array<OrientedBlock, 3> Pieces { SpanBlock({ X - 0.195f, Y - 0.27f, 0.0f }, { X + 0.195f, Y - 0.08f, 0.19f }), SpanBlock({ X - 0.195f, Y + 0.08f, 0.0f }, { X + 0.195f, Y + 0.27f, 0.19f }), SpanBlock({ X - 0.29f, Y - 0.29f, 0.19f }, { X + 0.29f, Y + 0.29f, 1.07f }) };
    for (const OrientedBlock& Piece : Pieces) if (Assembly.ObstructedCondition(Piece, -0.01f)) return;
    for (int Index = 0; Index < 2; ++Index) Assembly.Admit("Drum stand block", StockCategory::ConcreteBlock, LoadDuty::Masonry, Pieces[Index], Group, { { 0.35f, 0.34f, 0.31f }, FinishCategory::Concrete, 0.6f });
    Assembly.Admit("Water drum", StockCategory::Drum, LoadDuty::Fitting, Pieces[2], Group, { Pigments[Random.NextBits() % 3u], FinishCategory::MouldedPlastic, 0.4f });
}

void RaiseCablePole(BuildingAssembly& Assembly, const EnclosureSpecification& Enclosure, float X, float Y, float HostHeight)
{
    ConstructionRandom& Random = Assembly.Random;
    const uint32_t      Group  = Assembly.IssueGroup();
    const float         Top    = Random.NextBetween(3.6f, 4.6f);
    const OrientedBlock Pole   = SpanBlock({ X - 0.055f, Y - 0.055f, -0.6f }, { X + 0.055f, Y + 0.055f, Top }, 2);
    if (Assembly.ObstructedCondition(Pole, -0.05f)) return;
    Assembly.Admit("Cable pole", StockCategory::Pole, LoadDuty::Upright, Pole, Group, { { 0.18f, 0.12f, 0.08f }, FinishCategory::RawTimber, 0.7f });
    const Axis3D Start { X, Y, Top - 0.12f };
    const Axis3D Final { X < 0.0f ? 0.03f : Enclosure.Width - 0.03f, 0.03f, HostHeight - 0.2f };
    const uint32_t Cable = Assembly.Admit("Improvised cable", StockCategory::Cord, LoadDuty::Fitting, StrutBlock(Start, Final, { 0, 0, 1 }, 0.02f, 0.02f), Group, {});
    Assembly.AppendDecoration(Cable, { { 0.02f, 0.02f, 0.02f }, FinishCategory::Rubber, 0.3f }, [&](BuildingSurface& Surface)
    {
        const VolumePlacement& Placement = Assembly.ActiveVolume().Placement;
        std::vector<Axis3D>    Route     {};
        for (int Step = 0; Step <= 18; ++Step)
        {
            const float t     = static_cast<float>(Step) / 18.0f;
            Axis3D      Point = Start + (Final - Start) * t;
            Point.Z          -= 4.0f * t * (1.0f - t) * 0.28f;
            Route.push_back(Placement.SeatPoint(Point));
        }
        AuthorCord(Surface, Route, 0.006f);
    });
    Assembly.Traits.push_back("Shared electricity pole");
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    ONE COMPLETE ROOM
//------------------------------------------------------------------------------------------------------------------------

struct RoomPlan
{
    EnclosureSpecification Enclosure   {};
    RoofSpecification      Roof        {};
    float                  Slope       = -0.12f;
    uint32_t               SheetCount  = 1u;
    float                  CellSize    = 0.072f;
    bool                   DoorLeft    = true;
};

[[nodiscard]] RoomPlan DrawRoom(BuildingAssembly& Assembly, float Width, float Depth, float Height, bool GroundedCondition)
{
    ConstructionRandom& Random = Assembly.Random;
    RoomPlan Plan {};
    Plan.Enclosure.Width             = Width;
    Plan.Enclosure.Depth             = Depth;
    Plan.Enclosure.PlateHeight       = Height;
    Plan.Enclosure.GroundedCondition = GroundedCondition;
    Plan.Enclosure.PoleCondition     = Random.NextChance(0.35f);
    Plan.Enclosure.PostBreadth       = Plan.Enclosure.PoleCondition ? 0.085f : 0.075f;
    Plan.DoorLeft                    = Random.NextChance(0.5f);

    const float Pick = Random.NextUnit();
    Plan.Roof.Category       = Pick < 0.38f ? RoofCategory::Corrugated : (Pick < 0.68f ? RoofCategory::Patchwork : (Pick < 0.84f ? RoofCategory::BoxRib : RoofCategory::PlasticOverPoles));
    Plan.Roof.RidgeCondition = Random.NextChance(0.24f);
    Plan.Roof.FrontOverhang  = Random.NextBetween(0.22f, 0.5f);
    Plan.Roof.BackOverhang   = Random.NextBetween(0.14f, 0.3f);
    Plan.Roof.SideOverhang   = Random.NextBetween(0.12f, 0.26f);
    Plan.Roof.PatchCount     = Random.NextBits() % 3u;
    Plan.Slope               = Plan.Roof.RidgeCondition ? Random.NextBetween(0.16f, 0.30f) : (Random.NextChance(0.72f) ? -1.0f : 1.0f) * Random.NextBetween(0.07f, 0.19f);
    const bool Poles         = Plan.Roof.Category == RoofCategory::PlasticOverPoles;
    Plan.SheetCount          = Poles ? 2u : (Random.NextChance(0.18f) ? 0u : (Random.NextChance(0.42f) ? 2u : 1u));
    return Plan;
}

struct RoomOutcome
{
    EnclosureOutcome Walls {};
    RoofOutcome      Roof  {};
};

RoomOutcome RaiseRoom(BuildingAssembly& Assembly, const RoomPlan& Plan, const VolumePlacement& Placement, const MaterialPalette& Palette)
{
    Assembly.OpenVolume(Placement, FormPitch(Plan.Enclosure, Plan.Slope, Plan.Roof.RidgeCondition));
    RoomOutcome Outcome {};
    Outcome.Walls = ConstructEnclosure(Assembly, Plan.Enclosure, Palette);
    Outcome.Roof  = ConstructRoof(Assembly, Plan.Enclosure, Plan.Roof, Palette);
    static constexpr const char* Roofs[] { "corrugated", "box-rib", "patchwork", "plastic over poles" };
    Assembly.Traits.push_back(std::string(Plan.Roof.RidgeCondition ? "Ridge" : (Plan.Slope < 0.0f ? "Mono-pitch falling to the back" : "Mono-pitch falling to the street")) + std::string(" roof, ") + Roofs[static_cast<size_t>(Plan.Roof.Category)]);
    DressRoof(Assembly, Plan.Enclosure, Outcome.Roof, Palette, Plan.SheetCount, Plan.Roof.Category == RoofCategory::PlasticOverPoles, Plan.CellSize);
    return Outcome;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   STRUCTURAL PROGRAMMES
//------------------------------------------------------------------------------------------------------------------------

void RaiseGroundShack(BuildingAssembly& Assembly, const MaterialPalette& Palette)
{
    ConstructionRandom& Random = Assembly.Random;
    RoomPlan Plan = DrawRoom(Assembly, Random.NextBetween(2.8f, 4.2f), Random.NextBetween(2.4f, 3.3f), Random.NextBetween(2.1f, 2.45f), true);
    DrawWalls(Random, Plan.Enclosure, Assembly.Traits);
    DrawOpenings(Random, Plan.Enclosure, Plan.DoorLeft, 0.0f);
    const bool Porch = Random.NextChance(0.4f);
    if (Porch) Plan.Roof.FrontOverhang = 0.2f;
    const RoomOutcome Room = RaiseRoom(Assembly, Plan, {}, Palette);
    if (Porch) StretchAwning(Assembly, Plan.Enclosure, Room.Walls, Palette, 0.05f, Plan.Enclosure.Width - 0.05f, Random.NextBetween(1.3f, 1.8f), true);
    if (Random.NextChance(0.6f)) ReuseSign(Assembly, Plan.Enclosure, Room.Walls, Palette);
    if (Random.NextChance(0.55f)) MountDish(Assembly, Plan.Enclosure, Room.Walls);
    if (Random.NextChance(0.6f)) PlaceDrum(Assembly, -0.52f, Random.NextBetween(0.6f, 1.6f));
    if (Random.NextChance(0.6f)) RaiseCablePole(Assembly, Plan.Enclosure, Random.NextChance(0.5f) ? -1.4f : Plan.Enclosure.Width + 1.4f, -0.4f, Plan.Enclosure.PlateHeight);
}

void RaiseBrickSupported(BuildingAssembly& Assembly, const MaterialPalette& Palette)
{
    ConstructionRandom& Random = Assembly.Random;
    const float Width = Random.NextBetween(3.0f, 3.9f), Depth = Random.NextBetween(2.5f, 3.1f);
    if (Random.NextChance(0.5f))
    {
        // Timber room on dry-stacked piers
        PlatformSpecification Platform {};
        const float Porch    = Random.NextBetween(0.45f, 0.95f);
        Platform.HighX       = Width + 0.16f;
        Platform.HighY       = Depth + Porch + 0.10f;
        Platform.Height      = Random.NextBetween(0.52f, 0.98f);
        Platform.Support     = Random.NextChance(0.5f) ? SupportCategory::BrickPier : SupportCategory::BlockPier;
        Platform.CountX      = Width > 3.4f ? 4u : 3u;
        Assembly.Traits.push_back(Platform.Support == SupportCategory::BrickPier ? "Raised on dry-stacked brick piers" : "Raised on concrete-block piers");
        Assembly.OpenVolume({}, {});
        const PlatformOutcome Deck = ConstructPlatform(Assembly, Platform, Palette);
        RoomPlan Plan = DrawRoom(Assembly, Width, Depth, Random.NextBetween(2.1f, 2.35f), false);
        const float DoorX = Plan.DoorLeft ? 0.75f : Width - 0.6f;
        ConstructAccess(Assembly, DoorX, 0.0f, Deck.DeckTop, Palette);
        DrawWalls(Random, Plan.Enclosure, Assembly.Traits);
        DrawOpenings(Random, Plan.Enclosure, Plan.DoorLeft, 0.0f);
        VolumePlacement Seat {};
        Seat.Offset = { 0.08f, Porch, Deck.DeckTop };
        const RoomOutcome Room = RaiseRoom(Assembly, Plan, Seat, Palette);
        if (Random.NextChance(0.6f)) ReuseSign(Assembly, Plan.Enclosure, Room.Walls, Palette);
        if (Random.NextChance(0.5f)) MountDish(Assembly, Plan.Enclosure, Room.Walls);
        return;
    }
    // Brick plinth with a lighter timber frame standing on it
    RoomPlan Plan = DrawRoom(Assembly, Width, Depth, Random.NextBetween(2.25f, 2.5f), true);
    Plan.Enclosure.Masonry       = Random.NextChance(0.65f) ? MasonryCategory::Brick : MasonryCategory::Block;
    Plan.Enclosure.MasonryHeight = Plan.Enclosure.Masonry == MasonryCategory::Brick ? 0.075f * static_cast<float>(8u + Random.NextBits() % 7u) : 0.2f * static_cast<float>(3u + Random.NextBits() % 3u);
    Assembly.Traits.push_back(Plan.Enclosure.Masonry == MasonryCategory::Brick ? "Half-height brick walls" : "Half-height concrete-block walls");
    DrawWalls(Random, Plan.Enclosure, Assembly.Traits);
    DrawOpenings(Random, Plan.Enclosure, Plan.DoorLeft, Plan.Enclosure.MasonryHeight + 0.09f);
    const RoomOutcome Room = RaiseRoom(Assembly, Plan, {}, Palette);
    Assembly.AppendInspection("Brick plinth", "Running-bond courses with raked joints; the timber frame stands on a sole plate", { Plan.DoorLeft ? Width : 0.0f, 0.0f, 0.5f }, NormalizeAxis({ Plan.DoorLeft ? 0.9f : -0.9f, -1.0f, 0.25f }), 1.8f);
    if (Random.NextChance(0.5f)) MountDish(Assembly, Plan.Enclosure, Room.Walls);
    if (Random.NextChance(0.6f)) PlaceDrum(Assembly, Width + 0.52f, Random.NextBetween(0.5f, 1.4f));
    if (Random.NextChance(0.5f)) RaiseCablePole(Assembly, Plan.Enclosure, -1.3f, 0.2f, Plan.Enclosure.PlateHeight);
}

void RaiseOnPosts(BuildingAssembly& Assembly, const MaterialPalette& Palette, bool TowerCondition)
{
    ConstructionRandom& Random = Assembly.Random;
    const float Width  = TowerCondition ? Random.NextBetween(2.2f, 2.8f) : Random.NextBetween(2.9f, 3.8f);
    const float Depth  = TowerCondition ? Random.NextBetween(1.9f, 2.4f) : Random.NextBetween(2.3f, 2.9f);
    const float Porch  = Random.NextBetween(0.80f, 1.15f);
    const float Wing   = Random.NextChance(0.4f) ? Random.NextBetween(0.45f, 0.8f) : 0.08f;
    PlatformSpecification Platform {};
    Platform.HighX          = Width + 0.08f + Wing;
    Platform.HighY          = Depth + Porch + 0.08f;
    Platform.Height         = TowerCondition ? Random.NextBetween(3.4f, 5.2f) : Random.NextBetween(1.3f, 2.4f);
    Platform.Support        = TowerCondition ? (Random.NextChance(0.5f) ? SupportCategory::SawnPost : SupportCategory::RoundPost) : (Random.NextChance(0.7f) ? SupportCategory::RoundPost : SupportCategory::SawnPost);
    Platform.CountX         = TowerCondition ? (Random.NextChance(0.35f) ? 3u : 2u) : (Width > 3.3f ? 4u : 3u);
    Platform.CountY         = TowerCondition ? 2u : 3u;
    Platform.PostBreadth    = TowerCondition ? 0.17f : Random.NextBetween(0.11f, 0.14f);
    Platform.EdgeInset      = TowerCondition ? Random.NextBetween(0.28f, 0.42f) : 0.16f;
    Platform.BraceCondition = TowerCondition || Platform.Height > 1.7f;
    Platform.TierHeight     = 1.6f;
    Assembly.OpenVolume({}, {});
    const PlatformOutcome Deck = ConstructPlatform(Assembly, Platform, Palette);
    char Caption[64];
    std::snprintf(Caption, sizeof(Caption), "%s %.1f m up on %u %s", TowerCondition ? "Cabin" : "Floor", static_cast<double>(Deck.DeckTop), Platform.CountX * Platform.CountY, Platform.Support == SupportCategory::RoundPost ? "round poles" : "sawn posts");
    Assembly.Traits.push_back(Caption);
    RoomPlan Plan = DrawRoom(Assembly, Width, Depth, TowerCondition ? Random.NextBetween(1.98f, 2.2f) : Random.NextBetween(2.1f, 2.35f), false);
    const float LadderX = Plan.DoorLeft ? Platform.HighX - 0.55f : 0.55f;
    ConstructAccess(Assembly, LadderX, 0.0f, Deck.DeckTop, Palette);
    ConstructRailing(Assembly, 0.0f, Platform.HighX, 0.0f, Deck.DeckTop, LadderX - 0.36f, LadderX + 0.36f, Deck.DeckGroup, Palette);
    DrawWalls(Random, Plan.Enclosure, Assembly.Traits);
    DrawOpenings(Random, Plan.Enclosure, Plan.DoorLeft, 0.0f);
    const bool Shade = !TowerCondition && Porch > 0.92f && Random.NextChance(0.5f);
    if (Shade) Plan.Roof.FrontOverhang = 0.16f;
    VolumePlacement Seat {};
    Seat.Offset = { 0.08f, Porch, Deck.DeckTop };
    const RoomOutcome Room = RaiseRoom(Assembly, Plan, Seat, Palette);
    if (Shade) StretchAwning(Assembly, Plan.Enclosure, Room.Walls, Palette, 0.08f, Width - 0.08f, Porch - 0.32f, false);
    if (Random.NextChance(0.5f)) ReuseSign(Assembly, Plan.Enclosure, Room.Walls, Palette);
    if (Random.NextChance(0.5f)) MountDish(Assembly, Plan.Enclosure, Room.Walls);
}

void RaiseStackedStoreys(BuildingAssembly& Assembly, const MaterialPalette& Palette)
{
    ConstructionRandom& Random  = Assembly.Random;
    const uint32_t      Storeys = Random.NextChance(0.4f) ? 3u : 2u;
    float               Width   = Random.NextBetween(3.1f, 3.8f);
    float               Depth   = Random.NextBetween(2.7f, 3.2f);
    VolumePlacement     Seat    {};
    Assembly.Traits.push_back(std::to_string(Storeys) + " storeys, each jettied over the one below");
    bool DoorLeft = Random.NextChance(0.5f);
    for (uint32_t Storey = 0u; Storey < Storeys; ++Storey)
    {
        const bool Top    = Storey + 1u == Storeys;
        const bool Ground = Storey == 0u;
        RoomPlan   Plan   = DrawRoom(Assembly, Width, Depth, Ground ? 2.25f : Random.NextBetween(2.08f, 2.22f), Ground);
        Plan.DoorLeft     = DoorLeft;
        Plan.CellSize     = 0.075f;
        DrawWalls(Random, Plan.Enclosure, Assembly.Traits);
        if (Ground && Random.NextChance(0.65f))
        {
            Plan.Enclosure.Masonry       = Random.NextChance(0.6f) ? MasonryCategory::Brick : MasonryCategory::Block;
            Plan.Enclosure.MasonryHeight = Plan.Enclosure.Masonry == MasonryCategory::Brick ? 2.175f : 2.2f;
            Plan.Enclosure.PlateHeight   = Plan.Enclosure.MasonryHeight + 0.075f;
            Assembly.Traits.push_back(Plan.Enclosure.Masonry == MasonryCategory::Brick ? "Load-bearing brick ground floor" : "Load-bearing block ground floor");
        }
        if (Plan.Enclosure.Masonry != MasonryCategory::Vacant)
        {
            const float Course = Plan.Enclosure.Masonry == MasonryCategory::Brick ? 0.075f : 0.2f;
            const float Head   = Course * std::floor(1.86f / Course + 0.01f);
            const float DoorU  = DoorLeft ? 0.42f : Width - 1.24f;
            const float PaneU  = DoorLeft ? Width - 1.35f : 0.55f;
            Plan.Enclosure.Walls[0].Openings.push_back({ DrawDoor(Random), DoorU, 0.80f, 0.0f, Head });
            Plan.Enclosure.Walls[0].Openings.push_back({ Random.NextChance(0.5f) ? OpeningCategory::BarredVoid : OpeningCategory::GlazedWindow, PaneU, 0.80f, Course * std::ceil(0.92f / Course - 0.01f), Head - (Course < 0.1f ? 0.225f : 0.0f) });
        }
        else DrawOpenings(Random, Plan.Enclosure, DoorLeft, 0.0f);

        if (Top)
        {
            const RoomOutcome Room = RaiseRoom(Assembly, Plan, Seat, Palette);
            if (Random.NextChance(0.6f)) MountDish(Assembly, Plan.Enclosure, Room.Walls);
            if (Random.NextChance(0.6f)) ReuseSign(Assembly, Plan.Enclosure, Room.Walls, Palette);
            break;
        }

        // 📝 A storey that carries another keeps a level top: joists replace rafters and run out over the street
        Plan.Enclosure.SideRise       = 0.0f;
        Plan.Enclosure.UprightSpacing = 0.85f;
        if (Plan.Enclosure.Masonry == MasonryCategory::Vacant) Plan.Enclosure.PlateDepth = 0.14f;
        Assembly.OpenVolume(Seat, {});
        const EnclosureOutcome Walls = ConstructEnclosure(Assembly, Plan.Enclosure, Palette);
        const uint32_t Structure = Assembly.IssueGroup();
        const float    H         = Plan.Enclosure.PlateHeight;
        const float    BeamInset = Plan.Enclosure.Masonry == MasonryCategory::Vacant ? Plan.Enclosure.PostBreadth : (Plan.Enclosure.Masonry == MasonryCategory::Brick ? 0.11f : 0.14f);
        Assembly.Admit("Floor beam", StockCategory::SawnTimber, LoadDuty::Span, SpanBlock({ BeamInset, Depth * 0.5f - 0.045f, H - 0.15f }, { Width - BeamInset, Depth * 0.5f + 0.045f, H }), Structure, Palette.DrawTimber(Random));
        for (const float s : { 0.33f, 0.67f })
        {
            const float X = Blend(0.0f, Width, s);
            Assembly.Admit("Inner prop", StockCategory::Pole, LoadDuty::Upright, SpanBlock({ X - 0.05f, Depth * 0.5f - 0.05f, Ground ? 0.012f : 0.0f }, { X + 0.05f, Depth * 0.5f + 0.05f, H - 0.15f }, 2), Structure, Palette.DrawTimber(Random));
        }
        const float Jetty   = Ground ? Random.NextBetween(0.75f, 1.15f) : 0.12f;
        const float Balcony = Ground && Storeys > 2u ? 1.05f : (Ground ? 0.72f : 0.60f);
        const float WingL   = Random.NextBetween(0.05f, 0.40f);
        const float WingR   = Random.NextBetween(0.05f, 0.40f);
        const float Front   = Ground ? std::max(Jetty, Storeys > 2u ? 0.95f : 0.0f) : Jetty;
        if (Ground && Front > 0.7f)
        {
            // Street props carry the jetty through a bearer under the joist ends
            const float Y = -Front + 0.14f;
            Assembly.Admit("Jetty bearer", StockCategory::SawnTimber, LoadDuty::Span, SpanBlock({ -WingL + 0.03f, Y - 0.045f, H - 0.14f }, { Width + WingR - 0.03f, Y + 0.045f, H }), Structure, Palette.DrawTimber(Random));
            for (const float s : { 0.04f, 0.5f, 0.96f })
            {
                const float X = Blend(-WingL + 0.08f, Width + WingR - 0.08f, s);
                if (s == 0.5f && std::fabs(X - (DoorLeft ? 0.82f : Width - 0.84f)) < 0.55f) continue;
                Assembly.Admit("Jetty prop", StockCategory::Pole, LoadDuty::Upright, SpanBlock({ X - 0.055f, Y - 0.055f, -0.5f }, { X + 0.055f, Y + 0.055f, H - 0.14f }, 2), Structure, Palette.DrawTimber(Random));
            }
        }
        const PlatformOutcome Deck = ConstructDeck(Assembly, -WingL, Width + WingR, -Front, Depth + 0.10f, H, 0.17f, Palette);
        const float LadderX = DoorLeft ? Width + WingR - 0.42f : -WingL + 0.42f;
        ConstructAccess(Assembly, LadderX, -Front, Deck.DeckTop, Palette);
        if (Ground) ConstructRailing(Assembly, -WingL, Width + WingR, -Front, Deck.DeckTop, LadderX - 0.36f, LadderX + 0.36f, Deck.DeckGroup, Palette);
        Assembly.AppendInspection("Jettied floor", "Joists run past the wall below and carry the upper room", { DoorLeft ? 0.0f : Width, -Front, H + 0.05f }, NormalizeAxis({ DoorLeft ? -0.9f : 0.9f, -1.0f, -0.05f }), 2.8f);
        if (Ground && Random.NextChance(0.6f))
        {
            HangSign(Assembly, Plan.Enclosure, Walls, Palette, 0u, Width * 0.5f - 0.6f, Width * 0.5f + 0.6f, H - 0.34f, H - 0.05f, DrawTradeName(Random, true), Random.NextSigned() * 0.02f);
        }
        Seat.Offset = Seat.Offset + Axis3D{ -WingL + 0.04f, -Front + Balcony, Deck.DeckTop };
        Width       = Width + WingL + WingR - 0.08f;
        Depth       = Depth + Front - Balcony;
        DoorLeft    = !DoorLeft; // The next door opens beside the ladder that has just arrived
    }
}

void RaiseExtendedCompound(BuildingAssembly& Assembly, const MaterialPalette& Palette)
{
    ConstructionRandom& Random = Assembly.Random;
    RoomPlan Main = DrawRoom(Assembly, Random.NextBetween(2.9f, 3.6f), Random.NextBetween(2.8f, 3.4f), Random.NextBetween(2.4f, 2.6f), true);
    Main.Roof.SideOverhang  = 0.05f;
    Main.Roof.FrontOverhang = 0.2f;
    Main.SheetCount         = std::max(1u, Main.SheetCount);
    Main.CellSize           = 0.08f;
    if (Random.NextChance(0.35f))
    {
        Main.Enclosure.Masonry       = MasonryCategory::Brick;
        Main.Enclosure.MasonryHeight = 0.825f;
        Assembly.Traits.push_back("First room on a brick plinth");
    }
    DrawWalls(Random, Main.Enclosure, Assembly.Traits);
    DrawOpenings(Random, Main.Enclosure, Main.DoorLeft, Main.Enclosure.MasonryHeight + 0.09f);
    Main.Enclosure.Walls[1].Openings.clear();
    Main.Enclosure.Walls[3].Openings.clear();
    const RoomOutcome Room  = RaiseRoom(Assembly, Main, {}, Palette);
    const uint32_t    Sides = 1u + (Random.NextChance(0.55f) ? 1u : 0u);
    bool              Right = Random.NextChance(0.5f);
    for (uint32_t Index = 0u; Index < Sides; ++Index, Right = !Right)
    {
        // 📝 The later room keeps its own posts beside the old wall and falls away from it, below the first roof
        const float Reach = Random.NextBetween(1.5f, 2.3f);
        const float Run   = Main.Enclosure.Depth * Random.NextBetween(0.62f, 0.95f);
        const float Start = Random.NextUnit() * (Main.Enclosure.Depth - Run);
        RoomPlan    Shed  = DrawRoom(Assembly, Run, Reach, Main.Enclosure.PlateHeight - 0.40f, true);
        Shed.Roof.RidgeCondition = false;
        Shed.Slope               = Random.NextBetween(0.09f, 0.15f);
        Shed.Roof.BackOverhang   = 0.0f;
        Shed.Roof.SideOverhang   = 0.10f;
        Shed.Roof.FrontOverhang  = Random.NextBetween(0.2f, 0.35f);
        Shed.CellSize            = 0.08f;
        Shed.SheetCount          = Index == 0u ? 1u : (Shed.Roof.Category == RoofCategory::PlasticOverPoles ? 2u : 0u);
        DrawWalls(Random, Shed.Enclosure, Assembly.Traits);
        DrawOpenings(Random, Shed.Enclosure, Shed.DoorLeft, 0.0f);
        Shed.Enclosure.Walls[2].Cladding = CladdingCategory::Vacant;
        Shed.Enclosure.Walls[1].Openings.clear();
        Shed.Enclosure.Walls[3].Openings.clear();
        const float     Gap  = 0.105f;
        VolumePlacement Seat {};
        Seat.QuarterTurn = Right ? 1 : 3;
        Seat.Offset      = Right ? Axis3D{ Main.Enclosure.Width + Gap + Reach, Start, 0.0f } : Axis3D{ -Gap - Reach, Start + Run, 0.0f };
        Assembly.Traits.push_back(Right ? "Lean-to added on the right" : "Lean-to added on the left");
        RaiseRoom(Assembly, Shed, Seat, Palette);
        Assembly.AppendInspection("Extension joint", "Newer posts stand beside the older wall; the two roofs step", { 0.0f, Reach - 0.1f, Shed.Enclosure.PlateHeight - 0.1f }, NormalizeAxis({ Right ? -1.0f : -1.0f, -0.4f, 0.35f }), 2.6f);
    }
    Assembly.ReopenVolume(0u);
    if (Random.NextChance(0.75f)) StretchAwning(Assembly, Main.Enclosure, Room.Walls, Palette, 0.05f, Main.Enclosure.Width - 0.05f, Random.NextBetween(1.4f, 2.0f), true);
    if (Random.NextChance(0.6f)) RaiseCablePole(Assembly, Main.Enclosure, -0.3f, -2.6f, Main.Enclosure.PlateHeight);
}

void RaiseRoadsideShop(BuildingAssembly& Assembly, const MaterialPalette& Palette)
{
    ConstructionRandom& Random = Assembly.Random;
    RoomPlan Plan = DrawRoom(Assembly, Random.NextBetween(2.9f, 3.8f), Random.NextBetween(2.0f, 2.7f), Random.NextBetween(2.4f, 2.6f), true);
    Plan.Roof.RidgeCondition = false;
    Plan.Slope               = -Random.NextBetween(0.08f, 0.16f);
    DrawWalls(Random, Plan.Enclosure, Assembly.Traits);
    const float W     = Plan.Enclosure.Width;
    const float Hatch = Random.NextBetween(1.0f, 1.35f);
    const float Door  = 0.72f;
    Plan.Enclosure.Walls[0].Openings.push_back({ DrawDoor(Random), Plan.DoorLeft ? 0.24f : W - 0.24f - Door, Door, 0.0f, 1.82f });
    Plan.Enclosure.Walls[0].Openings.push_back({ OpeningCategory::ServingHatch, Plan.DoorLeft ? W - 0.3f - Hatch : 0.3f, Hatch, 0.92f, 1.72f });
    const bool Shade = Random.NextChance(0.45f);
    if (Shade) Plan.Roof.FrontOverhang = 0.18f;
    const RoomOutcome Room = RaiseRoom(Assembly, Plan, {}, Palette);
    const std::string Name = DrawTradeName(Random, true);
    const float SignLow  = Plan.Enclosure.PlateHeight - 0.45f;
    const float SignHigh = Plan.Enclosure.PlateHeight - (Shade ? 0.17f : 0.03f);
    if (HangSign(Assembly, Plan.Enclosure, Room.Walls, Palette, 0u, W * 0.5f - std::min(1.25f, W * 0.42f), W * 0.5f + std::min(1.25f, W * 0.42f), SignLow, SignHigh, Name, Random.NextSigned() * 0.012f))
    {
        Assembly.Traits.push_back("Hand-painted sign: " + Name);
        Assembly.AppendInspection("Shop sign", "Brush strokes are raised ribbons on a reused board", { W * 0.5f, -0.1f, (SignLow + SignHigh) * 0.5f }, NormalizeAxis({ -0.25f, -1.0f, -0.02f }), 2.5f);
    }
    if (Shade) StretchAwning(Assembly, Plan.Enclosure, Room.Walls, Palette, 0.05f, W - 0.05f, Random.NextBetween(1.3f, 1.7f), true);
    const uint32_t Side = Plan.DoorLeft ? 1u : 3u;
    if (Plan.Enclosure.Walls[Side].Openings.empty() && Plan.Enclosure.Walls[Side].Cladding != CladdingCategory::PlasticMembrane)
    {
        HangSign(Assembly, Plan.Enclosure, Room.Walls, Palette, Side, 0.35f, 1.35f, 1.05f, 1.5f, DrawTradeName(Random, true), Random.NextSigned() * 0.03f);
    }

    // Street board on two stakes
    const float X = Plan.DoorLeft ? W + 0.55f : -1.35f;
    const uint32_t Group = Assembly.IssueGroup();
    std::array<OrientedBlock, 2> Stakes { SpanBlock({ X + 0.08f, -0.75f, -0.3f }, { X + 0.12f, -0.71f, 1.15f }, 2), SpanBlock({ X + 0.68f, -0.75f, -0.3f }, { X + 0.72f, -0.71f, 1.18f }, 2) };
    if (!Assembly.ObstructedCondition(Stakes[0]) && !Assembly.ObstructedCondition(Stakes[1]))
    {
        for (const OrientedBlock& Stake : Stakes) Assembly.Admit("Sign stake", StockCategory::SawnTimber, LoadDuty::Upright, Stake, Group, Palette.DrawTimber(Random));
        EnclosureSpecification Street {};
        Street.Width = 0.8f;
        OrientedBlock Board = SpanBlock({ X, -0.762f, 0.55f }, { X + 0.8f, -0.75f, 1.1f });
        Board.Axes = { Axis3D{ 1, 0, 0 }, Axis3D{ 0, 0, 1 }, Axis3D{ 0, -1, 0 } };
        Board.Half = { 0.4f, 0.275f, 0.006f };
        const StockAppearance Ground = Palette.DrawPainted(Random, FinishCategory::PaintedTimber);
        const float           Tone   = Ground.Pigment.X * 0.3f + Ground.Pigment.Y * 0.6f;
        const std::string     Word   = Random.NextChance(0.5f) ? "OPEN" : "ICE COLD";
        const uint32_t Index = Assembly.Admit("Street board: " + Word, StockCategory::SignBoard, LoadDuty::Cladding, Board, Group, Ground);
        ConstructionRandom Brush = Random.Derive(77u);
        Assembly.AppendDecoration(Index, { Tone > 0.2f ? Axis3D{ 0.03f, 0.03f, 0.06f } : Axis3D{ 0.74f, 0.70f, 0.58f }, FinishCategory::Lettering, 0.3f }, [&](BuildingSurface& Surface)
        {
            AuthorLettering(Surface, Assembly.Components[Index].Envelope, Word, 0.08f, 0.17f, Brush);
            AuthorLettering(Surface, Assembly.Components[Index].Envelope, "24 HRS", -0.13f, 0.11f, Brush.Derive(3u));
        });
    }
    if (Random.NextChance(0.5f)) MountDish(Assembly, Plan.Enclosure, Room.Walls);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

const char* DescribeProgramme(ShantyProgramme Programme) noexcept
{
    static constexpr const char* Names[] { "Ground-level shack", "Brick-supported shack", "Elevated timber shack", "Tower-supported cabin", "Stacked shack", "Extended shack", "Roadside shop" };
    return Names[static_cast<size_t>(Programme)];
}

BuildingAssembly ConstructShanty(ShantyProgramme Programme, uint32_t Seed)
{
    BuildingAssembly      Assembly((static_cast<uint64_t>(Programme) + 1u) * 0x9E3779B1ull + Seed);
    const MaterialPalette Palette = DrawPalette(Assembly.Random);
    ConstructionRandom&   Random  = Assembly.Random;
    Assembly.Title                = DescribeProgramme(Programme);

    const bool TallCondition = Programme == ShantyProgramme::TowerSupported || Programme == ShantyProgramme::StackedStoreys;
    const float Crooked      = TallCondition ? 0.45f : 1.0f;
    Assembly.Settlement.LeanX      = Random.NextSigned() * 0.034f * Crooked;
    Assembly.Settlement.LeanY      = Random.NextSigned() * 0.026f * Crooked;
    Assembly.Settlement.Twist      = Random.NextBetween(0.004f, 0.016f) * Crooked;
    Assembly.Settlement.Undulation = Random.NextBetween(0.012f, 0.034f);
    Assembly.Settlement.φ          = Random.NextUnit() * τ;
    Assembly.Settlement.ψ          = Random.NextUnit() * τ;

    switch (Programme)
    {
        case ShantyProgramme::GroundShack:
            Assembly.Programme = "Posts sunk in the soil carry plates, rafters and purlins; sheets brace the frame.";
            RaiseGroundShack(Assembly, Palette);
            break;
        case ShantyProgramme::BrickSupported:
            Assembly.Programme = "Masonry keeps the timber off wet ground, as piers under a deck or as a plinth wall.";
            RaiseBrickSupported(Assembly, Palette);
            break;
        case ShantyProgramme::ElevatedTimber:
            Assembly.Programme = "Stilts carry bearers, joists and a deck; the room and its veranda stand on the boards.";
            RaiseOnPosts(Assembly, Palette, false);
            break;
        case ShantyProgramme::TowerSupported:
            Assembly.Programme = "A few heavy legs, tied by ring rails and X-braces, lift one small cabin.";
            RaiseOnPosts(Assembly, Palette, true);
            break;
        case ShantyProgramme::StackedStoreys:
            Assembly.Programme = "Each storey ends in a level joist deck that carries the next, pushed out over the street.";
            RaiseStackedStoreys(Assembly, Palette);
            break;
        case ShantyProgramme::ExtendedCompound:
            Assembly.Programme = "A first room, then lean-to rooms on their own posts, joined by a plastic porch.";
            RaiseExtendedCompound(Assembly, Palette);
            break;
        case ShantyProgramme::RoadsideShop:
            Assembly.Programme = "One room opened to the street with a counter hatch, painted boards and shade.";
            RaiseRoadsideShop(Assembly, Palette);
            break;
    }
    Assembly.DeriveJoints();
    Assembly.AuthorFastenings();
    return Assembly;
}

} // namespace Frontier::GeometrySpace::Shanty
