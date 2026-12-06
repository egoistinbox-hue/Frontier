/*============================================================================================================================================
                                                       SOLIDARCFACTORYACCESS.CPP
============================================================================================================================================*/
// 🏭 Precision EN ISO 14122-2 / -3 / -4 access systems: coped C-stringer stairs with open grating & closed-return G1 rails,
//    conveyor crossover bridge with framed bents, and caged fixed ladders with host mast / arrival & rest platforms.

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcFactoryDetail.h"

namespace Frontier::Workspaces::Sketcher::FactoryDetail
{

namespace
{

struct StairFlightResult
{
    double Run       = 0.0;
    int    Risers    = 0;
    double Going     = 0.0;
    double RiserH    = 0.0;
    double FootSeatZ = 0.0;
};

// Chooses riser count so riser h in [150..200] mm and going g in [200..300] mm satisfy 600 <= 2h + g <= 650 mm where possible.
StairFlightResult SolveStairFlight(double RiseTotal, double InclineDeg)
{
    const double Tan = std::tan(std::clamp(InclineDeg, 30.0, 45.0) * DegToRadFactor);
    int    BestN     = std::clamp(int(std::lround(RiseTotal / 0.185)), 2, 40);
    double BestErr   = 1.0e9;
    for (int N = std::max(2, BestN - 3); N <= std::min(40, BestN + 3); ++N)
    {
        const double H = RiseTotal / double(N);
        const double G = H / Tan;
        double       Err = 0.0;
        if (H < 0.150) Err += (0.150 - H) * 20.0;
        if (H > 0.210) Err += (H - 0.210) * 20.0;
        if (G < 0.200) Err += (0.200 - G) * 20.0;
        if (G > 0.320) Err += (G - 0.320) * 20.0;
        const double StepRule = 2.0 * H + G;
        if (StepRule < 0.600) Err += (0.600 - StepRule) * 4.0;
        if (StepRule > 0.660) Err += (StepRule - 0.660) * 4.0;
        Err += std::abs(H - 0.180) * 0.5;
        if (Err < BestErr) { BestErr = Err; BestN = N; }
    }
    StairFlightResult R {};
    R.Risers = BestN;
    R.RiserH = RiseTotal / double(BestN);
    R.Going  = std::clamp(R.RiserH / Tan, 0.195, 0.320);
    R.Run    = double(BestN) * R.Going;
    return R;
}

StairFlightResult AddStairFlight(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    Vector3                 Start,
    double                  ClearWidth,
    double                  RiseTotal,
    double                  InclineDeg,
    double                  GuardH,
    bool                    RailLeft,
    bool                    RailRight,
    bool                    ToeBoards,
    bool                    HasTopLanding,
    double                  DirSign       = 1.0)
{
    StairFlightResult Sol = SolveStairFlight(RiseTotal, InclineDeg);
    const double HalfW = 0.5 * ClearWidth;
    const double StrY  = HalfW + 0.025;
    const double StrHv = std::clamp(0.20 + 0.012 * Sol.Run, 0.20, 0.28);
    // One shop-welded stringer solid per side: coped blank + pocket mill + every same-finish tread seat/web tab union.
    std::string StringerKeys[2] = { {}, {} }; // indexed (Side + 1) / 2

    // Concrete curb pads + drilled baseplates under both stringer feet (nothing below Z=0, real anchored bearing).
    for (int Side = -1; Side <= 1; Side += 2)
    {
        const double Y = Start.Y + double(Side) * StrY;
        if (Start.Z < 0.01)
        {
            const PierFootingResult Foot = AddConcretePierFooting(
                Rec, IndexedTag((Prefix + "Foot").c_str(), Side),
                { Start.X + DirSign * 0.04, Y, 0.0 }, 0.22, 0.16, 0.06, 0.016);
            Sol.FootSeatZ = Foot.SteelTopZ;
        }
        else
        {
            Sol.FootSeatZ = Start.Z;
        }
        StringerKeys[(Side + 1) / 2] = AddCopedStairStringer(
            Rec, IndexedTag((Prefix + "StringerC").c_str(), Side),
            Start.X, Start.Z, DirSign, Y, Sol.FootSeatZ, Sol.Run, RiseTotal, StrHv);
    }

    // Bottom closure riser plate between stringers at floor (kicked back under first tread)
    AddBoxMember(Rec, "Factory.BaseRiserPlate", Prefix + "BottomKickPlate",
                 { Start.X + DirSign * 0.06, Start.Y - HalfW, Start.Z + 0.5 * Sol.RiserH },
                 { Start.X + DirSign * 0.06, Start.Y + HalfW, Start.Z + 0.5 * Sol.RiserH },
                 0.006, std::max(0.05, Sol.RiserH - 0.02), { 0.0, 0.0, 1.0 }, "StructureGrey");

    const double TreadDepth = std::min(0.30, Sol.Going + 0.035); // >= 10 mm nosing overlap
    const int    LastTread  = HasTopLanding ? (Sol.Risers - 1) : Sol.Risers;
    for (int Step = 1; Step <= LastTread; ++Step)
    {
        const double XNose = Start.X + DirSign * double(Step) * Sol.Going;
        const double ZTop  = Start.Z + double(Step) * Sol.RiserH;
        AddPrecisionStairTread(
            Rec, IndexedTag((Prefix + "Tread").c_str(), Step),
            Start.X, Start.Z, Sol.Run, RiseTotal, XNose, DirSign, Start.Y, ZTop, TreadDepth, ClearWidth,
            "Galvanized", "SafetyNosing", "StructureGrey", StringerKeys);
    }

    // Every tread attachment is unioned in — one rolled-edge chamfer pass finishes each stringer as a single manifold solid.
    const double LowX = std::min(Start.X, Start.X + DirSign * (Sol.Run + 0.02)) - 0.12;
    const double HighX = std::max(Start.X, Start.X + DirSign * (Sol.Run + 0.02)) + 0.12;
    for (int Side = -1; Side <= 1; Side += 2)
    {
        const std::string& SKey = StringerKeys[(Side + 1) / 2];
        if (SKey.empty()) continue;
        const double Y = Start.Y + double(Side) * StrY;
        (void)JointDetail::FinishBodyRegion(
            Rec, SKey,
            { LowX, Y - 0.10, std::max(0.0, Sol.FootSeatZ - 0.02) },
            { HighX, Y + 0.10, Start.Z + RiseTotal + 0.03 },
            BlendProfile::Chamfer, 0.0009, 0.006);
    }

    // Stanchions mounted on outer stringer flange line: strictly vertical, continuous G1 closed-return rails.
    for (int Side = -1; Side <= 1; Side += 2)
    {
        if ((Side < 0 && !RailLeft) || (Side > 0 && !RailRight)) continue;
        const double  Y  = Start.Y + double(Side) * (HalfW + 0.058);
        const Vector3 DA { Start.X, Y, Start.Z };
        const Vector3 DB { Start.X + DirSign * Sol.Run, Y, Start.Z + RiseTotal };
        AddGuardrailRun(Rec, IndexedTag((Prefix + "FlightRail").c_str(), Side), DA, DB, GuardH,
                        { 0.0, double(Side), 0.0 }, ToeBoards, !HasTopLanding, "CraneYellow", "StructureGrey", 1.35);
    }
    return Sol;
}

// Framed C200 perimeter + C100 cross joists under a grating landing centered at CenterXY so panels never float.
void AddLandingFrame(
    SolidArcCadAccumulator& Rec,
    const std::string&      Prefix,
    Vector3                 CenterXY,
    double                  SpanX,
    double                  SpanY,
    double                  DeckTopZ,
    const char*             Channel = "StructureGrey")
{
    const double X0 = CenterXY.X - 0.5 * SpanX, X1 = CenterXY.X + 0.5 * SpanX;
    const double HalfY = 0.5 * SpanY;
    for (int SY = -1; SY <= 1; SY += 2)
    {
        const double Y = CenterXY.Y + double(SY) * (HalfY - 0.040);
        AddChannel(Rec, "Factory.LandingEdgeChannel", IndexedTag((Prefix + "EdgeC200").c_str(), SY),
                   { X0, Y, DeckTopZ - 0.100 }, { X1, Y, DeckTopZ - 0.100 },
                   0.200, 0.076, 0.008, 0.011, { 0.0, 0.0, 1.0 }, Channel);
    }
    for (int SX = -1; SX <= 1; SX += 2)
    {
        const double X = (SX < 0) ? (X0 + 0.04) : (X1 - 0.04);
        AddChannel(Rec, "Factory.LandingEndChannel", IndexedTag((Prefix + "EndC200").c_str(), SX),
                   { X, CenterXY.Y - HalfY + 0.002, DeckTopZ - 0.100 }, { X, CenterXY.Y + HalfY - 0.002, DeckTopZ - 0.100 },
                   0.200, 0.076, 0.008, 0.011, { 0.0, 0.0, 1.0 }, Channel);
    }
    const int Joists = std::max(1, int(std::ceil(SpanX / 1.05)));
    for (int J = 1; J < Joists; ++J)
    {
        const double X = X0 + SpanX * double(J) / double(Joists);
        AddBoxMember(Rec, "Factory.LandingJoist", IndexedTag((Prefix + "JoistC100").c_str(), J),
                     { X, CenterXY.Y - HalfY + 0.08, DeckTopZ - 0.050 }, { X, CenterXY.Y + HalfY - 0.08, DeckTopZ - 0.050 },
                     0.050, 0.096, { 0.0, 0.0, 1.0 }, Channel);
    }
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                      4. INDUSTRIAL ACCESS STAIR (EN ISO 14122-2 / -3)
//------------------------------------------------------------------------------------------------------------------------

void BuildFactoryIndustrialStair(SolidArcCadAccumulator& Rec)
{
    const double Rise    = std::clamp(Rec.ReadScalar("TotalRise", 2.80), 1.00, 6.00);
    const double Incline = std::clamp(Rec.ReadScalar("InclineDeg", 40.0), 30.0, 45.0);
    const double Width   = std::clamp(Rec.ReadScalar("ClearWidth", 1.00), 0.60, 1.60);
    const double GuardH  = std::clamp(Rec.ReadScalar("GuardrailHeight", 1.10), 1.00, 1.20);
    const int    Sides   = std::clamp(Rec.ReadCount("RailSides", 0), 0, 3);
    const bool   Toes    = Rec.ReadToggle("ToeBoardsEnabled", true);
    const bool   Landing = Rec.ReadToggle("TopLandingEnabled", true);
    const double LandD   = std::clamp(Rec.ReadScalar("LandingDepth", 1.20), 0.80, 2.40);
    const bool   Posts   = Rec.ReadToggle("LandingSupportPosts", true);

    const bool RailL = (Sides == 0 || Sides == 2);
    const bool RailR = (Sides == 0 || Sides == 1);
    const StairFlightResult Fl = AddStairFlight(
        Rec, "IsoStair", { 0.0, 0.0, 0.0 }, Width, Rise, Incline, GuardH, RailL, RailR, Toes, Landing);

    if (!Landing)
    {
        // Bolted head connection plates on both stringers ready to bolt to host mezzanine beam
        for (int Side = -1; Side <= 1; Side += 2)
        {
            AddBoxAt(Rec, "Factory.StairHeadPlate", IndexedTag("BoltedHeadEndPlate", Side),
                     { Fl.Run + 0.026, double(Side) * (0.5 * Width + 0.025), Rise - 0.14 },
                     { 0.016, 0.14, 0.24 }, "Hardware", 0.01, SketchCornerShape::Chamfer);
        }
        return;
    }

    const double HalfL = 0.5 * Width + 0.095;
    const double X0 = Fl.Run, X1 = Fl.Run + LandD;
    AddLandingFrame(Rec, "TopLanding", { 0.5 * (X0 + X1), 0.0, Rise }, LandD, 2.0 * HalfL, Rise);
    AddGratingArea(Rec, "TopLanding", { 0.5 * (X0 + X1), 0.0, Rise }, Rise, LandD, 2.0 * HalfL, true);
    // Serrated landing threshold nosing at stair arrival
    AddBoxAt(Rec, "Factory.LandingNosing", "LandingThresholdNosing",
             { X0 + 0.020, 0.0, Rise + 0.002 }, { 0.040, 2.0 * HalfL - 0.02, 0.005 }, "SafetyNosing");

    for (int SY = -1; SY <= 1; SY += 2)
    {
        if ((SY < 0 && RailL) || (SY > 0 && RailR))
        {
            const double Y = double(SY) * (HalfL - 0.020);
            AddGuardrailRun(Rec, IndexedTag("LandingSideRail", SY),
                            { X0 + 0.02, Y, Rise }, { X1 - 0.02, Y, Rise }, GuardH,
                            { 0.0, double(SY), 0.0 }, Toes, false, "CraneYellow", "StructureGrey", 1.40);
        }
        if (Posts)
        {
            const double PX = X1 - 0.12, PY = double(SY) * (HalfL - 0.06);
            const PierFootingResult Foot = AddConcretePierFooting(
                Rec, IndexedTag("LandingPier", SY), { PX, PY, 0.0 }, 0.26, 0.26, 0.12, 0.020);
            // SHS 120 column seated on baseplate up into landing edge channel, with knee brace back under deck
            AddBoxMember(Rec, "Factory.LandingColumn", IndexedTag("LandingSHS120", SY),
                         { PX, PY, Foot.SteelTopZ - WeldOverlap }, { PX, PY, Rise - 0.10 },
                         0.12, 0.12, { 0.0, 1.0, 0.0 }, "StructureGrey");
            if (Rise > 1.4 && LandD >= 1.0)
            {
                AddBoxMember(Rec, "Factory.LandingKnee", IndexedTag("LandingKneeBrace", SY),
                             { PX, PY, Rise - 0.65 }, { X1 - 0.65, PY, Rise - 0.14 },
                             0.07, 0.07, { 0.0, 1.0, 0.0 }, "StructureGrey");
            }
        }
    }
    if (Sides != 3)
    {
        AddGuardrailRun(Rec, "LandingBackRail",
                        { X1 - 0.02, -HalfL + 0.02, Rise }, { X1 - 0.02, HalfL - 0.02, Rise }, GuardH,
                        { 1.0, 0.0, 0.0 }, Toes, true, "CraneYellow", "StructureGrey", 1.40);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                      5. CROSSOVER STAIR BRIDGE OVER CONVEYOR / PIPEWORK
//------------------------------------------------------------------------------------------------------------------------

void BuildFactoryCrossoverPlatform(SolidArcCadAccumulator& Rec)
{
    const double ClearH  = std::clamp(Rec.ReadScalar("ClearanceHeight", 2.20), 1.40, 4.20);
    const double BridgeL = std::clamp(Rec.ReadScalar("BridgeSpan", 3.00), 1.00, 8.00);
    const double Width   = std::clamp(Rec.ReadScalar("DeckWidth", 1.20), 0.80, 2.00);
    const double Incline = std::clamp(Rec.ReadScalar("InclineDeg", 42.0), 30.0, 45.0);
    const bool   Toes    = Rec.ReadToggle("ToeBoardsEnabled", true);
    const bool   Bracing = Rec.ReadToggle("ColumnBracingEnabled", true);
    const bool   Obstacle= Rec.ReadToggle("UnderpassConveyorEnabled", true);

    const double DeckZ = ClearH + 0.20; // C200 bearer soffit == ClearH (guaranteed clearance under bridge!)
    const double HalfW = 0.5 * Width;
    const double HalfB = 0.5 * BridgeL;
    const StairFlightResult Sol = SolveStairFlight(DeckZ, Incline);
    const double Run = Sol.Run;

    AddStairFlight(Rec, "CrossLeft",  { -(HalfB + Run), 0.0, 0.0 }, Width, DeckZ, Incline, 1.10,
                   true, true, Toes, true, +1.0);
    AddStairFlight(Rec, "CrossRight", {  (HalfB + Run), 0.0, 0.0 }, Width, DeckZ, Incline, 1.10,
                   true, true, Toes, true, -1.0);

    AddLandingFrame(Rec, "CrossBridge", { 0.0, 0.0, DeckZ }, BridgeL, 2.0 * HalfW + 0.04, DeckZ);
    AddGratingArea(Rec, "CrossBridge", { 0.0, 0.0, DeckZ }, DeckZ, BridgeL, 2.0 * HalfW, true);

    for (int SY = -1; SY <= 1; SY += 2)
    {
        const double Y = double(SY) * (HalfW - 0.015);
        AddGuardrailRun(Rec, IndexedTag("BridgeGuardrail", SY),
                        { -HalfB + 0.02, Y, DeckZ }, { HalfB - 0.02, Y, DeckZ }, 1.10,
                        { 0.0, double(SY), 0.0 }, Toes, false, "CraneYellow", "StructureGrey", 1.40);
    }

    // Four SHS 140 support columns on concrete piers directly under edge channels + full X-braced side bents.
    const double CXSpan = std::max(0.30, HalfB - 0.12);
    for (int SX = -1; SX <= 1; SX += 2)
    {
        for (int SY = -1; SY <= 1; SY += 2)
        {
            const double CX = double(SX) * CXSpan;
            const double CY = double(SY) * (HalfW - 0.04);
            const PierFootingResult Foot = AddConcretePierFooting(
                Rec, IndexedTag("BridgePier", (SX + 1) + (SY + 1) / 2), { CX, CY, 0.0 }, 0.28, 0.28, 0.12, 0.020);
            AddBoxMember(Rec, "Factory.BridgeColumn", IndexedTag("BridgeSHS140", (SX + 1) + (SY + 1) / 2),
                         { CX, CY, Foot.SteelTopZ - WeldOverlap }, { CX, CY, DeckZ - 0.08 },
                         0.14, 0.14, { 0.0, 1.0, 0.0 }, "StructureGrey");
            // Cap plate under C200 channel
            AddBoxAt(Rec, "Factory.ColumnCap", IndexedTag("ColumnCapPlate", (SX + 1) + (SY + 1) / 2),
                     { CX, CY, DeckZ - 0.195 }, { 0.22, 0.12, 0.012 }, "Hardware");
        }
    }
    if (Bracing && CXSpan > 0.35 && ClearH > 0.9)
    {
        // Transverse X-braced bents at X = ±CXSpan (between front & rear columns of each support frame) leave the
        // under-bridge process tunnel completely clear for conveyors/vehicles; top portal knee braces along X give
        // longitudinal sway stiffness without dropping members into the clearance envelope.
        const double YIn = HalfW - 0.11;
        const double Z0  = 0.32, Z1 = ClearH - 0.12;
        for (int SX = -1; SX <= 1; SX += 2)
        {
            const double BX = double(SX) * CXSpan;
            AddBoxMember(Rec, "Factory.BridgeXBrace", IndexedTag("BentTieStrut", SX),
                         { BX, -YIn, Z0 }, { BX, YIn, Z0 }, 0.06, 0.06, { 1.0, 0.0, 0.0 }, "StructureGrey");
            AddBoxMember(Rec, "Factory.BridgeXBrace", IndexedTag("BentXBraceA", SX),
                         { BX, -YIn, Z0 + 0.03 }, { BX, YIn, Z1 }, 0.06, 0.05, { 1.0, 0.0, 0.0 }, "StructureGrey");
            AddBoxMember(Rec, "Factory.BridgeXBrace", IndexedTag("BentXBraceB", SX),
                         { BX + 0.008, YIn, Z0 + 0.03 }, { BX + 0.008, -YIn, Z1 }, 0.06, 0.05, { 1.0, 0.0, 0.0 }, "StructureGrey");
            AddBoxAt(Rec, "Factory.BraceGusset", IndexedTag("BentCentreGusset", SX),
                     { BX, 0.0, 0.5 * (Z0 + Z1) }, { 0.080, 0.20, 0.20 }, "Hardware", 0.02, SketchCornerShape::Chamfer);

            const double KneeX = std::min(0.50, 0.35 * CXSpan);
            for (int SY = -1; SY <= 1; SY += 2)
            {
                const double CY = double(SY) * (HalfW - 0.04);
                AddBoxMember(Rec, "Factory.PortalKneeBrace", IndexedTag("PortalKnee", (SX + 1) + (SY + 1) / 2),
                             { BX, CY, ClearH - 0.48 }, { BX - double(SX) * KneeX, CY, DeckZ - 0.20 },
                             0.08, 0.06, { 0.0, 1.0, 0.0 }, "StructureGrey");
            }
        }
    }

    // Integrated reference belt conveyor passing beneath the bridge along Y so the clearance height is a real load/space envelope.
    if (Obstacle)
    {
        const double BeltW   = std::min(0.90, BridgeL - 0.50);
        const double TopY    = std::max(0.80, 0.85 * Run + 0.5 * Width);
        const double ConvTop = std::min(ClearH - 0.45, 1.35);
        if (BeltW >= 0.45 && ConvTop > 0.70)
        {
            // Skirted transfer bed + tail/head drums + carrying belt along Y, supported on floor legs outside stair footprint
            for (int SX = -1; SX <= 1; SX += 2)
            {
                const double X = double(SX) * (0.5 * BeltW + 0.08);
                AddChannel(Rec, "Factory.UnderpassStringer", IndexedTag("UnderpassFrameC150", SX),
                           { X, -TopY, ConvTop - 0.16 }, { X, TopY, ConvTop - 0.16 },
                           0.15, 0.06, 0.006, 0.009, { 0.0, 0.0, 1.0 }, "StructureBlue");
            }
            for (int SY = -1; SY <= 1; SY += 2)
            {
                const double DY = double(SY) * (TopY - 0.12);
                AddRoundMember(Rec, "Factory.UnderpassDrum", IndexedTag("UnderpassDrum300", SY),
                               { -0.5 * BeltW - 0.03, DY, ConvTop - 0.162 }, { 0.5 * BeltW + 0.03, DY, ConvTop - 0.162 },
                               0.15, "MachinedSteel");
            }
            AddBoxMember(Rec, "Factory.UnderpassBelt", "UnderpassCarryingBelt",
                         { 0.0, -TopY + 0.12, ConvTop - 0.006 }, { 0.0, TopY - 0.12, ConvTop - 0.006 },
                         BeltW, 0.012, { 0.0, 0.0, 1.0 }, "DarkRubber");
            // Troughed belt surface hint: angled wing strips
            for (int SX = -1; SX <= 1; SX += 2)
            {
                AddBoxMember(Rec, "Factory.UnderpassBeltWing", IndexedTag("UnderpassBeltWing35", SX),
                             { double(SX) * 0.32 * BeltW, -TopY + 0.15, ConvTop + 0.035 },
                             { double(SX) * 0.32 * BeltW,  TopY - 0.15, ConvTop + 0.035 },
                             0.30 * BeltW, 0.010, { double(SX) * 0.57, 0.0, 0.82 }, "DarkRubber");
            }
            for (int SY = -1; SY <= 1; SY += 2)
            {
                const double LY = double(SY) * (TopY - 0.45);
                for (int SX = -1; SX <= 1; SX += 2)
                {
                    const double LX = double(SX) * (0.5 * BeltW + 0.08);
                    AddDrilledBasePlate(Rec, IndexedTag("UnderpassFoot", (SX + 1) + (SY + 1) / 2), { LX, LY, 0.0 },
                                        0.0, 0.18, 0.18, 0.012, 0.02, {}, 0.0);
                    AddBoxMember(Rec, "Factory.UnderpassLeg", IndexedTag("UnderpassLeg", (SX + 1) + (SY + 1) / 2),
                                 { LX, LY, 0.010 }, { LX, LY, ConvTop - 0.20 }, 0.08, 0.08, { 0.0, 1.0, 0.0 }, "StructureBlue");
                }
            }
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                      6. CAGED FIXED LADDER WITH HOST MAST & LANDINGS (EN ISO 14122-4)
//------------------------------------------------------------------------------------------------------------------------

void BuildFactoryCagedLadder(SolidArcCadAccumulator& Rec)
{
    const double ClimbH  = std::clamp(Rec.ReadScalar("ClimbHeight", 6.00), 2.50, 12.00);
    const double Pitch   = std::clamp(Rec.ReadScalar("RungPitch", 0.28), 0.225, 0.30);
    const double Width   = std::clamp(Rec.ReadScalar("ClearWidth", 0.50), 0.40, 0.60);
    const bool   Cage    = Rec.ReadToggle("CageEnabled", true);
    const double CageD   = std::clamp(Rec.ReadScalar("CageDiameter", 0.75), 0.65, 0.85);
    const double HoopGap = std::clamp(Rec.ReadScalar("HoopSpacing", 1.00), 0.60, 1.50);
    const bool   Rest    = Rec.ReadToggle("RestPlatformEnabled", false);
    const double RestZ   = std::clamp(Rec.ReadScalar("RestPlatformHeight", 3.60), 2.0, 10.0);
    const bool   Gate    = Rec.ReadToggle("SelfClosingGateEnabled", true);
    const bool   Host    = Rec.ReadToggle("HostSupportFrameEnabled", true);

    const double LandW = std::max(1.20, Width + 0.60);
    const double LandD = 1.00;
    const double HostY = Host ? 0.26 : 0.22;
    const LadderGeometry LadGeo = AddCagedLadderAssembly(Rec, "FixedLadder", { 0.0, 0.0, 0.0 }, ClimbH, Width, Pitch,
                                                         Cage, CageD, HoopGap, HostY, Host, "StructureGrey", "CraneYellow");

    // Real host structure behind the ladder (+Y): two anchored HSS 160 columns + horizontal ties at 2.2 m centres
    // carrying both ladder standoffs AND the top arrival platform (no brackets ending in air!).
    if (Host)
    {
        for (int SX = -1; SX <= 1; SX += 2)
        {
            const double HX = double(SX) * (0.5 * LandW - 0.10);
            const double HY = HostY + 0.08;
            const PierFootingResult Foot = AddConcretePierFooting(
                Rec, IndexedTag("HostMastPier", SX), { HX, HY, 0.0 }, 0.30, 0.30, 0.12, 0.020);
            AddBoxMember(Rec, "Factory.HostMast", IndexedTag("HostMastSHS160", SX),
                         { HX, HY, Foot.SteelTopZ - WeldOverlap }, { HX, HY, ClimbH - 0.05 },
                         0.16, 0.16, { 0.0, 1.0, 0.0 }, "StructureGrey");
        }
        const int Ties = std::max(2, int(std::ceil(ClimbH / 2.20)));
        for (int T = 1; T <= Ties; ++T)
        {
            const double Z = std::min(ClimbH - 0.10, ClimbH * double(T) / double(Ties));
            AddBoxMember(Rec, "Factory.HostCrossTie", IndexedTag("HostFrameCrossTie", T),
                         { -0.5 * LandW + 0.10, HostY + 0.08, Z }, { 0.5 * LandW - 0.10, HostY + 0.08, Z },
                         0.10, 0.10, { 0.0, 0.0, 1.0 }, "StructureGrey");
            // Standoff face plate on front of host cross-tie receiving ladder brackets
            AddBoxAt(Rec, "Factory.HostFaceRail", IndexedTag("HostBracketRail", T),
                     { 0.0, HostY + 0.005, Z }, { LandW - 0.20, 0.014, 0.10 }, "Hardware");
        }
    }

    // Top arrival platform behind ladder: framed C200 perimeter + open grating + walk-through gap + side/back guardrails.
    const double Y0 = 0.18, Y1 = Y0 + LandD;
    AddLandingFrame(Rec, "ArrivalLanding", { 0.0, 0.5 * (Y0 + Y1), ClimbH }, LandW, LandD, ClimbH);
    AddGratingArea(Rec, "ArrivalLanding", { 0.0, 0.5 * (Y0 + Y1), ClimbH }, ClimbH, LandW - 0.01, LandD - 0.01, false);
    AddBoxAt(Rec, "Factory.ArrivalNosing", "ArrivalThresholdNosing",
             { 0.0, Y0 + 0.02, ClimbH + 0.002 }, { LandW - 0.04, 0.040, 0.005 }, "SafetyNosing");
    for (int SX = -1; SX <= 1; SX += 2)
    {
        const double X = double(SX) * (0.5 * LandW - 0.02);
        AddGuardrailRun(Rec, IndexedTag("ArrivalSideRail", SX),
                        { X, Y0 + 0.02, ClimbH }, { X, Y1 - 0.02, ClimbH }, 1.10,
                        { double(SX), 0.0, 0.0 }, true, false, "CraneYellow", "StructureGrey", 1.20);
    }
    AddGuardrailRun(Rec, "ArrivalBackRail",
                    { -0.5 * LandW + 0.02, Y1 - 0.02, ClimbH }, { 0.5 * LandW - 0.02, Y1 - 0.02, ClimbH }, 1.10,
                    { 0.0, 1.0, 0.0 }, true, true, "CraneYellow", "StructureGrey", 1.40);

    if (Rest && RestZ < ClimbH - 1.0)
    {
        const double RW = 1.30, RD = 1.00;
        const double RY0 = -0.55, RY1 = RY0 - RD; // on climber side with cage landing offset
        for (int SX = -1; SX <= 1; SX += 2)
        {
            const double X = double(SX) * (0.5 * RW - 0.04);
            AddChannel(Rec, "Factory.RestEdgeChannel", IndexedTag("RestEdgeC160", SX),
                       { X, RY1, RestZ - 0.08 }, { X, RY0, RestZ - 0.08 },
                       0.16, 0.065, 0.007, 0.010, { 0.0, 0.0, 1.0 }, "StructureGrey");
            // Cantilever knee bracket back to ladder stile / host tie so rest platform is structurally supported.
            // Knee + tie arm are ONE shop-welded support arm (StructureGrey); the stile connection is a real
            // bolted joint (hex head on the climber face), not a coplanar kiss into the ladder weldment.
            const Vector3 KneeP0 { X * 0.5, -0.02, RestZ - 0.75 }, KneeP1 { X, RY1 + 0.08, RestZ - 0.14 };
            const Vector3 TieP0  { X * 0.45, 0.0, RestZ - 0.10 }, TieP1  { X, RY1 + 0.04, RestZ - 0.10 };
            const Vector3 KneeExt = Normalize(KneeP1 - KneeP0) * 0.055;
            const Vector3 TieExt  = Normalize(TieP1 - TieP0) * 0.055;
            JointDetail::WeldmentBuilder RestArm(Rec, IndexedTag("RestSideWeldment", SX), SketcherStudioMatcap, "StructureGrey");
            RestArm.Member(IndexedTag("RestKneeBracket", SX).c_str(), KneeP0 - KneeExt, KneeP1,
                           0.07, 0.07, { 0.0, 1.0, 0.0 }, 0.0);
            RestArm.Member(IndexedTag("RestTieArm", SX).c_str(), TieP0 - TieExt, TieP1,
                           0.06, 0.12, { 0.0, 0.0, 1.0 }, 0.0);
            (void)RestArm.Finish(BlendProfile::Chamfer, 0.0012, 0.004);
            (void)LadGeo; // ladder solid intentionally finished before the rest-platform package is fitted
            const double BoltZ = std::min(KneeP0.Z, TieP0.Z) + 0.02;
            JointDetail::AddHexBoltAssembly(Rec, IndexedTag("RestArmWebBolt", SX * 2 + 0),
                                            { X - 0.045, -0.0065, BoltZ }, { 0.0, 1.0, 0.0 },
                                            0.018, 0.011, "Hardware", "CncAluminium", false);
            JointDetail::AddHexBoltAssembly(Rec, IndexedTag("RestArmWebBolt", SX * 2 + 1),
                                            { X + 0.045, -0.0065, BoltZ }, { 0.0, 1.0, 0.0 },
                                            0.018, 0.011, "Hardware", "CncAluminium", false);
        }
        AddGratingArea(Rec, "RestPlatform", { 0.0, 0.5 * (RY0 + RY1), RestZ }, RestZ, RW, RD, true);
        AddGuardrailRun(Rec, "RestFrontRail",
                        { -0.5 * RW + 0.02, RY1 + 0.02, RestZ }, { 0.5 * RW - 0.02, RY1 + 0.02, RestZ }, 1.10,
                        { 0.0, -1.0, 0.0 }, true, true, "CraneYellow", "StructureGrey", 1.30);
        AddGuardrailRun(Rec, "RestLeftRail",
                        { -0.5 * RW + 0.02, RY1 + 0.02, RestZ }, { -0.5 * RW + 0.02, RY0, RestZ }, 1.10,
                        { -1.0, 0.0, 0.0 }, true, false, "CraneYellow", "StructureGrey", 1.20);
        if (Gate)
        {
            // Self-closing 2-bar spring gate across right entry with hinge post
            AddRoundMember(Rec, "Factory.GateHingePost", "GateHingePost",
                           { 0.5 * RW - 0.02, RY0 - 0.04, RestZ }, { 0.5 * RW - 0.02, RY0 - 0.04, RestZ + 1.12 }, 0.0212, "CraneYellow");
            for (double GZ : { RestZ + 0.55, RestZ + 1.04 })
            {
                AddRoundMember(Rec, "Factory.SafetyGateBar", "SelfClosingGateBar",
                               { 0.5 * RW - 0.04, RY0 - 0.04, GZ }, { 0.5 * RW - 0.04, RY1 + 0.06, GZ }, 0.018, "SignalRed");
            }
        }
    }
}

} // namespace Frontier::Workspaces::Sketcher::FactoryDetail
