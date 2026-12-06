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
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcStudioLighting.h"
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
            "Die-cast 12-fin HMI barrel, strap-hinged stepped Fresnel optic on spot/flood carriage, planar hinged 4-leaf barn doors, welded stirrup yoke & inserted junior spigot",
            -1.02,
            0.32,
            StudioLighting::BarnDoorFresnelControls(),
            StudioPalette::Channels(),
        },
        {
            ProductionEquipmentOrdinal::WheeledLightStand,
            "WheeledLightStand",
            "WheeledLightStand.solidarc",
            "Wheeled Light Stand",
            "Kinematic clevis folding legs & spreader struts, braked swivel casters, pinch-clamped chrome risers, blind junior receiver, bolted DMX ballast & counterweight",
            -0.94,
            0.28,
            StudioLighting::WheeledLightStandControls(),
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
            "CNC chassis with unioned rear heatsink fins, phosphor & opal diffuser stack, 45 mm eggcrate louver, forward-offset trunnion stirrup yoke & DMX module",
            -1.06,
            0.26,
            StudioLighting::LedRimPanelControls(),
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
            StudioLighting::BuildBarnDoorFresnel(Recorder);
            break;
        case ProductionEquipmentOrdinal::WheeledLightStand:
            StudioLighting::BuildWheeledLightStand(Recorder);
            break;
        case ProductionEquipmentOrdinal::OverheadSoftboxBank:
            ConstructOverheadSoftboxBankImpl(Recorder);
            break;
        case ProductionEquipmentOrdinal::OctabankStrobe:
            ConstructOctabankStrobeImpl(Recorder);
            break;
        case ProductionEquipmentOrdinal::LedRimPanel:
            StudioLighting::BuildLedRimPanel(Recorder);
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
