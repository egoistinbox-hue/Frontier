/*============================================================================================================================================
                                                    SOLIDARCPRODUCTIONEQUIPMENT.H
============================================================================================================================================*/
// 🎬 Parametric SolidArc B-rep CAD authoring suite for high-detail studio cameras, grip support, luminaires & modifiers

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcModularComponent.h"

#include <array>
#include <cstdint>
#include <string_view>
#include <vector>

namespace Frontier::Workspaces::Sketcher
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class ProductionEquipmentOrdinal : uint8_t
{
    CinemaCamera            = 0u,  // [-] - CNC body, geared cine prime, 15 mm LWS swing-away matte box, NATO handle, V-mount, rosette monitor
    FluidHeadTripod         = 1u,  // [-] - Filleted 3-clevis spider, twin-tube carbon legs w/ twin-bore cam clamps, mid spreader, 100 mm fluid head
    StraightDollyTrack      = 2u,  // [-] - Spigoted stainless rails on saddle-coped welded sleepers w/ M12 leveling feet
    CurvedDollyTrack        = 3u,  // [-] - Partial-torus stainless rails on radial saddle-coped welded sleepers w/ leveling feet
    TrackDollyCarriage      = 4u,  // [-] - Pocket-milled deck, 4 kingpin bogies w/ 16 V-groove rollers, bolted bazooka, welded push bar
    AssembledTrackCameraRig = 5u,  // [-] - Straight + curved track, rolling dolly, fluid head & cinema camera in one studio rig
    BarnDoorFresnel         = 6u,  // [-] - Finned HMI barrel, stepped Fresnel optic, rosette stirrup yoke & hinged 4-leaf barn doors
    WheeledLightStand       = 7u,  // [-] - Braked swivel casters, clevis folding legs, pinch-clamped 3 risers & junior/baby receiver
    OverheadSoftboxBank     = 8u,  // [-] - Welded & filleted perimeter frame, ripstop skirt, recessed silk & shackle hangers
    OctabankStrobe          = 9u,  // [-] - Finned COB monolight, 8-socket machined speedring, 8-rod deep octabank & front silk
    LedRimPanel             = 10u, // [-] - Finned CNC LED slab, opal lens, eggcrate grid, trunnion yoke & DMX ballast
    ParabolicUmbrella       = 11u, // [-] - Deep 16-rib silver parabolic umbrella on bored shaft receiver w/ inward COB head
    Count                   = 12u, // [-] - Total count of parametric commercial production CAD documents
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct ProductionEquipmentDescriptor
{
    ProductionEquipmentOrdinal           Ordinal {};              // [-] - Equipment document selector
    std::string_view                     Identifier {};           // [-] - PascalCase document stem without extension
    std::string_view                     ContainerFilename {};    // [-] - Target .solidarc container filename
    std::string_view                     Caption {};              // [-] - Human-readable Library caption
    std::string_view                     EngineeringSummary {};   // [-] - Concise CAD feature provenance description
    double                               OrbitYawRadians {};      // [rad] - Preferred hero inspection azimuth
    double                               OrbitPitchRadians {};    // [rad] - Preferred hero inspection elevation
    std::vector<ModularControlDescriptor> Controls {};            // [-] - Live parametric sliders / toggles / choices
    std::vector<SketcherColourChannel>   ColourChannels {};       // [-] - Default Studio swatch palette
};

//------------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC DECLARATIONS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] const std::array<ProductionEquipmentDescriptor, static_cast<std::size_t>(ProductionEquipmentOrdinal::Count)>&
QueryProductionEquipmentDescriptors() noexcept;

[[nodiscard]] const ProductionEquipmentDescriptor&
RetrieveProductionEquipmentDescriptor(ProductionEquipmentOrdinal Ordinal) noexcept;

// Populates an existing document whose Modular readings & Appearance.ColourChannels are already installed
// (used by ConstructModularComponentDocument so Production.* rigs obey sliders, toggles & swatch channels).
void PopulateProductionEquipmentDocument(
    ProductionEquipmentOrdinal Ordinal,
    SketcherDocument&          Document,
    std::string&               OutFailureDiagnostic);

[[nodiscard]] SketcherDocument
ConstructProductionEquipmentDocument(ProductionEquipmentOrdinal Ordinal, std::string& OutFailureDiagnostic);

} // namespace Frontier::Workspaces::Sketcher
