/*============================================================================================================================================
                                                       SOLIDARCSTUDIOCAMERAS.H
============================================================================================================================================*/
// 🎥 Ground-up Phase F1a camera & support B-rep builders (shared by standalone rigs & AssembledTrackCameraRig)

#pragma once

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcCadAccumulator.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcControlDescriptors.h"

#include <vector>

namespace Frontier::Workspaces::Sketcher::StudioCameras
{

struct CinemaCameraOptions
{
    double FocalLengthMm   = 35.0;
    bool   MatteBox        = true;
    int    FilterStages    = 2;
    double TopFlagDeg      = 28.0;
    bool   TopHandle       = true;
    bool   Monitor         = true;
    double MonitorYawDeg   = -18.0;
    bool   Battery         = true;
    bool   FollowFocus     = true;
    double FocusGearPhase  = 0.35;
};

// Local origin = bottom face of dovetail baseplate (Z=0); optical axis along -Y at Z = +0.095 m.
void PopulateCinemaCamera(SolidArcCadAccumulator& Acc, GeometrySpace::Parametric::Vector3 BaseOffset, const CinemaCameraOptions& Opt);

struct FluidHeadOptions
{
    bool   PanBar     = true;
    double TiltDeg    = 0.0;
    double PanBarDeg  = 28.0;
};

// BowlOrigin = centre of the 100 mm bowl seat; quick-release top face lands at BowlOrigin.Z + 0.140 m.
void PopulateFluidHead(SolidArcCadAccumulator& Acc, GeometrySpace::Parametric::Vector3 BowlOrigin, const FluidHeadOptions& Opt);

void BuildCinemaCameraRig(SolidArcCadAccumulator& Acc);
void BuildFluidHeadTripod(SolidArcCadAccumulator& Acc);
void BuildStraightDollyTrack(SolidArcCadAccumulator& Acc);
void BuildCurvedDollyTrack(SolidArcCadAccumulator& Acc);
void BuildTrackDollyCarriage(SolidArcCadAccumulator& Acc);
void BuildAssembledTrackCameraRig(SolidArcCadAccumulator& Acc);

void PopulateStraightTrackSection(
    SolidArcCadAccumulator& Acc, GeometrySpace::Parametric::Vector3 Center,
    double Length, double Gauge, int Sleepers, bool SpigotEnds);
void PopulateCurvedTrackSection(
    SolidArcCadAccumulator& Acc, GeometrySpace::Parametric::Vector3 TangentStart,
    double Radius, double Gauge, double ArcDeg, int Sleepers);
void PopulateDollyCarriage(
    SolidArcCadAccumulator& Acc, GeometrySpace::Parametric::Vector3 Center,
    double Gauge, double BazookaTopZ, bool PushBar, int PushBarSide, bool SidePlatforms);

[[nodiscard]] std::vector<ModularControlDescriptor> CinemaCameraControls();
[[nodiscard]] std::vector<ModularControlDescriptor> FluidHeadTripodControls();
[[nodiscard]] std::vector<ModularControlDescriptor> StraightDollyTrackControls();
[[nodiscard]] std::vector<ModularControlDescriptor> CurvedDollyTrackControls();
[[nodiscard]] std::vector<ModularControlDescriptor> TrackDollyCarriageControls();
[[nodiscard]] std::vector<ModularControlDescriptor> AssembledTrackCameraRigControls();

} // namespace Frontier::Workspaces::Sketcher::StudioCameras
