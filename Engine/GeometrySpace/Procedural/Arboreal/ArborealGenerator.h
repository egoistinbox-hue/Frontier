/*============================================================================================================================================
                                                            ARBOREALGENERATOR.H
============================================================================================================================================*/
// 🧩 Bridges registered tree species into ProceduralGeometryRegistry as "arboreal.<token>" generators producing PolygonNetwork

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/TreeConstruction.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/TreeSpeciesRegistry.h"
#include "Engine/GeometrySpace/Procedural/ProceduralGeometry.h"

#include <string>
#include <vector>

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       GENERATOR
//------------------------------------------------------------------------------------------------------------------------

class ArborealGenerator final : public IProceduralGeometryGenerator
{
public:
    // ⚠️ SpeciesDefinition must outlive the generator; species owned by TreeSpeciesRegistry::Global() always do
    explicit ArborealGenerator(const TreeSpecies& SpeciesDefinition);

    [[nodiscard]] std::string_view                               QueryTypeId() const noexcept override { return TypeToken; }
    [[nodiscard]] std::string_view                               QueryDisplayName() const noexcept override { return Species.VernacularName; }
    [[nodiscard]] ProceduralGeometryDomain                       QueryDomain() const noexcept override { return ProceduralGeometryDomain::Botanical; }
    [[nodiscard]] std::span<const ProceduralParameterDescriptor> QueryParameterSchema() const noexcept override { return Schema; }
    [[nodiscard]] ProceduralParameterSet                         BuildDefaultParameters() const override;
    [[nodiscard]] bool Generate(const ProceduralParameterSet& Params, ProceduralGeometryOutput& OutResult) const override;

private:
    const TreeSpecies&                         Species;      // [-] - Definition grown by this generator
    std::string                                TypeToken {}; // [-] - "arboreal.<token>"
    std::vector<ProceduralParameterDescriptor> Schema    {}; // [-] - Seed, detail, sidedness and every GrowthParameterEntry
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Translate inspector parameters into a growth configuration; absent keys keep their typical setting.
[[nodiscard]] GrowthConfiguration InterpretParameters(const ProceduralParameterSet& Params);

// Convert finished geometry into the engine's half-edge network. Part groups: 0 bole, 1 boughs and twigs, 2 roots, 3 foliage, 4 fruit.
// 📝 Leaves are single sheets; TwoSidedFoliage adds mirrored sheets for passes that cull back faces.
void ConvertToPolygonNetwork(const TreeGeometry& Geometry, bool TwoSidedFoliage, PolygonNetwork& Network);

// Register one generator per species. Returns the number of generators that were accepted.
uint32_t RegisterArborealGenerators(ProceduralGeometryRegistry& Registry, const TreeSpeciesRegistry& Species = TreeSpeciesRegistry::Global());

} // namespace Frontier::GeometrySpace::Arboreal
