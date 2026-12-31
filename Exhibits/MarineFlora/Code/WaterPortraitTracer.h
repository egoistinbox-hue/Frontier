/*============================================================================================================================================
                                                          WATERPORTRAITTRACER.H
============================================================================================================================================*/
// 🧩 Deterministic CPU ray tracer for marine proofs: caustic sunlight, light through thin blades, coloured extinction and light shafts

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/MarineFlora/MarineRegister.h"

#include <string>

namespace Frontier::Exhibits
{

using GeometrySpace::MarineFlora::Axis3D;

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// Optical properties of one body of water. Lengths are relative to the span of the setting, so a 5 cm tuft and a 9 m kelp read alike.
struct WaterReading
{
    Axis3D Zenith     { 0.16f, 0.56f, 0.60f }; // [-]   - Radiance from above
    Axis3D Level      { 0.02f, 0.17f, 0.23f }; // [-]   - Radiance from the side
    Axis3D Depths     { 0.006f, 0.035f, 0.055f }; // [-] - Radiance from below
    Axis3D Extinction { 0.30f, 0.12f, 0.10f }; // [1/span]
    Axis3D Sunlight   { 3.3f, 3.6f, 3.1f };    // [-]
    float  Shafts     = 0.5f;                  // [-]   - Strength of the light shafts
};

[[nodiscard]] WaterReading SelectWater(GeometrySpace::MarineFlora::ShoreZone Zone) noexcept;

struct WaterView
{
    Axis3D Focus       {};      // [m]
    Axis3D Outward     { 0.0f, -1.0f, 0.1f }; // [-] - From the focus to the lens
    float  Distance    = 1.0f;  // [m]
    float  FieldOfView = 0.55f; // [rad] - Vertical
    float  Aperture    = 0.0f;  // [m]   - Lens radius
};

struct WaterPlan
{
    uint32_t     Width      = 640u;  // [px]
    uint32_t     Height     = 800u;  // [px]
    uint32_t     SampleEdge = 4u;    // [cnt] - Samples per pixel edge
    float        Span       = 1.0f;  // [m]   - Size of the setting; scales extinction, caustics and shafts
    float        Exposure   = 1.0f;  // [-]
    float        ClearPath  = 0.6f;  // [m]   - Length from the lens without extinction; keeps the true colour of a portrait
    Axis3D       Sun        { -0.340f, -0.420f, 0.841f }; // [-] - Unit vector toward the refracted sun
    WaterReading Water      {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     PORTRAIT TRACER
//------------------------------------------------------------------------------------------------------------------------

class WaterPortraitTracer
{
public:
    // Copy a specimen into the setting: turned around the vertical, scaled and shifted.
    void AppendSpecimen(const GeometrySpace::MarineFlora::MarineSpecimen& Specimen, Axis3D Offset, float Yaw, float Scale);

    // Seabed around the origin. The ground stays level inside Clearing, where the anchorage sits.
    void AppendGround(GeometrySpace::MarineFlora::GroundCategory Ground, float Reach, float Clearing, float Relief, uint32_t Seed);
    void AppendBoulder(Axis3D Centre, float Radius, uint32_t Seed);

    // Height of the seabed laid by AppendGround
    [[nodiscard]] float EvaluateGround(float X, float Y) const noexcept;

    void FinalizeGeometry();
    [[nodiscard]] float  FitDistance(const WaterView& View, float Aspect, std::size_t VertexCount) const noexcept; // [m]
    [[nodiscard]] size_t CountTriangles() const noexcept { return Indices.size() / 3u; }
    [[nodiscard]] size_t CountVertices() const noexcept { return Positions.size(); }

    // Returns 8-bit sRGB rows from the top
    [[nodiscard]] std::vector<uint8_t> Trace(const WaterView& View, const WaterPlan& Plan) const;

private:
    struct Shading { Axis3D Normal {}; Axis3D Pigment {}; float Grain = 0.0f; uint8_t Tissue = 0u; };
    struct Volume  { Axis3D Lower {}; uint32_t First = 0u; Axis3D Upper {}; uint32_t Count = 0u; }; // 📝 Count = 0: First is the left of two neighbours
    struct Strike  { float Distance = 1.0e30f; uint32_t Face = 0xFFFFFFFFu; float U = 0.0f; float V = 0.0f; };

    void                 PartitionFaces(uint32_t VolumeIndex, uint32_t First, uint32_t Count);
    [[nodiscard]] bool   Intersect(Axis3D Origin, Axis3D Direction, float Limit, bool AnyFace, Strike& Nearest) const noexcept;
    [[nodiscard]] Axis3D Illuminate(Axis3D Origin, Axis3D Direction, const WaterPlan& Plan, uint32_t& Stream) const noexcept;

    std::vector<Axis3D>   Positions {}; // [m]
    std::vector<Shading>  Shadings  {}; // [-] - One per position
    std::vector<uint32_t> Indices   {}; // [idx]
    std::vector<uint32_t> Order     {}; // [idx] - Faces in the order of the volumes
    std::vector<Volume>   Volumes   {}; // [-]
    float                 GroundReach    = 0.0f;
    float                 GroundClearing = 0.0f;
    float                 GroundRelief   = 0.0f;
    uint32_t              GroundSeed     = 0u;
    bool                  GroundRocky    = false;
};

[[nodiscard]] bool WritePortableGraphic(const std::string& Path, uint32_t Width, uint32_t Height, const std::vector<uint8_t>& Pixels); // 📝 PNG with stored blocks

} // namespace Frontier::Exhibits
