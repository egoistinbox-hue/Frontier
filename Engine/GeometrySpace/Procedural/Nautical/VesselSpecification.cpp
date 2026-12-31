/*============================================================================================================================================
                                                         VESSELSPECIFICATION.CPP
============================================================================================================================================*/
// 🧩 Proportion defaults derived from length and breadth, and the seeded variation that turns one design into sister ships

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselSpecification.h"

#include <array>

namespace Frontier::GeometrySpace::Nautical
{

namespace
{

constexpr std::array<const char*, 21u> FirstNames { "Crimson", "Salt", "Widow's", "Black", "Gilded", "Hollow", "Storm", "Drowned", "Iron", "Laughing", "Ashen", "Leeward", "Devil's", "Pale", "Thirsty", "Scarlet", "Midnight", "Bitter", "Ragged", "Copper", "Mourning" };
constexpr std::array<const char*, 21u> SecondNames { "Heron", "Reckoning", "Lantern", "Marrow", "Covenant", "Petrel", "Bargain", "Tithe", "Magpie", "Requiem", "Sovereign", "Cutlass", "Penance", "Tempest", "Adder", "Crown", "Kestrel", "Gallows", "Thorn", "Revenant", "Gannet" };

} // namespace

MastSpecification DescribeMast(MastRig Rig, double Station, double Height, double Rake, int Yards, double Spread, MastTop Top)
{
    return { Rig, Station, Height, Rake, Yards, Spread, Top };
}

VesselSpecification DeriveProportions(const std::string& Key, double Length, double Breadth)
{
    VesselSpecification S {};
    S.Key           = Key;
    S.Length        = Length;
    S.Breadth       = Breadth;
    S.SheerFore     = Length * 0.03;
    S.SheerAft      = Length * 0.036;
    S.StemRake      = Length * 0.09;
    S.SternOverhang = Length * 0.055;
    S.CannonScale   = 0.72 + Length * 0.0072;
    S.Bowsprit      = Length * 0.27;
    S.Jibboom       = Length * 0.14;
    S.ProwReach     = Length * 0.085;
    S.FigureScale   = 0.62 + Length * 0.011;
    S.WindowColumns = static_cast<int>(RoundHalfUp(Clamp(Breadth * 0.62, 3.0, 8.0)));
    return S;
}

VesselSpecification VarySpecification(const VesselSpecification& Source, int64_t Seed)
{
    const SeededStream Root(Seed * 31 + static_cast<int64_t>(Source.Key.size()) * 7);
    SeededStream Form = Root.Derive(1), Rig = Root.Derive(2), Finish = Root.Derive(3), Name = Root.Derive(4);
    const auto   Near    = [](SeededStream& Stream, double x, double Amount) { return x * (1.0 + Stream.NextSigned() * Amount); };
    const double Stretch = 1.0 + Form.NextSigned() * 0.07;

    VesselSpecification V = Source;
    V.Seed = Seed;
    const char* First = FirstNames[static_cast<std::size_t>(Name.NextIndex(static_cast<int>(FirstNames.size())))];
    V.Name            = std::string(First) + " " + SecondNames[static_cast<std::size_t>(Name.NextIndex(static_cast<int>(SecondNames.size())))];

    V.Length         *= Stretch;
    V.Breadth         = Near(Form, V.Breadth * Stretch, 0.05);
    V.Draft           = Near(Form, V.Draft, 0.06);
    V.Freeboard       = Near(Form, V.Freeboard, 0.04);
    V.SheerFore       = Near(Form, V.SheerFore, 0.25);
    V.SheerAft        = Near(Form, V.SheerAft, 0.25);
    V.StemRake        = Near(Form, V.StemRake, 0.2);
    V.SternOverhang   = Near(Form, V.SternOverhang, 0.18);
    V.Tumblehome      = Near(Form, V.Tumblehome, 0.25);
    V.BowFullness     = Near(Form, V.BowFullness, 0.09);
    V.TransomFraction = Clamp(Near(Form, V.TransomFraction, 0.08), 0.4, 0.8);
    V.QuarterReach    = Near(Form, V.QuarterReach, 0.09);
    V.PoopReach       = std::min(Near(Form, V.PoopReach, 0.12), V.QuarterReach * 0.72);
    for (MastSpecification& M : V.Masts)
    {
        M.Station = Clamp(M.Station + Rig.NextSigned() * 0.012, 0.08, 0.9);
        M.Height  = Near(Rig, M.Height * Stretch, 0.05);
        M.Rake   += Rig.NextSigned() * 0.022;
        M.Spread  = Near(Rig, M.Spread, 0.06);
    }
    V.Bowsprit      = Near(Rig, V.Bowsprit * Stretch, 0.1);
    V.BowspritPitch = Near(Rig, V.BowspritPitch, 0.14);

    if (Finish.NextChance(0.55)) V.Figurehead = static_cast<FigureheadCategory>(1 + Finish.NextIndex(8));
    if (Finish.NextChance(0.6)) V.Crest = static_cast<CrestStyle>(Finish.NextIndex(5));
    V.Weathering = Clamp(Near(Finish, V.Weathering, 0.4), 0.1, 1.0);
    V.Tatter     = Clamp(Near(Finish, V.Tatter, 0.6), 0.0, 1.0);
    VesselPigments& g = V.Pigments;
    for (Axis3* Pigment : { &g.Topside, &g.Band, &g.Wale, &g.Bottom, &g.Deck, &g.Lining, &g.Trim, &g.Spar, &g.Sail, &g.Accent, &g.Figure })
    {
        const double Lift = 1.0 + Finish.NextSigned() * 0.24, Warm = Finish.NextSigned() * 0.08;
        *Pigment = { Pigment->X * (Lift + Warm), Pigment->Y * Lift, Pigment->Z * (Lift - Warm) };
    }
    return V;
}

} // namespace Frontier::GeometrySpace::Nautical
