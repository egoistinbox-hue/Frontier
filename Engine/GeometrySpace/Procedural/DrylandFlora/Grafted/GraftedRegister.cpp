/*============================================================================================================================================
                                                             GRAFTEDREGISTRY.CPP
============================================================================================================================================*/
// 🧩 Species order, lookup, growth settings and the closing steps of one individual

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/GraftedRegister.h"

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

std::span<const GraftedParameterEntry> QueryGraftedParameters() noexcept
{
    static constexpr GraftedParameterEntry Entries[] =
    {
        { "flowering",   "Flowering",    &GraftedConfiguration::Flowering,  0.0f, 1.0f },
        { "fruiting",    "Fruiting",     &GraftedConfiguration::Fruiting,   0.0f, 1.0f },
        { "armature",    "Spine length", &GraftedConfiguration::Armature,   0.3f, 1.8f },
        { "drought",     "Drought",      &GraftedConfiguration::Drought,    0.0f, 1.0f },
        { "root_extent", "Root reach",   &GraftedConfiguration::RootExtent, 0.4f, 1.8f },
    };
    return Entries;
}

const std::vector<GraftedSpecies>& QueryGraftedSpecies()
{
    static const std::vector<GraftedSpecies> Registry = []
    {
        std::vector<GraftedSpecies> Species {};
        AppendCacti(Species);
        AppendRosettes(Species);
        AppendSucculents(Species);
        AppendIslands(Species);
        AppendOasis(Species);
        AppendShrubs(Species);
        AppendGrasses(Species);
        AppendDesertFlowers(Species);
        AppendBananas(Species);
        return Species;
    }();
    return Registry;
}

const GraftedSpecies* FindGraftedSpecies(std::string_view Token)
{
    for (const GraftedSpecies& Species : QueryGraftedSpecies())
    {
        if (Species.Token == Token) return &Species;
    }
    return nullptr;
}

GraftedSite GrowIndividual(const GraftedSpecies& Species, const GraftedConfiguration& Configuration)
{
    GraftedSite Site(Configuration);
    Species.Grow(Site);
    Site.Graft.RemoveIdleVertices();
    Site.Graft.EvaluateNormals();
    return Site;
}

} // namespace Frontier::GeometrySpace::Grafted
