/*============================================================================================================================================
                                                        EDITORWORKSPACESPEC.H
============================================================================================================================================*/
// 🧩 Data-driven Frontier Editor workspace tool-strip schemas (Object / Mesh / UV / Paint / Terrain) with per-workspace toolbar memory

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Components/PixelSpace.h"

#include <array>
#include <cstdint>
#include <span>
#include <string_view>

namespace Frontier::EditorWorkspaces
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class EditorWorkspaceId : uint8_t
{
    Object = 0u, // [-] - Scene transform & staging workspace
    Mesh   = 1u, // [-] - Vertex / edge / face modelling workspace
    UV     = 2u, // [-] - Unwrap & texel authoring workspace
    Paint  = 3u, // [-] - Texture & mask painting workspace
    Terrain= 4u, // [-] - Heightfield & scatter workspace
    Count  = 5u, // [count] - Total registered editor workspaces
};

enum class EditorWorkspaceDock : uint8_t
{
    Top    = 0u, // [-] - Floating dock capsule lives inside the viewport header band
    Bottom = 1u, // [-] - Floating glass dock capsule floats above the viewport telemetry footer
};

// Tool glyph identifiers resolved to vector artwork by EditorDockPrimitives.
enum class EditorToolIconId : uint8_t
{
    Select        = 0u,  // [-] - Object selection cursor
    Move          = 1u,  // [-] - Translate gizmo
    Rotate        = 2u,  // [-] - Rotate gizmo
    Scale         = 3u,  // [-] - Scale gizmo
    Snap          = 4u,  // [-] - Increment snapping magnet
    Pivot         = 5u,  // [-] - Pivot orientation anchor
    Align         = 6u,  // [-] - Align / distribute
    Duplicate     = 7u,  // [-] - Duplicate selection
    Isolate       = 8u,  // [-] - Isolate selection
    Pan           = 9u,  // [-] - Viewport pan hand
    Frame         = 10u, // [-] - Frame selected
    Dock          = 11u, // [-] - Dock side toggle
    Construct     = 12u, // [-] - Construct sheet trigger
    Split         = 13u, // [-] - Split viewport
    Diagnostics   = 14u, // [-] - Diagnostics overlay
    Settings      = 15u, // [-] - Viewport settings
    Vertex        = 16u, // [-] - Vertex sub-object select
    Edge          = 17u, // [-] - Edge sub-object select
    Face          = 18u, // [-] - Face sub-object select
    Extrude       = 19u, // [-] - Extrude region
    Inset         = 20u, // [-] - Inset region
    Bevel         = 21u, // [-] - Bevel edges
    LoopCut       = 22u, // [-] - Loop cut
    Knife         = 23u, // [-] - Knife cut
    Bridge        = 24u, // [-] - Bridge edge loops
    Merge         = 25u, // [-] - Merge vertices
    Smooth        = 26u, // [-] - Smooth shading / relax
    UVVertex      = 27u, // [-] - UV vertex select
    UVEdge        = 28u, // [-] - UV edge select
    UVFace        = 29u, // [-] - UV face select
    Island        = 30u, // [-] - UV island select
    Seam          = 31u, // [-] - Mark seam
    Unwrap        = 32u, // [-] - Unwrap
    Pack          = 33u, // [-] - Pack islands
    Stitch        = 34u, // [-] - Stitch islands
    Relax         = 35u, // [-] - Relax UVs
    Pin           = 36u, // [-] - Pin UVs
    Cut           = 37u, // [-] - Cut UV edges
    Brush         = 38u, // [-] - Paint brush
    Stamp         = 39u, // [-] - Decal stamp
    Airbrush      = 40u, // [-] - Soft airbrush
    Fill          = 41u, // [-] - Flood fill
    Gradient      = 42u, // [-] - Gradient sweep
    Smudge        = 43u, // [-] - Smudge strokes
    Clone         = 44u, // [-] - Clone sampler
    Text          = 45u, // [-] - Paint text
    Eraser        = 46u, // [-] - Eraser
    Eyedropper    = 47u, // [-] - Colour picker pipette
    Mask          = 48u, // [-] - Layer mask
    Raise         = 49u, // [-] - Raise terrain
    Lower         = 50u, // [-] - Lower terrain
    Flatten       = 51u, // [-] - Flatten terrain
    Ramp          = 52u, // [-] - Terrain ramp
    Terrace       = 53u, // [-] - Terrain terrace
    Noise         = 54u, // [-] - Terrain noise
    Erode         = 55u, // [-] - Terrain erosion
    Pinch         = 56u, // [-] - Terrain pinch
    Splat         = 57u, // [-] - Splat map paint
    Foliage       = 58u, // [-] - Foliage scatter
    Water         = 59u, // [-] - Water plane
    Count         = 60u, // [count] - Total editor tool glyphs
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct EditorWorkspaceToolEntry
{
    std::string_view Label       {};                // [-]     - Tool circle accessible caption
    EditorToolIconId Icon        = EditorToolIconId::Select; // [-] - Vector glyph identifier
    std::string_view Hotkey      {};                // [-]     - Single-key trigger ("V", "W", "E")
    bool             BreakBefore = false;           // [-]     - Starts a new sub-group separated by a micro divider
};

struct EditorWorkspaceOptionEntry
{
    std::string_view Label {}; // [-] - Option pill entry caption
    std::string_view Id    {}; // [-] - Stable option identifier
};

struct EditorWorkspaceDebugEntry
{
    std::string_view Label  {}; // [-] - Debug pill entry caption
    std::string_view Id     {}; // [-] - Stable debug view identifier
    bool             Default= false; // [-] - True for the resting debug view that keeps the pill neutral
};

struct EditorWorkspaceSpec
{
    EditorWorkspaceId            Id              = EditorWorkspaceId::Object; // [-]     - Workspace ordinal
    std::string_view             Title           {}; // [-]     - Workspace picker caption
    std::string_view             Hotkey          {}; // [-]     - Workspace switch hint ("Alt+1")
    std::span<const EditorWorkspaceToolEntry>  Tools  {}; // [span] - Ordered tool circles with BreakBefore group splits
    std::span<const EditorWorkspaceOptionEntry> Options{}; // [span] - Single option axis entries
    std::span<const EditorWorkspaceDebugEntry> Debug  {}; // [span] - Consolidated debug view entries
    bool                         PaintColourSwatch = false; // [-]   - True when the strip carries a circular colour swatch
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTYPES
//------------------------------------------------------------------------------------------------------------------------

class EditorWorkspaceRegistry
{
public:
    [[nodiscard]] static const EditorWorkspaceSpec& Query(EditorWorkspaceId Id) noexcept;
    [[nodiscard]] static std::span<const EditorWorkspaceSpec> QueryAll() noexcept;
    [[nodiscard]] static EditorWorkspaceId QueryIdFromString(std::string_view Title) noexcept;
    [[nodiscard]] static const char*             QueryTitle(EditorWorkspaceId Id) noexcept;
};

} // namespace Frontier::EditorWorkspaces
