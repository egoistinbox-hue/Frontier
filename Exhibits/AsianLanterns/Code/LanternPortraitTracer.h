/*============================================================================================================================================
                                                          LANTERNPORTRAITTRACER.H
============================================================================================================================================*/
// 🧩 Deterministic CPU ray tracer for lantern proofs: candle light through silk, lattice shadows, moonlight, glare and a filmic curve

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/SuspensionFitting.h"

namespace Frontier::Exhibits
{

using GeometrySpace::EastAsian::Axis3D;
using GeometrySpace::EastAsian::LightStation;

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

enum class SettingCategory : uint8_t { Gallery = 0u, Courtyard = 1u, EntranceWall = 2u };

struct PortraitView
{
    Axis3D Focus       {};       // [m]
    float  Yaw         = 0.35f;  // [rad] - Orbit around the vertical, 0 looks along +y
    float  Pitch       = 0.05f;  // [rad] - Elevation of the lens above the focus
    float  Distance    = 2.0f;   // [m]
    float  FieldOfView = 0.45f;  // [rad] - Vertical opening
};

struct PortraitPlan
{
    uint32_t        Width         = 480u;                       // [px]
    uint32_t        Height        = 640u;                       // [px]
    uint32_t        SampleEdge    = 2u;                         // [cnt] - Samples per pixel edge
    SettingCategory Setting       = SettingCategory::Gallery;
    float           WallDistance  = 0.75f;                      // [m]   - Rear wall of the gallery
    float           BeamHeight    = 0.0f;                       // [m]   - Underside of the tie beam a hanging lantern is tied to
    float           Exposure      = 1.0f;                       // [-]
    float           MoonStrength  = 1.0f;                       // [-]
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     PORTRAIT TRACER
//------------------------------------------------------------------------------------------------------------------------

class LanternPortraitTracer
{
public:
    // Add finished geometry; call FinalizeGeometry first.
    void AppendSurface(const GeometrySpace::Structural::BuildingSurface& Surface, Axis3D Offset);
    void AppendLight(LightStation Station, Axis3D Offset);

    [[nodiscard]] Axis3D QueryMinimum() const noexcept { return Minimum; }
    [[nodiscard]] Axis3D QueryMaximum() const noexcept { return Maximum; }
    [[nodiscard]] size_t CountTriangles() const noexcept { return Faces.size(); }

    // Order the triangles for tracing. Call once, after the last AppendSurface.
    void FinalizeOrder();

    // Render 8-bit RGBA, row-major from the upper left corner.
    [[nodiscard]] std::vector<uint8_t> Trace(const PortraitView& View, const PortraitPlan& Plan) const;

private:
    struct FaceEntry
    {
        Axis3D A {}, AB {}, AC {};            // [m]
        std::array<Axis3D, 3> Normals {};     // [-]
        Axis3D Pigment {};                    // [0-1]
        GeometrySpace::Structural::FinishCategory Finish = GeometrySpace::Structural::FinishCategory::RawTimber;
    };
    struct BoundsEntry
    {
        Axis3D   Low {}, High {};             // [m]
        uint32_t First = 0u;                  // [idx] - First nested entry, or first face of a leaf
        uint32_t Count = 0u;                  // [cnt] - Faces in a leaf, 0 for an enclosing entry
    };
    struct RayContact
    {
        float    Distance = 1.0e30f;          // [m]
        uint32_t Face     = 0xFFFFFFFFu;      // [idx]
        float    U = 0.0f, V = 0.0f;          // [0-1]
    };

    void PartitionBounds(uint32_t Entry, uint32_t First, uint32_t Count);
    [[nodiscard]] bool   FindNearest(Axis3D Origin, Axis3D Heading, RayContact& Contact) const;
    [[nodiscard]] Axis3D EvaluatePassage(Axis3D Origin, Axis3D Heading, float Limit) const; // [0-1] - Light surviving on the way, tinted by skins
    [[nodiscard]] Axis3D EvaluateRadiance(Axis3D Origin, Axis3D Heading, const PortraitPlan& Plan, uint32_t& Stream, uint32_t Depth) const;

    std::vector<FaceEntry>    Faces   {};
    std::vector<BoundsEntry>  Bounds  {};
    std::vector<LightStation> Lights  {};
    Axis3D                    Minimum {  1.0e9f,  1.0e9f,  1.0e9f };
    Axis3D                    Maximum { -1.0e9f, -1.0e9f, -1.0e9f };
};

} // namespace Frontier::Exhibits
