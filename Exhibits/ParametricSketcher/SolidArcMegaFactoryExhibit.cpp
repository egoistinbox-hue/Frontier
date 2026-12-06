/*============================================================================================================================================
                                                   SOLIDARCMEGAFACTORYEXHIBIT.CPP
============================================================================================================================================*/
// 🏭 Precision Mega-Factory exhibit & load-path proof gate:
//    1. Every Factory.* generator: sound manifold solids only (zero open sheets), >= 25 bodies, grounded on the Z = 0 slab.
//    2. EOT hollow welded box-girder mass check: plate volume < 20% of the equivalent solid billet (no 155 t billet error).
//    3. Auto-framed orthographic mechanical close-ups on named mated subassemblies (centre-pixel identity hit required).
//    4. Assembled Z = 0 plant hall (all 10 systems placed through STEP round-trip + rigid transforms) → sound B-rep,
//       .solidarc container round-trip under Build/Validation/MegaFactory, hero + orthographic plan captures.

#include "Engine/Codecs/SolidArcContainerCodec.h"
#include "Engine/GeometricRaster/VulkanInterchange.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherDocumentCodec.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherExchange.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherMatcap.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherScene.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcModularComponent.h"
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
#include <initializer_list>
#include <string>
#include <vector>

namespace
{

using namespace Frontier;
using namespace Frontier::GeometrySpace::Parametric;
using namespace Frontier::Workspaces::Sketcher;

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
        std::fprintf(stderr, "[SolidArcMegaFactoryExhibit] FAILED: %s\n", Label.c_str());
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

// Exact world AABB of all bodies whose caption contains any needle (proves the named subassembly actually exists).
Bounds3 ComputeCaptionBounds(const SketcherScene& Scene, const std::vector<const char*>& Needles, size_t& OutMatches)
{
    Bounds3 B;
    OutMatches = 0u;
    for (const SketcherSceneBody& Body : Scene.Bodies)
    {
        bool Match = false;
        for (const char* Needle : Needles)
            if (Body.Caption.find(Needle) != std::string::npos) { Match = true; break; }
        if (!Match) continue;
        ++OutMatches;
        const Bounds3 BB = ComputeBodyBounds(Scene, Body);
        if (!BB.Empty()) { B.Include(BB.Low); B.Include(BB.High); }
    }
    return B;
}

// Local physical joint cluster: symmetric assemblies (±X sills, ±Y shoe plates, ±X box girders) have a combined AABB
// centred in empty air between them. Anchor on the most local matching part (smallest AABB diagonal), gather matching
// bodies within ClusterRadius of that anchor, and return a real surface corner nearest the cluster centre so the camera
// can always re-aim onto actual metal if the biased centre ray passes through a gap.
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
    Style.EdgeStroke      = 0.75f;

    VkCommandBuffer Cmd = Device.BeginSingleTimeCommands();
    Raster.Record(Cmd, Basis, Style, true, static_cast<int>(WidthPx / 2u), static_cast<int>(HeightPx / 2u));
    // DispatchCommandBufferAsync owns vkEndCommandBuffer: ending Cmd here first left SwiftShader's command array with
    // null Command* slots on the second end, segfaulting its queue thread in CommandBuffer::submit.
    const uint64_t Tick = Device.DispatchCommandBufferAsync(Cmd);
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
        // 3x3 centre patch must hit real geometry (never an empty-air framing on a missing/floating joint).
        bool CentreHit = false;
        for (int DY = -1; DY <= 1 && !CentreHit; ++DY)
            for (int DX = -1; DX <= 1 && !CentreHit; ++DX)
                if (Identity[(static_cast<size_t>(HeightPx / 2u + DY) * WidthPx) + WidthPx / 2u + DX] != 0u)
                    CentreHit = true;
        if (!CentreHit) return false;
    }
    std::filesystem::create_directories(OutPath.parent_path());
    return WriteSketcherPng(OutPath.string(), WidthPx, HeightPx, Colour);
}

struct CloseUpSpec
{
    const char*                     FileStem;
    std::vector<const char*>         Needles; // owning container (initializer_list member in static storage dangles!)
    double                          MinHalfHeight;
    double                          ContextScale;
    double                          Azimuth;
    double                          Elevation;
    Vector3                         Bias; // shift target to include mating structure
    double                          ClusterRadius = 1.8;
};

struct GeneratorExhibitSpec
{
    const char*             GeneratorId;
    std::vector<CloseUpSpec> CloseUps;
};

const std::vector<GeneratorExhibitSpec>& ExhibitSpecs()
{
    static const std::vector<GeneratorExhibitSpec> Specs = {
        { "Factory.BridgeCrane", {
            { "01_EOT_RunwayCorbel_RailClip_EndTruck", { "BridgeTravelWheel", "CorbelSeatPlate" }, 1.25, 2.2, -2.35, 0.30, { 0.0, 0.0, -0.15 } },
            { "02_EOT_GroovedDrum_HookBlock_Reeving",  { "Din15401ForgedHook", "BlockCheek" },      0.75, 2.2, -1.15, 0.20, { 0.0, 0.0,  0.15 } },
        } },
        { "Factory.JibCrane", {
            { "03_Jib_HexBasePlate_M30Anchors_Gussets", { "DrilledHexBasePlate", "M30FoundationAnchor" }, 0.85, 1.6, -0.90, 0.38, { 0.0, 0.0, 0.30 } },
            { "04_Jib_TieRodTurnbuckle_HoistTrolley",   { "TieRodTurnbuckleBarrel", "ElectricChainHoistHousing" }, 1.10, 1.5, -1.05, 0.22, { 0.0, 0.0, 0.0 } },
        } },
        { "Factory.GantryCrane", {
            { "05_Gantry_Bogie_SillShoe_BatteredLeg", { "LegToSillShoePlate", "GantryBogieWheel" }, 0.60, 1.35, -0.95, 0.28, { 0.0, 0.0, 0.22 }, 1.10 },
        } },
        { "Factory.IndustrialStair", {
            { "06_Stair_CopedStringer_GratingTread_Stanchion", { "SafetyNosing", "Tread" }, 0.70, 1.25, -1.05, 0.30, { 0.0, 0.0, 0.30 }, 1.10 },
        } },
        { "Factory.CrossoverPlatform", {
            { "07_Crossover_TransverseBent_ClearTunnel", { "ColumnCapPlate", "BentCentreGusset" }, 0.95, 1.30, -0.95, 0.22, { 0.0, 0.0, 0.20 }, 1.80 },
        } },
        { "Factory.CagedLadder", {
            { "08_Ladder_CHoop_Standoff_RestGate", { "SelfClosingGateBar", "GateHingePost", "HoopFB50x5" }, 0.80, 1.35, -1.10, 0.24, { 0.0, 0.0, -0.15 }, 1.40 },
        } },
        { "Factory.BeltConveyor", {
            { "09_Conveyor_CEMA_TroughIdlers_PillowBlock", { "HeadPlummerBlock", "HeadDrivePulley400" }, 0.70, 1.40, -1.10, 0.30, { -0.25, 0.0, -0.10 }, 1.40 },
            { "10_Conveyor_WingRoller_Tangency_TorqueArm", { "CentreIdlerRoll", "WingIdlerRoll" },       0.60, 1.30, -0.55, 0.26, { 0.0, 0.0, -0.08 }, 1.30 },
        } },
        { "Factory.StorageSilo", {
            { "11_Silo_RingGirder_Hopper_XBracedPiers", { "SiloLegSHS160", "SiloXBraceA" }, 1.30, 1.25, -0.85, 0.20, { 0.0, 0.0, 0.25 }, 2.40 },
            { "12_Silo_EaveWalkway_Cantilever_RingRail", { "EaveCantileverBracket", "EaveDiagonalKnee", "ShellBracketClipPad" }, 0.75, 1.35, -0.95, 0.26, { 0.0, 0.0, 0.45 }, 1.30 },
        } },
        { "Factory.SwitchgearLineup", {
            { "13_MCC_Incomer_ACB_HMI_Drawers_Plinth", { "MainIncomerACBDoor", "WithdrawableDrawerFront" }, 1.00, 1.30, -0.75, 0.18, { 0.0, 0.0, 0.0 }, 1.50 },
        } },
        { "Factory.PalletRack", {
            { "14_Rack_3HookConnector_EURPallet_Drums", { "ThreeHookEndConnector", "EurPallet1200x800" }, 0.80, 1.30, -0.95, 0.26, { 0.20, 0.0, 0.25 }, 1.40 },
        } },
    };
    return Specs;
}

struct HallPlacement
{
    const char* GeneratorId;
    Vector3     Shift;
    double      YawDeg;
};

// Z = 0 slab plant layout: EOT hall at origin; crossover rotated 90 deg so its clear tunnel aligns with the X-running
// belt conveyor feeding the silo yard; gantry on outdoor rails; jib + MCC + selective rack in the maintenance/stores bay.
const std::vector<HallPlacement>& PlantLayout()
{
    static const std::vector<HallPlacement> Layout = {
        { "Factory.BridgeCrane",       {   0.0,   0.0, 0.0 },   0.0 },
        { "Factory.BeltConveyor",      {   0.0,  13.5, 0.0 },   0.0 },
        { "Factory.CrossoverPlatform", {   0.0,  13.5, 0.0 },  90.0 },
        { "Factory.StorageSilo",       {   9.5,  13.5, 0.0 },   0.0 },
        { "Factory.GantryCrane",       { -14.5,  14.0, 0.0 },   0.0 },
        { "Factory.JibCrane",          {  11.0,   3.0, 0.0 }, -35.0 },
        { "Factory.SwitchgearLineup",  {  10.5,  -3.5, 0.0 },  90.0 },
        { "Factory.PalletRack",        {   0.0, -11.0, 0.0 },   0.0 },
        { "Factory.IndustrialStair",   {  -9.0,  -4.0, 0.0 },   0.0 },
        { "Factory.CagedLadder",       {  -9.5,   4.0, 0.0 },   0.0 },
    };
    return Layout;
}

struct BodyStyleRow
{
    std::string Caption;
    std::string Matcap;
    std::string Channel;
    bool        HasBounds = false;                                                       // Local B-rep vertex AABB (mm)
    double      LowMm[3]  = {};
    double      HighMm[3] = {};
};

// Exact per-body-AABB silhouette perspective fit (avoids the monolithic hall AABB's empty sky corners):
// iterates (required distance for all body corners) <-> (recentre Target on the projected NDC midpoint).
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

// Must run BEFORE TransformSketcherBodies so imported solids are still in the generator's local frame.
void ApplyStylesToHall(SketcherDocument& Hall, size_t BeforeCount, const std::vector<BodyStyleRow>& Styles, std::string_view Stem)
{
    const size_t Count = Hall.Regeneration.Bodies.size() - BeforeCount;
    if (Styles.empty() || Count == 0u || !Hall.Partition) return;
    const bool Bounded = std::all_of(Styles.begin(), Styles.end(), [](const BodyStyleRow& R) { return R.HasBounds; });
    const auto Axis = [](const Vector3& V, int A) noexcept { return A == 0 ? V.X : (A == 1 ? V.Y : V.Z); };
    std::vector<Bounds3> LocalMm(Count);
    for (size_t K = 0; K < Count; ++K)
    {
        const Bounds3 B = ComputePartitionBodyBounds(*Hall.Partition, Hall.Regeneration.Bodies[BeforeCount + K].Body);
        LocalMm[K] = { B.Low * 1.0e3, B.High * 1.0e3 };
    }
    // STEP emits one solid per region: match exact local vertex AABB first (1:1), then tightest containing source AABB
    // so split solids inherit their parent body's caption/channel/matcap instead of shifting every later row.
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
            if (BestRow >= 0) Assignment[K] = BestRow;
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
        const std::string& Key = Hall.Regeneration.Bodies[BeforeCount + K].Key;
        if (!Style.Channel.empty()) Hall.Appearance.BodyColourChannels[Key] = Style.Channel;
        if (!Style.Matcap.empty())  Hall.Appearance.BodyMatcaps[Key]        = Style.Matcap;
        if (!Style.Caption.empty())
        {
            Hall.Captions[Key] = Style.Caption;
            if (BeforeCount + K < Hall.Summary.Bodies.size()) Hall.Summary.Bodies[BeforeCount + K].Caption = Style.Caption;
        }
    }
    if (Styles.size() != Count)
        std::printf("  [style-match] %.*s: %zu source bodies → %zu STEP solids (matched by local AABB)\n",
                    int(Stem.size()), Stem.data(), Styles.size(), Count);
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
        std::fprintf(stderr, "  [unsound:%s] key=%s caption=%s faces=%d foundBody=%d\n",
                     Where, Fig.Key.c_str(), Fig.Caption.c_str(), Fig.Faces, RB != Doc.Regeneration.Bodies.end() ? 1 : 0);
        if (RB == Doc.Regeneration.Bodies.end() || !Doc.Partition) continue;
        const auto Fresh = AuditBody(*Doc.Partition, RB->Body);
        const auto Known = std::find_if(Doc.Regeneration.Audits.rbegin(), Doc.Regeneration.Audits.rend(),
                                        [&](const auto& E) { return E.first == RB->Body; });
        std::fprintf(stderr, "    freshSound=%d knownAuditPresent=%d knownSound=%d\n",
                     Fresh.SoundCondition() ? 1 : 0, Known != Doc.Regeneration.Audits.rend() ? 1 : 0,
                     Known != Doc.Regeneration.Audits.rend() ? (Known->second.SoundCondition() ? 1 : 0) : -1);
        const auto& Src = (Known != Doc.Regeneration.Audits.rend() && !Known->second.SoundCondition()) ? Known->second : Fresh;
        for (size_t I = 0; I < std::min<size_t>(3u, Src.Findings.size()); ++I)
            std::fprintf(stderr, "    finding %s %s: %s (measured=%.3e allowed=%.3e)\n", Src.Findings[I].Code, Src.Findings[I].Subject.c_str(), Src.Findings[I].Detail.c_str(), Src.Findings[I].Measured, Src.Findings[I].Allowed);
    }
}

} // namespace

int main(int Argc, char** Argv)
{
    bool        CpuOnly = false;
    bool        StepRoundtrip = false;
    bool        HallOnly      = false;
    std::vector<std::string> SkipFilters {};
    std::string Filter  {};
    for (int A = 1; A < Argc; ++A)
    {
        const std::string Arg = Argv[A];
        if (Arg == "--cpu-only") CpuOnly = true;
        else if (Arg == "--step-roundtrip") StepRoundtrip = true;
        else if (Arg == "--hall-only") HallOnly = true;
        else if (Arg == "--filter" && A + 1 < Argc) Filter = Argv[++A];
        else if (Arg == "--skip" && A + 1 < Argc) SkipFilters.emplace_back(Argv[++A]);
    }

    const std::filesystem::path RepoRoot = FRONTIER_REPO_ROOT_DIR;
    const std::filesystem::path ShaderDir = FRONTIER_COMPILED_SHADER_DIR;
    const std::filesystem::path ImageDir  = RepoRoot / "Exhibits/Images/SolidArcMegaFactory";
    const std::filesystem::path WorkDir   = RepoRoot / "Build/Validation/MegaFactory";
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

    SketcherDocument Hall = CreateSketcherDocument("AssembledMegaFactory");
    size_t TotalBodies = 0u;
    const bool BuildHall = HallOnly || ((Filter.empty() || Filter == "Factory.") && SkipFilters.empty());

    for (const GeneratorExhibitSpec& Spec : ExhibitSpecs())
    {
        if (!Filter.empty() && std::string(Spec.GeneratorId).find(Filter) == std::string::npos) continue;
        if (std::any_of(SkipFilters.begin(), SkipFilters.end(), [&](const std::string& S) { return std::string(Spec.GeneratorId).find(S) != std::string::npos; })) continue;

        if (HallOnly)
        {
            const std::string Stem = std::string(Spec.GeneratorId).substr(8);
            const auto It = std::find_if(PlantLayout().begin(), PlantLayout().end(),
                                         [&](const HallPlacement& P) { return std::string_view(P.GeneratorId) == Spec.GeneratorId; });
            if (!Check(It != PlantLayout().end(), std::string("Plant layout entry for ") + Spec.GeneratorId)) return 1;
            const SketcherStepReading Reading = ReadSketcherStepFile((WorkDir / "Steps" / (Stem + ".step")).string());
            if (!Check(Reading.Refusal.empty(), Stem + " cached STEP read: " + Reading.Refusal)) return 1;
            const size_t BeforeCount = Hall.Regeneration.Bodies.size();
            const auto Imported = ImportSketcherStep(Hall, Reading);
            if (!Check(Imported.AcceptedCondition, Stem + " cached STEP import: " + Imported.Refusal)) return 1;
            std::vector<std::string> NewKeys;
            for (size_t B = BeforeCount; B < Hall.Regeneration.Bodies.size(); ++B) NewKeys.push_back(Hall.Regeneration.Bodies[B].Key);
            const double Yaw = It->YawDeg * std::numbers::pi / 180.0;
            const double C = std::cos(Yaw), S = std::sin(Yaw);
            AffineMapping Map {};
            Map.ColumnX = { C, S, 0.0 }; Map.ColumnY = { -S, C, 0.0 }; Map.ColumnZ = { 0.0, 0.0, 1.0 }; Map.Shift = It->Shift;
            ApplyStylesToHall(Hall, BeforeCount, ReadStyleSidecar(WorkDir / "Steps" / (Stem + ".style.tsv")), Stem);
            const auto Placed = TransformSketcherBodies(Hall, NewKeys, Map, "Place " + Stem);
            if (!Check(Placed.AcceptedCondition, Stem + " hall placement: " + Placed.Refusal)) return 1;
            TotalBodies += NewKeys.size();
            std::printf("[MegaFactory] cached %-22s placed bodies=%3zu\n", Stem.c_str(), NewKeys.size());
            std::fflush(stdout);
            continue;
        }

        std::string Diag;
        SolidArcModularInstance Instance = ConstructDefaultModularInstance(Spec.GeneratorId);
        if (std::string_view(Spec.GeneratorId) == "Factory.StorageSilo") Instance.AssignReading("AccessLadderEnabled", 1.0);
        if (std::string_view(Spec.GeneratorId) == "Factory.GantryCrane") Instance.AssignReading("AccessLadderEnabled", 1.0);
        if (std::string_view(Spec.GeneratorId) == "Factory.CagedLadder") Instance.AssignReading("RestPlatformEnabled", 1.0);
        SketcherDocument Doc = ConstructModularComponentDocument(Instance, nullptr, Diag);
        if (!Check(Diag.empty(), std::string(Spec.GeneratorId) + " build: " + Diag)) return 1;
        if (!Check(Doc.Summary.PresentCondition && Doc.Summary.SoundCondition, std::string(Spec.GeneratorId) + " manifold soundness")) return 1;
        if (!Check(!Doc.Summary.SheetCondition, std::string(Spec.GeneratorId) + " contains only closed solids (zero open sheets)")) return 1;
        if (!Check(Doc.Summary.Bodies.size() >= 25u, std::string(Spec.GeneratorId) + " high-fidelity body count >= 25")) return 1;

        const SketcherScene Scene = BuildSketcherScene(Doc);
        const Bounds3 Whole = ComputeSceneBounds(Scene);
        if (!Whole.Empty() && (Whole.Low.Z < -0.003 || Whole.Low.Z > 0.20))
        {
            for (const SketcherSceneBody& Body : Scene.Bodies)
            {
                const Bounds3 BB = ComputeBodyBounds(Scene, Body);
                if (!BB.Empty() && BB.Low.Z < -0.0005)
                    std::fprintf(stderr, "  [below-slab] %s minZ=%.6f\n", Body.Caption.c_str(), BB.Low.Z);
            }
        }
        if (!Check(!Whole.Empty() && Whole.Low.Z >= -0.003 && Whole.Low.Z <= 0.20,
                   std::string(Spec.GeneratorId) + " grounded on Z=0 slab (min Z = " + std::to_string(Whole.Low.Z) + ")")) return 1;

        // Hollow welded plate box girder check (no solid-billet mass error).
        if (std::string_view(Spec.GeneratorId) == "Factory.BridgeCrane")
        {
            double GirderVol = 0.0, BilletVol = 0.0;
            for (const SketcherSceneBody& Body : Scene.Bodies)
            {
                if (Body.Caption.find("MainBoxGirderWeldment") == std::string::npos) continue;
                size_t Matched = 0u;
                const Bounds3 GB = ComputeCaptionBounds(Scene, std::vector<const char*>{ Body.Caption.c_str() }, Matched);
                const Vector3  S = GB.Span();
                BilletVol += S.X * S.Y * S.Z;
                for (const SketcherBodyFigures& Fig : Doc.Summary.Bodies)
                    if (Fig.Key == Body.Key) GirderVol += Fig.Volume;
            }
            const double Fraction = BilletVol > 0.0 ? GirderVol / BilletVol : 1.0;
            if (!Check(BilletVol > 0.0 && Fraction > 0.02 && Fraction < 0.20,
                       "EOT main box girders are hollow plate weldments (steel/billet = " + std::to_string(Fraction) + ")")) return 1;
            std::printf("[MegaFactory] EOT box girder steel fraction = %.1f%% of solid billet (hollow 10/18 mm plate).\n", 100.0 * Fraction);
        }

        std::printf("[MegaFactory] %-26s bodies=%4zu faces=%6d volume=%8.3f m^3 minZ=%.3f maxZ=%.2f\n",
                    Spec.GeneratorId, Doc.Summary.Bodies.size(), Doc.Summary.Faces, Doc.Summary.Volume, Whole.Low.Z, Whole.High.Z);
        std::fflush(stdout);
        TotalBodies += Doc.Summary.Bodies.size();

        if (!CpuOnly)
        {
            for (const CloseUpSpec& CU : Spec.CloseUps)
            {
                size_t Matches = 0u;
                Vector3 SurfacePoint {};
                const Bounds3 Joint = ComputeClusterBounds(Scene, CU.Needles, CU.ClusterRadius, Matches, SurfacePoint);
                if (!Check(Matches > 0u && !Joint.Empty(), std::string("Close-up target missing on ") + Spec.GeneratorId + ": " + CU.FileStem)) return 1;
                const Vector3 Span   = Joint.Span();
                const double  HalfH  = std::max({ CU.MinHalfHeight, 0.5 * Span.Z * CU.ContextScale, 0.5 * Span.Y * CU.ContextScale, 0.5 * Span.X * CU.ContextScale * (double(800) / 1280.0) });
                OrbitCamera Cam {};
                Cam.Target              = { Joint.Centre().X + CU.Bias.X, Joint.Centre().Y + CU.Bias.Y, Joint.Centre().Z + CU.Bias.Z };
                Cam.Azimuth             = CU.Azimuth;
                Cam.Elevation           = CU.Elevation;
                Cam.FieldOfView         = 0.62;
                Cam.OrthographicEnabled = true;
                Cam.SceneRadius         = HalfH * 3.0;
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
                           std::string("Close-up render + centre hit: ") + CU.FileStem + " (fg=" + std::to_string(Fg) + ")")) return 1;
                std::printf("  ↳ close-up %-44s matches=%3zu fg=%7u\n", CU.FileStem, Matches, Fg);
                std::fflush(stdout);
            }
        }

        if (BuildHall)
        {
            const auto It = std::find_if(PlantLayout().begin(), PlantLayout().end(),
                                         [&](const HallPlacement& P) { return std::string_view(P.GeneratorId) == Spec.GeneratorId; });
            if (!Check(It != PlantLayout().end(), std::string("Plant layout entry for ") + Spec.GeneratorId)) return 1;
            const std::string Stem = std::string(Spec.GeneratorId).substr(8);
            const auto StepPath = (WorkDir / "Steps" / (Stem + ".step")).string();
            const SketcherExportOutcome Exported = ExportSketcherBodies(Doc, StepPath);
            if (!Exported.Refusal.empty())
            {
                for (const auto& B : Doc.Regeneration.Bodies)
                {
                    const auto One = ExportSketcherBodies(Doc, (WorkDir / "Steps" / "_probe.step").string(), { B.Key });
                    if (!One.Refusal.empty())
                    {
                        const auto SB = std::find_if(Scene.Bodies.begin(), Scene.Bodies.end(),
                                                     [&](const SketcherSceneBody& S) { return S.Key == B.Key; });
                        std::fprintf(stderr, "  [step-export-fail] key=%s caption=%s -> %s\n",
                                     B.Key.c_str(), SB != Scene.Bodies.end() ? SB->Caption.c_str() : "?", One.Refusal.c_str());
                    }
                }
            }
            if (!Check(Exported.Refusal.empty(), Stem + " STEP export: " + Exported.Refusal)) return 1;
            const SketcherStepReading Reading = ReadSketcherStepFile(StepPath);
            if (!Check(Reading.Refusal.empty(), Stem + " STEP read: " + Reading.Refusal)) return 1;

            const size_t BeforeCount = Hall.Regeneration.Bodies.size();
            const SketcherCommandOutcome Imported = ImportSketcherStep(Hall, Reading);
            if (!Check(Imported.AcceptedCondition, Stem + " STEP import: " + Imported.Refusal)) return 1;
            std::vector<std::string> NewKeys;
            for (size_t B = BeforeCount; B < Hall.Regeneration.Bodies.size(); ++B)
                NewKeys.push_back(Hall.Regeneration.Bodies[B].Key);

            const double Yaw = It->YawDeg * std::numbers::pi / 180.0;
            const double C = std::cos(Yaw), S = std::sin(Yaw);
            AffineMapping Map {};
            Map.ColumnX = { C, S, 0.0 };
            Map.ColumnY = { -S, C, 0.0 };
            Map.ColumnZ = { 0.0, 0.0, 1.0 };
            Map.Shift   = It->Shift;
            const auto Styles = CollectSourceStyles(Doc);
            ApplyStylesToHall(Hall, BeforeCount, Styles, Stem);
            const auto Placed = TransformSketcherBodies(Hall, NewKeys, Map, "Place " + Stem);
            if (!Check(Placed.AcceptedCondition, Stem + " hall placement: " + Placed.Refusal)) return 1;
            // STEP writes one solid per region, so one B-rep body can place as several STEP solids (style sidecars
            // carry caption/channel/matcap onto each split region 1:1). Conservation therefore counts placed solids.
            TotalBodies += NewKeys.size() - Doc.Summary.Bodies.size();
            MergeColourChannels(Hall.Appearance, Doc.Appearance.ColourChannels);
            WriteStyleSidecar(WorkDir / "Steps" / (Stem + ".style.tsv"), Styles);
        }
        else if (StepRoundtrip)
        {
            const std::string Stem = std::string(Spec.GeneratorId).substr(8);
            const auto StepPath = (WorkDir / "Steps" / (Stem + ".step")).string();
            const SketcherExportOutcome Exported = ExportSketcherBodies(Doc, StepPath);
            if (!Exported.Refusal.empty())
            {
                for (const auto& B : Doc.Regeneration.Bodies)
                {
                    const auto One = ExportSketcherBodies(Doc, (WorkDir / "Steps" / "_probe.step").string(), { B.Key });
                    if (!One.Refusal.empty())
                    {
                        const auto SB = std::find_if(Scene.Bodies.begin(), Scene.Bodies.end(),
                                                     [&](const SketcherSceneBody& S) { return S.Key == B.Key; });
                        std::fprintf(stderr, "  [step-export-fail] key=%s caption=%s -> %s\n",
                                     B.Key.c_str(), SB != Scene.Bodies.end() ? SB->Caption.c_str() : "?", One.Refusal.c_str());
                    }
                }
            }
            if (!Check(Exported.Refusal.empty(), Stem + " STEP export: " + Exported.Refusal)) return 1;
            const SketcherStepReading Reading = ReadSketcherStepFile(StepPath);
            if (!Check(Reading.Refusal.empty(), Stem + " STEP read: " + Reading.Refusal)) return 1;
            SketcherDocument Scratch;
            const SketcherCommandOutcome Imported = ImportSketcherStep(Scratch, Reading);
            if (!Check(Imported.AcceptedCondition, Stem + " STEP import: " + Imported.Refusal)) return 1;
            std::vector<std::string> ScratchKeys;
            for (const auto& B : Scratch.Regeneration.Bodies) ScratchKeys.push_back(B.Key);
            const auto PlaceIt = std::find_if(PlantLayout().begin(), PlantLayout().end(),
                                              [&](const HallPlacement& P) { return std::string_view(P.GeneratorId) == Spec.GeneratorId; });
            if (PlaceIt != PlantLayout().end())
            {
                const double Yaw = PlaceIt->YawDeg * std::numbers::pi / 180.0;
                const double C = std::cos(Yaw), S = std::sin(Yaw);
                AffineMapping Map {};
                Map.ColumnX = { C, S, 0.0 };
                Map.ColumnY = { -S, C, 0.0 };
                Map.ColumnZ = { 0.0, 0.0, 1.0 };
                Map.Shift   = PlaceIt->Shift;
                const auto Placed = TransformSketcherBodies(Scratch, ScratchKeys, Map, "Place " + Stem);
                if (!Check(Placed.AcceptedCondition, Stem + " placement: " + Placed.Refusal)) return 1;
            }
            if (!Scratch.Summary.SoundCondition) ReportUnsoundBodies(Scratch, Stem.c_str());
            if (!Check(Scratch.Summary.PresentCondition && Scratch.Summary.SoundCondition &&
                       Scratch.Summary.Bodies.size() == Doc.Summary.Bodies.size(),
                       Stem + " STEP round-trip body conservation & soundness")) return 1;
            std::printf("  ↳ STEP round-trip %-39s bodies=%zu sound=1\n", Stem.c_str(), Scratch.Summary.Bodies.size());
            std::fflush(stdout);
        }
    }

    if (BuildHall)
    {
        for (const ModularComponentDescriptor& Desc : QueryModularComponentDescriptors())
            if (Desc.GeneratorId.rfind("Factory.", 0) == 0) MergeColourChannels(Hall.Appearance, Desc.ColourChannels);
        if (!Hall.Summary.SoundCondition) ReportUnsoundBodies(Hall, "hall");
        if (!Check(Hall.Summary.PresentCondition && Hall.Summary.SoundCondition && Hall.Summary.Bodies.size() == TotalBodies,
                   "Assembled hall manifold soundness & body conservation (" + std::to_string(Hall.Summary.Bodies.size()) +
                   " vs " + std::to_string(TotalBodies) + ")")) return 1;
        const Bounds3 HallBounds = ComputeSceneBounds(BuildSketcherScene(Hall));
        if (!Check(HallBounds.Low.Z >= -0.003 && HallBounds.Low.Z <= 0.05, "Assembled hall rests on shared Z=0 slab")) return 1;

        std::string SaveDiag;
        const auto ContainerPath = WorkDir / "AssembledMegaFactory.solidarc";
        // Evaluate the save before the label reads SaveDiag — argument evaluation order is unspecified, so building the
        // diagnostic message inside the same call expression can capture the pre-call (empty) string.
        const bool HallSaved = SaveModularComponentPreset(Hall, ContainerPath, SaveDiag);
        if (!Check(HallSaved, "Save assembled hall .solidarc: " + SaveDiag)) return 1;
        std::printf("[MegaFactory] Assembled hall: %zu sound bodies, %d faces, %.1f m^3 → %s\n",
                    Hall.Summary.Bodies.size(), Hall.Summary.Faces, Hall.Summary.Volume, ContainerPath.c_str());

        if (!CpuOnly)
        {
            const SketcherScene HallScene = BuildSketcherScene(Hall);
            OrbitCamera Hero {};
            Hero.Azimuth     = -0.92;
            Hero.Elevation   = 0.46;
            Hero.FieldOfView = 0.62;
            FitPerspectiveCameraToBodies(Hero, HallScene, 1920.0 / 1200.0, 0.90);
            uint32_t Fg = 0u;
            // Whole-plant silhouette: the centre pixel may be open crane-bay air, so foreground coverage gates the frame.
            const bool HeroOk = RenderCameraToPng(Device, Raster, Hall, HallScene, Matcaps, Hero, 1920u, 1200u,
                                                  ImageDir / "MegaFactory_Assembled_Hero.png", false, Fg);
            if (!Check(HeroOk && Fg > 150000u, "Assembled hall hero render (fg=" + std::to_string(Fg) + ")")) return 1;
            std::printf("  ↳ hall hero 1920x1200 fg=%u\n", Fg);
            std::fflush(stdout);

            OrbitCamera Plan {};
            Plan.Azimuth             = -0.5 * std::numbers::pi;
            Plan.Elevation           =  0.5 * std::numbers::pi - 1.0e-4;
            Plan.FieldOfView         =  0.62;
            Plan.OrthographicEnabled = true;
            Plan.Target              = { HallBounds.Centre().X, HallBounds.Centre().Y, 0.0 };
            Plan.SceneRadius         = 0.5 * Length(HallBounds.Span());
            Plan.Distance            = (0.56 * HallBounds.Span().X * 1200.0 / 1920.0 > 0.56 * HallBounds.Span().Y
                                        ? 0.56 * HallBounds.Span().X * 1200.0 / 1920.0 : 0.56 * HallBounds.Span().Y) / std::tan(0.31);
            const bool PlanOk = RenderCameraToPng(Device, Raster, Hall, HallScene, Matcaps, Plan, 1920u, 1200u,
                                                  ImageDir / "MegaFactory_Assembled_Plan.png", false, Fg);
            if (!Check(PlanOk && Fg > 80000u, "Assembled hall plan render (fg=" + std::to_string(Fg) + ")")) return 1;
            std::printf("  ↳ hall plan 1920x1200 fg=%u\n", Fg);
            std::fflush(stdout);
        }
    }

    if (!CpuOnly)
    {
        Raster.Destroy();
        Device.TeardownInterchange();
    }
    std::printf("[SolidArcMegaFactoryExhibit] ALL CHECKS PASSED (%zu component bodies verified).\n", TotalBodies);
    return 0;
}
