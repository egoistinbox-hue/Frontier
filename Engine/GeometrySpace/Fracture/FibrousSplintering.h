/*============================================================================================================================================
                                                          FIBROUSSPLINTERING.H
============================================================================================================================================*/
// 🧩 Volume-conserving timber fracture: splits along the grain and Weibull-staggered oblique tears cut with the exact flat-array clipper

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Fracture/FastRuntimeFracture.h"

#include <array>
#include <memory>
#include <span>
#include <vector>

namespace Frontier::GeometrySpace::Fracture
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct SplinterPiece
{
    FlatConvexCell Solid   {};      // [-] - Closed convex piece; positive face tokens mark fresh wood
    bool           FarSide = false; // [-] - Belongs to the neighbour beyond the joint
};

struct SplinterReceipt
{
    uint32_t PieceCount     = 0u;  // [count]
    double   SourceVolumeM3 = 0.0; // [m^3] - Timber taken out of the structure
    double   KeptVolumeM3   = 0.0; // [m^3] - Timber returned as pieces; equals the source when nothing is lost
    double   FreshAreaM2    = 0.0; // [m^2] - Newly exposed wood
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// 💡 Generic fibrous solvers cut a member into equal blocks. Real timber parts into strips that each tear at their own flaw, which is what reads as
//    broken wood. Works on any convex member and any grain direction, so masts, planks, beams and building timber share it
class FibrousSplintering
{
public:
    explicit FibrousSplintering(DeterministicRandomStream Stream);

    // Convex cell between two matching rings; side quads are split so that twisted timbers stay closed.
    [[nodiscard]] static FlatConvexCell ConstructPrism(std::span<const std::array<double, 3u>> NearRing, std::span<const std::array<double, 3u>> FarRing);

    // Part a member across its fibres. The grain points toward the neighbour that takes the far pieces.
    [[nodiscard]] const std::vector<SplinterPiece>& Tear(const FlatConvexCell& Solid, const std::array<double, 3u>& Grain);

    // Break a member into free shards with long axes along the grain.
    [[nodiscard]] const std::vector<SplinterPiece>& Shatter(const FlatConvexCell& Solid, const std::array<double, 3u>& Grain, uint32_t PieceCount);

    [[nodiscard]] const SplinterReceipt& InspectReceipt() const noexcept { return Receipt; }

private:
    enum class ClipOutcome : uint8_t { Divided, FrontOnly, BackOnly };
    [[nodiscard]] ClipOutcome Clip(const FlatConvexCell& Solid, const std::array<double, 3u>& Normal, double Offset, FlatConvexCell& Front, FlatConvexCell& Back);
    void                      Keep(FlatConvexCell&& Solid, bool FarSide);

    DeterministicRandomStream        Random;
    std::unique_ptr<FlatClipScratch> Scratch; // Heap storage: the scratch arrays exceed 100 KiB
    std::vector<SplinterPiece>       Pieces  {};
    std::vector<FlatConvexCell>      Parts   {};
    SplinterReceipt                  Receipt {};
    int32_t                          CutToken = 0;
};

} // namespace Frontier::GeometrySpace::Fracture
