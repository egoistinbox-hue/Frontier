/*============================================================================================================================================
                                                              PLANTAINLIBRARY.CPP
============================================================================================================================================*/
// 🧩 Growth rules, one closed skin each: bananas

//----------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//----------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/ContiguousRegister.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/OrganFormulation.h"
#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/PlantainGrowth.h"

#include <array>
#include <cmath>

namespace Frontier::GeometrySpace::Contiguous
{

//----------------------------------------------------------------------------------------------------------------------
//                                                     GROWTH RULES
//----------------------------------------------------------------------------------------------------------------------

namespace
{

void GrowEthiopianBanana(ContiguousSurface& Skin, const GrowthSettings& Settings, GrowthRandom Random)
{
    GrowPlantain(Skin, Settings, FormulateEthiopianBanana(), Random);
}

} // namespace

//----------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//----------------------------------------------------------------------------------------------------------------------

std::span<const ContiguousGrowthRule> EnumeratePlantainRules() noexcept
{
    static constexpr std::array<ContiguousGrowthRule, 1u> Rules
    {{
        { "ethiopian_banana", GrowEthiopianBanana },
    }};
    return Rules;
}

} // namespace Frontier::GeometrySpace::Contiguous
