/*============================================================================================================================================
                                                              SHEATHEDCROWN.H
============================================================================================================================================*/
// 🧩 Crowns whose leaves wrap one another at the foot: pseudostems of bananas and gingers, flat fans, elephant ears and tree philodendrons

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/BroadLamina.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/SheathSurface.h"

#include <memory>
#include <utility>
#include <vector>

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       LEAF STALK
//------------------------------------------------------------------------------------------------------------------------

struct StalkProfile
{
    float          SheathOpening  = 158.0f;          // [°]   - Half angle covered by the sheath at its foot
    float          MouthOpening   = 126.0f;          // [°]   - Half angle where the leaf leaves the stem
    float          SheathWall     = 0.0055f;         // [m]   - Sheath at its middle
    float          PetioleRadius  = 0.0f;            // [m]   - Stalk at leaf scale 1; 0 continues the section of the midrib
    float          PetioleOpening = 112.0f;          // [°]   - Half angle of the stalk; 172 closes it to a round section
    float          PetioleWall    = 0.55f;           // [-]   - Wall relative to the radius; 0.97 fills the stalk
    GrowthInterval PetioleLength  { 0.35f, 0.06f };  // [m]   - Free stalk between sheath and blade
    float          PetioleArch    = 8.0f;            // [°]   - Bend of the stalk toward the ground
    GrowthInterval BladeTurn      { 6.0f, 6.0f };    // [°]   - Turn of the blade against its stalk; positive lowers the tip
    GrowthInterval BladeRoll      { 0.0f, 0.0f };    // [°]   - Turn of the blade about its own axis; fans turn every blade to the same open side
    float          Pulvinus       = 0.0f;            // [-]   - Swelling below the blade
    Axis3D         SheathPigment  {};                // [0-1] - Outer face of the sheath
    Axis3D         SheathLining   {};                // [0-1] - Inner face of the sheath
    Axis3D         PetiolePigment {};                // [0-1] - Stalk
    Axis3D         PetioleGroove  {};                // [0-1] - Channel on the upper side of the stalk
    MottleProfile  Mottle         {};
};

// Continue a sheath into its petiole and blade. Direction is the heading of the stalk at its upper end; Flank is the sign of the blade roll.
void ConstructStalkedLeaf(
    PlantSite&                 Site,
    const StalkProfile&        Stalk,
    const BroadLamina&         Lamina,
    std::vector<SheathStation> Sheath,
    Axis3D                     Direction,
    LaminaSite                 Leaf,
    GrowthRandom               Random,
    float                      Flank = 1.0f);

//------------------------------------------------------------------------------------------------------------------------
//                                                     SHEATHED CROWN
//------------------------------------------------------------------------------------------------------------------------

// 💡 Bananas, gingers and heliconias have no trunk: the column is made of the leaves themselves. Sheaths are therefore real walls, each inside its
//    predecessor, and the column narrows by one wall wherever a leaf departs
struct SheathedCrownProfile
{
    std::shared_ptr<const BroadLamina>     Lamina          {};                // [-]   - Leaf shape
    StalkProfile                           Stalk           {};
    GrowthInterval                         LeafCount       { 9.0f, 2.0f };    // [cnt] - Living leaves of an adult shoot
    GrowthInterval                         LeafScale       { 1.0f, 0.08f };   // [-]   - Leaf-to-leaf size variation
    float                                  YoungScale      = 0.86f;           // [-]   - Size of the newest leaf
    float                                  OldScale        = 0.94f;           // [-]   - Size of the lowest leaf
    float                                  Divergence      = 137.5f;          // [°]   - Angle between successive leaves; 180 grows a flat fan
    float                                  DivergenceDrift = 9.0f;            // [°]   - Departure from that angle
    TrunkProfile                           Trunk           {};                // [-]   - True stem below the crown
    float                                  InsertionSpan   = 0.0f;            // [m]   - Length of trunk along which living leaves are inserted
    GrowthInterval                         SheathLength    { 2.2f, 0.3f };    // [m]   - Insertion to departure of the innermost leaf
    float                                  Stagger         = 0.22f;           // [-]   - How much earlier the outermost leaf departs
    float                                  FootRadius      = 0.090f;          // [m]   - Column of sheaths at its foot
    float                                  TipRadius       = 0.055f;          // [m]   - Column of sheaths at its upper end
    float                                  Taper           = 0.70f;           // [-]   - Below 1 the column narrows quickly above its foot
    float                                  Belly           = 0.0f;            // [-]   - Swollen lower part (Ethiopian banana)
    GrowthInterval                         LeanAngle       { 2.0f, 2.0f };    // [°]   - Tilt of the shoot
    GrowthInterval                         StemArch        { 0.0f, 0.0f };    // [°]   - Bend of the shoot toward its tip
    float                                  YoungOpening    = 7.0f;            // [°]   - Angle between shoot and newest leaf stalk
    float                                  OldOpening      = 48.0f;           // [°]   - Angle between shoot and oldest leaf stalk
    GrowthInterval                         DeadLeafCount   { 0.0f, 0.0f };    // [cnt] - Dry leaves hanging against the column
    uint32_t                               StubCount       = 0u;              // [cnt] - Papery remains of older sheaths
    Axis3D                                 FootPigment     {};                // [0-1] - Lowest part of the sheaths
    Axis3D                                 StubPigment     {};                // [0-1] - Dry sheaths and leaves
    std::shared_ptr<const IBloomBlueprint> Bloom           {};                // [-]   - Inflorescence that rises through the middle of the crown
    float                                  BloomShare      = 0.0f;            // [0-1] - Adult shoots in flower
    float                                  BloomLean       = 14.0f;           // [°]   - Tilt of its stalk
    float                                  JuvenileVigour  = 0.0f;            // [-]   - Shoots below this vigour are suckers without flowers
    float                                  JuvenileBreadth = 0.55f;           // [-]   - Leaf width of suckers
};

class SheathedCrownGrowth final : public IShootRule
{
public:
    explicit SheathedCrownGrowth(SheathedCrownProfile Settings) : Profile(std::move(Settings)) {}
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "sheathed_crown"; }
    void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const override;

private:
    SheathedCrownProfile Profile {};
};

} // namespace Frontier::GeometrySpace::Herbaceous
