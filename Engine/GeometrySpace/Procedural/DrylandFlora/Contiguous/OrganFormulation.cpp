/*============================================================================================================================================
                                                            ORGANFORMULATION.CPP
============================================================================================================================================*/
// 🧩 Recurring organs of the species libraries as plain numbers

//------------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Contiguous/OrganFormulation.h"

#include <algorithm>

namespace Frontier::GeometrySpace::Contiguous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

void PaintLeaf(BladeShape& Leaf, uint32_t Foot, uint32_t Middle, uint32_t Tip)
{
    Leaf.FootPigment = DecodePigment(Foot); Leaf.Pigment = DecodePigment(Middle); Leaf.TipPigment = DecodePigment(Tip);
}

ThornShape FormulateSpine(float Length, float Radius, uint32_t Foot, uint32_t Tip, uint32_t Segments)
{
    ThornShape Spine {};
    Spine.Length = Length; Spine.Radius = Radius; Spine.FootPigment = DecodePigment(Foot); Spine.TipPigment = DecodePigment(Tip); Spine.Segments = Segments; Spine.Sway = 0.04f;
    return Spine;
}

FlowerShape FormulateCactusFlower(float Tube, float Throat, uint32_t Petals, uint32_t Whorls, float Length, float Width, uint32_t Foot, uint32_t Middle, uint32_t Tip, uint32_t Stamens)
{
    FlowerShape Flower {};
    Flower.TubeLength = Tube; Flower.TubeRadius = Throat * 0.55f; Flower.ThroatRadius = Throat; Flower.TubeBulge = 0.18f; Flower.TubePigment = DecodePigment(0x5E7A38u); Flower.ThroatPigment = DecodePigment(Foot); Flower.ScaleCount = 8u;
    Flower.Scale = { .Length = Tube * 0.32f, .Width = Throat * 0.55f, .Thickness = 0.0008f, .FootWidth = 0.8f, .WidestPosition = 0.2f, .Bend = -0.2f, .Rows = 4u, .Columns = 6u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(0x5E7A38u), .Pigment = DecodePigment(0x6C7C3Cu), .TipPigment = DecodePigment(Middle) };
    Flower.Petals = Petals; Flower.Whorls = Whorls; Flower.Opening = 1.15f; Flower.OpeningStep = 0.24f; Flower.InnerScale = 0.93f;
    Flower.Petal = { .Length = Length, .Width = Width, .Thickness = 0.0007f, .FootWidth = 0.42f, .WidestPosition = 0.62f, .TipPower = 2.4f, .TipExponent = 0.62f, .Bend = -0.30f, .Fold = 0.45f, .FoldTip = 0.20f, .Undulation = 0.05f, .Ribbing = 0.00010f, .Rows = 9u, .Columns = 10u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(Foot), .Pigment = DecodePigment(Middle), .TipPigment = DecodePigment(Tip), .Variation = 0.10f };
    Flower.Stamens = Stamens; Flower.StamenSpread = 0.62f;
    Flower.Stamen = { .Length = Length * 0.42f, .LengthSpread = 0.18f, .Radius = 0.00022f, .Sway = 0.10f, .KnobRadius = 0.0006f, .KnobLength = 0.0016f, .Sides = 4u, .Segments = 2u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xE6DDA8u), .TipPigment = DecodePigment(0xE6DDA8u), .KnobPigment = DecodePigment(0xE8C040u) };
    Flower.StyleLength = Length * 0.60f; Flower.StyleRadius = 0.0008f; Flower.StigmaLobes = 8u; Flower.StigmaLength = Length * 0.12f; Flower.StylePigment = DecodePigment(0xDCD8A0u); Flower.StigmaPigment = DecodePigment(0x7FA04Au);
    return Flower;
}

FruitShape FormulateBerry(float Length, float Radius, uint32_t Foot, uint32_t Middle, uint32_t Tip, float Beak)
{
    FruitShape Berry {};
    Berry.Length = Length; Berry.Radius = Radius; Berry.FootPigment = DecodePigment(Foot); Berry.Pigment = DecodePigment(Middle); Berry.TipPigment = DecodePigment(Tip); Berry.BeakLength = Beak; Berry.BeakRadius = Radius * 0.30f; Berry.Columns = 12u; Berry.Rows = 10u;
    return Berry;
}

void PaintStem(BodyShape& Stem, uint32_t Skin, uint32_t Valley, uint32_t Young, uint32_t Cork)
{
    Stem.Pigment = DecodePigment(Skin); Stem.ValleyPigment = DecodePigment(Valley); Stem.YoungPigment = DecodePigment(Young); Stem.CorkPigment = DecodePigment(Cork);
}

ThornShape FormulateTooth(float Length, float Radius, uint32_t Foot, uint32_t Tip, float Hook)
{
    ThornShape Tooth {};
    Tooth.Length = Length; Tooth.Radius = Radius; Tooth.FootPigment = DecodePigment(Foot); Tooth.TipPigment = DecodePigment(Tip); Tooth.Hook = Hook; Tooth.HookOnset = 0.3f; Tooth.Sway = 0.0f; Tooth.Flatness = 0.55f; Tooth.Segments = 3u;
    return Tooth;
}

// Tubular flower of aloes, agaves and their relatives: six short lobes, stamens that may stand out
FlowerShape FormulateTubeFlower(float Tube, float Radius, uint32_t Foot, uint32_t Tip, float Exsertion, uint32_t Lobes)
{
    FlowerShape Flower {};
    Flower.TubeLength = Tube; Flower.TubeRadius = Radius * 0.62f; Flower.ThroatRadius = Radius; Flower.TubeBulge = 0.10f; Flower.TubePigment = DecodePigment(Foot); Flower.ThroatPigment = DecodePigment(Tip);
    Flower.Petals = Lobes; Flower.Whorls = 1u; Flower.Opening = 0.35f;
    Flower.Petal = { .Length = Tube * 0.32f, .Width = Radius * 1.05f, .Thickness = 0.0006f, .FootWidth = 0.95f, .WidestPosition = 0.2f, .TipPower = 1.8f, .TipExponent = 0.7f, .Bend = 0.35f, .Rows = 5u, .Columns = 6u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(Tip), .Pigment = DecodePigment(Tip), .TipPigment = DecodePigment(Tip) };
    Flower.Stamens = 6u; Flower.StamenSpread = 0.25f; Flower.Stamen = { .Length = Tube * 0.45f + Exsertion, .Radius = 0.00030f, .KnobRadius = 0.0007f, .KnobLength = 0.0022f, .Sides = 4u, .Segments = 2u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xE8D890u), .TipPigment = DecodePigment(0xE8D890u), .KnobPigment = DecodePigment(0xC87830u) };
    return Flower;
}

// Hanging, waxy bell of the yuccas
FlowerShape FormulateBell(float Length, float Width, uint32_t Foot, uint32_t Middle, uint32_t Tip)
{
    FlowerShape Flower {};
    Flower.TubeLength = Length * 0.18f; Flower.TubeRadius = Width * 0.10f; Flower.ThroatRadius = Width * 0.30f; Flower.TubePigment = DecodePigment(0x8A9A50u); Flower.ThroatPigment = DecodePigment(Foot);
    Flower.Petals = 3u; Flower.Whorls = 2u; Flower.Opening = 0.62f; Flower.OpeningStep = 0.06f; Flower.InnerScale = 1.0f;
    Flower.Petal = { .Length = Length, .Width = Width, .Thickness = 0.0010f, .FootWidth = 0.60f, .WidestPosition = 0.45f, .TipPower = 2.0f, .TipExponent = 0.75f, .Bend = -0.95f, .Fold = 0.55f, .FoldTip = 0.35f, .Rows = 7u, .Columns = 8u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(Foot), .Pigment = DecodePigment(Middle), .TipPigment = DecodePigment(Tip) };
    Flower.Stamens = 6u; Flower.StamenSpread = 0.5f; Flower.Stamen = { .Length = Length * 0.32f, .Radius = 0.0007f, .KnobRadius = 0.0009f, .KnobLength = 0.0020f, .Sides = 4u, .Segments = 1u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xF0ECD8u), .TipPigment = DecodePigment(0xF0ECD8u), .KnobPigment = DecodePigment(0xE0C050u) };
    Flower.StyleLength = Length * 0.45f; Flower.StyleRadius = 0.0020f; Flower.StylePigment = DecodePigment(0xA8B870u); Flower.StigmaPigment = DecodePigment(0xC8D0A0u);
    return Flower;
}

RootShape FormulateFibrousRoot(float Reach, uint32_t Count, uint32_t Foot, uint32_t Tip)
{
    return { .TapLength = Reach * 0.38f, .TapSpread = 0.92f, .TapTip = 0.25f, .LateralCount = Count, .LateralLength = Reach, .LateralRadius = 0.075f, .LateralDip = 0.45f, .BranchCount = 4u, .Pigment = DecodePigment(Foot), .TipPigment = DecodePigment(Tip) };
}

LimbShape FormulateTwig(float Length, float Foot, float Tip, uint32_t FootTone, uint32_t TipTone, uint32_t Rows, uint32_t Columns, float Wander, float Rise, float Relief)
{
    LimbShape Twig {};
    Twig.Length = Length; Twig.FootRadius = Foot; Twig.TipRadius = Tip; Twig.FootPigment = DecodePigment(FootTone); Twig.TipPigment = DecodePigment(TipTone); Twig.Rows = Rows; Twig.Columns = Columns; Twig.Wander = Wander; Twig.Rise = Rise; Twig.Relief = Relief; Twig.ReliefSize = Foot * 0.9f; Twig.CrackPigment = DecodePigment(FootTone) * 0.35f; Twig.CrackShare = 0.6f;
    return Twig;
}

RootShape FormulateWoodyRoot(float Depth, float Reach, uint32_t Count, float Girth)
{
    return { .TapLength = Depth, .TapSpread = 1.0f, .TapTip = 0.10f, .LateralCount = Count, .LateralLength = Reach, .LateralRadius = Girth, .LateralDip = 0.40f, .BranchCount = 5u, .Pigment = DecodePigment(0x6E5038u), .TipPigment = DecodePigment(0xA88A64u) };
}

RootShape FormulateGrassRoot(float Reach, uint32_t Count)
{
    return { .TapLength = Reach * 0.16f, .TapSpread = 0.95f, .TapTip = 0.45f, .LateralCount = Count, .LateralLength = Reach, .LateralRadius = 0.022f, .LateralDip = 0.95f, .BranchCount = 5u, .Pigment = DecodePigment(0x9A7E58u), .TipPigment = DecodePigment(0xC8B088u) };
}

FlowerShape FormulateOpenFlower(uint32_t Petals, float Length, float Width, uint32_t Foot, uint32_t Middle, uint32_t Tip, uint32_t Stamens)
{
    FlowerShape Flower {};
    Flower.TubeLength = Length * 0.28f; Flower.TubeRadius = Length * 0.07f; Flower.ThroatRadius = Length * 0.16f; Flower.ThroatPigment = DecodePigment(Foot); Flower.TubePigment = DecodePigment(0x8A9A5Au); Flower.Petals = Petals; Flower.Whorls = 1u; Flower.Opening = 1.15f;
    Flower.Petal = { .Length = Length, .Width = Width, .Thickness = Length * 0.012f, .FootWidth = 0.35f, .WidestPosition = 0.62f, .TipPower = 2.4f, .TipExponent = 0.5f, .Bend = 0.10f, .Fold = 0.25f, .Undulation = 0.06f, .Rows = 8u, .Columns = 10u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(Foot), .Pigment = DecodePigment(Middle), .TipPigment = DecodePigment(Tip) };
    Flower.Stamens = Stamens; Flower.Stamen = { .Length = Length * 0.42f, .Radius = Length * 0.012f, .KnobRadius = Length * 0.035f, .KnobLength = Length * 0.09f, .Sides = 4u, .Segments = 2u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xE4DC90u), .TipPigment = DecodePigment(0xE4DC90u), .KnobPigment = DecodePigment(0xE0A028u) };
    Flower.StyleLength = Length * 0.4f; Flower.StyleRadius = Length * 0.02f;
    return Flower;
}

FlowerShape FormulateDaisy(uint32_t Rays, uint32_t Whorls, float Length, float Width, float Disc, uint32_t Foot, uint32_t Middle, uint32_t Tip, uint32_t Eye)
{
    FlowerShape Flower {};
    Flower.TubeLength = Disc * 0.85f; Flower.TubeRadius = Disc * 0.40f; Flower.ThroatRadius = Disc; Flower.TubePigment = DecodePigment(0x8A9A70u); Flower.ThroatPigment = DecodePigment(0x8A9A60u); Flower.Petals = Rays; Flower.Whorls = Whorls; Flower.Opening = 1.42f; Flower.OpeningStep = 0.13f; Flower.InnerScale = 0.93f; Flower.ScaleCount = 14u;
    Flower.Scale = { .Length = Disc * 0.85f, .Width = Disc * 0.40f, .Thickness = 0.0004f, .FootWidth = 0.9f, .WidestPosition = 0.2f, .Rows = 4u, .Columns = 6u, .FootPigment = DecodePigment(0x8A9A70u), .Pigment = DecodePigment(0x9AA880u), .TipPigment = DecodePigment(0x9A9A70u) };
    Flower.Petal = { .Length = Length, .Width = Width, .Thickness = 0.0003f, .FootWidth = 0.45f, .WidestPosition = 0.65f, .TipPower = 3.0f, .TipExponent = 0.42f, .Bend = 0.18f, .Fold = 0.35f, .FoldTip = 0.12f, .Notch = 0.035f, .Ribbing = 0.00006f, .Rows = 8u, .Columns = 10u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(Foot), .Pigment = DecodePigment(Middle), .TipPigment = DecodePigment(Tip) };
    Flower.DiscHeight = Disc * 0.42f; Flower.DiscPigment = DecodePigment(Eye); Flower.FloretLength = Disc * 0.24f; Flower.Stamens = 0u;
    return Flower;
}

BladeShape FormulateGrassBlade(float Length, float Width, float Fold, float Bend, uint32_t Foot, uint32_t Middle, uint32_t Tip)
{
    BladeShape Blade {};
    Blade.Length = Length; Blade.Width = Width; Blade.Thickness = Width * 0.10f; Blade.FootWidth = 0.95f; Blade.WidestPosition = 0.15f; Blade.TipPower = 1.6f; Blade.TipExponent = 0.9f; Blade.Fold = Fold; Blade.FoldTip = Fold; Blade.Bend = Bend; Blade.BendOnset = 1.6f; Blade.Rows = 11u; Blade.Columns = 6u; Blade.VeinSpacing = Width * 0.16f;
    PaintLeaf(Blade, Foot, Middle, Tip);
    return Blade;
}

BladeShape FormulateLeaf(float Length, float Width, float FootWidth, float WidestPosition, uint32_t Foot, uint32_t Middle, uint32_t Tip)
{
    BladeShape Leaf {};
    Leaf.Length = Length; Leaf.Width = Width; Leaf.Thickness = std::clamp(Width * 0.05f, 0.0004f, 0.0014f); Leaf.FootWidth = FootWidth; Leaf.WidestPosition = WidestPosition; Leaf.TipPower = 2.0f; Leaf.TipExponent = 0.7f; Leaf.Bend = 0.20f; Leaf.Fold = 0.28f; Leaf.FoldTip = 0.12f;
    Leaf.Rows = 9u; Leaf.Columns = 8u;
    PaintLeaf(Leaf, Foot, Middle, Tip);
    return Leaf;
}

LimbShape FormulateTrunk(float Length, float Foot, float Tip, uint32_t FootTone, uint32_t TipTone, uint32_t CrackTone, float Relief, float ReliefSize, uint32_t Rows, uint32_t Columns)
{
    LimbShape Trunk {};
    Trunk.Length = Length; Trunk.FootRadius = Foot; Trunk.TipRadius = Tip; Trunk.Flare = 0.35f; Trunk.Wander = 0.5f; Trunk.Relief = Relief; Trunk.ReliefSize = ReliefSize; Trunk.Rows = Rows; Trunk.Columns = Columns; Trunk.Tissue = TissueCategory::Bark;
    Trunk.FootPigment = DecodePigment(FootTone); Trunk.TipPigment = DecodePigment(TipTone); Trunk.CrackPigment = DecodePigment(CrackTone); Trunk.CrackShare = 0.65f;
    return Trunk;
}

FlowerShape FormulateMesembFlower(float Tube, float Throat, uint32_t Rays, uint32_t Whorls, float Length, float Width, uint32_t Foot, uint32_t Middle, uint32_t Tip)
{
    FlowerShape Flower {};
    Flower.TubeLength = Tube; Flower.TubeRadius = Throat * 0.50f; Flower.ThroatRadius = Throat; Flower.TubePigment = DecodePigment(0x8C9C6Eu); Flower.ThroatPigment = DecodePigment(Foot);
    Flower.Petals = Rays; Flower.Whorls = Whorls; Flower.Opening = 1.38f; Flower.OpeningStep = 0.16f; Flower.InnerScale = 0.90f;
    Flower.Petal = { .Length = Length, .Width = Width, .Thickness = 0.00025f, .FootWidth = 0.55f, .WidestPosition = 0.70f, .TipPower = 3.0f, .TipExponent = 0.50f, .Bend = 0.22f, .Rows = 7u, .Columns = 6u, .Tissue = TissueCategory::Petal, .FootPigment = DecodePigment(Foot), .Pigment = DecodePigment(Middle), .TipPigment = DecodePigment(Tip) };
    Flower.Stamens = 54u; Flower.StamenSpread = 0.48f;
    Flower.Stamen = { .Length = Length * 0.34f, .Radius = 0.00010f, .KnobRadius = 0.00028f, .KnobLength = 0.0008f, .Sides = 3u, .Segments = 1u, .Tissue = TissueCategory::Anther, .FootPigment = DecodePigment(0xF4EEC8u), .TipPigment = DecodePigment(0xF0E090u), .KnobPigment = DecodePigment(0xE8C038u) };
    return Flower;
}

} // namespace Frontier::GeometrySpace::Contiguous
