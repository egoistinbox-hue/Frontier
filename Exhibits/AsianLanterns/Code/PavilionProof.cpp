/*============================================================================================================================================
                                                              PAVILIONPROOF.CPP
============================================================================================================================================*/
// 🧩 Terrace, columns, tie beams, lattice, bracket tiers and a hipped tile roof, all from Engine/GeometrySpace/Procedural/EastAsian

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Exhibits/AsianLanterns/Code/PavilionProof.h"

namespace Frontier::Exhibits
{

using namespace GeometrySpace::EastAsian;

PavilionWork ConstructPavilionProof(uint32_t Seed)
{
    PavilionWork Work(0xBA71ull + Seed);
    Work.Assembly.Title = "Pavilion bay";
    Work.Assembly.OpenVolume({}, {});
    Work.Policy.Reach = 0.004f; // [m] - Metre-scale work is cut to coarser tolerances
    JoineryBench Bench { Work.Assembly, Work.Assembly.Random.Derive(0xBu) };
    Bench.Timber = { { 0.300f, 0.024f, 0.012f }, FinishCategory::Lacquer, 0.10f };

    const float      Width = Bench.Random.NextBetween(4.0f, 4.6f), Depth = Bench.Random.NextBetween(3.0f, 3.4f), ColumnHeight = 3.05f, Radius = 0.135f;
    const PlanFigure Plan  = PlanFigure::FormulateRectangle(Width, Depth);

    // Terrace: the lamp pedestal, forty times larger
    PedestalSpecification Terrace {};
    Terrace.Height = 0.62f; Terrace.WaistInset = 0.10f; Terrace.PetalCount = 0u;
    const float Floor = AdmitPedestal(Bench, Plan.Enlarge(0.80f), 0.0f, Terrace);
    AdmitColumns(Bench, Plan, Floor - 0.002f, Floor + ColumnHeight, Radius, Terrace.Stone);

    // Tie beams between the columns, lattice transoms, a balustrade on the terrace edge
    const float Beam = Floor + ColumnHeight - 0.20f, Transom = Beam - 0.52f;
    AdmitRails(Bench, Plan, 0.0f, Beam, 0.16f, 0.30f, false);
    AdmitRails(Bench, Plan, 0.0f, Transom, 0.11f, 0.14f, false);
    JoineryBench Joinery = Bench;
    Joinery.Timber = { { 0.018f, 0.120f, 0.082f }, FinishCategory::Lacquer, 0.10f };
    AdmitLatticeRing(Joinery, Plan, 0.0f, Transom + 0.07f, Beam - 0.15f, 0.20f, LatticeCategory::SteppedBrocade, 0.028f, 0.045f);
    AdmitSpandrels(Bench, Plan, 0.02f, Transom - 0.07f, 0.55f, Radius * 2.2f);
    AdmitBalustrade(Bench, Plan.Enlarge(0.62f), 0.0f, Floor - 0.004f, 0.62f, 0.095f);
    AdmitBoard(Bench, Plan, 0.12f, Floor + ColumnHeight - 0.055f, 0.075f);

    // Two bracket tiers on a 7 cm timber grade carry the eaves purlin
    BracketSpecification Cluster {};
    Cluster.TimberGrade = 0.070f; Cluster.TierCount = 2u;
    const float Seat = Floor + ColumnHeight + 0.018f, Upper = Seat + MeasureBracketHeight(Cluster);
    AdmitBracketRing(Bench, Plan, 0.0f, Seat, 3u, Cluster);
    AdmitRails(Bench, Plan.Enlarge(MeasureBracketReach(Cluster)), 0.0f, Upper + 0.055f, 0.13f, 0.12f, false);
    AdmitRails(Bench, Plan.Enlarge(MeasureBracketReach(Cluster) * 0.5f), 0.0f, Upper + 0.055f, 0.13f, 0.12f, false);

    // Hipped roof: the crown offset reaches half the depth, so four slopes close into a ridge
    EavesSpecification Eaves {};
    Eaves.EavesOffset = 1.15f; Eaves.CrownOffset = -Depth * 0.5f + 0.02f; Eaves.EavesHeight = Upper + 0.06f; Eaves.CrownHeight = Upper + 1.85f; Eaves.CornerLift = 0.42f; Eaves.CornerFlare = 0.05f; Eaves.TileCount = 30u; Eaves.BoardThickness = 0.060f; Eaves.BeastsEnabled = true;
    // 📝 Lower the whole roof until its boarding rests on the outer purlin
    const float Descent = (MeasureBracketReach(Cluster) - Eaves.CrownOffset) / (Eaves.EavesOffset - Eaves.CrownOffset);
    const float Shift   = Upper + 0.115f - (EvaluateEaves(Plan, Eaves, 0u, 0.0f, Descent).Z - Eaves.BoardThickness) - 0.022f;
    Eaves.EavesHeight  += Shift;
    Eaves.CrownHeight  += Shift;
    Eaves.Tile = { { 0.045f, 0.052f, 0.060f }, FinishCategory::ClayTile, 0.3f }; Eaves.Ridge = Eaves.Tile;
    (void)AdmitEaves(Bench, Plan, Eaves);
    const float  RidgeHalf = (Width - Depth) * 0.5f + 0.02f;
    const Axis3D West { -RidgeHalf - 0.16f, 0.0f, Eaves.CrownHeight + 0.10f }, East { RidgeHalf + 0.16f, 0.0f, Eaves.CrownHeight + 0.10f };
    Work.Assembly.AdmitShaped("Main ridge", StockCategory::RoofTile, LoadDuty::Span, { Axis3D { 1, 0, 0 }, Axis3D { 0, 1, 0 }, Axis3D { 0, 0, 1 } }, Bench.Group, Eaves.Ridge, [&](BuildingSurface& Surface)
    {
        AuthorBar(Surface, West, East, 0.17f, 0.30f, { 0, 0, 1 });
        (void)AuthorSculpture(Surface, RetrieveDragonHead(), West + Axis3D { 0.10f, 0, 0.12f }, { 1.0f, 0.0f, 0.25f }, { 0, 0, 1 }, 0.62f);
        (void)AuthorSculpture(Surface, RetrieveDragonHead(), East + Axis3D { -0.10f, 0, 0.12f }, { -1.0f, 0.0f, 0.25f }, { 0, 0, 1 }, 0.62f);
    });
    for (const float Fraction : { -0.27f, 0.27f }) Work.HangPoints.push_back({ Width * Fraction, -Depth * 0.5f, Transom - 0.07f });
    return Work;
}

} // namespace Frontier::Exhibits
