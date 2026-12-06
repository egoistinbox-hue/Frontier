/*============================================================================================================================================
                                                   SOLIDARCPRODUCTIONEQUIPMENT.CPP
============================================================================================================================================*/
// 🧩 Parametric SolidArc B-rep CAD authoring suite for commercial production cameras, tripods, dolly tracks, and luminaires

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcProductionEquipment.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcCadAccumulator.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcJointDetail.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcStudioCameras.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcStudioPalette.h"

#include <algorithm>
#include <cmath>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

namespace Frontier::Workspaces::Sketcher
{

namespace
{

using namespace Frontier::GeometrySpace::Parametric;

constexpr double PiValue    = std::numbers::pi;
constexpr double TwoPiValue = 2.0 * std::numbers::pi;
constexpr double HalfPi     = 0.5 * std::numbers::pi;
constexpr double DegToRad   = std::numbers::pi / 180.0;

//------------------------------------------------------------------------------------------------------------------------
//                                           ATOMIC CAD AUTHORING ACCUMULATOR
//------------------------------------------------------------------------------------------------------------------------

// Phase F: unified on SolidArcCadAccumulator (colour-channel styling + single-undo coalescing + exact edge queries).
struct EquipmentBuildRecorder : SolidArcCadAccumulator
{
    using SolidArcCadAccumulator::SolidArcCadAccumulator;

    bool RecordOutcome(const SketcherCommandOutcome& Outcome, const char* ContextLabel)
    {
        return AccumulateOutcome(Outcome, ContextLabel);
    }
};

//------------------------------------------------------------------------------------------------------------------------
//                 7. BARN-DOOR HMI FRESNEL SPOTLIGHT (FINNED REVOLVED BARREL + STEPPED OPTIC + 4 LEAVES)
//------------------------------------------------------------------------------------------------------------------------

void ConstructBarnDoorFresnelImpl(EquipmentBuildRecorder& Rec)
{
    // Bottom 28mm junior mounting spigot base rests on Z = 0.000 m; optical axis at Z = 0.340 m aiming along -Y
    constexpr double ZOptic = 0.340;

    // 1. Revolved Cylindrical Lamp Housing with 5 Integral Radial Cooling Fins & Recessed Reflector Cavity!
    const OrthonormalBasis BarrelRevPlane = ConstructCustomBasis(
        { 0.0, +0.165, ZOptic },
        { 1.0, 0.0, 0.0 },
        { 0.0, -1.0, 0.0 });
    std::string BarrelKey = Rec.RevolveMeridian(
        BarrelRevPlane,
        {
            { 0.000, 0.000 },
            { 0.105, 0.000 },
            { 0.132, 0.022 },
            { 0.132, 0.044 },
            { 0.152, 0.044 },
            { 0.152, 0.060 },
            { 0.132, 0.060 },
            { 0.132, 0.082 },
            { 0.152, 0.082 },
            { 0.152, 0.098 },
            { 0.132, 0.098 },
            { 0.132, 0.120 },
            { 0.152, 0.120 },
            { 0.152, 0.136 },
            { 0.132, 0.136 },
            { 0.132, 0.158 },
            { 0.152, 0.158 },
            { 0.152, 0.174 },
            { 0.132, 0.174 },
            { 0.132, 0.196 },
            { 0.152, 0.196 },
            { 0.152, 0.212 },
            { 0.136, 0.212 },
            { 0.146, 0.228 },
            { 0.146, 0.310 },
            { 0.126, 0.310 },
            { 0.126, 0.258 },
            { 0.000, 0.258 },
        },
        TwoPiValue,
        FeatureCombination::Separate,
        {},
        "Fresnel.FinnedRevolvedBarrel");

    // Union rear HMI igniter ballast box + side trunnion mounting bosses
    (void)Rec.ExtrudeCenteredRect(
        ConstructBasisXZ({ 0.0, +0.235, ZOptic }),
        0.0,
        0.0,
        0.136,
        0.148,
        0.012,
        SketchCornerShape::Fillet,
        0.082,
        FeatureCombination::Union,
        BarrelKey,
        "Fresnel.RearIgniterBox");
    (void)Rec.ExtrudeCircle(
        ConstructBasisYZ({ -0.172, +0.015, ZOptic }),
        0.0,
        0.0,
        0.026,
        0.344,
        FeatureCombination::Union,
        BarrelKey,
        "Fresnel.TrunnionAxleBosses");
    Rec.LabelAndStyleBody(BarrelKey, "FinnedFresnelHousing", "GunmetalAnodized");

    // 2. Single-Piece Revolved Concentric Stepped Sawtooth Glass Fresnel Lens!
    std::string FresnelOpticKey = Rec.RevolveMeridian(
        BarrelRevPlane,
        {
            { 0.000, 0.260 },
            { 0.124, 0.260 },
            { 0.124, 0.284 },
            { 0.102, 0.274 },
            { 0.102, 0.286 },
            { 0.074, 0.275 },
            { 0.074, 0.288 },
            { 0.044, 0.276 },
            { 0.044, 0.290 },
            { 0.000, 0.294 },
        },
        TwoPiValue,
        FeatureCombination::Separate,
        {},
        "Fresnel.SteppedConcentricOptic");
    Rec.LabelAndStyleBody(FresnelOpticKey, "SteppedFresnelLens", "Ceramic");

    // 3. Rotating Barn-Door Accessory Ring + 4 Lofted Flared Trapezoidal Barn-Door Leaves!
    std::string BarnRingKey = Rec.RevolveMeridian(
        BarrelRevPlane,
        {
            { 0.128, 0.304 },
            { 0.158, 0.304 },
            { 0.158, 0.326 },
            { 0.128, 0.326 },
        },
        TwoPiValue,
        FeatureCombination::Separate,
        {},
        "Fresnel.BarnDoorAccessoryRing");
    Rec.LabelAndStyleBody(BarnRingKey, "BarnDoorAccessoryRing", "CarbonFibre");

    // Four flared trapezoidal barn-door leaves at 0°, 90°, 180°, 270° around -Y optical axis (exact planar trapezoidal plates!)
    for (int LeafIdx = 0; LeafIdx < 4; ++LeafIdx)
    {
        const double RollAngle  = double(LeafIdx) * HalfPi;
        const bool   WideLeaf   = (LeafIdx % 2 == 0);
        const Vector3 RadOut    { std::sin(RollAngle), 0.0, std::cos(RollAngle) };
        const Vector3 HingeAxis { std::cos(RollAngle), 0.0, -std::sin(RollAngle) };
        const double FlareRad   = 34.0 * DegToRad;
        const Vector3 LeafFwd   = Normalize(Vector3{ 0.0, -1.0, 0.0 } * std::cos(FlareRad) + RadOut * std::sin(FlareRad));

        const Vector3 HingeOrigin = RadOut * 0.146 + Vector3{ 0.0, -0.154, ZOptic };
        const OrthonormalBasis LeafPlane = ConstructCustomBasis(HingeOrigin, HingeAxis, LeafFwd);
        const double BaseHalfW  = WideLeaf ? 0.094 : 0.078;
        const double TipHalfW   = WideLeaf ? 0.155 : 0.119;
        const double LeafLen    = WideLeaf ? 0.195 : 0.165;

        std::string LeafKey = Rec.ExtrudeClosedPolyline(
            LeafPlane,
            {
                { -BaseHalfW, 0.000 },
                { +BaseHalfW, 0.000 },
                { +TipHalfW,  LeafLen },
                { -TipHalfW,  LeafLen },
            },
            0.008,
            SketchCornerShape::Fillet,
            0.005,
            FeatureCombination::Separate,
            {},
            "Fresnel.BarnLeafTrapezoid");
        Rec.LabelAndStyleBody(LeafKey, "BarnDoorLeaf" + std::to_string(LeafIdx + 1), "CarbonFibre");
    }

    // 4. Swept Tubular Stirrup U-Yoke + 28mm Junior Spigot (spigot base flush on Z = 0.000 m!) + Brass Rosette Knobs
    const OrthonormalBasis YokePlane = ConstructCustomBasis(
        { 0.0, +0.015, 0.095 },
        { 1.0, 0.0, 0.0 },
        { 0.0, 0.0, 1.0 });
    std::string YokeKey = Rec.SweepBentPipe(
        YokePlane,
        {
            { -0.186, ZOptic - 0.095 + 0.022 },
            { -0.186, 0.000 },
            { +0.186, 0.000 },
            { +0.186, ZOptic - 0.095 + 0.022 },
        },
        0.042,
        0.013,
        FeatureCombination::Separate,
        {},
        "Fresnel.StirrupYokePipe");

    // Union bottom 28mm Junior Mounting Spigot (Z = 0.000 .. 0.105 m) into yoke base!
    const OrthonormalBasis SpigotPlane = ConstructCustomBasis(
        { 0.0, +0.015, 0.000 },
        { 1.0, 0.0, 0.0 },
        { 0.0, 0.0, 1.0 });
    (void)Rec.RevolveMeridian(
        SpigotPlane,
        {
            { 0.000, 0.000 },
            { 0.014, 0.000 },
            { 0.014, 0.056 },
            { 0.028, 0.056 },
            { 0.028, 0.104 },
            { 0.000, 0.104 },
        },
        TwoPiValue,
        FeatureCombination::Union,
        YokeKey,
        "Fresnel.JuniorReceiverSpigot");
    Rec.LabelAndStyleBody(YokeKey, "StirrupYokeBracket", "CncAluminium");

    // Brass Rosette Tilt-Lock Knobs on left & right yoke trunnions
    for (int Side = 0; Side < 2; ++Side)
    {
        const double SignX = (Side == 0 ? -1.0 : +1.0);
        const OrthonormalBasis KnobPlane = ConstructCustomBasis(
            { SignX * 0.196, +0.015, ZOptic },
            { 0.0, 1.0, 0.0 },
            { SignX, 0.0, 0.0 });
        std::string KnobKey = Rec.RevolveMeridian(
            KnobPlane,
            {
                { 0.000, 0.000 },
                { 0.032, 0.000 },
                { 0.032, 0.014 },
                { 0.018, 0.020 },
                { 0.024, 0.032 },
                { 0.000, 0.032 },
            },
            TwoPiValue,
            FeatureCombination::Separate,
            {},
            "Fresnel.BrassTiltLockKnob");
        Rec.LabelAndStyleBody(KnobKey, Side == 0 ? "LeftTiltLockKnob" : "RightTiltLockKnob", "TurnedBrass");
    }
}

//------------------------------------------------------------------------------------------------------------------------
//        8. WHEELED JUNIOR ROLLER LIGHT STAND (FOLDING BASE + CASTERS + 3 RISERS + CLAMP DMX BALLAST, Z = 1.860 M)
//------------------------------------------------------------------------------------------------------------------------

void ConstructWheeledLightStandImpl(EquipmentBuildRecorder& Rec)
{
    // Caster wheels touch Z = 0.000 m; top 28mm junior receiver collar sits at Z = 1.860 m!
    constexpr double BaseHubZ = 0.240;
    constexpr double TopZ     = 1.860;

    // 1. Stepped Concentric Telescopic Riser Column + Die-Cast Locking Collars (Z = 0.110 m .. 1.860 m)
    const OrthonormalBasis ColRevPlane = ConstructCustomBasis(
        { 0.0, 0.0, 0.0 },
        { 1.0, 0.0, 0.0 },
        { 0.0, 0.0, 1.0 });
    std::string MainColumnKey = Rec.RevolveMeridian(
        ColRevPlane,
        {
            { 0.000, 0.110 },
            { 0.026, 0.110 },
            { 0.026, 0.880 },
            { 0.034, 0.880 },
            { 0.034, 0.935 },
            { 0.022, 0.935 },
            { 0.022, 1.410 },
            { 0.030, 1.410 },
            { 0.030, 1.460 },
            { 0.018, 1.460 },
            { 0.018, 1.815 },
            { 0.028, 1.815 },
            { 0.028, TopZ },
            { 0.0145, TopZ },
            { 0.0145, TopZ - 0.052 },
            { 0.000, TopZ - 0.052 },
        },
        TwoPiValue,
        FeatureCombination::Separate,
        {},
        "LightStand.TelescopicRiserColumn");
    Rec.LabelAndStyleBody(MainColumnKey, "TelescopicRiserColumn", "ClassAChrome");

    // 2. Folding 3-Leg Roller Base + Diagonal Braces (fused into rigid dark-anodized base structure)
    std::string BaseLegsKey = Rec.RevolveMeridian(
        ColRevPlane,
        {
            { 0.025, BaseHubZ - 0.035 },
            { 0.046, BaseHubZ - 0.035 },
            { 0.046, BaseHubZ + 0.035 },
            { 0.025, BaseHubZ + 0.035 },
        },
        TwoPiValue,
        FeatureCombination::Separate,
        {},
        "LightStand.SlidingSpiderCollar");

    for (int LegIdx = 0; LegIdx < 3; ++LegIdx)
    {
        const double Azimuth = HalfPi + double(LegIdx) * (TwoPiValue / 3.0);
        const Vector3 RadDir { std::cos(Azimuth), std::sin(Azimuth), 0.0 };
        const Vector3 TanDir { -std::sin(Azimuth), std::cos(Azimuth), 0.0 };

        // Sloped square leg tube from (R = 0.036, Z = BaseHubZ) down to caster fork post at (R = 0.460, Z = 0.092)
        const Vector3 LegStart = RadDir * 0.034 + Vector3{ 0.0, 0.0, BaseHubZ };
        const Vector3 LegEnd   = RadDir * 0.460 + Vector3{ 0.0, 0.0, 0.096 };
        const Vector3 LegVec   = LegEnd - LegStart;
        const double  LegLen   = Length(LegVec);
        const Vector3 LegAxis  = Normalize(LegVec);
        const Vector3 LegPerp  = Normalize(Cross(LegAxis, TanDir));

        const OrthonormalBasis LegPlane = ConstructCustomBasis(LegStart, TanDir, LegPerp);
        (void)Rec.ExtrudeCenteredRect(
            LegPlane,
            0.0,
            0.0,
            0.028,
            0.028,
            0.004,
            SketchCornerShape::Fillet,
            LegLen,
            FeatureCombination::Union,
            BaseLegsKey,
            "LightStand.FoldingSquareLeg");

        // Vertical caster kingpin boss at end of leg (Z = 0.052 .. 0.118)
        (void)Rec.ExtrudeCircle(
            ConstructBasisXY({ LegEnd.X, LegEnd.Y, 0.052 }),
            0.0,
            0.0,
            0.022,
            0.064,
            FeatureCombination::Union,
            BaseLegsKey,
            "LightStand.CasterKingpinSocket");

        // Lower horizontal spreader strut from bottom collar (Z = 0.132) out to mid-leg!
        const Vector3 BraceStart = RadDir * 0.022 + Vector3{ 0.0, 0.0, 0.132 };
        const Vector3 BraceEnd   = LegStart + LegAxis * (0.56 * LegLen);
        const Vector3 BraceVec   = BraceEnd - BraceStart;
        const OrthonormalBasis BracePlane = ConstructCustomBasis(
            BraceStart,
            TanDir,
            Normalize(Cross(Normalize(BraceVec), TanDir)));
        (void)Rec.ExtrudeCircle(
            BracePlane,
            0.0,
            0.0,
            0.009,
            Length(BraceVec),
            FeatureCombination::Union,
            BaseLegsKey,
            "LightStand.SpreaderBraceStrut");

        // Swivel Caster Fork + Revolved Ø72mm Locking Polyurethane Wheel touching Z = 0.000 m!
        const Vector3 WheelCenter { LegEnd.X + TanDir.X * 0.014, LegEnd.Y + TanDir.Y * 0.014, 0.036 };
        const OrthonormalBasis WheelPlane = ConstructCustomBasis(
            WheelCenter,
            TanDir,
            RadDir); // Revolve axis = RadDir (horizontal axle), so wheel rolls tangentially and bottom touches Z = 0.000 m!
        std::string CasterWheelKey = Rec.RevolveMeridian(
            WheelPlane,
            {
                { 0.000, -0.014 },
                { 0.036, -0.014 },
                { 0.036, +0.014 },
                { 0.000, +0.014 },
            },
            TwoPiValue,
            FeatureCombination::Separate,
            {},
            "LightStand.LockingCasterWheel");
        Rec.LabelAndStyleBody(CasterWheelKey, "LockingCasterWheel" + std::to_string(LegIdx + 1), "VulcanRubber");
    }
    Rec.LabelAndStyleBody(BaseLegsKey, "FoldingRollerLegBase", "GunmetalAnodized");

    // 3. Turned Brass T-Handle Riser Clamp Screws
    for (int ClampIdx = 0; ClampIdx < 3; ++ClampIdx)
    {
        const double ClampZ = (ClampIdx == 0) ? 0.908 : (ClampIdx == 1 ? 1.435 : 1.838);
        const OrthonormalBasis ScrewPlane = ConstructCustomBasis(
            { 0.026, 0.0, ClampZ },
            { 0.0, 1.0, 0.0 },
            { 1.0, 0.0, 0.0 });
        std::string ScrewKey = Rec.RevolveMeridian(
            ScrewPlane,
            {
                { 0.000, 0.000 },
                { 0.007, 0.000 },
                { 0.007, 0.024 },
                { 0.020, 0.028 },
                { 0.020, 0.038 },
                { 0.000, 0.038 },
            },
            TwoPiValue,
            FeatureCombination::Separate,
            {},
            "LightStand.BrassClampKnob");
        Rec.LabelAndStyleBody(ScrewKey, "RiserClampKnob" + std::to_string(ClampIdx + 1), "TurnedBrass");
    }

    // 4. Clamp-On Commercial DMX Ballast Power Supply + Recessed OLED Status Screen (Z = 0.440 .. 0.720 m)
    std::string BallastKey = Rec.ExtrudeCenteredRect(
        ConstructBasisXY({ 0.0, +0.072, 0.440 }),
        0.0,
        0.0,
        0.148,
        0.112,
        0.014,
        SketchCornerShape::Fillet,
        0.268,
        FeatureCombination::Separate,
        {},
        "LightStand.DmxBallastPack");
    // Subtract cooling heatsink fins on back (+Y) of DMX ballast
    for (int Fin = 0; Fin < 4; ++Fin)
    {
        const double FinX = -0.045 + double(Fin) * 0.030;
        (void)Rec.ExtrudeSlot(
            ConstructBasisXZ({ FinX, +0.132, 0.574 }),
            { 0.0, -0.088 },
            { 0.0, +0.088 },
            0.005,
            0.012,
            FeatureCombination::Difference,
            BallastKey,
            "LightStand.BallastCoolingGroove");
    }
    Rec.LabelAndStyleBody(BallastKey, "DmxPowerBallast", "SatinPlastic");

    std::string BallastScreenKey = Rec.ExtrudeCenteredRect(
        ConstructBasisYZ({ +0.073, +0.072, 0.615 }),
        0.0,
        0.0,
        0.064,
        0.044,
        0.004,
        SketchCornerShape::Fillet,
        0.004,
        FeatureCombination::Separate,
        {},
        "LightStand.BallastOledScreen");
    Rec.LabelAndStyleBody(BallastScreenKey, "BallastStatusDisplay", "CarFlakeBlue");
}

//------------------------------------------------------------------------------------------------------------------------
//            9. OVERHEAD SILK SOFTBOX BANK (7.2 M X 4.0 M TRUSS + HOLLOW PYRAMID SKIRT + RECESSED DIFFUSER)
//------------------------------------------------------------------------------------------------------------------------

void ConstructOverheadSoftboxBankImpl(EquipmentBuildRecorder& Rec)
{
    // Centered around Z = 0.000 m matching Lobby 1 overhead softbox rig convention:
    // Lower aperture rim at Z = -0.220 m (7.20 m X x 4.00 m Y), upper truss spine at Z = +0.260 m!
    constexpr double ApertureW = 7.200;
    constexpr double ApertureD = 4.000;
    constexpr double UpperW    = 6.440;
    constexpr double UpperD    = 3.360;
    constexpr double LowerZ    = -0.220;
    constexpr double SkirtTopZ = +0.200;

    // 1. Hollow Tapered 4-Sided Softbox Pyramid Skirt via coplanar-free analytical XZ x YZ tapered frustum Intersection!
    std::string SkirtKey = Rec.ExtrudeClosedPolyline(
        ConstructBasisXZ({ 0.0, 0.5 * ApertureD + 0.120, 0.0 }),
        {
            { -0.5 * ApertureW, LowerZ },
            { +0.5 * ApertureW, LowerZ },
            { +0.5 * UpperW,    SkirtTopZ },
            { -0.5 * UpperW,    SkirtTopZ },
        },
        0.0,
        SketchCornerShape::Fillet,
        ApertureD + 0.240,
        FeatureCombination::Separate,
        {},
        "OverheadSoftbox.OuterTaperXZ");
    (void)Rec.ExtrudeClosedPolyline(
        ConstructBasisYZ({ -0.5 * ApertureW - 0.120, 0.0, 0.0 }),
        {
            { -0.5 * ApertureD - 0.025, LowerZ - 0.032 },
            { +0.5 * ApertureD + 0.025, LowerZ - 0.032 },
            { +0.5 * UpperD - 0.025,    SkirtTopZ + 0.032 },
            { -0.5 * UpperD + 0.025,    SkirtTopZ + 0.032 },
        },
        0.0,
        SketchCornerShape::Fillet,
        ApertureW + 0.240,
        FeatureCombination::Intersection,
        SkirtKey,
        "OverheadSoftbox.OuterTaperYZ");

    std::string SkirtCavityKey = Rec.ExtrudeClosedPolyline(
        ConstructBasisXZ({ 0.0, 0.5 * ApertureD + 0.060, 0.0 }),
        {
            { -0.5 * (ApertureW - 0.090), LowerZ - 0.020 },
            { +0.5 * (ApertureW - 0.090), LowerZ - 0.020 },
            { +0.5 * (UpperW - 0.090),    SkirtTopZ - 0.032 },
            { -0.5 * (UpperW - 0.090),    SkirtTopZ - 0.032 },
        },
        0.0,
        SketchCornerShape::Fillet,
        ApertureD + 0.120,
        FeatureCombination::Separate,
        {},
        "OverheadSoftbox.InnerTaperXZ");
    (void)Rec.ExtrudeClosedPolyline(
        ConstructBasisYZ({ -0.5 * ApertureW - 0.060, 0.0, 0.0 }),
        {
            { -0.5 * (ApertureD - 0.090) - 0.025, LowerZ - 0.050 },
            { +0.5 * (ApertureD - 0.090) + 0.025, LowerZ - 0.050 },
            { +0.5 * (UpperD - 0.090) - 0.025,    SkirtTopZ - 0.002 },
            { -0.5 * (UpperD - 0.090) + 0.025,    SkirtTopZ - 0.002 },
        },
        0.0,
        SketchCornerShape::Fillet,
        ApertureW + 0.120,
        FeatureCombination::Intersection,
        SkirtCavityKey,
        "OverheadSoftbox.InnerTaperYZ");
    (void)Rec.RecordOutcome(
        CombineSketcherBodies(Rec.Document, SkirtKey, { SkirtCavityKey }, FeatureCombination::Difference),
        "OverheadSoftbox.HollowSkirtDifference");
    Rec.LabelAndStyleBody(SkirtKey, "TaperedSoftboxSkirt", "CarbonFibre");

    // 2. Recessed Tensioned Silk Diffuser Panel set 38 mm inside the lower lip!
    std::string SilkKey = Rec.ExtrudeCenteredRect(
        ConstructBasisXY({ 0.0, 0.0, LowerZ + 0.032 }),
        0.0,
        0.0,
        ApertureW - 0.096,
        ApertureD - 0.096,
        0.036,
        SketchCornerShape::Fillet,
        0.016,
        FeatureCombination::Separate,
        {},
        "OverheadSoftbox.RecessedSilkDiffuser");
    Rec.LabelAndStyleBody(SilkKey, "RecessedSilkDiffuser", "Ceramic");

    // 3. Structural Perimeter Aluminum Truss Grid + Lightening Cutouts atop SkirtTopZ (Z = +0.194 .. +0.310 m)
    std::string TrussKey = Rec.ExtrudeCenteredRect(
        ConstructBasisXY({ 0.0, 0.0, SkirtTopZ - 0.006 }),
        0.0,
        0.0,
        UpperW + 0.120,
        UpperD + 0.120,
        0.040,
        SketchCornerShape::Chamfer,
        0.116,
        FeatureCombination::Separate,
        {},
        "OverheadSoftbox.TrussOuterSlab");
    // Subtract 6 structural truss bay openings (2 rows x 3 columns) leaving perimeter beams + longitudinal spine + 2 cross-ribs!
    for (int Row = 0; Row < 2; ++Row)
    {
        const double BayY = (Row == 0 ? -0.820 : +0.820);
        for (int Col = 0; Col < 3; ++Col)
        {
            const double BayX = -2.040 + double(Col) * 2.040;
            (void)Rec.ExtrudeCenteredRect(
                ConstructBasisXY({ BayX, BayY, SkirtTopZ - 0.012 }),
                0.0,
                0.0,
                1.860,
                1.440,
                0.045,
                SketchCornerShape::Fillet,
                0.130,
                FeatureCombination::Difference,
                TrussKey,
                "OverheadSoftbox.TrussBayOpening");
        }
    }
    Rec.LabelAndStyleBody(TrussKey, "OverheadAluminumTruss", "CncAluminium");

    // 4. Six Chromed Ceiling Suspension Drop Rods + Clevis Shackles + Twin Top DMX Driver Packs
    for (const double RodX : { -2.850, 0.000, +2.850 })
    {
        for (const double RodY : { -1.560, +1.560 })
        {
            std::string DropRodKey = Rec.ExtrudeCircle(
                ConstructBasisXY({ RodX, RodY, SkirtTopZ + 0.095 }),
                0.0,
                0.0,
                0.022,
                0.880,
                FeatureCombination::Separate,
                {},
                "OverheadSoftbox.SuspensionDropRod");
            Rec.LabelAndStyleBody(DropRodKey, "SuspensionDropRod", "ClassAChrome");
        }
    }

    for (const double PackX : { -1.450, +1.450 })
    {
        std::string DriverKey = Rec.ExtrudeCenteredRect(
            ConstructBasisXY({ PackX, 0.0, SkirtTopZ + 0.106 }),
            0.0,
            0.0,
            0.460,
            0.280,
            0.020,
            SketchCornerShape::Fillet,
            0.145,
            FeatureCombination::Separate,
            {},
            "OverheadSoftbox.TopDmxDriver");
        Rec.LabelAndStyleBody(DriverKey, PackX < 0.0 ? "PortDmxDriverPack" : "StarboardDmxDriverPack", "SatinPlastic");
    }
}

//------------------------------------------------------------------------------------------------------------------------
//           10. OCTABANK COMMERCIAL STROBE (MONOLIGHT + SPEEDRING + HOLLOW 8-SIDED LOFTED CANOPY + DIFFUSER)
//------------------------------------------------------------------------------------------------------------------------

void ConstructOctabankStrobeImpl(EquipmentBuildRecorder& Rec)
{
    // Bottom 28mm junior mounting spigot base on Z = 0.000 m; optical axis at Z = 0.560 m aiming along -Y
    constexpr double ZOptic = 0.560;

    // 1. Louvered Monolight Strobe Head + Rear Grab Handle + Bowens Speedring
    const OrthonormalBasis StrobeRevPlane = ConstructCustomBasis(
        { 0.0, +0.310, ZOptic },
        { 1.0, 0.0, 0.0 },
        { 0.0, -1.0, 0.0 });
    std::string StrobeKey = Rec.RevolveMeridian(
        StrobeRevPlane,
        {
            { 0.000, 0.000 },
            { 0.072, 0.000 },
            { 0.088, 0.024 },
            { 0.088, 0.230 },
            { 0.104, 0.246 },
            { 0.104, 0.278 },
            { 0.000, 0.278 },
        },
        TwoPiValue,
        FeatureCombination::Separate,
        {},
        "Octabank.MonolightHousing");

    // Subtract side cooling louver slots from monolight barrel
    for (int SlotIdx = 0; SlotIdx < 4; ++SlotIdx)
    {
        const double SlotY = +0.240 - double(SlotIdx) * 0.036;
        (void)Rec.ExtrudeSlot(
            ConstructBasisYZ({ -0.094, SlotY, ZOptic }),
            { 0.0, -0.036 },
            { 0.0, +0.036 },
            0.005,
            0.188,
            FeatureCombination::Difference,
            StrobeKey,
            "Octabank.MonolightLouverSlot");
    }
    Rec.LabelAndStyleBody(StrobeKey, "MonolightStrobeHead", "GunmetalAnodized");

    // Rear piped carry handle on monolight
    const OrthonormalBasis RearHandlePlane = ConstructCustomBasis(
        { 0.0, +0.306, ZOptic },
        { 0.0, 0.0, 1.0 },
        { 0.0, 1.0, 0.0 });
    std::string GrabHandleKey = Rec.SweepBentPipe(
        RearHandlePlane,
        {
            { -0.048, 0.000 },
            { -0.048, 0.068 },
            { +0.048, 0.068 },
            { +0.048, 0.000 },
        },
        0.018,
        0.008,
        FeatureCombination::Separate,
        {},
        "Octabank.MonolightGrabHandle");
    Rec.LabelAndStyleBody(GrabHandleKey, "MonolightGrabHandle", "ClassAChrome");

    // 2. Genuine Hollow 8-Sided Octagonal Modifier Canopy: 8-sided prism intersected with revolved parabolic bell,
    //    hollowed via revolved inner reflector cavity!
    const double OctPhase = PiValue / 8.0;
    std::string CanopyKey = Rec.ExtrudeRegularPolygon(
        ConstructBasisXZ({ 0.0, +0.042, ZOptic }),
        0.0,
        0.0,
        0.525,
        8,
        OctPhase,
        0.0,
        0.480,
        FeatureCombination::Separate,
        {},
        "Octabank.OctagonalPrismEnvelope");
    const OrthonormalBasis CanopyRevPlane = ConstructCustomBasis(
        { 0.0, +0.038, ZOptic },
        { 1.0, 0.0, 0.0 },
        { 0.0, -1.0, 0.0 });
    (void)Rec.RevolveMeridian(
        CanopyRevPlane,
        {
            { 0.000, -0.008 },
            { 0.116, -0.008 },
            { 0.388, +0.225 },
            { 0.545, +0.475 },
            { 0.000, +0.475 },
        },
        TwoPiValue,
        FeatureCombination::Intersection,
        CanopyKey,
        "Octabank.BellTaperIntersection");
    (void)Rec.RevolveMeridian(
        CanopyRevPlane,
        {
            { 0.000, +0.022 },
            { 0.098, +0.022 },
            { 0.364, +0.225 },
            { 0.482, +0.488 },
            { 0.000, +0.488 },
        },
        TwoPiValue,
        FeatureCombination::Difference,
        CanopyKey,
        "Octabank.InnerReflectorCavity");
    Rec.LabelAndStyleBody(CanopyKey, "OctabankModifierCanopy", "CarbonFibre");

    // 3. Recessed 8-Sided Front Silk Diffuser Baffle set inside the octagonal front lip!
    std::string OctaSilkKey = Rec.ExtrudeRegularPolygon(
        ConstructBasisXZ({ 0.0, -0.392, ZOptic }),
        0.0,
        0.0,
        0.442,
        8,
        OctPhase,
        0.0,
        0.014,
        FeatureCombination::Separate,
        {},
        "Octabank.FrontSilkDiffuser");
    Rec.LabelAndStyleBody(OctaSilkKey, "OctabankSilkDiffuser", "Ceramic");

    // 4. Ratcheting Tilt Bracket + Junior Mounting Spigot down to Z = 0.000 m!
    const OrthonormalBasis MountRevPlane = ConstructCustomBasis(
        { 0.0, +0.145, 0.000 },
        { 1.0, 0.0, 0.0 },
        { 0.0, 0.0, 1.0 });
    std::string TiltMountKey = Rec.RevolveMeridian(
        MountRevPlane,
        {
            { 0.000, 0.000 },
            { 0.014, 0.000 },
            { 0.014, 0.056 },
            { 0.036, 0.056 },
            { 0.036, 0.142 },
            { 0.000, 0.142 },
        },
        TwoPiValue,
        FeatureCombination::Separate,
        {},
        "Octabank.JuniorSpigotBase");
    // Union vertical tilt arm strictly nested inside R = 0.036 collar top face (diagonal 0.023 < 0.036 -> zero wall tangency!)
    (void)Rec.ExtrudeCenteredRect(
        ConstructBasisXY({ 0.0, +0.145, 0.126 }),
        0.0,
        0.0,
        0.034,
        0.034,
        0.006,
        SketchCornerShape::Fillet,
        ZOptic - 0.195,
        FeatureCombination::Union,
        TiltMountKey,
        "Octabank.TiltRiserArm");
    Rec.LabelAndStyleBody(TiltMountKey, "SwivelTiltMount", "CncAluminium");

    // Brass ratcheting tilt lever knob
    const OrthonormalBasis LeverPlane = ConstructCustomBasis(
        { +0.020, +0.145, 0.285 },
        { 0.0, 1.0, 0.0 },
        { 1.0, 0.0, 0.0 });
    std::string LeverKey = Rec.RevolveMeridian(
        LeverPlane,
        {
            { 0.000, 0.000 },
            { 0.026, 0.000 },
            { 0.026, 0.014 },
            { 0.014, 0.018 },
            { 0.014, 0.042 },
            { 0.000, 0.042 },
        },
        TwoPiValue,
        FeatureCombination::Separate,
        {},
        "Octabank.BrassRatchetKnob");
    Rec.LabelAndStyleBody(LeverKey, "RatchetLockKnob", "TurnedBrass");
}

//------------------------------------------------------------------------------------------------------------------------
//             11. RGBWW LED RIM PANEL (HEATSINK CNC CHASSIS + OPAL DIFFUSER + LOUVER BEZEL + PIPED YOKE)
//------------------------------------------------------------------------------------------------------------------------

void ConstructLedRimPanelImpl(EquipmentBuildRecorder& Rec)
{
    // Spigot base at Z = 0.000 m; panel center at Z = 0.480 m aiming along -Y (1.08 m wide x 0.64 m tall)
    constexpr double ZCenter = 0.480;
    constexpr double PanelW  = 1.080;
    constexpr double PanelH  = 0.640;

    // 1. CNC Aluminum Panel Chassis: rounded rectangle with recessed front diffuser pocket + 9 rear heatsink channels!
    std::string ChassisKey = Rec.ExtrudeCenteredRect(
        ConstructBasisXZ({ 0.0, +0.058, ZCenter }),
        0.0,
        0.0,
        PanelW,
        PanelH,
        0.028,
        SketchCornerShape::Fillet,
        0.116,
        FeatureCombination::Separate,
        {},
        "LedPanel.CncChassisSlab");

    // Subtract front diffuser recess pocket (-Y side, starting at Y = -0.062 extruding -0.028 inward? Wait: ConstructBasisXZ ZAxis = -Y!
    // So Origin Y = +0.058 extruded +0.116 along -Y spans Y in [-0.058, +0.058]!)
    // Cut front cavity from Y = -0.062 back toward +Y (Distance = -0.028 along ZAxis = -Y -> moves +0.028 in +Y!)
    (void)Rec.ExtrudeCenteredRect(
        ConstructBasisXZ({ 0.0, -0.062, ZCenter }),
        0.0,
        0.0,
        PanelW - 0.068,
        PanelH - 0.068,
        0.014,
        SketchCornerShape::Fillet,
        -0.032,
        FeatureCombination::Difference,
        ChassisKey,
        "LedPanel.FrontDiffuserCavity");

    // Subtract 9 vertical rear heatsink cooling channels on back face (Y = +0.062 extruded +0.030 along -Y -> cuts to Y = +0.032!)
    for (int FinIdx = 0; FinIdx < 9; ++FinIdx)
    {
        const double FinX = -0.380 + double(FinIdx) * 0.095;
        (void)Rec.ExtrudeSlot(
            ConstructBasisXZ({ FinX, +0.062, ZCenter }),
            { 0.0, -0.245 },
            { 0.0, +0.245 },
            0.018,
            0.030,
            FeatureCombination::Difference,
            ChassisKey,
            "LedPanel.RearHeatsinkChannel");
    }
    Rec.LabelAndStyleBody(ChassisKey, "HeatsinkPanelChassis", "GunmetalAnodized");

    // 2. Opal RGBWW Diffuser Face seated inside the front cavity
    std::string DiffuserKey = Rec.ExtrudeCenteredRect(
        ConstructBasisXZ({ 0.0, -0.032, ZCenter }),
        0.0,
        0.0,
        PanelW - 0.072,
        PanelH - 0.072,
        0.012,
        SketchCornerShape::Fillet,
        0.014,
        FeatureCombination::Separate,
        {},
        "LedPanel.OpalDiffuserSlab");
    Rec.LabelAndStyleBody(DiffuserKey, "RgbwwOpalDiffuser", "Ceramic");

    // 3. Snap-On 6-Cell Honeycomb Eggcrate Louver Bezel across front aperture!
    std::string LouverKey = Rec.ExtrudeCenteredRect(
        ConstructBasisXZ({ 0.0, -0.050, ZCenter }),
        0.0,
        0.0,
        PanelW - 0.036,
        PanelH - 0.036,
        0.018,
        SketchCornerShape::Fillet,
        0.028,
        FeatureCombination::Separate,
        {},
        "LedPanel.LouverGridFrame");
    for (int Row = 0; Row < 2; ++Row)
    {
        const double CellZ = (Row == 0 ? -0.136 : +0.136);
        for (int Col = 0; Col < 3; ++Col)
        {
            const double CellX = -0.322 + double(Col) * 0.322;
            (void)Rec.ExtrudeCenteredRect(
                ConstructBasisXZ({ CellX, -0.046, ZCenter + CellZ }),
                0.0,
                0.0,
                0.288,
                0.242,
                0.010,
                SketchCornerShape::Fillet,
                0.038,
                FeatureCombination::Difference,
                LouverKey,
                "LedPanel.LouverCellOpening");
        }
    }
    Rec.LabelAndStyleBody(LouverKey, "EggcrateLouverBezel", "CarbonFibre");

    // 4. Swept Tubular Aluminum Stirrup U-Yoke + Junior Spigot on Z = 0.000 m + Brass Locks + Yoke DMX Controller
    const OrthonormalBasis YokePlane = ConstructCustomBasis(
        { 0.0, 0.0, 0.105 },
        { 1.0, 0.0, 0.0 },
        { 0.0, 0.0, 1.0 });
    std::string YokeKey = Rec.SweepBentPipe(
        YokePlane,
        {
            { -0.585, ZCenter - 0.105 + 0.024 },
            { -0.585, 0.000 },
            { +0.585, 0.000 },
            { +0.585, ZCenter - 0.105 + 0.024 },
        },
        0.055,
        0.015,
        FeatureCombination::Separate,
        {},
        "LedPanel.TubularStirrupYoke");

    const OrthonormalBasis SpigotPlane = ConstructCustomBasis(
        { 0.0, 0.0, 0.000 },
        { 1.0, 0.0, 0.0 },
        { 0.0, 0.0, 1.0 });
    (void)Rec.RevolveMeridian(
        SpigotPlane,
        {
            { 0.000, 0.000 },
            { 0.014, 0.000 },
            { 0.014, 0.056 },
            { 0.028, 0.056 },
            { 0.028, 0.114 },
            { 0.000, 0.114 },
        },
        TwoPiValue,
        FeatureCombination::Union,
        YokeKey,
        "LedPanel.JuniorSpigot");
    Rec.LabelAndStyleBody(YokeKey, "PanelStirrupYoke", "CncAluminium");

    for (int Side = 0; Side < 2; ++Side)
    {
        const double SignX = (Side == 0 ? -1.0 : +1.0);
        const OrthonormalBasis KnobPlane = ConstructCustomBasis(
            { SignX * 0.595, 0.0, ZCenter },
            { 0.0, 1.0, 0.0 },
            { SignX, 0.0, 0.0 });
        std::string KnobKey = Rec.RevolveMeridian(
            KnobPlane,
            {
                { 0.000, 0.000 },
                { 0.036, 0.000 },
                { 0.036, 0.016 },
                { 0.020, 0.022 },
                { 0.026, 0.036 },
                { 0.000, 0.036 },
            },
            TwoPiValue,
            FeatureCombination::Separate,
            {},
            "LedPanel.BrassYokeKnob");
        Rec.LabelAndStyleBody(KnobKey, Side == 0 ? "LeftYokeRosetteKnob" : "RightYokeRosetteKnob", "TurnedBrass");
    }

    // Yoke-mounted DMX Controller Box on lower right arm
    std::string DmxBoxKey = Rec.ExtrudeCenteredRect(
        ConstructBasisXY({ +0.265, +0.032, 0.088 }),
        0.0,
        0.0,
        0.168,
        0.084,
        0.012,
        SketchCornerShape::Fillet,
        0.072,
        FeatureCombination::Separate,
        {},
        "LedPanel.YokeDmxController");
    Rec.LabelAndStyleBody(DmxBoxKey, "DmxControllerModule", "SatinPlastic");
}

//------------------------------------------------------------------------------------------------------------------------
//      12. PARABOLIC SILVER BOUNCE UMBRELLA (HOLLOW 16-FACET DEEP LOFTED CANOPY + CENTER SHAFT + INWARD STROBE)
//------------------------------------------------------------------------------------------------------------------------

void ConstructParabolicUmbrellaImpl(EquipmentBuildRecorder& Rec)
{
    // Spigot base at Z = 0.000 m; parabolic optical axis at Z = 0.780 m aiming reflected bounce beam along -Y!
    constexpr double ZOptic = 0.780;
    const double HexPhase   = PiValue / 16.0;

    // 1. Hollow 16-Faceted Deep Parabolic Canopy: 16-sided polygonal prism intersected with 3-zone revolved outer parabola,
    //    hollowed via revolved inner silver parabolic dish!
    std::string CanopyKey = Rec.ExtrudeRegularPolygon(
        ConstructBasisXZ({ 0.0, +0.345, ZOptic }),
        0.0,
        0.0,
        0.735,
        16,
        HexPhase,
        0.0,
        0.560,
        FeatureCombination::Separate,
        {},
        "Parabolic.HexadecagonalEnvelope");
    const OrthonormalBasis ParaRevPlane = ConstructCustomBasis(
        { 0.0, +0.340, ZOptic },
        { 1.0, 0.0, 0.0 },
        { 0.0, -1.0, 0.0 });
    (void)Rec.RevolveMeridian(
        ParaRevPlane,
        {
            { 0.000, -0.010 },
            { 0.072, -0.010 },
            { 0.345, +0.115 },
            { 0.565, +0.295 },
            { 0.755, +0.555 },
            { 0.000, +0.555 },
        },
        TwoPiValue,
        FeatureCombination::Intersection,
        CanopyKey,
        "Parabolic.OuterParabolaIntersection");
    (void)Rec.RevolveMeridian(
        ParaRevPlane,
        {
            { 0.000, +0.022 },
            { 0.056, +0.022 },
            { 0.326, +0.125 },
            { 0.544, +0.300 },
            { 0.706, +0.568 },
            { 0.000, +0.568 },
        },
        TwoPiValue,
        FeatureCombination::Difference,
        CanopyKey,
        "Parabolic.InnerSilverParabolaCut");
    Rec.LabelAndStyleBody(CanopyKey, "ParabolicSilverCanopy", "BrushedSteel");

    // 2. Turned Stainless Center Shaft + Apex Ferrule + Inward-Facing Bounce Strobe Head!
    const OrthonormalBasis ShaftRevPlane = ConstructCustomBasis(
        { 0.0, +0.395, ZOptic },
        { 1.0, 0.0, 0.0 },
        { 0.0, -1.0, 0.0 });
    std::string ShaftKey = Rec.RevolveMeridian(
        ShaftRevPlane,
        {
            { 0.000, 0.000 },
            { 0.022, 0.018 },
            { 0.022, 0.072 },
            { 0.009, 0.072 },
            { 0.009, 0.690 },
            { 0.024, 0.690 },
            { 0.024, 0.735 },
            { 0.000, 0.735 },
        },
        TwoPiValue,
        FeatureCombination::Separate,
        {},
        "Parabolic.CenterShaftFerrule");
    Rec.LabelAndStyleBody(ShaftKey, "UmbrellaCenterShaft", "ClassAChrome");

    // Compact Bounce Strobe Head mounted at focal point (Y = -0.320 m, offset slightly below shaft at ZOptic - 0.068 m)
    // aiming INWARD (+Y) into the silver parabolic dish for authentic commercial specular wrap lighting!
    const OrthonormalBasis BounceHeadPlane = ConstructCustomBasis(
        { 0.0, -0.375, ZOptic - 0.068 },
        { 1.0, 0.0, 0.0 },
        { 0.0, +1.0, 0.0 });
    std::string BounceStrobeKey = Rec.RevolveMeridian(
        BounceHeadPlane,
        {
            { 0.000, 0.000 },
            { 0.056, 0.000 },
            { 0.068, 0.022 },
            { 0.068, 0.148 },
            { 0.098, 0.195 },
            { 0.086, 0.195 },
            { 0.058, 0.152 },
            { 0.000, 0.152 },
        },
        TwoPiValue,
        FeatureCombination::Separate,
        {},
        "Parabolic.InwardBounceStrobe");
    Rec.LabelAndStyleBody(BounceStrobeKey, "InwardBounceStrobe", "GunmetalAnodized");

    // Quartz flash-tube dome inside the spill-kill reflector dish
    std::string FlashDomeKey = Rec.RevolveMeridian(
        BounceHeadPlane,
        {
            { 0.000, 0.153 },
            { 0.048, 0.153 },
            { 0.042, 0.180 },
            { 0.000, 0.188 },
        },
        TwoPiValue,
        FeatureCombination::Separate,
        {},
        "Parabolic.QuartzFlashDome");
    Rec.LabelAndStyleBody(FlashDomeKey, "QuartzFlashDome", "Ceramic");

    // 3. Offset Focus-Slide Stand Mount rising from Z = 0.000 m junior spigot up to shaft collar at Y = -0.285 m!
    const OrthonormalBasis StandMountPlane = ConstructCustomBasis(
        { 0.0, -0.285, 0.000 },
        { 1.0, 0.0, 0.0 },
        { 0.0, 0.0, 1.0 });
    std::string MountKey = Rec.RevolveMeridian(
        StandMountPlane,
        {
            { 0.000, 0.000 },
            { 0.014, 0.000 },
            { 0.014, 0.056 },
            { 0.036, 0.056 },
            { 0.036, 0.138 },
            { 0.000, 0.138 },
        },
        TwoPiValue,
        FeatureCombination::Separate,
        {},
        "Parabolic.StandSpigotBase");
    // Union vertical focus bracket arm strictly nested inside R = 0.036 collar top face!
    (void)Rec.ExtrudeCenteredRect(
        ConstructBasisXY({ 0.0, -0.285, 0.122 }),
        0.0,
        0.0,
        0.034,
        0.034,
        0.006,
        SketchCornerShape::Fillet,
        ZOptic - 0.100,
        FeatureCombination::Union,
        MountKey,
        "Parabolic.FocusBracketArm");
    Rec.LabelAndStyleBody(MountKey, "ParabolicSwivelBracket", "CncAluminium");
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC DEFINITIONS
//------------------------------------------------------------------------------------------------------------------------

const std::array<ProductionEquipmentDescriptor, static_cast<std::size_t>(ProductionEquipmentOrdinal::Count)>&
QueryProductionEquipmentDescriptors() noexcept
{
    static const std::array<ProductionEquipmentDescriptor, static_cast<std::size_t>(ProductionEquipmentOrdinal::Count)> Descriptors {{
        {
            ProductionEquipmentOrdinal::CinemaCamera,
            "CinemaCamera",
            "CinemaCamera.solidarc",
            "Cinema Camera",
            "Unioned CNC chassis + dovetail/LWS base, geared cine prime, follow focus, sliding 2-stage carbon matte box, NATO handle, V-mount & rosette monitor",
            -2.12,
            0.34,
            StudioCameras::CinemaCameraControls(),
            StudioPalette::Channels(),
        },
        {
            ProductionEquipmentOrdinal::FluidHeadTripod,
            "FluidHeadTripod",
            "FluidHeadTripod.solidarc",
            "Fluid Head Tripod",
            "Filleted 3-clevis spider w/ shouldered pins, hollow twin-tube carbon legs, twin-bore cam clamps, mid spreader & 100 mm fluid head",
            -0.96,
            0.30,
            StudioCameras::FluidHeadTripodControls(),
            StudioPalette::Channels(),
        },
        {
            ProductionEquipmentOrdinal::StraightDollyTrack,
            "StraightDollyTrack",
            "StraightDollyTrack.solidarc",
            "Straight Dolly Track",
            "Spigoted Ø38 mm stainless rails on saddle-coped, post-union filleted welded sleepers with M12 leveling feet",
            -0.88,
            0.42,
            StudioCameras::StraightDollyTrackControls(),
            StudioPalette::Channels(),
        },
        {
            ProductionEquipmentOrdinal::CurvedDollyTrack,
            "CurvedDollyTrack",
            "CurvedDollyTrack.solidarc",
            "Curved Dolly Track",
            "Partial-torus stainless rails (R = 3.20 m) on radial saddle-coped, filleted welded sleepers with M12 leveling feet",
            -1.05,
            0.46,
            StudioCameras::CurvedDollyTrackControls(),
            StudioPalette::Channels(),
        },
        {
            ProductionEquipmentOrdinal::TrackDollyCarriage,
            "TrackDollyCarriage",
            "TrackDollyCarriage.solidarc",
            "Track Dolly Carriage",
            "Pocket-milled deck, 4 welded kingpin bogies w/ 16 V-groove rollers, gusseted & bolted bazooka, welded push bar in bored sockets",
            -0.92,
            0.36,
            StudioCameras::TrackDollyCarriageControls(),
            StudioPalette::Channels(),
        },
        {
            ProductionEquipmentOrdinal::AssembledTrackCameraRig,
            "AssembledTrackCameraRig",
            "AssembledTrackCameraRig.solidarc",
            "Assembled Track Camera Rig",
            "Complete straight + curved track, 16-roller dolly, gusseted bazooka, 100 mm fluid head & full cine camera package",
            -2.18,
            0.34,
            StudioCameras::AssembledTrackCameraRigControls(),
            StudioPalette::Channels(),
        },
        {
            ProductionEquipmentOrdinal::BarnDoorFresnel,
            "BarnDoorFresnel",
            "BarnDoorFresnel.solidarc",
            "Barn Door Fresnel",
            "Revolved finned HMI lamp barrel, concentric stepped sawtooth Fresnel optic, 4 lofted flared barn doors, piped stirrup yoke",
            -1.02,
            0.32,
            {},
            StudioPalette::Channels(),
        },
        {
            ProductionEquipmentOrdinal::WheeledLightStand,
            "WheeledLightStand",
            "WheeledLightStand.solidarc",
            "Wheeled Light Stand",
            "Splayed folding square-leg roller base, 3 revolved locking casters, 3 stepped chrome risers, clamp-on DMX power ballast",
            -0.94,
            0.28,
            {},
            StudioPalette::Channels(),
        },
        {
            ProductionEquipmentOrdinal::OverheadSoftboxBank,
            "OverheadSoftboxBank",
            "OverheadSoftboxBank.solidarc",
            "Overhead Softbox Bank",
            "7.2 m x 4.0 m hollow lofted pyramid softbox skirt, recessed silk diffuser, 6-bay lightened aluminum truss, drop hardware",
            -0.95,
            -0.38,
            {},
            StudioPalette::Channels(),
        },
        {
            ProductionEquipmentOrdinal::OctabankStrobe,
            "OctabankStrobe",
            "OctabankStrobe.solidarc",
            "Octabank Strobe",
            "Louvered monolight strobe with piped grab handle, hollow 3-station 8-sided lofted canopy, recessed octagonal silk baffle",
            -1.04,
            0.28,
            {},
            StudioPalette::Channels(),
        },
        {
            ProductionEquipmentOrdinal::LedRimPanel,
            "LedRimPanel",
            "LedRimPanel.solidarc",
            "Led Rim Panel",
            "9-channel heatsink-milled CNC chassis, recessed opal RGBWW diffuser, 6-cell honeycomb louver bezel, piped stirrup yoke",
            -1.06,
            0.26,
            {},
            StudioPalette::Channels(),
        },
        {
            ProductionEquipmentOrdinal::ParabolicUmbrella,
            "ParabolicUmbrella",
            "ParabolicUmbrella.solidarc",
            "Parabolic Umbrella",
            "Hollow 3-station 16-sided deep parabolic silver bounce canopy, chromed center shaft, inward-aimed focal monolight strobe",
            -1.02,
            0.26,
            {},
            StudioPalette::Channels(),
        },
    }};
    return Descriptors;
}

const ProductionEquipmentDescriptor& RetrieveProductionEquipmentDescriptor(ProductionEquipmentOrdinal Ordinal) noexcept
{
    const auto& Descriptors = QueryProductionEquipmentDescriptors();
    const std::size_t Index = std::min(
        static_cast<std::size_t>(Ordinal),
        static_cast<std::size_t>(ProductionEquipmentOrdinal::Count) - 1u);
    return Descriptors[Index];
}

void PopulateProductionEquipmentDocument(
    ProductionEquipmentOrdinal Ordinal,
    SketcherDocument&          Document,
    std::string&               OutFailureDiagnostic)
{
    OutFailureDiagnostic.clear();
    const ProductionEquipmentDescriptor& Desc = RetrieveProductionEquipmentDescriptor(Ordinal);
    if (Document.Appearance.BodyMatcap.empty() || Document.Appearance.BodyMatcap == SketcherStudioMatcap)
        Document.Appearance.BodyMatcap = "GunmetalAnodized";
    StudioPalette::EnsureInstalled(Document.Appearance);

    EquipmentBuildRecorder Recorder { Document, OutFailureDiagnostic, true };

    switch (Ordinal)
    {
        case ProductionEquipmentOrdinal::CinemaCamera:
            StudioCameras::BuildCinemaCameraRig(Recorder);
            break;
        case ProductionEquipmentOrdinal::FluidHeadTripod:
            StudioCameras::BuildFluidHeadTripod(Recorder);
            break;
        case ProductionEquipmentOrdinal::StraightDollyTrack:
            StudioCameras::BuildStraightDollyTrack(Recorder);
            break;
        case ProductionEquipmentOrdinal::CurvedDollyTrack:
            StudioCameras::BuildCurvedDollyTrack(Recorder);
            break;
        case ProductionEquipmentOrdinal::TrackDollyCarriage:
            StudioCameras::BuildTrackDollyCarriage(Recorder);
            break;
        case ProductionEquipmentOrdinal::AssembledTrackCameraRig:
            StudioCameras::BuildAssembledTrackCameraRig(Recorder);
            break;
        case ProductionEquipmentOrdinal::BarnDoorFresnel:
            ConstructBarnDoorFresnelImpl(Recorder);
            break;
        case ProductionEquipmentOrdinal::WheeledLightStand:
            ConstructWheeledLightStandImpl(Recorder);
            break;
        case ProductionEquipmentOrdinal::OverheadSoftboxBank:
            ConstructOverheadSoftboxBankImpl(Recorder);
            break;
        case ProductionEquipmentOrdinal::OctabankStrobe:
            ConstructOctabankStrobeImpl(Recorder);
            break;
        case ProductionEquipmentOrdinal::LedRimPanel:
            ConstructLedRimPanelImpl(Recorder);
            break;
        case ProductionEquipmentOrdinal::ParabolicUmbrella:
            ConstructParabolicUmbrellaImpl(Recorder);
            break;
        case ProductionEquipmentOrdinal::Count:
            OutFailureDiagnostic = "Invalid ProductionEquipmentOrdinal::Count";
            break;
    }

    if (OutFailureDiagnostic.empty())
    {
        if (!Document.Summary.PresentCondition || Document.Summary.Bodies.empty())
        {
            OutFailureDiagnostic = std::string(Desc.Identifier) + ": document produced zero solid bodies";
        }
        else if (!Document.Summary.SoundCondition)
        {
            for (const SketcherBodyFigures& Body : Document.Summary.Bodies)
            {
                if (!Body.SoundCondition)
                {
                    OutFailureDiagnostic = std::string(Desc.Identifier) + ": body " + Body.Caption +
                                           " (" + Body.Key + ") failed manifold B-rep audit";
                    break;
                }
            }
        }
    }

}

SketcherDocument ConstructProductionEquipmentDocument(
    ProductionEquipmentOrdinal Ordinal,
    std::string&               OutFailureDiagnostic)
{
    const ProductionEquipmentDescriptor& Desc = RetrieveProductionEquipmentDescriptor(Ordinal);
    SketcherDocument Document = CreateSketcherDocument(std::string(Desc.Identifier));
    PopulateProductionEquipmentDocument(Ordinal, Document, OutFailureDiagnostic);
    return Document;
}

} // namespace Frontier::Workspaces::Sketcher
