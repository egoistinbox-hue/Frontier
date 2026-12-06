/*============================================================================================================================================
                                                     SOLIDARCSTUDIOLIGHTING.CPP
============================================================================================================================================*/
// 💡 Phase F1b ground-up Studio luminaire & roller-stand suite:
//    - Kinematic 3-leg folding roller stand: pinned clevis legs + fixed-length spreader struts solved by cosine law,
//      braked trailing-axle swivel casters (treads exactly on Z=0), gland-bushed chrome risers in split pinch clamps,
//      blind junior receiver at MountHeight, bolted DMX ballast pack & clamped 10 kg counterweight.
//    - HMI Fresnel: single-wall finned die-cast barrel + rear igniter + strap-hinged lens door, concentric stepped
//      Fresnel optic on a spot/flood carriage, rotating accessory collar & 4 planar hinged trapezoid barn-door leaves.
//    - RGBWW LED rim panel: CNC chassis with unioned rear heatsink fins, phosphor->opal stackup, snap-on eggcrate
//      louver, forward-offset trunnions in a welded stirrup yoke & yoke-mounted DMX controller.
//    Stationary captions (Yoke / TiltMount / SwivelBracket / DmxController / RatchetLock) satisfy AutoSpace's pitch contract.

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcStudioLighting.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcJointDetail.h"

#include <algorithm>
#include <cmath>
#include <string>

namespace Frontier::Workspaces::Sketcher::StudioLighting
{

using namespace GeometrySpace::Parametric;
using namespace JointDetail;
using namespace ModularSchema;

namespace
{

constexpr double JuniorPinRadius  = 0.0142;   // 28.4 mm turned pin in 28.875 mm (1-1/8" + 0.3 mm) receiver bore
constexpr double JuniorBoreRadius = 0.0144375;

} // namespace

[[nodiscard]] Vector3 RotateAroundX(Vector3 P, Vector3 Pivot, double AngleRad) noexcept
{
    const double C = std::cos(AngleRad), S = std::sin(AngleRad);
    const Vector3 D = P - Pivot;
    return Pivot + Vector3{ D.X, C * D.Y - S * D.Z, S * D.Y + C * D.Z };
}

// Shouldered clevis / hinge pin along arbitrary axis with domed head & retaining clip (R shaft, bore = R + 0.2 mm).
void AddShoulderedPin(
    SolidArcCadAccumulator& Acc, const std::string& Tag, Vector3 Center, Vector3 AxisIn,
    double HalfSpan, double Radius, const char* Channel)
{
    const Vector3 Axis = Normalize(AxisIn);
    WeldmentBuilder Pin(Acc, Tag, "CncAluminium", Channel);
    Pin.RoundBar((Tag + "Shaft").c_str(), Center - Axis * (HalfSpan + 0.0025), Center + Axis * (HalfSpan + 0.0035), Radius);
    Pin.Revolve((Tag + "Head").c_str(), Center - Axis * (HalfSpan + 0.0025), -Axis,
                { { 0.0, -0.0018 }, { Radius * 1.60, -0.0018 }, { Radius * 1.60, 0.0022 }, { Radius * 1.15, 0.0038 }, { 0.0, 0.0038 } });
    Pin.Ring((Tag + "Clip").c_str(), Center + Axis * (HalfSpan + 0.0006), Axis, Radius * 0.62, Radius * 1.32, 0.0, 0.0016);
    Pin.Finish(BlendProfile::Chamfer, 0.0003, 0.002);
}

// Turned 28.4 mm junior spigot descending from MountZ (= stand receiver top face) into the stand bore,
// with safety groove aligned to the stand's radial lock screw and an M12 stud threading up into the yoke socket block.
void AddJuniorSpigotPin(SolidArcCadAccumulator& Acc, const std::string& Tag, Vector3 MountFace)
{
    WeldmentBuilder Pin(Acc, Tag + "TiltMountJuniorSpigotPin", "ClassAChrome", "Hardware");
    Pin.Revolve((Tag + "JuniorStudProfile").c_str(), MountFace + Vector3{ 0.0, 0.0, -0.050 }, { 0.0, 0.0, 1.0 },
                { { 0.0, 0.0 }, { 0.0105, 0.0 }, { JuniorPinRadius, 0.004 },
                  { JuniorPinRadius, 0.024 }, { 0.0121, 0.026 }, { 0.0121, 0.029 }, { JuniorPinRadius, 0.031 },
                  { JuniorPinRadius, 0.050 }, { 0.023, 0.050 }, { 0.023, 0.060 },
                  { 0.010, 0.060 }, { 0.010, 0.078 }, { 0.0, 0.078 } });
    Pin.Finish(BlendProfile::Chamfer, 0.0003, 0.002);
}

// Planar XZ stirrup yoke weldment at Y = YokeY: two vertical arms + bottom crossbar + gusseted junior socket block,
// bored trunnion bearing bosses at (±ArmX, YokeY, PivotZ). Single manifold union + chamfered machined edges.
std::string AddStirrupYoke(
    SolidArcCadAccumulator& Acc, const std::string& Tag, Vector3 MountFace,
    double ArmX, double ArmWidth, double YokeDepth, double PivotZ,
    double CrossbarZ, double CrossbarH, double BossRadius, double TrunnionBoreR)
{
    WeldmentBuilder Yoke(Acc, Tag + "StirrupYokeWeldment", "GunmetalAnodized", "BodyAnodized");
    const double Cx = MountFace.X, Cy = MountFace.Y, Z0 = MountFace.Z;
    const double BarTop = Z0 + CrossbarZ + 0.5 * CrossbarH;
    const double BarBot = Z0 + CrossbarZ - 0.5 * CrossbarH;

    // Junior socket block sits on Z0 (face-to-face on stand receiver); spigot shoulder flange seats at Z0..Z0+0.010
    // inside a counterbored seat so the yoke base rests directly on the stand receiver top face around the flange.
    Yoke.BoxOn("YokeJuniorSocketBlock",
               ConstructBasisXY({ Cx, Cy, Z0 + 0.010 }),
               0.0, 0.0, 0.084, YokeDepth + 0.012, (BarBot - Z0) - 0.010 + 0.0015, 0.006);
    // Crossbar between arms (embeds 1.2 mm into each arm root).
    Yoke.BoxOn("YokeCrossbar",
               ConstructBasisXY({ Cx, Cy, BarBot }),
               0.0, 0.0, 2.0 * ArmX + ArmWidth - 0.0024, YokeDepth, CrossbarH, 0.004);
    for (int S = -1; S <= 1; S += 2)
    {
        const double Ax = Cx + double(S) * ArmX;
        Yoke.BoxOn(S > 0 ? "YokeArmRight" : "YokeArmLeft",
                   ConstructBasisXY({ Ax, Cy, BarTop - 0.0012 }),
                   0.0, 0.0, ArmWidth, YokeDepth - 0.0024, (Z0 + PivotZ) - (BarTop - 0.0012), 0.003);
        // Rounded cast trunnion bearing boss (cylinder along X) — overlaps arm across its full thickness.
        Yoke.RoundBar(S > 0 ? "YokeTrunnionBossR" : "YokeTrunnionBossL",
                      { Ax - 0.5 * ArmWidth - 0.003, Cy, Z0 + PivotZ },
                      { Ax + 0.5 * ArmWidth + 0.003, Cy, Z0 + PivotZ }, BossRadius);
        // Triangular corner gussets inside the stirrup (in XZ plane, extruded across 60% of YokeDepth).
        const OrthonormalBasis Gb = ConstructCustomBasis(
            { Cx, Cy + 0.30 * YokeDepth, 0.0 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 }); // Normal = -Y
        Yoke.Contour(S > 0 ? "YokeCornerGussetR" : "YokeCornerGussetL", Gb,
                     { { double(S) * (ArmX - 0.5 * ArmWidth + 0.0015), BarTop - 0.001 },
                       { double(S) * (ArmX - 0.5 * ArmWidth - 0.052), BarTop - 0.001 },
                       { double(S) * (ArmX - 0.5 * ArmWidth + 0.0015), BarTop + 0.052 } },
                     0.60 * YokeDepth, 0.0);
    }
    // Bores: M12 spigot stud socket + junior flange counterbore underneath + through trunnion bores.
    Yoke.CutBore("YokeSpigotStudSocket", { Cx, Cy, Z0 + 0.009 }, { Cx, Cy, BarBot + 0.012 }, 0.0102);
    Yoke.CutBore("YokeSpigotFlangeSeat", { Cx, Cy, Z0 - CutOverrun }, { Cx, Cy, Z0 + 0.0102 }, 0.0234);
    Yoke.CutBore("YokeTrunnionLineBore", { Cx - ArmX - ArmWidth, Cy, Z0 + PivotZ },
                 { Cx + ArmX + ArmWidth, Cy, Z0 + PivotZ }, TrunnionBoreR);
    Yoke.Blend({ { Cx - ArmX - 0.06, Cy - 0.05, Z0 + 0.005 },
                 { Cx + ArmX + 0.06, Cy + 0.05, Z0 + PivotZ + 0.06 },
                 BlendProfile::Chamfer, 0.0007, 0.012 }, 6u);
    return Yoke.Finish();
}

// Rosette friction disc + scalloped lock knob + through stud on each stirrup trunnion (all stationary in AutoSpace).
void AddYokeTiltLock(
    SolidArcCadAccumulator& Acc, const std::string& Tag, Vector3 Pivot, int Side,
    double YokeOuterFaceX, double YokeInnerFaceX, double HeadOuterFaceX, double DiscR, double KnobR)
{
    const double S = double(Side);
    const Vector3 Out { S, 0.0, 0.0 };
    WeldmentBuilder Disc(Acc, Tag + (Side > 0 ? "YokeFrictionDiscRight" : "YokeFrictionDiscLeft"), "CncAluminium", "BracketSteel");
    Disc.Ring("RosetteDisc", Pivot + Out * HeadOuterFaceX, Out, 0.0122, DiscR, 0.0, std::max(0.0015, YokeInnerFaceX - HeadOuterFaceX));
    Disc.Finish(BlendProfile::Chamfer, 0.0003, 0.0015);

    // Stationary trunnion shaft & lock stud are axisymmetric about X (invariant under head pitch).
    WeldmentBuilder Stud(Acc, Tag + (Side > 0 ? "TiltMountTrunnionStudRight" : "TiltMountTrunnionStudLeft"), "CncAluminium", "Hardware");
    Stud.RoundBar("TrunnionShoulderShaft", Pivot + Out * (HeadOuterFaceX - 0.012), Pivot + Out * (YokeOuterFaceX + 0.026), 0.012);
    Stud.RoundBar("LockThreadedStud", Pivot + Out * (YokeOuterFaceX - 0.002), Pivot + Out * (YokeOuterFaceX + 0.034), 0.006);
    Stud.Finish(BlendProfile::Chamfer, 0.0004, 0.002);

    AddScallopedKnob(Acc, Tag + (Side > 0 ? "RatchetLockTiltKnobRight" : "RatchetLockTiltKnobLeft"),
                     Pivot + Out * (YokeOuterFaceX + 0.002), Out, KnobR, 0.024, "ControlAccent", "GlossBlackPlastic");
}

//------------------------------------------------------------------------------------------------------------------------
//                                      1. WHEELED 3-RISER JUNIOR ROLLER LIGHT STAND
//------------------------------------------------------------------------------------------------------------------------

void PopulateLightStand(SolidArcCadAccumulator& Acc, Vector3 BaseOffset, const LightStandOptions& Opt)
{
    const double TopZ     = BaseOffset.Z + std::clamp(Opt.MountHeight, 1.40, 2.60);
    const double SpreadR  = std::clamp(Opt.LegSpreadRadius, 0.40, 0.54);
    const double Bx = BaseOffset.X, By = BaseOffset.Y;
    const double ZFloor   = BaseOffset.Z;

    // ── A. Riser stack: outer Ø52 base column -> Ø43.6 riser 1 -> Ø35.6 riser 2 -> blind junior receiver ──
    const double OuterBot = ZFloor + 0.160, OuterTop = ZFloor + 0.880;
    const double Riser1Top = OuterTop + 0.50 * (TopZ - OuterTop);

    WeldmentBuilder OuterCol(Acc, "StandOuterBaseColumn", "GunmetalAnodized", "BracketSteel");
    OuterCol.Revolve("OuterColumnTube", { Bx, By, OuterBot }, { 0.0, 0.0, 1.0 },
                     { { 0.0220, 0.0 }, { 0.026, 0.0 }, { 0.026, OuterTop - OuterBot }, { 0.0220, OuterTop - OuterBot } });
    // Bottom cap plug closes outer column below sliding spreader collar travel.
    OuterCol.Revolve("OuterColumnBottomPlug", { Bx, By, OuterBot }, { 0.0, 0.0, 1.0 },
                     { { 0.0, 0.0 }, { 0.0262, 0.0 }, { 0.0262, 0.014 }, { 0.0, 0.014 } });
    OuterCol.Finish(BlendProfile::Chamfer, 0.0006, 0.004);

    WeldmentBuilder Riser1(Acc, "StandMiddleChromeRiserTube", "ClassAChrome", "Hardware");
    Riser1.Revolve("MiddleRiserTube", { Bx, By, OuterTop - 0.110 }, { 0.0, 0.0, 1.0 },
                   { { 0.0180, 0.0 }, { 0.0218, 0.0 }, { 0.0218, Riser1Top - (OuterTop - 0.110) }, { 0.0180, Riser1Top - (OuterTop - 0.110) } });
    Riser1.Finish(BlendProfile::Chamfer, 0.0004, 0.003);

    WeldmentBuilder Riser2(Acc, "StandTopChromeRiserTube", "ClassAChrome", "Hardware");
    Riser2.RoundBar("TopRiserTube", { Bx, By, Riser1Top - 0.100 }, { Bx, By, TopZ - 0.074 }, 0.0178);
    Riser2.Finish(BlendProfile::Chamfer, 0.0004, 0.003);

    AddTubePinchClamp(Acc, "StandRiser1", { Bx, By, OuterTop - 0.012 }, { 0.0, 0.0, 1.0 }, { 1.0, 0.0, 0.0 },
                      0.0218, 0.034, "BodyAnodized", "GunmetalAnodized", "ControlAccent");
    AddTubePinchClamp(Acc, "StandRiser2", { Bx, By, Riser1Top - 0.012 }, { 0.0, 0.0, 1.0 }, { 1.0, 0.0, 0.0 },
                      0.0178, 0.032, "BodyAnodized", "GunmetalAnodized", "ControlAccent");

    // Top junior receiver: lower spigot plugs into Riser 2 (ID 0.0178 -> 0.0175 spigot), blind bore open at TopZ.
    {
        WeldmentBuilder Rec(Acc, "StandJuniorSwivelBracketTiltMountReceiver", "GunmetalAnodized", "BodyAnodized");
        Rec.Revolve("JuniorReceiverHousing", { Bx, By, TopZ - 0.110 }, { 0.0, 0.0, 1.0 },
                    { { 0.0, 0.0 }, { 0.0175, 0.0 }, { 0.0175, 0.036 },
                      { 0.026, 0.038 }, { 0.026, 0.110 }, { JuniorBoreRadius, 0.110 }, { JuniorBoreRadius, 0.054 }, { 0.0, 0.054 } });
        const Vector3 BossBase { Bx, By, TopZ - 0.026 };
        Rec.RoundBar("JuniorLockBoss", BossBase + Vector3{ 0.022, 0.0, 0.0 }, BossBase + Vector3{ 0.037, 0.0, 0.0 }, 0.0085);
        Rec.CutBore("JuniorLockScrewBore", BossBase + Vector3{ 0.011, 0.0, 0.0 }, BossBase + Vector3{ 0.039, 0.0, 0.0 }, 0.0032);
        Rec.Finish(BlendProfile::Chamfer, 0.0007, 0.003);

        WeldmentBuilder LockKnob(Acc, "StandRatchetLockJuniorKnob", "GlossBlackPlastic", "ControlAccent");
        const Vector3 Seat = BossBase + Vector3{ 0.037, 0.0, 0.0 };
        // Tip stops at X = +0.0148 (just outside the Ø28.875 junior bore wall): clears an inserted Ø28.4 junior
        // spigot & its safety groove by ≥0.6 mm instead of penetrating 1.2 mm into the mated pin.
        LockKnob.RoundBar("JuniorLockScrew", Seat - Vector3{ 0.0222, 0.0, 0.0 }, Seat + Vector3{ 0.004, 0.0, 0.0 }, 0.003);
        LockKnob.Member("JuniorLockTBar", Seat + Vector3{ 0.005, -0.018, 0.0 }, Seat + Vector3{ 0.005, +0.018, 0.0 },
                        0.011, 0.012, { 1.0, 0.0, 0.0 }, 0.002);
        LockKnob.RoundBar("JuniorLockTipA", Seat + Vector3{ 0.0015, -0.017, 0.0 }, Seat + Vector3{ 0.0085, -0.017, 0.0 }, 0.0048);
        LockKnob.RoundBar("JuniorLockTipB", Seat + Vector3{ 0.0015, +0.017, 0.0 }, Seat + Vector3{ 0.0085, +0.017, 0.0 }, 0.0048);
        LockKnob.Finish(BlendProfile::Fillet, 0.0008, 0.0025);
    }

    // ── B. Fixed upper spider hub + kinematically solved sliding spreader collar ──
    const double HubZ      = ZFloor + 0.360;
    const double KingpinZ  = ZFloor + 0.142;
    const double PivotR    = 0.050;
    const double StrutFrac = 0.32;
    const double StrutLen  = 0.175;
    const double CollarPinR = 0.043;

    // Mid-leg spreader attachment point (radial R, height Z) from leg geometry:
    const double MidR = PivotR + StrutFrac * (SpreadR - PivotR);
    const double MidZ = HubZ + StrutFrac * (KingpinZ - HubZ);
    const double dR   = std::max(0.0, MidR - CollarPinR);
    const double CollarZ = MidZ - std::sqrt(std::max(0.0004, StrutLen * StrutLen - dR * dR));

    WeldmentBuilder Hub(Acc, "StandUpperSpiderHubCrown", "GunmetalAnodized", "BracketSteel");
    Hub.Revolve("SpiderHubSleeve", { Bx, By, HubZ - 0.026 }, { 0.0, 0.0, 1.0 },
                { { 0.0262, 0.0 }, { 0.038, 0.0 }, { 0.038, 0.052 }, { 0.0262, 0.052 } });
    for (int Leg = 0; Leg < 3; ++Leg)
    {
        const double Az = HalfPiConstant + double(Leg) * (TwoPiConstant / 3.0);
        const Vector3 Rad { std::cos(Az), std::sin(Az), 0.0 };
        const Vector3 Tan { -std::sin(Az), std::cos(Az), 0.0 };
        const Vector3 Pivot { Bx + Rad.X * PivotR, By + Rad.Y * PivotR, HubZ };
        // Clevis ears straddle the 9.6 mm leg tang: gap |Tan| < 5.4 mm, ears 5.4..11.4 mm (well inside sleeve R=0.038).
        for (int S = -1; S <= 1; S += 2)
        {
            const OrthonormalBasis Eb = ConstructCustomBasis(
                Vector3{ Bx, By, HubZ } + Rad * 0.028 + Tan * (S > 0 ? 0.0114 : -0.0054) - Vector3{ 0.0, 0.0, 0.015 },
                Rad, { 0.0, 0.0, 1.0 }); // Normal = Rad x Z = -Tan
            Hub.BoxOn(IndexedTag("HubClevisEar", Leg * 2 + (S > 0 ? 1 : 0)).c_str(), Eb,
                      0.0160, 0.001, 0.032, 0.030, 0.006, 0.0);
        }
        // Milled 10.4 mm radial clevis slot through sleeve between ears so the 9.6 mm leg tang swings freely.
        const OrthonormalBasis Sb = ConstructCustomBasis(
            Vector3{ Bx, By, HubZ - 0.020 } + Rad * 0.030 + Tan * 0.0052, Rad, { 0.0, 0.0, 1.0 }); // Normal = -Tan
        Hub.CutBox(IndexedTag("HubClevisSlot", Leg).c_str(), Sb, 0.016, 0.020, 0.032, 0.040, 0.0104, 0.0);
        Hub.CutBore(IndexedTag("HubClevisPinBore", Leg).c_str(), Pivot - Tan * 0.016, Pivot + Tan * 0.016, 0.0042);
        AddShoulderedPin(Acc, IndexedTag("StandHubClevisPin", Leg + 1), Pivot, Tan, 0.0114, 0.004);
    }
    Hub.CutBore("HubThroughBore", { Bx, By, HubZ - 0.030 }, { Bx, By, HubZ + 0.030 }, 0.0262);
    Hub.Finish(BlendProfile::Chamfer, 0.0006, 0.003);

    WeldmentBuilder Collar(Acc, "StandSlidingSpreaderCollar", "GunmetalAnodized", "BracketSteel");
    Collar.Revolve("SpreaderCollarSleeve", { Bx, By, CollarZ - 0.016 }, { 0.0, 0.0, 1.0 },
                   { { 0.0263, 0.0 }, { 0.032, 0.0 }, { 0.032, 0.032 }, { 0.0263, 0.032 } });
    for (int Leg = 0; Leg < 3; ++Leg)
    {
        const double Az = HalfPiConstant + double(Leg) * (TwoPiConstant / 3.0);
        const Vector3 Rad { std::cos(Az), std::sin(Az), 0.0 };
        const Vector3 Tan { -std::sin(Az), std::cos(Az), 0.0 };
        const Vector3 CPin { Bx + Rad.X * CollarPinR, By + Rad.Y * CollarPinR, CollarZ };
        for (int S = -1; S <= 1; S += 2)
        {
            const OrthonormalBasis Eb = ConstructCustomBasis(
                Vector3{ Bx, By, CollarZ } + Rad * 0.028 + Tan * (S > 0 ? 0.0092 : -0.0042) - Vector3{ 0.0, 0.0, 0.011 },
                Rad, { 0.0, 0.0, 1.0 });
            Collar.BoxOn(IndexedTag("CollarClevisEar", Leg * 2 + (S > 0 ? 1 : 0)).c_str(), Eb,
                         0.0110, 0.0005, 0.022, 0.022, 0.005, 0.0);
        }
        Collar.CutBore(IndexedTag("CollarClevisPinBore", Leg).c_str(), CPin - Tan * 0.014, CPin + Tan * 0.014, 0.0032);
        AddShoulderedPin(Acc, IndexedTag("StandCollarClevisPin", Leg + 1), CPin, Tan, 0.0092, 0.003);
    }
    Collar.CutBore("CollarThroughBore", { Bx, By, CollarZ - 0.020 }, { Bx, By, CollarZ + 0.020 }, 0.0263);
    Collar.Finish(BlendProfile::Chamfer, 0.0005, 0.003);

    // ── C. Three folding square legs, spreader struts & braked swivel casters ──
    for (int Leg = 0; Leg < 3; ++Leg)
    {
        const double Az = HalfPiConstant + double(Leg) * (TwoPiConstant / 3.0);
        const Vector3 Rad { std::cos(Az), std::sin(Az), 0.0 };
        const Vector3 Tan { -std::sin(Az), std::cos(Az), 0.0 };
        const Vector3 Pivot { Bx + Rad.X * PivotR, By + Rad.Y * PivotR, HubZ };
        const Vector3 Foot  { Bx + Rad.X * SpreadR, By + Rad.Y * SpreadR, KingpinZ };
        const Vector3 LegDir = Normalize(Foot - Pivot);
        const Vector3 LegUp  = Normalize(Cross(Tan, LegDir)); // perpendicular to leg, upward-ish

        WeldmentBuilder LegW(Acc, IndexedTag("StandFoldingLegClevisBracket", Leg + 1), "GunmetalAnodized", "BracketSteel");
        // 30 x 30 mm square section from just outside clevis (R = PivotR + 0.014) to caster socket.
        const Vector3 TubeStart = Pivot + LegDir * 0.032;
        const Vector3 TubeEnd   = Foot + LegDir * 0.026;
        LegW.Member("LegSquareTube", TubeStart, TubeEnd, 0.030, 0.030, LegUp, 0.003);
        // Top tang plate enters the clevis gap (10 mm gap, 9.6 mm tang) and overlaps square tube root.
        LegW.Member("LegTopTang", Vector3{ Bx, By, HubZ } + Rad * 0.0435, TubeStart + LegDir * 0.016, 0.0096, 0.020, LegUp, 0.0);
        // Vertical caster kingpin socket boss (bored Ø16.4 mm) at foot end.
        LegW.RoundBar("CasterKingpinSocket", Foot - Vector3{ 0.0, 0.0, 0.022 }, Foot + Vector3{ 0.0, 0.0, 0.004 }, 0.020);
        // Mid-leg spreader clevis lug under the square tube.
        const Vector3 MidPt = Pivot + (Foot - Pivot) * StrutFrac;
        const Vector3 MidPin = MidPt - LegUp * 0.017;
        for (int S = -1; S <= 1; S += 2)
        {
            LegW.Member(IndexedTag("LegSpreaderEar", Leg * 2 + (S > 0 ? 1 : 0)).c_str(),
                        MidPt - LegUp * 0.012 + Tan * (double(S) * 0.0061),
                        MidPin - LegUp * 0.008 + Tan * (double(S) * 0.0061),
                        0.0046, 0.018, LegDir, 0.0);
        }
        LegW.CutBore("LegHubTangBore", Pivot - Tan * 0.010, Pivot + Tan * 0.010, 0.0042);
        LegW.CutBore("LegKingpinBore", Foot - Vector3{ 0.0, 0.0, 0.020 }, Foot + Vector3{ 0.0, 0.0, 0.020 }, 0.0082);
        LegW.CutBore("LegSpreaderPinBore", MidPin - Tan * 0.014, MidPin + Tan * 0.014, 0.0032);
        LegW.Finish(BlendProfile::Chamfer, 0.0006, 0.004);

        // Tubular spreader strut from collar clevis to mid-leg clevis (exact StrutLen between pins).
        const Vector3 CPin { Bx + Rad.X * CollarPinR, By + Rad.Y * CollarPinR, CollarZ };
        WeldmentBuilder Strut(Acc, IndexedTag("StandSpreaderStrutTube", Leg + 1), "CncAluminium", "MachinedAlu");
        const Vector3 SDir = Normalize(MidPin - CPin);
        const Vector3 SUp  = Normalize(Cross(Tan, SDir));
        Strut.RoundBar("SpreaderRoundTube", CPin + SDir * 0.024, MidPin - SDir * 0.024, 0.0065);
        Strut.Member("SpreaderCollarEndTab", CPin - SDir * 0.008, CPin + SDir * 0.030, 0.0072, 0.0110, SUp, 0.0);
        Strut.Member("SpreaderLegEndTab", MidPin - SDir * 0.030, MidPin + SDir * 0.005, 0.0070, 0.0110, SUp, 0.0);
        Strut.CutBore("SpreaderCollarBore", CPin - Tan * 0.010, CPin + Tan * 0.010, 0.0032);
        Strut.CutBore("SpreaderLegBore", MidPin - Tan * 0.010, MidPin + Tan * 0.010, 0.0032);
        Strut.Finish(BlendProfile::Chamfer, 0.0004, 0.002);
        AddShoulderedPin(Acc, IndexedTag("StandLegSpreaderPin", Leg + 1), MidPin, Tan, 0.0086, 0.003);

        // Swivel caster: swivel race sits face-to-face under kingpin socket (Foot.Z - 0.014).
        const double RaceTopZ = KingpinZ - 0.022;
        const Vector3 WheelCtr = Vector3{ Foot.X, Foot.Y, ZFloor + 0.050 } + Tan * 0.026;
        WeldmentBuilder Fork(Acc, IndexedTag("StandCasterSwivelFork", Leg + 1), "CncAluminium", "MachinedAlu");
        Fork.RoundBar("CasterKingpinShaft", { Foot.X, Foot.Y, RaceTopZ - 0.016 }, { Foot.X, Foot.Y, KingpinZ + 0.002 }, 0.008);
        Fork.Revolve("CasterSwivelRace", { Foot.X, Foot.Y, RaceTopZ - 0.010 }, { 0.0, 0.0, 1.0 },
                     { { 0.0, 0.0 }, { 0.025, 0.0 }, { 0.025, 0.010 }, { 0.0, 0.010 } });
        // Fork bridge from swivel race trailing to over wheel center.
        Fork.Member("CasterForkBridge", Vector3{ Foot.X, Foot.Y, RaceTopZ - 0.0115 },
                    Vector3{ WheelCtr.X, WheelCtr.Y, RaceTopZ - 0.0115 }, 0.044, 0.006, { 0.0, 0.0, 1.0 }, 0.0);
        for (int S = -1; S <= 1; S += 2)
        {
            const Vector3 CheekTop = Vector3{ WheelCtr.X, WheelCtr.Y, RaceTopZ - 0.010 } + Rad * (double(S) * 0.0175);
            const Vector3 CheekBot = WheelCtr + Rad * (double(S) * 0.0175);
            Fork.Member(IndexedTag("CasterForkCheek", Leg * 2 + (S > 0 ? 1 : 0)).c_str(),
                        CheekTop, CheekBot, 0.0045, 0.038, Rad, 0.0);
        }
        Fork.CutBore("CasterAxleBore", WheelCtr - Rad * 0.024, WheelCtr + Rad * 0.024, 0.0052);
        Fork.Finish(BlendProfile::Chamfer, 0.0005, 0.003);

        // Crowned Ø100 mm polyurethane wheel: tread bottom exactly at ZFloor.
        WeldmentBuilder Wheel(Acc, IndexedTag("StandLockingCasterWheel", Leg + 1), "VulcanRubber", "RubberGrip");
        Wheel.Revolve("CasterWheelTire", WheelCtr - Rad * 0.013, Rad,
                      { { 0.0052, 0.0 }, { 0.021, 0.0 }, { 0.044, 0.0 }, { 0.050, 0.005 },
                        { 0.050, 0.021 }, { 0.044, 0.026 }, { 0.021, 0.026 }, { 0.0052, 0.026 } });
        Wheel.Finish(BlendProfile::Fillet, 0.0012, 0.004);
        AddHexBoltAssembly(Acc, IndexedTag("StandCasterAxleBolt", Leg + 1),
                           WheelCtr - Rad * 0.01975, Rad, 0.0395, 0.010, "Hardware", "CncAluminium", true);

        // Red trailing brake pedal: toe sits on wheel crown (Z = ZFloor + 0.100) when engaged, 12 mm clear when released.
        const double PedalTipZ = ZFloor + (Opt.BrakesEngaged ? 0.100 : 0.112);
        WeldmentBuilder Pedal(Acc, IndexedTag("StandCasterBrakePedal", Leg + 1), "GlossBlackPlastic", "ControlAccent");
        const Vector3 PedalRoot = Vector3{ Foot.X, Foot.Y, RaceTopZ - 0.004 } + Tan * 0.014;
        const Vector3 PedalTip  = Vector3{ WheelCtr.X, WheelCtr.Y, PedalTipZ + 0.003 } + Tan * 0.024;
        Pedal.Member("BrakePedalLever", PedalRoot, PedalTip, 0.020, 0.005, Rad, 0.0015);
        Pedal.Finish(BlendProfile::Chamfer, 0.0005, 0.002);
    }

    // ── D. Clamped 10 kg counterweight above spider hub ──
    if (Opt.Counterweight)
    {
        const double CwZ = HubZ + 0.040;
        WeldmentBuilder Weight(Acc, "StandBallastCounterweightCollar", "GunmetalAnodized", "BracketSteel");
        Weight.Ring("CounterweightDonut", { Bx, By, CwZ }, { 0.0, 0.0, 1.0 }, 0.0263, 0.105, 0.0, 0.034);
        Weight.CutBore("CounterweightClearBore", { Bx, By, CwZ - CutOverrun }, { Bx, By, CwZ + 0.036 }, 0.0263);
        Weight.Finish(BlendProfile::Chamfer, 0.0010, 0.006);
        AddTubePinchClamp(Acc, "StandCounterweightLock", { Bx, By, CwZ + 0.034 }, { 0.0, 0.0, 1.0 }, { -1.0, 0.0, 0.0 },
                          0.026, 0.022, "BracketSteel", "GunmetalAnodized", "ControlAccent");
    }

    // ── E. Column-clamped DMX ballast power supply + OLED screen + cable ──
    if (Opt.DmxBallast)
    {
        AddTubePinchClamp(Acc, "StandDmxControllerColumnClamp", { Bx, By, ZFloor + 0.530 }, { 0.0, 0.0, 1.0 }, { 0.0, 1.0, 0.0 },
                          0.026, 0.030, "BracketSteel", "GunmetalAnodized", "ControlAccent");

        // Backplate bolted to column clamp band at X in [0.033, 0.041]; ballast inner wall seats at X = 0.041.
        WeldmentBuilder Plate(Acc, "StandDmxControllerMountBackplate", "GunmetalAnodized", "BracketSteel");
        Plate.BoxOn("DmxBackplate", ConstructCustomBasis({ Bx + 0.033, By, ZFloor + 0.450 }, { 0.0, 1.0, 0.0 }, { 0.0, 0.0, 1.0 }),
                    0.0, 0.130, 0.110, 0.260, 0.008, 0.006);
        // Standoff posts from backplate around outer tube (R=0.026) -> embed against clamp collar (Ro ~ 0.0333).
        for (const double Py : { By - 0.030, By + 0.030 })
            Plate.RoundBar("DmxClampStandoff", { Bx + 0.014, Py, ZFloor + 0.545 }, { Bx + 0.035, Py, ZFloor + 0.545 }, 0.0060);
        Plate.Finish(BlendProfile::Chamfer, 0.0006, 0.004);

        const double BoxX0 = Bx + 0.041;
        WeldmentBuilder Ballast(Acc, "StandDmxControllerBallastHousing", "SatinPlastic", "BodyAnodized");
        Ballast.BoxOn("DmxBallastShell", ConstructCustomBasis({ BoxX0, By, ZFloor + 0.460 }, { 0.0, 1.0, 0.0 }, { 0.0, 0.0, 1.0 }),
                      0.0, 0.120, 0.156, 0.240, 0.076, 0.010);
        // Rear (+Y) cooling fins unioned as one moulded housing.
        for (int F = 0; F < 5; ++F)
        {
            const double Fz = ZFloor + 0.495 + double(F) * 0.042;
            Ballast.BoxOn("DmxBallastCoolingFin", ConstructCustomBasis({ BoxX0 + 0.012, By + 0.0745, Fz }, { 0.0, 0.0, 1.0 }, { 1.0, 0.0, 0.0 }),
                          0.0, 0.0, 0.008, 0.052, 0.0155, 0.001);
        }
        // Recessed OLED pocket on outer +X face (X = BoxX0 + 0.076).
        Ballast.CutBox("DmxOledPocket",
                       ConstructCustomBasis({ BoxX0 + 0.072, By, ZFloor + 0.610 }, { 0.0, 1.0, 0.0 }, { 0.0, 0.0, 1.0 }),
                       0.0, 0.0, 0.086, 0.052, 0.006, 0.004);
        // Bottom powerCON & XLR sockets (recessed bores).
        Ballast.CutBore("DmxPowerConSocket", { BoxX0 + 0.038, By - 0.040, ZFloor + 0.458 }, { BoxX0 + 0.038, By - 0.040, ZFloor + 0.472 }, 0.013);
        Ballast.CutBore("DmxXlrSocket", { BoxX0 + 0.038, By + 0.032, ZFloor + 0.458 }, { BoxX0 + 0.038, By + 0.032, ZFloor + 0.472 }, 0.011);
        Ballast.Finish(BlendProfile::Chamfer, 0.0008, 0.006);

        // OLED glass seated in pocket (floor at BoxX0 + 0.072).
        WeldmentBuilder Screen(Acc, "StandDmxControllerOledScreen", "SatinPlastic", "MonitorGlass");
        Screen.BoxOn("OledGlassSlab", ConstructCustomBasis({ BoxX0 + 0.072, By, ZFloor + 0.610 }, { 0.0, 1.0, 0.0 }, { 0.0, 0.0, 1.0 }),
                     0.0, 0.0, 0.082, 0.048, 0.0035, 0.003);
        Screen.Finish();

        for (const double Sz : { ZFloor + 0.485, ZFloor + 0.675 })
            for (const double Sy : { -0.052, +0.052 })
                AddHexBoltAssembly(Acc, "StandDmxBallastMountScrew", { BoxX0 + 0.076, By + Sy, Sz }, { -1.0, 0.0, 0.0 },
                                   0.076 + 0.008, 0.005, "Hardware", "CncAluminium", false);

        // Neoprene head feeder cable looping from powerCON underside up the outer column to Riser 1 gland.
        WeldmentBuilder Cable(Acc, "StandDmxControllerHeadFeederCable", "VulcanRubber", "CableBlack");
        const Vector3 C0 { BoxX0 + 0.038, By - 0.040, ZFloor + 0.466 };
        const Vector3 C1 { BoxX0 + 0.038, By - 0.040, ZFloor + 0.426 };
        const Vector3 C2 { Bx, By - 0.041, ZFloor + 0.460 };
        Cable.RoundBar("CableDrop", C0, C1, 0.0055); // enters powerCON socket nest at Z=0.458..0.472
        Cable.RoundBar("CableRunUnderBackplate", C1, C2, 0.0055); // crosses X=[0.033,0.041] below backplate Z=0.450
        Cable.RoundBar("CableUpColumn", C2, { Bx, By - 0.041, OuterTop - 0.028 }, 0.0055); // R=41 mm clears all collars & -X ears
        Cable.Finish();
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                      2. FINNED HMI FRESNEL + HINGED 4-LEAF BARN DOORS
//------------------------------------------------------------------------------------------------------------------------

void PopulateBarnDoorFresnel(SolidArcCadAccumulator& Acc, Vector3 MountOffset, const FresnelOptions& Opt)
{
    const Vector3 Pivot { MountOffset.X, MountOffset.Y, MountOffset.Z + Opt.PivotZ };
    const double  Tilt  = Opt.HeadTiltDeg * double(Frontier::Constants::DegToRad);
    const Vector3 Fwd   = RotateAroundX({ 0.0, -1.0, 0.0 }, { 0.0, 0.0, 0.0 }, Tilt); // tilted optical direction
    const Vector3 UpH   = RotateAroundX({ 0.0, 0.0, 1.0 }, { 0.0, 0.0, 0.0 }, Tilt);
    const double  ArmX  = 0.206, ArmW = 0.026, BossR = 0.026;

    // ── Stationary stirrup yoke, junior spigot & rosette tilt locks ──
    AddStirrupYoke(Acc, "Fresnel", MountOffset, ArmX, ArmW, 0.036, Opt.PivotZ, 0.064, 0.024, BossR, 0.0122);
    AddJuniorSpigotPin(Acc, "Fresnel", MountOffset);
    for (int S = -1; S <= 1; S += 2)
        AddYokeTiltLock(Acc, "Fresnel", Pivot, S, ArmX + 0.5 * ArmW + 0.003, ArmX - 0.5 * ArmW, 0.180, 0.024, 0.034);

    // ── Tilting die-cast finned lamp housing (barrel R=0.142, axial 12 fins, rear igniter, side trunnion bosses) ──
    const Vector3 RearCapY = Pivot - Fwd * 0.150; // local Y = +0.150 behind pivot
    WeldmentBuilder Housing(Acc, "FresnelFinnedLampHousing", "GunmetalAnodized", "BodyAnodized");
    Housing.Revolve("FresnelBarrelShell", RearCapY, Fwd,
                    { { 0.0, 0.0 }, { 0.142, 0.0 }, { 0.142, 0.370 }, { 0.130, 0.370 }, { 0.130, 0.008 }, { 0.0, 0.008 } });
    // 12 axial cast cooling fins embedded 4 mm inside barrel wall (R 0.138 -> 0.162), axial 0.024 .. 0.300.
    for (int F = 0; F < 12; ++F)
    {
        const double A  = TwoPiConstant * (double(F) + 0.5) / 12.0; // half-step so +/-X trunnions sit between fins
        const Vector3 RadH = Vector3{ std::cos(A), 0.0, 0.0 } + UpH * std::sin(A);
        const Vector3 R0   = RearCapY + RadH * 0.150 + Fwd * 0.024;
        const Vector3 R1   = RearCapY + RadH * 0.150 + Fwd * 0.300;
        Housing.Member(IndexedTag("FresnelAxialCoolingFin", F).c_str(),
                       R0 - RadH * 0.012, R1 - RadH * 0.012, 0.0035, 0.024, RadH, 0.0);
    }
    // Rear HMI igniter housing: completely inside barrel rear circle (corner radius 0.104 < 0.142), embedded 2.5 mm.
    {
        const OrthonormalBasis Ib = ConstructCustomBasis(RearCapY + Fwd * 0.0025, { -1.0, 0.0, 0.0 }, UpH); // (-X) x UpH = -Fwd (rearward)
        Housing.BoxOn("FresnelRearIgniterHousing", Ib, 0.0, 0.0, 0.170, 0.120, 0.088, 0.012);
        // Cable gland boss on rear face.
        const Vector3 GlandRoot = RearCapY - Fwd * 0.0855 - UpH * 0.024;
        Housing.RoundBar("FresnelCableGlandBoss", GlandRoot + Fwd * 0.004, GlandRoot - Fwd * 0.018, 0.013);
    }
    // Side trunnion bosses at X = +/-0.134 .. +/-0.180 (start inside barrel wall 0.130..0.142).
    for (int S = -1; S <= 1; S += 2)
        Housing.RoundBar(S > 0 ? "FresnelTrunnionBossRight" : "FresnelTrunnionBossLeft",
                         Pivot + Vector3{ double(S) * 0.120, 0.0, 0.0 },
                         Pivot + Vector3{ double(S) * 0.180, 0.0, 0.0 }, 0.023);
    // Top strap-hinge lug for lens door (embedded into front rim above R=0.142 barrel wall).
    {
        const Vector3 HingeC = Pivot + Fwd * 0.206 + UpH * 0.164;
        for (int S = -1; S <= 1; S += 2)
            Housing.Member(S > 0 ? "LensDoorHingeEarR" : "LensDoorHingeEarL",
                           HingeC - Fwd * 0.008 - UpH * 0.030 + Vector3{ double(S) * 0.0082, 0.0, 0.0 },
                           HingeC + Vector3{ double(S) * 0.0082, 0.0, 0.0 },
                           0.014, 0.0054, { 1.0, 0.0, 0.0 }, 0.0);
        Housing.CutBore("LensDoorHingeBore", HingeC - Vector3{ 0.016, 0.0, 0.0 }, HingeC + Vector3{ 0.016, 0.0, 0.0 }, 0.0032);
        AddShoulderedPin(Acc, "FresnelLensDoorHingePin", HingeC, { 1.0, 0.0, 0.0 }, 0.0108, 0.003);
    }
    Housing.CutBore("FresnelTrunnionLineBore", Pivot - Vector3{ 0.185, 0.0, 0.0 }, Pivot + Vector3{ 0.185, 0.0, 0.0 }, 0.0122);
    Housing.Finish();

    // Head feeder cable exiting rear gland & looping down to yoke (stationary yoke side uses separate body w/ Yoke caption).
    {
        WeldmentBuilder Cable(Acc, "FresnelHeadPowerCable", "VulcanRubber", "CableBlack");
        const Vector3 G0 = RearCapY - Fwd * 0.1035 - UpH * 0.024;
        const Vector3 G1 = G0 - Fwd * 0.045 - UpH * 0.060;
        const Vector3 G2 { MountOffset.X + 0.045, MountOffset.Y + 0.080, MountOffset.Z + 0.095 };
        Cable.RoundBar("FresnelCableGlandTail", G0, G1, 0.0065);
        Cable.RoundBar("FresnelCableServiceLoop", G1, G2, 0.0065);
        Cable.Finish();
    }

    // ── Spun specular reflector + HMI arc glow inside barrel ──
    {
        const double Slide = (Opt.SpotFlood - 0.5) * 0.050; // -25 mm (spot) .. +25 mm (flood)
        WeldmentBuilder Refl(Acc, "FresnelSpunParabolicReflector", "ClassAChrome", "ReflectorSilver");
        Refl.Revolve("ReflectorDish", Pivot - Fwd * (0.080 + Slide), Fwd,
                     { { 0.016, 0.0 }, { 0.042, 0.015 }, { 0.072, 0.045 }, { 0.096, 0.080 }, { 0.112, 0.112 }, { 0.126, 0.165 },
                       { 0.124, 0.165 }, { 0.110, 0.113 }, { 0.094, 0.081 }, { 0.070, 0.047 }, { 0.040, 0.018 }, { 0.016, 0.003 } });
        Refl.Finish();

        WeldmentBuilder Arc(Acc, "FresnelHmiArcEmitter", "SatinPlastic", Opt.LampLit ? "LampEmissive" : "OpticGlass");
        Arc.Revolve("HmiArcCapsule", Pivot + Fwd * (0.055 - Slide), Fwd,
                    { { 0.0, 0.0 }, { 0.018, 0.003 }, { 0.018, 0.014 }, { 0.0, 0.017 } });
        Arc.Finish();
    }

    // ── Strap-hinged front lens door frame + stepped Fresnel optic + over-centre bottom latch ──
    const double DoorSlide = (Opt.SpotFlood - 0.5) * 0.016;
    const Vector3 DoorBack = Pivot + Fwd * (0.224 + DoorSlide);
    {
        WeldmentBuilder Door(Acc, "FresnelLensDoorFrameSleeve", "GunmetalAnodized", "BracketSteel");
        // One-piece focus door: 34 mm rear skirt sleeves over barrel rim (R=0.142) with 0.4 mm radial clearance.
        Door.Revolve("LensDoorRingWithSkirt", DoorBack, Fwd,
                     { { 0.1424, -0.034 }, { 0.156, -0.034 }, { 0.156, 0.038 },
                       { 0.122, 0.038 }, { 0.122, 0.033 }, { 0.129, 0.033 }, { 0.129, 0.0 }, { 0.1424, 0.0 } });
        // Strap hinge knuckle between barrel ears up to top hinge pin.
        const Vector3 HingeC = Pivot + Fwd * 0.206 + UpH * 0.164;
        Door.Member("LensDoorHingeStrap", DoorBack + Fwd * 0.016 + UpH * 0.150, HingeC, 0.018, 0.0100, { 1.0, 0.0, 0.0 }, 0.0);
        Door.CutBore("LensDoorStrapBore", HingeC - Vector3{ 0.010, 0.0, 0.0 }, HingeC + Vector3{ 0.010, 0.0, 0.0 }, 0.0032);
        // Bottom over-centre latch hook block (unioned on door rim, paired with separate red latch lever).
        const Vector3 LatchC = DoorBack + Fwd * 0.016 - UpH * 0.158;
        Door.Member("LensDoorLatchCatch", LatchC - Fwd * 0.008, LatchC + Fwd * 0.008, 0.024, 0.012, { 1.0, 0.0, 0.0 }, 0.002);
        Door.Finish(BlendProfile::Chamfer, 0.0006, 0.004);

        WeldmentBuilder Latch(Acc, "FresnelLensDoorLatchLever", "GlossBlackPlastic", "ControlAccent");
        Latch.Member("LatchLeverBlade", DoorBack - Fwd * 0.010 - UpH * 0.146, DoorBack + Fwd * 0.028 - UpH * 0.170,
                     0.018, 0.004, { 1.0, 0.0, 0.0 }, 0.001);
        Latch.Finish(BlendProfile::Fillet, 0.0008, 0.002);
    }
    {
        // Concentric stepped sawtooth Fresnel glass seated in door pocket (back at DoorBack + Fwd*0.004).
        const Vector3 LensBase = DoorBack + Fwd * 0.004;
        WeldmentBuilder Lens(Acc, "FresnelSteppedConcentricOptic", "SatinPlastic", "OpticGlass");
        Lens.Revolve("FresnelSawtoothMeridian", LensBase, Fwd,
                     { { 0.0, 0.0 }, { 0.1280, 0.0 }, { 0.1280, 0.0200 },
                       { 0.104, 0.022 }, { 0.104, 0.0295 }, { 0.080, 0.0235 }, { 0.080, 0.0312 },
                       { 0.056, 0.0250 }, { 0.056, 0.0328 }, { 0.030, 0.0265 }, { 0.030, 0.0345 }, { 0.0, 0.0355 } });
        Lens.Finish();
    }

    // ── Rotating barn-door accessory collar + 4 planar hinged trapezoid leaves ──
    if (Opt.BarnDoors)
    {
        const double Roll = Opt.BarnDoorRollDeg * double(Frontier::Constants::DegToRad);
        const double Open = Opt.BarnDoorDeg * double(Frontier::Constants::DegToRad);
        const Vector3 CollarBack = DoorBack + Fwd * 0.039;
        WeldmentBuilder Collar(Acc, "FresnelBarnDoorCollarSleeve", "GunmetalAnodized", "BodyAnodized");
        Collar.Ring("BarnDoorRotatingSleeve", CollarBack, Fwd, 0.1564, 0.168, 0.0, 0.024);
        for (int Leaf = 0; Leaf < 4; ++Leaf)
        {
            const double A = Roll + double(Leaf) * HalfPiConstant;
            const Vector3 RadL = Vector3{ std::sin(A), 0.0, 0.0 } + UpH * std::cos(A);
            const Vector3 TanL = Normalize(Cross(RadL, Fwd));
            const Vector3 HingeC = CollarBack + Fwd * 0.012 + RadL * 0.176;
            for (int S = -1; S <= 1; S += 2)
                Collar.Member(IndexedTag("CollarHingeEar", Leaf * 2 + (S > 0 ? 1 : 0)).c_str(),
                              CollarBack + Fwd * 0.012 + RadL * 0.164 + TanL * (double(S) * 0.0075),
                              HingeC + TanL * (double(S) * 0.0075), 0.0045, 0.014, Fwd, 0.0);
            Collar.CutBore(IndexedTag("CollarHingeBore", Leaf).c_str(), HingeC - TanL * 0.014, HingeC + TanL * 0.014, 0.0027);
            AddShoulderedPin(Acc, IndexedTag("FresnelBarnDoorHingePin", Leaf + 1), HingeC, TanL, 0.0098, 0.0025);

            // Planar flared trapezoid leaf + rolled hinge knuckle + stiffening return lip, rotated by Open around TanL.
            const Vector3 LeafFwd = Fwd * std::cos(Open) + RadL * std::sin(Open);
            const Vector3 LeafNrm = Normalize(Cross(LeafFwd, TanL)); // outward radial normal of the leaf sheet
            const bool    Wide    = (Leaf % 2 == 0);
            const double  BaseHW  = Wide ? 0.094 : 0.082;
            const double  TipHW   = Wide ? 0.152 : 0.122;
            const double  LeafLen = Wide ? 0.195 : 0.165;
            const OrthonormalBasis Lb = ConstructCustomBasis(HingeC - LeafNrm * 0.0015, LeafFwd, TanL); // Normal = +LeafNrm (outward)
            WeldmentBuilder LeafW(Acc, IndexedTag("FresnelBarnDoorLeaf", Leaf + 1), "GunmetalAnodized", "BodyAnodized");
            LeafW.Contour("BarnDoorTrapezoidSheet", Lb,
                          { { 0.006, -BaseHW }, { 0.006, BaseHW }, { LeafLen, TipHW }, { LeafLen, -TipHW } },
                          0.0030, 0.0);
            LeafW.RoundBar("BarnDoorHingeKnuckle", HingeC - TanL * 0.0046 + LeafNrm * 0.0004,
                           HingeC + TanL * 0.0046 + LeafNrm * 0.0004, 0.0042);
            // Stiffening hem along outer tip edge (folded inward from outer face).
            const OrthonormalBasis Hb = ConstructCustomBasis(HingeC + LeafFwd * (LeafLen - 0.010) - LeafNrm * 0.005, LeafFwd, TanL);
            LeafW.BoxOn("BarnDoorTipReturnHem", Hb, 0.005, 0.0, 0.008, 2.0 * TipHW - 0.012, 0.0068, 0.0);
            LeafW.CutBore("BarnDoorKnuckleBore", HingeC - TanL * 0.008 + LeafNrm * 0.0004,
                          HingeC + TanL * 0.008 + LeafNrm * 0.0004, 0.0027);
            LeafW.Finish(BlendProfile::Chamfer, 0.0004, 0.003);
        }
        // Radial collar locking screw at 45 deg between hinge lugs so it never fouls a barn-door hinge ear.
        const Vector3 LockDir = Normalize(Vector3{ 1.0, 0.0, 0.0 } + UpH);
        Collar.CutBore("CollarLockBore", CollarBack + Fwd * 0.012 + LockDir * 0.150,
                       CollarBack + Fwd * 0.012 + LockDir * 0.172, 0.0026);
        Collar.Finish(BlendProfile::Chamfer, 0.0005, 0.004);
        AddScallopedKnob(Acc, "FresnelBarnDoorCollarLockKnob", CollarBack + Fwd * 0.012 + LockDir * 0.168,
                         LockDir, 0.010, 0.010, "ControlAccent", "GlossBlackPlastic");
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                      3. RGBWW LED RIM PANEL + EGGCRATE LOUVER + YOKE DMX
//------------------------------------------------------------------------------------------------------------------------

void PopulateLedRimPanel(SolidArcCadAccumulator& Acc, Vector3 MountOffset, const LedPanelOptions& Opt)
{
    const Vector3 Pivot { MountOffset.X, MountOffset.Y, MountOffset.Z + Opt.PivotZ };
    const double  Tilt  = Opt.HeadTiltDeg * double(Frontier::Constants::DegToRad);
    const Vector3 Fwd   = RotateAroundX({ 0.0, -1.0, 0.0 }, { 0.0, 0.0, 0.0 }, Tilt);
    const Vector3 UpH   = RotateAroundX({ 0.0, 0.0, 1.0 }, { 0.0, 0.0, 0.0 }, Tilt);
    const Vector3 PanelCtr = Pivot + Fwd * 0.202; // front face lands at ~0.238 m ahead of pivot (AutoSpace quad at 0.24 m)
    const double  HalfW = 0.540, HalfH = 0.320;
    const double  ArmX  = 0.604, ArmW = 0.028;

    // ── Stationary stirrup yoke + junior spigot + rosette locks ──
    AddStirrupYoke(Acc, "LedPanel", MountOffset, ArmX, ArmW, 0.040, Opt.PivotZ, 0.066, 0.026, 0.028, 0.0122);
    AddJuniorSpigotPin(Acc, "LedPanel", MountOffset);
    for (int S = -1; S <= 1; S += 2)
        AddYokeTiltLock(Acc, "LedPanel", Pivot, S, ArmX + 0.5 * ArmW + 0.003, ArmX - 0.5 * ArmW, 0.586, 0.026, 0.036);

    // ── Yoke-mounted DMX controller (bolted to rear of crossbar on two gusseted tabs) ──
    {
        const Vector3 BoxCtr { MountOffset.X + 0.230, MountOffset.Y + 0.061, MountOffset.Z + 0.066 };
        WeldmentBuilder Tabs(Acc, "LedPanelYokeDmxControllerBracket", "GunmetalAnodized", "BracketSteel");
        for (const double Tx : { MountOffset.X + 0.160, MountOffset.X + 0.300 })
        {
            Tabs.BoxOn("DmxYokeTab", ConstructBasisXY({ Tx, MountOffset.Y + 0.024, MountOffset.Z + 0.048 }),
                       0.0, 0.0, 0.026, 0.008, 0.036, 0.0015);
        }
        Tabs.Finish(BlendProfile::Chamfer, 0.0005, 0.003);

        WeldmentBuilder Dmx(Acc, "LedPanelYokeDmxControllerModule", "SatinPlastic", "BodyAnodized");
        Dmx.BoxOn("DmxControllerShell", ConstructBasisXY({ BoxCtr.X, BoxCtr.Y, BoxCtr.Z - 0.048 }),
                  0.0, 0.0, 0.200, 0.066, 0.096, 0.008);
        Dmx.CutBox("DmxOledRecess",
                   ConstructCustomBasis({ BoxCtr.X - 0.038, BoxCtr.Y + 0.035, BoxCtr.Z + 0.004 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 }),
                   0.0, 0.0, 0.086, 0.042, 0.005, 0.003);
        Dmx.Finish(BlendProfile::Chamfer, 0.0007, 0.005);

        WeldmentBuilder Oled(Acc, "LedPanelDmxControllerOledScreen", "SatinPlastic", "MonitorGlass");
        Oled.BoxOn("DmxOledGlass",
                   ConstructCustomBasis({ BoxCtr.X - 0.038, BoxCtr.Y + 0.030, BoxCtr.Z + 0.004 }, { 0.0, 0.0, 1.0 }, { 1.0, 0.0, 0.0 }),
                   0.0, 0.0, 0.038, 0.082, 0.0028, 0.002);
        Oled.Finish();

        for (int K = 0; K < 3; ++K)
            AddScallopedKnob(Acc, IndexedTag("LedPanelDmxControllerEncoderKnob", K + 1),
                             { BoxCtr.X + 0.028 + double(K) * 0.026, BoxCtr.Y + 0.033, BoxCtr.Z + 0.004 },
                             { 0.0, 1.0, 0.0 }, 0.009, 0.010, "Hardware", "CncAluminium");

        for (const double Tx : { MountOffset.X + 0.160, MountOffset.X + 0.300 })
            AddHexBoltAssembly(Acc, "LedPanelDmxControllerBracketScrew", { Tx, BoxCtr.Y + 0.033, MountOffset.Z + 0.066 },
                               { 0.0, -1.0, 0.0 }, 0.074, 0.005, "Hardware", "CncAluminium", false);

        // Yoke-arm head-cable connector boss (stationary, welded onto outer face of right yoke arm at X = 0.618).
        const double YokeOuterX = MountOffset.X + ArmX + 0.5 * ArmW;
        WeldmentBuilder Conn(Acc, "LedPanelYokeHeadCableConnector", "GunmetalAnodized", "BracketSteel");
        Conn.RoundBar("YokeConnectorBoss", { YokeOuterX - 0.002, MountOffset.Y, Pivot.Z - 0.080 },
                      { YokeOuterX + 0.014, MountOffset.Y, Pivot.Z - 0.080 }, 0.011);
        Conn.Finish(BlendProfile::Chamfer, 0.0006, 0.003);

        // Stationary DMX cable loom clipped up outside of right yoke arm (X=0.625) into yoke connector at Z=PivotZ-0.080.
        WeldmentBuilder Loom(Acc, "LedPanelYokeDmxControllerCableLoom", "VulcanRubber", "CableBlack");
        const Vector3 L0 { BoxCtr.X + 0.090, BoxCtr.Y + 0.028, BoxCtr.Z + 0.020 };
        const Vector3 L1 { YokeOuterX + 0.007, MountOffset.Y + 0.026, MountOffset.Z + 0.100 };
        const Vector3 L2 { YokeOuterX + 0.007, MountOffset.Y + 0.026, Pivot.Z - 0.080 };
        const Vector3 L3 { YokeOuterX + 0.008, MountOffset.Y + 0.004, Pivot.Z - 0.080 };
        Loom.RoundBar("DmxLoomDrop", L0, L1, 0.0045);
        Loom.RoundBar("DmxLoomYokeRise", L1, L2, 0.0045);
        Loom.RoundBar("DmxLoomConnectorEntry", L2, L3, 0.0045);
        Loom.Finish();
    }

    // ── Tilting CNC chassis with unioned rear heatsink fins & forward-reaching trunnion arms ──
    const double ChDepth = 0.072; // Y in [-0.238, -0.166] relative to pivot
    const Vector3 ChBack = PanelCtr - Fwd * (0.5 * ChDepth);
    {
        WeldmentBuilder Chassis(Acc, "LedPanelCncHeatsinkChassisHousing", "GunmetalAnodized", "BodyAnodized");
        Chassis.BoxOn("LedChassisFrame", ConstructCustomBasis(ChBack, { 1.0, 0.0, 0.0 }, UpH),
                      0.0, 0.0, 2.0 * HalfW, 2.0 * HalfH, ChDepth, 0.024);
        // 9 vertical rear heatsink fins extruded backward from ChBack (-Fwd), staggered 1.5 mm into chassis wall.
        for (int F = 0; F < 9; ++F)
        {
            const double Fx = -0.400 + double(F) * 0.100;
            const OrthonormalBasis Fb = ConstructCustomBasis(ChBack + Vector3{ Fx, 0.0, 0.0 } - Fwd * 0.045, { 1.0, 0.0, 0.0 }, UpH);
            Chassis.BoxOn(IndexedTag("LedRearHeatsinkFin", F).c_str(), Fb, 0.0, 0.0, 0.008, 2.0 * HalfH - 0.070, 0.0465, 0.002);
        }
        // Rear central driver housing boss (between middle fins? Keep inside fin depth: 24 mm proud of ChBack).
        Chassis.BoxOn("LedRearDriverBoss",
                      ConstructCustomBasis(ChBack - Fwd * 0.0245, { 1.0, 0.0, 0.0 }, UpH),
                      0.0, -0.255, 0.240, 0.052, 0.026, 0.006);
        // Side trunnion arms: single YZ contour (rectangular reach + integral R=32 mm rounded pivot crown) extruded
        // along world X — rotation about X keeps flat X faces exact at every tilt angle, no cylinder-box seam.
        for (int S = -1; S <= 1; S += 2)
        {
            const double Sx = double(S);
            std::vector<Vector2> Prof { { 0.166, -0.036 }, { 0.0, -0.032 } };
            for (int K = 1; K < 8; ++K)
            {
                const double A = -HalfPiConstant - PiConstant * (double(K) / 8.0);
                Prof.push_back({ 0.032 * std::cos(A), 0.032 * std::sin(A) });
            }
            Prof.push_back({ 0.0, 0.032 });
            Prof.push_back({ 0.166, 0.036 });
            // Basis (Fwd, UpH) has Normal = Fwd x UpH = -X; start at Sx*0.586 and extrude -X by 0.022 -> [0.564, 0.586].
            const double StartX = (S > 0) ? 0.586 : -0.564; // Normal = Fwd x UpH = -X for BOTH sides
            const OrthonormalBasis Ab = ConstructCustomBasis(Pivot + Vector3{ StartX, 0.0, 0.0 }, Fwd, UpH);
            Chassis.Contour(S > 0 ? "LedTrunnionArmRight" : "LedTrunnionArmLeft", Ab, Prof, 0.022, 0.0);
            Chassis.Member(S > 0 ? "LedTrunnionArmRootR" : "LedTrunnionArmRootL",
                           Pivot + Fwd * 0.166 + Vector3{ Sx * 0.550, 0.0, 0.0 },
                           Pivot + Fwd * 0.228 + Vector3{ Sx * 0.550, 0.0, 0.0 },
                           0.036, 0.072, UpH, 0.0);
        }
        // Front diffuser pocket: cut from front face (ChBack + Fwd*ChDepth) back to 18 mm depth (floor at ChBack + Fwd*0.054).
        const OrthonormalBasis Fp = ConstructCustomBasis(ChBack + Fwd * 0.054, { 1.0, 0.0, 0.0 }, UpH);
        Chassis.CutBox("LedFrontDiffuserPocket", Fp, 0.0, 0.0, 2.0 * HalfW - 0.056, 2.0 * HalfH - 0.056, 0.020, 0.012);
        Chassis.CutBore("LedTrunnionLineBore", Pivot - Vector3{ 0.600, 0.0, 0.0 }, Pivot + Vector3{ 0.600, 0.0, 0.0 }, 0.0122);
        Chassis.Finish(BlendProfile::Chamfer, 0.0008, 0.008);
    }

    // Phosphor emitter film on pocket floor (ChBack + Fwd*0.054 .. 0.0552) + opal diffuser (0.0552 .. 0.0700).
    const Vector3 PocketFloor = ChBack + Fwd * 0.054;
    {
        WeldmentBuilder Emitter(Acc, "LedPanelRgbwwPhosphorEmitter", "SatinPlastic", Opt.LampLit ? "LampEmissive" : "DiffuserSilk");
        Emitter.BoxOn("RgbwwEmitterFilm", ConstructCustomBasis(PocketFloor, { 1.0, 0.0, 0.0 }, UpH),
                      0.0, 0.0, 2.0 * HalfW - 0.062, 2.0 * HalfH - 0.062, 0.0012, 0.010);
        Emitter.Finish();

        WeldmentBuilder Opal(Acc, "LedPanelOpalDiffuser", "SatinPlastic", "DiffuserSilk");
        Opal.BoxOn("OpalDiffuserSlab", ConstructCustomBasis(PocketFloor + Fwd * 0.0012, { 1.0, 0.0, 0.0 }, UpH),
                   0.0, 0.0, 2.0 * HalfW - 0.060, 2.0 * HalfH - 0.060, 0.0140, 0.010);
        Opal.Finish(BlendProfile::Chamfer, 0.0006, 0.004);
    }

    // 8 M4 bezel retaining screws around front rim (seated on front bezel face ChBack + Fwd*ChDepth).
    const Vector3 FrontFace = ChBack + Fwd * ChDepth;
    for (int Sx = -1; Sx <= 1; Sx += 2)
        for (int Sy = -1; Sy <= 1; Sy += 2)
        {
            AddHexBoltAssembly(Acc, "LedPanelBezelScrew",
                               FrontFace + Vector3{ double(Sx) * (HalfW - 0.015), 0.0, 0.0 } + UpH * (double(Sy) * (HalfH - 0.015)),
                               -Fwd, 0.010, 0.004, "Hardware", "CncAluminium", false);
            AddHexBoltAssembly(Acc, "LedPanelBezelMidScrew",
                               FrontFace + Vector3{ double(Sx) * (HalfW - 0.015), 0.0, 0.0 },
                               -Fwd, 0.010, 0.004, "Hardware", "CncAluminium", false);
        }

    // ── Snap-on 45 mm eggcrate honeycomb louver (single manifold grid + 4 toggle latches) ──
    if (Opt.Honeycomb)
    {
        WeldmentBuilder Grid(Acc, "LedPanelHoneycombLouverFrame", "CarbonFibre", "CarbonWeave");
        const double Gw = 2.0 * HalfW - 0.008, Gh = 2.0 * HalfH - 0.008, Depth = 0.042;
        Grid.BoxOn("LouverPerimeterFrame", ConstructCustomBasis(FrontFace, { 1.0, 0.0, 0.0 }, UpH),
                   0.0, 0.0, Gw, Gh, Depth, 0.020);
        // Hollow out frame interior, then union 7 vertical + 4 horizontal thin aluminium/carbon blades (coplanar staggered).
        Grid.CutBox("LouverInteriorCut", ConstructCustomBasis(FrontFace - Fwd * CutOverrun, { 1.0, 0.0, 0.0 }, UpH),
                    0.0, 0.0, Gw - 0.014, Gh - 0.014, Depth + 2.0 * CutOverrun, 0.012);
        for (int V = 1; V < 8; ++V)
        {
            const double Vx = -0.5 * (Gw - 0.014) + double(V) * (Gw - 0.014) / 8.0;
            Grid.BoxOn(IndexedTag("LouverVerticalBlade", V).c_str(),
                       ConstructCustomBasis(FrontFace + Fwd * 0.0008 + Vector3{ Vx, 0.0, 0.0 }, { 1.0, 0.0, 0.0 }, UpH),
                       0.0, 0.0, 0.0012, Gh - 0.012, Depth - 0.0016, 0.0);
        }
        for (int H = 1; H < 5; ++H)
        {
            const double Hz = -0.5 * (Gh - 0.014) + double(H) * (Gh - 0.014) / 5.0;
            Grid.BoxOn(IndexedTag("LouverHorizontalBlade", H).c_str(),
                       ConstructCustomBasis(FrontFace + Fwd * 0.0004 + UpH * Hz, { 1.0, 0.0, 0.0 }, UpH),
                       0.0, 0.0, Gw - 0.012, 0.0012, Depth - 0.0008, 0.0);
        }
        Grid.Finish();

        // 4 toggle latches gripping top/bottom bezel edges.
        for (int Sx = -1; Sx <= 1; Sx += 2)
            for (int Sy = -1; Sy <= 1; Sy += 2)
            {
                WeldmentBuilder Latch(Acc, "LedPanelLouverToggleLatch", "CncAluminium", "Hardware");
                const Vector3 Lp = FrontFace + Vector3{ double(Sx) * 0.340, 0.0, 0.0 } + UpH * (double(Sy) * (0.5 * Gh));
                Latch.Member("LouverLatchStrap", Lp - Fwd * 0.018 - UpH * (double(Sy) * 0.004),
                             Lp + Fwd * 0.024 - UpH * (double(Sy) * 0.012), 0.016, 0.003, { 1.0, 0.0, 0.0 }, 0.0008);
                Latch.Finish(BlendProfile::Chamfer, 0.0004, 0.002);
            }
    }

    // ── Optional 4-leaf panel barn doors: rolled-barrel + leaf as ONE 2D cross-section extruded along TanL ──
    if (Opt.BarnDoors)
    {
        const double Open = Opt.BarnDoorDeg * double(Frontier::Constants::DegToRad);
        for (int Leaf = 0; Leaf < 4; ++Leaf)
        {
            const bool   Wide  = (Leaf % 2 == 0);
            const double S     = (Leaf == 0 || Leaf == 1) ? 1.0 : -1.0;
            const Vector3 RadL = Wide ? UpH * S : Vector3{ S, 0.0, 0.0 };
            const Vector3 TanL = Wide ? Vector3{ 1.0, 0.0, 0.0 } : UpH;
            const Vector3 HingeC = FrontFace + (Opt.Honeycomb ? Fwd * 0.042 : Vector3{}) + RadL * (Wide ? HalfH + 0.003 : HalfW + 0.003);
            const Vector3 LeafDir = Fwd * std::cos(Open) + RadL * std::sin(Open);
            const Vector3 LeafNrm = Normalize(Cross(LeafDir, TanL)); // LeafDir x LeafNrm = -TanL
            const double  Span = Wide ? 2.0 * HalfW - 0.020 : 2.0 * HalfH - 0.020;
            const double  Len  = Wide ? 0.130 : 0.110;
            const double  BarrR = 0.0042, HalfT = 0.00125;
            const double  Th0 = std::asin(HalfT / BarrR);

            std::vector<Vector2> Prof {};
            for (int K = 0; K <= 16; ++K)
            {
                const double A = Th0 + (TwoPiConstant - 2.0 * Th0) * (double(K) / 16.0);
                Prof.push_back({ BarrR * std::cos(A), BarrR * std::sin(A) });
            }
            Prof.push_back({ Len, -HalfT });
            Prof.push_back({ Len, +HalfT });

            const double    ExtrudeLen = Span - 0.048;
            const OrthonormalBasis Lb = ConstructCustomBasis(HingeC + TanL * (0.5 * ExtrudeLen), LeafDir, LeafNrm);
            WeldmentBuilder LeafW(Acc, IndexedTag("LedPanelBarnDoorLeaf", Leaf + 1), "GunmetalAnodized", "BodyAnodized");
            LeafW.Contour("RolledHingeLeafProfile", Lb, Prof, ExtrudeLen, 0.0);
            LeafW.CutBore("PanelBarnDoorHingeBore", HingeC - TanL * (0.5 * Span), HingeC + TanL * (0.5 * Span), 0.0027);
            LeafW.Finish(BlendProfile::Chamfer, 0.0004, 0.004);
            AddShoulderedPin(Acc, IndexedTag("LedPanelBarnDoorHingePin", Leaf + 1), HingeC, TanL, 0.5 * ExtrudeLen + 0.002, 0.0025);
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                DOCUMENT ENTRY POINTS & CONTROLS
//------------------------------------------------------------------------------------------------------------------------

void BuildWheeledLightStand(SolidArcCadAccumulator& Acc)
{
    LightStandOptions Opt {};
    Opt.MountHeight     = std::clamp(Acc.ReadScalar("MountHeight", 1.860), 1.40, 2.60);
    Opt.LegSpreadRadius = std::clamp(Acc.ReadScalar("LegSpreadRadius", 0.480), 0.40, 0.54);
    Opt.BrakesEngaged   = Acc.ReadToggle("CasterBrakesEngaged", true);
    Opt.DmxBallast      = Acc.ReadToggle("DmxBallastEnabled", true);
    Opt.Counterweight   = Acc.ReadToggle("CounterweightEnabled", true);
    PopulateLightStand(Acc, { 0.0, 0.0, 0.0 }, Opt);
}

void BuildBarnDoorFresnel(SolidArcCadAccumulator& Acc)
{
    FresnelOptions Opt {};
    Opt.PivotZ          = std::clamp(Acc.ReadScalar("PivotHeight", 0.340), 0.30, 0.42);
    Opt.HeadTiltDeg     = std::clamp(Acc.ReadScalar("HeadTiltDeg", 0.0), -30.0, 40.0);
    Opt.BarnDoors       = Acc.ReadToggle("BarnDoorsEnabled", true);
    Opt.BarnDoorDeg     = std::clamp(Acc.ReadScalar("BarnDoorOpenDeg", 32.0), 0.0, 75.0);
    Opt.BarnDoorRollDeg = std::clamp(Acc.ReadScalar("BarnDoorRollDeg", 0.0), -45.0, 45.0);
    Opt.SpotFlood       = std::clamp(Acc.ReadScalar("SpotFlood", 0.45), 0.0, 1.0);
    Opt.LampLit         = Acc.ReadToggle("LampLit", true);
    PopulateBarnDoorFresnel(Acc, { 0.0, 0.0, 0.0 }, Opt);
}

void BuildLedRimPanel(SolidArcCadAccumulator& Acc)
{
    LedPanelOptions Opt {};
    Opt.PivotZ          = std::clamp(Acc.ReadScalar("PivotHeight", 0.480), 0.44, 0.56);
    Opt.HeadTiltDeg     = std::clamp(Acc.ReadScalar("HeadTiltDeg", 0.0), -25.0, 40.0);
    Opt.Honeycomb       = Acc.ReadToggle("HoneycombEnabled", true);
    Opt.BarnDoors       = Acc.ReadToggle("BarnDoorsEnabled", false);
    Opt.BarnDoorDeg     = std::clamp(Acc.ReadScalar("BarnDoorOpenDeg", 30.0), 0.0, 75.0);
    Opt.LampLit         = Acc.ReadToggle("LampLit", true);
    PopulateLedRimPanel(Acc, { 0.0, 0.0, 0.0 }, Opt);
}

std::vector<ModularControlDescriptor> WheeledLightStandControls()
{
    return {
        Scalar("MountHeight", "Junior receiver height", "Envelope", "m", 1.40, 2.60, 1.860, 0.02),
        Scalar("LegSpreadRadius", "Leg footprint radius", "Base", "m", 0.40, 0.54, 0.480, 0.01),
        Toggle("CasterBrakesEngaged", "Caster brakes engaged", "Base", true),
        Toggle("DmxBallastEnabled", "Column-clamped DMX ballast", "Power", true),
        Toggle("CounterweightEnabled", "10 kg clamped counterweight", "Ballast", true),
    };
}

std::vector<ModularControlDescriptor> BarnDoorFresnelControls()
{
    return {
        Scalar("PivotHeight", "Trunnion height above stand", "Mount", "m", 0.30, 0.42, 0.340, 0.01),
        Scalar("HeadTiltDeg", "Head tilt (positive = down)", "Aim", "deg", -30.0, 40.0, 0.0, 1.0),
        Scalar("SpotFlood", "Spot / flood carriage", "Optics", "", 0.0, 1.0, 0.45, 0.05),
        Toggle("LampLit", "HMI arc ignited", "Optics", true),
        Toggle("BarnDoorsEnabled", "4-leaf barn doors", "Barn Doors", true),
        Scalar("BarnDoorOpenDeg", "Leaf opening angle", "Barn Doors", "deg", 0.0, 75.0, 32.0, 2.0, ModularVisibilityRule::Equals, "BarnDoorsEnabled", 1.0),
        Scalar("BarnDoorRollDeg", "Accessory collar roll", "Barn Doors", "deg", -45.0, 45.0, 0.0, 5.0, ModularVisibilityRule::Equals, "BarnDoorsEnabled", 1.0),
    };
}

std::vector<ModularControlDescriptor> LedRimPanelControls()
{
    return {
        Scalar("PivotHeight", "Trunnion height above stand", "Mount", "m", 0.44, 0.56, 0.480, 0.01),
        Scalar("HeadTiltDeg", "Head tilt (positive = down)", "Aim", "deg", -25.0, 40.0, 0.0, 1.0),
        Toggle("LampLit", "RGBWW array powered", "Optics", true),
        Toggle("HoneycombEnabled", "45 mm eggcrate louver", "Modifiers", true),
        Toggle("BarnDoorsEnabled", "4-leaf panel barn doors", "Modifiers", false),
        Scalar("BarnDoorOpenDeg", "Leaf opening angle", "Modifiers", "deg", 0.0, 75.0, 30.0, 2.0, ModularVisibilityRule::Equals, "BarnDoorsEnabled", 1.0),
    };
}

} // namespace Frontier::Workspaces::Sketcher::StudioLighting
