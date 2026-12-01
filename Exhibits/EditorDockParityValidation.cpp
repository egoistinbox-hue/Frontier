/*============================================================================================================================================
                                                     EDITORDOCKPARITYVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Batch 0 QC fixture: workspace spec-table unit checks + numeric token/geometry verification of the
//    floating dock capsule primitives against the ProjectZeroEditor workspace toolbar blueprint.

#include "Engine/Components/Controls/EditorDockPrimitives.h"
#include "Engine/Components/Controls/EditorWorkspacePopover.h"
#include "Engine/Components/Panes/ViewportPanel.h"
#include "Engine/Components/Panes/WorkspaceAppearance.h"
#include "Engine/Components/PixelSpace.h"
#include "Engine/Workspaces/EditorToolbarState.h"
#include "Engine/Workspaces/EditorWorkspaceSpec.h"
#include "Exhibits/SoftwareCanvasRasterizer.h"

#include <imgui.h>
#include <imgui_internal.h>

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <filesystem>
#include <string_view>

namespace
{

using Frontier::ColorRgba;
using Frontier::EditorDock::ConstructDockCapsule;
using Frontier::EditorDock::ConstructDockDivider;
using Frontier::EditorDock::ConstructDockPill;
using Frontier::EditorDock::ConstructToolCircle;
using Frontier::EditorDock::DockMetrics;
using Frontier::EditorDock::DockPillReading;
using Frontier::EditorWorkspaces::EditorWorkspaceId;
using Frontier::EditorWorkspaces::EditorWorkspaceRegistry;
using Frontier::EditorWorkspaces::EditorWorkspaceSpec;
using Frontier::EditorWorkspaces::EditorToolIconId;
using Frontier::Exhibits::ResolveRepositoryRootPath;
using Frontier::Exhibits::SoftwareRasterCanvas;
using Frontier::Point2D;
using Frontier::PixelSpace;
using Frontier::Rectangle2D;
using Frontier::WorkspaceSurfaceColors;

constexpr uint32_t FixtureWidth  = 1840u;
constexpr uint32_t FixtureHeight = 980u;

[[nodiscard]] bool VerifyCondition(bool Condition, const char* Description) noexcept
{
    if (!Condition)
    {
        std::fprintf(stderr, "[EditorDockParityValidation] FAIL: %s\n", Description);
        return false;
    }
    return true;
}

[[nodiscard]] bool Near(uint8_t Actual, uint8_t Expected, uint8_t Tolerance = 2u) noexcept
{
    const int Delta = static_cast<int>(Actual) - static_cast<int>(Expected);
    return Delta >= -static_cast<int>(Tolerance) && Delta <= static_cast<int>(Tolerance);
}

[[nodiscard]] bool NearColour(const Frontier::Components::RgbaColor8& Actual, const ColorRgba& Expected, uint8_t Tolerance = 2u) noexcept
{
    return Near(Actual.Red, Expected.Red, Tolerance) && Near(Actual.Green, Expected.Green, Tolerance) &&
           Near(Actual.Blue, Expected.Blue, Tolerance) && Near(Actual.Alpha, Expected.Alpha, Tolerance);
}

// Composites a semi-transparent tint over an opaque backdrop the way the rasterizer does.
[[nodiscard]] ColorRgba CompositeOver(const ColorRgba& Tint, const ColorRgba& Backdrop) noexcept
{
    const float A  = static_cast<float>(Tint.Alpha) / 255.0f;
    const float Ia = 1.0f - A;
    const auto  Mix = [A, Ia](uint8_t Fg, uint8_t Bg)
    { return static_cast<uint8_t>(static_cast<float>(Fg) * A + static_cast<float>(Bg) * Ia + 0.5f); };
    return ColorRgba{ Mix(Tint.Red, Backdrop.Red), Mix(Tint.Green, Backdrop.Green), Mix(Tint.Blue, Backdrop.Blue), 255u };
}

//------------------------------------------------------------------------------------------------------------------------
//                                              SPEC-TABLE UNIT CHECKS
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] bool ValidateWorkspaceSpecTable()
{
    bool Ok = true;

    Ok = VerifyCondition(
             EditorWorkspaceRegistry::QueryAll().size() == static_cast<std::size_t>(EditorWorkspaceId::Count),
             "Registry exposes exactly 5 editor workspaces") && Ok;

    struct Expectation
    {
        EditorWorkspaceId Id;
        const char*       Title;
        std::string_view  Hotkey;
        std::size_t       Tools;
        std::size_t       Groups;
        std::size_t       Options;
        std::size_t       Debug;
        bool              Swatch;
    };

    constexpr Expectation Expectations[] = {
        { EditorWorkspaceId::Object,  "Object",  "Alt+1", 10u, 2u, 4u, 6u, false },
        { EditorWorkspaceId::Mesh,    "Mesh",    "Alt+2", 12u, 2u, 5u, 8u, false },
        { EditorWorkspaceId::UV,      "UV",      "Alt+3", 12u, 2u, 5u, 7u, false },
        { EditorWorkspaceId::Paint,   "Paint",   "Alt+4", 11u, 2u, 7u, 8u, true  },
        { EditorWorkspaceId::Terrain, "Terrain", "Alt+5", 12u, 2u, 5u, 9u, false },
    };

    for (const Expectation& Expected : Expectations)
    {
        const EditorWorkspaceSpec& Spec = EditorWorkspaceRegistry::Query(Expected.Id);
        char Label[96];
        std::snprintf(Label, sizeof(Label), "%s workspace title/hotkey", Expected.Title);

        Ok = VerifyCondition(
                 Spec.Title == Expected.Title && Spec.Hotkey == Expected.Hotkey && Spec.Id == Expected.Id,
                 Label) && Ok;

        std::snprintf(Label, sizeof(Label), "%s workspace tool count == %zu", Expected.Title, Expected.Tools);
        Ok = VerifyCondition(Spec.Tools.size() == Expected.Tools, Label) && Ok;

        std::snprintf(Label, sizeof(Label), "%s workspace option count == %zu", Expected.Title, Expected.Options);
        Ok = VerifyCondition(Spec.Options.size() == Expected.Options, Label) && Ok;

        std::snprintf(Label, sizeof(Label), "%s workspace debug count == %zu", Expected.Title, Expected.Debug);
        Ok = VerifyCondition(Spec.Debug.size() == Expected.Debug, Label) && Ok;

        std::snprintf(Label, sizeof(Label), "%s workspace paint swatch flag", Expected.Title);
        Ok = VerifyCondition(Spec.PaintColourSwatch == Expected.Swatch, Label) && Ok;

        std::size_t GroupBreaks = 0u;
        for (const auto& Tool : Spec.Tools)
        {
            GroupBreaks += Tool.BreakBefore ? 1u : 0u;
        }
        std::snprintf(Label, sizeof(Label), "%s workspace group breaks == %zu", Expected.Title, Expected.Groups);
        Ok = VerifyCondition(GroupBreaks == Expected.Groups, Label) && Ok;

        // Every tool row must carry a caption, a glyph and a hotkey.
        bool RowsComplete = true;
        for (const auto& Tool : Spec.Tools)
        {
            RowsComplete = RowsComplete && !Tool.Label.empty() && !Tool.Hotkey.empty();
        }
        std::snprintf(Label, sizeof(Label), "%s workspace tool rows complete", Expected.Title);
        Ok = VerifyCondition(RowsComplete, Label) && Ok;

        // Exactly one default debug entry per workspace.
        std::size_t Defaults = 0u;
        for (const auto& Debug : Spec.Debug)
        {
            Defaults += Debug.Default ? 1u : 0u;
        }
        std::snprintf(Label, sizeof(Label), "%s workspace has exactly one default debug view", Expected.Title);
        Ok = VerifyCondition(Defaults == 1u, Label) && Ok;

        // Option identifiers must be unique and stable.
        bool IdsUnique = true;
        for (std::size_t A = 0u; A < Spec.Options.size(); ++A)
        {
            for (std::size_t B = A + 1u; B < Spec.Options.size(); ++B)
            {
                IdsUnique = IdsUnique && (Spec.Options[A].Id != Spec.Options[B].Id);
            }
        }
        std::snprintf(Label, sizeof(Label), "%s workspace option identifiers unique", Expected.Title);
        Ok = VerifyCondition(IdsUnique, Label) && Ok;
    }

    Ok = VerifyCondition(
             EditorWorkspaceRegistry::QueryIdFromString("UV") == EditorWorkspaceId::UV &&
             EditorWorkspaceRegistry::QueryIdFromString("Unknown") == EditorWorkspaceId::Object,
             "Registry resolves workspace titles to identifiers with Object fallback") && Ok;

    Ok = VerifyCondition(
             std::string_view(EditorWorkspaceRegistry::QueryTitle(EditorWorkspaceId::Paint)) == "Paint",
             "Registry resolves workspace identifiers to titles") && Ok;

    // Toolbar memory: each workspace keeps an independent slot and the run-mode collapse holds.
    Frontier::EditorWorkspaces::EditorToolbarState Toolbar {};
    Toolbar.AccessSlot(EditorWorkspaceId::Mesh).ActiveToolIndex = 4u;
    Toolbar.AccessSlot(EditorWorkspaceId::UV).ActiveOptionIndex = 2u;
    Ok = VerifyCondition(
             Toolbar.InspectSlot(EditorWorkspaceId::Object).ActiveToolIndex == 0u &&
             Toolbar.InspectSlot(EditorWorkspaceId::Mesh).ActiveToolIndex == 4u &&
             Toolbar.InspectSlot(EditorWorkspaceId::UV).ActiveOptionIndex == 2u,
             "Per-workspace toolbar memory is independent") && Ok;

    Toolbar.ActiveWorkspace = EditorWorkspaceId::Terrain;
    Ok = VerifyCondition(
             Toolbar.QueryEffectiveWorkspace(true) == EditorWorkspaceId::Terrain &&
             Toolbar.QueryEffectiveWorkspace(false) == EditorWorkspaceId::Object,
             "Run-mode collapse keeps the saved workspace only while editing") && Ok;

    return Ok;
}

//------------------------------------------------------------------------------------------------------------------------
//                                               FIXTURE RENDER
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] bool CaptureDockFixture(
    ImGuiIO&             Io,
    SoftwareRasterCanvas& Canvas,
    const std::filesystem::path& Destination)
{
    for (int Tick = 0; Tick < 3; ++Tick)
    {
        Io.DisplaySize = ImVec2(static_cast<float>(FixtureWidth), static_cast<float>(FixtureHeight));
        Io.DeltaTime   = 1.0f / 60.0f;
        ImGui::NewFrame();

        ImDrawList* DrawList = ImGui::GetBackgroundDrawList();
        PixelSpace  Surface(DrawList, Point2D { 0.0f, 0.0f }, 1.0f, Io.FontDefault);

        // Blueprint §1 canvas: document header #151619 with the viewport band below.
        Surface.FillRectangle({ 0.0f, 0.0f, static_cast<float>(FixtureWidth), static_cast<float>(FixtureHeight) },
                              { 20, 21, 24, 255 });
        Surface.FillRectangle({ 0.0f, 0.0f, static_cast<float>(FixtureWidth), 56.0f }, { 21, 22, 25, 255 });

        const EditorWorkspaceSpec& Object = EditorWorkspaceRegistry::Query(EditorWorkspaceId::Object);

        // ---- Band 2: inset floating dock capsule (Object workspace, Alt+1) ----
        const float CapsuleX      = 16.0f;
        const float CapsuleY      = 66.0f;
        const float CapsuleWidth  = 900.0f;
        const float CapsuleHeight = DockMetrics::CapsuleMinHeight;
        const Rectangle2D Capsule { CapsuleX, CapsuleY, CapsuleWidth, CapsuleHeight };
        ConstructDockCapsule(Surface, Capsule, false);

        // Tool circles with sub-group micro dividers.
        float CursorX = CapsuleX + DockMetrics::CapsulePaddingX;
        const float CircleY = CapsuleY + DockMetrics::CapsulePaddingY;
        const float CircleD = DockMetrics::ToolCircleDiameter;
        const Frontier::ControlPointer IdlePointer { -1.0e9f, -1.0e9f, false, false, false, true };

        for (std::size_t Index = 0u; Index < Object.Tools.size(); ++Index)
        {
            const auto& Tool = Object.Tools[Index];
            if (Tool.BreakBefore && Index != 0u)
            {
                const float DividerX = CursorX + DockMetrics::GroupDividerMarginX - DockMetrics::ToolCircleGap * 0.5f;
                ConstructDockDivider(Surface, DividerX, CircleY + (CircleD - DockMetrics::GroupDividerHeight) * 0.5f,
                                     DockMetrics::GroupDividerHeight, WorkspaceSurfaceColors::ToolGroupDivider);
                CursorX += DockMetrics::GroupDividerMarginX * 2.0f + DockMetrics::GroupDividerWidth;
            }

            const Rectangle2D Circle { CursorX, CircleY, CircleD, CircleD };
            const bool        Active = (Index == 1u); // Move tool active → accent role
            (void)ConstructToolCircle(Surface, Circle, Tool.Icon, Active, IdlePointer, false);
            CursorX += CircleD + DockMetrics::ToolCircleGap;
        }

        // Cluster divider + option pill + debug pill.
        const float ClusterDividerX = CursorX + DockMetrics::ClusterDividerMarginX - DockMetrics::ToolCircleGap * 0.5f;
        ConstructDockDivider(Surface, ClusterDividerX, CircleY + (CircleD - DockMetrics::ClusterDividerHeight) * 0.5f,
                             DockMetrics::ClusterDividerHeight, WorkspaceSurfaceColors::ToolClusterDivider);
        CursorX = ClusterDividerX + DockMetrics::ClusterDividerMarginX + DockMetrics::ClusterDividerWidth;

        const Rectangle2D OptionPill { CursorX, CircleY + (CircleD - DockMetrics::PillHeight) * 0.5f,
                                       116.0f, DockMetrics::PillHeight };
        (void)ConstructDockPill(Surface, OptionPill, DockPillReading { "World", true, true, false }, IdlePointer);
        CursorX = OptionPill.Right() + DockMetrics::ToolCircleGap;

        const Rectangle2D DebugPill { CursorX, OptionPill.Y, 132.0f, DockMetrics::PillHeight };
        (void)ConstructDockPill(Surface, DebugPill, DockPillReading { "Grid Overlay", true, false, false }, IdlePointer);
        CursorX = DebugPill.Right() + DockMetrics::ToolCircleGap;

        const Rectangle2D DonePill { CursorX, OptionPill.Y, 74.0f, DockMetrics::PillHeight };
        (void)ConstructDockPill(Surface, DonePill, DockPillReading { "Done", false, true, false }, IdlePointer);

        // ---- Compact breakpoint variant (≤1180px) ----
        const Rectangle2D CompactCapsule { CapsuleX, CapsuleY + CapsuleHeight + 20.0f, CapsuleWidth, DockMetrics::CompactToolCircleDiameter + 12.0f };
        ConstructDockCapsule(Surface, CompactCapsule, false);
        float CompactX = CompactCapsule.X + DockMetrics::CapsulePaddingX;
        const float CompactY = CompactCapsule.Y + 6.0f;
        for (std::size_t Index = 0u; Index < 6u; ++Index)
        {
            const Rectangle2D Circle { CompactX, CompactY, DockMetrics::CompactToolCircleDiameter, DockMetrics::CompactToolCircleDiameter };
            (void)ConstructToolCircle(Surface, Circle, Object.Tools[Index].Icon, Index == 1u, IdlePointer, true);
            CompactX += DockMetrics::CompactToolCircleDiameter + DockMetrics::ToolCircleGap;
        }

        // ---- Bottom dock glass capsule (band 5) ----
        const Rectangle2D GlassCapsule { CapsuleX, CapsuleY + CapsuleHeight + 56.0f, CapsuleWidth, DockMetrics::CapsuleMinHeight };
        ConstructDockCapsule(Surface, GlassCapsule, true);

        ImGui::Render();
    }

    Canvas.RasterizeImGuiBatches(ImGui::GetDrawData());
    return VerifyCondition(Canvas.WritePngFile(Destination), Destination.filename().string().c_str());
}

//------------------------------------------------------------------------------------------------------------------------
//                                         BATCH 1 VIEWPORT HEADER FIXTURE
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] bool CaptureViewportHeaderFixture(
    ImGuiIO& Io,
    SoftwareRasterCanvas& Canvas,
    const std::filesystem::path& Destination)
{
    Io.DisplaySize = ImVec2(static_cast<float>(FixtureWidth), static_cast<float>(FixtureHeight));
    Io.DeltaTime   = 1.0f / 60.0f;
    ImGui::NewFrame();

    ImDrawList* DrawList = ImGui::GetBackgroundDrawList();
    PixelSpace  Surface(DrawList, Point2D { 0.0f, 0.0f }, 1.0f, Io.FontDefault);
    Frontier::ViewportPanel Viewport;
    Frontier::PaneInputReading Input {};
    Viewport.ConfigureSceneTitle("Showcase Lobby");
    Viewport.Render(Surface, { 0.0f, 0.0f, static_cast<float>(FixtureWidth), static_cast<float>(FixtureHeight) }, Input, 1.0 / 60.0);
    ImGui::Render();
    Canvas.RasterizeImGuiBatches(ImGui::GetDrawData());
    return VerifyCondition(Canvas.WritePngFile(Destination), Destination.filename().string().c_str());
}

//------------------------------------------------------------------------------------------------------------------------
//                                        NUMERIC TOKEN / GEOMETRY VERIFICATION
//------------------------------------------------------------------------------------------------------------------------

[[nodiscard]] bool VerifyFixturePixels(SoftwareRasterCanvas& Canvas)
{
    bool Ok = true;

    const EditorWorkspaceSpec& Object = EditorWorkspaceRegistry::Query(EditorWorkspaceId::Object);

    // Blueprint §2.1: capsule gradient stops (#1c1e23 top / #15171b bottom).
    const float CapsuleX = 16.0f;
    const float CapsuleY = 66.0f;

    const auto TopSample   = Canvas.SamplePixel(static_cast<uint32_t>(CapsuleX + 40.0f), static_cast<uint32_t>(CapsuleY + 4.0f));
    const auto BottomSample= Canvas.SamplePixel(static_cast<uint32_t>(CapsuleX + 40.0f), static_cast<uint32_t>(CapsuleY + DockMetrics::CapsuleMinHeight - 5.0f));

    Ok = VerifyCondition(NearColour(TopSample, WorkspaceSurfaceColors::DockCapsuleTop, 3u),
                         "Capsule gradient top stop matches DockCapsuleTop #1c1e23") && Ok;
    Ok = VerifyCondition(NearColour(BottomSample, WorkspaceSurfaceColors::DockCapsuleBottom, 3u),
                         "Capsule gradient bottom stop matches DockCapsuleBottom #15171b") && Ok;

    // Blueprint §2.2: the single accent role lands on the active tool circle (Move, index 1).
    // Glyph artwork spans the central 16 px, so fills are sampled 12 px below centre and the
    // perimeter is sampled 16 px to the right — both clear of the vector artwork.
    const float CircleD = DockMetrics::ToolCircleDiameter;
    const float CircleY = CapsuleY + DockMetrics::CapsulePaddingY;
    const float CenterY = CircleY + CircleD * 0.5f;

    // Index 1 sits after one gap: CapsuleX + pad + D + gap.
    const float ActiveCenterX = CapsuleX + DockMetrics::CapsulePaddingX + CircleD + DockMetrics::ToolCircleGap + CircleD * 0.5f;
    const auto  ActiveFill    = Canvas.SamplePixel(static_cast<uint32_t>(ActiveCenterX), static_cast<uint32_t>(CenterY + 12.0f));
    Ok = VerifyCondition(NearColour(ActiveFill, WorkspaceSurfaceColors::AccentFill, 3u),
                         "Active tool circle fill matches AccentFill #2f3525") && Ok;

    const auto ActiveBorder = Canvas.SamplePixel(static_cast<uint32_t>(ActiveCenterX + 16.0f), static_cast<uint32_t>(CenterY));
    const ColorRgba ExpectedAccentPerimeter = CompositeOver(WorkspaceSurfaceColors::AccentBorder, WorkspaceSurfaceColors::AccentFill);
    Ok = VerifyCondition(NearColour(ActiveBorder, ExpectedAccentPerimeter, 14u),
                         "Active tool circle perimeter matches AccentBorder composited over AccentFill") && Ok;

    // Resting circle fill for the first tool (Select).
    const float RestCenterX = CapsuleX + DockMetrics::CapsulePaddingX + CircleD * 0.5f;
    const auto  RestFill    = Canvas.SamplePixel(static_cast<uint32_t>(RestCenterX), static_cast<uint32_t>(CenterY + 12.0f));
    Ok = VerifyCondition(NearColour(RestFill, WorkspaceSurfaceColors::ToolCircleFill, 3u),
                         "Resting tool circle fill matches ToolCircleFill") && Ok;

    // Blueprint §2.3: capsule minimum height is 48px and the geometry is exactly 34px circles with 4px gaps.
    Ok = VerifyCondition(std::fabs(DockMetrics::CapsuleMinHeight - 48.0f) < 1.0e-4f, "Capsule min height == 48px") && Ok;
    Ok = VerifyCondition(std::fabs(DockMetrics::ToolCircleDiameter - 34.0f) < 1.0e-4f, "Tool circle diameter == 34px") && Ok;
    Ok = VerifyCondition(std::fabs(DockMetrics::ToolCircleGap - 4.0f) < 1.0e-4f, "Tool circle gap == 4px") && Ok;
    Ok = VerifyCondition(std::fabs(DockMetrics::GroupDividerWidth - 1.0f) < 1.0e-4f, "Sub-group divider == 1px") && Ok;
    Ok = VerifyCondition(std::fabs(DockMetrics::GroupDividerHeight - 15.0f) < 1.0e-4f, "Sub-group divider == 15px") && Ok;
    Ok = VerifyCondition(std::fabs(DockMetrics::ClusterDividerHeight - 20.0f) < 1.0e-4f, "Cluster divider == 20px") && Ok;
    Ok = VerifyCondition(std::fabs(DockMetrics::PillHeight - 32.0f) < 1.0e-4f, "Pill height == 32px") && Ok;
    Ok = VerifyCondition(std::fabs(DockMetrics::CapsuleRadius - 16.0f) < 1.0e-4f, "Capsule radius == 16px") && Ok;
    Ok = VerifyCondition(std::fabs(DockMetrics::CompactWidthThreshold - 1180.0f) < 1.0e-4f, "Compact breakpoint == 1180px") && Ok;
    Ok = VerifyCondition(std::fabs(DockMetrics::CompactToolCircleDiameter - 32.0f) < 1.0e-4f, "Compact circle == 32px") && Ok;

    // Blueprint §2.2 accent roles resolve to distinct tokens (no accidental aliasing).
    Ok = VerifyCondition(
             !(WorkspaceSurfaceColors::AccentFill == WorkspaceSurfaceColors::ToolCircleFill) &&
             !(WorkspaceSurfaceColors::AccentInk == WorkspaceSurfaceColors::SecondaryInk),
             "Accent role tokens are distinct from resting tokens") && Ok;

    // Every registered tool glyph must resolve to non-empty vector artwork and flatten cleanly.
    bool GlyphsResolve = true;
    for (const EditorWorkspaceSpec& Spec : EditorWorkspaceRegistry::QueryAll())
    {
        for (const auto& Tool : Spec.Tools)
        {
            if (static_cast<uint8_t>(Tool.Icon) >= static_cast<uint8_t>(EditorToolIconId::Count))
            {
                GlyphsResolve = false;
                continue;
            }
            const std::string_view Path = Frontier::EditorDock::QueryToolGlyphPath(Tool.Icon);
            GlyphsResolve = GlyphsResolve && !Path.empty() &&
                            !Frontier::VectorIconRepository::FlattenSvgPath(Path).empty();
        }
    }
    Ok = VerifyCondition(GlyphsResolve, "Every registered tool glyph resolves to flattenable vector artwork") && Ok;

    // Object workspace strip must expose exactly the blueprint's tool order.
    Ok = VerifyCondition(Object.Tools.size() == 10u && Object.Tools[0].Label == "Select" && Object.Tools[9].Label == "Pan",
                         "Object workspace tool order matches blueprint") && Ok;
    Ok = VerifyCondition(Object.Debug.size() == 6u && Object.Debug[0].Label == "Lit PBR" && Object.Debug[0].Default,
                         "Object workspace debug axis matches blueprint") && Ok;

    return Ok;
}

[[nodiscard]] bool VerifyViewportHeaderPixels(SoftwareRasterCanvas& Canvas)
{
    bool Ok = true;
    const auto AboveSeparator = Canvas.SamplePixel(20u, 43u);
    const auto Separator      = Canvas.SamplePixel(20u, 44u);
    const auto BelowSeparator = Canvas.SamplePixel(20u, 45u);
    Ok = VerifyCondition(
             AboveSeparator.Red == BelowSeparator.Red && AboveSeparator.Green == BelowSeparator.Green &&
             AboveSeparator.Blue == BelowSeparator.Blue &&
             (Separator.Red != AboveSeparator.Red || Separator.Green != AboveSeparator.Green || Separator.Blue != AboveSeparator.Blue),
             "Batch 1 header separator is at exactly 44px") && Ok;

    const auto RegionHasInk = [&Canvas](uint32_t Left, uint32_t Top, uint32_t Right, uint32_t Bottom)
    {
        std::size_t InkPixelCount = 0u;
        for (uint32_t Y = Top; Y < Bottom; ++Y)
        {
            for (uint32_t X = Left; X < Right; ++X)
            {
                const auto Pixel = Canvas.SamplePixel(X, Y);
                const int  RedDelta = static_cast<int>(Pixel.Red) - 15;
                const int  GreenDelta = static_cast<int>(Pixel.Green) - 15;
                const int  BlueDelta = static_cast<int>(Pixel.Blue) - 16;
                if (std::abs(RedDelta) > 5 || std::abs(GreenDelta) > 5 || std::abs(BlueDelta) > 5)
                {
                    ++InkPixelCount;
                }
            }
        }
        return InkPixelCount;
    };
    Ok = VerifyCondition(RegionHasInk(16u, 3u, 380u, 17u) >= 100u, "Studio eyebrow and object count are rasterized") && Ok;
    Ok = VerifyCondition(RegionHasInk(16u, 18u, 380u, 36u) >= 100u, "Document picker title and chevron are rasterized") && Ok;
    Ok = VerifyCondition(RegionHasInk(1300u, 10u, 1620u, 36u) >= 100u, "FPS and triangle telemetry are rasterized") && Ok;
    Ok = VerifyCondition(RegionHasInk(1638u, 6u, 1824u, 38u) >= 500u, "Edit / Simulate / Play strip is rasterized") && Ok;
    return Ok;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENTRY POINT
//------------------------------------------------------------------------------------------------------------------------

int main()
{
    if (!ValidateWorkspaceSpecTable())
    {
        return 1;
    }

    IMGUI_CHECKVERSION();
    ImGuiContext* GuiSession = ImGui::CreateContext();
    ImGui::SetCurrentContext(GuiSession);

    ImGuiIO& Io          = ImGui::GetIO();
    Io.IniFilename       = nullptr;
    Io.LogFilename       = nullptr;
    Io.ConfigFlags      |= ImGuiConfigFlags_DockingEnable;

    (void)Frontier::Exhibits::LoadWorkspaceDmSansFont(Io, 10.0f);

    const std::filesystem::path OutputDirectory = ResolveRepositoryRootPath() / "Exhibits" / "Images" / "EditorDockParity";
    std::filesystem::create_directories(OutputDirectory);

    const std::filesystem::path FixturePng = OutputDirectory / "00-Batch0-DockFixture.png";
    SoftwareRasterCanvas Canvas(FixtureWidth, FixtureHeight, { 20, 21, 24, 255 });
    if (!CaptureDockFixture(Io, Canvas, FixturePng))
    {
        ImGui::DestroyContext(GuiSession);
        return 2;
    }

    if (!VerifyFixturePixels(Canvas))
    {
        ImGui::DestroyContext(GuiSession);
        return 3;
    }

    const std::filesystem::path HeaderPng = OutputDirectory / "01-Batch1-ViewportHeader.png";
    SoftwareRasterCanvas HeaderCanvas(FixtureWidth, FixtureHeight, { 20, 21, 24, 255 });
    if (!CaptureViewportHeaderFixture(Io, HeaderCanvas, HeaderPng) || !VerifyViewportHeaderPixels(HeaderCanvas))
    {
        ImGui::DestroyContext(GuiSession);
        return 4;
    }

    ImGui::DestroyContext(GuiSession);
    std::printf("[EditorDockParityValidation] Batch 0 spec table/tokens and Batch 1 44px viewport header verified.\n");
    return 0;
}
