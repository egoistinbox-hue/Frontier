/*============================================================================================================================================
                                                       HERBACEOUSGROWTHVALIDATION.CPP
============================================================================================================================================*/
// 🧩 Validates determinism, closed stems, water behaviour, extremes, registry integration and runtime extension of the plant generators

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Herbaceous/BroadLamina.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/FernBlueprint.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/HerbaceousGenerator.h"
#include "Engine/GeometrySpace/Procedural/Herbaceous/PlantSite.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <map>
#include <memory>
#include <set>
#include <string>
#include <utility>

using namespace Frontier::GeometrySpace;
using namespace Frontier::GeometrySpace::Herbaceous;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

uint32_t FailureCount = 0u; // [cnt] - Failed expectations

void Confirm(bool Condition, const char* Expectation, const std::string& Subject)
{
    if (Condition) return;
    ++FailureCount;
    std::printf("FAILED  %s  [%s]\n", Expectation, Subject.c_str());
}

[[nodiscard]] uint64_t DigestGeometry(const StandGeometry& Geometry)
{
    uint64_t Digest = 0xCBF29CE484222325ull;
    for (const PolygonSurface* Surface : { &Geometry.Stems, &Geometry.Foliage })
    {
        for (const Arboreal::SurfaceVertex& Entry : Surface->Vertices)
        {
            uint32_t Bits[3];
            std::memcpy(Bits, &Entry.Position, sizeof(Bits));
            for (const uint32_t Word : Bits) Digest = (Digest ^ Word) * 0x100000001B3ull;
        }
    }
    return Digest;
}

[[nodiscard]] bool SoundCondition(const StandGeometry& Geometry)
{
    for (const PolygonSurface* Surface : { &Geometry.Stems, &Geometry.Foliage })
    {
        for (const Arboreal::SurfaceVertex& Entry : Surface->Vertices)
        {
            const bool Finite = std::isfinite(Entry.Position.X) && std::isfinite(Entry.Position.Y) && std::isfinite(Entry.Position.Z)
                             && std::abs(Arboreal::EvaluateLength(Entry.Normal) - 1.0f) < 1.0e-2f && Entry.Exposure >= 0.0f && Entry.Exposure <= 1.0f && Entry.LimbIndex < Geometry.Organs.size();
            if (!Finite) return false;
        }
    }
    return Geometry.Stems.Faces.empty() || Arboreal::AuditSurface(Geometry.Stems).ClosedManifoldCondition();
}

// 📝 A habit defined outside the engine: one bare stake per shoot. It proves that new rules need no pipeline change
class StakeGrowth final : public IShootRule
{
public:
    [[nodiscard]] std::string_view QueryRuleToken() const noexcept override { return "stake"; }

    void Grow(PlantSite& Site, ShootSite& Shoot, GrowthRandom Random) const override
    {
        const TubeStation Stations[] =
        {
            { Shoot.Position, 0.01f, { 0.3f, 0.2f, 0.1f } },
            { Shoot.Position + Axis3D { 0.02f * Random.NextSigned(), 0.0f, 0.6f }, 0.006f, { 0.3f, 0.2f, 0.1f } },
        };
        Site.ConstructTube(Stations, 6u, Site.RegisterOrgan(OrganCategory::Stem, Shoot.ShootIndex));
    }
};

void ValidateSpecies(const PlantSpecies& Species)
{
    uint64_t FirstDigest = 0u;
    for (uint32_t Seed = 1u; Seed <= 6u; ++Seed)
    {
        StandConfiguration Configuration {};
        Configuration.Seed = Seed;
        const StandGeometry    Geometry = ConstructStand(Species, Configuration);
        const StandStatistics& Counted  = Geometry.Statistics;
        const uint64_t         Digest   = DigestGeometry(Geometry);
        Confirm(SoundCondition(Geometry), "stems are closed and every vertex is finite with a unit normal", Species.Token);
        Confirm(!Species.Assemblage.empty(), "species belongs to a group", Species.Token);
        Confirm(Counted.LaminaCount > 0u && Counted.FoliageTriangles > 1000u, "the stand carries leaves", Species.Token);
        if (Seed == 1u)
        {
            FirstDigest = Digest;
            Confirm(DigestGeometry(ConstructStand(Species, Configuration)) == Digest, "equal seeds reproduce the stand exactly", Species.Token);
            std::printf("%-20s %4.2f m x %4.2f m | %3u shoots | %6u leaves | %3u flower heads | %7u + %7u tris\n", Species.Token.c_str(), static_cast<double>(Counted.Height), static_cast<double>(Counted.Spread),
                Counted.ShootCount, Counted.LaminaCount, Counted.BloomCount, Counted.StemTriangles, Counted.FoliageTriangles);
        }
        else
        {
            Confirm(Digest != FirstDigest, "different seeds grow different stands", Species.Token);
        }
    }

    for (const bool Upper : { false, true })
    {
        StandConfiguration Configuration {};
        Configuration.Seed   = 11u;
        for (const StandParameterEntry& Entry : QueryStandParameters()) Configuration.*Entry.Field = Upper ? Entry.Maximum : Entry.Minimum;
        Confirm(SoundCondition(ConstructStand(Species, Configuration)), Upper ? "largest settings stay valid" : "smallest settings stay valid", Species.Token);
    }
    for (const DetailTier Tier : { DetailTier::Distant, DetailTier::Standard })
    {
        StandConfiguration Configuration {};
        Configuration.Detail          = Tier;
        Configuration.Stature         = std::nanf("");
        Configuration.GroundElevation = [](float X, float Y) { return 0.08f * std::sin(3.0f * X) * std::cos(2.0f * Y); };
        Confirm(SoundCondition(ConstructStand(Species, Configuration)), "coarse tiers, malformed input and uneven ground stay valid", Species.Token);
    }
}

// 📝 Floating pads must follow the real water surface instead of a height baked into the species
void ValidateWater()
{
    const PlantSpecies* Lily = PlantSpeciesRegistry::Global().FindSpecies("white_water_lily");
    Confirm(Lily != nullptr, "white water lily is registered", "water");
    if (Lily == nullptr) return;
    for (const float Elevation : { 0.25f, 0.90f })
    {
        StandConfiguration Configuration {};
        Configuration.WaterElevation = Elevation;
        const StandGeometry Geometry  = ConstructStand(*Lily, Configuration);
        bool                Afloat    = true;
        for (const Arboreal::SurfaceVertex& Entry : Geometry.Foliage.Vertices)
        {
            if (Geometry.Organs[Entry.LimbIndex].Category == OrganCategory::Lamina) Afloat = Afloat && std::abs(Entry.Position.Z - Elevation) < 0.06f;
        }
        Confirm(Afloat, "lily pads lie on the given water surface", "water");
    }
}

// 📝 Floating plants share one film: a second plant may never be placed inside the footprint of the first
void ValidateFilm()
{
    const StandConfiguration Configuration {};
    PlantSite                Site(*PlantSpeciesRegistry::Global().FindSpecies("duckweed"), Configuration);
    Confirm(Site.ClaimFilm({ 0.0f, 0.0f, 0.0f }, 0.004f), "open water can be claimed", "film");
    Confirm(!Site.ClaimFilm({ 0.006f, 0.0f, 0.0f }, 0.004f), "overlapping plants are refused", "film");
    Confirm(Site.ClaimFilm({ 0.009f, 0.0f, 0.0f }, 0.004f), "neighbouring plants fit side by side", "film");
}

// 📝 The expansion may neither lose nor duplicate a species: every token and every scientific name appears once
void ValidateRegister()
{
    const PlantSpeciesRegistry& Registry = PlantSpeciesRegistry::Global();
    for (const char* Token : { "ostrich_fern", "bracken", "royal_fern", "western_sword_fern", "giant_sword_fern", "birds_nest_fern", "northern_maidenhair", "southern_maidenhair", "soft_tree_fern", "coin_spot_tree_fern", "wheki_tree_fern",
                               "soft_rush", "common_spikerush", "softstem_bulrush", "papyrus", "whitetop_sedge", "fringed_sedge", "bottlebrush_sedge", "woolgrass", "tussock_sedge", "broadleaf_cattail", "narrowleaf_cattail", "american_burreed",
                               "pickerelweed", "white_water_lily", "victoria_water_lily", "american_lotus", "sacred_lotus", "golden_club", "swamp_lantern", "yellow_pitcher_plant", "cardinal_flower",
                               "dessert_banana", "japanese_banana", "ethiopian_banana", "travellers_palm", "crane_flower", "hanging_lobster_claw", "macaw_flower", "swiss_cheese_plant", "giant_taro", "kris_plant", "taro", "arrowleaf_elephant_ear",
                               "tree_philodendron", "velvet_philodendron", "flamingo_flower", "angel_wings", "titan_arum", "torch_ginger", "beehive_ginger", "indian_shot", "rattlesnake_plant", "peacock_plant", "bat_flower" })
    {
        Confirm(Registry.FindSpecies(Token) != nullptr, "requested species is registered", Token);
    }
    std::set<std::string> ScientificNames;
    for (const std::unique_ptr<const PlantSpecies>& Species : Registry.QuerySpecies()) Confirm(ScientificNames.insert(Species->BotanicalName).second, "no scientific name appears twice", Species->Token);
    Confirm(Registry.QuerySpecies().size() == 77u, "twenty earlier plants, eighteen ferns, sixteen wetland and twenty-three tropical species are registered", "register");
}

// 📝 Croziers are real fronds: the same blueprint, still coiled. A coiled frond must stay well inside the reach of its opened self
void ValidateVernation()
{
    FrondProfile Profile {};
    Profile.Orders  = { { .PairCount = 18u, .Length = 0.10f }, { .PairCount = 14u, .Length = 0.012f } };
    Profile.Segment = { .Width = 0.9f, .Adnation = 1.0f };
    const FrondLamina        Frond(Profile);
    const PlantSpecies&      Species = *PlantSpeciesRegistry::Global().FindSpecies("ostrich_fern");
    const StandConfiguration Configuration {};
    const auto Measure = [&](float Age)
    {
        PlantSite  Site(Species, Configuration);
        LaminaSite Leaf {};
        Leaf.Basis.Heading  = { 0.0f, 0.0f, 1.0f };
        Leaf.Basis.Facing   = { 1.0f, 0.0f, 0.0f };
        Leaf.Basis.Sideways = Arboreal::EvaluateCross(Leaf.Basis.Heading, Leaf.Basis.Facing);
        Leaf.Pigment        = { 0.1f, 0.2f, 0.05f };
        Leaf.Age            = Age;
        Frond.ConstructLamina(Site, Leaf, GrowthRandom(5u));
        float Highest = 0.0f;
        for (const Arboreal::SurfaceVertex& Entry : Site.Stems.Vertices) Highest = std::max(Highest, Arboreal::EvaluateLength(Entry.Position));
        return Highest;
    };
    const float Coiled  = Measure(0.02f);
    const float Halfway = Measure(0.06f);
    const float Opened  = Measure(0.60f);
    Confirm(Coiled < Halfway && Halfway < Opened && Coiled < 0.45f * Opened, "fronds unroll from crozier to full length", "vernation");
}

// 📝 Ferns rooted below water lengthen their stalks; the green blade has to clear the surface whatever the depth
void ValidateSubmersion()
{
    for (const char* Token : { "virginia_chain_fern", "marsh_fern", "toothed_swamp_fern" })
    {
        for (const float Elevation : { 0.10f, 0.45f })
        {
            StandConfiguration Configuration {};
            Configuration.WaterElevation = Elevation;
            const StandGeometry Geometry = ConstructStand(*PlantSpeciesRegistry::Global().FindSpecies(Token), Configuration);
            std::size_t Tissue = 0u;
            std::size_t Afloat = 0u;
            for (const Arboreal::SurfaceVertex& Entry : Geometry.Foliage.Vertices)
            {
                if (Geometry.Organs[Entry.LimbIndex].Category != OrganCategory::Lamina) continue;
                ++Tissue;
                if (Entry.Position.Z > Elevation) ++Afloat;
            }
            Confirm(Afloat * 100u > Tissue * 97u, "emergent fern blades clear the water", Token);
        }
    }
}

// 📝 The macro tier refines surfaces without changing organs, so it must hold at least the triangles of the hero tier
void ValidateCinematicTier()
{
    for (const std::unique_ptr<const PlantSpecies>& Species : PlantSpeciesRegistry::Global().QuerySpecies())
    {
        StandConfiguration Configuration {};
        Configuration.LeafCount  = 0.3f;
        Configuration.ShootCount = 0.2f;
        const StandGeometry Heroic    = ConstructStand(*Species, Configuration);
        Configuration.Detail          = DetailTier::Cinematic;
        const StandGeometry Cinematic = ConstructStand(*Species, Configuration);
        Confirm(SoundCondition(Cinematic), "the cinematic tier stays valid", Species->Token);
        Confirm(Cinematic.Statistics.FoliageTriangles >= Heroic.Statistics.FoliageTriangles && Cinematic.Statistics.LaminaCount == Heroic.Statistics.LaminaCount, "the cinematic tier refines the same organs", Species->Token);
    }
}

// Count the closed loops formed by open edges: one per undivided sheet, one more for every hole in it.
[[nodiscard]] uint32_t CountOpenLoops(const PolygonSurface& Surface)
{
    std::map<std::pair<uint32_t, uint32_t>, uint32_t> Usage;
    for (const Arboreal::SurfaceFace& Entry : Surface.Faces)
    {
        const uint32_t CornerCount = Entry.Corners[3] == Arboreal::VacantCorner ? 3u : 4u;
        for (uint32_t CornerIndex = 0u; CornerIndex < CornerCount; ++CornerIndex)
        {
            const uint32_t Origin      = Entry.Corners[CornerIndex];
            const uint32_t Destination = Entry.Corners[(CornerIndex + 1u) % CornerCount];
            ++Usage[{ std::min(Origin, Destination), std::max(Origin, Destination) }];
        }
    }
    std::map<uint32_t, uint32_t> Links;
    const auto Resolve = [&](uint32_t Vertex)
    {
        while (Links[Vertex] != Vertex) Vertex = Links[Vertex];
        return Vertex;
    };
    for (const auto& [Edge, Count] : Usage)
    {
        if (Count != 1u) continue;
        Links.try_emplace(Edge.first, Edge.first);
        Links.try_emplace(Edge.second, Edge.second);
        Links[Resolve(Edge.first)] = Resolve(Edge.second);
    }
    uint32_t Loops = 0u;
    for (const auto& [Vertex, Link] : Links) Loops += Vertex == Link ? 1u : 0u;
    return Loops;
}

// Mean height of the leaf tips above the middle of their blades.
[[nodiscard]] float MeasureTipRise(const StandGeometry& Geometry)
{
    std::map<uint32_t, std::array<float, 4u>> Blades; // [-] - Height sum, vertex count, greatest climb, height of the tip
    for (const Arboreal::SurfaceVertex& Entry : Geometry.Foliage.Vertices)
    {
        if (Geometry.Organs[Entry.LimbIndex].Category != OrganCategory::Lamina) continue;
        std::array<float, 4u>& Blade = Blades[Entry.LimbIndex];
        Blade[0] += Entry.Position.Z;
        Blade[1] += 1.0f;
        if (Entry.Parameter.V >= Blade[2])
        {
            Blade[2] = Entry.Parameter.V;
            Blade[3] = Entry.Position.Z;
        }
    }
    float Rise = 0.0f;
    for (const auto& [Organ, Blade] : Blades) Rise += Blade[3] - Blade[0] / Blade[1];
    return Rise / static_cast<float>(std::max<std::size_t>(1u, Blades.size()));
}

// 📝 Tropical species are told apart by anatomy, so the anatomy is measured instead of the outline of one picture
void ValidateTropicalAnatomy()
{
    const PlantSpeciesRegistry& Registry = PlantSpeciesRegistry::Global();
    const auto Construct = [&](const char* Token, const auto& Adjust)
    {
        StandConfiguration Configuration {};
        Configuration.Detail = DetailTier::Standard;
        Adjust(Configuration);
        return ConstructStand(*Registry.FindSpecies(Token), Configuration);
    };
    const auto Typical = [](StandConfiguration&) {};

    // ① Elephant ears: taro hangs from a stalk that ends inside the blade, giant taro points at the sky
    Confirm(MeasureTipRise(Construct("taro", Typical)) < -0.04f, "taro blades hang with their tips down", "taro");
    Confirm(MeasureTipRise(Construct("giant_taro", Typical)) > 0.02f, "giant taro blades point upward", "giant_taro");

    // ② Heterophylly: young swiss cheese leaves are entire, adult ones have windows
    {
        const PlantSpecies&      Species = *Registry.FindSpecies("swiss_cheese_plant");
        const StandConfiguration Configuration {};
        BroadProfile             Profile {};
        Profile.Length   = 0.56f;
        Profile.Venation = FormulateArrowVenation({ .VeinCount = 9u });
        Profile.Division = { .SplitDepth = 0.68f, .WindowShare = 1.0f, .JuvenileScale = 0.42f, .AdultScale = 0.74f };
        const BroadLamina Blade(Profile);
        const auto CountLoops = [&](float Scale)
        {
            PlantSite  Site(Species, Configuration);
            LaminaSite Leaf {};
            Leaf.Basis.Heading  = { 1.0f, 0.0f, 0.0f };
            Leaf.Basis.Facing   = { 0.0f, 0.0f, 1.0f };
            Leaf.Basis.Sideways = Arboreal::EvaluateCross(Leaf.Basis.Heading, Leaf.Basis.Facing);
            Leaf.Pigment        = { 0.1f, 0.2f, 0.05f };
            Leaf.Scale          = Scale;
            Blade.ConstructLamina(Site, Leaf, GrowthRandom(5u));
            return CountOpenLoops(Site.Foliage);
        };
        Confirm(CountLoops(0.35f) == 2u, "juvenile blades are two undivided halves", "swiss_cheese_plant");
        Confirm(CountLoops(1.00f) >= 8u, "adult blades have windows beside the midrib", "swiss_cheese_plant");
    }

    // ③ Wind shreds banana leaves; without wind damage every half stays whole
    const auto CountEdges = [](const StandGeometry& Geometry) { return Arboreal::AuditSurface(Geometry.Foliage).BoundaryEdges; };
    const uint32_t Calm   = CountEdges(Construct("ethiopian_banana", [](StandConfiguration& Settings) { Settings.WindDamage = 0.0f; Settings.Flowering = 0.0f; }));
    const uint32_t Stormy = CountEdges(Construct("ethiopian_banana", [](StandConfiguration& Settings) { Settings.WindDamage = 2.5f; Settings.Flowering = 0.0f; }));
    Confirm(Stormy > Calm + 200u, "wind damage opens tears", "ethiopian_banana");

    // ④ The traveller's palm is a flat fan, the bananas are not
    const auto MeasureFlatness = [](const StandGeometry& Geometry)
    {
        double SumX = 0.0, SumY = 0.0, SumXX = 0.0, SumYY = 0.0, SumXY = 0.0;
        for (const Arboreal::SurfaceVertex& Entry : Geometry.Foliage.Vertices)
        {
            SumX  += Entry.Position.X; SumY += Entry.Position.Y;
            SumXX += Entry.Position.X * Entry.Position.X; SumYY += Entry.Position.Y * Entry.Position.Y; SumXY += Entry.Position.X * Entry.Position.Y;
        }
        const double Count = static_cast<double>(Geometry.Foliage.Vertices.size());
        const double XX    = SumXX / Count - SumX * SumX / (Count * Count);
        const double YY    = SumYY / Count - SumY * SumY / (Count * Count);
        const double XY    = SumXY / Count - SumX * SumY / (Count * Count);
        const double Root  = std::sqrt(0.25 * (XX - YY) * (XX - YY) + XY * XY);
        return (0.5 * (XX + YY) + Root) / std::max(1.0e-9, 0.5 * (XX + YY) - Root);
    };
    Confirm(MeasureFlatness(Construct("travellers_palm", Typical)) > 12.0, "the fan grows in one plane", "travellers_palm");
    Confirm(MeasureFlatness(Construct("ethiopian_banana", Typical)) < 4.0, "the crown surrounds its stem", "ethiopian_banana");

    // ⑤ Growth habits: the Ethiopian banana stands alone, both true bananas sucker, titan arum pairs one flower with one leaf
    Confirm(Construct("ethiopian_banana", Typical).Statistics.ShootCount == 1u, "no suckers", "ethiopian_banana");
    Confirm(Construct("dessert_banana", Typical).Statistics.ShootCount >= 3u && Construct("japanese_banana", Typical).Statistics.ShootCount >= 5u, "bananas grow in clumps", "bananas");
    Confirm(Construct("titan_arum", Typical).Statistics.BloomCount == 1u, "one inflorescence stands beside the leaf", "titan_arum");

    // ⑥ Root systems lie below the soil and can be left out; flowers appear in flowering stands
    for (const std::unique_ptr<const PlantSpecies>& Species : Registry.QuerySpecies())
    {
        if (Species->Assemblage != "Banana relatives" && Species->Assemblage != "Aroids" && Species->Assemblage != "Heliconias and gingers" && Species->Assemblage != "Prayer plants and bat flowers") continue;
        const auto CountRoots = [](const StandGeometry& Geometry)
        {
            return std::count_if(Geometry.Stems.Vertices.begin(), Geometry.Stems.Vertices.end(), [&](const Arboreal::SurfaceVertex& Entry) { return Geometry.Organs[Entry.LimbIndex].Category == OrganCategory::Root && Entry.Position.Z < -0.005f; });
        };
        uint32_t Blooms = 0u;
        for (uint32_t Seed = 1u; Seed <= 6u; ++Seed) Blooms += Construct(Species->Token.c_str(), [&](StandConfiguration& Settings) { Settings.Seed = Seed; Settings.Detail = DetailTier::Distant; }).Statistics.BloomCount;
        // 📝 Aerial roots belong to the stem and still reach the soil once the root system is left out
        const auto Rooted = CountRoots(Construct(Species->Token.c_str(), Typical));
        const auto Bare   = CountRoots(Construct(Species->Token.c_str(), [](StandConfiguration& Settings) { Settings.RootSystem = 0.0f; }));
        Confirm(Rooted > 100, "roots grow into the soil", Species->Token);
        Confirm(Bare < Rooted || Species->Token == "velvet_philodendron", "the root system can be left out", Species->Token);
        Confirm(Blooms > 0u || Species->Token == "peacock_plant" || Species->Token == "kris_plant", "stands flower", Species->Token);
    }
}

void ValidateEngineIntegration()
{
    const ProceduralGeometryRegistry& Registry = ProceduralGeometryRegistry::Global();
    for (const std::unique_ptr<const PlantSpecies>& Species : PlantSpeciesRegistry::Global().QuerySpecies())
    {
        const std::string TypeToken = "herbaceous." + Species->Token;
        Confirm(Registry.FindGenerator(TypeToken) != nullptr, "species is reachable through ProceduralGeometryRegistry", TypeToken);
        ProceduralGeometryAsset Asset(TypeToken);
        Asset.AccessParameters().SetSeed("seed", 7u);
        Asset.AccessParameters().SetEnum("detail_tier", 0u);
        Confirm(Asset.EnsureUpToDate(), "asset builds through the engine interface", TypeToken);
        Confirm(!Asset.EnsureUpToDate(), "unchanged parameters hit the asset memory", TypeToken);
        Confirm(Asset.QueryOutput().Network.VerifyNetworkIntegrity(), "half-edge network passes VerifyNetworkIntegrity", TypeToken);
        Confirm(Asset.QueryOutput().SubParts.size() == 3u && Asset.QueryOutput().TriangleCount > 200u, "three part groups are published", TypeToken);
    }
}

void ValidateExtension()
{
    PlantSpecies Species {};
    Species.Token         = "stake";
    Species.ShootSequence = { std::make_shared<StakeGrowth>() };
    PlantSpeciesRegistry Registry {};
    Confirm(Registry.RegisterSpecies(Species), "external species registers", "extension");
    Confirm(!Registry.RegisterSpecies(Species), "duplicate tokens are rejected", "extension");
    const StandGeometry Geometry = ConstructStand(*Registry.FindSpecies("stake"), {});
    Confirm(SoundCondition(Geometry) && !Geometry.Stems.Faces.empty(), "external rule yields closed stems", "extension");
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          MAIN
//------------------------------------------------------------------------------------------------------------------------

int main()
{
    (void)std::setvbuf(stdout, nullptr, _IOLBF, 4096u); // 📝 Long runs stay readable when their output is redirected
    for (const std::unique_ptr<const PlantSpecies>& Species : PlantSpeciesRegistry::Global().QuerySpecies()) ValidateSpecies(*Species);
    ValidateWater();
    ValidateFilm();
    ValidateRegister();
    ValidateVernation();
    ValidateSubmersion();
    ValidateTropicalAnatomy();
    ValidateCinematicTier();
    ValidateEngineIntegration();
    ValidateExtension();
    std::printf("%s: %u failed expectations\n", FailureCount == 0u ? "PASSED" : "FAILED", FailureCount);
    return FailureCount == 0u ? 0 : 1;
}
