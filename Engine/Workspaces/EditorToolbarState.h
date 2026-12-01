/*============================================================================================================================================
                                                          EDITORTOOLBARSTATE.H
============================================================================================================================================*/
// 🧩 Per-workspace Frontier Editor toolbar memory: active tool, option axis, debug view, paint colour, and dock side

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Components/PixelSpace.h"
#include "Engine/Workspaces/EditorWorkspaceSpec.h"

#include <array>
#include <cstdint>

namespace Frontier::EditorWorkspaces
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct EditorWorkspaceSlotState
{
    uint32_t ActiveToolIndex  = 0u;                             // [idx] - Active tool circle ordinal inside the workspace strip
    uint32_t ActiveOptionIndex = 0u;                            // [idx] - Active single-axis option ordinal
    uint32_t ActiveDebugIndex = 0u;                             // [idx] - Active consolidated debug view ordinal
    ColorRgba PaintColour     = { 222, 193, 147, 255 };         // [-]   - Circular swatch colour for the Paint workspace
};

struct EditorToolbarState
{
    std::array<EditorWorkspaceSlotState, static_cast<std::size_t>(EditorWorkspaceId::Count)> Slots {};

    EditorWorkspaceId  ActiveWorkspace = EditorWorkspaceId::Object; // [idx] - Saved Edit-mode workspace selection
    EditorWorkspaceDock Dock           = EditorWorkspaceDock::Top;  // [-]   - Saved dock capsule side

    [[nodiscard]] EditorWorkspaceSlotState&       AccessSlot(EditorWorkspaceId Id) noexcept
    {
        return Slots[static_cast<std::size_t>(Id)];
    }

    [[nodiscard]] const EditorWorkspaceSlotState& InspectSlot(EditorWorkspaceId Id) const noexcept
    {
        return Slots[static_cast<std::size_t>(Id)];
    }

    // Resolves the workspace actually shown: Simulate / Play temporarily collapse to Object until Edit resumes.
    [[nodiscard]] EditorWorkspaceId QueryEffectiveWorkspace(bool Editing) const noexcept
    {
        return Editing ? ActiveWorkspace : EditorWorkspaceId::Object;
    }
};

} // namespace Frontier::EditorWorkspaces
