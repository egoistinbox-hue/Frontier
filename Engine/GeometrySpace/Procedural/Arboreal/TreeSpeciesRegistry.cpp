/*============================================================================================================================================
                                                          TREESPECIESREGISTRY.CPP
============================================================================================================================================*/
// 🧩 Registration, lookup and first-use construction of the shared registry

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/TreeSpeciesRegistry.h"

#include "Engine/GeometrySpace/Procedural/Arboreal/RedwoodLibrary.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/SwampTreeLibrary.h"

#include <utility>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

TreeSpeciesRegistry& TreeSpeciesRegistry::Global()
{
    static TreeSpeciesRegistry Shared = []
    {
        TreeSpeciesRegistry Registry {};
        RegisterSwampTreeLibrary(Registry);
        RegisterRedwoodLibrary(Registry);
        return Registry;
    }();
    return Shared;
}

bool TreeSpeciesRegistry::RegisterSpecies(TreeSpecies Definition)
{
    if (Definition.Token.empty() || Definition.GrowthSequence.empty() || FindSpecies(Definition.Token) != nullptr) return false;
    Definitions.push_back(std::make_unique<const TreeSpecies>(std::move(Definition)));
    return true;
}

const TreeSpecies* TreeSpeciesRegistry::FindSpecies(std::string_view Token) const noexcept
{
    for (const std::unique_ptr<const TreeSpecies>& Entry : Definitions)
    {
        if (Entry->Token == Token) return Entry.get();
    }
    return nullptr;
}

} // namespace Frontier::GeometrySpace::Arboreal
