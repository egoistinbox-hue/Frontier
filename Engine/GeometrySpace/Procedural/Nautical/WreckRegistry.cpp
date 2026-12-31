/*============================================================================================================================================
                                                             WRECKREGISTRY.CPP
============================================================================================================================================*/
// 🧩 Fourteen authored sites across five kinds of ground and every degree of decay, plus the rules that derive further ones

//------------------------------------------------------------------------------------------------------------------------
//                                                       INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/WreckRegistry.h"

#include <array>

namespace Frontier::GeometrySpace::Nautical
{

namespace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    AUTHORED SITES
//------------------------------------------------------------------------------------------------------------------------

WreckSpecification SiteRequiemShoal()
{
    WreckSpecification W {};
    W.Key = "requiem-shoal"; W.Name = "The Requiem on Gallows Shoal"; W.Vessel = "hollow-requiem"; W.Seed = 11; W.Ground = GroundCategory::Shoal;
    W.Light = "Moonlit fog"; W.Cause = "Ran on at speed, back broken by the ebb";
    W.Story = "Her bow climbed the bar and stayed. The stern had deep water under it, so it kept going.";
    W.Age = 0.55; W.Roll = -13; W.Pitch = 5; W.Yaw = 14; W.Bury = 1.1; W.Hog = 0.3; W.Splay = 0.05; W.Strip = 0.4; W.DeckLoss = 0.45; W.Canvas = 0.45;
    W.Growth = 0.7; W.Sediment = 0.15; W.Scatter = 0.7;
    W.Cuts = { { 0.47, 2.6, 9, -9, 13, 1.7 } };
    W.Masts = { MastFate::Leaning, MastFate::Overside, MastFate::Stump };
    return W;
}

WreckSpecification SiteSovereignReef()
{
    WreckSpecification W {};
    W.Key = "sovereign-reef"; W.Name = "Scarlet Sovereign, third tide"; W.Vessel = "scarlet-sovereign"; W.Seed = 4; W.Ground = GroundCategory::Shoal;
    W.Light = "Ember dusk"; W.Cause = "Holed below the wale, settled upright";
    W.Story = "Three tides old. The paint is still wet-looking and the red canvas still tries to sail.";
    W.Age = 0.12; W.Roll = 17; W.Pitch = -6; W.Yaw = -22; W.Bury = 0.9; W.Hog = 0.05; W.Splay = 0; W.Strip = 0.16; W.DeckLoss = 0.15; W.Canvas = 0.75;
    W.Growth = 0.05; W.Sediment = 0.05; W.Scatter = 0.9;
    W.Masts = { MastFate::Standing, MastFate::Overside, MastFate::Standing };
    W.Breaches = { { 0.62, 0.4, 2.3, -1 }, { 0.44, 1.6, 1.6, -1 }, { 0.74, 2.6, 1.2, -1 }, { 0.34, 0.2, 1.7, 1 } };
    return W;
}

WreckSpecification SiteBargainBeach()
{
    WreckSpecification W {};
    W.Key = "bargain-beach"; W.Name = "Bones of the Bargain"; W.Vessel = "merciful-bargain"; W.Seed = 7; W.Ground = GroundCategory::Beach;
    W.Light = "Pale dawn"; W.Cause = "Driven ashore, forty winters of surf";
    W.Story = "Everything soft has gone. What is left is keel, frames and the question of who burned the rest.";
    W.Age = 0.95; W.Roll = 9; W.Pitch = 1; W.Yaw = 28; W.Bury = 1.9; W.Hog = 0.35; W.Splay = 0.2; W.Strip = 0.98; W.DeckLoss = 1; W.Canvas = 0;
    W.Growth = 0.4; W.Sediment = 0.5; W.Scatter = 0.6;
    W.Cuts = { { 0.66, 1.6, -6, 3, -4, 0.2 } };
    W.Masts = { MastFate::Gone, MastFate::Stump, MastFate::Gone };
    return W;
}

WreckSpecification SiteLanternAbyss()
{
    WreckSpecification W {};
    W.Key = "lantern-abyss"; W.Name = "Leeward Lantern, eleven fathoms"; W.Vessel = "leeward-lantern"; W.Seed = 21; W.Ground = GroundCategory::Abyss;
    W.Light = "Drowned"; W.Cause = "Foundered under her own silver";
    W.Story = "The castles outlived the crew. Coral has taken the gilding and left the shape.";
    W.Age = 0.6; W.Roll = 21; W.Pitch = -3; W.Yaw = 8; W.Bury = 1.6; W.Hog = 0.28; W.Splay = 0.08; W.Strip = 0.5; W.DeckLoss = 0.6; W.Canvas = 0.12;
    W.Growth = 0.95; W.Sediment = 0.6; W.Scatter = 1;
    W.Cuts = { { 0.6, 1.9, 7, 5, -9, 0.6 } };
    W.Masts = { MastFate::Overside, MastFate::Stump, MastFate::Gone };
    return W;
}

WreckSpecification SiteTempestAbyss()
{
    WreckSpecification W {};
    W.Key = "tempest-abyss"; W.Name = "Devil's Tempest, magazine wreck"; W.Vessel = "devils-tempest"; W.Seed = 13; W.Ground = GroundCategory::Abyss;
    W.Light = "Drowned"; W.Cause = "Powder store, both halves sank apart";
    W.Story = "Two halves of a three-decker with nothing between them but guns.";
    W.Age = 0.45; W.Roll = 6; W.Pitch = 0; W.Yaw = 0; W.Bury = 1.8; W.Hog = 0.1; W.Splay = 0.1; W.Strip = 0.42; W.DeckLoss = 0.55; W.Canvas = 0;
    W.Growth = 0.75; W.Sediment = 0.45; W.Scatter = 1;
    W.Cuts = { { 0.36, 9.5, -31, 4, 24, 0.4 }, { 0.55, 4.5, 16, -4, -19, 0.2 } };
    W.Masts = { MastFate::Overside, MastFate::Gone, MastFate::Gone };
    return W;
}

WreckSpecification SiteDragonDunes()
{
    WreckSpecification W {};
    W.Key = "dragon-dunes"; W.Name = "The Dragon in the Dunes"; W.Vessel = "thirsty-adder"; W.Seed = 3; W.Ground = GroundCategory::Dunes;
    W.Light = "Trade noon"; W.Cause = "River moved, ship did not";
    W.Story = "The delta silted up behind her in one season. Now the nearest water is a rumour.";
    W.Age = 0.7; W.Roll = 24; W.Pitch = 4; W.Yaw = -16; W.Bury = 1.5; W.Hog = 0.4; W.Splay = 0.06; W.Strip = 0.58; W.DeckLoss = 0.65; W.Canvas = 0.3;
    W.Growth = 0; W.Sediment = 0.85; W.Scatter = 0.5;
    W.Masts = { MastFate::Leaning, MastFate::Standing, MastFate::Stump };
    return W;
}

WreckSpecification SitePenitentGale()
{
    WreckSpecification W {};
    W.Key = "penitent-gale"; W.Name = "Iron Penitent, still going down"; W.Vessel = "iron-penitent"; W.Seed = 6; W.Ground = GroundCategory::Swell;
    W.Light = "Gale"; W.Cause = "Broke her back between two seas";
    W.Story = "The bow is still afloat on trapped air. It has perhaps ten minutes.";
    W.Age = 0.08; W.Roll = -15; W.Pitch = 21; W.Yaw = 0; W.Bury = 0; W.Hog = 0; W.Splay = 0; W.Strip = 0.14; W.DeckLoss = 0.22; W.Canvas = 0.6;
    W.Growth = 0; W.Sediment = 0; W.Scatter = 0.9;
    W.Cuts = { { 0.45, 3.4, -9, -17, 11, 3.4 } };
    W.Masts = { MastFate::Leaning, MastFate::Overside, MastFate::Overside };
    W.Breaches = { { 0.66, 2.2, 2.6, -1 }, { 0.3, 3.4, 2.1, -1 }, { 0.56, 4.4, 1.5, 1 } };
    return W;
}

WreckSpecification SiteHeronShoal()
{
    WreckSpecification W {};
    W.Key = "heron-shoal"; W.Name = "Ragged Heron, on her beam ends"; W.Vessel = "ragged-heron"; W.Seed = 9; W.Ground = GroundCategory::Shoal;
    W.Light = "Gale"; W.Cause = "Careened and never righted";
    W.Story = "Hove down for cleaning when the weather changed. The tackles held; the ship did not.";
    W.Age = 0.3; W.Roll = 63; W.Pitch = 3; W.Yaw = 35; W.Bury = 0.7; W.Hog = 0.12; W.Splay = 0.02; W.Strip = 0.3; W.DeckLoss = 0.35; W.Canvas = 0.35;
    W.Growth = 0.35; W.Sediment = 0.1; W.Scatter = 0.6;
    W.Masts = { MastFate::Standing, MastFate::Stump };
    W.Breaches = { { 0.55, -0.6, 2.4, -1 }, { 0.38, 0.8, 1.5, -1 } };
    return W;
}

WreckSpecification SiteCrownGarden()
{
    WreckSpecification W {};
    W.Key = "crown-garden"; W.Name = "Garden of the Drowned Crown"; W.Vessel = "drowned-crown"; W.Seed = 15; W.Ground = GroundCategory::Abyss;
    W.Light = "Drowned"; W.Cause = "Scuttled, then grown over";
    W.Story = "More reef than ship. The kraken on her bow has company now.";
    W.Age = 0.75; W.Roll = -11; W.Pitch = 2; W.Yaw = -12; W.Bury = 1.2; W.Hog = 0.25; W.Splay = 0.12; W.Strip = 0.68; W.DeckLoss = 0.8; W.Canvas = 0;
    W.Growth = 1; W.Sediment = 0.55; W.Scatter = 0.7;
    W.Masts = { MastFate::Stump, MastFate::Leaning };
    return W;
}

WreckSpecification SiteRevenantBeach()
{
    WreckSpecification W {};
    W.Key = "revenant-beach"; W.Name = "Gilded Revenant, picked clean"; W.Vessel = "gilded-revenant"; W.Seed = 12; W.Ground = GroundCategory::Beach;
    W.Light = "Ember dusk"; W.Cause = "Beached in chase, stripped in a week";
    W.Story = "They took the gold leaf, the guns and the bells. They left the staircase because nobody could agree who owned it.";
    W.Age = 0.4; W.Roll = -19; W.Pitch = -2; W.Yaw = 24; W.Bury = 1.5; W.Hog = 0.22; W.Splay = 0.07; W.Strip = 0.48; W.DeckLoss = 0.5;
    W.Canvas = 0.25; W.Growth = 0.25; W.Sediment = 0.3; W.Scatter = 0.8;
    W.Cuts = { { 0.71, 2.2, 14, 6, 8, 0.5 } };
    W.Masts = { MastFate::Overside, MastFate::Stump, MastFate::Leaning, MastFate::Gone };
    return W;
}

WreckSpecification SiteGannetRibs()
{
    WreckSpecification W {};
    W.Key = "gannet-ribs"; W.Name = "Gannet Cay"; W.Vessel = "bitter-gannet"; W.Seed = 2; W.Ground = GroundCategory::Beach; W.Light = "Trade noon";
    W.Cause = "Rotted at her moorings";
    W.Story = "A small wreck with good shade. Local children call it the whale.";
    W.Age = 0.9; W.Roll = -7; W.Pitch = 0; W.Yaw = -30; W.Bury = 1.25; W.Hog = 0.18; W.Splay = 0.18; W.Strip = 0.92; W.DeckLoss = 0.95; W.Canvas = 0;
    W.Growth = 0.2; W.Sediment = 0.55; W.Scatter = 0.4;
    W.Masts = { MastFate::Stump };
    return W;
}

WreckSpecification SiteCovenantKelp()
{
    WreckSpecification W {};
    W.Key = "covenant-kelp"; W.Name = "Black Covenant, keel up"; W.Vessel = "black-covenant"; W.Seed = 19; W.Ground = GroundCategory::Abyss;
    W.Light = "Drowned"; W.Cause = "Capsized in the turn, guns run out";
    W.Story = "She rolled with every port open. The masts went into the seabed like piles.";
    W.Age = 0.5; W.Roll = 148; W.Pitch = -2; W.Yaw = 18; W.Bury = 2.4; W.Hog = 0.2; W.Splay = 0.03; W.Strip = 0.46; W.DeckLoss = 0.5; W.Canvas = 0;
    W.Growth = 0.85; W.Sediment = 0.35; W.Scatter = 0.9;
    W.Cuts = { { 0.4, 1.2, -5, 3, 6, 0.3 } };
    W.Masts = { MastFate::Gone, MastFate::Gone, MastFate::Gone };
    return W;
}

WreckSpecification SiteMarrowDunes()
{
    WreckSpecification W {};
    W.Key = "marrow-dunes"; W.Name = "Marrow Station"; W.Vessel = "royal-marrow"; W.Seed = 8; W.Ground = GroundCategory::Dunes;
    W.Light = "Ember dusk"; W.Cause = "Hauled inland by a storm surge";
    W.Story = "Two miles from the sea and still flying a flag. Someone sets fresh lamps in her stern. Nobody admits to it.";
    W.Age = 0.62; W.Roll = 12; W.Pitch = -3; W.Yaw = 6; W.Bury = 2; W.Hog = 0.4; W.Splay = 0.09; W.Strip = 0.55; W.DeckLoss = 0.6; W.Canvas = 0.3;
    W.Growth = 0; W.Sediment = 0.9; W.Scatter = 0.6;
    W.Cuts = { { 0.58, 2.9, -13, 7, -11, 0.4 } };
    W.Masts = { MastFate::Stump, MastFate::Standing, MastFate::Overside };
    return W;
}

WreckSpecification SiteReckoningSwell()
{
    WreckSpecification W {};
    W.Key = "reckoning-swell"; W.Name = "The Last of the Reckoning"; W.Vessel = "midnight-reckoning"; W.Seed = 5; W.Ground = GroundCategory::Swell;
    W.Light = "Moonlit fog"; W.Cause = "Dismasted, abandoned, still adrift";
    W.Story = "Seen four times since spring. Always at night, always closer to the harbour.";
    W.Age = 0.35; W.Roll = 11; W.Pitch = -5; W.Yaw = 0; W.Bury = 0; W.Hog = 0.15; W.Splay = 0; W.Strip = 0.28; W.DeckLoss = 0.3; W.Canvas = 0.55;
    W.Growth = 0.45; W.Sediment = 0; W.Scatter = 0.5;
    W.Masts = { MastFate::Overside, MastFate::Leaning, MastFate::Standing };
    W.Breaches = { { 0.6, 2.8, 2.2, -1 }, { 0.36, 3.6, 1.7, -1 }, { 0.7, 3, 1.6, 1 } };
    return W;
}

[[nodiscard]] double Share(double x) noexcept { return std::max(0.0, std::min(1.0, x)); }

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                   PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

const std::vector<WreckSpecification>& EnumerateWrecks()
{
    static const std::vector<WreckSpecification> Sites {
        SiteRequiemShoal(),
        SiteSovereignReef(),
        SiteBargainBeach(),
        SiteLanternAbyss(),
        SiteTempestAbyss(),
        SiteDragonDunes(),
        SitePenitentGale(),
        SiteHeronShoal(),
        SiteCrownGarden(),
        SiteRevenantBeach(),
        SiteGannetRibs(),
        SiteCovenantKelp(),
        SiteMarrowDunes(),
        SiteReckoningSwell(),
    };
    return Sites;
}

const WreckSpecification& QueryWreck(std::string_view Key)
{
    for (const WreckSpecification& Entry : EnumerateWrecks())
    {
        if (Entry.Key == Key) return Entry;
    }
    return EnumerateWrecks().front();
}

WreckSpecification VaryWreck(const WreckSpecification& W, int64_t Seed, double Age)
{
    SeededStream R(Seed * 53 + static_cast<int64_t>(W.Key.size()));
    const auto   Near  = [&](double x, double k) { return x * (1.0 + R.NextSigned() * k); };
    const double Shift = Age - W.Age;
    WreckSpecification Out = W;
    Out.Seed = Seed;
    Out.Age  = Age;
    Out.Cuts.clear();
    if (!W.Cuts.empty() || R.NextChance(0.55))
    {
        const std::vector<HullCut> Source = !W.Cuts.empty() ? W.Cuts : std::vector<HullCut> { HullCut { 0.4 + 0.25 * R.NextUnit(), 1.4, 7.0, 4.0, 6.0, 0.4 } };
        for (const HullCut& c : Source)
        {
            HullCut Cut {};
            Cut.Station = Share(c.Station + R.NextSigned() * 0.08);
            Cut.Gap     = Near(c.Gap, 0.5);
            Cut.Yaw     = c.Yaw * (R.NextChance(0.5) ? 1.0 : -1.0);
            Cut.Yaw    *= 0.5 + R.NextUnit();
            Cut.Pitch   = Near(c.Pitch, 0.6);
            Cut.Roll    = Near(c.Roll, 0.7);
            Cut.Drop    = Near(c.Drop, 0.5);
            Out.Cuts.push_back(Cut);
        }
    }
    Out.Roll     = W.Roll * (R.NextChance(0.5) ? 1.0 : -1.0);
    Out.Roll    *= 0.7 + 0.6 * R.NextUnit();
    Out.Pitch    = Near(W.Pitch, 0.8);
    Out.Yaw      = W.Yaw + R.NextSigned() * 30.0;
    Out.Strip    = Share(W.Strip + Shift * 0.9 + R.NextSigned() * 0.08);
    Out.DeckLoss = Share(W.DeckLoss + Shift * 0.9 + R.NextSigned() * 0.1);
    Out.Splay    = std::max(0.0, W.Splay + Shift * 0.16);
    Out.Hog      = std::max(0.0, W.Hog + Shift * 0.3);
    Out.Growth   = Share(W.Growth + (W.Ground == GroundCategory::Dunes ? 0.0 : Shift * 0.6));
    Out.Canvas   = Share(W.Canvas - Shift);
    for (MastFate& Fate : Out.Masts)
    {
        if (R.NextChance(0.5 + std::abs(Shift))) Fate = static_cast<MastFate>(std::min(4, static_cast<int>(std::floor(R.NextUnit() * 3.2 + Age * 2.2))));
    }
    return Out;
}

WreckSpecification DeriveWreck(const VesselSpecification& Vessel, GroundCategory Ground, double Age, int64_t Seed)
{
    static constexpr std::array<const char*, 5u> Beds { "shoal", "beach", "abyss", "dunes", "swell" };
    SeededStream R(Seed * 97 + static_cast<int64_t>(Vessel.Key.size()));
    WreckSpecification W {};
    W.Key    = Vessel.Key + "-" + Beds[static_cast<std::size_t>(Ground)];
    W.Name   = "Wreck of the " + Vessel.Name;
    W.Vessel = Vessel.Key;
    W.Seed   = Seed;
    W.Ground = Ground;
    W.Light  = Ground == GroundCategory::Abyss ? "Drowned" : Vessel.Light;
    W.Cause  = "Lost without witnesses";
    W.Age    = Age;
    // Long hulls break their backs; short ones usually lie down whole
    if (R.NextChance(Share((Vessel.Length - 24.0) / 20.0)))
    {
        HullCut Cut {};
        Cut.Station = R.NextBetween(0.36, 0.66);
        Cut.Gap     = R.NextBetween(1.0, 3.4);
        Cut.Yaw     = R.NextSigned() * 14.0;
        Cut.Pitch   = R.NextSigned() * 9.0;
        Cut.Roll    = R.NextSigned() * 13.0;
        Cut.Drop    = R.NextBetween(0.2, 1.4);
        W.Cuts.push_back(Cut);
    }
    W.Roll     = R.NextSigned() * 26.0;
    W.Pitch    = R.NextSigned() * 5.0;
    W.Yaw      = R.NextSigned() * 30.0;
    W.Bury     = Ground == GroundCategory::Swell ? 0.0 : Vessel.Draft * R.NextBetween(0.24, 0.42);
    W.Hog      = 0.4 * Age;
    W.Splay    = 0.18 * Age * Age;
    W.Strip    = Share(Age * R.NextBetween(0.85, 1.05));
    W.DeckLoss = Share(Age * R.NextBetween(0.9, 1.1));
    W.Canvas   = Share(0.8 - Age);
    W.Growth   = Ground == GroundCategory::Dunes ? 0.0 : Share(Age * (Ground == GroundCategory::Abyss ? 1.3 : 0.7));
    W.Sediment = Ground == GroundCategory::Swell ? 0.0 : Share(0.15 + Age * 0.6);
    W.Scatter  = R.NextBetween(0.4, 1.0);
    for (std::size_t i = 0u; i < Vessel.Masts.size(); ++i) W.Masts.push_back(static_cast<MastFate>(std::min(4, static_cast<int>(std::floor(R.NextUnit() * 3.2 + Age * 2.2)))));
    return W;
}

} // namespace Frontier::GeometrySpace::Nautical
