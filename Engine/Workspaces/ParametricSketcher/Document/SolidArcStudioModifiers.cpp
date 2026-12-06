/*============================================================================================================================================
                                                    SOLIDARCSTUDIOMODIFIERS.CPP
============================================================================================================================================*/
// 🎛️ Phase F1c ground-up Studio modifiers & suspended overhead bank:
//    - OctabankStrobe: straddled-pivot louvered monolight, bayonet Bowens speedring w/ 8 bored rod sockets,
//      8-facet 3-band parabolic ripstop canopy (exact coplanar skinned prisms, miter + axial seam overlap),
//      8 carbon ribs, inner baffle & recessed octagonal front silk, stirrup yoke + rosette locks + junior spigot.
//    - ParabolicUmbrella: 16-facet deep silver bounce parabola R^2 = 4(0.225)(S - 0.100) whose focus (S = 0.325)
//      matches AutoSpace's AimDir*0.34 lamp anchor; rear tilt cradle behind apex so stirrup yoke never pierces the
//      dish at any head pitch; 16 spring-steel ribs, chromed center shaft, focus-slider inward bounce strobe, sock.
//    - OverheadSoftboxBank: 7.2 x 4.0 m 4-wall mitered tapered skirt w/ reinforced bottom hem, inner aperture frame,
//      recessed silk (+ optional baffle & eggcrate), 3D Warren space-frame truss, 3 suspended LED engine bars,
//      6 clevis-pinned ceiling drop rods & standoff-mounted twin DMX driver packs.
//    Zero NURBS lofts, zero prism-minus-revolve shells: every wall is an exact planar Contour prism.

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcStudioModifiers.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcJointDetail.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcStudioLighting.h"

#include <algorithm>
#include <cmath>
#include <string>
#include <vector>

namespace Frontier::Workspaces::Sketcher::StudioModifiers
{

using namespace GeometrySpace::Parametric;
using namespace JointDetail;
using namespace ModularSchema;
using StudioLighting::AddJuniorSpigotPin;
using StudioLighting::AddShoulderedPin;
using StudioLighting::AddStirrupYoke;
using StudioLighting::AddYokeTiltLock;
using StudioLighting::RotateAroundX;

namespace
{

constexpr double PiConstant = 3.14159265358979323846;

// Right-handed optical head frame: S runs along Fwd (unit), H along Up (unit), X along world +X (tilt axis).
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
    [[nodiscard]] Vector3 RingPoint(double S, double R, double Theta) const noexcept
    {
        return Pivot + Fwd * S + Rad(Theta) * R;
    }
};

[[nodiscard]] HeadFrame MakeHeadFrame(Vector3 Pivot, double TiltDeg) noexcept
{
    const double T = TiltDeg * double(Frontier::Constants::DegToRad);
    return { Pivot,
             RotateAroundX({ 0.0, -1.0, 0.0 }, { 0.0, 0.0, 0.0 }, T),
             RotateAroundX({ 0.0, 0.0, 1.0 }, { 0.0, 0.0, 0.0 }, T) };
}

// Extrudes an arbitrary planar polygon (3+ outer vertices) from (Outer - NOut*Thickness) to Outer.
// OutwardHint disambiguates winding so the finished skin's outer face lies exactly on OuterPts.
void AddOuterSkinnedPanel(
    WeldmentBuilder& W, const char* Tag, std::vector<Vector3> OuterPts, double Thickness, Vector3 OutwardHint)
{
    if (OuterPts.size() < 3u) return;
    Vector3 NOut = Normalize(Cross(OuterPts[1] - OuterPts[0], OuterPts[2] - OuterPts[0]));
    if (Dot(NOut, OutwardHint) < 0.0)
    {
        std::reverse(OuterPts.begin(), OuterPts.end());
        NOut = NOut * -1.0;
    }
    const Vector3 XAxis = Normalize(OuterPts[1] - OuterPts[0]);
    const Vector3 YAxis = Cross(NOut, XAxis); // X x Y = NOut
    const Vector3 Origin = OuterPts[0] - NOut * Thickness;
    const OrthonormalBasis B = ConstructCustomBasis(Origin, XAxis, YAxis);
    std::vector<Vector2> Pts2D {};
    Pts2D.reserve(OuterPts.size());
    for (const Vector3& P : OuterPts)
    {
        const Vector3 D = (P - NOut * Thickness) - Origin;
        Pts2D.push_back({ Dot(D, XAxis), Dot(D, YAxis) });
    }
    W.Contour(Tag, B, Pts2D, Thickness, 0.0);
}

// Regular N-gon planar plate perpendicular to Fwd at axial S, specified by apothem (flat-to-center distance).
void AddPolygonPlate(
    WeldmentBuilder& W, const char* Tag, const HeadFrame& HF, double S0, double Apothem, int Sides, double Phase, double Thickness)
{
    const double Rv = Apothem / std::cos(PiConstant / double(Sides));
    std::vector<Vector2> Poly {};
    Poly.reserve(std::size_t(Sides));
    for (int I = 0; I < Sides; ++I)
    {
        const double A = Phase + TwoPiConstant * double(I) / double(Sides);
        Poly.push_back({ Rv * std::cos(A), Rv * std::sin(A) });
    }
    // X={1,0,0}, Y=Up -> Z = X x Up = -Fwd, so start at S0 + Thickness to extrude back to S0 along Fwd.
    const OrthonormalBasis B = ConstructCustomBasis(HF.At(0.0, S0 + Thickness, 0.0), { 1.0, 0.0, 0.0 }, HF.Up);
    W.Contour(Tag, B, Poly, Thickness, 0.0);
}

// Faceted parabolic canopy shell: each (facet, axial band) is ONE exact coplanar trapezoid skinned inward by
// Thickness, widened by MiterExt along its chord and overlapped axially across internal station seams.
void AddFacetedCanopy(
    WeldmentBuilder& W, const HeadFrame& HF, int Facets, double Phase,
    const std::vector<Vector2>& Stations, double Thickness, double MiterExt, double AxialOverlap)
{
    const double HalfStep = PiConstant / double(Facets);
    const double CosH = std::cos(HalfStep), SinH = std::sin(HalfStep);
    int PanelOrd = 0;
    for (int F = 0; F < Facets; ++F)
    {
        const double  ThetaM = Phase + TwoPiConstant * (double(F) + 0.5) / double(Facets);
        const Vector3 M = HF.Rad(ThetaM);
        const Vector3 T = Cross(HF.Fwd, M);
        for (std::size_t K = 0; K + 1u < Stations.size(); ++K)
        {
            const double S0 = Stations[K].X,     R0 = Stations[K].Y;
            const double S1 = Stations[K + 1].X, R1 = Stations[K + 1].Y;
            const double DS = S1 - S0;
            const double SlopeR = (R1 - R0) / DS;
            const double Sa = (K == 0u) ? S0 : (S0 - AxialOverlap);
            const double Sb = (K + 2u == Stations.size()) ? S1 : (S1 + AxialOverlap);
            const double Ra = std::max(0.010, R0 + SlopeR * (Sa - S0));
            const double Rb = std::max(0.010, R1 + SlopeR * (Sb - S1));
            const double Aa = Ra * CosH, Wa = Ra * SinH + MiterExt;
            const double Ab = Rb * CosH, Wb = Rb * SinH + MiterExt;

            std::vector<Vector3> Quad {
                HF.Pivot + HF.Fwd * Sa + M * Aa - T * Wa,
                HF.Pivot + HF.Fwd * Sa + M * Aa + T * Wa,
                HF.Pivot + HF.Fwd * Sb + M * Ab + T * Wb,
                HF.Pivot + HF.Fwd * Sb + M * Ab - T * Wb,
            };
            AddOuterSkinnedPanel(W, IndexedTag("CanopySkinnedPanel", ++PanelOrd).c_str(), Quad, Thickness,
                                 M - HF.Fwd * (SlopeR * CosH));
        }
    }
}

// Bent spring rib as ONE G1 swept pipe in its (Fwd, Rad) radial plane — zero cylinder-kink Boolean tangencies.
void AddSweptRib(
    SolidArcCadAccumulator& Acc, const std::string& Caption, const HeadFrame& HF, double Angle,
    const std::vector<Vector2>& WaypointsSR, double TubeRadius, const char* Matcap, const char* Channel)
{
    const OrthonormalBasis Plane = ConstructCustomBasis(HF.Pivot, HF.Fwd, HF.Rad(Angle));
    const std::string Key = Acc.SweepBentPipe(Plane, WaypointsSR, 0.030, TubeRadius,
                                              FeatureCombination::Separate, {}, (Caption + "Sweep").c_str());
    if (!Key.empty())
        Acc.LabelAndStyleBody(Key, Caption, Matcap, Channel);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                      1. OCTABANK COMMERCIAL MONOLIGHT STROBE
//------------------------------------------------------------------------------------------------------------------------

void PopulateOctabankStrobe(SolidArcCadAccumulator& Acc, Vector3 MountOffset, const OctabankOptions& Opt)
{
    const Vector3   Pivot { MountOffset.X, MountOffset.Y, MountOffset.Z + Opt.PivotZ };
    const HeadFrame HF = MakeHeadFrame(Pivot, Opt.HeadTiltDeg);
    const Vector3   Fwd = HF.Fwd, UpH = HF.Up;
    constexpr int   Facets = 8;
    const double    Phase  = PiConstant / double(Facets);
    const double    ArmX = 0.128, ArmW = 0.022;

    // ── Stationary stirrup yoke, junior spigot & rosette tilt locks ──
    AddStirrupYoke(Acc, "Octabank", MountOffset, ArmX, ArmW, 0.032, Opt.PivotZ, 0.058, 0.022, 0.024, 0.0122);
    AddJuniorSpigotPin(Acc, "Octabank", MountOffset);
    for (int S = -1; S <= 1; S += 2)
        AddYokeTiltLock(Acc, "Octabank", Pivot, S, ArmX + 0.5 * ArmW + 0.003, ArmX - 0.5 * ArmW, 0.105, 0.024, 0.032);

    // ── Monolight housing: single revolved meridian w/ integral Bowens flange & front flash well ──
    WeldmentBuilder Head(Acc, "OctabankMonolightStrobeHousing", "GunmetalAnodized", "BodyAnodized");
    Head.Revolve("MonolightBarrelMeridian", HF.At(0.0, -0.190, 0.0), Fwd,
                 { { 0.000, 0.000 }, { 0.070, 0.000 }, { 0.086, 0.016 }, { 0.086, 0.250 },
                   { 0.101, 0.256 }, { 0.101, 0.268 }, { 0.086, 0.272 }, { 0.084, 0.280 },
                   { 0.064, 0.280 }, { 0.064, 0.246 }, { 0.000, 0.246 } });
    for (int S = -1; S <= 1; S += 2)
    {
        Head.RoundBar(S > 0 ? "MonolightTrunnionBossR" : "MonolightTrunnionBossL",
                      HF.At(double(S) * 0.078, 0.0, 0.0), HF.At(double(S) * 0.105, 0.0, 0.0), 0.023);
    }
    Head.CutBore("MonolightTrunnionLineBore", HF.At(-0.112, 0.0, 0.0), HF.At(+0.112, 0.0, 0.0), 0.0122);
    // Recessed top & side cooling louver pockets (3 mm deep, never perforate into flash well).
    const OrthonormalBasis TopCut = ConstructCustomBasis(HF.At(0.0, 0.0, 0.090), { 1.0, 0.0, 0.0 }, Fwd); // Z = -Up
    for (int L = 0; L < 5; ++L)
    {
        const double Sc = -0.142 + double(L) * 0.030;
        Head.CutBox(IndexedTag("MonolightTopLouver", L + 1).c_str(), TopCut, 0.0, Sc, 0.072, 0.013, 0.011, 0.004);
    }
    // Shallow rear OLED bezel recess on rear cap (S = -0.190 flat disk R=0.070).
    Head.CutBox("MonolightRearOledPocket",
                ConstructCustomBasis(HF.At(0.0, -0.194, 0.0), { 1.0, 0.0, 0.0 }, UpH), // Z = X x Up = -Fwd -> +S
                0.024, 0.020, 0.048, 0.026, 0.0065, 0.003);
    Head.Finish(BlendProfile::Chamfer, 0.0007, 0.006);

    // Flash tube + modeling dome (one solid emitter body; channel flips with LampLit).
    WeldmentBuilder Flash(Acc, "OctabankFlashTubeEmitter", "SatinPlastic", Opt.LampLit ? "LampEmissive" : "OpticGlass");
    Flash.Revolve("OctabankFlashCapsule", HF.At(0.0, 0.057, 0.0), Fwd,
                  { { 0.000, 0.000 }, { 0.026, 0.000 }, { 0.026, 0.012 }, { 0.036, 0.020 },
                    { 0.036, 0.040 }, { 0.024, 0.044 }, { 0.016, 0.050 }, { 0.000, 0.058 } });
    Flash.Finish(BlendProfile::Fillet, 0.0006, 0.004);

    // Rear OLED glass seated in pocket (pocket floor S = -0.1875; glass S = -0.1892..-0.1880).
    WeldmentBuilder Oled(Acc, "OctabankRearStatusOled", "SteelBlue", "MonitorGlass");
    Oled.BoxOn("RearOledGlass", ConstructCustomBasis(HF.At(0.0, -0.1895, 0.0), { 1.0, 0.0, 0.0 }, UpH),
               0.024, 0.020, 0.044, 0.022, 0.0016, 0.002);
    Oled.Finish();
    for (int K = 0; K < 2; ++K)
    {
        AddScallopedKnob(Acc, IndexedTag("OctabankRearEncoderKnob", K + 1),
                         HF.At(-0.030, -0.190, K == 0 ? -0.016 : +0.016), -Fwd, 0.010, 0.012, "Hardware", "GlossBlackPlastic");
    }

    // Rear U grab handle on face-seated standoff bosses (entirely behind rear cap S <= -0.190).
    WeldmentBuilder Handle(Acc, "OctabankRearGrabHandleWeldment", "CncAluminium", "BracketSteel");
    for (double H : { -0.044, +0.044 })
    {
        Handle.RoundBar("HandleStandoff", HF.At(0.0, -0.190, H), HF.At(0.0, -0.212, H), 0.0095);
        Handle.RoundBar("HandleLeg", HF.At(0.0, -0.210, H), HF.At(0.0, -0.262, H), 0.0072);
    }
    Handle.RoundBar("HandleCrossbarCore", HF.At(0.0, -0.262, -0.056), HF.At(0.0, -0.262, +0.056), 0.0088);
    Handle.Finish(BlendProfile::Chamfer, 0.0005, 0.004);
    WeldmentBuilder Grip(Acc, "OctabankGrabHandleRubberSleeve", "VulcanRubber", "RubberGrip");
    Grip.Revolve("HandleGripSleeve", HF.At(0.0, -0.262, -0.032), UpH,
                 { { 0.0090, 0.0 }, { 0.0122, 0.0 }, { 0.0122, 0.064 }, { 0.0090, 0.064 } });
    Grip.Finish(BlendProfile::Chamfer, 0.0006, 0.004);

    // Bowens speedring: bayonet rear lugs behind flange + front retaining ring + 8 bored rod sockets.
    WeldmentBuilder RingW(Acc, "OctabankBowensSpeedring", "CncAluminium", "MachinedAlu");
    // Single L-section Bowens cup: rear skirt R_in=0.1025 slips over R=0.101 flange (S=0.066..0.078);
    // front lip R_in=0.0875 at S=0.079..0.102 retains flange axially; 3 inward tabs lock behind flange.
    RingW.Revolve("SpeedringCupMeridian", HF.Pivot, Fwd,
                  { { 0.0875, 0.0790 }, { 0.1025, 0.0790 }, { 0.1025, 0.0580 },
                    { 0.1180, 0.0580 }, { 0.1180, 0.1020 }, { 0.0875, 0.1020 } });
    for (int Lug = 0; Lug < 3; ++Lug)
    {
        const double  A = TwoPiConstant * double(Lug) / 3.0 + 0.35;
        const Vector3 M = HF.Rad(A), T = Cross(Fwd, M);
        RingW.BoxOn(IndexedTag("SpeedringBayonetTab", Lug + 1).c_str(),
                    ConstructCustomBasis(HF.At(0.0, 0.0595, 0.0) + M * 0.0965 - T * 0.020, Fwd, M),
                    0.0, 0.0, 0.0055, 0.0150, 0.040, 0.0); // S=0.0595..0.0650, R=0.089..0.104 (embeds 1.5 mm in cup wall)
    }
    const std::vector<Vector2> Stations { { 0.104, 0.134 }, { 0.264, 0.361 }, { 0.424, 0.455 }, { 0.584, 0.525 } };
    for (int Rb = 0; Rb < Facets; ++Rb)
    {
        const double  A = Phase + TwoPiConstant * double(Rb) / double(Facets);
        const Vector3 M = HF.Rad(A);
        RingW.RoundBar(IndexedTag("SpeedringRodSocketBoss", Rb + 1).c_str(),
                       HF.At(0.0, 0.091, 0.0) + M * 0.112, HF.At(0.0, 0.091, 0.0) + M * 0.138, 0.0085);
        RingW.CutBore(IndexedTag("SpeedringRodSocketBore", Rb + 1).c_str(),
                      HF.At(0.0, 0.091, 0.0) + M * 0.106,
                      HF.At(0.0, 0.091, 0.0) + M * 0.142, 0.0031);
    }
    RingW.Finish(BlendProfile::Chamfer, 0.0005, 0.005);
    AddScallopedKnob(Acc, "OctabankSpeedringLockKnob", HF.At(0.0, 0.091, 0.0) + UpH * 0.1185, UpH,
                     0.013, 0.014, "ControlAccent", "GlossBlackPlastic");

    // Faceted ripstop canopy shell (single manifold union of 24 coplanar skinned prisms).
    WeldmentBuilder Canopy(Acc, "OctabankModifierCanopyShell", "RipstopNylon", "SoftboxFabric");
    AddFacetedCanopy(Canopy, HF, Facets, Phase, Stations, 0.0024, 0.0045, 0.0030);
    Canopy.Finish();

    // 8 carbon ribs from speedring sockets along inner vertex crease to front rim pockets.
    for (int Rb = 0; Rb < Facets; ++Rb)
    {
        const double A = Phase + TwoPiConstant * double(Rb) / double(Facets);
        std::vector<Vector2> NodesSR { { 0.091, 0.114 }, { 0.098, 0.1270 } };
        for (const Vector2& St : Stations)
            NodesSR.push_back({ St.X, St.Y - 0.0056 });
        NodesSR.back() = { Stations.back().X + 0.0015, Stations.back().Y - 0.0050 };
        AddSweptRib(Acc, IndexedTag("OctabankCanopyRibRod", Rb + 1), HF, A, NodesSR, 0.0028, "CarbonFibre", "CarbonWeave");
    }

    // Optional inner baffle at S = 0.320 (central strobe pass-through R = 0.085).
    if (Opt.InnerBaffle)
    {
        const double Sb = 0.320;
        const double Rb = Stations[1].Y + (Stations[2].Y - Stations[1].Y) * (Sb - Stations[1].X) / (Stations[2].X - Stations[1].X);
        const double Slope = (Stations[2].Y - Stations[1].Y) * std::cos(Phase) / (Stations[2].X - Stations[1].X);
        const double AIn = Rb * std::cos(Phase) - 0.0024 * std::hypot(1.0, Slope);
        WeldmentBuilder Baffle(Acc, "OctabankInnerBaffleDiffuser", "WovenFabric", Opt.LampLit ? "BacklitSilk" : "DiffuserSilk");
        AddPolygonPlate(Baffle, "InnerBaffleOctagon", HF, Sb, AIn - 0.0035, Facets, Phase, 0.0012);
        Baffle.CutBore("InnerBaffleStrobePassThrough", HF.At(0.0, Sb - 0.004, 0.0), HF.At(0.0, Sb + 0.005, 0.0), 0.085);
        Baffle.Finish();
    }

    // Optional recessed front silk at S = 0.560 + 8 hook-and-loop retainer tabs.
    if (Opt.FrontDiffuser)
    {
        const double Sf = 0.560;
        const double Rf = Stations[2].Y + (Stations[3].Y - Stations[2].Y) * (Sf - Stations[2].X) / (Stations[3].X - Stations[2].X);
        const double Slope = (Stations[3].Y - Stations[2].Y) * std::cos(Phase) / (Stations[3].X - Stations[2].X);
        const double AIn = Rf * std::cos(Phase) - 0.0024 * std::hypot(1.0, Slope);
        WeldmentBuilder Silk(Acc, "OctabankFrontSilkDiffuser", "WovenFabric", Opt.LampLit ? "BacklitSilk" : "DiffuserSilk");
        AddPolygonPlate(Silk, "FrontSilkOctagon", HF, Sf, AIn - 0.0025, Facets, Phase, 0.0015);
        Silk.Finish();

        for (int Tb = 0; Tb < Facets; ++Tb)
        {
            const double  A = Phase + TwoPiConstant * (double(Tb) + 0.5) / double(Facets);
            const Vector3 M = HF.Rad(A);
            WeldmentBuilder Tab(Acc, IndexedTag("OctabankDiffuserRetainerTab", Tb + 1), "RipstopNylon", "SoftboxFabric");
            Tab.Member("SilkHookLoopTab",
                       HF.Pivot + Fwd * (Sf + 0.0025) + M * (AIn - 0.018),
                       HF.Pivot + Fwd * (Sf + 0.0025) + M * (AIn + 0.0012),
                       0.024, 0.0014, Fwd, 0.0);
            Tab.Finish();
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                  2. 16-FACET DEEP PARABOLIC SILVER BOUNCE UMBRELLA
//------------------------------------------------------------------------------------------------------------------------

void PopulateParabolicUmbrella(SolidArcCadAccumulator& Acc, Vector3 MountOffset, const ParabolicUmbrellaOptions& Opt)
{
    const Vector3   Pivot { MountOffset.X, MountOffset.Y, MountOffset.Z + Opt.PivotZ };
    const HeadFrame HF = MakeHeadFrame(Pivot, Opt.HeadTiltDeg);
    const Vector3   Fwd = HF.Fwd, UpH = HF.Up;
    constexpr int   Facets = 16;
    const double    Phase  = PiConstant / double(Facets);
    const double    ArmX = 0.068, ArmW = 0.020;
    const double    FocusS = std::clamp(Opt.FocusPosition, 0.260, 0.440);

    // ── Stationary stirrup yoke (entirely behind canopy apex) + junior spigot + rosette locks ──
    AddStirrupYoke(Acc, "ParabolicSwivelBracket", MountOffset, ArmX, ArmW, 0.028, Opt.PivotZ, 0.058, 0.022, 0.022, 0.0122);
    AddJuniorSpigotPin(Acc, "ParabolicSwivelBracket", MountOffset);
    for (int S = -1; S <= 1; S += 2)
        AddYokeTiltLock(Acc, "ParabolicSwivelBracket", Pivot, S, ArmX + 0.5 * ArmW + 0.003, ArmX - 0.5 * ArmW, 0.046, 0.020, 0.028);

    // ── Tilting rear tilt cradle & apex ferrule (radial envelope < 0.046 < yoke inner X = 0.058 at every tilt) ──
    WeldmentBuilder Cradle(Acc, "ParabolicApexTiltCradleHousing", "GunmetalAnodized", "BodyAnodized");
    Cradle.Revolve("ApexFerruleMeridian", HF.At(0.0, 0.018, 0.0), Fwd,
                   { { 0.0084, 0.000 }, { 0.040, 0.000 }, { 0.042, 0.004 }, { 0.042, 0.036 },
                     { 0.026, 0.040 }, { 0.026, 0.084 }, { 0.031, 0.086 }, { 0.031, 0.090 }, { 0.0084, 0.090 } });
    for (int S = -1; S <= 1; S += 2)
    {
        const double Sx = double(S);
        Cradle.RoundBar(S > 0 ? "CradleTrunnionBossR" : "CradleTrunnionBossL",
                        HF.At(0.0, 0.0, 0.0), HF.At(Sx * 0.046, 0.0, 0.0), 0.019);
        Cradle.Member(S > 0 ? "CradleTiltWebR" : "CradleTiltWebL",
                      HF.At(Sx * 0.034, 0.004, 0.0), HF.At(Sx * 0.034, 0.028, 0.0), 0.020, 0.032, UpH, 0.002);
    }
    Cradle.CutBore("CradleTrunnionLineBore", HF.At(-0.052, 0.0, 0.0), HF.At(+0.052, 0.0, 0.0), 0.0122);
    // Ferrule bore R = 0.0084 already leaves 0.4 mm radial clearance around Ø16 mm center shaft.
    Cradle.Finish(BlendProfile::Chamfer, 0.0005, 0.005);

    // ── Turned chromed center shaft (rear stop shoulder behind cradle, front tip cap at S = 0.460) ──
    WeldmentBuilder Shaft(Acc, "ParabolicUmbrellaCenterShaft", "ClassAChrome", "Hardware");
    Shaft.Revolve("CenterShaftMeridian", HF.At(0.0, 0.004, 0.0), Fwd,
                  { { 0.000, 0.000 }, { 0.013, 0.000 }, { 0.013, 0.010 }, { 0.008, 0.014 },
                    { 0.008, 0.444 }, { 0.0115, 0.448 }, { 0.0115, 0.456 }, { 0.000, 0.456 } });
    Shaft.Finish(BlendProfile::Chamfer, 0.0004, 0.004);

    // ── 16-facet silver parabolic canopy (3 axial bands x 16 facets = 48 coplanar skinned prisms) ──
    const std::vector<Vector2> Stations { { 0.106, 0.033 }, { 0.180, 0.268 }, { 0.420, 0.537 }, { 0.700, 0.735 } };
    WeldmentBuilder Canopy(Acc, "ParabolicSilverCanopyShell", "BrushedSteel", "ReflectorSilver");
    AddFacetedCanopy(Canopy, HF, Facets, Phase, Stations, 0.0018, 0.0040, 0.0030);
    Canopy.Finish();

    // ── 16 spring-steel ribs seated in apex ferrule sockets & sewn inner crease sleeves ──
    for (int Rb = 0; Rb < Facets; ++Rb)
    {
        const double A = Phase + TwoPiConstant * double(Rb) / double(Facets);
        std::vector<Vector2> NodesSR { { 0.096, 0.024 } };
        for (const Vector2& St : Stations)
            NodesSR.push_back({ St.X, St.Y - 0.0046 });
        NodesSR.back() = { Stations.back().X + 0.0015, Stations.back().Y - 0.0040 };
        AddSweptRib(Acc, IndexedTag("ParabolicCanopyRibRod", Rb + 1), HF, A, NodesSR, 0.0022, "ClassAChrome", "Hardware");
    }

    // ── Focus-slider split collar on shaft + double-shear drop cheeks carrying the inward bounce strobe ──
    const double HStrobe = -0.068;
    WeldmentBuilder Slider(Acc, "ParabolicFocusSliderBracket", "GunmetalAnodized", "BracketSteel");
    Slider.Revolve("FocusSplitSleeve", HF.At(0.0, FocusS - 0.012, 0.0), Fwd,
                   { { 0.0083, 0.000 }, { 0.016, 0.000 }, { 0.016, 0.024 }, { 0.0083, 0.024 } });
    // One-piece Pi bridge: web H in [-0.012, -0.006] embeds 4 mm into sleeve bottom (-0.016) and clears
    // strobe crown (-0.016) by 4 mm; double-shear legs at |X| in [0.0535, 0.0575] straddle strobe R=0.052.
    {
        const double FootH = HStrobe - 0.020;
        const std::vector<Vector2> PiProf {
            { -0.0575, FootH }, { -0.0575, -0.0060 }, { +0.0575, -0.0060 }, { +0.0575, FootH },
            { +0.0535, FootH }, { +0.0535, -0.0120 }, { -0.0535, -0.0120 }, { -0.0535, FootH }
        };
        const OrthonormalBasis Pb = ConstructCustomBasis(HF.At(0.0, FocusS - 0.018, 0.0), { 1.0, 0.0, 0.0 }, HF.Up); // X x Up = +Fwd
        Slider.Contour("FocusPiBridge", Pb, PiProf, 0.024, 0.0); // S in [FocusS - 0.018, FocusS + 0.006]
        for (int S = -1; S <= 1; S += 2)
        {
            const double X0 = (S > 0) ? 0.049 : -0.062;
            const double X1 = (S > 0) ? 0.062 : -0.049;
            Slider.CutBore(S > 0 ? "FocusCheekPinBoreR" : "FocusCheekPinBoreL",
                           HF.At(X0, FocusS - 0.006, HStrobe), HF.At(X1, FocusS - 0.006, HStrobe), 0.0042);
        }
    }
    // Pinch clamp slit + M6 pinch screw boss on sleeve top.
    Slider.CutBox("FocusSleeveSplit", ConstructCustomBasis(HF.At(0.0, FocusS, 0.020), { 1.0, 0.0, 0.0 }, Fwd),
                  0.0, 0.0, 0.0022, 0.030, 0.014, 0.0);
    Slider.Finish(BlendProfile::Chamfer, 0.0004, 0.004);
    AddScallopedKnob(Acc, "ParabolicFocusLockKnob", HF.At(0.022, FocusS, 0.0), { 1.0, 0.0, 0.0 },
                     0.014, 0.014, "ControlAccent", "GlossBlackPlastic");

    // ── Inward-aimed bounce monolight + spill-kill reflector (single closed hollow meridian around -Fwd) ──
    // Spill-kill rim at S = FocusS - 0.068 opens toward -Fwd into the dish; barrel runs aft along +Fwd to FocusS + 0.096.
    const Vector3 StrobeOrigin = HF.At(0.0, FocusS - 0.068, HStrobe);
    WeldmentBuilder Strobe(Acc, "ParabolicInwardBounceStrobeHousing", "GunmetalAnodized", "BodyAnodized");
    Strobe.Revolve("InwardStrobeMeridian", StrobeOrigin, Fwd,
                   { { 0.000, 0.028 }, { 0.044, 0.028 }, { 0.090, 0.002 }, { 0.096, 0.000 },
                     { 0.096, 0.005 }, { 0.056, 0.030 }, { 0.052, 0.034 }, { 0.052, 0.150 },
                     { 0.042, 0.164 }, { 0.000, 0.164 } });
    Strobe.CutBore("InwardStrobeTrunnionBore",
                   HF.At(-0.056, FocusS - 0.006, HStrobe), HF.At(+0.056, FocusS - 0.006, HStrobe), 0.0042);
    for (int L = 0; L < 4; ++L)
    {
        const double Hp = HStrobe + 0.055;
        Strobe.CutBox(IndexedTag("InwardStrobeLouver", L + 1).c_str(),
                      ConstructCustomBasis(HF.At(0.0, FocusS + 0.012 + double(L) * 0.015, Hp), { 1.0, 0.0, 0.0 }, Fwd),
                      0.0, 0.0, 0.056, 0.007, 0.0055, 0.002);
    }
    Strobe.Finish(BlendProfile::Chamfer, 0.0005, 0.005);

    for (int S = -1; S <= 1; S += 2)
        AddShoulderedPin(Acc, IndexedTag("ParabolicStrobeTiltPin", S > 0 ? 2 : 1),
                         HF.At(double(S) * 0.0555, FocusS - 0.006, HStrobe), { 1.0, 0.0, 0.0 }, 0.0022, 0.0040);

    // Quartz flash dome seated on reflector floor (h = 0.028 along -Fwd -> S = FocusS - 0.068).
    WeldmentBuilder Dome(Acc, "ParabolicQuartzFlashEmitter", "SatinPlastic", Opt.LampLit ? "LampEmissive" : "OpticGlass");
    Dome.Revolve("BounceFlashDome", HF.At(0.0, FocusS - 0.040, HStrobe), -Fwd,
                 { { 0.000, 0.000 }, { 0.026, 0.000 }, { 0.029, 0.008 }, { 0.023, 0.024 }, { 0.000, 0.031 } });
    Dome.Finish(BlendProfile::Fillet, 0.0006, 0.004);

    // Optional front diffusion sock stretched 2 mm outside front rim w/ elastic cuff.
    if (Opt.DiffuserSock)
    {
        WeldmentBuilder Sock(Acc, "ParabolicFrontDiffuserSock", "WovenFabric", Opt.LampLit ? "BacklitSilk" : "DiffuserSilk");
        AddPolygonPlate(Sock, "ParabolicSockFace", HF, 0.706, Stations.back().Y * std::cos(Phase) + 0.0035, Facets, Phase, 0.0012);
        const std::vector<Vector2> Cuff { { 0.676, Stations.back().Y + 0.0032 }, { 0.706, Stations.back().Y + 0.0032 } };
        AddFacetedCanopy(Sock, HF, Facets, Phase, Cuff, 0.0014, 0.0030, 0.0020);
        Sock.Finish();
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                  3. 7.2 M x 4.0 M SUSPENDED OVERHEAD SILK SOFTBOX BANK
//------------------------------------------------------------------------------------------------------------------------

void PopulateOverheadSoftboxBank(SolidArcCadAccumulator& Acc, Vector3 C, const OverheadSoftboxOptions& Opt)
{
    const double Hx0 = 0.5 * std::clamp(Opt.ApertureW, 4.8, 8.4);
    const double Hy0 = 0.5 * std::clamp(Opt.ApertureD, 2.8, 5.2);
    const double Hx1 = Hx0 - 0.380, Hy1 = Hy0 - 0.320;
    const double Z0 = -0.220, Z1 = +0.200;
    const double DZ = Z1 - Z0;
    const double CosX = DZ / std::hypot(DZ, Hx0 - Hx1); // ±X wall normal Z cosine
    const double CosY = DZ / std::hypot(DZ, Hy0 - Hy1); // ±Y wall normal Z cosine
    const auto HxAt = [&](double Z) { return Hx0 - (Hx0 - Hx1) * ((Z - Z0) / DZ); };
    const auto HyAt = [&](double Z) { return Hy0 - (Hy0 - Hy1) * ((Z - Z0) / DZ); };

    // ── A. 4-wall mitered ripstop tapered skirt + reinforced bottom hem + outward top bolt flange ──
    const double Ext = 0.018;
    WeldmentBuilder Skirt(Acc, "OverheadSoftboxTaperedSkirtShell", "RipstopNylon", "SoftboxFabric");
    const std::vector<std::vector<Vector3>> Walls {
        { C + Vector3{ -Hx0 - Ext, +Hy0, Z0 }, C + Vector3{ +Hx0 + Ext, +Hy0, Z0 },
          C + Vector3{ +Hx1 + Ext, +Hy1, Z1 }, C + Vector3{ -Hx1 + Ext, +Hy1, Z1 } },
        { C + Vector3{ -Hx0 - Ext, -Hy0, Z0 }, C + Vector3{ +Hx0 + Ext, -Hy0, Z0 },
          C + Vector3{ +Hx1 + Ext, -Hy1, Z1 }, C + Vector3{ -Hx1 + Ext, -Hy1, Z1 } },
        { C + Vector3{ +Hx0, -Hy0 - Ext, Z0 }, C + Vector3{ +Hx0, +Hy0 + Ext, Z0 },
          C + Vector3{ +Hx1, +Hy1 + Ext, Z1 }, C + Vector3{ +Hx1, -Hy1 - Ext, Z1 } },
        { C + Vector3{ -Hx0, -Hy0 - Ext, Z0 }, C + Vector3{ -Hx0, +Hy0 + Ext, Z0 },
          C + Vector3{ -Hx1, +Hy1 + Ext, Z1 }, C + Vector3{ -Hx1, -Hy1 - Ext, Z1 } },
    };
    const std::vector<Vector3> WallHints { { 0.0, 1.0, 0.0 }, { 0.0, -1.0, 0.0 }, { 1.0, 0.0, 0.0 }, { -1.0, 0.0, 0.0 } };
    for (int Wi = 0; Wi < 4; ++Wi)
    {
        AddOuterSkinnedPanel(Skirt, IndexedTag("SkirtWallPanel", Wi + 1).c_str(), Walls[Wi], 0.0035, WallHints[Wi]);
        // Thickened lower hem (36 mm tall, 9 mm inward) — volumetrically overlaps the 3.5 mm wall panel.
        const double Zh = Z0 + 0.036;
        std::vector<Vector3> Hem = Walls[Wi];
        Hem[2] = C + Vector3 { (Walls[Wi][2].X - C.X > 0.0 ? 1.0 : -1.0) * (HxAt(Zh) + ((Wi < 2) ? Ext : 0.0)),
                               (Walls[Wi][2].Y - C.Y > 0.0 ? 1.0 : -1.0) * (HyAt(Zh) + ((Wi >= 2) ? Ext : 0.0)), Zh };
        // Rebuild hem corners explicitly per wall orientation.
        if (Wi < 2)
        {
            const double Sy = (Wi == 0) ? 1.0 : -1.0;
            Hem = { C + Vector3{ -Hx0 - Ext, Sy * Hy0, Z0 }, C + Vector3{ +Hx0 + Ext, Sy * Hy0, Z0 },
                    C + Vector3{ +HxAt(Zh) + Ext, Sy * HyAt(Zh), Zh }, C + Vector3{ -HxAt(Zh) - Ext, Sy * HyAt(Zh), Zh } };
        }
        else
        {
            const double Sx = (Wi == 2) ? 1.0 : -1.0;
            Hem = { C + Vector3{ Sx * Hx0, -Hy0 - Ext, Z0 }, C + Vector3{ Sx * Hx0, +Hy0 + Ext, Z0 },
                    C + Vector3{ Sx * HxAt(Zh), +HyAt(Zh) + Ext, Zh }, C + Vector3{ Sx * HxAt(Zh), -HyAt(Zh) - Ext, Zh } };
        }
        AddOuterSkinnedPanel(Skirt, IndexedTag("SkirtReinforcedHem", Wi + 1).c_str(), Hem, 0.0090, WallHints[Wi]);
    }
    // Top outward mounting flanges at Z in [Z1 - 0.004, Z1] (reaches under truss bottom chords at Hx1+0.026).
    Skirt.BoxOn("SkirtTopFlangeLongPort",     ConstructBasisXY(C + Vector3{ 0.0, +Hy1 + 0.013, Z1 - 0.004 }), 0.0, 0.0, 2.0 * Hx1 + 0.056, 0.032, 0.004, 0.0);
    Skirt.BoxOn("SkirtTopFlangeLongStarboard",ConstructBasisXY(C + Vector3{ 0.0, -Hy1 - 0.013, Z1 - 0.004 }), 0.0, 0.0, 2.0 * Hx1 + 0.056, 0.032, 0.004, 0.0);
    Skirt.BoxOn("SkirtTopFlangeShortFront",   ConstructBasisXY(C + Vector3{ +Hx1 + 0.013, 0.0, Z1 - 0.004 }), 0.0, 0.0, 0.032, 2.0 * Hy1 + 0.024, 0.004, 0.0);
    Skirt.BoxOn("SkirtTopFlangeShortRear",    ConstructBasisXY(C + Vector3{ -Hx1 - 0.013, 0.0, Z1 - 0.004 }), 0.0, 0.0, 0.032, 2.0 * Hy1 + 0.024, 0.004, 0.0);
    Skirt.Finish();

    // ── B. Welded lower aperture aluminum frame tucked inside the reinforced hem ──
    const double ZFrame = Z0 + 0.018;
    const double ZFrameHigh = ZFrame + 0.009; // skirt narrows with +Z: top of frame is narrowest section
    const double Fx = HxAt(ZFrameHigh) - 0.0090 / CosX - 0.0030;
    const double Fy = HyAt(ZFrameHigh) - 0.0090 / CosY - 0.0030;
    const double Sec = 0.020;
    WeldmentBuilder ApFrame(Acc, "OverheadSoftboxLowerApertureFrame", "CncAluminium", "BodyAnodized");
    for (double Sy : { -1.0, +1.0 })
        ApFrame.Member("ApertureLongChord", C + Vector3{ -Fx, Sy * (Fy - 0.5 * Sec), ZFrame }, C + Vector3{ +Fx, Sy * (Fy - 0.5 * Sec), ZFrame },
                       Sec, 0.018, { 0.0, 0.0, 1.0 }, 0.0);
    for (double Sx : { -1.0, +1.0 })
        ApFrame.Member("ApertureShortChord", C + Vector3{ Sx * (Fx - 0.5 * Sec), -Fy, ZFrame }, C + Vector3{ Sx * (Fx - 0.5 * Sec), +Fy, ZFrame },
                       Sec, 0.018, { 0.0, 0.0, 1.0 }, 0.0);
    ApFrame.Finish(BlendProfile::Chamfer, 0.0008, 0.010);

    // ── C. Recessed tensioned front silk resting on aperture frame top face (Z = ZFrame + 0.009) ──
    const double ZSilk = ZFrame + 0.009;
    WeldmentBuilder Silk(Acc, "OverheadSoftboxSilkDiffuser", "WovenFabric", Opt.LampLit ? "BacklitSilk" : "DiffuserSilk");
    Silk.BoxOn("OverheadSilkSheet", ConstructBasisXY(C + Vector3{ 0.0, 0.0, ZSilk }),
               0.0, 0.0, 2.0 * Fx - 0.006, 2.0 * Fy - 0.006, 0.0015, 0.012);
    Silk.Finish();

    // ── D. Optional mid-chamber inner baffle w/ 8 perimeter spring tabs ──
    if (Opt.InnerBaffle)
    {
        const double Zb = Z0 + 0.55 * DZ;
        const double Bx = HxAt(Zb) - 0.0035 / CosX - 0.008;
        const double By = HyAt(Zb) - 0.0035 / CosY - 0.008;
        WeldmentBuilder Baffle(Acc, "OverheadSoftboxInnerBaffleDiffuser", "WovenFabric", Opt.LampLit ? "BacklitSilk" : "DiffuserSilk");
        Baffle.BoxOn("OverheadInnerBaffleSheet", ConstructBasisXY(C + Vector3{ 0.0, 0.0, Zb }),
                     0.0, 0.0, 2.0 * Bx, 2.0 * By, 0.0015, 0.010);
        Baffle.Finish();
        int TabOrd = 0;
        for (double Frac : { -0.5, 0.0, +0.5 })
        {
            for (double Sy : { -1.0, +1.0 })
            {
                WeldmentBuilder Tab(Acc, IndexedTag("OverheadSoftboxBaffleTab", ++TabOrd), "RipstopNylon", "SoftboxFabric");
                Tab.Member("BaffleSpringTab", C + Vector3{ Frac * Bx, Sy * (By - 0.020), Zb + 0.0015 },
                           C + Vector3{ Frac * Bx, Sy * (By + 0.009), Zb + 0.0015 }, 0.030, 0.0015, { 0.0, 0.0, 1.0 }, 0.0);
                Tab.Finish();
            }
        }
        for (double Sy : { -1.0, +1.0 })
        {
            for (double Sx : { -1.0, +1.0 })
            {
                WeldmentBuilder Tab(Acc, IndexedTag("OverheadSoftboxBaffleTab", ++TabOrd), "RipstopNylon", "SoftboxFabric");
                Tab.Member("BaffleSpringTab", C + Vector3{ Sx * (Bx - 0.020), Sy * 0.5 * By, Zb + 0.0015 },
                           C + Vector3{ Sx * (Bx + 0.009), Sy * 0.5 * By, Zb + 0.0015 }, 0.030, 0.0015, { 0.0, 0.0, 1.0 }, 0.0);
                Tab.Finish();
            }
        }
    }

    // ── E. Optional 26 mm eggcrate fabric honeycomb nested inside lower aperture frame ──
    if (Opt.Honeycomb)
    {
        const double Gx = Fx - Sec - 0.0025, Gy = Fy - Sec - 0.0025;
        const double Pitch = 0.240;
        const double Gh = 0.025;
        WeldmentBuilder Grid(Acc, "OverheadSoftboxHoneycombLouver", "RipstopNylon", "FlagCloth");
        const int Nx = std::max(2, int(std::floor((2.0 * Gx) / Pitch)));
        const int Ny = std::max(2, int(std::floor((2.0 * Gy) / Pitch)));
        for (int I = 0; I <= Nx; ++I)
        {
            const double X = -Gx + (2.0 * Gx) * double(I) / double(Nx);
            Grid.BoxOn(IndexedTag("EggcrateStripX", I).c_str(), ConstructBasisXY(C + Vector3{ X, 0.0, ZSilk - Gh }),
                       0.0, 0.0, 0.0014, 2.0 * Gy, Gh, 0.0);
        }
        for (int J = 0; J <= Ny; ++J)
        {
            const double Y = -Gy + (2.0 * Gy) * double(J) / double(Ny);
            Grid.BoxOn(IndexedTag("EggcrateStripY", J).c_str(), ConstructBasisXY(C + Vector3{ 0.0, Y, ZSilk - Gh }),
                       0.0, 0.0, 2.0 * Gx, 0.0014, Gh, 0.0);
        }
        Grid.Finish();
    }

    // ── F. 3D Warren space-frame aluminum truss (bottom Z=0.204..0.236, top Z=0.316..0.348) ──
    const double Tx = Hx1 + 0.040, Ty = Hy1 + 0.040; // inner chord face Hx1+0.024 clears sloped skirt above Z1
    const double ZBot = Z1 + 0.020, ZTop = ZBot + 0.112;
    const double Chord = 0.032;
    const double RibX = 0.5 * Tx;
    WeldmentBuilder Truss(Acc, "OverheadSoftboxTopTrussWeldment", "CncAluminium", "MachinedAlu");
    const double Hc = 0.5 * Chord; // 0.016
    for (double Zc : { ZBot, ZTop })
    {
        // Long chords run full outer-face to outer-face; perpendicular members butt 2 mm into host chords.
        for (double Sy : { -1.0, +1.0 })
            Truss.Member("TrussPerimeterLong", C + Vector3{ -Tx - Hc, Sy * Ty, Zc }, C + Vector3{ +Tx + Hc, Sy * Ty, Zc }, Chord, Chord, { 0.0, 0.0, 1.0 }, 0.0);
        for (double Sx : { -1.0, +1.0 })
            Truss.Member("TrussPerimeterShort", C + Vector3{ Sx * Tx, -Ty + Hc - 0.002, Zc }, C + Vector3{ Sx * Tx, +Ty - Hc + 0.002, Zc }, 0.028, 0.028, { 0.0, 0.0, 1.0 }, 0.0);
        // Strict 2 mm hierarchy (32 > 28 > 24 > 18 mm): no two fused members share coplanar faces or tangent edges.
        Truss.Member("TrussCenterSpine", C + Vector3{ -Tx + 0.012, 0.0, Zc }, C + Vector3{ +Tx - 0.012, 0.0, Zc }, 0.024, 0.024, { 0.0, 0.0, 1.0 }, 0.0);
        for (double Sx : { -1.0, +1.0 })
            Truss.Member("TrussCrossRib", C + Vector3{ Sx * RibX, -Ty + 0.012, Zc }, C + Vector3{ Sx * RibX, +Ty - 0.012, Zc }, 0.024, 0.024, { 0.0, 0.0, 1.0 }, 0.0);
    }
    const std::vector<double> XNodes { -Tx, -RibX, 0.0, +RibX, +Tx };
    const std::vector<double> YNodes { -Ty, 0.0, +Ty };
    // Posts butt 6 mm into top/bottom chords, keeping end caps 10 mm clear of outer Z faces.
    for (double Sy : { -1.0, +1.0 })
    {
        for (std::size_t I = 0; I < XNodes.size(); ++I)
        {
            Truss.Member("TrussVerticalPost", C + Vector3{ XNodes[I], Sy * Ty, ZBot - 0.006 }, C + Vector3{ XNodes[I], Sy * Ty, ZTop + 0.006 },
                         0.018, 0.018, { 0.0, 1.0, 0.0 }, 0.0);
            if (I + 1u < XNodes.size())
            {
                const Vector3 A = C + Vector3{ XNodes[I], Sy * Ty, (I % 2u == 0u) ? ZBot : ZTop };
                const Vector3 B = C + Vector3{ XNodes[I + 1u], Sy * Ty, (I % 2u == 0u) ? ZTop : ZBot };
                Truss.Member("TrussDiagonalWeb", A, B, 0.012, 0.012, { 0.0, 1.0, 0.0 }, 0.0);
            }
        }
    }
    for (double Xp : XNodes)
    {
        for (std::size_t J = 0; J < YNodes.size(); ++J)
        {
            if (J == 1u)
            {
                Truss.Member("TrussCrossPost", C + Vector3{ Xp, 0.0, ZBot - 0.006 }, C + Vector3{ Xp, 0.0, ZTop + 0.006 },
                             0.018, 0.018, { 1.0, 0.0, 0.0 }, 0.0);
            }
            if (J + 1u < YNodes.size())
            {
                const Vector3 A = C + Vector3{ Xp, YNodes[J], (J % 2u == 0u) ? ZBot : ZTop };
                const Vector3 B = C + Vector3{ Xp, YNodes[J + 1u], (J % 2u == 0u) ? ZTop : ZBot };
                Truss.Member("TrussCrossDiagonal", A, B, 0.012, 0.012, { 1.0, 0.0, 0.0 }, 0.0);
            }
        }
    }
    Truss.Finish();

    // M10 bolts clamping skirt top flange to truss bottom chords (8 perimeter stations).
    int BoltOrd = 0;
    for (double Xb : { -0.70 * Tx, 0.0, +0.70 * Tx })
    {
        for (double Sy : { -1.0, +1.0 })
        {
            AddHexBoltAssembly(Acc, IndexedTag("OverheadSoftboxSkirtClampBolt", ++BoltOrd),
                               C + Vector3{ Xb, Sy * (Hy1 + 0.018), ZBot + 0.5 * Chord }, { 0.0, 0.0, -1.0 },
                               Chord + 0.004, 0.008, "Hardware", "CncAluminium", true);
        }
    }
    for (double Yb : { -0.5 * Ty, +0.5 * Ty })
    {
        for (double Sx : { -1.0, +1.0 })
        {
            AddHexBoltAssembly(Acc, IndexedTag("OverheadSoftboxSkirtClampBolt", ++BoltOrd),
                               C + Vector3{ Sx * (Hx1 + 0.018), Yb, ZBot + 0.5 * Chord }, { 0.0, 0.0, -1.0 },
                               Chord + 0.004, 0.008, "Hardware", "CncAluminium", true);
        }
    }

    // ── G. 3 suspended downward-facing LED engine bars under cross-ribs & spine ──
    const double ZBarTop = ZBot - 0.5 * Chord - 0.010; // 10 mm hanger gap below bottom chord underside
    int BarOrd = 0;
    for (double Yb : { -0.62 * Ty, 0.0, +0.62 * Ty })
    {
        ++BarOrd;
        const double BarLen = 1.72 * Tx;
        WeldmentBuilder Bar(Acc, IndexedTag("OverheadSoftboxLedEngineBar", BarOrd), "GunmetalAnodized", "BodyAnodized");
        Bar.BoxOn("LedEngineChannel", ConstructBasisXY(C + Vector3{ 0.0, Yb, ZBarTop - 0.022 }),
                  0.0, 0.0, BarLen, 0.084, 0.022, 0.004);
        // Hanger posts up into bottom chords at X = ±RibX (for Yb==0, hangers sit on spine at X=±0.35*Tx).
        const double HxHang = (std::abs(Yb) < 1.0e-6) ? (0.35 * Tx) : RibX;
        for (double Sx : { -1.0, +1.0 })
        {
            Bar.Member("LedEngineHanger", C + Vector3{ Sx * HxHang, Yb, ZBarTop - 0.002 },
                       C + Vector3{ Sx * HxHang, Yb, ZBot - 0.5 * Chord + 0.004 }, 0.018, 0.018, { 0.0, 1.0, 0.0 }, 0.0);
        }
        Bar.Finish(BlendProfile::Chamfer, 0.0006, 0.006);

        WeldmentBuilder Strip(Acc, IndexedTag("OverheadSoftboxLedPhosphorEmitter", BarOrd), "SatinPlastic",
                              Opt.LampLit ? "LampEmissive" : "DiffuserSilk");
        Strip.BoxOn("LedPhosphorFilm", ConstructCustomBasis(C + Vector3{ 0.0, Yb, ZBarTop - 0.022 }, { 1.0, 0.0, 0.0 }, { 0.0, -1.0, 0.0 }),
                    0.0, 0.0, BarLen - 0.040, 0.058, 0.0016, 0.002); // Normal = -Z: flush underside mount, zero penetration
        Strip.Finish();
    }

    // ── H. Standoff-mounted twin top DMX driver packs + spine cable harness ──
    const double ZSpineTop = ZTop + 0.5 * Chord;
    for (int P = 0; P < 2; ++P)
    {
        const double Xp = (P == 0) ? (-0.44 * Tx) : (+0.44 * Tx);
        WeldmentBuilder Pack(Acc, P == 0 ? "OverheadSoftboxDmxControllerDriverPort" : "OverheadSoftboxDmxControllerDriverStarboard",
                             "GunmetalAnodized", "BodyAnodized");
        for (double Dx : { -0.170, +0.170 })
        {
            Pack.RoundBar("DriverStandoffFoot", C + Vector3{ Xp + Dx, 0.0, ZSpineTop - 0.003 },
                          C + Vector3{ Xp + Dx, 0.0, ZSpineTop + 0.012 }, 0.009);
        }
        Pack.BoxOn("DriverEnclosure", ConstructBasisXY(C + Vector3{ Xp, 0.0, ZSpineTop + 0.012 }),
                   0.0, 0.0, 0.420, 0.220, 0.086, 0.008);
        Pack.CutBox("DriverOledRecess", ConstructBasisXY(C + Vector3{ Xp, 0.0, ZSpineTop + 0.094 }),
                    0.060, 0.0, 0.110, 0.056, 0.006, 0.004); // +Z cut [0.094, 0.100]: 4 mm pocket into 0.098 top
        Pack.Finish(BlendProfile::Chamfer, 0.0008, 0.008);

        WeldmentBuilder Scr(Acc, P == 0 ? "OverheadSoftboxDmxControllerOledPort" : "OverheadSoftboxDmxControllerOledStarboard",
                            "SteelBlue", "MonitorGlass");
        Scr.BoxOn("DriverOledGlass", ConstructBasisXY(C + Vector3{ Xp + 0.060, 0.0, ZSpineTop + 0.0942 }),
                  0.0, 0.0, 0.104, 0.050, 0.0015, 0.0070);
        Scr.Finish();
    }
    WeldmentBuilder Harness(Acc, "OverheadSoftboxDmxControllerHarness", "VulcanRubber", "CableBlack");
    Harness.RoundBar("SpineHarnessRun", C + Vector3{ -0.44 * Tx - 0.210, 0.0, ZSpineTop + 0.006 },
                     C + Vector3{ +0.44 * Tx + 0.210, 0.0, ZSpineTop + 0.006 }, 0.0045);
    Harness.Finish();

    // ── I. 6 clevis-pinned chromed ceiling suspension drop rods w/ top coupler flanges ──
    if (Opt.CeilingRigging)
    {
        struct RigPt { double X, Y; Vector3 PinAxis; };
        const std::vector<RigPt> Rigs {
            { -Tx, -0.5 * Ty, { 0.0, 1.0, 0.0 } }, { -Tx, +0.5 * Ty, { 0.0, 1.0, 0.0 } },
            { +Tx, -0.5 * Ty, { 0.0, 1.0, 0.0 } }, { +Tx, +0.5 * Ty, { 0.0, 1.0, 0.0 } },
            { 0.0, -Ty, { 1.0, 0.0, 0.0 } },       { 0.0, +Ty, { 1.0, 0.0, 0.0 } },
        };
        for (std::size_t Ri = 0; Ri < Rigs.size(); ++Ri)
        {
            const auto& Rp = Rigs[Ri];
            const int   Ord = int(Ri) + 1;
            const Vector3 Base = C + Vector3{ Rp.X, Rp.Y, ZSpineTop };
            const Vector3 PinC = Base + Vector3{ 0.0, 0.0, 0.028 };
            const Vector3 Side = Rp.PinAxis;
            const Vector3 TanD = Cross(Side, { 0.0, 0.0, 1.0 });

            WeldmentBuilder Lug(Acc, IndexedTag("OverheadSoftboxTrussRiggingClevis", Ord), "CncAluminium", "MachinedAlu");
            for (double S : { -1.0, +1.0 })
            {
                // Build ear as box spanning Z in [ZSpineTop-0.004, ZSpineTop+0.044], width 0.026 along TanD, thickness 0.005 along Side.
                const Vector3 Ec = Base + Side * (S * 0.0085) + Vector3{ 0.0, 0.0, 0.020 };
                Lug.BoxOn("RiggingClevisEar", ConstructCustomBasis(Ec - Side * 0.0025, TanD, { 0.0, 0.0, 1.0 }),
                          0.0, 0.0, 0.028, 0.048, 0.005, 0.0);
            }
            Lug.CutBore("RiggingClevisPinBore", PinC - Side * 0.016, PinC + Side * 0.016, 0.0052);
            Lug.Finish(BlendProfile::Chamfer, 0.0005, 0.005);

            // Drop rod: flat lower tang in clevis slot (|Side| <= 0.0055) + turned transition to Ø32 chrome tube.
            WeldmentBuilder Rod(Acc, IndexedTag("OverheadSoftboxSuspensionDropRod", Ord), "ClassAChrome", "Hardware");
            Rod.BoxOn("DropRodLowerTang", ConstructCustomBasis(Base + Vector3{ 0.0, 0.0, 0.008 } - Side * 0.0050, TanD, { 0.0, 0.0, 1.0 }),
                      0.0, 0.0, 0.020, 0.060, 0.010, 0.0);
            Rod.Revolve("DropRodTube", Base + Vector3{ 0.0, 0.0, 0.062 }, { 0.0, 0.0, 1.0 },
                        { { 0.000, 0.000 }, { 0.016, 0.000 }, { 0.016, 1.020 }, { 0.034, 1.024 }, { 0.034, 1.036 }, { 0.000, 1.036 } });
            Rod.CutBore("DropRodTangPinBore", PinC - Side * 0.010, PinC + Side * 0.010, 0.0052);
            Rod.Finish(BlendProfile::Chamfer, 0.0005, 0.006);

            AddShoulderedPin(Acc, IndexedTag("OverheadSoftboxRiggingClevisPin", Ord), PinC, Side, 0.0112, 0.0050);
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                DOCUMENT ENTRY POINTS & CONTROLS
//------------------------------------------------------------------------------------------------------------------------

void BuildOctabankStrobe(SolidArcCadAccumulator& Acc)
{
    OctabankOptions Opt {};
    Opt.PivotZ        = std::clamp(Acc.ReadScalar("PivotHeight", 0.560), 0.48, 0.64);
    Opt.HeadTiltDeg   = std::clamp(Acc.ReadScalar("HeadTiltDeg", 0.0), -30.0, 40.0);
    Opt.FrontDiffuser = Acc.ReadToggle("FrontDiffuserEnabled", true);
    Opt.InnerBaffle   = Acc.ReadToggle("InnerBaffleEnabled", true);
    Opt.LampLit       = Acc.ReadToggle("LampLit", true);
    PopulateOctabankStrobe(Acc, { 0.0, 0.0, 0.0 }, Opt);
}

void BuildParabolicUmbrella(SolidArcCadAccumulator& Acc)
{
    ParabolicUmbrellaOptions Opt {};
    Opt.PivotZ        = std::clamp(Acc.ReadScalar("PivotHeight", 0.780), 0.70, 0.86);
    Opt.HeadTiltDeg   = std::clamp(Acc.ReadScalar("HeadTiltDeg", 0.0), -30.0, 40.0);
    Opt.FocusPosition = std::clamp(Acc.ReadScalar("FocusPosition", 0.340), 0.260, 0.440);
    Opt.DiffuserSock  = Acc.ReadToggle("DiffuserSockEnabled", false);
    Opt.LampLit       = Acc.ReadToggle("LampLit", true);
    PopulateParabolicUmbrella(Acc, { 0.0, 0.0, 0.0 }, Opt);
}

void BuildOverheadSoftboxBank(SolidArcCadAccumulator& Acc)
{
    OverheadSoftboxOptions Opt {};
    Opt.ApertureW      = std::clamp(Acc.ReadScalar("ApertureWidth", 7.200), 4.80, 8.40);
    Opt.ApertureD      = std::clamp(Acc.ReadScalar("ApertureDepth", 4.000), 2.80, 5.20);
    Opt.LampLit        = Acc.ReadToggle("LampLit", true);
    Opt.InnerBaffle    = Acc.ReadToggle("InnerBaffleEnabled", true);
    Opt.Honeycomb      = Acc.ReadToggle("HoneycombEnabled", false);
    Opt.CeilingRigging = Acc.ReadToggle("CeilingRiggingEnabled", true);
    PopulateOverheadSoftboxBank(Acc, { 0.0, 0.0, 0.0 }, Opt);
}

std::vector<ModularControlDescriptor> OctabankStrobeControls()
{
    return {
        Scalar("PivotHeight", "Trunnion height above stand", "Mount", "m", 0.48, 0.64, 0.560, 0.01),
        Scalar("HeadTiltDeg", "Head tilt (positive = down)", "Aim", "deg", -30.0, 40.0, 0.0, 1.0),
        Toggle("LampLit", "Flash tube & modeling lamp lit", "Strobe", true),
        Toggle("FrontDiffuserEnabled", "Recessed front octa silk", "Modifiers", true),
        Toggle("InnerBaffleEnabled", "Internal stop-down baffle", "Modifiers", true),
    };
}

std::vector<ModularControlDescriptor> ParabolicUmbrellaControls()
{
    return {
        Scalar("PivotHeight", "Tilt cradle height above stand", "Mount", "m", 0.70, 0.86, 0.780, 0.01),
        Scalar("HeadTiltDeg", "Reflector tilt (positive = down)", "Aim", "deg", -30.0, 40.0, 0.0, 1.0),
        Scalar("FocusPosition", "Focal strobe slider station", "Focus", "m", 0.260, 0.440, 0.340, 0.01),
        Toggle("LampLit", "Inward bounce flash lit", "Strobe", true),
        Toggle("DiffuserSockEnabled", "Front diffusion sock", "Modifiers", false),
    };
}

std::vector<ModularControlDescriptor> OverheadSoftboxBankControls()
{
    return {
        Scalar("ApertureWidth", "Lower aperture width (X)", "Envelope", "m", 4.80, 8.40, 7.200, 0.10),
        Scalar("ApertureDepth", "Lower aperture depth (Y)", "Envelope", "m", 2.80, 5.20, 4.000, 0.10),
        Toggle("LampLit", "Suspended LED engine bars lit", "Output", true),
        Toggle("InnerBaffleEnabled", "Mid-chamber inner baffle", "Modifiers", true),
        Toggle("HoneycombEnabled", "26 mm fabric eggcrate grid", "Modifiers", false),
        Toggle("CeilingRiggingEnabled", "6 drop rods & rigging clevises", "Rigging", true),
    };
}

} // namespace Frontier::Workspaces::Sketcher::StudioModifiers
