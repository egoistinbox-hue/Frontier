/*============================================================================================================================================
                                                    FRONTIEROSAPPS_VEHICLE.CPP
============================================================================================================================================*/
// 1:1 C++20 Vehicle Application Suite: Tune (Configurator), Paint, Lighting, Telemetry, Cockpit, Energy

#include "Engine/Components/Instrumentation/FrontierOsApps.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>

namespace Frontier::Components::Instrumentation::FrontierOs
{
namespace
{

void DrawCameraPresetRow(const UiContext& Ctx, float X, float Y, uint32_t Cmd, uint32_t ActiveIdx = 0u)
{
    static constexpr const char* kLabels[5] = { "3/4", "Side", "Front", "Rear", "Top" };
    DrawBox(Ctx, X, Y, 376.0f, 44.0f, 22.0f, { 0.0f, 0.0f, 0.0f, 0.44f }, Ctx.Palette.Line, 1.0f);
    for (uint32_t I = 0u; I < 5u; ++I)
    {
        const float Bx = X + 4.0f + static_cast<float>(I) * 74.0f;
        const bool On = (I == ActiveIdx);
        if (On) DrawBox(Ctx, Bx, Y + 4.0f, 70.0f, 36.0f, 18.0f, Ctx.Palette.Surface2);
        DrawText(Ctx, Bx + 35.0f, Y + 22.0f, kLabels[I], 16.0f, On ? Ctx.Palette.Text : Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Center);
        Ctx.AddHit(Bx, Y + 4.0f, 70.0f, 36.0f, Cmd, static_cast<int32_t>(I));
    }
}

void DrawCalloutBadge(
    const UiContext& Ctx,
    float Px, float Py, float Bx, float By,
    std::string_view Title, std::string_view Val)
{
    DrawLine(Ctx, Px, Py, Bx + 60.0f, By + 24.0f, 1.5f, { 1, 1, 1, 0.42f });
    DrawCircle(Ctx, Px, Py, 4.5f, { 1, 1, 1, 0.92f });
    DrawBox(Ctx, Bx, By, 148.0f, 52.0f, 12.0f, { 0.075f, 0.082f, 0.095f, 0.92f }, Ctx.Palette.Line2, 1.0f);
    DrawText(Ctx, Bx + 12.0f, By + 18.0f, Title, 15.0f, Ctx.Palette.Text, FontWeight::Medium);
    DrawText(Ctx, Bx + 12.0f, By + 37.0f, Val, 13.0f, Ctx.Palette.Text3, FontWeight::Light);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    1. TUNE (CONFIGURATOR)
//------------------------------------------------------------------------------------------------------------------------

void EncodeAppTune(const UiContext& Ctx, const FrontierOsState& State, const VehicleInstrumentReading&)
{
    DrawBox(Ctx, 0.0f, 56.0f, 1920.0f, 936.0f, 0.0f, Ctx.Palette.AppBg);
    EncodeAppBar(Ctx, "Tune", "Controlled Integrator", true, 1005u);

    // Top-right action buttons matching ref_app_configurator_overview.png
    DrawButton(Ctx, 1594.0f, 80.0f, 152.0f, 54.0f, "Setups", ButtonVariant::Tonal, "layers", false, 2005u);
    DrawIconButton(Ctx, 1790.0f, 107.0f, 52.0f, "save", false, false, 2006u);
    DrawIconButton(Ctx, 1858.0f, 107.0f, 52.0f, "more", false, false, 2007u);

    // Left 3D vehicle stage (x=24..1116, y=152..970) matching ref_app_configurator_overview.png
    constexpr float Sx = 24.0f, Sy = 152.0f, Sw = 1092.0f, Sh = 818.0f;
    DrawBox(Ctx, Sx, Sy, Sw, Sh, 28.0f, { 0.055f, 0.059f, 0.068f, 1.0f }, Ctx.Palette.Edge, 1.0f);
    DrawAtlasQuad(Ctx, Sx + 2.0f, Sy + 2.0f, Sw - 4.0f, Sh - 4.0f, Ctx.Atlas.QueryLiveViewportUv(), 26.0f);

    const bool IsXray = (State.ActiveTuneSection != TuneSection::Overview || State.TuneXrayEnabled);
    // Solid / See-through segmented pill top-left matching REF y=[207..220]
    DrawBox(Ctx, Sx + 24.0f, Sy + 37.0f, 256.0f, 48.0f, 24.0f, { 0.0f, 0.0f, 0.0f, 0.48f }, Ctx.Palette.Line, 1.0f);
    if (!IsXray) DrawBox(Ctx, Sx + 28.0f, Sy + 41.0f, 106.0f, 40.0f, 20.0f, Ctx.Palette.Surface2);
    else DrawBox(Ctx, Sx + 136.0f, Sy + 41.0f, 140.0f, 40.0f, 20.0f, Ctx.Palette.Surface2);
    DrawGlyph(Ctx, "car", Sx + 52.0f, Sy + 61.0f, 18.0f, !IsXray ? Ctx.Palette.Text : Ctx.Palette.Text2);
    DrawText(Ctx, Sx + 68.0f, Sy + 61.0f, "Solid", 15.0f, !IsXray ? Ctx.Palette.Text : Ctx.Palette.Text2, FontWeight::Regular);
    DrawGlyph(Ctx, "eye", Sx + 158.0f, Sy + 61.0f, 18.0f, IsXray ? Ctx.Palette.Text : Ctx.Palette.Text2);
    DrawText(Ctx, Sx + 174.0f, Sy + 61.0f, "See-through", 15.0f, IsXray ? Ctx.Palette.Text : Ctx.Palette.Text2, FontWeight::Regular);
    Ctx.AddHit(Sx + 24.0f, Sy + 37.0f, 256.0f, 48.0f, 2001u);

    const uint32_t CamIdx = (State.ActiveTuneSection == TuneSection::Suspension || State.ActiveTuneSection == TuneSection::Tires) ? 1u
                          : (State.ActiveTuneSection == TuneSection::Drivetrain) ? 4u
                          : (State.ActiveTuneSection == TuneSection::Aero) ? 3u : 0u;
    DrawCameraPresetRow(Ctx, Sx + Sw - 385.0f, Sy + 37.0f, 2020u, CamIdx);

    // Callout pins over 3D vehicle (Overview & Tyres)
    if (State.ActiveTuneSection == TuneSection::Overview)
    {
        DrawCalloutBadge(Ctx, Sx + 754.0f, Sy + 324.0f, Sx + 672.0f, Sy + 96.0f,  "Rear wing",  "45%");
        DrawCalloutBadge(Ctx, Sx + 448.0f, Sy + 480.0f, Sx + 362.0f, Sy + 586.0f, "Tyres",      "Sport · 265/305");
        DrawCalloutBadge(Ctx, Sx + 538.0f, Sy + 404.0f, Sx + 488.0f, Sy + 548.0f, "Drivetrain", "AWD · 35:65");
        DrawCalloutBadge(Ctx, Sx + 606.0f, Sy + 366.0f, Sx + 628.0f, Sy + 506.0f, "Engine",     "831 hp · 8200 rpm");
    }
    else if (State.ActiveTuneSection == TuneSection::Suspension)
    {
        DrawLine(Ctx, Sx + 324.0f, Sy + 432.0f, Sx + 324.0f, Sy + 520.0f, 1.5f, { 1, 1, 1, 0.42f });
        DrawCircle(Ctx, Sx + 324.0f, Sy + 432.0f, 4.5f, { 1, 1, 1, 0.92f });
        DrawBox(Ctx, Sx + 224.0f, Sy + 520.0f, 200.0f, 52.0f, 12.0f, { 0.075f, 0.082f, 0.095f, 0.92f }, Ctx.Palette.Line2, 1.0f);
        DrawText(Ctx, Sx + 240.0f, Sy + 538.0f, "Front left", 14.5f, Ctx.Palette.Text, FontWeight::Medium);
        DrawText(Ctx, Sx + 240.0f, Sy + 558.0f, "0 mm · 120 N/mm · -2.2°", 12.0f, Ctx.Palette.Text3, FontWeight::Light);

        DrawLine(Ctx, Sx + 784.0f, Sy + 432.0f, Sx + 784.0f, Sy + 520.0f, 1.5f, { 1, 1, 1, 0.42f });
        DrawCircle(Ctx, Sx + 784.0f, Sy + 432.0f, 4.5f, { 1, 1, 1, 0.92f });
        DrawBox(Ctx, Sx + 684.0f, Sy + 520.0f, 200.0f, 52.0f, 12.0f, { 0.075f, 0.082f, 0.095f, 0.92f }, Ctx.Palette.Line2, 1.0f);
        DrawText(Ctx, Sx + 700.0f, Sy + 538.0f, "Rear left", 14.5f, Ctx.Palette.Text, FontWeight::Medium);
        DrawText(Ctx, Sx + 700.0f, Sy + 558.0f, "5 mm · 110 N/mm · -1.6°", 12.0f, Ctx.Palette.Text3, FontWeight::Light);
    }
    else if (State.ActiveTuneSection == TuneSection::Drivetrain)
    {
        DrawCalloutBadge(Ctx, Sx + 520.0f, Sy + 240.0f, Sx + 660.0f, Sy + 140.0f, "Front diff", "35% torque");
        DrawCalloutBadge(Ctx, Sx + 540.0f, Sy + 390.0f, Sx + 700.0f, Sy + 310.0f, "Prop shaft", "AWD");
        DrawCalloutBadge(Ctx, Sx + 500.0f, Sy + 600.0f, Sx + 280.0f, Sy + 620.0f, "Rear diff", "LSD · 65%");
    }
    else if (State.ActiveTuneSection == TuneSection::Tires)
    {
        DrawLine(Ctx, Sx + 324.0f, Sy + 432.0f, Sx + 324.0f, Sy + 520.0f, 1.5f, { 1, 1, 1, 0.42f });
        DrawCircle(Ctx, Sx + 324.0f, Sy + 432.0f, 4.5f, { 1, 1, 1, 0.92f });
        DrawBox(Ctx, Sx + 224.0f, Sy + 520.0f, 200.0f, 52.0f, 12.0f, { 0.075f, 0.082f, 0.095f, 0.92f }, Ctx.Palette.Line2, 1.0f);
        DrawText(Ctx, Sx + 240.0f, Sy + 538.0f, "Front left", 14.5f, Ctx.Palette.Text, FontWeight::Medium);
        DrawText(Ctx, Sx + 240.0f, Sy + 558.0f, "Sport · 265 mm · 31.9 psi", 12.0f, Ctx.Palette.Text3, FontWeight::Light);

        DrawLine(Ctx, Sx + 784.0f, Sy + 432.0f, Sx + 784.0f, Sy + 520.0f, 1.5f, { 1, 1, 1, 0.42f });
        DrawCircle(Ctx, Sx + 784.0f, Sy + 432.0f, 4.5f, { 1, 1, 1, 0.92f });
        DrawBox(Ctx, Sx + 684.0f, Sy + 520.0f, 200.0f, 52.0f, 12.0f, { 0.075f, 0.082f, 0.095f, 0.92f }, Ctx.Palette.Line2, 1.0f);
        DrawText(Ctx, Sx + 700.0f, Sy + 538.0f, "Rear left", 14.5f, Ctx.Palette.Text, FontWeight::Medium);
        DrawText(Ctx, Sx + 700.0f, Sy + 558.0f, "Sport · 305 mm · 33.1 psi", 12.0f, Ctx.Palette.Text3, FontWeight::Light);
    }
    else if (State.ActiveTuneSection == TuneSection::Gearbox)
    {
        DrawCalloutBadge(Ctx, Sx + 740.0f, Sy + 480.0f, Sx + 640.0f, Sy + 626.0f, "7-speed auto", "Final 3.42 · Sport");
    }
    else if (State.ActiveTuneSection == TuneSection::Brakes)
    {
        DrawCalloutBadge(Ctx, Sx + 440.0f, Sy + 480.0f, Sx + 360.0f, Sy + 576.0f, "Front left", "Carbon · 58% bias");
        DrawCalloutBadge(Ctx, Sx + 740.0f, Sy + 420.0f, Sx + 690.0f, Sy + 520.0f, "Rear left", "Carbon · 42% bias");
    }
    else if (State.ActiveTuneSection == TuneSection::Engine)
    {
        DrawCalloutBadge(Ctx, Sx + 740.0f, Sy + 320.0f, Sx + 660.0f, Sy + 100.0f, "Limiter", "8200 rpm · sport");
        DrawCalloutBadge(Ctx, Sx + 620.0f, Sy + 420.0f, Sx + 540.0f, Sy + 580.0f, "Engine", "831 hp · 1.20 bar");
    }

    static constexpr const char* kTabLabels[8] = { "Overview", "Suspension", "Drivetrain", "Gearbox", "Tyres", "Brakes", "Aero", "Engine" };
    static constexpr const char* kTabGlyphs[8] = { "gauge", "spring", "drivetrain", "gear", "tire", "target", "wing", "engine" };
    const uint32_t ActiveTabIdx = std::min<uint32_t>(static_cast<uint32_t>(State.ActiveTuneSection), 7u);

    // Bottom-left active section badge & bottom-right hint (dark blue tonal pill matching ref_app_configurator_*.png)
    {
        const float PillW = 62.0f + MeasureTextPx(Ctx, kTabLabels[ActiveTabIdx], 16.0f, FontWeight::Medium);
        DrawBox(Ctx, Sx + 23.0f, 906.0f, PillW, 44.0f, 22.0f, { 0.068f, 0.112f, 0.192f, 1.0f }, { 0.243f, 0.569f, 1.0f, 0.45f }, 1.2f);
        DrawGlyph(Ctx, kTabGlyphs[ActiveTabIdx], Sx + 48.0f, 928.0f, 18.0f, { 0.35f, 0.68f, 1.0f, 1.0f });
        DrawText(Ctx, Sx + 68.0f, 928.0f, kTabLabels[ActiveTabIdx], 16.0f, { 0.35f, 0.68f, 1.0f, 1.0f }, FontWeight::Medium);
    }
    DrawText(Ctx, Sx + Sw - 24.0f, 928.0f, "Drag to orbit · tap a component to tune it", 14.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Right);

    // Right column (x=1163..1893, w=730) matching exact REF SubTabs [1166..1873, y=187..254]
    constexpr float Rx = 1163.0f, Rw = 730.0f;
    // 8 icon-above-label tabs across top (y=182..252)
    const float TabW = Rw / 8.0f;
    for (uint32_t I = 0u; I < 8u; ++I)
    {
        const float Tx = Rx + static_cast<float>(I) * TabW;
        const bool On = (ActiveTabIdx == I);
        DrawGlyph(Ctx, kTabGlyphs[I], Tx + 0.5f * TabW, 200.0f, 21.0f, On ? Ctx.Palette.Accent : Ctx.Palette.Text2);
        DrawText(Ctx, Tx + 0.5f * TabW, 229.0f, kTabLabels[I], 13.5f, On ? Ctx.Palette.Accent : Ctx.Palette.Text2,
                 On ? FontWeight::Medium : FontWeight::Light, TextAlign::Center);
        if (On) DrawBox(Ctx, Tx + 6.0f, 250.0f, TabW - 12.0f, 3.0f, 1.5f, Ctx.Palette.Accent);
        Ctx.AddHit(Tx, 180.0f, TabW, 74.0f, 2010u, static_cast<int32_t>(I));
    }

    if (State.ActiveTuneSection == TuneSection::Overview)
    {
        // Power output + Torque curve card matching exact REF [1163..1893, y=275..556]
        DrawCard(Ctx, Rx, 275.0f, Rw, 281.0f);
        DrawText(Ctx, Rx + 24.0f, 308.0f, "Power output", 17.0f, Ctx.Palette.Text2, FontWeight::Regular);
        DrawBigNum(Ctx, Rx + 24.0f, 348.0f, "831", ".4", "hp", 54.0f);
        DrawText(Ctx, Rx + 24.0f, 390.0f, "Peak: 6,900 rpm · 969 Nm", 13.5f, Ctx.Palette.Text3, FontWeight::Light);
        DrawBox(Ctx, Rx + 502.0f, 352.0f, 74.0f, 140.0f, 6.0f, { 1, 1, 1, 0.04f });
        DrawText(Ctx, Rx + 539.0f, 336.0f, ">95%", 11.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
        DrawText(Ctx, Rx + Rw - 24.0f, 308.0f, "↗", 16.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Right);
        for (int G = 0; G < 4; ++G)
        {
            const float Gy = 368.0f + static_cast<float>(G) * 32.0f;
            DrawLine(Ctx, Rx + 252.0f, Gy, Rx + 628.0f, Gy, 1.0f, { 1, 1, 1, 0.06f });
        }
        DrawText(Ctx, Rx + 640.0f, 368.0f, "100%", 10.5f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, Rx + 640.0f, 400.0f, "75%",  10.5f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, Rx + 640.0f, 432.0f, "50%",  10.5f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, Rx + 640.0f, 464.0f, "25%",  10.5f, Ctx.Palette.Text3, FontWeight::Light);
        for (int R = 1; R <= 9; ++R)
        {
            char Rlbl[8];
            std::snprintf(Rlbl, sizeof(Rlbl), "%dk", R);
            DrawText(Ctx, Rx + 252.0f + static_cast<float>(R - 1) * 47.0f, 508.0f, Rlbl, 10.5f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
        }

        // Exact S-curve power & dashed torque curve matching ref_app_configurator_overview.png (1k..8k)
        static constexpr float kPwrNorm[15] = { 0.00f, 0.02f, 0.07f, 0.17f, 0.30f, 0.44f, 0.58f, 0.70f, 0.81f, 0.90f, 0.96f, 0.99f, 1.00f, 0.97f, 0.86f };
        static constexpr float kTrqNorm[15] = { 0.00f, 0.08f, 0.28f, 0.62f, 0.80f, 0.90f, 0.96f, 0.99f, 1.00f, 0.97f, 0.91f, 0.83f, 0.74f, 0.63f, 0.50f };
        float TPrevX = Rx + 252.0f, TPrevY = 492.0f;
        float PrevX = Rx + 252.0f, PrevY = 492.0f;
        for (uint32_t K = 1u; K < 15u; ++K)
        {
            const float Cx = Rx + 252.0f + static_cast<float>(K) * 23.8f;
            const float TqY = 492.0f - kTrqNorm[K] * 120.0f;
            const float Cy = 492.0f - kPwrNorm[K] * 124.0f;
            if ((K & 1u) == 1u) DrawLine(Ctx, TPrevX, TPrevY, Cx, TqY, 1.5f, { 1, 1, 1, 0.35f });
            DrawLine(Ctx, PrevX, PrevY, Cx, Cy, 2.2f, (K <= 3u) ? Ctx.Palette.Warn : Ctx.Palette.Text);
            TPrevX = Cx; TPrevY = TqY;
            PrevX = Cx; PrevY = Cy;
        }
        DrawCircle(Ctx, Rx + 252.0f + 3.0f * 23.8f, 492.0f - kPwrNorm[3] * 124.0f, 3.8f, Ctx.Palette.Warn);
        DrawCircle(Ctx, Rx + 252.0f + 10.0f * 23.8f, 492.0f - kPwrNorm[10] * 124.0f, 4.0f, { 1, 1, 1, 1 });
        DrawCircle(Ctx, Rx + 252.0f + 13.0f * 23.8f, 492.0f - kPwrNorm[13] * 124.0f, 4.0f, { 1, 1, 1, 1 });

        // 4 spec pills matching exact REF y=[571..615] with bright value + dim label
        struct SpecPill { const char* Val; const char* Lbl; };
        static constexpr SpecPill kSpecs[4] = {
            { "AWD",   "Layout" },
            { "7",     "Auto" },
            { "Sport", "Tyres" },
            { "45%",   "Wing" },
        };
        const float SpW = (Rw - 36.0f) / 4.0f;
        for (uint32_t I = 0u; I < 4u; ++I)
        {
            const float Px = Rx + static_cast<float>(I) * (SpW + 12.0f);
            DrawBox(Ctx, Px, 571.0f, SpW, 44.0f, 16.0f, Ctx.Palette.Surface, Ctx.Palette.Edge, 1.0f);
            const float Vw = MeasureTextPx(Ctx, kSpecs[I].Val, 14.5f, FontWeight::Medium);
            const float Lw = MeasureTextPx(Ctx, kSpecs[I].Lbl, 14.0f, FontWeight::Light);
            const float TotalW = Vw + 8.0f + Lw;
            const float StartX = Px + 0.5f * (SpW - TotalW);
            DrawText(Ctx, StartX, 593.0f, kSpecs[I].Val, 14.5f, Ctx.Palette.Text, FontWeight::Medium);
            DrawText(Ctx, StartX + Vw + 8.0f, 593.0f, kSpecs[I].Lbl, 14.0f, Ctx.Palette.Text3, FontWeight::Light);
        }

        // 2x4 KPI grid matching exact REF y=[627..740, 751..864]
        struct KpiItem { const char* Whole; const char* Dec; const char* Title; const char* Unit; const char* Glyph; RgbaColor Tint; };
        const KpiItem Kpis[8] = {
            { "2",    ".10", "0–100",     "s",    "timer",      Ctx.Palette.Warn },
            { "393",  "",    "Top speed", "km/h", "gauge",      Ctx.Palette.Accent },
            { "34",   ".6",  "100–0",     "m",    "target",     Ctx.Palette.Accent },
            { "1734", "",    "Weight",    "kg",   "car",        { 0.96f, 0.40f, 0.72f, 1.0f } },
            { "93",   "",    "Handling",  "/100", "route",      Ctx.Palette.Ok },
            { "75",   "",    "Stability", "/100", "shield",     { 0.56f, 0.48f, 1.00f, 1.0f } },
            { "76",   "",    "Comfort",   "/100", "spring",     { 0.16f, 0.78f, 0.72f, 1.0f } },
            { "358",  "",    "Power/wt",  "kW/t", "bolt",       Ctx.Palette.Bad },
        };
        for (uint32_t I = 0u; I < 8u; ++I)
        {
            const float Kx = Rx + static_cast<float>(I % 4u) * (SpW + 12.0f);
            const float Ky = 627.0f + static_cast<float>(I / 4u) * 124.0f;
            DrawCard(Ctx, Kx, Ky, SpW, 113.0f, 18.0f);
            DrawCircle(Ctx, Kx + 25.0f, Ky + 25.0f, 12.5f, { Kpis[I].Tint.Red, Kpis[I].Tint.Green, Kpis[I].Tint.Blue, 0.85f });
            DrawGlyph(Ctx, Kpis[I].Glyph, Kx + 25.0f, Ky + 25.0f, 13.0f, { 0.06f, 0.07f, 0.09f, 1.0f });
            DrawText(Ctx, Kx + 16.0f, Ky + 56.0f, Kpis[I].Title, 13.0f, Ctx.Palette.Text2, FontWeight::Regular);
            DrawBigNum(Ctx, Kx + SpW - 14.0f, Ky + 87.0f, Kpis[I].Whole, Kpis[I].Dec, Kpis[I].Unit, 36.0f, TextAlign::Right);
        }
    }
    else
    {
        // Top live telemetry strip matching exact REF y=[275..366]
        DrawCard(Ctx, Rx, 275.0f, Rw, 91.0f, 20.0f);
        struct StripSpec { const char* L; const char* V; };
        StripSpec Strip[6] = { { "Bias F", "58%" }, { "Pressure", "90%" }, { "Discs", "Carbon" }, { "ABS", "3" }, { "100–0", "34.6 m" }, { "Stability", "75/100" } };
        const char* C1Title = "Balance", *C1Lbl = "Front 58%", *C1Val = "58", *C1Unit = "%";
        float C1Norm = 0.58f;
        const char* C2Title = "Force", *C2Lbl = "Max pressure", *C2Val = "90", *C2Unit = "%";
        float C2Norm = 0.90f;
        const char* C3Title = "Discs";
        std::string_view Opt0 = "Steel", Opt1 = "Carbon-ceramic";
        uint32_t OptSel = 1u;

        switch (State.ActiveTuneSection)
        {
            case TuneSection::Suspension:
                Strip[0]={"Ride F","0 mm"}; Strip[1]={"Ride R","5 mm"}; Strip[2]={"Spring F","120 N/mm"}; Strip[3]={"Spring R","110 N/mm"}; Strip[4]={"Comfort","76/100"}; Strip[5]={"Handling","93/100"};
                break;
            case TuneSection::Drivetrain:
                Strip[0]={"Layout","AWD"}; Strip[1]={"Split","35:65"}; Strip[2]={"Diff","LSD"}; Strip[3]={"Preload","60"}; Strip[4]={"0–100","2.10 s"}; Strip[5]={"Stability","75/100"};
                break;
            case TuneSection::Gearbox:
                Strip[0]={"Gears","7"}; Strip[1]={"Type","Auto"}; Strip[2]={"Final","3.42"}; Strip[3]={"Program","Sport"}; Strip[4]={"0–100","2.10 s"}; Strip[5]={"Top speed","393 km/h"};
                break;
            case TuneSection::Tires:
                Strip[0]={"Compound","Sport"}; Strip[1]={"Width F","265 mm"}; Strip[2]={"Width R","305 mm"}; Strip[3]={"Pressure F","31.9 psi"}; Strip[4]={"Handling","93/100"}; Strip[5]={"100–0","34.6 m"};
                break;
            case TuneSection::Aero:
                Strip[0]={"Splitter","30 %"}; Strip[1]={"Wing","45 %"}; Strip[2]={"Downforce","246 kg"}; Strip[3]={"CdA","0.73"}; Strip[4]={"Top speed","393 km/h"}; Strip[5]={"Handling","93/100"};
                break;
            case TuneSection::Engine:
                Strip[0]={"Power","831.4 hp"}; Strip[1]={"Map","Sport"}; Strip[2]={"Boost","1.20 bar"}; Strip[3]={"Limiter","8200 rpm"}; Strip[4]={"0–100","2.10 s"}; Strip[5]={"Top speed","393 km/h"};
                break;
            default: break;
        }

        const float Sw6 = (Rw - 32.0f) / 6.0f;
        for (uint32_t I = 0u; I < 6u; ++I)
        {
            const float Mx = Rx + 16.0f + static_cast<float>(I) * Sw6;
            if (State.ActiveTuneSection == TuneSection::Tires)
            {
                if (I == 4u)
                {
                    DrawCircle(Ctx, Mx + 8.0f, 302.0f, 8.5f, Ctx.Palette.Ok);
                    DrawGlyph(Ctx, "route", Mx + 8.0f, 302.0f, 9.5f, { 0.06f, 0.07f, 0.09f, 1.0f });
                    DrawText(Ctx, Mx + 22.0f, 302.0f, Strip[I].L, 12.0f, Ctx.Palette.Text3, FontWeight::Light);
                }
                else if (I == 5u)
                {
                    DrawCircle(Ctx, Mx + 8.0f, 302.0f, 8.5f, Ctx.Palette.Accent);
                    DrawGlyph(Ctx, "target", Mx + 8.0f, 302.0f, 9.5f, { 0.06f, 0.07f, 0.09f, 1.0f });
                    DrawText(Ctx, Mx + 22.0f, 302.0f, Strip[I].L, 12.0f, Ctx.Palette.Text3, FontWeight::Light);
                }
                else
                {
                    DrawText(Ctx, Mx, 302.0f, Strip[I].L, 12.0f, Ctx.Palette.Text3, FontWeight::Light);
                }
                if (I == 0u)      DrawText(Ctx, Mx, 336.0f, "Sport", 22.0f, Ctx.Palette.Text, FontWeight::Light);
                else if (I == 1u) DrawBigNum(Ctx, Mx, 336.0f, "265", {},    "mm",   32.0f);
                else if (I == 2u) DrawBigNum(Ctx, Mx, 336.0f, "305", {},    "mm",   32.0f);
                else if (I == 3u) DrawBigNum(Ctx, Mx, 336.0f, "31",  ".9",  "psi",  32.0f);
                else if (I == 4u) DrawBigNum(Ctx, Mx, 336.0f, "93",  {},    "/100", 32.0f);
                else              DrawBigNum(Ctx, Mx, 336.0f, "34",  ".6",  "m",    32.0f);
            }
            else
            {
                DrawText(Ctx, Mx, 302.0f, Strip[I].L, 12.0f, Ctx.Palette.Text3, FontWeight::Light);
                DrawText(Ctx, Mx, 336.0f, Strip[I].V, 18.0f, Ctx.Palette.Text, FontWeight::Medium);
            }
        }

        if (State.ActiveTuneSection == TuneSection::Suspension)
        {
            // Ride height card with side-profile car illustration matching ref_app_configurator_suspension.png
            DrawCard(Ctx, Rx, 383.0f, Rw, 314.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 412.0f, "Ride height", Ctx.Palette.Accent);

            // White side-profile sports car silhouette (x=1350..1743, y=453..559)
            const float CarX = Rx + 204.0f, CarY = 506.0f;
            DrawText(Ctx, CarX + 74.0f, CarY - 40.0f, "R +5", 13.0f, Ctx.Palette.Text3, FontWeight::Regular);
            DrawText(Ctx, CarX + 318.0f, CarY - 40.0f, "F 0", 13.0f, Ctx.Palette.Text3, FontWeight::Regular);
            DrawBox(Ctx, CarX + 12.0f, CarY - 6.0f, 34.0f, 8.0f, 2.0f, { 0.88f, 0.90f, 0.93f, 1.0f }); // rear wing
            DrawBox(Ctx, CarX + 86.0f, CarY - 14.0f, 152.0f, 18.0f, 6.0f, { 0.32f, 0.34f, 0.38f, 0.78f }); // cabin glass
            DrawBox(Ctx, CarX + 4.0f, CarY + 2.0f, 382.0f, 26.0f, 9.0f, { 0.93f, 0.94f, 0.96f, 1.0f }); // sleek white body
            DrawCircle(Ctx, CarX + 74.0f, CarY + 34.0f, 22.0f, { 0.08f, 0.09f, 0.10f, 1.0f }, { 0.30f, 0.32f, 0.35f, 1.0f }, 2.5f);
            DrawCircle(Ctx, CarX + 74.0f, CarY + 34.0f, 11.0f, { 0.20f, 0.22f, 0.25f, 1.0f }, { 0.55f, 0.58f, 0.62f, 1.0f }, 1.5f);
            DrawCircle(Ctx, CarX + 312.0f, CarY + 34.0f, 22.0f, { 0.08f, 0.09f, 0.10f, 1.0f }, { 0.30f, 0.32f, 0.35f, 1.0f }, 2.5f);
            DrawCircle(Ctx, CarX + 312.0f, CarY + 34.0f, 11.0f, { 0.20f, 0.22f, 0.25f, 1.0f }, { 0.55f, 0.58f, 0.62f, 1.0f }, 1.5f);

            DrawText(Ctx, Rx + 24.0f, 594.0f, "Rake: +5 mm · Track friendly", 13.0f, Ctx.Palette.Text3, FontWeight::Light);

            auto DrawStepper = [&](float Sx0, const char* Lbl, const char* Val)
            {
                DrawText(Ctx, Sx0, 642.0f, Lbl, 14.0f, Ctx.Palette.Text2, FontWeight::Light);
                DrawBox(Ctx, Sx0 + 54.0f, 622.0f, 134.0f, 44.0f, 22.0f, Ctx.Palette.Surface2, Ctx.Palette.Edge, 1.0f);
                DrawText(Ctx, Sx0 + 74.0f, 644.0f, "−", 18.0f, Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Center);
                DrawText(Ctx, Sx0 + 121.0f, 644.0f, Val, 15.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
                DrawText(Ctx, Sx0 + 168.0f, 644.0f, "+", 18.0f, Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Center);
                DrawText(Ctx, Sx0 + 198.0f, 644.0f, "mm", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
            };
            DrawStepper(Rx + 24.0f, "Front", "0");
            DrawStepper(Rx + 382.0f, "Rear", "+5");

            DrawCard(Ctx, Rx, 711.0f, Rw, 168.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 740.0f, "Springs & dampers", Ctx.Palette.Accent);
            DrawText(Ctx, Rx + 24.0f, 776.0f, "Spring rate", 15.0f, Ctx.Palette.Text, FontWeight::Medium);
            DrawText(Ctx, Rx + 24.0f, 806.0f, "Front", 13.5f, Ctx.Palette.Text3, FontWeight::Light);
            DrawText(Ctx, Rx + 382.0f, 806.0f, "Rear", 13.5f, Ctx.Palette.Text3, FontWeight::Light);
            DrawSlider(Ctx, Rx + 24.0f, 820.0f, 330.0f, {}, "120", "N/mm", 0.55f, false, 2030u);
            DrawSlider(Ctx, Rx + 382.0f, 820.0f, 330.0f, {}, "110", "N/mm", 0.45f, false, 2031u);
        }
        else if (State.ActiveTuneSection == TuneSection::Drivetrain)
        {
            DrawCard(Ctx, Rx, 383.0f, Rw, 290.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 412.0f, "Layout", Ctx.Palette.Accent);
            static constexpr const char* kLay[3] = { "FWD", "RWD", "AWD" };
            static constexpr const char* kLaySub[3] = { "Front-wheel drive", "Rear-wheel drive", "All-wheel drive" };
            const float Lw = (Rw - 72.0f) / 3.0f;
            for (uint32_t I = 0u; I < 3u; ++I)
            {
                const float Lx = Rx + 24.0f + static_cast<float>(I) * (Lw + 12.0f);
                const bool Sel = (I == 2u);
                DrawBox(Ctx, Lx, 444.0f, Lw, 210.0f, 16.0f, Sel ? RgbaColor { 0.243f, 0.569f, 1.0f, 0.08f } : Ctx.Palette.Surface2,
                        Sel ? Ctx.Palette.Accent : Ctx.Palette.Edge, Sel ? 2.0f : 1.0f);
                // Top-down axle glyph
                const float AxCx = Lx + 0.5f * Lw;
                DrawBox(Ctx, AxCx - 22.0f, 480.0f, 44.0f, 5.0f, 2.0f, Ctx.Palette.Text3);
                DrawBox(Ctx, AxCx - 22.0f, 538.0f, 44.0f, 5.0f, 2.0f, Ctx.Palette.Text3);
                DrawBox(Ctx, AxCx - 2.0f, 480.0f, 4.0f, 62.0f, 2.0f, Ctx.Palette.Text3);
                const RgbaColor FCol = (I == 0u || I == 2u) ? Ctx.Palette.Accent : Ctx.Palette.Text3;
                const RgbaColor RCol = (I == 1u || I == 2u) ? Ctx.Palette.Accent : Ctx.Palette.Text3;
                DrawBox(Ctx, AxCx - 30.0f, 468.0f, 10.0f, 26.0f, 3.0f, FCol);
                DrawBox(Ctx, AxCx + 20.0f, 468.0f, 10.0f, 26.0f, 3.0f, FCol);
                DrawBox(Ctx, AxCx - 30.0f, 526.0f, 10.0f, 26.0f, 3.0f, RCol);
                DrawBox(Ctx, AxCx + 20.0f, 526.0f, 10.0f, 26.0f, 3.0f, RCol);
                DrawText(Ctx, AxCx, 594.0f, kLay[I], 20.0f, Ctx.Palette.Text, FontWeight::Bold, TextAlign::Center);
                DrawText(Ctx, AxCx, 624.0f, kLaySub[I], 13.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
            }
            DrawCard(Ctx, Rx, 688.0f, Rw, 190.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 718.0f, "Torque split", Ctx.Palette.Accent);
            DrawText(Ctx, Rx + 24.0f, 752.0f, "Front 35%", 15.0f, Ctx.Palette.Text, FontWeight::Medium);
            DrawBox(Ctx, Rx + 114.0f, 745.0f, Rw - 228.0f, 14.0f, 7.0f, { 0.45f, 0.72f, 1.0f, 0.35f });
            DrawBox(Ctx, Rx + 114.0f, 745.0f, (Rw - 228.0f) * 0.35f, 14.0f, 7.0f, Ctx.Palette.Accent);
            DrawText(Ctx, Rx + Rw - 24.0f, 752.0f, "Rear 65%", 15.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Right);
            DrawSlider(Ctx, Rx + 24.0f, 774.0f, Rw - 48.0f, {}, {}, {}, 0.50f, false, 2030u);
        }
        else if (State.ActiveTuneSection == TuneSection::Tires)
        {
            DrawCard(Ctx, Rx, 383.0f, Rw, 488.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 418.0f, "Compound", Ctx.Palette.Accent);
            struct CompSpec { const char* Name; const char* Sub; RgbaColor Ring; int Grip; int Life; };
            const CompSpec Comps[5] = {
                { "Street",      "Long life, forgiving, works cold",   { 0.91f, 0.91f, 0.91f, 1.0f }, 3, 5 },
                { "Sport",       "Balanced road/track tyre",           { 1.00f, 0.82f, 0.25f, 1.0f }, 4, 3 },
                { "Semi-slick",  "Needs heat, big lateral grip",       { 0.25f, 0.66f, 1.00f, 1.0f }, 5, 2 },
                { "Slick",       "Maximum grip, dry only",             { 1.00f, 0.18f, 0.27f, 1.0f }, 5, 1 },
                { "All-terrain", "Gravel, sand and dirt",              { 0.24f, 0.96f, 0.65f, 1.0f }, 3, 4 },
            };
            const float Cw3 = (Rw - 72.0f) / 3.0f;
            for (uint32_t I = 0u; I < 5u; ++I)
            {
                const float Cx = Rx + 24.0f + static_cast<float>(I % 3u) * (Cw3 + 12.0f);
                const float Cy = 449.0f + static_cast<float>(I / 3u) * 206.0f;
                const bool Sel = (I == 1u);
                DrawBox(Ctx, Cx, Cy, Cw3, 194.0f, 16.0f, Sel ? RgbaColor { 0.243f, 0.569f, 1.0f, 0.08f } : Ctx.Palette.Surface2,
                        Sel ? Ctx.Palette.Accent : Ctx.Palette.Edge, Sel ? 2.0f : 1.0f);
                DrawCircle(Ctx, Cx + 32.0f, Cy + 32.0f, 13.5f, { 0.10f, 0.11f, 0.13f, 1.0f }, Comps[I].Ring, 2.5f);
                DrawText(Ctx, Cx + 18.0f, Cy + 72.0f, Comps[I].Name, 17.0f, Ctx.Palette.Text, FontWeight::Medium);
                DrawText(Ctx, Cx + 18.0f, Cy + 96.0f, Comps[I].Sub, 11.5f, Ctx.Palette.Text3, FontWeight::Light);
                DrawText(Ctx, Cx + 18.0f, Cy + 146.0f, "Grip", 12.0f, Ctx.Palette.Text3, FontWeight::Light);
                DrawText(Ctx, Cx + 18.0f, Cy + 166.0f, "Life", 12.0f, Ctx.Palette.Text3, FontWeight::Light);
                for (int D = 0; D < 5; ++D)
                {
                    DrawBox(Ctx, Cx + 56.0f + static_cast<float>(D) * 18.0f, Cy + 143.0f, 14.0f, 6.0f, 3.0f, D < Comps[I].Grip ? Ctx.Palette.Accent : Ctx.Palette.Surface3);
                    DrawBox(Ctx, Cx + 56.0f + static_cast<float>(D) * 18.0f, Cy + 163.0f, 14.0f, 6.0f, 3.0f, D < Comps[I].Life ? Ctx.Palette.Accent : Ctx.Palette.Surface3);
                }
            }
            DrawCard(Ctx, Rx, 888.0f, Rw, 12.0f, 10.0f);
        }
        else if (State.ActiveTuneSection == TuneSection::Aero)
        {
            DrawCard(Ctx, Rx, 383.0f, Rw, 200.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 412.0f, "Rear wing", Ctx.Palette.Accent);
            DrawRow(Ctx, Rx + 12.0f, 434.0f, Rw - 24.0f, 60.0f, {}, "Wing fitted", "Removing it saves 11 kg and drag");
            DrawToggle(Ctx, Rx + Rw - 92.0f, 448.0f, true, 2033u);
            DrawSlider(Ctx, Rx + 24.0f, 496.0f, Rw - 48.0f, "Wing angle", "45", "%", 0.45f, false, 2030u);

            DrawCard(Ctx, Rx, 597.0f, Rw, 140.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 625.0f, "Front", Ctx.Palette.Accent);
            DrawSlider(Ctx, Rx + 24.0f, 653.0f, Rw - 48.0f, "Splitter", "30", "%", 0.30f, false, 2031u);

            DrawCard(Ctx, Rx, 751.0f, Rw, 104.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 779.0f, "Aero balance", Ctx.Palette.Accent);
            DrawText(Ctx, Rx + 24.0f, 823.0f, "Front 31%", 14.0f, Ctx.Palette.Text2, FontWeight::Medium);
            DrawBox(Ctx, Rx + 114.0f, 816.0f, Rw - 228.0f, 12.0f, 6.0f, Ctx.Palette.Surface3);
            DrawBox(Ctx, Rx + 114.0f, 816.0f, (Rw - 228.0f) * 0.31f, 12.0f, 6.0f, Ctx.Palette.Accent);
            DrawText(Ctx, Rx + Rw - 24.0f, 823.0f, "Rear 69%", 14.0f, Ctx.Palette.Text2, FontWeight::Medium, TextAlign::Right);
        }
        else if (State.ActiveTuneSection == TuneSection::Gearbox)
        {
            DrawCard(Ctx, Rx, 383.0f, Rw, 344.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 412.0f, "Transmission", Ctx.Palette.Accent);
            const float Tw2 = (Rw - 60.0f) * 0.5f;
            DrawBox(Ctx, Rx + 24.0f, 442.0f, Tw2, 74.0f, 16.0f, { 0.243f, 0.569f, 1.0f, 0.10f }, Ctx.Palette.Accent, 2.0f);
            DrawBox(Ctx, Rx + 40.0f, 458.0f, 42.0f, 42.0f, 10.0f, Ctx.Palette.Accent);
            DrawText(Ctx, Rx + 61.0f, 479.0f, "A", 20.0f, { 1, 1, 1, 1 }, FontWeight::Bold, TextAlign::Center);
            DrawText(Ctx, Rx + 96.0f, 466.0f, "Automatic", 17.0f, Ctx.Palette.Text, FontWeight::Medium);
            DrawText(Ctx, Rx + 96.0f, 490.0f, "Dual-clutch, shifts for you", 12.5f, Ctx.Palette.Text3, FontWeight::Light);

            DrawBox(Ctx, Rx + 36.0f + Tw2, 442.0f, Tw2, 74.0f, 16.0f, Ctx.Palette.Surface2, Ctx.Palette.Edge, 1.0f);
            DrawBox(Ctx, Rx + 52.0f + Tw2, 458.0f, 42.0f, 42.0f, 10.0f, Ctx.Palette.Surface3);
            DrawText(Ctx, Rx + 73.0f + Tw2, 479.0f, "M", 20.0f, Ctx.Palette.Text, FontWeight::Bold, TextAlign::Center);
            DrawText(Ctx, Rx + 108.0f + Tw2, 466.0f, "Manual", 17.0f, Ctx.Palette.Text, FontWeight::Medium);
            DrawText(Ctx, Rx + 108.0f + Tw2, 490.0f, "You pick every gear · -12 kg", 12.5f, Ctx.Palette.Text3, FontWeight::Light);

            DrawText(Ctx, Rx + 24.0f, 558.0f, "Forward gears", 16.0f, Ctx.Palette.Text, FontWeight::Regular);
            static constexpr std::string_view kGears[4] = { "5", "6", "7", "8" };
            DrawSegmented(Ctx, Rx + Rw - 234.0f, 536.0f, 210.0f, 44.0f, kGears, 2u, 2034u);

            DrawRow(Ctx, Rx + 12.0f, 594.0f, Rw - 24.0f, 60.0f, {}, "Shift program", "Race holds gears to the limiter");
            static constexpr std::string_view kProg[3] = { "Comfort", "Sport", "Race" };
            DrawSegmented(Ctx, Rx + Rw - 266.0f, 602.0f, 242.0f, 44.0f, kProg, 1u, 2035u);

            DrawRow(Ctx, Rx + 12.0f, 658.0f, Rw - 24.0f, 60.0f, {}, "Launch control", "Holds optimal revs off the line");
            DrawToggle(Ctx, Rx + Rw - 92.0f, 672.0f, true, 2036u);

            DrawCard(Ctx, Rx, 741.0f, Rw, 144.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 770.0f, "Gear ratios", Ctx.Palette.Accent);
            DrawText(Ctx, Rx + 24.0f, 822.0f, "1st", 12.5f, Ctx.Palette.Text3, FontWeight::Light);
            DrawBox(Ctx, Rx + 68.0f, 814.0f, Rw - 156.0f, 14.0f, 4.0f, Ctx.Palette.Surface3);
            DrawBox(Ctx, Rx + 68.0f, 814.0f, (Rw - 156.0f) * 0.24f, 14.0f, 4.0f, Ctx.Palette.Accent);
            DrawText(Ctx, Rx + Rw - 24.0f, 822.0f, "3.26", 12.5f, Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Right);
        }
        else if (State.ActiveTuneSection == TuneSection::Brakes)
        {
            DrawCard(Ctx, Rx, 383.0f, Rw, 166.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 412.0f, "Balance", Ctx.Palette.Accent);
            DrawText(Ctx, Rx + 24.0f, 448.0f, "Front 58%", 15.0f, Ctx.Palette.Text, FontWeight::Medium);
            DrawBox(Ctx, Rx + 124.0f, 441.0f, Rw - 248.0f, 14.0f, 7.0f, { 0.45f, 0.72f, 1.0f, 0.35f });
            DrawBox(Ctx, Rx + 124.0f, 441.0f, (Rw - 248.0f) * 0.58f, 14.0f, 7.0f, Ctx.Palette.Accent);
            DrawText(Ctx, Rx + Rw - 24.0f, 448.0f, "Rear 42%", 15.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Right);
            DrawSlider(Ctx, Rx + 24.0f, 470.0f, Rw - 48.0f, {}, {}, {}, 0.58f, false, 2030u);
            DrawText(Ctx, Rx + 24.0f, 528.0f, "Forward bias = stable but locks fronts; rearward = rotation under braking.", 12.0f, Ctx.Palette.Text3, FontWeight::Light);

            DrawCard(Ctx, Rx, 563.0f, Rw, 146.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 592.0f, "Force", Ctx.Palette.Accent);
            DrawText(Ctx, Rx + 24.0f, 628.0f, "Max pressure", 14.0f, Ctx.Palette.Text2, FontWeight::Light);
            DrawBox(Ctx, Rx + 24.0f, 650.0f, 88.0f, 46.0f, 14.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
            DrawText(Ctx, Rx + 68.0f, 673.0f, "90", 16.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Rx + 126.0f, 673.0f, "%", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
            DrawBox(Ctx, Rx + 156.0f, 650.0f, Rw - 180.0f, 46.0f, 23.0f, Ctx.Palette.Surface2);
            DrawCircle(Ctx, Rx + 156.0f + (Rw - 180.0f) * 0.78f, 673.0f, 20.0f, Ctx.Palette.Text);

            DrawCard(Ctx, Rx, 723.0f, Rw, 134.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 752.0f, "Discs", Ctx.Palette.Accent);
            const std::string_view kOpts[2] = { "Steel", "Carbon-ceramic" };
            DrawSegmented(Ctx, Rx + 24.0f, 786.0f, 320.0f, 48.0f, kOpts, 1u, 2032u);
        }
        else if (State.ActiveTuneSection == TuneSection::Engine)
        {
            DrawCard(Ctx, Rx, 383.0f, Rw, 330.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 412.0f, "Engine map", Ctx.Palette.Accent);
            static constexpr const char* kMaps[4] = { "Eco", "Normal", "Sport", "Race" };
            for (uint32_t M = 0u; M < 4u; ++M)
            {
                const float Mx = Rx + 24.0f + static_cast<float>(M) * 98.0f;
                const bool Sel = (M == 2u);
                DrawBox(Ctx, Mx, 438.0f, 88.0f, 42.0f, 21.0f, Sel ? Ctx.Palette.Text : Ctx.Palette.Surface2, Ctx.Palette.Edge, Sel ? 0.0f : 1.0f);
                DrawText(Ctx, Mx + 44.0f, 459.0f, kMaps[M], 14.0f, Sel ? RgbaColor { 0.08f, 0.08f, 0.09f, 1.0f } : Ctx.Palette.Text2, Sel ? FontWeight::Medium : FontWeight::Regular, TextAlign::Center);
            }
            DrawText(Ctx, Rx + 24.0f, 506.0f, "Boost pressure", 14.0f, Ctx.Palette.Text2, FontWeight::Light);
            DrawBox(Ctx, Rx + 24.0f, 528.0f, 88.0f, 46.0f, 14.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
            DrawText(Ctx, Rx + 68.0f, 551.0f, "1.20", 16.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Rx + 126.0f, 551.0f, "bar", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
            DrawBox(Ctx, Rx + 164.0f, 528.0f, Rw - 188.0f, 46.0f, 23.0f, Ctx.Palette.Surface2);
            DrawCircle(Ctx, Rx + 164.0f + (Rw - 188.0f) * 0.62f, 551.0f, 20.0f, Ctx.Palette.Text);

            DrawText(Ctx, Rx + 24.0f, 602.0f, "Rev limiter", 14.0f, Ctx.Palette.Text2, FontWeight::Light);
            DrawBox(Ctx, Rx + 24.0f, 624.0f, 88.0f, 46.0f, 14.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
            DrawText(Ctx, Rx + 68.0f, 647.0f, "8200", 16.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Rx + 126.0f, 647.0f, "rpm", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
            DrawBox(Ctx, Rx + 164.0f, 624.0f, Rw - 188.0f, 46.0f, 23.0f, Ctx.Palette.Surface2);
            DrawCircle(Ctx, Rx + 164.0f + (Rw - 188.0f) * 0.78f, 647.0f, 20.0f, Ctx.Palette.Text);

            DrawCard(Ctx, Rx, 727.0f, Rw, 152.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 756.0f, "Driver assists", Ctx.Palette.Accent);
            DrawText(Ctx, Rx + 24.0f, 792.0f, "Traction control", 14.0f, Ctx.Palette.Text2, FontWeight::Light);
            DrawBox(Ctx, Rx + 24.0f, 814.0f, 96.0f, 46.0f, 14.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
            DrawText(Ctx, Rx + 72.0f, 837.0f, "Level 4", 15.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
            DrawBox(Ctx, Rx + 134.0f, 814.0f, Rw - 158.0f, 46.0f, 23.0f, Ctx.Palette.Surface2);
            DrawCircle(Ctx, Rx + 134.0f + (Rw - 158.0f) * 0.44f, 837.0f, 20.0f, Ctx.Palette.Text);
        }
        else
        {
            DrawCard(Ctx, Rx, 383.0f, Rw, 160.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 411.0f, C1Title, Ctx.Palette.Accent);
            DrawSlider(Ctx, Rx + 24.0f, 447.0f, Rw - 48.0f, C1Lbl, C1Val, C1Unit, C1Norm, false, 2030u);

            DrawCard(Ctx, Rx, 557.0f, Rw, 150.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 585.0f, C2Title, Ctx.Palette.Accent);
            DrawSlider(Ctx, Rx + 24.0f, 621.0f, Rw - 48.0f, C2Lbl, C2Val, C2Unit, C2Norm, false, 2031u);

            DrawCard(Ctx, Rx, 721.0f, Rw, 134.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 751.0f, C3Title, Ctx.Palette.Accent);
            const std::string_view kOpts[2] = { Opt0, Opt1 };
            DrawSegmented(Ctx, Rx + 24.0f, 785.0f, 320.0f, 48.0f, kOpts, OptSel, 2032u);
        }
    }

    // Bottom footer bar matching ref_app_configurator_overview.png (y=916..974, Apply x=1690..1892)
    DrawText(Ctx, Rx, 945.0f, "Setup matches your car", 16.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawButton(Ctx, Rx + Rw - 338.0f, 916.0f, 126.0f, 58.0f, "Revert", ButtonVariant::Text, "undo", false, 2008u);
    DrawBox(Ctx, Rx + Rw - 202.0f, 916.0f, 202.0f, 58.0f, 29.0f, { 0.376f, 0.380f, 0.388f, 1.0f });
    DrawGlyph(Ctx, "check", Rx + Rw - 166.0f, 945.0f, 18.0f, { 0.08f, 0.08f, 0.09f, 1.0f });
    DrawText(Ctx, Rx + Rw - 88.0f, 945.0f, "Apply setup", 17.0f, { 0.08f, 0.08f, 0.09f, 1.0f }, FontWeight::Medium, TextAlign::Center);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      2. PAINT
//------------------------------------------------------------------------------------------------------------------------

void EncodeAppPaint(const UiContext& Ctx, const FrontierOsState& State)
{
    DrawBox(Ctx, 0.0f, 56.0f, 1920.0f, 936.0f, 0.0f, Ctx.Palette.AppBg);
    EncodeAppBar(Ctx, "Paint", "Controlled Integrator", true, 1005u);
    DrawGlyph(Ctx, "undo", 1554.0f, 105.0f, 20.0f, Ctx.Palette.Text3);
    DrawGlyph(Ctx, "redo", 1600.0f, 105.0f, 20.0f, Ctx.Palette.Text3);
    DrawGlyph(Ctx, "refresh", 1646.0f, 105.0f, 20.0f, Ctx.Palette.Text3);
    DrawButton(Ctx, 1692.0f, 78.0f, 140.0f, 54.0f, "Garage", ButtonVariant::Tonal, "folder", false, 2101u);
    DrawGlyph(Ctx, "more", 1868.0f, 105.0f, 20.0f, Ctx.Palette.Text2);

    // Left Column: Skin library (x=24..364, y=164..968) matching REF x@500=[24..363]
    DrawCard(Ctx, 24.0f, 164.0f, 340.0f, 804.0f);
    DrawGlyph(Ctx, "palette", 46.0f, 196.0f, 18.0f, Ctx.Palette.Text2);
    DrawText(Ctx, 68.0f, 196.0f, "Skin library", 17.0f, Ctx.Palette.Text, FontWeight::Medium);
    DrawBox(Ctx, 172.0f, 184.0f, 28.0f, 22.0f, 11.0f, Ctx.Palette.Inset);
    DrawText(Ctx, 186.0f, 195.0f, "14", 12.0f, Ctx.Palette.Text3, FontWeight::Medium, TextAlign::Center);
    DrawCircle(Ctx, 336.0f, 195.0f, 14.0f, Ctx.Palette.Inset);
    DrawText(Ctx, 336.0f, 195.0f, "×", 15.0f, Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Center);
    static constexpr std::string_view kLibTabs[4] = { "All", "Factory", "Owned", "Garage" };
    DrawSegmented(Ctx, 38.0f, 232.0f, 312.0f, 40.0f, kLibTabs, 0u, 2110u);
    DrawBox(Ctx, 38.0f, 286.0f, 312.0f, 42.0f, 21.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
    DrawText(Ctx, 56.0f, 307.0f, "Search skins", 14.0f, Ctx.Palette.Text3, FontWeight::Light);

    struct SkinRow { const char* Name; const char* Sub; RgbaColor Sw; RgbaColor Accent; };
    const SkinRow Skins[7] = {
        { "Mirage",   "Pearl · Twin stripe", { 0.85f, 0.87f, 0.90f, 1.0f }, { 0.96f, 0.54f, 0.18f, 1.0f } },
        { "Midnight", "Metallic · No livery",{ 0.14f, 0.24f, 0.56f, 1.0f }, { 0.34f, 0.72f, 0.98f, 1.0f } },
        { "Toxic",    "Gloss · Side stripe", { 0.65f, 0.88f, 0.18f, 1.0f }, { 0.88f, 0.96f, 0.22f, 1.0f } },
        { "Stealth",  "Matte · No livery",   { 0.18f, 0.19f, 0.22f, 1.0f }, { 0.92f, 0.24f, 0.34f, 1.0f } },
        { "Heritage", "Gloss · Dual racing", { 0.18f, 0.58f, 0.94f, 1.0f }, { 0.98f, 0.84f, 0.26f, 1.0f } },
        { "Sunburst", "Pearl · Fade",        { 0.96f, 0.44f, 0.14f, 1.0f }, { 0.98f, 0.76f, 0.20f, 1.0f } },
        { "Glacier",  "Metallic · Frost",    { 0.58f, 0.78f, 0.92f, 1.0f }, { 0.88f, 0.94f, 0.98f, 1.0f } },
    };
    for (uint32_t I = 0u; I < 7u; ++I)
    {
        const float Sy = 342.0f + static_cast<float>(I) * 84.0f;
        const float Sh = (Sy + 78.0f > 896.0f) ? (896.0f - Sy) : 78.0f;
        if (Sh < 24.0f) break;
        DrawBox(Ctx, 38.0f, Sy, 312.0f, Sh, 14.0f, Ctx.Palette.Surface, Ctx.Palette.Edge, 1.0f);
        // Mini side-profile car thumbnail matching ref_app_paint_body.png
        DrawBox(Ctx, 52.0f, Sy + 32.0f, 70.0f, 15.0f, 5.0f, Skins[I].Sw);
        DrawBox(Ctx, 70.0f, Sy + 22.0f, 34.0f, 12.0f, 4.0f, { 0.12f, 0.13f, 0.16f, 1.0f });
        DrawCircle(Ctx, 65.0f, Sy + 47.0f, 7.0f, { 0.08f, 0.09f, 0.11f, 1.0f }, { 0.48f, 0.50f, 0.54f, 1.0f }, 1.5f);
        DrawCircle(Ctx, 108.0f, Sy + 47.0f, 7.0f, { 0.08f, 0.09f, 0.11f, 1.0f }, { 0.48f, 0.50f, 0.54f, 1.0f }, 1.5f);
        DrawText(Ctx, 136.0f, Sy + 20.0f, Skins[I].Name, 15.5f, Ctx.Palette.Text, FontWeight::Medium);
        DrawText(Ctx, 136.0f, Sy + 39.0f, Skins[I].Sub, 11.5f, Ctx.Palette.Text3, FontWeight::Light);
        DrawBox(Ctx, 286.0f, Sy + 10.0f, 52.0f, 20.0f, 10.0f, Ctx.Palette.Inset);
        DrawText(Ctx, 312.0f, Sy + 20.0f, "Factory", 10.5f, Ctx.Palette.Text3, FontWeight::Regular, TextAlign::Center);
        if (Sh > 66.0f)
        {
            DrawCircle(Ctx, 141.0f, Sy + 60.0f, 4.5f, Skins[I].Sw);
            DrawCircle(Ctx, 154.0f, Sy + 60.0f, 4.5f, { 0.20f, 0.22f, 0.26f, 1.0f });
            DrawCircle(Ctx, 167.0f, Sy + 60.0f, 4.5f, Skins[I].Accent);
            DrawCircle(Ctx, 180.0f, Sy + 60.0f, 4.5f, { 0.92f, 0.94f, 0.96f, 1.0f });
        }
        Ctx.AddHit(38.0f, Sy, 312.0f, Sh, 2130u, static_cast<int32_t>(I));
    }
    DrawText(Ctx, 46.0f, 926.0f, "Drag a skin onto the car", 12.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawButton(Ctx, 246.0f, 906.0f, 102.0f, 38.0f, "More", ButtonVariant::Tonal, "store", true, 2135u);

    // Center 3D viewport (x=388..1224, y=164..968) matching REF x@500=[388..], y_vp=[164..]
    DrawBox(Ctx, 388.0f, 164.0f, 836.0f, 804.0f, 28.0f, { 0.086f, 0.090f, 0.102f, 1.0f }, Ctx.Palette.Edge, 1.0f);
    DrawAtlasQuad(Ctx, 390.0f, 166.0f, 832.0f, 800.0f, Ctx.Atlas.QueryLiveViewportUv(), 26.0f);
    DrawBox(Ctx, 396.0f, 194.0f, 164.0f, 38.0f, 19.0f, { 0.0f, 0.0f, 0.0f, 0.48f }, Ctx.Palette.Line, 1.0f);
    DrawBox(Ctx, 400.0f, 198.0f, 76.0f, 30.0f, 15.0f, Ctx.Palette.Surface2);
    DrawText(Ctx, 438.0f, 213.0f, "Studio", 14.0f, Ctx.Palette.Text, FontWeight::Regular, TextAlign::Center);
    DrawText(Ctx, 518.0f, 213.0f, "Night", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
    DrawCameraPresetRow(Ctx, 814.0f, 194.0f, 2020u);
    DrawBox(Ctx, 396.0f, 246.0f, 92.0f, 36.0f, 18.0f, { 0.068f, 0.112f, 0.192f, 1.0f }, { 0.243f, 0.569f, 1.0f, 0.45f }, 1.2f);
    DrawGlyph(Ctx, "car", 418.0f, 264.0f, 16.0f, { 0.35f, 0.68f, 1.0f, 1.0f });
    DrawText(Ctx, 434.0f, 264.0f, "Body", 14.0f, { 0.35f, 0.68f, 1.0f, 1.0f }, FontWeight::Medium);
    DrawBox(Ctx, 778.0f, 246.0f, 88.0f, 36.0f, 18.0f, { 0.068f, 0.112f, 0.192f, 1.0f }, { 0.243f, 0.569f, 1.0f, 0.45f }, 1.2f);
    DrawGlyph(Ctx, "palette", 800.0f, 264.0f, 15.0f, { 0.35f, 0.68f, 1.0f, 1.0f });
    DrawText(Ctx, 816.0f, 264.0f, "Skins", 14.0f, { 0.35f, 0.68f, 1.0f, 1.0f }, FontWeight::Medium);
    DrawBox(Ctx, 876.0f, 246.0f, 114.0f, 36.0f, 18.0f, { 0.0f, 0.0f, 0.0f, 0.45f }, Ctx.Palette.Line, 1.0f);
    DrawText(Ctx, 933.0f, 264.0f, "Turntable", 13.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
    DrawBox(Ctx, 1000.0f, 246.0f, 112.0f, 36.0f, 18.0f, { 0.0f, 0.0f, 0.0f, 0.45f }, Ctx.Palette.Line, 1.0f);
    DrawText(Ctx, 1056.0f, 264.0f, "Full screen", 13.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);

    // Right Column: 2-row zone selector + Colour card + footer matching ref_app_paint_body.png (no outer card)
    static constexpr const char* kZoneLabels[7] = { "Body", "Roof", "Aero & trim", "Rims", "Calipers", "Window tint", "Livery" };
    static constexpr const char* kZoneGlyphs[7] = { "car", "layers", "wing", "tire", "target", "eye", "sparkle" };
    const float ZTabW = 648.0f / 7.0f;
    for (uint32_t I = 0u; I < 7u; ++I)
    {
        const float Zx = 1244.0f + static_cast<float>(I) * ZTabW;
        const bool On = (static_cast<uint32_t>(State.Paint.ActiveZone) == I);
        if (On) DrawBox(Ctx, Zx + 4.0f, 156.0f, ZTabW - 8.0f, 64.0f, 14.0f, { 0.24f, 0.57f, 1.0f, 0.14f });
        DrawGlyph(Ctx, kZoneGlyphs[I], Zx + 0.5f * ZTabW, 178.0f, 19.0f, On ? Ctx.Palette.Accent : Ctx.Palette.Text3);
        DrawText(Ctx, Zx + 0.5f * ZTabW, 206.0f, kZoneLabels[I], 12.0f, On ? Ctx.Palette.Accent : Ctx.Palette.Text3,
                 On ? FontWeight::Medium : FontWeight::Light, TextAlign::Center);
        Ctx.AddHit(Zx, 156.0f, ZTabW, 64.0f, 2120u, static_cast<int32_t>(I));
    }
    DrawText(Ctx, 1290.0f, 246.0f, "#", 18.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
    DrawText(Ctx, 1290.0f, 272.0f, "Number", 12.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);

    DrawCard(Ctx, 1242.0f, 330.0f, 648.0f, 526.0f);
    DrawCardTitle(Ctx, 1264.0f, 362.0f, "Colour", Ctx.Palette.Accent);
    // Smooth 2D HSV Saturation/Value gradient matching ref_app_paint_body.png (y=412..638)
    for (uint32_t R = 0u; R < 24u; ++R)
    {
        const float V = 1.0f - static_cast<float>(R) / 23.0f;
        for (uint32_t C = 0u; C < 48u; ++C)
        {
            const float S = static_cast<float>(C) / 47.0f;
            const float Hr = 0.00f, Hg = 0.45f, Hb = 1.00f;
            const float Cr = V * ((1.0f - S) + S * Hr);
            const float Cg = V * ((1.0f - S) + S * Hg);
            const float Cb = V * ((1.0f - S) + S * Hb);
            DrawBox(Ctx, 1264.0f + static_cast<float>(C) * (606.0f / 48.0f), 412.0f + static_cast<float>(R) * (226.0f / 24.0f),
                    (606.0f / 48.0f) + 0.8f, (226.0f / 24.0f) + 0.8f, 0.0f, { Cr, Cg, Cb, 1.0f });
        }
    }
    DrawBox(Ctx, 1264.0f, 412.0f, 606.0f, 226.0f, 16.0f, { 0, 0, 0, 0 }, Ctx.Palette.Edge, 2.0f);
    DrawCircle(Ctx, 1292.0f, 438.0f, 14.0f, { 0.85f, 0.87f, 0.90f, 1.0f }, { 1, 1, 1, 1 }, 3.0f);

    // Smooth Rainbow Hue bar (y=676..698, x=1326..1700 matching ref_app_paint_body.png)
    DrawBox(Ctx, 1264.0f, 666.0f, 48.0f, 44.0f, 12.0f, State.Paint.Body.Color, Ctx.Palette.Edge, 1.0f);
    for (uint32_t H = 0u; H < 40u; ++H)
    {
        const float T = static_cast<float>(H) / 39.0f;
        const float Hue6 = T * 6.0f;
        const int Seg = static_cast<int>(Hue6) % 6;
        const float F = Hue6 - std::floor(Hue6);
        const RgbaColor Col = (Seg == 0) ? RgbaColor { 1.0f, F, 0.0f, 1.0f } :
                              (Seg == 1) ? RgbaColor { 1.0f - F, 1.0f, 0.0f, 1.0f } :
                              (Seg == 2) ? RgbaColor { 0.0f, 1.0f, F, 1.0f } :
                              (Seg == 3) ? RgbaColor { 0.0f, 1.0f - F, 1.0f, 1.0f } :
                              (Seg == 4) ? RgbaColor { F, 0.0f, 1.0f, 1.0f } :
                                           RgbaColor { 1.0f, 0.0f, 1.0f - F, 1.0f };
        DrawBox(Ctx, 1326.0f + static_cast<float>(H) * 9.35f, 676.0f, 10.0f, 22.0f, (H == 0u || H == 39u) ? 8.0f : 0.0f, Col);
    }
    DrawCircle(Ctx, 1552.0f, 687.0f, 14.0f, { 1, 1, 1, 1 }, { 0.12f, 0.14f, 0.18f, 1.0f }, 3.0f);
    DrawBox(Ctx, 1716.0f, 666.0f, 154.0f, 44.0f, 14.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
    DrawText(Ctx, 1793.0f, 688.0f, "#D8DDE3", 15.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);

    // 2x10 Swatches (y=764, 824 matching ref_app_paint_body.png)
    static constexpr RgbaColor kSwatches[20] = {
        { 0.95f, 0.96f, 0.98f, 1.0f }, { 0.72f, 0.75f, 0.79f, 1.0f }, { 0.42f, 0.45f, 0.49f, 1.0f }, { 0.22f, 0.24f, 0.27f, 1.0f }, { 0.08f, 0.09f, 0.11f, 1.0f },
        { 0.92f, 0.18f, 0.28f, 1.0f }, { 0.68f, 0.14f, 0.20f, 1.0f }, { 0.98f, 0.44f, 0.14f, 1.0f }, { 0.98f, 0.68f, 0.14f, 1.0f }, { 0.98f, 0.88f, 0.28f, 1.0f },
        { 0.64f, 0.88f, 0.16f, 1.0f }, { 0.28f, 0.86f, 0.56f, 1.0f }, { 0.14f, 0.66f, 0.42f, 1.0f }, { 0.22f, 0.72f, 0.96f, 1.0f }, { 0.14f, 0.44f, 0.94f, 1.0f },
        { 0.14f, 0.22f, 0.56f, 1.0f }, { 0.56f, 0.42f, 0.96f, 1.0f }, { 0.86f, 0.34f, 0.72f, 1.0f }, { 0.52f, 0.34f, 0.22f, 1.0f }, { 0.76f, 0.62f, 0.42f, 1.0f },
    };
    for (uint32_t I = 0u; I < 20u; ++I)
    {
        const float Sx = 1290.0f + static_cast<float>(I % 10u) * 62.0f;
        const float Sy = 761.0f + static_cast<float>(I / 10u) * 62.0f;
        DrawCircle(Ctx, Sx, Sy, 24.0f, kSwatches[I]);
        Ctx.AddHit(Sx - 26.0f, Sy - 26.0f, 52.0f, 52.0f, 2130u, static_cast<int32_t>(I));
    }

    DrawText(Ctx, 1244.0f, 944.0f, "Paint matches your car · 1,250 PGM", 15.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawButton(Ctx, 1564.0f, 916.0f, 120.0f, 56.0f, "Revert", ButtonVariant::Text, "undo", false, 2008u);
    DrawBox(Ctx, 1698.0f, 916.0f, 194.0f, 56.0f, 28.0f, { 0.376f, 0.380f, 0.388f, 1.0f });
    DrawText(Ctx, 1795.0f, 944.0f, "Apply paint", 15.0f, { 0.08f, 0.08f, 0.09f, 1.0f }, FontWeight::Medium, TextAlign::Center);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    3. LIGHTING
//------------------------------------------------------------------------------------------------------------------------

void EncodeAppLighting(const UiContext& Ctx, const FrontierOsState& State)
{
    DrawBox(Ctx, 0.0f, 56.0f, 1920.0f, 936.0f, 0.0f, Ctx.Palette.AppBg);
    EncodeAppBar(Ctx, "Lighting", "Exterior and interior lights", true, 1005u);
    DrawBox(Ctx, 1484.0f, 84.0f, 272.0f, 46.0f, 23.0f, Ctx.Palette.Surface, Ctx.Palette.Edge, 1.0f);
    DrawBox(Ctx, 1488.0f, 88.0f, 132.0f, 38.0f, 19.0f, Ctx.Palette.Surface2);
    DrawGlyph(Ctx, "bulb", 1515.0f, 107.0f, 16.0f, Ctx.Palette.Text);
    DrawText(Ctx, 1564.0f, 107.0f, "Exterior", 14.5f, Ctx.Palette.Text, FontWeight::Regular, TextAlign::Center);
    DrawGlyph(Ctx, "sun", 1653.0f, 107.0f, 16.0f, Ctx.Palette.Text3);
    DrawText(Ctx, 1700.0f, 107.0f, "Interior", 14.5f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
    DrawButton(Ctx, 1772.0f, 84.0f, 120.0f, 46.0f, "Reset", ButtonVariant::Text, "refresh", true, 2201u);

    // Left 3D Night Preview viewport (x=24..1026, y=168..968) matching REF x=[29..1026]
    DrawBox(Ctx, 24.0f, 168.0f, 1002.0f, 800.0f, 28.0f, { 0.03f, 0.035f, 0.05f, 1.0f }, Ctx.Palette.Edge, 1.0f);
    DrawAtlasQuad(Ctx, 26.0f, 170.0f, 998.0f, 796.0f, Ctx.Atlas.QueryLiveViewportUv(), 26.0f);
    DrawBox(Ctx, 48.0f, 190.0f, 218.0f, 34.0f, 17.0f, Ctx.Palette.Surface, Ctx.Palette.Edge, 1.0f);
    DrawCircle(Ctx, 65.0f, 207.0f, 4.5f, Ctx.Palette.Ok);
    DrawText(Ctx, 80.0f, 207.0f, "Night preview · 4 of 7 on", 13.0f, Ctx.Palette.Text2, FontWeight::Regular);
    DrawBox(Ctx, 708.0f, 192.0f, 298.0f, 42.0f, 21.0f, { 0.0f, 0.0f, 0.0f, 0.45f }, Ctx.Palette.Line, 1.0f);
    DrawBox(Ctx, 714.0f, 197.0f, 74.0f, 32.0f, 16.0f, Ctx.Palette.Surface2);
    DrawText(Ctx, 751.0f, 213.0f, "Front", 14.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
    DrawText(Ctx, 820.0f, 213.0f, "Side", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
    DrawText(Ctx, 888.0f, 213.0f, "Rear", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
    DrawText(Ctx, 956.0f, 213.0f, "Top", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);

    static constexpr const char* kSceneBtns[6] = { "Night drive", "Track", "Lounge", "Show", "Stealth", "Welcome" };
    static constexpr const char* kSceneG[6] = { "moon", "flag", "sparkle", "sun", "eye", "play" };
    for (uint32_t I = 0u; I < 6u; ++I)
    {
        const float Bx = 266.0f + static_cast<float>(I) * 102.0f;
        DrawCircle(Ctx, Bx, 842.0f, 32.0f, Ctx.Palette.Surface2, Ctx.Palette.Edge, 1.0f);
        DrawGlyph(Ctx, kSceneG[I], Bx, 842.0f, 20.0f, Ctx.Palette.Text);
        DrawText(Ctx, Bx, 898.0f, kSceneBtns[I], 12.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
    }

    // Middle zone selector stack (x=1042..1313, w=271) matching REF x=[1042..1313], y=[168..792]
    struct ZoneRow { const char* Title; const char* Sub; const char* Glyph; RgbaColor Glow; bool Active; };
    const ZoneRow Zones[7] = {
        { "Headlights",       "Auto · 5600 K",      "bulb",      { 0.88f, 0.92f, 1.00f, 1.0f }, true  },
        { "Daytime lights",   "Solid",              "sun",       { 0.72f, 0.84f, 1.00f, 1.0f }, true  },
        { "Tail & brake",     "70% · brake 100%",   "target",    { 0.96f, 0.24f, 0.30f, 1.0f }, true  },
        { "Indicators",       "Sequential",         "chevRight", { 0.98f, 0.68f, 0.20f, 1.0f }, true  },
        { "Fog lights",       "Off",                "layers",    Ctx.Palette.Text3,             false },
        { "Underglow",        "Off",                "pulse",     Ctx.Palette.Text3,             false },
        { "Puddle & welcome", "Logo · welcome",     "send",      { 0.80f, 0.88f, 1.00f, 1.0f }, true  },
    };
    for (uint32_t I = 0u; I < 7u; ++I)
    {
        const float Zy = 168.0f + static_cast<float>(I) * 92.0f;
        const bool Sel = (I == 0u);
        DrawBox(Ctx, 1042.0f, Zy, 271.0f, 82.0f, 22.0f, Sel ? Ctx.Palette.Surface2 : Ctx.Palette.Surface, Sel ? Ctx.Palette.Text2 : Ctx.Palette.Edge, 1.0f);
        if (Zones[I].Active)
        {
            DrawCircle(Ctx, 1078.0f, Zy + 41.0f, 22.0f, { Zones[I].Glow.Red, Zones[I].Glow.Green, Zones[I].Glow.Blue, 0.14f });
            DrawCircle(Ctx, 1078.0f, Zy + 41.0f, 16.5f, { Zones[I].Glow.Red, Zones[I].Glow.Green, Zones[I].Glow.Blue, 0.24f });
        }
        else
        {
            DrawCircle(Ctx, 1078.0f, Zy + 41.0f, 17.5f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
        }
        DrawGlyph(Ctx, Zones[I].Glyph, 1078.0f, Zy + 41.0f, 15.5f, Zones[I].Glow);
        DrawText(Ctx, 1112.0f, Zy + 31.0f, Zones[I].Title, 15.0f, Ctx.Palette.Text, FontWeight::Medium);
        DrawText(Ctx, 1112.0f, Zy + 55.0f, Zones[I].Sub, 12.5f, Ctx.Palette.Text3, FontWeight::Light);
    }

    // Right Headlights Inspector split into 2 cards matching exact REF y=[168..455, 472..968]
    DrawCard(Ctx, 1332.0f, 168.0f, 556.0f, 287.0f);
    const RgbaColor Cream { 0.96f, 0.91f, 0.85f, 1.0f };
    for (int T = 0; T <= 36; ++T)
    {
        const float Ang = (135.0f + static_cast<float>(T) * (270.0f / 36.0f)) * 3.14159265f / 180.0f;
        const float R0 = 96.0f, R1 = (T % 3 == 0) ? 114.0f : 107.0f;
        DrawLine(Ctx, 1468.0f + std::cos(Ang) * R0, 310.0f + std::sin(Ang) * R0,
                 1468.0f + std::cos(Ang) * R1, 310.0f + std::sin(Ang) * R1, (T % 3 == 0) ? 2.4f : 1.5f, { 0.88f, 0.89f, 0.92f, 0.72f });
    }
    DrawArc(Ctx, 1468.0f, 310.0f, 88.0f, 135.0f, 405.0f, 12.0f, Cream);
    DrawBigNum(Ctx, 1468.0f, 300.0f, "100", {}, "%", 52.0f, TextAlign::Center);
    DrawText(Ctx, 1468.0f, 346.0f, "Brightness", 13.5f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
    DrawText(Ctx, 1404.0f, 412.0f, "Low", 12.5f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
    DrawText(Ctx, 1532.0f, 412.0f, "High", 12.5f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);

    DrawText(Ctx, 1598.0f, 224.0f, "Headlights", 22.0f, Ctx.Palette.Text, FontWeight::Medium);
    DrawText(Ctx, 1598.0f, 254.0f, "Matrix LED main beams with auto", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1598.0f, 272.0f, "high beam, cornering light and", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1598.0f, 290.0f, "beam levelling.", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1598.0f, 386.0f, "On", 15.5f, Ctx.Palette.Text, FontWeight::Medium);
    DrawCircle(Ctx, 1819.0f, 386.0f, 62.0f, { 1.0f, 0.937f, 0.882f, 0.16f });
    DrawCircle(Ctx, 1819.0f, 386.0f, 45.5f, { 1.0f, 0.937f, 0.882f, 1.0f });
    DrawGlyph(Ctx, "power", 1819.0f, 386.0f, 28.0f, { 0.08f, 0.08f, 0.09f, 1.0f });

    DrawCard(Ctx, 1332.0f, 472.0f, 556.0f, 496.0f);
    static constexpr std::string_view kBeamModes[3] = { "Auto", "Low", "High" };
    DrawText(Ctx, 1358.0f, 502.0f, "Beam", 14.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawSegmented(Ctx, 1358.0f, 528.0f, 510.0f, 48.0f, kBeamModes, 0u, 2220u);

    DrawText(Ctx, 1358.0f, 616.0f, "Colour temperature", 14.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawBox(Ctx, 1358.0f, 642.0f, 88.0f, 48.0f, 14.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
    DrawText(Ctx, 1402.0f, 666.0f, "5600", 16.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
    DrawText(Ctx, 1464.0f, 666.0f, "K", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawBox(Ctx, 1494.0f, 642.0f, 374.0f, 48.0f, 24.0f, Ctx.Palette.Surface2);
    DrawCircle(Ctx, 1734.0f, 666.0f, 21.0f, Ctx.Palette.Text);

    DrawText(Ctx, 1358.0f, 724.0f, "Beam levelling", 14.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawBox(Ctx, 1358.0f, 750.0f, 88.0f, 48.0f, 14.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
    DrawText(Ctx, 1402.0f, 774.0f, "0", 16.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
    DrawBox(Ctx, 1466.0f, 750.0f, 402.0f, 48.0f, 24.0f, Ctx.Palette.Surface2);
    DrawCircle(Ctx, 1666.0f, 774.0f, 21.0f, Ctx.Palette.Text);

    DrawRow(Ctx, 1332.0f, 814.0f, 556.0f, 68.0f, {}, "Auto high beam", "Dips for oncoming traffic");
    DrawToggle(Ctx, 1786.0f, 828.0f, State.Lighting.DrlSignature, 2223u);
    DrawRow(Ctx, 1332.0f, 888.0f, 556.0f, 68.0f, {}, "Cornering light", "Lights the inside of turns");
    DrawToggle(Ctx, 1786.0f, 902.0f, State.Lighting.TailLights, 2224u);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    4. TELEMETRY
//------------------------------------------------------------------------------------------------------------------------

void EncodeAppTelemetry(const UiContext& Ctx, const FrontierOsState& State, const VehicleInstrumentReading& Reading)
{
    DrawBox(Ctx, 0.0f, 56.0f, 1920.0f, 936.0f, 0.0f, Ctx.Palette.AppBg);
    EncodeAppBar(Ctx, "Telemetry", "Controlled Integrator", true, 1005u, -0.022f);
    DrawButton(Ctx, 1708.0f, 80.0f, 182.0f, 58.0f, "Test drive", ButtonVariant::Filled, "play", false, 2301u);

    // Left Card: Tyres & Temps (x=28..468, y=168..968) matching ref_app_telemetry.png
    DrawCard(Ctx, 28.0f, 168.0f, 440.0f, 800.0f);
    DrawCardTitle(Ctx, 54.0f, 198.0f, "Tyres", Ctx.Palette.Accent);

    const float FlPsi = State.Tune.PressFrontKpa * 0.145038f;
    const float RlPsi = State.Tune.PressRearKpa  * 0.145038f;
    char FStr[16], RStr[16];
    std::snprintf(FStr, sizeof(FStr), "%d", static_cast<int>(std::lround(FlPsi)));
    std::snprintf(RStr, sizeof(RStr), "%d", static_cast<int>(std::lround(RlPsi)));

    auto DrawCorner = [&](float Cx, float Cy, const char* Label, const char* PsiStr, bool RightSide)
    {
        const TextAlign Al = RightSide ? TextAlign::Right : TextAlign::Left;
        const float Ex = RightSide ? (Cx + 42.0f) : (Cx - 42.0f);
        DrawText(Ctx, Ex, Cy - 30.0f, Label, 15.0f, Ctx.Palette.Text3, FontWeight::Light, Al);
        DrawText(Ctx, Cx - 34.0f, Cy + 10.0f, "[", 34.0f, Ctx.Palette.Text3, FontWeight::ExtraLight, TextAlign::Center);
        DrawText(Ctx, Cx, Cy + 10.0f, PsiStr, 46.0f, Ctx.Palette.Accent2, FontWeight::Light, TextAlign::Center);
        DrawText(Ctx, Cx + 34.0f, Cy + 10.0f, "]", 34.0f, Ctx.Palette.Text3, FontWeight::ExtraLight, TextAlign::Center);
        DrawText(Ctx, Ex, Cy + 50.0f, "psi · 24°C", 15.0f, Ctx.Palette.Text2, FontWeight::Light, Al);
    };
    DrawCorner(98.0f, 306.0f, "Front left", FStr, false);
    DrawCorner(398.0f, 306.0f, "Front right", FStr, true);
    DrawCorner(98.0f, 828.0f, "Rear left", RStr, false);
    DrawCorner(398.0f, 828.0f, "Rear right", RStr, true);

    // Sculpted top-down car silhouette matching ref_app_telemetry.png (x=178..317, y=406..742)
    DrawBox(Ctx, 184.0f, 406.0f, 128.0f, 326.0f, 6.0f, { 0.85f, 0.87f, 0.90f, 1.0f }, Ctx.Palette.Line2, 1.0f);
    DrawBox(Ctx, 206.0f, 412.0f, 84.0f, 82.0f, 3.0f, { 0.79f, 0.81f, 0.85f, 1.0f });
    DrawBox(Ctx, 198.0f, 496.0f, 100.0f, 184.0f, 4.0f, { 0.05f, 0.06f, 0.08f, 1.0f });
    DrawBox(Ctx, 214.0f, 540.0f, 68.0f, 62.0f, 3.0f, { 0.16f, 0.18f, 0.22f, 1.0f });
    DrawBox(Ctx, 200.0f, 682.0f, 96.0f, 28.0f, 3.0f, { 0.84f, 0.86f, 0.89f, 1.0f });
    DrawBox(Ctx, 184.0f, 712.0f, 128.0f, 22.0f, 3.0f, { 0.09f, 0.09f, 0.10f, 1.0f });
    DrawBox(Ctx, 190.0f, 722.0f, 116.0f, 12.0f, 2.0f, { 0.10f, 0.11f, 0.13f, 1.0f });
    DrawBox(Ctx, 196.0f, 734.0f, 104.0f, 5.0f, 2.0f, { 1.0f, 0.20f, 0.28f, 0.95f });
    DrawBox(Ctx, 178.0f, 448.0f, 15.0f, 60.0f, 5.0f, { 0.30f, 0.64f, 1.0f, 1.0f });
    DrawBox(Ctx, 303.0f, 448.0f, 15.0f, 60.0f, 5.0f, { 0.30f, 0.64f, 1.0f, 1.0f });
    DrawBox(Ctx, 178.0f, 628.0f, 15.0f, 64.0f, 5.0f, { 0.30f, 0.64f, 1.0f, 1.0f });
    DrawBox(Ctx, 303.0f, 628.0f, 15.0f, 64.0f, 5.0f, { 0.30f, 0.64f, 1.0f, 1.0f });
    DrawCircle(Ctx, 60.0f, 940.0f, 3.5f, Ctx.Palette.Accent);
    DrawText(Ctx, 72.0f, 940.0f, "Tyres below working temperature", 14.0f, Ctx.Palette.Text3, FontWeight::Light);

    // Center Card: Speedometer + Compass + Throttle/Brake + RPM (x=486..1474, y=168..968)
    DrawCard(Ctx, 486.0f, 168.0f, 988.0f, 800.0f);
    DrawText(Ctx, 560.0f, 355.0f, "Throttle 0%", 15.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1416.0f, 355.0f, "Brake 0%", 15.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Right);

    // _pedalArc matching ref_app_telemetry.png (Cy=634, R=276, a0=-155..a1=-25)
    constexpr float ArcCx = 980.0f, ArcCy = 634.0f, ArcR = 276.0f;
    DrawArc(Ctx, ArcCx, ArcCy, 232.0f, -180.0f, 0.0f, 1.4f, Ctx.Palette.Tick2);
    DrawArc(Ctx, ArcCx, ArcCy, 176.0f, -180.0f, 0.0f, 1.2f, Ctx.Palette.Tick2);
    DrawArc(Ctx, ArcCx, ArcCy, 120.0f, -180.0f, 0.0f, 1.2f, Ctx.Palette.Tick2);
    for (int I = 0; I <= 52; ++I)
    {
        const float Frac = static_cast<float>(I) / 52.0f;
        const float Ang = (-155.0f + Frac * 130.0f) * 3.14159265f / 180.0f;
        const float Ix = ArcCx + std::cos(Ang) * (ArcR - 18.0f);
        const float Iy = ArcCy + std::sin(Ang) * (ArcR - 18.0f);
        const float Ox = ArcCx + std::cos(Ang) * ArcR;
        const float Oy = ArcCy + std::sin(Ang) * ArcR;
        DrawLine(Ctx, Ix, Iy, Ox, Oy, 3.0f, Ctx.Palette.Tick2);
    }
    char SpdStr[16];
    std::snprintf(SpdStr, sizeof(SpdStr), "%d", static_cast<int>(std::lround(Reading.SpeedKph)));
    DrawText(Ctx, 980.0f, 460.0f, SpdStr, 166.0f, Ctx.Palette.Text, FontWeight::ExtraLight, TextAlign::Center);
    DrawText(Ctx, 980.0f, 554.0f, "km/h", 18.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
    DrawBox(Ctx, 948.0f, 574.0f, 64.0f, 52.0f, 16.0f, Ctx.Palette.Inset, Ctx.Palette.Line, 1.0f);
    DrawText(Ctx, 980.0f, 600.0f, "P", 28.0f, Ctx.Palette.Accent2, FontWeight::Medium, TextAlign::Center);

    // Bottom tapes row matching telemetry.js
    DrawLinearTape(Ctx, 512.0f, 842.0f, 192.0f, 44.0f, 0.0f, 300.0f, 0.0f, 15u, 1.1f);
    DrawText(Ctx, 720.0f, 850.0f, "000", 38.0f, Ctx.Palette.Text, FontWeight::Medium);
    DrawText(Ctx, 720.0f, 878.0f, "km/h", 14.0f, Ctx.Palette.Text3, FontWeight::Light);

    DrawText(Ctx, 980.0f, 816.0f, "90° E", 24.0f, Ctx.Palette.Text, FontWeight::Regular, TextAlign::Center);
    DrawLinearTape(Ctx, 830.0f, 842.0f, 300.0f, 44.0f, 60.0f, 120.0f, 60.0f, 12u, 1.1f);
    DrawBox(Ctx, 973.0f, 870.0f, 14.0f, 12.0f, 2.0f, Ctx.Palette.Accent);

    DrawText(Ctx, 1156.0f, 850.0f, "820", 38.0f, Ctx.Palette.Text, FontWeight::Medium);
    DrawText(Ctx, 1156.0f, 878.0f, "rpm", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawLinearTape(Ctx, 1245.0f, 842.0f, 199.0f, 44.0f, 0.0f, 9.0f, 0.82f, 14u, 1.1f);

    DrawLine(Ctx, 508.0f, 910.0f, 1450.0f, 910.0f, 1.0f, Ctx.Palette.Line);
    DrawText(Ctx, 520.0f, 935.0f, "Parked · 82% · 376 km · 24°C", 15.5f, Ctx.Palette.Text2, FontWeight::Light);
    DrawText(Ctx, 1446.0f, 935.0f, "AWD · Auto 7", 15.5f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Right);

    // Right Column: G-force & Pitch/Roll (x=1492..1892, w=400)
    DrawCard(Ctx, 1492.0f, 168.0f, 400.0f, 391.0f);
    DrawCardTitle(Ctx, 1518.0f, 206.0f, "G-force", Ctx.Palette.Accent);
    DrawGForcePlot(Ctx, 1644.0f, 380.0f, 278.0f, Reading.LateralG, Reading.LongitudinalG);
    DrawText(Ctx, 1782.0f, 294.0f, "Combined", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawBigNum(Ctx, 1782.0f, 336.0f, "0", ".00", "g", 44.0f);
    DrawText(Ctx, 1782.0f, 370.0f, "Peak lateral", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1782.0f, 388.0f, "0.00", 14.0f, Ctx.Palette.Text3, FontWeight::Regular);
    DrawText(Ctx, 1782.0f, 406.0f, "Peak accel", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1782.0f, 424.0f, "0.00", 14.0f, Ctx.Palette.Text3, FontWeight::Regular);
    DrawText(Ctx, 1782.0f, 442.0f, "Peak brake", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1782.0f, 460.0f, "0.00", 14.0f, Ctx.Palette.Text3, FontWeight::Regular);

    DrawCard(Ctx, 1492.0f, 577.0f, 400.0f, 391.0f);
    DrawCardTitle(Ctx, 1518.0f, 615.0f, "Pitch & roll", Ctx.Palette.Accent);
    DrawInclinometer(Ctx, 1603.0f, 769.0f, 176.0f, 0.0f, true);
    DrawInclinometer(Ctx, 1780.0f, 769.0f, 176.0f, 0.0f, false);
    DrawText(Ctx, 1554.0f, 926.0f, "Pitch", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawBigNum(Ctx, 1598.0f, 926.0f, "0", ".0", "°", 34.0f);
    DrawText(Ctx, 1736.0f, 926.0f, "Roll", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawBigNum(Ctx, 1774.0f, 926.0f, "0", ".0", "°", 34.0f);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      5. COCKPIT
//------------------------------------------------------------------------------------------------------------------------

void EncodeAppCockpit(const UiContext& Ctx, const FrontierOsState& State, const VehicleInstrumentReading&)
{
    DrawBox(Ctx, 0.0f, 56.0f, 1920.0f, 936.0f, 0.0f, Ctx.Palette.AppBg);
    EncodeAppBar(Ctx, "Cockpit", "Instrument cluster · Controlled Integrator", true, 1005u);
    DrawText(Ctx, 1884.0f, 94.0f, "Balance", 14.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Right);
    DrawText(Ctx, 1884.0f, 118.0f, "40,000 EPC", 20.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Right);

    static constexpr const char* kNames[5] = {
        "Sport Chrono & G-Meter", "Apex Hockey-Stick Ribbon", "Luxury Filigree Medallion", "Cobalt Dual-Dial Showcase", "Grand Tourer 10K Quad-Wing"
    };
    static constexpr const char* kThumbNames[5] = {
        "Sport Chrono G-Meter", "Apex Hockey Ribbon", "Luxury Filigree", "Cobalt Dual-Dial", "GT 10K Quad-Wing"
    };
    static constexpr const char* kSubtitles[5] = {
        "Left Concentric Sport Dial · Flanking Arcs · G-Meter",
        "Curved-to-Linear Dot-Matrix Ramp · Octagonal Gear",
        "18k Champagne-Gold & Midnight Mandala Guilloché",
        "Electric-Blue Radar Fans · Dual Digital Dials & ISO Telltales",
        "Brushed-Titanium 0–10K Tach · 4 Concentric Fluid & Fuel Wings",
    };
    static constexpr const char* kDescLines[5][2] = {
        { "Matte obsidian single sport dial with floating coral", "perimeter needle, curved flank bars, 3-ring G-Meter." },
        { "Track-focused curved hockey-stick RPM ramp with", "blazing frontier cursor bar, crimson digital RPM box." },
        { "Horological watch-case medallion featuring sapphire-", "to-champagne-gold guilloché filigree and ivory numerals." },
        { "Chamfered midnight-cobalt binnacle with dual 0–180", "km/h and 0–9000 RPM radar-fan dials and ISO telltales." },
        { "Machined gunmetal-titanium 0–10,000 RPM central", "tachometer with glowing bezel pips and 4 fluid wings." },
    };
    static constexpr const char* kTags[5][3] = {
        { "Sport dial", "G-meter", "Flank bars" },
        { "Hockey-stick ramp", "Octagon gear", "Shift box" },
        { "Guilloché", "Watch case", "Ivory numerals" },
        { "Dual dial", "Radar fans", "ISO telltales" },
        { "10K tach", "Quad wings", "Trip stack" },
    };
    static constexpr const char* kPrices[5] = { "In use", "540 EPC", "1,600 EPC", "420 EPC", "2,200 EPC" };
    static constexpr const char* kMoods[5]  = { "Track day", "Time attack", "Grand luxe", "Daily", "Grand tourer" };
    static constexpr const char* kTach[5]   = { "0–8.5K rpm", "0–8.5K rpm", "0–8.5K rpm", "0–9K rpm", "0–10K rpm" };
    const uint32_t Idx = std::min<uint32_t>(State.SelectedClusterIdx, 4u);
    const bool Owned = (Idx == 0u);

    // Crisp accent matching REF per cluster
    const RgbaColor AccentCol = (Idx == 1u) ? RgbaColor { 0.92f, 0.30f, 0.36f, 1.0f }
                              : (Idx == 2u) ? RgbaColor { 0.90f, 0.72f, 0.36f, 1.0f }
                              : (Idx == 3u) ? RgbaColor { 0.26f, 0.56f, 1.0f, 1.0f }
                              : (Idx == 4u) ? RgbaColor { 0.72f, 0.78f, 0.86f, 1.0f }
                                            : RgbaColor { 1.0f, 0.42f, 0.24f, 1.0f };

    // Left hero card (x=24..1400, y=168..736) matching REF y_left@700=[168, 263, 736]
    DrawCard(Ctx, 24.0f, 168.0f, 1376.0f, 568.0f);
    char NumIdx[16];
    std::snprintf(NumIdx, sizeof(NumIdx), "0%u", Idx + 1u);
    DrawText(Ctx, 50.0f, 216.0f, NumIdx, 36.0f, AccentCol, FontWeight::ExtraLight);
    DrawText(Ctx, 102.0f, 220.0f, "/ 05", 15.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 148.0f, 216.0f, kNames[Idx], 23.0f, Ctx.Palette.Text, FontWeight::Regular);
    const float ChipX = (Idx == 0u) ? 404.0f : (Idx == 1u ? 446.0f : (Idx == 2u ? 448.0f : (Idx == 3u ? 444.0f : 468.0f)));
    DrawChip(Ctx, ChipX, 198.0f, 36.0f, Owned ? "In use" : "Preview", false, Owned ? "check" : "eye");

    static constexpr std::string_view kModes[3] = { "Live", "Sweep", "Idle" };
    DrawSegmented(Ctx, 906.0f, 194.0f, 296.0f, 44.0f, kModes, State.ClusterStartupSweep ? 1u : 0u, 2401u);
    DrawButton(Ctx, 1216.0f, 194.0f, 156.0f, 44.0f, "Start-up", ButtonVariant::Tonal, "refresh", false, 2402u);

    DrawBox(Ctx, 50.0f, 263.0f, 1322.0f, 475.0f, 20.0f, { 0.063f, 0.075f, 0.090f, 1.0f }, Ctx.Palette.Edge, 1.0f);
    DrawBox(Ctx, 80.0f, 736.0f, 1262.0f, 2.0f, 1.0f, { AccentCol.Red, AccentCol.Green, AccentCol.Blue, 0.55f });

    // Procedural diagonal hexagonal honeycomb carbon bezel on Designs 2..5 only (Display keeps Design 01 clean)
    if (Idx >= 1u)
    {
        const RgbaColor HexCol = (Idx == 1u) ? RgbaColor { 0.96f, 0.72f, 0.74f, 1.0f }
                               : (Idx == 2u) ? RgbaColor { 0.95f, 0.84f, 0.56f, 1.0f }
                               : (Idx == 3u) ? RgbaColor { 0.74f, 0.86f, 1.0f, 1.0f }
                                             : RgbaColor { 0.88f, 0.91f, 0.95f, 1.0f };
        for (int Row = 0; Row < 16; ++Row)
        {
            const float Hy = 282.0f + static_cast<float>(Row) * 28.0f;
            const float BandCenterX = (Idx == 3u || Idx == 4u)
                                    ? (280.0f - static_cast<float>(Row) * 11.5f)
                                    : (455.0f - static_cast<float>(Row) * 17.5f);
            for (int Col = -5; Col <= 6; ++Col)
            {
                const float Hx = BandCenterX + static_cast<float>(Col) * 25.0f + ((Row & 1) ? 12.5f : 0.0f);
                if (Hx < 66.0f || Hx > 520.0f) continue;
                const float Dist = std::fabs(Hx - BandCenterX);
                const float Intensity = std::exp(-Dist * Dist / (2.0f * 52.0f * 52.0f));
                if (Intensity < 0.06f) continue;
                const float HexFill = (Idx == 2u || Idx == 3u) ? 0.85f : 0.42f;
                const float HexEdge = (Idx == 2u || Idx == 3u) ? 0.60f : 0.30f;
                DrawCircle(Ctx, Hx, Hy, 11.5f,
                           { HexCol.Red * Intensity * HexFill, HexCol.Green * Intensity * HexFill, HexCol.Blue * Intensity * HexFill, ((Idx == 2u || Idx == 3u) ? 0.88f : 0.72f) * Intensity },
                           { HexCol.Red, HexCol.Green, HexCol.Blue, HexEdge * Intensity }, 1.0f);
            }
        }
    }

    if (Idx == 1u)
    {
        // Design 02: Apex Hockey-Stick Ribbon sweep
        DrawText(Ctx, 250.0f, 298.0f, "234 mi", 34.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Right);
        DrawText(Ctx, 250.0f, 348.0f, "190°", 34.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Right);
        DrawBox(Ctx, 146.0f, 318.0f, 132.0f, 6.0f, 3.0f, Ctx.Palette.Text);
        DrawBox(Ctx, 146.0f, 368.0f, 132.0f, 6.0f, 3.0f, Ctx.Palette.Text);
        DrawArc(Ctx, 380.0f, 552.0f, 232.0f, -155.0f, -55.0f, 3.0f, { 0.95f, 0.42f, 0.20f, 0.55f });
        DrawLine(Ctx, 224.0f, 424.0f, 258.0f, 454.0f, 14.0f, { 1.0f, 0.65f, 0.32f, 0.92f });
        DrawText(Ctx, 232.0f, 508.0f, "1", 26.0f, Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Center);
        DrawText(Ctx, 272.0f, 452.0f, "2", 26.0f, Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Center);
        DrawText(Ctx, 332.0f, 408.0f, "3", 28.0f, Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Center);
        DrawText(Ctx, 424.0f, 382.0f, "4", 28.0f, Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Center);
        DrawBox(Ctx, 338.0f, 478.0f, 52.0f, 68.0f, 16.0f, { 0.08f, 0.09f, 0.11f, 1.0f }, { 0.95f, 0.42f, 0.20f, 0.85f }, 2.0f);
        DrawText(Ctx, 364.0f, 512.0f, "8", 44.0f, Ctx.Palette.Text, FontWeight::Bold, TextAlign::Center);
        DrawText(Ctx, 252.0f, 638.0f, "R N D M", 32.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
        DrawArc(Ctx, 558.0f, 468.0f, 96.0f, -52.0f, 52.0f, 5.0f, Ctx.Palette.Text);
        DrawGlyph(Ctx, "fuel", 602.0f, 468.0f, 26.0f, Ctx.Palette.Text3);
        DrawText(Ctx, 602.0f, 500.0f, "82%", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
    }
    else if (Idx == 2u)
    {
        // Design 03: Luxury Filigree Medallion sweep
        for (int K = 0; K < 3; ++K)
            DrawBox(Ctx, 410.0f + static_cast<float>(K) * 144.0f, 276.0f, 134.0f, 84.0f, 4.0f, { 0.06f, 0.06f, 0.07f, 0.9f }, Ctx.Palette.Edge, 1.0f);
        DrawBox(Ctx, 842.0f, 276.0f, 144.0f, 84.0f, 4.0f, { 0.12f, 0.05f, 0.06f, 0.9f }, { 0.96f, 0.24f, 0.28f, 0.85f }, 1.5f);
        DrawText(Ctx, 914.0f, 308.0f, "3020", 34.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
        DrawText(Ctx, 914.0f, 340.0f, "RPM", 16.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
        DrawText(Ctx, 412.0f, 382.0f, "4", 26.0f, Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Center);
        DrawText(Ctx, 548.0f, 382.0f, "5", 26.0f, Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Center);
        DrawText(Ctx, 694.0f, 382.0f, "6", 26.0f, Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Center);
        DrawText(Ctx, 842.0f, 382.0f, "7", 28.0f, { 0.96f, 0.24f, 0.28f, 1.0f }, FontWeight::Medium, TextAlign::Center);
        DrawText(Ctx, 548.0f, 504.0f, "3", 128.0f, Ctx.Palette.Text, FontWeight::Bold, TextAlign::Center);
        DrawText(Ctx, 548.0f, 610.0f, "GEAR", 22.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
        DrawText(Ctx, 906.0f, 532.0f, "41", 72.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
        DrawText(Ctx, 906.0f, 650.0f, "7999.2", 26.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
    }
    else
    {
        // Sport Chrono & G-Meter sweep vector dial matching exact REF dial (cx=452, cy=490)
        constexpr float DialCx = 452.0f, DialCy = 490.0f;
        DrawCircle(Ctx, DialCx, DialCy, 198.0f, { 0.055f, 0.065f, 0.080f, 0.95f }, { 1.0f, 1.0f, 1.0f, 0.34f }, 1.8f);
        DrawCircle(Ctx, DialCx, DialCy, 142.0f, { 0.045f, 0.055f, 0.070f, 0.95f }, { 1.0f, 1.0f, 1.0f, 0.28f }, 2.0f);
        DrawArc(Ctx, DialCx, DialCy, 170.0f, 120.0f, 160.0f, 18.0f, { 0.34f, 0.42f, 0.52f, 0.65f });
        DrawLine(Ctx, DialCx - 98.0f, DialCy + 98.0f, DialCx - 134.0f, DialCy + 134.0f, 5.0f, { 1.0f, 0.28f, 0.18f, 1.0f });
        DrawText(Ctx, DialCx, DialCy - 118.0f, "SPORT", 18.0f, { 1.0f, 0.34f, 0.22f, 1.0f }, FontWeight::SemiBold, TextAlign::Center);
        const char* SpdLabel = State.CockpitDisplayTab ? "3" : (Idx == 0u ? "1" : (Idx == 3u ? "2" : "3"));
        DrawText(Ctx, DialCx, DialCy - 2.0f, SpdLabel, 148.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
        DrawText(Ctx, DialCx, DialCy + 68.0f, "km/h", 17.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
        DrawText(Ctx, DialCx - 28.0f, DialCy + 118.0f, State.CockpitDisplayTab ? "N" : "R", 20.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
        DrawText(Ctx, DialCx, DialCy + 116.0f, State.CockpitDisplayTab ? "1" : "N", 28.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
        DrawText(Ctx, DialCx + 28.0f, DialCy + 118.0f, State.CockpitDisplayTab ? "2" : "1", 20.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);

        // Left coolant arc (Design 01 & Display) + right fuel arc with F/E markers
        if (Idx == 0u)
        {
            DrawArc(Ctx, 232.0f, 488.0f, 114.0f, 145.0f, 215.0f, 5.0f, Ctx.Palette.Text);
            DrawText(Ctx, 166.0f, 386.0f, "H", 16.0f, Ctx.Palette.Text3, FontWeight::Light);
            DrawText(Ctx, 166.0f, 586.0f, "C", 16.0f, Ctx.Palette.Text3, FontWeight::Light);
            DrawText(Ctx, 152.0f, 488.0f, "88°C", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
        }
        DrawArc(Ctx, 578.0f, 488.0f, 114.0f, -45.0f, 45.0f, 5.0f, Ctx.Palette.Text);
        DrawText(Ctx, 656.0f, 386.0f, "F", 16.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, 656.0f, 586.0f, "E", 16.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawGlyph(Ctx, "fuel", 732.0f, 474.0f, 26.0f, Ctx.Palette.Text3);
        DrawText(Ctx, 732.0f, 504.0f, "82%", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
    }

    if (Idx != 2u)
    {
        // Right G-Meter matching exact REF (Gcx=1060, Gcy=496)
        constexpr float Gcx = 1060.0f, Gcy = 496.0f;
        const bool WideG = (Idx == 3u || Idx == 4u || State.CockpitDisplayTab);
        DrawText(Ctx, 886.0f, 376.0f, "G METER", 30.0f, Ctx.Palette.Text, FontWeight::Medium);
        for (float R : { 104.0f, 68.0f, 34.0f })
            DrawCircle(Ctx, Gcx, Gcy, R, { 0, 0, 0, 0 }, { 1, 1, 1, 0.14f }, 1.2f);
        DrawLine(Ctx, Gcx - 122.0f, Gcy, Gcx + 122.0f, Gcy, 1.0f, { 1, 1, 1, 0.12f });
        DrawLine(Ctx, Gcx, Gcy - 122.0f, Gcx, Gcy + 122.0f, 1.0f, { 1, 1, 1, 0.12f });
        DrawCircle(Ctx, Gcx + 22.0f, Gcy - 22.0f, 15.0f, { 1.0f, 0.34f, 0.22f, 0.35f });
        DrawCircle(Ctx, Gcx + 22.0f, Gcy - 22.0f, 9.0f, { 1.0f, 0.34f, 0.22f, 1.0f });
        DrawText(Ctx, Gcx, 368.0f, "0.0", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
        DrawText(Ctx, 916.0f, Gcy, "0.0", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Right);
        DrawText(Ctx, 1190.0f, Gcy, (Idx == 1u) ? "0.7" : (WideG ? "0.2" : "0.1"), 14.0f, Ctx.Palette.Text2, FontWeight::Light);
        DrawText(Ctx, Gcx, 618.0f, WideG ? "0.5" : "0.4", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
        DrawText(Ctx, 1002.0f, 636.0f, "MAX", 18.0f, { 1.0f, 0.24f, 0.22f, 1.0f }, FontWeight::SemiBold);
        DrawText(Ctx, 1054.0f, 636.0f, (Idx == 1u) ? "0.81 G" : ((Idx == 3u) ? "0.50 G" : ((Idx == 4u || State.CockpitDisplayTab) ? "0.52 G" : "0.40 G")), 28.0f, Ctx.Palette.Text, FontWeight::Medium);
        DrawCircle(Ctx, 1306.0f, 496.0f, 3.5f, { 1.0f, 1.0f, 1.0f, 0.90f });
        DrawCircle(Ctx, 1306.0f, 518.0f, 3.5f, { 1.0f, 1.0f, 1.0f, 0.35f });
    }

    // Dual circular energy pods flanking bottom corners matching REF (cx=130, cy=656 & cx=1298, cy=656)
    DrawCircle(Ctx, 130.0f, 656.0f, 54.0f, { 0.06f, 0.07f, 0.09f, 0.96f }, { 1.0f, 1.0f, 1.0f, 0.14f }, 1.5f);
    DrawArc(Ctx, 130.0f, 656.0f, 44.0f, 135.0f, 345.0f, 6.0f, { 1.0f, 0.42f, 0.24f, 1.0f });
    DrawText(Ctx, 130.0f, 650.0f, "82", 22.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
    DrawText(Ctx, 130.0f, 672.0f, "80.4 kWh", 9.5f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);

    DrawCircle(Ctx, 1298.0f, 656.0f, 54.0f, { 0.06f, 0.07f, 0.09f, 0.96f }, { 1.0f, 1.0f, 1.0f, 0.14f }, 1.5f);
    DrawArc(Ctx, 1298.0f, 656.0f, 44.0f, 135.0f, 325.0f, 6.0f, { 1.0f, 0.42f, 0.24f, 1.0f });
    DrawText(Ctx, 1298.0f, 650.0f, "376", 20.0f, { 1.0f, 0.48f, 0.26f, 1.0f }, FontWeight::Medium, TextAlign::Center);
    DrawText(Ctx, 1298.0f, 672.0f, "46 km trip", 9.5f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);

    // Bottom 5 cluster thumbnails under left hero (x=24..1400, y=779..962) matching exact REF Thumbs_y=[779..959]
    constexpr float Tw = 262.0f, Gap = 16.5f;
    for (uint32_t I = 0u; I < 5u; ++I)
    {
        const float X = 24.0f + static_cast<float>(I) * (Tw + Gap);
        const bool Sel = (I == Idx);
        const RgbaColor SelCol = (I == 3u) ? RgbaColor { 0.26f, 0.56f, 1.0f, 1.0f }
                               : (I == 2u) ? RgbaColor { 0.90f, 0.72f, 0.36f, 1.0f }
                               : (I == 4u) ? RgbaColor { 0.32f, 0.80f, 0.95f, 1.0f }
                                           : RgbaColor { 1.0f, 0.42f, 0.24f, 1.0f };
        DrawBox(Ctx, X, 779.0f, Tw, 183.0f, 20.0f, Ctx.Palette.Surface, Sel ? SelCol : Ctx.Palette.Edge, Sel ? 2.5f : 1.0f);
        DrawAtlasQuad(Ctx, X + 10.0f, 787.0f, Tw - 20.0f, 92.0f, Ctx.Atlas.QueryClusterThumbUv(I), 12.0f);
        char ShortIdx[8];
        std::snprintf(ShortIdx, sizeof(ShortIdx), "0%u", I + 1u);
        DrawText(Ctx, X + 14.0f, 898.0f, ShortIdx, 12.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, X + Tw - 14.0f, 898.0f, kPrices[I], 12.5f, (I == 0u) ? Ctx.Palette.Ok : Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Right);
        DrawText(Ctx, X + 14.0f, 922.0f, kThumbNames[I], 14.5f, Ctx.Palette.Text, FontWeight::Medium);
        DrawText(Ctx, X + 14.0f, 944.0f, kMoods[I], 12.0f, Ctx.Palette.Text3, FontWeight::Light);
        Ctx.AddHit(X, 779.0f, Tw, 183.0f, 2410u, static_cast<int32_t>(I));
    }

    // Right column (x=1422..1892, y=168..960) matching REF y_right=[168, 191..250]
    DrawCard(Ctx, 1422.0f, 168.0f, 470.0f, 792.0f);
    DrawBox(Ctx, 1449.0f, 191.0f, 416.0f, 59.0f, 29.5f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
    DrawBox(Ctx, State.CockpitDisplayTab ? 1659.0f : 1454.0f, 196.0f, 201.0f, 49.0f, 24.5f, Ctx.Palette.Surface2);
    DrawText(Ctx, 1477.0f, 220.5f, "Design", 15.5f, !State.CockpitDisplayTab ? Ctx.Palette.Text : Ctx.Palette.Text2, !State.CockpitDisplayTab ? FontWeight::Medium : FontWeight::Light);
    DrawText(Ctx, 1682.0f, 220.5f, "Display", 15.5f, State.CockpitDisplayTab ? Ctx.Palette.Text : Ctx.Palette.Text2, State.CockpitDisplayTab ? FontWeight::Medium : FontWeight::Light);
    Ctx.AddHit(1449.0f, 191.0f, 208.0f, 59.0f, 2403u, 0);
    Ctx.AddHit(1657.0f, 191.0f, 208.0f, 59.0f, 2403u, 1);

    if (!State.CockpitDisplayTab)
    {
        DrawText(Ctx, 1446.0f, 286.0f, kSubtitles[Idx], 13.5f, Ctx.Palette.Text2, FontWeight::Light);
        DrawText(Ctx, 1446.0f, 326.0f, kDescLines[Idx][0], 13.5f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, 1446.0f, 348.0f, kDescLines[Idx][1], 13.5f, Ctx.Palette.Text3, FontWeight::Light);
        float TagX = 1446.0f;
        for (int T = 0; T < 3; ++T)
        {
            const float TwTag = 30.0f + MeasureTextPx(Ctx, kTags[Idx][T], 12.5f, FontWeight::Light);
            DrawChip(Ctx, TagX, 390.0f, 32.0f, kTags[Idx][T], false);
            TagX += TwTag + 10.0f;
        }

        DrawBox(Ctx, 1446.0f, 464.0f, 132.0f, 62.0f, 16.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
        DrawText(Ctx, 1462.0f, 482.0f, "Tach", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, 1462.0f, 508.0f, kTach[Idx], 15.0f, Ctx.Palette.Text, FontWeight::Medium);
        DrawBox(Ctx, 1592.0f, 464.0f, 132.0f, 62.0f, 16.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
        DrawText(Ctx, 1608.0f, 482.0f, "Mood", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, 1608.0f, 508.0f, kMoods[Idx], 15.0f, Ctx.Palette.Text, FontWeight::Medium);
        DrawBox(Ctx, 1738.0f, 464.0f, 132.0f, 62.0f, 16.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
        DrawText(Ctx, 1754.0f, 482.0f, "Price", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, 1754.0f, 508.0f, Owned ? "Included" : kPrices[Idx], 15.0f, Owned ? Ctx.Palette.Ok : Ctx.Palette.Text, FontWeight::Medium);

        char BuyStr[32];
        std::snprintf(BuyStr, sizeof(BuyStr), "Buy · %s", kPrices[Idx]);
        DrawButton(Ctx, 1446.0f, 834.0f, 422.0f, 59.0f,
                   Owned ? "Your cluster" : BuyStr,
                   Owned ? ButtonVariant::Outline : ButtonVariant::Filled,
                   Owned ? "check" : "lock", false, 2404u);
        DrawText(Ctx, 1446.0f, 922.0f, "Collection", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, 1868.0f, 922.0f, "1 / 5", 14.0f, Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Right);
        DrawBox(Ctx, 1446.0f, 940.0f, 422.0f, 3.0f, 1.5f, Ctx.Palette.Surface3);
        DrawBox(Ctx, 1446.0f, 940.0f, 84.0f, 3.0f, 1.5f, AccentCol);
    }
    else
    {
        DrawText(Ctx, 1446.0f, 284.0f, "DRIVE MODE", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawRow(Ctx, 1446.0f, 302.0f, 422.0f, 68.0f, {}, "Follow Tune", "Use the gearbox shift mode set in Tune");
        DrawToggle(Ctx, 1782.0f, 314.0f, true, 2420u);
        static constexpr std::string_view kDriveModes[4] = { "Comfort", "Sport", "Track", "Drift" };
        DrawSegmented(Ctx, 1446.0f, 382.0f, 422.0f, 46.0f, kDriveModes, 1u, 2421u);

        DrawText(Ctx, 1446.0f, 460.0f, "START-UP", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawRow(Ctx, 1446.0f, 478.0f, 422.0f, 68.0f, {}, "Start-up animation", "Play the design's calibration sweep at ignition");
        DrawToggle(Ctx, 1782.0f, 490.0f, State.ClusterStartupSweep, 2401u);
        DrawButton(Ctx, 1446.0f, 556.0f, 200.0f, 44.0f, "Replay start-up", ButtonVariant::Tonal, "refresh", true, 2402u);

        DrawText(Ctx, 1446.0f, 630.0f, "BRIGHTNESS", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, 1446.0f, 664.0f, "Cluster brightness", 15.0f, Ctx.Palette.Text, FontWeight::Light);
        DrawBox(Ctx, 1446.0f, 686.0f, 82.0f, 44.0f, 14.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
        DrawText(Ctx, 1487.0f, 708.0f, "100", 16.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
        DrawText(Ctx, 1540.0f, 708.0f, "%", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawBox(Ctx, 1564.0f, 686.0f, 304.0f, 44.0f, 22.0f, Ctx.Palette.Surface2);
        DrawCircle(Ctx, 1846.0f, 708.0f, 20.0f, Ctx.Palette.Text);

        DrawText(Ctx, 1446.0f, 772.0f, "ENERGY GAUGES", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawRow(Ctx, 1446.0f, 790.0f, 422.0f, 68.0f, {}, "Show energy pods", "Battery electric · digital pods in the cluster corners");
        DrawToggle(Ctx, 1782.0f, 802.0f, true, 2423u);
        DrawText(Ctx, 1446.0f, 906.0f, "Left pod", 15.0f, Ctx.Palette.Text, FontWeight::Light);
        DrawBox(Ctx, 1554.0f, 882.0f, 314.0f, 46.0f, 16.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
        DrawText(Ctx, 1574.0f, 905.0f, "Level", 15.0f, Ctx.Palette.Text, FontWeight::Regular);
        DrawGlyph(Ctx, "chevDown", 1848.0f, 905.0f, 16.0f, Ctx.Palette.Text3);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      6. ENERGY
//------------------------------------------------------------------------------------------------------------------------

void EncodeAppEnergy(const UiContext& Ctx, const FrontierOsState& State, const VehicleInstrumentReading&)
{
    DrawBox(Ctx, 0.0f, 56.0f, 1920.0f, 936.0f, 0.0f, Ctx.Palette.AppBg);
    EncodeAppBar(Ctx, "Energy", "Battery electric · Controlled Integrator", true, 1005u);
    DrawBox(Ctx, 868.0f, 11.0f, 184.0f, 34.0f, 17.0f, Ctx.Palette.Surface2, Ctx.Palette.Edge, 1.0f);
    DrawGlyph(Ctx, "mic", 894.0f, 28.0f, 15.0f, Ctx.Palette.Ok);
    DrawText(Ctx, 912.0f, 28.0f, "NightOwl", 14.5f, Ctx.Palette.Text, FontWeight::Regular);

    DrawBox(Ctx, 1720.0f, 84.0f, 168.0f, 42.0f, 21.0f, Ctx.Palette.Surface, Ctx.Palette.Edge, 1.0f);
    DrawCircle(Ctx, 1744.0f, 105.0f, 13.0f, { 0.14f, 0.78f, 0.44f, 1.0f });
    DrawGlyph(Ctx, "bolt", 1744.0f, 105.0f, 14.0f, { 0.04f, 0.08f, 0.05f, 1.0f });
    DrawText(Ctx, 1766.0f, 105.0f, "860.00 VLT", 15.0f, Ctx.Palette.Text, FontWeight::Medium);

    // Top-left Powertrain Hero Card (x=32..1304, y=168..648) matching exact REF RGB(21,21,24) & stage RGB(31,32,37)
    DrawBox(Ctx, 32.0f, 168.0f, 1272.0f, 480.0f, 26.0f, { 0.082f, 0.082f, 0.094f, 1.0f }, Ctx.Palette.Edge, 1.0f);
    DrawBox(Ctx, 61.0f, 194.0f, 834.0f, 428.0f, 22.0f, { 0.122f, 0.125f, 0.145f, 1.0f }, Ctx.Palette.Edge, 1.0f);
    // Subtle purple/magenta spotlight glow behind ELECTRIC battery hero
    DrawCircle(Ctx, 704.0f, 360.0f, 185.0f, { 0.85f, 0.14f, 0.55f, 0.04f });
    DrawCircle(Ctx, 704.0f, 360.0f, 130.0f, { 0.90f, 0.16f, 0.58f, 0.05f });
    DrawCircle(Ctx, 704.0f, 360.0f,  80.0f, { 0.95f, 0.18f, 0.62f, 0.06f });
    static constexpr const char* kModes[4] = { "GAS", "DIESEL", "HYBRID", "ELECTRIC" };
    static constexpr float kModeX[3] = { 215.0f, 348.0f, 486.0f };
    for (uint32_t I = 0u; I < 3u; ++I)
    {
        const float Mx = kModeX[I];
        DrawGlyph(Ctx, (I == 2u) ? "plug" : "fuel", Mx, 344.0f, 64.0f, Ctx.Palette.Text2);
        if (I == 0u) DrawText(Ctx, Mx - 4.0f, 346.0f, "G", 20.0f, { 0.22f, 0.78f, 0.96f, 1.0f }, FontWeight::Bold, TextAlign::Center);
        if (I == 1u) DrawText(Ctx, Mx - 4.0f, 346.0f, "D", 20.0f, { 0.96f, 0.74f, 0.20f, 1.0f }, FontWeight::Bold, TextAlign::Center);
        if (I == 2u) DrawArc(Ctx, Mx, 338.0f, 24.0f, 180.0f, 360.0f, 4.0f, { 0.24f, 0.82f, 0.48f, 1.0f });
        DrawText(Ctx, Mx, 438.0f, kModes[I], 16.0f, Ctx.Palette.Text3, FontWeight::Regular, TextAlign::Center, 0.04f);
    }
    // Vertical ELECTRIC battery hero matching ref_app_energy.png (center x=710)
    DrawBox(Ctx, 694.0f, 248.0f, 32.0f, 12.0f, 3.0f, { 1.0f, 1.0f, 1.0f, 0.96f });
    DrawBox(Ctx, 676.0f, 258.0f, 68.0f, 124.0f, 12.0f, { 0.08f, 0.085f, 0.105f, 0.9f }, { 1.0f, 1.0f, 1.0f, 0.96f }, 4.5f);
    DrawGlyph(Ctx, "bolt", 710.0f, 312.0f, 38.0f, { 1.0f, 0.18f, 0.62f, 1.0f });
    DrawBox(Ctx, 692.0f, 350.0f, 36.0f, 4.0f, 2.0f, { 1.0f, 1.0f, 1.0f, 0.85f });
    DrawBox(Ctx, 692.0f, 362.0f, 36.0f, 4.0f, 2.0f, { 1.0f, 1.0f, 1.0f, 0.85f });
    DrawText(Ctx, 710.0f, 434.0f, "ELECTRIC", 30.0f, Ctx.Palette.Text, FontWeight::Bold, TextAlign::Center, 0.08f);
    DrawBox(Ctx, 616.0f, 480.0f, 188.0f, 12.0f, 6.0f, { 1.0f, 0.18f, 0.68f, 0.24f });
    DrawBox(Ctx, 618.0f, 482.0f, 184.0f, 8.0f, 4.0f, { 1.0f, 0.18f, 0.68f, 1.0f });

    DrawText(Ctx, 912.0f, 226.0f, "POWERTRAIN", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 912.0f, 262.0f, "Battery electric", 28.0f, Ctx.Palette.Text, FontWeight::Regular);
    DrawText(Ctx, 912.0f, 294.0f, "Tri-motor · 98 kWh battery · 800 V", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    char PctStr[16], KmStr[16];
    std::snprintf(PctStr, sizeof(PctStr), "%d", static_cast<int>(std::lround(State.FuelChargePct)));
    std::snprintf(KmStr, sizeof(KmStr), "%d", static_cast<int>(std::lround(State.RangeKm)));
    DrawBigNum(Ctx, 912.0f, 354.0f, KmStr, {}, "km range", 68.0f);
    DrawText(Ctx, 912.0f, 426.0f, "Battery", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 966.0f, 426.0f, "82%", 16.0f, Ctx.Palette.Text, FontWeight::Medium);
    DrawText(Ctx, 1264.0f, 426.0f, "80.4 / 98 kWh", 13.5f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Right);
    DrawBox(Ctx, 912.0f, 446.0f, 352.0f, 10.0f, 5.0f, Ctx.Palette.Inset);
    DrawBox(Ctx, 912.0f, 446.0f, 288.0f, 10.0f, 5.0f, { 1.0f, 0.18f, 0.68f, 1.0f });
    DrawBox(Ctx, 974.0f, 441.0f, 3.0f, 20.0f, 1.5f, { 1, 1, 1, 0.85f });

    // Bottom-left Digital gauges card (x=32..1304, y=672..966) matching REF RGB(21,21,24)
    DrawBox(Ctx, 32.0f, 672.0f, 1272.0f, 294.0f, 26.0f, { 0.082f, 0.082f, 0.094f, 1.0f }, Ctx.Palette.Edge, 1.0f);
    DrawText(Ctx, 58.0f, 706.0f, "Digital gauges", 18.0f, Ctx.Palette.Text, FontWeight::Medium);
    DrawText(Ctx, 58.0f, 729.0f, "Tap a gauge to show it in the instrument cluster · two slots", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1274.0f, 712.0f, "Open Cockpit  ›", 14.0f, Ctx.Palette.Accent, FontWeight::Regular, TextAlign::Right);

    const char* GNames[7] = { "Level", "Range", "Consumption", "Fuel flap", "Low level", "Stations", "Route" };
    for (uint32_t I = 0u; I < 7u; ++I)
    {
        const float Gcx = 136.0f + static_cast<float>(I) * 176.5f;
        const float Gcy = 834.5f;
        const bool SelSlot = (I < 2u);
        DrawCircle(Ctx, Gcx, Gcy, 84.0f, { 0.055f, 0.059f, 0.068f, 1.0f }, SelSlot ? RgbaColor { 1.0f, 0.42f, 0.24f, 0.85f } : Ctx.Palette.Edge, SelSlot ? 2.0f : 1.0f);
        if (I == 0u)
        {
            for (int T = 0; T < 24; ++T)
            {
                const float Ang = (135.0f + static_cast<float>(T) * 11.25f) * 3.14159265f / 180.0f;
                const bool Lit = (T < 20);
                DrawLine(Ctx, Gcx + std::cos(Ang) * 63.0f, Gcy + std::sin(Ang) * 63.0f,
                         Gcx + std::cos(Ang) * 74.0f, Gcy + std::sin(Ang) * 74.0f, 5.0f,
                         Lit ? RgbaColor { 1.0f, 0.42f, 0.24f, 1.0f } : RgbaColor { 1, 1, 1, 0.14f });
            }
            DrawText(Ctx, Gcx, Gcy - 12.5f, PctStr, 40.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Gcx, Gcy + 19.5f, "% · 80.4 kWh", 11.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
            DrawBox(Ctx, Gcx + 30.0f, 744.0f, 44.0f, 20.0f, 10.0f, { 0.86f, 0.34f, 0.18f, 1.0f });
            DrawText(Ctx, Gcx + 52.0f, 754.0f, "LEFT", 10.0f, { 1, 1, 1, 1 }, FontWeight::Bold, TextAlign::Center);
        }
        else if (I == 1u)
        {
            DrawArc(Ctx, Gcx, Gcy, 71.0f, 135.0f, 375.0f, 9.0f, { 1.0f, 0.42f, 0.24f, 1.0f });
            DrawText(Ctx, Gcx, Gcy - 16.5f, KmStr, 36.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Gcx, Gcy + 17.5f, "46 km · eco", 11.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
            DrawBox(Ctx, Gcx + 28.0f, 744.0f, 48.0f, 20.0f, 10.0f, { 0.86f, 0.34f, 0.18f, 1.0f });
            DrawText(Ctx, Gcx + 52.0f, 754.0f, "RIGHT", 10.0f, { 1, 1, 1, 1 }, FontWeight::Bold, TextAlign::Center);
        }
        else if (I == 2u)
        {
            for (int T = 0; T < 24; ++T)
            {
                const float Ang = (135.0f + static_cast<float>(T) * 11.25f) * 3.14159265f / 180.0f;
                DrawLine(Ctx, Gcx + std::cos(Ang) * 62.0f, Gcy + std::sin(Ang) * 62.0f,
                         Gcx + std::cos(Ang) * 69.0f, Gcy + std::sin(Ang) * 69.0f, 3.0f, { 1, 1, 1, 0.22f });
            }
            DrawText(Ctx, Gcx, Gcy - 14.5f, "0.0", 30.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Gcx, Gcy + 9.5f, "kWh/100 km", 10.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
            DrawText(Ctx, Gcx, Gcy + 35.5f, "avg 21.4", 11.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
        }
        else if (I == 5u)
        {
            DrawCircle(Ctx, Gcx, Gcy, 56.0f, { 0, 0, 0, 0 }, Ctx.Palette.Edge, 1.0f);
            DrawCircle(Ctx, Gcx, Gcy, 34.0f, { 0, 0, 0, 0 }, Ctx.Palette.Edge, 1.0f);
            DrawCircle(Ctx, Gcx, Gcy, 18.0f, { 1.0f, 0.42f, 0.24f, 1.0f });
            DrawGlyph(Ctx, "location", Gcx, Gcy, 18.0f, { 1, 1, 1, 1 });
        }
        else if (I == 6u)
        {
            DrawText(Ctx, Gcx, 772.0f, "N", 11.0f, Ctx.Palette.Text2, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Gcx, 896.0f, "S", 11.0f, Ctx.Palette.Text2, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Gcx - 58.0f, Gcy, "W", 11.0f, Ctx.Palette.Text2, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Gcx + 58.0f, Gcy, "E", 11.0f, Ctx.Palette.Text2, FontWeight::Medium, TextAlign::Center);
            DrawLine(Ctx, Gcx - 10.0f, 868.0f, Gcx + 12.0f, 798.0f, 3.0f, { 1.0f, 0.42f, 0.24f, 1.0f });
            DrawCircle(Ctx, Gcx + 4.0f, 832.0f, 7.0f, { 1, 1, 1, 1 });
        }
        else if (I == 3u)
        {
            DrawGlyph(Ctx, "lock", Gcx - 24.0f, Gcy, 34.0f, Ctx.Palette.Text2);
            DrawBox(Ctx, Gcx + 12.0f, Gcy - 44.0f, 38.0f, 88.0f, 10.0f, { 0, 0, 0, 0 }, Ctx.Palette.Text3, 1.8f);
        }
        else
        {
            DrawGlyph(Ctx, "warning", Gcx, Gcy - 22.0f, 34.0f, Ctx.Palette.Text2);
            DrawBox(Ctx, Gcx - 26.0f, Gcy + 16.0f, 52.0f, 22.0f, 8.0f, { 0, 0, 0, 0 }, Ctx.Palette.Text3, 1.8f);
        }
        DrawText(Ctx, Gcx, 938.0f, GNames[I], 13.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
    }

    // Right Fill up / Charging Panel (x=1328..1888, y=168..966)
    DrawCard(Ctx, 1328.0f, 168.0f, 560.0f, 798.0f);
    static constexpr std::string_view kRightTabs[3] = { "Fill up", "Settings", "History" };
    DrawSegmented(Ctx, 1352.0f, 186.0f, 512.0f, 48.0f, kRightTabs, 0u, 2520u);
    DrawText(Ctx, 1354.0f, 258.0f, "CHARGER", 12.0f, Ctx.Palette.Text3, FontWeight::Medium);

    const char* Chargers[4] = { "Home wall box", "Public AC", "DC fast", "Ultra-fast 800 V" };
    const char* ChargerSub[4] = { "11 kW · 0.32 CR/kWh", "22 kW · 0.45 CR/kWh", "150 kW · 0.62 CR/kWh", "350 kW · 0.74 CR/kWh" };
    static constexpr const char* kChargerGlyph[4] = { "home", "plug", "bolt", "bolt" };
    for (uint32_t I = 0u; I < 4u; ++I)
    {
        const float Cx = 1352.0f + static_cast<float>(I % 2u) * 262.0f;
        const float Cy = 280.0f + static_cast<float>(I / 2u) * 114.0f;
        const bool Sel = (I == 2u);
        DrawBox(Ctx, Cx, Cy, 250.0f, 102.0f, 18.0f, Ctx.Palette.Surface, Sel ? RgbaColor { 1.0f, 0.18f, 0.68f, 1.0f } : Ctx.Palette.Edge, Sel ? 2.0f : 1.0f);
        DrawGlyph(Ctx, kChargerGlyph[I], Cx + 24.0f, Cy + 24.0f, 16.0f, Sel ? RgbaColor { 1.0f, 0.18f, 0.68f, 1.0f } : Ctx.Palette.Text3);
        DrawText(Ctx, Cx + 18.0f, Cy + 56.0f, Chargers[I], 16.0f, Ctx.Palette.Text, FontWeight::Medium);
        DrawText(Ctx, Cx + 18.0f, Cy + 80.0f, ChargerSub[I], 12.0f, Ctx.Palette.Text3, FontWeight::Light);
    }

    DrawText(Ctx, 1354.0f, 524.0f, "AMOUNT", 12.0f, Ctx.Palette.Text3, FontWeight::Medium);
    DrawText(Ctx, 1354.0f, 552.0f, "Charge to", 14.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawBox(Ctx, 1352.0f, 594.0f, 88.0f, 48.0f, 14.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
    DrawText(Ctx, 1396.0f, 618.0f, "90", 17.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
    DrawText(Ctx, 1460.0f, 618.0f, "%", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawBox(Ctx, 1498.0f, 594.0f, 362.0f, 48.0f, 24.0f, Ctx.Palette.Surface2);
    DrawCircle(Ctx, 1664.0f, 618.0f, 21.0f, Ctx.Palette.Text);
    DrawRow(Ctx, 1352.0f, 666.0f, 512.0f, 34.0f, {}, "Adds", {}, "7.8 kWh");
    DrawRow(Ctx, 1352.0f, 700.0f, 512.0f, 34.0f, {}, "Charger", {}, "DC fast · 150 kW");
    DrawRow(Ctx, 1352.0f, 734.0f, 512.0f, 34.0f, {}, "Time", {}, "4 min");
    DrawRow(Ctx, 1352.0f, 768.0f, 512.0f, 34.0f, {}, "Range after", {}, "412 km");
    DrawText(Ctx, 1368.0f, 840.0f, "Total", 16.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawText(Ctx, 1770.0f, 840.0f, "7.84 VLT", 24.0f, Ctx.Palette.Text, FontWeight::Bold, TextAlign::Right);
    DrawText(Ctx, 1848.0f, 840.0f, "≈ 4.86 CR", 13.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Right);
    DrawButton(Ctx, 1352.0f, 891.0f, 512.0f, 54.0f, "Start charging · 7.84 VLT", ButtonVariant::Filled, "bolt", false, 2531u);
}

} // namespace Frontier::Components::Instrumentation::FrontierOs
