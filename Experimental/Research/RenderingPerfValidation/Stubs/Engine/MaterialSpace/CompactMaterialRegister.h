// Stub: one grey material behind the two queries that ToroidalSurfelClipmap.cpp calls.
#pragma once

#include <cstdint>

namespace Frontier::MaterialSpace
{

struct LinearColourStub
{
    float R = 0.7f, G = 0.7f, B = 0.7f; // [-]
};

struct DiffuseLayerStub
{
    LinearColourStub BaseColor {};
    float BaseWeight = 1.0f; // [-]
};

struct SpecularLayerStub
{
    float Roughness = 0.6f, Metalness = 0.0f; // [-]
};

struct SurfaceMaterialStub
{
    DiffuseLayerStub Diffuse {};
    SpecularLayerStub Specular {};
};

class CompactMaterialRegister
{
public:
    [[nodiscard]] uint32_t QuerySlotCount() const noexcept { return 1u; }
    [[nodiscard]] const SurfaceMaterialStub& InspectAuthoredMaterial(uint32_t) const noexcept { return Material; }

private:
    SurfaceMaterialStub Material {};
};

} // namespace Frontier::MaterialSpace
