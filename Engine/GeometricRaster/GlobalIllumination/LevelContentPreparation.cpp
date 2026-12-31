/*============================================================================================================================================
                                                     LEVELCONTENTPREPARATION.CPP
============================================================================================================================================*/
// Runs the CPU work of a level start on the loader thread: GPU-ready geometry bytes and ray networks.

#include "Engine/GeometricRaster/GlobalIllumination/LevelContentPreparation.h"
#include "Engine/Constants/EngineConstants.h"
#include "Engine/Serialization/Container/LoadingTimeline.h"
#include "Engine/SpatialAcceleration/SharedAccelerationRepository.h"

#include <algorithm>
#include <memory>
#include <unordered_set>

namespace Frontier::GeometricRaster
{

uint64_t EvaluateMaterialOpacity(const MaterialSpace::CompactMaterialRegister& Register, std::vector<uint8_t>& OutOpaqueFlags)
{
    OutOpaqueFlags.assign(std::max(1u, Register.QuerySlotCount()), 1u);
    uint64_t Signature = Constants::Fnv1a64OffsetBasis; // [-]
    for (uint32_t Slot = 0u; Slot < Register.QuerySlotCount(); ++Slot)
    {
        const auto&   Authored = Register.InspectAuthoredMaterial(static_cast<uint16_t>(Slot));
        const uint8_t Opaque   = (Authored.Transmission.TransmissionWeight <= 0.50f) ? 1u : 0u; // [-]
        OutOpaqueFlags[Slot]   = Opaque;
        Signature ^= static_cast<uint64_t>(Opaque + (Slot & 0xFFu));
        Signature *= Constants::Fnv1a64Prime;
    }
    return Signature;
}

void PrepareLevelContent(WorldSceneSpecification& Scene, uint32_t ThreadCount, std::stop_token StopToken)
{
    std::vector<const SpatialAcceleration::ClusterPyramid*>        Pyramids {};
    std::unordered_set<const SpatialAcceleration::ClusterPyramid*> Known {};
    for (const RigidClusterInstance& Instance : Scene.ClusterInstances)
    {
        if (Instance.PyramidAsset != nullptr && !Instance.PyramidAsset->Clusters.empty() && Known.insert(Instance.PyramidAsset).second)
        {
            Pyramids.push_back(Instance.PyramidAsset);
        } // End if (first use check)
    }
    if (Pyramids.empty() || StopToken.stop_requested())
    {
        return;
    } // End if (work left check)
    auto Prepared = std::make_shared<SpatialAcceleration::PreparedClusterContent>();
    {
        const Serialization::LoadingInterval Interval("encode geometry");
        Prepared->Prepare(Pyramids, ThreadCount);
    }
    Scene.PreparedContent = std::move(Prepared);
    if (StopToken.stop_requested())
    {
        return;
    } // End if (cancelled load check)
    const Serialization::LoadingInterval Interval("ray networks");
    std::vector<uint8_t> OpaqueFlags {};
    const uint64_t       Signature = EvaluateMaterialOpacity(Scene.MaterialRegister, OpaqueFlags);
    std::vector<std::shared_ptr<const SpatialAcceleration::CompressedBvh8Blas>> Networks {};
    SpatialAcceleration::SharedAccelerationRepository::Instance().ResolveOrBakeCwbvhBlasBatch(Pyramids, Signature, &OpaqueFlags, Networks);
}

} // namespace Frontier::GeometricRaster
