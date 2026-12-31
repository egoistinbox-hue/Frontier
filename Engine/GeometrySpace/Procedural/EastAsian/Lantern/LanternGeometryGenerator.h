/*============================================================================================================================================
                                                         LANTERNGEOMETRYGENERATOR.H
============================================================================================================================================*/
// 🧩 Adapter that offers every lantern to the procedural geometry registry as "lantern.<token>"

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/Lantern/LanternGenerator.h"
#include "Engine/GeometrySpace/Procedural/ProceduralGeometry.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       GENERATOR
//------------------------------------------------------------------------------------------------------------------------

class LanternGeometryGenerator final : public IProceduralGeometryGenerator
{
public:
    explicit LanternGeometryGenerator(const LanternDescriptor& Definition);

    [[nodiscard]] std::string_view                               QueryTypeId() const noexcept override { return TypeToken; }
    [[nodiscard]] std::string_view                               QueryDisplayName() const noexcept override { return Descriptor.Title; }
    [[nodiscard]] ProceduralGeometryDomain                       QueryDomain() const noexcept override { return ProceduralGeometryDomain::Architectural; }
    [[nodiscard]] std::span<const ProceduralParameterDescriptor> QueryParameterSchema() const noexcept override { return Schema; }
    [[nodiscard]] ProceduralParameterSet                         BuildDefaultParameters() const override;
    [[nodiscard]] bool Generate(const ProceduralParameterSet& Parameters, ProceduralGeometryOutput& OutResult) const override;

private:
    const LanternDescriptor&                   Descriptor;   // [-] - Entry of the constant lantern register
    std::string                                TypeToken {}; // [-] - "lantern.<token>"
    std::vector<ProceduralParameterDescriptor> Schema    {}; // [-] - Seed, scale, origin placement
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Convert any finished building register into the engine's half-edge network, one part group per finish.
// 📝 Not tied to lanterns: the coming building generator can hand its own BuildingSurface to the same function.
void ConvertToPolygonNetwork(const BuildingSurface& Surface, Axis3D Offset, float Scale, PolygonNetwork& Network, std::vector<ProceduralSubPartTag>& SubParts);

// Register one generator per lantern. Returns the number of generators that were accepted.
uint32_t RegisterLanternGenerators(ProceduralGeometryRegistry& Registry);

} // namespace Frontier::GeometrySpace::EastAsian
