/*============================================================================================================================================
                                                      SOLIDARCSTUDIOCAMERAS.CPP
============================================================================================================================================*/
// 🎥 Phase F1a ground-up Studio camera & support suite:
//    Same-finish machined castings / weldments -> WeldmentBuilder (single manifold Union) -> 3D fillet & chamfer.
//    Mixed-finish & moving joints -> face-to-face seats, bored clevises + shouldered pins, split pinch clamps,
//    drilled flanges + hex bolts/washers/nuts, dovetails & rosette friction locks. Zero bare overlaid boxes.

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcStudioCameras.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcJointDetail.h"

#include <algorithm>
#include <cmath>
#include <string>

namespace Frontier::Workspaces::Sketcher::StudioCameras
{

using namespace GeometrySpace::Parametric;
using namespace JointDetail;
using namespace ModularSchema;

namespace
{

constexpr double OpticalZ   = 0.095; // [m] above camera baseplate bottom
constexpr double RodRadius  = 0.0075;
constexpr double RodHeight  = OpticalZ - 0.064;
constexpr double RailRadius = 0.019;
constexpr double RailAxisZ  = 0.068;

[[nodiscard]] Vector3 RotateAroundX(Vector3 P, Vector3 Pivot, double AngleRad) noexcept
{
    const double C = std::cos(AngleRad), S = std::sin(AngleRad);
    const Vector3 D = P - Pivot;
    return Pivot + Vector3{ D.X, C * D.Y - S * D.Z, S * D.Y + C * D.Z };
}

[[nodiscard]] Vector3 RotateAroundZ(Vector3 P, Vector3 Pivot, double AngleRad) noexcept
{
    const double C = std::cos(AngleRad), S = std::sin(AngleRad);
    const Vector3 D = P - Pivot;
    return Pivot + Vector3{ C * D.X - S * D.Y, S * D.X + C * D.Y, D.Z };
}

[[nodiscard]] Vector3 RotateAroundAxis(Vector3 V, Vector3 Axis, double AngleRad) noexcept
{
    const Vector3 K = Normalize(Axis);
    const double C = std::cos(AngleRad), S = std::sin(AngleRad);
    return V * C + Cross(K, V) * S + K * (Dot(K, V) * (1.0 - C));
}

// Annular 0.8-module cine gear ring (one manifold revolved ring + axial tooth-gap cuts around rim).
std::string AddLensGearRing(
    SolidArcCadAccumulator& Acc, const std::string& Tag, Vector3 AxisPoint, Vector3 AxisDir,
    double InnerR, double OuterR, double Width, const char* Channel, const char* Matcap)
{
    // 0.8-mod pitch band expressed as turned crest/root profile in ONE revolve (chamfered ends, raised tooth crown).
    const double RRoot = OuterR - 0.0011;
    WeldmentBuilder Gear(Acc, Tag, Matcap, Channel);
    Gear.Revolve((Tag + "PitchProfile").c_str(), AxisPoint, AxisDir,
                 { { InnerR, 0.0 }, { RRoot, 0.0 }, { OuterR, 0.0010 }, { OuterR, Width - 0.0010 },
                   { RRoot, Width }, { InnerR, Width } });
    return Gear.Finish();
}

// Planar 4-wall flared rectangular shell (NO NURBS lofts): top/bottom/left/right trapezoid plates unioned with
// volumetric corner overlap, then post-union chamfer. Milliseconds in the exact kernel, crisp planar CAD faces.
std::string AddHollowRectFrustum(
    SolidArcCadAccumulator& Acc, const std::string& Tag, double CenterX, double CenterZ,
    double YRear, double YFront,
    double RearW, double RearH, double FrontW, double FrontH, double Wall,
    const char* Channel, const char* Matcap)
{
    const double Dy   = YFront - YRear;
    const double AbsY = std::abs(Dy);
    if (AbsY < 2.0 * Wall + 0.002) return {};
    const double DirY = (Dy < 0.0) ? -1.0 : 1.0;
    const double IRW = RearW - 2.0 * Wall,  IFW = FrontW - 2.0 * Wall;
    const double IRH = RearH - 2.0 * Wall,  IFH = FrontH - 2.0 * Wall;
    WeldmentBuilder Shell(Acc, Tag, Matcap, Channel);

    // Top (+Z) & bottom (-Z) walls: slope in YZ, span full outer width + Wall at each side to overlap side walls.
    for (int S = -1; S <= 1; S += 2)
    {
        const double Z0 = CenterZ + S * (0.5 * IRH);
        const double Z1 = CenterZ + S * (0.5 * IFH);
        const Vector3 Along = Normalize(Vector3{ 0.0, Dy, Z1 - Z0 });
        const OrthonormalBasis B = ConstructCustomBasis({ CenterX, YRear, Z0 }, { 1.0, 0.0, 0.0 }, Along);
        // B.ZAxis = X x Along = (0, -(Z1-Z0), Dy)/L -> for Dy<0, points toward -Z (inward on top wall).
        const double Len = Length(Vector3{ 0.0, Dy, Z1 - Z0 });
        const double OutSign = (S > 0) ? ((Dy < 0.0) ? -1.0 : +1.0) : ((Dy < 0.0) ? +1.0 : -1.0);
        const Vector3 Origin = B.Origin - B.ZAxis * (OutSign * Wall); // start on outer face, extrude inward by Wall
        const OrthonormalBasis PB { Origin, B.XAxis, B.YAxis, B.ZAxis };
        Shell.Contour(S > 0 ? "FrustumTopWall" : "FrustumBottomWall", PB,
                      { { -0.5 * RearW - 0.5 * Wall, -CutOverrun }, { 0.5 * RearW + 0.5 * Wall, -CutOverrun },
                        { 0.5 * FrontW + 0.5 * Wall, Len + CutOverrun }, { -0.5 * FrontW - 0.5 * Wall, Len + CutOverrun } },
                      Wall, 0.0);
    }
    // Left (+X) & right (-X) walls: span inner height + 0.6*Wall into top/bottom walls for solid corner unions.
    for (int S = -1; S <= 1; S += 2)
    {
        const double X0 = CenterX + S * (0.5 * IRW);
        const double X1 = CenterX + S * (0.5 * IFW);
        const Vector3 Along = Normalize(Vector3{ X1 - X0, Dy, 0.0 });
        // ZAxis world +Z, XAxis = Along x Z? Use ConstructCustomBasis(Origin, Z, Along) -> Normal = Z x Along.
        const OrthonormalBasis B = ConstructCustomBasis({ X0, YRear, CenterZ }, { 0.0, 0.0, 1.0 }, Along);
        // B.ZAxis = Z x Along = (-Dy, X1-X0, 0)/L -> for Dy<0, +X (outward on +X wall, inward on -X wall).
        const double OutSign = (S > 0) ? ((Dy < 0.0) ? +1.0 : -1.0) : ((Dy < 0.0) ? -1.0 : +1.0);
        const double Len = Length(Vector3{ X1 - X0, Dy, 0.0 });
        const Vector3 Origin = B.Origin + B.ZAxis * (OutSign * Wall);
        const OrthonormalBasis PB { Origin, B.XAxis, B.YAxis, B.ZAxis };
        const double H0 = 0.5 * IRH + 0.60 * Wall, H1 = 0.5 * IFH + 0.60 * Wall;
        Shell.Contour(S > 0 ? "FrustumLeftWall" : "FrustumRightWall", PB,
                      { { -H0, -0.5 * CutOverrun }, { H0, -0.5 * CutOverrun }, { H1, Len + 0.5 * CutOverrun }, { -H1, Len + 0.5 * CutOverrun } },
                      Wall, 0.0);
    }
    (void)DirY;
    const double MaxW = std::max(RearW, FrontW), MaxH = std::max(RearH, FrontH);
    Shell.Blend({ { CenterX - MaxW, std::min(YRear, YFront) - 0.01, CenterZ - MaxH },
                  { CenterX + MaxW, std::max(YRear, YFront) + 0.01, CenterZ + MaxH },
                  BlendProfile::Chamfer, 0.0008, 0.010 }, 4u);
    return Shell.Finish();
}

// M12 swivelling leveling foot: rubber pad bottom exactly on Z = FloorZ, threaded stem enters a bored lug at LugBottomZ.
void AddLevelingFoot(SolidArcCadAccumulator& Acc, const std::string& Tag, double X, double Y, double FloorZ, double LugBottomZ, double LugThickness)
{
    const double PadH   = 0.010;
    const double StemR  = 0.006;
    const double StemTop = LugBottomZ + LugThickness + 0.008;

    WeldmentBuilder Pad(Acc, Tag + "RubberFootPad", "VulcanRubber", "RubberGrip");
    Pad.Revolve((Tag + "PadProfile").c_str(), { X, Y, FloorZ }, { 0.0, 0.0, 1.0 },
                { { 0.0, 0.0 }, { 0.024, 0.0 }, { 0.026, 0.002 }, { 0.026, PadH - 0.002 }, { 0.022, PadH }, { 0.0, PadH } });
    Pad.Finish(BlendProfile::Fillet, 0.0012, 0.004);

    // Stainless ball seat washer face-to-face on rubber pad top; threaded stem runs up through the lug bore.
    WeldmentBuilder Stem(Acc, Tag + "LevelingStem", "CncAluminium", "Hardware");
    Stem.Revolve((Tag + "BallSeat").c_str(), { X, Y, FloorZ + PadH }, { 0.0, 0.0, 1.0 },
                 { { 0.0, 0.0 }, { 0.016, 0.0 }, { 0.016, 0.004 }, { StemR, 0.008 }, { StemR, StemTop - (FloorZ + PadH) }, { 0.0, StemTop - (FloorZ + PadH) } });
    Stem.Finish(BlendProfile::Chamfer, 0.0005, 0.003);

    // Lock nut seated on top of the lug with clearance bore around the stem.
    const double NutBase = LugBottomZ + LugThickness;
    WeldmentBuilder Nut(Acc, Tag + "LevelingLockNut", "CncAluminium", "Hardware");
    Nut.HexPrism((Tag + "NutHex").c_str(), { X, Y, NutBase }, { X, Y, NutBase + 0.008 }, 0.019);
    Nut.CutBore((Tag + "NutBore").c_str(), { X, Y, NutBase - CutOverrun }, { X, Y, NutBase + 0.008 + CutOverrun }, StemR + 0.0002);
    Nut.Finish(BlendProfile::Chamfer, 0.0005, 0.003);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  CINEMA CAMERA RIG
//------------------------------------------------------------------------------------------------------------------------

void PopulateCinemaCamera(SolidArcCadAccumulator& Acc, Vector3 BaseOffset, const CinemaCameraOptions& Opt)
{
    const double Focal   = std::clamp(Opt.FocalLengthMm, 18.0, 135.0);
    const double LensLen = 0.102 + 0.00075 * (Focal - 35.0);
    const double ZOpt    = BaseOffset.Z + OpticalZ;
    const double X0      = BaseOffset.X;
    const double Y0      = BaseOffset.Y;

    // ── 1. Dovetail baseplate + integral 15 mm LWS rod-support riser (ONE machined solid) ──
    WeldmentBuilder Base(Acc, "CameraDovetailBaseplate", "GunmetalAnodized", "BodyAnodized");
    {
        // 45-degree dovetail trapezoid in XZ, extruded along Y from Y0-0.088 to Y0+0.096.
        const OrthonormalBasis DovetailPlane = ConstructCustomBasis({ X0, Y0 + 0.096, BaseOffset.Z }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 });
        Base.Contour("BaseplateDovetail", DovetailPlane,
                     { { -0.045, 0.0 }, { 0.045, 0.0 }, { 0.031, 0.016 }, { -0.031, 0.016 } }, 0.184, 0.0);
        // Underside ARRI-standard 3/8" thread pocket; front console bolts into dovetail top ahead of chassis foot.
        Base.CutBore("BaseplateThread38", { X0, Y0 + 0.020, BaseOffset.Z - CutOverrun }, { X0, Y0 + 0.020, BaseOffset.Z + 0.012 }, 0.0048);
        Base.Finish(BlendProfile::Chamfer, 0.0008, 0.006);

        // Bolted 15 mm LWS rod console seated flush on dovetail top (Z = +0.016), ahead of chassis front face (-0.032).
        WeldmentBuilder Console(Acc, "LwsRodSupportBracket", "GunmetalAnodized", "BracketSteel");
        Console.Plate("LwsConsoleBlock",
                      { X0, Y0 - 0.055, BaseOffset.Z + 0.5 * (0.016 + 0.040) },
                      { 0.094, 0.036, 0.040 - 0.016 }, 0.004);
        for (int S = -1; S <= 1; S += 2)
        {
            const double Rx = X0 + S * 0.030;
            Console.CutBore(S > 0 ? "LwsBoreLeft" : "LwsBoreRight",
                            { Rx, Y0 - 0.075, BaseOffset.Z + RodHeight },
                            { Rx, Y0 - 0.035, BaseOffset.Z + RodHeight },
                            RodRadius + 0.0002);
            Console.CutBox(S > 0 ? "LwsSlitLeft" : "LwsSlitRight",
                           ConstructCustomBasis({ Rx - 0.001, Y0 - 0.075, BaseOffset.Z + RodHeight }, { 0.0, 1.0, 0.0 }, { 0.0, 0.0, 1.0 }),
                           0.019, 0.006, 0.038, 0.014, 0.002);
            Console.CutBore(S > 0 ? "LwsClampBoreLeft" : "LwsClampBoreRight",
                            { X0 + S * 0.036, Y0 - 0.055, BaseOffset.Z + 0.034 },
                            { X0 + S * 0.052, Y0 - 0.055, BaseOffset.Z + 0.034 }, 0.0026);
        }
        Console.Finish(BlendProfile::Chamfer, 0.0008, 0.006);
        for (int S = -1; S <= 1; S += 2)
        {
            AddScallopedKnob(Acc, S > 0 ? "LwsRodClampKnobLeft" : "LwsRodClampKnobRight",
                             { X0 + S * 0.047, Y0 - 0.055, BaseOffset.Z + 0.034 }, { double(S), 0.0, 0.0 }, 0.008, 0.006, "ControlAccent");
            AddHexBoltAssembly(Acc, S > 0 ? "LwsConsoleMountScrewL" : "LwsConsoleMountScrewR",
                               { X0 + S * 0.014, Y0 - 0.055, BaseOffset.Z + 0.016 }, { 0.0, 0.0, -1.0 }, 0.012, 0.004,
                               "Hardware", "CncAluminium", false);
        }
    }

    // ── 2. 15 mm LWS stainless rods (length adapts to matte-box slide position) ──
    const double LensFrontY = Y0 - 0.050 - LensLen;
    const double MbRearY    = Opt.MatteBox ? std::min(Y0 - 0.176, LensFrontY - 0.022) : (Y0 - 0.176);
    const double MbFrontY   = MbRearY - 0.072;
    const double RodFrontY  = Opt.MatteBox ? (MbRearY + 0.003) : (Y0 - 0.150);
    for (int S = -1; S <= 1; S += 2)
    {
        WeldmentBuilder Rod(Acc, S > 0 ? "LwsRodLeft15mm" : "LwsRodRight15mm", "ClassAChrome", "Hardware");
        Rod.RoundBar("LwsRodShaft", { X0 + S * 0.030, Y0 - 0.040, BaseOffset.Z + RodHeight },
                     { X0 + S * 0.030, RodFrontY, BaseOffset.Z + RodHeight }, RodRadius);
        Rod.Finish(BlendProfile::Chamfer, 0.0006, 0.002);
    }

    // ── 3. CNC billet camera chassis + integrated mounting foot + top spine (ONE solid) ──
    WeldmentBuilder Body(Acc, "CameraBodyChassis", "GunmetalAnodized", "BodyAnodized");
    {
        const double FootTop = BaseOffset.Z + 0.036;
        // Mounting foot seated flush on dovetail top (Z = Base.Z + 0.016).
        Body.Plate("ChassisFoot", { X0, Y0 + 0.032, BaseOffset.Z + 0.5 * (0.016 + FootTop) }, { 0.044, 0.104, FootTop - 0.016 }, 0.003);
        // Main magnesium shell (Y -0.032 .. +0.092, Z +0.034 .. +0.152).
        Body.Plate("ChassisMainShell", { X0, Y0 + 0.030, BaseOffset.Z + 0.5 * (0.034 + 0.150) }, { 0.104, 0.124, 0.116 }, 0.010);
        // Top stepped spine / accessory boss.
        Body.Plate("ChassisTopSpine", { X0, Y0 + 0.034, BaseOffset.Z + 0.5 * (0.148 + 0.158) }, { 0.062, 0.096, 0.010 }, 0.003);
        // Operator-side (-X) sculpted record grip pod.
        Body.Plate("ChassisSideGripPod", { X0 - 0.052, Y0 + 0.052, BaseOffset.Z + 0.094 }, { 0.014, 0.056, 0.086 }, 0.006);
        // Front PL mount boss collar unioned onto front wall (Y = -0.032).
        Body.Ring("ChassisMountBoss", { X0, Y0 - 0.030, ZOpt }, { 0.0, -1.0, 0.0 }, 0.028, 0.041, -DefaultWeldOverlap, 0.004);
        // Sensor / throat cavity behind PL flange.
        Body.CutBore("ChassisSensorThroat", { X0, Y0 - 0.036, ZOpt }, { X0, Y0 - 0.012, ZOpt }, 0.028);
        // Assistant-side (+X) cooling vent louvers cut into side wall.
        for (int V = 0; V < 6; ++V)
        {
            const double Vy = Y0 + 0.004 + double(V) * 0.013;
            Body.CutBox(IndexedTag("ChassisVentSlot", V).c_str(),
                        ConstructCustomBasis({ X0 + 0.054, Vy, BaseOffset.Z + 0.112 }, { 0.0, 0.0, 1.0 }, { 0.0, 1.0, 0.0 }),
                        0.0, 0.0, 0.034, 0.0055, 0.010, 0.002);
        }
        // Rear V-plate recess so battery plate nests into a machined pocket.
        Body.CutBox("ChassisRearBatteryPocket",
                    ConstructCustomBasis({ X0, Y0 + 0.094, BaseOffset.Z + 0.096 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 }),
                    0.0, 0.0, 0.074, 0.076, 0.006, 0.003);
        // Two counterbored M5 mounting holes through foot into baseplate.
        for (const double Sy : { Y0 + 0.004, Y0 + 0.062 })
        {
            (void)Acc.MachineCompoundCutter(
                SketcherCompoundCutterCategory::Counterbore, Body.Key(),
                ConstructBasisXY({ X0, Sy, FootTop }), 0.0048, 0.0055, 0.0027, 0.021, 0.0, "ChassisFootCounterbore");
            AddHexBoltAssembly(Acc, "ChassisFootCapScrew", { X0, Sy, FootTop - 0.0055 }, { 0.0, 0.0, -1.0 }, 0.018, 0.005, "Hardware", "CncAluminium", false);
        }
        Body.FinishRegions({
            { { X0 - 0.07, Y0 - 0.04, BaseOffset.Z + 0.030 }, { X0 + 0.07, Y0 + 0.10, BaseOffset.Z + 0.162 }, BlendProfile::Fillet, 0.0022, 0.010 },
            { { X0 - 0.07, Y0 - 0.04, BaseOffset.Z + 0.014 }, { X0 + 0.07, Y0 + 0.10, BaseOffset.Z + 0.038 }, BlendProfile::Chamfer, 0.0008, 0.008 },
        });
        // Red REC button seated on operator grip pod face (-X).
        WeldmentBuilder RecBtn(Acc, "RecordStartStopButton", "CarFlakeRuby", "ControlAccent");
        RecBtn.RoundBar("RecButtonCap", { X0 - 0.059, Y0 + 0.036, BaseOffset.Z + 0.118 }, { X0 - 0.0625, Y0 + 0.036, BaseOffset.Z + 0.118 }, 0.0055);
        RecBtn.Finish(BlendProfile::Fillet, 0.0012, 0.002);
    }

    // ── 4. Turned stainless PL mount flange + locking ring (ONE solid on front boss) ──
    {
        WeldmentBuilder Pl(Acc, "PLMountFlange", "CncAluminium", "MachinedAlu");
        Pl.Revolve("PLFlangeProfile", { X0, Y0 - 0.034, ZOpt }, { 0.0, -1.0, 0.0 },
                   { { 0.0272, 0.0 }, { 0.0385, 0.0 }, { 0.0385, 0.004 }, { 0.0355, 0.006 },
                     { 0.0355, 0.013 }, { 0.0335, 0.016 }, { 0.0272, 0.016 } });
        // 4 PL locking tabs milled as raised sectors approximated by radial lug bosses unioned into flange.
        for (int K = 0; K < 4; ++K)
        {
            const double A = HalfPiConstant * double(K) + 0.78;
            const Vector3 P = { X0 + 0.034 * std::cos(A), Y0 - 0.046, ZOpt + 0.034 * std::sin(A) };
            Pl.RoundBar(IndexedTag("PLLockLug", K).c_str(), P + Vector3{ 0.0, 0.004, 0.0 }, P - Vector3{ 0.0, 0.003, 0.0 }, 0.0042);
        }
        Pl.Finish(BlendProfile::Chamfer, 0.0005, 0.003);
    }

    // ── 5. Geared cine prime lens (stepped revolved barrel + gear rings + multi-coated front optic) ──
    {
        const double BarrelStartY = Y0 - 0.050;
        const double FocusBandY   = BarrelStartY - (0.30 + 0.45 * std::clamp(Opt.FocusGearPhase, 0.0, 1.0)) * (LensLen - 0.030) - 0.020;
        WeldmentBuilder Lens(Acc, "CinePrimeLensBarrel", "GunmetalAnodized", "BodyAnodized");
        Lens.Revolve("PrimeBarrelMeridian", { X0, BarrelStartY, ZOpt }, { 0.0, -1.0, 0.0 },
                     { { 0.0274, 0.0 },  { 0.0380, 0.0 },  { 0.0380, 0.010 }, { 0.0425, 0.014 },
                       { 0.0425, LensLen * 0.42 }, { 0.0445, LensLen * 0.45 }, { 0.0445, LensLen - 0.014 },
                       { 0.0475, LensLen - 0.012 }, { 0.0475, LensLen - 0.002 }, { 0.0455, LensLen },
                       { 0.0390, LensLen }, { 0.0390, LensLen - 0.020 }, { 0.0274, 0.016 } });
        Lens.Finish(BlendProfile::Chamfer, 0.0005, 0.004);

        // Focus & iris 0.8-mod gear rings slip over the barrel with 0.15 mm radial clearance.
        AddLensGearRing(Acc, "LensFocusGearRing", { X0, FocusBandY, ZOpt }, { 0.0, -1.0, 0.0 },
                        0.04465, 0.0485, 0.011, "RubberGrip", "VulcanRubber");
        AddLensGearRing(Acc, "LensIrisGearRing", { X0, BarrelStartY - 0.020, ZOpt }, { 0.0, -1.0, 0.0 },
                        0.04265, 0.0462, 0.008, "MachinedAlu", "CncAluminium");

        // Front multi-coated meniscus optic seated inside front bezel bore (R = 0.039).
        WeldmentBuilder Glass(Acc, "CinePrimeFrontOptic", "SteelBlue", "OpticGlass");
        Glass.Revolve("FrontOpticMeniscus", { X0, LensFrontY + 0.006, ZOpt }, { 0.0, -1.0, 0.0 },
                      { { 0.0, 0.0 }, { 0.0387, 0.0 }, { 0.0387, 0.004 }, { 0.0, 0.0065 } });
        Glass.Finish(BlendProfile::Fillet, 0.0012, 0.003);

        // ── 5b. Studio follow-focus unit on camera-left (+X) rod, drive pinion tangent to focus gear ──
        if (Opt.FollowFocus)
        {
            const double GearY = FocusBandY - 0.0055;
            WeldmentBuilder Ff(Acc, "FollowFocusGearbox", "GunmetalAnodized", "BracketSteel");
            // Rod clamp block around +X 15 mm rod at X=+0.030, Z=RodHeight.
            Ff.Plate("FfRodClamp", { X0 + 0.030, GearY - 0.006, BaseOffset.Z + RodHeight }, { 0.018, 0.026, 0.020 }, 0.003);
            Ff.Member("FfSwingArm", { X0 + 0.033, GearY - 0.006, BaseOffset.Z + RodHeight },
                      { X0 + 0.066, GearY - 0.006, BaseOffset.Z + 0.076 }, 0.012, 0.010, { 0.0, 1.0, 0.0 }, 0.002);
            Ff.Plate("FfGearboxHousing", { X0 + 0.070, GearY - 0.004, BaseOffset.Z + 0.090 }, { 0.026, 0.034, 0.040 }, 0.005);
            Ff.CutBore("FfRodBore", { X0 + 0.030, GearY + 0.010, BaseOffset.Z + RodHeight },
                       { X0 + 0.030, GearY - 0.022, BaseOffset.Z + RodHeight }, RodRadius + 0.0002);
            // Drive shaft bore along X at lens centre height.
            Ff.CutBore("FfDriveBore", { X0 + 0.054, GearY, ZOpt }, { X0 + 0.090, GearY, ZOpt }, 0.0032);
            Ff.Finish(BlendProfile::Chamfer, 0.0007, 0.004);

            // Pinion on shaft at X = +0.0568 (outer R 0.0075 -> inner tooth tip X = +0.0493 tangent to focus gear +0.0485).
            WeldmentBuilder Pinion(Acc, "FollowFocusDriveShaftPinion", "CncAluminium", "Hardware");
            Pinion.RoundBar("FfDriveShaft", { X0 + 0.056, GearY, ZOpt }, { X0 + 0.110, GearY, ZOpt }, 0.003);
            Pinion.RoundBar("FfPinionTeeth", { X0 + 0.0568, GearY, ZOpt }, { X0 + 0.0630, GearY, ZOpt }, 0.0075);
            // Marking disc + knurled handwheel outboard on +X; shaft penetrates solid hub volumetrically.
            Pinion.Revolve("FfHandwheel", { X0 + 0.096, GearY, ZOpt }, { 1.0, 0.0, 0.0 },
                           { { 0.0, 0.0 }, { 0.033, 0.0 }, { 0.036, 0.003 }, { 0.036, 0.012 }, { 0.032, 0.015 }, { 0.0, 0.015 } });
            Pinion.Finish(BlendProfile::Chamfer, 0.0005, 0.003);
            AddScallopedKnob(Acc, "FollowFocusClampKnob", { X0 + 0.070, GearY - 0.021, BaseOffset.Z + 0.092 },
                             { 0.0, -1.0, 0.0 }, 0.008, 0.006, "ControlAccent");
        }
    }

    // ── 6. Swing-away 2-stage carbon matte box on 15 mm LWS rods + hinged French flag ──
    if (Opt.MatteBox)
    {
        // Swing-away rod clamp bracket under rear doughnut ring.
        WeldmentBuilder Swing(Acc, "MatteBoxSwingBracket", "GunmetalAnodized", "BracketSteel");
        Swing.Plate("SwingRodBlock", { X0, MbRearY + 0.013, BaseOffset.Z + RodHeight }, { 0.118, 0.012, 0.017 }, 0.003);
        // Flat XZ cheek plates bolted onto the BACK face of MbRearPlate (front cheek face at MbRearY + 0.004).
        for (int S = -1; S <= 1; S += 2)
        {
            Swing.BoxOn(S > 0 ? "SwingLiftCheekLeft" : "SwingLiftCheekRight",
                        ConstructCustomBasis({ X0 + S * 0.056, MbRearY + 0.010, BaseOffset.Z + 0.058 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 }),
                        0.0, 0.0, 0.014, 0.044, 0.006, 0.0);
        }
        for (int S = -1; S <= 1; S += 2)
        {
            Swing.CutBore(S > 0 ? "SwingBoreLeft" : "SwingBoreRight",
                          { X0 + S * 0.030, MbRearY + 0.021, BaseOffset.Z + RodHeight },
                          { X0 + S * 0.030, MbRearY + 0.005, BaseOffset.Z + RodHeight }, RodRadius + 0.0002);
        }
        Swing.Finish(BlendProfile::Chamfer, 0.0007, 0.004);
        AddScallopedKnob(Acc, "MatteBoxRodLockKnob", { X0 + 0.059, MbRearY + 0.013, BaseOffset.Z + RodHeight },
                         { 1.0, 0.0, 0.0 }, 0.0085, 0.007, "ControlAccent");

        // Hollow flared carbon hood (rear 122x106, front 154x128, 3.5 mm wall).
        (void)AddHollowRectFrustum(Acc, "MatteBoxCarbonHood", X0, ZOpt + 0.004, MbRearY, MbFrontY,
                                   0.122, 0.106, 0.154, 0.128, 0.0035, "CarbonWeave", "CarbonFibre");

        // External alloy filter frame: rear doughnut plate behind hood rear plane (Y >= MbRearY), external top & bottom
        // cradles clearing the flared hood walls by >= 1 mm, and 1-2 front filter stages ahead of MbFrontY.
        WeldmentBuilder Bulkhead(Acc, "MatteBoxFilterFrame", "GunmetalAnodized", "BodyAnodized");
        Bulkhead.Plate("MbRearPlate", { X0, MbRearY + 0.002, ZOpt + 0.004 }, { 0.122, 0.004, 0.112 }, 0.004);
        Bulkhead.CutBore("MbDoughnutAperture", { X0, MbRearY + 0.006, ZOpt }, { X0, MbRearY - 0.002, ZOpt }, 0.0485);
        const double MidY = 0.5 * (MbRearY + MbFrontY);
        Bulkhead.Member("MbTopCradleRail", { X0, MbRearY + 0.002, ZOpt + 0.060 },
                        { X0, MbFrontY - 0.004, ZOpt + 0.074 }, 0.036, 0.005, { 0.0, 0.0, 1.0 }, 0.0);
        Bulkhead.Member("MbBottomCradleRail", { X0, MbRearY + 0.002, ZOpt - 0.052 },
                        { X0, MbFrontY - 0.004, ZOpt - 0.066 }, 0.036, 0.005, { 0.0, 0.0, 1.0 }, 0.0);
        (void)MidY;
        const int Stages = std::clamp(Opt.FilterStages, 1, 2);
        for (int St = 0; St < Stages; ++St)
        {
            const double Sy = MbFrontY - 0.005 - double(St) * 0.009;
            Bulkhead.Plate(IndexedTag("FilterStageTopBrow", St).c_str(), { X0, Sy, ZOpt + 0.072 }, { 0.170, 0.005, 0.008 }, 0.0);
            Bulkhead.Plate(IndexedTag("FilterStageBottomSill", St).c_str(), { X0, Sy, ZOpt - 0.064 }, { 0.170, 0.005, 0.008 }, 0.0);
            for (int S = -1; S <= 1; S += 2)
                Bulkhead.Plate(IndexedTag(S > 0 ? "FilterGuideEarL" : "FilterGuideEarR", St).c_str(),
                               { X0 + S * 0.0805, Sy, ZOpt + 0.004 }, { 0.005, 0.0064, 0.140 }, 0.0);
        }
        for (const double Lx : { -0.048, 0.048 })
        {
            Bulkhead.Plate("FlagHingeLug", { X0 + Lx, MbFrontY - 0.005, ZOpt + 0.5 * (0.074 + 0.088) },
                           { 0.010, 0.010, 0.014 }, 0.0);
        }
        Bulkhead.CutBore("FlagHingeLugBore", { X0 - 0.060, MbFrontY - 0.005, ZOpt + 0.086 },
                         { X0 + 0.060, MbFrontY - 0.005, ZOpt + 0.086 }, 0.0027);
        Bulkhead.Finish(BlendProfile::Chamfer, 0.0005, 0.005);

        // Hinged French flag: pivot rod along X across top brow, flag tilted up from horizontal by TopFlagDeg.
        const double FlagAngle = std::clamp(Opt.TopFlagDeg, 0.0, 90.0) * DegToRadFactor;
        const Vector3 HingeCtr { X0, MbFrontY - 0.005, ZOpt + 0.086 };
        WeldmentBuilder HingePin(Acc, "MatteBoxFlagHingePin", "CncAluminium", "Hardware");
        HingePin.RoundBar("FlagHingeShaft", HingeCtr - Vector3{ 0.086, 0.0, 0.0 }, HingeCtr + Vector3{ 0.086, 0.0, 0.0 }, 0.0025);
        HingePin.Finish(BlendProfile::Chamfer, 0.0004, 0.002);

        WeldmentBuilder Flag(Acc, "MatteBoxFrenchFlag", "CarbonFibre", "CarbonWeave");
        const Vector3 FlagDir = RotateAroundAxis({ 0.0, -1.0, 0.0 }, { 1.0, 0.0, 0.0 }, -FlagAngle);
        const Vector3 FlagUp  = RotateAroundAxis({ 0.0, 0.0, 1.0 }, { 1.0, 0.0, 0.0 }, -FlagAngle);
        // Hinge knuckles + 8 mm root arms around the pin; thin blade starts 7 mm AHEAD of pin axis so bore never slices it.
        for (const double Kx : { -0.068, 0.068 })
        {
            const Vector3 Kc = HingeCtr + Vector3{ Kx, 0.0, 0.0 };
            Flag.RoundBar("FlagKnuckle", Kc - Vector3{ 0.0115, 0.0, 0.0 }, Kc + Vector3{ 0.0115, 0.0, 0.0 }, 0.0048);
            Flag.Member("FlagRootArm", Kc, Kc + FlagDir * 0.012, 0.020, 0.008, FlagUp, 0.0);
        }
        Flag.Member("FrenchFlagBlade",
                    HingeCtr + FlagDir * 0.007 + FlagUp * 0.0015,
                    HingeCtr + FlagDir * 0.140 + FlagUp * 0.0015,
                    0.172, 0.003, FlagUp, 0.0);
        Flag.CutBore("FlagHingeBore", HingeCtr - Vector3{ 0.086, 0.0, 0.0 }, HingeCtr + Vector3{ 0.086, 0.0, 0.0 }, 0.0027);
        Flag.Finish();
        AddScallopedKnob(Acc, "MatteBoxFlagFrictionKnob", HingeCtr + Vector3{ 0.086, 0.0, 0.0 }, { 1.0, 0.0, 0.0 }, 0.008, 0.006, "ControlAccent");
    }

    // ── 7. NATO rail + welded/machined arched top handle + rubber grip sleeve + shoe ──
    if (Opt.TopHandle)
    {
        const double RailZ = BaseOffset.Z + 0.158;
        WeldmentBuilder Rail(Acc, "CameraTopNatoRail", "GunmetalAnodized", "MachinedAlu");
        Rail.Plate("NatoRailBar", { X0, Y0 + 0.030, RailZ + 0.004 }, { 0.024, 0.090, 0.008 }, 0.002);
        Rail.Finish(BlendProfile::Chamfer, 0.0006, 0.005);
        for (const double Ry : { Y0 + 0.004, Y0 + 0.056 })
            AddHexBoltAssembly(Acc, "NatoRailCapScrew", { X0, Ry, RailZ + 0.008 }, { 0.0, 0.0, -1.0 }, 0.012, 0.004, "Hardware", "CncAluminium", false);

        WeldmentBuilder Handle(Acc, "CameraTopHandleFrame", "GunmetalAnodized", "BodyAnodized");
        const double FrontFootY = Y0 - 0.004, RearFootY = Y0 + 0.064, RailTop = RailZ + 0.008;
        Handle.Plate("HandleFrontJaw", { X0, FrontFootY, RailTop + 0.008 }, { 0.028, 0.020, 0.016 }, 0.003);
        Handle.Plate("HandleRearJaw",  { X0, RearFootY,  RailTop + 0.008 }, { 0.028, 0.020, 0.016 }, 0.003);
        const Vector3 GripFront { X0, FrontFootY + 0.004, RailTop + 0.062 };
        const Vector3 GripRear  { X0, RearFootY - 0.006,  RailTop + 0.064 };
        Handle.Member("HandleFrontStrut", { X0, FrontFootY, RailTop + 0.012 }, GripFront, 0.020, 0.014, { 1.0, 0.0, 0.0 }, 0.003);
        Handle.Member("HandleRearStrut",  { X0, RearFootY,  RailTop + 0.012 }, GripRear,  0.020, 0.014, { 1.0, 0.0, 0.0 }, 0.003);
        Handle.Member("HandleCrossbarCore", GripFront, GripRear, 0.022, 0.016, { 1.0, 0.0, 0.0 }, 0.004);
        // Integrated 15 mm rod clamp bore across front riser & cold-shoe rib on rear strut.
        Handle.CutBore("HandleFront15mmBore", { X0 - 0.016, FrontFootY + 0.002, RailTop + 0.032 },
                       { X0 + 0.016, FrontFootY + 0.002, RailTop + 0.032 }, 0.00765);
        Handle.Finish(BlendProfile::Fillet, 0.0025, 0.008);

        // Vulcanized grip sleeve around centre of crossbar (clearance bore around aluminium core).
        const Vector3 MidGrip = (GripFront + GripRear) * 0.5;
        const Vector3 BarDir  = Normalize(GripRear - GripFront);
        WeldmentBuilder Sleeve(Acc, "TopHandleRubberGripSleeve", "VulcanRubber", "RubberGrip");
        Sleeve.RoundBar("GripSleeveBody", MidGrip - BarDir * 0.024, MidGrip + BarDir * 0.024, 0.0145);
        Sleeve.CutBox("GripSleeveBore", MemberBasis(MidGrip - BarDir * 0.030, BarDir, { 1.0, 0.0, 0.0 }),
                      0.0, 0.0, 0.0223, 0.0163, 0.060);
        Sleeve.Finish(BlendProfile::Fillet, 0.0020, 0.005);
        AddScallopedKnob(Acc, "TopHandleNatoLockKnob", { X0 - 0.014, RearFootY, RailTop + 0.010 }, { -1.0, 0.0, 0.0 }, 0.009, 0.007, "ControlAccent");
    }

    // ── 8. V-mount wedge plate (bolted into rear pocket) + quick-release battery pack ──
    if (Opt.Battery)
    {
        const double PocketY = Y0 + 0.088;
        WeldmentBuilder VPlate(Acc, "VMountWedgePlate", "GunmetalAnodized", "BracketSteel");
        VPlate.Plate("VPlateBack", { X0, PocketY + 0.0035, BaseOffset.Z + 0.096 }, { 0.072, 0.007, 0.074 }, 0.004);
        VPlate.Member("VPlateMaleWedgeTop", { X0 - 0.026, PocketY + 0.007, BaseOffset.Z + 0.120 },
                      { X0 + 0.026, PocketY + 0.007, BaseOffset.Z + 0.120 }, 0.008, 0.008, { 0.0, 1.0, 0.0 });
        VPlate.Finish(BlendProfile::Chamfer, 0.0006, 0.004);
        for (const double Sx : { -0.026, 0.026 })
            for (const double Sz : { 0.068, 0.124 })
                AddHexBoltAssembly(Acc, "VPlateMountScrew", { X0 + Sx, PocketY + 0.007, BaseOffset.Z + Sz }, { 0.0, -1.0, 0.0 }, 0.008, 0.003, "Hardware", "CncAluminium", false);

        WeldmentBuilder Batt(Acc, "VMountBatteryPack", "GlossBlackPlastic", "BodyAnodized");
        const double BattFrontY = PocketY + 0.0072;
        Batt.Plate("BatteryShell", { X0, BattFrontY + 0.024, BaseOffset.Z + 0.096 }, { 0.088, 0.048, 0.096 }, 0.006);
        Batt.Plate("BatteryFemaleVlip", { X0, BattFrontY + 0.002, BaseOffset.Z + 0.124 }, { 0.056, 0.004, 0.008 }, 0.001);
        // Rear charge-level window & D-tap side boss unioned then cut.
        Batt.Plate("BatteryGaugeBezel", { X0 + 0.018, BattFrontY + 0.0485, BaseOffset.Z + 0.118 }, { 0.034, 0.003, 0.012 }, 0.002);
        Batt.Finish(BlendProfile::Chamfer, 0.0010, 0.006);
        WeldmentBuilder Latch(Acc, "VMountBatteryReleaseLatch", "CarFlakeRuby", "ControlAccent");
        Latch.Plate("BatteryLatchTab", { X0 - 0.034, BattFrontY + 0.020, BaseOffset.Z + 0.145 }, { 0.016, 0.018, 0.004 }, 0.0015);
        Latch.Finish(BlendProfile::Chamfer, 0.0006, 0.003);
    }

    // ── 9. Articulating rosette friction arm + 7" on-camera monitor (yaw-adjustable) ──
    if (Opt.Monitor)
    {
        const double Yaw   = std::clamp(Opt.MonitorYawDeg, -65.0, 65.0) * DegToRadFactor;
        const Vector3 RosetteSeat { X0 + 0.031, Y0 + 0.056, BaseOffset.Z + 0.158 };
        WeldmentBuilder Rosette(Acc, "MonitorArmRosetteBase", "CncAluminium", "MachinedAlu");
        Rosette.Revolve("RosetteDisc", RosetteSeat, { 0.0, 0.0, 1.0 },
                        { { 0.003, 0.0 }, { 0.016, 0.0 }, { 0.016, 0.005 }, { 0.011, 0.008 }, { 0.003, 0.008 } });
        Rosette.Finish(BlendProfile::Chamfer, 0.0004, 0.003);

        const Vector3 Elbow  = RotateAroundZ({ X0 + 0.078, Y0 + 0.052, BaseOffset.Z + 0.180 }, RosetteSeat, Yaw);
        const Vector3 TopEnd = RotateAroundZ({ X0 + 0.104, Y0 + 0.080, BaseOffset.Z + 0.186 }, RosetteSeat, Yaw);
        WeldmentBuilder Arm(Acc, "MonitorFrictionArmLinks", "GunmetalAnodized", "BracketSteel");
        Arm.Member("FrictionLinkLower", RosetteSeat + Vector3{ 0.008, 0.0, 0.0138 }, Elbow, 0.014, 0.009, { 0.0, 0.0, 1.0 }, 0.004);
        Arm.Member("FrictionLinkUpper", Elbow, TopEnd, 0.014, 0.009, { 0.0, 0.0, 1.0 }, 0.004);
        Arm.RoundBar("FrictionElbowBoss", Elbow - Vector3{ 0.0, 0.0, 0.006 }, Elbow + Vector3{ 0.0, 0.0, 0.006 }, 0.010);
        Arm.RoundBar("MonitorTiltClevisBoss", TopEnd - Vector3{ 0.0, 0.0, 0.005 }, TopEnd + Vector3{ 0.0, 0.0, 0.005 }, 0.008);
        const Vector3 MonCtr = RotateAroundZ({ X0 + 0.118, Y0 + 0.088, BaseOffset.Z + 0.258 }, RosetteSeat, Yaw);
                const Vector3 YokeTip = MonCtr - Vector3{ 0.0, 0.0, 0.060 };
        Arm.Member("MonitorYokeDrop", TopEnd, YokeTip, 0.012, 0.010, { 0.0, 1.0, 0.0 }, 0.002);
        Arm.Plate("MonitorMountPad", { YokeTip.X, YokeTip.Y, MonCtr.Z - 0.058 }, { 0.018, 0.018, 0.004 }, 0.002);
        Arm.CutBore("MonitorMountBore", { YokeTip.X, YokeTip.Y, MonCtr.Z - 0.062 }, { YokeTip.X, YokeTip.Y, MonCtr.Z - 0.054 }, 0.0027);
        Arm.Finish(BlendProfile::Chamfer, 0.0006, 0.004);
        AddScallopedKnob(Acc, "MonitorArmFrictionKnob", Elbow + Vector3{ 0.0, 0.0, 0.006 }, { 0.0, 0.0, 1.0 }, 0.012, 0.008, "ControlAccent");

        // Monitor housing seated flush on arm's MonitorYokeDrop end (bottom face at MonCtr.Z - 0.054), screen facing +Y.
        WeldmentBuilder Monitor(Acc, "OnCameraMonitorHousing", "GunmetalAnodized", "BodyAnodized");
        Monitor.Plate("MonitorShell", MonCtr, { 0.168, 0.024, 0.108 }, 0.006);
        // Screen recess on +Y face (rear, facing operator).
        Monitor.CutBox("MonitorScreenRecess",
                       ConstructCustomBasis(MonCtr + Vector3{ 0.0, 0.014, 0.0 }, { 1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 }),
                       0.0, 0.0, 0.152, 0.090, 0.006, 0.002);
        Monitor.Finish(BlendProfile::Chamfer, 0.0008, 0.006);
        AddHexBoltAssembly(Acc, "MonitorMountScrew", { YokeTip.X, YokeTip.Y, MonCtr.Z - 0.060 },
                           { 0.0, 0.0, 1.0 }, 0.012, 0.005, "Hardware", "CncAluminium", false);

        WeldmentBuilder Screen(Acc, "OnCameraMonitorScreen", "CarFlakeBlue", "MonitorGlass");
        Screen.Plate("MonitorLcdGlass", MonCtr + Vector3{ 0.0, 0.0095, 0.0 }, { 0.150, 0.0015, 0.088 }, 0.0015);
        Screen.Finish(BlendProfile::Chamfer, 0.0003, 0.004);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                               100 MM BOWL FLUID HEAD
//------------------------------------------------------------------------------------------------------------------------

void PopulateFluidHead(SolidArcCadAccumulator& Acc, Vector3 BowlOrigin, const FluidHeadOptions& Opt)
{
    // BowlOrigin = equator centre of the 100 mm half-ball. Top of quick-release plate = BowlOrigin.Z + 0.140 m.
    const double BallR   = 0.050;
    const double PanTopZ = BowlOrigin.Z + 0.034;
    const double PlateTopZ = BowlOrigin.Z + 0.140;

    // 1. 100 mm half-ball + tie-down stud + pan drag drum (ONE turned solid).
    {
        WeldmentBuilder Bowl(Acc, "FluidHeadBowlPanDrum", "GunmetalAnodized", "BodyAnodized");
        std::vector<Vector2> Meridian { { 0.0, -BallR } };
        for (int S = 1; S <= 8; ++S)
        {
            const double Phi = -HalfPiConstant + HalfPiConstant * (double(S) / 8.0);
            Meridian.push_back({ BallR * std::cos(Phi), BallR * std::sin(Phi) });
        }
        Meridian.push_back({ 0.058, 0.000 });
        Meridian.push_back({ 0.058, 0.012 });
        Meridian.push_back({ 0.062, 0.014 });
        Meridian.push_back({ 0.062, PanTopZ - BowlOrigin.Z });
        Meridian.push_back({ 0.0,   PanTopZ - BowlOrigin.Z });
        Bowl.Revolve("BowlAndPanMeridian", BowlOrigin, { 0.0, 0.0, 1.0 }, Meridian);
        // Tie-down 3/8" stud below ball bottom (unioned volumetrically into pole).
        Bowl.RoundBar("BowlTieDownStud", BowlOrigin + Vector3{ 0.0, 0.0, -BallR + 0.004 },
                      BowlOrigin + Vector3{ 0.0, 0.0, -BallR - 0.030 }, 0.0048);
        Bowl.Finish(BlendProfile::Chamfer, 0.0006, 0.004);
    }

    // 2. Pan lock lever on drum side (+X) with scalloped knob.
    AddScallopedKnob(Acc, "FluidHeadPanLockKnob", BowlOrigin + Vector3{ 0.062, 0.0, 0.024 }, { 1.0, 0.0, 0.0 }, 0.009, 0.008, "ControlAccent");

    // 3. Machined tilt housing: base ring seated on pan drum + twin trunnion cheeks unioned (tilts around X pivot).
    const double  TiltRad  = std::clamp(Opt.TiltDeg, -30.0, 45.0) * DegToRadFactor;
    const Vector3 TiltPivot { BowlOrigin.X, BowlOrigin.Y, BowlOrigin.Z + 0.092 };
    {
        WeldmentBuilder Housing(Acc, "FluidHeadTiltBaseHousing", "GunmetalAnodized", "BodyAnodized");
        Housing.Revolve("TiltBaseBearingRing", { BowlOrigin.X, BowlOrigin.Y, PanTopZ }, { 0.0, 0.0, 1.0 },
                        { { 0.0, 0.0 }, { 0.056, 0.0 }, { 0.056, 0.020 }, { 0.048, 0.024 }, { 0.0, 0.024 } });
        // Central cradle neck rises from bearing ring to carry the tilt trunnion axle.
        Housing.Plate("TiltCradleNeck", { BowlOrigin.X, BowlOrigin.Y, BowlOrigin.Z + 0.5 * (0.056 + 0.092) },
                      { 0.056, 0.062, 0.036 }, 0.006);
        Housing.CutBore("TiltAxleBore", TiltPivot - Vector3{ 0.040, 0.0, 0.0 }, TiltPivot + Vector3{ 0.040, 0.0, 0.0 }, 0.0082);
        Housing.Finish(BlendProfile::Fillet, 0.0025, 0.008);

        // Stationary trunnion caps + tilt-lock rosette dial on both sides of cradle neck.
        for (int S = -1; S <= 1; S += 2)
        {
            const Vector3 Seat = TiltPivot + Vector3{ S * 0.028, 0.0, 0.0 };
            WeldmentBuilder Cap(Acc, S > 0 ? "FluidHeadLeftTrunnionCap" : "FluidHeadRightTrunnionCap", "CncAluminium", "MachinedAlu");
            Cap.Revolve("TrunnionCapProfile", Seat, { double(S), 0.0, 0.0 },
                        { { 0.0, 0.0 }, { 0.024, 0.0 }, { 0.024, 0.006 }, { 0.018, 0.010 }, { 0.0, 0.010 } });
            Cap.Finish(BlendProfile::Chamfer, 0.0006, 0.004);
        }
        AddScallopedKnob(Acc, "FluidHeadTiltLockKnob", TiltPivot + Vector3{ -0.038, 0.0, 0.0 }, { -1.0, 0.0, 0.0 }, 0.017, 0.010, "ControlAccent");
    }

    // 4. Moving upper tilt platform + dovetail bridge + sliding camera top plate (rotated by TiltDeg around TiltPivot).
    {
        const Vector3 ShaftAxis { 1.0, 0.0, 0.0 };
        WeldmentBuilder Upper(Acc, "FluidHeadTiltPlatform", "GunmetalAnodized", "BodyAnodized");
        // Through-axle inside cradle bore (0.2 mm radial clearance) + tilt arms carrying the platform above.
        Upper.RoundBar("TiltThroughAxle", TiltPivot - Vector3{ 0.026, 0.0, 0.0 }, TiltPivot + Vector3{ 0.026, 0.0, 0.0 }, 0.008);
        for (const double Ay : { -0.022, 0.022 })
        {
            Upper.Member("TiltRiserArm", RotateAroundX(TiltPivot + Vector3{ 0.0, Ay, 0.0 }, TiltPivot, TiltRad),
                         RotateAroundX(TiltPivot + Vector3{ 0.0, Ay, 0.030 }, TiltPivot, TiltRad),
                         0.034, 0.010, { 1.0, 0.0, 0.0 }, 0.002);
        }
        const Vector3 PlatformCtr = RotateAroundX({ BowlOrigin.X, BowlOrigin.Y, BowlOrigin.Z + 0.124 }, TiltPivot, TiltRad);
        const Vector3 PlatUp      = RotateAroundAxis({ 0.0, 0.0, 1.0 }, ShaftAxis, TiltRad);
        const Vector3 PlatFwd     = RotateAroundAxis({ 0.0, -1.0, 0.0 }, ShaftAxis, TiltRad);
        Upper.BoxOn("TiltPlatformSlab", ConstructCustomBasis(PlatformCtr - PlatUp * 0.006, { 1.0, 0.0, 0.0 }, PlatFwd),
                    0.0, 0.0, 0.072, 0.110, 0.012, 0.003);
        // Dovetail channel cut across top of platform slab.
        Upper.CutBox("BridgeDovetailChannel", ConstructCustomBasis(PlatformCtr + PlatUp * 0.001 - PlatFwd * 0.060, { 1.0, 0.0, 0.0 }, PlatUp),
                     0.0, 0.0, 0.048, 0.010, 0.120);
        Upper.Finish(BlendProfile::Chamfer, 0.0007, 0.005);

        // Sliding top quick-release plate: bottom mates in channel, TOP FACE at BowlOrigin.Z + 0.140 m when TiltDeg == 0.
        WeldmentBuilder TopPlate(Acc, "FluidHeadQuickReleaseTopPlate", "CncAluminium", "MachinedAlu");
        const Vector3 PlateCtr = RotateAroundX({ BowlOrigin.X, BowlOrigin.Y, PlateTopZ - 0.007 }, TiltPivot, TiltRad);
        TopPlate.BoxOn("QuickReleasePlateBody", ConstructCustomBasis(PlateCtr - PlatUp * 0.007, { 1.0, 0.0, 0.0 }, PlatFwd),
                       0.0, 0.0, 0.046, 0.120, 0.014, 0.002);
        TopPlate.Finish(BlendProfile::Chamfer, 0.0006, 0.005);
        // 3/8" camera screw knob under plate (clear of baseplate channel).
        AddScallopedKnob(Acc, "FluidHeadCameraScrewKnob", PlatformCtr - PlatUp * 0.006, -PlatUp, 0.011, 0.006, "Hardware", "CncAluminium");
        AddScallopedKnob(Acc, "FluidHeadPlateSafetyLatch", PlatformCtr + Vector3{ 0.036, 0.030, 0.0 }, { 1.0, 0.0, 0.0 }, 0.007, 0.006, "ControlAccent");
    }

    // 5. Two-stage telescoping pan bar on camera-left (+X) trunnion rosette, angled back toward operator.
    if (Opt.PanBar)
    {
        const double BarAngle = std::clamp(Opt.PanBarDeg, 0.0, 60.0) * DegToRadFactor;
        const Vector3 Mount = TiltPivot + Vector3{ 0.038, 0.0, 0.0 };
        const Vector3 BarDir = Normalize(Vector3{ 0.28 * std::sin(BarAngle), std::cos(BarAngle), -0.34 * std::sin(BarAngle) - 0.10 });
        WeldmentBuilder BarBase(Acc, "FluidHeadPanBarOuterTube", "GunmetalAnodized", "BracketSteel");
        BarBase.RoundBar("PanBarRosetteHub", Mount - Vector3{ 0.010, 0.0, 0.0 }, Mount + Vector3{ 0.014, 0.0, 0.0 }, 0.016);
        BarBase.RoundBar("PanBarOuterShaft", Mount + Vector3{ 0.004, 0.0, 0.0 },
                         Mount + Vector3{ 0.010, 0.0, 0.0 } + BarDir * 0.180, 0.0095);
        BarBase.CutBore("PanBarInnerBore", Mount + Vector3{ 0.010, 0.0, 0.0 } + BarDir * 0.070,
                        Mount + Vector3{ 0.010, 0.0, 0.0 } + BarDir * 0.184, 0.00765);
        BarBase.Finish(BlendProfile::Chamfer, 0.0006, 0.004);
        AddTubePinchClamp(Acc, "PanBarTelescopeClamp", Mount + Vector3{ 0.010, 0.0, 0.0 } + BarDir * 0.168,
                          BarDir, { 1.0, 0.0, 0.0 }, 0.0075, 0.016, "BracketSteel", "GunmetalAnodized", "ControlAccent");

        const Vector3 InnerStart = Mount + Vector3{ 0.010, 0.0, 0.0 } + BarDir * 0.110;
        const Vector3 InnerEnd   = Mount + Vector3{ 0.010, 0.0, 0.0 } + BarDir * 0.340;
        WeldmentBuilder InnerBar(Acc, "FluidHeadPanBarInnerRod", "ClassAChrome", "Hardware");
        InnerBar.RoundBar("PanBarInnerShaft", InnerStart, InnerEnd, 0.0075);
        InnerBar.Finish(BlendProfile::Chamfer, 0.0005, 0.003);

        WeldmentBuilder Grip(Acc, "FluidHeadPanBarRubberGrip", "VulcanRubber", "RubberGrip");
        Grip.RoundBar("PanBarGripSleeve", InnerEnd - BarDir * 0.095, InnerEnd, 0.0135);
        Grip.CutBore("PanBarGripBore", InnerEnd - BarDir * 0.099, InnerEnd + BarDir * 0.002, 0.0077);
        Grip.Finish(BlendProfile::Fillet, 0.0025, 0.006);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                             FLUID-HEAD CARBON TRIPOD
//------------------------------------------------------------------------------------------------------------------------

void BuildFluidHeadTripod(SolidArcCadAccumulator& Acc)
{
    const double PlateTopZ  = std::clamp(Acc.ReadScalar("TripodHeight", 1.38), 0.85, 1.65);
    const double SpreadRad  = std::clamp(Acc.ReadScalar("LegSpreadDeg", 28.0), 20.0, 38.0) * DegToRadFactor;
    const bool   Spreader   = Acc.ReadToggle("SpreaderEnabled", true);
    const double BowlZ      = PlateTopZ - 0.140;
    const double HingeR     = 0.084;
    const double HingeZ     = BowlZ - 0.014;
    const double SinS       = std::sin(SpreadRad), CosS = std::cos(SpreadRad);

    // ── 1. Cast 3-clevis magnesium spider crown (ONE unioned, line-bored & filleted solid) ──
    WeldmentBuilder Spider(Acc, "TripodSpiderCrown", "GunmetalAnodized", "BracketSteel");
    {
        // Outer cup with spherical 100.6 mm seat cut by meridian profile directly (inner wall = R=0.0503 arc).
        std::vector<Vector2> Cup;
        Cup.push_back({ 0.0072, -0.056 }); // tie-down clearance bore at bottom
        Cup.push_back({ 0.072,  -0.056 });
        Cup.push_back({ 0.072,  +0.004 });
        for (int S = 8; S >= 0; --S)
        {
            const double Phi = -1.18 + 1.18 * (double(S) / 8.0); // from below equator up to rim
            Cup.push_back({ 0.0503 * std::cos(Phi), 0.0503 * std::sin(Phi) });
            if (S == 8) Cup.back().Y = 0.004;
        }
        Cup.push_back({ 0.0072, -0.050 });
        Spider.Revolve("SpiderBowlCup", { 0.0, 0.0, BowlZ }, { 0.0, 0.0, 1.0 }, Cup);

        for (int Leg = 0; Leg < 3; ++Leg)
        {
            const double Theta = HalfPiConstant + TwoPiConstant * (double(Leg) / 3.0);
            const Vector3 Radial { std::cos(Theta), std::sin(Theta), 0.0 };
            const Vector3 Tang   { -std::sin(Theta), std::cos(Theta), 0.0 };
            const Vector3 PinCtr = Radial * HingeR + Vector3{ 0.0, 0.0, HingeZ };
            // Radial gusset web bridges bowl cup (R=0.070) to clevis ears at R=0.072.
            Spider.Member(IndexedTag("SpiderRadialWeb", Leg).c_str(),
                          Radial * 0.064 + Vector3{ 0.0, 0.0, BowlZ - 0.026 },
                          Radial * 0.088 + Vector3{ 0.0, 0.0, BowlZ - 0.026 },
                          0.034, 0.062, Tang, 0.0);
            for (int S = -1; S <= 1; S += 2)
            {
                const Vector3 EarMid = PinCtr + Tang * (S * 0.025) - Radial * 0.004 - Vector3{ 0.0, 0.0, 0.018 };
                Spider.Member(IndexedTag(S > 0 ? "SpiderEarA" : "SpiderEarB", Leg).c_str(),
                              EarMid - Radial * 0.008, EarMid + Radial * 0.008,
                              0.038, 0.008, Tang, 0.0);
                Spider.RoundBar(IndexedTag(S > 0 ? "SpiderEarCrownA" : "SpiderEarCrownB", Leg).c_str(),
                                PinCtr + Tang * (S * 0.025 - 0.0052), PinCtr + Tang * (S * 0.025 + 0.0052), 0.016);
            }
            // Line-bore the clevis pin hole through both ears after union.
            Spider.CutBore(IndexedTag("SpiderClevisPinBore", Leg).c_str(),
                           PinCtr - Tang * 0.034, PinCtr + Tang * 0.034, 0.0052);
        }
        Spider.FinishRegions({
            { { -0.10, -0.10, BowlZ - 0.06 }, { 0.10, 0.10, BowlZ + 0.03 }, BlendProfile::Fillet, 0.0022, 0.010 },
        });

        // Separate shouldered clevis pins (one per leg).
        for (int Leg = 0; Leg < 3; ++Leg)
        {
            const double Theta = HalfPiConstant + TwoPiConstant * (double(Leg) / 3.0);
            const Vector3 Radial { std::cos(Theta), std::sin(Theta), 0.0 };
            const Vector3 Tang   { -std::sin(Theta), std::cos(Theta), 0.0 };
            const Vector3 PinCtr = Radial * HingeR + Vector3{ 0.0, 0.0, HingeZ };
            WeldmentBuilder Pin(Acc, IndexedTag("TripodLegClevisPin", Leg + 1), "CncAluminium", "Hardware");
            Pin.RoundBar("LegPinShaft", PinCtr - Tang * 0.032, PinCtr + Tang * 0.033, 0.005);
            Pin.Revolve("LegPinHead", PinCtr - Tang * 0.032, -Tang,
                        { { 0.0, -DefaultWeldOverlap }, { 0.008, -DefaultWeldOverlap }, { 0.008, 0.003 }, { 0.0, 0.004 } });
            Pin.Finish(BlendProfile::Chamfer, 0.0004, 0.002);
        }
    }

    // ── 2. Three twin-tube carbon legs with twin-bore cam clamps, lower tubes & ball feet on Z=0 ──
    const double FootBallZ  = 0.026;
    const double UpperLen   = std::min(0.64, (HingeZ - 0.10) * 0.58 / CosS);
    const double TotalLen   = (HingeZ - FootBallZ) / CosS;
    const double LowerStart = UpperLen - 0.085; // 85 mm telescopic engagement inside twin-bore clamp

    const double SpreadDist = UpperLen + 0.075; // clamps onto lower Ø18 mm stage just below twin cam clamp
    const double SpreadZ    = HingeZ - SpreadDist * CosS;

    for (int Leg = 0; Leg < 3; ++Leg)
    {
        const double Theta  = HalfPiConstant + TwoPiConstant * (double(Leg) / 3.0);
        const Vector3 Radial { std::cos(Theta), std::sin(Theta), 0.0 };
        const Vector3 Tang   { -std::sin(Theta), std::cos(Theta), 0.0 };
        const Vector3 UpLeg  = Radial * (-SinS) + Vector3{ 0.0, 0.0, CosS }; // foot -> hinge
        const Vector3 PinCtr = Radial * HingeR + Vector3{ 0.0, 0.0, HingeZ };
        const Vector3 FootCtr = PinCtr - UpLeg * TotalLen;

        // Cast top tang seated between spider ears (gap 0.042, tang width 0.038 -> 2 mm clearance each side).
        WeldmentBuilder TangBody(Acc, IndexedTag("TripodLegTopTang", Leg + 1), "GunmetalAnodized", "BracketSteel");
        TangBody.RoundBar("TangPivotBoss", PinCtr - Tang * 0.019, PinCtr + Tang * 0.019, 0.0135);
        TangBody.CutBore("TangPivotBore", PinCtr - Tang * 0.022, PinCtr + Tang * 0.022, 0.0052);
        for (int T = -1; T <= 1; T += 2)
        {
            const Vector3 TubeOff = Tang * (T * 0.0115);
            TangBody.Member("TangTubeSocket", PinCtr - UpLeg * 0.004 + TubeOff * 0.55,
                            PinCtr - UpLeg * 0.052 + TubeOff, 0.028, 0.017, Tang, 0.0);
            TangBody.CutBore("TangSocketBore", PinCtr - UpLeg * 0.056 + TubeOff, PinCtr - UpLeg * 0.018 + TubeOff, 0.0112);
        }
        TangBody.Finish(BlendProfile::Fillet, 0.0020, 0.006);

        // Upper twin carbon tubes (Ø22 mm) seated into tang sockets, ending inside twin-bore cam clamp.
        for (int T = -1; T <= 1; T += 2)
        {
            const Vector3 TubeOff = Tang * (T * 0.0115);
            WeldmentBuilder UpperTube(Acc, IndexedTag(T > 0 ? "TripodUpperCarbonTubeA" : "TripodUpperCarbonTubeB", Leg * 2 + (T > 0 ? 2 : 1)),
                                      "CarbonFibre", "CarbonWeave");
            UpperTube.RoundBar("UpperCarbonShaft", PinCtr - UpLeg * 0.020 + TubeOff,
                               PinCtr - UpLeg * (UpperLen + 0.006) + TubeOff, 0.011);
            UpperTube.CutBore("UpperTubeTelescopingBore", PinCtr - UpLeg * (UpperLen + 0.010) + TubeOff,
                              PinCtr - UpLeg * std::max(0.08, UpperLen - 0.110) + TubeOff, 0.0092);
            UpperTube.Finish(BlendProfile::Chamfer, 0.0004, 0.003);
        }

        // Twin-bore cam-lock clamp bridge (ONE solid joining both upper tubes, slit + cam lever).
        const Vector3 ClampTop = PinCtr - UpLeg * (UpperLen - 0.022);
        WeldmentBuilder Clamp(Acc, IndexedTag("TripodLegTwinCamClamp", Leg + 1), "GunmetalAnodized", "BracketSteel");
        Clamp.BoxOn("TwinClampBlock", MemberBasis(ClampTop, -UpLeg, Tang), 0.0, 0.0, 0.058, 0.030, 0.044, 0.004);
        for (int T = -1; T <= 1; T += 2)
        {
            const Vector3 TubeOff = Tang * (T * 0.0115);
            Clamp.CutBore("TwinClampBore", ClampTop + UpLeg * CutOverrun + TubeOff,
                          ClampTop - UpLeg * (0.044 + CutOverrun) + TubeOff, 0.0112);
        }
        // Slit between bores on outboard face so clamp pinches both tubes.
        Clamp.CutBox("TwinClampSlit", MemberBasis(ClampTop + Radial * 0.006 + UpLeg * CutOverrun, -UpLeg, Tang),
                     0.0, 0.0, 0.004, 0.020, 0.048);
        Clamp.Finish(BlendProfile::Chamfer, 0.0008, 0.006);
        const Vector3 CamSeat = ClampTop - UpLeg * 0.022 + Radial * 0.015;
        AddScallopedKnob(Acc, IndexedTag("TripodLegCamLockKnob", Leg + 1), CamSeat, Radial, 0.012, 0.007, "ControlAccent");

        // Lower twin carbon tubes (Ø18 mm -> telescoping inside bored lower collar; here single Ø19 mm lower stage per tube
        // would exceed 22.4 mm bore, so upper tubes are Ø22 OD / Ø18.4 ID hollow carbon and lower tubes are Ø18 mm).
        // Hollow upper tubes are modeled with inner bore so the Ø18 mm lower tubes genuinely telescope inside them!
        for (int T = -1; T <= 1; T += 2)
        {
            const Vector3 TubeOff = Tang * (T * 0.0115);
            const Vector3 LowTop  = PinCtr - UpLeg * LowerStart + TubeOff;
            const Vector3 LowBot  = FootCtr + UpLeg * 0.040 + TubeOff;
            WeldmentBuilder LowerTube(Acc, IndexedTag(T > 0 ? "TripodLowerRiserTubeA" : "TripodLowerRiserTubeB", Leg * 2 + (T > 0 ? 2 : 1)),
                                      "CarbonFibre", "CarbonWeave");
            LowerTube.RoundBar("LowerCarbonShaft", LowTop, LowBot, 0.009);
            LowerTube.Finish(BlendProfile::Chamfer, 0.0004, 0.003);
        }

        // Lower ankle block joining both lower tubes above the rubber ball foot.
        const Vector3 AnkleTop = FootCtr + UpLeg * 0.044;
        WeldmentBuilder Ankle(Acc, IndexedTag("TripodLegAnkleBlock", Leg + 1), "GunmetalAnodized", "BracketSteel");
        Ankle.BoxOn("AnkleBridge", MemberBasis(AnkleTop, -UpLeg, Tang), 0.0, 0.0, 0.048, 0.026, 0.024, 0.003);
        for (int T = -1; T <= 1; T += 2)
            Ankle.CutBore("AnkleTubeBore", AnkleTop + UpLeg * CutOverrun + Tang * (T * 0.0115),
                          AnkleTop - UpLeg * 0.028 + Tang * (T * 0.0115), 0.0092);
        Ankle.CutBore("AnkleFootSpigotBore", FootCtr + UpLeg * 0.012, FootCtr + UpLeg * 0.046, 0.0062);
        Ankle.Finish(BlendProfile::Chamfer, 0.0008, 0.005);

        WeldmentBuilder FootPin(Acc, IndexedTag("TripodFootSpigotPin", Leg + 1), "CncAluminium", "Hardware");
        FootPin.RoundBar("FootSpigotShaft", { FootCtr.X, FootCtr.Y, 0.016 }, FootCtr + UpLeg * 0.040, 0.006);
        FootPin.Finish(BlendProfile::Chamfer, 0.0004, 0.002);

        // Rubber ball foot pad resting flush on studio floor Z=0.
        WeldmentBuilder Foot(Acc, IndexedTag("TripodRubberBallFoot", Leg + 1), "VulcanRubber", "RubberGrip");
        Foot.Revolve("TripodFootPad", { FootCtr.X, FootCtr.Y, 0.0 }, { 0.0, 0.0, 1.0 },
                     { { 0.0, 0.0 }, { 0.024, 0.0 }, { 0.026, 0.004 }, { 0.024, 0.014 }, { 0.014, 0.022 }, { 0.0, 0.022 } });
        Foot.Finish(BlendProfile::Fillet, 0.0025, 0.006);

        // Mid-level spreader clevis clamp around lower tubes at SpreadDist + radial arm to centre slider.
        if (Spreader)
        {
            const Vector3 Attach = PinCtr - UpLeg * SpreadDist;
            WeldmentBuilder SpClamp(Acc, IndexedTag("TripodSpreaderLegClevisMount", Leg + 1), "GunmetalAnodized", "BracketSteel");
            SpClamp.BoxOn("SpreaderClampBand", MemberBasis(Attach + UpLeg * 0.009, -UpLeg, Tang), 0.0, 0.0, 0.052, 0.028, 0.018, 0.003);
            for (int T = -1; T <= 1; T += 2)
                SpClamp.CutBore("SpreaderClampBore", Attach + UpLeg * 0.012 + Tang * (T * 0.0115),
                                Attach - UpLeg * 0.012 + Tang * (T * 0.0115), 0.0092);
            SpClamp.Finish(BlendProfile::Chamfer, 0.0006, 0.005);

            const Vector3 ArmOuter = Attach - Radial * 0.020 + Vector3{ 0.0, 0.0, SpreadZ - Attach.Z };
            const Vector3 ArmInner { 0.0, 0.0, SpreadZ };
            const Vector3 HorizDir = Normalize(ArmOuter - ArmInner);
            const Vector3 InnerTip = ArmInner + HorizDir * 0.026;
            WeldmentBuilder SpArm(Acc, IndexedTag("TripodSpreaderArmRod", Leg + 1), "CncAluminium", "MachinedAlu");
            SpArm.Member("SpreaderFlatBar", InnerTip, ArmOuter, 0.014, 0.005, { 0.0, 0.0, 1.0 }, 0.0015);
            SpArm.Finish(BlendProfile::Chamfer, 0.0005, 0.004);
        }
    }

    // Centre tie-down shaft + spreader slider collar + weight hook (stationary under spider cup).
    {
        const double StudBottomZ = Spreader ? (SpreadZ - 0.016) : (BowlZ - 0.118);
        WeldmentBuilder Tie(Acc, "TripodTieDownShaftAndHook", "CncAluminium", "Hardware");
        Tie.RoundBar("TieDownShaft", { 0.0, 0.0, BowlZ - 0.040 }, { 0.0, 0.0, StudBottomZ }, 0.006);
        Tie.Revolve("TieDownHook", { 0.0, 0.0, StudBottomZ }, { 0.0, 0.0, -1.0 },
                    { { 0.0, 0.0 }, { 0.016, 0.0 }, { 0.016, 0.010 }, { 0.006, 0.016 }, { 0.0, 0.016 } });
        Tie.Finish(BlendProfile::Chamfer, 0.0006, 0.003);
        if (Spreader)
        {
            WeldmentBuilder Slider(Acc, "TripodSpreaderSliderCollarHub", "GunmetalAnodized", "BracketSteel");
            Slider.Ring("SpreaderHubRing", { 0.0, 0.0, SpreadZ - 0.009 }, { 0.0, 0.0, 1.0 }, 0.0062, 0.026, 0.0, 0.018);
            Slider.Finish(BlendProfile::Chamfer, 0.0007, 0.005);
        }
        AddScallopedKnob(Acc, "TripodBowlTieDownKnob", { 0.0, 0.0, BowlZ - 0.056 }, { 0.0, 0.0, -1.0 }, 0.020, 0.010, "ControlAccent");
    }

    // ── 3. 100 mm fluid head (bridge plate top = PlateTopZ) ──
    FluidHeadOptions HeadOpt {};
    HeadOpt.PanBar    = Acc.ReadToggle("PanBarEnabled", true);
    HeadOpt.TiltDeg   = std::clamp(Acc.ReadScalar("HeadTiltDeg", 0.0), -30.0, 45.0);
    HeadOpt.PanBarDeg = std::clamp(Acc.ReadScalar("PanBarDeg", 28.0), 0.0, 60.0);
    PopulateFluidHead(Acc, { 0.0, 0.0, BowlZ }, HeadOpt);
}

//------------------------------------------------------------------------------------------------------------------------
//                                        STRAIGHT & CURVED DOLLY TRACK SECTIONS
//------------------------------------------------------------------------------------------------------------------------

void PopulateStraightTrackSection(
    SolidArcCadAccumulator& Acc, Vector3 Center, double Length, double Gauge, int Sleepers, bool SpigotEnds)
{
    const double HalfLen  = std::max(0.4, Length) * 0.5;
    const double HalfG    = std::clamp(Gauge, 0.45, 0.80) * 0.5;
    const int    TieCount = std::clamp(Sleepers, 3, 9);
    const double RailZ    = Center.Z + RailAxisZ;

    // 1. Precision stainless tubular rails with integral male spigot (+Y) & female socket (-Y).
    for (int S = -1; S <= 1; S += 2)
    {
        const double Rx = Center.X + S * HalfG;
        WeldmentBuilder Rail(Acc, S < 0 ? "StraightTrackLeftStainlessRail" : "StraightTrackRightStainlessRail",
                             "ClassAChrome", "Hardware");
        if (SpigotEnds)
        {
            Rail.Revolve("StraightRailSpigotedMeridian", { Rx, Center.Y - HalfLen, RailZ }, { 0.0, 1.0, 0.0 },
                         { { 0.0142, 0.0 }, { RailRadius, 0.0 }, { RailRadius, 2.0 * HalfLen },
                           { 0.0140, 2.0 * HalfLen }, { 0.0140, 2.0 * HalfLen + 0.045 }, { 0.0, 2.0 * HalfLen + 0.045 },
                           { 0.0, 0.038 }, { 0.0142, 0.038 } });
        }
        else
        {
            Rail.RoundBar("StraightRailTube", { Rx, Center.Y - HalfLen, RailZ }, { Rx, Center.Y + HalfLen, RailZ }, RailRadius);
        }
        Rail.Finish(BlendProfile::Chamfer, 0.0005, 0.004);
    }

    // 2. Welded cross-tie sleepers: channel tie + 2 saddle pedestals unioned, then rail-coped & filleted.
    for (int T = 0; T < TieCount; ++T)
    {
        const double Frac = (TieCount == 1) ? 0.0 : (-0.86 + 1.72 * double(T) / double(TieCount - 1));
        const double Ty   = Center.Y + Frac * HalfLen;
        const double TieW = Gauge + 0.220;
        const double TieLowZ = Center.Z + 0.028, TieTopZ = Center.Z + 0.052;

        WeldmentBuilder Tie(Acc, IndexedTag("StraightTrackWeldedSleeper", T + 1), "GunmetalAnodized", "BracketSteel");
        Tie.Plate("SleeperCrossChannel", { Center.X, Ty, 0.5 * (TieLowZ + TieTopZ) }, { TieW, 0.064, TieTopZ - TieLowZ }, 0.004);
        for (int S = -1; S <= 1; S += 2)
        {
            const double Rx = Center.X + S * HalfG;
            // Saddle pedestal rises from tie top (overlaps 2.5 mm) past rail centre; coped by rail cylinder below.
            Tie.Plate("RailSaddlePedestal", { Rx, Ty, 0.5 * ((TieTopZ - DefaultWeldOverlap) + (RailZ + 0.004)) },
                      { 0.056, 0.072, (RailZ + 0.004) - (TieTopZ - DefaultWeldOverlap) }, 0.003);
        }
        // End lugs for M12 leveling feet.
        for (int S = -1; S <= 1; S += 2)
        {
            const double Lx = Center.X + S * (0.5 * TieW - 0.028);
            Tie.Plate("LevelingFootLug", { Lx, Ty, 0.5 * (Center.Z + 0.014 + TieLowZ + DefaultWeldOverlap) },
                      { 0.040, 0.048, (TieLowZ + DefaultWeldOverlap) - (Center.Z + 0.014) }, 0.003);
            Tie.CutBore("LevelingStemBore", { Lx, Ty, Center.Z + 0.010 }, { Lx, Ty, TieTopZ + CutOverrun }, 0.00675);
        }
        // Cope both saddles to exact rail radius + 0.2 mm clearance (saddle cradles rail cleanly).
        for (int S = -1; S <= 1; S += 2)
        {
            const double Rx = Center.X + S * HalfG;
            Tie.CutBore("RailSaddleCope", { Rx, Ty - 0.045, RailZ }, { Rx, Ty + 0.045, RailZ }, RailRadius + 0.0002);
        }
        Tie.FinishRegions({
            { { Center.X - TieW, Ty - 0.045, TieTopZ - 0.010 }, { Center.X + TieW, Ty + 0.045, RailZ + 0.010 }, BlendProfile::Fillet, 0.0025, 0.010 },
            { { Center.X - TieW, Ty - 0.045, Center.Z + 0.010 }, { Center.X + TieW, Ty + 0.045, RailZ + 0.010 }, BlendProfile::Chamfer, 0.0008, 0.010 },
        });
        for (int S = -1; S <= 1; S += 2)
        {
            const double Lx = Center.X + S * (0.5 * TieW - 0.028);
            AddLevelingFoot(Acc, IndexedTag(S < 0 ? "TrackLevelingFootL" : "TrackLevelingFootR", T * 2 + (S > 0 ? 2 : 1)),
                            Lx, Ty, Center.Z, Center.Z + 0.014, 0.038);
        }
    }
}

void PopulateCurvedTrackSection(
    SolidArcCadAccumulator& Acc, Vector3 TangentStart, double Radius, double Gauge, double ArcDeg, int Sleepers)
{
    const double R         = std::clamp(Radius, 1.6, 8.0);
    const double HalfG     = std::clamp(Gauge, 0.45, 0.80) * 0.5;
    const double Arc       = std::clamp(ArcDeg, 10.0, 90.0) * DegToRadFactor;
    const int    TieCount  = std::clamp(Sleepers, 3, 9);
    const double RailZ     = TangentStart.Z + RailAxisZ;
    const Vector3 ArcCtr   { TangentStart.X + R, TangentStart.Y, RailZ };
    // Sketch X = -WorldX, Sketch Y = +WorldZ => revolution around +Z sweeps from (-R,0) into -Y curving toward +X.
    const OrthonormalBasis Meridian = ConstructCustomBasis(ArcCtr, { -1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 });

    for (int Idx = 0; Idx < 2; ++Idx)
    {
        const double Rr = (Idx == 0) ? (R - HalfG) : (R + HalfG);
        const char* Cap = (Idx == 0) ? "CurvedTrackInnerStainlessRail" : "CurvedTrackOuterStainlessRail";
        const std::string RailKey = Acc.RevolveCircleSection(Meridian, Rr, 0.0, RailRadius, Arc,
                                                             FeatureCombination::Separate, {}, "CurvedRailPartialTorus");
        if (!RailKey.empty())
        {
            Acc.ApplyRollingBallBevelsInBox(RailKey, { -1.0e4, -1.0e4, -1.0e4 }, { 1.0e4, 1.0e4, 1.0e4 },
                                            BlendProfile::Chamfer, 0.0004, 0.004);
            Acc.LabelAndStyleBody(RailKey, Cap, "ClassAChrome", "Hardware");
        }
    }

    for (int T = 0; T < TieCount; ++T)
    {
        const double A    = Arc * (0.06 + 0.88 * double(T) / double(TieCount - 1));
        const Vector3 Out { -std::cos(A), -std::sin(A), 0.0 }; // radially outward from ArcCtr
        const Vector3 Tan { -std::sin(A),  std::cos(A), 0.0 };
        const Vector3 Mid = Vector3{ ArcCtr.X, ArcCtr.Y, TangentStart.Z } + Out * R;
        const double TieW = Gauge + 0.220;
        const double TieLowZ = TangentStart.Z + 0.028, TieTopZ = TangentStart.Z + 0.052;

        WeldmentBuilder Tie(Acc, IndexedTag("CurvedTrackWeldedRadialSleeper", T + 1), "GunmetalAnodized", "BracketSteel");
        Tie.BoxOn("RadialSleeperChannel", ConstructCustomBasis(Mid + Vector3{ 0.0, 0.0, TieLowZ }, Out * (-1.0), Tan),
                  0.0, 0.0, TieW, 0.064, TieTopZ - TieLowZ, 0.004);
        for (int S = -1; S <= 1; S += 2)
        {
            const double Rr = R + S * HalfG;
            const Vector3 P0 = Vector3{ ArcCtr.X, ArcCtr.Y, TieTopZ - DefaultWeldOverlap } + Out * Rr;
            Tie.BoxOn("RadialSaddlePedestal", ConstructCustomBasis(P0, Out * (-1.0), Tan),
                      0.0, 0.0, 0.056, 0.072, (RailZ + 0.004) - (TieTopZ - DefaultWeldOverlap), 0.003);
            // Cope along local tangent at rail centre.
            const Vector3 Rc = Vector3{ ArcCtr.X, ArcCtr.Y, RailZ } + Out * Rr;
            Tie.CutBore("RadialSaddleCope", Rc - Tan * 0.045, Rc + Tan * 0.045, RailRadius + 0.0002);
        }
        for (int S = -1; S <= 1; S += 2)
        {
            const Vector3 Lp = Mid + Out * (S * (0.5 * TieW - 0.028));
            Tie.BoxOn("RadialLevelingLug", ConstructCustomBasis({ Lp.X, Lp.Y, TangentStart.Z + 0.014 }, Out * (-1.0), Tan),
                      0.0, 0.0, 0.040, 0.048, (TieLowZ + DefaultWeldOverlap) - (TangentStart.Z + 0.014), 0.003);
            Tie.CutBore("RadialStemBore", { Lp.X, Lp.Y, TangentStart.Z + 0.010 }, { Lp.X, Lp.Y, TieTopZ + CutOverrun }, 0.00675);
        }
        Tie.FinishRegions({
            { { Mid.X - TieW, Mid.Y - TieW, TieTopZ - 0.010 }, { Mid.X + TieW, Mid.Y + TieW, RailZ + 0.010 }, BlendProfile::Fillet, 0.0025, 0.010 },
            { { Mid.X - TieW, Mid.Y - TieW, TangentStart.Z + 0.010 }, { Mid.X + TieW, Mid.Y + TieW, RailZ + 0.010 }, BlendProfile::Chamfer, 0.0008, 0.010 },
        });
        for (int S = -1; S <= 1; S += 2)
        {
            const Vector3 Lp = Mid + Out * (S * (0.5 * TieW - 0.028));
            AddLevelingFoot(Acc, IndexedTag(S < 0 ? "CurvedLevelingFootIn" : "CurvedLevelingFootOut", T * 2 + (S > 0 ? 2 : 1)),
                            Lp.X, Lp.Y, TangentStart.Z, TangentStart.Z + 0.014, 0.038);
        }
    }
}

void BuildStraightDollyTrack(SolidArcCadAccumulator& Acc)
{
    PopulateStraightTrackSection(
        Acc, { 0.0, 0.0, 0.0 },
        std::clamp(Acc.ReadScalar("TrackLength", 2.40), 1.20, 4.00),
        std::clamp(Acc.ReadScalar("TrackGauge", 0.620), 0.50, 0.72),
        Acc.ReadCount("SleeperCount", 5), true);
}

void BuildCurvedDollyTrack(SolidArcCadAccumulator& Acc)
{
    PopulateCurvedTrackSection(
        Acc, { 0.0, 0.0, 0.0 },
        std::clamp(Acc.ReadScalar("CurveRadius", 3.20), 2.00, 6.00),
        std::clamp(Acc.ReadScalar("TrackGauge", 0.620), 0.50, 0.72),
        std::clamp(Acc.ReadScalar("ArcAngleDeg", 45.0), 15.0, 90.0),
        Acc.ReadCount("SleeperCount", 5));
}

//------------------------------------------------------------------------------------------------------------------------
//                                             4-BOGIE DOLLY CARRIAGE
//------------------------------------------------------------------------------------------------------------------------

void PopulateDollyCarriage(
    SolidArcCadAccumulator& Acc, Vector3 Center, double Gauge, double BazookaTopZ, bool PushBar, int PushBarSide, bool SidePlatforms)
{
    const double HalfG     = std::clamp(Gauge, 0.45, 0.80) * 0.5;
    const double DeckLowZ  = Center.Z + 0.146;
    const double DeckTopZ  = Center.Z + 0.184;
    const double RailZ     = Center.Z + RailAxisZ;
    const double RollerZ   = RailZ + RailRadius + 0.0245;
    const double DeckW     = std::max(0.860, Gauge + 0.300);
    const double DeckL     = 0.900;

    // ── 1. Pocket-milled octagonal deck + 4 swivel bolster bosses (ONE solid) ──
    {
        WeldmentBuilder Deck(Acc, "DollyPlatformDeck", "GunmetalAnodized", "BodyAnodized");
        Deck.Plate("DollyDeckSlab", { Center.X, Center.Y, 0.5 * (DeckLowZ + DeckTopZ) },
                   { DeckW, DeckL, DeckTopZ - DeckLowZ }, 0.085, SketchCornerShape::Chamfer);
        for (const double Bx : { -(HalfG + 0.085), +(HalfG + 0.085) })
        {
            for (const double By : { -0.320, +0.320 })
            {
                Deck.Revolve("SwivelBolsterBoss", { Center.X + Bx, Center.Y + By, DeckLowZ + DefaultWeldOverlap }, { 0.0, 0.0, -1.0 },
                             { { 0.0082, 0.0 }, { 0.026, 0.0 }, { 0.026, 0.020 }, { 0.0082, 0.020 } });
            }
        }
        // 4 top lightening pockets (leave perimeter lip + central Mitchell island + bazooka bolt pads).
        for (const double Px : { -0.5 * HalfG, +0.5 * HalfG })
        {
            for (const double Py : { -0.245, +0.245 })
            {
                Deck.CutBox("DeckLighteningPocket",
                            ConstructBasisXY({ Center.X + Px, Center.Y + Py, DeckTopZ - 0.018 }),
                            0.0, 0.0, std::max(0.08, HalfG - 0.13), 0.24, 0.020, 0.018);
            }
        }
        // Bazooka flange 6-bolt circle clearance bores (R=0.092) + Mitchell centre slot.
        for (int B = 0; B < 6; ++B)
        {
            const double A = TwoPiConstant * double(B) / 6.0;
            Deck.CutBore("DeckBazookaBoltBore",
                         { Center.X + 0.092 * std::cos(A), Center.Y + 0.092 * std::sin(A), DeckLowZ - CutOverrun },
                         { Center.X + 0.092 * std::cos(A), Center.Y + 0.092 * std::sin(A), DeckTopZ + CutOverrun }, 0.0045);
        }
        Deck.Finish(BlendProfile::Chamfer, 0.0010, 0.010);
    }

    // ── 2. Four outboard kingpin swivel bogies: double-shear welded cheeks + 2 tandem V-groove rollers each (8 total) ──
    int BogieIdx = 0;
    for (const double SgnX : { -1.0, +1.0 })
    {
        const double RailX = Center.X + SgnX * HalfG;
        const double KingX = Center.X + SgnX * (HalfG + 0.085);
        for (const double By : { -0.320, +0.320 })
        {
            ++BogieIdx;
            const double KingY = Center.Y + By;
            const double BossBottomZ = DeckLowZ - 0.020;

            WeldmentBuilder Kingpin(Acc, IndexedTag("DollyBogieKingpinShaft", BogieIdx), "CncAluminium", "Hardware");
            Kingpin.RoundBar("KingpinShaft", { KingX, KingY, BossBottomZ - 0.008 }, { KingX, KingY, DeckLowZ + 0.014 }, 0.008);
            Kingpin.Revolve("KingpinThrustFlange", { KingX, KingY, BossBottomZ - 0.008 }, { 0.0, 0.0, 1.0 },
                            { { 0.0, 0.0 }, { 0.022, 0.0 }, { 0.022, 0.004 }, { 0.0, 0.004 } });
            Kingpin.Finish(BlendProfile::Chamfer, 0.0005, 0.003);

            // Welded outboard yoke: top plate outboard of roller envelope (|X-RailX| >= 0.013) + 2 cheek plates.
            const double PlateZ = BossBottomZ - 0.008;
            WeldmentBuilder Yoke(Acc, IndexedTag("DollyBogieWeldedYoke", BogieIdx), "GunmetalAnodized", "BracketSteel");
            const double PlateMinX = RailX + SgnX * 0.013, PlateMaxX = KingX + SgnX * 0.026;
            Yoke.Plate("BogieTopPlate",
                       { 0.5 * (PlateMinX + PlateMaxX), KingY, PlateZ - 0.004 },
                       { std::abs(PlateMaxX - PlateMinX), 0.168, 0.008 }, 0.004);
            for (const double CheekOff : { 0.018, 0.050 })
            {
                const double Cx = RailX + SgnX * CheekOff;
                Yoke.Member("BogieOutboardCheek",
                            { Cx, KingY, PlateZ - 0.006 },
                            { Cx, KingY, RollerZ },
                            0.007, 0.150, { 0.0, 1.0, 0.0 }, 0.0);
            }
            for (const double Ry : { -0.054, +0.054 })
                Yoke.CutBore("BogieAxleBore", { RailX - SgnX * 0.010, KingY + Ry, RollerZ },
                             { RailX + SgnX * 0.060, KingY + Ry, RollerZ }, 0.0052);
            Yoke.Finish(BlendProfile::Chamfer, 0.0006, 0.008);

            int LocalWheel = 0;
            for (const double Ry : { -0.054, +0.054 })
            {
                ++LocalWheel;
                const int WheelOrd = (BogieIdx - 1) * 2 + LocalWheel;
                WeldmentBuilder Axle(Acc, IndexedTag("DollyBogieAxlePin", WheelOrd), "CncAluminium", "Hardware");
                Axle.RoundBar("BogieAxleShaft", { RailX - SgnX * 0.012, KingY + Ry, RollerZ },
                              { RailX + SgnX * 0.056, KingY + Ry, RollerZ }, 0.005);
                Axle.HexPrism("BogieAxleHead", { RailX + SgnX * 0.052, KingY + Ry, RollerZ },
                              { RailX + SgnX * 0.059, KingY + Ry, RollerZ }, 0.013);
                Axle.Finish(BlendProfile::Chamfer, 0.0004, 0.002);

                // 90-deg V-groove polyurethane roller riding directly on the rail crown (top = 0.1435 < deck 0.146).
                const Vector3 Wc { RailX, KingY + Ry, RollerZ };
                WeldmentBuilder Wheel(Acc, IndexedTag("DollySkateRollerWheel", WheelOrd), "VulcanRubber", "RubberGrip");
                Wheel.Revolve("SkateRollerVGroove", Wc - Vector3{ 0.0105, 0.0, 0.0 }, { 1.0, 0.0, 0.0 },
                              { { 0.0052, 0.0 }, { 0.026, 0.0 }, { 0.032, 0.0035 }, { 0.0235, 0.0105 },
                                { 0.032, 0.0175 }, { 0.026, 0.021 }, { 0.0052, 0.021 } });
                Wheel.Finish(BlendProfile::Chamfer, 0.0004, 0.003);
            }
        }
    }

    // ── 3. Flanged bazooka outer column (bolted to deck with 6 M8 bolts) + pinch collar + chrome riser ──
    const double TopZ = std::max(DeckTopZ + 0.20, BazookaTopZ);
    const double OuterTopZ = DeckTopZ + (TopZ - DeckTopZ) * 0.66;
    {
        WeldmentBuilder Bazooka(Acc, "DollyBazookaOuterColumn", "GunmetalAnodized", "BracketSteel");
        Bazooka.Revolve("BazookaFlangedOuterMeridian", { Center.X, Center.Y, DeckTopZ }, { 0.0, 0.0, 1.0 },
                        { { 0.0302, 0.0 }, { 0.118, 0.0 }, { 0.118, 0.018 },
                          { 0.046, OuterTopZ - DeckTopZ }, { 0.0302, OuterTopZ - DeckTopZ } });
        for (int B = 0; B < 6; ++B)
        {
            const double A = TwoPiConstant * double(B) / 6.0;
            const Vector3 Bp { Center.X + 0.092 * std::cos(A), Center.Y + 0.092 * std::sin(A), 0.0 };
            Bazooka.CutBore("BazookaFlangeBoltBore", { Bp.X, Bp.Y, DeckTopZ - CutOverrun }, { Bp.X, Bp.Y, DeckTopZ + 0.020 }, 0.0045);
            AddHexBoltAssembly(Acc, IndexedTag("BazookaFlangeBolt", B + 1), { Bp.X, Bp.Y, DeckTopZ + 0.018 },
                               { 0.0, 0.0, -1.0 }, 0.018 + (DeckTopZ - DeckLowZ), 0.008, "Hardware", "CncAluminium", true);
        }
        // 4 triangular gusset ribs from column to flange (same finish -> unioned then filleted!).
        for (int G = 0; G < 4; ++G)
        {
            const double A = HalfPiConstant * double(G) + 0.78;
            const Vector3 GDir { std::cos(A), std::sin(A), 0.0 };
            Bazooka.Contour("BazookaColumnGusset",
                            ConstructCustomBasis({ Center.X, Center.Y, DeckTopZ + 0.016 }, GDir, { 0.0, 0.0, 1.0 }),
                            { { 0.035, 0.0 }, { 0.096, 0.0 }, { 0.035, 0.068 } }, 0.008, 0.0);
        }
        Bazooka.Finish(); // coaxial meridian steps are already smooth; avoids rolling balls across tangent rings

        AddTubePinchClamp(Acc, "BazookaRiserPinchClamp", { Center.X, Center.Y, OuterTopZ - 0.020 },
                          { 0.0, 0.0, 1.0 }, { 0.0, 1.0, 0.0 }, 0.030, 0.028, "BracketSteel", "GunmetalAnodized", "ControlAccent");

        WeldmentBuilder Inner(Acc, "DollyBazookaInnerRiserAndMitchellMount", "ClassAChrome", "Hardware");
        Inner.RoundBar("BazookaInnerChromeRiser", { Center.X, Center.Y, OuterTopZ - 0.090 }, { Center.X, Center.Y, TopZ - 0.016 }, 0.0298);
        Inner.Revolve("MitchellTopCastlePlate", { Center.X, Center.Y, TopZ - 0.016 }, { 0.0, 0.0, 1.0 },
                      { { 0.0, -DefaultWeldOverlap }, { 0.0298, -DefaultWeldOverlap }, { 0.0298, 0.002 },
                        { 0.082, 0.004 }, { 0.082, 0.016 }, { 0.0, 0.016 } });
        Inner.Finish(BlendProfile::Chamfer, 0.0008, 0.005);
    }

    // ── 4. Bolted sideboards (apple-box platforms) on gusseted outrigger brackets ──
    if (SidePlatforms)
    {
        for (int S = -1; S <= 1; S += 2)
        {
            const double InnerEdge = Center.X + S * (0.5 * DeckW);
            WeldmentBuilder Board(Acc, S > 0 ? "DollySideboardPlatformLeft" : "DollySideboardPlatformRight", "GunmetalAnodized", "BodyAnodized");
            Board.Plate("SideboardSlab", { InnerEdge + S * 0.123, Center.Y, DeckTopZ - 0.010 }, { 0.230, 0.720, 0.020 }, 0.012);
            Board.Finish(BlendProfile::Chamfer, 0.0010, 0.010);
            // Two under-deck gusseted outrigger brackets tying sideboard into deck edge.
            for (const double Oy : { -0.240, +0.240 })
            {
                GussetedBracketSpec BSpec {};
                BSpec.BaseOrigin    = { InnerEdge + S * 0.008, Center.Y + Oy, DeckTopZ - 0.028 };
                BSpec.FacingDir     = { double(S), 0.0, 0.0 };
                BSpec.UpDir         = { 0.0, 0.0, 1.0 };
                BSpec.Width         = 0.050;
                BSpec.BaseReach     = 0.070;
                BSpec.WebHeight     = 0.036;
                BSpec.Thickness     = 0.008;
                BSpec.BaseHolePitch = 0.028;
                BSpec.BaseHoleOffset= 0.042;
                BSpec.WebHoleHeight = 0.024;
                BSpec.HoleDiameter  = 0.0065;
                AddGussetedBracket(Acc, S > 0 ? "DollySideboardOutriggerBracketL" : "DollySideboardOutriggerBracketR",
                                   BSpec, "BracketSteel", "GunmetalAnodized", true, "Hardware");
            }
        }
    }

    // ── 5. Welded tubular push bar in bolted deck sockets ──
    if (PushBar)
    {
        const int Sides[2] = { -1, +1 };
        for (int Si = 0; Si < 2; ++Si)
        {
            const int S = Sides[Si];
            if (PushBarSide != 2 && PushBarSide != (S > 0 ? 1 : 0)) continue;
            const double SocketX = Center.X + S * (0.5 * DeckW - 0.035);
            const double BarTopZ = DeckTopZ + 0.820;
            for (const double Sy : { -0.240, +0.240 })
            {
                // Deck socket receiver welded to a bolted flange plate on deck top.
                WeldmentBuilder Socket(Acc, S > 0 ? "DollyPushBarSocketReceiverL" : "DollyPushBarSocketReceiverR",
                                       "GunmetalAnodized", "BracketSteel");
                Socket.Plate("SocketBaseFlange", { SocketX, Center.Y + Sy, DeckTopZ + 0.004 }, { 0.064, 0.064, 0.008 }, 0.006);
                Socket.Ring("SocketReceiverTube", { SocketX, Center.Y + Sy, DeckTopZ + 0.006 }, { 0.0, 0.0, 1.0 },
                            0.0142, 0.020, -DefaultWeldOverlap, 0.075);
                Socket.Finish(BlendProfile::Fillet, 0.0018, 0.008);
                AddScallopedKnob(Acc, "PushBarSocketLockKnob", { SocketX + S * 0.020, Center.Y + Sy, DeckTopZ + 0.055 },
                                 { double(S), 0.0, 0.0 }, 0.010, 0.008, "ControlAccent");
            }
            // One welded push-bar frame: two uprights + swept top crossbar unioned, then filleted at welds.
            WeldmentBuilder Bar(Acc, S > 0 ? "DollyWeldedPushBarLeft" : "DollyWeldedPushBarRight", "CncAluminium", "MachinedAlu");
            const Vector3 A0 { SocketX, Center.Y - 0.240, DeckTopZ + 0.020 };
            const Vector3 A1 { SocketX + S * 0.090, Center.Y - 0.240, BarTopZ - 0.070 };
            const Vector3 B0 { SocketX, Center.Y + 0.240, DeckTopZ + 0.020 };
            const Vector3 B1 { SocketX + S * 0.090, Center.Y + 0.240, BarTopZ - 0.070 };
            const Vector3 C0 { A1.X + S * 0.035, Center.Y - 0.240, BarTopZ };
            const Vector3 C1 { B1.X + S * 0.035, Center.Y + 0.240, BarTopZ };
            const double RTube = 0.014;
            const std::vector<Vector3> Chain = { A0, A1, C0, C1, B1, B0 };
            for (std::size_t Seg = 0; Seg + 1 < Chain.size(); ++Seg)
                Bar.RoundBar("PushBarSegment", Chain[Seg], Chain[Seg + 1], RTube);
            // Spherical weld nodes at interior vertices guarantee manifold 3D unions before rolling-ball fillets.
            for (std::size_t V = 1; V + 1 < Chain.size(); ++V)
            {
                std::vector<Vector2> Sph;
                for (int K = 0; K <= 8; ++K)
                {
                    const double Phi = -HalfPiConstant + PiConstant * (double(K) / 8.0);
                    Sph.push_back({ RTube * std::cos(Phi), RTube * std::sin(Phi) });
                }
                Bar.Revolve("PushBarWeldNode", Chain[V], { 0.0, 1.0, 0.0 }, Sph);
            }
            Bar.Finish(BlendProfile::Fillet, 0.0020, 0.012);

            WeldmentBuilder Grip(Acc, S > 0 ? "DollyPushBarRubberGripLeft" : "DollyPushBarRubberGripRight", "VulcanRubber", "RubberGrip");
            Grip.RoundBar("PushGripSleeve", { A1.X + S * 0.035, Center.Y - 0.110, BarTopZ }, { A1.X + S * 0.035, Center.Y + 0.110, BarTopZ }, 0.019);
            Grip.CutBore("PushGripBore", { A1.X + S * 0.035, Center.Y - 0.115, BarTopZ }, { A1.X + S * 0.035, Center.Y + 0.115, BarTopZ }, 0.0142);
            Grip.Finish(BlendProfile::Fillet, 0.0030, 0.010);
        }
    }
}

void BuildTrackDollyCarriage(SolidArcCadAccumulator& Acc)
{
    PopulateDollyCarriage(
        Acc, { 0.0, 0.0, 0.0 },
        std::clamp(Acc.ReadScalar("TrackGauge", 0.620), 0.50, 0.72),
        std::clamp(Acc.ReadScalar("BazookaTopHeight", 0.900), 0.450, 1.050),
        Acc.ReadToggle("PushBarEnabled", true),
        Acc.ReadCount("PushBarSide", 1),
        Acc.ReadToggle("SidePlatformsEnabled", false));
}

//------------------------------------------------------------------------------------------------------------------------
//                                             ASSEMBLED TRACK CAMERA RIG
//------------------------------------------------------------------------------------------------------------------------

void BuildCinemaCameraRig(SolidArcCadAccumulator& Acc)
{
    CinemaCameraOptions Opt {};
    Opt.FocalLengthMm  = std::clamp(Acc.ReadScalar("FocalLengthMm", 35.0), 18.0, 135.0);
    Opt.MatteBox       = Acc.ReadToggle("MatteBoxEnabled", true);
    Opt.FilterStages   = Acc.ReadCount("FilterStages", 2);
    Opt.TopFlagDeg     = std::clamp(Acc.ReadScalar("TopFlagDeg", 28.0), 0.0, 90.0);
    Opt.TopHandle      = Acc.ReadToggle("TopHandleEnabled", true);
    Opt.Monitor        = Acc.ReadToggle("MonitorEnabled", true);
    Opt.MonitorYawDeg  = std::clamp(Acc.ReadScalar("MonitorYawDeg", -18.0), -65.0, 65.0);
    Opt.Battery        = Acc.ReadToggle("BatteryEnabled", true);
    Opt.FollowFocus    = Acc.ReadToggle("FollowFocusEnabled", true);
    PopulateCinemaCamera(Acc, { 0.0, 0.0, 0.0 }, Opt);
}

void BuildAssembledTrackCameraRig(SolidArcCadAccumulator& Acc)
{
    const double StraightLen = std::clamp(Acc.ReadScalar("TrackLength", 2.40), 1.60, 4.00);
    const double Gauge       = std::clamp(Acc.ReadScalar("TrackGauge", 0.620), 0.50, 0.72);
    const double BazookaTop  = std::clamp(Acc.ReadScalar("BazookaTopHeight", 0.900), 0.500, 1.000);
    const double DollyY      = std::clamp(Acc.ReadScalar("DollyPosition", -0.35), -0.40, 0.40) * (0.5 * StraightLen);

    PopulateStraightTrackSection(Acc, { 0.0, 0.0, 0.0 }, StraightLen, Gauge, 5, false);
    if (Acc.ReadToggle("CurvedExtensionEnabled", true))
    {
        PopulateCurvedTrackSection(Acc, { 0.0, -0.5 * StraightLen, 0.0 },
                                   std::clamp(Acc.ReadScalar("CurveRadius", 3.20), 2.00, 6.00), Gauge,
                                   std::clamp(Acc.ReadScalar("ArcAngleDeg", 45.0), 15.0, 90.0), 5);
    }
    PopulateDollyCarriage(Acc, { 0.0, DollyY, 0.0 }, Gauge, BazookaTop, true, 1, false);

    // 100 mm bowl adapter sits on Mitchell plate at BazookaTop; fluid head adds 0.140 m; camera baseplate on top.
    FluidHeadOptions HeadOpt {};
    HeadOpt.PanBar  = true;
    HeadOpt.TiltDeg = std::clamp(Acc.ReadScalar("HeadTiltDeg", 0.0), -25.0, 35.0);
    PopulateFluidHead(Acc, { 0.0, DollyY, BazookaTop }, HeadOpt);

    CinemaCameraOptions CamOpt {};
    CamOpt.FocalLengthMm = std::clamp(Acc.ReadScalar("FocalLengthMm", 35.0), 18.0, 135.0);
    CamOpt.MonitorYawDeg = -24.0;
    PopulateCinemaCamera(Acc, { 0.0, DollyY, BazookaTop + 0.140 }, CamOpt);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                CONTROL DESCRIPTORS
//------------------------------------------------------------------------------------------------------------------------

std::vector<ModularControlDescriptor> CinemaCameraControls()
{
    return {
        Scalar("FocalLengthMm", "Cine prime focal length", "Optics", "mm", 18.0, 135.0, 35.0, 1.0),
        Toggle("MatteBoxEnabled", "Swing-away carbon matte box", "Matte Box", true),
        Count("FilterStages", "4x5.65 filter stages", "Matte Box", 1, 2, 2, ModularVisibilityRule::Equals, "MatteBoxEnabled", 1.0),
        Scalar("TopFlagDeg", "French flag tilt", "Matte Box", "deg", 0.0, 90.0, 28.0, 2.0, ModularVisibilityRule::Equals, "MatteBoxEnabled", 1.0),
        Toggle("FollowFocusEnabled", "Studio follow-focus unit", "Accessories", true),
        Toggle("TopHandleEnabled", "NATO top handle", "Accessories", true),
        Toggle("BatteryEnabled", "V-mount battery", "Power", true),
        Toggle("MonitorEnabled", "7-inch rosette-arm monitor", "Monitoring", true),
        Scalar("MonitorYawDeg", "Monitor arm yaw", "Monitoring", "deg", -65.0, 65.0, -18.0, 2.0, ModularVisibilityRule::Equals, "MonitorEnabled", 1.0),
    };
}

std::vector<ModularControlDescriptor> FluidHeadTripodControls()
{
    return {
        Scalar("TripodHeight", "Quick-release plate height", "Envelope", "m", 0.85, 1.65, 1.38, 0.01),
        Scalar("LegSpreadDeg", "Leg splay from vertical", "Envelope", "deg", 20.0, 38.0, 28.0, 1.0),
        Toggle("SpreaderEnabled", "Mid-level spreader", "Support", true),
        Toggle("PanBarEnabled", "Telescoping pan bar", "Fluid Head", true),
        Scalar("HeadTiltDeg", "Fluid head tilt", "Fluid Head", "deg", -30.0, 45.0, 0.0, 1.0),
        Scalar("PanBarDeg", "Pan bar angle", "Fluid Head", "deg", 0.0, 60.0, 28.0, 2.0, ModularVisibilityRule::Equals, "PanBarEnabled", 1.0),
    };
}

std::vector<ModularControlDescriptor> StraightDollyTrackControls()
{
    return {
        Scalar("TrackLength", "Rail length", "Envelope", "m", 1.20, 4.00, 2.40, 0.10),
        Scalar("TrackGauge", "Rail centre gauge", "Envelope", "m", 0.50, 0.72, 0.62, 0.01),
        Count("SleeperCount", "Welded sleeper count", "Structure", 3, 9, 5),
    };
}

std::vector<ModularControlDescriptor> CurvedDollyTrackControls()
{
    return {
        Scalar("CurveRadius", "Centreline curve radius", "Envelope", "m", 2.00, 6.00, 3.20, 0.10),
        Scalar("ArcAngleDeg", "Arc sweep angle", "Envelope", "deg", 15.0, 90.0, 45.0, 5.0),
        Scalar("TrackGauge", "Rail centre gauge", "Envelope", "m", 0.50, 0.72, 0.62, 0.01),
        Count("SleeperCount", "Radial sleeper count", "Structure", 3, 9, 5),
    };
}

std::vector<ModularControlDescriptor> TrackDollyCarriageControls()
{
    return {
        Scalar("TrackGauge", "Rail centre gauge", "Envelope", "m", 0.50, 0.72, 0.62, 0.01),
        Scalar("BazookaTopHeight", "Mitchell mount height", "Bazooka", "m", 0.45, 1.05, 0.90, 0.01),
        Toggle("PushBarEnabled", "Welded push bar", "Handling", true),
        Choice("PushBarSide", "Push bar side", "Handling", { "Camera-right", "Camera-left", "Both" }, 1,
               ModularVisibilityRule::Equals, "PushBarEnabled", 1.0),
        Toggle("SidePlatformsEnabled", "Bracketed sideboards", "Handling", false),
    };
}

std::vector<ModularControlDescriptor> AssembledTrackCameraRigControls()
{
    return {
        Scalar("TrackLength", "Straight rail length", "Track", "m", 1.60, 4.00, 2.40, 0.10),
        Scalar("TrackGauge", "Rail centre gauge", "Track", "m", 0.50, 0.72, 0.62, 0.01),
        Toggle("CurvedExtensionEnabled", "Curved car-reveal extension", "Track", true),
        Scalar("CurveRadius", "Curve radius", "Track", "m", 2.00, 6.00, 3.20, 0.10, ModularVisibilityRule::Equals, "CurvedExtensionEnabled", 1.0),
        Scalar("ArcAngleDeg", "Curve sweep", "Track", "deg", 15.0, 90.0, 45.0, 5.0, ModularVisibilityRule::Equals, "CurvedExtensionEnabled", 1.0),
        Scalar("DollyPosition", "Carriage position along track", "Camera", "", -0.40, 0.40, -0.35, 0.02),
        Scalar("BazookaTopHeight", "Bowl adapter height", "Camera", "m", 0.50, 1.00, 0.90, 0.01),
        Scalar("HeadTiltDeg", "Fluid head tilt", "Camera", "deg", -25.0, 35.0, 0.0, 1.0),
        Scalar("FocalLengthMm", "Cine prime focal length", "Camera", "mm", 18.0, 135.0, 35.0, 1.0),
    };
}

} // namespace Frontier::Workspaces::Sketcher::StudioCameras
