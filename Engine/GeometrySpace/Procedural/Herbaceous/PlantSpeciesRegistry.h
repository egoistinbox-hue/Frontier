/*============================================================================================================================================
                                                           PLANTSPECIESREGISTRY.H
============================================================================================================================================*/
// 🧩 Token-addressed plant registry; projects add their own species at start-up without touching engine files

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpecies.h"

#include <memory>
#include <span>
#include <string_view>
#include <vector>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    SPECIES REGISTRY
//------------------------------------------------------------------------------------------------------------------------

class PlantSpeciesRegistry
{
public:
    PlantSpeciesRegistry() = default;

    // Shared registry preloaded with the swamp library. ⚠️ Register further species before worker threads start building.
    [[nodiscard]] static PlantSpeciesRegistry& Global();

    // Add one species. Rejects empty or duplicate tokens and species without shoot rules.
    bool RegisterSpecies(PlantSpecies Definition);

    [[nodiscard]] const PlantSpecies* FindSpecies(std::string_view Token) const noexcept;

    // Enumerate species in registration order. Addresses stay valid for the lifetime of the registry.
    [[nodiscard]] std::span<const std::unique_ptr<const PlantSpecies>> QuerySpecies() const noexcept { return Definitions; }

private:
    std::vector<std::unique_ptr<const PlantSpecies>> Definitions {}; // [-] - Registered species
};

} // namespace Frontier::GeometrySpace::Herbaceous
