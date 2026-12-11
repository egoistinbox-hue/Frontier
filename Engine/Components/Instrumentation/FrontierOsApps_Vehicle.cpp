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
    // Solid / See-through segmented pill top-left (y=188..236 matching ref)
    DrawBox(Ctx, Sx + 24.0f, Sy + 36.0f, 256.0f, 48.0f, 24.0f, { 0.0f, 0.0f, 0.0f, 0.48f }, Ctx.Palette.Line, 1.0f);
    if (!IsXray) DrawBox(Ctx, Sx + 28.0f, Sy + 40.0f, 106.0f, 40.0f, 20.0f, Ctx.Palette.Surface2);
    else DrawBox(Ctx, Sx + 136.0f, Sy + 40.0f, 140.0f, 40.0f, 20.0f, Ctx.Palette.Surface2);
    DrawGlyph(Ctx, "car", Sx + 52.0f, Sy + 60.0f, 18.0f, !IsXray ? Ctx.Palette.Text : Ctx.Palette.Text2);
    DrawText(Ctx, Sx + 68.0f, Sy + 60.0f, "Solid", 15.0f, !IsXray ? Ctx.Palette.Text : Ctx.Palette.Text2, FontWeight::Regular);
    DrawGlyph(Ctx, "eye", Sx + 158.0f, Sy + 60.0f, 18.0f, IsXray ? Ctx.Palette.Text : Ctx.Palette.Text2);
    DrawText(Ctx, Sx + 174.0f, Sy + 60.0f, "See-through", 15.0f, IsXray ? Ctx.Palette.Text : Ctx.Palette.Text2, FontWeight::Regular);
    Ctx.AddHit(Sx + 24.0f, Sy + 36.0f, 256.0f, 48.0f, 2001u);

    const uint32_t CamIdx = (State.ActiveTuneSection == TuneSection::Suspension || State.ActiveTuneSection == TuneSection::Tires) ? 1u
                          : (State.ActiveTuneSection == TuneSection::Drivetrain) ? 4u
                          : (State.ActiveTuneSection == TuneSection::Aero) ? 3u : 0u;
    DrawCameraPresetRow(Ctx, Sx + Sw - 394.0f, Sy + 36.0f, 2020u, CamIdx);

    // Callout pins over 3D vehicle (Overview)
    if (State.ActiveTuneSection == TuneSection::Overview)
    {
        DrawCalloutBadge(Ctx, Sx + 740.0f, Sy + 324.0f, Sx + 670.0f, Sy + 98.0f, "Rear wing", "45%");
        DrawCalloutBadge(Ctx, Sx + 458.0f, Sy + 484.0f, Sx + 348.0f, Sy + 604.0f, "Tyres", "Sport · 265/305");
        DrawCalloutBadge(Ctx, Sx + 548.0f, Sy + 404.0f, Sx + 478.0f, Sy + 564.0f, "Drivetrain", "AWD · 35:65");
        DrawCalloutBadge(Ctx, Sx + 615.0f, Sy + 364.0f, Sx + 635.0f, Sy + 534.0f, "Engine", "831 hp · 8200 rpm");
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

    // Right column (x=1138..1892) matching ref_app_configurator_overview.png
    constexpr float Rx = 1138.0f, Rw = 754.0f;
    // 8 icon-above-label tabs across top (y=154..228)
    const float TabW = Rw / 8.0f;
    for (uint32_t I = 0u; I < 8u; ++I)
    {
        const float Tx = Rx + static_cast<float>(I) * TabW;
        const bool On = (ActiveTabIdx == I);
        DrawGlyph(Ctx, kTabGlyphs[I], Tx + 0.5f * TabW, 174.0f, 22.0f, On ? Ctx.Palette.Accent : Ctx.Palette.Text3);
        DrawText(Ctx, Tx + 0.5f * TabW, 204.0f, kTabLabels[I], 13.5f, On ? Ctx.Palette.Accent : Ctx.Palette.Text3,
                 On ? FontWeight::Medium : FontWeight::Light, TextAlign::Center);
        if (On) DrawBox(Ctx, Tx + 12.0f, 224.0f, TabW - 24.0f, 3.0f, 1.5f, Ctx.Palette.Accent);
        Ctx.AddHit(Tx, 152.0f, TabW, 76.0f, 2010u, static_cast<int32_t>(I));
    }

    if (State.ActiveTuneSection == TuneSection::Overview)
    {
        // Power output + Torque curve card matching ref_app_configurator_overview.png (x=1115..1892, y=246..468)
        DrawCard(Ctx, Rx, 246.0f, Rw, 222.0f);
        DrawText(Ctx, Rx + 24.0f, 274.0f, "Power output", 17.0f, Ctx.Palette.Text2, FontWeight::Regular);
        DrawBigNum(Ctx, Rx + 24.0f, 314.0f, "831", ".4", "hp", 48.0f);
        DrawText(Ctx, Rx + 24.0f, 354.0f, "Peak: 6,900 rpm · 969 Nm", 13.5f, Ctx.Palette.Text3, FontWeight::Light);
        // Subtle peak band & horizontal reference lines
        DrawBox(Ctx, Rx + 432.0f, 304.0f, 78.0f, 134.0f, 6.0f, { 1, 1, 1, 0.04f });
        DrawLine(Ctx, Rx + 170.0f, 342.0f, Rx + 715.0f, 342.0f, 1.0f, { 1, 1, 1, 0.06f });
        DrawLine(Ctx, Rx + 170.0f, 392.0f, Rx + 715.0f, 392.0f, 1.0f, { 1, 1, 1, 0.06f });

        // Torque & Power Bezier curve
        float PrevX = Rx + 170.0f, PrevY = 440.0f;
        for (uint32_t K = 1u; K <= 16u; ++K)
        {
            const float T = static_cast<float>(K) / 16.0f;
            const float Cx = Rx + 170.0f + T * 545.0f;
            const float Cy = 440.0f - std::sin(T * 2.2f) * 124.0f;
            DrawLine(Ctx, PrevX, PrevY, Cx, Cy, 3.0f, (T < 0.35f) ? Ctx.Palette.Warn : Ctx.Palette.Text);
            PrevX = Cx; PrevY = Cy;
        }
        DrawCircle(Ctx, Rx + 170.0f + 0.72f * 545.0f, 440.0f - std::sin(0.72f * 2.2f) * 124.0f, 5.0f, { 1, 1, 1, 1 });

        // 4 spec pills (y=484..532)
        static constexpr const char* kSpecs[4] = { "AWD  Layout", "7  Auto", "Sport  Tyres", "45%  Wing" };
        const float SpW = (Rw - 36.0f) / 4.0f;
        for (uint32_t I = 0u; I < 4u; ++I)
        {
            const float Px = Rx + static_cast<float>(I) * (SpW + 12.0f);
            DrawBox(Ctx, Px, 484.0f, SpW, 48.0f, 16.0f, Ctx.Palette.Surface, Ctx.Palette.Edge, 1.0f);
            DrawText(Ctx, Px + 0.5f * SpW, 508.0f, kSpecs[I], 14.5f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
        }

        // 2x4 KPI grid matching ref_app_configurator_overview.png (y=548..864)
        struct KpiItem { const char* Title; const char* Val; const char* Unit; const char* Glyph; RgbaColor Tint; };
        const KpiItem Kpis[8] = {
            { "0–100",     "2.10", "s",    "timer",      Ctx.Palette.Warn },
            { "Top speed", "393",  "km/h", "gauge",      Ctx.Palette.Accent },
            { "100–0",     "34.6", "m",    "target",     Ctx.Palette.Accent },
            { "Weight",    "1734", "kg",   "layers",     { 0.96f, 0.40f, 0.72f, 1.0f } },
            { "Handling",  "93",   "/100", "drivetrain", Ctx.Palette.Ok },
            { "Stability", "75",   "/100", "shield",     { 0.56f, 0.48f, 1.00f, 1.0f } },
            { "Comfort",   "76",   "/100", "spring",     { 0.16f, 0.78f, 0.72f, 1.0f } },
            { "Power/wt",  "358",  "kW/t", "bolt",       Ctx.Palette.Bad },
        };
        for (uint32_t I = 0u; I < 8u; ++I)
        {
            const float Kx = Rx + static_cast<float>(I % 4u) * (SpW + 12.0f);
            const float Ky = 548.0f + static_cast<float>(I / 4u) * 164.0f;
            DrawCard(Ctx, Kx, Ky, SpW, 152.0f, 22.0f);
            DrawCircle(Ctx, Kx + 28.0f, Ky + 28.0f, 15.0f, { Kpis[I].Tint.Red, Kpis[I].Tint.Green, Kpis[I].Tint.Blue, 0.75f });
            DrawGlyph(Ctx, Kpis[I].Glyph, Kx + 28.0f, Ky + 28.0f, 16.0f, { 0.06f, 0.07f, 0.09f, 1.0f });
            DrawText(Ctx, Kx + 18.0f, Ky + 56.0f, Kpis[I].Title, 14.5f, Ctx.Palette.Text2, FontWeight::Regular);
            DrawBigNum(Ctx, Kx + 54.0f, Ky + 106.0f, Kpis[I].Val, {}, Kpis[I].Unit, 38.0f);
        }
    }
    else
    {
        // Top live telemetry strip (6 compact metrics matching ref_app_configurator_*.png)
        DrawCard(Ctx, Rx, 232.0f, Rw, 88.0f, 20.0f);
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
                Strip[0]={"Ride F","0 mm"}; Strip[1]={"Ride R","0 mm"}; Strip[2]={"Spring","85%"}; Strip[3]={"Camber","-1.8°"}; Strip[4]={"Handling","93/100"}; Strip[5]={"Comfort","76/100"};
                C1Title="Ride height"; C1Lbl="Front & rear drop"; C1Val="0"; C1Unit="mm"; C1Norm=0.50f;
                C2Title="Damping & spring"; C2Lbl="Spring stiffness"; C2Val="85"; C2Unit="%"; C2Norm=0.85f;
                C3Title="Anti-roll"; Opt0="Street"; Opt1="Track";
                break;
            case TuneSection::Drivetrain:
                Strip[0]={"Layout","AWD"}; Strip[1]={"Split","35:65"}; Strip[2]={"Diff","LSD"}; Strip[3]={"Preload","60"}; Strip[4]={"0–100","2.10 s"}; Strip[5]={"Stability","75/100"};
                break;
            case TuneSection::Gearbox:
                Strip[0]={"Gears","7"}; Strip[1]={"Final","3.42"}; Strip[2]={"Shift","Sport"}; Strip[3]={"Launch","On"}; Strip[4]={"Top speed","393 km/h"}; Strip[5]={"0–100","2.10 s"};
                C1Title="Final drive"; C1Lbl="Ratio"; C1Val="3.42"; C1Unit=""; C1Norm=0.52f;
                C2Title="Gear spacing"; C2Lbl="Ratio spread"; C2Val="68"; C2Unit="%"; C2Norm=0.68f;
                C3Title="Shift map"; Opt0="Comfort"; Opt1="Sport";
                break;
            case TuneSection::Tires:
                Strip[0]={"Compound","Sport"}; Strip[1]={"Width F","265 mm"}; Strip[2]={"Width R","305 mm"}; Strip[3]={"Pressure F","31.9 psi"}; Strip[4]={"Handling","93/100"}; Strip[5]={"100–0","34.6 m"};
                break;
            case TuneSection::Aero:
                Strip[0]={"Front","30%"}; Strip[1]={"Rear","45%"}; Strip[2]={"Wing","On"}; Strip[3]={"Drag","0.31"}; Strip[4]={"Top speed","393 km/h"}; Strip[5]={"Stability","75/100"};
                C1Title="Rear wing"; C1Lbl="Downforce"; C1Val="45"; C1Unit="%"; C1Norm=0.45f;
                C2Title="Front splitter"; C2Lbl="Aero balance"; C2Val="30"; C2Unit="%"; C2Norm=0.30f;
                C3Title="Rear wing"; Opt0="Stowed"; Opt1="Active";
                break;
            case TuneSection::Engine:
                Strip[0]={"Map","Sport"}; Strip[1]={"Boost","1.2 bar"}; Strip[2]={"Rev limit","8200"}; Strip[3]={"Power","831 hp"}; Strip[4]={"Torque","969 Nm"}; Strip[5]={"0–100","2.10 s"};
                C1Title="Forced induction"; C1Lbl="Target boost"; C1Val="1.2"; C1Unit="bar"; C1Norm=0.60f;
                C2Title="Limiter"; C2Lbl="Redline"; C2Val="8200"; C2Unit="rpm"; C2Norm=0.82f;
                C3Title="Engine map"; Opt0="Normal"; Opt1="Sport";
                break;
            default: break;
        }

        const float Sw6 = (Rw - 32.0f) / 6.0f;
        for (uint32_t I = 0u; I < 6u; ++I)
        {
            const float Mx = Rx + 16.0f + static_cast<float>(I) * Sw6;
            DrawText(Ctx, Mx, 258.0f, Strip[I].L, 12.0f, Ctx.Palette.Text3, FontWeight::Light);
            DrawText(Ctx, Mx, 290.0f, Strip[I].V, 18.0f, Ctx.Palette.Text, FontWeight::Medium);
        }

        if (State.ActiveTuneSection == TuneSection::Drivetrain)
        {
            DrawCard(Ctx, Rx, 336.0f, Rw, 304.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 366.0f, "Layout", Ctx.Palette.Accent);
            static constexpr const char* kLay[3] = { "FWD", "RWD", "AWD" };
            static constexpr const char* kLaySub[3] = { "Front-wheel drive", "Rear-wheel drive", "All-wheel drive" };
            const float Lw = (Rw - 72.0f) / 3.0f;
            for (uint32_t I = 0u; I < 3u; ++I)
            {
                const float Lx = Rx + 24.0f + static_cast<float>(I) * (Lw + 12.0f);
                const bool Sel = (I == 2u);
                DrawBox(Ctx, Lx, 398.0f, Lw, 218.0f, 16.0f, Sel ? RgbaColor { 0.243f, 0.569f, 1.0f, 0.08f } : Ctx.Palette.Surface2,
                        Sel ? Ctx.Palette.Accent : Ctx.Palette.Edge, Sel ? 2.0f : 1.0f);
                // Top-down axle glyph
                const float AxCx = Lx + 0.5f * Lw;
                DrawBox(Ctx, AxCx - 22.0f, 434.0f, 44.0f, 5.0f, 2.0f, Ctx.Palette.Text3);
                DrawBox(Ctx, AxCx - 22.0f, 492.0f, 44.0f, 5.0f, 2.0f, Ctx.Palette.Text3);
                DrawBox(Ctx, AxCx - 2.0f, 434.0f, 4.0f, 62.0f, 2.0f, Ctx.Palette.Text3);
                const RgbaColor FCol = (I == 0u || I == 2u) ? Ctx.Palette.Accent : Ctx.Palette.Text3;
                const RgbaColor RCol = (I == 1u || I == 2u) ? Ctx.Palette.Accent : Ctx.Palette.Text3;
                DrawBox(Ctx, AxCx - 30.0f, 422.0f, 10.0f, 26.0f, 3.0f, FCol);
                DrawBox(Ctx, AxCx + 20.0f, 422.0f, 10.0f, 26.0f, 3.0f, FCol);
                DrawBox(Ctx, AxCx - 30.0f, 480.0f, 10.0f, 26.0f, 3.0f, RCol);
                DrawBox(Ctx, AxCx + 20.0f, 480.0f, 10.0f, 26.0f, 3.0f, RCol);
                DrawText(Ctx, AxCx, 548.0f, kLay[I], 20.0f, Ctx.Palette.Text, FontWeight::Bold, TextAlign::Center);
                DrawText(Ctx, AxCx, 578.0f, kLaySub[I], 13.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
            }
            DrawCard(Ctx, Rx, 656.0f, Rw, 194.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 686.0f, "Torque split", Ctx.Palette.Accent);
            DrawText(Ctx, Rx + 24.0f, 720.0f, "Front 35%", 15.0f, Ctx.Palette.Text, FontWeight::Medium);
            DrawBox(Ctx, Rx + 114.0f, 713.0f, Rw - 228.0f, 14.0f, 7.0f, { 0.45f, 0.72f, 1.0f, 0.35f });
            DrawBox(Ctx, Rx + 114.0f, 713.0f, (Rw - 228.0f) * 0.35f, 14.0f, 7.0f, Ctx.Palette.Accent);
            DrawText(Ctx, Rx + Rw - 24.0f, 720.0f, "Rear 65%", 15.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Right);
            DrawSlider(Ctx, Rx + 24.0f, 742.0f, Rw - 48.0f, {}, {}, {}, 0.50f, false, 2030u);
        }
        else if (State.ActiveTuneSection == TuneSection::Tires)
        {
            DrawCard(Ctx, Rx, 336.0f, Rw, 514.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 366.0f, "Compound", Ctx.Palette.Accent);
            struct CompSpec { const char* Name; const char* Sub; RgbaColor Ring; int Grip; int Life; };
            const CompSpec Comps[5] = {
                { "Street",      "Long life, forgiving, works cold",   { 0.91f, 0.91f, 0.91f, 1.0f }, 3, 5 },
                { "Sport",       "Balanced road / track tyre",         { 1.00f, 0.82f, 0.25f, 1.0f }, 4, 3 },
                { "Semi-slick",  "Needs heat, big lateral grip",       { 0.25f, 0.66f, 1.00f, 1.0f }, 5, 2 },
                { "Slick",       "Maximum grip, dry only",             { 1.00f, 0.18f, 0.27f, 1.0f }, 5, 1 },
                { "All-terrain", "Gravel, sand and dirt",              { 0.24f, 0.96f, 0.65f, 1.0f }, 3, 4 },
            };
            const float Cw3 = (Rw - 72.0f) / 3.0f;
            for (uint32_t I = 0u; I < 5u; ++I)
            {
                const float Cx = Rx + 24.0f + static_cast<float>(I % 3u) * (Cw3 + 12.0f);
                const float Cy = 398.0f + static_cast<float>(I / 3u) * 214.0f;
                const bool Sel = (I == 1u);
                DrawBox(Ctx, Cx, Cy, Cw3, 200.0f, 16.0f, Sel ? RgbaColor { 0.243f, 0.569f, 1.0f, 0.08f } : Ctx.Palette.Surface2,
                        Sel ? Ctx.Palette.Accent : Ctx.Palette.Edge, Sel ? 2.0f : 1.0f);
                DrawCircle(Ctx, Cx + 36.0f, Cy + 36.0f, 20.0f, { 0.12f, 0.12f, 0.14f, 1.0f }, Comps[I].Ring, 3.0f);
                DrawText(Ctx, Cx + 18.0f, Cy + 80.0f, Comps[I].Name, 18.0f, Ctx.Palette.Text, FontWeight::Bold);
                DrawText(Ctx, Cx + 18.0f, Cy + 106.0f, Comps[I].Sub, 12.0f, Ctx.Palette.Text3, FontWeight::Light);
                DrawText(Ctx, Cx + 18.0f, Cy + 148.0f, "Grip", 12.0f, Ctx.Palette.Text3, FontWeight::Light);
                DrawText(Ctx, Cx + 18.0f, Cy + 170.0f, "Life", 12.0f, Ctx.Palette.Text3, FontWeight::Light);
                for (int D = 0; D < 5; ++D)
                {
                    DrawBox(Ctx, Cx + 60.0f + static_cast<float>(D) * 18.0f, Cy + 145.0f, 14.0f, 6.0f, 3.0f, D < Comps[I].Grip ? Ctx.Palette.Accent : Ctx.Palette.Surface3);
                    DrawBox(Ctx, Cx + 60.0f + static_cast<float>(D) * 18.0f, Cy + 167.0f, 14.0f, 6.0f, 3.0f, D < Comps[I].Life ? Ctx.Palette.Accent : Ctx.Palette.Surface3);
                }
            }
        }
        else
        {
            DrawCard(Ctx, Rx, 336.0f, Rw, 164.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 366.0f, C1Title, Ctx.Palette.Accent);
            DrawSlider(Ctx, Rx + 24.0f, 404.0f, Rw - 48.0f, C1Lbl, C1Val, C1Unit, C1Norm, false, 2030u);

            DrawCard(Ctx, Rx, 516.0f, Rw, 152.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 546.0f, C2Title, Ctx.Palette.Accent);
            DrawSlider(Ctx, Rx + 24.0f, 584.0f, Rw - 48.0f, C2Lbl, C2Val, C2Unit, C2Norm, false, 2031u);

            DrawCard(Ctx, Rx, 684.0f, Rw, 134.0f, 22.0f);
            DrawCardTitle(Ctx, Rx + 24.0f, 714.0f, C3Title, Ctx.Palette.Accent);
            const std::string_view kOpts[2] = { Opt0, Opt1 };
            DrawSegmented(Ctx, Rx + 24.0f, 748.0f, 320.0f, 48.0f, kOpts, OptSel, 2032u);
        }
    }

    // Bottom footer bar matching ref_app_configurator_overview.png (y=900..964, Apply x=1690..1892)
    DrawText(Ctx, Rx, 932.0f, "Setup matches your car", 16.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawButton(Ctx, Rx + Rw - 338.0f, 900.0f, 126.0f, 64.0f, "Revert", ButtonVariant::Text, "undo", false, 2008u);
    DrawBox(Ctx, Rx + Rw - 202.0f, 900.0f, 202.0f, 64.0f, 32.0f, { 0.376f, 0.380f, 0.388f, 1.0f });
    DrawGlyph(Ctx, "check", Rx + Rw - 166.0f, 932.0f, 18.0f, { 0.08f, 0.08f, 0.09f, 1.0f });
    DrawText(Ctx, Rx + Rw - 88.0f, 932.0f, "Apply setup", 17.0f, { 0.08f, 0.08f, 0.09f, 1.0f }, FontWeight::Medium, TextAlign::Center);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      2. PAINT
//------------------------------------------------------------------------------------------------------------------------

void EncodeAppPaint(const UiContext& Ctx, const FrontierOsState& State)
{
    DrawBox(Ctx, 0.0f, 56.0f, 1920.0f, 936.0f, 0.0f, Ctx.Palette.AppBg);
    EncodeAppBar(Ctx, "Paint", "Controlled Integrator", true, 1005u);
    DrawButton(Ctx, 1742.0f, 78.0f, 142.0f, 54.0f, "Garage", ButtonVariant::Tonal, "folder", false, 2101u);

    // Left Column: Skin library (x=24..340) matching ref_app_paint_body.png
    DrawCard(Ctx, 24.0f, 152.0f, 316.0f, 820.0f);
    DrawGlyph(Ctx, "palette", 48.0f, 184.0f, 18.0f, Ctx.Palette.Text2);
    DrawText(Ctx, 70.0f, 184.0f, "Skin library", 17.0f, Ctx.Palette.Text, FontWeight::Medium);
    static constexpr std::string_view kLibTabs[4] = { "All", "Factory", "Owned", "Garage" };
    DrawSegmented(Ctx, 38.0f, 210.0f, 288.0f, 36.0f, kLibTabs, 0u, 2110u);
    DrawBox(Ctx, 38.0f, 258.0f, 288.0f, 38.0f, 19.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
    DrawText(Ctx, 56.0f, 277.0f, "Search skins", 14.0f, Ctx.Palette.Text3, FontWeight::Light);

    struct SkinRow { const char* Name; const char* Sub; RgbaColor Sw; };
    const SkinRow Skins[7] = {
        { "Mirage",   "Pearl · Twin stripe", { 0.85f, 0.87f, 0.90f, 1.0f } },
        { "Midnight", "Metallic · No livery",{ 0.14f, 0.24f, 0.56f, 1.0f } },
        { "Toxic",    "Gloss · Side stripe", { 0.65f, 0.88f, 0.18f, 1.0f } },
        { "Stealth",  "Matte · No livery",   { 0.14f, 0.15f, 0.18f, 1.0f } },
        { "Heritage", "Gloss · Dual racing", { 0.14f, 0.56f, 0.88f, 1.0f } },
        { "Sunburst", "Pearl · Fade",        { 0.98f, 0.72f, 0.18f, 1.0f } },
        { "Glacier",  "Metallic · Frost",    { 0.60f, 0.78f, 0.92f, 1.0f } },
    };
    for (uint32_t I = 0u; I < 7u; ++I)
    {
        const float Sy = 312.0f + static_cast<float>(I) * 82.0f;
        DrawBox(Ctx, 38.0f, Sy, 288.0f, 70.0f, 14.0f, Ctx.Palette.Surface, Ctx.Palette.Edge, 1.0f);
        DrawBox(Ctx, 48.0f, Sy + 12.0f, 52.0f, 44.0f, 8.0f, Skins[I].Sw);
        DrawText(Ctx, 112.0f, Sy + 24.0f, Skins[I].Name, 16.0f, Ctx.Palette.Text, FontWeight::Medium);
        DrawText(Ctx, 112.0f, Sy + 46.0f, Skins[I].Sub, 12.0f, Ctx.Palette.Text3, FontWeight::Light);
        Ctx.AddHit(38.0f, Sy, 288.0f, 70.0f, 2130u, static_cast<int32_t>(I));
    }

    // Center 3D viewport (x=370..1224) matching ref_app_paint_body.png
    DrawBox(Ctx, 370.0f, 152.0f, 854.0f, 820.0f, 28.0f, { 0.086f, 0.090f, 0.102f, 1.0f }, Ctx.Palette.Edge, 1.0f);
    DrawAtlasQuad(Ctx, 372.0f, 154.0f, 850.0f, 816.0f, Ctx.Atlas.QueryLiveViewportUv(), 26.0f);
    DrawBox(Ctx, 390.0f, 174.0f, 164.0f, 38.0f, 19.0f, { 0.0f, 0.0f, 0.0f, 0.48f }, Ctx.Palette.Line, 1.0f);
    DrawBox(Ctx, 394.0f, 178.0f, 76.0f, 30.0f, 15.0f, Ctx.Palette.Surface2);
    DrawText(Ctx, 432.0f, 193.0f, "Studio", 14.0f, Ctx.Palette.Text, FontWeight::Regular, TextAlign::Center);
    DrawText(Ctx, 512.0f, 193.0f, "Night", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
    DrawCameraPresetRow(Ctx, 828.0f, 174.0f, 2020u);
    DrawBox(Ctx, 390.0f, 224.0f, 92.0f, 36.0f, 18.0f, { 0.068f, 0.112f, 0.192f, 1.0f }, { 0.243f, 0.569f, 1.0f, 0.45f }, 1.2f);
    DrawGlyph(Ctx, "car", 412.0f, 242.0f, 16.0f, { 0.35f, 0.68f, 1.0f, 1.0f });
    DrawText(Ctx, 428.0f, 242.0f, "Body", 14.0f, { 0.35f, 0.68f, 1.0f, 1.0f }, FontWeight::Medium);

    // Right Column: 7 icon+label tabs + Colour HSV square + Hue bar + Swatches (x=1242..1896)
    DrawCard(Ctx, 1242.0f, 152.0f, 654.0f, 820.0f);
    static constexpr const char* kZoneLabels[7] = { "Body", "Roof", "Aero & trim", "Rims", "Calipers", "Window tint", "Livery" };
    static constexpr const char* kZoneGlyphs[7] = { "car", "layers", "wing", "tire", "target", "eye", "sparkle" };
    const float ZTabW = 630.0f / 7.0f;
    for (uint32_t I = 0u; I < 7u; ++I)
    {
        const float Zx = 1254.0f + static_cast<float>(I) * ZTabW;
        const bool On = (static_cast<uint32_t>(State.Paint.ActiveZone) == I);
        if (On) DrawBox(Ctx, Zx + 4.0f, 162.0f, ZTabW - 8.0f, 64.0f, 14.0f, { 0.24f, 0.57f, 1.0f, 0.14f });
        DrawGlyph(Ctx, kZoneGlyphs[I], Zx + 0.5f * ZTabW, 182.0f, 20.0f, On ? Ctx.Palette.Accent : Ctx.Palette.Text3);
        DrawText(Ctx, Zx + 0.5f * ZTabW, 210.0f, kZoneLabels[I], 12.0f, On ? Ctx.Palette.Accent : Ctx.Palette.Text3,
                 On ? FontWeight::Medium : FontWeight::Light, TextAlign::Center);
        Ctx.AddHit(Zx, 160.0f, ZTabW, 70.0f, 2120u, static_cast<int32_t>(I));
    }

    DrawBox(Ctx, 1254.0f, 326.0f, 630.0f, 478.0f, 22.0f, Ctx.Palette.Surface2, Ctx.Palette.Edge, 1.0f);
    DrawCardTitle(Ctx, 1270.0f, 354.0f, "Colour", Ctx.Palette.Accent);
    // Smooth 2D HSV Saturation/Value gradient matching ref_app_paint_body.png (y=378..586)
    for (uint32_t R = 0u; R < 24u; ++R)
    {
        const float V = 1.0f - static_cast<float>(R) / 23.0f;
        for (uint32_t C = 0u; C < 48u; ++C)
        {
            const float S = static_cast<float>(C) / 47.0f;
            const float Hr = 0.08f, Hg = 0.38f, Hb = 1.00f;
            const float Cr = V * ((1.0f - S) + S * Hr);
            const float Cg = V * ((1.0f - S) + S * Hg);
            const float Cb = V * ((1.0f - S) + S * Hb);
            DrawBox(Ctx, 1270.0f + static_cast<float>(C) * (598.0f / 48.0f), 378.0f + static_cast<float>(R) * (208.0f / 24.0f),
                    (598.0f / 48.0f) + 0.8f, (208.0f / 24.0f) + 0.8f, 0.0f, { Cr, Cg, Cb, 1.0f });
        }
    }
    DrawBox(Ctx, 1270.0f, 378.0f, 598.0f, 208.0f, 16.0f, { 0, 0, 0, 0 }, Ctx.Palette.Edge, 2.0f);
    DrawCircle(Ctx, 1296.0f, 404.0f, 13.0f, { 0.85f, 0.87f, 0.90f, 1.0f }, { 1, 1, 1, 1 }, 3.0f);

    // Rainbow Hue bar (y=606)
    static constexpr RgbaColor kHue[7] = {
        { 1.0f, 0.15f, 0.15f, 1.0f }, { 1.0f, 0.85f, 0.15f, 1.0f }, { 0.15f, 0.95f, 0.25f, 1.0f },
        { 0.15f, 0.85f, 0.98f, 1.0f }, { 0.15f, 0.35f, 1.0f, 1.0f }, { 0.85f, 0.15f, 1.0f, 1.0f }, { 1.0f, 0.15f, 0.45f, 1.0f }
    };
    DrawBox(Ctx, 1270.0f, 606.0f, 52.0f, 44.0f, 12.0f, State.Paint.Body.Color, Ctx.Palette.Edge, 1.0f);
    for (uint32_t H = 0u; H < 7u; ++H)
    {
        DrawBox(Ctx, 1336.0f + static_cast<float>(H) * 57.0f, 616.0f, 59.0f, 22.0f, (H == 0u || H == 6u) ? 11.0f : 0.0f, kHue[H]);
    }
    DrawCircle(Ctx, 1554.0f, 627.0f, 13.0f, { 1, 1, 1, 1 }, { 0.12f, 0.14f, 0.18f, 1.0f }, 3.0f);
    DrawBox(Ctx, 1744.0f, 606.0f, 124.0f, 44.0f, 14.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
    DrawText(Ctx, 1806.0f, 628.0f, "#D8DDE3", 15.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);

    // 2x10 Swatches (y=694, 754 matching ref_app_paint_body.png)
    static constexpr RgbaColor kSwatches[20] = {
        { 0.95f, 0.96f, 0.98f, 1.0f }, { 0.72f, 0.75f, 0.79f, 1.0f }, { 0.42f, 0.45f, 0.49f, 1.0f }, { 0.22f, 0.24f, 0.27f, 1.0f }, { 0.08f, 0.09f, 0.11f, 1.0f },
        { 0.92f, 0.18f, 0.28f, 1.0f }, { 0.68f, 0.14f, 0.20f, 1.0f }, { 0.98f, 0.44f, 0.14f, 1.0f }, { 0.98f, 0.68f, 0.14f, 1.0f }, { 0.98f, 0.88f, 0.28f, 1.0f },
        { 0.64f, 0.88f, 0.16f, 1.0f }, { 0.28f, 0.86f, 0.56f, 1.0f }, { 0.14f, 0.66f, 0.42f, 1.0f }, { 0.22f, 0.72f, 0.96f, 1.0f }, { 0.14f, 0.44f, 0.94f, 1.0f },
        { 0.14f, 0.22f, 0.56f, 1.0f }, { 0.56f, 0.42f, 0.96f, 1.0f }, { 0.86f, 0.34f, 0.72f, 1.0f }, { 0.52f, 0.34f, 0.22f, 1.0f }, { 0.76f, 0.62f, 0.42f, 1.0f },
    };
    for (uint32_t I = 0u; I < 20u; ++I)
    {
        const float Sx = 1296.0f + static_cast<float>(I % 10u) * 60.0f;
        const float Sy = 694.0f + static_cast<float>(I / 10u) * 58.0f;
        DrawCircle(Ctx, Sx, Sy, 22.0f, kSwatches[I], Ctx.Palette.Edge, 2.0f);
        Ctx.AddHit(Sx - 26.0f, Sy - 26.0f, 52.0f, 52.0f, 2130u, static_cast<int32_t>(I));
    }

    DrawText(Ctx, 1266.0f, 926.0f, "Paint matches your car · 1,250 PGM", 15.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawButton(Ctx, 1554.0f, 902.0f, 120.0f, 48.0f, "Revert", ButtonVariant::Text, "undo", false, 2008u);
    DrawBox(Ctx, 1690.0f, 902.0f, 182.0f, 48.0f, 24.0f, Ctx.Palette.Surface2, Ctx.Palette.Edge, 1.0f);
    DrawText(Ctx, 1781.0f, 926.0f, "Apply paint", 15.0f, Ctx.Palette.Text3, FontWeight::Medium, TextAlign::Center);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    3. LIGHTING
//------------------------------------------------------------------------------------------------------------------------

void EncodeAppLighting(const UiContext& Ctx, const FrontierOsState& State)
{
    DrawBox(Ctx, 0.0f, 56.0f, 1920.0f, 936.0f, 0.0f, Ctx.Palette.AppBg);
    EncodeAppBar(Ctx, "Lighting", "Exterior and interior lights", true, 1005u);
    DrawBox(Ctx, 1424.0f, 84.0f, 250.0f, 44.0f, 22.0f, Ctx.Palette.Surface, Ctx.Palette.Edge, 1.0f);
    DrawBox(Ctx, 1428.0f, 88.0f, 120.0f, 36.0f, 18.0f, Ctx.Palette.Surface2);
    DrawGlyph(Ctx, "bulb", 1452.0f, 106.0f, 16.0f, Ctx.Palette.Text);
    DrawText(Ctx, 1498.0f, 106.0f, "Exterior", 14.0f, Ctx.Palette.Text, FontWeight::Regular, TextAlign::Center);
    DrawGlyph(Ctx, "sun", 1574.0f, 106.0f, 16.0f, Ctx.Palette.Text3);
    DrawText(Ctx, 1618.0f, 106.0f, "Interior", 14.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
    DrawButton(Ctx, 1748.0f, 84.0f, 124.0f, 44.0f, "Reset", ButtonVariant::Text, "refresh", true, 2201u);

    // Left 3D Night Preview viewport (x=24..1028) matching ref_app_lighting.png
    DrawBox(Ctx, 24.0f, 152.0f, 1004.0f, 820.0f, 28.0f, { 0.03f, 0.035f, 0.05f, 1.0f }, Ctx.Palette.Edge, 1.0f);
    DrawAtlasQuad(Ctx, 26.0f, 154.0f, 1000.0f, 816.0f, Ctx.Atlas.QueryLiveViewportUv(), 26.0f);
    DrawChip(Ctx, 48.0f, 174.0f, 34.0f, "Night preview · 4 of 7 on", false);
    DrawCameraPresetRow(Ctx, 706.0f, 174.0f, 2020u, 2u);

    static constexpr const char* kSceneBtns[6] = { "Night drive", "Track", "Lounge", "Show", "Stealth", "Welcome" };
    static constexpr const char* kSceneG[6] = { "moon", "flag", "sparkle", "sun", "eye", "play" };
    for (uint32_t I = 0u; I < 6u; ++I)
    {
        const float Bx = 286.0f + static_cast<float>(I) * 96.0f;
        DrawCircle(Ctx, Bx, 886.0f, 28.0f, Ctx.Palette.Surface2, Ctx.Palette.Edge, 1.0f);
        DrawGlyph(Ctx, kSceneG[I], Bx, 886.0f, 20.0f, Ctx.Palette.Text);
        DrawText(Ctx, Bx, 932.0f, kSceneBtns[I], 12.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
    }

    // Middle zone selector stack (x=1042..1314) matching ref_app_lighting.png (stride=94px, h=84px)
    struct ZoneRow { const char* Title; const char* Sub; const char* Glyph; RgbaColor Glow; };
    const ZoneRow Zones[7] = {
        { "Headlights",       "Auto · 5600 K",      "bulb",    { 0.72f, 0.84f, 1.00f, 1.0f } },
        { "Daytime lights",   "Solid",              "sun",     { 0.90f, 0.94f, 1.00f, 1.0f } },
        { "Tail & brake",     "70% · brake 100%",   "flag",    { 0.96f, 0.28f, 0.34f, 1.0f } },
        { "Indicators",       "Sequential",         "chevRight",{ 0.98f, 0.68f, 0.20f, 1.0f } },
        { "Fog lights",       "Off",                "moon",    Ctx.Palette.Text3 },
        { "Underglow",        "Off",                "sparkle", Ctx.Palette.Text3 },
        { "Puddle & welcome", "Logo · welcome",     "eye",     { 0.72f, 0.84f, 1.00f, 1.0f } },
    };
    for (uint32_t I = 0u; I < 7u; ++I)
    {
        const float Zy = 152.0f + static_cast<float>(I) * 94.0f;
        const bool Sel = (I == 0u);
        DrawBox(Ctx, 1042.0f, Zy, 272.0f, 84.0f, 22.0f, Sel ? Ctx.Palette.Surface2 : Ctx.Palette.Surface, Sel ? Ctx.Palette.Text2 : Ctx.Palette.Edge, 1.0f);
        DrawCircle(Ctx, 1078.0f, Zy + 42.0f, 18.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
        DrawGlyph(Ctx, Zones[I].Glyph, 1078.0f, Zy + 42.0f, 16.0f, Zones[I].Glow);
        DrawText(Ctx, 1110.0f, Zy + 32.0f, Zones[I].Title, 15.0f, Ctx.Palette.Text, FontWeight::Medium);
        DrawText(Ctx, 1110.0f, Zy + 56.0f, Zones[I].Sub, 12.5f, Ctx.Palette.Text3, FontWeight::Light);
    }

    // Right Headlights Inspector split into 2 cards matching ref_app_lighting.png
    DrawCard(Ctx, 1332.0f, 152.0f, 558.0f, 264.0f);
    const RgbaColor Cream { 0.96f, 0.91f, 0.85f, 1.0f };
    DrawArc(Ctx, 1458.0f, 284.0f, 88.0f, 135.0f, 405.0f, 10.0f, Cream);
    DrawBigNum(Ctx, 1458.0f, 274.0f, "100", {}, "%", 44.0f, TextAlign::Center);
    DrawText(Ctx, 1458.0f, 316.0f, "Brightness", 13.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);

    DrawText(Ctx, 1592.0f, 202.0f, "Headlights", 22.0f, Ctx.Palette.Text, FontWeight::Medium);
    DrawText(Ctx, 1592.0f, 232.0f, "Matrix LED main beams with auto", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1592.0f, 250.0f, "high beam, cornering light.", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1592.0f, 368.0f, "On", 15.0f, Ctx.Palette.Text, FontWeight::Medium);
    DrawCircle(Ctx, 1818.0f, 368.0f, 44.0f, Cream);
    DrawGlyph(Ctx, "power", 1818.0f, 368.0f, 26.0f, { 0.08f, 0.08f, 0.09f, 1.0f });

    DrawCard(Ctx, 1332.0f, 434.0f, 558.0f, 538.0f);
    static constexpr std::string_view kBeamModes[3] = { "Auto", "Low", "High" };
    DrawText(Ctx, 1356.0f, 466.0f, "Beam", 14.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawSegmented(Ctx, 1356.0f, 490.0f, 510.0f, 44.0f, kBeamModes, 0u, 2220u);

    DrawText(Ctx, 1356.0f, 566.0f, "Colour temperature", 14.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawBox(Ctx, 1356.0f, 594.0f, 88.0f, 48.0f, 14.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
    DrawText(Ctx, 1400.0f, 618.0f, "5600", 16.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
    DrawText(Ctx, 1462.0f, 618.0f, "K", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawBox(Ctx, 1492.0f, 594.0f, 374.0f, 48.0f, 24.0f, Ctx.Palette.Surface2);
    DrawCircle(Ctx, 1732.0f, 618.0f, 21.0f, Ctx.Palette.Text);

    DrawText(Ctx, 1356.0f, 672.0f, "Beam levelling", 14.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawBox(Ctx, 1356.0f, 700.0f, 88.0f, 48.0f, 14.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
    DrawText(Ctx, 1400.0f, 724.0f, "0", 16.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
    DrawBox(Ctx, 1464.0f, 700.0f, 402.0f, 48.0f, 24.0f, Ctx.Palette.Surface2);
    DrawCircle(Ctx, 1664.0f, 724.0f, 21.0f, Ctx.Palette.Text);

    DrawRow(Ctx, 1344.0f, 782.0f, 534.0f, 72.0f, {}, "Auto high beam", "Dips for oncoming traffic");
    DrawToggle(Ctx, 1784.0f, 796.0f, State.Lighting.DrlSignature, 2223u);
    DrawRow(Ctx, 1344.0f, 864.0f, 534.0f, 72.0f, {}, "Cornering light", "Lights the inside of turns");
    DrawToggle(Ctx, 1784.0f, 878.0f, State.Lighting.TailLights, 2224u);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    4. TELEMETRY
//------------------------------------------------------------------------------------------------------------------------

void EncodeAppTelemetry(const UiContext& Ctx, const FrontierOsState& State, const VehicleInstrumentReading& Reading)
{
    DrawBox(Ctx, 0.0f, 56.0f, 1920.0f, 936.0f, 0.0f, Ctx.Palette.AppBg);
    EncodeAppBar(Ctx, "Telemetry", "Controlled Integrator", true, 1005u);
    DrawButton(Ctx, 1712.0f, 78.0f, 172.0f, 54.0f, "Test drive", ButtonVariant::Filled, "play", false, 2301u);

    // Left Card: Tyres & Temps (x=28..468, y=164..948) matching ref_app_telemetry.png
    DrawCard(Ctx, 28.0f, 164.0f, 440.0f, 784.0f);
    DrawCardTitle(Ctx, 54.0f, 196.0f, "Tyres", Ctx.Palette.Accent);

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

    // Sculpted top-down car silhouette matching ref_app_telemetry.png (x=179..316, y=407..742)
    DrawBox(Ctx, 179.0f, 446.0f, 16.0f, 58.0f, 6.0f, Ctx.Palette.Accent);
    DrawBox(Ctx, 300.0f, 446.0f, 16.0f, 58.0f, 6.0f, Ctx.Palette.Accent);
    DrawBox(Ctx, 179.0f, 622.0f, 16.0f, 62.0f, 6.0f, Ctx.Palette.Accent);
    DrawBox(Ctx, 300.0f, 622.0f, 16.0f, 62.0f, 6.0f, Ctx.Palette.Accent);
    DrawBox(Ctx, 191.0f, 407.0f, 114.0f, 326.0f, 20.0f, { 0.84f, 0.86f, 0.89f, 1.0f }, Ctx.Palette.Line2, 1.0f);
    DrawBox(Ctx, 211.0f, 434.0f, 74.0f, 44.0f, 6.0f, { 0.72f, 0.75f, 0.80f, 1.0f });
    DrawBox(Ctx, 196.0f, 486.0f, 104.0f, 182.0f, 12.0f, { 0.08f, 0.10f, 0.13f, 1.0f });
    DrawBox(Ctx, 216.0f, 534.0f, 64.0f, 48.0f, 8.0f, { 0.21f, 0.23f, 0.27f, 1.0f });
    DrawBox(Ctx, 196.0f, 668.0f, 104.0f, 56.0f, 8.0f, { 0.56f, 0.59f, 0.63f, 1.0f });
    DrawBox(Ctx, 198.0f, 722.0f, 100.0f, 12.0f, 3.0f, { 0.12f, 0.13f, 0.16f, 1.0f });
    DrawBox(Ctx, 204.0f, 736.0f, 88.0f, 5.0f, 2.0f, { 1.0f, 0.20f, 0.28f, 0.95f });
    DrawText(Ctx, 54.0f, 940.0f, "·  Tyres below working temperature", 14.0f, Ctx.Palette.Text3, FontWeight::Light);

    // Center Card: Speedometer + Compass + Throttle/Brake + RPM (x=486..1474, y=168..968)
    DrawCard(Ctx, 486.0f, 168.0f, 988.0f, 800.0f);
    DrawText(Ctx, 560.0f, 355.0f, "Throttle 0%", 15.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1416.0f, 355.0f, "Brake 0%", 15.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Right);

    // _pedalArc matching telemetry.js (Cy=634, R=336, a0=-155..a1=-25, 52 ticks + 3 thin arcs)
    constexpr float ArcCx = 980.0f, ArcCy = 634.0f, ArcR = 336.0f;
    DrawArc(Ctx, ArcCx, ArcCy, 250.0f, -180.0f, 0.0f, 1.4f, Ctx.Palette.Tick2);
    DrawArc(Ctx, ArcCx, ArcCy, 190.0f, -180.0f, 0.0f, 1.2f, Ctx.Palette.Tick2);
    DrawArc(Ctx, ArcCx, ArcCy, 130.0f, -180.0f, 0.0f, 1.2f, Ctx.Palette.Tick2);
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
    DrawText(Ctx, 980.0f, 456.0f, SpdStr, 168.0f, Ctx.Palette.Text, FontWeight::ExtraLight, TextAlign::Center);
    DrawText(Ctx, 980.0f, 513.0f, "km/h", 18.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
    DrawBox(Ctx, 948.0f, 534.0f, 64.0f, 52.0f, 16.0f, Ctx.Palette.Inset, Ctx.Palette.Line, 1.0f);
    DrawText(Ctx, 980.0f, 560.0f, "P", 28.0f, Ctx.Palette.Accent2, FontWeight::Medium, TextAlign::Center);

    // Bottom tapes row matching telemetry.js
    DrawLinearTape(Ctx, 514.0f, 834.0f, 212.0f, 44.0f, 0.0f, 300.0f, 0.0f, 15u, 1.1f);
    DrawText(Ctx, 742.0f, 858.0f, "000", 36.0f, Ctx.Palette.Text, FontWeight::Medium);
    DrawText(Ctx, 742.0f, 882.0f, "km/h", 14.0f, Ctx.Palette.Text3, FontWeight::Light);

    DrawText(Ctx, 980.0f, 812.0f, "90° E", 24.0f, Ctx.Palette.Text, FontWeight::Regular, TextAlign::Center);
    DrawLinearTape(Ctx, 830.0f, 836.0f, 300.0f, 44.0f, 60.0f, 120.0f, 60.0f, 12u, 1.1f);
    DrawBox(Ctx, 973.0f, 864.0f, 14.0f, 12.0f, 2.0f, Ctx.Palette.Accent);

    DrawText(Ctx, 1158.0f, 858.0f, "820", 36.0f, Ctx.Palette.Text, FontWeight::Medium);
    DrawText(Ctx, 1158.0f, 882.0f, "rpm", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawLinearTape(Ctx, 1258.0f, 834.0f, 188.0f, 44.0f, 0.0f, 9.0f, 0.82f, 14u, 1.1f);

    DrawText(Ctx, 556.0f, 934.0f, "Parked · 82% · 376 km · 24°C", 16.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawText(Ctx, 1420.0f, 934.0f, "AWD · Auto 7", 16.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Right);

    // Right Column: G-force & Pitch/Roll (x=1492..1892, w=400)
    DrawCard(Ctx, 1492.0f, 168.0f, 400.0f, 391.0f);
    DrawCardTitle(Ctx, 1518.0f, 196.0f, "G-force", Ctx.Palette.Accent);
    DrawGForcePlot(Ctx, 1651.0f, 380.0f, 192.0f, Reading.LateralG, Reading.LongitudinalG);
    DrawText(Ctx, 1780.0f, 294.0f, "Combined", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawBigNum(Ctx, 1780.0f, 338.0f, "0.00", {}, "g", 44.0f);
    DrawText(Ctx, 1780.0f, 384.0f, "Peak lateral", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1780.0f, 404.0f, "0.00", 14.0f, Ctx.Palette.Text2, FontWeight::Regular);
    DrawText(Ctx, 1780.0f, 430.0f, "Peak accel", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1780.0f, 450.0f, "0.00", 14.0f, Ctx.Palette.Text2, FontWeight::Regular);
    DrawText(Ctx, 1780.0f, 476.0f, "Peak brake", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1780.0f, 496.0f, "0.00", 14.0f, Ctx.Palette.Text2, FontWeight::Regular);

    DrawCard(Ctx, 1492.0f, 577.0f, 400.0f, 391.0f);
    DrawCardTitle(Ctx, 1518.0f, 606.0f, "Pitch & roll", Ctx.Palette.Accent);
    DrawInclinometer(Ctx, 1598.0f, 756.0f, 176.0f, 0.0f, true);
    DrawInclinometer(Ctx, 1786.0f, 756.0f, 176.0f, 0.0f, false);
    DrawText(Ctx, 1554.0f, 896.0f, "Pitch", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawBigNum(Ctx, 1604.0f, 896.0f, "0.0", {}, "°", 34.0f);
    DrawText(Ctx, 1742.0f, 896.0f, "Roll", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawBigNum(Ctx, 1790.0f, 896.0f, "0.0", {}, "°", 34.0f);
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
    static constexpr const char* kDescLines[5][2] = {
        { "Matte obsidian single sport dial with floating coral", "perimeter needle, curved flank bars, 3-ring G-Meter." },
        { "Track-focused curved hockey-stick RPM ramp with", "blazing frontier cursor bar, crimson digital RPM box." },
        { "Horological watch-case medallion featuring sapphire-", "to-champagne-gold guilloché filigree and ivory numerals." },
        { "Chamfered midnight-cobalt binnacle with dual 0–180", "km/h and 0–9000 RPM radar-fan dials and ISO telltales." },
        { "Machined gunmetal-titanium 0–10,000 RPM central", "tachometer with glowing bezel pips and 4 fluid wings." },
    };
    static constexpr const char* kPrices[5] = { "In use", "540 EPC", "1,600 EPC", "420 EPC", "2,200 EPC" };
    static constexpr const char* kMoods[5]  = { "Track day", "Time attack", "Grand luxe", "Daily", "Grand tourer" };
    static constexpr const char* kTach[5]   = { "0–8.5K rpm", "0–8.5K rpm", "0–8.5K rpm", "0–9K rpm", "0–10K rpm" };
    const uint32_t Idx = std::min<uint32_t>(State.SelectedClusterIdx, 4u);
    const bool Owned = (Idx == 0u);

    // Left hero card (x=24..1400, y=168..707) matching exact REF transitions [168..707, canvas 263..688]
    DrawCard(Ctx, 24.0f, 168.0f, 1376.0f, 539.0f);
    char NumIdx[16];
    std::snprintf(NumIdx, sizeof(NumIdx), "0%u", Idx + 1u);
    DrawText(Ctx, 50.0f, 206.0f, NumIdx, 36.0f, { 1.0f, 0.42f, 0.24f, 1.0f }, FontWeight::ExtraLight);
    DrawText(Ctx, 102.0f, 210.0f, "/ 05", 15.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 148.0f, 206.0f, kNames[Idx], 23.0f, Ctx.Palette.Text, FontWeight::Regular);
    DrawChip(Ctx, (Idx == 0u) ? 404.0f : 448.0f, 188.0f, 36.0f, Owned ? "In use" : "Preview", false, Owned ? "check" : "eye");

    static constexpr std::string_view kModes[3] = { "Live", "Sweep", "Idle" };
    DrawSegmented(Ctx, 916.0f, 184.0f, 290.0f, 44.0f, kModes, State.ClusterStartupSweep ? 1u : 0u, 2401u);
    DrawButton(Ctx, 1220.0f, 184.0f, 148.0f, 44.0f, "Start-up", ButtonVariant::Tonal, "refresh", false, 2402u);

    // Crisp vector cluster canvas (x=50..1372, y=263..688) matching exact REF coords
    const RgbaColor AccentCol = (Idx == 3u) ? RgbaColor { 0.26f, 0.56f, 1.0f, 1.0f }
                              : (Idx == 2u) ? RgbaColor { 0.90f, 0.72f, 0.36f, 1.0f }
                              : (Idx == 4u) ? RgbaColor { 0.32f, 0.80f, 0.95f, 1.0f }
                                            : RgbaColor { 1.0f, 0.34f, 0.22f, 1.0f };
    DrawBox(Ctx, 50.0f, 263.0f, 1322.0f, 425.0f, 20.0f, { 0.043f, 0.047f, 0.059f, 1.0f }, Ctx.Palette.Edge, 1.0f);
    DrawBox(Ctx, 80.0f, 686.0f, 1262.0f, 2.0f, 1.0f, { AccentCol.Red, AccentCol.Green, AccentCol.Blue, 0.55f });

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
        // Sport Chrono & G-Meter sweep vector dial matching exact REF dial (cx=452, cy=496)
        constexpr float DialCx = 452.0f, DialCy = 496.0f;
        DrawCircle(Ctx, DialCx, DialCy, 198.0f, { 0.036f, 0.040f, 0.048f, 0.95f }, { 1.0f, 1.0f, 1.0f, 0.14f }, 1.5f);
        DrawCircle(Ctx, DialCx, DialCy, 142.0f, { 0.032f, 0.036f, 0.044f, 0.95f }, { 1.0f, 1.0f, 1.0f, 0.26f }, 2.0f);
        DrawArc(Ctx, DialCx, DialCy, 170.0f, 120.0f, 160.0f, 18.0f, { 0.34f, 0.42f, 0.52f, 0.65f });
        DrawLine(Ctx, DialCx - 98.0f, DialCy + 98.0f, DialCx - 134.0f, DialCy + 134.0f, 5.0f, { 1.0f, 0.28f, 0.18f, 1.0f });
        DrawText(Ctx, DialCx, DialCy - 96.0f, "SPORT", 18.0f, { 1.0f, 0.34f, 0.22f, 1.0f }, FontWeight::SemiBold, TextAlign::Center);
        const char* SpdLabel = State.CockpitDisplayTab ? "3" : (Idx == 0u ? "1" : (Idx == 3u ? "2" : "3"));
        DrawText(Ctx, DialCx, DialCy - 6.0f, SpdLabel, 124.0f, Ctx.Palette.Text, FontWeight::Bold, TextAlign::Center);
        DrawText(Ctx, DialCx, DialCy + 64.0f, "km/h", 17.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
        DrawText(Ctx, DialCx - 28.0f, DialCy + 118.0f, State.CockpitDisplayTab ? "N" : "R", 20.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
        DrawText(Ctx, DialCx, DialCy + 116.0f, State.CockpitDisplayTab ? "1" : "N", 28.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
        DrawText(Ctx, DialCx + 28.0f, DialCy + 118.0f, State.CockpitDisplayTab ? "2" : "1", 20.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);

        // Left coolant arc + right fuel arc
        DrawArc(Ctx, 232.0f, 496.0f, 108.0f, 145.0f, 215.0f, 5.0f, Ctx.Palette.Text);
        DrawText(Ctx, 178.0f, 496.0f, "88°C", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
        DrawArc(Ctx, 578.0f, 496.0f, 108.0f, -45.0f, 45.0f, 5.0f, Ctx.Palette.Text);
        DrawGlyph(Ctx, "fuel", 634.0f, 490.0f, 22.0f, Ctx.Palette.Text3);
        DrawText(Ctx, 634.0f, 518.0f, "82%", 13.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
    }

    if (Idx != 2u)
    {
        // Right G-Meter matching exact REF (Gcx=1060, Gcy=505)
        constexpr float Gcx = 1060.0f, Gcy = 505.0f;
        DrawText(Ctx, 868.0f, 354.0f, "G METER", 26.0f, Ctx.Palette.Text, FontWeight::Regular);
        for (float R : { 104.0f, 68.0f, 34.0f })
            DrawCircle(Ctx, Gcx, Gcy, R, { 0, 0, 0, 0 }, { 1, 1, 1, 0.14f }, 1.2f);
        DrawLine(Ctx, Gcx - 122.0f, Gcy, Gcx + 122.0f, Gcy, 1.0f, { 1, 1, 1, 0.12f });
        DrawLine(Ctx, Gcx, Gcy - 122.0f, Gcx, Gcy + 122.0f, 1.0f, { 1, 1, 1, 0.12f });
        DrawCircle(Ctx, Gcx + 22.0f, Gcy - 22.0f, 15.0f, { 1.0f, 0.34f, 0.22f, 0.35f });
        DrawCircle(Ctx, Gcx + 22.0f, Gcy - 22.0f, 9.0f, { 1.0f, 0.34f, 0.22f, 1.0f });
        DrawText(Ctx, Gcx, 372.0f, "0.0", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
        DrawText(Ctx, 916.0f, Gcy, "0.0", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Right);
        DrawText(Ctx, 1190.0f, Gcy, (Idx == 1u) ? "0.7" : "0.2", 14.0f, Ctx.Palette.Text2, FontWeight::Light);
        DrawText(Ctx, Gcx, 624.0f, "0.5", 14.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
        DrawText(Ctx, 1004.0f, 658.0f, "MAX", 15.0f, { 1.0f, 0.24f, 0.22f, 1.0f }, FontWeight::SemiBold);
        DrawText(Ctx, 1052.0f, 658.0f, "0.52 G", 24.0f, Ctx.Palette.Text, FontWeight::Medium);
    }

    // Dual circular energy pods flanking bottom corners matching REF (cx=137, cy=626 & cx=1298, cy=636)
    DrawCircle(Ctx, 137.0f, 626.0f, 54.0f, { 0.06f, 0.07f, 0.09f, 0.96f }, { 1.0f, 1.0f, 1.0f, 0.14f }, 1.5f);
    DrawArc(Ctx, 137.0f, 626.0f, 44.0f, 135.0f, 345.0f, 6.0f, { 1.0f, 0.42f, 0.24f, 1.0f });
    DrawText(Ctx, 137.0f, 620.0f, "82", 22.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
    DrawText(Ctx, 137.0f, 642.0f, "80.4 kWh", 9.5f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);

    DrawCircle(Ctx, 1298.0f, 634.0f, 54.0f, { 0.06f, 0.07f, 0.09f, 0.96f }, { 1.0f, 1.0f, 1.0f, 0.14f }, 1.5f);
    DrawArc(Ctx, 1298.0f, 634.0f, 44.0f, 135.0f, 325.0f, 6.0f, { 1.0f, 0.42f, 0.24f, 1.0f });
    DrawText(Ctx, 1284.0f, 622.0f, "376", 20.0f, { 1.0f, 0.48f, 0.26f, 1.0f }, FontWeight::Medium, TextAlign::Center);
    DrawText(Ctx, 1284.0f, 644.0f, "46 km trip", 9.5f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);

    // Bottom 5 cluster thumbnails under left hero (x=24..1400, y=736..918) matching exact REF coords
    constexpr float Tw = 262.0f, Gap = 16.5f;
    for (uint32_t I = 0u; I < 5u; ++I)
    {
        const float X = 24.0f + static_cast<float>(I) * (Tw + Gap);
        const bool Sel = (I == Idx);
        const RgbaColor SelCol = (I == 3u) ? RgbaColor { 0.26f, 0.56f, 1.0f, 1.0f }
                               : (I == 2u) ? RgbaColor { 0.90f, 0.72f, 0.36f, 1.0f }
                               : (I == 4u) ? RgbaColor { 0.32f, 0.80f, 0.95f, 1.0f }
                                           : RgbaColor { 1.0f, 0.42f, 0.24f, 1.0f };
        DrawBox(Ctx, X, 736.0f, Tw, 182.0f, 20.0f, Ctx.Palette.Surface, Sel ? SelCol : Ctx.Palette.Edge, Sel ? 2.5f : 1.0f);
        DrawAtlasQuad(Ctx, X + 10.0f, 745.0f, Tw - 20.0f, 104.0f, Ctx.Atlas.QueryClusterThumbUv(I), 12.0f);
        char ShortIdx[8];
        std::snprintf(ShortIdx, sizeof(ShortIdx), "0%u", I + 1u);
        DrawText(Ctx, X + 14.0f, 868.0f, ShortIdx, 12.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, X + Tw - 14.0f, 868.0f, kPrices[I], 12.5f, (I == 0u) ? Ctx.Palette.Ok : Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Right);
        DrawText(Ctx, X + 14.0f, 892.0f, kThumbNames[I], 14.5f, Ctx.Palette.Text, FontWeight::Medium);
        Ctx.AddHit(X, 736.0f, Tw, 182.0f, 2410u, static_cast<int32_t>(I));
    }

    // Right column (x=1422..1892, y=168..960) matching exact REF height & Buy btn y=834..893
    DrawCard(Ctx, 1422.0f, 168.0f, 470.0f, 792.0f);
    static constexpr std::string_view kRightTabs[2] = { "Design", "Display" };
    DrawSegmented(Ctx, 1446.0f, 192.0f, 422.0f, 48.0f, kRightTabs, State.CockpitDisplayTab ? 1u : 0u, 2403u);

    if (!State.CockpitDisplayTab)
    {
        DrawText(Ctx, 1446.0f, 268.0f, kNames[Idx], 15.5f, Ctx.Palette.Text2, FontWeight::Medium);
        DrawText(Ctx, 1446.0f, 300.0f, kDescLines[Idx][0], 13.5f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, 1446.0f, 322.0f, kDescLines[Idx][1], 13.5f, Ctx.Palette.Text3, FontWeight::Light);
        DrawChip(Ctx, 1446.0f, 356.0f, 32.0f, "Sport dial", false);
        DrawChip(Ctx, 1554.0f, 356.0f, 32.0f, "G-meter", false);
        DrawChip(Ctx, 1662.0f, 356.0f, 32.0f, "Flank bars", false);

        DrawBox(Ctx, 1446.0f, 408.0f, 132.0f, 74.0f, 16.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
        DrawText(Ctx, 1462.0f, 432.0f, "Tach", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, 1462.0f, 458.0f, kTach[Idx], 15.0f, Ctx.Palette.Text, FontWeight::Medium);
        DrawBox(Ctx, 1592.0f, 408.0f, 132.0f, 74.0f, 16.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
        DrawText(Ctx, 1608.0f, 432.0f, "Mood", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, 1608.0f, 458.0f, kMoods[Idx], 15.0f, Ctx.Palette.Text, FontWeight::Medium);
        DrawBox(Ctx, 1738.0f, 408.0f, 132.0f, 74.0f, 16.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
        DrawText(Ctx, 1754.0f, 432.0f, "Price", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, 1754.0f, 458.0f, Owned ? "Included" : kPrices[Idx], 15.0f, Owned ? Ctx.Palette.Ok : Ctx.Palette.Text, FontWeight::Medium);

        char BuyStr[32];
        std::snprintf(BuyStr, sizeof(BuyStr), "Buy · %s", kPrices[Idx]);
        DrawButton(Ctx, 1446.0f, 834.0f, 422.0f, 59.0f,
                   Owned ? "Your cluster" : BuyStr,
                   Owned ? ButtonVariant::Tonal : ButtonVariant::Filled,
                   Owned ? "check" : "lock", false, 2404u);
        DrawText(Ctx, 1446.0f, 922.0f, "Collection", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawText(Ctx, 1868.0f, 922.0f, "1 / 5", 14.0f, Ctx.Palette.Text2, FontWeight::Regular, TextAlign::Right);
        DrawBox(Ctx, 1446.0f, 940.0f, 422.0f, 3.0f, 1.5f, Ctx.Palette.Surface3);
        DrawBox(Ctx, 1446.0f, 940.0f, 84.0f, 3.0f, 1.5f, AccentCol);
    }
    else
    {
        DrawText(Ctx, 1446.0f, 284.0f, "DRIVE MODE", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawRow(Ctx, 1446.0f, 302.0f, 422.0f, 68.0f, {}, "Follow Tune", "Use gearbox shift mode set in Tune");
        DrawToggle(Ctx, 1782.0f, 314.0f, true, 2420u);
        static constexpr std::string_view kDriveModes[4] = { "Comfort", "Sport", "Track", "Drift" };
        DrawSegmented(Ctx, 1446.0f, 382.0f, 422.0f, 46.0f, kDriveModes, 1u, 2421u);

        DrawText(Ctx, 1446.0f, 460.0f, "START-UP", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawRow(Ctx, 1446.0f, 478.0f, 422.0f, 68.0f, {}, "Start-up animation", "Play dial needle sweep on ignition");
        DrawToggle(Ctx, 1782.0f, 490.0f, State.ClusterStartupSweep, 2401u);
        DrawButton(Ctx, 1446.0f, 556.0f, 200.0f, 44.0f, "Replay start-up", ButtonVariant::Tonal, "refresh", true, 2402u);

        DrawText(Ctx, 1446.0f, 630.0f, "BRIGHTNESS", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawSlider(Ctx, 1446.0f, 650.0f, 422.0f, "Cluster brightness", "100", "%", 1.0f, false, 2422u);

        DrawText(Ctx, 1446.0f, 772.0f, "ENERGY GAUGES", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
        DrawRow(Ctx, 1446.0f, 790.0f, 422.0f, 68.0f, {}, "Show energy pods", "Battery pods flank the dial");
        DrawToggle(Ctx, 1782.0f, 802.0f, true, 2423u);
        DrawRow(Ctx, 1446.0f, 878.0f, 422.0f, 56.0f, {}, "Left pod", {}, "Level");
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                      6. ENERGY
//------------------------------------------------------------------------------------------------------------------------

void EncodeAppEnergy(const UiContext& Ctx, const FrontierOsState& State, const VehicleInstrumentReading&)
{
    DrawBox(Ctx, 0.0f, 56.0f, 1920.0f, 936.0f, 0.0f, Ctx.Palette.AppBg);
    EncodeAppBar(Ctx, "Energy", "Battery electric · Controlled Integrator", true, 1005u);
    DrawBox(Ctx, 868.0f, 64.0f, 184.0f, 36.0f, 18.0f, Ctx.Palette.Surface2, Ctx.Palette.Edge, 1.0f);
    DrawGlyph(Ctx, "mic", 894.0f, 82.0f, 16.0f, Ctx.Palette.Ok);
    DrawText(Ctx, 912.0f, 82.0f, "NightOwl", 15.0f, Ctx.Palette.Text, FontWeight::Regular);

    DrawBox(Ctx, 1720.0f, 84.0f, 168.0f, 42.0f, 21.0f, Ctx.Palette.Surface, Ctx.Palette.Edge, 1.0f);
    DrawCircle(Ctx, 1744.0f, 105.0f, 13.0f, { 0.14f, 0.78f, 0.44f, 1.0f });
    DrawGlyph(Ctx, "bolt", 1744.0f, 105.0f, 14.0f, { 0.04f, 0.08f, 0.05f, 1.0f });
    DrawText(Ctx, 1766.0f, 105.0f, "860.00 VLT", 15.0f, Ctx.Palette.Text, FontWeight::Medium);

    // Top-left Powertrain Hero Card (x=28..1304, y=132..618) matching ref_app_energy.png
    DrawCard(Ctx, 28.0f, 132.0f, 1276.0f, 486.0f);
    DrawBox(Ctx, 58.0f, 176.0f, 744.0f, 392.0f, 20.0f, { 0.088f, 0.092f, 0.112f, 0.90f });
    static constexpr const char* kModes[4] = { "GAS", "DIESEL", "HYBRID", "ELECTRIC" };
    for (uint32_t I = 0u; I < 4u; ++I)
    {
        const float Mx = (I == 3u) ? 710.0f : (216.0f + static_cast<float>(I) * 144.0f);
        const bool Sel = (I == 3u);
        DrawGlyph(Ctx, (I == 3u) ? "battery" : "fuel", Mx, Sel ? 316.0f : 356.0f, Sel ? 102.0f : 52.0f, Sel ? RgbaColor { 1.0f, 1.0f, 1.0f, 0.96f } : Ctx.Palette.Text3);
        if (Sel) DrawGlyph(Ctx, "bolt", Mx, 316.0f, 30.0f, { 1.0f, 0.18f, 0.68f, 1.0f });
        DrawText(Ctx, Mx, Sel ? 416.0f : 444.0f, kModes[I], Sel ? 28.0f : 15.0f, Sel ? Ctx.Palette.Text : Ctx.Palette.Text3, Sel ? FontWeight::Bold : FontWeight::Light, TextAlign::Center, Sel ? 0.06f : 0.0f);
        if (Sel) DrawBox(Ctx, Mx - 94.0f, 470.0f, 188.0f, 8.0f, 4.0f, { 1.0f, 0.18f, 0.68f, 1.0f });
    }

    DrawText(Ctx, 834.0f, 226.0f, "POWERTRAIN", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 834.0f, 262.0f, "Battery electric", 28.0f, Ctx.Palette.Text, FontWeight::Regular);
    DrawText(Ctx, 834.0f, 294.0f, "Tri-motor · 98 kWh battery · 800 V", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    char PctStr[16], KmStr[16];
    std::snprintf(PctStr, sizeof(PctStr), "%d", static_cast<int>(std::lround(State.FuelChargePct)));
    std::snprintf(KmStr, sizeof(KmStr), "%d", static_cast<int>(std::lround(State.RangeKm)));
    DrawBigNum(Ctx, 834.0f, 358.0f, KmStr, {}, "km range", 68.0f);
    DrawText(Ctx, 834.0f, 428.0f, "Battery", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 886.0f, 428.0f, "82%", 16.0f, Ctx.Palette.Text, FontWeight::Medium);
    DrawText(Ctx, 1270.0f, 428.0f, "80.4 / 98 kWh", 13.5f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Right);
    DrawBox(Ctx, 834.0f, 448.0f, 436.0f, 10.0f, 5.0f, Ctx.Palette.Inset);
    DrawBox(Ctx, 834.0f, 448.0f, 356.0f, 10.0f, 5.0f, { 1.0f, 0.18f, 0.68f, 1.0f });
    DrawBox(Ctx, 915.0f, 443.0f, 3.0f, 20.0f, 1.5f, { 1, 1, 1, 0.85f });

    // Bottom-left Digital gauges card (x=28..1304, y=636..970)
    DrawCard(Ctx, 28.0f, 636.0f, 1276.0f, 334.0f);
    DrawText(Ctx, 54.0f, 668.0f, "Digital gauges", 18.0f, Ctx.Palette.Text, FontWeight::Medium);
    DrawText(Ctx, 54.0f, 692.0f, "Tap a gauge to show it in the instrument cluster · two slots", 13.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawText(Ctx, 1274.0f, 680.0f, "Open Cockpit  ›", 14.0f, Ctx.Palette.Accent, FontWeight::Regular, TextAlign::Right);

    const char* GNames[7] = { "Level", "Range", "Consumption", "Fuel flap", "Low level", "Stations", "Route" };
    for (uint32_t I = 0u; I < 7u; ++I)
    {
        const float Gcx = 128.0f + static_cast<float>(I) * 176.0f;
        const bool SelSlot = (I < 2u);
        DrawCircle(Ctx, Gcx, 818.0f, 76.0f, Ctx.Palette.Inset, SelSlot ? RgbaColor { 1.0f, 0.42f, 0.24f, 0.85f } : Ctx.Palette.Edge, SelSlot ? 2.0f : 1.0f);
        if (I == 0u)
        {
            DrawArc(Ctx, Gcx, 818.0f, 64.0f, 135.0f, 355.0f, 9.0f, { 1.0f, 0.42f, 0.24f, 1.0f });
            DrawText(Ctx, Gcx, 808.0f, PctStr, 36.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Gcx, 838.0f, "80.4 kWh", 11.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
            DrawBox(Ctx, Gcx + 34.0f, 728.0f, 44.0f, 20.0f, 10.0f, { 0.86f, 0.34f, 0.18f, 1.0f });
            DrawText(Ctx, Gcx + 56.0f, 738.0f, "LEFT", 10.0f, { 1, 1, 1, 1 }, FontWeight::Bold, TextAlign::Center);
        }
        else if (I == 1u)
        {
            DrawArc(Ctx, Gcx, 818.0f, 64.0f, 135.0f, 325.0f, 9.0f, { 1.0f, 0.42f, 0.24f, 1.0f });
            DrawText(Ctx, Gcx - 14.0f, 798.0f, KmStr, 32.0f, { 1.0f, 0.48f, 0.26f, 1.0f }, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Gcx - 14.0f, 834.0f, "46 km trip", 11.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
            DrawBox(Ctx, Gcx + 32.0f, 728.0f, 48.0f, 20.0f, 10.0f, { 0.86f, 0.34f, 0.18f, 1.0f });
            DrawText(Ctx, Gcx + 56.0f, 738.0f, "RIGHT", 10.0f, { 1, 1, 1, 1 }, FontWeight::Bold, TextAlign::Center);
        }
        else if (I == 2u)
        {
            DrawText(Ctx, Gcx, 804.0f, "0.0", 30.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Gcx, 828.0f, "kWh/100 km", 10.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
            DrawText(Ctx, Gcx, 854.0f, "avg 21.4", 11.0f, Ctx.Palette.Text2, FontWeight::Light, TextAlign::Center);
        }
        else if (I == 5u)
        {
            DrawCircle(Ctx, Gcx, 818.0f, 46.0f, { 0, 0, 0, 0 }, Ctx.Palette.Edge, 1.0f);
            DrawCircle(Ctx, Gcx, 818.0f, 18.0f, { 1.0f, 0.42f, 0.24f, 1.0f });
            DrawGlyph(Ctx, "plug", Gcx, 818.0f, 18.0f, { 1, 1, 1, 1 });
        }
        else if (I == 6u)
        {
            DrawText(Ctx, Gcx, 758.0f, "N", 11.0f, Ctx.Palette.Text2, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Gcx, 878.0f, "S", 11.0f, Ctx.Palette.Text2, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Gcx - 56.0f, 818.0f, "W", 11.0f, Ctx.Palette.Text2, FontWeight::Medium, TextAlign::Center);
            DrawText(Ctx, Gcx + 56.0f, 818.0f, "E", 11.0f, Ctx.Palette.Text2, FontWeight::Medium, TextAlign::Center);
            DrawLine(Ctx, Gcx - 10.0f, 852.0f, Gcx + 12.0f, 782.0f, 3.0f, { 1.0f, 0.42f, 0.24f, 1.0f });
            DrawCircle(Ctx, Gcx + 4.0f, 816.0f, 7.0f, { 1, 1, 1, 1 });
        }
        else DrawGlyph(Ctx, (I == 3u) ? "lock" : "warn", Gcx, 818.0f, 34.0f, Ctx.Palette.Text2);
        DrawText(Ctx, Gcx, 926.0f, GNames[I], 13.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Center);
    }

    // Right Fill up / Charging Panel (x=1328..1888, y=132..970)
    DrawCard(Ctx, 1328.0f, 132.0f, 560.0f, 838.0f);
    static constexpr std::string_view kRightTabs[3] = { "Fill up", "Settings", "History" };
    DrawSegmented(Ctx, 1352.0f, 152.0f, 512.0f, 48.0f, kRightTabs, 0u, 2520u);
    DrawText(Ctx, 1354.0f, 240.0f, "CHARGER", 12.0f, Ctx.Palette.Text3, FontWeight::Medium);

    const char* Chargers[4] = { "Home wall box", "Public AC", "DC fast", "Ultra-fast 800 V" };
    const char* ChargerSub[4] = { "11 kW · 0.32 CR/kWh", "22 kW · 0.45 CR/kWh", "150 kW · 0.62 CR/kWh", "350 kW · 0.74 CR/kWh" };
    for (uint32_t I = 0u; I < 4u; ++I)
    {
        const float Cx = 1352.0f + static_cast<float>(I % 2u) * 262.0f;
        const float Cy = 266.0f + static_cast<float>(I / 2u) * 114.0f;
        const bool Sel = (I == 2u);
        DrawBox(Ctx, Cx, Cy, 250.0f, 102.0f, 18.0f, Ctx.Palette.Surface, Sel ? RgbaColor { 1.0f, 0.18f, 0.68f, 1.0f } : Ctx.Palette.Edge, Sel ? 2.0f : 1.0f);
        DrawText(Ctx, Cx + 18.0f, Cy + 48.0f, Chargers[I], 16.0f, Ctx.Palette.Text, FontWeight::Medium);
        DrawText(Ctx, Cx + 18.0f, Cy + 74.0f, ChargerSub[I], 12.0f, Ctx.Palette.Text3, FontWeight::Light);
    }

    DrawText(Ctx, 1354.0f, 516.0f, "AMOUNT", 12.0f, Ctx.Palette.Text3, FontWeight::Medium);
    DrawText(Ctx, 1354.0f, 540.0f, "Charge to", 14.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawBox(Ctx, 1352.0f, 588.0f, 88.0f, 48.0f, 14.0f, Ctx.Palette.Inset, Ctx.Palette.Edge, 1.0f);
    DrawText(Ctx, 1396.0f, 612.0f, "90", 17.0f, Ctx.Palette.Text, FontWeight::Medium, TextAlign::Center);
    DrawText(Ctx, 1460.0f, 612.0f, "%", 14.0f, Ctx.Palette.Text3, FontWeight::Light);
    DrawBox(Ctx, 1498.0f, 588.0f, 362.0f, 48.0f, 24.0f, Ctx.Palette.Surface2);
    DrawCircle(Ctx, 1664.0f, 612.0f, 21.0f, Ctx.Palette.Text);
    DrawRow(Ctx, 1352.0f, 650.0f, 512.0f, 38.0f, {}, "Adds", {}, "7.8 kWh");
    DrawRow(Ctx, 1352.0f, 676.0f, 512.0f, 40.0f, {}, "Charger", {}, "DC fast · 150 kW");
    DrawRow(Ctx, 1352.0f, 716.0f, 512.0f, 40.0f, {}, "Time", {}, "4 min");
    DrawRow(Ctx, 1352.0f, 756.0f, 512.0f, 40.0f, {}, "Range after", {}, "412 km");
    DrawText(Ctx, 1368.0f, 822.0f, "Total", 16.0f, Ctx.Palette.Text2, FontWeight::Light);
    DrawText(Ctx, 1770.0f, 822.0f, "7.84 VLT", 24.0f, Ctx.Palette.Text, FontWeight::Bold, TextAlign::Right);
    DrawText(Ctx, 1848.0f, 822.0f, "≈ 4.86 CR", 13.0f, Ctx.Palette.Text3, FontWeight::Light, TextAlign::Right);
    DrawButton(Ctx, 1352.0f, 892.0f, 512.0f, 58.0f, "Start charging · 7.84 VLT", ButtonVariant::Filled, "bolt", false, 2531u);
}

} // namespace Frontier::Components::Instrumentation::FrontierOs
