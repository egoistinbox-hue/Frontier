/*============================================================================================================================================
                                                    EDITORWORKSPACEPOPOVER.CPP
============================================================================================================================================*/
// 🧩 Floating workspace picker popover: scrim dismissal, Escape handling, and per-workspace tool / option / debug sheets

#include "Engine/Components/Controls/EditorWorkspacePopover.h"

#include "Engine/Components/Controls/EditorDockPrimitives.h"
#include "Engine/Components/Panes/WorkspaceAppearance.h"

#include <algorithm>
#include <cmath>

namespace Frontier::EditorWorkspaces
{

namespace
{

[[nodiscard]] float QuerySectionCount(const WorkspacePopoverReading& Reading) noexcept
{
    float Sections = 1.0f; // Tool cluster always present
    if (Reading.ShowOptions && !Reading.Sheet.Options.empty())
    {
        Sections += 1.0f;
    }
    if (Reading.ShowDebug && !Reading.Sheet.Debug.empty())
    {
        Sections += 1.0f;
    }
    return Sections;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                        MEASUREMENT
//------------------------------------------------------------------------------------------------------------------------

float MeasureWorkspacePopoverHeight(const EditorWorkspaceSpec& Workspace) noexcept
{
    float Height = WorkspacePopoverMetrics::PopoverPadding * 2.0f;
    Height += WorkspacePopoverMetrics::HeaderHeight;

    Height += WorkspacePopoverMetrics::SectionGap;
    Height += WorkspacePopoverMetrics::SectionTitleSize + 4.0f;
    Height += static_cast<float>(Workspace.Tools.size()) * WorkspacePopoverMetrics::EntryHeight;
    Height += static_cast<float>(std::max<std::size_t>(0u, Workspace.Tools.size() - 1u)) * WorkspacePopoverMetrics::EntryGap;

    if (!Workspace.Options.empty())
    {
        Height += WorkspacePopoverMetrics::SectionGap;
        Height += WorkspacePopoverMetrics::SectionTitleSize + 4.0f;
        Height += static_cast<float>(Workspace.Options.size()) * WorkspacePopoverMetrics::EntryHeight;
        Height += static_cast<float>(std::max<std::size_t>(0u, Workspace.Options.size() - 1u)) * WorkspacePopoverMetrics::EntryGap;
    }

    if (!Workspace.Debug.empty())
    {
        Height += WorkspacePopoverMetrics::SectionGap;
        Height += WorkspacePopoverMetrics::SectionTitleSize + 4.0f;
        Height += static_cast<float>(Workspace.Debug.size()) * WorkspacePopoverMetrics::EntryHeight;
        Height += static_cast<float>(std::max<std::size_t>(0u, Workspace.Debug.size() - 1u)) * WorkspacePopoverMetrics::EntryGap;
    }

    return Height;
}

float MeasureWorkspacePopoverWidth(PixelSpace& Surface, const EditorWorkspaceSpec& Workspace) noexcept
{
    float Widest = WorkspacePopoverMetrics::PopoverWidthMin;

    for (const EditorWorkspaceToolEntry& Tool : Workspace.Tools)
    {
        Widest = std::max(Widest, WorkspacePopoverMetrics::EntryPaddingX * 2.0f + 24.0f +
            WorkspaceAppearance::MeasureWeightedTextWidth(Surface, FontWeightClass::Regular, WorkspacePopoverMetrics::EntryFontSize, Tool.Label));
    }
    for (const EditorWorkspaceOptionEntry& Option : Workspace.Options)
    {
        Widest = std::max(Widest, WorkspacePopoverMetrics::EntryPaddingX * 2.0f + 24.0f +
            WorkspaceAppearance::MeasureWeightedTextWidth(Surface, FontWeightClass::Regular, WorkspacePopoverMetrics::EntryFontSize, Option.Label));
    }
    for (const EditorWorkspaceDebugEntry& Debug : Workspace.Debug)
    {
        Widest = std::max(Widest, WorkspacePopoverMetrics::EntryPaddingX * 2.0f + 24.0f +
            WorkspaceAppearance::MeasureWeightedTextWidth(Surface, FontWeightClass::Regular, WorkspacePopoverMetrics::EntryFontSize, Debug.Label));
    }

    return std::min(Widest, WorkspacePopoverMetrics::PopoverWidth);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          SCRIM
//------------------------------------------------------------------------------------------------------------------------

void ConstructWorkspacePopoverScrim(PixelSpace& Surface, Rectangle2D ViewportBounds, Rectangle2D SheetBounds, float Opacity) noexcept
{
    const ColorRgba Scrim { 0, 0, 0, static_cast<uint8_t>(std::clamp(0.38f * Opacity, 0.0f, 1.0f) * 255.0f) };

    const float SheetTop = SheetBounds.Y;
    const float SheetBottom = SheetBounds.Bottom();

    if (SheetTop > ViewportBounds.Y)
    {
        Surface.FillRectangle({ ViewportBounds.X, ViewportBounds.Y, ViewportBounds.Width, SheetTop - ViewportBounds.Y }, Scrim);
    }
    if (SheetBottom < ViewportBounds.Bottom())
    {
        Surface.FillRectangle({ ViewportBounds.X, SheetBottom, ViewportBounds.Width, ViewportBounds.Bottom() - SheetBottom }, Scrim);
    }
    if (SheetBounds.X > ViewportBounds.X)
    {
        Surface.FillRectangle({ ViewportBounds.X, SheetTop, SheetBounds.X - ViewportBounds.X, SheetBottom - SheetTop }, Scrim);
    }
    if (SheetBounds.Right() < ViewportBounds.Right())
    {
        Surface.FillRectangle({ SheetBounds.Right(), SheetTop, ViewportBounds.Right() - SheetBounds.Right(), SheetBottom - SheetTop }, Scrim);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      SHEET ENTRIES
//------------------------------------------------------------------------------------------------------------------------

namespace
{

struct SheetEntryHit
{
    uint32_t Section = 0u; // [idx] - 0 = tool, 1 = option, 2 = debug
    uint32_t Index   = 0u; // [idx] - Entry ordinal inside the section
};

void ConstructSheetTitle(PixelSpace& Surface, Point2D TopLeft, std::string_view Title) noexcept
{
    WorkspaceAppearance::ConstructWeightedText(
        Surface, FontWeightClass::SemiBold, TopLeft, WorkspacePopoverMetrics::SectionTitleSize,
        WorkspaceSurfaceColors::MutedInk, Title);
}

[[nodiscard]] ControlContact ConstructSheetEntry(
    PixelSpace&           Surface,
    Rectangle2D           Bounds,
    std::string_view      Label,
    bool                  Active,
    bool                  ShowGlyph,
    EditorToolIconId      Icon,
    const ControlPointer& Pointer) noexcept
{
    ControlContact Contact {};

    Contact.Hovered = Pointer.Enabled && Bounds.Contains({ Pointer.X, Pointer.Y });
    Contact.Pressed = Contact.Hovered && Pointer.Pressed;
    Contact.Clicked = Contact.Hovered && Pointer.Released;
    Contact.Dragging = Contact.Hovered && Pointer.Down;

    const ColorRgba Fill = Active ? WorkspaceSurfaceColors::AccentFill : (Contact.Hovered ? WorkspaceSurfaceColors::RowHover : ColorRgba {});
    const ColorRgba Ink  = Active ? WorkspaceSurfaceColors::AccentInk : (Contact.Hovered ? WorkspaceSurfaceColors::PrimaryInk : WorkspaceSurfaceColors::SecondaryInk);

    if (Fill.Alpha != 0)
    {
        Surface.FillRectangle(Bounds, Fill, 8.0f);
    }

    float TextX = Bounds.X + WorkspacePopoverMetrics::EntryPaddingX;
    if (ShowGlyph)
    {
        const float GlyphExtent = 18.0f;
        EditorDock::ConstructToolGlyph(Surface, Icon, { TextX, Bounds.Center().Y - GlyphExtent * 0.5f }, GlyphExtent, Ink);
        TextX += GlyphExtent + 10.0f;
    }

    WorkspaceAppearance::ConstructWeightedText(
        Surface, FontWeightClass::Regular, { TextX, Bounds.Center().Y - WorkspacePopoverMetrics::EntryFontSize * 0.75f },
        WorkspacePopoverMetrics::EntryFontSize, Ink, Label);

    return Contact;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                         SHEET
//------------------------------------------------------------------------------------------------------------------------

void ConstructWorkspacePopover(
    PixelSpace&                    Surface,
    Rectangle2D                    AnchorBounds,
    const WorkspacePopoverReading& Reading,
    float                          ViewportHeight) noexcept
{
    const float Width  = MeasureWorkspacePopoverWidth(Surface, Reading.Sheet);
    const float Height = MeasureWorkspacePopoverHeight(Reading.Sheet);
    const float TailDepth = 6.0f;

    const float AnchorCenterX = AnchorBounds.Center().X;
    const float Left = std::clamp(AnchorCenterX - Width * 0.5f, WorkspacePopoverMetrics::PopoverPadding, AnchorCenterX);

    const bool BelowAnchor = (AnchorBounds.Bottom() + WorkspacePopoverMetrics::PopoverAnchorGap + Height) < ViewportHeight;
    const float Top = BelowAnchor
        ? AnchorBounds.Bottom() + WorkspacePopoverMetrics::PopoverAnchorGap
        : std::max(WorkspacePopoverMetrics::PopoverPadding, AnchorBounds.Y - WorkspacePopoverMetrics::PopoverAnchorGap - Height);

    const Rectangle2D Sheet { Left, Top, Width, Height };

    Surface.FillRectangle(Sheet, WorkspaceSurfaceColors::PopoverSurface, WorkspacePopoverMetrics::PopoverRadius);
    Surface.StrokeRectangle(Sheet, WorkspaceSurfaceColors::PopoverBorder, WorkspacePopoverMetrics::PopoverRadius, 1.0f);

    // Anchor tail
    const float TailCenter = std::clamp(AnchorCenterX, Sheet.X + 12.0f, Sheet.Right() - 12.0f);
    const Point2D TailTip = BelowAnchor ? Point2D { TailCenter, Sheet.Y + 1.0f } : Point2D { TailCenter, Sheet.Bottom() - 1.0f };
    const float TailSpread = 6.0f;
    const Point2D TailVertices[] = { TailTip, { TailTip.X - TailSpread, TailTip.Y }, { TailTip.X + TailSpread, TailTip.Y } };
    Surface.FillPolygon(TailVertices, WorkspaceSurfaceColors::PopoverSurface);

    float CursorY = Sheet.Y + WorkspacePopoverMetrics::PopoverPadding;

    WorkspaceAppearance::ConstructWeightedText(
        Surface, FontWeightClass::SemiBold, { Sheet.X + WorkspacePopoverMetrics::PopoverPadding, CursorY + 4.0f },
        13.0f, WorkspaceSurfaceColors::PrimaryInk, Reading.Sheet.Title);
    WorkspaceAppearance::ConstructWeightedText(
        Surface, FontWeightClass::Medium, { Sheet.X + WorkspacePopoverMetrics::PopoverPadding, CursorY + 22.0f },
        WorkspacePopoverMetrics::SectionTitleSize, WorkspaceSurfaceColors::MutedInk, Reading.Sheet.Hotkey);
    CursorY += WorkspacePopoverMetrics::HeaderHeight + WorkspacePopoverMetrics::SectionGap;

    const Rectangle2D EntryBoundsBase { Sheet.X + WorkspacePopoverMetrics::PopoverPadding, 0.0f,
                                        Sheet.Width - WorkspacePopoverMetrics::PopoverPadding * 2.0f, WorkspacePopoverMetrics::EntryHeight };

    ConstructSheetTitle(Surface, { EntryBoundsBase.X + WorkspacePopoverMetrics::EntryPaddingX, CursorY }, "Tools");
    CursorY += WorkspacePopoverMetrics::SectionTitleSize + 4.0f;

    uint32_t ToolIndex = 0u;
    for (const EditorWorkspaceToolEntry& Tool : Reading.Sheet.Tools)
    {
        const Rectangle2D Entry = { EntryBoundsBase.X, CursorY, EntryBoundsBase.Width, EntryBoundsBase.Height };
        ConstructSheetEntry(Surface, Entry, Tool.Label, ToolIndex == Reading.ActiveTool, true, Tool.Icon, ControlPointer {});
        CursorY += WorkspacePopoverMetrics::EntryHeight + WorkspacePopoverMetrics::EntryGap;
        ++ToolIndex;
    }
    CursorY -= WorkspacePopoverMetrics::EntryGap;

    if (Reading.ShowOptions && !Reading.Sheet.Options.empty())
    {
        CursorY += WorkspacePopoverMetrics::SectionGap;
        ConstructSheetTitle(Surface, { EntryBoundsBase.X + WorkspacePopoverMetrics::EntryPaddingX, CursorY }, "Options");
        CursorY += WorkspacePopoverMetrics::SectionTitleSize + 4.0f;
        uint32_t OptionIndex = 0u;
        for (const EditorWorkspaceOptionEntry& Option : Reading.Sheet.Options)
        {
            const Rectangle2D Entry = { EntryBoundsBase.X, CursorY, EntryBoundsBase.Width, EntryBoundsBase.Height };
            ConstructSheetEntry(Surface, Entry, Option.Label, OptionIndex == Reading.ActiveOption, false, EditorToolIconId::Select, ControlPointer {});
            CursorY += WorkspacePopoverMetrics::EntryHeight + WorkspacePopoverMetrics::EntryGap;
            ++OptionIndex;
        }
        CursorY -= WorkspacePopoverMetrics::EntryGap;
    }

    if (Reading.ShowDebug && !Reading.Sheet.Debug.empty())
    {
        CursorY += WorkspacePopoverMetrics::SectionGap;
        ConstructSheetTitle(Surface, { EntryBoundsBase.X + WorkspacePopoverMetrics::EntryPaddingX, CursorY }, "Debug");
        CursorY += WorkspacePopoverMetrics::SectionTitleSize + 4.0f;
        uint32_t DebugIndex = 0u;
        for (const EditorWorkspaceDebugEntry& Debug : Reading.Sheet.Debug)
        {
            const Rectangle2D Entry = { EntryBoundsBase.X, CursorY, EntryBoundsBase.Width, EntryBoundsBase.Height };
            ConstructSheetEntry(Surface, Entry, Debug.Label, DebugIndex == Reading.ActiveDebug, false, EditorToolIconId::Select, ControlPointer {});
            CursorY += WorkspacePopoverMetrics::EntryHeight + WorkspacePopoverMetrics::EntryGap;
            ++DebugIndex;
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       DISMISSAL
//------------------------------------------------------------------------------------------------------------------------

WorkspacePopoverResult HandleWorkspacePopoverDismissal(
    PixelSpace&                Surface,
    Rectangle2D                AnchorBounds,
    Rectangle2D                SheetBounds,
    EditorToolbarState&        Toolbar,
    const ControlPointer&      Pointer,
    float                      ViewportHeight) noexcept
{
    WorkspacePopoverResult Result {};
    (void)Surface;
    (void)AnchorBounds;
    (void)ViewportHeight;

    if (Pointer.Enabled && Pointer.Released)
    {
        if (!SheetBounds.Contains({ Pointer.X, Pointer.Y }))
        {
            Result.DismissRequested = true;
        }
    }

    (void)Toolbar;
    return Result;
}

} // namespace Frontier::EditorWorkspaces
