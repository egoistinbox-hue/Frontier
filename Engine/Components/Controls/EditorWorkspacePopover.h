/*============================================================================================================================================
                                                    EDITORWORKSPACEPOPOVER.H
============================================================================================================================================*/
// 🧩 Floating workspace picker popover: scrim dismissal, Escape handling, and per-workspace tool / option / debug sheets

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Components/Controls/ControlAppearance.h"
#include "Engine/Workspaces/EditorWorkspaceSpec.h"
#include "Engine/Workspaces/EditorToolbarState.h"

#include <cstdint>

namespace Frontier::EditorWorkspaces
{

//------------------------------------------------------------------------------------------------------------------------
//                                                        CONSTANTS
//------------------------------------------------------------------------------------------------------------------------

struct WorkspacePopoverMetrics
{
    static constexpr float PopoverRadius    = 16.0f; // [px] - Floating sheet corner radius
    static constexpr float PopoverPadding   = 6.0f;  // [px] - Interior sheet padding
    static constexpr float PopoverAnchorGap = 8.0f;  // [px] - Vertical gap between dock and sheet
    static constexpr float PopoverWidth     = 390.0f;// [px] - Preferred sheet width
    static constexpr float PopoverWidthMin  = 304.0f;// [px] - Minimum sheet width
    static constexpr float HeaderHeight     = 40.0f; // [px] - Sheet title row height
    static constexpr float EntryHeight      = 34.0f; // [px] - Single sheet entry row height
    static constexpr float EntryGap         = 2.0f;  // [px] - Vertical gap between sheet entries
    static constexpr float SectionGap       = 8.0f;  // [px] - Vertical gap between sheet sections
    static constexpr float SectionTitleSize = 10.0f; // [px] - Section caption size
    static constexpr float EntryFontSize    = 12.0f; // [px] - Sheet entry caption size
    static constexpr float EntryPaddingX    = 10.0f; // [px] - Sheet entry interior horizontal inset
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct WorkspacePopoverReading
{
    EditorWorkspaceSpec   Sheet          {};  // [-] - Workspace whose sheet is open
    uint32_t              ActiveTool     = 0u;// [idx] - Tool row to highlight
    uint32_t              ActiveOption   = 0u;// [idx] - Option row to highlight
    uint32_t              ActiveDebug    = 0u;// [idx] - Debug row to highlight
    bool                  ShowOptions    = true; // [-] - Draw the option axis section
    bool                  ShowDebug      = true; // [-] - Draw the debug axis section
};

struct WorkspacePopoverResult
{
    bool         DismissRequested  = false; // [-] - Scrim click or Escape pressed
    bool         SelectionChanged  = false; // [-] - A tool / option / debug entry was chosen
    EditorWorkspaceId Workspace    = EditorWorkspaceId::Object; // [idx] - Workspace switched to
    uint32_t     ToolIndex         = 0u;    // [idx] - Chosen tool ordinal
    uint32_t     OptionIndex       = 0u;    // [idx] - Chosen option ordinal
    uint32_t     DebugIndex        = 0u;    // [idx] - Chosen debug ordinal
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Measures the floating sheet height for the supplied workspace.
[[nodiscard]] float MeasureWorkspacePopoverHeight(const EditorWorkspaceSpec& Workspace) noexcept;

// Measures the floating sheet width required by the longest workspace entry.
[[nodiscard]] float MeasureWorkspacePopoverWidth(PixelSpace& Surface, const EditorWorkspaceSpec& Workspace) noexcept;

// Draws the floating workspace sheet below (or above) its dock anchor.
void ConstructWorkspacePopover(
    PixelSpace&               Surface,
    Rectangle2D               AnchorBounds,
    const WorkspacePopoverReading& Reading,
    float                     ViewportHeight) noexcept;

// Handles scrim click + Escape dismissal around an open popover.
[[nodiscard]] WorkspacePopoverResult HandleWorkspacePopoverDismissal(
    PixelSpace&                Surface,
    Rectangle2D                AnchorBounds,
    Rectangle2D                SheetBounds,
    EditorToolbarState&        Toolbar,
    const ControlPointer&      Pointer,
    float                      ViewportHeight) noexcept;

// Draws the full-screen pointer scrim used behind floating sheets.
void ConstructWorkspacePopoverScrim(
    PixelSpace&   Surface,
    Rectangle2D   ViewportBounds,
    Rectangle2D   SheetBounds,
    float         Opacity = 1.0f) noexcept;

} // namespace Frontier::EditorWorkspaces
