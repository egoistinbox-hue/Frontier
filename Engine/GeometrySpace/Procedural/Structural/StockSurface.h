/*============================================================================================================================================
                                                              STOCKSURFACE.H
============================================================================================================================================*/
// 🧩 Authors the real shape of each building material: sawn timber, poles, corrugated sheet, masonry, tyres, drums, stones, lettering

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/ConstructionAlgebra.h"

#include <string_view>
#include <vector>

namespace Frontier::GeometrySpace::Structural
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

// 📝 Order is shared with the preview shader; append only
enum class FinishCategory : uint8_t
{
    RawTimber       = 0u,
    PaintedTimber   = 1u,
    Plywood         = 2u,
    Galvanised      = 3u,
    PaintedMetal    = 4u,
    Brick           = 5u,
    Mortar          = 6u,
    Concrete        = 7u,
    Rubber          = 8u,
    Glass           = 9u,
    Lettering       = 10u,
    Cordage         = 11u,
    MouldedPlastic  = 12u,
    Stone           = 13u,
    WovenTarpaulin  = 14u,
    ClearPolythene  = 15u,
    BlackPolythene  = 16u,
    PrintedVinyl    = 17u,
    WovenSack       = 18u,
    Lacquer         = 19u, // [-] - Polished lacquer over timber
    Gilding         = 20u, // [-] - Gold leaf
    CastBronze      = 21u,
    WroughtIron     = 22u,
    SilkCloth       = 23u, // [-] - Thin, transmits light
    HandmadePaper   = 24u, // [-] - Thin, transmits light
    HornPane        = 25u, // [-] - Thin, transmits light with a bright core
    GlazedCeramic   = 26u, // [-] - Glazed tile, jade, porcelain
    ClayTile        = 27u,
    DressedStone    = 28u,
    BambooStrip     = 29u,
    CandleWax       = 30u,
    SilkThread      = 31u,
    InkStroke       = 32u, // [-] - Brushed onto a skin; transmits less light than the skin around it
    FlameBody       = 33u,
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct SurfacePoint
{
    Axis3D         Position   {};                          // [m]   - Straight-built position until FinalizeGeometry bends it
    Axis3D         Normal     {};                          // [-]   - Area-weighted normal
    Axis3D         Pigment    { 0.5f, 0.5f, 0.5f };        // [0-1] - Scene-linear pigment
    float          Along      = 0.0f;                      // [m]   - Distance along grain / rib
    float          Across     = 0.0f;                      // [m]   - Distance across grain / rib
    float          Weathering = 0.0f;                      // [0-1] - Rust, silvering, dirt
    uint32_t       Component  = 0u;                        // [idx] - Owning component
    FinishCategory Finish     = FinishCategory::RawTimber; // [-]   - Shading response
};

struct StockAppearance
{
    Axis3D         Pigment    { 0.5f, 0.5f, 0.5f };
    FinishCategory Finish     = FinishCategory::RawTimber;
    float          Weathering = 0.4f; // [0-1]
};

struct BuildingSurface
{
    std::vector<SurfacePoint> Points    {}; // [-]   - Vertices, split along hard edges
    std::vector<uint32_t>     Triangles {}; // [idx] - Three corners each, counter-clockwise from outside

    uint32_t        ActiveComponent  = 0u;  // [idx] - Written into every appended point
    StockAppearance ActiveAppearance {};    // [-]   - Written into every appended point

    uint32_t AppendPoint(Axis3D Position, float Along, float Across, float Shade = 1.0f)
    {
        SurfacePoint Entry {};
        Entry.Position   = Position;
        Entry.Pigment    = ActiveAppearance.Pigment * Shade;
        Entry.Along      = Along;
        Entry.Across     = Across;
        Entry.Weathering = ActiveAppearance.Weathering;
        Entry.Component  = ActiveComponent;
        Entry.Finish     = ActiveAppearance.Finish;
        Points.push_back(Entry);
        return static_cast<uint32_t>(Points.size() - 1u);
    }

    void AppendTriangle(uint32_t First, uint32_t Second, uint32_t Third)
    {
        Triangles.insert(Triangles.end(), { First, Second, Third });
    }

    void AppendQuad(uint32_t First, uint32_t Second, uint32_t Third, uint32_t Fourth)
    {
        Triangles.insert(Triangles.end(), { First, Second, Third, First, Third, Fourth });
    }

    // Append a smooth grid. Locator(s, t) returns a position for s, t in [0, 1]; the outward side is ∂s × ∂t.
    template <typename PatchLocator>
    void AppendPatch(uint32_t CountS, uint32_t CountT, float LengthS, float LengthT, PatchLocator&& Locator)
    {
        const uint32_t First = static_cast<uint32_t>(Points.size());
        for (uint32_t T = 0u; T <= CountT; ++T)
        {
            for (uint32_t S = 0u; S <= CountS; ++S)
            {
                const float s = static_cast<float>(S) / static_cast<float>(CountS);
                const float t = static_cast<float>(T) / static_cast<float>(CountT);
                AppendPoint(Locator(s, t), s * LengthS, t * LengthT);
            }
        }
        for (uint32_t T = 0u; T < CountT; ++T)
        {
            for (uint32_t S = 0u; S < CountS; ++S)
            {
                const uint32_t Corner = First + T * (CountS + 1u) + S;
                AppendQuad(Corner, Corner + 1u, Corner + CountS + 2u, Corner + CountS + 1u);
            }
        }
    }

    void EvaluateNormals() noexcept;
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     STOCK AUTHORING
//------------------------------------------------------------------------------------------------------------------------

// 📝 Every author keeps its surface inside the supplied envelope, so an envelope audit is conservative for the visible geometry

enum class SheetProfile : uint8_t { Corrugated = 0u, BoxRib = 1u, Flat = 2u };

void AuthorTimber(BuildingSurface& Surface, const OrientedBlock& Block, float EndWear, ConstructionRandom Random);
void AuthorPole(BuildingSurface& Surface, const OrientedBlock& Block, ConstructionRandom Random);
void AuthorMetalSheet(BuildingSurface& Surface, const OrientedBlock& Block, SheetProfile Profile, float EdgeWear, ConstructionRandom Random);
void AuthorBlock(BuildingSurface& Surface, const OrientedBlock& Block, float CornerWear, ConstructionRandom Random);
void AuthorBrick(BuildingSurface& Surface, const OrientedBlock& Cell, Axis3D MortarPigment, bool MortarCondition, ConstructionRandom Random);
void AuthorHollowBlock(BuildingSurface& Surface, const OrientedBlock& Block, ConstructionRandom Random);
void AuthorTyre(BuildingSurface& Surface, const OrientedBlock& Block, ConstructionRandom Random);
void AuthorDrum(BuildingSurface& Surface, const OrientedBlock& Block);
void AuthorStone(BuildingSurface& Surface, const OrientedBlock& Block, ConstructionRandom Random);
void AuthorPanelDoor(BuildingSurface& Surface, const OrientedBlock& Block, ConstructionRandom Random);
void AuthorDish(BuildingSurface& Surface, Axis3D Centre, Axis3D Facing, float Radius);
void AuthorCord(BuildingSurface& Surface, const std::vector<Axis3D>& Route, float Radius);
void AuthorCoil(BuildingSurface& Surface, Axis3D Centre, Axis3D Spindle, float Radius, float CordRadius, uint32_t TurnCount);
void AuthorNailHead(BuildingSurface& Surface, Axis3D Position, Axis3D Outward, float Radius);

// Brush a line of text onto the outward (axis 2) face of a board. Strokes are ribbons with uneven width, not a texture.
void AuthorLettering(BuildingSurface& Surface, const OrientedBlock& Board, std::string_view Text, float CentreB, float Height, ConstructionRandom Random);

} // namespace Frontier::GeometrySpace::Structural
