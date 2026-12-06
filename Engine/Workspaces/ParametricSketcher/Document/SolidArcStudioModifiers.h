/*============================================================================================================================================
                                                     SOLIDARCSTUDIOMODIFIERS.H
============================================================================================================================================*/
// 🎛️ Ground-up Phase F1c modifier & overhead-bank B-rep builders (planar faceted shells, zero NURBS loft-minus-loft)

#pragma once

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcCadAccumulator.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcControlDescriptors.h"

#include <vector>

namespace Frontier::Workspaces::Sketcher::StudioModifiers
{

// Octabank convention: local Z = 0 on stand junior receiver top face; Ø28.4 mm pin descends Z in [-0.050, 0].
// Trunnion pivot at (X=0, Y=0, Z=PivotZ); optical emission along -Y. AutoSpace lamp sits at S = +0.340 along -Y.
struct OctabankOptions
{
    double PivotZ       = 0.560;
    double HeadTiltDeg  = 0.0;
    bool   FrontDiffuser= true;
    bool   InnerBaffle  = true;
    bool   LampLit      = true;
};

// Parabolic bounce umbrella: pivot at (0, 0, PivotZ), canopy apex at S = +0.100, front rim at S = +0.700 (R = 0.735),
// true parabola R^2 = 4 f (S - 0.100) with f = 0.225 m -> focal strobe near S = +0.340 (AutoSpace lamp anchor).
struct ParabolicUmbrellaOptions
{
    double PivotZ        = 0.780;
    double HeadTiltDeg   = 0.0;
    double FocusPosition = 0.340;
    bool   DiffuserSock  = false;
    bool   LampLit       = true;
};

// Overhead bank convention: origin matches Lobby 1 / Lobby 2 placement; lower aperture 7.20 x 4.00 m at Z = -0.220,
// top space-frame truss Z in [+0.200, +0.340], drop rods rising to Z = +1.180. Emits downward (-Z).
struct OverheadSoftboxOptions
{
    double ApertureW     = 7.200;
    double ApertureD     = 4.000;
    bool   LampLit       = true;
    bool   InnerBaffle   = true;
    bool   Honeycomb     = false;
    bool   CeilingRigging= true;
};

void PopulateOctabankStrobe(SolidArcCadAccumulator& Acc, GeometrySpace::Parametric::Vector3 MountOffset, const OctabankOptions& Opt);
void PopulateParabolicUmbrella(SolidArcCadAccumulator& Acc, GeometrySpace::Parametric::Vector3 MountOffset, const ParabolicUmbrellaOptions& Opt);
void PopulateOverheadSoftboxBank(SolidArcCadAccumulator& Acc, GeometrySpace::Parametric::Vector3 CenterOffset, const OverheadSoftboxOptions& Opt);

void BuildOctabankStrobe(SolidArcCadAccumulator& Acc);
void BuildParabolicUmbrella(SolidArcCadAccumulator& Acc);
void BuildOverheadSoftboxBank(SolidArcCadAccumulator& Acc);

[[nodiscard]] std::vector<ModularControlDescriptor> OctabankStrobeControls();
[[nodiscard]] std::vector<ModularControlDescriptor> ParabolicUmbrellaControls();
[[nodiscard]] std::vector<ModularControlDescriptor> OverheadSoftboxBankControls();

} // namespace Frontier::Workspaces::Sketcher::StudioModifiers
