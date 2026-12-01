/*============================================================================================================================================
                                                        EDITORDOCKPRIMITIVES.H
============================================================================================================================================*/
// 🧩 Reusable floating viewport dock capsule primitives: capsule surface, micro dividers, circular tool buttons, and pill dropdowns

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Components/Controls/ControlAppearance.h"
#include "Engine/Workspaces/EditorWorkspaceSpec.h"

#include <cstdint>
#include <string_view>

namespace Frontier::EditorDock
{

using EditorWorkspaces::EditorToolIconId;

//------------------------------------------------------------------------------------------------------------------------
//                                                        CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

struct DockMetrics
{
    static constexpr float CapsuleRadius        = 16.0f; // [px]  - Floating dock capsule corner radius
    static constexpr float CapsuleMinHeight     = 48.0f; // [px]  - Floating dock capsule minimum height
    static constexpr float CapsulePaddingX      = 8.0f;  // [px]  - Interior horizontal inset
    static constexpr float CapsulePaddingY      = 6.0f;  // [px]  - Interior vertical inset
    static constexpr float CapsuleMarginX       = 16.0f; // [px]  - Symmetric horizontal breathing gap
    static constexpr float CapsuleMarginBottom  = 10.0f; // [px]  - Gap under a top-docked capsule
    static constexpr float CapsuleMarginTop     = 10.0f; // [px]  - Gap above a bottom-docked glass capsule
    static constexpr float ToolCircleDiameter   = 34.0f; // [px]  - Circular tool button diameter
    static constexpr float ToolCircleGap        = 4.0f;  // [px]  - Horizontal gap between tool circles
    static constexpr float ToolIconExtent       = 16.0f; // [px]  - Tool glyph extent inside a circle
    static constexpr float ToolIconStroke       = 1.5f;  // [px]  - Tool glyph stroke thickness
    static constexpr float GroupDividerWidth    = 1.0f;  // [px]  - Sub-group micro divider thickness
    static constexpr float GroupDividerHeight   = 15.0f; // [px]  - Sub-group micro divider height
    static constexpr float GroupDividerMarginX  = 3.0f;  // [px]  - Sub-group micro divider horizontal margin
    static constexpr float ClusterDividerWidth  = 1.0f;  // [px]  - Tool cluster divider thickness
    static constexpr float ClusterDividerHeight = 20.0f; // [px]  - Tool cluster divider height
    static constexpr float ClusterDividerMarginX = 6.0f; // [px]  - Tool cluster divider horizontal margin
    static constexpr float PillHeight           = 32.0f; // [px]  - Dock pill dropdown height
    static constexpr float PillRadius           = 999.0f;// [px]  - Dock pill corner radius
    static constexpr float PillPaddingX         = 12.0f; // [px]  - Dock pill interior horizontal inset
    static constexpr float PillFontSize         = 11.0f; // [px]  - Dock pill caption size
    static constexpr float PillCaretExtent      = 12.0f; // [px]  - Dock pill chevron caret extent
    static constexpr float SwatchDiameter       = 32.0f; // [px]  - Paint colour swatch diameter
    static constexpr float CompactWidthThreshold = 1180.0f; // [px] - Container width triggering compact metrics
    static constexpr float CompactToolCircleDiameter = 32.0f; // [px] - Compact circular tool button diameter
    static constexpr float CompactPillHeight    = 30.0f; // [px]  - Compact dock pill height
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct DockPillReading
{
    std::string_view Label    {};  // [-] - Pill caption
    bool             Chevron  = true; // [-] - Draw the trailing caret
    bool             Active   = false;// [-] - Accent-highlighted pill (non-default selection)
    bool             Resting  = false;// [-] - Neutral translucent pill (Done)
    bool             Disabled = false;// [-] - Suppress hover and click feedback
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Draws the floating dock capsule surface (vertical gradient, 1px perimeter, inner top highlight).
void ConstructDockCapsule(
    PixelSpace&         Surface,
    Rectangle2D         Bounds,
    bool                GlassBottom,
    float               Opacity = 1.0f) noexcept;

// Draws a 1px vertical divider between tool clusters.
void ConstructDockDivider(
    PixelSpace& Surface,
    float       TopX,
    float       TopY,
    float       Height,
    ColorRgba   Ink) noexcept;

// Draws one circular tool button with its vector glyph; reports pointer contact.
[[nodiscard]] ControlContact ConstructToolCircle(
    PixelSpace&          Surface,
    Rectangle2D          Bounds,
    EditorToolIconId     Icon,
    bool                 Active,
    const ControlPointer& Pointer,
    bool                 Compact = false) noexcept;

// Measures a dock pill width for the given caption.
[[nodiscard]] float MeasureDockPill(
    PixelSpace&         Surface,
    std::string_view    Label,
    bool                Chevron,
    bool                Compact = false) noexcept;

// Draws a 999-radius dock pill dropdown button.
[[nodiscard]] ControlContact ConstructDockPill(
    PixelSpace&          Surface,
    Rectangle2D          Bounds,
    const DockPillReading& Reading,
    const ControlPointer& Pointer) noexcept;

// Resolves the Studio Icon Set vector artwork for a workspace tool identifier.
[[nodiscard]] std::string_view QueryToolGlyphPath(EditorToolIconId Icon) noexcept;

// Draws the vector glyph for a workspace tool identifier.
void ConstructToolGlyph(
    PixelSpace&      Surface,
    EditorToolIconId Icon,
    Point2D          TopLeft,
    float            Extent,
    ColorRgba        Ink) noexcept;

} // namespace Frontier::EditorDock
