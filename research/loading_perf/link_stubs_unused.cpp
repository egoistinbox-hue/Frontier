// Uncalled link-only stubs for unrelated UI/editor/physics/baking symbols
// dragged in by headers. NONE of these execute during LoadLobbyFromDisk().
#include "Engine/Components/ContentBrowser/ThumbnailSheetRepository.h"
#include "Engine/Components/Panes/OutlinerPanel.h"
#include "Engine/GeometricRaster/Atmosphere/AtmosphericWindSolver.h"
#include "Engine/Tools/DefaultContentGenerator.h"
#include "Engine/Workspaces/Revision/RevisionTracker.h"
#include "Engine/World/CategoryInstances.h"
#include "Engine/SimulationSpace/PhysicsSpace/PhysicsExtension.h"
#include "Engine/SimulationSpace/Fluid/VehicleTyreFluidCoupling.h"
#include "Source/Gameplay/LobbyLifecycle.h"
#include <cstdlib>

namespace Frontier
{
void ThumbnailSheetRepository::ClearEntries() noexcept { std::abort(); }
std::size_t ThumbnailSheetRepository::RegisterBakedSpecimenTile(std::string_view, const ThumbnailGpuBakeDesc&) { std::abort(); }
std::size_t ThumbnailSheetRepository::RegisterBakedPolygonReadingTile(std::string_view, const ThumbnailMeshSnapshotDesc&, std::vector<uint8_t>*) { std::abort(); }
std::size_t ThumbnailSheetRepository::RegisterPrebakedTileRgba(std::string_view, ContentCategory, ColorRgba, uint64_t, std::span<const uint8_t>) { std::abort(); }
bool ThumbnailSheetRepository::RebakeExistingMeshSnapshotTile(std::size_t, const ThumbnailMeshSnapshotDesc&) { std::abort(); }

OutlinerRecordEntry* OutlinerPanel::AccessEntry(OutlinerSlotToken) noexcept { std::abort(); }
bool OutlinerPanel::AttachToEnclosure(OutlinerSlotToken, OutlinerSlotToken) noexcept { std::abort(); }
void OutlinerPanel::ClearAll() noexcept { std::abort(); }
void OutlinerPanel::ConfigureConstructTemplates(std::span<const OutlinerConstructTemplate>) { std::abort(); }
void OutlinerPanel::ConfigureFooterReadings(const OutlinerFooterReadings&) { std::abort(); }
OutlinerSlotToken OutlinerPanel::ConstructDirectEntry(OutlinerRecordEntry) { std::abort(); }
OutlinerSlotToken OutlinerPanel::ConstructFolder(std::string_view, OutlinerSlotToken) { std::abort(); }
OutlinerSlotToken OutlinerPanel::ConstructFromTemplate(uint32_t, OutlinerSlotToken) { std::abort(); }
const OutlinerRecordEntry* OutlinerPanel::FindEntry(OutlinerSlotToken) const noexcept { std::abort(); }
bool OutlinerPanel::QueryEffectiveVisibility(OutlinerSlotToken) const noexcept { std::abort(); }
void OutlinerPanel::SelectSingle(OutlinerSlotToken) noexcept { std::abort(); }
}

namespace Frontier::Tools
{
bool DefaultContentGenerator::EnsureDefaultContentAvailable(const std::filesystem::path&, std::string&) { std::abort(); }
}

namespace Frontier::GeometricRaster
{
ResolvedWindSample AtmosphericWindSolver::ResolveWindSample(const AtmosphericWindParameters&, float, float, WindCouplingSource, const Mathematics::Axis3D&, float, float) noexcept { std::abort(); }
}

namespace Frontier::Workspaces
{
void RevisionTracker::Reset() { std::abort(); }
bool RevisionTracker::RestoreSerializedRevision(const ParametricBaselineSummary&, std::span<const ParametricRecordEntry>, std::span<const std::byte>, std::span<const HistoryStepEntry>, uint32_t, uint32_t, uint32_t, uint32_t) { std::abort(); }
std::span<const std::byte> ContentRegion::InspectAllBytes() const noexcept { std::abort(); }
}

namespace Frontier::ComponentClass
{
ComponentInstanceStorage::ComponentInstanceStorage() { std::abort(); }
}

namespace Frontier::World
{
CategoryInstanceHandle::~CategoryInstanceHandle() noexcept { }
}

namespace Frontier::SimulationSpace::PhysicsSpace
{
struct PhysicsExtension::JoltSimulationRuntime {};
PhysicsExtension::~PhysicsExtension() noexcept { }
}

namespace Frontier::SimulationSpace::Fluid
{
FluidVulkanGpuExecutor::~FluidVulkanGpuExecutor() noexcept { }
VehicleTyreFluidCoupling::~VehicleTyreFluidCoupling() noexcept { }
}

namespace AutoSpace
{
LobbyLifecycle::~LobbyLifecycle() noexcept { }
bool LobbyLifecycle::InitializeSceneLayout(const std::filesystem::path&, const LobbyPolicy&, std::string&) { std::abort(); }
Frontier::World::InstanceToken LobbyLifecycle::CreateFolderEntry(std::string_view, std::string_view, Frontier::World::InstanceToken) { std::abort(); }
Frontier::World::InstanceToken LobbyLifecycle::AppendSurfaceEntity(std::string_view, std::string_view, std::string_view, StudioBuiltMesh, Frontier::Mathematics::Axis3D, uint16_t, Frontier::World::InstanceToken, bool, Frontier::Mathematics::Axis3D) { std::abort(); }
Frontier::World::InstanceToken LobbyLifecycle::AppendLuminaireEntity(std::string_view, std::string_view, std::string_view, Frontier::Mathematics::Axis3D, const Frontier::World::LuminaireInstanceParameters&, Frontier::World::InstanceToken, Frontier::Mathematics::Axis3D) { std::abort(); }
Frontier::World::InstanceToken LobbyLifecycle::AppendCameraEntity(std::string_view, std::string_view, Frontier::Mathematics::Axis3D, const Frontier::World::CameraInstanceParameters&, Frontier::World::InstanceToken, bool) { std::abort(); }
void LobbyLifecycle::AppendAtmosphereEntity(std::string_view, std::string_view, const Frontier::World::AtmosphereInstanceParameters&, Frontier::World::InstanceToken) { std::abort(); }
void LobbyLifecycle::AppendParticleEmitter(std::string_view, std::string_view, std::string_view, std::string_view, Frontier::Mathematics::Axis3D, uint32_t, float, Frontier::World::InstanceToken) { std::abort(); }
}
