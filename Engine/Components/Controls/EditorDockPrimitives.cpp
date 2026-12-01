/*============================================================================================================================================
                                                        EDITORDOCKPRIMITIVES.CPP
============================================================================================================================================*/
// 🧩 Reusable floating viewport dock capsule primitives: capsule surface, micro dividers, circular tool buttons, and pill dropdowns

#include "Engine/Components/Controls/EditorDockPrimitives.h"

#include "Engine/Components/Panes/WorkspaceAppearance.h"
#include "Engine/Components/PixelSpace.h"
#include "Engine/Components/VectorIcons/VectorIconRepository.h"

#include <cmath>
#include <vector>

namespace Frontier::EditorDock
{

using EditorWorkspaces::EditorToolIconId;

namespace
{

constexpr float kPi = 3.14159265358979323846f;

//------------------------------------------------------------------------------------------------------------------------
//                                                 STUDIO GLYPH VECTORS
//     Vector artwork authored for the Studio Icon Set (24 × 24 grid, 2 px margin, 1.5 px round strokes).
//------------------------------------------------------------------------------------------------------------------------

struct StudioGlyph
{
    const char* Path;   // [-] - SVG 1.1 path command string in a 24 × 24 authoring square
    bool        Filled; // [-] - Solid silhouette instead of a stroked outline
};

constexpr StudioGlyph StudioGlyphs[] = {
    // Object workspace
    { "M5.5 3.5l12.5 7.3-5.4 1.4-2.5 5.1z", true  }, // Select
    { "M12 3v18M3 12h18M9.5 5.5L12 3l2.5 2.5M9.5 18.5L12 21l2.5-2.5M5.5 9.5L3 12l2.5 2.5M18.5 9.5L21 12l-2.5 2.5", false }, // Move
    { "M19.5 12a7.5 7.5 0 1 1-2.4-5.5M17.5 2.5v4.2h-4.2", false }, // Rotate
    { "M4 12.5h7.5v7.5H4zM13 11l7-7M14.5 4H20v5.5M4 9V4h6M20 13v7h-6", false }, // Scale
    { "M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z", false }, // Snap
    { "M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M12 6.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 0 0 0-11z", false }, // Pivot
    { "M4.5 3.5v17M8 6.5h11v4H8zM8 13.5h6.5v4H8z", false }, // Align
    { "M9 9h11v11H9zM6 15H5.5A1.5 1.5 0 0 1 4 13.5v-8A1.5 1.5 0 0 1 5.5 4h8A1.5 1.5 0 0 1 15 5.5V6", false }, // Duplicate
    { "M12 3.5l8.5 4.9v9.2L12 22.5l-8.5-4.9V8.4z", false }, // Isolate
    { "M8 12V6.5a2 2 0 0 1 4 0v5h2V5a2 2 0 0 1 4 0v8.5h2V9a2 2 0 0 1 4 0v6.5c0 3.6-2.9 6.5-6.5 6.5H15a5.5 5.5 0 0 1-4.2-2.1l-2.8-3.9", false }, // Pan
    { "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M12 9.2a2.8 2.8 0 1 0 0 5.6a2.8 2.8 0 0 0 0-5.6z", false }, // Frame
    { "M4 8.5v7M8.5 4h7M20 8.5v7M8.5 20h7M8.5 8.5h7v7h-7z", false }, // Dock
    { "M5.5 8.5v-3a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v3M4 8.5h16v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z", false }, // Construct
    { "M9.5 3.5h5v17h-5z", false }, // Split
    { "M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 0 0 0-15zM12 4.5v15M4.5 12h15", false }, // Diagnostics
    { "M4 7.5h8M18 7.5h2M4 16.5h2M12 16.5h8M15 5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5zM9 14a2.5 2.5 0 1 0 0 5a2.5 2.5 0 0 0 0-5z", false }, // Settings
    // Mesh workspace
    { "M12 20.5a2.2 2.2 0 1 0 0-4.4a2.2 2.2 0 0 0 0 4.4zM12 3.5l7.5 12.5h-15z", false }, // Vertex
    { "M4 4l7.5 16L20 4M4 4h5M16 4h4M8.5 14.5h7", false }, // Edge
    { "M4.5 6.5l7.5-3l7.5 3v11l-7.5 3l-7.5-3z", true  }, // Face
    { "M6.5 17.5h11v-6h-4.5V6.5h-11V12h4.5z", true  }, // Extrude
    { "M5.5 5.5h13v13h-13zM8.5 8.5h7v7h-7z", false }, // Inset
    { "M6.5 17.5h11v-11h-11zM6.5 12l5-5h5l5 5-5 5h-5z", false }, // Bevel
    { "M5 9l6-5.5 6 5.5-6 5.5zM5 15l6-5.5 6 5.5-6 5.5z", false }, // Loop Cut
    { "M5.5 18.5L18.5 5.5M5.5 5.5L18.5 18.5M5.5 12h13", false }, // Knife
    { "M4 8.5h6M4 15.5h6M14 8.5h6M14 15.5h6M10 10.2v3.6M14 10.2v3.6", false }, // Bridge
    { "M4 8l5 4-5 4zM11 16h9M15 12h5", false }, // Merge
    { "M4 12c2.5-4.5 5 4.5 8 0s5.5 4.5 8 0", false }, // Smooth
    // UV workspace
    { "M12 3.5a2 2 0 1 0 0 4a2 2 0 0 0 0-4zM12 3.5l-7.5 17M12 3.5l7.5 17M4.5 20.5h15", false }, // UVVertex
    { "M4.5 4.5l7.5 15 7.5-15M4.5 4.5h15M4.5 20.5h15", false }, // UVEdge
    { "M4.5 8.5l7.5-4.5 7.5 4.5v7.5l-7.5 4.5L4.5 16z", false }, // UVFace
    { "M5 8.5l6-4.5 8 3-2 8-7 5-5.5-5z", false }, // Island
    { "M12 3L4 12l8 9M12 3l8 9-8 9M12 3v18", false }, // Seam
    { "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z", false }, // Unwrap
    { "M3.5 3.5h17v17h-17zM6.5 6.5H12v4.5H6.5zM14.5 6.5h3v7.5h-3zM6.5 13.5H12v4H6.5zM14.5 16.5h3v1h-3z", false }, // Pack
    { "M3.5 6H9v12H3.5zM15 6h5.5v12H15zM9 9h6M9 12h6M9 15h6", false }, // Stitch
    { "M3.5 7c2.8-3 5.7 3 8.5 0s5.7 3 8.5 0M3.5 17c2.8-3 5.7 3 8.5 0s5.7 3 8.5 0M3.5 12h17", false }, // Relax
    { "M8.5 14h7l-1.2-4.5V6H15.5V3.5h-7V6H9.7v3.5zM12 14v7", false }, // Pin
    { "M8.2 7.8L20 17.5M8.2 16.2L20 6.5", false }, // Cut
    // Paint workspace
    { "M4 20l6.5-1.6 9.5-9.5-5-5-9.5 9.5zM14 8.5l5 5M4 20l2.5-6.5L13 16z", false }, // Brush
    { "M4 20l2-5.5L17 3.5l2.5 2.5L8.5 17zM15.5 5l2.5 2.5M4 20l6-1.5L19 9", false }, // Stamp
    { "M4 15.5h9M4 19h9M13 20c4.5-1.5 7.5-5 7.5-9.5a7.5 7.5 0 1 0-15 0", false }, // Airbrush
    { "M12 3.5s-6.5 6.6-6.5 10.5a6.5 6.5 0 0 0 13 0C18.5 10.1 12 3.5 12 3.5zM8.5 14a3.5 3.5 0 0 0 3.5 3.5", false }, // Fill
    { "M3.5 8.5h17v7h-17zM3.5 8.5l8.5 7 8.5-7", false }, // Gradient
    { "M4.5 16.5c4.5 3.5 10.5 3.5 15 0M8 12.5l-3 4M16 12.5l-3 4", false }, // Smudge
    { "M10 4.5a5.5 5.5 0 0 0-5.5 5.5c0 4 5.5 9 5.5 9s5.5-5 5.5-9A5.5 5.5 0 0 0 10 4.5zM4 19.5h10", false }, // Clone
    { "M5.5 18.5h13M12 5v13.5M9 8.5h6", false }, // Text
    { "M8.5 5.5L4 13.5l3.5 4.5h8l1.5-4.5zM12.5 18.5v2h-4v-2", false }, // Eraser
    { "M12 4.5v8M12 12.5l4.5 4.5M12 12.5l-4.5 4.5M12 17v3.5", false }, // Eyedropper
    { "M5 5.5h6.5v6H5zM12.5 12.5H19v6h-6.5zM12.5 5.5H19M5 12.5h6.5", false }, // Mask
    // Terrain workspace
    { "M4 19L12 5l8 14zM12 13v6M9 16l3 3 3-3", false }, // Raise
    { "M4 5l8 14 8-14zM12 11v6M9 14l3-3 3 3", false }, // Lower
    { "M4 14c2.5-5 5 5 8 0s5.5 5 8 0M4 8c2.5-5 5 5 8 0s5.5 5 8 0", false }, // Smooth (terrain)
    { "M4 9h16M4 15h10", false }, // Flatten
    { "M3.5 19.5L20.5 19.5L12 4.5z", true  }, // Ramp
    { "M3.5 19.5L20.5 19.5L20.5 13L12 13L12 8L3.5 8z", true  }, // Terrace
    { "M4 16l3-4 3 3 3-5 3 4 4-2", false }, // Noise
    { "M4 9h9M4 13h13M4 17h7", false }, // Erode
    { "M12 4.5c4 0 7 3.2 7 7.5h-3.5c0-2.2-1.6-4-3.5-4S8.5 9.8 8.5 12H5c0-4.3 3-7.5 7-7.5zM4 19.5h16", false }, // Pinch
    { "M5 5h5v5H5zM11 5h5v5h-5zM17 5h3v5h-3zM5 11h5v5H5zM11 11h5v5h-5zM17 11h3v5h-3zM5 17h5v3H5zM11 17h5v3h-5z", false }, // Splat
    { "M12 4.5c2.5 3 4.5 6 4.5 9.5S14.5 20 12 20s-4.5-2.5-4.5-6S9.5 7.5 12 4.5zM12 20v1.5", false }, // Foliage
    { "M3.5 8.5c2.5-2.5 5 2.5 7.5 0s5 2.5 7.5 0M3.5 13c2.5-2.5 5 2.5 7.5 0s5 2.5 7.5 0M3.5 17.5c2.5-2.5 5 2.5 7.5 0s5 2.5 7.5 0", false }, // Water
};

constexpr int StudioGlyphCount = static_cast<int>(sizeof(StudioGlyphs) / sizeof(StudioGlyphs[0]));

[[nodiscard]] bool QueryStudioGlyph(EditorToolIconId Icon, StudioGlyph& OutGlyph) noexcept
{
    const int Index = static_cast<int>(Icon);
    if (Index < 0 || Index >= StudioGlyphCount)
    {
        return false;
    }
    OutGlyph = StudioGlyphs[Index];
    return true;
}

[[nodiscard]] float QueryStrokeForGlyph(EditorToolIconId Icon) noexcept
{
    // Compact tool circles drop the glyph extent to 14 px, so the stroke must scale with it.
    const bool Compact = Icon == EditorToolIconId::Text || Icon == EditorToolIconId::Water;
    return Compact ? 1.5f : 1.5f;
}

void ConstructGlyphPath(
    PixelSpace&      Surface,
    Point2D          TopLeft,
    float            Extent,
    std::string_view Path,
    ColorRgba        Ink,
    float            StrokeWidth,
    bool             Filled) noexcept
{
    const VectorGraphic Glyph { Path, 24.0f, Filled, StrokeWidth };
    WorkspaceAppearance::ConstructVectorGraphic(Surface, Glyph, TopLeft, Extent, Ink);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                     CAPSULE SURFACE
//------------------------------------------------------------------------------------------------------------------------

void ConstructDockCapsule(PixelSpace& Surface, Rectangle2D Bounds, bool GlassBottom, float Opacity) noexcept
{
    const ColorRgba Top    = GlassBottom ? WorkspaceSurfaceColors::DockGlassFill : WorkspaceSurfaceColors::DockCapsuleTop;
    const ColorRgba Bottom = GlassBottom ? WorkspaceSurfaceColors::DockGlassFill : WorkspaceSurfaceColors::DockCapsuleBottom;
    const ColorRgba Perimeter = GlassBottom ? WorkspaceSurfaceColors::DockGlassBorder : WorkspaceSurfaceColors::DockCapsuleBorder;

    Surface.FillRectangle(Bounds, Top.ScaledAlpha(Opacity), DockMetrics::CapsuleRadius);

    // Vertical two-stop capsule gradient (#1c1e23 → #15171b) drawn as thin physical slices.
    {

        const Rectangle2D Phys = Surface.ToPhysical(Bounds);
        constexpr uint32_t Segments = 16u;
        const float SegH          = Phys.Height / static_cast<float>(Segments);
        const uint8_t R0 = Top.Red, G0 = Top.Green, B0 = Top.Blue;
        const uint8_t R1 = Bottom.Red, G1 = Bottom.Green, B1 = Bottom.Blue;
        for (uint32_t Index = 0u; Index < Segments; ++Index)
        {
            const float T = (static_cast<float>(Index) + 0.5f) / static_cast<float>(Segments);
            const uint8_t R = static_cast<uint8_t>(R0 + (R1 - R0) * T);
            const uint8_t G = static_cast<uint8_t>(G0 + (G1 - G0) * T);
            const uint8_t B = static_cast<uint8_t>(B0 + (B1 - B0) * T);
            const float Y0 = Phys.Y + static_cast<float>(Index) * SegH;
            const float Y1 = (Index + 1u == Segments) ? (Phys.Y + Phys.Height) : (Y0 + SegH + 0.5f);
            Surface.FillPhysicalRectangle({ Phys.X, Y0, Phys.Width, Y1 - Y0 }, { R, G, B, Top.Alpha });
        }
    }

    Surface.StrokeRectangle(Bounds, Perimeter.ScaledAlpha(Opacity), DockMetrics::CapsuleRadius, 1.0f);

    if (!GlassBottom)
    {
        const Rectangle2D Highlight = Bounds.Inset(1.0f);
        Surface.StrokeRectangle(
            Rectangle2D { Highlight.X, Highlight.Y, Highlight.Width, DockMetrics::CapsuleMinHeight - 2.0f },
            WorkspaceSurfaceColors::DockCapsuleHighlight.ScaledAlpha(Opacity),
            DockMetrics::CapsuleRadius - 1.0f,
            1.0f);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                          DIVIDERS
//------------------------------------------------------------------------------------------------------------------------

void ConstructDockDivider(PixelSpace& Surface, float TopX, float TopY, float Height, ColorRgba Ink) noexcept
{
    Surface.StrokeLine({ TopX, TopY }, { TopX, TopY + Height }, Ink, 1.0f);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        TOOL GLYPH
//------------------------------------------------------------------------------------------------------------------------

std::string_view QueryToolGlyphPath(EditorToolIconId Icon) noexcept
{
    StudioGlyph Glyph {};
    return QueryStudioGlyph(Icon, Glyph) ? std::string_view(Glyph.Path) : std::string_view {};
}

void ConstructToolGlyph(PixelSpace& Surface, EditorToolIconId Icon, Point2D TopLeft, float Extent, ColorRgba Ink) noexcept
{
    StudioGlyph Glyph {};
    if (!QueryStudioGlyph(Icon, Glyph))
    {
        return;
    }
    ConstructGlyphPath(Surface, TopLeft, Extent, Glyph.Path, Ink, QueryStrokeForGlyph(Icon), Glyph.Filled);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       TOOL CIRCLE
//------------------------------------------------------------------------------------------------------------------------

ControlContact ConstructToolCircle(
    PixelSpace&           Surface,
    Rectangle2D           Bounds,
    EditorToolIconId      Icon,
    bool                  Active,
    const ControlPointer& Pointer,
    bool                  Compact) noexcept
{
    const Point2D Center = Bounds.Center();
    const float   Radius = Bounds.Width * 0.5f;
    ControlContact Contact {};

    Contact.Hovered = Pointer.Enabled && Bounds.Contains({ Pointer.X, Pointer.Y });
    Contact.Pressed = Contact.Hovered && Pointer.Pressed;
    Contact.Clicked = Contact.Hovered && Pointer.Released;
    Contact.Dragging = Contact.Hovered && Pointer.Down;

    ColorRgba Fill = Active ? WorkspaceSurfaceColors::AccentFill : WorkspaceSurfaceColors::ToolCircleFill;
    ColorRgba Border = Active ? WorkspaceSurfaceColors::AccentBorder : WorkspaceSurfaceColors::ToolCircleBorder;

    if (Contact.Hovered && !Active)
    {
        Fill = WorkspaceSurfaceColors::ToolCircleHoverFill;
    }

    Surface.FillCircle(Center, Radius, Fill);
    Surface.StrokeCircle(Center, Radius, Border, 1.0f);

    const float Extent = Compact ? 14.0f : DockMetrics::ToolIconExtent;
    const ColorRgba GlyphInk = Active ? WorkspaceSurfaceColors::AccentInk : WorkspaceSurfaceColors::SecondaryInk;
    ConstructToolGlyph(Surface, Icon, { Center.X - Extent * 0.5f, Center.Y - Extent * 0.5f }, Extent, GlyphInk);

    return Contact;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         PILL
//------------------------------------------------------------------------------------------------------------------------

float MeasureDockPill(PixelSpace& Surface, std::string_view Label, bool Chevron, bool Compact) noexcept
{
    const float Height = Compact ? DockMetrics::CompactPillHeight : DockMetrics::PillHeight;
    float Width = DockMetrics::PillPaddingX * 2.0f;

    Width += WorkspaceAppearance::MeasureWeightedTextWidth(
        Surface, FontWeightClass::Medium, DockMetrics::PillFontSize, Label);

    if (Chevron)
    {
        Width += DockMetrics::PillCaretExtent + 4.0f;
    }
    return Width + Height * 0.0f;
}

ControlContact ConstructDockPill(
    PixelSpace&           Surface,
    Rectangle2D           Bounds,
    const DockPillReading& Reading,
    const ControlPointer& Pointer) noexcept
{
    ControlContact Contact {};

    const bool Interactive = !Reading.Disabled;
    Contact.Hovered = Interactive && Pointer.Enabled && Bounds.Contains({ Pointer.X, Pointer.Y });
    Contact.Pressed = Contact.Hovered && Pointer.Pressed;
    Contact.Clicked = Contact.Hovered && Pointer.Released;
    Contact.Dragging = Contact.Hovered && Pointer.Down;

    ColorRgba Fill = WorkspaceSurfaceColors::RestPillFill;
    ColorRgba Ink  = WorkspaceSurfaceColors::SecondaryInk;

    if (Reading.Active)
    {
        Fill = WorkspaceSurfaceColors::AccentFill;
        Ink  = WorkspaceSurfaceColors::AccentInk;
    }
    else if (Contact.Hovered)
    {
        Fill = WorkspaceSurfaceColors::ToolCircleHoverFill;
    }

    Surface.FillRectangle(Bounds, Fill, DockMetrics::PillRadius);

    WorkspaceAppearance::ConstructWeightedText(
        Surface, FontWeightClass::Medium, { Bounds.X + DockMetrics::PillPaddingX, Bounds.Y + DockMetrics::PillFontSize * 1.15f },
        DockMetrics::PillFontSize, Ink, Reading.Label);

    if (Reading.Chevron)
    {
        const float CaretSize = 6.0f;
        const float CaretX = Bounds.Right() - DockMetrics::PillPaddingX - CaretSize;
        const float CaretY = Bounds.Center().Y;
        Surface.StrokeLine({ CaretX, CaretY - CaretSize * 0.5f }, { CaretX + CaretSize * 0.5f, CaretY + CaretSize * 0.5f }, Ink, 1.4f);
        Surface.StrokeLine({ CaretX + CaretSize * 0.5f, CaretY + CaretSize * 0.5f }, { CaretX + CaretSize, CaretY - CaretSize * 0.5f }, Ink, 1.4f);
    }

    return Contact;
}

} // namespace Frontier::EditorDock
