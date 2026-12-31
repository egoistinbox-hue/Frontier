/*============================================================================================================================================
                                                              MARINEREGISTER.H
============================================================================================================================================*/
// 🧩 One entry span per library and the joined register of all marine species

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                      INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/MarineFlora/ThallusGrowth.h"

namespace Frontier::GeometrySpace::MarineFlora
{

//------------------------------------------------------------------------------------------------------------------------
//                                                     LIBRARIES
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] std::span<const MarineEntry> EnumerateKelps() noexcept; // [-] - KelpLibrary.cpp
[[nodiscard]] std::span<const MarineEntry> EnumerateWracks() noexcept; // [-] - WrackLibrary.cpp
[[nodiscard]] std::span<const MarineEntry> EnumerateBrownFans() noexcept; // [-] - BrownFanLibrary.cpp
[[nodiscard]] std::span<const MarineEntry> EnumerateRedAlgae() noexcept; // [-] - RedAlgaeLibrary.cpp
[[nodiscard]] std::span<const MarineEntry> EnumerateCalcifiedAlgae() noexcept; // [-] - CalcifiedAlgaeLibrary.cpp
[[nodiscard]] std::span<const MarineEntry> EnumerateGreenAlgae() noexcept; // [-] - GreenAlgaeLibrary.cpp
[[nodiscard]] std::span<const MarineEntry> EnumerateSeagrasses() noexcept; // [-] - SeagrassLibrary.cpp
[[nodiscard]] std::span<const MarineEntry> EnumerateEstuaryPlants() noexcept; // [-] - EstuaryLibrary.cpp

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// All species in the order of the libraries. The span stays valid for the whole run.
[[nodiscard]] std::span<const MarineEntry> EnumerateMarineFlora();
[[nodiscard]] const MarineEntry*           RetrieveMarineEntry(std::string_view Token);

// Grow one individual. Equal entries and settings give identical geometry; normals and vantages are resolved. Thread-safe.
[[nodiscard]] MarineSpecimen ConstructMarineSpecimen(const MarineEntry& Entry, const MarineSettings& Settings);

} // namespace Frontier::GeometrySpace::MarineFlora
