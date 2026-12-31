/*============================================================================================================================================
                                                           STANDCONFIGURATION.CPP
============================================================================================================================================*/
// 🧩 Parameter table and range enforcement for StandConfiguration

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/StandConfiguration.h"

#include <algorithm>
#include <array>
#include <cmath>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::span<const StandParameterEntry> QueryStandParameters() noexcept
{
    static constexpr std::array<StandParameterEntry, 12u> Table =
    {{
        { "stature",     "Stature",      "Stand",    0.50f, 1.60f, &StandConfiguration::Stature    },
        { "shoot_count", "Shoot count",  "Stand",    0.20f, 2.00f, &StandConfiguration::ShootCount },
        { "spread",      "Spread",       "Stand",    0.50f, 2.00f, &StandConfiguration::Spread     },
        { "water_depth", "Water depth",  "Stand",    0.00f, 2.00f, &StandConfiguration::WaterDepth },
        { "leaf_count",  "Leaf count",   "Leaves",   0.30f, 1.60f, &StandConfiguration::LeafCount  },
        { "leaf_width",  "Leaf width",   "Leaves",   0.60f, 1.50f, &StandConfiguration::LeafWidth  },
        { "arch",        "Arch",         "Leaves",   0.20f, 1.80f, &StandConfiguration::Arch       },
        { "variation",   "Variation",    "Leaves",   0.00f, 2.00f, &StandConfiguration::Variation  },
        { "wind_damage", "Wind damage",  "Leaves",   0.00f, 2.50f, &StandConfiguration::WindDamage },
        { "flowering",   "Flowering",    "Season",   0.00f, 2.50f, &StandConfiguration::Flowering  },
        { "senescence",  "Senescence",   "Season",   0.00f, 1.00f, &StandConfiguration::Senescence },
        { "root_system", "Root system",  "Ground",   0.00f, 1.60f, &StandConfiguration::RootSystem },
    }};
    return Table;
}

StandConfiguration ConstrainConfiguration(StandConfiguration Configuration) noexcept
{
    const StandConfiguration Typical {};
    for (const StandParameterEntry& Entry : QueryStandParameters())
    {
        float& Scalar = Configuration.*Entry.Field;
        Scalar        = std::isfinite(Scalar) ? std::clamp(Scalar, Entry.Minimum, Entry.Maximum) : Typical.*Entry.Field;
    }
    Configuration.Detail = std::min(Configuration.Detail, DetailTier::Cinematic);
    if (Configuration.WaterElevation.has_value() && !std::isfinite(*Configuration.WaterElevation)) Configuration.WaterElevation.reset();
    return Configuration;
}

} // namespace Frontier::GeometrySpace::Herbaceous
