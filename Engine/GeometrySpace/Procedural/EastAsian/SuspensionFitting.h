/*============================================================================================================================================
                                                            SUSPENSIONFITTING.H
============================================================================================================================================*/
// 🧩 Stretched silk and paper skins with brushed motifs, and everything that hangs: eyes, finials, cords, chains, bells, tassels, lights

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/TimberJoinery.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class MotifCategory : uint8_t { Plain = 0u, WinterPlum = 1u, Bamboo = 2u, AutumnGrass = 3u, Mountains = 4u };

enum class FinialCategory : uint8_t { LotusBud = 0u, Gourd = 1u, FlamingJewel = 2u };

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct TasselSpecification
{
    float    CordLength   = 0.10f;                    // [m]
    float    KnotSize     = 0.0f;                     // [m]   - Woven pan-chang knot; 0 leaves it out
    float    CapRadius    = 0.0165f;                  // [m]
    float    ThreadLength = 0.22f;                    // [m]
    uint32_t ThreadCount  = 56u;                      // [cnt]
    bool     BeadEnabled  = false;                    // [-]   - Jade bead on the cord
    Axis3D   Pigment      { 0.42f, 0.022f, 0.016f };  // [0-1]
};

struct LightStation
{
    Axis3D Position       {};           // [m] - Middle of the flame
    float  Intensity      = 1.0f;       // [-] - Relative to one ordinary candle
    float  EnvelopeRadius = 0.2f;       // [m] - Skin around the flame
    bool   OilCondition   = false;      // [-] - Rush wick in a dish instead of a candle
};

//------------------------------------------------------------------------------------------------------------------------
//                                                          SKINS
//------------------------------------------------------------------------------------------------------------------------

// Flat pane, drawn inward by Sag and tacked behind the surrounding members. The upper breadth may differ, for tapering bodies.
void AdmitPane(JoineryBench& Bench, const PlaneSeat& Seat, float LowerBreadth, float UpperBreadth, float Height, float Sag, const StockAppearance& Skin, MotifCategory Motif = MotifCategory::Plain);
void AdmitPaneRing(JoineryBench& Bench, const PlanFigure& Plan, float Offset, float Low, float High, float PostBreadth, float Sag, const StockAppearance& Skin, std::span<const MotifCategory> Motifs = {});

// Skin of revolution from [radius, height] points. With ribs, the cloth pulls inward between them by InwardPull.
void AdmitRevolvedSkin(JoineryBench& Bench, std::span<const Axis2D> Profile, uint32_t RibCount, float InwardPull, const StockAppearance& Skin, uint32_t PleatCount = 0u);
void AdmitRibs(JoineryBench& Bench, std::span<const Axis2D> Profile, uint32_t RibCount, float Inset, float Breadth, const StockAppearance& Bamboo);
void AdmitHoop(JoineryBench& Bench, float Radius, float Height, float WireRadius, const StockAppearance& Appearance);

//------------------------------------------------------------------------------------------------------------------------
//                                                        FITTINGS
//------------------------------------------------------------------------------------------------------------------------

void AdmitTurning(JoineryBench& Bench, const char* Label, Axis3D Centre, std::span<const Axis2D> Profile, const StockAppearance& Appearance, StockCategory Category, const TurningDirective& Directive = {});

// Crowning knob with a suspension eye. Returns the height of the top of the eye.
float AdmitFinial(JoineryBench& Bench, float Height, float Radius, FinialCategory Category, bool EyeCondition = true);

void AdmitCord(JoineryBench& Bench, Axis3D Start, Axis3D Finish, float Radius, Axis3D Pigment);
void AdmitChain(JoineryBench& Bench, Axis3D Upper, Axis3D Lower, float WireRadius);
void AdmitBell(JoineryBench& Bench, Axis3D Anchor, float Size);
void AdmitBeadString(JoineryBench& Bench, Axis3D Anchor, uint32_t BeadCount, float BeadRadius);
void AdmitTassel(JoineryBench& Bench, Axis3D Anchor, const TasselSpecification& Specification);

// Candle on a pricket, or a rush wick in an oil dish. Both stand on Seat and return the light they give.
[[nodiscard]] LightStation AdmitCandle(JoineryBench& Bench, Axis3D Seat, float Height, float Radius, bool FlameCondition = true);
[[nodiscard]] LightStation AdmitOilDish(JoineryBench& Bench, Axis3D Seat, float Radius);

} // namespace Frontier::GeometrySpace::EastAsian
