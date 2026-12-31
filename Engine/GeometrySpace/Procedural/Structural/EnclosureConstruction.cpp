/*============================================================================================================================================
                                                         ENCLOSURECONSTRUCTION.CPP
============================================================================================================================================*/
// 🧩 Post-and-girt framing, running-bond masonry, layered cladding, salvaged doors and windows, rafters, decks and braced supports

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/EnclosureConstruction.h"

namespace Frontier::GeometrySpace::Structural
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr float JambBreadth  = 0.05f;  // [m] - Studs beside openings
constexpr float GirtDepth    = 0.045f; // [m] - Girts lie flush with the outer post face
constexpr float SoleDepth    = 0.04f;  // [m] - Timber sole on top of masonry
constexpr float ClearJamb    = 0.025f; // [m] - Half of the jamb stays visible as a door lining
constexpr float DeckBoard    = 0.028f; // [m] - Deck board thickness

struct WallAxes
{
    Axis3D Origin {}; // [m]
    Axis3D Along  {}; // [-] - Left to right seen from outside
    Axis3D Out    {}; // [-]
    float  Length = 0.0f;
};

[[nodiscard]] WallAxes ResolveWallAxes(const EnclosureSpecification& Specification, uint32_t WallIndex) noexcept
{
    const float W = Specification.Width;
    const float D = Specification.Depth;
    switch (WallIndex)
    {
        case 0u: return { { 0, 0, 0 }, { 1, 0, 0 }, { 0, -1, 0 }, W };
        case 1u: return { { W, 0, 0 }, { 0, 1, 0 }, { 1, 0, 0 }, D };
        case 2u: return { { W, D, 0 }, { -1, 0, 0 }, { 0, 1, 0 }, W };
        default: return { { 0, D, 0 }, { 0, -1, 0 }, { -1, 0, 0 }, D };
    }
}

[[nodiscard]] bool DoorCondition(OpeningCategory Category) noexcept
{
    return Category == OpeningCategory::PlankDoor || Category == OpeningCategory::PanelDoor || Category == OpeningCategory::MetalDoor || Category == OpeningCategory::PlasticCurtain;
}

struct MasonryUnit
{
    float         Length    = 0.225f; // [m] - Including one joint
    float         Breadth   = 0.110f;
    float         Course    = 0.075f;
    StockCategory Category  = StockCategory::Brick;
};

[[nodiscard]] MasonryUnit ResolveMasonry(MasonryCategory Category) noexcept
{
    return Category == MasonryCategory::Block ? MasonryUnit{ 0.40f, 0.14f, 0.20f, StockCategory::ConcreteBlock } : MasonryUnit{};
}

struct FaceRegion
{
    float LowU = 0.0f, HighU = 0.0f, LowZ = 0.0f, HighZ = 0.0f; // [m]
};

} // namespace

float ResolveWallLength(const EnclosureSpecification& Specification, uint32_t WallIndex) noexcept
{
    return (WallIndex & 1u) != 0u ? Specification.Depth : Specification.Width;
}

Axis3D LocateOnWall(const EnclosureSpecification& Specification, uint32_t WallIndex, float Along, float Height, float Out) noexcept
{
    const WallAxes Wall = ResolveWallAxes(Specification, WallIndex);
    return Wall.Origin + Wall.Along * Along + Wall.Out * Out + Axis3D{ 0, 0, Height };
}

OrientedBlock WallBlock(const EnclosureSpecification& Specification, uint32_t WallIndex, float LowU, float HighU, float LowZ, float HighZ, float LowOut, float HighOut, bool UprightCondition) noexcept
{
    const WallAxes Wall  = ResolveWallAxes(Specification, WallIndex);
    OrientedBlock  Block {};
    Block.Centre = LocateOnWall(Specification, WallIndex, (LowU + HighU) * 0.5f, (LowZ + HighZ) * 0.5f, (LowOut + HighOut) * 0.5f);
    const float HalfU = (HighU - LowU) * 0.5f, HalfZ = (HighZ - LowZ) * 0.5f, HalfOut = (HighOut - LowOut) * 0.5f;
    if (UprightCondition)
    {
        Block.Axes = { Axis3D{ 0, 0, 1 }, -Wall.Along, Wall.Out };
        Block.Half = { HalfZ, HalfU, HalfOut };
    }
    else
    {
        Block.Axes = { Wall.Along, Axis3D{ 0, 0, 1 }, Wall.Out };
        Block.Half = { HalfU, HalfZ, HalfOut };
    }
    return Block;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     MATERIAL PALETTE
//------------------------------------------------------------------------------------------------------------------------

StockAppearance MaterialPalette::DrawTimber(ConstructionRandom& Random) const
{
    if (!PaintPigments.empty() && Random.NextChance(PaintChance * 0.42f)) return DrawPainted(Random, FinishCategory::PaintedTimber);
    const std::array<Axis3D, 4> Tones { TimberPigment, Axis3D{ 0.36f, 0.31f, 0.25f }, Axis3D{ 0.42f, 0.27f, 0.13f }, Axis3D{ 0.20f, 0.13f, 0.08f } };
    return { Tones[Random.NextBits() % 4u] * Random.NextBetween(0.8f, 1.15f), FinishCategory::RawTimber, Saturate(Weathering + Random.NextSigned() * 0.3f) };
}

StockAppearance MaterialPalette::DrawPainted(ConstructionRandom& Random, FinishCategory Finish) const
{
    if (PaintPigments.empty()) return { TimberPigment, FinishCategory::RawTimber, Weathering };
    const Axis3D Coat = PaintPigments[Random.NextBits() % PaintPigments.size()];
    const float  Fade = Random.NextUnit() * Random.NextUnit() * 0.45f;
    return { Blend(Coat, Axis3D{ 0.55f, 0.52f, 0.46f }, Fade), Finish, Saturate(Weathering + Random.NextSigned() * 0.35f) };
}

StockAppearance MaterialPalette::DrawMetal(ConstructionRandom& Random) const
{
    if (Random.NextChance(PaintChance)) return DrawPainted(Random, FinishCategory::PaintedMetal);
    const float Tone = Random.NextBetween(0.30f, 0.50f);
    return { { Tone, Tone * 1.02f, Tone * 1.04f }, FinishCategory::Galvanised, Saturate(Weathering + Random.NextBetween(-0.45f, 0.5f)) };
}

StockAppearance MaterialPalette::DrawBrick(ConstructionRandom& Random) const
{
    const Axis3D Fired = Blend(BrickPigment, Axis3D{ 0.42f, 0.24f, 0.13f }, Random.NextUnit() * 0.55f) * Random.NextBetween(0.65f, 1.2f);
    return { Fired, FinishCategory::Brick, Weathering };
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       MASONRY WALLS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Lay one wall course by course in running bond. Openings are skipped and bridged with a timber or concrete lintel.
void LayMasonryWall(BuildingAssembly& Assembly, const EnclosureSpecification& Specification, uint32_t WallIndex, uint32_t Group, const MaterialPalette& Palette)
{
    const MasonryUnit Unit    = ResolveMasonry(Specification.Masonry);
    const float       Length  = ResolveWallLength(Specification, WallIndex);
    const float       LowU    = (WallIndex & 1u) != 0u ? Unit.Breadth : 0.0f;
    const float       HighU   = (WallIndex & 1u) != 0u ? Length - Unit.Breadth : Length;
    const int         Courses = static_cast<int>(Specification.MasonryHeight / Unit.Course + 0.5f);
    ConstructionRandom& Random = Assembly.Random;
    for (int Course = 0; Course < Courses; ++Course)
    {
        const float Z0 = static_cast<float>(Course) * Unit.Course;
        const float Z1 = Z0 + Unit.Course;
        std::vector<std::array<float, 2>> Runs { { LowU, HighU } };
        const auto Remove = [&](float A, float B)
        {
            std::vector<std::array<float, 2>> Remaining {};
            for (const std::array<float, 2>& Run : Runs)
            {
                if (B <= Run[0] || A >= Run[1]) { Remaining.push_back(Run); continue; }
                if (A - Run[0] > 0.02f) Remaining.push_back({ Run[0], A });
                if (Run[1] - B > 0.02f) Remaining.push_back({ B, Run[1] });
            }
            Runs = Remaining;
        };
        for (const OpeningSpecification& Opening : Specification.Walls[WallIndex].Openings)
        {
            const bool  FullCondition = Specification.MasonryHeight > Opening.Head + 0.01f;
            const float A = Opening.Offset - JambBreadth;
            const float B = Opening.Offset + Opening.Width + JambBreadth;
            if (Z1 > Opening.Sill + 0.01f && Z0 < Opening.Head - 0.01f) Remove(A, B);
            const float LintelLow = std::ceil(Opening.Head / Unit.Course - 0.02f) * Unit.Course;
            if (FullCondition && std::fabs(Z0 - LintelLow) < 0.01f)
            {
                const float L0 = std::max(LowU, A - 0.12f);
                const float L1 = std::min(HighU, B + 0.12f);
                Remove(L0, L1);
                Assembly.Admit("Lintel", StockCategory::SawnTimber, LoadDuty::Span, WallBlock(Specification, WallIndex, L0, L1, Z0, Z1, -Unit.Breadth, 0.0f), Group, Palette.DrawTimber(Random));
            }
        }
        const float Bond = (Course & 1) != 0 ? Unit.Length * 0.5f : 0.0f;
        for (const std::array<float, 2>& Run : Runs)
        {
            float U = Run[0];
            while (U < Run[1] - 0.005f)
            {
                float Next = (std::floor((U - LowU - Bond) / Unit.Length + 1.0e-3f) + 1.0f) * Unit.Length + LowU + Bond;
                if (Run[1] - Next < 0.045f) Next = Run[1];
                if (Next - U < 0.045f) Next = std::min(Run[1], Next + Unit.Length * 0.5f);
                const OrientedBlock Cell = [&]()
                {
                    const WallAxes Wall  = ResolveWallAxes(Specification, WallIndex);
                    OrientedBlock  Block {};
                    Block.Centre = LocateOnWall(Specification, WallIndex, (U + Next) * 0.5f, (Z0 + Z1) * 0.5f, -Unit.Breadth * 0.5f);
                    Block.Axes   = { Wall.Along, -Wall.Out, Axis3D{ 0, 0, 1 } };
                    Block.Half   = { (Next - U) * 0.5f, Unit.Breadth * 0.5f, Unit.Course * 0.5f };
                    return Block;
                }();
                StockAppearance Appearance = Palette.DrawBrick(Random);
                if (Unit.Category == StockCategory::ConcreteBlock) Appearance = { Axis3D{ 0.34f, 0.33f, 0.31f } * Random.NextBetween(0.8f, 1.15f), FinishCategory::Concrete, Palette.Weathering };
                Assembly.Admit(Unit.Category == StockCategory::Brick ? "Brick" : "Concrete block", Unit.Category, LoadDuty::Masonry, Cell, Group, Appearance);
                U = Next;
            }
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         CLADDING
//------------------------------------------------------------------------------------------------------------------------

struct CladdingBrush
{
    BuildingAssembly&             Assembly;
    const EnclosureSpecification& Specification;
    const MaterialPalette&        Palette;
    uint32_t                      WallIndex = 0u;
    uint32_t                      Group     = 0u;
    std::vector<float>            Levels    {}; // [m] - Nominal girt heights; every sheet joint lands on one

    // Rest a piece against the wall. Pieces that would stand too proud are left out, as a builder would trim or move them.
    bool Fix(std::string_view Label, StockCategory Category, OrientedBlock Block, const StockAppearance& Appearance, float Skew, float ProudLimit = 0.085f, float EndWear = 0.012f)
    {
        if (Block.Half[0] < 0.02f || Block.Half[1] < 0.02f) return false;
        SkewWithinPlane(Block, Skew * std::min(1.0f, 0.55f / std::max(0.2f, Block.Half[0])));
        if (!Assembly.RestUpon(Block, { Group })) return false;
        const WallAxes Wall = ResolveWallAxes(Specification, WallIndex);
        if (EvaluateDot(Block.Centre - Wall.Origin, Wall.Out) + Block.Half[2] > ProudLimit) return false;
        Assembly.Admit(Label, Category, LoadDuty::Cladding, Block, Group, Appearance, EndWear);
        return true;
    }

    void FixCorrugated(const FaceRegion& Region, bool RibCondition, bool MixedCondition)
    {
        ConstructionRandom& Random = Assembly.Random;
        const float         Wanted = RibCondition ? 0.74f : Random.NextBetween(0.56f, 0.74f);
        const int           Count  = std::max(1, static_cast<int>((Region.HighU - Region.LowU) / Wanted + 0.5f));
        std::vector<float>  Edges  { Region.LowU };
        for (int Index = 1; Index < Count; ++Index)
        {
            Edges.push_back(Region.LowU + (Region.HighU - Region.LowU) * (static_cast<float>(Index) + Random.NextSigned() * 0.13f) / static_cast<float>(Count));
        }
        Edges.push_back(Region.HighU);
        const StockAppearance Uniform = Palette.DrawPainted(Random, FinishCategory::PaintedMetal);

        // 📝 Even columns go on first; odd columns then lap over both neighbours, exactly one sheet thickness further out
        for (int Parity = 0; Parity < 2; ++Parity)
        {
            for (int Column = Parity; Column < Count; Column += 2)
            {
                const float Lap  = Parity == 0 ? 0.0f : 0.045f;
                const float U0   = std::max(Region.LowU, Edges[Column] - Lap);
                const float U1   = std::min(Region.HighU, Edges[Column + 1] + Lap);
                std::vector<float> Cuts { Region.LowZ };
                if (!RibCondition)
                {
                    for (const float Level : Levels)
                    {
                        if (Level > Cuts.back() + 0.5f && Level < Region.HighZ - 0.45f && Random.NextChance(0.55f)) Cuts.push_back(Level);
                    }
                }
                Cuts.push_back(Region.HighZ);
                for (size_t Tier = 0u; Tier + 1u < Cuts.size(); ++Tier)
                {
                    const float Z0   = Cuts[Tier] + (Tier == 0u ? Random.NextUnit() * 0.03f : 0.002f);
                    const float Z1   = Cuts[Tier + 1u] - (Tier + 2u == Cuts.size() ? Random.NextUnit() * 0.02f : 0.002f);
                    const float Skew = RibCondition ? 0.0f : Random.NextSigned() * 0.014f;
                    const float Pick = MixedCondition ? Random.NextUnit() : 0.0f;
                    if (Pick > 0.72f)
                    {
                        Fix("Plywood offcut", StockCategory::Plywood, WallBlock(Specification, WallIndex, U0, U1, Z0, Z1, 0.0f, 0.012f, true), Palette.DrawPainted(Random, FinishCategory::Plywood), Skew);
                        continue;
                    }
                    if (Pick > 0.5f)
                    {
                        Fix("Flattened drum metal", StockCategory::FlatSheet, WallBlock(Specification, WallIndex, U0, U1, Z0, Z1, 0.0f, 0.008f, true), Palette.DrawMetal(Random), Skew);
                        continue;
                    }
                    const float Thick = RibCondition ? 0.026f : 0.018f;
                    Fix(RibCondition ? "Box-rib sheet" : "Corrugated sheet", StockCategory::CorrugatedSheet,
                        WallBlock(Specification, WallIndex, U0, U1, Z0, Z1, 0.0f, Thick, true),
                        RibCondition && Random.NextChance(0.8f) ? Uniform : Palette.DrawMetal(Random), Skew);
                }
            }
        }
    }

    void FixPlanks(const FaceRegion& Region)
    {
        ConstructionRandom& Random = Assembly.Random;
        for (float Z = Region.LowZ + 0.005f; Z < Region.HighZ - 0.05f;)
        {
            const float Rise = std::min(Random.NextBetween(0.10f, 0.19f), Region.HighZ - Z);
            Fix("Wall plank", StockCategory::Plank, WallBlock(Specification, WallIndex, Region.LowU, Region.HighU - Random.NextUnit() * 0.012f, Z, Z + Rise, 0.0f, Random.NextBetween(0.016f, 0.024f)),
                Palette.DrawTimber(Random), Random.NextSigned() * 0.0025f / std::max(0.5f, Region.HighU - Region.LowU));
            Z += Rise + Random.NextBetween(0.003f, 0.013f);
        }
    }

    void FixBoards(const FaceRegion& Region)
    {
        ConstructionRandom& Random = Assembly.Random;
        for (float U = Region.LowU; U < Region.HighU - 0.03f;)
        {
            const float Run = std::min(Random.NextBetween(0.09f, 0.2f), Region.HighU - U);
            Fix("Wall board", StockCategory::Plank, WallBlock(Specification, WallIndex, U, U + Run, Region.LowZ + Random.NextUnit() * 0.05f, Region.HighZ - Random.NextUnit() * 0.03f, 0.0f, Random.NextBetween(0.016f, 0.024f), true),
                Palette.DrawTimber(Random), Random.NextSigned() * 0.002f, 0.085f, 0.03f);
            U += Run + Random.NextBetween(0.002f, 0.011f);
        }
    }

    void FixPanels(const FaceRegion& Region)
    {
        ConstructionRandom& Random = Assembly.Random;
        const int           Count  = std::max(1, static_cast<int>((Region.HighU - Region.LowU) / 1.05f + 0.5f));
        const float         Run    = (Region.HighU - Region.LowU) / static_cast<float>(Count);
        for (int Index = 0; Index < Count; ++Index)
        {
            const float U0  = Region.LowU + Run * static_cast<float>(Index) + 0.003f;
            const float Mid = Levels[Levels.size() / 2u];
            const bool  Cut = Mid > Region.LowZ + 0.4f && Mid < Region.HighZ - 0.4f && Random.NextChance(0.7f);
            const float Z1  = Cut ? Mid - 0.002f : Region.HighZ;
            Fix("Plywood panel", StockCategory::Plywood, WallBlock(Specification, WallIndex, U0, U0 + Run - 0.006f, Region.LowZ + Random.NextUnit() * 0.02f, Z1, 0.0f, 0.012f, true), Palette.DrawPainted(Random, FinishCategory::Plywood), Random.NextSigned() * 0.003f);
            if (Cut) Fix("Plywood panel", StockCategory::Plywood, WallBlock(Specification, WallIndex, U0, U0 + Run - 0.006f, Mid + 0.002f, Region.HighZ, 0.0f, 0.012f, true), Palette.DrawPainted(Random, FinishCategory::Plywood), Random.NextSigned() * 0.003f);
        }
    }

    void FixPallets(const FaceRegion& Region)
    {
        // 📝 Dismantled pallets: 40 mm stringers spiked to the girts, then 95 mm deck slats at the original pallet gaps
        ConstructionRandom& Random  = Assembly.Random;
        const float         Run     = Region.HighU - Region.LowU;
        const int           Strings = std::max(2, static_cast<int>(Run / 0.55f) + 1);
        for (int Index = 0; Index < Strings; ++Index)
        {
            const float U = Region.LowU + (Run - 0.05f) * static_cast<float>(Index) / static_cast<float>(Strings - 1);
            Fix("Pallet stringer", StockCategory::PalletBoard, WallBlock(Specification, WallIndex, U, U + 0.05f, Region.LowZ, Region.HighZ, 0.0f, 0.035f, true), Palette.DrawTimber(Random), 0.0f);
        }
        for (float Z = Region.LowZ + 0.01f; Z < Region.HighZ - 0.06f;)
        {
            const float Rise = std::min(0.095f, Region.HighZ - Z);
            if (!Random.NextChance(0.05f)) Fix("Pallet slat", StockCategory::PalletBoard, WallBlock(Specification, WallIndex, Region.LowU, Region.HighU, Z, Z + Rise, 0.0f, 0.018f), Palette.DrawTimber(Random), 0.0f);
            Z += Rise + Random.NextBetween(0.018f, 0.045f);
        }
    }

    void FixMembrane(const FaceRegion& Region)
    {
        ConstructionRandom& Random = Assembly.Random;
        LooseSheetEntry     Sheet  {};
        const std::array<SheetCategory, 4> Choices { SheetCategory::WovenTarpaulin, SheetCategory::BlackPolythene, SheetCategory::ClearPolythene, SheetCategory::WovenSack };
        const std::array<Axis3D, 4> Pigments { Axis3D{ 0.02f, 0.13f, 0.48f }, Axis3D{ 0.02f, 0.02f, 0.022f }, Axis3D{ 0.62f, 0.66f, 0.66f }, Axis3D{ 0.55f, 0.53f, 0.46f } };
        const uint32_t Pick = Random.NextBits() % 4u;
        Sheet.Category   = Choices[Pick];
        Sheet.Pigment    = Pigments[Pick];
        Sheet.Duty       = SheetDuty::WallCover;
        Sheet.Slack      = Random.NextBetween(0.02f, 0.045f);
        Sheet.CellSize   = 0.08f;
        Sheet.Weathering = Random.NextBetween(0.3f, 0.7f);
        Sheet.Corner     = LocateOnWall(Specification, WallIndex, Region.LowU + 0.005f, Region.LowZ + 0.03f, 0.0f);
        Sheet.AlongA     = ResolveWallAxes(Specification, WallIndex).Along * (Region.HighU - Region.LowU - 0.01f);
        Sheet.AlongB     = { 0.0f, 0.0f, Region.HighZ - Region.LowZ - 0.04f };
        const auto Clamp = [&](OrientedBlock Block)
        {
            if (!Assembly.RestUpon(Block, { Group }, PlasticThickness)) return;
            Sheet.Anchors.push_back({ AnchorCategory::Batten, static_cast<int32_t>(Assembly.Admit("Batten", StockCategory::Plank, LoadDuty::Cladding, Block, Group, Palette.DrawTimber(Random))), {} });
        };
        Clamp(WallBlock(Specification, WallIndex, Region.LowU, Region.HighU, Region.HighZ - 0.06f, Region.HighZ - 0.02f, 0.0f, 0.016f));
        Clamp(WallBlock(Specification, WallIndex, Region.LowU, Region.HighU - 0.02f, Region.LowZ + 0.06f, Region.LowZ + 0.10f, 0.0f, 0.016f));
        if (Region.HighZ - Region.LowZ > 1.4f && Levels.size() > 2u)
        {
            const float Level = Levels[Levels.size() / 2u];
            if (Level > Region.LowZ + 0.4f && Level < Region.HighZ - 0.4f) Clamp(WallBlock(Specification, WallIndex, Region.LowU + 0.02f, Region.HighU, Level - 0.02f, Level + 0.02f, 0.0f, 0.016f));
        }
        if (Random.NextChance(0.6f)) Sheet.Tears.push_back({ Random.NextBetween(0.25f, 0.75f), Random.NextBetween(0.2f, 0.4f), Random.NextChance(0.5f) ? 0.0f : 1.57f, Random.NextBetween(0.3f, 0.55f), 0.0f });
        if (Sheet.Anchors.size() >= 2u) Assembly.AdmitSheet(std::string("Wall membrane, ") + DescribeSheet(Sheet.Category), Sheet);
    }

    void Cover(const FaceRegion& Region, CladdingCategory Category)
    {
        if (Region.HighU - Region.LowU < 0.05f || Region.HighZ - Region.LowZ < 0.05f) return;
        switch (Category)
        {
            case CladdingCategory::CorrugatedTiers:  FixCorrugated(Region, false, false); break;
            case CladdingCategory::BoxRibTall:       FixCorrugated(Region, true, false); break;
            case CladdingCategory::MixedPatchwork:   FixCorrugated(Region, false, true); break;
            case CladdingCategory::HorizontalPlanks: FixPlanks(Region); break;
            case CladdingCategory::VerticalBoards:   FixBoards(Region); break;
            case CladdingCategory::PlywoodPanels:    FixPanels(Region); break;
            case CladdingCategory::PalletSlats:      FixPallets(Region); break;
            case CladdingCategory::PlasticMembrane:  Region.HighU - Region.LowU > 0.45f && Region.HighZ - Region.LowZ > 0.6f ? FixMembrane(Region) : FixPlanks(Region); break;
            case CladdingCategory::Vacant:           break;
        }
    }

    // Nail an odd piece over a leaking or broken area.
    void Patch(const FaceRegion& Region)
    {
        ConstructionRandom& Random = Assembly.Random;
        const float         Run    = Random.NextBetween(0.28f, 0.62f);
        const float         Rise   = Random.NextBetween(0.25f, 0.7f);
        if (Region.HighU - Region.LowU < Run + 0.1f || Region.HighZ - Region.LowZ < Rise + 0.1f) return;
        const float U    = Random.NextBetween(Region.LowU + 0.05f, Region.HighU - Run - 0.05f);
        const float Z    = Random.NextBetween(Region.LowZ + 0.05f, Region.HighZ - Rise - 0.05f);
        const float Skew = Random.NextSigned() * 0.06f;
        const float Pick = Random.NextUnit();
        if (Pick < 0.5f)      Fix("Corrugated patch", StockCategory::CorrugatedSheet, WallBlock(Specification, WallIndex, U, U + Run, Z, Z + Rise, 0.0f, 0.018f, true), Palette.DrawMetal(Random), Skew, 0.09f);
        else if (Pick < 0.8f) Fix("Plywood patch", StockCategory::Plywood, WallBlock(Specification, WallIndex, U, U + Run, Z, Z + Rise, 0.0f, 0.012f, true), Palette.DrawPainted(Random, FinishCategory::Plywood), Skew, 0.09f);
        else                  Fix("Tin patch", StockCategory::FlatSheet, WallBlock(Specification, WallIndex, U, U + Run, Z, Z + Rise * 0.6f, 0.0f, 0.007f, true), Palette.DrawPainted(Random, FinishCategory::PaintedMetal), Skew, 0.09f);
    }
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    DOORS AND WINDOWS
//------------------------------------------------------------------------------------------------------------------------

void FurnishOpening(CladdingBrush& Brush, const OpeningSpecification& Opening)
{
    BuildingAssembly&             Assembly = Brush.Assembly;
    const EnclosureSpecification& Host     = Brush.Specification;
    ConstructionRandom&           Random   = Assembly.Random;
    const uint32_t Wall = Brush.WallIndex;
    const float    A    = Opening.Offset;
    const float    B    = Opening.Offset + Opening.Width;
    const float    Z0   = Opening.Sill + (DoorCondition(Opening.Category) ? 0.015f : 0.0f);
    const float    Z1   = Opening.Head;
    const Axis3D   Out  = ResolveWallAxes(Host, Wall).Out;
    const Axis3D   Eye  = NormalizeAxis(Out + ResolveWallAxes(Host, Wall).Along * 0.45f + Axis3D{ 0, 0, 0.15f });
    const Axis3D   Spot = LocateOnWall(Host, Wall, (A + B) * 0.5f, (Z0 + Z1) * 0.5f, 0.0f);

    const auto SurroundOpening = [&](float Breadth)
    {
        const StockAppearance Coat = Brush.Palette.DrawPainted(Random, FinishCategory::PaintedTimber);
        Assembly.Admit("Window stile", StockCategory::SawnTimber, LoadDuty::Fitting, WallBlock(Host, Wall, A, A + Breadth, Z0, Z1, -0.05f, 0.0f, true), Brush.Group, Coat);
        Assembly.Admit("Window stile", StockCategory::SawnTimber, LoadDuty::Fitting, WallBlock(Host, Wall, B - Breadth, B, Z0, Z1, -0.05f, 0.0f, true), Brush.Group, Coat);
        Assembly.Admit("Window rail", StockCategory::SawnTimber, LoadDuty::Fitting, WallBlock(Host, Wall, A + Breadth, B - Breadth, Z0, Z0 + Breadth, -0.05f, 0.0f), Brush.Group, Coat);
        Assembly.Admit("Window rail", StockCategory::SawnTimber, LoadDuty::Fitting, WallBlock(Host, Wall, A + Breadth, B - Breadth, Z1 - Breadth, Z1, -0.05f, 0.0f), Brush.Group, Coat);
        return Coat;
    };
    const auto HangSheet = [&](SheetDuty Duty, SheetCategory Category, Axis3D Pigment, float LowZ, float HighZ, float Side, bool LowerBatten)
    {
        LooseSheetEntry Sheet {};
        Sheet.Category = Category;
        Sheet.Duty     = Duty;
        Sheet.Pigment  = Pigment;
        Sheet.Slack    = Duty == SheetDuty::DoorCurtain ? 0.02f : 0.035f;
        Sheet.CellSize = 0.055f;
        OrientedBlock Head = WallBlock(Host, Wall, A - Side, B + Side, HighZ - 0.05f, HighZ - 0.01f, 0.0f, 0.016f);
        if (!Assembly.RestUpon(Head, { Brush.Group }, PlasticThickness)) return;
        const float Plane = EvaluateDot(Head.Centre - ResolveWallAxes(Host, Wall).Origin, Out) - Head.Half[2] - PlasticThickness;
        Sheet.Anchors.push_back({ AnchorCategory::Batten, static_cast<int32_t>(Assembly.Admit("Batten", StockCategory::Plank, LoadDuty::Cladding, Head, Brush.Group, Brush.Palette.DrawTimber(Random))), {} });
        if (LowerBatten)
        {
            OrientedBlock Foot = WallBlock(Host, Wall, A - Side, B + Side, LowZ + 0.01f, LowZ + 0.05f, 0.0f, 0.016f);
            if (Assembly.RestUpon(Foot, { Brush.Group }, PlasticThickness))
            {
                Sheet.Anchors.push_back({ AnchorCategory::Batten, static_cast<int32_t>(Assembly.Admit("Batten", StockCategory::Plank, LoadDuty::Cladding, Foot, Brush.Group, Brush.Palette.DrawTimber(Random))), {} });
            }
        }
        else
        {
            // Two nails with cap washers near the head batten stop the curtain creeping sideways
            for (const float U : { A - Side + 0.03f, B + Side - 0.03f })
            {
                OrientedBlock Spike {};
                Spike.Centre = LocateOnWall(Host, Wall, U, HighZ - 0.12f, Plane);
                Spike.Half   = { 0.01f, 0.01f, 0.01f };
                Sheet.Anchors.push_back({ AnchorCategory::NailWasher, Sheet.Anchors.front().Component, Spike });
            }
            Sheet.Tears.push_back({ 0.5f + Random.NextSigned() * 0.1f, 0.3f, 1.57f, (HighZ - LowZ) * 1.25f, 0.0f });
        }
        Sheet.Corner = LocateOnWall(Host, Wall, A - Side, LowZ, Plane);
        Sheet.AlongA = ResolveWallAxes(Host, Wall).Along * (B - A + 2.0f * Side);
        Sheet.AlongB = { 0.0f, 0.0f, HighZ - LowZ };
        Sheet.Weathering = Random.NextBetween(0.25f, 0.6f);
        Assembly.AdmitSheet(std::string(Duty == SheetDuty::DoorCurtain ? "Door curtain, " : "Window cover, ") + DescribeSheet(Category), Sheet);
    };

    switch (Opening.Category)
    {
        case OpeningCategory::PanelDoor:
        {
            const uint32_t Leaf = Assembly.Admit("Salvaged panel door", StockCategory::DoorLeaf, LoadDuty::Fitting, WallBlock(Host, Wall, A, B - 0.012f, Z0, Z1 - 0.012f, -0.045f, -0.007f, true), Brush.Group, Brush.Palette.DrawPainted(Random, FinishCategory::PaintedTimber));
            Assembly.AppendDecoration(Leaf, { { 0.45f, 0.36f, 0.16f }, FinishCategory::Galvanised, 0.3f }, [&](BuildingSurface& Surface)
            {
                AuthorCoil(Surface, Assembly.ActiveVolume().Placement.SeatPoint(LocateOnWall(Host, Wall, B - 0.07f, 1.0f, 0.008f)), Assembly.ActiveVolume().Placement.RotateForward(Out), 0.012f, 0.006f, 2u);
            });
            Assembly.AppendInspection("Salvaged door", "Stile-and-rail leaf with recessed panels, hung in a studded opening", Spot, Eye, 2.3f);
            break;
        }
        case OpeningCategory::PlankDoor:
        {
            const int   Count = 4 + static_cast<int>(Random.NextBits() % 3u);
            const float Run   = (B - A - 0.012f) / static_cast<float>(Count);
            const StockAppearance Coat = Brush.Palette.DrawPainted(Random, FinishCategory::PaintedTimber);
            for (int Index = 0; Index < Count; ++Index)
            {
                const float U = A + Run * static_cast<float>(Index);
                Assembly.Admit("Door plank", StockCategory::Plank, LoadDuty::Fitting, WallBlock(Host, Wall, U, U + Run - (Index + 1 < Count ? 0.004f : 0.0f), Z0 + Random.NextUnit() * 0.03f, Z1 - 0.01f - Random.NextUnit() * 0.02f, -0.032f, -0.01f, true), Brush.Group, Random.NextChance(0.75f) ? Coat : Brush.Palette.DrawTimber(Random));
            }
            for (const float Height : { 0.25f, 0.95f, 1.6f })
            {
                if (Height + 0.1f > Z1) continue;
                Assembly.Admit("Door ledge", StockCategory::Plank, LoadDuty::Fitting, WallBlock(Host, Wall, A + 0.03f, B - 0.04f, Height, Height + 0.09f, -0.01f, 0.012f), Brush.Group, Brush.Palette.DrawTimber(Random));
            }
            Assembly.AppendInspection("Ledged plank door", "Loose planks held together by three nailed ledges", Spot, Eye, 2.3f);
            break;
        }
        case OpeningCategory::MetalDoor:
        {
            const StockAppearance Coat = Brush.Palette.DrawMetal(Random);
            Assembly.Admit("Door stile", StockCategory::SawnTimber, LoadDuty::Fitting, WallBlock(Host, Wall, A, A + 0.05f, Z0, Z1 - 0.012f, -0.05f, -0.018f, true), Brush.Group, Brush.Palette.DrawTimber(Random));
            Assembly.Admit("Door stile", StockCategory::SawnTimber, LoadDuty::Fitting, WallBlock(Host, Wall, B - 0.062f, B - 0.012f, Z0, Z1 - 0.012f, -0.05f, -0.018f, true), Brush.Group, Brush.Palette.DrawTimber(Random));
            Assembly.Admit("Corrugated door", StockCategory::CorrugatedSheet, LoadDuty::Cladding, WallBlock(Host, Wall, A + 0.004f, B - 0.016f, Z0, Z1 - 0.012f, -0.018f, 0.0f, true), Brush.Group, Coat);
            Assembly.AppendInspection("Corrugated door", "One roofing sheet nailed to two stiles", Spot, Eye, 2.3f);
            break;
        }
        case OpeningCategory::PlasticCurtain:
        {
            const float Pick = Random.NextUnit();
            const SheetCategory Category = Pick < 0.4f ? SheetCategory::WovenSack : (Pick < 0.75f ? SheetCategory::WovenTarpaulin : SheetCategory::ClearPolythene);
            const std::array<Axis3D, 3> Pigments { Axis3D{ 0.60f, 0.12f, 0.03f }, Axis3D{ 0.03f, 0.24f, 0.14f }, Axis3D{ 0.02f, 0.14f, 0.5f } };
            HangSheet(SheetDuty::DoorCurtain, Category, Category == SheetCategory::ClearPolythene ? Axis3D{ 0.62f, 0.67f, 0.66f } : (Category == SheetCategory::WovenSack ? Axis3D{ 0.58f, 0.55f, 0.48f } : Pigments[Random.NextBits() % 3u]), 0.07f, Z1 + 0.10f, 0.05f, false);
            Assembly.AppendInspection("Plastic door", "Curtain clamped by one batten, slit so people can pass, free to swing in the wind", Spot, Eye, 2.4f);
            break;
        }
        case OpeningCategory::GlazedWindow:
        {
            const StockAppearance Coat = SurroundOpening(0.045f);
            Assembly.Admit("Window glass", StockCategory::Glazing, LoadDuty::Fitting, WallBlock(Host, Wall, A + 0.045f, B - 0.045f, Z0 + 0.045f, Z1 - 0.045f, -0.034f, -0.030f), Brush.Group, { { 0.10f, 0.14f, 0.15f }, FinishCategory::Glass, 0.4f });
            const float Middle = (A + B) * 0.5f;
            const float Cross  = Blend(Z0, Z1, 0.55f);
            Assembly.Admit("Glazing bar", StockCategory::SawnTimber, LoadDuty::Fitting, WallBlock(Host, Wall, Middle - 0.012f, Middle + 0.012f, Z0 + 0.045f, Z1 - 0.045f, -0.030f, -0.008f, true), Brush.Group, Coat);
            Assembly.Admit("Glazing bar", StockCategory::SawnTimber, LoadDuty::Fitting, WallBlock(Host, Wall, A + 0.045f, Middle - 0.012f, Cross - 0.011f, Cross + 0.011f, -0.030f, -0.008f), Brush.Group, Coat);
            Assembly.Admit("Glazing bar", StockCategory::SawnTimber, LoadDuty::Fitting, WallBlock(Host, Wall, Middle + 0.012f, B - 0.045f, Cross - 0.011f, Cross + 0.011f, -0.030f, -0.008f), Brush.Group, Coat);
            break;
        }
        case OpeningCategory::PlasticWindow:
        {
            SurroundOpening(0.04f);
            HangSheet(SheetDuty::WindowCover, SheetCategory::ClearPolythene, { 0.60f, 0.65f, 0.64f }, Z0 - 0.07f, Z1 + 0.07f, 0.06f, true);
            Assembly.AppendInspection("Temporary window", "Clear polythene clamped above and below a glassless sash", Spot, Eye, 1.7f);
            break;
        }
        case OpeningCategory::BarredVoid:
        {
            SurroundOpening(0.04f);
            const int Count = std::max(3, static_cast<int>((B - A) / 0.13f));
            for (int Index = 1; Index < Count; ++Index)
            {
                const float U = Blend(A + 0.04f, B - 0.04f, static_cast<float>(Index) / static_cast<float>(Count));
                Assembly.Admit("Reinforcing bar", StockCategory::Rod, LoadDuty::Fitting, WallBlock(Host, Wall, U - 0.006f, U + 0.006f, Z0 + 0.04f, Z1 - 0.04f, -0.031f, -0.019f, true), Brush.Group, { { 0.12f, 0.06f, 0.035f }, FinishCategory::Galvanised, 0.95f });
            }
            break;
        }
        case OpeningCategory::ServingHatch:
        {
            // 📝 Counter board on the sill; a plywood flap is held level by two sticks standing on the counter
            Assembly.Admit("Counter board", StockCategory::Plank, LoadDuty::Span, WallBlock(Host, Wall, A, B, Z0, Z0 + 0.028f, -0.06f, 0.34f), Brush.Group, Brush.Palette.DrawPainted(Random, FinishCategory::PaintedTimber));
            for (const float U : { A + 0.02f, B - 0.05f })
            {
                Assembly.Admit("Flap prop", StockCategory::SawnTimber, LoadDuty::Upright, WallBlock(Host, Wall, U, U + 0.03f, Z0 + 0.028f, Z1 - 0.012f, 0.28f, 0.31f, true), Brush.Group, Brush.Palette.DrawTimber(Random));
            }
            Assembly.Admit("Hatch flap", StockCategory::Plywood, LoadDuty::Cladding, WallBlock(Host, Wall, A, B, Z1 - 0.012f, Z1, -0.02f, 0.52f), Brush.Group, Brush.Palette.DrawPainted(Random, FinishCategory::Plywood));
            Assembly.AppendInspection("Serving hatch", "Counter on the sill rail; the flap stands on two props", LocateOnWall(Host, Wall, (A + B) * 0.5f, (Z0 + Z1) * 0.5f, 0.2f), Eye, 2.1f);
            break;
        }
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                        ENCLOSURE
//------------------------------------------------------------------------------------------------------------------------

EnclosureOutcome ConstructEnclosure(BuildingAssembly& Assembly, const EnclosureSpecification& Specification, const MaterialPalette& Palette)
{
    EnclosureOutcome    Outcome {};
    ConstructionRandom& Random   = Assembly.Random;
    const float         H        = Specification.PlateHeight;
    const float         S        = Specification.PostBreadth;
    const bool          Masonry  = Specification.Masonry != MasonryCategory::Vacant && Specification.MasonryHeight > 0.0f;
    const bool          FullMasonry = Masonry && Specification.MasonryHeight > H - Specification.PlateDepth - 0.05f;
    const float         Foot     = Masonry ? Specification.MasonryHeight + SoleDepth : 0.0f;
    const StockCategory PostStock = Specification.PoleCondition ? StockCategory::Pole : StockCategory::SawnTimber;
    Outcome.PlateTop = H;
    for (uint32_t& Group : Outcome.WallGroups) Group = Assembly.IssueGroup();
    Outcome.DeckGroup = Assembly.IssueGroup();

    if (Specification.GroundedCondition)
    {
        const float Inset = std::max(S, Masonry ? ResolveMasonry(Specification.Masonry).Breadth : 0.0f) + 0.004f;
        Assembly.Admit("Cement floor screed", StockCategory::Slab, LoadDuty::Masonry, SpanBlock({ Inset, Inset, -0.01f }, { Specification.Width - Inset, Specification.Depth - Inset, 0.012f }), Outcome.DeckGroup, { { 0.27f, 0.25f, 0.22f }, FinishCategory::Concrete, 0.6f });
    }
    for (uint32_t WallIndex = 0u; WallIndex < 4u; ++WallIndex)
    {
        const WallSpecification& Wall   = Specification.Walls[WallIndex];
        const uint32_t           Group  = Outcome.WallGroups[WallIndex];
        const float              Length = ResolveWallLength(Specification, WallIndex);
        const bool               SideCondition = (WallIndex & 1u) != 0u;
        if (Masonry) LayMasonryWall(Assembly, Specification, WallIndex, Group, Palette);

        // ① Verticals: corner posts belong to the front and back walls; jambs flank every opening
        struct Upright { float Low = 0.0f; float High = 0.0f; };
        std::vector<Upright> Uprights { { 0.0f, S }, { Length - S, Length } };
        for (const OpeningSpecification& Opening : Wall.Openings)
        {
            Uprights.push_back({ Opening.Offset - JambBreadth, Opening.Offset });
            Uprights.push_back({ Opening.Offset + Opening.Width, Opening.Offset + Opening.Width + JambBreadth });
        }
        std::sort(Uprights.begin(), Uprights.end(), [](const Upright& P, const Upright& Q) { return P.Low < Q.Low; });
        for (size_t Index = 0u; Index + 1u < Uprights.size(); ++Index)
        {
            const float Clear = Uprights[Index + 1u].Low - Uprights[Index].High;
            const bool  OpeningBay = std::any_of(Wall.Openings.begin(), Wall.Openings.end(), [&](const OpeningSpecification& Opening) { return std::fabs(Opening.Offset - Uprights[Index].High) < 0.01f; });
            if (Clear < Specification.UprightSpacing || OpeningBay) continue;
            const float Middle = (Uprights[Index].High + Uprights[Index + 1u].Low) * 0.5f + Random.NextSigned() * 0.08f;
            Uprights.insert(Uprights.begin() + static_cast<std::ptrdiff_t>(Index) + 1, { Middle - S * 0.5f, Middle + S * 0.5f });
            ++Index;
        }
        const auto JambCondition = [&](const Upright& Entry)
        {
            return std::any_of(Wall.Openings.begin(), Wall.Openings.end(), [&](const OpeningSpecification& Opening)
            {
                return std::fabs(Entry.High - Opening.Offset) < 0.004f || std::fabs(Entry.Low - Opening.Offset - Opening.Width) < 0.004f;
            });
        };
        for (size_t Index = 0u; Index < Uprights.size(); ++Index)
        {
            const bool Corner = Index == 0u || Index + 1u == Uprights.size();
            if (Corner && SideCondition) continue;
            const bool  Jamb = JambCondition(Uprights[Index]);
            const float Head = FullMasonry ? Specification.MasonryHeight : H - Specification.PlateDepth;
            if (FullMasonry && !Jamb) continue;
            if (FullMasonry)
            {
                // Openings in masonry are lined with a short timber jamb from sill to head
                for (const OpeningSpecification& Opening : Wall.Openings)
                {
                    if (std::fabs(Uprights[Index].High - Opening.Offset) > 0.004f && std::fabs(Uprights[Index].Low - Opening.Offset - Opening.Width) > 0.004f) continue;
                    const float Top = std::min(Head, std::ceil(Opening.Head / ResolveMasonry(Specification.Masonry).Course - 0.02f) * ResolveMasonry(Specification.Masonry).Course);
                    Assembly.Admit("Door lining", StockCategory::SawnTimber, LoadDuty::Upright, WallBlock(Specification, WallIndex, Uprights[Index].Low, Uprights[Index].High, Opening.Sill > 0.05f ? Opening.Sill : (Specification.GroundedCondition ? -0.1f : 0.0f), Top, -S, 0.0f, true), Group, Palette.DrawTimber(Random));
                }
                continue;
            }
            bool DoorJamb = false;
            for (const OpeningSpecification& Opening : Wall.Openings)
            {
                if (DoorCondition(Opening.Category) && (std::fabs(Uprights[Index].High - Opening.Offset) < 0.004f || std::fabs(Uprights[Index].Low - Opening.Offset - Opening.Width) < 0.004f)) DoorJamb = true;
            }
            float Base = Masonry ? Foot : (Specification.GroundedCondition ? (Jamb ? -0.15f : -0.40f) : 0.0f);
            if (DoorJamb) Base = Specification.GroundedCondition ? -0.15f : 0.0f;
            Assembly.Admit(Jamb ? "Jamb stud" : (Corner ? "Corner post" : "Wall post"), Jamb ? StockCategory::SawnTimber : PostStock, LoadDuty::Upright,
                WallBlock(Specification, WallIndex, Uprights[Index].Low, Uprights[Index].High, Base, Head, -S, 0.0f, true), Group, Palette.DrawTimber(Random));
        }

        // ② Wall plate, sole plate and girts
        const float PlateLow = FullMasonry ? Specification.MasonryHeight : H - Specification.PlateDepth;
        Assembly.Admit("Wall plate", StockCategory::SawnTimber, LoadDuty::Span, WallBlock(Specification, WallIndex, SideCondition ? S : 0.0f, SideCondition ? Length - S : Length, PlateLow, H, -S, 0.0f), Group, Palette.DrawTimber(Random));
        CladdingBrush Brush { Assembly, Specification, Palette, WallIndex, Group, {} };
        if (!FullMasonry)
        {
            if (Masonry)
            {
                float U = SideCondition ? S : 0.0f;
                const float Finish = SideCondition ? Length - S : Length;
                std::vector<OpeningSpecification> Doors {};
                for (const OpeningSpecification& Opening : Wall.Openings) if (DoorCondition(Opening.Category)) Doors.push_back(Opening);
                std::sort(Doors.begin(), Doors.end(), [](const auto& P, const auto& Q) { return P.Offset < Q.Offset; });
                for (const OpeningSpecification& Door : Doors)
                {
                    if (Door.Offset - JambBreadth - U > 0.05f) Assembly.Admit("Sole plate", StockCategory::SawnTimber, LoadDuty::Span, WallBlock(Specification, WallIndex, U, Door.Offset - JambBreadth, Specification.MasonryHeight, Foot, -S, 0.0f), Group, Palette.DrawTimber(Random));
                    U = Door.Offset + Door.Width + JambBreadth;
                }
                if (Finish - U > 0.05f) Assembly.Admit("Sole plate", StockCategory::SawnTimber, LoadDuty::Span, WallBlock(Specification, WallIndex, U, Finish, Specification.MasonryHeight, Foot, -S, 0.0f), Group, Palette.DrawTimber(Random));
            }
            const float FirstLevel = Foot + 0.09f;
            const float FinalLevel = H - Specification.PlateDepth - 0.10f;
            const int   Rows       = std::max(2, static_cast<int>((FinalLevel - FirstLevel) / 0.62f + 0.5f));
            for (int Row = 0; Row < Rows; ++Row) Brush.Levels.push_back(Blend(FirstLevel, FinalLevel - (FinalLevel - FirstLevel) / static_cast<float>(Rows), static_cast<float>(Row) / static_cast<float>(Rows - 1)));
            for (size_t Index = 0u; Index + 1u < Uprights.size(); ++Index)
            {
                const float U0 = Uprights[Index].High;
                const float U1 = Uprights[Index + 1u].Low;
                if (U1 - U0 < 0.03f) continue;
                const OpeningSpecification* Within = nullptr;
                for (const OpeningSpecification& Opening : Wall.Openings) if (std::fabs(Opening.Offset - U0) < 0.004f) Within = &Opening;
                if (Within != nullptr)
                {
                    if (Within->Head + 0.06f < H - Specification.PlateDepth) Assembly.Admit("Opening header", StockCategory::SawnTimber, LoadDuty::Span, WallBlock(Specification, WallIndex, U0, U1, Within->Head, Within->Head + 0.06f, -S, 0.0f), Group, Palette.DrawTimber(Random));
                    if (Within->Sill > Foot + 0.06f) Assembly.Admit("Sill rail", StockCategory::SawnTimber, LoadDuty::Span, WallBlock(Specification, WallIndex, U0, U1, Within->Sill - 0.05f, Within->Sill, -S, 0.0f), Group, Palette.DrawTimber(Random));
                }
                for (const float Level : Brush.Levels)
                {
                    const float Drift = Random.NextSigned() * 0.012f;
                    const float Z0    = Level + Drift - 0.036f;
                    const float Z1    = Level + Drift + 0.036f;
                    if (Within != nullptr && Z1 > Within->Sill - 0.055f && Z0 < Within->Head + 0.065f) continue;
                    if (Z0 < Foot + 0.002f) continue;
                    Assembly.Admit("Girt", StockCategory::SawnTimber, LoadDuty::Span, WallBlock(Specification, WallIndex, U0, U1, Z0, Z1, -GirtDepth, 0.0f), Group, Palette.DrawTimber(Random));
                }
            }

            // ③ Cladding regions: full strips between openings, plus the areas above and below each opening
            const float Lap    = SideCondition ? -0.018f : 0.034f;
            const float Bottom = Masonry ? Foot - SoleDepth + 0.006f : (Specification.GroundedCondition ? 0.01f : 0.004f);
            const float Top    = SideCondition ? H + Specification.SideRise - 0.004f : H - 0.004f;
            std::vector<OpeningSpecification> Sorted = Wall.Openings;
            std::sort(Sorted.begin(), Sorted.end(), [](const auto& P, const auto& Q) { return P.Offset < Q.Offset; });
            std::vector<FaceRegion> Regions {};
            float Cursor = -Lap;
            for (const OpeningSpecification& Opening : Sorted)
            {
                const float A = Opening.Offset - ClearJamb;
                const float B = Opening.Offset + Opening.Width + ClearJamb;
                Regions.push_back({ Cursor, A, Bottom, Top });
                Regions.push_back({ A, B, Opening.Head + 0.004f, Top });
                if (Opening.Sill > Bottom + 0.15f) Regions.push_back({ A, B, Bottom, Opening.Sill - 0.004f });
                Cursor = B;
            }
            Regions.push_back({ Cursor, Length + Lap, Bottom, Top });
            for (const FaceRegion& Region : Regions) Brush.Cover(Region, Wall.Cladding);
            for (uint32_t Index = 0u; Index < Wall.PatchCount && Wall.Cladding != CladdingCategory::Vacant && Wall.Cladding != CladdingCategory::PlasticMembrane; ++Index)
            {
                Brush.Patch(Regions[Random.NextBits() % Regions.size()]);
            }
        }
        for (const OpeningSpecification& Opening : Wall.Openings) FurnishOpening(Brush, Opening);
    }
    return Outcome;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                           ROOF
//------------------------------------------------------------------------------------------------------------------------

RoofOutcome ConstructRoof(BuildingAssembly& Assembly, const EnclosureSpecification& Enclosure, const RoofSpecification& Specification, const MaterialPalette& Palette)
{
    ConstructionRandom& Random = Assembly.Random;
    const float W      = Enclosure.Width;
    const float D      = Enclosure.Depth;
    const float H      = Enclosure.PlateHeight;
    const float S      = Enclosure.PostBreadth;
    const float Rise   = Specification.RafterDepth;
    const float PurlinDepth = 0.05f;
    const uint32_t Structure = Assembly.IssueGroup();
    RoofOutcome Outcome {};
    Outcome.Group = Assembly.IssueGroup();
    Outcome.LowX  = -Specification.SideOverhang;
    Outcome.HighX = W + Specification.SideOverhang;
    Outcome.LowY  = -Specification.FrontOverhang;
    Outcome.HighY = D + Specification.BackOverhang;
    Outcome.RidgeCondition = Specification.RidgeCondition;
    Outcome.RidgeY         = D * 0.5f;

    // ① A middle beam on a prop shortens the rafter span; ridge roofs always need one
    if (D > 2.3f || Specification.RidgeCondition)
    {
        const float BeamLow = H - (Enclosure.Masonry != MasonryCategory::Vacant && Enclosure.MasonryHeight > H - 0.15f ? 0.075f : 0.10f);
        Assembly.Admit(Specification.RidgeCondition ? "Ridge beam" : "Middle beam", StockCategory::SawnTimber, LoadDuty::Span, SpanBlock({ S, D * 0.5f - 0.035f, BeamLow }, { W - S, D * 0.5f + 0.035f, H }), Structure, Palette.DrawTimber(Random));
        const float PropX = W * Random.NextBetween(0.42f, 0.58f);
        const float Base  = Enclosure.GroundedCondition ? 0.012f : 0.0f;
        Assembly.Admit("Inner prop", StockCategory::Pole, LoadDuty::Upright, SpanBlock({ PropX - 0.04f, D * 0.5f - 0.04f, Base }, { PropX + 0.04f, D * 0.5f + 0.04f, BeamLow }, 2), Structure, Palette.DrawTimber(Random));
    }

    // ② Rafters bear on the plates; purlins bear on the rafters
    const int Rafters = std::max(3, static_cast<int>(W / 0.95f + 1.5f));
    for (int Index = 0; Index < Rafters; ++Index)
    {
        const float X = (W - 0.05f) * static_cast<float>(Index) / static_cast<float>(Rafters - 1);
        const auto  Lay = [&](float Y0, float Y1)
        {
            Assembly.Admit("Rafter", StockCategory::SawnTimber, LoadDuty::Span, SpanBlock({ X, Y0, H }, { X + 0.05f, Y1, H + Rise }, 1), Structure, Palette.DrawTimber(Random), 0.02f);
        };
        const float Front = Outcome.LowY + 0.05f + Random.NextUnit() * 0.05f;
        const float Back  = Outcome.HighY - 0.05f - Random.NextUnit() * 0.05f;
        if (Specification.RidgeCondition) { Lay(Front, D * 0.5f); Lay(D * 0.5f, Back); }
        else                              Lay(Front, Back);
    }
    const bool  Poles = Specification.Category == RoofCategory::PlasticOverPoles;
    const float Deck  = H + Rise;
    std::vector<float> PurlinLines {};
    const auto LayPurlins = [&](float Y0, float Y1)
    {
        const int Count = std::max(2, static_cast<int>((Y1 - Y0) / (Poles ? 0.52f : 0.68f) + 1.5f));
        for (int Index = 0; Index < Count; ++Index)
        {
            const float Y = Blend(Y0, Y1 - 0.05f, static_cast<float>(Index) / static_cast<float>(Count - 1));
            PurlinLines.push_back(Y + 0.025f);
            Assembly.Admit(Poles ? "Roof pole" : "Purlin", Poles ? StockCategory::Pole : StockCategory::SawnTimber, LoadDuty::Span,
                SpanBlock({ Outcome.LowX + 0.03f + Random.NextUnit() * 0.05f, Y, Deck }, { Outcome.HighX - 0.03f - Random.NextUnit() * 0.05f, Y + 0.05f, Deck + PurlinDepth }), Outcome.Group, Palette.DrawTimber(Random), 0.03f);
        }
    };
    if (Specification.RidgeCondition) { LayPurlins(Outcome.LowY + 0.07f, D * 0.5f - 0.02f); LayPurlins(D * 0.5f + 0.02f, Outcome.HighY - 0.07f); }
    else                              LayPurlins(Outcome.LowY + 0.07f, Outcome.HighY - 0.07f);
    Outcome.Top = Deck + PurlinDepth;
    if (Poles) return Outcome;

    // ③ Sheets: even columns first, odd columns lapped over them; long slopes are covered in two lapped lengths
    const float Thick  = Specification.Category == RoofCategory::BoxRib ? 0.026f : 0.018f;
    const StockAppearance Uniform = Palette.DrawPainted(Random, FinishCategory::PaintedMetal);
    const auto CoverSlope = [&](float Y0, float Y1)
    {
        const float Run   = Outcome.HighX - Outcome.LowX;
        const int   Count = std::max(2, static_cast<int>(Run / Random.NextBetween(0.62f, 0.78f) + 0.5f));
        for (int Parity = 0; Parity < 2; ++Parity)
        {
            for (int Column = Parity; Column < Count; Column += 2)
            {
                const float Lap = Parity == 0 ? 0.0f : 0.05f;
                const float X0  = std::max(Outcome.LowX, Outcome.LowX + Run * static_cast<float>(Column) / static_cast<float>(Count) - Lap);
                const float X1  = std::min(Outcome.HighX, Outcome.LowX + Run * static_cast<float>(Column + 1) / static_cast<float>(Count) + Lap);
                std::vector<float> Cuts { Y0 - Random.NextUnit() * 0.07f };
                if (Y1 - Y0 > 2.6f || (Specification.Category == RoofCategory::Patchwork && Y1 - Y0 > 1.7f))
                {
                    std::vector<float> Choices {};
                    for (const float Line : PurlinLines) if (Line > Y0 + 0.8f && Line < Y1 - 0.8f) Choices.push_back(Line);
                    if (!Choices.empty()) Cuts.push_back(Choices[Random.NextBits() % Choices.size()]);
                }
                Cuts.push_back(Y1 + (Specification.RidgeCondition || Specification.BackOverhang < 0.08f ? 0.0f : Random.NextUnit() * 0.07f));
                for (size_t Tier = 0u; Tier + 1u < Cuts.size(); ++Tier)
                {
                    OrientedBlock Sheet = SpanBlock({ X0, Cuts[Tier] + (Tier > 0u ? 0.002f : 0.0f), 0.0f }, { X1, Cuts[Tier + 1u] - (Tier + 2u < Cuts.size() ? 0.002f : 0.0f), Thick }, 1);
                    SkewWithinPlane(Sheet, Specification.RidgeCondition ? 0.0f : Random.NextSigned() * 0.006f);
                    if (!Assembly.RestUpon(Sheet, { Outcome.Group })) continue;
                    const uint32_t Index = Assembly.Admit(Specification.Category == RoofCategory::BoxRib ? "Box-rib roof sheet" : "Corrugated roof sheet", StockCategory::CorrugatedSheet, LoadDuty::Cladding, Sheet, Outcome.Group,
                        Specification.Category == RoofCategory::BoxRib ? Uniform : Palette.DrawMetal(Random));
                    Assembly.Components[Index].ImposedKg = 18.0f * 4.0f * Sheet.Half[0] * Sheet.Half[1]; // 📝 A person's weight spread over the sheets around them
                    Outcome.Top = std::max(Outcome.Top, Sheet.Centre.Z + Thick * 0.5f);
                }
            }
        }
    };
    if (Specification.RidgeCondition) { CoverSlope(Outcome.LowY, D * 0.5f - 0.004f); CoverSlope(D * 0.5f + 0.004f, Outcome.HighY); }
    else                              CoverSlope(Outcome.LowY, Outcome.HighY);

    // ④ Loose repair sheets on top
    for (uint32_t Index = 0u; Index < Specification.PatchCount; ++Index)
    {
        const float X = Random.NextBetween(Outcome.LowX + 0.45f, Outcome.HighX - 0.45f);
        const float Y = Specification.RidgeCondition ? Blend(Outcome.LowY, D * 0.5f, 0.5f) : Random.NextBetween(Outcome.LowY + 0.7f, Outcome.HighY - 0.7f);
        OrientedBlock Patch = SpanBlock({ X - 0.3f, Y - Random.NextBetween(0.35f, 0.55f), 0.0f }, { X + 0.3f, Y + 0.45f, 0.018f }, 1);
        SkewWithinPlane(Patch, Random.NextSigned() * 0.09f);
        if (!Assembly.RestUpon(Patch, { Outcome.Group })) continue;
        Assembly.Admit("Roof patch", StockCategory::CorrugatedSheet, LoadDuty::Cladding, Patch, Outcome.Group, Palette.DrawMetal(Random));
        Outcome.Top = std::max(Outcome.Top, Patch.Centre.Z + 0.009f);
    }
    return Outcome;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    DECKS AND SUPPORTS
//------------------------------------------------------------------------------------------------------------------------

PlatformOutcome ConstructDeck(BuildingAssembly& Assembly, float LowX, float HighX, float LowY, float HighY, float Underside, float JoistDepth, const MaterialPalette& Palette)
{
    ConstructionRandom& Random = Assembly.Random;
    const uint32_t      Joists = Assembly.IssueGroup();
    PlatformOutcome     Outcome {};
    Outcome.DeckGroup = Assembly.IssueGroup();
    Outcome.DeckTop   = Underside + JoistDepth + DeckBoard;
    // 📝 Deep joists mean another storey stands on this deck: they are thicker, closer, and doubled under the side walls
    const bool  Bearing = JoistDepth > 0.12f;
    const float Breadth = Bearing ? 0.075f : 0.055f;
    const int   Count   = std::max(3, static_cast<int>((HighX - LowX) / (Bearing ? 0.36f : 0.42f) + 1.5f));
    for (int Index = 0; Index < Count; ++Index)
    {
        const float X    = Blend(LowX + 0.02f, HighX - 0.02f - Breadth, static_cast<float>(Index) / static_cast<float>(Count - 1));
        const bool  Edge = Bearing && (Index == 0 || Index + 1 == Count);
        for (int Ply = 0; Ply < (Edge ? 2 : 1); ++Ply)
        {
            const float Shift = static_cast<float>(Ply) * Breadth * (Index == 0 ? 1.0f : -1.0f);
            Assembly.Admit("Floor joist", StockCategory::SawnTimber, LoadDuty::Span, SpanBlock({ X + Shift, LowY + 0.03f, Underside }, { X + Shift + Breadth, HighY - 0.03f, Underside + JoistDepth }, 1), Joists, Palette.DrawTimber(Random), 0.012f);
        }
    }
    for (float Y = LowY; Y < HighY - 0.04f;)
    {
        const float Run  = std::min(Random.NextBetween(0.12f, 0.2f), HighY - Y);
        const float Trim = Random.NextUnit() * 0.05f;
        const uint32_t Board = Assembly.Admit("Deck board", StockCategory::Plank, LoadDuty::Span, SpanBlock({ LowX - Trim * 0.4f, Y, Outcome.DeckTop - DeckBoard }, { HighX + Trim, Y + Run, Outcome.DeckTop }), Outcome.DeckGroup, Palette.DrawTimber(Random), 0.02f);
        Assembly.Components[Board].ImposedKg = 100.0f * Run * (HighX - LowX); // [kg] - 1 kN/m² of people and belongings
        Y += Run + Random.NextBetween(0.004f, 0.012f);
    }
    return Outcome;
}

PlatformOutcome ConstructPlatform(BuildingAssembly& Assembly, const PlatformSpecification& Specification, const MaterialPalette& Palette)
{
    ConstructionRandom& Random   = Assembly.Random;
    const uint32_t      Group    = Assembly.IssueGroup();
    const bool          Tall     = Specification.Support == SupportCategory::RoundPost || Specification.Support == SupportCategory::SawnPost;
    const float         JoistDepth  = 0.10f;
    const float         BearerDepth = Tall ? 0.165f : 0.12f;
    const float         Course   = Specification.Support == SupportCategory::BrickPier ? 0.075f : 0.19f;
    float               Seat     = Specification.Height - DeckBoard - JoistDepth - BearerDepth;
    if (!Tall) Seat = std::max(1.0f, std::floor(Seat / Course + 0.5f)) * Course;
    const float B = Specification.PostBreadth;
    const auto LocateX = [&](uint32_t Index) { return Blend(Specification.LowX + Specification.EdgeInset, Specification.HighX - Specification.EdgeInset, static_cast<float>(Index) / static_cast<float>(Specification.CountX - 1u)); };
    const auto LocateY = [&](uint32_t Index) { return Blend(Specification.LowY + Specification.EdgeInset, Specification.HighY - Specification.EdgeInset, static_cast<float>(Index) / static_cast<float>(Specification.CountY - 1u)); };

    for (uint32_t J = 0u; J < Specification.CountY; ++J)
    {
        const float Y = LocateY(J);
        for (uint32_t I = 0u; I < Specification.CountX; ++I)
        {
            const float X = LocateX(I);
            if (Tall)
            {
                Assembly.Admit(Specification.Support == SupportCategory::RoundPost ? "Stilt pole" : "Stilt post", Specification.Support == SupportCategory::RoundPost ? StockCategory::Pole : StockCategory::SawnTimber, LoadDuty::Upright,
                    SpanBlock({ X - B * 0.5f, Y - B * 0.5f, -0.6f }, { X + B * 0.5f, Y + B * 0.5f, Seat }, 2), Group, { Axis3D{ 0.22f, 0.15f, 0.09f } * Random.NextBetween(0.8f, 1.3f), FinishCategory::RawTimber, 0.75f });
                continue;
            }
            const int Courses = static_cast<int>(Seat / Course + 0.5f);
            for (int Row = 0; Row < Courses; ++Row)
            {
                const float Z0 = static_cast<float>(Row) * Course;
                if (Specification.Support == SupportCategory::BlockPier)
                {
                    OrientedBlock Unit = SpanBlock({ X - 0.195f, Y - 0.095f, Z0 }, { X + 0.195f, Y + 0.095f, Z0 + Course }, 0);
                    SkewWithinPlane(Unit, Random.NextSigned() * 0.05f);
                    Assembly.Admit("Pier block", StockCategory::ConcreteBlock, LoadDuty::Masonry, Unit, Group, { Axis3D{ 0.34f, 0.33f, 0.31f } * Random.NextBetween(0.8f, 1.2f), FinishCategory::Concrete, 0.6f });
                    continue;
                }
                // 📝 Two bricks a course, turned a quarter each time: the usual dry-stacked pier
                for (const float Side : { -1.0f, 1.0f })
                {
                    const bool    Turned = (Row & 1) != 0;
                    const Axis3D  Centre { X + (Turned ? Side * 0.058f : 0.0f), Y + (Turned ? 0.0f : Side * 0.058f), 0.0f };
                    const float   HX = Turned ? 0.053f : 0.111f;
                    const float   HY = Turned ? 0.111f : 0.053f;
                    OrientedBlock Unit = SpanBlock({ Centre.X - HX, Centre.Y - HY, Z0 }, { Centre.X + HX, Centre.Y + HY, Z0 + Course }, Turned ? 1 : 0);
                    SkewWithinPlane(Unit, Random.NextSigned() * 0.02f);
                    Assembly.Admit("Pier brick", StockCategory::Brick, LoadDuty::Masonry, Unit, Group, Palette.DrawBrick(Random));
                }
            }
        }
        Assembly.Admit("Bearer", StockCategory::SawnTimber, LoadDuty::Span, SpanBlock({ Specification.LowX + 0.02f, Y - 0.045f, Seat }, { Specification.HighX - 0.02f, Y + 0.045f, Seat + BearerDepth }), Group, { Axis3D{ 0.26f, 0.17f, 0.10f } * Random.NextBetween(0.85f, 1.2f), FinishCategory::RawTimber, 0.6f }, 0.02f);
    }

    // 📝 Ring rails sit on the outer faces. One diagonal lies on the inner face and one on the outer; inner diagonals circulate so
    //    that at every corner one arrives high and its neighbour arrives low, and nothing meets.
    if (Tall && Specification.BraceCondition)
    {
        const float X0 = LocateX(0u), X1 = LocateX(Specification.CountX - 1u), Y0 = LocateY(0u), Y1 = LocateY(Specification.CountY - 1u);
        const int   Tiers = std::max(1, static_cast<int>(Seat / Specification.TierHeight + 0.5f));
        const float Step  = (Seat - 0.12f) / static_cast<float>(Tiers);
        const std::array<std::array<Axis3D, 3>, 4> Faces {{
            { Axis3D{ X0, Y0, 0 }, Axis3D{ X1, Y0, 0 }, Axis3D{ 0, -1, 0 } }, { Axis3D{ X1, Y0, 0 }, Axis3D{ X1, Y1, 0 }, Axis3D{ 1, 0, 0 } },
            { Axis3D{ X1, Y1, 0 }, Axis3D{ X0, Y1, 0 }, Axis3D{ 0, 1, 0 } },  { Axis3D{ X0, Y1, 0 }, Axis3D{ X0, Y0, 0 }, Axis3D{ -1, 0, 0 } }
        }};
        for (int Tier = 0; Tier < Tiers; ++Tier)
        {
            const float Z0 = 0.12f + Step * static_cast<float>(Tier);
            const float Z1 = Z0 + Step;
            for (const std::array<Axis3D, 3>& Face : Faces)
            {
                const Axis3D Along = NormalizeAxis(Face[1] - Face[0]);
                const auto   Fix   = [&](float FromZ, float ToZ, float Out, std::string_view Label)
                {
                    const Axis3D Shift = Face[2] * Out;
                    Axis3D       Start = Face[0] + Shift + Axis3D{ 0, 0, FromZ };
                    Axis3D       Final = Face[1] + Shift + Axis3D{ 0, 0, ToZ };
                    if (Label == "Ring rail")
                    {
                        Start = Start - Along * (B * 0.5f);
                        Final = Final + Along * (B * 0.5f);
                    }
                    Assembly.Admit(Label, StockCategory::Plank, LoadDuty::Span, StrutBlock(Start, Final, Face[2], 0.085f, 0.03f), Group, Palette.DrawTimber(Random), 0.012f);
                };
                const float Skin = B * 0.5f + 0.015f;
                if (Tier + 1 < Tiers || Tiers == 1) Fix(Tiers == 1 ? Blend(Z0, Z1, 0.9f) : Z1, Tiers == 1 ? Blend(Z0, Z1, 0.9f) : Z1, Skin, "Ring rail");
                Fix(Z0 + 0.10f, (Tiers == 1 ? Blend(Z0, Z1, 0.9f) : Z1) - 0.12f, -Skin, "Diagonal brace");
                if (Random.NextChance(0.8f)) Fix((Tiers == 1 ? Blend(Z0, Z1, 0.9f) : Z1) - 0.12f, Z0 + 0.10f, Skin, "Diagonal brace");
            }
        }
        Assembly.AppendInspection("Braced supports", "Diagonals on opposite faces of the posts, tied by ring rails at every tier", { X0, Y0, Seat * 0.55f }, NormalizeAxis({ -0.7f, -1.0f, 0.1f }), std::clamp(Seat * 1.3f, 2.2f, 5.0f));
    }
    else
    {
        Assembly.AppendInspection(Tall ? "Stilts" : "Stacked piers", Tall ? "Posts sunk 60 cm, carrying bearers, joists and deck" : "Dry-stacked units carrying bearers, joists and deck", { LocateX(0u), LocateY(0u), Seat * 0.6f }, NormalizeAxis({ -0.8f, -1.0f, 0.12f }), Tall ? 2.6f : 1.5f);
    }
    return ConstructDeck(Assembly, Specification.LowX, Specification.HighX, Specification.LowY, Specification.HighY, Seat + BearerDepth, JoistDepth, Palette);
}

void ConstructAccess(BuildingAssembly& Assembly, float CentreX, float EdgeY, float DeckTop, const MaterialPalette& Palette)
{
    ConstructionRandom& Random = Assembly.Random;
    const uint32_t      Group  = Assembly.IssueGroup();
    if (DeckTop < 1.05f)
    {
        // Block steps, each course one block shorter
        const int Rises = std::max(1, static_cast<int>(DeckTop / 0.20f - 0.3f));
        for (int Step = 0; Step < Rises; ++Step)
        {
            for (int Row = 0; Row <= Step; ++Row)
            {
                const float Y1 = EdgeY - 0.05f - 0.215f * static_cast<float>(Rises - 1 - Step);
                for (const float Side : { -1.0f, 1.0f })
                {
                    const float X = CentreX + Side * 0.2f;
                    Assembly.Admit("Step block", StockCategory::ConcreteBlock, LoadDuty::Masonry, SpanBlock({ X - 0.195f, Y1 - 0.19f, static_cast<float>(Row) * 0.19f }, { X + 0.195f, Y1, static_cast<float>(Row + 1) * 0.19f }), Group, { Axis3D{ 0.36f, 0.35f, 0.32f } * Random.NextBetween(0.8f, 1.15f), FinishCategory::Concrete, 0.6f });
                }
            }
        }
        return;
    }
    // 📝 The back plane of the stiles passes exactly through the deck edge, so the ladder leans on it without cutting in
    const float  θ       = 1.27f + Random.NextUnit() * 0.07f;
    const Axis3D Climb   { 0.0f, std::cos(θ), std::sin(θ) };
    const Axis3D Facing  { 0.0f, -std::sin(θ), std::cos(θ) };
    const float  Below   = DeckTop / std::sin(θ);
    const float  Above   = 0.62f;
    const float  Breadth = 0.07f;
    for (const float Side : { -1.0f, 1.0f })
    {
        const Axis3D Rest = Axis3D{ CentreX + Side * 0.22f, EdgeY, DeckTop } + Facing * 0.02f;
        Assembly.Admit("Ladder stile", StockCategory::SawnTimber, LoadDuty::Fitting, StrutBlock(Rest - Climb * Below, Rest + Climb * Above, Facing, 0.045f, 0.04f), Group, Palette.DrawTimber(Random));
    }
    const int Rungs = static_cast<int>((Below + Above - 0.3f) / 0.29f);
    for (int Index = 0; Index < Rungs; ++Index)
    {
        const Axis3D Middle = Axis3D{ CentreX, EdgeY, DeckTop } + Facing * 0.02f - Climb * (Below - 0.28f - 0.29f * static_cast<float>(Index));
        Assembly.Admit("Ladder rung", StockCategory::SawnTimber, LoadDuty::Fitting, StrutBlock(Middle - Axis3D{ 0.1975f, 0, 0 }, Middle + Axis3D{ 0.1975f, 0, 0 }, Facing, Breadth * 0.6f, 0.03f), Group, Palette.DrawTimber(Random));
    }
    Assembly.AppendInspection("Ladder", "Two stiles leaning on the deck edge with nailed rungs", { CentreX, EdgeY, DeckTop * 0.75f }, NormalizeAxis({ -0.8f, -1.0f, 0.25f }), 2.4f);
}

void ConstructRailing(BuildingAssembly& Assembly, float LowX, float HighX, float EdgeY, float DeckTop, float GapLow, float GapHigh, uint32_t DeckGroup, const MaterialPalette& Palette)
{
    ConstructionRandom& Random = Assembly.Random;
    const uint32_t      Group  = Assembly.IssueGroup();
    const auto Run = [&](float X0, float X1)
    {
        if (X1 - X0 < 0.4f) return;
        const int Count = std::max(2, static_cast<int>((X1 - X0) / 0.85f + 1.5f));
        for (int Index = 0; Index < Count; ++Index)
        {
            const float   X     = Blend(X0, X1 - 0.05f, static_cast<float>(Index) / static_cast<float>(Count - 1));
            OrientedBlock Stake = SpanBlock({ X, EdgeY + 0.03f, DeckTop }, { X + 0.05f, EdgeY + 0.08f, DeckTop + 0.86f + Random.NextUnit() * 0.08f }, 2);
            Assembly.Admit("Rail stake", StockCategory::SawnTimber, LoadDuty::Upright, Stake, DeckGroup, Palette.DrawTimber(Random), 0.02f);
        }
        for (const float Height : { 0.42f, 0.78f })
        {
            const float   Drift = Random.NextSigned() * 0.02f;
            OrientedBlock Rail  = SpanBlock({ X0 - 0.03f, EdgeY + 0.008f, DeckTop + Height + Drift }, { X1 + 0.03f, EdgeY + 0.03f, DeckTop + Height + Drift + 0.08f });
            Assembly.Admit("Guard rail", StockCategory::Plank, LoadDuty::Fitting, Rail, Group, Palette.DrawTimber(Random), 0.03f);
        }
    };
    Run(LowX + 0.04f, GapLow);
    Run(GapHigh, HighX - 0.04f);
}

} // namespace Frontier::GeometrySpace::Structural
