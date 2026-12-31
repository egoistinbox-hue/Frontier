/*============================================================================================================================================
                                                              FRUITBLUEPRINT.H
============================================================================================================================================*/
// 🧩 Fruit clusters: branched hanging bunches from single drupes to açaí tassels, and the packed upright heads of nipa

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Arboreal/TreeSpecies.h"

namespace Frontier::GeometrySpace::Arboreal
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       FRUIT BODY
//------------------------------------------------------------------------------------------------------------------------

struct FruitBody
{
    float  Radius       = 0.006f; // [m]   - Largest half width
    float  Elongation   = 1.0f;   // [-]   - Length : width
    float  Taper        = 0.0f;   // [-]   - Positive narrows the free end, negative the stalk end
    float  Ridges       = 0.0f;   // [-]   - Three rounded edges (coconut, nipa)
    float  ScaleRelief  = 0.0f;   // [-]   - Overlapping scales (moriche, cypress cones)
    float  RipeShare    = 0.6f;   // [0-1] - Fruits that have changed colour
    Axis3D Pigment      {};       // [0-1] - Unripe skin
    Axis3D RipePigment  {};       // [0-1] - Ripe skin
    Axis3D CalyxPigment {};       // [0-1] - Cap at the stalk end
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     INFRUCTESCENCE
//------------------------------------------------------------------------------------------------------------------------

// 📝 A stalk with a flowering axis whose branches sag under their load. Bend and sag always act toward the ground
struct InfructescenceProfile
{
    FruitBody      Fruit          {};               // [-]   - Single fruit
    GrowthInterval PeduncleLength { 0.60f, 0.10f }; // [m]   - Bare stalk
    float          PeduncleRadius = 0.012f;         // [m]   - Stalk thickness
    float          PeduncleSag    = 60.0f;          // [°]   - Bend of stalk and axis
    float          AxisLength     = 0.50f;          // [m]   - Branch-bearing part
    uint32_t       BranchCount    = 24u;            // [cnt] - Side branches at hero detail
    float          BranchLength   = 0.30f;          // [m]   - Longest branch
    float          BranchAngle    = 50.0f;          // [°]   - Opening between axis and branch
    float          BranchSag      = 90.0f;          // [°]   - Bend of the branches
    float          BranchRadius   = 0.0022f;        // [m]   - Branch thickness
    float          BareShare      = 0.12f;          // [0-1] - Fruitless foot of each branch
    GrowthInterval FruitsPerBranch { 16.0f, 4.0f }; // [cnt] - Fruits
    float          BractLength    = 0.0f;           // [m]   - Woody boat-shaped bract above the bunch, 0 = none
    Axis3D         StalkPigment   {};               // [0-1] - Stalk and branches
    Axis3D         BractPigment   {};               // [0-1] - Bract
};

class Infructescence final : public IFruitBlueprint
{
public:
    explicit Infructescence(InfructescenceProfile Settings) : Profile(Settings) {}
    uint32_t ConstructCluster(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const override;

private:
    InfructescenceProfile Profile {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       FRUIT HEAD
//------------------------------------------------------------------------------------------------------------------------

// 📝 Nipa: angular nuts wedged into a ball the size of a football on a thick upright stalk
struct FruitHeadProfile
{
    FruitBody      Fruit        {};               // [-]   - Single nut; Radius is derived from the packing
    GrowthInterval StalkLength  { 0.80f, 0.20f }; // [m]   - Stalk
    float          StalkRadius  = 0.022f;         // [m]   - Stalk thickness
    float          StalkSag     = 12.0f;          // [°]   - Bend of the stalk
    float          HeadRadius   = 0.135f;         // [m]   - Ball
    uint32_t       FruitCount   = 58u;            // [cnt] - Nuts
    Axis3D         StalkPigment {};               // [0-1] - Stalk
};

class FruitHead final : public IFruitBlueprint
{
public:
    explicit FruitHead(FruitHeadProfile Settings) : Profile(Settings) {}
    uint32_t ConstructCluster(const LeafSite& Site, float Resolution, GrowthRandom Random, PolygonSurface& Target) const override;

private:
    FruitHeadProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Arboreal
