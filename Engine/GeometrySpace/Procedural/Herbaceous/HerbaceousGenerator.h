/*============================================================================================================================================
                                                           HERBACEOUSGENERATOR.H
============================================================================================================================================*/
// 🧩 Bridges registered plant species into ProceduralGeometryRegistry as "herbaceous.<token>" generators producing PolygonNetwork

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpeciesRegistry.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/StandConstruction.h"
#include "Engine/GeometrySpace/Procedural/ProceduralGeometry.h"

#include <string>
#include <vector>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       GENERATOR
//------------------------------------------------------------------------------------------------------------------------

class HerbaceousGenerator final : public IProceduralGeometryGenerator
{
public:
    // ⚠️ SpeciesDefinition must outlive the generator; species owned by PlantSpeciesRegistry::Global() always do
    explicit HerbaceousGenerator(const PlantSpecies& SpeciesDefinition);

    [[nodiscard]] std::string_view                               QueryTypeId() const noexcept override { return TypeToken; }
    [[nodiscard]] std::string_view                               QueryDisplayName() const noexcept override { return Species.VernacularName; }
    [[nodiscard]] ProceduralGeometryDomain                       QueryDomain() const noexcept override { return ProceduralGeometryDomain::Botanical; }
    [[nodiscard]] std::span<const ProceduralParameterDescriptor> QueryParameterSchema() const noexcept override { return Schema; }
    [[nodiscard]] ProceduralParameterSet                         BuildDefaultParameters() const override;
    [[nodiscard]] bool Generate(const ProceduralParameterSet& Params, ProceduralGeometryOutput& OutResult) const override;

private:
    const PlantSpecies&                        Species;      // [-] - Definition grown by this generator
    std::string                                TypeToken {}; // [-] - "herbaceous.<token>"
    std::vector<ProceduralParameterDescriptor> Schema    {}; // [-] - Seed, detail, sidedness and every StandParameterEntry
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Translate inspector parameters into a stand configuration; absent keys keep their typical setting.
[[nodiscard]] StandConfiguration InterpretParameters(const ProceduralParameterSet& Params);

// Convert a finished stand into the engine's half-edge network. Part groups: 0 stems, 1 leaves, 2 flowers and fruit.
// 📝 Leaves and petals are single sheets; TwoSidedFoliage adds mirrored sheets for passes that cull back faces.
void ConvertToPolygonNetwork(const StandGeometry& Geometry, bool TwoSidedFoliage, PolygonNetwork& Network);

// Register one generator per species. Returns the number of generators that were accepted.
uint32_t RegisterHerbaceousGenerators(ProceduralGeometryRegistry& Registry, const PlantSpeciesRegistry& Species = PlantSpeciesRegistry::Global());

} // namespace Frontier::GeometrySpace::Herbaceous
