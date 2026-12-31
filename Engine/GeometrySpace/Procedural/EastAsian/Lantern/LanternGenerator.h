/*============================================================================================================================================
                                                             LANTERNGENERATOR.H
============================================================================================================================================*/
// 🧩 Twenty-eight Chinese, Japanese, Korean and Vietnamese lanterns assembled from the EastAsian foundation; one seed decides size, joinery and finish

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/SuspensionFitting.h"
#include "Engine/GeometrySpace/Procedural/Structural/SurfaceContactAudit.h"

namespace Frontier::GeometrySpace::EastAsian
{

using Structural::ContactPolicy;
using Structural::SupportCategory;

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

// 📝 Order follows the web register. Append only; saved documents keep the token, not the number
enum class LanternProgramme : uint8_t
{
    HexagonalPalace    = 0u,  SpinedPalace     = 1u,  OctagonalLattice = 2u,  RibbedOctagon   = 3u,  RamsHorn       = 4u,  InterlockedLozenge = 5u,
    PagodaTower        = 6u,  SatelliteBearer    = 7u,  RitualCanopy      = 8u,  TrottingHorse   = 9u,  LotusOffering  = 10u, ObonKiriko         = 11u,
    WeddingSilk        = 12u, WovenGate        = 13u, HuizhouFish      = 14u, HoiAnSilk       = 15u, BowPaper       = 16u, GifuPaper          = 17u,
    LanternString      = 18u, DragonBracket    = 19u, WallOriel        = 20u, HangingBronze   = 21u, PalaceRoadLamp = 22u, ImperialSquare     = 23u,
    TwinArmMast        = 24u, DragonMast       = 25u, KasugaStone      = 26u, StreetCorner    = 27u,
};

inline constexpr uint32_t LanternProgrammeCount = 28u;

enum class LanternCategory : uint8_t { Palace = 0u, Ceremonial = 1u, Facade = 2u, Street = 3u };

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct LanternDescriptor
{
    LanternProgramme Programme = LanternProgramme::HexagonalPalace;
    LanternCategory  Category  = LanternCategory::Palace;
    const char*      Token     = "";                        // [-] - Same token as the web register
    const char*      Title     = "";                        // [-]
    const char*      Native    = "";                        // [-] - Name in its own writing
    const char*      Origin    = "";                        // [-]
    SupportCategory  Support   = SupportCategory::Suspension;
};

// 📝 A finished lantern: the component register, the lights inside it and the support it was built for
struct LanternWork
{
    BuildingAssembly          Assembly;
    std::vector<LightStation> Lights {};
    ContactPolicy             Policy {}; // [-] - Hand this to AuditSurfaceContact

    explicit LanternWork(uint64_t Seed) : Assembly(Seed) {}
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] std::span<const LanternDescriptor> QueryLanternRegister() noexcept;
[[nodiscard]] const LanternDescriptor&           DescribeLantern(LanternProgramme Programme) noexcept;
[[nodiscard]] const LanternDescriptor*           ResolveLantern(std::string_view Token) noexcept; // Null when the token is unknown

// Construct one lantern in metres, z up. Hanging work ends in a cord whose upper end is Policy.AnchorHeight; standing work rests on z = 0;
// wall work is fixed to the plane y = 0 and faces −y. Identical arguments return identical geometry on every compiler.
[[nodiscard]] LanternWork ConstructLantern(LanternProgramme Programme, uint32_t Seed);

} // namespace Frontier::GeometrySpace::EastAsian
