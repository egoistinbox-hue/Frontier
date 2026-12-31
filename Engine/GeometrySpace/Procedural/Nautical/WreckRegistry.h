/*============================================================================================================================================
                                                             WRECKREGISTRY.H
============================================================================================================================================*/
// 🧩 Shipwreck sites described by how the ship actually failed, seeded variants of them, and a derivation that wrecks any registered vessel

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/GroundField.h"
#include "Engine/GeometrySpace/Procedural/Nautical/VesselSpecification.h"

#include <string_view>

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

enum class MastFate : uint8_t { Standing, Leaning, Stump, Overside, Gone };

struct HullCut { double Station = 0.5, Gap = 0.8, Yaw = 0.0, Pitch = 0.0, Roll = 0.0, Drop = 0.0; }; // [0-1], [m], [°], [°], [°], [m]
struct HullBreach { double Station = 0.5, Height = 0.0, Radius = 1.0, Side = 1.0; };                  // [0-1], [m], [m], [-]

struct WreckSpecification
{
    std::string    Key {}, Name {}, Vessel {};
    int64_t        Seed   = 1;
    GroundCategory Ground = GroundCategory::Beach;
    std::string    Light {}, Cause {}, Story {};
    double         Age = 0.5;                                           // [0-1] - Fresh to skeletal
    std::vector<HullCut> Cuts {};
    double         Roll = 0.0, Pitch = 0.0, Yaw = 0.0;                  // [°]
    double         Bury = 1.0, Hog = 0.0, Splay = 0.0;                  // [m], [m], [-] - Sunk into the bed, drooping ends, sides leaning out
    double         Strip = 0.0, DeckLoss = 0.0, Canvas = 0.0;           // [0-1]
    std::vector<MastFate>   Masts {};
    double         Growth = 0.0, Sediment = 0.0, Scatter = 0.5;         // [0-1]
    std::vector<HullBreach> Breaches {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] const std::vector<WreckSpecification>& EnumerateWrecks();
[[nodiscard]] const WreckSpecification&              QueryWreck(std::string_view Key); // Falls back to the first site

// Another wreck of the same kind: other cuts, other list, other losses.
[[nodiscard]] WreckSpecification VaryWreck(const WreckSpecification& Source, int64_t Seed, double Age);

// A plausible wreck of any registered vessel, for ships that have no authored site.
[[nodiscard]] WreckSpecification DeriveWreck(const VesselSpecification& Vessel, GroundCategory Ground, double Age, int64_t Seed);

} // namespace Frontier::GeometrySpace::Nautical
