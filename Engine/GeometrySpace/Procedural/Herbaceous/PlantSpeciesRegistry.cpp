/*============================================================================================================================================
                                                          PLANTSPECIESREGISTRY.CPP
============================================================================================================================================*/
// 🧩 Registration, lookup and first-use construction of the shared plant registry

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpeciesRegistry.h"

#include "Engine/GeometrySpace/Procedural/Herbaceous/FernLibrary.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/SwampPlantLibrary.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/TropicalLibrary.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/WetlandLibrary.h"

#include <utility>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

PlantSpeciesRegistry& PlantSpeciesRegistry::Global()
{
    static PlantSpeciesRegistry Shared = []
    {
        PlantSpeciesRegistry Registry {};
        RegisterSwampPlantLibrary(Registry);
        RegisterFernLibrary(Registry);
        RegisterWetlandLibrary(Registry);
        RegisterTropicalLibrary(Registry);
        return Registry;
    }();
    return Shared;
}

bool PlantSpeciesRegistry::RegisterSpecies(PlantSpecies Definition)
{
    if (Definition.Token.empty() || Definition.ShootSequence.empty() || FindSpecies(Definition.Token) != nullptr) return false;
    Definitions.push_back(std::make_unique<const PlantSpecies>(std::move(Definition)));
    return true;
}

const PlantSpecies* PlantSpeciesRegistry::FindSpecies(std::string_view Token) const noexcept
{
    for (const std::unique_ptr<const PlantSpecies>& Entry : Definitions)
    {
        if (Entry->Token == Token) return Entry.get();
    }
    return nullptr;
}

} // namespace Frontier::GeometrySpace::Herbaceous
