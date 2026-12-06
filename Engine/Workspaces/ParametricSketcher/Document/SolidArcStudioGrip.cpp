/*============================================================================================================================================
                                                    SOLIDARCStudioGrip.CPP
============================================================================================================================================*/
// 🎬 Phase F2 ground-up Studio.* generators:
//    Studio.CobSpotlight · Studio.CStandGripKit · Studio.Sandbag · Studio.CycloramaCove

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcStudioGrip.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcJointDetail.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcStudioLighting.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcStudioPalette.h"

#include <algorithm>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <string>
#include <vector>

namespace Frontier::Workspaces::Sketcher::StudioGrip
{

using namespace GeometrySpace::Parametric;
using namespace JointDetail;
using namespace ModularSchema;

namespace
{

inline void MarkStage(const char* Label) noexcept
{
    static std::chrono::steady_clock::time_point Last = std::chrono::steady_clock::now();
    if (std::getenv("FRONTIER_VERBOSE_TIMING") == nullptr) { Last = std::chrono::steady_clock::now(); return; }
    const auto Now = std::chrono::steady_clock::now();
    const double Ms = std::chrono::duration<double, std::milli>(Now - Last).count();
    std::fprintf(stderr, "  [stage] %-28s +%.1f ms\n", Label, Ms);
    std::fflush(stderr);
    Last = Now;
}

struct HeadFrame
{
    Vector3 Pivot {};
    Vector3 Fwd   { 0.0, -1.0, 0.0 };
    Vector3 Up    { 0.0, 0.0, 1.0 };

    [[nodiscard]] Vector3 At(double X, double S, double H) const noexcept
    {
        return Pivot + Vector3{ X, 0.0, 0.0 } + Fwd * S + Up * H;
    }
    [[nodiscard]] Vector3 Rad(double Theta) const noexcept
    {
        return Vector3{ std::cos(Theta), 0.0, 0.0 } + Up * std::sin(Theta);
    }
};

// 3-wing cast T-handle knob threaded onto a horizontal stud (used on C-stand grip heads & turtle base lock).
void AddTHandleKnob(
    SolidArcCadAccumulator& Acc, const std::string& Tag, Vector3 SeatPoint, Vector3 OutwardAxis, Vector3 SpanHint,
    double KnobR = 0.016, double KnobH = 0.011)
{
    const Vector3 Axis   = Normalize(OutwardAxis);
    const Vector3 Ears   = Normalize(SpanHint - Axis * Dot(SpanHint, Axis));
    const Vector3 Across = Normalize(Cross(Axis, Ears));
    WeldmentBuilder Knob(Acc, Tag, "GlossBlackPlastic", "ControlAccent");
    Knob.Revolve("TKnobHub", SeatPoint, Axis,
                 { { 0.0, 0.0 }, { 0.56 * KnobR, 0.0 }, { 0.56 * KnobR, 0.85 * KnobH }, { 0.38 * KnobR, KnobH }, { 0.0, KnobH } });
    const Vector3 WingCtr = SeatPoint + Axis * (0.52 * KnobH);
    const double  Reach   = 1.85 * KnobR, TipR = 0.26 * KnobR;
    for (int W = 0; W < 3; ++W)
    {
        const double  A = PiConstant * double(W) / 3.0;
        const Vector3 D = Ears * std::cos(A) + Across * std::sin(A);
        Knob.Member(IndexedTag("TWing", W).c_str(), WingCtr - D * Reach, WingCtr + D * Reach,
                    0.48 * KnobR, 0.56 * KnobH, Axis, 0.0);
        for (int S = -1; S <= 1; S += 2)
        {
            std::vector<Vector2> Sph {};
            for (int K = 0; K <= 6; ++K)
            {
                const double Phi = -HalfPiConstant + PiConstant * (double(K) / 6.0);
                Sph.push_back({ TipR * std::cos(Phi), TipR * std::sin(Phi) });
            }
            Knob.Revolve(IndexedTag(S > 0 ? "TTipP" : "TTipM", W).c_str(),
                         WingCtr + D * (double(S) * (Reach - 0.85 * TipR)), Axis, Sph);
        }
    }
    Knob.CutBore("TKnobThreadInsert", SeatPoint - Axis * CutOverrun, SeatPoint + Axis * (0.45 * KnobH), 0.0032);
    Knob.Finish(BlendProfile::Fillet, 0.0006, 0.004);
}

// Shouldered pinch collar sitting ON TOP of a lower tube end face (LowerOuterR) around a sliding upper riser (UpperR).
void AddShoulderedRiserClamp(
    SolidArcCadAccumulator& Acc, const std::string& Tag, Vector3 SeatZ, Vector3 EarDir,
    double UpperR, double LowerOuterR, double Height)
{
    const Vector3 Axis { 0.0, 0.0, 1.0 };
    const Vector3 Ears = Normalize(EarDir);
    const Vector3 BoltAxis = Normalize(Cross(Axis, Ears));
    const double  Ri   = UpperR + 0.0002;
    const double  Ro   = std::max(LowerOuterR + 0.0015, UpperR + 0.0055);
    const double  Slit = 0.0022, EarT = 0.0065;
    WeldmentBuilder Clamp(Acc, Tag + "PinchClampCollar", "GunmetalAnodized", "BodyAnodized");
    Clamp.Ring("CollarBand", SeatZ, Axis, Ri, Ro, 0.0, Height);
    const double EarRoot = 0.5 * (Ri + Ro);
    for (int S = -1; S <= 1; S += 2)
    {
        const double V0 = (S > 0) ? (0.5 * Slit) : -(0.5 * Slit + EarT);
        const OrthonormalBasis Eb = ConstructCustomBasis(SeatZ + Ears * EarRoot, Ears, BoltAxis);
        Clamp.BoxOn(S > 0 ? "PinchEarP" : "PinchEarM", Eb, 0.5 * (Ro + 0.008 - EarRoot), V0 + 0.5 * EarT,
                    (Ro + 0.008 - EarRoot) + 0.002, EarT, Height, 0.0015);
    }
    Clamp.CutBox("CollarSlit", ConstructCustomBasis(SeatZ - Axis * CutOverrun, Ears, BoltAxis),
                 0.5 * (Ro + 0.014) - EarRoot, 0.0, Ro + 0.016, Slit, Height + 2.0 * CutOverrun, 0.0);
    const Vector3 BoltC = SeatZ + Ears * (Ro + 0.004) + Axis * (0.5 * Height);
    Clamp.CutBore("PinchBoltBore", BoltC - BoltAxis * (EarT + 0.008), BoltC + BoltAxis * (EarT + 0.008), 0.0032);
    Clamp.Finish(BlendProfile::Chamfer, 0.0005, 0.004);
    AddHexBoltAssembly(Acc, Tag + "PinchBolt", BoltC - BoltAxis * (0.5 * Slit + EarT), BoltAxis,
                       2.0 * EarT + Slit, 0.0060, "Hardware", "CncAluminium", false);
    AddTHandleKnob(Acc, Tag + "TKnob", BoltC + BoltAxis * (0.5 * Slit + EarT), BoltAxis, Ears, 0.013, 0.010);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  1. STUDIO.COBSPOTLIGHT
//------------------------------------------------------------------------------------------------------------------------

void BuildCobSpotlight(SolidArcCadAccumulator& Acc, const CobSpotlightOptions& OptIn)
{
    CobSpotlightOptions Opt = OptIn;
    Opt.HeadTiltDeg  = std::clamp(Opt.HeadTiltDeg, -35.0, 55.0);
    Opt.BeamAngleDeg = std::clamp(Opt.BeamAngleDeg, 20.0, 55.0);
    Opt.ReflectorStyle = std::clamp(Opt.ReflectorStyle, 0, 3);
    if (Opt.ReflectorStyle == 2) Opt.UmbrellaShaft = false; // spot Fresnel barrel/optic occupy H=-0.066 chin axis

    const double A = Opt.HeadTiltDeg * double(Frontier::Constants::DegToRad);
    HeadFrame HF {};
    HF.Pivot = { 0.0, 0.0, Opt.PivotZ };
    HF.Fwd   = StudioLighting::RotateAroundX({ 0.0, -1.0, 0.0 }, { 0.0, 0.0, 0.0 }, A);
    HF.Up    = StudioLighting::RotateAroundX({ 0.0, 0.0, 1.0 }, { 0.0, 0.0, 0.0 }, A);
    const Vector3 Fwd = HF.Fwd, UpH = HF.Up;

    // ── Stationary stirrup yoke + junior spigot pin + rosette tilt locks (AutoSpace stationary-caption contract) ──
    constexpr double ArmX = 0.118, ArmW = 0.018;
    StudioLighting::AddStirrupYoke(Acc, "Cob", { 0.0, 0.0, 0.0 }, ArmX, ArmW, 0.032, Opt.PivotZ, 0.056, 0.022, 0.020, 0.0122);
    StudioLighting::AddJuniorSpigotPin(Acc, "Cob", { 0.0, 0.0, 0.0 });
    for (int S = -1; S <= 1; S += 2)
        StudioLighting::AddYokeTiltLock(Acc, "Cob", HF.Pivot, S, 0.130, 0.109, 0.100, 0.020, 0.028);

    // ── Tilting die-cast COB monolight lamp housing (single hollow-front meridian + radial fins + trunnions) ──
    WeldmentBuilder Housing(Acc, "CobMonolightLampHousing", "GunmetalAnodized", "BodyAnodized");
    Housing.Revolve("CobBarrelMeridian", HF.At(0.0, -0.130, 0.0), Fwd,
                    { { 0.000, 0.000 }, { 0.068, 0.000 }, { 0.078, 0.008 }, { 0.078, 0.032 },
                      { 0.086, 0.036 }, { 0.086, 0.174 }, { 0.056, 0.178 }, { 0.056, 0.205 },
                      { 0.048, 0.205 }, { 0.048, 0.152 }, { 0.000, 0.152 } }); // S in [-0.130, +0.075]; COB shelf S=+0.022
    for (int S = -1; S <= 1; S += 2)
    {
        Housing.RoundBar(S > 0 ? "CobTrunnionBossR" : "CobTrunnionBossL",
                         HF.At(double(S) * 0.078, 0.0, 0.0), HF.At(double(S) * 0.100, 0.0, 0.0), 0.016);
    }
    for (int F = 0; F < 8; ++F)
    {
        const Vector3 R = HF.Rad(TwoPiConstant * double(F) / 8.0 + 0.3927);
        if (R.Z > 0.92) continue; // leave crown clear for carry-handle pads
        Housing.Member(IndexedTag("CobCoolingFin", F).c_str(),
                       HF.At(0.0, -0.062, 0.0) + R * 0.082, HF.At(0.0, -0.062, 0.0) + R * 0.0972,
                       0.0030, 0.056, Fwd, 0.0);
    }
    for (double Sh : { -0.080, 0.010 })
    {
        Housing.BoxOn("CobHandleFootPad", ConstructCustomBasis(HF.At(0.0, Sh, 0.080), { 1.0, 0.0, 0.0 }, Fwd * -1.0),
                      0.0, 0.0, 0.044, 0.026, 0.010, 0.004); // X x (-Fwd) = +Up: H in [0.080, 0.090]
        for (double Sx : { -0.0155, +0.0155 })
            Housing.CutBore("CobHandleBoltClearBore", HF.At(Sx, Sh, 0.094), HF.At(Sx, Sh, 0.078), 0.0027);
    }
    for (int L = 0; L < 3; ++L)
    {
        const Vector3 R = HF.Rad(HalfPiConstant + TwoPiConstant * (double(L) + 0.5) / 3.0);
        Housing.CutBore("CobSpeedringScrewBore", HF.At(0.0, 0.070, 0.0) + R * 0.055, HF.At(0.0, 0.077, 0.0) + R * 0.055, 0.0022);
    }
    Housing.CutBore("CobTrunnionLineBore", HF.At(-0.106, 0.0, 0.0), HF.At(+0.106, 0.0, 0.0), 0.0122);
    Housing.CutBore("CobRearFanPocket", HF.At(0.0, -0.132, 0.0), HF.At(0.0, -0.1245, 0.0), 0.056);
    Housing.RoundBar("CobUmbrellaThumbBoss", HF.At(0.0, -0.020, -0.078), HF.At(0.0, -0.020, -0.092), 0.0085);
    Housing.CutBore("CobUmbrellaChannel", HF.At(0.0, -0.060, -0.066), HF.At(0.0, 0.086, -0.066), 0.0043);
    Housing.CutBore("CobUmbrellaThumbBore", HF.At(0.0, -0.020, -0.094), HF.At(0.0, -0.020, -0.060), 0.0032);
    Housing.Finish();

    // ── Carry handle seated on crown pads (face-to-face + M5 bolts) + rubber grip rod ──
    WeldmentBuilder Handle(Acc, "CobTopCarryHandleBracket", "CncAluminium", "BracketSteel");
    for (double Sh : { -0.080, 0.010 })
    {
        Handle.Member("CarryHandleStanchion", HF.At(0.0, Sh, 0.090), HF.At(0.0, Sh, 0.128),
                      0.016, 0.008, Fwd, 0.0015);
        for (int Bi = 0; Bi < 2; ++Bi)
            AddHexBoltAssembly(Acc, IndexedTag(Sh < 0.0 ? "CobHandleBoltRear" : "CobHandleBoltFront", Bi + 1),
                               HF.At(Bi == 0 ? -0.0155 : +0.0155, Sh, 0.090), -UpH, 0.009, 0.005,
                               "Hardware", "CncAluminium", false);
    }
    Handle.Member("CarryHandleTopBar", HF.At(0.0, -0.088, 0.126), HF.At(0.0, 0.018, 0.126), 0.012, 0.010, UpH, 0.003);
    Handle.Finish(BlendProfile::Chamfer, 0.0006, 0.006);
    WeldmentBuilder GripRod(Acc, "CobCarryHandleGripRod", "VulcanRubber", "RubberGrip");
    GripRod.RoundBar("HandleGripSleeve", HF.At(0.0, -0.058, 0.126), HF.At(0.0, -0.010, 0.126), 0.0082);
    GripRod.Finish(BlendProfile::Fillet, 0.0015, 0.004);

    // ── Rear fan grille inside Ø112 pocket + centre M4 screw ──
    WeldmentBuilder Grille(Acc, "CobRearFanGrilleGuard", "CncAluminium", "MachinedAlu");
    Grille.Ring("FanGrilleRim", HF.At(0.0, -0.1288, 0.0), Fwd, 0.050, 0.0545, 0.0, 0.0022);
    Grille.Ring("FanGrilleHub", HF.At(0.0, -0.1288, 0.0), Fwd, 0.0034, 0.011, 0.0, 0.0022);
    for (int Sp = 0; Sp < 6; ++Sp)
    {
        const Vector3 R = HF.Rad(TwoPiConstant * double(Sp) / 6.0);
        Grille.Member(IndexedTag("FanSpoke", Sp).c_str(), HF.At(0.0, -0.1277, 0.0) + R * 0.009,
                      HF.At(0.0, -0.1277, 0.0) + R * 0.052, 0.0024, 0.0020, Fwd, 0.0);
    }
    Grille.Finish();
    AddHexBoltAssembly(Acc, "CobFanGrilleScrew", HF.At(0.0, -0.1288, 0.0), Fwd, 0.005, 0.004, "Hardware", "CncAluminium", false);

    // ── COB phosphor emitter + reflector cup + protective optic dome ──
    WeldmentBuilder Cob(Acc, "CobLedPhosphorEmitter", "SatinPlastic", Opt.LampLit ? "LampEmissive" : "OpticGlass");
    Cob.Revolve("CobChipDisk", HF.At(0.0, 0.0220, 0.0), Fwd, { { 0.0, 0.0 }, { 0.019, 0.0 }, { 0.019, 0.0018 }, { 0.0, 0.0018 } });
    Cob.Finish();

    WeldmentBuilder Cup(Acc, "CobChipReflectorCup", "BrushedSteel", "ReflectorSilver");
    Cup.Revolve("CobCupCone", HF.At(0.0, 0.0220, 0.0), Fwd,
                { { 0.0195, 0.0000 }, { 0.0300, 0.0000 }, { 0.0320, 0.0045 }, { 0.0304, 0.0045 }, { 0.0195, 0.0014 } });
    Cup.Finish();

    WeldmentBuilder Dome(Acc, "CobProtectiveOpticDome", "SatinPlastic", "OpticGlass");
    Dome.Revolve("CobGlassDome", HF.At(0.0, 0.0265, 0.0), Fwd,
                 { { 0.0296, 0.0000 }, { 0.0312, 0.0000 }, { 0.0312, 0.0030 }, { 0.0265, 0.0140 }, { 0.0160, 0.0220 }, { 0.0000, 0.0250 },
                   { 0.0000, 0.0236 }, { 0.0152, 0.0207 }, { 0.0250, 0.0130 }, { 0.0296, 0.0030 } }); // base annulus [0.0296,0.0312] seats on cup rim [0.0304,0.0320]
    Dome.Finish();

    // ── Bowens S-type bayonet speedring seated on front throat S = +0.075 ──
    WeldmentBuilder Ring(Acc, "CobBowensSpeedring", "CncAluminium", "BracketSteel");
    Ring.Ring("BowensFlangeRing", HF.At(0.0, 0.0752, 0.0), Fwd, 0.0485, 0.0635, 0.0, 0.0078);
    for (int L = 0; L < 3; ++L)
    {
        const double  Aa = HalfPiConstant + TwoPiConstant * double(L) / 3.0;
        const Vector3 R = HF.Rad(Aa);
        Ring.Member(IndexedTag("BowensBayonetLug", L + 1).c_str(),
                    HF.At(0.0, 0.0818, 0.0) + R * 0.060, HF.At(0.0, 0.0818, 0.0) + R * 0.0695,
                    0.018, 0.0032, Fwd, 0.0006);
    }
    Ring.BoxOn("BowensLatchBlock", ConstructCustomBasis(HF.At(0.0, 0.079, 0.058), { 1.0, 0.0, 0.0 }, Fwd * -1.0),
               0.0, 0.0, 0.020, 0.014, 0.016, 0.002); // +Up: H in [0.058, 0.074], embeds 5.5 mm into flange R=0.0635
    Ring.CutBore("BowensLatchPlungerBore", HF.At(0.0, 0.079, 0.066), HF.At(0.0, 0.079, 0.076), 0.0032);
    Ring.CutBore("BowensUmbrellaPass", HF.At(0.0, 0.070, -0.066), HF.At(0.0, 0.088, -0.066), 0.0044);
    for (int L = 0; L < 3; ++L)
    {
        const Vector3 R = HF.Rad(HalfPiConstant + TwoPiConstant * (double(L) + 0.5) / 3.0);
        Ring.CutBore("SpeedringScrewThrough",     HF.At(0.0, 0.073, 0.0) + R * 0.055, HF.At(0.0, 0.085, 0.0) + R * 0.055, 0.0022);
        Ring.CutBore("SpeedringScrewCounterbore", HF.At(0.0, 0.0800, 0.0) + R * 0.055, HF.At(0.0, 0.085, 0.0) + R * 0.055, 0.0042);
    }
    Ring.Finish(BlendProfile::Chamfer, 0.0004, 0.004);
    AddScallopedKnob(Acc, "CobBowensReleaseButton", HF.At(0.0, 0.079, 0.0742), UpH, 0.0065, 0.008, "ControlAccent", "GlossBlackPlastic");
    for (int L = 0; L < 3; ++L)
    {
        const Vector3 R = HF.Rad(HalfPiConstant + TwoPiConstant * (double(L) + 0.5) / 3.0);
        AddHexBoltAssembly(Acc, IndexedTag("CobSpeedringScrew", L + 1),
                           HF.At(0.0, 0.0802, 0.0) + R * 0.055, -Fwd, 0.008, 0.004, "Hardware", "CncAluminium", false); // head recessed below S=0.0830
    }

    // ── Interchangeable front reflector / Fresnel / snoot (necks clear speedring bore R=0.0485) ──
    if (Opt.ReflectorStyle == 1)
    {
        WeldmentBuilder Dish(Acc, "CobReflectorDishShell", "BrushedSteel", "ReflectorSilver");
        Dish.Revolve("SevenInchDishMeridian", HF.At(0.0, 0.0753, 0.0), Fwd,
                     { { 0.0460, 0.0000 }, { 0.0478, 0.0000 }, { 0.0478, 0.0083 }, { 0.0688, 0.0083 }, { 0.0688, 0.0115 },
                       { 0.0478, 0.0115 }, { 0.0478, 0.0145 }, { 0.0660, 0.0175 },
                       { 0.0960, 0.1280 }, { 0.0980, 0.1300 }, { 0.0945, 0.1300 }, { 0.0645, 0.0190 },
                       { 0.0460, 0.0160 } }); // bayonet flange S in [0.0836, 0.0868], 0.2 mm behind lugs (front 0.0834)
        Dish.CutBore("DishUmbrellaSlot", HF.At(0.0, 0.074, -0.066), HF.At(0.0, 0.090, -0.066), 0.0045);
        Dish.Finish();
    }
    else if (Opt.ReflectorStyle == 2)
    {
        WeldmentBuilder Barrel(Acc, "CobFresnelAttachmentBarrel", "GunmetalAnodized", "BodyAnodized");
        const double LensS = 0.135 + ((Opt.BeamAngleDeg - 20.0) / 35.0) * 0.065;
        Barrel.Revolve("SpotFresnelBarrelMeridian", HF.At(0.0, 0.0753, 0.0), Fwd,
                       { { 0.0330, 0.0400 }, { 0.0460, 0.0000 }, { 0.0478, 0.0000 }, { 0.0478, 0.0083 },
                         { 0.0688, 0.0083 }, { 0.0688, 0.0115 }, { 0.0478, 0.0115 }, { 0.0478, 0.0145 },
                         { 0.0820, 0.0175 }, { 0.0820, 0.1550 }, { 0.0860, 0.1570 }, { 0.0860, 0.1620 },
                         { 0.0760, 0.1620 }, { 0.0760, 0.0400 } });
        Barrel.Ring("FresnelLensSeatRing", HF.At(0.0, LensS - 0.0024, 0.0), Fwd, 0.0700, 0.0790, 0.0, 0.0024);
        Barrel.RoundBar("FresnelFocusRackBoss", HF.At(0.078, 0.130, 0.0), HF.At(0.094, 0.130, 0.0), 0.009);
        Barrel.CutBore("FresnelFocusKnobBore", HF.At(0.096, 0.130, 0.0), HF.At(0.074, 0.130, 0.0), 0.0032);
        Barrel.CutBore("FresnelUmbrellaSlot", HF.At(0.0, 0.074, -0.066), HF.At(0.0, 0.090, -0.066), 0.0045);
        Barrel.Finish();

        WeldmentBuilder Lens(Acc, "CobSpotFresnelOptic", "SatinPlastic", "OpticGlass");
        Lens.Revolve("SteppedFresnelLens", HF.At(0.0, LensS, 0.0), Fwd,
                     { { 0.0000, 0.000 }, { 0.0748, 0.000 }, { 0.0748, 0.006 },
                       { 0.0580, 0.008 }, { 0.0440, 0.011 }, { 0.0280, 0.013 }, { 0.0000, 0.015 } }); // back face flush on LensS seat
        Lens.Finish();
        AddScallopedKnob(Acc, "CobFresnelFocusKnob", HF.At(0.0940, 0.130, 0.0), { 1.0, 0.0, 0.0 }, 0.013, 0.010, "ControlAccent", "GlossBlackPlastic");
    }
    else if (Opt.ReflectorStyle == 3)
    {
        WeldmentBuilder Snoot(Acc, "CobSnootBarrel", "GunmetalAnodized", "BodyAnodized");
        Snoot.Revolve("SnootMeridian", HF.At(0.0, 0.0753, 0.0), Fwd,
                      { { 0.0460, 0.0000 }, { 0.0478, 0.0000 }, { 0.0478, 0.0083 }, { 0.0688, 0.0083 }, { 0.0688, 0.0115 },
                        { 0.0478, 0.0115 }, { 0.0478, 0.0145 }, { 0.0620, 0.0175 },
                        { 0.0620, 0.1680 }, { 0.0595, 0.1680 }, { 0.0595, 0.1557 }, { 0.0570, 0.1557 },
                        { 0.0570, 0.1537 }, { 0.0595, 0.1537 }, { 0.0595, 0.0190 }, { 0.0460, 0.0160 } }); // internal grid ledge front S=0.2310
        Snoot.CutBore("SnootUmbrellaSlot", HF.At(0.0, 0.074, -0.066), HF.At(0.0, 0.090, -0.066), 0.0045);
        Snoot.Finish(BlendProfile::Chamfer, 0.0005, 0.010);
        WeldmentBuilder Grid(Acc, "CobSnootHoneycombGrid", "GunmetalAnodized", "DuvetyneBlack");
        for (int K = -3; K <= 3; ++K)
        {
            const double Off = double(K) * 0.0165;
            const double Chord = 2.0 * std::sqrt(std::max(0.0, 0.0574 * 0.0574 - Off * Off));
            Grid.Member(IndexedTag("SnootGridX", K + 4).c_str(),
                        HF.At(-0.5 * Chord, 0.236, Off), HF.At(+0.5 * Chord, 0.236, Off), 0.0012, 0.010, Fwd, 0.0);
            Grid.Member(IndexedTag("SnootGridY", K + 4).c_str(),
                        HF.At(Off, 0.236, -0.5 * Chord), HF.At(Off, 0.236, +0.5 * Chord), 0.0012, 0.008, Fwd, 0.0);
        }
        Grid.Finish();
    }

    // ── Umbrella thumbscrew + optional chromed shaft through chin channel ──
    AddScallopedKnob(Acc, "CobUmbrellaChannelKnob", HF.At(0.0, -0.020, -0.0920), -UpH, 0.011, 0.009, "Hardware", "CncAluminium");
    if (Opt.UmbrellaShaft)
    {
        WeldmentBuilder Shaft(Acc, "CobUmbrellaShaftRod", "ClassAChrome", "Hardware");
        Shaft.RoundBar("UmbrellaShaft", HF.At(0.0, -0.036, -0.066), HF.At(0.0, 0.360, -0.066), 0.0040);
        Shaft.Finish(BlendProfile::Chamfer, 0.0004, 0.003);
    }

    // ── Stationary rear DMX controller pack on yoke crossbar tabs (face-to-face, clear of junior socket ±0.042) ──
    WeldmentBuilder Tabs(Acc, "CobDmxControllerBracketTabs", "GunmetalAnodized", "BracketSteel");
    for (double Sx : { -0.054, +0.054 })
        Tabs.BoxOn("DmxMountTab", ConstructBasisXY({ Sx, 0.019, 0.046 }), 0.0, 0.0, 0.016, 0.006, 0.040, 0.0015);
    // Tabs span Z in [0.026, 0.066], Y in [0.016, 0.022]: front flush on yoke crossbar back (Y=0.016, Z in [0.045,0.067]).
    Tabs.Finish();

    WeldmentBuilder Dmx(Acc, "CobDmxControllerModule", "GunmetalAnodized", "BodyAnodized");
    Dmx.BoxOn("DmxShell", ConstructCustomBasis({ 0.0, 0.0220, 0.047 }, { -1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 }),
              0.0, 0.0, 0.132, 0.070, 0.0482, 0.006); // (-X) x Z = +Y: Y in [0.0220, 0.0702], Z in [0.012, 0.082] (clears spigot flange Z<=0.010)
    Dmx.CutBox("DmxOledPocket", ConstructCustomBasis({ -0.022, 0.0712, 0.052 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 }),
               0.0, 0.0, 0.058, 0.030, 0.0035, 0.003); // cuts Y in [0.0677, 0.0712] -> floor at 0.0677
    Dmx.CutBore("DmxEncoderClear", { 0.044, 0.066, 0.052 }, { 0.044, 0.072, 0.052 }, 0.0092);
    Dmx.CutBore("DmxLoomGlandBore", { 0.052, 0.048, 0.009 }, { 0.052, 0.048, 0.021 }, 0.0041);
    Dmx.CutBore("DmxPowerSocketBore", { -0.035, 0.066, 0.022 }, { -0.035, 0.072, 0.022 }, 0.0057);
    Dmx.CutBore("DmxXlrSocketBore", { 0.005, 0.066, 0.022 }, { 0.005, 0.072, 0.022 }, 0.0057);
    Dmx.Finish(BlendProfile::Chamfer, 0.0008, 0.008);

    WeldmentBuilder Oled(Acc, "CobDmxControllerOled", "SteelBlue", "MonitorGlass");
    Oled.BoxOn("DmxOledGlass", ConstructCustomBasis({ -0.022, 0.0691, 0.052 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 }),
               0.0, 0.0, 0.052, 0.024, 0.0012, 0.006); // concentric R=3+3=6 mm corners, 0.2 mm adhesive gap
    Oled.Finish();
    AddScallopedKnob(Acc, "CobDmxControllerEncoderKnob", { 0.044, 0.0702, 0.052 }, { 0.0, 1.0, 0.0 }, 0.0085, 0.010, "ControlAccent", "GlossBlackPlastic");

    for (int P = 0; P < 2; ++P)
    {
        WeldmentBuilder Sock(Acc, P == 0 ? "CobDmxControllerPowerConSocket" : "CobDmxControllerXlrSocket",
                             "GlossBlackPlastic", "RubberGrip");
        Sock.Ring(P == 0 ? "PowerConFlange" : "XlrFlange", { P == 0 ? -0.035 : 0.005, 0.0702, 0.022 }, { 0.0, 1.0, 0.0 },
                  0.0055, 0.0105, 0.0, 0.0035);
        Sock.Finish(BlendProfile::Chamfer, 0.0003, 0.002);
    }

    const double ZConn = Opt.PivotZ - 0.070;
    WeldmentBuilder Conn(Acc, "CobYokeHeadCableConnector", "GunmetalAnodized", "BracketSteel");
    Conn.RoundBar("YokeConnectorFlange", { 0.1270, 0.0, ZConn }, { 0.1310, 0.0, ZConn }, 0.0115); // flush on yoke arm X=0.127
    Conn.RoundBar("YokeConnectorBody",   { 0.1300, 0.0, ZConn }, { 0.1360, 0.0, ZConn }, 0.0085);
    Conn.RoundBar("YokeConnectorExit",   { 0.1330, 0.0, ZConn }, { 0.1330, 0.0110, ZConn }, 0.0060);
    Conn.CutBore("YokeConnectorGlandBore", { 0.1330, 0.004, ZConn }, { 0.1330, 0.013, ZConn }, 0.0041);
    Conn.Finish(BlendProfile::Chamfer, 0.0005, 0.003);
    WeldmentBuilder Loom(Acc, "CobDmxControllerCableLoom", "VulcanRubber", "CableBlack");
    Loom.RoundBar("CobLoomDrop",   { 0.052, 0.048, 0.018 },                  { 0.098, 0.034, 0.0060 }, 0.0038);
    Loom.RoundBar("CobLoomSwing",  { 0.098, 0.034, 0.0060 },                 { 0.133, 0.034, 0.030 },   0.0038);
    Loom.RoundBar("CobLoomRise",   { 0.133, 0.034, 0.030 },                  { 0.133, 0.034, ZConn },    0.0038);
    Loom.RoundBar("CobLoomEntry",  { 0.133, 0.034, ZConn },                  { 0.133, 0.008, ZConn },    0.0038);
    Loom.Finish();
}

//------------------------------------------------------------------------------------------------------------------------
//                                                 2. STUDIO.CSTANDGRIPKIT
//------------------------------------------------------------------------------------------------------------------------

void BuildCStandGripKit(SolidArcCadAccumulator& Acc, const CStandGripKitOptions& OptIn)
{
    CStandGripKitOptions Opt = OptIn;
    const double TopZ   = std::clamp(Opt.StandHeight, 1.60, 3.20);
    const double Spread = std::clamp(Opt.LegSpreadRadius, 0.32, 0.56);
    const double BaseYaw = Opt.TurtleYawDeg * double(Frontier::Constants::DegToRad);
    const double MidTop = std::max(1.48, TopZ - 0.42);
    const double Clamp1Z = 1.220, Clamp2Z = MidTop;

    // ── A. Turtle-base cast hub with 3 staggered nesting clevis stations + column socket ──
    MarkStage("CStand.Begin");
    WeldmentBuilder Hub(Acc, "CStandTurtleBaseHubWeldment", "GunmetalAnodized", "BodyAnodized");
    Hub.Revolve("TurtleHubMeridian", { 0.0, 0.0, 0.078 }, { 0.0, 0.0, 1.0 },
                { { 0.000, 0.000 }, { 0.036, 0.000 }, { 0.036, 0.010 }, { 0.030, 0.016 },
                  { 0.030, 0.030 }, { 0.030, 0.046 }, { 0.026, 0.050 }, { 0.026, 0.072 }, { 0.000, 0.072 } });
    for (int K = 0; K < 3; ++K)
    {
        const double  Yaw = BaseYaw + TwoPiConstant * double(K) / 3.0;
        const Vector3 Rad { std::cos(Yaw), std::sin(Yaw), 0.0 };
        const Vector3 Tan { -std::sin(Yaw), std::cos(Yaw), 0.0 };
        const double  Zp  = 0.092 + double(K) * 0.018;
        const double  RootR = (K == 0) ? 0.025 : ((K == 1) ? 0.024 : 0.021);
        for (int S = -1; S <= 1; S += 2)
        {
            // Basis X = Rad, Y = Up -> Normal = Rad x Up = Tan. Ear root starts on -Tan side and extrudes +Tan.
            const double    T0 = (S > 0) ? (0.00525) : -(0.00525 + 0.0045);
            const OrthonormalBasis Eb = ConstructCustomBasis(Rad * (0.5 * (RootR + 0.052)) + Tan * T0 + Vector3{ 0.0, 0.0, Zp },
                                                             Rad, { 0.0, 0.0, 1.0 });
            Hub.BoxOn(IndexedTag("HubClevisEar", K * 2 + (S > 0 ? 2 : 1)).c_str(), Eb,
                      0.0, 0.0, 0.052 - RootR, 0.0115, 0.0045, 0.0012);
        }
        Hub.CutBore(IndexedTag("HubLegPinBore", K + 1).c_str(), Rad * 0.042 - Tan * 0.016 + Vector3{ 0.0, 0.0, Zp },
                    Rad * 0.042 + Tan * 0.016 + Vector3{ 0.0, 0.0, Zp }, 0.0032);
    }
    Hub.RoundBar("TurtleLockBoss", { 0.018, 0.0, 0.138 }, { 0.036, 0.0, 0.138 }, 0.0080);
    Hub.CutBore("TurtleColumnSocket", { 0.0, 0.0, 0.112 }, { 0.0, 0.0, 0.152 }, 0.0162);
    Hub.CutBore("TurtleLockThumbBore", { 0.010, 0.0, 0.138 }, { 0.038, 0.0, 0.138 }, 0.0032);
    Hub.Finish(BlendProfile::Chamfer, 0.0006, 0.006);
    AddScallopedKnob(Acc, "CStandTurtleBaseLockKnob", { 0.0362, 0.0, 0.138 }, { 1.0, 0.0, 0.0 }, 0.013, 0.011, "ControlAccent", "GlossBlackPlastic");

    MarkStage("CStand.Hub");
    // ── B. 3 staggered spring-steel nesting legs, shouldered pivot pins & Z=0 rubber ball feet ──
    for (int K = 0; K < 3; ++K)
    {
        const double  Yaw = BaseYaw + TwoPiConstant * double(K) / 3.0;
        const Vector3 Rad { std::cos(Yaw), std::sin(Yaw), 0.0 };
        const Vector3 Tan { -std::sin(Yaw), std::cos(Yaw), 0.0 };
        const Vector3 Up  { 0.0, 0.0, 1.0 };
        const double  Zp  = 0.092 + double(K) * 0.018;

        WeldmentBuilder Leg(Acc, IndexedTag("CStandTurtleLegWeldment", K + 1), "ClassAChrome", "BracketSteel");
        const OrthonormalBasis Tb = ConstructCustomBasis(Rad * 0.046 - Tan * 0.004 + Vector3{ 0.0, 0.0, Zp }, Rad, Up);
        Leg.BoxOn("LegClevisTang", Tb, 0.0, 0.0, 0.020, 0.0095, 0.0080, 0.0025); // |Tan|<=0.004 inside 0.0105 slot
        Leg.Member("LegSpringFlatBar", Rad * 0.050 + Vector3{ 0.0, 0.0, Zp },
                   Rad * (Spread + 0.003) + Vector3{ 0.0, 0.0, 0.024 }, 0.022, 0.0085, Up, 0.0);
        Leg.RoundBar("LegFootDropBoss", Rad * Spread + Vector3{ 0.0, 0.0, 0.0100 },
                     Rad * Spread + Vector3{ 0.0, 0.0, 0.036 }, 0.0100);
        Leg.CutBore("LegTangPinBore", Rad * 0.042 - Tan * 0.010 + Vector3{ 0.0, 0.0, Zp },
                    Rad * 0.042 + Tan * 0.010 + Vector3{ 0.0, 0.0, Zp }, 0.0032);
        Leg.Finish(BlendProfile::Chamfer, 0.0005, 0.008);

        StudioLighting::AddShoulderedPin(Acc, IndexedTag("CStandLegPivotPin", K + 1),
                                         Rad * 0.042 + Vector3{ 0.0, 0.0, Zp }, Tan, 0.0100, 0.0030);

        WeldmentBuilder Foot(Acc, IndexedTag("CStandRubberFootPad", K + 1), "VulcanRubber", "RubberGrip");
        Foot.Revolve("RubberFootProfile", Rad * Spread, Up,
                     { { 0.000, 0.000 }, { 0.022, 0.000 }, { 0.022, 0.0055 }, { 0.017, 0.0100 }, { 0.000, 0.0100 } });
        Foot.Finish(BlendProfile::Fillet, 0.0012, 0.005);
    }

    MarkStage("CStand.Legs");
    // ── C. 3-stage chrome column & telescoping risers with shouldered T-handle pinch collars ──
    WeldmentBuilder Lower(Acc, "CStandLowerChromeColumn", "ClassAChrome", "Hardware");
    Lower.Revolve("LowerColumnTube", { 0.0, 0.0, 0.114 }, { 0.0, 0.0, 1.0 },
                  { { 0.0132, 0.000 }, { 0.0160, 0.000 }, { 0.0160, Clamp1Z - 0.114 }, { 0.0132, Clamp1Z - 0.114 } });
    Lower.Finish(BlendProfile::Chamfer, 0.0004, 0.004);

    WeldmentBuilder Mid(Acc, "CStandMiddleChromeRiserTube", "ClassAChrome", "Hardware");
    Mid.Revolve("MiddleRiserTube", { 0.0, 0.0, Clamp1Z - 0.110 }, { 0.0, 0.0, 1.0 },
                { { 0.0102, 0.000 }, { 0.0128, 0.000 }, { 0.0128, Clamp2Z - (Clamp1Z - 0.110) }, { 0.0102, Clamp2Z - (Clamp1Z - 0.110) } });
    Mid.Finish(BlendProfile::Chamfer, 0.0003, 0.004);

    // Top riser terminates in a turned Ø15.8 mm baby pin reaching TopZ + 0.034 for the lower grip head.
    WeldmentBuilder TopR(Acc, "CStandTopChromeRiserTube", "ClassAChrome", "Hardware");
    TopR.Revolve("TopRiserAndBabyPin", { 0.0, 0.0, Clamp2Z - 0.100 }, { 0.0, 0.0, 1.0 },
                 { { 0.0000, 0.000 }, { 0.0100, 0.000 }, { 0.0100, TopZ - (Clamp2Z - 0.100) },
                   { 0.0079, TopZ + 0.002 - (Clamp2Z - 0.100) }, { 0.0079, TopZ + 0.0165 - (Clamp2Z - 0.100) },
                   { 0.0000, TopZ + 0.0165 - (Clamp2Z - 0.100) } });
    TopR.Finish(BlendProfile::Chamfer, 0.0003, 0.003);

    AddShoulderedRiserClamp(Acc, "CStandLowerKnuckle", { 0.0, 0.0, Clamp1Z }, { 1.0, 0.0, 0.0 }, 0.0128, 0.0160, 0.034);
    AddShoulderedRiserClamp(Acc, "CStandUpperKnuckle", { 0.0, 0.0, Clamp2Z }, { 0.0, 1.0, 0.0 }, 0.0100, 0.0128, 0.030);

    MarkStage("CStand.Columns");
    // ── D. 2.5" double gobo grip head on baby pin + 40" grip arm + end grip head + flag / cutter / silk ──
    if (!Opt.GripArmEnabled) return;

    const double YawA   = Opt.GripArmYawDeg * double(Frontier::Constants::DegToRad);
    const double PitchA = std::clamp(Opt.GripArmPitchDeg, -30.0, 45.0) * double(Frontier::Constants::DegToRad);
    const double ArmLen = std::clamp(Opt.GripArmLength, 0.50, 1.30);
    const Vector3 AH    { std::cos(YawA), std::sin(YawA), 0.0 };
    const Vector3 AT    { -std::sin(YawA), std::cos(YawA), 0.0 };
    const Vector3 Up    { 0.0, 0.0, 1.0 };
    const Vector3 ArmD  = Normalize(AH * std::cos(PitchA) + Up * std::sin(PitchA));
    const Vector3 ArmO  = AT * 0.026 + Vector3{ 0.0, 0.0, TopZ + 0.0252 };

    WeldmentBuilder LowHead(Acc, "CStandGripHeadLowerCasting", "CncAluminium", "BracketSteel");
    LowHead.Ring("LowerGoboDisc", { 0.0, 0.0, TopZ + 0.002 }, Up, 0.0000, 0.040, 0.0, 0.013); // solid then bored once
    LowHead.RoundBar("LowerGoboLockBoss", -AT * 0.030 + Vector3{ 0.0, 0.0, TopZ + 0.0095 },
                     -AT * 0.050 + Vector3{ 0.0, 0.0, TopZ + 0.0095 }, 0.0085);
    LowHead.CutBore("LowerGoboBabyPinBore", { 0.0, 0.0, TopZ + 0.001 }, { 0.0, 0.0, TopZ + 0.018 }, 0.0081);
    LowHead.CutBore("LowerGoboLockBore", -AT * 0.002 + Vector3{ 0.0, 0.0, TopZ + 0.0095 },
                    -AT * 0.052 + Vector3{ 0.0, 0.0, TopZ + 0.0095 }, 0.0032);
    LowHead.Finish(BlendProfile::Chamfer, 0.0006, 0.006);
    MarkStage("Gobo.LowHead");
    AddTHandleKnob(Acc, "CStandGripHeadLowerTKnob", -AT * 0.0502 + Vector3{ 0.0, 0.0, TopZ + 0.0095 }, AT * -1.0, AH, 0.015, 0.011);

    // Real 2.5" gobo layout: central vertical swivel stud at (0,0), grip-arm jaw offset to AT*0.026 (never crosses stud).
    WeldmentBuilder UpHead(Acc, "CStandGripHeadUpperCasting", "CncAluminium", "BracketSteel");
    UpHead.Ring("UpperGoboDisc", { 0.0, 0.0, TopZ + 0.0185 }, Up, 0.0032, 0.042, 0.0, 0.0135);
    UpHead.RoundBar("UpperGoboArmJawBoss", ArmO - AH * 0.020, ArmO + AH * 0.020, 0.0115);
    UpHead.RoundBar("UpperGoboArmLockBoss", ArmO + Up * 0.006, ArmO + Up * 0.022, 0.0075);
    UpHead.CutBore("UpperGoboArmBore", ArmO - AH * 0.024, ArmO + AH * 0.024, 0.0082);
    UpHead.CutBore("UpperGoboArmLockBore", ArmO + Up * 0.006, ArmO + Up * 0.024, 0.0032);
    MarkStage("Gobo.UpHeadBores");
    UpHead.Finish(BlendProfile::Chamfer, 0.0005, 0.006);
    MarkStage("Gobo.UpHeadFinish");
    WeldmentBuilder Fric(Acc, "CStandGripHeadFrictionDisc", "VulcanRubber", "RubberGrip");
    Fric.Ring("GoboFrictionWasher", { 0.0, 0.0, TopZ + 0.015 }, Up, 0.0033, 0.026, 0.0, 0.0035);
    Fric.Finish();
    WeldmentBuilder StudS(Acc, "CStandGripHeadClampStud", "CncAluminium", "Hardware");
    StudS.RoundBar("GoboSwivelStudShaft", { 0.0, 0.0, TopZ + 0.012 }, { 0.0, 0.0, TopZ + 0.0366 }, 0.0030);
    StudS.Finish(BlendProfile::Chamfer, 0.0003, 0.002);
    AddTHandleKnob(Acc, "CStandGripHeadSwivelTKnob", { 0.0, 0.0, TopZ + 0.0320 }, Up, AH, 0.016, 0.011);
    AddTHandleKnob(Acc, "CStandGripHeadArmLockTKnob", ArmO + Up * 0.0220, Up, AH, 0.012, 0.009);

    WeldmentBuilder Arm(Acc, "CStandGripArmBar", "ClassAChrome", "Hardware");
    const double ArmBack = 0.160;
    Arm.RoundBar("GripArmShaft", ArmO - ArmD * ArmBack, ArmO + ArmD * (ArmLen - ArmBack), 0.0080);
    Arm.Finish(BlendProfile::Chamfer, 0.0004, 0.004);
    MarkStage("Gobo.KnobsAndArm");

    // Fixed 2.5" end head welded near far end of grip arm; vertical bore accepts flag stud.
    const Vector3 EndC = ArmO + ArmD * (ArmLen - ArmBack - 0.030);
    WeldmentBuilder EndHead(Acc, "CStandGripArmEndHeadWeldment", "CncAluminium", "BracketSteel");
    // Separate arm collar and vertical flag barrel by 1.5 mm (joined only by the cast web): overlapping the two
    // cylinders directly makes the tilted collar's end-cap rim graze the gobo disc's top plane near 8–9° boom pitch.
    const Vector3 FlagAxis = EndC + AT * 0.036;
    EndHead.Ring("EndHeadArmCollar", EndC - ArmD * 0.016, ArmD, 0.0000, 0.0145, 0.0, 0.032);
    EndHead.Ring("EndHeadGoboDisc", FlagAxis + Up * 0.004, Up, 0.0000, 0.020, 0.0, 0.013);
    EndHead.Member("EndHeadOffsetWeb", EndC + Up * 0.0105, FlagAxis + Up * 0.0105, 0.014, 0.011, Up, 0.0); // Z +0.005..+0.016, 1 mm inside disc
    EndHead.RoundBar("EndHeadLockBoss", FlagAxis + AH * 0.016 + Up * 0.0105, FlagAxis + AH * 0.034 + Up * 0.0105, 0.0075);
    EndHead.CutBore("EndHeadArmBore", EndC - ArmD * 0.020, EndC + ArmD * 0.020, 0.0082);
    EndHead.CutBore("EndHeadVerticalBore", FlagAxis + Up * 0.002, FlagAxis + Up * 0.019, 0.0082);
    EndHead.CutBore("EndHeadLockBore", FlagAxis + Up * 0.0105, FlagAxis + AH * 0.036 + Up * 0.0105, 0.0032);
    MarkStage("Gobo.EndHeadBores");
    EndHead.Finish(BlendProfile::Chamfer, 0.0005, 0.006);
    MarkStage("Gobo.EndHeadFinish");
    AddTHandleKnob(Acc, "CStandGripArmEndHeadTKnob", FlagAxis + AH * 0.0342 + Up * 0.0105, AH, AT, 0.013, 0.010);
    MarkStage("Gobo.EndKnob");

    MarkStage("CStand.GoboAndArm");
    if (!Opt.FlagEnabled) { MarkStage("CStand.NoFlag"); return; }

    const int    Variant = std::clamp(Opt.FlagVariant, 0, 2);
    const double Fw      = (Variant == 0) ? 0.450 : 0.600;
    const double Fh      = (Variant == 0) ? 0.600 : 0.900;
    const double ZfBot   = FlagAxis.Z + 0.120;
    const Vector3 Fc     { FlagAxis.X, FlagAxis.Y, ZfBot + 0.5 * Fh };

    WeldmentBuilder Stud(Acc, "CStandGripFlagMountStud", "ClassAChrome", "Hardware");
    Stud.RoundBar("FlagVerticalStud", FlagAxis + Up * 0.006, Vector3{ FlagAxis.X, FlagAxis.Y, ZfBot + 0.034 }, 0.0080);
    Stud.Finish(BlendProfile::Chamfer, 0.0004, 0.003);

    // Welded Ø7 mm stainless frame with 3.5 mm corner overruns so rails fuse solidly at all 4 corners.
    WeldmentBuilder Frame(Acc, "CStandGripFlagFrameWeldment", "ClassAChrome", "Hardware");
    const double RailR = 0.0035;
    for (double Sz : { -1.0, +1.0 })
        Frame.RoundBar("FlagHorizontalRail", Fc - AT * (0.5 * Fw + RailR) + Up * (Sz * 0.5 * Fh),
                       Fc + AT * (0.5 * Fw + RailR) + Up * (Sz * 0.5 * Fh), RailR);
    for (double St : { -1.0, +1.0 })
        Frame.RoundBar("FlagVerticalRail", Fc + AT * (St * 0.5 * Fw) - Up * (0.5 * Fh - 0.001),
                       Fc + AT * (St * 0.5 * Fw) + Up * (0.5 * Fh - 0.001), 0.0030); // 3.0 mm into 3.5 mm host (strict hierarchy)
    Frame.RoundBar("FlagStudReceiverSleeve", Vector3{ FlagAxis.X, FlagAxis.Y, ZfBot - 0.004 },
                   Vector3{ FlagAxis.X, FlagAxis.Y, ZfBot + 0.042 }, 0.0106);
    Frame.CutBore("FlagStudReceiverBore", Vector3{ FlagAxis.X, FlagAxis.Y, ZfBot - 0.006 },
                  Vector3{ FlagAxis.X, FlagAxis.Y, ZfBot + 0.044 }, 0.0082);
    Frame.Finish();

    const char* ClothChannel = (Variant == 2) ? "BacklitSilk" : "DuvetyneBlack";
    WeldmentBuilder Cloth(Acc, Variant == 2 ? "CStandGripFlagSilkDiffuser" : "CStandGripFlagDuvetynePanel", "WovenFabric", ClothChannel);
    const OrthonormalBasis Cb = ConstructCustomBasis(Fc - AH * 0.0006, AT, Up); // AT x Up = +AH -> sheet spans AH in [-0.0006, +0.0006]
    Cloth.BoxOn("FlagClothSheet", Cb, 0.0, 0.0, Fw - 0.012, Fh - 0.012, 0.0012, 0.0);
    Cloth.Finish();

    int TabOrd = 0;
    for (double St : { -0.30, 0.0, +0.30 })
    {
        for (double Sz : { -1.0, +1.0 })
        {
            WeldmentBuilder Tab(Acc, IndexedTag("CStandGripFlagWebbingTab", ++TabOrd), "WovenFabric", "DuvetyneBlack");
            const Vector3 Tc = Fc + AT * (St * Fw) + Up * (Sz * 0.5 * Fh);
            Tab.Ring("WebbingWrap", Tc - AT * 0.009, AT, RailR + 0.0002, RailR + 0.0014, 0.0, 0.018);
            Tab.BoxOn("WebbingTail", ConstructCustomBasis(Tc + AH * 0.0006 - Up * (Sz * 0.007), AT, Up),
                      0.0, 0.0, 0.018, 0.016, 0.0010, 0.0); // AH in [0.0006, 0.0016] -> flush on cloth +AH face, zero penetration
            Tab.Finish();
        }
    }
    MarkStage("CStand.Flag");
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   3. STUDIO.SANDBAG
//------------------------------------------------------------------------------------------------------------------------

void BuildSandbag(SolidArcCadAccumulator& Acc, const SandbagOptions& OptIn)
{
    SandbagOptions Opt = OptIn;
    const int    MassIdx = std::clamp(Opt.FillMassIndex, 0, 3);
    const double HTable[4] = { 0.068, 0.086, 0.104, 0.122 };
    const double H    = HTable[MassIdx];
    const double Lift = std::clamp(Opt.SaddleLift, 0.0, 0.045);
    const double WY   = 0.200;
    const double ZSad = 0.62 * H + Lift;

    // One manifold Cordura saddle body: left + right flat-bottomed plump pouches + overlapping centre bridge.
    WeldmentBuilder Bag(Acc, "SandbagSaddlePouchWeldment", "WovenFabric", "SandbagCanvas");
    for (int S = -1; S <= 1; S += 2)
    {
        const double Xi = 0.066, Xo = 0.268; // inner & outer X stations (flat bottom on Z = 0)
        std::vector<Vector2> Prof {
            { double(S) * (Xi + 0.012), 0.000 },
            { double(S) * (Xo - 0.014), 0.000 },
            { double(S) * (Xo + 0.002), 0.018 },
            { double(S) * (Xo + 0.006), 0.55 * H },
            { double(S) * (Xo - 0.014), 0.86 * H },
            { double(S) * (Xo - 0.060), H },
            { double(S) * (Xi + 0.040), 0.94 * H + Lift },
            { double(S) * (Xi + 0.006), 0.78 * H + Lift },
            { double(S) * (Xi - 0.008), 0.45 * H + 0.5 * Lift },
            { double(S) * (Xi + 0.002), 0.016 }
        };
        if (S < 0) std::reverse(Prof.begin(), Prof.end());
        const OrthonormalBasis Pb = ConstructCustomBasis({ 0.0, 0.5 * WY, 0.0 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 }); // Normal = -Y
        Bag.Contour(S > 0 ? "RightPouchProfile" : "LeftPouchProfile", Pb, Prof, WY, 0.0);
    }
    Bag.BoxOn("CentreSaddleWeb", ConstructBasisXY({ 0.0, 0.0, ZSad - 0.004 }), 0.0, 0.0, 0.168, WY - 0.002, 0.008, 0.002);
    const double ZFlap = 0.952 * H + 0.45 * Lift;
    for (double Sx : { -0.170, +0.170 })
    {
        Bag.CutBox("FillerFlapFlatSeat", ConstructBasisXY({ Sx, 0.0, ZFlap + 0.020 }), 0.0, 0.0, 0.108, 0.034, 0.040 + CutOverrun, 0.0);
        Bag.CutBore("FillerPortThroat", { Sx + (Sx > 0.0 ? 0.034 : -0.034), 0.0, ZFlap + 0.004 },
                    { Sx + (Sx > 0.0 ? 0.034 : -0.034), 0.0, ZFlap - 0.016 }, 0.0045);
    }
    // Round only outer pouch front/back edges (|X| > 0.11), avoiding the pouch-bridge concave seams.
    for (int S = -1; S <= 1; S += 2)
    {
        Bag.Blend({ { S > 0 ? 0.258 : -0.290, -0.110, 0.010 },
                    { S > 0 ? 0.290 : -0.258,  0.110, H + Lift + 0.01 },
                    BlendProfile::Fillet, 0.008, 0.030 }, 4u);
    }
    Bag.Finish();

    // Sewn perimeter piping cords on front & back pouch seams (soft-goods seam nest).
    int PipeOrd = 0;
    for (int S = -1; S <= 1; S += 2)
    {
        for (double Sy : { -1.0, +1.0 })
        {
            WeldmentBuilder Pipe(Acc, IndexedTag("SandbagPipingCord", ++PipeOrd), "WovenFabric", "SoftboxFabric");
            const double Yp = Sy * (0.5 * WY - 0.002);
            const Vector3 A { double(S) * 0.088, Yp, 0.010 };
            const Vector3 B { double(S) * 0.256, Yp, 0.014 };
            const Vector3 C { double(S) * 0.258, Yp, 0.72 * H };
            const Vector3 D { double(S) * 0.200, Yp, 0.96 * H + 0.4 * Lift };
            const Vector3 E { double(S) * 0.086, Yp, 0.80 * H + Lift };
            Pipe.RoundBar("PipeBottom", A, B, 0.0022);
            Pipe.RoundBar("PipeOuter",  B, C, 0.0022);
            Pipe.RoundBar("PipeTopOut", C, D, 0.0022);
            Pipe.RoundBar("PipeTopIn",  D, E, 0.0022);
            Pipe.Finish();
        }

        // Safety-orange hook-and-loop filler flap seated on wing crown + stainless filler grommet.
        WeldmentBuilder Flap(Acc, S > 0 ? "SandbagFillerFlapRight" : "SandbagFillerFlapLeft", "WovenFabric", "ControlAccent");
        const double Xf = double(S) * 0.170;
        Flap.BoxOn("FillerFlapStrip", ConstructBasisXY({ Xf, 0.0, ZFlap }),
                   0.0, 0.0, 0.106, 0.032, 0.0022, 0.004); // bottom flush on ZFlap flat pocket seat
        Flap.CutBore("FillerFlapEyeletHole", { double(S) * 0.204, 0.0, ZFlap - 0.001 }, { double(S) * 0.204, 0.0, ZFlap + 0.004 }, 0.0043);
        Flap.Finish();
        WeldmentBuilder Grom(Acc, S > 0 ? "SandbagFillerGrommetRight" : "SandbagFillerGrommetLeft", "CncAluminium", "Hardware");
        Grom.Ring("FillerGrommetRing", { double(S) * 0.204, 0.0, ZFlap + 0.0022 }, { 0.0, 0.0, 1.0 }, 0.0045, 0.0080, 0.0, 0.0016);
        Grom.Finish();
    }

    // Centre carry handle arch + D-ring + optional spring carabiner clip.
    WeldmentBuilder Handle(Acc, "SandbagCarryHandleStrap", "WovenFabric", "SoftboxFabric");
    const OrthonormalBasis Hb = ConstructCustomBasis({ 0.0, 0.015, 0.0 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 }); // Normal = -Y
    const double ZHnd = ZSad + 0.004; // flush on CentreSaddleWeb top face (ZSad + 0.004)
    Handle.Contour("CarryHandleArch", Hb,
                   { { -0.056, ZHnd }, { -0.040, ZHnd + 0.044 }, { +0.040, ZHnd + 0.044 }, { +0.056, ZHnd },
                     { +0.044, ZHnd }, { +0.032, ZHnd + 0.036 }, { -0.032, ZHnd + 0.036 }, { -0.044, ZHnd } },
                   0.030, 0.0);
    Handle.Finish(BlendProfile::Fillet, 0.0010, 0.006);

    // Flat-bottom forged D-ring lying in XZ plane (Y in [-0.0014,+0.0014]); straight bottom bar rests flush on handle crown ZHnd+0.044.
    const double ZD = ZHnd + 0.044;
    WeldmentBuilder DRing(Acc, "SandbagLiftingDRing", "ClassAChrome", "Hardware");
    const OrthonormalBasis Db = ConstructCustomBasis({ 0.0, 0.0014, 0.0 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 }); // Normal = -Y
    std::vector<Vector2> DOut { { -0.012, ZD }, { +0.012, ZD } };
    std::vector<Vector2> DIn  { { +0.0092, ZD + 0.0028 }, { -0.0092, ZD + 0.0028 } };
    for (int K = 1; K < 12; ++K)
    {
        const double Ph = PiConstant * double(K) / 12.0;
        DOut.push_back({ 0.012 * std::cos(Ph), ZD + 0.012 * std::sin(Ph) });
    }
    for (int K = 11; K >= 1; --K)
    {
        const double Ph = PiConstant * double(K) / 12.0;
        DIn.push_back({ 0.0092 * std::cos(Ph), ZD + 0.0028 + 0.0092 * std::sin(Ph) });
    }
    DRing.Contour("DRingFlatBottomLoop", Db, DOut, 0.0028, 0.0);
    (void)Acc.ExtrudeClosedPolyline(
        ConstructCustomBasis({ 0.0, 0.0014 + CutOverrun, 0.0 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 }),
        DIn, 0.0, SketchCornerShape::Fillet, 0.0028 + 2.0 * CutOverrun, FeatureCombination::Difference,
        DRing.Key(), "DRingInnerVoid");
    DRing.Finish(BlendProfile::Chamfer, 0.0003, 0.002);

    if (Opt.CarabinerClip)
    {
        // Perpendicular YZ oval carabiner (X in [-0.0016,+0.0016]) hooked over D-ring top; bottom bar 0.2 mm above D-ring top (ZD+0.012).
        const double ZCar = ZD + 0.0122 + 0.0032 + 0.0135; // bottom outer = ZD + 0.0122; bottom inner = ZD + 0.0154 (clears D top ZD+0.012)
        WeldmentBuilder Clip(Acc, "SandbagCarabinerClipBody", "ClassAChrome", "Hardware");
        Clip.Ring("CarabinerOvalRing", { 0.0, 0.0, ZCar }, { 1.0, 0.0, 0.0 }, 0.0135, 0.0167, -0.0016, 0.0016);
        Clip.CutBox("CarabinerGateOpening", ConstructBasisXY({ 0.0, 0.0155, ZCar }), 0.0, 0.0, 0.010, 0.008, 0.014, 0.0);
        Clip.Finish(BlendProfile::Chamfer, 0.0003, 0.002);
        WeldmentBuilder Gate(Acc, "SandbagCarabinerSpringGate", "CncAluminium", "Hardware");
        Gate.RoundBar("SpringGatePin", { 0.0, 0.0132, ZCar - 0.0068 }, { 0.0, 0.0132, ZCar + 0.0068 }, 0.0015);
        Gate.Finish();
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                 4. STUDIO.CYCLORAMACOVE
//------------------------------------------------------------------------------------------------------------------------

void BuildCycloramaCove(SolidArcCadAccumulator& Acc, const CycloramaCoveOptions& OptIn)
{
    CycloramaCoveOptions Opt = OptIn;
    const double W   = std::clamp(Opt.Width, 4.0, 12.0);
    const double Hw  = std::clamp(Opt.WallHeight, 2.5, 6.0);
    const double R   = std::clamp(Opt.CoveRadius, 0.60, std::min(1.80, 0.65 * Hw));
    const double T   = 0.045; // 45 mm GRP/ply modular cove deck & wall thickness (walking deck at Z = +T, grounded on Z = 0)
    double Ret = std::clamp(Opt.ReturnDepth, 0.0, 3.5);
    if (Ret > 0.05) Ret = std::max(Ret, 0.95); // minimum L-return clears main 600 mm apron
    const double Toe = 0.600; // 600 mm front apron with 270 mm 1:6 entrance ramp down to studio floor Z = 0
    const Vector3 Up { 0.0, 0.0, 1.0 };

    // Closed YZ profile (counter-clockwise in (Y,Z)): rear heel on Z=0 -> back face -> top cap -> front wall ->
    // 24-facet concave quarter cove tangent to deck Z=T at Y=0 -> flat deck -> 1:6 ramp toe on Z=0 -> underside on Z=0.
    // Zero collinear consecutive edges, zero knife edges, constant 45 mm wall thickness.
    auto MakeCoveProfile = [&](double FrontToe)
    {
        std::vector<Vector2> Prof {
            { -R - T, 0.0 }, { -R - T, Hw }, { -R, Hw }
        };
        constexpr int CoveSegs = 24;
        for (int K = 0; K <= CoveSegs; ++K)
        {
            const double Th = PiConstant + HalfPiConstant * (double(K) / double(CoveSegs));
            Prof.push_back({ R * std::cos(Th), T + R + R * std::sin(Th) });
        }
        Prof.push_back({ FrontToe - 0.270, T });
        Prof.push_back({ FrontToe, 0.0 });
        return Prof;
    };

    const double YBack = -R - T;
    const double YPipe = YBack + 0.5 * T;
    const int    NBrk  = Opt.TopBattenEnabled ? std::max(2, int(std::ceil(W / 2.0)) + 1) : 0;

    WeldmentBuilder Shell(Acc, "CycloramaCoveShellWeldment", "SatinPlastic", "CycWhite");
    const OrthonormalBasis MainB = ConstructCustomBasis({ -0.5 * W, 0.0, 0.0 }, { 0.0, 1.0, 0.0 }, Up); // Y x Z = +X
    Shell.Contour("MainCoveWallProfile", MainB, MakeCoveProfile(Toe), W, 0.0);
    if (Ret > 0.05)
    {
        // True -X-facing +X side L-return (matches FF-ST-04 plan): outer face at X = +0.5*W, inner wall face at
        // X = 0.5*W - T, 24-facet cove curving inboard to X = 0.5*W - T - R, 600 mm apron + 1:6 ramp toe inboard.
        // Runs from main wall inner face Y = -R forward to Y = YBack + Ret: butt-flush on main back wall (no wall
        // overlap), planar x planar General Fuse miters the two 24-facet coves into one seamless inside L-corner.
        // Local X=(1,0,0), local Y=(0,0,1) -> Normal=(0,-1,0): extrude -(Ret - T) from front end Y = YBack + Ret to Y = -R.
        std::vector<Vector2> RetProf = MakeCoveProfile(Toe);
        for (Vector2& P : RetProf) P.X = -(P.X + R + T);
        std::reverse(RetProf.begin(), RetProf.end()); // preserve CCW winding after X mirror
        Shell.Contour("ReturnCoveWallProfile",
                      ConstructCustomBasis({ 0.5 * W, YBack + Ret, 0.0 }, { 1.0, 0.0, 0.0 }, Up),
                      RetProf, Ret - T, 0.0);
    }
    // Pre-drill blind Ø8.4 mm cap-bolt dowel bores BEFORE Finish so flanking batten bolts never pierce solid shell.
    for (int I = 0; I < NBrk; ++I)
    {
        const double Xb = -0.5 * W + (W * double(I) / double(NBrk - 1));
        for (double Dx : { -0.021, +0.021 })
            Shell.CutBore("BattenCapDowelBore", { Xb + Dx, YPipe, Hw + CutOverrun }, { Xb + Dx, YPipe, Hw - 0.014 }, 0.0042);
    }
    Shell.Finish();

    if (!Opt.RearFrameEnabled && !Opt.TopBattenEnabled) return;

    const double YCol = YBack - 0.048; // 6 mm backing channel sits flush against wall back plane YBack
    if (Opt.RearFrameEnabled)
    {
        const double Spacing = std::clamp(Opt.BaySpacing, 1.0, 2.4);
        std::vector<double> XCols {};
        const int NBays = std::max(1, int(std::round(W / Spacing)));
        for (int I = 0; I <= NBays; ++I) XCols.push_back(-0.5 * W + (W * double(I) / double(NBays)));

        WeldmentBuilder Frame(Acc, "CycloramaRearSupportFrameWeldment", "GunmetalAnodized", "BracketSteel");
        // Strict section hierarchy: 60(Y)x40(X) SHS columns, 50(Z)x30(Y) walers, 34x20 knee braces.
        // Column front face at YCol + 0.030 = YBack - 0.018; 18x6 backing pads bridge flush onto wall back YBack.
        for (double Xc : XCols)
        {
            Frame.Member("RearSHSColumn", { Xc, YCol, 0.000 }, { Xc, YCol, Hw - 0.010 }, 0.040, 0.060, { 0.0, 1.0, 0.0 }, 0.0);
            for (double Zw : { 0.52 * Hw, Hw - 0.080 })
            {
                // Backing pad front face exactly on wall back plane YBack (flush contact, zero shell penetration).
                Frame.BoxOn("WallTieBackingPad",
                            ConstructCustomBasis({ Xc, YBack, Zw }, { 1.0, 0.0, 0.0 }, Up), // X x Z = -Y: Y in [YBack-0.006, YBack]
                            0.0, 0.0, 0.080, 0.060, 0.006, 0.002);
                Frame.Member("WallTieSpacerStrut", { Xc, YBack - 0.004, Zw }, { Xc, YCol, Zw },
                             0.018, 0.018, Up, 0.0);
            }
        }
        for (double Zw : { 0.090, 0.52 * Hw, Hw - 0.080 })
            Frame.Member("RearHorizontalWaler", { -0.5 * W - 0.020, YCol, Zw }, { +0.5 * W + 0.020, YCol, Zw },
                         0.030, 0.050, Up, 0.0);

        const double YFoot = YCol - 0.390;
        for (double Xc : XCols)
        {
            // Knee brace lands on heel shoe top (Z = 0.010..0.030); heel shoe bottom flush on anchor plate top Z = 0.010.
            Frame.Member("RearDiagonalKneeBrace", { Xc, YCol - 0.028, 0.58 * Hw }, { Xc, YFoot, 0.028 },
                         0.020, 0.034, { 1.0, 0.0, 0.0 }, 0.0);
            Frame.BoxOn("KneeBraceHeelShoe", ConstructBasisXY({ Xc, YFoot, 0.010 }),
                        0.0, 0.0, 0.070, 0.100, 0.020, 0.0);
        }
        Frame.Finish();

        // Separate drilled floor anchor plates on Z = 0 with M12 anchor bolts stopping at Z = 0.
        int PlateOrd = 0;
        for (double Xc : XCols)
        {
            ++PlateOrd;
            WeldmentBuilder Plate(Acc, IndexedTag("CycloramaFloorAnchorPlate", PlateOrd), "GunmetalAnodized", "BracketSteel");
            Plate.BoxOn("DrilledBasePlate", ConstructBasisXY({ Xc, YFoot, 0.0 }), 0.0, 0.0, 0.140, 0.180, 0.010, 0.006);
            for (double Sy : { -0.066, +0.066 })
                Plate.CutBore("AnchorClearBore", { Xc, YFoot + Sy, -CutOverrun }, { Xc, YFoot + Sy, 0.010 + CutOverrun }, 0.00675);
            Plate.Finish(BlendProfile::Chamfer, 0.0006, 0.010);
            for (double Sy : { -0.066, +0.066 })
                AddHexBoltAssembly(Acc, IndexedTag("CycloramaM12FloorAnchorBolt", PlateOrd * 2 + (Sy > 0.0 ? 1 : 0)),
                                   { Xc, YFoot + Sy, 0.010 }, -Up, 0.0078, 0.012, "Hardware", "CncAluminium", false); // tip at Z=+0.0002
        }
    }

    if (Opt.TopBattenEnabled)
    {
        // Ø48.3 mm top border pipe batten cradled in U-saddle brackets bolted into pre-drilled cap dowels.
        const double ZPipe = Hw + 0.006 + 0.0244 + 0.02415;
        WeldmentBuilder Batten(Acc, "CycloramaTopPipeBatten", "ClassAChrome", "Hardware");
        Batten.RoundBar("TopSchedule40Pipe", { -0.5 * W - 0.060, YPipe, ZPipe }, { +0.5 * W + 0.060, YPipe, ZPipe }, 0.02415);
        Batten.Finish(BlendProfile::Chamfer, 0.0005, 0.006);

        for (int I = 0; I < NBrk; ++I)
        {
            const double Xb = -0.5 * W + (W * double(I) / double(NBrk - 1));
            WeldmentBuilder Brk(Acc, IndexedTag("CycloramaBattenSaddleBracket", I + 1), "GunmetalAnodized", "BracketSteel");
            Brk.BoxOn("TopCapSaddlePlate", ConstructBasisXY({ Xb, YPipe, Hw }),
                      0.0, 0.0, 0.068, 0.044, 0.006, 0.003); // bottom flush on wall top cap Z = Hw (cap depth T=0.045)
            Brk.Member("CradlePedestal", { Xb, YPipe, Hw + 0.005 }, { Xb, YPipe, ZPipe },
                       0.024, 0.084, { 0.0, 1.0, 0.0 }, 0.0); // Width spans Y x Z? UpHint=Y -> Width spans Y x Z = X(0.024), Depth spans Y(0.084)
            const double ZPinch = ZPipe + 0.0285; // above pipe crown (ZPipe + 0.02415) -> bolt never crosses pipe
            for (double Sy : { -1.0, +1.0 })
            {
                Brk.Member("CradleUprightEar", { Xb, YPipe + Sy * 0.033, ZPipe - 0.012 }, { Xb, YPipe + Sy * 0.033, ZPinch },
                           0.014, 0.014, { 1.0, 0.0, 0.0 }, 0.0); // inner face |dY| = 0.026 > pipe R 0.02415
            }
            Brk.CutBore("CradlePipeSeat", { Xb - 0.020, YPipe, ZPipe }, { Xb + 0.020, YPipe, ZPipe }, 0.0244);
            Brk.CutBore("CradleClampBoltBore", { Xb, YPipe - 0.046, ZPinch }, { Xb, YPipe + 0.046, ZPinch }, 0.0032);
            for (double Dx : { -0.021, +0.021 })
                Brk.CutBore("CapBoltClearBore", { Xb + Dx, YPipe, Hw - CutOverrun }, { Xb + Dx, YPipe, Hw + 0.007 }, 0.0042);
            Brk.Finish(BlendProfile::Chamfer, 0.0005, 0.004);
            for (int Bi = 0; Bi < 2; ++Bi)
                AddHexBoltAssembly(Acc, IndexedTag("CycloramaBattenCapBolt", I * 2 + Bi + 1),
                                   { Xb + (Bi == 0 ? -0.021 : +0.021), YPipe, Hw + 0.006 }, -Up, 0.016, 0.008,
                                   "Hardware", "CncAluminium", false);
            AddHexBoltAssembly(Acc, IndexedTag("CycloramaBattenPinchBolt", I + 1),
                               { Xb, YPipe - 0.040, ZPinch }, { 0.0, 1.0, 0.0 }, 0.080, 0.006, "Hardware", "CncAluminium", true);
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                              MODULAR CONTROL SCHEMAS
//------------------------------------------------------------------------------------------------------------------------

std::vector<ModularControlDescriptor> CobSpotlightControls()
{
    auto Beam = Scalar("BeamAngleDeg", "Fresnel beam angle", "Optics", "deg", 20.0, 55.0, 32.0, 1.0,
                       ModularVisibilityRule::Equals, "ReflectorStyle", 2.0);
    return {
        Scalar("HeadTiltDeg", "Head tilt (+ down)", "Aim", "deg", -35.0, 55.0, 0.0, 1.0),
        Choice("ReflectorStyle", "Front optical attachment", "Optics",
               { "Bare COB", "7\" Reflector Dish", "Spot Fresnel Lens", "Honeycomb Snoot" }, 1),
        Beam,
        Toggle("UmbrellaShaftEnabled", "Chromed umbrella shaft in chin channel", "Optics", false,
               ModularVisibilityRule::NotEquals, "ReflectorStyle", 2.0),
        Toggle("LampLit", "COB phosphor emitter lit", "Output", true),
    };
}

std::vector<ModularControlDescriptor> CStandGripKitControls()
{
    auto ArmLen = Scalar("GripArmLength", "Grip arm length", "Grip Arm & Flag", "m", 0.50, 1.30, 1.020, 0.01,
                         ModularVisibilityRule::Equals, "GripArmEnabled", 1.0);
    auto ArmYaw = Scalar("GripArmYawDeg", "Grip arm azimuth", "Grip Arm & Flag", "deg", -180.0, 180.0, -35.0, 5.0,
                         ModularVisibilityRule::Equals, "GripArmEnabled", 1.0);
    auto ArmPitch = Scalar("GripArmPitchDeg", "Grip arm boom pitch", "Grip Arm & Flag", "deg", -30.0, 45.0, 12.0, 1.0,
                           ModularVisibilityRule::Equals, "GripArmEnabled", 1.0);
    auto FlagOn = Toggle("FlagEnabled", "Flag / cutter / silk mounted on end head", "Grip Arm & Flag", true,
                         ModularVisibilityRule::Equals, "GripArmEnabled", 1.0);
    auto FlagVar = Choice("FlagVariant", "Flag size & cloth", "Grip Arm & Flag",
                          { "18x24 Single Cutter", "24x36 Black Duvetyne Flag", "24x36 Diffusion Silk" }, 1,
                          ModularVisibilityRule::Equals, "GripArmEnabled", 1.0);
    FlagVar.SecondaryGatingKey     = "FlagEnabled"; // dual-gated: requires GripArmEnabled && FlagEnabled
    FlagVar.SecondaryGatingReading = 1.0;
    return {
        Scalar("StandHeight", "Maximum riser height", "Century Stand", "m", 1.60, 3.20, 2.500, 0.05),
        Scalar("LegSpreadRadius", "Turtle base leg spread", "Century Stand", "m", 0.32, 0.56, 0.440, 0.01),
        Scalar("TurtleYawDeg", "Turtle base swivel", "Century Stand", "deg", 0.0, 120.0, 15.0, 5.0),
        Toggle("GripArmEnabled", "40\" grip arm & double gobo head", "Grip Arm & Flag", true),
        ArmLen, ArmYaw, ArmPitch, FlagOn, FlagVar,
    };
}

std::vector<ModularControlDescriptor> SandbagControls()
{
    auto Clip = Toggle("CarabinerClipEnabled", "Stainless D-ring & spring carabiner", "Hardware", true);
    (void)Clip;
    return {
        Choice("FillMassIndex", "Shot fill mass", "Ballast", { "5 kg", "10 kg", "15 kg", "20 kg" }, 2),
        Scalar("SaddleLift", "Centre saddle drape lift", "Ballast", "m", 0.0, 0.045, 0.000, 0.005),
        Toggle("CarabinerClipEnabled", "Stainless D-ring & spring carabiner", "Hardware", true),
    };
}

std::vector<ModularControlDescriptor> CycloramaCoveControls()
{
    auto Bay = Scalar("BaySpacing", "Rear frame column bay spacing", "Support Frame", "m", 1.0, 2.4, 1.60, 0.10,
                      ModularVisibilityRule::Equals, "RearFrameEnabled", 1.0);
    return {
        Scalar("Width", "Cyclorama width (X)", "Envelope", "m", 4.0, 12.0, 8.000, 0.25),
        Scalar("WallHeight", "Vertical wall height", "Envelope", "m", 2.5, 6.0, 4.200, 0.10),
        Scalar("CoveRadius", "Floor-to-wall cove radius", "Envelope", "m", 0.60, 1.80, 1.200, 0.05),
        Scalar("ReturnDepth", "+X L-return wall depth", "Envelope", "m", 0.0, 3.5, 0.000, 0.25),
        Toggle("RearFrameEnabled", "Rear SHS support frame & M12 anchors", "Support Frame", true),
        Bay,
        Toggle("TopBattenEnabled", "Ø48.3 mm top border pipe batten", "Support Frame", true),
    };
}

} // namespace Frontier::Workspaces::Sketcher::StudioGrip

//------------------------------------------------------------------------------------------------------------------------
//                                           DESCRIPTOR REGISTRY & DISPATCH
//------------------------------------------------------------------------------------------------------------------------

namespace Frontier::Workspaces::Sketcher
{

using StudioGrip::CobSpotlightControls;
using StudioGrip::CStandGripKitControls;
using StudioGrip::CycloramaCoveControls;
using StudioGrip::SandbagControls;

const std::vector<ModularComponentDescriptor>& QueryStudioPropDescriptors()
{
    static const std::vector<ModularComponentDescriptor> Descriptors = []
    {
        std::vector<ModularComponentDescriptor> V {};
        const auto Ch = StudioPalette::Channels();

        ModularComponentDescriptor Cob {};
        Cob.GeneratorId       = "Studio.CobSpotlight";
        Cob.Caption           = "COB Spotlight Monolight";
        Cob.Category          = "Studio";
        Cob.Summary           = "600W Bowens COB monolight w/ stirrup yoke, rosette locks, 7\" dish / spot Fresnel / honeycomb snoot, umbrella channel & yoke DMX pack";
        Cob.Controls          = CobSpotlightControls();
        Cob.ColourChannels    = Ch;
        Cob.OrbitYawRadians   = -0.72;
        Cob.OrbitPitchRadians = 0.24;
        V.push_back(std::move(Cob));

        ModularComponentDescriptor CStand {};
        CStand.GeneratorId       = "Studio.CStandGripKit";
        CStand.Caption           = "C-Stand + 40\" Grip Arm & Flag";
        CStand.Category          = "Studio";
        CStand.Summary           = "40\" Century stand w/ 3 staggered spring-steel nesting turtle legs, 3-stage chrome risers, T-knuckle collars, double gobo head, 40\" grip arm & 24x36 flag/silk";
        CStand.Controls          = CStandGripKitControls();
        CStand.ColourChannels    = Ch;
        CStand.OrbitYawRadians   = -0.95;
        CStand.OrbitPitchRadians = 0.18;
        V.push_back(std::move(CStand));

        ModularComponentDescriptor Bag {};
        Bag.GeneratorId       = "Studio.Sandbag";
        Bag.Caption           = "Saddle Sandbag 15 kg";
        Bag.Category          = "Studio";
        Bag.Summary           = "Plump 1000D Cordura saddle sandbag w/ sewn perimeter piping, orange hook-and-loop filler flaps, carry handle, D-ring & spring carabiner";
        Bag.Controls          = SandbagControls();
        Bag.ColourChannels    = Ch;
        Bag.OrbitYawRadians   = -0.85;
        Bag.OrbitPitchRadians = 0.42;
        V.push_back(std::move(Bag));

        ModularComponentDescriptor Cyc {};
        Cyc.GeneratorId       = "Studio.CycloramaCove";
        Cyc.Caption           = "Seamless Cyclorama Cove";
        Cyc.Category          = "Studio";
        Cyc.Summary           = "Single-contour 24-facet quarter-cove seamless wall on Z=0 slab w/ optional L-return, SHS rear frame, M12 anchored knee braces & Ø48.3 mm top pipe batten";
        Cyc.Controls          = CycloramaCoveControls();
        Cyc.ColourChannels    = Ch;
        Cyc.OrbitYawRadians   = 2.05; // Eye=(cos,sin): -X,+Y open front-left 3/4 (unblocked by +X L-return)
        Cyc.OrbitPitchRadians = 0.28;
        V.push_back(std::move(Cyc));
        return V;
    }();
    return Descriptors;
}

void PopulateStudioPropDocument(SketcherDocument& Document, std::string& OutDiagnostic)
{
    SolidArcCadAccumulator Rec { Document, OutDiagnostic, true };
    const std::string_view Id = Document.Modular.GeneratorId;
    if (Id == "Studio.CobSpotlight")
    {
        StudioGrip::CobSpotlightOptions Opt {};
        Opt.HeadTiltDeg    = Rec.ReadScalar("HeadTiltDeg", 0.0);
        Opt.ReflectorStyle = Rec.ReadCount("ReflectorStyle", 1);
        Opt.BeamAngleDeg   = Rec.ReadScalar("BeamAngleDeg", 32.0);
        Opt.UmbrellaShaft  = Rec.ReadToggle("UmbrellaShaftEnabled", false);
        Opt.LampLit        = Rec.ReadToggle("LampLit", true);
        StudioGrip::BuildCobSpotlight(Rec, Opt);
    }
    else if (Id == "Studio.CStandGripKit")
    {
        StudioGrip::CStandGripKitOptions Opt {};
        Opt.StandHeight     = Rec.ReadScalar("StandHeight", 2.500);
        Opt.LegSpreadRadius = Rec.ReadScalar("LegSpreadRadius", 0.440);
        Opt.TurtleYawDeg    = Rec.ReadScalar("TurtleYawDeg", 15.0);
        Opt.GripArmEnabled  = Rec.ReadToggle("GripArmEnabled", true);
        Opt.GripArmLength   = Rec.ReadScalar("GripArmLength", 1.020);
        Opt.GripArmYawDeg   = Rec.ReadScalar("GripArmYawDeg", -35.0);
        Opt.GripArmPitchDeg = Rec.ReadScalar("GripArmPitchDeg", 12.0);
        Opt.FlagEnabled     = Rec.ReadToggle("FlagEnabled", true);
        Opt.FlagVariant     = Rec.ReadCount("FlagVariant", 1);
        StudioGrip::BuildCStandGripKit(Rec, Opt);
    }
    else if (Id == "Studio.Sandbag")
    {
        StudioGrip::SandbagOptions Opt {};
        Opt.FillMassIndex = Rec.ReadCount("FillMassIndex", 2);
        Opt.SaddleLift    = Rec.ReadScalar("SaddleLift", 0.0);
        Opt.CarabinerClip = Rec.ReadToggle("CarabinerClipEnabled", true);
        StudioGrip::BuildSandbag(Rec, Opt);
    }
    else if (Id == "Studio.CycloramaCove")
    {
        StudioGrip::CycloramaCoveOptions Opt {};
        Opt.Width            = Rec.ReadScalar("Width", 8.000);
        Opt.WallHeight       = Rec.ReadScalar("WallHeight", 4.200);
        Opt.CoveRadius       = Rec.ReadScalar("CoveRadius", 1.200);
        Opt.ReturnDepth      = Rec.ReadScalar("ReturnDepth", 0.000);
        Opt.RearFrameEnabled = Rec.ReadToggle("RearFrameEnabled", true);
        Opt.BaySpacing       = Rec.ReadScalar("BaySpacing", 1.600);
        Opt.TopBattenEnabled = Rec.ReadToggle("TopBattenEnabled", true);
        StudioGrip::BuildCycloramaCove(Rec, Opt);
    }
    else
    {
        OutDiagnostic = "Unknown Studio generator: " + std::string(Id);
    }
}

} // namespace Frontier::Workspaces::Sketcher
