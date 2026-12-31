/*============================================================================================================================================
                                                              GRAFTEDREGISTRY.H
============================================================================================================================================*/
// 🧩 Registered dryland species and the function that grows one individual into a single closed surface

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/GraftedSpecies.h"

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Species in interface order. Entries live for the duration of the program.
[[nodiscard]] const std::vector<GraftedSpecies>& QueryGraftedSpecies();

[[nodiscard]] const GraftedSpecies* FindGraftedSpecies(std::string_view Token);

// Grow one individual and evaluate its normals. The result holds exactly one closed surface.
[[nodiscard]] GraftedSite GrowIndividual(const GraftedSpecies& Species, const GraftedConfiguration& Configuration);

// Libraries. Each appends its species.
void AppendCacti(std::vector<GraftedSpecies>& Registry);
void AppendRosettes(std::vector<GraftedSpecies>& Registry);
void AppendSucculents(std::vector<GraftedSpecies>& Registry);
void AppendIslands(std::vector<GraftedSpecies>& Registry);
void AppendOasis(std::vector<GraftedSpecies>& Registry);
void AppendShrubs(std::vector<GraftedSpecies>& Registry);
void AppendGrasses(std::vector<GraftedSpecies>& Registry);
void AppendDesertFlowers(std::vector<GraftedSpecies>& Registry);
void AppendBananas(std::vector<GraftedSpecies>& Registry);

} // namespace Frontier::GeometrySpace::Grafted
