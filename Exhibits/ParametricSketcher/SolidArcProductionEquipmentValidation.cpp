/*============================================================================================================================================
                                                SOLIDARCPRODUCTIONEQUIPMENTVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Validation exhibit authoring, B-rep auditing, GPU MatCap rendering, and encoding all 12 commercial SolidArc equipment containers

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Codecs/SolidArcContainerCodec.h"
#include "Engine/GeometricRaster/VulkanInterchange.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherDocumentCodec.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherMatcap.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SketcherScene.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcJointDetail.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcProductionEquipment.h"
#include "Engine/Workspaces/ParametricSketcher/Viewport/SketcherPortableImage.h"
#include "Engine/Workspaces/ParametricSketcher/Viewport/SketcherRasterization.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <string>
#include <vector>

namespace
{

using namespace Frontier;
using namespace Frontier::Codecs;
using namespace Frontier::GeometrySpace::Parametric;
using namespace Frontier::Workspaces::Sketcher;

bool VerifyCondition(bool Condition, const char* Label)
{
    if (!Condition)
    {
        std::fprintf(stderr, "[SolidArcProductionEquipmentValidation] FAILED: %s\n", Label);
        return false;
    }
    return true;
}

void ComputeSceneBounds(
    const SketcherScene&   Scene,
    std::array<double, 3>& OutLow,
    std::array<double, 3>& OutHigh) noexcept
{
    if (Scene.Corners.empty())
    {
        OutLow  = { -0.5, -0.5, -0.5 };
        OutHigh = { +0.5, +0.5, +0.5 };
        return;
    }
    OutLow  = { +1.0e30, +1.0e30, +1.0e30 };
    OutHigh = { -1.0e30, -1.0e30, -1.0e30 };
    for (const SketcherSceneCorner& Corner : Scene.Corners)
    {
        for (std::size_t Axis = 0u; Axis < 3u; ++Axis)
        {
            const double Coord = static_cast<double>(Corner.Position[Axis]);
            OutLow[Axis]       = std::min(OutLow[Axis], Coord);
            OutHigh[Axis]      = std::max(OutHigh[Axis], Coord);
        }
    }
}

bool RenderDocumentViewToBuffer(
    GeometricRaster::VulkanInterchange& Device,
    SketcherRasterization&              Raster,
    const SketcherDocument&             Document,
    const SketcherScene&                Scene,
    const SketcherMatcapLibrary&        Matcaps,
    double                              AzimuthRadians,
    double                              ElevationRadians,
    double                              DistanceScale,
    uint32_t                            WidthPx,
    uint32_t                            HeightPx,
    std::vector<uint32_t>&              OutPixels,
    uint32_t&                           OutForegroundTexels)
{
    std::array<double, 3> Low {};
    std::array<double, 3> High {};
    ComputeSceneBounds(Scene, Low, High);

    OrbitCamera Cam {};
    Cam.Azimuth     = AzimuthRadians;
    Cam.Elevation   = ElevationRadians;
    Cam.FieldOfView = 0.62;
    FitOrbitCamera(Cam, Low, High);
    Cam.Distance *= DistanceScale;

    const OrbitCameraBasis Basis = FrameOrbitCamera(Cam, static_cast<double>(WidthPx), static_cast<double>(HeightPx));

    Raster.Resize(WidthPx, HeightPx);
    Raster.UploadScene(Scene);

    const std::vector<uint32_t> FaceLayers = ComposeSketcherMatcapLayers(Scene, Document.Appearance, Matcaps);
    const std::vector<uint32_t> EdgeStates(Scene.Edges.size(), 0u);
    Raster.AssignStates(FaceLayers, EdgeStates);
    Raster.AssignColourChannels(ComposeSketcherColourChannelBlocks(Document.Appearance));

    SketcherViewportStyle Style {};
    Style.GridEnabled     = true;
    Style.EdgesEnabled    = true;
    Style.SurfacesEnabled = true;
    Style.EdgeStroke      = 1.45f;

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

    const uint32_t* ColourPtr   = Raster.ReadbackColour();
    const uint32_t* IdentityPtr = Raster.ReadbackIdentity();
    if (ColourPtr == nullptr || IdentityPtr == nullptr)
    {
        return false;
    }

    const std::size_t TotalPx = static_cast<std::size_t>(WidthPx) * static_cast<std::size_t>(HeightPx);
    OutPixels.assign(ColourPtr, ColourPtr + TotalPx);

    OutForegroundTexels = 0u;
    for (std::size_t Idx = 0u; Idx < TotalPx; ++Idx)
    {
        if (IdentityPtr[Idx] != 0u)
        {
            ++OutForegroundTexels;
        }
    }
    return true;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENTRY POINT
//------------------------------------------------------------------------------------------------------------------------

static void PrintFaceLocator(const SketcherDocument& Document, const std::string& BsdfDiag)
{
    std::size_t FaceOrdinal = 0u;
    if (std::sscanf(BsdfDiag.c_str(), "Body tessellation failed: face %zu", &FaceOrdinal) == 1 && Document.Partition)
    {
        for (const auto& Regen : Document.Regeneration.Bodies)
        {
            const auto Inv = Document.Partition->CollectInventory(Regen.Body);
            const bool Owns = std::any_of(Inv.Faces.begin(), Inv.Faces.end(),
                                          [&](GeometrySpace::Parametric::FaceToken F) { return F.Slot == FaceOrdinal; });
            if (Owns)
            {
                const auto Cap = Document.Captions.find(Regen.Key);
                const auto& FRec = Document.Partition->Faces.Resolve(GeometrySpace::Parametric::FaceToken{ static_cast<uint32_t>(FaceOrdinal) });
                std::fprintf(stderr, "  [face-locator] face slot %zu belongs to body '%s' (%s), surface kind=%d, total body faces=%zu\n",
                             FaceOrdinal, Cap != Document.Captions.end() ? Cap->second.c_str() : "?",
                             Regen.Key.c_str(), static_cast<int>(Document.Partition->Surfaces.Resolve(FRec.Surface).index()), Inv.Faces.size());
                const SketcherScene LocScene = BuildSketcherScene(Document);
                for (const SketcherSceneFace& SF : LocScene.Faces)
                {
                    if (SF.Slot != FaceOrdinal) continue;
                    JointDetail::JointBounds3 FB {};
                    for (uint32_t C = SF.FirstCorner; C < std::min<uint32_t>(SF.FirstCorner + SF.CornerCount, static_cast<uint32_t>(LocScene.Corners.size())); ++C)
                    {
                        const auto& P = LocScene.Corners[C].Position;
                        FB.Include({ P[0], P[1], P[2] });
                    }
                    std::fprintf(stderr, "  [face-locator] feature='%s' surface=%s bounds=[%.4f, %.4f, %.4f]..[%.4f, %.4f, %.4f] area=%.6f\n",
                                 SF.Name.c_str(), SF.Surface.c_str(),
                                 FB.Low.X, FB.Low.Y, FB.Low.Z, FB.High.X, FB.High.Y, FB.High.Z, SF.Area);
                    break;
                }
                break;
            }
        }
    }}


int main(int Argc, char** Argv)
{
    bool        CpuOnly = false;
    bool        CheckVariants = false;
    std::string Filter {};
    std::vector<std::string> SkipFilters {};
    for (int A = 1; A < Argc; ++A)
    {
        const std::string Arg = Argv[A];
        if (Arg == "--cpu-only") CpuOnly = true;
        else if (Arg == "--variants") CheckVariants = true;
        else if (Arg == "--filter" && A + 1 < Argc) Filter = Argv[++A];
        else if (Arg == "--skip" && A + 1 < Argc) SkipFilters.emplace_back(Argv[++A]);
    }
    const bool Filtered = !Filter.empty() || !SkipFilters.empty();
    const std::filesystem::path RepoRoot     = FRONTIER_REPO_ROOT_DIR;
    const std::filesystem::path ShaderDir    = FRONTIER_COMPILED_SHADER_DIR;
    const std::filesystem::path ContainerDir = RepoRoot / "Content/SolidArc/ProductionEquipment";
    const std::filesystem::path ImageDir     = RepoRoot / "Exhibits/Images/SolidArcProductionEquipment";

    std::filesystem::create_directories(ContainerDir);
    std::filesystem::create_directories(ImageDir);

    GeometricRaster::VulkanInterchange Device {};
    SketcherRasterization Raster {};
    if (!CpuOnly)
    {
        std::string VulkanDiag {};
        if (!Device.InitializeInterchange(RepoRoot, &VulkanDiag))
        {
            std::fprintf(stderr, "[SolidArcProductionEquipmentValidation] FAILED Vulkan init: %s\n", VulkanDiag.c_str());
            return 1;
        }
        std::string RasterRefusal {};
        if (!VerifyCondition(Raster.Create(Device, ShaderDir, RasterRefusal), "Initialize SketcherRasterization SPIR-V pipelines"))
        {
            std::fprintf(stderr, "Raster refusal: %s\n", RasterRefusal.c_str());
            return 1;
        }
    }

    SketcherAppearance DefaultAppearance {};
    const SketcherMatcapLibrary Matcaps = AssembleSketcherMatcaps(DefaultAppearance);
    if (!CpuOnly) Raster.UploadMatcaps(Matcaps.Pictures);

    constexpr uint32_t TileW  = 480u;
    constexpr uint32_t TileH  = 320u;
    constexpr uint32_t SheetW = TileW * 4u;
    constexpr uint32_t SheetH = TileH * 3u;
    std::vector<uint32_t> ContactSheetPixels(static_cast<std::size_t>(SheetW) * static_cast<std::size_t>(SheetH), 0xFF181A1Eu);

    const auto& Descriptors = QueryProductionEquipmentDescriptors();
    uint32_t ValidatedCount = 0u;

    for (std::size_t Index = 0u; Index < Descriptors.size(); ++Index)
    {
        const ProductionEquipmentDescriptor& Desc = Descriptors[Index];
        if (!Filter.empty() && std::string(Desc.Identifier).find(Filter) == std::string::npos) continue;
        if (std::any_of(SkipFilters.begin(), SkipFilters.end(),
                        [&](const std::string& S) { return std::string(Desc.Identifier).find(S) != std::string::npos; })) continue;
        std::string BuildDiag {};
        SketcherDocument Document = ConstructProductionEquipmentDocument(Desc.Ordinal, BuildDiag);
        if (!BuildDiag.empty())
        {
            std::fprintf(stderr, "[%s] Build failure: %s\n", std::string(Desc.Identifier).c_str(), BuildDiag.c_str());
            return 1;
        }
        if (!VerifyCondition(Document.Summary.PresentCondition && Document.Summary.SoundCondition, "Manifold B-rep SoundCondition"))
        {
            return 1;
        }

        // Verify deterministic TOML roundtrip of the parametric FeatureTree
        const std::string EncodedToml    = EncodeSketcherDocument(Document);
        const SketcherDocumentFile Parsed = DecodeSketcherDocument(EncodedToml);
        if (!VerifyCondition(Parsed.Refusal.empty() && Parsed.Tree.Steps.size() == Document.Tree.Steps.size(),
                             "Parametric TOML FeatureTree roundtrips cleanly"))
        {
            std::fprintf(stderr, "[%s] TOML parse refusal: %s\n", std::string(Desc.Identifier).c_str(), Parsed.Refusal.c_str());
            return 1;
        }

        const SketcherScene Scene = BuildSketcherScene(Document);
        if (!VerifyCondition(!Scene.Corners.empty() && !Scene.Faces.empty() && !Scene.Edges.empty(),
                             "BuildSketcherScene produces non-empty faces and curves"))
        {
            return 1;
        }

        // 1. Render 480x320 thumbnail for both ContactSheet and embedded .solidarc PreviewPngBytes
        std::vector<uint32_t> TilePixels {};
        uint32_t TileHits = 0u;
        if (!CpuOnly && !VerifyCondition(
                RenderDocumentViewToBuffer(
                    Device,
                    Raster,
                    Document,
                    Scene,
                    Matcaps,
                    Desc.OrbitYawRadians,
                    Desc.OrbitPitchRadians,
                    0.94,
                    TileW,
                    TileH,
                    TilePixels,
                    TileHits) && TileHits > 500u,
                "Render GPU MatCap preview tile"))
        {
            return 1;
        }

        if (!CpuOnly)
        {
            const uint32_t TileCol = static_cast<uint32_t>(Index % 4u);
            const uint32_t TileRow = static_cast<uint32_t>(Index / 4u);
            for (uint32_t Row = 0u; Row < TileH; ++Row)
            {
                std::memcpy(
                    &ContactSheetPixels[(static_cast<std::size_t>(TileRow * TileH + Row) * SheetW) + TileCol * TileW],
                    &TilePixels[static_cast<std::size_t>(Row) * TileW],
                    sizeof(uint32_t) * TileW);
            }
        }

        // 2. Render 960x600 hero inspection frame
        std::vector<uint32_t> HeroPixels {};
        uint32_t HeroHits = 0u;
        if (!CpuOnly && !VerifyCondition(
                RenderDocumentViewToBuffer(
                    Device,
                    Raster,
                    Document,
                    Scene,
                    Matcaps,
                    Desc.OrbitYawRadians,
                    Desc.OrbitPitchRadians,
                    0.92,
                    960u,
                    600u,
                    HeroPixels,
                    HeroHits) && HeroHits > 2000u,
                "Render 960x600 GPU MatCap hero frame"))
        {
            return 1;
        }
        const std::filesystem::path HeroPath = ImageDir / (std::string(Desc.Identifier) + "_Hero.png");
        if (!CpuOnly && !VerifyCondition(WriteSketcherPng(HeroPath.string(), 960u, 600u, HeroPixels.data()), "Write Hero PNG"))
        {
            return 1;
        }

        // Render reverse-quarter engineering views for key multi-sided assemblies
        if (!CpuOnly && (Desc.Ordinal == ProductionEquipmentOrdinal::CinemaCamera ||
            Desc.Ordinal == ProductionEquipmentOrdinal::AssembledTrackCameraRig ||
            Desc.Ordinal == ProductionEquipmentOrdinal::BarnDoorFresnel ||
            Desc.Ordinal == ProductionEquipmentOrdinal::LedRimPanel ||
            Desc.Ordinal == ProductionEquipmentOrdinal::OctabankStrobe ||
            Desc.Ordinal == ProductionEquipmentOrdinal::ParabolicUmbrella ||
            Desc.Ordinal == ProductionEquipmentOrdinal::OverheadSoftboxBank))
        {
            std::vector<uint32_t> RearPixels {};
            uint32_t RearHits = 0u;
            if (!VerifyCondition(RenderDocumentViewToBuffer(
                    Device,
                    Raster,
                    Document,
                    Scene,
                    Matcaps,
                    Desc.OrbitYawRadians + (Desc.Ordinal == ProductionEquipmentOrdinal::OverheadSoftboxBank ? 3.14159265 : 2.85),
                    (Desc.Ordinal == ProductionEquipmentOrdinal::OverheadSoftboxBank) ? 0.72 : 0.30,
                    0.92,
                    960u,
                    600u,
                    RearPixels,
                    RearHits) && RearHits > 1200u, "Render GPU MatCap rear-quarter frame"))
            {
                return 1;
            }
            const std::filesystem::path RearPath = ImageDir / (std::string(Desc.Identifier) + "_RearQuarter.png");
            if (!VerifyCondition(WriteSketcherPng(RearPath.string(), 960u, 600u, RearPixels.data()), "Write rear-quarter PNG"))
            {
                return 1;
            }
        }

        if (std::getenv("FRONTIER_VERBOSE_BODIES") && Document.Partition)
        {
            for (const auto& Regen : Document.Regeneration.Bodies)
            {
                const auto Cap = Document.Captions.find(Regen.Key);
                std::fprintf(stderr, "  [body] %-38s faces=%4zu\n",
                             Cap != Document.Captions.end() ? Cap->second.c_str() : Regen.Key.c_str(),
                             Document.Partition->CollectInventory(Regen.Body).Faces.size());
            }
            std::fflush(stderr);
        }

        // 3a. Audit exact 'BSDF' CompiledSurfaceDistanceField sign accuracy in RAM
        SolidArcCompileSettings BsdfAuditSettings {};
        BsdfAuditSettings.TessellationSagRatio     = 1.8e-2;
        BsdfAuditSettings.TargetMacroGridBudget    = 96u;
        BsdfAuditSettings.AuditSampleCount         = 64u;
        BsdfAuditSettings.BakeSurfaceDistanceField = true;
        BsdfAuditSettings.BuildSpatialStructures   = false;
        BsdfAuditSettings.BakeVoxelVolume          = false;

        SolidArcFieldAuditMetrics Audit {};
        std::vector<std::byte> BsdfVerifyBytes {};
        std::string BsdfDiag {};
        if (!VerifyCondition(
                SolidArcContainerEncoder::EncodeDocumentToBytes(
                    Document,
                    BsdfAuditSettings,
                    {},
                    BsdfVerifyBytes,
                    &Audit,
                    BsdfDiag) && Audit.SignAgreementPercent >= 95.0,
                "Compile & audit exact BSDF signed distance field"))
        {
            std::fprintf(stderr, "[%s] BSDF compile error: %s\n", std::string(Desc.Identifier).c_str(), BsdfDiag.c_str());
            PrintFaceLocator(Document, BsdfDiag);
            return 1;
        }

        // 3b. Broad-phase interference audit: separate bodies may only share AABBs inside a mechanical nest.
        if (!std::getenv("FRONTIER_SKIP_INTERFERENCE"))
        {
            const auto Overlaps = JointDetail::CollectAabbInterferences(Document, 0.00035);
            const auto Has = [](std::string_view S, std::initializer_list<std::string_view> Tokens) noexcept {
                for (std::string_view Tok : Tokens) if (S.find(Tok) != std::string_view::npos) return true;
                return false;
            };
            const auto Both = [&](std::string_view A, std::string_view B,
                                  std::initializer_list<std::string_view> X,
                                  std::initializer_list<std::string_view> Y) noexcept {
                return (Has(A, X) && Has(B, Y)) || (Has(A, Y) && Has(B, X));
            };
            uint32_t Unexplained = 0u;
            for (const auto& Pair : Overlaps)
            {
                const std::string_view A = Pair.FirstCaption, B = Pair.SecondCaption;
                const bool FastenerA = Has(A, { "Screw", "Bolt", "Washer", "Nut", "Stud", "Knob", "Latch", "Button" });
                const bool FastenerB = Has(B, { "Screw", "Bolt", "Washer", "Nut", "Stud", "Knob", "Latch", "Button" });
                const bool Nest =
                    (FastenerA != FastenerB) ||
                    (FastenerA && FastenerB && (Both(A, B, { "Washer" }, { "Nut", "Bolt" }) || Both(A, B, { "Knob" }, { "Stud", "Screw", "Bolt" }))) ||
                    Both(A, B, { "Pin", "Shaft", "Axle", "Riser", "Rod", "Stem", "Tube", "Column" },
                               { "Clevis", "Bearing", "Collar", "Bore", "Saddle", "Receiver", "Bracket", "Yoke", "Bogie", "Spreader", "Hub",
                                 "Holder", "Guide", "Mount", "Trunnion", "Clamp", "Block", "Spider", "Crown", "Base", "Sleeve", "Grip",
                                 "Gearbox", "Swing", "Tang", "Ankle", "Socket", "Drum", "Housing", "Frame", "Platform", "Knuckle", "Flag", "Sleeper", "Leaf", "Connector", "Speedring", "Canopy", "Ferrule", "Slider", "Cuff" }) ||
                    Both(A, B, { "Roller", "Wheel", "Caster" }, { "Rail", "Axle", "Bogie", "Fork", "Bracket", "Yoke" }) ||
                    Both(A, B, { "RibRod", "Speedring" }, { "Canopy", "Speedring", "Housing", "RibRod", "Cradle" }) ||
                    Both(A, B, { "DropRod", "RiggingClevis" }, { "Truss", "DropRod", "RiggingClevis", "Pin" }) ||
                    Both(A, B, { "LedEngineBar" }, { "Truss", "Spine", "Rib" }) ||
                    Both(A, B, { "Optic", "Screen", "Diffuser", "Silk", "Sleeve", "Pad", "Sock", "Tab" },
                               { "Bezel", "Housing", "Frame", "Barrel", "Lens", "Baffle", "Monitor", "Handle", "Bar", "Lug", "Canopy", "Skirt", "Diffuser", "Silk" }) ||
                    Both(A, B, { "Gear", "Pinion" }, { "Gear", "Pinion", "Shaft", "Lens", "Barrel", "FollowFocus" }) ||
                    Both(A, B, { "FollowFocus" }, { "Lens", "Rod", "Baseplate" }) ||
                    Both(A, B, { "Frame", "Bracket" }, { "Hood", "Battery", "Deck", "Sideboard" }) ||
                    Both(A, B, { "FrictionDisc", "RosetteDisc" }, { "Yoke", "Trunnion", "Housing", "Disc" }) ||
                    Both(A, B, { "BrakePedal" }, { "CasterWheel", "CasterSwivelFork" }) ||
                    Both(A, B, { "Cable", "Loom" }, { "Housing", "Gland", "Yoke", "DmxController", "Connector", "Clamp", "Collar" }) ||
                    Both(A, B, { "ChromeRiserTube" }, { "ChromeRiserTube" }) ||
                    Both(A, B, { "FluidHead" }, { "FluidHead", "TripodSpider", "TripodTieDown", "TripodBowl", "TripodLegTopTang" }) ||
                    Both(A, B, { "TripodSpiderCrown" }, { "TripodLegTopTang" }) ||
                    Both(A, B, { "UpperCarbonTube" }, { "LowerRiserTube" }) ||
                    Both(A, B, { "FootSpigotPin" }, { "LowerRiserTube", "RubberBallFoot", "AnkleBlock" }) ||
                    Both(A, B, { "Spreader" }, { "TripodTieDown", "Spreader" }) ||
                    Both(A, B, { "FrenchFlag" }, { "FilterFrame", "HingePin" }) ||
                    Both(A, B, { "VMountWedgePlate" }, { "CameraBodyChassis", "VMountBatteryPack" }) ||
                    Both(A, B, { "Sleeper" }, { "Rail" }) ||
                    Both(A, B, { "PushBar" }, { "Receiver", "Socket", "Deck", "Weldment" }) ||
                    Both(A, B, { "NatoRail", "TopHandle", "MonitorArm" }, { "CameraBodyChassis", "TopHandle", "MonitorArm", "NatoRail" }) ||
                    Both(A, B, { "Weldment" }, { "Rail", "Sleeper", "Pin", "Stud", "Disc", "Tab", "Tang", "Bracket", "Connector" });
                if (Nest) continue;
                ++Unexplained;
                if (Unexplained <= 12u)
                    std::fprintf(stderr, "  [interference] %s <-> %s (overlap %.2f x %.2f x %.2f mm)\n",
                                 Pair.FirstCaption.c_str(), Pair.SecondCaption.c_str(),
                                 Pair.OverlapSpan.X * 1e3, Pair.OverlapSpan.Y * 1e3, Pair.OverlapSpan.Z * 1e3);
            }
            if (!VerifyCondition(Unexplained == 0u, "Zero unexplained separate-body AABB interferences")) return 1;
        }

        // 3d. AutoSpace stationary tilt-hardware caption contract (StudioProceduralSurface.cpp matches these 5 tokens).
        if (std::string_view(Desc.Identifier) == "BarnDoorFresnel" || std::string_view(Desc.Identifier) == "LedRimPanel" ||
            std::string_view(Desc.Identifier) == "OctabankStrobe" || std::string_view(Desc.Identifier) == "ParabolicUmbrella")
        {
            const auto HasTok = [](std::string_view S, std::initializer_list<std::string_view> Tokens) noexcept {
                for (std::string_view Tok : Tokens) if (S.find(Tok) != std::string_view::npos) return true;
                return false;
            };
            uint32_t StationaryCount = 0u;
            uint32_t ContractErrors  = 0u;
            std::vector<std::string> SeenCaptions {};
            for (const auto& [Key, Cap] : Document.Captions)
            {
                if (Cap.find("Fresnel") != 0u && Cap.find("LedPanel") != 0u && Cap.find("Octabank") != 0u && Cap.find("Parabolic") != 0u) continue;
                if (std::find(SeenCaptions.begin(), SeenCaptions.end(), Cap) != SeenCaptions.end()) continue;
                SeenCaptions.push_back(Cap);
                const bool AutoStat = HasTok(Cap, { "Yoke", "TiltMount", "SwivelBracket", "DmxController", "RatchetLock" });
                const bool MustStat = HasTok(Cap, { "StirrupYoke", "JuniorSpigotPin", "TrunnionStud", "FrictionDisc",
                                                    "RatchetLock", "DmxController", "DmxBracket", "YokeHeadCable" });
                const bool MustTilt = HasTok(Cap, { "LampHousing", "HeatsinkChassis", "Reflector", "Optic", "Emitter",
                                                    "Diffuser", "BarnDoorLeaf", "BarnDoorCollar", "Honeycomb",
                                                    "TrunnionArm", "Bezel", "Louver", "LensDoor" });
                if (AutoStat) ++StationaryCount;
                if ((MustStat && !AutoStat) || (MustTilt && AutoStat))
                {
                    ++ContractErrors;
                    std::fprintf(stderr, "  [stationary-contract] '%s' autoStationary=%d mustStat=%d mustTilt=%d\n",
                                 Cap.c_str(), int(AutoStat), int(MustStat), int(MustTilt));
                }
            }
            if (!VerifyCondition(ContractErrors == 0u && StationaryCount >= 6u,
                                 "AutoSpace stationary yoke/spigot/controller caption contract")) return 1;
        }

        // 3c. Persist compact runtime .solidarc container (TOML FeatureTree + GeometrySpace + ParametricCurves)
        const std::filesystem::path ContainerPath = ContainerDir / std::string(Desc.ContainerFilename);
        SolidArcCompileSettings DiskSettings = BsdfAuditSettings;
        DiskSettings.BakeSurfaceDistanceField = false;

        std::string EncodeDiag {};
        if (!VerifyCondition(
                SolidArcContainerEncoder::EncodeDocumentToFile(
                    Document,
                    ContainerPath,
                    DiskSettings,
                    {},
                    nullptr,
                    EncodeDiag),
                "Encode unified .solidarc container"))
        {
            std::fprintf(stderr, "[%s] Container encode error: %s\n", std::string(Desc.Identifier).c_str(), EncodeDiag.c_str());
            return 1;
        }

        // 4. Decode back & verify GeometrySpace PolygonNetwork + SurfaceSlots + ParametricCurves
        SolidArcRuntimeDocument RuntimeDoc {};
        std::string DecodeDiag {};
        if (!VerifyCondition(
                SolidArcContainerDecoder::DecodeFromFile(ContainerPath, RuntimeDoc, DecodeDiag),
                "Decode unified .solidarc container"))
        {
            std::fprintf(stderr, "[%s] Container decode error: %s\n", std::string(Desc.Identifier).c_str(), DecodeDiag.c_str());
            return 1;
        }
        if (!VerifyCondition(
                RuntimeDoc.GeometryPresent &&
                !RuntimeDoc.Geometry.Network.Faces.empty() &&
                !RuntimeDoc.Geometry.Network.Vertices.empty() &&
                RuntimeDoc.Geometry.SurfaceSlots.size() == Document.Summary.Bodies.size() &&
                RuntimeDoc.CurvesPresent,
                "Decoded .solidarc carries watertight GeometrySpace, body SurfaceSlots, and ParametricCurves"))
        {
            return 1;
        }

        std::printf(
            "[SolidArcEquipment] %-24s | steps=%3zu bodies=%2zu faces=%4d edges=%4d tris=%5zu sign=%5.1f%% size=%6.1f KB\n",
            std::string(Desc.Identifier).c_str(),
            Document.Tree.Steps.size(),
            Document.Summary.Bodies.size(),
            Document.Summary.Faces,
            Document.Summary.Edges,
            RuntimeDoc.Geometry.Network.Faces.size(),
            Audit.SignAgreementPercent,
            static_cast<double>(std::filesystem::file_size(ContainerPath)) / 1024.0);
        std::fflush(stdout);

        if (CheckVariants && !Desc.Controls.empty())
        {
            SolidArcModularInstance Alt = ConstructDefaultModularInstance("Production." + std::string(Desc.Identifier));
            for (const ModularControlDescriptor& C : Desc.Controls)
            {
                if (C.Category == ModularControlCategory::Toggle)
                    Alt.AssignReading(C.Key, C.DefaultReading > 0.5 ? 0.0 : 1.0);
                else if (C.Category == ModularControlCategory::Choice || C.Category == ModularControlCategory::Count)
                    Alt.AssignReading(C.Key, C.Maximum);
                else
                    Alt.AssignReading(C.Key, C.Minimum + 0.80 * (C.Maximum - C.Minimum));
            }
            std::string AltDiag {};
            SketcherDocument AltDoc = ConstructModularComponentDocument(Alt, nullptr, AltDiag);
            if (!VerifyCondition(AltDiag.empty() && AltDoc.Summary.SoundCondition && AltDoc.Summary.Faces > 0,
                                 "Alternate modular control readings produce sound B-rep"))
            {
                std::fprintf(stderr, "[%s alternate] %s\n", std::string(Desc.Identifier).c_str(), AltDiag.c_str());
                return 1;
            }
            SolidArcFieldAuditMetrics AltAudit {};
            std::vector<std::byte> AltBytes {};
            if (!VerifyCondition(
                    SolidArcContainerEncoder::EncodeDocumentToBytes(AltDoc, BsdfAuditSettings, {}, AltBytes, &AltAudit, AltDiag) &&
                    AltAudit.SignAgreementPercent >= 95.0,
                    "Alternate readings BSDF sign audit >= 95%"))
            {
                std::fprintf(stderr, "[%s alternate] %s\n", std::string(Desc.Identifier).c_str(), AltDiag.c_str());
                PrintFaceLocator(AltDoc, AltDiag);
                return 1;
            }
            const auto AltOverlaps = JointDetail::CollectAabbInterferences(AltDoc, 0.0005);
            std::printf("[SolidArcEquipment] %-24s | ALTERNATE readings OK: bodies=%zu faces=%d sign=%.1f%% broad-nests=%zu\n",
                        std::string(Desc.Identifier).c_str(), AltDoc.Summary.Bodies.size(), AltDoc.Summary.Faces,
                        AltAudit.SignAgreementPercent, AltOverlaps.size());
            std::fflush(stdout);
        }

        ++ValidatedCount;
    }

    if (!CpuOnly && !Filtered)
    {
        const std::filesystem::path SheetPath = ImageDir / "CommercialProductionSuiteSheet.png";
        if (!VerifyCondition(WriteSketcherPng(SheetPath.string(), SheetW, SheetH, ContactSheetPixels.data()),
                             "Write 4x3 CommercialProductionSuiteSheet.png"))
        {
            return 1;
        }
    }

    if (!CpuOnly)
    {
        Raster.Destroy();
        Device.TeardownInterchange();
    }
    if (!VerifyCondition(ValidatedCount > 0u, "At least one production rig matched filter")) return 1;

    std::printf("[SolidArcProductionEquipmentValidation] ALL %u COMMERCIAL SOLIDARC DOCUMENTS VALIDATED.\n", ValidatedCount);
    return 0;
}
