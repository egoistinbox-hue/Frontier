/*============================================================================================================================================
                                                     SOLIDARCFACTORYPLANTPROPS.CPP
============================================================================================================================================*/
// 🏭 Precision plant equipment: CEMA tangent-troughed conveyors w/ pillow blocks & screw take-up, bolted mass-flow silos w/
//    eave walkway ring & shell-clipped caged ladder, hollow folded IEC 61439 MCC lineups & selective teardrop pallet racking.

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcFactoryDetail.h"

namespace Frontier::Workspaces::Sketcher::FactoryDetail
{

namespace
{

// Slatted EUR-1200x800 pallet (144 mm): 3 bottom boards + 9 blocks (unioned) + 3 stringers (unioned) + 5 top deck boards.
void AddEurPallet(
    SolidArcCadAccumulator& Rec,
    const std::string&      Caption,
    Vector3                 CenterXY,
    double                  BaseZ)
{
    // Comb along X (3 bottom boards of 100 mm width spanning Y=1200 mm)
    const std::vector<Vector2> BottomComb = {
        { -0.400, -0.600 }, { -0.400, 0.600 }, { 0.400, 0.600 }, { 0.400, 0.550 },
        { -0.350, 0.550 }, { -0.350, -0.550 }, { -0.250, -0.550 }, { -0.250, 0.550 },
        { 0.050, 0.550 }, { 0.050, -0.550 }, { -0.050, -0.550 }, { -0.050, 0.550 },
        { 0.250, 0.550 }, { 0.250, -0.550 }, { 0.350, -0.550 }, { 0.350, 0.550 },
        { -0.400, 0.550 },
    };
    // Simpler robust build: 1 bottom spine-board set via unioned boxes onto centre bottom board (exact 144 mm stack).
    const double BX = CenterXY.X, BY = CenterXY.Y;
    // Bottom deck: centre board seed + 2 edge boards + 9 blocks unioned into one subassembly.
    // Non-bearing side faces are staggered by >= 2 mm between layers (never 1-ULP coplanar, e.g. 0.55 - 0.05 != 0.50):
    // exact coplanar box unions otherwise leave collapsed zero-width sliver loops on some bay translations during STEP export.
    const std::string BaseKey = Rec.ExtrudeCenteredRect(
        ConstructBasisXY({ BX, BY, BaseZ }), 0.0, 0.0, 0.800, 0.100, 0.0, SketchCornerShape::Chamfer, 0.022,
        FeatureCombination::Separate, {}, "Factory.PalletBottomBoard");
    (void)BottomComb;
    for (int SX = -1; SX <= 1; SX += 2)
    {
        (void)Rec.ExtrudeCenteredRect(
            ConstructBasisXY({ BX, BY + double(SX) * 0.548, BaseZ }), 0.0, 0.0, 0.800, 0.104, 0.0, SketchCornerShape::Chamfer, 0.022,
            FeatureCombination::Union, BaseKey, "Factory.PalletEdgeBottomBoard");
    }
    for (int IX = -1; IX <= 1; ++IX)
    {
        for (int IY = -1; IY <= 1; ++IY)
        {
            const double BW = (IY == 0) ? 0.145 : 0.104;
            (void)Rec.ExtrudeCenteredRect(
                ConstructBasisXY({ BX + double(IX) * 0.325, BY + double(IY) * 0.500, BaseZ + 0.022 - WeldOverlap }),
                0.0, 0.0, BW, 0.104, 0.004, SketchCornerShape::Chamfer, 0.078 + WeldOverlap,
                FeatureCombination::Union, BaseKey, "Factory.PalletBlock");
        }
    }
    // 3 stringer boards (22 mm x 1200 mm) unioned across all blocks; 1.5..2 mm wider than block X faces (no coplanar seam).
    for (int IX = -1; IX <= 1; ++IX)
    {
        (void)Rec.ExtrudeCenteredRect(
            ConstructBasisXY({ BX + double(IX) * 0.325, BY, BaseZ + 0.100 - WeldOverlap }),
            0.0, 0.0, (IX == 0 ? 0.148 : 0.108), 1.200, 0.0, SketchCornerShape::Chamfer, 0.022 + WeldOverlap,
            FeatureCombination::Union, BaseKey, "Factory.PalletStringerBoard");
    }
    // 5 top deck boards (145/100 mm wide with real fork-entry gaps), total height 144 mm
    for (double OffY : { -0.5275, -0.2700, 0.0, 0.2700, 0.5275 })
    {
        const double W = (std::abs(OffY) > 0.50) ? 0.145 : 0.100;
        (void)Rec.ExtrudeCenteredRect(
            ConstructBasisXY({ BX, BY + OffY, BaseZ + 0.122 - WeldOverlap }),
            0.0, 0.0, 0.800, W, 0.0, SketchCornerShape::Chamfer, 0.022 + WeldOverlap,
            FeatureCombination::Union, BaseKey, "Factory.PalletTopDeckBoard");
    }
    Rec.LabelAndStyleBody(BaseKey, Caption, SketcherStudioMatcap, "TimberPallet");
}

// Closed-head 200 L steel drum (Ø585 x 880 mm) with rolling hoops at 1/3 & 2/3, crimped chimes & two bung plugs.
void AddSteelDrum200L(
    SolidArcCadAccumulator& Rec,
    const std::string&      Caption,
    Vector3                 BaseCenter)
{
    const double R = 0.2925, H = 0.880;
    // Sealed filled-drum outer envelope: chime beads, rolling hoops at 1/3 & 2/3, recessed heads (single on-axis loop).
    const std::vector<Vector2> Mer = {
        { 0.0, 0.004 }, { R - 0.012, 0.004 }, { R, 0.0 }, { R, 0.018 }, { R - 0.008, 0.028 },
        { R - 0.008, 0.285 }, { R + 0.010, 0.295 }, { R + 0.010, 0.315 }, { R - 0.008, 0.325 },
        { R - 0.008, 0.555 }, { R + 0.010, 0.565 }, { R + 0.010, 0.585 }, { R - 0.008, 0.595 },
        { R - 0.008, H - 0.028 }, { R, H - 0.018 }, { R, H }, { R - 0.012, H - 0.004 }, { 0.0, H - 0.004 },
    };
    const std::string Key = AddVerticalRevolve(Rec, "Factory.Drum200L", Caption, BaseCenter, Mer, "DrumBlue");
    (void)Key;
    // 2" & 3/4" bung caps seated on top head
    AddVerticalRevolve(Rec, "Factory.DrumBung", Caption + "Bung2in",
                       { BaseCenter.X + 0.16, BaseCenter.Y, BaseCenter.Z + H - 0.002 },
                       { { 0.0, 0.0 }, { 0.031, 0.0 }, { 0.031, 0.010 }, { 0.0, 0.010 } }, "Hardware");
    AddVerticalRevolve(Rec, "Factory.DrumBung", Caption + "Bung3q",
                       { BaseCenter.X - 0.17, BaseCenter.Y, BaseCenter.Z + H - 0.002 },
                       { { 0.0, 0.0 }, { 0.014, 0.0 }, { 0.014, 0.008 }, { 0.0, 0.008 } }, "Hardware");
}

// Folded sheet-metal enclosure shell (WallT) open at -Y front: outer box minus inner cavity breaking through front.
std::string AddHollowCabinetShell(
    SolidArcCadAccumulator& Rec,
    const std::string&      Caption,
    Vector3                 CenterXY,
    double                  BottomZ,
    double                  Width,
    double                  Depth,
    double                  Height,
    double                  WallT,
    const char*             Channel)
{
    const std::string Key = Rec.ExtrudeCenteredRect(
        ConstructBasisXY({ CenterXY.X, CenterXY.Y, BottomZ }), 0.0, 0.0, Width, Depth, 0.003, SketchCornerShape::Fillet, Height,
        FeatureCombination::Separate, {}, "Factory.CabinetOuterFold");
    (void)Rec.ExtrudeCenteredRect(
        ConstructBasisXY({ CenterXY.X, CenterXY.Y - WallT - 0.006, BottomZ + WallT }),
        0.0, 0.0, Width - 2.0 * WallT, Depth, 0.0, SketchCornerShape::Chamfer, Height - 2.0 * WallT,
        FeatureCombination::Difference, Key, "Factory.CabinetCavity");
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, Channel);
    return Key;
}

// Barrel hinges on left door edge (axis Z) + quarter-turn latch cam on right edge.
void AddDoorHardware(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    double                  HingeX,
    double                  LatchX,
    double                  FrontY,
    double                  Z0,
    double                  Z1)
{
    const double H = Z1 - Z0;
    const int N = H > 1.0 ? 3 : 2;
    for (int K = 0; K < N; ++K)
    {
        const double Z = Z0 + 0.10 + (H - 0.20) * double(K) / double(N - 1);
        AddRoundMember(Rec, "Factory.DoorHinge", IndexedTag((Prefix + "Hinge").c_str(), K),
                       { HingeX, FrontY + 0.004, Z - 0.028 }, { HingeX, FrontY + 0.004, Z + 0.028 }, 0.008, "Hardware");
    }
    if (H > 0.16)
    {
        AddBoxAt(Rec, "Factory.QuarterTurnLatch", Prefix + "Latch",
                 { LatchX, FrontY - 0.008, 0.5 * (Z0 + Z1) }, { 0.020, 0.016, 0.036 }, "Hardware", 0.003);
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                      7. TROUGHED BELT CONVEYOR (CEMA 3-ROLL TANGENT ENVELOPE)
//------------------------------------------------------------------------------------------------------------------------

void BuildFactoryBeltConveyor(SolidArcCadAccumulator& Rec)
{
    const double Len      = std::clamp(Rec.ReadScalar("Length", 9.00), 3.00, 24.00);
    const double BeltW    = std::clamp(Rec.ReadScalar("BeltWidth", 0.80), 0.40, 1.60);
    const double Height   = std::clamp(Rec.ReadScalar("BeltHeight", 1.60), 0.80, 4.00);
    const double Incline  = std::clamp(Rec.ReadScalar("InclineDeg", 0.0), 0.0, 20.0);
    const int    Bays     = std::clamp(Rec.ReadCount("SupportBays", 3), 2, 6);
    const int    TroughCh = std::clamp(Rec.ReadCount("TroughAngleDeg", 2), 0, 3);
    const bool   Guard    = Rec.ReadToggle("DriveGuardEnabled", true);
    const bool   Hood     = Rec.ReadToggle("WeatherHoodEnabled", false);

    const double TroughAngles[4] = { 0.0, 20.0, 35.0, 45.0 };
    const double Trough  = TroughAngles[TroughCh] * DegToRadFactor;
    const double Slope   = std::tan(Incline * DegToRadFactor);
    const double HalfL   = 0.5 * Len;
    const double FrameY  = 0.5 * BeltW + 0.18;
    auto ZAt = [&](double X) { return Height + X * Slope; };
    const Vector3 BeltDir = Normalize({ 1.0, 0.0, Slope });
    const Vector3 BeltUp  = Normalize({ -Slope, 0.0, 1.0 });
    constexpr double BeltT = 0.012;
    constexpr double DrumR = 0.200;
    constexpr double RollR = 0.048;
    const double CtrW  = 0.38 * BeltW;
    const double WingL = std::max(0.08, (BeltW - CtrW) / (2.0 * std::max(0.25, std::cos(Trough))));

    // Lattice side trusses (filleted C200 top chords + SHS bottom chords + alternating Warren diagonals + verticals)
    for (int SY = -1; SY <= 1; SY += 2)
    {
        const double Y = double(SY) * FrameY;
        // ONE welded truss side frame per side (StructureBlue): C200 top chord + SHS bottom chord + Warren diagonals + posts.
        JointDetail::WeldmentBuilder Truss(Rec, IndexedTag("ConveyorTrussWeldment", SY), SketcherStudioMatcap, "StructureBlue");
        AddChannel(Rec, "Factory.ConveyorChord", IndexedTag("TrussTopChordC200", SY),
                   { -HalfL, Y, ZAt(-HalfL) - 0.18 }, { HalfL, Y, ZAt(HalfL) - 0.18 },
                   0.20, 0.075, 0.008, 0.011, { 0.0, 0.0, 1.0 }, "StructureBlue", &Truss);
        Truss.Member(IndexedTag("TrussBottomChordSHS80", SY).c_str(),
                     { -HalfL + 0.15, Y, ZAt(-HalfL + 0.15) - 0.50 }, { HalfL - 0.15, Y, ZAt(HalfL - 0.15) - 0.50 },
                     0.08, 0.08, { 0.0, 0.0, 1.0 }, 0.0);
        const int Panels = std::max(2, int(std::ceil((Len - 0.30) / 1.10)));
        for (int P = 0; P < Panels; ++P)
        {
            const double X0 = -HalfL + 0.15 + (Len - 0.30) * double(P) / double(Panels);
            const double X1 = -HalfL + 0.15 + (Len - 0.30) * double(P + 1) / double(Panels);
            const bool UpRight = (P % 2 == 0);
            Truss.Member(IndexedTag("WarrenDiagonal", (SY + 1) * 64 + P).c_str(),
                         { X0, Y, ZAt(X0) - (UpRight ? 0.48 : 0.12) },
                         { X1, Y, ZAt(X1) - (UpRight ? 0.12 : 0.48) },
                         0.045, 0.045, { 0.0, 1.0, 0.0 }, 0.0);
            Truss.Member(IndexedTag("TrussVerticalPost", (SY + 1) * 64 + P).c_str(),
                         { X0, Y, ZAt(X0) - 0.49 }, { X0, Y, ZAt(X0) - 0.10 },
                         0.045, 0.045, { 0.0, 1.0, 0.0 }, 0.0);
        }
        (void)Truss.Finish(BlendProfile::Chamfer, 0.0008, 0.005);
    }

    // Head & tail drums + shafts + pillow blocks + exact 180-deg belt wraps tangent to carrying & return runs.
    const double BeltHalf = HalfL - 0.06;
    for (int SX = -1; SX <= 1; SX += 2)
    {
        const double DX = double(SX) * BeltHalf;
        const double DZ = ZAt(DX) - (DrumR + 0.5 * BeltT) / std::max(0.8, BeltUp.Z);
        const Vector3 DC { DX, 0.0, DZ };
        AddRoundMember(Rec, "Factory.ConveyorDrum", SX < 0 ? "TailPulley400" : "HeadDrivePulley400",
                       { DX, -0.5 * BeltW - 0.03, DZ }, { DX, 0.5 * BeltW + 0.03, DZ }, DrumR, "MachinedSteel");
        AddRoundMember(Rec, "Factory.PulleyShaft", SX < 0 ? "TailShaft" : "HeadDriveShaft",
                       { DX, -FrameY - 0.16, DZ }, { DX, FrameY + 0.16, DZ }, 0.035, "MachinedSteel");
        for (int SY = -1; SY <= 1; SY += 2)
        {
            const double BY = double(SY) * (FrameY - 0.02);
            const double SeatZ = ZAt(DX) - 0.30;
            AddBoxAt(Rec, "Factory.EndBearingStool", IndexedTag("EndBearingStool", (SX + 1) + (SY + 1) / 2),
                     { DX, BY, SeatZ - 0.02 }, { 0.24, 0.14, 0.06 }, "StructureBlue");
            AddPillowBlockBearing(Rec, IndexedTag(SX < 0 ? "TailTakeupPlummer" : "HeadPlummerBlock", SY),
                                  { DX, BY, DZ }, { 0.0, 1.0, 0.0 }, 0.035, SeatZ + 0.010);
        }
        // Half-cylindrical 12 mm belt wrap revolved about pulley shaft Y, tangent at both belt runs
        // Revolve about shaft Y from top (+BeltUp) around +X outer half at head, and from bottom (-BeltUp)
        // around -X outer half at tail: both 180-deg wraps stay exactly tangent to carrying & return belt runs.
        const Vector3 RadialStart = (SX > 0) ? BeltUp : (BeltUp * -1.0);
        const OrthonormalBasis PulleyMeridian = ConstructCustomBasis(DC, RadialStart, { 0.0, 1.0, 0.0 });
        const std::string WrapKey = Rec.RevolveMeridian(
            PulleyMeridian,
            { { DrumR - 0.001, -0.5 * BeltW }, { DrumR + BeltT, -0.5 * BeltW },
              { DrumR + BeltT,  0.5 * BeltW }, { DrumR - 0.001,  0.5 * BeltW } },
            PiConstant, FeatureCombination::Separate, {}, "Factory.BeltDrumWrap");
        Rec.LabelAndStyleBody(WrapKey, SX < 0 ? "TailBeltWrap180" : "HeadBeltWrap180", SketcherStudioMatcap, "DarkRubber");
    }

    // Tail screw take-up rods + nut blocks connecting tail bearing stools to truss end plates
    for (int SY = -1; SY <= 1; SY += 2)
    {
        const double BY = double(SY) * (FrameY - 0.02);
        const double TZ = ZAt(-BeltHalf) - 0.29;
        AddBoxAt(Rec, "Factory.TakeupEndPlate", IndexedTag("TakeupAnchorPlate", SY),
                 { -HalfL + 0.02, BY, TZ }, { 0.020, 0.14, 0.18 }, "StructureBlue");
        AddRoundMember(Rec, "Factory.TakeupScrew", IndexedTag("TakeupThreadedRodM24", SY),
                       { -HalfL - 0.06, BY, TZ }, { -BeltHalf + 0.12, BY, TZ }, 0.012, "Hardware");
    }

    // Continuous center carrying belt + inclined wing strips exactly tangent to all 3 CEMA rollers + flat return run.
    const double ZInOffset = -0.5 * BeltT;
    AddBoxMember(Rec, "Factory.CarryingBeltCentre", "TroughedBeltCentreRun",
                 Vector3{ -BeltHalf, 0.0, ZAt(-BeltHalf) } + BeltUp * ZInOffset,
                 Vector3{  BeltHalf, 0.0, ZAt( BeltHalf) } + BeltUp * ZInOffset,
                 CtrW + 0.004, BeltT, BeltUp, "DarkRubber");
    for (int SY = -1; SY <= 1; SY += 2)
    {
        const Vector3 WingUp = Normalize({ -Slope * BeltUp.Z, -double(SY) * std::sin(Trough), std::cos(Trough) * BeltUp.Z });
        const double  YW = double(SY) * (0.5 * CtrW + 0.5 * WingL * std::cos(Trough));
        const double  ZW = 0.5 * WingL * std::sin(Trough);
        AddBoxMember(Rec, "Factory.CarryingBeltWing", IndexedTag("TroughedBeltWing", SY),
                     { -BeltHalf, YW, ZAt(-BeltHalf) + ZW - 0.5 * BeltT },
                     {  BeltHalf, YW, ZAt( BeltHalf) + ZW - 0.5 * BeltT },
                     WingL + 0.004, BeltT, WingUp, "DarkRubber");
    }
    AddBoxMember(Rec, "Factory.ReturnBelt", "FlatReturnBeltRun",
                 { -BeltHalf, 0.0, ZAt(-BeltHalf) - 2.0 * DrumR - 1.5 * BeltT },
                 {  BeltHalf, 0.0, ZAt( BeltHalf) - 2.0 * DrumR - 1.5 * BeltT },
                 BeltW, BeltT, BeltUp, "DarkRubber");

    // CEMA 3-roll idler stations: rollers tangent to belt underside (zero gap, zero interpenetration) on yellow C-brackets.
    const int Sets = std::max(2, int(std::round((Len - 0.8) / 1.05)));
    for (int S = 1; S < Sets; ++S)
    {
        const double X = -HalfL + 0.4 + (Len - 0.8) * double(S) / double(Sets);
        const double Z = ZAt(X);
        AddBoxMember(Rec, "Factory.IdlerCrossFrame", IndexedTag("IdlerCrossStringer", S),
                     { X, -FrameY + 0.02, Z - 0.14 }, { X, FrameY - 0.02, Z - 0.14 },
                     0.05, 0.08, { 0.0, 0.0, 1.0 }, "CraneYellow");
        // Centre roller: top touches belt underside at Z - BeltT
        AddRoundMember(Rec, "Factory.IdlerRoll", IndexedTag("CentreIdlerRoll", S),
                       { X, -0.5 * CtrW, Z - BeltT - RollR }, { X, 0.5 * CtrW, Z - BeltT - RollR }, RollR, "MachinedSteel");
        for (int SY = -1; SY <= 1; SY += 2)
        {
            // Roller centre offset from belt inner line by RollR along inward normal (+sin T, -cos T) in (Y, Z)
            const double Y0 = double(SY) * (0.5 * CtrW + RollR * std::sin(Trough));
            const double Z0 = Z - BeltT - RollR * std::cos(Trough);
            const double Y1 = Y0 + double(SY) * WingL * std::cos(Trough);
            const double Z1 = Z0 + WingL * std::sin(Trough);
            AddRoundMember(Rec, "Factory.IdlerWing", IndexedTag("WingIdlerRoll", S * 2 + (SY + 1) / 2),
                           { X, Y0, Z0 }, { X, Y1, Z1 }, RollR, "MachinedSteel");
            // Wing support bracket from cross frame up under outer roller end
            AddBoxMember(Rec, "Factory.IdlerWingBracket", IndexedTag("WingIdlerBracket", S * 2 + (SY + 1) / 2),
                         { X, double(SY) * (FrameY - 0.06), Z - 0.14 },
                         { X, Y1 - double(SY) * 0.03 * std::cos(Trough), Z1 - 0.03 * std::sin(Trough) },
                         0.04, 0.008, { 1.0, 0.0, 0.0 }, "CraneYellow");
        }
        if (S % 2 == 0)
        {
            AddRoundMember(Rec, "Factory.ReturnIdler", IndexedTag("ReturnIdlerRoll", S),
                           { X, -0.5 * BeltW, Z - 2.0 * DrumR - 2.0 * BeltT - RollR },
                           { X,  0.5 * BeltW, Z - 2.0 * DrumR - 2.0 * BeltT - RollR }, RollR, "MachinedSteel");
            AddBoxMember(Rec, "Factory.ReturnIdlerHanger", IndexedTag("ReturnIdlerHanger", S),
                         { X, -FrameY + 0.02, Z - 0.48 }, { X, FrameY - 0.02, Z - 0.48 },
                         0.04, 0.04, { 0.0, 0.0, 1.0 }, "StructureBlue");
        }
    }

    // Ground support bents on concrete piers + knee braces + transverse bearer under truss bottom chords.
    for (int B = 0; B < Bays; ++B)
    {
        const double BX   = -HalfL + 0.75 + (Len - 1.50) * double(B) / double(Bays - 1);
        const double BentZ= ZAt(BX) - 0.54;
        // ONE welded bent per bay (StructureGrey): cap beam + two legs + knee braces + cross tie.
        JointDetail::WeldmentBuilder BentFrame(Rec, IndexedTag("ConveyorBentWeldment", B), SketcherStudioMatcap, "StructureGrey");
        BentFrame.Member(IndexedTag("BentCapChannel", B).c_str(),
                         { BX, -FrameY - 0.06, BentZ - 0.03 }, { BX, FrameY + 0.06, BentZ - 0.03 },
                         0.10, 0.10, { 0.0, 0.0, 1.0 }, 0.0);
        for (int SY = -1; SY <= 1; SY += 2)
        {
            const double LY = double(SY) * FrameY;
            const PierFootingResult Foot = AddConcretePierFooting(
                Rec, IndexedTag("ConveyorPier", B * 2 + (SY + 1) / 2), { BX, LY, 0.0 }, 0.24, 0.24, 0.10, 0.020);
            BentFrame.Member(IndexedTag("SupportLegSHS100", B * 2 + (SY + 1) / 2).c_str(),
                             { BX, LY, Foot.SteelTopZ - WeldOverlap }, { BX, LY, BentZ + 0.02 },
                             0.10, 0.10, { 0.0, 0.0, 1.0 }, 0.0);
            if (BentZ > 0.85)
            {
                BentFrame.Member(IndexedTag("BentKneeBrace", B * 2 + (SY + 1) / 2).c_str(),
                                 { BX, LY, BentZ - 0.45 }, { BX, LY - double(SY) * 0.38, BentZ - 0.05 },
                                 0.06, 0.06, { 0.0, 0.0, 1.0 }, 0.0);
            }
        }
        if (BentZ > 0.70)
        {
            BentFrame.Member(IndexedTag("BentHorizontalTie", B).c_str(),
                             { BX, -FrameY, 0.45 * BentZ }, { BX, FrameY, 0.45 * BentZ },
                             0.07, 0.07, { 0.0, 0.0, 1.0 }, 0.0);
        }
        (void)BentFrame.Finish(BlendProfile::Chamfer, 0.0008, 0.005);
    }

    // Head drive: welded drive stool tied directly into +Y head truss + finned shaft-mounted gearmotor + louvred guard.
    const double HeadX = BeltHalf;
    const double HeadZ = ZAt(HeadX) - (DrumR + 0.5 * BeltT) / std::max(0.8, BeltUp.Z);
    const double DriveY = FrameY + 0.42;
    const double StoolTop = HeadZ - 0.16;
    AddBoxMember(Rec, "Factory.DriveStoolPost", "HeadDriveStoolColumn",
                 { HeadX - 0.10, FrameY, ZAt(HeadX - 0.10) - 0.48 }, { HeadX - 0.10, DriveY, StoolTop - 0.02 },
                 0.08, 0.08, { 1.0, 0.0, 0.0 }, "StructureGrey");
    AddBoxMember(Rec, "Factory.DriveStoolArm", "HeadDriveStoolTopArm",
                 { HeadX, FrameY - 0.04, StoolTop - 0.04 }, { HeadX, DriveY + 0.22, StoolTop - 0.04 },
                 0.24, 0.08, { 0.0, 0.0, 1.0 }, "StructureGrey");
    AddFootMountedGearmotor(Rec, "ConveyorHeadDrive", { HeadX, DriveY, HeadZ }, { 0.0, 1.0, 0.0 }, 0.14, 0.44, StoolTop);
    // Torque-reaction arm tying gearmotor casing back to head frame
    AddBoxMember(Rec, "Factory.TorqueArm", "GearboxTorqueReactionArm",
                 { HeadX + 0.12, FrameY + 0.20, HeadZ - 0.08 }, { HeadX - 0.30, FrameY, ZAt(HeadX - 0.30) - 0.25 },
                 0.04, 0.012, { 0.0, 1.0, 0.0 }, "Hardware");
    if (Guard)
    {
        const std::string GKey = AddBoxAt(Rec, "Factory.DriveGuard", "LouvredCouplingGuard",
                                          { HeadX, FrameY + 0.13, HeadZ }, { 0.26, 0.22, 0.26 }, "CraneYellow", 0.025);
        for (int L = 0; L < 3; ++L)
        {
            (void)Rec.ExtrudeSlot(ConstructBasisYZ({ HeadX - 0.14, FrameY + 0.13, HeadZ - 0.05 + 0.05 * double(L) }),
                                  { -0.06, 0.0 }, { 0.06, 0.0 }, 0.006, 0.28,
                                  FeatureCombination::Difference, GKey, "Factory.GuardLouvre");
        }
    }

    if (Hood)
    {
        const double HoodR = 0.5 * BeltW + 0.30;
        const OrthonormalBasis HoodPlane = ConstructCustomBasis(
            { -HalfL + 0.12, 0.0, ZAt(-HalfL + 0.12) + WingL * std::sin(Trough) + 0.04 }, BeltUp, BeltDir);
        const double HoodLen = (Len - 0.24) / std::max(0.8, BeltDir.X);
        const std::string HoodKey = Rec.RevolveMeridian(
            HoodPlane, { { HoodR - 0.003, 0.0 }, { HoodR, 0.0 }, { HoodR, HoodLen }, { HoodR - 0.003, HoodLen } },
            PiConstant, FeatureCombination::Separate, {}, "Factory.WeatherHood");
        Rec.LabelAndStyleBody(HoodKey, "GalvanizedWeatherHood", SketcherStudioMatcap, "Galvanized");
        // Hood support ribs tying hood down onto truss top chords every ~2 m
        const int Ribs = std::max(2, int(std::ceil(Len / 2.2)));
        for (int R = 0; R <= Ribs; ++R)
        {
            const double X = -HalfL + 0.20 + (Len - 0.40) * double(R) / double(Ribs);
            for (int SY = -1; SY <= 1; SY += 2)
            {
                AddBoxMember(Rec, "Factory.HoodSaddle", IndexedTag("HoodSaddlePost", R * 2 + (SY + 1) / 2),
                             { X, double(SY) * FrameY, ZAt(X) - 0.10 },
                             { X, double(SY) * (HoodR - 0.02), ZAt(X) + WingL * std::sin(Trough) + 0.05 },
                             0.04, 0.04, { 1.0, 0.0, 0.0 }, "StructureGrey");
            }
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                      8. BOLTED BULK STORAGE SILO WITH EAVE WALKWAY RING
//------------------------------------------------------------------------------------------------------------------------

void BuildFactoryStorageSilo(SolidArcCadAccumulator& Rec)
{
    const double Diam     = std::clamp(Rec.ReadScalar("Diameter", 3.00), 1.50, 6.00);
    const double CylH     = std::clamp(Rec.ReadScalar("CylinderHeight", 6.00), 2.50, 12.00);
    const double ClearH   = std::clamp(Rec.ReadScalar("GroundClearance", 1.40), 0.80, 3.00);
    const double HopperDeg= std::clamp(Rec.ReadScalar("HopperAngleDeg", 60.0), 45.0, 70.0);
    const int    Legs     = std::clamp(Rec.ReadCount("SupportLegs", 4), 4, 8);
    const bool   RoofRail = Rec.ReadToggle("RoofGuardrailEnabled", true);
    const bool   Ladder   = Rec.ReadToggle("LadderEnabled", true);
    const bool   LCage    = Rec.ReadToggle("LadderCageEnabled", true);
    const bool   Vent     = Rec.ReadToggle("RoofVentEnabled", true);

    const double R       = 0.5 * Diam;
    const double ROut    = std::clamp(0.06 * Diam, 0.12, 0.22);
    const double Wall    = 0.010;
    const double HopRad  = HopperDeg * DegToRadFactor;
    const double ZHop0   = ClearH + 0.30;
    const double ZHop1   = ZHop0 + (R - ROut) * std::tan(HopRad);
    const double ZTop    = ZHop1 + CylH;
    const double RoofH   = R * std::tan(20.0 * DegToRadFactor);

    // Flanged discharge spout + pneumatic/manual slide gate + bolted outlet flange
    AddVerticalRevolve(Rec, "Factory.SiloOutlet", "DischargeSpout", { 0.0, 0.0, ClearH },
                       { { ROut - Wall, 0.0 }, { ROut, 0.0 }, { ROut, 0.32 }, { ROut - Wall, 0.32 } }, "MachinedSteel");
    AddVerticalRevolve(Rec, "Factory.OutletFlange", "DischargeBoltedFlange", { 0.0, 0.0, ClearH },
                       { { ROut - 0.01, 0.0 }, { ROut + 0.05, 0.0 }, { ROut + 0.05, 0.018 }, { ROut - 0.01, 0.018 } }, "Hardware");
    AddBoxAt(Rec, "Factory.SlideGate", "SlideGateFrame", { 0.0, 0.0, ClearH + 0.16 },
             { 2.6 * ROut + 0.28, 2.6 * ROut + 0.06, 0.08 }, "StructureBlue", 0.012);
    AddBoxMember(Rec, "Factory.SlideGateBlade", "SlideGateBladeAndHandle",
                 { 0.0, 0.0, ClearH + 0.16 }, { 1.8 * ROut + 0.34, 0.0, ClearH + 0.16 },
                 2.3 * ROut, 0.012, { 0.0, 0.0, 1.0 }, "MachinedSteel");
    AddRoundMember(Rec, "Factory.GateHandwheel", "SlideGateHandwheelStem",
                   { 1.8 * ROut + 0.30, 0.0, ClearH + 0.16 }, { 1.8 * ROut + 0.30, 0.0, ClearH + 0.42 }, 0.014, "SignalRed");

    // Conical mass-flow hopper: exact normal plate offset dr = Wall / sin(HopperAngle)
    const double Dr = Wall / std::sin(HopRad);
    AddVerticalRevolve(Rec, "Factory.SiloHopper", "MassFlowHopper60deg", { 0.0, 0.0, ZHop0 },
                       { { ROut, 0.0 }, { R, ZHop1 - ZHop0 }, { R - Dr, ZHop1 - ZHop0 }, { ROut - Dr, 0.0 } }, "SiloShell");

    // Cylindrical shell + bolted course bands + bottom compression ring
    AddVerticalRevolve(Rec, "Factory.SiloShell", "CylindricalSiloShell", { 0.0, 0.0, ZHop1 - 0.002 },
                       { { R - Wall, 0.0 }, { R, 0.0 }, { R, CylH + 0.002 }, { R - Wall, CylH + 0.002 } }, "SiloShell");
    const int Courses = std::max(2, int(std::round(CylH / 1.50)));
    for (int C = 1; C < Courses; ++C)
    {
        const double ZC = ZHop1 + CylH * double(C) / double(Courses);
        AddVerticalRevolve(Rec, "Factory.SiloCourseBand", IndexedTag("BoltedCourseFishplateBand", C), { 0.0, 0.0, ZC - 0.035 },
                           { { R - 0.002, 0.0 }, { R + 0.008, 0.0 }, { R + 0.008, 0.070 }, { R - 0.002, 0.070 } }, "SiloTrim");
        // 12 visible course-band splice bolts around ring
        for (int B = 0; B < 12; ++B)
        {
            const double A = TwoPiConstant * double(B) / 12.0;
            AddRoundMember(Rec, "Factory.CourseBolt", IndexedTag("CourseBandBolt", C * 16 + B),
                           { (R + 0.006) * std::cos(A), (R + 0.006) * std::sin(A), ZC },
                           { (R + 0.018) * std::cos(A), (R + 0.018) * std::sin(A), ZC }, 0.009, "Hardware");
        }
    }

    // Structural I-section ring girder + legs + X-bracing + struts = ONE shop-welded support frame (StructureBlue).
    const double RgIn = R - 0.08, RgOut = R + 0.10, RgH = 0.32, Fg = 0.020, Wg = 0.014;
    const double RgZ0 = ZHop1 - 0.30;
    // The ring girder REVOLVE stays a separate body: tessellation of the leg-unioned periodic revolve folds its chart
    // (face with loops crossing in chart space) even though the B-rep is kernel-sound. Legs/braces/struts weld into ONE
    // straight-member shop weldment (same finish), which meshes clean — the ring carries them as a bolted/welded seat.
    AddVerticalRevolve(Rec, "Factory.SiloRingGirder", "ISectionSupportRingGirder", { 0.0, 0.0, RgZ0 },
                       { { RgIn, 0.0 }, { RgOut, 0.0 }, { RgOut, Fg }, { R + Wg, Fg }, { R + Wg, RgH - Fg },
                         { RgOut, RgH - Fg }, { RgOut, RgH }, { RgIn, RgH }, { RgIn, RgH - Fg }, { R - Wg, RgH - Fg },
                         { R - Wg, Fg }, { RgIn, Fg } }, "StructureBlue");
    JointDetail::WeldmentBuilder SiloFrame(Rec, "SiloSupportFrameWeldment", SketcherStudioMatcap, "StructureBlue");

    // Hollow 20-deg conical roof annulus (r = 0.18 .. R+0.02) closed at apex by bolted fill-manway flange -> no axis self-cross.
    const double RApex = 0.18;
    const double ZApex = RoofH - RApex * std::tan(20.0 * DegToRadFactor);
    AddVerticalRevolve(Rec, "Factory.SiloRoof", "ConicalRoofPlate20deg", { 0.0, 0.0, ZTop },
                       { { R + 0.02, 0.0 }, { RApex, ZApex }, { RApex, ZApex - 0.008 }, { R + 0.02, -0.008 } }, "SiloTrim");
    AddVerticalRevolve(Rec, "Factory.RoofApexFlange", "BoltedApexFillFlange", { 0.0, 0.0, ZTop + ZApex - 0.010 },
                       { { 0.115, 0.0 }, { RApex + 0.04, 0.0 }, { RApex + 0.04, 0.020 }, { 0.115, 0.020 } }, "MachinedSteel");
    AddVerticalRevolve(Rec, "Factory.SiloFillPipe", "RoofFillStandpipe", { 0.0, 0.0, ZTop + ZApex + 0.008 },
                       { { 0.115, 0.0 }, { 0.130, 0.0 }, { 0.130, 0.40 }, { 0.115, 0.40 } }, "Galvanized");
    AddVerticalRevolve(Rec, "Factory.FillFlange", "FillPipeTopFlange", { 0.0, 0.0, ZTop + ZApex + 0.39 },
                       { { 0.110, 0.0 }, { 0.180, 0.0 }, { 0.180, 0.020 }, { 0.110, 0.020 } }, "Hardware");
    // 8 radial roof rafters following the 20-deg cone
    for (int RIdx = 0; RIdx < 8; ++RIdx)
    {
        const double A = TwoPiConstant * double(RIdx) / 8.0;
        AddBoxMember(Rec, "Factory.RoofRafter", IndexedTag("ConicalRoofRafter", RIdx),
                     { 0.22 * std::cos(A), 0.22 * std::sin(A), ZTop + ZApex - 0.015 },
                     { (R - 0.04) * std::cos(A), (R - 0.04) * std::sin(A), ZTop + 0.04 * std::tan(20.0 * DegToRadFactor) + 0.006 },
                     0.05, 0.012, { -std::sin(A), std::cos(A), 0.0 }, "SiloTrim");
    }
    if (Vent)
    {
        const double VX = 0.45 * R;
        const double VZ = ZTop + (R - VX) * std::tan(20.0 * DegToRadFactor);
        AddVerticalRevolve(Rec, "Factory.SiloVent", "PressureReliefVentCowl", { VX, 0.0, VZ - 0.02 },
                           { { 0.0, 0.0 }, { 0.15, 0.0 }, { 0.15, 0.26 }, { 0.23, 0.30 }, { 0.22, 0.33 }, { 0.0, 0.35 } }, "MachinedSteel");
    }

    // Support legs on concrete piers + FULL X-bracing (both diagonals) + horizontal struts between adjacent legs
    const double LegR = R + 0.04;
    for (int L = 0; L < Legs; ++L)
    {
        // Half-pitch azimuth offset: leg 0 must not straddle the revolve seam (+X) of the periodic ring faces.
        const double A0 = TwoPiConstant * double(L) / double(Legs) + std::numbers::pi / double(Legs);
        const double A1 = TwoPiConstant * double(L + 1) / double(Legs) + std::numbers::pi / double(Legs);
        const Vector3 P0 { LegR * std::cos(A0), LegR * std::sin(A0), 0.0 };
        const Vector3 P1 { LegR * std::cos(A1), LegR * std::sin(A1), 0.0 };
        const PierFootingResult Foot = AddConcretePierFooting(
            Rec, IndexedTag("SiloPier", L), P0, 0.34, 0.34, 0.15, 0.024);
        // Leg tongues run the FULL height of the I-ring (buried into the shell course above it) so the
        // union overlaps every ring plate — a 40 mm tip poking into the thin web slab boolean-fails.
        SiloFrame.Member(IndexedTag("SiloLegSHS160", L).c_str(),
                         { P0.X, P0.Y, Foot.SteelTopZ - WeldOverlap }, { P0.X, P0.Y, RgZ0 + 0.34 },
                         0.16, 0.16, { -std::sin(A0), std::cos(A0), 0.0 }, 0.0);
        const double ZB = std::max(Foot.SteelTopZ + 0.25, 0.45);
        const double ZT = RgZ0 - 0.05;
        const double ZM = 0.5 * (ZB + ZT);
        if (ZT > ZB + 0.35)
        {
            const Vector3 RadialMid = Normalize({ P0.X + P1.X, P0.Y + P1.Y, 0.0 });
            SiloFrame.Member(IndexedTag("SiloXBraceA", L).c_str(),
                             { P0.X, P0.Y, ZB }, { P1.X, P1.Y, ZT }, 0.055, 0.055, RadialMid, 0.0);
            SiloFrame.Member(IndexedTag("SiloXBraceB", L).c_str(),
                             Vector3{ P1.X, P1.Y, ZB } - RadialMid * 0.008, Vector3{ P0.X, P0.Y, ZT } - RadialMid * 0.008,
                             0.055, 0.055, RadialMid, 0.0);
            SiloFrame.Member(IndexedTag("SiloHorizontalStrut", L).c_str(),
                             { P0.X, P0.Y, ZM }, { P1.X, P1.Y, ZM }, 0.07, 0.07, RadialMid, 0.0);
        }
    }
    (void)SiloFrame.Finish(BlendProfile::Chamfer, 0.0006, 0.006);

    // Eave walkway ring at ZTop (R+0.02 .. R+0.58) on radial cantilever brackets + radial open bars + banding rings.
    // Roof perimeter guardrail stands ON this walkway outer band — never punched through a sloped cone!
    const double WalkROut = R + 0.58;
    const OrthonormalBasis ZPlane = ConstructCustomBasis({ 0.0, 0.0, 0.0 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 });
    AddVerticalRevolve(Rec, "Factory.EaveOuterBand", "EaveWalkwayOuterBandFB30x5", { 0.0, 0.0, ZTop - 0.030 },
                       { { WalkROut - 0.005, 0.0 }, { WalkROut, 0.0 }, { WalkROut, 0.030 }, { WalkROut - 0.005, 0.030 } }, "StructureGrey");
    const int RadialBars = std::max(24, int(std::round(TwoPiConstant * WalkROut / 0.16)));
    for (int B = 0; B < RadialBars; ++B)
    {
        const double A = TwoPiConstant * double(B) / double(RadialBars);
        AddBoxMember(Rec, "Factory.EaveGratingBar", IndexedTag("EaveRadialBar30x3", B),
                     { (R - 0.02) * std::cos(A), (R - 0.02) * std::sin(A), ZTop - 0.015 },
                     { WalkROut * std::cos(A), WalkROut * std::sin(A), ZTop - 0.015 },
                     0.003, 0.030, { 0.0, 0.0, 1.0 }, "Galvanized");
    }
    for (double RR : { R + 0.22, R + 0.42 })
    {
        const std::string K = Rec.RevolveCircleSection(ZPlane, RR, ZTop - 0.008, 0.004,
                                                       TwoPiConstant, FeatureCombination::Separate, {}, "Factory.EaveCrossRing");
        Rec.LabelAndStyleBody(K, "EaveGratingCrossRing", SketcherStudioMatcap, "Galvanized");
    }
    for (int B = 0; B < 12; ++B)
    {
        const double A = TwoPiConstant * double(B) / 12.0;
        const Vector3 Rad { std::cos(A), std::sin(A), 0.0 };
        AddBoxMember(Rec, "Factory.EaveBracket", IndexedTag("EaveCantileverBracket", B),
                     Rad * (R - 0.04) + Vector3{ 0.0, 0.0, ZTop - 0.05 },
                     Rad * WalkROut + Vector3{ 0.0, 0.0, ZTop - 0.05 }, 0.05, 0.08, { 0.0, 0.0, 1.0 }, "StructureGrey");
        AddBoxMember(Rec, "Factory.EaveKnee", IndexedTag("EaveDiagonalKnee", B),
                     Rad * (R + 0.004) + Vector3{ 0.0, 0.0, ZTop - 0.48 },
                     Rad * (WalkROut - 0.06) + Vector3{ 0.0, 0.0, ZTop - 0.08 }, 0.045, 0.045, { 0.0, 0.0, 1.0 }, "StructureGrey");
        // Clip pad on shell for knee
        AddBoxAt(Rec, "Factory.ShellClip", IndexedTag("ShellBracketClipPad", B),
                 Rad * (R + 0.004) + Vector3{ 0.0, 0.0, ZTop - 0.45 }, { 0.014, 0.12, 0.16 }, "Hardware");
    }

    if (RoofRail)
    {
        const double RailR = WalkROut - 0.025;
        for (int Level = 0; Level < 2; ++Level)
        {
            const std::string K = Rec.RevolveCircleSection(
                ZPlane, RailR, ZTop + (Level == 0 ? 1.10 : 0.55), Level == 0 ? 0.0212 : 0.0168,
                TwoPiConstant, FeatureCombination::Separate, {}, "Factory.SiloRoofRail");
            Rec.LabelAndStyleBody(K, Level == 0 ? "EaveHandrailRing42" : "EaveKneeRailRing34", SketcherStudioMatcap, "CraneYellow");
        }
        AddVerticalRevolve(Rec, "Factory.EaveToeRing", "EaveCircularToeboard100x5", { 0.0, 0.0, ZTop + 0.006 },
                           { { WalkROut - 0.004, 0.0 }, { WalkROut + 0.001, 0.0 }, { WalkROut + 0.001, 0.100 }, { WalkROut - 0.004, 0.100 } },
                           "CraneYellow");
        const int Posts = std::max(12, Legs * 3);
        for (int PIdx = 0; PIdx < Posts; ++PIdx)
        {
            const double A = TwoPiConstant * double(PIdx) / double(Posts);
            const Vector3 PP { RailR * std::cos(A), RailR * std::sin(A), ZTop - 0.020 };
            AddRoundMember(Rec, "Factory.SiloRoofPost", IndexedTag("EaveStanchion42", PIdx),
                           PP, PP + Vector3{ 0.0, 0.0, 1.112 }, 0.0212, "CraneYellow");
        }
    }

    if (Ladder)
    {
        // Ladder at -Y side: standoff arms terminated onto curved shell clip plates tangent to cylinder at stile X.
        const double StileX = 0.282;
        const double ShellYAtStile = -std::sqrt(std::max(0.05, R * R - StileX * StileX));
        const double LadderY = ShellYAtStile - 0.22;
        AddCagedLadderAssembly(Rec, "SiloLadder", { 0.0, LadderY, 0.0 }, ZTop, 0.50, 0.28,
                               LCage, 0.75, 1.10, ShellYAtStile, true, "StructureGrey", "CraneYellow");
        // Arrival bridge from ladder walk-through (+Y of ladder) onto eave walkway outer band at -Y
        AddBoxMember(Rec, "Factory.SiloArrivalStep", "SiloLadderArrivalGrate",
                     { 0.0, LadderY + 0.20, ZTop - 0.015 }, { 0.0, -WalkROut + 0.02, ZTop - 0.015 },
                     0.55, 0.030, { 0.0, 0.0, 1.0 }, "Galvanized");
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                      9. MCC SWITCHGEAR LINEUP (IEC 61439 / ABB MNS-MCC FORM 4b)
//------------------------------------------------------------------------------------------------------------------------

void BuildFactorySwitchgearLineup(SolidArcCadAccumulator& Rec)
{
    const int    Bays     = std::clamp(Rec.ReadCount("BayCount", 4), 2, 8);
    const double BayW     = std::clamp(Rec.ReadScalar("BayWidth", 0.60), 0.50, 1.00);
    const double Height   = std::clamp(Rec.ReadScalar("Height", 2.20), 2.00, 2.40);
    const double Depth    = std::clamp(Rec.ReadScalar("Depth", 0.60), 0.50, 1.00);
    const bool   Plinth   = Rec.ReadToggle("PlinthEnabled", true);
    const bool   Lit      = Rec.ReadToggle("StatusLampsLit", true);
    const bool   Hmi      = Rec.ReadToggle("IncomerHmiEnabled", true);
    const bool   Trunking = Rec.ReadToggle("TopCableTrunkingEnabled", false);

    const double TotalW = double(Bays) * BayW;
    const double Z0     = Plinth ? 0.10 : 0.0;
    const double FrontY = -0.5 * Depth;

    if (Plinth)
    {
        // True C100 longitudinal channels front & rear + cross members: assembled base frame — cross members are
        // BOLTED to both channel webs (M12 hex bolts through web + SHS, visible on the plinth face), floor anchored.
        // Toe-in channel orientation (rear channel flipped 180 deg), webs mirror-symmetric at |y| = 0.297..0.300.
        AddChannel(Rec, "Factory.MccPlinthChannel", "PlinthC100-1",
                   { -0.5 * TotalW - 0.01, -(0.5 * Depth - 0.025), 0.050 },
                   {  0.5 * TotalW + 0.01, -(0.5 * Depth - 0.025), 0.050 },
                   0.100, 0.050, 0.006, 0.008, { 0.0, 0.0, 1.0 }, "StructureGrey");
        AddChannel(Rec, "Factory.MccPlinthChannel", "PlinthC100-2",
                   {  0.5 * TotalW + 0.01,  (0.5 * Depth - 0.025), 0.050 },
                   { -0.5 * TotalW - 0.01,  (0.5 * Depth - 0.025), 0.050 },
                   0.100, 0.050, 0.006, 0.008, { 0.0, 0.0, 1.0 }, "StructureGrey");
        for (int B = 0; B <= Bays; ++B)
        {
            const double X = -0.5 * TotalW + double(B) * BayW;
            AddBoxMember(Rec, "Factory.PlinthCross", IndexedTag("PlinthCrossMember", B),
                         { X, -0.5 * Depth + 0.0135, 0.045 }, { X, 0.5 * Depth - 0.0135, 0.045 },
                         0.05, 0.09, { 0.0, 0.0, 1.0 }, "StructureGrey");
            for (int SY = -1; SY <= 1; SY += 2)
            {
                // Head on the outer web face; shank through web + SHS end (6 mm grip, no far nut needed).
                const double Wy = double(SY) * (0.5 * Depth + 0.0015);
                JointDetail::AddHexBoltAssembly(Rec, IndexedTag("PlinthCrossBolt", B * 2 + (SY + 1) / 2),
                                                { X, Wy, 0.050 }, { 0.0, -double(SY), 0.0 },
                                                0.022, 0.010, "Hardware", "CncAluminium", false);
            }
        }
        for (int B = 0; B <= Bays; ++B)
        {
            const double X = -0.5 * TotalW + double(B) * BayW;
            if (B == 0 || B == Bays)
            {
                for (int SY = -1; SY <= 1; SY += 2)
                    AddHexAnchorBolt(Rec, IndexedTag("PlinthFloorAnchor", (B == 0 ? 0 : 2) + (SY + 1) / 2),
                                     { X + (B == 0 ? 0.08 : -0.08), double(SY) * (0.5 * Depth - 0.06), 0.0 }, 0.012, -0.02, 0.016);
            }
        }
    }

    for (int B = 0; B < Bays; ++B)
    {
        const double XC = -0.5 * TotalW + (double(B) + 0.5) * BayW;
        const double XL = -0.5 * TotalW + double(B) * BayW;
        // Hollow 2 mm folded sheet carcass (front open behind doors) — real sheet mass instead of solid steel block
        AddHollowCabinetShell(Rec, IndexedTag("MccFoldedCarcass", B), { XC, 0.006, Z0 }, Z0,
                              BayW - 0.002, Depth - 0.016, Height, 0.002, "CabinetGrey");
        // Internal mounting backplate & horizontal busbar support rail visible at door reveals
        AddBoxAt(Rec, "Factory.MccBackplate", IndexedTag("GalvanizedMountingPlate", B),
                 { XC, 0.5 * Depth - 0.024, Z0 + 0.5 * Height }, { BayW - 0.05, 0.003, Height - 0.08 }, "Galvanized");
        // Roof bay-joint fishplates + drilled lifting eye plates (2 per bay) with real through-holes
        for (int S = -1; S <= 1; S += 2)
        {
            const double EX = XC + double(S) * (0.5 * BayW - 0.09);
            const OrthonormalBasis EyePlane = ConstructCustomBasis({ EX - 0.004, 0.0, Z0 + Height - 0.01 }, { 0.0, 1.0, 0.0 }, { 0.0, 0.0, 1.0 });
            std::vector<Vector2> EyeOutline = { { -0.07, 0.0 }, { 0.07, 0.0 }, { 0.045, 0.075 }, { -0.045, 0.075 } };
            const std::string EyeKey = ExtrudeProfile(Rec, 
                EyePlane, EyeOutline, 0.012, SketchCornerShape::Fillet, 0.008,
                FeatureCombination::Separate, {}, "Factory.LiftingEye");
            (void)Rec.ExtrudeCircle(ConstructCustomBasis({ EX - 0.010, 0.0, Z0 + Height + 0.042 }, { 0.0, 1.0, 0.0 }, { 0.0, 0.0, 1.0 }),
                                    0.0, 0.0, 0.016, 0.020, FeatureCombination::Difference, EyeKey, "Factory.LiftingEyeHole");
            Rec.LabelAndStyleBody(EyeKey, IndexedTag("DrilledLiftingEye", B * 2 + (S + 1) / 2), SketcherStudioMatcap, "StructureGrey");
        }

        const bool   Incomer = (B == 0 && Hmi);
        const double BusH    = 0.26;
        const double BotH    = 0.20;
        // Form 4b top busbar door with ventilation louvre slots + hinges + rating label
        const double BusZ0 = Z0 + Height - BusH, BusZ1 = Z0 + Height - 0.006;
        const std::string BusDoor = AddBoxAt(Rec, "Factory.MccBusDoor", IndexedTag("BusbarCompartmentDoor", B),
                                             { XC, FrontY - 0.006, 0.5 * (BusZ0 + BusZ1) },
                                             { BayW - 0.012, 0.018, BusH - 0.012 }, "CabinetDoor", 0.002);
        for (int L = 0; L < 4; ++L)
        {
            (void)Rec.ExtrudeSlot(ConstructBasisXZ({ XC + 0.5 * (BayW - 0.12), FrontY - 0.020, BusZ0 + 0.05 + 0.04 * double(L) }),
                                  { -0.10, 0.0 }, { 0.10, 0.0 }, 0.005, 0.030,
                                  FeatureCombination::Difference, BusDoor, "Factory.BusDoorLouvre");
        }
        AddDoorHardware(Rec, IndexedTag("BusDoor", B), XL + 0.014, XL + BayW - 0.026, FrontY - 0.015, BusZ0 + 0.01, BusZ1 - 0.01);
        AddBoxAt(Rec, "Factory.Nameplate", IndexedTag("BayCircuitNameplate", B),
                 { XC - 0.12, FrontY - 0.017, BusZ1 - 0.05 }, { 0.12, 0.003, 0.028 }, "Hardware", 0.002);

        // Bottom cable-entry gland door + louvres
        const std::string GlandDoor = AddBoxAt(Rec, "Factory.MccGlandDoor", IndexedTag("CableGlandDoor", B),
                                               { XC, FrontY - 0.006, Z0 + 0.5 * BotH + 0.003 },
                                               { BayW - 0.012, 0.018, BotH - 0.008 }, "CabinetDoor", 0.002);
        for (int L = 0; L < 3; ++L)
        {
            (void)Rec.ExtrudeSlot(ConstructBasisXZ({ XC, FrontY - 0.020, Z0 + 0.05 + 0.045 * double(L) }),
                                  { -0.16, 0.0 }, { 0.16, 0.0 }, 0.005, 0.030,
                                  FeatureCombination::Difference, GlandDoor, "Factory.GlandDoorLouvre");
        }
        AddDoorHardware(Rec, IndexedTag("GlandDoor", B), XL + 0.014, XL + BayW - 0.026, FrontY - 0.015, Z0 + 0.01, Z0 + BotH - 0.005);

        // Full-height vertical cable wireway door on right with hinges
        const double WireW = 0.10;
        AddBoxAt(Rec, "Factory.MccWireway", IndexedTag("VerticalWirewayDoor", B),
                 { XL + BayW - 0.5 * WireW - 0.004, FrontY - 0.009, Z0 + 0.5 * Height },
                 { WireW - 0.006, 0.018, Height - 0.012 }, "CabinetDoor", 0.002);
        AddDoorHardware(Rec, IndexedTag("WirewayDoor", B), XL + BayW - WireW, XL + BayW - 0.014,
                        FrontY - 0.018, Z0 + BotH + 0.02, Z0 + Height - BusH - 0.02);

        const double MidH  = Height - BusH - BotH - 0.024;
        const double DoorW = BayW - WireW - 0.020;
        const double DoorX = XL + 0.006 + 0.5 * DoorW;
        if (Incomer)
        {
            const double MidZ = Z0 + BotH + 0.012 + 0.5 * MidH;
            AddBoxAt(Rec, "Factory.MccIncomerDoor", "MainIncomerACBDoor",
                     { DoorX, FrontY - 0.008, MidZ }, { DoorW, 0.020, MidH }, "CabinetDoor", 0.003);
            AddDoorHardware(Rec, "IncomerDoor", XL + 0.010, DoorX + 0.5 * DoorW - 0.022, FrontY - 0.018,
                            MidZ - 0.5 * MidH + 0.02, MidZ + 0.5 * MidH - 0.02);
            AddBoxAt(Rec, "Factory.HmiBezel", "IncomerHmiBezel",
                     { DoorX, FrontY - 0.024, MidZ + 0.34 }, { 0.26, 0.020, 0.19 }, "Hardware", 0.008);
            AddBoxAt(Rec, "Factory.HmiScreen", "IncomerHmiScreen",
                     { DoorX, FrontY - 0.035, MidZ + 0.34 }, { 0.22, 0.004, 0.15 }, "HmiGlow", 0.004);
            // Three phase/multifunction meter windows below HMI
            for (int M = -1; M <= 1; ++M)
            {
                AddBoxAt(Rec, "Factory.MeterBezel", IndexedTag("MultifunctionMeter", M + 1),
                         { DoorX + double(M) * 0.095, FrontY - 0.023, MidZ + 0.10 }, { 0.075, 0.012, 0.075 }, "Hardware", 0.004);
                AddBoxAt(Rec, "Factory.MeterGlass", IndexedTag("MeterDisplayGlass", M + 1),
                         { DoorX + double(M) * 0.095, FrontY - 0.030, MidZ + 0.10 }, { 0.055, 0.003, 0.040 }, "GlassDark");
            }
            AddBoxAt(Rec, "Factory.AcbEscutcheon", "AcbRotaryEscutcheon",
                     { DoorX, FrontY - 0.022, MidZ - 0.18 }, { 0.11, 0.012, 0.15 }, "CraneYellow", 0.008);
            AddBoxAt(Rec, "Factory.AcbHandle", "AcbRotaryGrip",
                     { DoorX, FrontY - 0.036, MidZ - 0.18 }, { 0.024, 0.024, 0.10 }, "SignalRed", 0.006);
            AddRoundMember(Rec, "Factory.EstopCollar", "EstopYellowCollar",
                           { DoorX, FrontY - 0.018, MidZ - 0.46 }, { DoorX, FrontY - 0.028, MidZ - 0.46 }, 0.032, "CraneYellow");
            AddRoundMember(Rec, "Factory.EstopButton", "EstopRedMushroom",
                           { DoorX, FrontY - 0.028, MidZ - 0.46 }, { DoorX, FrontY - 0.054, MidZ - 0.46 }, 0.023, "SignalRed");
            continue;
        }

        // 12E (300 mm) / 8E withdrawable starter drawers with 4 mm reveals
        const int    Units = std::clamp(int(std::lround(MidH / 0.30)), 3, 6);
        const double UnitH = MidH / double(Units);
        for (int U = 0; U < Units; ++U)
        {
            const double UZ = Z0 + BotH + 0.012 + (double(U) + 0.5) * UnitH;
            const int    Id = B * 8 + U;
            AddBoxAt(Rec, "Factory.MccDrawer", IndexedTag("WithdrawableDrawerFront", Id),
                     { DoorX, FrontY - 0.008, UZ }, { DoorW, 0.020, UnitH - 0.005 }, "DrawerFace", 0.002);
            const double HX = DoorX + 0.5 * DoorW - 0.085;
            AddBoxAt(Rec, "Factory.MccEscutcheon", IndexedTag("DisconnectBezel", Id),
                     { HX, FrontY - 0.021, UZ }, { 0.068, 0.010, 0.068 }, "CraneYellow", 0.005);
            AddBoxAt(Rec, "Factory.MccHandle", IndexedTag("RotaryDisconnectGrip", Id),
                     { HX, FrontY - 0.034, UZ }, { 0.016, 0.020, 0.050 }, "Hardware", 0.004);
            // Test / isolated position indicator strip + circuit tag holder
            AddBoxAt(Rec, "Factory.DrawerTag", IndexedTag("DrawerCircuitTag", Id),
                     { DoorX - 0.04, FrontY - 0.020, UZ - 0.045 }, { 0.14, 0.004, 0.022 }, "Galvanized", 0.002);
            const char* LampCh[3] = { Lit ? "LampRed" : "Hardware", Lit ? "LampAmber" : "Hardware", Lit ? "LampGreen" : "Hardware" };
            for (int L = 0; L < 3; ++L)
            {
                const double LX = DoorX - 0.5 * DoorW + 0.065 + double(L) * 0.052;
                AddRoundMember(Rec, "Factory.LampBezel", IndexedTag("PilotChromeBezel", Id * 3 + L),
                               { LX, FrontY - 0.018, UZ + 0.030 }, { LX, FrontY - 0.022, UZ + 0.030 }, 0.014, "MachinedSteel");
                AddRoundMember(Rec, "Factory.PilotLamp", IndexedTag("PilotLamp22mm", Id * 3 + L),
                               { LX, FrontY - 0.022, UZ + 0.030 }, { LX, FrontY - 0.030, UZ + 0.030 }, 0.010, LampCh[L]);
            }
        }
    }

    if (Trunking)
    {
        const double ZT = Z0 + Height + 0.06;
        // Support brackets from roof lifting angles up to trunking
        for (int B = 0; B <= Bays; ++B)
        {
            const double X = -0.5 * TotalW + double(B) * BayW + (B == 0 ? 0.10 : (B == Bays ? -0.10 : 0.0));
            AddBoxMember(Rec, "Factory.TrunkingBracket", IndexedTag("TrunkingSupportBracket", B),
                         { X, 0.0, Z0 + Height - 0.01 }, { X, 0.0, ZT }, 0.04, 0.04, { 0.0, 1.0, 0.0 }, "StructureGrey");
        }
        AddHollowCabinetShell(Rec, "TopCableTrunkingU", { 0.0, 0.0, ZT }, ZT, TotalW, 0.30, 0.22, 0.002, "Galvanized");
        AddBoxAt(Rec, "Factory.TrunkingLid", "RemovableTrunkingLid", { 0.0, -0.002, ZT + 0.225 },
                 { TotalW + 0.01, 0.312, 0.008 }, "Galvanized", 0.002);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                      10. SELECTIVE TEARDROP PALLET RACKING
//------------------------------------------------------------------------------------------------------------------------

void BuildFactoryPalletRack(SolidArcCadAccumulator& Rec)
{
    const int    Bays     = std::clamp(Rec.ReadCount("BayCount", 2), 1, 5);
    const double BayW     = std::clamp(Rec.ReadScalar("BayWidth", 2.70), 1.80, 3.60);
    const double Depth    = std::clamp(Rec.ReadScalar("RackDepth", 1.10), 0.80, 1.40);
    const int    Levels   = std::clamp(Rec.ReadCount("LevelCount", 3), 2, 5);
    const double Pitch    = std::clamp(Rec.ReadScalar("LevelPitch", 1.35), 0.80, 2.00);
    const bool   Loaded   = Rec.ReadToggle("LoadedPalletsEnabled", true);
    const int    LoadKind = std::clamp(Rec.ReadCount("LoadStyle", 0), 0, 2);
    const bool   Guards   = Rec.ReadToggle("FrameGuardsEnabled", true);

    const double TotalW = double(Bays) * BayW;
    const double HalfD  = 0.5 * Depth;
    const double TopZ   = double(Levels) * Pitch + 0.45;

    // Upright frames: 90x70 lipped blue channels with teardrop/slot rows at connector levels, lattice bracing, anchored footplates.
    // Each frame position is ONE WeldedBlue frame (uprights + horizontal rungs + diagonal struts), slots punched afterwards.
    for (int F = 0; F <= Bays; ++F)
    {
        const double FX = -0.5 * TotalW + double(F) * BayW;
        JointDetail::WeldmentBuilder RackFrame(Rec, IndexedTag("RackUprightFrameWeldment", F), SketcherStudioMatcap, "StructureBlue");
        for (int SY = -1; SY <= 1; SY += 2)
        {
            const double FY = double(SY) * (HalfD - 0.035);
            const int    Id = F * 2 + (SY + 1) / 2;
            AddDrilledBasePlate(Rec, IndexedTag("UprightFootplate", Id), { FX, FY, 0.0 },
                                0.0, 0.15, 0.14, 0.010, 0.018, { { -0.052, 0.0 }, { 0.052, 0.0 } }, 0.009);
            AddChannel(Rec, "Factory.RackUpright", IndexedTag("RackUpright90x70", Id),
                       { FX, FY, 0.010 - WeldOverlap }, { FX, FY, TopZ },
                       0.090, 0.070, 0.005, 0.005, { 1.0, 0.0, 0.0 }, "StructureBlue", &RackFrame);
            // Punched teardrop-equivalent connector slots along the column at 50 mm pitch at each beam joint zone
            for (int L = 1; L <= Levels; ++L)
            {
                for (int S = -1; S <= 0; ++S)
                {
                    const double ZS = double(L) * Pitch - 0.09 + double(S + 1) * 0.05;
                    FeatureBoxAt(Rec, RackFrame.Key(), { FX, FY - 0.030, ZS }, { 0.016, 0.020, 0.022 },
                                 FeatureCombination::Difference, "Factory.UprightConnectorSlot");
                }
            }
            for (int SX = -1; SX <= 1; SX += 2)
            {
                AddHexAnchorBolt(Rec, IndexedTag("RackFloorAnchorM16", Id * 2 + (SX + 1) / 2),
                                 { FX + double(SX) * 0.052, FY, 0.0 }, 0.010, -0.02, 0.016);
            }
            if (Guards && (F == 0 || F == Bays) && SY < 0)
            {
                // Wrap-around 5 mm L-guard anchored to slab with 2 bolts
                const double GX = FX + (F == 0 ? -0.055 : 0.055);
                AddBoxAt(Rec, "Factory.RackGuard", IndexedTag("WrapAroundUprightGuard", F),
                         { GX, FY - 0.075, 0.20 }, { 0.12, 0.010, 0.40 }, "CraneYellow", 0.003);
                AddBoxAt(Rec, "Factory.RackGuardSide", IndexedTag("GuardReturnLeg", F),
                         { FX, FY - 0.045, 0.20 }, { 0.16, 0.08, 0.40 }, "CraneYellow", 0.004);
                AddDrilledBasePlate(Rec, IndexedTag("GuardFloorPlate", F), { GX, FY - 0.10, 0.0 },
                                    0.0, 0.18, 0.12, 0.008, 0.015, {}, 0.0);
                AddHexAnchorBolt(Rec, IndexedTag("GuardAnchor", F), { GX, FY - 0.125, 0.0 }, 0.008, 0.002, 0.014);
            }
        }
        const int Panels = std::max(3, int(std::round(TopZ / 0.45)));
        for (int PIdx = 0; PIdx < Panels; ++PIdx)
        {
            const double ZA = 0.14 + (TopZ - 0.28) * double(PIdx) / double(Panels);
            const double ZB = 0.14 + (TopZ - 0.28) * double(PIdx + 1) / double(Panels);
            RackFrame.Member(IndexedTag("FrameHorizStrut", F * 16 + PIdx).c_str(),
                             { FX, -HalfD + 0.035, ZA }, { FX, HalfD - 0.035, ZA }, 0.035, 0.035, { 0.0, 0.0, 1.0 }, 0.0);
            RackFrame.Member(IndexedTag("FrameDiagStrut", F * 16 + PIdx).c_str(),
                             { FX, (PIdx % 2 == 0) ? -HalfD + 0.035 : HalfD - 0.035, ZA },
                             { FX, (PIdx % 2 == 0) ?  HalfD - 0.035 : -HalfD + 0.035, ZB },
                             0.030, 0.030, { 1.0, 0.0, 0.0 }, 0.0);
        }
        (void)RackFrame.Finish(BlendProfile::Chamfer, 0.0006, 0.006);
    }

    // Stepped seam-welded orange box beams on 3-hook end connectors + red safety lock pins + open wire-mesh waterfall decks
    for (int B = 0; B < Bays; ++B)
    {
        const double X0 = -0.5 * TotalW + double(B) * BayW;
        const double X1 = X0 + BayW;
        const double CX = 0.5 * (X0 + X1);
        for (int L = 1; L <= Levels; ++L)
        {
            const double ZB = double(L) * Pitch; // top of box beam step
            for (int SY = -1; SY <= 1; SY += 2)
            {
                const double BY = double(SY) * (HalfD - 0.035);
                const int    Id = (B * 8 + L) * 2 + (SY + 1) / 2;
                // Roll-formed stepped closed box profile (12-pt contour with top inner step lip for mesh deck)
                const OrthonormalBasis BP = BeamBasis({ X0 + 0.035, BY, ZB - 0.065 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 });
                const double hw = 0.025, hh = 0.060, t = 0.0025;
                const std::vector<Vector2> StepBox = {
                    { -hw, -hh }, { hw, -hh }, { hw, hh - 0.020 }, { hw - 0.012, hh - 0.020 },
                    { hw - 0.012, hh }, { hw - 0.012 - t, hh }, { hw - 0.012 - t, hh - 0.020 - t },
                    { hw - t, hh - 0.020 - t }, { hw - t, -hh + t }, { -hw + t, -hh + t },
                    { -hw + t, hh - t }, { -hw, hh - t },
                };
                // Closed hollow section via outer rect minus inner rect + step ledge (2-step Boolean, exact & robust)
                const std::string BeamKey = Rec.ExtrudeCenteredRect(
                    BP, 0.0, 0.0, 2.0 * hw, 2.0 * hh, 0.002, SketchCornerShape::Fillet, BayW - 0.070,
                    FeatureCombination::Separate, {}, "Factory.RackBoxBeam");
                (void)StepBox;
                (void)Rec.ExtrudeCenteredRect(
                    BP, -t, 0.0, 2.0 * (hw - t), 2.0 * (hh - t), 0.0, SketchCornerShape::Chamfer, BayW - 0.060,
                    FeatureCombination::Difference, BeamKey, "Factory.RackBoxBeamCore");
                Rec.LabelAndStyleBody(BeamKey, IndexedTag("SteppedBoxBeam120x50", Id), SketcherStudioMatcap, "BeamOrange");
                // Deck support ledge along inner face of beam at ZB - 0.020
                AddBoxMember(Rec, "Factory.BeamStepLedge", IndexedTag("BeamDeckStepLedge", Id),
                             { X0 + 0.04, BY - double(SY) * 0.020, ZB - 0.022 },
                             { X1 - 0.04, BY - double(SY) * 0.020, ZB - 0.022 },
                             0.020, 0.003, { 0.0, 0.0, 1.0 }, "BeamOrange");

                // 3-hook end connector plate wrapping upright face + red safety lock pin
                const double EndX = (SY < 0) ? X0 : X1;
                (void)EndX;
                for (double EX : { X0 + 0.028, X1 - 0.028 })
                {
                    AddBoxAt(Rec, "Factory.BeamEndConnector", IndexedTag("ThreeHookEndConnector", Id * 2 + (EX > CX ? 1 : 0)),
                             { EX, BY, ZB - 0.065 }, { 0.018, 0.080, 0.150 }, "Hardware", 0.003);
                    AddRoundMember(Rec, "Factory.BeamSafetyPin", IndexedTag("RedSafetyLockPin", Id * 2 + (EX > CX ? 1 : 0)),
                                   { EX, BY - 0.045, ZB - 0.035 }, { EX, BY + 0.045, ZB - 0.035 }, 0.005, "SignalRed");
                }
            }
            // Open wire-mesh waterfall deck: U-comb grid of 5 mm wires @ 95 mm resting on beam step ledges at ZB - 0.018
            AddOpenGratingPanel(Rec, IndexedTag("WaterfallMeshDeck", B * 8 + L),
                                { CX, 0.0, ZB - 0.016 }, ZB - 0.016, BayW - 0.10, Depth - 0.09, true,
                                "Galvanized", 0.006, 0.005, 0.090);
        }

        if (!Loaded) continue;
        for (int L = 0; L <= Levels; ++L)
        {
            const double ZDeck = (L == 0) ? 0.0 : (double(L) * Pitch - 0.010);
            const double SlotSpan = (BayW - 0.10) * 0.5;
            for (int Slot = 0; Slot < 2; ++Slot)
            {
                const double PX = X0 + 0.05 + (double(Slot) + 0.5) * SlotSpan;
                const int    Id = (B * 8 + L) * 2 + Slot;
                // EUR pallet oriented 800 along X, 1200 along Y (front-to-back on 1100 mm deep rack -> 50 mm overhang F/R standard)
                AddEurPallet(Rec, IndexedTag("EurPallet1200x800", Id), { PX, 0.0, ZDeck }, ZDeck);
                const double ZLoad0 = ZDeck + 0.144;
                const double LoadH  = std::min(0.95, 0.62 * Pitch);
                if (LoadKind == 0)
                {
                    // 2 x 3 x 2 stacked kraft cartons with 4 mm flutes/tape gaps + shrink-wrap base band
                    const double CW = 0.375, CD = 0.370, CH = 0.5 * LoadH;
                    for (int IX = 0; IX < 2; ++IX)
                        for (int IY = 0; IY < 3; ++IY)
                            for (int IZ = 0; IZ < 2; ++IZ)
                            {
                                AddBoxAt(Rec, "Factory.KraftCarton",
                                         IndexedTag("KraftCarton", ((Id * 2 + IX) * 3 + IY) * 2 + IZ),
                                         { PX + (double(IX) - 0.5) * (CW + 0.006),
                                           (double(IY) - 1.0) * (CD + 0.008),
                                           ZLoad0 + (double(IZ) + 0.5) * CH + double(IZ) * 0.004 },
                                         { CW, CD, CH }, "CartonKraft", 0.006);
                            }
                    AddBoxAt(Rec, "Factory.ShrinkWrapBand", IndexedTag("PalletShrinkWrapCollar", Id),
                             { PX, 0.0, ZLoad0 + 0.06 }, { 0.792, 1.132, 0.10 }, "WrapFilm");
                }
                else if (LoadKind == 1)
                {
                    // TWO true Ø585 x 880 mm 200 L drums side-by-side across 1200 mm pallet width (4 x Ø585 would overhang 800 mm!)
                    for (int DY = -1; DY <= 1; DY += 2)
                    {
                        AddSteelDrum200L(Rec, IndexedTag("Drum200L585x880", Id * 2 + (DY + 1) / 2),
                                         { PX, double(DY) * 0.298, ZLoad0 });
                    }
                }
                else
                {
                    // Export timber crate shell + corner battens + mid rails + diagonal brace unioned on front & rear faces
                    const std::string CrateKey = AddBoxAt(Rec, "Factory.TimberCrate", IndexedTag("ExportTimberCrate", Id),
                                                          { PX, 0.0, ZLoad0 + 0.5 * LoadH }, { 0.78, 1.16, LoadH }, "TimberCrate");
                    for (int SY = -1; SY <= 1; SY += 2)
                    {
                        const double FY = double(SY) * 0.583;
                        for (int SX = -1; SX <= 1; SX += 2)
                        {
                            FeatureBoxAt(Rec, CrateKey, { PX + double(SX) * 0.33, FY, ZLoad0 + 0.5 * LoadH },
                                         { 0.09, 0.014, LoadH }, FeatureCombination::Union, "Factory.CrateCornerBatten");
                        }
                        FeatureBoxAt(Rec, CrateKey, { PX, FY, ZLoad0 + 0.5 * LoadH },
                                     { 0.78, 0.012, 0.08 }, FeatureCombination::Union, "Factory.CrateMidRail");
                    }
                    Rec.ApplyRollingBallBevelsInBox(
                        CrateKey, { PX - 0.40, -0.60, ZLoad0 + LoadH - 0.003 }, { PX + 0.40, 0.60, ZLoad0 + LoadH + 0.003 },
                        BlendProfile::Chamfer, 0.004, 0.50);
                }
            }
        }
    }
}

} // namespace Frontier::Workspaces::Sketcher::FactoryDetail
