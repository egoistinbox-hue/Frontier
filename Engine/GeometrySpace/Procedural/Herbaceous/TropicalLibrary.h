/*============================================================================================================================================
                                                             TROPICALLIBRARY.H
============================================================================================================================================*/
// 🧩 Tropical giants and foliage plants: banana relatives, elephant ears and other aroids, heliconias, gingers, prayer plants and their allies

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSpeciesRegistry.h"

namespace Frontier::GeometrySpace::Herbaceous
{

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Banana relatives
[[nodiscard]] PlantSpecies FormulateDessertBanana();       // Musa acuminata
[[nodiscard]] PlantSpecies FormulateJapaneseBanana();      // Musa basjoo
[[nodiscard]] PlantSpecies FormulateEthiopianBanana();     // Ensete ventricosum
[[nodiscard]] PlantSpecies FormulateTravellersPalm();      // Ravenala madagascariensis
[[nodiscard]] PlantSpecies FormulateCraneFlower();         // Strelitzia reginae
[[nodiscard]] PlantSpecies FormulateHangingLobsterClaw();  // Heliconia rostrata
[[nodiscard]] PlantSpecies FormulateMacawFlower();         // Heliconia bihai

// Aroids
[[nodiscard]] PlantSpecies FormulateSwissCheesePlant();    // Monstera deliciosa
[[nodiscard]] PlantSpecies FormulateGiantTaro();           // Alocasia macrorrhizos
[[nodiscard]] PlantSpecies FormulateKrisPlant();           // Alocasia sanderiana
[[nodiscard]] PlantSpecies FormulateTaro();                // Colocasia esculenta
[[nodiscard]] PlantSpecies FormulateArrowleafElephantEar(); // Xanthosoma sagittifolium
[[nodiscard]] PlantSpecies FormulateTreePhilodendron();    // Philodendron bipinnatifidum
[[nodiscard]] PlantSpecies FormulateVelvetPhilodendron();  // Philodendron gloriosum
[[nodiscard]] PlantSpecies FormulateFlamingoFlower();      // Anthurium andraeanum
[[nodiscard]] PlantSpecies FormulateAngelWings();          // Caladium bicolor
[[nodiscard]] PlantSpecies FormulateTitanArum();           // Amorphophallus titanum

// Gingers, prayer plants and allies
[[nodiscard]] PlantSpecies FormulateIndianShot();          // Canna indica
[[nodiscard]] PlantSpecies FormulateTorchGinger();         // Etlingera elatior
[[nodiscard]] PlantSpecies FormulateBeehiveGinger();       // Zingiber spectabile
[[nodiscard]] PlantSpecies FormulateRattlesnakePlant();    // Goeppertia crotalifera
[[nodiscard]] PlantSpecies FormulatePeacockPlant();        // Goeppertia makoyana
[[nodiscard]] PlantSpecies FormulateBatFlower();           // Tacca chantrieri

void RegisterTropicalLibrary(PlantSpeciesRegistry& Registry);

} // namespace Frontier::GeometrySpace::Herbaceous
