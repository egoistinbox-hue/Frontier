/*============================================================================================================================================
                                                        MARINEPORTRAITRASTERIZER.H
============================================================================================================================================*/
// 🧩 CPU proof rasterizer for vessel and wreck surfaces: depth-tested triangles with timber shading, a soft sun, sea and ground. It is an exhibit
//    tool, not the engine renderer; the pictures it writes show generated geometry and light without a GPU

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselConstruction.h"
#include "Engine/SimulationSpace/Deformable/RiggingDynamics.h"
#include "Engine/SimulationSpace/StructuralSpace/VesselDamage.h"

#include <array>
#include <string>
#include <vector>

namespace Frontier::Exhibits::Marine
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct PortraitVertex { float X = 0.0f, Y = 0.0f, Z = 0.0f, NX = 0.0f, NY = 0.0f, NZ = 0.0f, R = 0.0f, G = 0.0f, B = 0.0f, Glow = 0.0f; uint8_t Surface = 0u; }; // Surface: 0 timber, 1 cloth, 2 water, 3 ground

struct PortraitCamera
{
    double Yaw = 0.6, Pitch = 0.2, Distance = 80.0, FieldOfView = 0.5; // [rad], [rad], [m], [rad]
    std::array<double, 3u> Focus {};                                  // [m]
};

struct PortraitScene
{
    std::vector<PortraitVertex>           Vertices  {};
    std::vector<std::array<uint32_t, 3u>> Triangles {};

    void Append(const GeometrySpace::Nautical::TimberSurface& Surface);
    // Canvases from the XPBD rig, as closed smooth sheets; tint follows the sail pigment.
    void AppendSheets(const SimulationSpace::Deformable::RiggingDynamics& Rigging, const GeometrySpace::Nautical::VesselPackage& Vessel);
    void AppendWater(double Level, double Extent);
    void AppendGround(const std::function<double(double, double)>& Height, double x0, double x1, double y0, double y1, int CellsX, int CellsY, const std::array<double, 3u>& Pigment);
};

struct PortraitLook
{
    std::array<double, 3u> SunDirection { 0.45, 0.72, 0.52 }; // [-] - Toward the sun
    std::array<double, 3u> SunRadiance { 1.0, 0.82, 0.62 };
    std::array<double, 3u> SkyRadiance { 0.10, 0.13, 0.19 };
    std::array<double, 3u> LowRadiance { 0.42, 0.27, 0.16 };
    std::array<double, 3u> FogColor { 0.075, 0.085, 0.115 };
    double FogDensity = 0.0016; // [1/m]
    uint32_t Width = 1500u, Height = 860u;
    uint32_t Supersampling = 1u;
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Renders to 8-bit RGBA, row-major from the upper left corner.
[[nodiscard]] std::vector<uint8_t> Rasterize(const PortraitScene& Scene, const PortraitCamera& Camera, const PortraitLook& Look);

// Writes a PNG through the bundled stb_image_write. Returns false when the file cannot be opened.
bool WritePng(const std::string& Path, uint32_t Width, uint32_t Height, const std::vector<uint8_t>& Rgba, uint32_t Supersampling);

} // namespace Frontier::Exhibits::Marine
