/*============================================================================================================================================
                                                             ORGANFORMULATION.H
============================================================================================================================================*/
// 🧩 Recurring organs shared by the species libraries: spines, flowers, fruits, twigs, leaves, trunks and roots

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/FoliageGrowth.h"

namespace Frontier::GeometrySpace::Contiguous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void PaintLeaf(BladeShape& Leaf, uint32_t Foot, uint32_t Middle, uint32_t Tip);

[[nodiscard]] ThornShape FormulateSpine(float Length, float Radius, uint32_t Foot, uint32_t Tip, uint32_t Segments = 3u);

[[nodiscard]] FlowerShape FormulateCactusFlower(float Tube, float Throat, uint32_t Petals, uint32_t Whorls, float Length, float Width, uint32_t Foot, uint32_t Middle, uint32_t Tip, uint32_t Stamens);

[[nodiscard]] FruitShape FormulateBerry(float Length, float Radius, uint32_t Foot, uint32_t Middle, uint32_t Tip, float Beak = 0.0f);

void PaintStem(BodyShape& Stem, uint32_t Skin, uint32_t Valley, uint32_t Young, uint32_t Cork);

[[nodiscard]] ThornShape FormulateTooth(float Length, float Radius, uint32_t Foot, uint32_t Tip, float Hook = 0.0f);

// Tubular flower of aloes, agaves and their relatives: six short lobes, stamens that may stand out
[[nodiscard]] FlowerShape FormulateTubeFlower(float Tube, float Radius, uint32_t Foot, uint32_t Tip, float Exsertion, uint32_t Lobes = 6u);

// Hanging, waxy bell of the yuccas
[[nodiscard]] FlowerShape FormulateBell(float Length, float Width, uint32_t Foot, uint32_t Middle, uint32_t Tip);

[[nodiscard]] RootShape FormulateFibrousRoot(float Reach, uint32_t Count, uint32_t Foot = 0x7A5E42u, uint32_t Tip = 0xB49A74u);

[[nodiscard]] LimbShape FormulateTwig(float Length, float Foot, float Tip, uint32_t FootTone, uint32_t TipTone, uint32_t Rows, uint32_t Columns, float Wander = 0.8f, float Rise = 0.4f, float Relief = 0.0f);

[[nodiscard]] RootShape FormulateWoodyRoot(float Depth, float Reach, uint32_t Count = 14u, float Girth = 0.13f);

[[nodiscard]] RootShape FormulateGrassRoot(float Reach, uint32_t Count);

[[nodiscard]] FlowerShape FormulateOpenFlower(uint32_t Petals, float Length, float Width, uint32_t Foot, uint32_t Middle, uint32_t Tip, uint32_t Stamens);

[[nodiscard]] FlowerShape FormulateDaisy(uint32_t Rays, uint32_t Whorls, float Length, float Width, float Disc, uint32_t Foot, uint32_t Middle, uint32_t Tip, uint32_t Eye);

[[nodiscard]] BladeShape FormulateGrassBlade(float Length, float Width, float Fold, float Bend, uint32_t Foot, uint32_t Middle, uint32_t Tip);

[[nodiscard]] BladeShape FormulateLeaf(float Length, float Width, float FootWidth, float WidestPosition, uint32_t Foot, uint32_t Middle, uint32_t Tip);

[[nodiscard]] LimbShape FormulateTrunk(float Length, float Foot, float Tip, uint32_t FootTone, uint32_t TipTone, uint32_t CrackTone, float Relief, float ReliefSize, uint32_t Rows, uint32_t Columns);

// Many-rayed flower of the mesembs
[[nodiscard]] FlowerShape FormulateMesembFlower(float Tube, float Throat, uint32_t Rays, uint32_t Whorls, float Length, float Width, uint32_t Foot, uint32_t Middle, uint32_t Tip);

} // namespace Frontier::GeometrySpace::Contiguous
