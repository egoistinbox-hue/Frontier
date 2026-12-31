/*============================================================================================================================================
                                                             CONTIGUOUSREGISTER.CPP
============================================================================================================================================*/
// 🧩 Finds the growth rule of a token across the libraries

//----------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//----------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/ContiguousRegister.h"

namespace Frontier::GeometrySpace::Contiguous
{

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

const ContiguousGrowthRule* RetrieveContiguousRule(std::string_view Token) noexcept
{
    for (const std::span<const ContiguousGrowthRule> Library : { EnumerateColumnarCactusRules(), EnumerateGlobularCactusRules(), EnumerateOpuntioidRules(), EnumerateAgavoidRules(), EnumerateAloeRules(), EnumerateLeafSucculentRules(), EnumerateStemSucculentRules(), EnumerateCaudexRules(), EnumerateDesertTreeRules(), EnumerateDesertShrubRules(), EnumerateFanPalmRules(), EnumeratePlantainRules(), EnumerateGrassRules(), EnumerateWildflowerRules() })
    {
        for (const ContiguousGrowthRule& Rule : Library)
        {
            if (Rule.Token == Token) return &Rule;
        }
    }
    return nullptr;
}

} // namespace Frontier::GeometrySpace::Contiguous
