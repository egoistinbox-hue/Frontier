/*============================================================================================================================================
                                                      SOLIDARCSTUDIOLIGHTING.H
============================================================================================================================================*/
// 💡 Ground-up Phase F1b luminaire & roller-stand B-rep builders (shared by standalone rigs & Studio Set exhibit)

#pragma once

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcCadAccumulator.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcControlDescriptors.h"

#include <string>
#include <vector>

namespace Frontier::Workspaces::Sketcher::StudioLighting
{

// Stand convention: caster treads touch Z = 0; junior receiver top face at Z = MountHeight (default 1.860 m),
// blind Ø28.8 mm receiver bore descending to MountHeight - 0.056 m.
struct LightStandOptions
{
    double MountHeight        = 1.860;
    double LegSpreadRadius    = 0.480;
    bool   BrakesEngaged      = true;
    bool   DmxBallast         = true;
    bool   Counterweight      = true;
};

// Luminaire convention: local Z = 0 sits face-to-face on the stand's junior receiver top face;
// a 28.4 mm junior pin with safety groove descends into the receiver bore (Z in [-0.050, 0.000]).
// Optical axis aims along -Y; positive HeadTiltDeg pitches -Y downward about +X through the trunnion pivot.
struct FresnelOptions
{
    double PivotZ         = 0.340;
    double HeadTiltDeg    = 0.0;
    bool   BarnDoors      = true;
    double BarnDoorDeg    = 32.0;
    double BarnDoorRollDeg= 0.0;
    double SpotFlood      = 0.45;
    bool   LampLit        = true;
};

struct LedPanelOptions
{
    double PivotZ         = 0.480;
    double HeadTiltDeg    = 0.0;
    bool   Honeycomb      = true;
    bool   BarnDoors      = false;
    double BarnDoorDeg    = 30.0;
    bool   LampLit        = true;
};


// Shared studio mount hardware (used by F1b luminaires, F1c modifiers & F2 grip/COB builders).
[[nodiscard]] GeometrySpace::Parametric::Vector3 RotateAroundX(GeometrySpace::Parametric::Vector3 P, GeometrySpace::Parametric::Vector3 Pivot, double AngleRad) noexcept;
void AddShoulderedPin(
    SolidArcCadAccumulator& Acc, const std::string& Tag, GeometrySpace::Parametric::Vector3 Center, GeometrySpace::Parametric::Vector3 AxisIn,
    double HalfSpan, double Radius, const char* Channel = "Hardware");
void AddJuniorSpigotPin(SolidArcCadAccumulator& Acc, const std::string& Tag, GeometrySpace::Parametric::Vector3 MountFace);
std::string AddStirrupYoke(
    SolidArcCadAccumulator& Acc, const std::string& Tag, GeometrySpace::Parametric::Vector3 MountFace,
    double ArmX, double ArmWidth, double YokeDepth, double PivotZ,
    double CrossbarZ, double CrossbarH, double BossRadius, double TrunnionBoreR);
void AddYokeTiltLock(
    SolidArcCadAccumulator& Acc, const std::string& Tag, GeometrySpace::Parametric::Vector3 Pivot, int Side,
    double YokeOuterFaceX, double YokeInnerFaceX, double HeadOuterFaceX, double DiscR, double KnobR);

void PopulateLightStand(SolidArcCadAccumulator& Acc, GeometrySpace::Parametric::Vector3 BaseOffset, const LightStandOptions& Opt);
void PopulateBarnDoorFresnel(SolidArcCadAccumulator& Acc, GeometrySpace::Parametric::Vector3 MountOffset, const FresnelOptions& Opt);
void PopulateLedRimPanel(SolidArcCadAccumulator& Acc, GeometrySpace::Parametric::Vector3 MountOffset, const LedPanelOptions& Opt);

void BuildWheeledLightStand(SolidArcCadAccumulator& Acc);
void BuildBarnDoorFresnel(SolidArcCadAccumulator& Acc);
void BuildLedRimPanel(SolidArcCadAccumulator& Acc);

[[nodiscard]] std::vector<ModularControlDescriptor> WheeledLightStandControls();
[[nodiscard]] std::vector<ModularControlDescriptor> BarnDoorFresnelControls();
[[nodiscard]] std::vector<ModularControlDescriptor> LedRimPanelControls();

} // namespace Frontier::Workspaces::Sketcher::StudioLighting
