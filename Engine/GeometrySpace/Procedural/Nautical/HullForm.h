/*============================================================================================================================================
                                                               HULLFORM.H
============================================================================================================================================*/
// 🧩 Analytic hull surface: raked stem, tucked stern, V-to-bilge sections, tumblehome, flare and swept castle rails (+X bow, +Y port, +Z up)

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselSpecification.h"

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// 📝 The surface is addressed by station t (0 stern, 1 bow) and height z. Relative height v is 0 at the keel and 1 at the deck line
class HullForm
{
public:
    static constexpr int LookupX = 128; // [count] - Fore-and-aft samples of the half-breadth lookup
    static constexpr int LookupZ = 48;  // [count] - Vertical samples

    explicit HullForm(const VesselSpecification& Specification);

    [[nodiscard]] double Sheer(double t) const noexcept;       // [m] - Weather deck at the side
    [[nodiscard]] double KeelLine(double t) const noexcept;    // [m]
    [[nodiscard]] double TopLine(double t) const noexcept;     // [m] - Top of the solid side, swept between waist and castles
    [[nodiscard]] double StemLine(double v) const noexcept;    // [m] - Fore end at relative height v
    [[nodiscard]] double CounterLine(double v) const noexcept; // [m] - After end at relative height v

    [[nodiscard]] double Relative(double t, double z) const noexcept;
    [[nodiscard]] double HalfBreadth(double t, double z) const noexcept;
    [[nodiscard]] Axis3  Point(double t, double z, double Side = 1.0) const noexcept;
    [[nodiscard]] Axis3  Outward(double t, double z, double Side = 1.0) const noexcept;
    [[nodiscard]] double StationAt(double x, double z) const noexcept;
    [[nodiscard]] double BreadthAt(double x, double z) const noexcept;                       // Tabulated half breadth; zero outside the hull
    [[nodiscard]] double DeckBreadth(double x, double z, double Inset = 0.3) const noexcept; // Half breadth inside the planking

    // Height that splits the girth between two lines evenly, so strakes taper toward the ends like real planking.
    [[nodiscard]] double GirthHeight(double t, double Low, double High, double Fraction) const noexcept;

    VesselSpecification Spec {};                                // [-] - Proportions the surface was derived from
    std::vector<float>  Lookup {};                              // [m] - LookupX * LookupZ half breadths
    double LowX = 0.0, HighX = 0.0, LowZ = 0.0, HighZ = 0.0;    // [m] - Lookup bounds
};

} // namespace Frontier::GeometrySpace::Nautical
