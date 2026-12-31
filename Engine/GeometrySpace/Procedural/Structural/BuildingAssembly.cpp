/*============================================================================================================================================
                                                           BUILDINGASSEMBLY.CPP
============================================================================================================================================*/
// 🧩 Component admission, resting contact, joint measurement, fastening shapes and the final bend of the whole assembly

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/BuildingAssembly.h"

#include <numeric>

namespace Frontier::GeometrySpace::Structural
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Evaluate self weight from the envelope and the density or areal weight of the stock.
[[nodiscard]] float EvaluateMass(StockCategory Category, const OrientedBlock& Block) noexcept
{
    const float Volume = 8.0f * Block.Half[0] * Block.Half[1] * Block.Half[2];
    const float Area   = 4.0f * Block.Half[0] * Block.Half[1];
    switch (Category)
    {
        case StockCategory::SawnTimber:
        case StockCategory::Plank:
        case StockCategory::PalletBoard:     return Volume * 520.0f;
        case StockCategory::Pole:            return Volume * 0.785f * 620.0f;
        case StockCategory::Plywood:
        case StockCategory::SignBoard:       return Volume * 600.0f;
        case StockCategory::DoorLeaf:        return Volume * 430.0f;
        case StockCategory::CorrugatedSheet: return Area * 5.1f;
        case StockCategory::FlatSheet:       return Area * 4.3f;
        case StockCategory::Brick:           return Volume * 1850.0f;
        case StockCategory::ConcreteBlock:   return Volume * 1250.0f;
        case StockCategory::Slab:            return Volume * 2200.0f;
        case StockCategory::Tyre:            return 8.5f;
        case StockCategory::Stone:           return Volume * 0.52f * 2500.0f;
        case StockCategory::Glazing:         return Area * 7.5f;
        case StockCategory::Drum:            return 11.0f;
        case StockCategory::Dish:            return 4.0f;
        case StockCategory::Cord:            return 0.2f;
        case StockCategory::PlasticSheet:    return Area * 0.2f;
        case StockCategory::Rod:             return Volume * 0.785f * 7850.0f;
        default:                             break; // 📝 Shaped stock is weighed from its measured volume in CloseShaped
    }
    return Volume * 500.0f;
}

// Density of shaped stock [kg/m³].
[[nodiscard]] float ResolveDensity(StockCategory Category) noexcept
{
    switch (Category)
    {
        case StockCategory::CastMetal:     return 8400.0f;
        case StockCategory::CarvedStone:   return 2650.0f;
        case StockCategory::RoofTile:      return 1900.0f;
        case StockCategory::CeramicPiece:  return 2400.0f;
        case StockCategory::WaxCandle:     return 930.0f;
        case StockCategory::SilkTassel:    return 420.0f;
        case StockCategory::StretchedSkin: return 700.0f;
        case StockCategory::BambooStrip:   return 680.0f;
        default:                           return 760.0f; // 📝 Rosewood, elm and other joinery hardwoods
    }
}

[[nodiscard]] bool ShapedCondition(StockCategory Category) noexcept
{
    return Category >= StockCategory::CarvedTimber;
}

[[nodiscard]] bool MasonryCondition(StockCategory Category) noexcept
{
    return Category == StockCategory::Brick || Category == StockCategory::ConcreteBlock || Category == StockCategory::Slab || Category == StockCategory::CarvedStone;
}

[[nodiscard]] bool SkinCondition(StockCategory Category) noexcept
{
    return Category == StockCategory::CorrugatedSheet || Category == StockCategory::FlatSheet || Category == StockCategory::Plywood;
}

[[nodiscard]] JointCategory ClassifyJoint(const ComponentEntry& First, const ComponentEntry& Second) noexcept
{
    if (First.Duty == LoadDuty::Ballast || Second.Duty == LoadDuty::Ballast) return JointCategory::GravityRest;
    if (MasonryCondition(First.Category) && MasonryCondition(Second.Category))
    {
        return First.Group == Second.Group && First.Duty == LoadDuty::Masonry && First.Category == StockCategory::Brick ? JointCategory::MortarBed : JointCategory::DryBearing;
    }
    if (MasonryCondition(First.Category) || MasonryCondition(Second.Category)) return JointCategory::DryBearing;
    if (SkinCondition(First.Category) && SkinCondition(Second.Category)) return JointCategory::SideLap;
    if (SkinCondition(First.Category) || SkinCondition(Second.Category)) return JointCategory::RoofingNail;
    if (ShapedCondition(First.Category) || ShapedCondition(Second.Category))
    {
        const auto HangingCondition = [](StockCategory Category) { return Category == StockCategory::Cord || Category == StockCategory::SilkTassel; };
        return HangingCondition(First.Category) || HangingCondition(Second.Category) ? JointCategory::Suspended : JointCategory::MortiseTenon;
    }
    if (First.Category == StockCategory::Pole || Second.Category == StockCategory::Pole) return JointCategory::Lashed;
    return JointCategory::Nailed;
}

// Bounding interval of an envelope along one world axis.
struct WorldBounds
{
    Axis3D Low  {};
    Axis3D High {};
};

[[nodiscard]] WorldBounds EvaluateBounds(const OrientedBlock& Block) noexcept
{
    const Axis3D Reach { Block.ReachAlong({ 1, 0, 0 }), Block.ReachAlong({ 0, 1, 0 }), Block.ReachAlong({ 0, 0, 1 }) };
    return { Block.Centre - Reach, Block.Centre + Reach };
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                   COMPONENT ADMISSION
//------------------------------------------------------------------------------------------------------------------------

uint32_t BuildingAssembly::OpenVolume(const VolumePlacement& Placement, const PitchField& Pitch)
{
    Volumes.push_back({ Placement, Pitch });
    ActiveVolumeIndex = static_cast<uint32_t>(Volumes.size() - 1u);
    return ActiveVolumeIndex;
}

void BuildingAssembly::ReopenVolume(uint32_t Volume) noexcept
{
    ActiveVolumeIndex = std::min(Volume, static_cast<uint32_t>(Volumes.size() - 1u));
}

void BuildingAssembly::BeginShape(uint32_t Component, const StockAppearance& Appearance)
{
    Surface.ActiveComponent  = Component;
    Surface.ActiveAppearance = Appearance;
    OpenTriangle             = static_cast<uint32_t>(Surface.Triangles.size());
}

void BuildingAssembly::FinishShape(uint32_t Component)
{
    const uint32_t Final = static_cast<uint32_t>(Surface.Triangles.size());
    if (Final > OpenTriangle) LateRegions.push_back({ Component, OpenTriangle, Final });
}

uint32_t BuildingAssembly::Admit(
    std::string_view       Label,
    StockCategory          Category,
    LoadDuty               Duty,
    const OrientedBlock&   Local,
    uint32_t               Group,
    const StockAppearance& Appearance,
    float                  EndWear)
{
    ComponentEntry Entry {};
    Entry.Label    = Label;
    Entry.Category = Category;
    Entry.Duty     = Duty;
    Entry.Envelope = ActiveVolume().Placement.SeatBlock(Local);
    Entry.Group    = Group;
    Entry.Volume   = ActiveVolumeIndex;
    Entry.MassKg   = EvaluateMass(Category, Local);
    const bool RoundCondition = Category == StockCategory::Tyre || Category == StockCategory::Drum || Category == StockCategory::Stone;
    Entry.RoundAxis = RoundCondition ? 2 : (Category == StockCategory::Pole || Category == StockCategory::Rod ? 0 : -1);

    const uint32_t Index = static_cast<uint32_t>(Components.size());
    Components.push_back(Entry);

    ConstructionRandom Shape    = ShapeRandom.Derive(Index + 1u);
    StockAppearance    Finished = Appearance;
    Finished.Pigment            = Finished.Pigment * Shape.NextBetween(0.88f, 1.10f);
    Finished.Weathering         = Saturate(Finished.Weathering + Shape.NextSigned() * 0.14f);
    BeginShape(Index, Finished);

    // Author slightly inside each other's flat contacts so coplanar faces never fight in the depth buffer
    OrientedBlock Shaped = Entry.Envelope;
    for (float& Half : Shaped.Half) Half = std::max(Half * 0.5f, Half - 0.0004f);
    switch (Category)
    {
        case StockCategory::Pole:
        case StockCategory::Rod:             AuthorPole(Surface, Shaped, Shape); break;
        case StockCategory::CorrugatedSheet: AuthorMetalSheet(Surface, Shaped, Local.Half[2] > 0.0115f ? SheetProfile::BoxRib : SheetProfile::Corrugated, 0.035f, Shape); break;
        case StockCategory::FlatSheet:       AuthorMetalSheet(Surface, Shaped, SheetProfile::Flat, 0.03f, Shape); break;
        case StockCategory::Brick:           AuthorBrick(Surface, Entry.Envelope, { 0.42f, 0.39f, 0.34f }, Duty == LoadDuty::Masonry, Shape); break;
        case StockCategory::ConcreteBlock:   AuthorHollowBlock(Surface, Shaped, Shape); break;
        case StockCategory::Tyre:            AuthorTyre(Surface, Shaped, Shape); break;
        case StockCategory::Drum:            AuthorDrum(Surface, Shaped); break;
        case StockCategory::Stone:           AuthorStone(Surface, Shaped, Shape); break;
        case StockCategory::DoorLeaf:        AuthorPanelDoor(Surface, Shaped, Shape); break;
        case StockCategory::Slab:
        case StockCategory::Glazing:         AuthorBlock(Surface, Shaped, 0.0f, Shape); break;
        case StockCategory::Dish:
        case StockCategory::Cord:
        case StockCategory::PlasticSheet:    break;
        default:                             AuthorTimber(Surface, Shaped, EndWear, Shape); break;
    }
    FinishShape(Index);
    return Index;
}

uint32_t BuildingAssembly::OpenShaped(std::string_view Label, StockCategory Category, LoadDuty Duty, uint32_t Group, const StockAppearance& Appearance)
{
    ComponentEntry Entry {};
    Entry.Label    = Label;
    Entry.Category = Category;
    Entry.Duty     = Duty;
    Entry.Group    = Group;
    Entry.Volume   = ActiveVolumeIndex;
    const uint32_t Index = static_cast<uint32_t>(Components.size());
    Components.push_back(Entry);

    // 📝 Finished joinery varies far less from piece to piece than salvaged stock does
    ConstructionRandom Shape    = ShapeRandom.Derive(Index + 1u);
    StockAppearance    Finished = Appearance;
    Finished.Pigment            = Finished.Pigment * Shape.NextBetween(0.94f, 1.06f);
    BeginShape(Index, Finished);
    return Index;
}

void BuildingAssembly::CloseShaped(uint32_t Component, uint32_t FirstPoint, const std::array<Axis3D, 3>& LocalAxes)
{
    const VolumePlacement& Placement = ActiveVolume().Placement;
    ComponentEntry&        Entry     = Components[Component];
    Entry.FirstPoint                 = FirstPoint;
    Entry.PointCount                 = static_cast<uint32_t>(Surface.Points.size()) - FirstPoint;
    for (size_t Index = FirstPoint; Index < Surface.Points.size(); ++Index) Surface.Points[Index].Position = Placement.SeatPoint(Surface.Points[Index].Position);

    // ① Tight envelope along the requested directions
    std::array<float, 3> Low { 1.0e9f, 1.0e9f, 1.0e9f }, High { -1.0e9f, -1.0e9f, -1.0e9f };
    OrientedBlock        Envelope {};
    for (int Axis = 0; Axis < 3; ++Axis) Envelope.Axes[Axis] = Placement.RotateForward(LocalAxes[Axis]);
    for (size_t Index = FirstPoint; Index < Surface.Points.size(); ++Index)
    {
        for (int Axis = 0; Axis < 3; ++Axis)
        {
            const float Reach = EvaluateDot(Surface.Points[Index].Position, Envelope.Axes[Axis]);
            Low[Axis]         = std::min(Low[Axis], Reach);
            High[Axis]        = std::max(High[Axis], Reach);
        }
    }
    Envelope.Centre = {};
    for (int Axis = 0; Axis < 3; ++Axis)
    {
        Envelope.Half[Axis] = std::max(0.0f, High[Axis] - Low[Axis]) * 0.5f;
        Envelope.Centre     = Envelope.Centre + Envelope.Axes[Axis] * ((High[Axis] + Low[Axis]) * 0.5f);
    }
    Entry.Envelope = Envelope;

    // ② Enclosed volume by the divergence theorem, measured from the envelope centre to keep rounding small
    double Enclosed = 0.0;
    for (size_t Index = OpenTriangle; Index + 2u < Surface.Triangles.size(); Index += 3u)
    {
        const Axis3D A = Surface.Points[Surface.Triangles[Index]].Position - Envelope.Centre;
        const Axis3D B = Surface.Points[Surface.Triangles[Index + 1u]].Position - Envelope.Centre;
        const Axis3D C = Surface.Points[Surface.Triangles[Index + 2u]].Position - Envelope.Centre;
        Enclosed      += static_cast<double>(EvaluateDot(A, EvaluateCross(B, C)));
    }
    Entry.MassKg = static_cast<float>(std::fabs(Enclosed) / 6.0) * ResolveDensity(Entry.Category);
    FinishShape(Component);
}

void BuildingAssembly::SeatDecoration(uint32_t Component, uint32_t FirstPoint)
{
    const VolumePlacement& Placement = ActiveVolume().Placement;
    OrientedBlock&         Envelope  = Components[Component].Envelope;
    std::array<float, 3>   Low {}, High {};
    for (int Axis = 0; Axis < 3; ++Axis)
    {
        Low[Axis]  = EvaluateDot(Envelope.Centre, Envelope.Axes[Axis]) - Envelope.Half[Axis];
        High[Axis] = Low[Axis] + Envelope.Half[Axis] * 2.0f;
    }
    for (size_t Index = FirstPoint; Index < Surface.Points.size(); ++Index)
    {
        Surface.Points[Index].Position = Placement.SeatPoint(Surface.Points[Index].Position);
        for (int Axis = 0; Axis < 3; ++Axis)
        {
            const float Reach = EvaluateDot(Surface.Points[Index].Position, Envelope.Axes[Axis]);
            Low[Axis]         = std::min(Low[Axis], Reach);
            High[Axis]        = std::max(High[Axis], Reach);
        }
    }
    Envelope.Centre = {};
    for (int Axis = 0; Axis < 3; ++Axis)
    {
        Envelope.Half[Axis] = (High[Axis] - Low[Axis]) * 0.5f;
        Envelope.Centre     = Envelope.Centre + Envelope.Axes[Axis] * ((High[Axis] + Low[Axis]) * 0.5f);
    }
    FinishShape(Component);
}

bool BuildingAssembly::RestUpon(OrientedBlock& Local, std::initializer_list<uint32_t> Groups, float PlasticAllowance) const
{
    OrientedBlock Probe   = ActiveVolume().Placement.SeatBlock(Local);
    const Axis3D  Bearing = Probe.Axes[2];
    const float   Start   = EvaluateDot(Probe.Centre, Bearing);
    Probe.Half            = { std::max(0.001f, Probe.Half[0] - 0.0015f), std::max(0.001f, Probe.Half[1] - 0.0015f), 4.0f };
    float Highest         = -1.0e9f;
    for (const ComponentEntry& Entry : Components)
    {
        if (std::find(Groups.begin(), Groups.end(), Entry.Group) == Groups.end()) continue;
        if (EvaluateSeparation(Probe, Entry.Envelope) >= 0.0f) continue;
        Highest = std::max(Highest, EvaluateDot(Entry.Envelope.Centre, Bearing) + Entry.Envelope.ReachAlong(Bearing));
    }
    if (Highest < -1.0e8f) return false;
    Local.Centre = Local.Centre + Local.Axes[2] * (Highest + PlasticAllowance + Local.Half[2] - Start);
    return true;
}

bool BuildingAssembly::ObstructedCondition(const OrientedBlock& Local, float Tolerance) const
{
    const OrientedBlock Probe = ActiveVolume().Placement.SeatBlock(Local);
    return std::any_of(Components.begin(), Components.end(), [&](const ComponentEntry& Entry)
    {
        return Entry.Category != StockCategory::PlasticSheet && EvaluateSeparation(Probe, Entry.Envelope) < -Tolerance;
    });
}

uint32_t BuildingAssembly::AdmitSheet(std::string_view Label, LooseSheetEntry Local)
{
    const VolumePlacement& Placement = ActiveVolume().Placement;
    OrientedBlock          Extent    {};
    Extent.Centre = Local.Corner + Local.AlongA * 0.5f + Local.AlongB * 0.5f;
    Extent.Axes   = { NormalizeAxis(Local.AlongA), NormalizeAxis(Local.AlongB), NormalizeAxis(EvaluateCross(Local.AlongA, Local.AlongB)) };
    Extent.Half   = { EvaluateLength(Local.AlongA) * 0.5f, EvaluateLength(Local.AlongB) * 0.5f, 0.002f };
    Local.Component = Admit(Label, StockCategory::PlasticSheet, LoadDuty::Sheet, Extent, 0u, {});
    Local.Volume    = ActiveVolumeIndex;
    Local.Corner    = Placement.SeatPoint(Local.Corner);
    Local.AlongA    = Placement.RotateForward(Local.AlongA);
    Local.AlongB    = Placement.RotateForward(Local.AlongB);
    for (GuyCord& Cord : Local.Cords) Cord.Anchor = Placement.SeatPoint(Cord.Anchor);
    for (SheetAnchor& Anchor : Local.Anchors)
    {
        const bool PointCondition = Anchor.Category == AnchorCategory::NailWasher || Anchor.Category == AnchorCategory::Eyelet;
        if (Anchor.Component >= 0 && !PointCondition) Anchor.Footprint = Components[static_cast<size_t>(Anchor.Component)].Envelope;
        else Anchor.Footprint = Placement.SeatBlock(Anchor.Footprint);
    }
    Sheets.push_back(std::move(Local));
    return static_cast<uint32_t>(Sheets.size() - 1u);
}

void BuildingAssembly::AppendInspection(std::string_view Label, std::string_view Note, Axis3D LocalTarget, Axis3D LocalApproach, float Distance)
{
    const VolumePlacement& Placement = ActiveVolume().Placement;
    Inspections.push_back({ std::string(Label), std::string(Note), Placement.SeatPoint(LocalTarget), Placement.RotateForward(LocalApproach), Distance });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    JOINT MEASUREMENT
//------------------------------------------------------------------------------------------------------------------------

void BuildingAssembly::DeriveJoints()
{
    Joints.clear();
    std::vector<uint32_t>    Order(Components.size());
    std::vector<WorldBounds> Bounds(Components.size());
    std::iota(Order.begin(), Order.end(), 0u);
    for (size_t Index = 0u; Index < Components.size(); ++Index) Bounds[Index] = EvaluateBounds(Components[Index].Envelope);
    std::sort(Order.begin(), Order.end(), [&](uint32_t A, uint32_t B) { return Bounds[A].Low.X != Bounds[B].Low.X ? Bounds[A].Low.X < Bounds[B].Low.X : A < B; });

    const float Margin = PlasticThickness + ContactTolerance;
    for (size_t Rank = 0u; Rank < Order.size(); ++Rank)
    {
        const uint32_t        First = Order[Rank];
        const ComponentEntry& Left  = Components[First];
        if (Left.Duty == LoadDuty::Sheet) continue;
        for (size_t Later = Rank + 1u; Later < Order.size() && Bounds[Order[Later]].Low.X <= Bounds[First].High.X + Margin; ++Later)
        {
            const uint32_t        Second = Order[Later];
            const ComponentEntry& Right  = Components[Second];
            if (Right.Duty == LoadDuty::Sheet) continue;
            if (Bounds[Second].Low.Y > Bounds[First].High.Y + Margin || Bounds[First].Low.Y > Bounds[Second].High.Y + Margin) continue;
            if (Bounds[Second].Low.Z > Bounds[First].High.Z + Margin || Bounds[First].Low.Z > Bounds[Second].High.Z + Margin) continue;

            // 📝 Battens and ballast clamp plastic: the sheet fills the allowance between them and the roof
            const bool  ClampCondition = Left.Duty == LoadDuty::Ballast || Right.Duty == LoadDuty::Ballast || Left.Label == "Batten" || Right.Label == "Batten";
            const float Reach          = ClampCondition ? Margin : ContactTolerance;
            const float Gap            = EvaluateSeparation(Left.Envelope, Right.Envelope);
            if (Gap > Reach) continue;

            JointEntry Joint {};
            Joint.First      = First;
            Joint.Second     = Second;
            Joint.Category   = ClassifyJoint(Left, Right);
            Joint.Gap        = Gap;
            const Axis3D Low  { std::max(Bounds[First].Low.X, Bounds[Second].Low.X), std::max(Bounds[First].Low.Y, Bounds[Second].Low.Y), std::max(Bounds[First].Low.Z, Bounds[Second].Low.Z) };
            const Axis3D High { std::min(Bounds[First].High.X, Bounds[Second].High.X), std::min(Bounds[First].High.Y, Bounds[Second].High.Y), std::min(Bounds[First].High.Z, Bounds[Second].High.Z) };
            Joint.Location   = (Low + High) * 0.5f;
            Joints.push_back(Joint);
        }
    }
}

void BuildingAssembly::AuthorFastenings()
{
    ConstructionRandom Shape = ShapeRandom.Derive(0xFA57u);
    const StockAppearance Rusted  { { 0.16f, 0.085f, 0.045f }, FinishCategory::Galvanised, 0.85f };
    const std::array<Axis3D, 4> CapPigments { Axis3D{ 0.5f, 0.04f, 0.03f }, Axis3D{ 0.55f, 0.42f, 0.05f }, Axis3D{ 0.5f, 0.5f, 0.48f }, Axis3D{ 0.03f, 0.18f, 0.08f } };
    const std::array<Axis3D, 4> CordPigments { Axis3D{ 0.02f, 0.10f, 0.42f }, Axis3D{ 0.55f, 0.16f, 0.02f }, Axis3D{ 0.02f, 0.02f, 0.02f }, Axis3D{ 0.42f, 0.33f, 0.18f } };
    for (const JointEntry& Joint : Joints)
    {
        const ComponentEntry& Left  = Components[Joint.First];
        const ComponentEntry& Right = Components[Joint.Second];
        if (Joint.Category == JointCategory::RoofingNail || (Joint.Category == JointCategory::Nailed && (Left.Duty == LoadDuty::Cladding || Right.Duty == LoadDuty::Cladding)))
        {
            const bool            LeftSkin = Left.Duty == LoadDuty::Cladding;
            const uint32_t        SkinIndex = LeftSkin ? Joint.First : Joint.Second;
            const ComponentEntry& Skin     = LeftSkin ? Left : Right;
            const ComponentEntry& Timber   = LeftSkin ? Right : Left;
            if (Skin.Duty != LoadDuty::Cladding || Timber.Duty == LoadDuty::Cladding) continue;

            // 📝 Nails follow the hidden timber across the face of the cladding, one roughly every 25–35 cm
            const Axis3D Outward = Skin.Envelope.Axes[2];
            const bool   Cap     = Skin.Category == StockCategory::CorrugatedSheet;
            const Axis3D Along   = Timber.Envelope.Axes[0];
            const float  RunSkin = Skin.Envelope.ReachAlong(Along);
            const float  Centre  = EvaluateDot(Skin.Envelope.Centre - Timber.Envelope.Centre, Along);
            const float  Low     = std::max(Centre - RunSkin, -Timber.Envelope.Half[0]) + 0.03f;
            const float  High    = std::min(Centre + RunSkin, Timber.Envelope.Half[0]) - 0.03f;
            if (High < Low) continue;
            const int Count = std::clamp(static_cast<int>((High - Low) / (Cap ? 0.24f : 0.3f)) + 1, 1, 6);
            for (int Index = 0; Index < Count; ++Index)
            {
                const float  t      = Count == 1 ? 0.5f : static_cast<float>(Index) / static_cast<float>(Count - 1);
                Axis3D       Spot   = Timber.Envelope.Centre + Along * Blend(Low, High, t);
                Spot                = Spot + Outward * (EvaluateDot(Skin.Envelope.Centre - Spot, Outward) + Skin.Envelope.Half[2] - (Cap ? 0.003f : 0.0004f));
                const Axis3D Local  = Spot - Skin.Envelope.Centre;
                if (std::fabs(EvaluateDot(Local, Skin.Envelope.Axes[0])) > Skin.Envelope.Half[0] - 0.012f) continue;
                if (std::fabs(EvaluateDot(Local, Skin.Envelope.Axes[1])) > Skin.Envelope.Half[1] - 0.012f) continue;
                StockAppearance Head = Rusted;
                if (Cap && Shape.NextChance(0.3f)) Head = { CapPigments[Shape.NextBits() % 4u], FinishCategory::PaintedMetal, 0.5f };
                BeginShape(SkinIndex, Head);
                AuthorNailHead(Surface, Spot, Outward, Cap ? 0.013f : 0.0055f);
                FinishShape(SkinIndex);
            }
        }
        else if (Joint.Category == JointCategory::Lashed)
        {
            const bool            LeftPole  = Left.Category == StockCategory::Pole && (Right.Category != StockCategory::Pole || Left.Duty == LoadDuty::Upright);
            const uint32_t        PoleIndex = LeftPole ? Joint.First : Joint.Second;
            const ComponentEntry& Pole      = LeftPole ? Left : Right;
            const ComponentEntry& Tied      = LeftPole ? Right : Left;
            if (Tied.Duty == LoadDuty::Cladding || Tied.Duty == LoadDuty::Fitting || Pole.Envelope.Half[1] < 0.025f || Shape.NextChance(0.25f)) continue;
            const Axis3D Along  = Pole.Envelope.Axes[0];
            const float  Limit  = Pole.Envelope.Half[0] - 0.05f;
            const float  Offset = std::clamp(EvaluateDot(Joint.Location - Pole.Envelope.Centre, Along), -Limit, Limit);
            BeginShape(PoleIndex, { CordPigments[Shape.NextBits() % 4u], FinishCategory::Cordage, 0.4f });
            AuthorCoil(Surface, Pole.Envelope.Centre + Along * Offset, Along, Pole.Envelope.Half[1] - 0.001f, 0.0045f, 3u + Shape.NextBits() % 3u);
            FinishShape(PoleIndex);
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      FINAL BENDING
//------------------------------------------------------------------------------------------------------------------------

Axis3D BuildingAssembly::BendPoint(Axis3D Built, uint32_t Volume) const noexcept
{
    const AssemblyVolume& Entry = Volumes[Volume];
    return Settlement.DisplacePoint(Entry.Placement.SeatPoint(Entry.Pitch.DisplacePoint(Entry.Placement.UnseatPoint(Built))));
}

OrientedBlock BuildingAssembly::BendBlock(const OrientedBlock& Built, uint32_t Volume, bool SettlementCondition) const noexcept
{
    const AssemblyVolume& Entry = Volumes[Volume];
    const auto Map = [&](Axis3D Point)
    {
        const Axis3D Pitched = Entry.Placement.SeatPoint(Entry.Pitch.DisplacePoint(Entry.Placement.UnseatPoint(Point)));
        return SettlementCondition ? Settlement.DisplacePoint(Pitched) : Pitched;
    };
    OrientedBlock Bent = Built;
    std::array<Axis3D, 3> Arms {};
    int Longest = 0;
    for (int Axis = 1; Axis < 3; ++Axis) if (Built.Half[Axis] > Built.Half[Longest]) Longest = Axis;
    // The ramp bends only part of a tall member, so the centre is taken from its two mapped ends
    Bent.Centre = (Map(Built.Centre + Built.Axes[Longest] * Built.Half[Longest]) + Map(Built.Centre - Built.Axes[Longest] * Built.Half[Longest])) * 0.5f;
    for (int Axis = 0; Axis < 3; ++Axis)
    {
        Arms[Axis]      = (Map(Built.Centre + Built.Axes[Axis] * Built.Half[Axis]) - Map(Built.Centre - Built.Axes[Axis] * Built.Half[Axis])) * 0.5f;
        Bent.Half[Axis] = EvaluateLength(Arms[Axis]);
    }
    // 📝 The two longest directions keep their true heading; the shortest is rebuilt orthogonal so bearing planes stay coincident
    int Shortest = 0;
    for (int Axis = 1; Axis < 3; ++Axis) if (Built.Half[Axis] < Built.Half[Shortest]) Shortest = Axis;
    const int    First  = (Shortest + 1) % 3;
    const int    Second = (Shortest + 2) % 3;
    const Axis3D Normal = NormalizeAxis(EvaluateCross(Arms[First], Arms[Second]));
    Bent.Half[Shortest] = std::fabs(EvaluateDot(Arms[Shortest], Normal));
    Bent.Axes[Shortest] = Normal;
    Bent.Axes[First]    = NormalizeAxis(Arms[First]);
    Bent.Axes[Second]   = EvaluateCross(Normal, Bent.Axes[First]);
    return Bent;
}

float BuildingAssembly::EvaluateSmallestJacobian() const noexcept
{
    float       Smallest = 1.0e9f;
    const float Step     = 0.01f;
    for (const ComponentEntry& Entry : Components)
    {
        const Axis3D P = Entry.Envelope.Centre;
        const Axis3D O = BendPoint(P, Entry.Volume);
        const Axis3D X = (BendPoint(P + Axis3D{ Step, 0, 0 }, Entry.Volume) - O) * (1.0f / Step);
        const Axis3D Y = (BendPoint(P + Axis3D{ 0, Step, 0 }, Entry.Volume) - O) * (1.0f / Step);
        const Axis3D Z = (BendPoint(P + Axis3D{ 0, 0, Step }, Entry.Volume) - O) * (1.0f / Step);
        Smallest       = std::min(Smallest, EvaluateDot(EvaluateCross(X, Y), Z));
    }
    return Smallest;
}

void BuildingAssembly::FinalizeGeometry()
{
    if (FinalizedCondition) return;
    FinalizedCondition = true;

    // Order triangles by component so each one occupies a single contiguous region for highlighting and ghosting
    std::stable_sort(LateRegions.begin(), LateRegions.end(), [](const ShapeRegion& A, const ShapeRegion& B) { return A.Component < B.Component; });
    std::vector<uint32_t> Ordered {};
    Ordered.reserve(Surface.Triangles.size());
    for (const ShapeRegion& Region : LateRegions)
    {
        ComponentEntry& Entry = Components[Region.Component];
        if (Entry.TriangleCount == 0u) Entry.FirstTriangle = static_cast<uint32_t>(Ordered.size());
        Ordered.insert(Ordered.end(), Surface.Triangles.begin() + Region.FirstTriangle, Surface.Triangles.begin() + Region.FinalTriangle);
        Entry.TriangleCount += (Region.FinalTriangle - Region.FirstTriangle) / 3u;
    }
    Surface.Triangles = std::move(Ordered);
    for (SurfacePoint& Entry : Surface.Points) Entry.Position = BendPoint(Entry.Position, Components[Entry.Component].Volume);
    for (InspectionPoint& Entry : Inspections) Entry.Target = Settlement.DisplacePoint(Entry.Target);
    Surface.EvaluateNormals();
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       DESCRIPTIONS
//------------------------------------------------------------------------------------------------------------------------

const char* DescribeStock(StockCategory Category) noexcept
{
    static constexpr const char* Names[] {
        "Sawn timber", "Reclaimed plank", "Round pole", "Pallet board", "Plywood", "Corrugated sheet", "Flat metal sheet", "Clay brick",
        "Concrete block", "Cement slab", "Car tyre", "Stone", "Glass", "Salvaged door", "Painted board", "Drum", "Satellite dish",
        "Cord", "Plastic sheet", "Steel rod", "Carved timber", "Turned timber", "Lattice panel", "Stretched skin", "Cast metal", "Carved stone",
        "Roof tile", "Bamboo strip", "Ceramic piece", "Wax candle", "Silk tassel"
    };
    return Names[static_cast<size_t>(Category)];
}

const char* DescribeJoint(JointCategory Category) noexcept
{
    static constexpr const char* Names[] {
        "Mortar bed", "Dry bearing", "Nailed", "Lashed with cord", "Roofing nail and cap washer", "Side lap", "Held by gravity", "Sheet fixing", "Mortise joint", "Suspended"
    };
    return Names[static_cast<size_t>(Category)];
}

const char* DescribeSheet(SheetCategory Category) noexcept
{
    static constexpr const char* Names[] { "Woven HDPE tarpaulin", "Clear polythene", "Black polythene", "Printed vinyl banner", "Stitched woven sacks" };
    return Names[static_cast<size_t>(Category)];
}

} // namespace Frontier::GeometrySpace::Structural
