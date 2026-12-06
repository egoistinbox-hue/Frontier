/*============================================================================================================================================
                                                       SOLIDARCFACTORYCRANES.CPP
============================================================================================================================================*/
// 🏭 Precision CMAA 70 / DIN 15018 / DIN 15401 crane builders: hollow welded box girders & end trucks with bolted splices,
//    portal-framed H-column runways on concrete piers w/ corbels & rail clips, Spanco/Gorbel pillar jibs & rail portal gantries.

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcFactoryDetail.h"

namespace Frontier::Workspaces::Sketcher::FactoryDetail
{

namespace
{

// Grooved wire-rope drum along Y with end flanges & rope-groove ribs (single exact revolve).
void AddGroovedHoistDrum(
    SolidArcCadAccumulator& Rec,
    const std::string&      Caption,
    Vector3                 Center,
    double                  HalfLen,
    double                  Radius)
{
    const int Grooves = std::clamp(int(std::round(2.0 * HalfLen / 0.045)), 6, 40);
    const double Pitch = (2.0 * HalfLen - 0.04) / double(Grooves);
    std::vector<Vector2> Mer = { { 0.0, -HalfLen - 0.025 }, { Radius + 0.035, -HalfLen - 0.025 },
                                 { Radius + 0.035, -HalfLen + 0.005 }, { Radius, -HalfLen + 0.01 } };
    for (int G = 0; G < Grooves; ++G)
    {
        const double Y0 = -HalfLen + 0.02 + double(G) * Pitch;
        Mer.push_back({ Radius, Y0 });
        Mer.push_back({ Radius - 0.006, Y0 + 0.45 * Pitch });
        Mer.push_back({ Radius, Y0 + 0.90 * Pitch });
    }
    Mer.push_back({ Radius, HalfLen - 0.01 });
    Mer.push_back({ Radius + 0.035, HalfLen - 0.005 });
    Mer.push_back({ Radius + 0.035, HalfLen + 0.025 });
    Mer.push_back({ 0.0, HalfLen + 0.025 });
    // Plane X = world X (radial), Plane Y = world Y (drum axis), Plane Z = -Z
    const OrthonormalBasis DrumPlane = ConstructCustomBasis(Center, { 1.0, 0.0, 0.0 }, { 0.0, 1.0, 0.0 });
    const std::string Key = Rec.RevolveMeridian(
        DrumPlane, Mer, TwoPiConstant, FeatureCombination::Separate, {}, "Factory.GroovedDrum");
    Rec.LabelAndStyleBody(Key, Caption, SketcherStudioMatcap, "MachinedSteel");
}


// Exact analytic U-loop (festoon cable / hand chain): 180-deg torus bottom bend + two vertical cylinders overlapping the
// torus end caps by 2 mm. Avoids 9-point spline under-sampling on long straight legs with tight 90-deg elbows.
std::string AddExactULoop(
    SolidArcCadAccumulator& Rec,
    const std::string&      Caption,
    const char*             CadTag,
    Vector3                 TopMid,
    Vector3                 LoopDir,
    double                  HalfWidth,
    double                  Drop,
    double                  TubeR,
    const char*             Channel)
{
    const Vector3 Dir  = Normalize(LoopDir);
    const Vector3 Nrm  = Normalize(Cross(Dir, { 0.0, 0.0, 1.0 }));
    const double  HW   = std::max(HalfWidth, 2.5 * TubeR);
    const Vector3 Bend = TopMid - Vector3{ 0.0, 0.0, Drop };
    // Revolve about -Nrm: (+Dir) sweeps through world -Z (downward) to (-Dir) over 180 deg.
    const OrthonormalBasis Meridian = ConstructCustomBasis(Bend, Dir, Nrm * -1.0);
    const std::string Key = Rec.RevolveCircleSection(
        Meridian, HW, 0.0, TubeR, PiConstant, FeatureCombination::Separate, {}, CadTag);
    Rec.LabelAndStyleBody(Key, Caption + "Bend", SketcherStudioMatcap, Channel);
    for (int S = -1; S <= 1; S += 2)
    {
        const Vector3 Top = TopMid + Dir * (double(S) * HW);
        const std::string LegKey = Rec.ExtrudeCircle(
            ConstructCustomBasis(Top - Vector3{ 0.0, 0.0, Drop }, { 1.0, 0.0, 0.0 }, { 0.0, 1.0, 0.0 }),
            0.0, 0.0, TubeR, Drop, FeatureCombination::Separate, {}, CadTag);
        Rec.LabelAndStyleBody(LegKey, IndexedTag((Caption).c_str(), S), SketcherStudioMatcap, Channel);
    }
    return Key;
}

// Rail clamp clips (forged adjustable clips + hex bolt) on both sides of rail foot along run.
void AddRailClips(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    Vector3                 P0,
    Vector3                 P1,
    double                  RailBaseZ,
    double                  FootHalfW)
{
    const double Len = Length(P1 - P0);
    const int    N   = std::max(1, int(std::round(Len / 0.85)));
    const Vector3 Dir = Normalize(P1 - P0);
    const Vector3 Lat = Normalize(Cross({ 0.0, 0.0, 1.0 }, Dir));
    for (int I = 0; I <= N; ++I)
    {
        const Vector3 C = Lerp3(P0, P1, double(I) / double(N));
        for (int S = -1; S <= 1; S += 2)
        {
            const Vector3 CC = C + Lat * (double(S) * (FootHalfW + 0.022));
            AddBoxAt(Rec, "Factory.RailClip", IndexedTag((Prefix + "Clip").c_str(), I * 2 + (S + 1) / 2),
                     { CC.X, CC.Y, RailBaseZ + 0.010 }, { 0.045, 0.040, 0.020 }, "Hardware", 0.005);
        }
    }
}

// Bolted moment/end splice between girder end and end-truck seat: drilled end plate + 8 visible hex bolts.
void AddGirderEndSplice(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    double                  FaceX,
    double                  OutwardSign,
    double                  CenterY,
    double                  BottomZ,
    double                  Height)
{
    AddBoxAt(Rec, "Factory.GirderEndPlate", Prefix + "EndPlate",
             { FaceX + OutwardSign * 0.008, CenterY, BottomZ + 0.5 * Height },
             { 0.020, 0.56, Height + 0.04 }, "CraneYellow", 0.012, SketchCornerShape::Chamfer);
    for (int SY = -1; SY <= 1; SY += 2)
    {
        for (int K = 0; K < 4; ++K)
        {
            const double Z = BottomZ + 0.12 + (Height - 0.24) * double(K) / 3.0;
            const Vector3 P0 { FaceX + OutwardSign * 0.016, CenterY + double(SY) * 0.22, Z };
            AddRoundMember(Rec, "Factory.SpliceBolt", IndexedTag((Prefix + "M24Bolt").c_str(), (SY + 1) * 2 + K),
                           P0, P0 + Vector3{ OutwardSign * 0.024, 0.0, 0.0 }, 0.019, "Hardware");
        }
    }
}

// Shared top-running crab machinery: welded frame, 4 flanged rail wheels, grooved drum on pillow blocks, gearbox & finned motor.
double AddCrabMachinery(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    double                  TX,
    double                  BridgeY,
    double                  GaugeK,
    double                  RailTopZ,
    double                  CrabLen,
    double                  DrumR,
    const std::string&      HookPrefix,
    double                  HookDrop,
    double                  HookScale)
{
    const double WheelR  = 0.14;
    const double FrameBZ = RailTopZ + 2.0 * WheelR + 0.02;
    const double FrameT  = 0.16;
    const double FrameTZ = FrameBZ + FrameT;
    // ONE shop-welded crab frame: sills + cross members unioned (same finish StructureBlue), chamfered toes.
    JointDetail::WeldmentBuilder CrabFrame(Rec, Prefix + "CrabFrameWeldment", SketcherStudioMatcap, "StructureBlue");
    for (int SX = -1; SX <= 1; SX += 2)
    {
        const double X = TX + double(SX) * (0.5 * CrabLen - 0.08);
        CrabFrame.Member(IndexedTag((Prefix + "CrabSill").c_str(), SX).c_str(),
                         { X, BridgeY - 0.5 * GaugeK - 0.12, FrameBZ + 0.5 * FrameT },
                         { X, BridgeY + 0.5 * GaugeK + 0.12, FrameBZ + 0.5 * FrameT },
                         0.14, FrameT, { 0.0, 0.0, 1.0 }, 0.0);
    }
    for (int SY = -1; SY <= 1; SY += 2)
    {
        CrabFrame.Member(IndexedTag((Prefix + "CrabCross").c_str(), SY).c_str(),
                         { TX - 0.5 * CrabLen, BridgeY + double(SY) * (0.5 * GaugeK - 0.06), FrameBZ + 0.5 * FrameT },
                         { TX + 0.5 * CrabLen, BridgeY + double(SY) * (0.5 * GaugeK - 0.06), FrameBZ + 0.5 * FrameT },
                         0.12, FrameT, { 0.0, 0.0, 1.0 }, 0.0);
    }
    (void)CrabFrame.Finish(BlendProfile::Chamfer, 0.0010, 0.006);
    AddBoxAt(Rec, "Factory.CrabDeck", Prefix + "MachineryDeck",
             { TX, BridgeY, FrameTZ + 0.008 }, { CrabLen - 0.10, GaugeK - 0.10, 0.016 }, "Hardware", 0.01, SketchCornerShape::Chamfer);

    for (int SX = -1; SX <= 1; SX += 2)
        for (int SY = -1; SY <= 1; SY += 2)
            AddCraneWheel(Rec, IndexedTag((Prefix + "TrolleyWheel").c_str(), (SX + 1) + (SY + 1) / 2),
                          { TX + double(SX) * (0.5 * CrabLen - 0.10), BridgeY + double(SY) * 0.5 * GaugeK, RailTopZ },
                          WheelR, 0.085, false);

    const double DrumZ = FrameTZ + 0.016 + DrumR + 0.045;
    const double DrumHalfY = 0.5 * GaugeK - 0.24;
    AddGroovedHoistDrum(Rec, Prefix + "GroovedRopeDrum", { TX, BridgeY, DrumZ }, DrumHalfY, DrumR);
    AddRoundMember(Rec, "Factory.DrumShaft", Prefix + "DrumShaft",
                   { TX, BridgeY - 0.5 * GaugeK + 0.06, DrumZ }, { TX, BridgeY + 0.5 * GaugeK - 0.06, DrumZ },
                   0.055, "MachinedSteel");
    for (int SY = -1; SY <= 1; SY += 2)
    {
        AddPillowBlockBearing(Rec, IndexedTag((Prefix + "DrumPlummerBlock").c_str(), SY),
                              { TX, BridgeY + double(SY) * (DrumHalfY + 0.07), DrumZ }, { 0.0, 1.0, 0.0 }, 0.055, FrameTZ + 0.016);
    }
    // Hoist gearbox on -X side of drum + finned brake motor on +X side, both seated on crab machinery deck
    AddBoxAt(Rec, "Factory.HoistGearbox", Prefix + "HelicalHoistGearbox",
             { TX - 0.42, BridgeY + 0.10, FrameTZ + 0.24 }, { 0.46, 0.52, 0.45 }, "StructureBlue", 0.035);
    Rec.ApplyRollingBallBevelsInBox(
        Rec.LatestBodyKey(), { TX - 0.66, BridgeY - 0.17, FrameTZ + 0.46 }, { TX - 0.18, BridgeY + 0.37, FrameTZ + 0.48 },
        BlendProfile::Fillet, 0.008, 0.20);
    AddFootMountedGearmotor(Rec, Prefix + "HoistBrakeMotor",
                            { TX + 0.48, BridgeY + 0.18, DrumZ }, { 1.0, 0.0, 0.0 }, 0.16, 0.56, FrameTZ + 0.016);

    // Ropes leave bottom tangent of drum (and crab dead-end anchor) down to 4-fall DIN 15401 block.
    const double RopeExitZ = DrumZ - DrumR + 0.012;
    const double BlockTopZ = std::max(0.95, RopeExitZ - HookDrop);
    // Dead-end rope anchor wedge sockets on crab frame underside for the 2 stationary falls
    for (int SY = -1; SY <= 1; SY += 2)
    {
        AddBoxAt(Rec, "Factory.RopeAnchor", IndexedTag((Prefix + "RopeWedgeSocket").c_str(), SY),
                 { TX + 0.06, BridgeY + double(SY) * 0.09 * HookScale, RopeExitZ + 0.03 },
                 { 0.08, 0.06, 0.09 }, "Hardware", 0.008);
    }
    AddHookBlockAndReeving(Rec, HookPrefix, { TX, BridgeY, BlockTopZ }, RopeExitZ, HookScale, "CraneYellow", "MachinedSteel");
    return FrameTZ;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                          DIN 15401 FORGED HOOK + TWIN-CHEEK SHEAVE BLOCK + 4-FALL REEVING
//------------------------------------------------------------------------------------------------------------------------

void AddHookBlockAndReeving(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    Vector3                 BlockTop,
    double                  RopeTopZ,
    double                  Scale,
    const char*             BlockChannel,
    const char*             HookChannel)
{
    const double S      = std::clamp(Scale, 0.5, 3.0);
    const double BlockW = 0.36 * S;
    const double BlockD = 0.16 * S;
    const double BlockH = 0.30 * S;

    // Rounded trapezoidal cheek plates (4 mm 2D corner fillets)
    for (int Side = -1; Side <= 1; Side += 2)
    {
        const double YFace = BlockTop.Y + double(Side) * 0.5 * (BlockD + 0.014 * S);
        const OrthonormalBasis CheekPlane = ConstructCustomBasis({ 0.0, YFace + 0.007 * S, 0.0 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 });
        const std::vector<Vector2> Cheek = {
            { BlockTop.X - 0.5 * BlockW, BlockTop.Z - 0.04 * S },
            { BlockTop.X + 0.5 * BlockW, BlockTop.Z - 0.04 * S },
            { BlockTop.X + 0.28 * BlockW, BlockTop.Z - BlockH },
            { BlockTop.X - 0.28 * BlockW, BlockTop.Z - BlockH },
        };
        const std::string Key = ExtrudeProfile(Rec, 
            CheekPlane, Cheek, 0.018 * S, SketchCornerShape::Fillet, 0.014 * S,
            FeatureCombination::Separate, {}, "Factory.HookBlockCheek");
        Rec.LabelAndStyleBody(Key, IndexedTag((Prefix + "BlockCheek").c_str(), Side), SketcherStudioMatcap, BlockChannel);
    }
    // Grooved sheaves on through pin
    for (int Side = -1; Side <= 1; Side += 2)
    {
        const double X = BlockTop.X + double(Side) * 0.15 * BlockW;
        const double Z = BlockTop.Z - 0.12 * S;
        const double R = 0.105 * S, HW = 0.5 * BlockD;
        const OrthonormalBasis P = ConstructCustomBasis({ X, BlockTop.Y - HW, Z }, { 1.0, 0.0, 0.0 }, { 0.0, 1.0, 0.0 });
        const std::string SheaveKey = Rec.RevolveMeridian(
            P, { { 0.025 * S, 0.0 }, { R - 0.012 * S, 0.0 }, { R, 0.35 * BlockD }, { R - 0.012 * S, 0.5 * BlockD },
                 { R, 0.65 * BlockD }, { R - 0.012 * S, BlockD }, { 0.025 * S, BlockD } },
            TwoPiConstant, FeatureCombination::Separate, {}, "Factory.GroovedSheave");
        Rec.LabelAndStyleBody(SheaveKey, IndexedTag((Prefix + "RopeSheave").c_str(), Side), SketcherStudioMatcap, "MachinedSteel");
    }
    AddRoundMember(Rec, "Factory.SheavePin", Prefix + "SheaveAxlePin",
                   { BlockTop.X, BlockTop.Y - 0.5 * BlockD - 0.02 * S, BlockTop.Z - 0.12 * S },
                   { BlockTop.X, BlockTop.Y + 0.5 * BlockD + 0.02 * S, BlockTop.Z - 0.12 * S }, 0.022 * S, "Hardware");
    // Cheek tie spacers at top & nose so plates are one rigid block
    for (double TZ : { BlockTop.Z - 0.055 * S, BlockTop.Z - BlockH + 0.03 * S })
    {
        AddRoundMember(Rec, "Factory.BlockTieBolt", Prefix + (TZ > BlockTop.Z - 0.1 * S ? "CheekTieTop" : "CheekTieNose"),
                       { BlockTop.X, BlockTop.Y - 0.5 * BlockD - 0.012 * S, TZ },
                       { BlockTop.X, BlockTop.Y + 0.5 * BlockD + 0.012 * S, TZ }, 0.012 * S, "Hardware");
    }

    // Machined crosshead (3D filleted) + M42 thrust locknut
    const double CrossZ = BlockTop.Z - BlockH - 0.018 * S;
    AddBoxAt(Rec, "Factory.HookCrosshead", Prefix + "MachinedCrosshead",
             { BlockTop.X, BlockTop.Y, CrossZ }, { 0.13 * S, BlockD + 0.055 * S, 0.048 * S }, "MachinedSteel", 0.012 * S);
    Rec.ApplyRollingBallBevelsInBox(
        Rec.LatestBodyKey(),
        { BlockTop.X - 0.08 * S, BlockTop.Y - BlockD, CrossZ + 0.020 * S },
        { BlockTop.X + 0.08 * S, BlockTop.Y + BlockD, CrossZ + 0.026 * S },
        BlendProfile::Fillet, 0.006 * S, 0.05 * S);
    const std::string NutKey = Rec.ExtrudeRegularPolygon(
        ConstructBasisXY({ BlockTop.X, BlockTop.Y, CrossZ - 0.024 * S - 0.042 * S }),
        0.0, 0.0, 0.042 * S, 6, PiConstant / 6.0, 0.0, 0.044 * S,
        FeatureCombination::Separate, {}, "Factory.HookThrustNut");
    Rec.LabelAndStyleBody(NutKey, Prefix + "ThrustBearingNutM42", SketcherStudioMatcap, "Hardware");

    // DIN 15401 forged hook: smooth outer & inner C-arc contour + 2D corner fillets + 3D forged edge rounding
    const double HookTopZ = CrossZ - 0.020 * S;
    const double Throat   = 0.071 * S;
    const double Depth    = 0.135 * S;
    const double ShankR   = 0.024 * S;
    const double SaddleX  = BlockTop.X + 0.50 * Throat;
    const double SaddleZ  = HookTopZ - Depth + 0.04 * S;
    std::vector<Vector2> HookPts = {
        { BlockTop.X - ShankR, HookTopZ + 0.02 * S },
        { BlockTop.X + ShankR, HookTopZ + 0.02 * S },
    };
    for (int K = 1; K <= 12; ++K)
    {
        const double A = HalfPiConstant - (1.70 * PiConstant) * double(K) / 12.0;
        const double R = (0.95 * Throat + ShankR) * (1.0 - 0.48 * std::max(0.0, double(K - 8) / 4.0));
        HookPts.push_back({ SaddleX + R * std::cos(A), SaddleZ + R * std::sin(A) });
    }
    for (int K = 11; K >= 1; --K)
    {
        const double A = HalfPiConstant - (1.52 * PiConstant) * double(K) / 12.0;
        const double R = 0.52 * Throat;
        HookPts.push_back({ SaddleX + R * std::cos(A), SaddleZ + R * std::sin(A) });
    }
    const double HookT = 0.060 * S;
    const OrthonormalBasis HookPlane = ConstructCustomBasis({ 0.0, BlockTop.Y + 0.5 * HookT, 0.0 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 });
    const std::string HookKey = ExtrudeProfile(Rec, 
        HookPlane, HookPts, 0.0045 * S, SketchCornerShape::Fillet, HookT,
        FeatureCombination::Separate, {}, "Factory.ForgedHook");
    Rec.ApplyRollingBallBevelsInBox(
        HookKey,
        { BlockTop.X - 0.1 * S, BlockTop.Y - HookT, SaddleZ - 0.15 * S },
        { BlockTop.X + 0.2 * S, BlockTop.Y + HookT, HookTopZ + 0.03 * S },
        BlendProfile::Fillet, 0.006 * S, 0.025 * S);
    Rec.LabelAndStyleBody(HookKey, Prefix + "Din15401ForgedHook", SketcherStudioMatcap, HookChannel);

    // Spring-loaded safety latch + pivot pin closing the throat
    AddBoxMember(Rec, "Factory.HookLatch", Prefix + "SafetyLatch",
                 { BlockTop.X + 0.015 * S, BlockTop.Y, HookTopZ - 0.028 * S },
                 { BlockTop.X + 1.05 * Throat, BlockTop.Y, HookTopZ - 0.070 * S },
                 0.014 * S, 0.005 * S, { 0.0, 1.0, 0.0 }, "CraneYellow");
    AddRoundMember(Rec, "Factory.LatchPin", Prefix + "LatchPivotPin",
                   { BlockTop.X + 0.015 * S, BlockTop.Y - 0.02 * S, HookTopZ - 0.028 * S },
                   { BlockTop.X + 0.015 * S, BlockTop.Y + 0.02 * S, HookTopZ - 0.028 * S }, 0.006 * S, "Hardware");

    // 4-part reeving: Ø16-24 mm bright steel falls from drum/dead-end wedge sockets into sheave grooves.
    if (RopeTopZ > BlockTop.Z + 0.04)
    {
        const double RopeR = std::clamp(0.0075 * S, 0.005, 0.014);
        for (int SX = -1; SX <= 1; SX += 2)
        {
            for (int SY = -1; SY <= 1; SY += 2)
            {
                const double X = BlockTop.X + double(SX) * 0.15 * BlockW + (SX == SY ? -0.004 * S : 0.004 * S);
                const double Y = BlockTop.Y + double(SY) * (SX < 0 ? 0.25 * BlockD : 0.55 * BlockD);
                AddRoundMember(Rec, "Factory.WireRope", IndexedTag((Prefix + "ReevedFall").c_str(), (SX + 1) + (SY + 1) / 2),
                               { X, Y, BlockTop.Z - 0.12 * S + 0.06 * S }, { X, Y, RopeTopZ + 0.01 }, RopeR, "RopeSteel");
            }
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                      1. DOUBLE-GIRDER OVERHEAD BRIDGE CRANE (CMAA 70 / QD)
//------------------------------------------------------------------------------------------------------------------------

void BuildFactoryBridgeCrane(SolidArcCadAccumulator& Rec)
{
    const double Span       = std::clamp(Rec.ReadScalar("Span", 12.0), 6.0, 24.0);
    const double RailTopZ   = std::clamp(Rec.ReadScalar("RunwayHeight", 7.0), 4.0, 14.0);
    const double RunLen     = std::clamp(Rec.ReadScalar("RunwayLength", 14.0), 6.0, 30.0);
    const double GirderH    = std::clamp(Rec.ReadScalar("GirderDepth", 1.20), 0.70, 1.90);
    const double BridgeFrac = std::clamp(Rec.ReadScalar("BridgePosition", 0.0), -0.85, 0.85);
    const double TrolleyFrac= std::clamp(Rec.ReadScalar("TrolleyPosition", 0.15), -0.80, 0.80);
    const double HookDrop   = std::clamp(Rec.ReadScalar("HookDrop", 3.5), 0.5, 11.0);
    const bool   Columns    = Rec.ReadToggle("RunwayColumnsEnabled", true);
    const bool   Portal     = Rec.ReadToggle("PortalTiesEnabled", true);
    const bool   Walkway    = Rec.ReadToggle("ServiceWalkwayEnabled", true);
    const double WalkwayW   = std::clamp(Rec.ReadScalar("WalkwayWidth", 0.80), 0.60, 1.20);
    const bool   Cab        = Rec.ReadToggle("OperatorCabEnabled", false);

    const double HalfSpan  = 0.5 * Span;
    const double RunwayH   = std::clamp(0.055 * Span, 0.55, 1.05);
    const double WheelR    = 0.25;
    const double Wheelbase = std::clamp(0.28 * Span, 2.40, 4.20);
    const double BridgeY   = BridgeFrac * std::max(0.5, 0.5 * RunLen - 0.5 * Wheelbase - 0.7);
    const double GaugeK    = std::clamp(0.15 * Span, 1.40, 2.40);
    const double BeamTopZ  = RailTopZ - 0.14;

    // ── Multi-bay portal-framed runway: H-columns on concrete piers, corbel seats, spliced girders, A45 rail + clips, DSL ──
    const int RunBays = std::clamp(int(std::ceil(RunLen / 6.0)), 1, 5);
    const double TruckZ   = RailTopZ + 2.0 * WheelR + 0.01 + 0.24;
    const double GirderBZ = TruckZ + 0.26;
    const double GirderTZ = GirderBZ + GirderH;
    const double EaveZ    = std::max(RailTopZ + 2.70, GirderTZ + 1.35);

    for (int SX = -1; SX <= 1; SX += 2)
    {
        const double RailX = double(SX) * HalfSpan;
        const double ColX  = RailX + double(SX) * 0.36;
        // Spliced runway I-girder per bay seated on column corbels
        for (int B = 0; B < RunBays; ++B)
        {
            const double Y0 = -0.5 * RunLen + RunLen * double(B) / double(RunBays);
            const double Y1 = -0.5 * RunLen + RunLen * double(B + 1) / double(RunBays);
            AddIBeam(Rec, "Factory.RunwayGirder", IndexedTag("RunwayGirder", (SX + 1) * 8 + B),
                     { RailX, Y0 - (B == 0 ? 0.0 : 0.003), BeamTopZ - 0.5 * RunwayH },
                     { RailX, Y1 + (B == RunBays - 1 ? 0.0 : 0.003), BeamTopZ - 0.5 * RunwayH },
                     RunwayH, 0.34, 0.014, 0.024, { 0.0, 0.0, 1.0 }, "StructureGrey");
            if (B > 0)
            {
                // Bolted web splice plates at bay joint
                for (int Side = -1; Side <= 1; Side += 2)
                {
                    AddBoxAt(Rec, "Factory.RunwaySplice", IndexedTag("RunwayWebSplice", ((SX + 1) * 8 + B) * 2 + (Side + 1) / 2),
                             { RailX + double(Side) * 0.012, Y0, BeamTopZ - 0.5 * RunwayH },
                             { 0.010, 0.42, RunwayH - 0.08 }, "Hardware", 0.015, SketchCornerShape::Chamfer);
                }
            }
        }
        AddCraneRail(Rec, IndexedTag("RunwayA45Rail", SX), { RailX, -0.5 * RunLen, 0.0 }, { RailX, 0.5 * RunLen, 0.0 },
                     RailTopZ, 0.14, 0.125, 0.055);
        AddRailClips(Rec, IndexedTag("RunwayRail", SX), { RailX, -0.5 * RunLen + 0.2, 0.0 }, { RailX, 0.5 * RunLen - 0.2, 0.0 },
                     BeamTopZ, 0.0625);

        // Enclosed 4-pole conductor bar (DSL) on outboard brackets along +X runway
        if (SX > 0)
        {
            AddBoxMember(Rec, "Factory.ConductorBar", "Enclosed4PoleConductorBar",
                         { RailX + 0.32, -0.5 * RunLen + 0.30, RailTopZ - 0.42 },
                         { RailX + 0.32,  0.5 * RunLen - 0.30, RailTopZ - 0.42 },
                         0.08, 0.10, { 0.0, 0.0, 1.0 }, "SignalRed");
            for (int B = 0; B <= RunBays; ++B)
            {
                const double BY = -0.5 * RunLen + 0.40 + (RunLen - 0.80) * double(B) / double(RunBays);
                AddBoxMember(Rec, "Factory.DslHanger", IndexedTag("ConductorHangerBracket", B),
                             { RailX + 0.02, BY, RailTopZ - 0.46 }, { RailX + 0.34, BY, RailTopZ - 0.46 },
                             0.04, 0.04, { 0.0, 0.0, 1.0 }, "Hardware");
            }
        }

        for (int C = 0; C <= RunBays; ++C)
        {
            const double ColY = -0.5 * RunLen + 0.32 + (RunLen - 0.64) * double(C) / double(RunBays);
            const int    Id   = (SX + 1) * 8 + C;
            for (int SY = -1; SY <= 1; SY += 2)
            {
                // Runway end-stop at extreme ends
                if ((C == 0 && SY < 0) || (C == RunBays && SY > 0))
                {
                    AddBoxAt(Rec, "Factory.RailStop", IndexedTag("RunwayEndStop", Id),
                             { RailX, double(SY) * (0.5 * RunLen - 0.10), RailTopZ + 0.14 },
                             { 0.24, 0.18, 0.28 }, "CraneYellow", 0.015);
                    AddBoxAt(Rec, "Factory.RailStopBuffer", IndexedTag("RunwayStopBuffer", Id),
                             { RailX, double(SY) * (0.5 * RunLen - 0.22), RailTopZ + 0.18 },
                             { 0.16, 0.08, 0.16 }, "DarkRubber", 0.02);
                }
            }
            if (!Columns) continue;
            const PierFootingResult Foot = AddConcretePierFooting(
                Rec, IndexedTag("RunwayPier", Id), { ColX, ColY, 0.0 }, 0.62, 0.56, 0.18, 0.024);
            const double ColTopZ = (Portal && C == 0) ? EaveZ : (Portal ? EaveZ : BeamTopZ + 0.08);
            AddIBeam(Rec, "Factory.RunwayColumn", IndexedTag("RunwayHColumn", Id),
                     { ColX, ColY, Foot.SteelTopZ - WeldOverlap }, { ColX, ColY, ColTopZ },
                     0.42, 0.36, 0.014, 0.022, { 1.0, 0.0, 0.0 }, "StructureGrey");
            // Welded corbel seat + triangular stiffener under runway girder: ONE welded bracket (same finish StructureGrey).
            {
                JointDetail::WeldmentBuilder Corbel(Rec, IndexedTag("CorbelWeldment", Id), SketcherStudioMatcap, "StructureGrey");
                Corbel.Plate("CorbelSeatPlate",
                             { 0.5 * (ColX + RailX) - double(SX) * 0.06, ColY, BeamTopZ - RunwayH - 0.012 },
                             { 0.56, 0.28, 0.024 }, 0.002);
                const double Inward = -double(SX);
                const OrthonormalBasis GussetPlane = ConstructCustomBasis(
                    { ColX + Inward * 0.17, ColY - 0.010, BeamTopZ - RunwayH - 0.022 }, { Inward, 0.0, 0.0 }, { 0.0, 0.0, 1.0 });
                Corbel.Contour("CorbelWebStiffener", GussetPlane,
                               { { 0.0, 0.0 }, { 0.40, 0.0 }, { 0.0, 0.65 } }, 0.020, 0.015);
                (void)Corbel.Finish(BlendProfile::Chamfer, 0.0008, 0.006);
            }
            // Longitudinal knee brace between column and runway girder along Y
            if (C < RunBays)
            {
                AddBoxMember(Rec, "Factory.RunwayKnee", IndexedTag("RunwayLongitudinalKnee", Id),
                             { ColX, ColY, BeamTopZ - 0.85 }, { RailX + double(SX) * 0.05, ColY + 0.75, BeamTopZ - RunwayH + 0.05 },
                             0.10, 0.10, { 1.0, 0.0, 0.0 }, "StructureGrey");
            }
        }
    }

    // Portal eave struts across aisle above crane clearance envelope -> reads as a real factory bay, not floating sticks.
    if (Columns && Portal)
    {
        for (int C = 0; C <= RunBays; ++C)
        {
            const double ColY = -0.5 * RunLen + 0.32 + (RunLen - 0.64) * double(C) / double(RunBays);
            AddIBeam(Rec, "Factory.PortalEaveTie", IndexedTag("EaveStrutAcrossBay", C),
                     { -HalfSpan - 0.36, ColY, EaveZ - 0.16 }, { HalfSpan + 0.36, ColY, EaveZ - 0.16 },
                     0.32, 0.24, 0.010, 0.016, { 0.0, 0.0, 1.0 }, "StructureGrey");
            for (int SX = -1; SX <= 1; SX += 2)
            {
                AddBoxMember(Rec, "Factory.PortalHaunch", IndexedTag("EaveHaunch", (SX + 1) * 4 + C),
                             { double(SX) * (HalfSpan + 0.30), ColY, EaveZ - 0.75 },
                             { double(SX) * (HalfSpan - 0.45), ColY, EaveZ - 0.30 },
                             0.16, 0.016, { 0.0, 1.0, 0.0 }, "StructureGrey");
            }
        }
    }

    // ── Hollow welded end trucks + travel wheels on rail head + foot-mounted travel drives + buffers ──
    for (int SX = -1; SX <= 1; SX += 2)
    {
        const double X = double(SX) * HalfSpan;
        AddWeldedBoxGirder(Rec, IndexedTag("EndTruckBoxWeldment", SX),
                           { X, BridgeY - 0.5 * Wheelbase - 0.38, TruckZ },
                           { X, BridgeY + 0.5 * Wheelbase + 0.38, TruckZ },
                           0.46, 0.52, 0.014, 0.020, { 0.0, 0.0, 1.0 }, "CraneYellow");
        for (int SY = -1; SY <= 1; SY += 2)
        {
            const double WY = BridgeY + double(SY) * 0.5 * Wheelbase;
            AddCraneWheel(Rec, IndexedTag("BridgeTravelWheel", (SX + 1) + (SY + 1) / 2),
                          { X, WY, RailTopZ }, WheelR, 0.13, true);
            // Bolted bearing cartridge housing around axle outboard of end-truck
            for (int S = -1; S <= 1; S += 2)
                AddBoxAt(Rec, "Factory.BearingCartridge", IndexedTag("WheelBearingHousing", ((SX + 1) + (SY + 1) / 2) * 2 + (S + 1) / 2),
                         { X + double(S) * 0.245, WY, RailTopZ + WheelR }, { 0.05, 0.22, 0.22 }, "CraneYellow", 0.025);
            AddBoxAt(Rec, "Factory.TruckBuffer", IndexedTag("TruckPolyBuffer", (SX + 1) + (SY + 1) / 2),
                     { X, BridgeY + double(SY) * (0.5 * Wheelbase + 0.46), TruckZ },
                     { 0.18, 0.18, 0.18 }, "DarkRubber", 0.035);
        }
        // Travel drive seated on end-truck top flange driving rear wheel via chain/gear
        AddFootMountedGearmotor(Rec, IndexedTag("BridgeTravelDrive", SX),
                                { X, BridgeY - 0.5 * Wheelbase + 0.35, TruckZ + 0.36 }, { 0.0, 1.0, 0.0 },
                                0.10, 0.42, TruckZ + 0.26);
        if (SX > 0)
        {
            // Current collector arm reaching DSL bar
            AddBoxMember(Rec, "Factory.CollectorArm", "DslCurrentCollectorArm",
                         { X + 0.23, BridgeY - 0.30, RailTopZ - 0.42 }, { X + 0.32, BridgeY - 0.30, RailTopZ - 0.42 },
                         0.05, 0.12, { 0.0, 0.0, 1.0 }, "Hardware");
            AddBoxMember(Rec, "Factory.CollectorMast", "CollectorSupportPost",
                         { X + 0.20, BridgeY - 0.30, RailTopZ - 0.42 }, { X + 0.20, BridgeY - 0.30, TruckZ - 0.20 },
                         0.04, 0.04, { 0.0, 1.0, 0.0 }, "Hardware");
        }
    }

    // ── Twin HOLLOW welded box girders + drilled bolted end splices + web stiffeners + trolley rails ──
    for (int SY = -1; SY <= 1; SY += 2)
    {
        const double GY = BridgeY + double(SY) * 0.5 * GaugeK;
        const double ZC = 0.5 * (GirderBZ + GirderTZ);
        const std::string GirderKey = AddWeldedBoxGirder(Rec, IndexedTag("MainBoxGirderWeldment", SY),
                           { -HalfSpan, GY, ZC }, { HalfSpan, GY, ZC },
                           0.50, GirderH, 0.010, 0.018, { 0.0, 0.0, 1.0 }, "CraneYellow");
        // Transverse outer-web stiffener ribs welded (unioned) every ~2.0 m
        const int Ribs = std::max(2, int(std::ceil(Span / 2.0)));
        for (int R = 1; R < Ribs; ++R)
        {
            const double RX = -HalfSpan + Span * double(R) / double(Ribs);
            FeatureBoxAt(Rec, GirderKey, { RX, GY + double(SY) * 0.254, ZC },
                         { 0.016, 0.016, GirderH - 0.05 }, FeatureCombination::Union, "Factory.GirderWebStiffener");
        }
        for (int SX = -1; SX <= 1; SX += 2)
        {
            AddGirderEndSplice(Rec, IndexedTag("GirderSplice", (SY + 1) * 2 + (SX + 1) / 2),
                               double(SX) * HalfSpan, double(SX), GY, GirderBZ, GirderH);
        }
        AddCraneRail(Rec, IndexedTag("TrolleyRail", SY),
                     { -HalfSpan + 0.25, GY, 0.0 }, { HalfSpan - 0.25, GY, 0.0 },
                     GirderTZ + 0.07, 0.07, 0.060, 0.038);
    }

    // ── Cantilevered open-grating service walkway + ISO guardrail + floor-to-walkway caged access ladder ──
    if (Walkway)
    {
        const double InnerWY = BridgeY - 0.5 * GaugeK - 0.25;
        const double OuterWY = InnerWY - WalkwayW;
        const double MidWY   = 0.5 * (InnerWY + OuterWY);
        AddBoxMember(Rec, "Factory.WalkwayStringer", "WalkwayOuterC150Stringer",
                     { -HalfSpan + 0.20, OuterWY + 0.04, GirderTZ - 0.075 }, { HalfSpan - 0.20, OuterWY + 0.04, GirderTZ - 0.075 },
                     0.075, 0.150, { 0.0, 0.0, 1.0 }, "StructureGrey");
        AddGratingArea(Rec, "CraneWalkway", { 0.0, MidWY, GirderTZ }, GirderTZ, Span - 0.40, WalkwayW, false);
        AddGuardrailRun(Rec, "CraneWalkwayRail",
                        { -HalfSpan + 0.22, OuterWY + 0.02, GirderTZ }, { HalfSpan - 0.22, OuterWY + 0.02, GirderTZ }, 1.10,
                        { 0.0, -1.0, 0.0 }, true, true, "CraneYellow", "CraneYellow", 1.50);
        const int Brackets = std::max(2, int(std::ceil(Span / 2.0)));
        for (int B = 0; B <= Brackets; ++B)
        {
            const double BX = -HalfSpan + 0.25 + (Span - 0.50) * double(B) / double(Brackets);
            AddBoxMember(Rec, "Factory.WalkwayBearer", IndexedTag("WalkwayBearerArm", B),
                         { BX, InnerWY + 0.10, GirderTZ - 0.06 }, { BX, OuterWY + 0.02, GirderTZ - 0.06 },
                         0.06, 0.10, { 0.0, 0.0, 1.0 }, "StructureGrey");
            AddBoxMember(Rec, "Factory.WalkwayDiag", IndexedTag("WalkwayDiagonalStrut", B),
                         { BX, InnerWY + 0.06, GirderTZ - 0.48 }, { BX, OuterWY + 0.06, GirderTZ - 0.08 },
                         0.05, 0.05, { 0.0, 1.0, 0.0 }, "StructureGrey");
        }
        if (Columns)
        {
            // Caged ladder at -X end rising beside end-truck onto a walk-through gap at walkway end
            const double LX = -HalfSpan + 0.55;
            AddCagedLadderAssembly(Rec, "EotAccess", { LX, OuterWY - 0.25, 0.0 }, GirderTZ, 0.50, 0.28,
                                   GirderTZ > 3.0, 0.75, 1.10, OuterWY + 0.02, true, "StructureGrey", "CraneYellow");
        }
    }

    // ── Top-running crab machinery + true 4-fall reeving ──
    const double TX = TrolleyFrac * (HalfSpan - 1.40);
    const double CrabFrameTZ = AddCrabMachinery(Rec, "Eot", TX, BridgeY, GaugeK, GirderTZ + 0.07, 1.85, 0.25, "Eot", HookDrop, 1.55);

    // Festoon C-track along +Y girder + swept power cable loops feeding crab
    AddBoxMember(Rec, "Factory.FestoonTrack", "BridgeFestoonCTrack",
                 { -HalfSpan + 0.30, BridgeY + 0.5 * GaugeK + 0.34, GirderTZ - 0.10 },
                 {  HalfSpan - 0.30, BridgeY + 0.5 * GaugeK + 0.34, GirderTZ - 0.10 },
                 0.05, 0.06, { 0.0, 0.0, 1.0 }, "Hardware");
    const double FX0 = -HalfSpan + 0.45, FX1 = TX - 0.35;
    if (FX1 - FX0 > 0.8)
    {
        const int Loops = std::clamp(int(std::ceil((FX1 - FX0) / 0.9)), 2, 10);
        for (int L = 0; L < Loops; ++L)
        {
            const double A = FX0 + (FX1 - FX0) * double(L) / double(Loops);
            const double B = FX0 + (FX1 - FX0) * double(L + 1) / double(Loops);
            (void)AddExactULoop(Rec, IndexedTag("BridgeFestoonLoop", L), "Factory.FestoonLoop",
                                { 0.5 * (A + B), BridgeY + 0.5 * GaugeK + 0.34, GirderTZ - 0.16 },
                                { 1.0, 0.0, 0.0 }, 0.5 * (B - A), 0.45, 0.016, "DarkRubber");
            AddBoxAt(Rec, "Factory.FestoonTrolley", IndexedTag("FestoonCarrierTrolley", L),
                     { A, BridgeY + 0.5 * GaugeK + 0.34, GirderTZ - 0.13 }, { 0.08, 0.07, 0.07 }, "Hardware", 0.01);
        }
    }

    // ── Suspended glazed operator cab on bolted hangers under +Y girder ──
    if (Cab)
    {
        const double CabX = -HalfSpan + 1.55;
        const double CabY = BridgeY + 0.5 * GaugeK + 1.05;
        const double CabTopZ = GirderBZ - 0.18;
        const double CabH = 2.05, CabW = 1.50, CabD = 1.40;
        // Structural base pan + roof with drip lip
        AddBoxAt(Rec, "Factory.CabFloor", "CabStructuralFloorPan", { CabX, CabY, CabTopZ - CabH + 0.30 },
                 { CabW, CabD, 0.60 }, "CraneYellow", 0.035);
        AddBoxAt(Rec, "Factory.CabRoof", "CabRoofCanopy", { CabX, CabY, CabTopZ - 0.04 },
                 { CabW + 0.10, CabD + 0.10, 0.08 }, "CraneYellow", 0.02);
        for (int SX = -1; SX <= 1; SX += 2)
            for (int SY = -1; SY <= 1; SY += 2)
                AddBoxMember(Rec, "Factory.CabMullion", IndexedTag("CabCornerMullion", (SX + 1) + (SY + 1) / 2),
                             { CabX + double(SX) * (0.5 * CabW - 0.035), CabY + double(SY) * (0.5 * CabD - 0.035), CabTopZ - CabH + 0.58 },
                             { CabX + double(SX) * (0.5 * CabW - 0.035), CabY + double(SY) * (0.5 * CabD - 0.035), CabTopZ - 0.06 },
                             0.07, 0.07, { 0.0, 1.0, 0.0 }, "CraneYellow");
        const double GlassZ = CabTopZ - 0.72;
        AddBoxAt(Rec, "Factory.CabGlass", "CabFrontGlazing", { CabX + 0.5 * CabW - 0.02, CabY, GlassZ }, { 0.010, CabD - 0.12, 1.24 }, "GlassDark");
        AddBoxAt(Rec, "Factory.CabGlass", "CabSideGlazing",  { CabX, CabY + 0.5 * CabD - 0.02, GlassZ }, { CabW - 0.12, 0.010, 1.24 }, "GlassDark");
        AddBoxAt(Rec, "Factory.CabGlass", "CabRearGlazing",  { CabX - 0.5 * CabW + 0.02, CabY, GlassZ }, { 0.010, CabD - 0.12, 1.24 }, "GlassDark");
        // Sloped lower front viewing pane + wiper arm
        AddBoxMember(Rec, "Factory.CabSkylight", "CabLowerSightGlass",
                     { CabX + 0.5 * CabW - 0.02, CabY, CabTopZ - 1.35 }, { CabX + 0.5 * CabW - 0.16, CabY, CabTopZ - CabH + 0.58 },
                     CabD - 0.16, 0.010, { 0.0, 1.0, 0.0 }, "GlassDark");
        AddBoxMember(Rec, "Factory.CabWiper", "WindscreenWiperArm",
                     { CabX + 0.5 * CabW - 0.005, CabY - 0.25, GlassZ - 0.45 }, { CabX + 0.5 * CabW - 0.005, CabY + 0.15, GlassZ + 0.25 },
                     0.018, 0.012, { 1.0, 0.0, 0.0 }, "Hardware");
        // Bolted hanger brackets connecting cab roof frame to girder bottom & top flanges (real attachment!)
        for (int SY = -1; SY <= 1; SY += 2)
        {
            const double HY = BridgeY + 0.5 * GaugeK + (SY > 0 ? 0.28 : -0.28);
            AddBoxMember(Rec, "Factory.CabHanger", IndexedTag("CabSuspensionHanger", SY),
                         { CabX, CabY + double(SY) * 0.45, CabTopZ - 0.02 },
                         { CabX, HY, GirderTZ + 0.02 },
                         0.09, 0.09, { 1.0, 0.0, 0.0 }, "StructureGrey");
            AddBoxAt(Rec, "Factory.CabHangerPlate", IndexedTag("CabHangerBoltPlate", SY),
                     { CabX, HY, GirderTZ + 0.026 }, { 0.24, 0.20, 0.016 }, "Hardware");
        }
        (void)CrabFrameTZ;
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                      2. FREE-STANDING PILLAR JIB CRANE (GORBEL FS300 / SPANCO)
//------------------------------------------------------------------------------------------------------------------------

void BuildFactoryJibCrane(SolidArcCadAccumulator& Rec)
{
    const double HUB       = std::clamp(Rec.ReadScalar("HeightUnderBoom", 4.20), 2.40, 6.50);
    const double Span      = std::clamp(Rec.ReadScalar("BoomSpan", 4.50), 2.00, 6.00);
    const double MastD     = std::clamp(Rec.ReadScalar("MastDiameter", 0.406), 0.25, 0.55);
    const double YawDeg    = Rec.ReadScalar("BoomYawDeg", 25.0);
    const double HoistFrac = std::clamp(Rec.ReadScalar("HoistPosition", 0.80), 0.15, 0.95);
    const double ChainDrop = std::clamp(Rec.ReadScalar("ChainDrop", 1.80), 0.30, 5.50);
    const int    Brace     = std::clamp(Rec.ReadCount("BraceStyle", 0), 0, 2);
    const double RodR      = std::clamp(Rec.ReadScalar("TieRodRadius", 0.032), 0.020, 0.060);
    const bool   Festoon   = Rec.ReadToggle("FestoonEnabled", true);

    const double MastR   = 0.5 * MastD;
    const double BoomH   = std::clamp(0.085 * Span, 0.25, 0.48);
    const double FlangeB = std::clamp(0.42 * BoomH, 0.12, 0.22);
    const double FlangeT = 0.018;
    const double Yaw     = YawDeg * DegToRadFactor;
    const Vector3 Dir    = { std::cos(Yaw), std::sin(Yaw), 0.0 };
    const Vector3 Lat    = { -std::sin(Yaw), std::cos(Yaw), 0.0 };
    const double MastTopZ = HUB + BoomH + 0.48;
    const double BaseR   = MastR + 0.50;

    // Reinforced concrete foundation block + grout + drilled hex base plate + 12 M30 anchors
    const double FndW = 2.0 * BaseR + 0.24;
    AddBoxAt(Rec, "Factory.JibFoundation", "ReinforcedConcreteFoundation", { 0.0, 0.0, 0.12 },
             { FndW, FndW, 0.24 }, "Concrete", 0.04, SketchCornerShape::Chamfer);
    Rec.ApplyRollingBallBevelsInBox(
        Rec.LatestBodyKey(), { -FndW, -FndW, 0.238 }, { FndW, FndW, 0.242 }, BlendProfile::Chamfer, 0.020, FndW * 0.8);
    AddVerticalRevolve(Rec, "Factory.JibGrout", "LevellingGroutBed", { 0.0, 0.0, 0.239 },
                       { { 0.0, 0.0 }, { BaseR + 0.02, 0.0 }, { BaseR + 0.02, 0.021 }, { 0.0, 0.021 } }, "Concrete");
    const double PlateZ = 0.260, PlateT = 0.045;
    const double SteelSeatZ = PlateZ + PlateT;
    // ONE welded base cluster (CraneYellow): hex base plate + 12 anchor bores + 6 triangular knee gussets + hollow pipe mast,
    // unioned solid-on-solid and chamfered at the weld toes. (Previously 9 separate kisses; the gusset weld is now real geometry.)
    JointDetail::WeldmentBuilder BaseMast(Rec, "JibBaseAndMastWeldment", SketcherStudioMatcap, "CraneYellow");
    {
        std::vector<Vector2> Hex;
        Hex.reserve(6);
        for (int B = 0; B < 6; ++B)
        {
            const double A = TwoPiConstant * double(B) / 6.0 + PiConstant / 6.0;
            Hex.push_back({ BaseR * std::cos(A), BaseR * std::sin(A) });
        }
        BaseMast.Contour("Factory.JibBasePlate", ConstructBasisXY({ 0.0, 0.0, PlateZ }), Hex, PlateT, 0.012);
        for (int B = 0; B < 12; ++B)
        {
            const double A = TwoPiConstant * double(B) / 12.0;
            const double BR = 0.84 * BaseR;
            BaseMast.CutBore("Factory.AnchorBore",
                             { BR * std::cos(A), BR * std::sin(A), PlateZ - 0.006 },
                             { BR * std::cos(A), BR * std::sin(A), PlateZ + PlateT + 0.006 }, 0.017);
        }
        for (int G = 0; G < 6; ++G)
        {
            const double A = TwoPiConstant * double(G) / 6.0;
            const Vector3 Rad { std::cos(A), std::sin(A), 0.0 };
            const double R0 = MastR - 0.003, R1 = 0.76 * BaseR, GH = 0.72;
            const OrthonormalBasis GussetPlane = ConstructCustomBasis({ 0.0, 0.0, SteelSeatZ - 0.030 }, Rad, { 0.0, 0.0, 1.0 });
            BaseMast.Contour(IndexedTag("MastTriangularGusset", G).c_str(), GussetPlane,
                             { { R0, 0.0 }, { R1, 0.0 }, { R0, GH } }, 0.016, 0.015);
        }
        BaseMast.Revolve("Factory.JibMast", { 0.0, 0.0, SteelSeatZ - WeldOverlap }, { 0.0, 0.0, 1.0 },
                         { { MastR - 0.018, 0.0 }, { MastR, 0.0 }, { MastR, MastTopZ - SteelSeatZ + WeldOverlap },
                           { MastR - 0.018, MastTopZ - SteelSeatZ + WeldOverlap } }, TwoPiConstant, { 1.0, 0.0, 0.0 });
    }
    (void)BaseMast.Finish(BlendProfile::Chamfer, 0.0008, 0.008);
    for (int B = 0; B < 12; ++B)
    {
        const double A = TwoPiConstant * double(B) / 12.0;
        AddHexAnchorBolt(Rec, IndexedTag("M30FoundationAnchor", B), { 0.84 * BaseR * std::cos(A), 0.84 * BaseR * std::sin(A), 0.0 },
                         SteelSeatZ, 0.20, 0.030);
    }
    AddVerticalRevolve(Rec, "Factory.JibPivot", "SteppedTopBearingHousing", { 0.0, 0.0, MastTopZ - 0.04 },
                       { { 0.0, 0.0 }, { 0.72 * MastR, 0.0 }, { 0.72 * MastR, 0.06 }, { 0.56 * MastR, 0.08 },
                         { 0.56 * MastR, 0.18 }, { 0.0, 0.18 } }, "MachinedSteel");
    AddBoxAt(Rec, "Factory.SlipRing", "CollectorSlipRingEnclosure",
             -Lat * (MastR + 0.08) + Vector3{ 0.0, 0.0, HUB - 0.55 }, { 0.18, 0.14, 0.28 }, "StructureBlue", 0.015);

    // Rotating trunnion head: lower thrust collar + upper guide collar + twin cheek gussets around mast
    AddVerticalRevolve(Rec, "Factory.TrunnionCollar", "LowerThrustCollar", { 0.0, 0.0, HUB - 0.12 },
                       { { MastR - 0.01, 0.0 }, { MastR + 0.055, 0.0 }, { MastR + 0.055, 0.12 }, { MastR - 0.01, 0.12 } }, "MachinedSteel");
    AddVerticalRevolve(Rec, "Factory.TrunnionCollar", "UpperGuideCollar", { 0.0, 0.0, HUB + BoomH },
                       { { MastR - 0.01, 0.0 }, { MastR + 0.045, 0.0 }, { MastR + 0.045, 0.10 }, { MastR - 0.01, 0.10 } }, "MachinedSteel");
    for (int S = -1; S <= 1; S += 2)
    {
        const Vector3 C = Lat * (double(S) * (MastR + 0.04));
        AddBoxMember(Rec, "Factory.HeadCheek", IndexedTag("TrunnionCheekWeb", S),
                     C - Dir * 0.12 + Vector3{ 0.0, 0.0, HUB - 0.06 },
                     C + Dir * (MastR + 0.16) + Vector3{ 0.0, 0.0, HUB - 0.06 },
                     0.020, BoomH + 0.16, { 0.0, 0.0, 1.0 }, "CraneYellow");
    }

    // W16 filleted rolled I-beam boom + bolted end stops on both sides of lower flange
    AddIBeam(Rec, "Factory.JibBoom", "W16RolledBoom",
             Dir * (-0.20) + Vector3{ 0.0, 0.0, HUB + 0.5 * BoomH },
             Dir * Span + Vector3{ 0.0, 0.0, HUB + 0.5 * BoomH },
             BoomH, FlangeB, 0.012, FlangeT, { 0.0, 0.0, 1.0 }, "CraneYellow");
    for (int S = -1; S <= 1; S += 2)
    {
        const Vector3 EC = Dir * (Span - 0.05) + Lat * (double(S) * (0.5 * FlangeB - 0.015));
        AddBoxMember(Rec, "Factory.BoomEndStop", IndexedTag("BoltedBoomEndStop", S),
                     EC + Vector3{ 0.0, 0.0, HUB - 0.01 }, EC + Vector3{ 0.0, 0.0, HUB + 0.12 },
                     0.05, 0.020, { 0.0, 0.0, 1.0 }, "SignalRed");
    }

    if (Brace == 0)
    {
        // Overhead tie-rod with turnbuckle & pinned twin-plate clevises at mast top and 72% span
        const Vector3 P0 = Dir * 0.04 + Vector3{ 0.0, 0.0, MastTopZ + 0.02 };
        const Vector3 P1 = Dir * (0.72 * Span) + Vector3{ 0.0, 0.0, HUB + BoomH + 0.10 };
        AddRoundMember(Rec, "Factory.JibTieRod", "OverheadTieRod", P0, P1, RodR, "CraneYellow");
        const Vector3 Mid = Lerp3(P0, P1, 0.5);
        const Vector3 RodDir = Normalize(P1 - P0);
        AddRoundMember(Rec, "Factory.Turnbuckle", "TieRodTurnbuckleBarrel", Mid - RodDir * 0.14, Mid + RodDir * 0.14, RodR * 1.75, "Hardware");
        for (int S = -1; S <= 1; S += 2)
        {
            AddBoxMember(Rec, "Factory.BoomClevis", IndexedTag("BoomClevisLug", S),
                         Dir * (0.72 * Span) + Lat * (double(S) * 0.035) + Vector3{ 0.0, 0.0, HUB + BoomH - WeldOverlap },
                         Dir * (0.72 * Span) + Lat * (double(S) * 0.035) + Vector3{ 0.0, 0.0, HUB + BoomH + 0.13 },
                         0.09, 0.014, { 0.0, 0.0, 1.0 }, "CraneYellow");
        }
        AddRoundMember(Rec, "Factory.ClevisPin", "BoomClevisPin",
                       Dir * (0.72 * Span) - Lat * 0.065 + Vector3{ 0.0, 0.0, HUB + BoomH + 0.10 },
                       Dir * (0.72 * Span) + Lat * 0.065 + Vector3{ 0.0, 0.0, HUB + BoomH + 0.10 }, 0.018, "MachinedSteel");
    }
    else if (Brace == 1)
    {
        // Underbrace SHS strut landed on welded mast collar & boom-flange gusset
        AddVerticalRevolve(Rec, "Factory.StrutCollar", "UnderbraceMastCollar", { 0.0, 0.0, 0.55 * HUB - 0.08 },
                           { { MastR - 0.005, 0.0 }, { MastR + 0.04, 0.0 }, { MastR + 0.04, 0.16 }, { MastR - 0.005, 0.16 } }, "CraneYellow");
        const Vector3 Q0 = Dir * (MastR + 0.02) + Vector3{ 0.0, 0.0, 0.55 * HUB };
        const Vector3 Q1 = Dir * (0.48 * Span) + Vector3{ 0.0, 0.0, HUB - 0.05 };
        AddBoxMember(Rec, "Factory.JibUnderbrace", "UnderbraceSHS120", Q0, Q1, 0.12, 0.12, { 0.0, 0.0, 1.0 }, "CraneYellow");
        AddBoxAt(Rec, "Factory.StrutGusset", "UnderbraceBoomSeatPlate",
                 Dir * (0.48 * Span) + Vector3{ 0.0, 0.0, HUB - 0.008 }, { 0.24, FlangeB + 0.06, 0.016 }, "CraneYellow");
    }
    else
    {
        // Cantilever tapered haunch: twin triangular webs + bottom flange plate under boom root
        for (int S = -1; S <= 1; S += 2)
        {
            const Vector3 O = Lat * (double(S) * (0.5 * FlangeB - 0.02)) + Vector3{ 0.0, 0.0, HUB - 0.58 };
            AddVerticalPlate(Rec, "Factory.CantileverHaunch", IndexedTag("CantileverHaunchWeb", S),
                             { O.X, O.Y, O.Z }, Dir,
                             { { MastR - 0.02, 0.0 }, { 0.36 * Span, 0.588 }, { MastR - 0.02, 0.588 } },
                             0.016, "CraneYellow", 0.02);
        }
    }

    // Underhung 4-wheel trolley straddling W16 bottom flange: wheels roll ON bottom-flange top surface (HUB + FlangeT)
    const double  TS = 0.32 + HoistFrac * (Span - 0.68);
    const Vector3 TP = Dir * TS;
    const double  WheelR = 0.052;
    const double  AxleZ  = HUB + FlangeT + WheelR;
    for (int S = -1; S <= 1; S += 2)
    {
        const Vector3 PlateC = TP + Lat * (double(S) * (0.5 * FlangeB + 0.014));
        AddBoxMember(Rec, "Factory.TrolleySidePlate", IndexedTag("TrolleySideCheek", S),
                     PlateC - Dir * 0.17 + Vector3{ 0.0, 0.0, AxleZ - 0.03 },
                     PlateC + Dir * 0.17 + Vector3{ 0.0, 0.0, AxleZ - 0.03 },
                     0.016, 0.20, { 0.0, 0.0, 1.0 }, "StructureBlue");
        for (int F = -1; F <= 1; F += 2)
        {
            const Vector3 WC = TP + Dir * (double(F) * 0.11) + Vector3{ 0.0, 0.0, AxleZ };
            AddRoundMember(Rec, "Factory.JibTrolleyWheel", IndexedTag("TrolleyFlangeWheel", (S + 1) + (F + 1) / 2),
                           WC + Lat * (double(S) * (0.5 * FlangeB - 0.035)),
                           WC + Lat * (double(S) * (0.5 * FlangeB + 0.030)), WheelR, "MachinedSteel");
        }
    }
    // Suspension load pin + electric chain hoist body + chain container bag + load chain + hand chain loop
    AddRoundMember(Rec, "Factory.HoistLoadPin", "TrolleySuspensionPin",
                   TP - Lat * (0.5 * FlangeB + 0.03) + Vector3{ 0.0, 0.0, HUB - 0.06 },
                   TP + Lat * (0.5 * FlangeB + 0.03) + Vector3{ 0.0, 0.0, HUB - 0.06 }, 0.022, "MachinedSteel");
    AddRoundMember(Rec, "Factory.ChainHoistBody", "ElectricChainHoistHousing",
                   TP - Dir * 0.20 + Vector3{ 0.0, 0.0, HUB - 0.18 }, TP + Dir * 0.20 + Vector3{ 0.0, 0.0, HUB - 0.18 },
                   0.15, "StructureBlue");
    AddBoxAt(Rec, "Factory.ChainBucket", "LoadChainCollectorBag",
             TP - Lat * 0.15 + Vector3{ 0.0, 0.0, HUB - 0.42 }, { 0.20, 0.14, 0.30 }, "CraneYellow", 0.03);
    // Hand chain continuous loop hanging on side of hoist (real chain-fall loop!)
    (void)AddExactULoop(Rec, "HandChainLoop", "Factory.HandChainLoop",
                        TP + Lat * 0.13 + Vector3{ 0.0, 0.0, HUB - 0.18 }, Dir, 0.09, 1.15, 0.0035, "RopeSteel");

    const double HoistExitZ = HUB - 0.33;
    const double BlockZ = std::max(0.75, HoistExitZ - ChainDrop);
    // Twin load-chain strands visibly connecting hoist sprocket to hook block
    for (int S = -1; S <= 1; S += 2)
    {
        AddRoundMember(Rec, "Factory.LoadChain", IndexedTag("LoadChainStrand", S),
                       TP + Dir * (double(S) * 0.018) + Vector3{ 0.0, 0.0, BlockZ - 0.08 },
                       TP + Dir * (double(S) * 0.018) + Vector3{ 0.0, 0.0, HoistExitZ }, 0.0065, "RopeSteel");
    }
    AddHookBlockAndReeving(Rec, "Jib", { TP.X, TP.Y, BlockZ }, 0.0, 0.72, "CraneYellow", "MachinedSteel");

    // Festoon C-track on boom side + G1 catenary cable loops from mast junction box to moving hoist
    if (Festoon)
    {
        const Vector3 TrackOff = Lat * (0.5 * FlangeB + 0.10) + Vector3{ 0.0, 0.0, HUB + 0.5 * BoomH };
        AddBoxMember(Rec, "Factory.JibFestoonTrack", "BoomFestoonCTrack",
                     Dir * 0.22 + TrackOff, Dir * (Span - 0.05) + TrackOff, 0.045, 0.055, { 0.0, 0.0, 1.0 }, "Hardware");
        const double S0 = 0.30, S1 = std::max(0.50, TS - 0.12);
        const int Loops = std::clamp(int(std::ceil((S1 - S0) / 0.75)), 2, 8);
        for (int L = 0; L < Loops; ++L)
        {
            const double A = S0 + (S1 - S0) * double(L) / double(Loops);
            const double B = S0 + (S1 - S0) * double(L + 1) / double(Loops);
            (void)AddExactULoop(Rec, IndexedTag("JibFestoonLoop", L), "Factory.JibFestoonLoop",
                                TrackOff + Dir * (0.5 * (A + B)) + Vector3{ 0.0, 0.0, -0.05 },
                                Dir, 0.5 * (B - A), 0.38, 0.013, "DarkRubber");
            const Vector3 TC = Dir * A + TrackOff + Vector3{ 0.0, 0.0, -0.025 };
            AddBoxMember(Rec, "Factory.FestoonCarrier", IndexedTag("JibCableTrolley", L),
                         TC - Dir * 0.04, TC + Dir * 0.04, 0.06, 0.06, { 0.0, 0.0, 1.0 }, "Hardware");
        }
        // Feed cable from last trolley down to hoist terminal box (no dangling cable in air!)
        AddRoundMember(Rec, "Factory.HoistPigtail", "HoistPowerPigtail",
                       Dir * S1 + TrackOff + Vector3{ 0.0, 0.0, -0.38 },
                       TP + Lat * 0.10 + Vector3{ 0.0, 0.0, HUB - 0.10 }, 0.013, "DarkRubber");
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                      3. RAIL-MOUNTED PORTAL GANTRY CRANE
//------------------------------------------------------------------------------------------------------------------------

void BuildFactoryGantryCrane(SolidArcCadAccumulator& Rec)
{
    const double Span      = std::clamp(Rec.ReadScalar("ClearSpan", 8.0), 4.0, 20.0);
    const double Height    = std::clamp(Rec.ReadScalar("ClearHeight", 5.5), 3.0, 12.0);
    const double Overhang  = std::clamp(Rec.ReadScalar("GirderOverhang", 1.20), 0.0, 3.0);
    const double Wheelbase = std::clamp(Rec.ReadScalar("BogieWheelbase", 3.20), 2.0, 6.0);
    const double TrolleyF  = std::clamp(Rec.ReadScalar("TrolleyPosition", -0.10), -0.80, 0.80);
    const double HookDrop  = std::clamp(Rec.ReadScalar("HookDrop", 2.50), 0.5, 10.0);
    const bool   Ladder    = Rec.ReadToggle("AccessLadderEnabled", true);
    const bool   Rails     = Rec.ReadToggle("FloorRailsEnabled", true);
    const bool   CrossBrace= Rec.ReadToggle("PortalBracingEnabled", true);

    const double HalfS   = 0.5 * Span;
    const double HalfWB  = 0.5 * Wheelbase;
    const double GirderH = std::clamp(0.09 * Span, 0.60, 1.40);
    const double GaugeK  = 1.40;
    const double WheelR  = 0.22;
    const double Batter  = 0.30; // leg foot outboard of girder CL
    const double XFootAbs= HalfS + Batter;
    const double RailRun = HalfWB + 1.60;
    const double RailTopZ = Rails ? 0.32 : 0.0; // 180 mm concrete strip + soleplate/rail when rails on; floor contact when off

    if (Rails)
    {
        for (int SX = -1; SX <= 1; SX += 2)
        {
            const double RX = double(SX) * XFootAbs;
            AddBoxMember(Rec, "Factory.RailSleeperStrip", IndexedTag("ConcreteRailFoundationStrip", SX),
                         { RX, -RailRun, 0.09 }, { RX, RailRun, 0.09 },
                         0.70, 0.18, { 0.0, 0.0, 1.0 }, "Concrete", 0.02);
            AddCraneRail(Rec, IndexedTag("GantryA45Rail", SX), { RX, -RailRun + 0.05, 0.0 }, { RX, RailRun - 0.05, 0.0 },
                         RailTopZ, 0.14, 0.125, 0.055);
            AddRailClips(Rec, IndexedTag("GantryRail", SX), { RX, -RailRun + 0.25, 0.0 }, { RX, RailRun - 0.25, 0.0 },
                         RailTopZ - 0.14, 0.0625);
            for (int SY = -1; SY <= 1; SY += 2)
            {
                AddBoxAt(Rec, "Factory.GantryRailStop", IndexedTag("GantryTrackEndStop", (SX + 1) + (SY + 1) / 2),
                         { RX, double(SY) * (RailRun - 0.12), RailTopZ + 0.16 }, { 0.26, 0.20, 0.32 }, "SignalRed", 0.015);
            }
        }
    }

    const double SillH  = 0.40;
    const double SillZ  = RailTopZ + 2.0 * WheelR + 0.02 + 0.5 * SillH;
    const double SillTZ = SillZ + 0.5 * SillH;

    // Portal legs seated ON sill bogie shoes (X = XFootAbs == rail centreline -> zero outboard float!).
    for (int SX = -1; SX <= 1; SX += 2)
    {
        const double XFoot = double(SX) * XFootAbs;
        const double XTop  = double(SX) * HalfS;
        AddWeldedBoxGirder(Rec, IndexedTag("SillBogieWeldment", SX),
                           { XFoot, -HalfWB - 0.34, SillZ }, { XFoot, HalfWB + 0.34, SillZ },
                           0.42, SillH, 0.012, 0.018, { 0.0, 0.0, 1.0 }, "CraneYellow");
        for (int SY = -1; SY <= 1; SY += 2)
        {
            const double WY = double(SY) * HalfWB;
            AddCraneWheel(Rec, IndexedTag("GantryBogieWheel", (SX + 1) + (SY + 1) / 2),
                          { XFoot, WY, RailTopZ }, WheelR, 0.12, true);
            // Rail sweeps ahead of each wheel
            AddBoxAt(Rec, "Factory.RailSweep", IndexedTag("BogieRailSweep", (SX + 1) + (SY + 1) / 2),
                     { XFoot, WY + double(SY) * (WheelR + 0.12), RailTopZ + 0.04 }, { 0.18, 0.08, 0.08 }, "SignalRed", 0.01);

            const Vector3 LegFoot { XFoot, WY * 0.90, SillTZ + 0.014 };
            const Vector3 LegTop  { XTop, double(SY) * 0.5 * GaugeK, Height + 0.02 };
            // Bolted shoe plate on sill top directly under leg foot (+ 4 visible M20 bolts into the bogie sill).
            AddBoxAt(Rec, "Factory.LegShoe", IndexedTag("LegToSillShoePlate", (SX + 1) + (SY + 1) / 2),
                     { LegFoot.X, LegFoot.Y, SillTZ + 0.007 }, { 0.52, 0.50, 0.016 }, "Hardware", 0.015, SketchCornerShape::Chamfer);
            for (int BX = -1; BX <= 1; BX += 2)
            {
                for (int BY = -1; BY <= 1; BY += 2)
                {
                    JointDetail::AddHexBoltAssembly(Rec, IndexedTag("ShoeBoltM", (SX + 1) * 8 + (SY + 1) * 2 + (BX + 1) + (BY + 1) / 2),
                                                    { LegFoot.X + double(BX) * 0.185, LegFoot.Y + double(BY) * 0.175, SillTZ + 0.015 },
                                                    { 0.0, 0.0, 1.0 }, 0.030, 0.016, "Hardware", "CncAluminium", false);
                }
            }
            AddWeldedBoxGirder(Rec, IndexedTag("BatteredPortalLeg", (SX + 1) + (SY + 1) / 2),
                               LegFoot, LegTop, 0.36, 0.40, 0.010, 0.016, { 0.0, 1.0, 0.0 }, "CraneYellow");
            // Portal knee brace landed on leg & girder soffit
            const Vector3 KneeA = Lerp3(LegFoot, LegTop, 0.80);
            AddBoxMember(Rec, "Factory.PortalKnee", IndexedTag("PortalKneeBrace", (SX + 1) + (SY + 1) / 2),
                         KneeA, { XTop - double(SX) * 1.05, double(SY) * 0.5 * GaugeK, Height - 0.05 },
                         0.18, 0.18, { 0.0, 1.0, 0.0 }, "CraneYellow");
        }
        // Full side X-lattice between front & rear legs (BOTH diagonals + horizontal node strut)
        if (CrossBrace)
        {
            const double ZLow = SillTZ + 0.30, ZHigh = std::max(ZLow + 0.8, 0.50 * Height);
            const double XL = XFoot * 0.94 + XTop * 0.06;
            const double YB = 0.90 * HalfWB, YT = 0.5 * GaugeK + 0.75 * (YB - 0.5 * GaugeK);
            AddBoxMember(Rec, "Factory.SideLattice", IndexedTag("SideDiagA", SX),
                         { XFoot, -YB + 0.10, ZLow }, { XL, YT - 0.08, ZHigh }, 0.08, 0.08, { 1.0, 0.0, 0.0 }, "StructureGrey");
            AddBoxMember(Rec, "Factory.SideLattice", IndexedTag("SideDiagB", SX),
                         { XFoot - double(SX) * 0.012, YB - 0.10, ZLow }, { XL - double(SX) * 0.012, -YT + 0.08, ZHigh },
                         0.08, 0.08, { 1.0, 0.0, 0.0 }, "StructureGrey");
            AddBoxMember(Rec, "Factory.SideTie", IndexedTag("SideHorizontalNodeStrut", SX),
                         { XL, -YT, ZHigh }, { XL, YT, ZHigh }, 0.08, 0.08, { 0.0, 0.0, 1.0 }, "StructureGrey");
            AddBoxAt(Rec, "Factory.LatticeNodePlate", IndexedTag("SideLatticeCrossingGusset", SX),
                     { XL - double(SX) * 0.006, 0.0, 0.5 * (ZLow + ZHigh) },
                     { 0.012, 0.30, 0.30 }, "Hardware", 0.015, SketchCornerShape::Chamfer);
        }
        AddFootMountedGearmotor(Rec, IndexedTag("GantryTravelDrive", SX),
                                { XFoot, -HalfWB + 0.45, SillTZ + 0.13 }, { 0.0, 1.0, 0.0 }, 0.095, 0.38, SillTZ);
    }

    // Twin hollow cantilevered box girders + trolley rails + crab machinery
    for (int SY = -1; SY <= 1; SY += 2)
    {
        const double GY = double(SY) * 0.5 * GaugeK;
        AddWeldedBoxGirder(Rec, IndexedTag("GantryBoxGirder", SY),
                           { -HalfS - Overhang, GY, Height + 0.5 * GirderH },
                           {  HalfS + Overhang, GY, Height + 0.5 * GirderH },
                           0.44, GirderH, 0.010, 0.016, { 0.0, 0.0, 1.0 }, "CraneYellow");
        AddCraneRail(Rec, IndexedTag("GantryTrolleyRail", SY),
                     { -HalfS - Overhang + 0.15, GY, 0.0 }, { HalfS + Overhang - 0.15, GY, 0.0 },
                     Height + GirderH + 0.06, 0.06, 0.055, 0.036);
    }
    const double TX = TrolleyF * (HalfS + 0.5 * Overhang - 0.9);
    AddCrabMachinery(Rec, "Gantry", TX, 0.0, GaugeK, Height + GirderH + 0.06, 1.50, 0.22, "Gantry", HookDrop, 1.25);

    // Top maintenance platform along -Y girder + caged access ladder tied directly into +X portal leg & landing onto platform.
    if (Ladder)
    {
        const double PlatZ  = Height + GirderH;
        const double OuterY = -0.5 * GaugeK - 0.82;
        const double MidY   = -0.5 * GaugeK - 0.52;
        JointDetail::WeldmentBuilder WalkwayFrame(Rec, "GantryTopWalkwayWeldment", SketcherStudioMatcap, "StructureGrey");
        WalkwayFrame.Member("GantryTopWalkwayStringer",
                            { -HalfS + 0.2, OuterY + 0.04, PlatZ - 0.07 }, { HalfS - 0.2, OuterY + 0.04, PlatZ - 0.07 },
                            0.07, 0.14, { 0.0, 0.0, 1.0 }, 0.0);
        const int WB = std::max(2, int(std::ceil(Span / 2.0)));
        for (int B = 0; B <= WB; ++B)
        {
            const double BX = -HalfS + 0.25 + (Span - 0.50) * double(B) / double(WB);
            WalkwayFrame.Member(IndexedTag("TopWalkwayCantilever", B).c_str(),
                                { BX, -0.5 * GaugeK + 0.05, PlatZ - 0.06 }, { BX, OuterY + 0.03, PlatZ - 0.06 },
                                0.06, 0.10, { 0.0, 0.0, 1.0 }, 0.0);
        }
        (void)WalkwayFrame.Finish(BlendProfile::Chamfer, 0.0008, 0.006);
        AddGratingArea(Rec, "GantryTopWalkway", { 0.0, MidY, PlatZ }, PlatZ, Span - 0.40, 0.60, false);
        AddGuardrailRun(Rec, "GantryTopRail",
                        { -HalfS + 0.22, OuterY + 0.02, PlatZ }, { HalfS - 0.22, OuterY + 0.02, PlatZ }, 1.10,
                        { 0.0, -1.0, 0.0 }, true, true, "CraneYellow", "CraneYellow", 1.50);

        // Ladder climbs outboard of +X leg at Y = -0.5*GaugeK - 0.25, standoff brackets bolt to real outrigger arms from leg.
        const double LBaseX = XFootAbs + 0.62;
        const double LBaseY = -0.5 * GaugeK - 0.10;
        AddCagedLadderAssembly(Rec, "GantryAccess", { LBaseX, LBaseY, 0.0 }, PlatZ, 0.50, 0.28,
                               PlatZ > 3.0, 0.75, 1.10, LBaseX + 0.28, false, "StructureGrey", "CraneYellow");
        // Outrigger arms from portal leg to ladder stiles at 2.2 m pitch + top arrival tongue bridging onto walkway
        const int Arms = std::max(2, int(std::ceil(PlatZ / 2.20)));
        const Vector3 RearFoot { XFootAbs, -0.90 * HalfWB, SillTZ + 0.014 };
        const Vector3 RearTop  { HalfS, -0.5 * GaugeK, Height + 0.02 };
        for (int A = 1; A <= Arms; ++A)
        {
            const double Z = PlatZ * double(A) / double(Arms);
            const double T = std::clamp((Z - RearFoot.Z) / std::max(0.5, RearTop.Z - RearFoot.Z), 0.0, 1.0);
            const Vector3 OnLeg = Lerp3(RearFoot, RearTop, T);
            for (int S = -1; S <= 1; S += 2)
            {
                AddBoxMember(Rec, "Factory.LadderOutrigger", IndexedTag("LegToLadderStandoff", A * 2 + (S + 1) / 2),
                             { OnLeg.X + 0.12, OnLeg.Y + double(S) * 0.10, Z },
                             { LBaseX + double(S) * 0.282, LBaseY + 0.008, Z },
                             0.05, 0.05, { 0.0, 0.0, 1.0 }, "Hardware");
            }
        }
        AddGratingArea(Rec, "GantryLadderArrival", { 0.5 * (HalfS + LBaseX), MidY, PlatZ }, PlatZ,
                       std::max(0.25, LBaseX - HalfS + 0.25), 0.60, false);
    }
}

} // namespace Frontier::Workspaces::Sketcher::FactoryDetail
