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
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcStudioModifiers.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcStudioPalette.h"

#include <algorithm>
#include <cmath>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

namespace Frontier::Workspaces::Sketcher
{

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
            "7.2 m x 4.0 m mitered ripstop skirt on welded aperture frame, recessed silk, 3D Warren truss, LED bars & clevis-pinned drop rods",
            -0.88,
            -0.68,
            StudioModifiers::OverheadSoftboxBankControls(),
            StudioPalette::Channels(),
        },
        {
            ProductionEquipmentOrdinal::OctabankStrobe,
            "OctabankStrobe",
            "OctabankStrobe.solidarc",
            "Octabank Strobe",
            "Straddled-pivot monolight w/ standoff grab handle, bayonet speedring, 8-facet skinned canopy, 8 ribs & recessed octa silk",
            -0.58,
            0.24,
            StudioModifiers::OctabankStrobeControls(),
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
            "16-facet skinned silver parabola (f = 0.225 m), 16 spring ribs, chromed shaft & focus-slider inward bounce strobe",
            -1.02,
            0.26,
            StudioModifiers::ParabolicUmbrellaControls(),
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

    SolidArcCadAccumulator Recorder { Document, OutFailureDiagnostic, true };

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
            StudioModifiers::BuildOverheadSoftboxBank(Recorder);
            break;
        case ProductionEquipmentOrdinal::OctabankStrobe:
            StudioModifiers::BuildOctabankStrobe(Recorder);
            break;
        case ProductionEquipmentOrdinal::LedRimPanel:
            StudioLighting::BuildLedRimPanel(Recorder);
            break;
        case ProductionEquipmentOrdinal::ParabolicUmbrella:
            StudioModifiers::BuildParabolicUmbrella(Recorder);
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
