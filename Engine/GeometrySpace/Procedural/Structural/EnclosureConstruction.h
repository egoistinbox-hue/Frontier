/*============================================================================================================================================
                                                          ENCLOSURECONSTRUCTION.H
============================================================================================================================================*/
// 🧩 Reusable builders for walls, openings, roofs, decks, piers, stilts, towers and ladders shared by every building programme

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/BuildingAssembly.h"

#include <array>
#include <string>
#include <vector>

namespace Frontier::GeometrySpace::Structural
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class CladdingCategory : uint8_t
{
    CorrugatedTiers = 0u, BoxRibTall = 1u, HorizontalPlanks = 2u, VerticalBoards = 3u, PlywoodPanels = 4u, PalletSlats = 5u,
    PlasticMembrane = 6u, MixedPatchwork = 7u, Vacant = 8u,
};

enum class OpeningCategory : uint8_t
{
    PlankDoor = 0u, PanelDoor = 1u, MetalDoor = 2u, PlasticCurtain = 3u, GlazedWindow = 4u, PlasticWindow = 5u, BarredVoid = 6u, ServingHatch = 7u,
};

enum class MasonryCategory : uint8_t { Vacant = 0u, Brick = 1u, Block = 2u };

enum class RoofCategory : uint8_t { Corrugated = 0u, BoxRib = 1u, Patchwork = 2u, PlasticOverPoles = 3u };

enum class SupportCategory : uint8_t { BrickPier = 0u, BlockPier = 1u, RoundPost = 2u, SawnPost = 3u };

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// 📝 Colours one building is likely to have collected; pieces are drawn from it, so no two are identical but the whole coheres
struct MaterialPalette
{
    std::vector<Axis3D> PaintPigments  {};       // [0-1] - Vivid coats still visible on reused pieces
    Axis3D              TimberPigment  { 0.30f, 0.20f, 0.11f };
    Axis3D              BrickPigment   { 0.36f, 0.12f, 0.06f };
    float               PaintChance    = 0.45f;  // [0-1] - Share of pieces that still carry paint
    float               Weathering     = 0.5f;   // [0-1]

    [[nodiscard]] StockAppearance DrawTimber(ConstructionRandom& Random) const;
    [[nodiscard]] StockAppearance DrawPainted(ConstructionRandom& Random, FinishCategory Finish) const;
    [[nodiscard]] StockAppearance DrawMetal(ConstructionRandom& Random) const;
    [[nodiscard]] StockAppearance DrawBrick(ConstructionRandom& Random) const;
};

struct OpeningSpecification
{
    OpeningCategory Category = OpeningCategory::PlankDoor;
    float           Offset   = 0.5f;  // [m] - From the left end of the wall, seen from outside
    float           Width    = 0.8f;  // [m]
    float           Sill     = 0.0f;  // [m] - Above the floor
    float           Head     = 1.85f; // [m] - Above the floor
};

struct WallSpecification
{
    CladdingCategory                  Cladding   = CladdingCategory::CorrugatedTiers;
    uint32_t                          PatchCount = 1u; // [cnt] - Repairs nailed over the cladding
    std::vector<OpeningSpecification> Openings   {};
};

// 📝 Walls are indexed 0 front (y = 0, facing −y), 1 right, 2 back, 3 left. The floor is local z = 0.
struct EnclosureSpecification
{
    float                            Width          = 3.2f;
    float                            Depth          = 2.8f;
    float                            PlateHeight    = 2.25f; // [m]   - Top of the wall plates
    float                            PostBreadth    = 0.075f;
    bool                             PoleCondition  = false; // [-]   - Round poles instead of sawn posts
    bool                             GroundedCondition = true;// [-]  - Posts are sunk into the soil
    MasonryCategory                  Masonry        = MasonryCategory::Vacant;
    float                            MasonryHeight  = 0.0f;  // [m]   - Brick plinth; at PlateHeight the walls are entirely masonry
    float                            PlateDepth     = 0.075f; // [m]  - Deeper where a floor bears on the walls
    float                            UprightSpacing = 1.25f; // [m]   - Largest clear bay before another post is added
    float                            SideRise       = 0.075f; // [m]   - Side cladding continues past the plates to close the rafter depth
    std::array<WallSpecification, 4> Walls          {};
};

struct RoofSpecification
{
    RoofCategory Category      = RoofCategory::Corrugated;
    bool         RidgeCondition = false;
    float        FrontOverhang = 0.3f;
    float        BackOverhang  = 0.2f;
    float        SideOverhang  = 0.15f;
    float        RafterDepth   = 0.075f;
    uint32_t     PatchCount    = 1u;
};

struct EnclosureOutcome
{
    std::array<uint32_t, 4> WallGroups   {};        // [idx]
    uint32_t                DeckGroup    = 0u;      // [idx]
    float                   PlateTop     = 0.0f;    // [m]
};

struct RoofOutcome
{
    uint32_t Group  = 0u;   // [idx] - Purlins, sheets, and later battens and weights
    float    LowX   = 0.0f; // [m]
    float    HighX  = 0.0f;
    float    LowY   = 0.0f;
    float    HighY  = 0.0f;
    float    Top    = 0.0f; // [m]   - Straight-built height of the highest sheet
    bool     RidgeCondition = false;
    float    RidgeY = 0.0f;
};

struct PlatformSpecification
{
    float           LowX = 0.0f, HighX = 3.2f, LowY = 0.0f, HighY = 3.0f; // [m] - Deck outline
    float           Height       = 0.6f;    // [m]   - Wanted deck height; masonry piers round it to whole courses
    SupportCategory Support      = SupportCategory::BrickPier;
    uint32_t        CountX       = 3u;      // [cnt] - Supports across
    uint32_t        CountY       = 3u;      // [cnt] - Supports deep
    float           PostBreadth  = 0.13f;   // [m]
    float           EdgeInset    = 0.18f;   // [m]   - Deck cantilever past the outer supports
    bool            BraceCondition = false; // [-]   - X-bracing on the outer faces, one tier per storey height
    float           TierHeight   = 1.9f;    // [m]
};

struct PlatformOutcome
{
    float    DeckTop   = 0.0f; // [m]
    uint32_t DeckGroup = 0u;   // [idx]
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Construct posts, plates, girts, masonry, cladding and opening furniture.
EnclosureOutcome ConstructEnclosure(BuildingAssembly& Assembly, const EnclosureSpecification& Specification, const MaterialPalette& Palette);

// Construct rafters, purlins and sheets above an enclosure.
RoofOutcome ConstructRoof(BuildingAssembly& Assembly, const EnclosureSpecification& Enclosure, const RoofSpecification& Specification, const MaterialPalette& Palette);

// Construct joists and boards; the underside of the joists is at Underside. Returns the walking surface.
PlatformOutcome ConstructDeck(BuildingAssembly& Assembly, float LowX, float HighX, float LowY, float HighY, float Underside, float JoistDepth, const MaterialPalette& Palette);

// Construct ground supports, bearers and a deck.
PlatformOutcome ConstructPlatform(BuildingAssembly& Assembly, const PlatformSpecification& Specification, const MaterialPalette& Palette);

// Lean a ladder against the front edge (facing −y) of a deck, or build block steps when the rise is small.
void ConstructAccess(BuildingAssembly& Assembly, float CentreX, float EdgeY, float DeckTop, const MaterialPalette& Palette);

// Construct a guard rail along the front of a deck, leaving the interval [GapLow, GapHigh] open.
void ConstructRailing(BuildingAssembly& Assembly, float LowX, float HighX, float EdgeY, float DeckTop, float GapLow, float GapHigh, uint32_t DeckGroup, const MaterialPalette& Palette);

// Convert a position on a wall into local coordinates. Along runs left to right seen from outside, Out is measured outward.
[[nodiscard]] Axis3D LocateOnWall(const EnclosureSpecification& Specification, uint32_t WallIndex, float Along, float Height, float Out) noexcept;

// Construct a block lying on a wall face with axis 2 pointing outward and axis 0 along the wall (or upward).
[[nodiscard]] OrientedBlock WallBlock(const EnclosureSpecification& Specification, uint32_t WallIndex, float LowU, float HighU, float LowZ, float HighZ, float LowOut, float HighOut, bool UprightCondition = false) noexcept;

[[nodiscard]] float ResolveWallLength(const EnclosureSpecification& Specification, uint32_t WallIndex) noexcept;

} // namespace Frontier::GeometrySpace::Structural
