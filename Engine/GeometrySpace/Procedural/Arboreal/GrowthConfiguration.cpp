/*============================================================================================================================================
                                                          GROWTHCONFIGURATION.CPP
============================================================================================================================================*/
// 🧩 Parameter table and range enforcement for GrowthConfiguration

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthConfiguration.h"

#include <algorithm>
#include <array>
#include <cmath>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::span<const GrowthParameterEntry> QueryGrowthParameters() noexcept
{
    static constexpr std::array<GrowthParameterEntry, 13u> Table =
    {{
        { "stature",         "Stature",         "Proportions",  0.50f, 1.50f, &GrowthConfiguration::Stature        },
        { "girth",           "Girth",           "Proportions",  0.60f, 1.60f, &GrowthConfiguration::Girth          },
        { "crown_spread",    "Crown spread",    "Proportions",  0.50f, 1.60f, &GrowthConfiguration::CrownSpread    },
        { "branch_density",  "Branch density",  "Branching",    0.50f, 1.50f, &GrowthConfiguration::BranchDensity  },
        { "gnarl",           "Gnarl",           "Branching",    0.00f, 2.50f, &GrowthConfiguration::Gnarl          },
        { "droop",           "Droop",           "Branching",   -1.00f, 1.00f, &GrowthConfiguration::Droop          },
        { "asymmetry",       "Asymmetry",       "Branching",    0.00f, 2.50f, &GrowthConfiguration::Asymmetry      },
        { "basal_flare",     "Basal flare",     "Roots",        0.20f, 1.80f, &GrowthConfiguration::BasalFlare     },
        { "root_exposure",   "Root exposure",   "Roots",        0.00f, 2.00f, &GrowthConfiguration::RootExposure   },
        { "foliage_density", "Foliage density", "Foliage",      0.00f, 1.60f, &GrowthConfiguration::FoliageDensity },
        { "leaf_scale",      "Leaf scale",      "Foliage",      0.60f, 1.60f, &GrowthConfiguration::LeafScale      },
        { "fruiting",        "Fruiting",        "Foliage",      0.00f, 2.00f, &GrowthConfiguration::Fruiting       },
        { "autumn_tint",     "Autumn tint",     "Foliage",      0.00f, 1.00f, &GrowthConfiguration::AutumnTint     },
    }};
    return Table;
}

GrowthConfiguration ConstrainConfiguration(GrowthConfiguration Configuration) noexcept
{
    const GrowthConfiguration Typical {};
    for (const GrowthParameterEntry& Entry : QueryGrowthParameters())
    {
        float& Scalar = Configuration.*Entry.Field;
        Scalar        = std::isfinite(Scalar) ? std::clamp(Scalar, Entry.Minimum, Entry.Maximum) : Typical.*Entry.Field;
    }
    Configuration.Detail = std::min(Configuration.Detail, DetailTier::Cinematic);
    return Configuration;
}

} // namespace Frontier::GeometrySpace::Arboreal
