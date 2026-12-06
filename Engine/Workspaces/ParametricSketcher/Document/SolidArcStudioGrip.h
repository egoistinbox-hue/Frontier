/*============================================================================================================================================
                                                     SOLIDARCStudioGrip.H
============================================================================================================================================*/
// 🎬 Phase F2 ground-up Studio.* grip, COB key light, sandbag & seamless cyclorama cove generators.
//    Built exclusively with SolidArcCadAccumulator + WeldmentBuilder single-manifold subassemblies, line-bored
//    clamps, clevis/pin joints, drilled anchor plates & physical load-path hardware. Zero NURBS loft-minus-loft.

#pragma once

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcCadAccumulator.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcControlDescriptors.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcModularComponent.h"

#include <vector>

namespace Frontier::Workspaces::Sketcher::StudioGrip
{

// Luminaire mating contract (identical to F1b/F1c): local Z = 0 on stand junior receiver top face;
// Ø28.4 mm junior pin descends Z in [-0.050, 0]; trunnion pivot at (0, 0, PivotZ); optical axis along -Y at zero tilt.
struct CobSpotlightOptions
{
    double PivotZ             = 0.220;
    double HeadTiltDeg        = 0.0;
    int    ReflectorStyle     = 1;     // 0 = Bare COB · 1 = 7\" Dish · 2 = Spot Fresnel · 3 = Honeycomb Snoot
    double BeamAngleDeg       = 32.0;  // [deg] Fresnel lens focus travel (ReflectorStyle == 2)
    bool   UmbrellaShaft      = false;
    bool   LampLit            = true;
};

// Floor-standing 40" Century stand: Z = 0 under all 3 nesting turtle-base rubber feet.
struct CStandGripKitOptions
{
    double StandHeight        = 2.500; // [m] floor to top riser tip
    double LegSpreadRadius    = 0.440; // [m] hub axis to rubber foot centre
    double TurtleYawDeg       = 15.0;  // [deg] turtle base swivel about column
    bool   GripArmEnabled     = true;
    double GripArmLength      = 1.020; // [m] 40\" grip arm
    double GripArmYawDeg      = -35.0; // [deg] boom azimuth in plan
    double GripArmPitchDeg    = 12.0;  // [deg] boom elevation
    bool   FlagEnabled        = true;
    int    FlagVariant        = 1;     // 0 = 18x24 Cutter · 1 = 24x36 Black Flag · 2 = 24x36 Diffusion Silk
};

// Saddle sandbag resting on Z = 0 under both plump Cordura wings.
struct SandbagOptions
{
    int    FillMassIndex      = 2;     // 0 = 5 kg · 1 = 10 kg · 2 = 15 kg · 3 = 20 kg
    double SaddleLift         = 0.000; // [m] centre bridge lift for draping over a stand leg
    bool   CarabinerClip      = true;
};

// Seamless cyclorama cove resting on Z = 0 from front cove tangent to rear heel & floor anchor plates.
struct CycloramaCoveOptions
{
    double Width              = 8.000; // [m] along X
    double WallHeight         = 4.200; // [m] floor to top of vertical wall
    double CoveRadius         = 1.200; // [m] floor-to-wall quarter cove radius
    double ReturnDepth        = 0.000; // [m] optional -X-facing +X L-return forward of main back face YBack
    bool   RearFrameEnabled   = true;
    double BaySpacing         = 1.600; // [m] rear SHS column spacing (RearFrameEnabled)
    bool   TopBattenEnabled   = true;
};

[[nodiscard]] std::vector<ModularControlDescriptor> CobSpotlightControls();
[[nodiscard]] std::vector<ModularControlDescriptor> CStandGripKitControls();
[[nodiscard]] std::vector<ModularControlDescriptor> SandbagControls();
[[nodiscard]] std::vector<ModularControlDescriptor> CycloramaCoveControls();

// Posable builders on an external accumulator (used by modular dispatch & assembled Studio Set exhibits).
void BuildCobSpotlight(SolidArcCadAccumulator& Acc, const CobSpotlightOptions& Opt);
void BuildCStandGripKit(SolidArcCadAccumulator& Acc, const CStandGripKitOptions& Opt);
void BuildSandbag(SolidArcCadAccumulator& Acc, const SandbagOptions& Opt);
void BuildCycloramaCove(SolidArcCadAccumulator& Acc, const CycloramaCoveOptions& Opt);

} // namespace Frontier::Workspaces::Sketcher::StudioGrip

namespace Frontier::Workspaces::Sketcher
{

[[nodiscard]] const std::vector<ModularComponentDescriptor>& QueryStudioPropDescriptors();
void PopulateStudioPropDocument(SketcherDocument& Document, std::string& OutDiagnostic);

} // namespace Frontier::Workspaces::Sketcher
