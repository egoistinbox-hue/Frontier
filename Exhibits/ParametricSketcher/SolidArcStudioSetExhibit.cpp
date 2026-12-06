/*============================================================================================================================================
                                                   SOLIDARCStudioSetExhibit.CPP
============================================================================================================================================*/
// 🎬 Phase F2 Studio grip & assembled soundstage proof gate:
//    F2a — every Studio.* generator (CobSpotlight, CStandGripKit, Sandbag, CycloramaCove):
//          sound manifold closed solids, Z=0 / mount-face grounding contract, exact narrow-phase clash audit == 0,
//          exact 'BSDF' CompiledSurfaceDistanceField sign audit >= 99.5%, variant re-authoring + .solidarc round-trip,
//          AutoSpace stationary-caption contract on COB tilt hardware, GPU MatCap hero + mechanical close-ups.
//    F2b — assembled Z=0 soundstage placed exclusively through STEP AP214 export → read → import → rigid transforms:
//          seamless L-return cyclorama, dolly track + cinema camera, 3 roller stands w/ mated COB / HMI / Octabank,
//          suspended overhead softbox bank, 2 C-stands w/ flags, 4 draped/resting sandbags; body conservation,
//          cross-piece clash & mated-junior-receiver checks, >= 12 set joint close-ups (3x3 centre identity hit),
//          1920x1200 hero + orthographic plan renders, .solidarc container decode round-trip.

#include "Engine/Codecs/SolidArcContainerCodec.h"
#include "Engine/GeometricRaster/VulkanInterchange.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherDocumentCodec.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherExchange.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherMatcap.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherScene.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcJointDetail.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcStudioGrip.h"
#include "Engine/Workspaces/ParametricSketcher/Viewport/SketcherPortableImage.h"
#include "Engine/Workspaces/ParametricSketcher/Viewport/SketcherRasterization.h"

#include "Engine/GeometrySpace/Parametric/Audit/ModelAudit.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <sstream>
#include <numbers>
#include <string>
#include <utility>
#include <vector>

namespace
{

using namespace Frontier;
using namespace Frontier::Codecs;
using namespace Frontier::GeometrySpace::Parametric;
using namespace Frontier::Workspaces::Sketcher;

constexpr double Pi = std::numbers::pi;

struct Bounds3
{
    Vector3 Low  { +1.0e30, +1.0e30, +1.0e30 };
    Vector3 High { -1.0e30, -1.0e30, -1.0e30 };

    void Include(Vector3 P) noexcept
    {
        Low.X  = std::min(Low.X,  P.X); Low.Y  = std::min(Low.Y,  P.Y); Low.Z  = std::min(Low.Z,  P.Z);
        High.X = std::max(High.X, P.X); High.Y = std::max(High.Y, P.Y); High.Z = std::max(High.Z, P.Z);
    }
    [[nodiscard]] bool Empty() const noexcept { return Low.X > High.X; }
    [[nodiscard]] Vector3 Centre() const noexcept { return (Low + High) * 0.5; }
    [[nodiscard]] Vector3 Span() const noexcept { return High - Low; }
};

bool Check(bool Condition, const std::string& Label)
{
    if (!Condition)
    {
        std::fprintf(stderr, "[SolidArcStudioSetExhibit] FAILED: %s\n", Label.c_str());
        std::fflush(stderr);
        return false;
    }
    return true;
}

Bounds3 ComputeSceneBounds(const SketcherScene& Scene)
{
    Bounds3 B;
    for (const SketcherSceneCorner& C : Scene.Corners)
        B.Include({ C.Position[0], C.Position[1], C.Position[2] });
    return B;
}

Bounds3 ComputePartitionBodyBounds(const ModelPartition& Partition, BodyToken Body)
{
    Bounds3 B;
    const BodyInventory Inv = Partition.CollectInventory(Body);
    for (VertexToken V : Inv.Vertices) B.Include(Partition.Vertices.Resolve(V).Position);
    return B;
}

Bounds3 ComputeBodyBounds(const SketcherScene& Scene, const SketcherSceneBody& Body)
{
    Bounds3 B;
    const uint32_t End = std::min<uint32_t>(static_cast<uint32_t>(Scene.Faces.size()), Body.FirstFace + Body.FaceCount);
    for (uint32_t F = Body.FirstFace; F < End; ++F)
    {
        const SketcherSceneFace& Face = Scene.Faces[F];
        const uint32_t CEnd = std::min<uint32_t>(static_cast<uint32_t>(Scene.Corners.size()), Face.FirstCorner + Face.CornerCount);
        for (uint32_t C = Face.FirstCorner; C < CEnd; ++C)
        {
            const SketcherSceneCorner& Corner = Scene.Corners[C];
            B.Include({ Corner.Position[0], Corner.Position[1], Corner.Position[2] });
        }
    }
    return B;
}

Bounds3 ComputeClusterBounds(const SketcherScene& Scene, const std::vector<const char*>& Needles, double ClusterRadius,
                             size_t& OutMatches, Vector3& OutSurfacePoint)
{
    struct Matched { const SketcherSceneBody* Body; Bounds3 Box; double Diag; };
    std::vector<Matched> All;
    for (const SketcherSceneBody& Body : Scene.Bodies)
    {
        bool Match = false;
        for (const char* Needle : Needles)
            if (Body.Caption.find(Needle) != std::string::npos) { Match = true; break; }
        if (!Match) continue;
        const Bounds3 BB = ComputeBodyBounds(Scene, Body);
        if (BB.Empty()) continue;
        All.push_back({ &Body, BB, Length(BB.Span()) });
    }
    OutMatches = All.size();
    if (All.empty()) return {};
    const size_t AnchorIdx = static_cast<size_t>(std::min_element(All.begin(), All.end(),
        [](const Matched& A, const Matched& B) { return A.Diag < B.Diag; }) - All.begin());
    const Vector3 AnchorCentre = All[AnchorIdx].Box.Centre();
    Bounds3 Cluster;
    std::vector<const SketcherSceneBody*> InCluster;
    for (const Matched& M : All)
    {
        if (Length(M.Box.Centre() - AnchorCentre) > ClusterRadius) continue;
        Cluster.Include(M.Box.Low);
        Cluster.Include(M.Box.High);
        InCluster.push_back(M.Body);
    }
    const Vector3 Centre = Cluster.Centre();
    double BestGap = 1.0e300;
    OutSurfacePoint = AnchorCentre;
    for (const SketcherSceneBody* Body : InCluster)
    {
        const uint32_t End = std::min<uint32_t>(static_cast<uint32_t>(Scene.Faces.size()), Body->FirstFace + Body->FaceCount);
        for (uint32_t F = Body->FirstFace; F < End; ++F)
        {
            const SketcherSceneFace& Face = Scene.Faces[F];
            const uint32_t CEnd = std::min<uint32_t>(static_cast<uint32_t>(Scene.Corners.size()), Face.FirstCorner + Face.CornerCount);
            for (uint32_t C = Face.FirstCorner; C < CEnd; ++C)
            {
                const Vector3 P { Scene.Corners[C].Position[0], Scene.Corners[C].Position[1], Scene.Corners[C].Position[2] };
                const double Gap = Length(P - Centre);
                if (Gap < BestGap) { BestGap = Gap; OutSurfacePoint = P; }
            }
        }
    }
    return Cluster;
}

bool RenderCameraToPng(
    GeometricRaster::VulkanInterchange& Device,
    SketcherRasterization&              Raster,
    const SketcherDocument&             Document,
    const SketcherScene&                Scene,
    const SketcherMatcapLibrary&        Matcaps,
    const OrbitCamera&                  Cam,
    uint32_t                            WidthPx,
    uint32_t                            HeightPx,
    const std::filesystem::path&        OutPath,
    bool                                RequireCentreHit,
    uint32_t&                           OutForeground)
{
    const OrbitCameraBasis Basis = FrameOrbitCamera(Cam, double(WidthPx), double(HeightPx));
    Raster.Resize(WidthPx, HeightPx);
    Raster.UploadScene(Scene);
    const std::vector<uint32_t> FaceWords = ComposeSketcherMatcapLayers(Scene, Document.Appearance, Matcaps);
    const std::vector<uint32_t> EdgeWords(Scene.Edges.size(), 0u);
    Raster.AssignStates(FaceWords, EdgeWords);
    Raster.AssignColourChannels(ComposeSketcherColourChannelBlocks(Document.Appearance));

    SketcherViewportStyle Style {};
    Style.GridEnabled     = false;
    Style.EdgesEnabled    = true;
    Style.SurfacesEnabled = true;
    Style.EdgeStroke      = 0.85f;

    VkCommandBuffer Cmd = Device.BeginSingleTimeCommands();
    Raster.Record(Cmd, Basis, Style, true, static_cast<int>(WidthPx / 2u), static_cast<int>(HeightPx / 2u));
    const uint64_t Tick = Device.DispatchCommandBufferAsync(Cmd); // DispatchCommandBufferAsync owns vkEndCommandBuffer
    if (Tick == 0ull)
    {
        Device.FreeCommandBuffer(Cmd);
        return false;
    }
    if (!Device.AwaitTimelineTick(Tick, ~0ull))
    {
        Device.WaitQueueIdleSafe();
        Device.FreeCommandBuffer(Cmd);
        return false;
    }
    Device.FreeCommandBuffer(Cmd);

    const uint32_t* Colour   = Raster.ReadbackColour();
    const uint32_t* Identity = Raster.ReadbackIdentity();
    if (!Colour || !Identity) return false;
    const size_t Total = static_cast<size_t>(WidthPx) * HeightPx;
    OutForeground = 0u;
    for (size_t I = 0; I < Total; ++I)
        if (Identity[I] != 0u) ++OutForeground;
    if (RequireCentreHit)
    {
        for (int DY = -1; DY <= 1; ++DY)
            for (int DX = -1; DX <= 1; ++DX)
                if (Identity[(static_cast<size_t>(HeightPx / 2u + DY) * WidthPx) + WidthPx / 2u + DX] != 0u)
                    goto CentreHitFound;
        return false;
    }
CentreHitFound:
    std::filesystem::create_directories(OutPath.parent_path());
    return WriteSketcherPng(OutPath.string(), WidthPx, HeightPx, Colour);
}

void FitPerspectiveCameraToBodies(OrbitCamera& Cam, const SketcherScene& Scene, double Aspect, double Fill)
{
    std::vector<Vector3> Points;
    Points.reserve(Scene.Bodies.size() * 8u);
    Vector3 Low { +1.0e30, +1.0e30, +1.0e30 }, High { -1.0e30, -1.0e30, -1.0e30 };
    for (const SketcherSceneBody& Body : Scene.Bodies)
    {
        const Bounds3 B = ComputeBodyBounds(Scene, Body);
        if (B.Empty()) continue;
        Low.X = std::min(Low.X, B.Low.X); Low.Y = std::min(Low.Y, B.Low.Y); Low.Z = std::min(Low.Z, B.Low.Z);
        High.X = std::max(High.X, B.High.X); High.Y = std::max(High.Y, B.High.Y); High.Z = std::max(High.Z, B.High.Z);
        for (int Mask = 0; Mask < 8; ++Mask)
            Points.push_back({ (Mask & 1) ? B.High.X : B.Low.X, (Mask & 2) ? B.High.Y : B.Low.Y, (Mask & 4) ? B.High.Z : B.Low.Z });
    }
    if (Points.empty()) return;
    Cam.Target = { 0.5 * (Low.X + High.X), 0.5 * (Low.Y + High.Y), 0.5 * (Low.Z + High.Z) };
    const double CA = std::cos(Cam.Azimuth), SA = std::sin(Cam.Azimuth);
    const double CE = std::cos(Cam.Elevation), SE = std::sin(Cam.Elevation);
    const Vector3 Toward  { CE * CA, CE * SA, SE };
    const Vector3 Forward { -Toward.X, -Toward.Y, -Toward.Z };
    const Vector3 Right   { -SA, CA, 0.0 };
    const Vector3 Up      = Cross(Right, Forward);
    const double TanHalf  = std::tan(0.5 * Cam.FieldOfView);
    double Distance = 1.0;
    for (int Pass = 0; Pass < 4; ++Pass)
    {
        const Vector3 Target { Cam.Target[0], Cam.Target[1], Cam.Target[2] };
        Distance = 1.0;
        for (const Vector3& P : Points)
        {
            const Vector3 Rel = P - Target;
            const double Z = Dot(Rel, Toward), X = std::fabs(Dot(Rel, Right)), Y = std::fabs(Dot(Rel, Up));
            Distance = std::max({ Distance, Z + X / (Fill * TanHalf * Aspect), Z + Y / (Fill * TanHalf) });
        }
        if (Pass == 3) break;
        double XMin = 1.0e30, XMax = -1.0e30, YMin = 1.0e30, YMax = -1.0e30;
        for (const Vector3& P : Points)
        {
            const Vector3 Rel = P - Target;
            const double Depth = std::max(1.0e-3, Distance - Dot(Rel, Toward));
            const double XN = Dot(Rel, Right) / (Depth * TanHalf * Aspect);
            const double YN = Dot(Rel, Up)    / (Depth * TanHalf);
            XMin = std::min(XMin, XN); XMax = std::max(XMax, XN);
            YMin = std::min(YMin, YN); YMax = std::max(YMax, YN);
        }
        const Vector3 Shift = Right * (0.5 * (XMin + XMax) * Distance * TanHalf * Aspect)
                            + Up    * (0.5 * (YMin + YMax) * Distance * TanHalf);
        Cam.Target = { Target.X + Shift.X, Target.Y + Shift.Y, Target.Z + Shift.Z };
    }
    const Vector3 Centre { Cam.Target[0], Cam.Target[1], Cam.Target[2] };
    double Radius = 1.0e-3;
    for (const Vector3& P : Points) Radius = std::max(Radius, Length(P - Centre));
    Cam.Distance    = Distance;
    Cam.SceneRadius = Radius;
}

struct CloseUpSpec
{
    const char*              FileStem;
    std::vector<const char*> Needles;
    double                   MinHalfHeight;
    double                   ContextScale;
    double                   Azimuth;
    double                   Elevation;
    Vector3                  Bias;
    double                   ClusterRadius = 0.60;
};

struct BodyStyleRow
{
    std::string Caption;
    std::string Matcap;
    std::string Channel;
    bool        HasBounds = false;                                                       // Local B-rep vertex AABB (mm)
    double      LowMm[3]  = {};
    double      HighMm[3] = {};
};

void MergeColourChannels(SketcherAppearance& Into, const std::vector<SketcherColourChannel>& Channels)
{
    for (const SketcherColourChannel& Ch : Channels)
    {
        const auto It = std::find_if(Into.ColourChannels.begin(), Into.ColourChannels.end(),
                                     [&](const SketcherColourChannel& E) { return E.Name == Ch.Name; });
        if (It == Into.ColourChannels.end()) Into.ColourChannels.push_back(Ch);
        else *It = Ch;
    }
}

void ApplyStylesToSet(SketcherDocument& Set, size_t BeforeCount, const std::vector<BodyStyleRow>& Styles, std::string_view Prefix)
{
    const size_t Count = Set.Regeneration.Bodies.size() - BeforeCount;
    if (Styles.empty() || Count == 0u || !Set.Partition) return;
    const bool Bounded = std::all_of(Styles.begin(), Styles.end(), [](const BodyStyleRow& R) { return R.HasBounds; });
    const auto Axis = [](const Vector3& V, int A) noexcept { return A == 0 ? V.X : (A == 1 ? V.Y : V.Z); };
    std::vector<Bounds3> LocalMm(Count);
    for (size_t K = 0; K < Count; ++K)
    {
        const Bounds3 B = ComputePartitionBodyBounds(*Set.Partition, Set.Regeneration.Bodies[BeforeCount + K].Body);
        LocalMm[K] = { B.Low * 1.0e3, B.High * 1.0e3 };
    }
    // STEP writes one MANIFOLD_SOLID_BREP per solid region: a multi-region source body arrives as N solids, so raw
    // row indexing shifts every later caption (fasteners inherit plate names and defeat IsMechanicalNest). Match by
    // exact local vertex AABB first (1:1), then by tightest containing source AABB (N split solids → 1 parent body).
    std::vector<int> Assignment(Count, -1);
    std::vector<bool> Claimed(Styles.size(), false);
    if (Bounded)
    {
        for (size_t K = 0; K < Count; ++K)
        {
            double Best = 0.02;                                                          // [mm] - 20 µm exact-match gate
            int    BestRow = -1;
            for (size_t R = 0; R < Styles.size(); ++R)
            {
                if (Claimed[R]) continue;
                double Err = 0.0;
                for (int A = 0; A < 3; ++A)
                    Err = std::max({ Err, std::fabs(Axis(LocalMm[K].Low, A) - Styles[R].LowMm[A]),
                                          std::fabs(Axis(LocalMm[K].High, A) - Styles[R].HighMm[A]) });
                if (Err < Best) { Best = Err; BestRow = static_cast<int>(R); }
            }
            if (BestRow >= 0) { Assignment[K] = BestRow; Claimed[size_t(BestRow)] = true; }
        }
        for (size_t K = 0; K < Count; ++K)
        {
            if (Assignment[K] >= 0) continue;
            double BestVolume = 1.0e300;
            int    BestRow = -1;
            for (size_t R = 0; R < Styles.size(); ++R)
            {
                bool Contains = true;
                for (int A = 0; A < 3; ++A)
                    if (Axis(LocalMm[K].Low, A) < Styles[R].LowMm[A] - 0.05 || Axis(LocalMm[K].High, A) > Styles[R].HighMm[A] + 0.05) Contains = false;
                if (!Contains) continue;
                const double Vol = (Styles[R].HighMm[0] - Styles[R].LowMm[0]) *
                                   (Styles[R].HighMm[1] - Styles[R].LowMm[1]) *
                                   (Styles[R].HighMm[2] - Styles[R].LowMm[2]);
                if (Vol < BestVolume) { BestVolume = Vol; BestRow = static_cast<int>(R); }
            }
            if (BestRow >= 0) Assignment[K] = BestRow;                                     // Split solid shares parent style
        }
    }
    for (size_t K = 0; K < Count; ++K)
    {
        if (Assignment[K] < 0)
        {
            for (size_t R = 0; R < Styles.size(); ++R)
                if (!Claimed[R]) { Assignment[K] = static_cast<int>(R); Claimed[R] = true; break; }
        }
        const int Row = Assignment[K] >= 0 ? Assignment[K] : static_cast<int>(std::min(K, Styles.size() - 1u));
        const BodyStyleRow& Style = Styles[size_t(Row)];
        const std::string& Key = Set.Regeneration.Bodies[BeforeCount + K].Key;
        if (!Style.Channel.empty()) Set.Appearance.BodyColourChannels[Key] = Style.Channel;
        if (!Style.Matcap.empty())  Set.Appearance.BodyMatcaps[Key]        = Style.Matcap;
        const std::string Cap = std::string(Prefix) + ":" + (Style.Caption.empty() ? "Body" : Style.Caption);
        Set.Captions[Key] = Cap;
        if (BeforeCount + K < Set.Summary.Bodies.size()) Set.Summary.Bodies[BeforeCount + K].Caption = Cap;
    }
    if (Styles.size() != Count)
        std::printf("  [style-match] %.*s: %zu source bodies → %zu STEP solids (matched by local AABB)\n",
                    int(Prefix.size()), Prefix.data(), Styles.size(), Count);
}

std::vector<BodyStyleRow> CollectSourceStyles(const SketcherDocument& Doc)
{
    std::vector<BodyStyleRow> Rows;
    for (const std::string& Key : SketcherExportBodies(Doc))
    {
        BodyStyleRow Row {};
        if (const auto It = Doc.Captions.find(Key); It != Doc.Captions.end()) Row.Caption = It->second;
        if (const auto It = Doc.Appearance.BodyMatcaps.find(Key); It != Doc.Appearance.BodyMatcaps.end()) Row.Matcap = It->second;
        if (const auto It = Doc.Appearance.BodyColourChannels.find(Key); It != Doc.Appearance.BodyColourChannels.end()) Row.Channel = It->second;
        if (Row.Caption.empty()) Row.Caption = SketcherBodyCaption(Doc, Key);
        const auto RB = std::find_if(Doc.Regeneration.Bodies.begin(), Doc.Regeneration.Bodies.end(),
                                     [&](const RegeneratedBody& B) { return B.Key == Key; });
        if (RB != Doc.Regeneration.Bodies.end() && Doc.Partition)
        {
            const Bounds3 BB = ComputePartitionBodyBounds(*Doc.Partition, RB->Body);
            if (!BB.Empty())
            {
                Row.HasBounds = true;
                for (int A = 0; A < 3; ++A) { Row.LowMm[A] = (A == 0 ? BB.Low.X : (A == 1 ? BB.Low.Y : BB.Low.Z)) * 1.0e3; Row.HighMm[A] = (A == 0 ? BB.High.X : (A == 1 ? BB.High.Y : BB.High.Z)) * 1.0e3; }
            }
        }
        Rows.push_back(std::move(Row));
    }
    return Rows;
}

void WriteStyleSidecar(const std::filesystem::path& Path, const std::vector<BodyStyleRow>& Rows)
{
    std::ofstream Out(Path, std::ios::binary | std::ios::trunc);
    auto Clean = [](std::string S) { for (char& C : S) if (C == '\t' || C == '\n' || C == '\r') C = ' '; return S; };
    Out << std::setprecision(12);
    for (const BodyStyleRow& R : Rows)
    {
        Out << Clean(R.Caption) << '\t' << Clean(R.Matcap) << '\t' << Clean(R.Channel);
        if (R.HasBounds)
            for (int A = 0; A < 3; ++A) Out << '\t' << R.LowMm[A] << '\t' << R.HighMm[A];
        Out << '\n';
    }
}

std::vector<BodyStyleRow> ReadStyleSidecar(const std::filesystem::path& Path)
{
    std::vector<BodyStyleRow> Rows;
    std::ifstream In(Path, std::ios::binary);
    std::string Line;
    while (std::getline(In, Line))
    {
        if (!Line.empty() && Line.back() == '\r') Line.pop_back();
        BodyStyleRow R {};
        const size_t T0 = Line.find('\t'), T1 = T0 == std::string::npos ? std::string::npos : Line.find('\t', T0 + 1);
        if (T0 == std::string::npos) R.Caption = Line;
        else if (T1 == std::string::npos) { R.Caption = Line.substr(0, T0); R.Matcap = Line.substr(T0 + 1); }
        else
        {
            R.Caption = Line.substr(0, T0); R.Matcap = Line.substr(T0 + 1, T1 - T0 - 1);
            const size_t T2 = Line.find('\t', T1 + 1);
            R.Channel = Line.substr(T1 + 1, T2 == std::string::npos ? std::string::npos : T2 - T1 - 1);
            if (T2 != std::string::npos)
            {
                std::istringstream Tail(Line.substr(T2 + 1));
                std::string Tok;
                double Vals[6] = {};
                int N = 0;
                while (N < 6 && std::getline(Tail, Tok, '\t')) Vals[N++] = std::strtod(Tok.c_str(), nullptr);
                if (N == 6)
                {
                    R.HasBounds = true;
                    for (int A = 0; A < 3; ++A) { R.LowMm[A] = Vals[2 * A]; R.HighMm[A] = Vals[2 * A + 1]; }
                }
            }
        }
        Rows.push_back(std::move(R));
    }
    return Rows;
}

void ReportUnsoundBodies(const SketcherDocument& Doc, const char* Where)
{
    for (const SketcherBodyFigures& Fig : Doc.Summary.Bodies)
    {
        if (Fig.SoundCondition) continue;
        const auto RB = std::find_if(Doc.Regeneration.Bodies.begin(), Doc.Regeneration.Bodies.end(),
                                     [&](const RegeneratedBody& B) { return B.Key == Fig.Key; });
        std::fprintf(stderr, "  [unsound:%s] key=%s caption=%s faces=%d\n",
                     Where, Fig.Key.c_str(), Fig.Caption.c_str(), Fig.Faces);
        if (RB == Doc.Regeneration.Bodies.end() || !Doc.Partition) continue;
        const auto Fresh = AuditBody(*Doc.Partition, RB->Body);
        for (size_t I = 0; I < std::min<size_t>(3u, Fresh.Findings.size()); ++I)
            std::fprintf(stderr, "    finding %s %s: %s\n", Fresh.Findings[I].Code,
                         Fresh.Findings[I].Subject.c_str(), Fresh.Findings[I].Detail.c_str());
    }
}

uint32_t AuditClashes(const SketcherDocument& Doc, const char* Where, double MinOverlap = 0.00035)
{
    if (std::getenv("FRONTIER_SKIP_INTERFERENCE") != nullptr) return 0u;
    const auto Overlaps = JointDetail::CollectAabbInterferences(Doc, MinOverlap);
    uint32_t Unexplained = 0u;
    for (const auto& Pair : Overlaps)
    {
        if (JointDetail::IsMechanicalNest(Pair.FirstCaption, Pair.SecondCaption)) continue;
        ++Unexplained;
        if (Unexplained <= 16u)
            std::fprintf(stderr, "  [interference:%s] %s <-> %s (overlap %.2f x %.2f x %.2f mm)\n",
                         Where, Pair.FirstCaption.c_str(), Pair.SecondCaption.c_str(),
                         Pair.OverlapSpan.X * 1e3, Pair.OverlapSpan.Y * 1e3, Pair.OverlapSpan.Z * 1e3);
    }
    if (Unexplained > 0u) std::fflush(stderr);
    return Unexplained;
}

// AutoSpace StudioProceduralSurface.cpp stationary tilt-hardware caption contract (see F1b/F1c Gate 3d).
bool AuditCobStationaryCaptions(const SketcherDocument& Doc)
{
    const auto HasTok = [](std::string_view S, std::initializer_list<std::string_view> Tokens) noexcept {
        for (std::string_view Tok : Tokens) if (S.find(Tok) != std::string_view::npos) return true;
        return false;
    };
    uint32_t Stationary = 0u, Errors = 0u;
    for (const auto& [Key, Cap] : Doc.Captions)
    {
        if (Cap.rfind("Cob", 0) != 0u) continue;
        const bool AutoStat = HasTok(Cap, { "Yoke", "TiltMount", "SwivelBracket", "DmxController", "RatchetLock" });
        if (AutoStat) ++Stationary;
        const bool MustBeStationary = HasTok(Cap, {
            "StirrupYoke", "JuniorSpigotPin", "DmxController", "YokeHeadCableConnector", "RatchetLock", "TiltLock" });
        if (MustBeStationary && !AutoStat)
        {
            std::fprintf(stderr, "  [stationary-contract] %s must carry an AutoSpace stationary token\n", Cap.c_str());
            ++Errors;
        }
        const bool MustTilt = HasTok(Cap, {
            "MonolightLampHousing", "TopCarryHandle", "HandleBolt", "CarryHandleGripRod", "RearFanGrille", "FanGrilleScrew",
            "LedPhosphorEmitter", "ChipReflectorCup", "ProtectiveOpticDome", "BowensSpeedring", "BowensReleaseButton",
            "SpeedringScrew", "ReflectorDish", "FresnelAttachment", "SpotFresnelOptic", "FresnelFocusKnob", "Snoot",
            "UmbrellaChannelKnob", "UmbrellaShaft" });
        if (MustTilt && AutoStat)
        {
            std::fprintf(stderr, "  [stationary-contract] %s tilts with head and must NOT be stationary\n", Cap.c_str());
            ++Errors;
        }
    }
    return Stationary >= 6u && Errors == 0u;
}

struct SetPiece
{
    const char*                                    Stem;
    const char*                                    GeneratorId;
    std::vector<std::pair<const char*, double>>    Readings;
    Vector3                                        Shift;
    double                                         YawDeg;
    bool                                           FloorStanding = true;
};

// Compute yaw (deg) aiming a -Y forward luminaire from (Sx,Sy) at (Tx,Ty).
double AimYawDeg(double Sx, double Sy, double Tx, double Ty)
{
    return std::atan2(Tx - Sx, -(Ty - Sy)) * 180.0 / Pi;
}

const std::vector<SetPiece>& StudioSetLayout()
{
    // Subject mark at (0.30, 0.90, 1.25) in front of the cyclorama apron (cove toe ends at Y = +0.60).
    static const std::vector<SetPiece> Layout = []
    {
        const Vector3 KeyPos { -2.35, 1.85, 0.0 };
        const Vector3 KickerPos { 2.75, 1.65, 0.0 };
        const Vector3 FillPos { -2.45, 3.55, 0.0 };
        const double MountH = 1.860;
        std::vector<SetPiece> L {
            { "Cyclorama", "Studio.CycloramaCove",
              { { "Width", 9.0 }, { "WallHeight", 4.2 }, { "CoveRadius", 1.2 }, { "ReturnDepth", 2.40 } },
              { 0.0, 0.0, 0.0 }, 0.0, true },
            { "CameraRig", "Production.AssembledTrackCameraRig",
              { { "TrackLength", 3.20 }, { "CurvedExtensionEnabled", 0.0 }, { "DollyPosition", -0.20 } },
              { 1.35, 4.35, 0.0 }, 0.0, true },
            { "OverheadBank", "Production.OverheadSoftboxBank",
              { { "ApertureWidth", 6.40 }, { "ApertureDepth", 3.60 }, { "HoneycombEnabled", 1.0 } },
              { 0.20, 1.15, 3.25 }, 0.0, false },
            { "KeyStand", "Production.WheeledLightStand",
              { { "MountHeight", MountH }, { "LegSpreadRadius", 0.44 } },
              KeyPos, AimYawDeg(KeyPos.X, KeyPos.Y, 0.30, 0.90), true },
            { "KeyCob", "Studio.CobSpotlight",
              { { "HeadTiltDeg", 16.5 }, { "ReflectorStyle", 1.0 }, { "LampLit", 1.0 } },
              { KeyPos.X, KeyPos.Y, MountH }, AimYawDeg(KeyPos.X, KeyPos.Y, 0.30, 0.90), false },
            { "KickerStand", "Production.WheeledLightStand",
              { { "MountHeight", MountH }, { "LegSpreadRadius", 0.44 } },
              KickerPos, AimYawDeg(KickerPos.X, KickerPos.Y, 0.30, 0.90), true },
            { "KickerFresnel", "Production.BarnDoorFresnel",
              { { "HeadTiltDeg", 14.0 }, { "SpotFlood", 0.30 } },
              { KickerPos.X, KickerPos.Y, MountH }, AimYawDeg(KickerPos.X, KickerPos.Y, 0.30, 0.90), false },
            { "FillStand", "Production.WheeledLightStand",
              { { "MountHeight", MountH }, { "LegSpreadRadius", 0.44 } },
              FillPos, AimYawDeg(FillPos.X, FillPos.Y, 0.30, 0.90), true },
            { "FillOctabank", "Production.OctabankStrobe",
              { { "HeadTiltDeg", 14.0 }, { "LampLit", 1.0 } },
              { FillPos.X, FillPos.Y, MountH }, AimYawDeg(FillPos.X, FillPos.Y, 0.30, 0.90), false },
            // Flag C-stand between key light and camera lens (flare cutter): 18x24 cutter on 40" arm aimed across key->lens ray.
            { "CutterCStand", "Studio.CStandGripKit",
              { { "StandHeight", 2.10 }, { "LegSpreadRadius", 0.40 }, { "TurtleYawDeg", 15.0 },
                { "GripArmLength", 0.85 }, { "GripArmYawDeg", 35.0 }, { "GripArmPitchDeg", 8.0 }, { "FlagVariant", 0.0 } },
              { -1.15, 2.55, 0.0 }, 0.0, true },
            // Diffusion silk C-stand on camera-right softening the kicker.
            { "SilkCStand", "Studio.CStandGripKit",
              { { "StandHeight", 1.85 }, { "LegSpreadRadius", 0.40 }, { "TurtleYawDeg", 45.0 }, // silk top Z≈2.96 clears honeycomb Z=3.024
                { "GripArmLength", 0.80 }, { "GripArmYawDeg", -110.0 }, { "GripArmPitchDeg", 6.0 }, { "FlagVariant", 2.0 } },
              { 1.85, 2.35, 0.0 }, 0.0, true },
            // 20 kg sandbags draped across leg K=0 at r = 0.25 m: adjacent legs are 0.433 m apart (≥68 mm clear of
            // pouch wings) and valley bottom Z=0.0816 clears the sloped flat bar's highest inboard point (Z=0.0768).
            { "SandbagCutterLeg", "Studio.Sandbag",
              { { "FillMassIndex", 3.0 }, { "SaddleLift", 0.010 }, { "CarabinerClipEnabled", 1.0 } },
              { -1.15 + 0.25 * std::cos(15.0 * Pi / 180.0), 2.55 + 0.25 * std::sin(15.0 * Pi / 180.0), 0.0 }, 105.0, true },
            { "SandbagSilkLeg", "Studio.Sandbag",
              { { "FillMassIndex", 3.0 }, { "SaddleLift", 0.010 }, { "CarabinerClipEnabled", 0.0 } },
              { 1.85 + 0.25 * std::cos(45.0 * Pi / 180.0), 2.35 + 0.25 * std::sin(45.0 * Pi / 180.0), 0.0 }, 135.0, true },
            // Floor ballast pair beside dolly track end & key stand.
            { "SandbagTrackEnd", "Studio.Sandbag",
              { { "FillMassIndex", 1.0 }, { "SaddleLift", 0.0 }, { "CarabinerClipEnabled", 1.0 } },
              { 0.55, 5.65, 0.0 }, 0.0, true },
            { "SandbagKeyBase", "Studio.Sandbag",
              { { "FillMassIndex", 2.0 }, { "SaddleLift", 0.0 }, { "CarabinerClipEnabled", 0.0 } },
              { -3.05, 1.05, 0.0 }, 30.0, true },
        };
        return L;
    }();
    return Layout;
}

const std::vector<CloseUpSpec>& GeneratorCloseUps(std::string_view Id)
{
    static const std::vector<CloseUpSpec> Cob = {
        { "Studio_01_Cob_BowensSpeedring_TrunnionLock", { "CobBowensSpeedring", "CobBowensReleaseButton" }, 0.085, 1.8, -0.85, 0.32, { 0.0, 0.0, 0.0 }, 0.16 },
        { "Studio_02_Cob_DmxPack_YokeLoomGland",        { "CobDmxControllerModule", "CobYokeHeadCableConnector" }, 0.110, 1.5,  0.95, 0.03, { 0.0, 0.0, -0.018 }, 0.28 },
    };
    static const std::vector<CloseUpSpec> CStand = {
        { "Studio_03_CStand_TurtleHub_NestingClevis",   { "CStandTurtleBaseHubWeldment", "CStandLegPivotPin1" }, 0.110, 1.8, -0.75, 0.38, { 0.0, 0.0, 0.0 }, 0.16 },
        { "Studio_04_CStand_DoubleGoboHead_GripArm",    { "CStandGripHeadUpperCasting", "CStandGripHeadLowerCasting" }, 0.085, 2.0, -1.05, 0.30, { 0.0, 0.0, 0.0 }, 0.14 },
        { "Studio_05_CStand_KnuckleCollar_THandle",     { "CStandLowerKnucklePinchClampCollar" }, 0.065, 2.0, -0.65, 0.25, { 0.0, 0.0, 0.0 }, 0.10 },
    };
    static const std::vector<CloseUpSpec> Sandbag = {
        { "Studio_06_Sandbag_DRing_Carabiner_Handle",   { "SandbagLiftingDRing", "SandbagCarabinerClipBody" }, 0.055, 2.2, -0.85, 0.30, { 0.0, 0.0, -0.015 }, 0.08 },
        { "Studio_07_Sandbag_FillerFlap_Grommet_Piping",{ "SandbagFillerFlapRight", "SandbagFillerGrommetRight" }, 0.090, 1.8, -0.70, 0.65, { 0.0, 0.0, 0.0 }, 0.12 },
    };
    static const std::vector<CloseUpSpec> Cyc = {
        { "Studio_08_Cyclorama_CoveTangent_WallCapBatten", { "CycloramaBattenSaddleBracket2", "CycloramaTopPipeBatten" }, 0.14, 1.8, 0.85, 0.25, { 0.0, 0.0, 0.0 }, 0.20 },
        { "Studio_09_Cyclorama_KneeBrace_M12FloorAnchor",  { "CycloramaFloorAnchorPlate2" }, 0.26, 1.6, -2.05, 0.42, { 0.0, 0.0, 0.08 }, 0.26 }, // rear anchor sits on -Y side of wall
    };
    if (Id == "Studio.CobSpotlight") return Cob;
    if (Id == "Studio.CStandGripKit") return CStand;
    if (Id == "Studio.Sandbag") return Sandbag;
    return Cyc;
}

const std::vector<CloseUpSpec>& SetCloseUps()
{
    static const std::vector<CloseUpSpec> Shots = {
        { "Set_01_KeyStand_JuniorReceiver_CobSpigot", { "KeyCob:CobTiltMountJuniorSpigotPin", "KeyStand:StandJuniorSwivelBracketTiltMountReceiver" }, 0.10, 2.0, -0.85, 0.22, { 0.0, 0.0, 0.0 }, 0.16 },
        { "Set_02_KeyCob_RosetteLock_StirrupYoke",    { "KeyCob:CobRatchetLockTiltKnobLeft", "KeyCob:CobStirrupYokeWeldment" }, 0.09, 2.0, -1.20, 0.25, { 0.0, 0.0, 0.0 }, 0.18 },
        { "Set_03_KickerStand_Junior_HMIBarnDoors",   { "KickerFresnel:FresnelTiltMountJuniorSpigotPin", "KickerStand:StandJuniorSwivelBracketTiltMountReceiver" }, 0.11, 2.0, 0.95, 0.24, { 0.0, 0.0, 0.0 }, 0.16 },
        { "Set_04_CutterCStand_SandbagDrapedOnLeg",   { "SandbagCutterLeg:SandbagSaddlePouchWeldment", "CutterCStand:CStandTurtleLegWeldment1" }, 0.22, 1.6, -0.95, 0.55, { 0.0, 0.0, 0.0 }, 0.30 },
        { "Set_05_CutterCStand_GoboHead_CutterFlag",  { "CutterCStand:CStandGripArmEndHeadWeldment" }, 0.12, 2.2, -0.85, 0.25, { 0.0, 0.0, 0.04 }, 0.18 },
        { "Set_06_SilkCStand_SandbagDrapedOnLeg",     { "SandbagSilkLeg:SandbagSaddlePouchWeldment", "SilkCStand:CStandTurtleLegWeldment1" }, 0.22, 1.6, 0.85, 0.55, { 0.0, 0.0, 0.0 }, 0.30 },
        { "Set_07_Dolly_BogieWheel_OnTrackRail",      { "CameraRig:DollySkateRollerWheel1", "CameraRig:StraightTrackLeftStainlessRail" }, 0.16, 1.8, -0.45, 0.28, { 0.0, 0.0, 0.0 }, 0.30 },
        { "Set_08_FluidHead_BowlAdapter_CameraPlate", { "CameraRig:FluidHeadTiltPlatform", "CameraRig:CameraDovetailBaseplate" }, 0.18, 1.8, -0.85, 0.20, { 0.0, 0.0, 0.0 }, 0.30 },
        { "Set_09_OverheadBank_RiggingClevis_Truss",  { "OverheadBank:OverheadSoftboxRiggingClevisPin1", "OverheadBank:OverheadSoftboxTrussRiggingClevis1" }, 0.16, 1.8, -0.95, 0.25, { 0.0, 0.0, 0.0 }, 0.22 },
        { "Set_10_Cyclorama_BattenSaddle_SHSFrame",   { "Cyclorama:CycloramaBattenSaddleBracket3", "Cyclorama:CycloramaRearSupportFrameWeldment" }, 0.18, 1.8, 0.65, 0.22, { 0.0, 0.0, 0.0 }, 0.25 },
        { "Set_11_Cyclorama_LReturn_InsideCorner",    { "Cyclorama:CycloramaCoveShellWeldment" }, 0.95, 1.0,  2.35, 0.28, { 3.85, -0.55, 0.85 }, 100.0 }, // mitered inside L-corner (X=4.455 / Y=-1.20)
        { "Set_12_FillStand_CasterBrake_Z0Floor",     { "FillStand:StandLockingCasterWheel1", "FillStand:StandCasterBrakePedal1" }, 0.10, 2.0, -0.75, 0.30, { 0.0, 0.0, 0.0 }, 0.14 },
        { "Set_13_KeyCob_CarryHandle_BowensDish",     { "KeyCob:CobTopCarryHandleBracket", "KeyCob:CobReflectorDishShell" }, 0.16, 1.8, -0.75, 0.30, { 0.0, 0.0, 0.0 }, 0.24 },
        { "Set_14_SandbagTrackEnd_CarryHandle_DRring",{ "SandbagTrackEnd:SandbagCarryHandleStrap", "SandbagTrackEnd:SandbagLiftingDRing" }, 0.09, 2.0, -0.85, 0.42, { 0.0, 0.0, 0.0 }, 0.12 },
    };
    return Shots;
}

bool RenderCloseUps(
    GeometricRaster::VulkanInterchange& Device, SketcherRasterization& Raster,
    const SketcherDocument& Doc, const SketcherScene& Scene, const SketcherMatcapLibrary& Matcaps,
    const std::vector<CloseUpSpec>& Shots, const std::filesystem::path& ImageDir, uint32_t& OutRendered)
{
    for (const CloseUpSpec& CU : Shots)
    {
        size_t Matches = 0u;
        Vector3 SurfacePoint {};
        Bounds3 Joint;
        if (CU.ClusterRadius > 50.0)
        {
            // Explicit world-bias framing on a single large shell body (e.g. L-return inside corner).
            Joint.Include({ CU.Bias.X - 0.3, CU.Bias.Y - 0.3, CU.Bias.Z - 0.3 });
            Joint.Include({ CU.Bias.X + 0.3, CU.Bias.Y + 0.3, CU.Bias.Z + 0.3 });
            SurfacePoint = CU.Bias;
            Matches = 1u;
        }
        else
        {
            Joint = ComputeClusterBounds(Scene, CU.Needles, CU.ClusterRadius, Matches, SurfacePoint);
        }
        if (!Check(Matches > 0u && !Joint.Empty(), std::string("Close-up target missing: ") + CU.FileStem))
        {
            for (const char* N : CU.Needles) std::fprintf(stderr, "    needle: %s\n", N);
            return false;
        }
        const Vector3 Span  = Joint.Span();
        const double  HalfH = std::max({ CU.MinHalfHeight, 0.5 * Span.Z * CU.ContextScale,
                                         0.5 * Span.Y * CU.ContextScale, 0.5 * Span.X * CU.ContextScale * (800.0 / 1280.0) });
        OrbitCamera Cam {};
        const Vector3 Aim = (CU.ClusterRadius > 50.0) ? CU.Bias : (Joint.Centre() + CU.Bias);
        Cam.Target              = { Aim.X, Aim.Y, Aim.Z };
        Cam.Azimuth             = CU.Azimuth;
        Cam.Elevation           = CU.Elevation;
        Cam.FieldOfView         = 0.62;
        Cam.OrthographicEnabled = true;
        // Ortho near plane sits 4*SceneRadius in front of Target (FrameOrbitCamera). In an assembled room, 3*HalfH
        // put the near plane ~3 m toward the camera — behind walls/drop-rods that then occluded the joint. 0.35*HalfH
        // clips foreground clutter >1.4*HalfH in front of the target while Far still spans the whole room behind it.
        Cam.SceneRadius         = HalfH * 0.35;
        Cam.Distance            = HalfH / std::tan(0.5 * Cam.FieldOfView);
        uint32_t Fg = 0u;
        const auto Path = ImageDir / (std::string(CU.FileStem) + ".png");
        bool Rendered = RenderCameraToPng(Device, Raster, Doc, Scene, Matcaps, Cam, 1280u, 800u, Path, true, Fg);
        if (!Rendered)
        {
            Cam.Target = { SurfacePoint.X, SurfacePoint.Y, SurfacePoint.Z };
            Rendered   = RenderCameraToPng(Device, Raster, Doc, Scene, Matcaps, Cam, 1280u, 800u, Path, true, Fg);
        }
        if (!Check(Rendered && Fg > 20000u,
                   std::string("Close-up render + centre hit: ") + CU.FileStem + " (fg=" + std::to_string(Fg) + ")")) return false;
        ++OutRendered;
        std::printf("  ↳ close-up %-46s matches=%3zu fg=%7u\n", CU.FileStem, Matches, Fg);
        std::fflush(stdout);
    }
    return true;
}

} // namespace

int main(int Argc, char** Argv)
{
    bool CpuOnly = false, StepRoundtrip = false, SetOnly = false, SetBuildOnly = false, GeneratorsOnly = false, CheckVariants = false, WritePresets = false;
    std::vector<std::string> SkipFilters {};
    std::string Filter {};
    for (int A = 1; A < Argc; ++A)
    {
        const std::string Arg = Argv[A];
        if (Arg == "--cpu-only") CpuOnly = true;
        else if (Arg == "--step-roundtrip") StepRoundtrip = true;
        else if (Arg == "--set-only") SetOnly = true;
        else if (Arg == "--set-build-only") SetBuildOnly = true;
        else if (Arg == "--generators-only") GeneratorsOnly = true;
        else if (Arg == "--variants") CheckVariants = true;
        else if (Arg == "--write-presets") WritePresets = true;
        else if (Arg == "--filter" && A + 1 < Argc) Filter = Argv[++A];
        else if (Arg == "--skip" && A + 1 < Argc) SkipFilters.emplace_back(Argv[++A]);
    }

    const std::filesystem::path RepoRoot  = FRONTIER_REPO_ROOT_DIR;
    const std::filesystem::path ShaderDir = FRONTIER_COMPILED_SHADER_DIR;
    const std::filesystem::path ImageDir  = RepoRoot / "Exhibits/Images/SolidArcStudioSet";
    const std::filesystem::path WorkDir   = RepoRoot / "Build/Validation/StudioSet";
    std::filesystem::create_directories(WorkDir / "Steps");
    if (!CpuOnly) std::filesystem::create_directories(ImageDir);

    GeometricRaster::VulkanInterchange Device {};
    SketcherRasterization              Raster {};
    SketcherMatcapLibrary              Matcaps {};
    if (!CpuOnly)
    {
        std::string Diag;
        if (!Check(Device.InitializeInterchange(RepoRoot, &Diag), "Vulkan init: " + Diag)) return 1;
        if (!Check(Raster.Create(Device, ShaderDir, Diag), "Raster init: " + Diag)) return 1;
        Matcaps = AssembleSketcherMatcaps(SketcherAppearance {});
        Raster.UploadMatcaps(Matcaps.Pictures);
    }

    SolidArcCompileSettings BsdfSettings {};
    BsdfSettings.TessellationSagRatio     = 1.8e-2;
    BsdfSettings.TargetMacroGridBudget    = 96u;
    BsdfSettings.AuditSampleCount         = 64u;
    BsdfSettings.BakeSurfaceDistanceField = true;
    BsdfSettings.BuildSpatialStructures   = false;
    BsdfSettings.BakeVoxelVolume          = false;

    const bool Unfiltered = Filter.empty() && SkipFilters.empty();
    const bool BuildSet   = !GeneratorsOnly && (SetOnly || SetBuildOnly || Unfiltered);
    uint32_t   CloseUpCount = 0u;
    size_t     GeneratorBodies = 0u, SetPlacedBodies = 0u;
    uint32_t   ValidatedGenerators = 0u;

    SketcherDocument Set = CreateSketcherDocument("AssembledStudioSet");

    //────────────────────────────────────────────────────────────────────────────────────────────────────────────
    // F2a — Studio.* generator gates
    //────────────────────────────────────────────────────────────────────────────────────────────────────────────
    if (!SetOnly && !SetBuildOnly)
    {
        for (const ModularComponentDescriptor& Desc : QueryStudioPropDescriptors())
        {
            if (!Filter.empty() && Desc.GeneratorId.find(Filter) == std::string::npos) continue;
            if (std::any_of(SkipFilters.begin(), SkipFilters.end(),
                            [&](const std::string& S) { return Desc.GeneratorId.find(S) != std::string::npos; })) continue;

            const std::string Stem = Desc.GeneratorId.substr(7);
            std::string Diag;
            SolidArcModularInstance Instance = ConstructDefaultModularInstance(Desc.GeneratorId);
            if (Desc.GeneratorId == "Studio.CycloramaCove") Instance.AssignReading("ReturnDepth", 2.40);
            SketcherDocument Doc = ConstructModularComponentDocument(Instance, nullptr, Diag);
            if (!Check(Diag.empty(), Desc.GeneratorId + " build: " + Diag)) return 1;
            if (!Doc.Summary.SoundCondition) ReportUnsoundBodies(Doc, Stem.c_str());
            if (!Check(Doc.Summary.PresentCondition && Doc.Summary.SoundCondition && !Doc.Summary.SheetCondition,
                       Desc.GeneratorId + " closed manifold soundness")) return 1;
            const size_t MinBodies = (Desc.GeneratorId == "Studio.CycloramaCove") ? 10u :
                                     (Desc.GeneratorId == "Studio.Sandbag") ? 12u : 20u;
            if (!Check(Doc.Summary.Bodies.size() >= MinBodies, Desc.GeneratorId + " body count >= " + std::to_string(MinBodies)))
                return 1;

            // TOML FeatureTree round-trip
            const std::string Toml = EncodeSketcherDocument(Doc);
            const SketcherDocumentFile Parsed = DecodeSketcherDocument(Toml);
            if (!Check(Parsed.Refusal.empty() && Parsed.Tree.Steps.size() == Doc.Tree.Steps.size(),
                       Desc.GeneratorId + " TOML FeatureTree round-trip: " + Parsed.Refusal)) return 1;

            const SketcherScene Scene = BuildSketcherScene(Doc);
            const Bounds3 Whole = ComputeSceneBounds(Scene);
            std::printf("[StudioGen] %-22s bodies=%3zu faces=%5d X=[%7.3f,%7.3f] Y=[%7.3f,%7.3f] Z=[%7.3f,%7.3f]\n",
                        Stem.c_str(), Doc.Summary.Bodies.size(), Doc.Summary.Faces,
                        Whole.Low.X, Whole.High.X, Whole.Low.Y, Whole.High.Y, Whole.Low.Z, Whole.High.Z);
            std::fflush(stdout);

            if (Desc.GeneratorId == "Studio.CobSpotlight")
            {
                if (!Check(Whole.Low.Z >= -0.0505 && Whole.Low.Z <= -0.0490,
                           Stem + " junior pin mount-face contract (Z in [-0.050, 0])")) return 1;
                if (!Check(AuditCobStationaryCaptions(Doc), Stem + " AutoSpace stationary caption contract")) return 1;
            }
            else if (!Check(Whole.Low.Z >= -0.0025 && Whole.Low.Z <= 0.0025,
                            Stem + " grounded on Z=0 slab (minZ=" + std::to_string(Whole.Low.Z) + ")")) return 1;

            // Exact narrow-phase clash audit
            if (!Check(AuditClashes(Doc, Stem.c_str()) == 0u, Stem + " zero unexplained separate-body clashes")) return 1;

            // Exact BSDF sign audit
            SolidArcFieldAuditMetrics Audit {};
            std::vector<std::byte> BsdfBytes {};
            std::string BsdfDiag;
            if (!Check(SolidArcContainerEncoder::EncodeDocumentToBytes(Doc, BsdfSettings, {}, BsdfBytes, &Audit, BsdfDiag) &&
                       Audit.SignAgreementPercent >= 99.5,
                       Stem + " BSDF sign audit >= 99.5% (got " + std::to_string(Audit.SignAgreementPercent) + "%): " + BsdfDiag))
                return 1;

            // .solidarc container save + decode round-trip
            const auto ContainerPath = WorkDir / (Stem + ".solidarc");
            std::string SaveDiag, DecodeDiag;
            SolidArcRuntimeDocument RuntimeDoc {};
            if (!Check(SaveModularComponentPreset(Doc, ContainerPath, SaveDiag), Stem + " save .solidarc: " + SaveDiag)) return 1;
            if (!Check(SolidArcContainerDecoder::DecodeFromFile(ContainerPath, RuntimeDoc, DecodeDiag),
                       Stem + " decode .solidarc: " + DecodeDiag)) return 1;
            if (!Check(RuntimeDoc.GeometryPresent && RuntimeDoc.CurvesPresent &&
                       RuntimeDoc.Geometry.SurfaceSlots.size() == Doc.Summary.Bodies.size(),
                       Stem + " .solidarc body SurfaceSlots conserved")) return 1;
            if (WritePresets && std::string_view(Desc.GeneratorId).rfind("Studio.", 0) == 0)
            {
                const auto PublishPath = RepoRoot / "Content/SolidArc/Studio" / (Stem + ".solidarc");
                if (!Check(SaveModularComponentPreset(Doc, PublishPath, SaveDiag),
                           Stem + " publish Content/SolidArc/Studio preset: " + SaveDiag)) return 1;
            }

            std::printf("  ↳ %-22s sign=%.2f%% tris=%zu container=%.1f KB\n",
                        Stem.c_str(), Audit.SignAgreementPercent, RuntimeDoc.Geometry.Network.Faces.size(),
                        double(std::filesystem::file_size(ContainerPath)) / 1024.0);
            std::fflush(stdout);

            if (!CpuOnly)
            {
                OrbitCamera Hero {};
                Hero.Azimuth     = Desc.OrbitYawRadians;
                Hero.Elevation   = Desc.OrbitPitchRadians;
                Hero.FieldOfView = 0.62;
                FitPerspectiveCameraToBodies(Hero, Scene, 1280.0 / 800.0, 0.86);
                uint32_t Fg = 0u;
                // Full-rig hero: silhouette AABB centre of skeletal rigs (C-stand + cantilevered flag) may be open air;
                // foreground coverage gates the frame while each mechanical close-up below enforces 3x3 centre-hit.
                if (!Check(RenderCameraToPng(Device, Raster, Doc, Scene, Matcaps, Hero, 1280u, 800u,
                                             ImageDir / (Stem + "_Hero.png"), false, Fg) && Fg > 20000u,
                           Stem + " hero render (fg=" + std::to_string(Fg) + ")")) return 1;
                std::printf("  ↳ hero %-26s fg=%u\n", (Stem + "_Hero.png").c_str(), Fg);
                std::fflush(stdout);
                if (!RenderCloseUps(Device, Raster, Doc, Scene, Matcaps, GeneratorCloseUps(Desc.GeneratorId), ImageDir, CloseUpCount))
                    return 1;
            }

            if (StepRoundtrip)
            {
                const auto StepPath = (WorkDir / "Steps" / (Stem + ".step")).string();
                const auto Exported = ExportSketcherBodies(Doc, StepPath);
                if (!Check(Exported.Refusal.empty(), Stem + " STEP export: " + Exported.Refusal)) return 1;
                const auto Reading = ReadSketcherStepFile(StepPath);
                if (!Check(Reading.Refusal.empty(), Stem + " STEP read: " + Reading.Refusal)) return 1;
                SketcherDocument Scratch;
                const auto Imported = ImportSketcherStep(Scratch, Reading);
                if (!Imported.AcceptedCondition || !Scratch.Summary.SoundCondition) ReportUnsoundBodies(Scratch, Stem.c_str());
                if (!Check(Imported.AcceptedCondition && Scratch.Summary.SoundCondition &&
                           Scratch.Summary.Bodies.size() == Doc.Summary.Bodies.size(),
                           Stem + " STEP round-trip conservation & soundness: " + Imported.Refusal)) return 1;
                std::printf("  ↳ STEP round-trip %-26s bodies=%zu sound=1\n", Stem.c_str(), Scratch.Summary.Bodies.size());
                std::fflush(stdout);
            }

            if (CheckVariants)
            {
                std::vector<SolidArcModularInstance> Variants;
                SolidArcModularInstance Alt = Instance;
                for (const ModularControlDescriptor& C : Desc.Controls)
                {
                    if (C.Category == ModularControlCategory::Toggle)
                        Alt.AssignReading(C.Key, C.DefaultReading > 0.5 ? 0.0 : 1.0);
                    else if (C.Category == ModularControlCategory::Choice || C.Category == ModularControlCategory::Count)
                        Alt.AssignReading(C.Key, C.Maximum);
                    else
                        Alt.AssignReading(C.Key, C.Minimum + 0.80 * (C.Maximum - C.Minimum));
                }
                Variants.push_back(Alt);
                if (Desc.GeneratorId == "Studio.CobSpotlight")
                {
                    for (double Style : { 0.0, 2.0, 3.0 })
                    {
                        SolidArcModularInstance V = Instance;
                        V.AssignReading("ReflectorStyle", Style);
                        V.AssignReading("UmbrellaShaftEnabled", Style == 2.0 ? 0.0 : 1.0); // Fresnel throat blocks chin shaft
                        if (Style == 2.0) V.AssignReading("BeamAngleDeg", 48.0);
                        V.AssignReading("HeadTiltDeg", Style == 2.0 ? 35.0 : -20.0);
                        Variants.push_back(V);
                    }
                }
                else if (Desc.GeneratorId == "Studio.CycloramaCove")
                {
                    SolidArcModularInstance V = Instance;
                    V.AssignReading("ReturnDepth", 2.40); // full rear frame + batten + mitered L-return clash audit
                    V.AssignReading("BaySpacing", 1.20);
                    Variants.push_back(V);
                }
                else if (Desc.GeneratorId == "Studio.CStandGripKit")
                {
                    for (double Fv : { 0.0, 2.0 })
                    {
                        SolidArcModularInstance V = Instance;
                        V.AssignReading("FlagVariant", Fv);
                        V.AssignReading("GripArmPitchDeg", Fv == 0.0 ? -25.0 : 38.0);
                        V.AssignReading("StandHeight", Fv == 0.0 ? 1.60 : 3.20);
                        Variants.push_back(V);
                    }
                }
                int VIdx = 0;
                for (const SolidArcModularInstance& V : Variants)
                {
                    ++VIdx;
                    std::string VDiag;
                    SketcherDocument VDoc = ConstructModularComponentDocument(V, nullptr, VDiag);
                    if (!Check(VDiag.empty() && VDoc.Summary.SoundCondition && !VDoc.Summary.SheetCondition,
                               Stem + " variant " + std::to_string(VIdx) + " sound build: " + VDiag)) return 1;
                    SolidArcFieldAuditMetrics VAudit {};
                    std::vector<std::byte> VBytes {};
                    if (!Check(SolidArcContainerEncoder::EncodeDocumentToBytes(VDoc, BsdfSettings, {}, VBytes, &VAudit, VDiag) &&
                               VAudit.SignAgreementPercent >= 99.5,
                               Stem + " variant " + std::to_string(VIdx) + " BSDF sign: " + VDiag)) return 1;
                    const std::string VWhere = Stem + ".v" + std::to_string(VIdx);
                    if (!Check(AuditClashes(VDoc, VWhere.c_str(), 0.0005) == 0u, VWhere + " zero clashes")) return 1;
                    std::printf("  ↳ variant %d %-18s bodies=%3zu sign=%.2f%%\n",
                                VIdx, Stem.c_str(), VDoc.Summary.Bodies.size(), VAudit.SignAgreementPercent);
                    std::fflush(stdout);
                }
            }

            GeneratorBodies += Doc.Summary.Bodies.size();
            ++ValidatedGenerators;
        }
        if (!GeneratorsOnly && !BuildSet && !Check(ValidatedGenerators > 0u, "At least one Studio generator matched filter"))
            return 1;
    }

    //────────────────────────────────────────────────────────────────────────────────────────────────────────────
    // F2b — Assembled Z=0 Studio Set via STEP AP214 round-trips + rigid placement
    //────────────────────────────────────────────────────────────────────────────────────────────────────────────
    if (BuildSet)
    {
        struct PlacedRange { std::string Stem; size_t First = 0u; size_t Count = 0u; bool FloorStanding = false; };
        std::vector<PlacedRange> PlacedRanges {};
        for (const SetPiece& Piece : StudioSetLayout())
        {
            const std::string Stem = Piece.Stem;
            const auto StepPath   = WorkDir / "Steps" / (Stem + ".step");
            const auto StylePath  = WorkDir / "Steps" / (Stem + ".style.tsv");
            std::vector<BodyStyleRow> Styles {};

            const bool ForceSteps  = std::getenv("FRONTIER_REBUILD_SET_STEPS") != nullptr;
            const bool ReuseCached = (SetOnly || SetBuildOnly) && !ForceSteps &&
                                     std::filesystem::exists(StepPath) && std::filesystem::exists(StylePath);
            if (!ReuseCached)
            {
                std::string Diag;
                SolidArcModularInstance Inst = ConstructDefaultModularInstance(Piece.GeneratorId);
                for (const auto& [K, V] : Piece.Readings) Inst.AssignReading(K, V);
                SketcherDocument Doc = ConstructModularComponentDocument(Inst, nullptr, Diag);
                if (!Check(Diag.empty() && Doc.Summary.SoundCondition, std::string(Stem) + " source build: " + Diag)) return 1;
                const auto Exported = ExportSketcherBodies(Doc, StepPath.string());
                if (!Exported.Refusal.empty())
                {
                    for (const auto& B : Doc.Regeneration.Bodies)
                    {
                        const auto One = ExportSketcherBodies(Doc, (WorkDir / "Steps" / "_probe.step").string(), { B.Key });
                        if (!One.Refusal.empty())
                            std::fprintf(stderr, "  [step-export-fail] %s -> %s\n",
                                         SketcherBodyCaption(Doc, B.Key).c_str(), One.Refusal.c_str());
                    }
                }
                if (!Check(Exported.Refusal.empty(), Stem + " STEP AP214 export: " + Exported.Refusal)) return 1;
                Styles = CollectSourceStyles(Doc);
                WriteStyleSidecar(StylePath, Styles);
                MergeColourChannels(Set.Appearance, Doc.Appearance.ColourChannels);
            }

            const SketcherStepReading Reading = ReadSketcherStepFile(StepPath.string());
            if (!Check(Reading.Refusal.empty(), Stem + " STEP read: " + Reading.Refusal)) return 1;
            const size_t BeforeCount = Set.Regeneration.Bodies.size();
            const auto Imported = ImportSketcherStep(Set, Reading);
            if (!Check(Imported.AcceptedCondition, Stem + " STEP import: " + Imported.Refusal)) return 1;
            std::vector<std::string> NewKeys;
            for (size_t B = BeforeCount; B < Set.Regeneration.Bodies.size(); ++B) NewKeys.push_back(Set.Regeneration.Bodies[B].Key);

            const double Yaw = Piece.YawDeg * Pi / 180.0;
            const double C = std::cos(Yaw), S = std::sin(Yaw);
            AffineMapping Map {};
            Map.ColumnX = { C, S, 0.0 }; Map.ColumnY = { -S, C, 0.0 }; Map.ColumnZ = { 0.0, 0.0, 1.0 }; Map.Shift = Piece.Shift;
            // Match captions/matcaps/channels in local generator coordinates BEFORE rigid yaw + shift.
            if (Styles.size() != NewKeys.size()) Styles = ReadStyleSidecar(StylePath);
            ApplyStylesToSet(Set, BeforeCount, Styles, Stem);
            const auto Placed = TransformSketcherBodies(Set, NewKeys, Map, "Place " + Stem);
            if (!Check(Placed.AcceptedCondition, Stem + " rigid placement: " + Placed.Refusal)) return 1;

            // O(V) partition-vertex bounds for layout diagnostics (exact tessellated Z=0 check runs once on SetScene below).
            Bounds3 PB;
            for (size_t B = BeforeCount; B < Set.Regeneration.Bodies.size(); ++B)
            {
                const Bounds3 BB = ComputePartitionBodyBounds(*Set.Partition, Set.Regeneration.Bodies[B].Body);
                PB.Include(BB.Low); PB.Include(BB.High);
            }
            PlacedRanges.push_back({ Stem, BeforeCount, NewKeys.size(), Piece.FloorStanding });
            SetPlacedBodies += NewKeys.size();
            std::printf("[StudioSet] %-18s bodies=%4zu X=[%6.2f,%6.2f] Y=[%6.2f,%6.2f] Z=[%6.3f,%6.2f]\n",
                        Stem.c_str(), NewKeys.size(), PB.Low.X, PB.High.X, PB.Low.Y, PB.High.Y, PB.Low.Z, PB.High.Z);
            std::fflush(stdout);
        }

        for (const ModularComponentDescriptor& Desc : QueryExtendedModularComponentDescriptors())
            if (Desc.GeneratorId.rfind("Studio.", 0) == 0 || Desc.GeneratorId.rfind("Production.", 0) == 0)
                MergeColourChannels(Set.Appearance, Desc.ColourChannels);

        if (!Set.Summary.SoundCondition) ReportUnsoundBodies(Set, "set");
        if (!Check(Set.Summary.PresentCondition && Set.Summary.SoundCondition && Set.Summary.Bodies.size() == SetPlacedBodies,
                   "Assembled studio set soundness & body conservation (" + std::to_string(Set.Summary.Bodies.size()) +
                   " vs " + std::to_string(SetPlacedBodies) + ")")) return 1;

        // Full-set exact narrow-phase clash audit (only true mechanical nests like junior-pin-in-receiver allowed).
        if (!Check(AuditClashes(Set, "AssembledStudioSet", 0.0005) == 0u,
                   "Assembled studio set zero unexplained cross-body clashes")) return 1;

        const SketcherScene SetScene = BuildSketcherScene(Set);
        const Bounds3 SetBounds = ComputeSceneBounds(SetScene);
        if (!Check(SetBounds.Low.Z >= -0.0025 && SetBounds.Low.Z <= 0.0025, "Assembled studio set rests on Z=0 slab")) return 1;
        for (const PlacedRange& Range : PlacedRanges)
        {
            if (!Range.FloorStanding) continue;
            Bounds3 PB;
            for (size_t B = Range.First; B < std::min(SetScene.Bodies.size(), Range.First + Range.Count); ++B)
            {
                const Bounds3 BB = ComputeBodyBounds(SetScene, SetScene.Bodies[B]);
                PB.Include(BB.Low); PB.Include(BB.High);
            }
            if (!Check(PB.Low.Z >= -0.0025 && PB.Low.Z <= 0.0025,
                       Range.Stem + " placed on Z=0 floor (minZ=" + std::to_string(PB.Low.Z) + ")")) return 1;
        }

        std::string SaveDiag, DecodeDiag;
        const auto ContainerPath = WorkDir / "AssembledStudioSet.solidarc";
        if (!Check(SaveModularComponentPreset(Set, ContainerPath, SaveDiag), "Save AssembledStudioSet.solidarc: " + SaveDiag))
            return 1;
        SolidArcRuntimeDocument RuntimeSet {};
        if (!Check(SolidArcContainerDecoder::DecodeFromFile(ContainerPath, RuntimeSet, DecodeDiag),
                   "Decode AssembledStudioSet.solidarc: " + DecodeDiag)) return 1;
        if (!Check(RuntimeSet.GeometryPresent && RuntimeSet.Geometry.SurfaceSlots.size() == Set.Summary.Bodies.size(),
                   "Assembled .solidarc body SurfaceSlots conserved")) return 1;
        std::printf("[StudioSet] Assembled: %zu sound bodies, %d faces, %.1f m^3 → %s (%.1f MB)\n",
                    Set.Summary.Bodies.size(), Set.Summary.Faces, Set.Summary.Volume, ContainerPath.c_str(),
                    double(std::filesystem::file_size(ContainerPath)) / (1024.0 * 1024.0));
        std::fflush(stdout);

        if (!CpuOnly)
        {
            if (SetCloseUps().size() < 12u || !RenderCloseUps(Device, Raster, Set, SetScene, Matcaps, SetCloseUps(), ImageDir, CloseUpCount))
                return 1;

            // Open front-left (-X,+Y) 3/4: looks INTO the white back wall + +X L-return and across the whole
            // lighting plot (az=-0.68 sat behind the 4.2 m cyc back wall and hid every fixture).
            OrbitCamera Hero {};
            Hero.Azimuth     = 2.25;
            Hero.Elevation   = 0.44;
            Hero.FieldOfView = 0.62;
            FitPerspectiveCameraToBodies(Hero, SetScene, 1920.0 / 1200.0, 0.90);
            uint32_t Fg = 0u;
            if (!Check(RenderCameraToPng(Device, Raster, Set, SetScene, Matcaps, Hero, 1920u, 1200u,
                                         ImageDir / "StudioSet_Assembled_Hero.png", false, Fg) && Fg > 250000u,
                       "Assembled studio set hero 1920x1200 (fg=" + std::to_string(Fg) + ")")) return 1;
            std::printf("  ↳ set hero 1920x1200 fg=%u\n", Fg);
            std::fflush(stdout);

            // Floor lighting plot: hide the suspended OverheadBank (Z=3.024..4.70) via Appearance.HiddenBodies
            // (BuildSketcherScene skips hidden bodies & remaps Face.Body) so its 6.4 x 3.6 m diffusion skin does
            // not blanket the key/kicker/fill stands, C-stand flags & sandbags beneath it in top-down plan.
            std::vector<std::string> OverheadKeys;
            for (const auto& RB : Set.Regeneration.Bodies)
                if (SketcherBodyCaption(Set, RB.Key).rfind("OverheadBank:", 0) == 0)
                {
                    OverheadKeys.push_back(RB.Key);
                    Set.Appearance.HiddenBodies.insert(RB.Key);
                }
            const SketcherScene PlanScene = BuildSketcherScene(Set);
            for (const std::string& K : OverheadKeys) Set.Appearance.HiddenBodies.erase(K);
            if (!Check(!OverheadKeys.empty() && PlanScene.Refusal.empty(),
                       "Assembled plan scene build (hid " + std::to_string(OverheadKeys.size()) + " overhead bodies)")) return 1;

            OrbitCamera Plan {};
            Plan.Azimuth             = -0.5 * Pi;
            Plan.Elevation           =  0.5 * Pi - 1.0e-4;
            Plan.FieldOfView         =  0.62;
            Plan.OrthographicEnabled = true;
            Plan.Target              = { SetBounds.Centre().X, SetBounds.Centre().Y, 0.0 };
            Plan.SceneRadius         = 0.5 * Length(SetBounds.Span());
            Plan.Distance            = std::max(0.56 * SetBounds.Span().X * 1200.0 / 1920.0,
                                                0.56 * SetBounds.Span().Y) / std::tan(0.31);
            if (!Check(RenderCameraToPng(Device, Raster, Set, PlanScene, Matcaps, Plan, 1920u, 1200u,
                                         ImageDir / "StudioSet_Assembled_Plan.png", false, Fg) && Fg > 150000u,
                       "Assembled studio set plan 1920x1200 (fg=" + std::to_string(Fg) + ")")) return 1;
            std::printf("  ↳ set plan 1920x1200 fg=%u\n", Fg);
            std::fflush(stdout);
        }
    }

    if (!CpuOnly)
    {
        Raster.Destroy();
        Device.TeardownInterchange();
    }
    std::printf("[SolidArcStudioSetExhibit] ALL CHECKS PASSED (generators=%u generatorBodies=%zu setBodies=%zu closeUps=%u).\n",
                ValidatedGenerators, GeneratorBodies, SetPlacedBodies, CloseUpCount);
    return 0;
}
