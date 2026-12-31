/*============================================================================================================================================
                                                              BLOSSOMFORMS.CPP
============================================================================================================================================*/
// 🧩 Proportions of the shared flower profiles

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/BlossomForms.h"

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

Axis3D DecodeLeaf(uint32_t Triplet) noexcept
{
    const Axis3D Lit  = DecodePigment(Triplet);
    const float  Grey = 0.2126f * Lit.X + 0.7152f * Lit.Y + 0.0722f * Lit.Z;
    return Blend(Axis3D { Grey, Grey, Grey }, Lit, 0.82f) * 0.84f;
}

FlowerProfile FormulateDaisy(float Diameter, uint32_t RayCount, float RayWidth, uint32_t RayFoot, uint32_t Ray, uint32_t Disc, uint32_t DiscCentre, uint32_t Involucre)
{
    FlowerProfile Flower {};
    Flower.TubeLength    = 0.18f * Diameter;
    Flower.FootRadius    = 0.030f * Diameter;
    Flower.ThroatRadius  = 0.175f * Diameter;
    Flower.TubePigment   = DecodeLeaf(Involucre);
    Flower.ThroatPigment = DecodeLeaf(Involucre);
    Flower.DiscRadius    = 0.15f * Diameter;
    Flower.DiscHeight    = 0.055f * Diameter;
    Flower.DiscPigment   = DecodePigment(Disc);
    Flower.DiscCentre    = DecodePigment(DiscCentre);
    Flower.Anther        = DecodePigment(Disc) * 1.15f;
    const BladeProfile Bract { .Length = 0.17f * Diameter, .Width = 0.050f * Diameter, .FootWidth = 0.8f, .Widest = 0.3f, .TipShape = 1.7f, .Thickness = 0.008f * Diameter, .Channel = 0.3f, .Curl = -12.0f, .Foot = DecodeLeaf(Involucre), .Body = DecodeLeaf(Involucre), .Tip = DecodeLeaf(Involucre) * 0.7f, .Rows = 6.0f, .Columns = 6.0f };
    const BladeProfile Petal { .Length = 0.36f * Diameter, .Width = RayWidth * Diameter, .FootWidth = 0.40f, .Widest = 0.62f, .TipShape = 0.85f, .Notch = 0.02f, .Thickness = 0.006f * Diameter, .Channel = -0.16f, .Curl = 14.0f, .Ruffle = 0.05f, .Foot = DecodePigment(RayFoot), .Body = DecodePigment(Ray), .Tip = DecodePigment(Ray), .Streaks = 0.10f, .Rows = 9.0f, .Columns = 8.0f, .Roughness = 0.45f, .Translucency = 0.55f, .Grain = 0.2f };
    Flower.Whorls = { { RayCount, 62.0f, 5.0f, Bract }, { RayCount, 80.0f, 6.0f, Petal } };
    return Flower;
}

FlowerProfile FormulateBowl(float Diameter, uint32_t Count, float PetalWidth, float Opening, float Notch, uint32_t Foot, uint32_t Petal, uint32_t Tip, uint32_t Sepal, uint32_t StamenCount, uint32_t Anther)
{
    FlowerProfile Flower {};
    Flower.TubeLength    = 0.16f * Diameter;
    Flower.FootRadius    = 0.022f * Diameter;
    Flower.ThroatRadius  = 0.075f * Diameter;
    Flower.TubePigment   = DecodeLeaf(Sepal);
    Flower.ThroatPigment = DecodePigment(Foot);
    const BladeProfile Calyx { .Length = 0.17f * Diameter, .Width = 0.09f * Diameter, .FootWidth = 0.7f, .Widest = 0.35f, .TipShape = 1.5f, .Thickness = 0.008f * Diameter, .Channel = 0.3f, .Curl = 20.0f, .Foot = DecodeLeaf(Sepal), .Body = DecodeLeaf(Sepal), .Tip = DecodeLeaf(Sepal), .Rows = 6.0f, .Columns = 6.0f };
    const BladeProfile Blade { .Length = 0.46f * Diameter, .Width = PetalWidth * Diameter, .FootWidth = 0.22f, .Widest = 0.66f, .TipShape = 0.70f, .Notch = Notch, .Thickness = 0.006f * Diameter, .Channel = 0.26f, .Curl = 22.0f, .Ruffle = 0.12f, .Foot = DecodePigment(Foot), .Body = DecodePigment(Petal), .Tip = DecodePigment(Tip), .Streaks = 0.08f, .Rows = 12.0f, .Columns = 12.0f, .Roughness = 0.46f, .Translucency = 0.65f, .Grain = 0.2f };
    Flower.Whorls        = { { Count, 72.0f, 6.0f, Calyx }, { Count, Opening, 5.0f, Blade } };
    Flower.StamenCount   = StamenCount;
    Flower.StamenLength  = 0.17f * Diameter;
    Flower.StamenRadius  = 0.0045f * Diameter;
    Flower.StamenOpening = 26.0f;
    Flower.Filament      = Blend(DecodePigment(Foot), Axis3D { 0.7f, 0.7f, 0.5f }, 0.5f);
    Flower.Anther        = DecodePigment(Anther);
    Flower.StyleLength   = 0.15f * Diameter;
    Flower.StyleRadius   = 0.008f * Diameter;
    Flower.StigmaCount   = 4u;
    Flower.Stigma        = DecodePigment(Anther);
    return Flower;
}

FlowerProfile FormulateTube(float Length, float Radius, uint32_t LobeCount, float LobeLength, float LobeOpening, uint32_t TubeFoot, uint32_t Tube, uint32_t Lobe, uint32_t StamenCount, float StamenReach, uint32_t Anther)
{
    FlowerProfile Flower {};
    Flower.TubeLength    = Length;
    Flower.FootRadius    = 0.38f * Radius;
    Flower.ThroatRadius  = Radius;
    Flower.TubeBulge     = 0.18f;
    Flower.TubePigment   = DecodePigment(TubeFoot);
    Flower.ThroatPigment = DecodePigment(Tube);
    const BladeProfile Blade { .Length = LobeLength, .Width = 0.72f * LobeLength, .FootWidth = 0.60f, .Widest = 0.50f, .TipShape = 1.0f, .Thickness = 0.03f * LobeLength, .Channel = 0.18f, .Curl = 24.0f, .Ruffle = 0.06f, .Foot = DecodePigment(Tube), .Body = DecodePigment(Lobe), .Tip = DecodePigment(Lobe), .Rows = 7.0f, .Columns = 7.0f, .Roughness = 0.42f, .Translucency = 0.50f, .Grain = 0.2f };
    Flower.Whorls        = { { LobeCount, LobeOpening, 5.0f, Blade } };
    Flower.StamenCount   = StamenCount;
    Flower.StamenLength  = StamenReach;
    Flower.StamenRadius  = 0.055f * Radius;
    Flower.StamenOpening = 10.0f;
    Flower.Filament      = DecodePigment(Lobe);
    Flower.Anther        = DecodePigment(Anther);
    return Flower;
}

FlowerProfile FormulatePea(float Length, uint32_t StandardFoot, uint32_t Standard, uint32_t Wing, uint32_t Keel, uint32_t Calyx, float KeelLength)
{
    FlowerProfile Flower {};
    Flower.TubeLength    = 0.22f * Length;
    Flower.FootRadius    = 0.045f * Length;
    Flower.ThroatRadius  = 0.105f * Length;
    Flower.TubePigment   = DecodeLeaf(Calyx);
    Flower.ThroatPigment = DecodeLeaf(Calyx);
    const BladeProfile Tooth  { .Length = 0.18f * Length, .Width = 0.08f * Length, .FootWidth = 0.9f, .Widest = 0.2f, .TipShape = 1.8f, .Thickness = 0.012f * Length, .Foot = DecodeLeaf(Calyx), .Body = DecodeLeaf(Calyx), .Tip = DecodeLeaf(Calyx), .Rows = 5.0f, .Columns = 6.0f };
    const BladeProfile Banner { .Length = 0.92f * Length, .Width = 0.50f * Length, .FootWidth = 0.42f, .Widest = 0.42f, .TipShape = 1.25f, .Thickness = 0.030f * Length, .Channel = -0.24f, .Curl = 46.0f, .Foot = DecodePigment(StandardFoot), .Body = DecodePigment(Standard), .Tip = DecodePigment(Standard), .Rows = 16.0f, .Columns = 14.0f, .Roughness = 0.38f, .Translucency = 0.45f, .Grain = 0.2f };
    const BladeProfile Side   { .Length = 0.46f * Length, .Width = 0.15f * Length, .FootWidth = 0.4f, .Widest = 0.55f, .Thickness = 0.018f * Length, .Channel = 0.3f, .Curl = -14.0f, .Foot = DecodePigment(Wing), .Body = DecodePigment(Wing), .Tip = DecodePigment(Wing), .Rows = 9.0f, .Columns = 8.0f, .Roughness = 0.40f, .Translucency = 0.45f, .Grain = 0.2f };
    const BladeProfile Boat   { .Length = KeelLength, .Width = 0.26f * Length, .FootWidth = 0.45f, .Widest = 0.36f, .TipShape = 1.8f, .Thickness = 0.05f * Length, .Channel = 0.75f, .Curl = -26.0f, .Foot = DecodePigment(Keel), .Body = DecodePigment(Keel), .Tip = DecodePigment(Keel), .Rows = 14.0f, .Columns = 12.0f, .Roughness = 0.40f, .Translucency = 0.40f, .Grain = 0.2f };
    // 📝 Small pea flowers cover a shrub by the thousand and are seen from farther away
    const float Fineness = Length < 0.02f ? 0.42f : 1.0f;
    BladeProfile Sheets[4] = { Tooth, Banner, Side, Boat };
    for (BladeProfile& Sheet : Sheets)
    {
        Sheet.Rows    = std::max(4.0f, Sheet.Rows * Fineness);
        Sheet.Columns = std::max(4.0f, Sheet.Columns * Fineness);
    }
    Flower.Whorls = { { 5u, 24.0f, 4.0f, Sheets[0] }, { 1u, 48.0f, 5.0f, Sheets[1], 0.25f }, { 2u, 28.0f, 4.0f, Sheets[2], 0.05f }, { 1u, 40.0f, 5.0f, Sheets[3], 0.75f } };
    return Flower;
}

FlowerProfile FormulateSpikelet(float Length, float Width, float Stalk, uint32_t Glume, uint32_t Tip, uint32_t GlumeCount, float Awn, float Opening)
{
    FlowerProfile Flower {};
    Flower.TubeLength    = std::max(0.0008f, Stalk);
    Flower.FootRadius    = 0.10f * Width;
    Flower.ThroatRadius  = 0.26f * Width;
    Flower.TubePigment   = DecodePigment(Glume);
    Flower.ThroatPigment = DecodePigment(Glume);
    BladeProfile Scale { .Length = Length, .Width = 0.80f * Width, .FootWidth = 0.55f, .Widest = 0.35f, .TipShape = 1.8f, .Thickness = 0.16f * Width, .Channel = 0.55f, .Curl = -6.0f, .Foot = DecodePigment(Glume), .Body = DecodePigment(Glume), .Tip = DecodePigment(Tip), .Streaks = 0.18f, .Rows = 4.0f, .Columns = 4.0f, .Roughness = 0.55f, .Translucency = 0.45f, .Grain = 0.3f };
    Scale.TerminalSpine   = Awn;
    Scale.TerminalPigment = DecodePigment(Tip);
    Flower.Whorls = { { GlumeCount, Opening, 5.0f, Scale } };
    return Flower;
}

} // namespace Frontier::GeometrySpace::Grafted
