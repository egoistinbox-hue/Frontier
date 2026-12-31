/*============================================================================================================================================
                                                           PORTRAITRASTERIZER.H
============================================================================================================================================*/
// 🧩 CPU visibility rasterizer for vegetation portraits: solar shadow depth, occluded sky dome, leaf transmission, water film

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthAlgebra.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/GrowthRandom.h"
#include "Engine/GeometrySpace/Procedural/Arboreal/PolygonSurface.h"

#include <array>
#include <cstdint>
#include <vector>

namespace Frontier::Exhibits
{

using GeometrySpace::Arboreal::Axis3D;
using GeometrySpace::Arboreal::PolygonSurface;

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class TissueCategory : uint8_t
{
    Opaque = 0u, // [-] - Bark, stems, soil
    Lamina = 1u, // [-] - Leaves: thin, waxy, transmit yellow-green light
    Petal  = 2u, // [-] - Petals: thin, matt, transmit their own colour
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct PortraitVertex
{
    Axis3D Position  {};    // [m]   - World position
    Axis3D Normal    {};    // [-]   - Smooth normal
    Axis3D Albedo    {};    // [0-1] - Scene-linear pigment
    Axis3D Underside {};    // [0-1] - Pigment seen from the lower side of a sheet
};

struct PortraitTriangle
{
    std::array<uint32_t, 3u> Corners {};                         // [idx] - Vertex loop
    TissueCategory           Tissue  = TissueCategory::Opaque;   // [-]   - Shading response
};

struct PortraitCamera
{
    Axis3D Focus          {};        // [m] - Point in the image centre
    float  Yaw            = 0.6f;    // [rad] - Orbit around the vertical
    float  Pitch          = 0.12f;   // [rad] - Elevation of the lens above the focus
    float  Distance       = 5.0f;    // [m] - Lens to focus
    float  FieldOfView    = 0.50f;   // [rad] - Vertical opening
};

struct PortraitSettings
{
    uint32_t Width          = 1200u;                        // [px]  - Output width
    uint32_t Height         = 900u;                         // [px]  - Output height
    uint32_t Supersampling  = 2u;                           // [-]   - Samples per pixel edge
    uint32_t SkyDirections  = 40u;                          // [cnt] - Occluded dome directions
    float    SunAzimuth     = 2.3f;                         // [rad] - Compass direction of the sun
    float    SunElevation   = 0.85f;                        // [rad] - Height of the sun
    Axis3D   SunRadiance    { 3.10f, 2.80f, 2.30f };        // [-]   - Direct light
    Axis3D   SkyRadiance    { 0.80f, 0.92f, 1.08f };        // [-]   - Upper dome
    Axis3D   HazeRadiance   { 0.92f, 0.92f, 0.86f };        // [-]   - Dome near the skyline
    float    Exposure       = 0.92f;                        // [-]   - Scale ahead of the tone curve
    bool     GroundEnabled  = true;                         // [-]   - Adds a soil disc that receives shadows
    float    GroundElevation = 0.0f;                        // [m]   - Height of the soil
    Axis3D   GroundPigment  { 0.135f, 0.112f, 0.086f };     // [0-1] - Soil
    bool     WaterEnabled   = false;                        // [-]   - Adds a water film
    float    WaterElevation = 0.0f;                         // [m]   - Height of the water film
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     PORTRAIT SCENE
//------------------------------------------------------------------------------------------------------------------------

class PortraitScene
{
public:
    // Append one surface. Resolve maps SurfaceVertex::LimbIndex to the tissue behind it.
    template <typename ResolverType>
    void AppendSurface(const PolygonSurface& Surface, Axis3D Offset, const ResolverType& Resolve);

    // Append sheets whose lower side has a pigment of its own. Shade receives limb index and upper pigment and returns the lower one.
    template <typename ResolverType, typename UndersideType>
    void AppendSurface(const PolygonSurface& Surface, Axis3D Offset, const ResolverType& Resolve, const UndersideType& Shade);

    [[nodiscard]] Axis3D QueryMinimum() const noexcept { return Minimum; }
    [[nodiscard]] Axis3D QueryMaximum() const noexcept { return Maximum; }
    [[nodiscard]] std::size_t CountTriangles() const noexcept { return Triangles.size(); }

    // Render the scene into 8-bit RGBA, row-major from the upper left corner.
    [[nodiscard]] std::vector<uint8_t> Rasterize(const PortraitCamera& Camera, const PortraitSettings& Settings) const;

private:
    std::vector<PortraitVertex>   Vertices  {};
    std::vector<PortraitTriangle> Triangles {};
    Axis3D                        Minimum   {  1.0e9f,  1.0e9f,  1.0e9f }; // [m] - Lower bounds
    Axis3D                        Maximum   { -1.0e9f, -1.0e9f, -1.0e9f }; // [m] - Upper bounds
};

//------------------------------------------------------------------------------------------------------------------------
//                                                 TEMPLATE IMPLEMENTATIONS
//------------------------------------------------------------------------------------------------------------------------

template <typename ResolverType>
void PortraitScene::AppendSurface(const PolygonSurface& Surface, Axis3D Offset, const ResolverType& Resolve)
{
    AppendSurface(Surface, Offset, Resolve, [](uint32_t, Axis3D Upper) { return Upper; });
}

template <typename ResolverType, typename UndersideType>
void PortraitScene::AppendSurface(const PolygonSurface& Surface, Axis3D Offset, const ResolverType& Resolve, const UndersideType& Shade)
{
    const uint32_t FirstVertex = static_cast<uint32_t>(Vertices.size());
    Vertices.reserve(Vertices.size() + Surface.Vertices.size());
    for (const GeometrySpace::Arboreal::SurfaceVertex& Entry : Surface.Vertices)
    {
        const Axis3D Position = Entry.Position + Offset;
        Vertices.push_back({ Position, Entry.Normal, Entry.Albedo, Shade(Entry.LimbIndex, Entry.Albedo) });
        Minimum = { std::min(Minimum.X, Position.X), std::min(Minimum.Y, Position.Y), std::min(Minimum.Z, Position.Z) };
        Maximum = { std::max(Maximum.X, Position.X), std::max(Maximum.Y, Position.Y), std::max(Maximum.Z, Position.Z) };
    }
    Triangles.reserve(Triangles.size() + 2u * Surface.Faces.size());
    for (const GeometrySpace::Arboreal::SurfaceFace& Entry : Surface.Faces)
    {
        const TissueCategory Tissue = Resolve(Surface.Vertices[Entry.Corners[0]].LimbIndex);
        Triangles.push_back({ { FirstVertex + Entry.Corners[0], FirstVertex + Entry.Corners[1], FirstVertex + Entry.Corners[2] }, Tissue });
        if (Entry.Corners[3] != GeometrySpace::Arboreal::VacantCorner) Triangles.push_back({ { FirstVertex + Entry.Corners[0], FirstVertex + Entry.Corners[2], FirstVertex + Entry.Corners[3] }, Tissue });
    }
}

} // namespace Frontier::Exhibits
