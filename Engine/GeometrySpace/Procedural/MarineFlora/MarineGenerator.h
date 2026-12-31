/*============================================================================================================================================
                                                             MARINEGENERATOR.H
============================================================================================================================================*/
// 🧩 Offers marine species to ProceduralGeometryRegistry as "marine.<token>" generators producing PolygonNetwork

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                      INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/MarineFlora/MarineRegister.h"
#include "Engine/GeometrySpace/Procedural/ProceduralGeometry.h"

#include <string>
#include <vector>

namespace Frontier::GeometrySpace::MarineFlora
{

//------------------------------------------------------------------------------------------------------------------------
//                                                     GENERATOR
//------------------------------------------------------------------------------------------------------------------------

class MarineGenerator final : public IProceduralGeometryGenerator
{
public:
    // 📝 Entries live in EnumerateMarineFlora and outlive every generator
    explicit MarineGenerator(const MarineEntry& SpeciesDefinition);

    [[nodiscard]] std::string_view                               QueryTypeId() const noexcept override { return TypeToken; }
    [[nodiscard]] std::string_view                               QueryDisplayName() const noexcept override { return Species.VernacularName; }
    [[nodiscard]] ProceduralGeometryDomain                       QueryDomain() const noexcept override { return ProceduralGeometryDomain::Botanical; }
    [[nodiscard]] std::span<const ProceduralParameterDescriptor> QueryParameterSchema() const noexcept override { return Schema; }
    [[nodiscard]] ProceduralParameterSet                         BuildDefaultParameters() const override;
    [[nodiscard]] bool Generate(const ProceduralParameterSet& Params, ProceduralGeometryOutput& OutResult) const override;

private:
    const MarineEntry&                         Species;      // [-] - Definition grown by this generator
    std::string                                TypeToken {}; // [-] - "marine.<token>"
    std::vector<ProceduralParameterDescriptor> Schema    {}; // [-] - Seed, detail, maturity, fertility, current, wear
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] MarineSettings InterpretMarineSettings(const ProceduralParameterSet& Params);

// Grow a species, verify that its skin is one closed piece and convert it. Returns false with a diagnostic when it is not.
[[nodiscard]] bool GenerateMarineFlora(const MarineEntry& Species, const MarineSettings& Settings, uint64_t ContentHash, ProceduralGeometryOutput& OutResult);

// Register one generator per species. Returns the number of generators that were taken in.
uint32_t RegisterMarineGenerators(ProceduralGeometryRegistry& Registry);

} // namespace Frontier::GeometrySpace::MarineFlora
