/*============================================================================================================================================
                                                   OUTLINERSLOTTOKEN.H
============================================================================================================================================*/
// 🧩 ImGui-free Outliner slot identifier shared by the Editor Outliner panel and non-UI engine subsystems (WorldPhysicsExchange),
//    so Shipping builds — which exclude every UI component source and ImGui itself — can still reference Outliner slots by value.

#pragma once

#include <cstdint>

namespace Frontier
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct OutlinerSlotToken
{
    uint32_t Identifier = 0u; // [id] - Non-zero monotonic slot identifier (0 = root/none)

    [[nodiscard]] constexpr bool Valid() const noexcept { return Identifier != 0u; }
    [[nodiscard]] constexpr bool operator==(const OutlinerSlotToken&) const noexcept = default;
};

} // namespace Frontier
