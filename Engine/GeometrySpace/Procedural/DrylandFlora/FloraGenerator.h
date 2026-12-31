/*============================================================================================================================================
                                                          FLORAGENERATOR.H
============================================================================================================================================*/
// 🧩 Bridges one-skin species into ProceduralGeometryRegistry as "flora.<token>" generators producing PolygonNetwork

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/FloraCatalogue.h"
#include "Engine/GeometrySpace/Procedural/ProceduralGeometry.h"

#include <string>
#include <vector>

namespace Frontier::GeometrySpace::DrylandFlora
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       GENERATOR
//------------------------------------------------------------------------------------------------------------------------

using Contiguous::Axis3D;
using Contiguous::SkinVertex;
using Contiguous::SurfaceAudit;

class FloraGenerator final : public IProceduralGeometryGenerator
{
public:
    // 📝 Species entries are constexpr data of the libraries and outlive every generator
    explicit FloraGenerator(const FloraEntry& SpeciesDefinition);

    [[nodiscard]] std::string_view                               QueryTypeId() const noexcept override { return TypeToken; }
    [[nodiscard]] std::string_view                               QueryDisplayName() const noexcept override { return Species.VernacularName; }
    [[nodiscard]] ProceduralGeometryDomain                       QueryDomain() const noexcept override { return ProceduralGeometryDomain::Botanical; }
    [[nodiscard]] std::span<const ProceduralParameterDescriptor> QueryParameterSchema() const noexcept override { return Schema; }
    [[nodiscard]] ProceduralParameterSet                         BuildDefaultParameters() const override;
    [[nodiscard]] bool Generate(const ProceduralParameterSet& Params, ProceduralGeometryOutput& OutResult) const override;

private:
    const FloraEntry&                   Species;      // [-] - Definition grown by this generator
    std::string                                TypeToken {}; // [-] - "flora.<token>"
    std::vector<ProceduralParameterDescriptor> Schema    {}; // [-] - Seed, detail, maturity, flowering, drought
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] GrowthSettings InterpretGrowthSettings(const ProceduralParameterSet& Params);

// Grow a species, verify that its skin is one closed piece and convert it. Returns false with a diagnostic when it is not.
[[nodiscard]] bool GenerateFlora(const FloraEntry& Species, const GrowthSettings& Settings, uint64_t ContentHash, ProceduralGeometryOutput& OutResult);

// Register one generator per species. Returns the number of generators that were accepted.
uint32_t RegisterFloraGenerators(ProceduralGeometryRegistry& Registry);

} // namespace Frontier::GeometrySpace::DrylandFlora
