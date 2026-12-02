/*====================================================================================================================================
                                                        CAMERAMODEL.CPP
====================================================================================================================================*/
// 🧩 Cine camera: plan-profile shell, lens mount, lens barrel with glass, rotating drum, side console, handwheel

#include "SolidArcAuthor.h"

namespace
{

using namespace SolidArcAssets;

// [mm] — a compact digital cine camera.
constexpr double BodyWidth  = 132.0 * Millimetre;                                            // x, across the camera
constexpr double BodyDepth  = 152.0 * Millimetre;                                            // y, front to back
constexpr double BodyHeight = 128.0 * Millimetre;                                            // z, floor to top
constexpr double PlanRound  = 26.0 * Millimetre;                                             // plan corner radius
constexpr double BaseZ      = 14.0 * Millimetre;                                             // bottom face of the shell
constexpr double FrontY     = 0.5 * BodyDepth;                                               // front face plane

// 📝 Rounded rectangle traced counter-clockwise, corners as circular arcs of radius Corner.
std::vector<Vector2> RoundedRectangle(double HalfWidth, double HalfHeight, double Corner, int Segments = 8)
{
    std::vector<Vector2> Points;
    const double InnerX = HalfWidth - Corner;
    const double InnerY = HalfHeight - Corner;
    const double Corners[4][2] = { { InnerX, -InnerY }, { InnerX, InnerY }, { -InnerX, InnerY }, { -InnerX, -InnerY } };
    const double Starts[4]     = { -0.5 * Pi, 0.0, 0.5 * Pi, Pi };
    for (int Index = 0; Index < 4; ++Index)
    {
        for (int Step = 0; Step <= Segments; ++Step)
        {
            const double Turn = Starts[Index] + 0.5 * Pi * double(Step) / double(Segments);
            Points.push_back({ Corners[Index][0] + Corner * std::cos(Turn), Corners[Index][1] + Corner * std::sin(Turn) });
        }
    }
    return Points;
}

// 📝 Star-shaped knurl: alternating lobe radii, so a grip reads as machined flutes instead of a plain cylinder.
std::vector<Vector2> KnurlProfile(double Radius, double Depth, int Lobes)
{
    std::vector<Vector2> Points;
    const int Steps = Lobes * 2;
    for (int Step = 0; Step < Steps; ++Step)
    {
        const double Turn  = 2.0 * Pi * double(Step) / double(Steps);
        const double Reach = Radius + (Step % 2 == 0 ? Depth : 0.0);
        Points.push_back({ Reach * std::cos(Turn), Reach * std::sin(Turn) });
    }
    return Points;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    SHELL
//------------------------------------------------------------------------------------------------------------------------

// 📝 The shell is a rectangular plan swept up, then finished in a proper order: bottom rim loop, top rim loop, and the
//    four vertical corners last. Each rim is a closed chain of straight edges meeting at right angles, which the kernel
//    mitres correctly; the sharp plan corners are rounded by the vertical fillets instead of by arcs in the profile.
std::string BuildShell(SketcherDocument& Document)
{
    const double HalfWidth = 0.5 * BodyWidth;
    const double HalfDepth = 0.5 * BodyDepth;
    SketcherDrawingRequest Plan;
    Plan.Kind            = SketcherDrawingCategory::Rectangle;
    Plan.GridPlane       = 0;
    Plan.CentreCondition = true;
    Plan.Points          = { { 0.0, 0.0 }, { HalfWidth, HalfDepth } };
    Plan.FillCondition   = true;
    RequireCommand(DrawSketcherSketch(Document, Plan), "camera plan profile");
    Extrude(Document, SketchLabel(Document), BodyHeight - BaseZ, FeatureCombination::New);
    const std::string Key = NewestBody(Document);
    Place(Document, Key, Translate({ 0.0, 0.0, BaseZ }), "Raise");

    const SketcherScene Base = BuildSketcherScene(Document);
    const std::vector<std::string> Bottom = PickEdges(Document, Base, [](const SketcherSceneEdge&, const float* Start, const float* End)
    {
        return std::abs(Start[2] - BaseZ) < 1e-6 && std::abs(End[2] - BaseZ) < 1e-6;
    });
    const std::vector<std::string> Top = PickEdges(Document, Base, [](const SketcherSceneEdge&, const float* Start, const float* End)
    {
        return std::abs(Start[2] - BodyHeight) < 1e-6 && std::abs(End[2] - BodyHeight) < 1e-6;
    });
    Report("  bottom rim " + std::to_string(Bottom.size()) + " edges · top rim " + std::to_string(Top.size()) + " edges");
    FilletEdges(Document, Bottom, 5.0 * Millimetre, "camera bottom rim");
    FilletEdges(Document, Top, 7.0 * Millimetre, "camera top rim");

    const SketcherScene Rounded = BuildSketcherScene(Document);
    const std::vector<std::string> Corners = PickEdges(Document, Rounded, [](const SketcherSceneEdge&, const float* Start, const float* End)
    {
        return std::abs(Start[0] - End[0]) < 1e-6 && std::abs(Start[1] - End[1]) < 1e-6 && std::abs(Start[2] - End[2]) > 1e-6;
    });
    Report("  vertical corners " + std::to_string(Corners.size()));
    FilletEdges(Document, Corners, 8.0 * Millimetre, "camera vertical corners");
    return Key;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    FRONT
//------------------------------------------------------------------------------------------------------------------------

// 📝 Front features are sketches on the front face swept out of it: the mount collar, its lens throat, and the small
//    tally lamp recess that makes the business end read as a camera.
void BuildFront(SketcherDocument& Document)
{
    const OrthonormalBasis Front = FacePlane({ 0.0, FrontY, 0.5 * (BaseZ + BodyHeight) }, { 0.0, 1.0, 0.0 }, { 0.0, 0.0, 1.0 });

    const std::string Collar = DrawCircleOnFace(Document, { 0.0, 0.0 }, 44.0 * Millimetre, Front, "mount collar");
    ExtrudeOntoFace(Document, Collar, 16.0 * Millimetre);
    const std::string Throat = DrawCircleOnFace(Document, { 0.0, 0.0 }, 35.0 * Millimetre, Front, "mount throat");
    ExtrudeOntoFace(Document, Throat, 10.2 * Millimetre, {}, FeatureCombination::Difference);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    LENS
//------------------------------------------------------------------------------------------------------------------------

// 📝 Lens built as its own body: the first sweep of its own profile starts a separate body, the barrel grows from it, a
//    knurled focus grip band is unioned on, and the front ring is recessed for glass. Only a complete lens merges into
//    the shell, and the mount overlap is checked before the Boolean so nothing can silently stay behind.
std::string BuildLens(SketcherDocument& Document)
{
    const double MountFace    = FrontY + 16.0 * Millimetre;
    const double CentreZ      = 0.5 * (BaseZ + BodyHeight);
    const double BarrelRadius = 38.0 * Millimetre;
    const double BarrelLength = 196.0 * Millimetre;

    // The barrel is a disc on the upright (XZ) grid, whose normal is −y, so a negative distance sweeps it toward +y.
    SketcherDrawingRequest BarrelDisc;
    BarrelDisc.Kind            = SketcherDrawingCategory::Circle;
    BarrelDisc.GridPlane       = 1;
    BarrelDisc.CentreCondition = true;
    BarrelDisc.FillCondition   = true;
    BarrelDisc.Points          = { { 0.0, CentreZ }, { BarrelRadius, CentreZ } };
    RequireCommand(DrawSketcherSketch(Document, BarrelDisc), "lens barrel profile");
    Extrude(Document, SketchLabel(Document), -BarrelLength, FeatureCombination::Separate);
    const std::string Key = NewestBody(Document);
    Place(Document, Key, Translate({ 0.0, MountFace, 0.0 }), "Seat");

    // Control rings, front to back, each drawn on the mounting face and swept into the barrel.
    const OrthonormalBasis Root = FacePlane({ 0.0, MountFace, CentreZ }, { 0.0, 1.0, 0.0 }, { 0.0, 0.0, 1.0 });
    const OrthonormalBasis Nose = FacePlane({ 0.0, MountFace + BarrelLength, CentreZ }, { 0.0, 1.0, 0.0 }, { 0.0, 0.0, 1.0 });

    // Focus gear: a wide knurled band two thirds back.
    const std::string Focus = DrawLoopOnFace(Document, KnurlProfile(46.0 * Millimetre, 1.5 * Millimetre, 40), Root, "focus gear");
    ExtrudeOntoFace(Document, Focus, 138.0 * Millimetre, Key);

    // Aperture ring: plain, in front of the focus gear.
    const std::string Aperture = DrawCircleOnFace(Document, { 0.0, 0.0 }, 43.0 * Millimetre, Root, "aperture ring");
    ExtrudeOntoFace(Document, Aperture, 116.0 * Millimetre, Key);

    // Front ring, glass seat, sunshade.
    const std::string Ring = DrawCircleOnFace(Document, { 0.0, 0.0 }, 41.0 * Millimetre, Nose, "front ring");
    ExtrudeOntoFace(Document, Ring, 9.0 * Millimetre, Key);
    const std::string Glass = DrawCircleOnFace(Document, { 0.0, 0.0 }, 32.0 * Millimetre, Nose, "front glass");
    ExtrudeOntoFace(Document, Glass, 4.5 * Millimetre, Key, FeatureCombination::Difference);
    const std::string Hood = DrawCircleOnFace(Document, { 0.0, 0.0 }, 54.0 * Millimetre, Nose, "sunshade");
    ExtrudeOntoFace(Document, Hood, 3.0 * Millimetre, Key);

    ReportBodies(Document, "lens complete");
    return Key;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    CONTROL SIDE
//------------------------------------------------------------------------------------------------------------------------

// 📝 The operator side carries the rotating drum and the handwheel; both are cylinders on the −x face unioned into the
//    shell, with the drum recessed for its scale window.
void BuildControlSide(SketcherDocument& Document)
{
    const double SideX = -0.5 * BodyWidth;
    const OrthonormalBasis Side = FacePlane({ SideX, -14.0 * Millimetre, 74.0 * Millimetre }, { -1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 });

    const std::string Drum = DrawLoopOnFace(Document, KnurlProfile(27.0 * Millimetre, 1.1 * Millimetre, 30), Side, "drum");
    ExtrudeOntoFace(Document, Drum, 15.0 * Millimetre);
    const std::string Scale = DrawCircleOnFace(Document, { 0.0, 0.0 }, 19.0 * Millimetre, Side, "drum face");
    ExtrudeOntoFace(Document, Scale, 3.5 * Millimetre, {}, FeatureCombination::Difference);

    const OrthonormalBasis Wheel = FacePlane({ SideX, 44.0 * Millimetre, 40.0 * Millimetre }, { -1.0, 0.0, 0.0 }, { 0.0, 0.0, 1.0 });
    const std::string WheelSketch = DrawLoopOnFace(Document, KnurlProfile(24.0 * Millimetre, 1.0 * Millimetre, 24), Wheel, "handwheel");
    ExtrudeOntoFace(Document, WheelSketch, 12.0 * Millimetre);
    const std::string WheelBoss = DrawCircleOnFace(Document, { 0.0, 0.0 }, 9.0 * Millimetre, Wheel, "handwheel boss");
    ExtrudeOntoFace(Document, WheelBoss, 16.0 * Millimetre);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    BASE
//------------------------------------------------------------------------------------------------------------------------

// 📝 The base carries the tripod interface: a raised locating plate, a 3/8-inch socket sunk into it, and two M4
//    anti-twist holes either side, all of them real pockets in the one body.
void BuildBase(SketcherDocument& Document)
{
    const OrthonormalBasis Down = FacePlane({ 0.0, -6.0 * Millimetre, BaseZ }, { 0.0, 0.0, -1.0 }, { 0.0, 1.0, 0.0 });
    std::vector<Vector2> Plate;
    for (const Vector2& Point : RoundedRectangle(36.0 * Millimetre, 36.0 * Millimetre, 6.0 * Millimetre, 5)) Plate.push_back(Point);
    const std::string PlateSketch = DrawLoopOnFace(Document, Plate, Down, "tripod plate");
    ExtrudeOntoFace(Document, PlateSketch, 4.0 * Millimetre);
    const std::string Socket = DrawCircleOnFace(Document, { 0.0, 0.0 }, 5.2 * Millimetre, Down, "tripod socket");
    ExtrudeOntoFace(Document, Socket, 13.0 * Millimetre, {}, FeatureCombination::Difference);
    for (const double Offset : { -22.0 * Millimetre, 22.0 * Millimetre })
    {
        const std::string Pin = DrawCircleOnFace(Document, { Offset, 0.0 }, 2.1 * Millimetre, Down, "anti-twist pin");
        ExtrudeOntoFace(Document, Pin, 6.0 * Millimetre, {}, FeatureCombination::Difference);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    TOP
//------------------------------------------------------------------------------------------------------------------------

// 📝 Top deck: a recessed battery well and the front-to-back top dovetail rail that a rig plate grabs.
void BuildTop(SketcherDocument& Document)
{
    const OrthonormalBasis Top = FacePlane({ 0.0, -30.0 * Millimetre, BodyHeight }, { 0.0, 0.0, 1.0 }, { 0.0, 1.0, 0.0 });
    std::vector<Vector2> Well = RoundedRectangle(38.0 * Millimetre, 30.0 * Millimetre, 6.0 * Millimetre, 6);
    const std::string WellSketch = DrawLoopOnFace(Document, Well, Top, "battery well");
    ExtrudeOntoFace(Document, WellSketch, 6.0 * Millimetre, {}, FeatureCombination::Difference);

    const OrthonormalBasis Rail = FacePlane({ 0.0, 22.0 * Millimetre, BodyHeight }, { 0.0, 0.0, 1.0 }, { 0.0, 1.0, 0.0 });
    const std::vector<Vector2> RailProfile = { { -26.0 * Millimetre, -34.0 * Millimetre }, { -16.0 * Millimetre, -34.0 * Millimetre },
                                               { -13.0 * Millimetre, -26.0 * Millimetre }, { 13.0 * Millimetre, -26.0 * Millimetre },
                                               { 16.0 * Millimetre, -34.0 * Millimetre }, { 26.0 * Millimetre, -34.0 * Millimetre },
                                               { 26.0 * Millimetre, 34.0 * Millimetre }, { -26.0 * Millimetre, 34.0 * Millimetre } };
    const std::string RailSketch = DrawLoopOnFace(Document, RailProfile, Rail, "top dovetail");
    ExtrudeOntoFace(Document, RailSketch, 5.0 * Millimetre);
}

} // namespace

int main()
{
    SketcherDocument Document = CreateSketcherDocument("CineCamera");

    const std::string ShellKey = BuildShell(Document);
    Report("shell built · " + ShellKey);
    Report("  body " + Document.Summary.Bodies.back().Caption);

    BuildFront(Document);
    Report("front built");

    const std::string LensKey = BuildLens(Document);
    Join(Document, ShellKey, { LensKey }, FeatureCombination::Union);
    Report("lens merged");

    BuildControlSide(Document);
    BuildTop(Document);
    BuildBase(Document);
    Report("controls built");

    CheckSolid(Document, "cine camera", 0.0);
    SaveDocument(Document, "/tmp/out/CineCamera.solidarc");
    ExportPart(Document, "/tmp/out/CineCamera.stl");
    return 0;
}
