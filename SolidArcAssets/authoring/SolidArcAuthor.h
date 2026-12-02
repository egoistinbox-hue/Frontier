/*====================================================================================================================================
                                                    SOLIDARCAUTHOR.H
====================================================================================================================================*/
// 🧩 Authoring helpers for the SolidArc asset pipeline: sketches, sweeps, booleans, blends, body placement

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                    INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Workspaces/ParametricSketcher/Document/SketcherDocument.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherDocumentCodec.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherExchange.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherScene.h"

#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>

namespace SolidArcAssets
{

using namespace Frontier;
using namespace Frontier::Workspaces::Sketcher;
using namespace Frontier::GeometrySpace::Parametric;

inline constexpr double Pi          = 3.14159265358979323846;                                // [rad] - Half turn
inline constexpr double Millimetre  = 0.001;                                                  // [len] - Model unit is the metre

//------------------------------------------------------------------------------------------------------------------------
//                                                    REPORTING
//------------------------------------------------------------------------------------------------------------------------

// 📝 Every modelling command is asserted: a refusal prints the step, the reason, and ends the run, so a half-built
//    asset can never be written out.
inline int Assertions = 0;

inline void Report(const std::string& Line)
{
    std::printf("%s\n", Line.c_str());
}

inline void Require(bool Condition, const std::string& What, const std::string& Refusal = {})
{
    ++Assertions;
    if (Condition) return;
    std::fprintf(stderr, "REFUSED: %s%s%s\n", What.c_str(), Refusal.empty() ? "" : " — ", Refusal.c_str());
    std::exit(1);
}

inline void RequireCommand(const SketcherCommandOutcome& Outcome, const std::string& What)
{
    Require(Outcome.AcceptedCondition, What, Outcome.Refusal);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    AXES
//------------------------------------------------------------------------------------------------------------------------

inline OrthonormalBasis PlaneAxisX()
{
    OrthonormalBasis Plane;
    Plane.Origin = {};
    Plane.XAxis  = { 0.0, 1.0, 0.0 };
    Plane.YAxis  = { 0.0, 0.0, 1.0 };
    Plane.ZAxis  = { 1.0, 0.0, 0.0 };
    return Plane;
}

// 📝 A face frame from the outward normal: origin on the face, ẑ = outward normal (so a positive extrude leaves the
//    body), x̂ / ŷ on the face with ŷ as close to Up as the normal allows. This is the frame the workspace builds when a
//    sketch is started on a face.
inline OrthonormalBasis FacePlane(const Vector3& Origin, const Vector3& Normal, const Vector3& Up)
{
    const Vector3 Z = Normalize(Normal);
    Vector3       X = Cross(Up, Z);
    if (Length(X) < 1.0e-9) X = Cross(Vector3{ 1.0, 0.0, 0.0 }, Z);
    X = Normalize(X);
    const Vector3 Y = Cross(Z, X);
    OrthonormalBasis Plane;
    Plane.Origin = Origin;
    Plane.XAxis  = X;
    Plane.YAxis  = Y;
    Plane.ZAxis  = Z;
    return Plane;
}

// 📝 A construction plane from two explicit axes (grid-plane style), ẑ = x̂ × ŷ.
inline OrthonormalBasis AxesPlane(const Vector3& Origin, const Vector3& XAxis, const Vector3& YAxis)
{
    OrthonormalBasis Plane;
    Plane.Origin = Origin;
    Plane.XAxis  = XAxis;
    Plane.YAxis  = YAxis;
    Plane.ZAxis  = Cross(XAxis, YAxis);
    return Plane;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    SKETCHES
//------------------------------------------------------------------------------------------------------------------------

inline std::string SketchLabel(const SketcherDocument& Document)
{
    return Document.Tree.Steps.back().Label;
}

// 📝 Closed polyline on a grid plane (0 XY, 1 XZ, 2 YZ) or on a body face; the chain closes on its first point.
inline std::string DrawLoop(SketcherDocument& Document, const std::vector<Vector2>& Points, int GridPlane = 0,
                            const std::string& Name = {})
{
    SketcherDrawingRequest Request;
    Request.Kind            = SketcherDrawingCategory::Line;
    Request.GridPlane       = GridPlane;
    Request.Points          = Points;
    Request.ClosedCondition = true;
    Request.FillCondition   = true;
    RequireCommand(DrawSketcherSketch(Document, Request), "closed loop sketch " + Name);
    return SketchLabel(Document);
}

inline std::string DrawLoopOnFace(SketcherDocument& Document, const std::vector<Vector2>& Points, const OrthonormalBasis& Plane,
                                  const std::string& Name = {})
{
    SketcherDrawingRequest Request;
    Request.Kind            = SketcherDrawingCategory::Line;
    Request.Points          = Points;
    Request.ClosedCondition = true;
    Request.FillCondition   = true;
    Request.PlaneCondition  = true;
    Request.Plane           = Plane;
    RequireCommand(DrawSketcherSketch(Document, Request), "closed loop sketch on face " + Name);
    return SketchLabel(Document);
}

inline std::string DrawCircle(SketcherDocument& Document, const Vector2& Centre, double Radius, int GridPlane = 0,
                              const std::string& Name = {})
{
    SketcherDrawingRequest Request;
    Request.Kind            = SketcherDrawingCategory::Circle;
    Request.GridPlane       = GridPlane;
    Request.CentreCondition = true;
    Request.FillCondition   = true;
    Request.Points          = { Centre, { Centre.X + Radius, Centre.Y } };
    RequireCommand(DrawSketcherSketch(Document, Request), "circle sketch " + Name);
    return SketchLabel(Document);
}

inline std::string DrawCircleOnFace(SketcherDocument& Document, const Vector2& Centre, double Radius, const OrthonormalBasis& Plane,
                                    const std::string& Name = {})
{
    SketcherDrawingRequest Request;
    Request.Kind            = SketcherDrawingCategory::Circle;
    Request.CentreCondition = true;
    Request.FillCondition   = true;
    Request.Points          = { Centre, { Centre.X + Radius, Centre.Y } };
    Request.PlaneCondition  = true;
    Request.Plane           = Plane;
    RequireCommand(DrawSketcherSketch(Document, Request), "circle sketch on face " + Name);
    return SketchLabel(Document);
}

inline std::string DrawPolygon(SketcherDocument& Document, const Vector2& Centre, double Radius, int Sides, int GridPlane = 0,
                               double Angle = 0.0, const std::string& Name = {})
{
    SketcherDrawingRequest Request;
    Request.Kind            = SketcherDrawingCategory::Polygon;
    Request.GridPlane       = GridPlane;
    Request.Sides           = Sides;
    Request.CentreCondition = true;
    Request.FillCondition   = true;
    Request.Points          = { Centre, { Centre.X + Radius * std::cos(Angle), Centre.Y + Radius * std::sin(Angle) } };
    RequireCommand(DrawSketcherSketch(Document, Request), "polygon sketch " + Name);
    return SketchLabel(Document);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    SWEEPS
//------------------------------------------------------------------------------------------------------------------------

inline void Extrude(SketcherDocument& Document, const std::string& Sketch, double Distance,
                    FeatureCombination Combination, const std::string& Target = {}, double Start = 0.0)
{
    RequireCommand(ExtrudeSketcherSketch(Document, Sketch, Distance, Combination, Target, Start, true),
                   "extrude " + Sketch + " by " + std::to_string(Distance));
}

// 📝 A sweep that starts on a body face must overlap it: two solids that only share a coincident planar face can leave
//    the Boolean with a pave block used four times. Standing the profile 0.8 mm inside the face and sweeping it out by the
//    same extra amount gives the union a real volume to work with, and costs nothing visible.
inline constexpr double FaceOverlap = 0.0008;                                                 // [len] - Face fusion bite

inline void ExtrudeOntoFace(SketcherDocument& Document, const std::string& Sketch, double Depth, const std::string& Target = {},
                            FeatureCombination Combination = FeatureCombination::Union)
{
    if (Combination == FeatureCombination::Difference)
        RequireCommand(ExtrudeSketcherSketch(Document, Sketch, -(Depth + FaceOverlap), FeatureCombination::Difference, Target, FaceOverlap, true),
                       "face pocket " + Sketch);
    else
        RequireCommand(ExtrudeSketcherSketch(Document, Sketch, Depth + FaceOverlap, Combination, Target, -FaceOverlap, true),
                       "face boss " + Sketch);
}

inline void Revolve(SketcherDocument& Document, const std::string& Sketch, const Vector2& AxisOrigin, const Vector2& AxisDirection,
                    double Angle, FeatureCombination Combination, const std::string& Target = {})
{
    SketcherRevolveAxis Axis;
    Axis.Line      = -1;
    Axis.Origin    = AxisOrigin;
    Axis.Direction = AxisDirection;
    RequireCommand(RevolveSketcherSketch(Document, Sketch, Axis, Angle, Combination, Target),
                   "revolve " + Sketch);
}

// 📝 A primitive tile still authors a sketch + sweep pair in the tree; the tile is only a shortcut for that pair.
inline void Primitive(SketcherDocument& Document, const SketcherConstructRequest& Request, const std::string& Name)
{
    RequireCommand(ConstructSketcherPrimitive(Document, Request), "primitive " + Name);
}

// 📝 The body a command just made, read from the summary: body keys are creation-step labels, so this stays exact even
//    when a boolean reuses an earlier body.
inline std::string NewestBody(const SketcherDocument& Document)
{
    Require(!Document.Summary.Bodies.empty(), "a body exists");
    return Document.Summary.Bodies.back().Key;
}

// 📝 A standalone body is started by the first sweep of its own feature chain (Combination = Separate): the body key is
//    the creating step, so every later boolean on it names that key. A primitive tile cannot start one (a tile is always a
//    Boolean against the active body), but a sketch + extrude can.
inline std::string BeginStandalone(SketcherDocument& Document, const std::string& Sketch, double Distance)
{
    RequireCommand(ExtrudeSketcherSketch(Document, Sketch, Distance, FeatureCombination::Separate, {}, 0.0, true),
                   "standalone body from " + Sketch);
    return NewestBody(Document);
}

inline void DiscardBody(SketcherDocument& Document, const std::string& Key)
{
    RequireCommand(RemoveSketcherBodies(Document, { Key }), "discard body " + Key);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PLACEMENT
//------------------------------------------------------------------------------------------------------------------------

inline AffineMapping Translate(const Vector3& Offset)
{
    AffineMapping Map;
    Map.Shift = Offset;
    return Map;
}

inline AffineMapping RotateZ(double Angle)
{
    AffineMapping Map;
    const double Cosine = std::cos(Angle);
    const double Sine   = std::sin(Angle);
    Map.ColumnX = { Cosine, Sine, 0.0 };
    Map.ColumnY = { -Sine, Cosine, 0.0 };
    return Map;
}

inline AffineMapping RotateX(double Angle)
{
    AffineMapping Map;
    const double Cosine = std::cos(Angle);
    const double Sine   = std::sin(Angle);
    Map.ColumnY = { 0.0, Cosine, Sine };
    Map.ColumnZ = { 0.0, -Sine, Cosine };
    return Map;
}

inline AffineMapping RotateY(double Angle)
{
    AffineMapping Map;
    const double Cosine = std::cos(Angle);
    const double Sine   = std::sin(Angle);
    Map.ColumnX = { Cosine, 0.0, -Sine };
    Map.ColumnZ = { Sine, 0.0, Cosine };
    return Map;
}

// 📝 Composition: the result applies Inner first, then Outer (AffineMapping has no operator of its own).
inline AffineMapping Compose(const AffineMapping& Outer, const AffineMapping& Inner)
{
    auto Apply = [&](const Vector3& Axis, double Offset)
    {
        return Vector3{ Outer.ColumnX.X * Axis.X + Outer.ColumnY.X * Axis.Y + Outer.ColumnZ.X * Axis.Z + Outer.Shift.X * Offset,
                        Outer.ColumnX.Y * Axis.X + Outer.ColumnY.Y * Axis.Y + Outer.ColumnZ.Y * Axis.Z + Outer.Shift.Y * Offset,
                        Outer.ColumnX.Z * Axis.X + Outer.ColumnY.Z * Axis.Y + Outer.ColumnZ.Z * Axis.Z + Outer.Shift.Z * Offset };
    };
    AffineMapping Map;
    Map.ColumnX = Apply(Inner.ColumnX, 0.0);
    Map.ColumnY = Apply(Inner.ColumnY, 0.0);
    Map.ColumnZ = Apply(Inner.ColumnZ, 0.0);
    Map.Shift   = Apply(Inner.Shift, 1.0);
    return Map;
}

inline void Place(SketcherDocument& Document, const std::string& Key, const AffineMapping& Map, const std::string& Verb)
{
    RequireCommand(TransformSketcherBodies(Document, { Key }, Map, Verb), Verb + " " + Key);
}

inline void Join(SketcherDocument& Document, const std::string& Target, const std::vector<std::string>& Tools,
                 FeatureCombination Combination)
{
    if (Tools.empty()) return;
    RequireCommand(CombineSketcherBodies(Document, Target, Tools, Combination), "boolean on " + Target);
}

// 📝 A tool body is consumed by the Boolean step, but the union cannot reach a body it does not touch: the caller checks
//    that the pieces really overlap before merging, and this reports what is left afterwards.
inline void ReportBodies(const SketcherDocument& Document, const std::string& Stage)
{
    std::string Line = "  bodies at " + Stage + ":";
    for (const SketcherBodyFigures& Body : Document.Summary.Bodies)
        Line += " " + Body.Caption + "(" + std::to_string(Body.Faces) + "f)";
    Report(Line);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    FINISHING
//------------------------------------------------------------------------------------------------------------------------

inline void Deselect(SketcherDocument& Document)
{
    Document.Selection = {};
}

// 📝 Fillets every convex corner of a box-like body whose top rim lies at Height: the four vertical edges are picked by
//    their midpoint on the rim, so the choice is geometric instead of index-based.
inline void FilletVerticalEdges(SketcherDocument& Document, double Height, double Size, const std::string& What)
{
    const SketcherScene Scene = BuildSketcherScene(Document);
    Require(Scene.Refusal.empty(), "scene for " + What, Scene.Refusal);
    std::vector<std::string> Picked;
    std::vector<double>      Distances;
    std::vector<std::string> EdgeNames;
    for (const SketcherSceneEdge& Edge : Scene.Edges)
    {
        if (Edge.Curve != "Line" || Edge.SegmentCount == 0) continue;
        const SketcherSceneSegment& First = Scene.Segments[Edge.FirstSegment];
        const SketcherSceneSegment& Last  = Scene.Segments[Edge.FirstSegment + Edge.SegmentCount - 1];
        const bool Vertical = std::abs(First.Start[0] - First.End[0]) < 1e-9 && std::abs(First.Start[1] - First.End[1]) < 1e-9
                           && std::abs(First.Start[2] - First.End[2]) > 1e-9;
        if (!Vertical) continue;
        const double Low  = std::min(First.Start[2], First.End[2]);
        const double High = std::max(First.Start[2], Last.End[2]);
        if (std::abs(Low) > 1e-6 || std::abs(High - Height) > 1e-6) continue;
        const double MidX = 0.5 * (First.Start[0] + First.End[0]);
        const double MidY = 0.5 * (First.Start[1] + First.End[1]);
        EdgeNames.push_back(Edge.Name);
        Distances.push_back(std::hypot(MidX, MidY) > 1e-9 ? 0.0 : 1.0);
    }
    Require(EdgeNames.size() == 4, What + " exposes four vertical rim edges", std::to_string(EdgeNames.size()));
    Deselect(Document);
    Document.Selection.Edges = EdgeNames;
    RequireCommand(BlendSketcherSelection(Document, BlendProfile::Fillet, Size), What + " vertical fillets");
    Deselect(Document);
}

// 📝 Every edge of a body whose both endpoints satisfy a predicate, as persistent names. Used to pick a whole rim loop
//    for a fillet by geometry instead of by index.
template <typename Predicate>
std::vector<std::string> PickEdges(const SketcherDocument& Document, const SketcherScene& Scene, Predicate Accept)
{
    std::vector<std::string> Names;
    for (const SketcherSceneEdge& Edge : Scene.Edges)
    {
        if (Edge.SegmentCount == 0) continue;
        const SketcherSceneSegment& First = Scene.Segments[Edge.FirstSegment];
        const SketcherSceneSegment& Last  = Scene.Segments[Edge.FirstSegment + Edge.SegmentCount - 1];
        if (Accept(Edge, First.Start, Last.End)) Names.push_back(Edge.Name);
    }
    return Names;
}

inline void FilletEdges(SketcherDocument& Document, const std::vector<std::string>& Edges, double Size, const std::string& What)
{
    Require(!Edges.empty(), What + " found edges to blend");
    Deselect(Document);
    Document.Selection.Edges = Edges;
    RequireCommand(BlendSketcherSelection(Document, BlendProfile::Fillet, Size), What);
    Deselect(Document);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    OUTPUT
//------------------------------------------------------------------------------------------------------------------------

inline void SaveDocument(const SketcherDocument& Document, const std::string& Path)
{
    Require(SaveSketcherRecoveryAutosave(Document, Path), "save authoring document " + Path);
}

inline void ExportPart(const SketcherDocument& Document, const std::string& Path, const std::string& Key = {})
{
    const std::vector<std::string> Keys = Key.empty() ? std::vector<std::string>{} : std::vector<std::string>{ Key };
    const SketcherExportOutcome Outcome = ExportSketcherBodies(Document, Path, Keys);
    Require(Outcome.Refusal.empty(), "export " + Path, Outcome.Refusal);
    Require(Outcome.Triangles > 0 || Outcome.Faces > 0, "export produced geometry for " + Path);
}

// 📝 One solid body must survive every command sequence: audit sound, closed, and of plausible volume.
inline void CheckSolid(const SketcherDocument& Document, const std::string& What, double ExpectedVolume, double Tolerance = 0.02)
{
    Require(Document.Summary.Bodies.size() == 1, What + ": exactly one body", std::to_string(Document.Summary.Bodies.size()));
    const SketcherBodyFigures& Body = Document.Summary.Bodies.front();
    Require(!Body.SheetCondition, What + ": solid body");
    Require(Body.SoundCondition, What + ": audit sound");
    if (ExpectedVolume > 0.0)
    {
        const double Error = std::abs(Body.Volume - ExpectedVolume) / ExpectedVolume;
        Require(Error <= Tolerance, What + ": volume within tolerance",
                std::to_string(Body.Volume) + " against " + std::to_string(ExpectedVolume));
    }
    Report("  " + What + ": faces=" + std::to_string(Body.Faces) + " edges=" + std::to_string(Body.Edges) +
           " genus=" + std::to_string(Body.Genus) + " volume=" + std::to_string(Body.Volume) + " sound");
}

} // namespace SolidArcAssets
