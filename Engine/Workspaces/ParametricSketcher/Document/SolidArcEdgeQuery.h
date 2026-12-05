/*====================================================================================================================================
                                                       SOLIDARCEDGEQUERY.H
====================================================================================================================================*/
// 🧩 Exact B-rep edge queries on one body for generator bevel selection (no full-document scene tessellation)

#pragma once

#include "Engine/Workspaces/ParametricSketcher/Document/SketcherDocument.h"

#include <algorithm>
#include <string>
#include <vector>

namespace Frontier::Workspaces::Sketcher
{

// 📝 Reads topology + persistent names + exact curve midpoints directly from the ModelPartition of TargetBody only.
//    Previously both accumulators called BuildSketcherScene(Document) inside ApplyRollingBallBevelsInBox, re-tessellating
//    every face of every body in a multi-hundred-body plant (exact-predicate Delaunay + NURBS inversion) per bevel call.
[[nodiscard]] inline std::vector<std::string> CollectBodyEdgeNamesInBox(
    const SketcherDocument&                Document,
    const std::string&                     TargetBody,
    GeometrySpace::Parametric::Vector3     BoxMin,
    GeometrySpace::Parametric::Vector3     BoxMax,
    double                                 MinEdgeLength)
{
    using namespace GeometrySpace::Parametric;
    std::vector<std::string> CandidateEdges {};
    if (!Document.Partition) return CandidateEdges;
    const auto It = std::find_if(Document.Regeneration.Bodies.begin(), Document.Regeneration.Bodies.end(),
                                 [&](const RegeneratedBody& Entry) { return Entry.Key == TargetBody; });
    if (It == Document.Regeneration.Bodies.end() || !Document.Partition->Bodies.Authenticate(It->Body)) return CandidateEdges;
    const BodyInventory Inventory = Document.Partition->CollectInventory(It->Body);
    CandidateEdges.reserve(Inventory.Edges.size());
    for (const EdgeToken Edge : Inventory.Edges)
    {
        const auto Named = It->Naming.Edges.find(Edge.Slot);
        if (Named == It->Naming.Edges.end()) continue;
        const EdgeProfile& Record = Document.Partition->Edges.Resolve(Edge);
        const Vector3 StartPt = Document.Partition->Vertices.Resolve(Record.Start).Position;
        const Vector3 EndPt   = Document.Partition->Vertices.Resolve(Record.End).Position;
        if (Length(EndPt - StartPt) < MinEdgeLength) continue;
        const Vector3 MidPt = Record.Curve.PresentCondition() && Document.Partition->Curves.Authenticate(Record.Curve)
            ? EvaluateCurve(Document.Partition->Curves.Resolve(Record.Curve), 0.5 * (Record.IntervalLow + Record.IntervalHigh)).Position
            : (StartPt + EndPt) * 0.5;
        if (MidPt.X >= BoxMin.X && MidPt.X <= BoxMax.X &&
            MidPt.Y >= BoxMin.Y && MidPt.Y <= BoxMax.Y &&
            MidPt.Z >= BoxMin.Z && MidPt.Z <= BoxMax.Z)
        {
            CandidateEdges.push_back(Named->second);
        }
    }
    return CandidateEdges;
}

} // namespace Frontier::Workspaces::Sketcher
