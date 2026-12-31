/*============================================================================================================================================
                                                           STOREROOMGENERATOR.CPP
============================================================================================================================================*/
// 🧩 Full-height brick walls, sawn ridge roof and one uniform sheet colour, assembled from the same builders as the shanties

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/StoreroomGenerator.h"
#include "Engine/GeometrySpace/Procedural/Structural/EnclosureConstruction.h"

namespace Frontier::GeometrySpace::Structural
{

BuildingAssembly ConstructStoreroom(uint32_t Seed)
{
    BuildingAssembly Assembly(0xB41C0000ull + Seed);
    Assembly.Title     = "Brick storeroom";
    Assembly.Programme = "Not a shack: straight brick walls and a sawn ridge roof from the same foundation.";
    MaterialPalette Palette {};
    Palette.PaintPigments = { { 0.05f, 0.16f, 0.12f } };
    Palette.PaintChance   = 0.0f;
    Palette.Weathering    = 0.12f;

    EnclosureSpecification Enclosure {};
    Enclosure.Width         = Assembly.Random.NextBetween(3.6f, 4.6f);
    Enclosure.Depth         = Assembly.Random.NextBetween(3.0f, 3.6f);
    Enclosure.Masonry       = MasonryCategory::Brick;
    Enclosure.MasonryHeight = 2.325f;
    Enclosure.PlateHeight   = 2.40f;
    Enclosure.PostBreadth   = 0.10f;
    Enclosure.Walls[0].Openings.push_back({ OpeningCategory::PanelDoor, 0.5f, 0.85f, 0.0f, 1.95f });
    Enclosure.Walls[0].Openings.push_back({ OpeningCategory::GlazedWindow, Enclosure.Width - 1.5f, 0.95f, 0.9f, 1.8f });
    Enclosure.Walls[1].Openings.push_back({ OpeningCategory::GlazedWindow, 1.1f, 0.8f, 0.9f, 1.8f });

    PitchField Pitch {};
    Pitch.Slope          = 0.36f;
    Pitch.PivotY         = Enclosure.Depth * 0.5f;
    Pitch.RampLow        = 1.2f;
    Pitch.RampHigh       = 2.325f;
    Pitch.RidgeCondition = true;
    Assembly.OpenVolume({}, Pitch);
    ConstructEnclosure(Assembly, Enclosure, Palette);

    RoofSpecification Roof {};
    Roof.Category       = RoofCategory::BoxRib;
    Roof.RidgeCondition = true;
    Roof.PatchCount     = 0u;
    ConstructRoof(Assembly, Enclosure, Roof, Palette);
    Assembly.Traits = { "Load-bearing brick walls", "Ridge roof, one sheet colour", "No settlement field" };
    Assembly.AppendInspection("Same foundation", "Masonry, openings and roof come from the shared builders", { 0.0f, 0.0f, 1.2f }, NormalizeAxis({ -1.0f, -1.0f, 0.2f }), 2.6f);
    Assembly.DeriveJoints();
    Assembly.AuthorFastenings();
    return Assembly;
}

} // namespace Frontier::GeometrySpace::Structural
