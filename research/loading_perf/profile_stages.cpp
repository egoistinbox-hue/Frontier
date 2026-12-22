// profile_stages.cpp — Exact per-stage CPU/IO/alloc breakdown of real Frontier assets
// Links 100% unmodified SultanAladin/Frontier @ d86aa067 sources.
#include "Engine/Codecs/GeometryCodec.h"
#include "Engine/Codecs/MaterialCodec.h"
#include "Engine/Codecs/PhotometrySpaceCodec.h"
#include "Engine/Codecs/SpaceContainerCodec.h"
#include "Engine/Codecs/WorldSpaceCodec.h"
#include "Engine/SpatialAcceleration/ClusterPyramid.h"
#include "Engine/SpatialAcceleration/WideBoundingNetwork.h"
#include "Engine/Serialization/Container/MemoryMappedFileView.h"
#include "Engine/Serialization/DependencyOrder/ContentHashCalculator.h"
#include "Source/Serialization/LobbyGeometrySequence.h"
#include "Source/Serialization/WorldAccelerationArchive.h"

#include <chrono>
#include <filesystem>
#include <iomanip>
#include <iostream>
#include <numeric>
#include <string>
#include <vector>

using Clock = std::chrono::steady_clock;
static double Ms(Clock::time_point a, Clock::time_point b)
{
    return std::chrono::duration<double, std::milli>(b - a).count();
}

int main(int argc, char** argv)
{
    std::filesystem::path projRoot = (argc > 1) ? argv[1] : "/tmp/fp_data/AutoSpace";
    const char* stems[] = {
        "StudioLobby1Cyclorama",
        "StudioLobby2ForestStage",
        "StudioLobby3RacingGarage",
        "StudioLobby4TrainingGround",
    };

    using namespace Frontier::Codecs;
    for (const char* stem : stems)
    {
        std::string err;
        const auto worldPath = projRoot / "Content/Worlds/Lobbies" / (std::string(stem) + ".WorldSpace");
        const auto arcPath   = projRoot / "AccelerationArchive" / (std::string(stem) + ".WorldAcceleration");

        // Warm once
        WorldSpaceDocumentModel wd;
        auto t0 = Clock::now();
        if (!WorldSpaceDecoder::DecodeFromFile(worldPath, wd, err)) { std::cerr << err << "\n"; return 1; }
        auto t1 = Clock::now();
        double wsMs = Ms(t0, t1);

        // Materials
        t0 = Clock::now();
        for (const auto& mp : wd.MaterialPalettePaths)
        {
            MaterialSpaceDocumentModel md;
            if (!MaterialDecoder::DecodeFromFile(projRoot / mp, md, err)) { std::cerr << err << "\n"; return 1; }
        }
        t1 = Clock::now();
        double matMs = Ms(t0, t1);

        // Photometry
        t0 = Clock::now();
        if (!wd.SolarPhotometryPath.empty()) { PhotometrySpaceDocumentModel pd; (void)PhotometrySpaceDecoder::DecodeFromFile(projRoot / wd.SolarPhotometryPath, pd, err); }
        for (const auto& a : wd.AreaLuminairePlacements) { PhotometrySpaceDocumentModel pd; (void)PhotometrySpaceDecoder::DecodeFromFile(projRoot / a.PhotometrySpacePath, pd, err); }
        for (const auto& m : wd.MeasuredLuminairePlacements) { PhotometrySpaceDocumentModel pd; (void)PhotometrySpaceDecoder::DecodeFromFile(projRoot / m.PhotometrySpacePath, pd, err); }
        t1 = Clock::now();
        double photoMs = Ms(t0, t1);

        // Deduplicated geometry paths
        std::vector<std::string> geoPaths;
        std::unordered_map<std::string, bool> seen;
        for (const auto& pl : wd.GeometryPlacements)
        {
            if (seen.emplace(pl.GeometrySpacePath, true).second) geoPaths.push_back(pl.GeometrySpacePath);
        }

        // Breakdown inside .GeometrySpace: SpaceContainerDecoder (file read + TOML + xxHash + section copy)
        // vs GeometryDecoder::ExtractDocument (PolygonNetwork + ClusterPyramid deserialize)
        double containerMs = 0, extractMs = 0, pyrDeserOnlyMs = 0, pyrSerOnlyMs = 0;
        double smoothExtractMs = 0, smoothArcOpenMs = 0, smoothArcReadMs = 0, pyrDigestMs = 0;
        std::size_t totalGeoBytes = 0, totalPolyBytes = 0, totalPyrBytes = 0, totalSmoothBytes = 0;
        std::size_t totalSmoothTris = 0, totalPyrTris = 0;

        std::vector<Frontier::SpatialAcceleration::ClusterPyramid> pyramids;
        pyramids.reserve(geoPaths.size());
        std::vector<uint64_t> pyrKeys;
        pyrKeys.reserve(geoPaths.size());

        for (const auto& gp : geoPaths)
        {
            const auto full = projRoot / gp;
            totalGeoBytes += std::filesystem::file_size(full);
            SpaceContainerPayload payload;
            t0 = Clock::now();
            if (!SpaceContainerDecoder::DecodeFromFile(full, payload, err)) { std::cerr << err << "\n"; return 1; }
            t1 = Clock::now();
            containerMs += Ms(t0, t1);

            for (const auto& sec : payload.BinarySections)
            {
                if (sec.SectionIdentifier == "PolygonNetwork") totalPolyBytes += sec.PayloadBytes.size();
                if (sec.SubFormatTag == ".ClusterHierarchy")
                {
                    totalPyrBytes += sec.PayloadBytes.size();
                    Frontier::SpatialAcceleration::ClusterPyramid tmp;
                    auto p0 = Clock::now();
                    (void)tmp.DeserializeFromBinaryBytes(sec.PayloadBytes);
                    auto p1 = Clock::now();
                    pyrDeserOnlyMs += Ms(p0, p1);
                    auto s0 = Clock::now();
                    auto sb = tmp.SerializeToBinaryBytes();
                    auto s1 = Clock::now();
                    pyrSerOnlyMs += Ms(s0, s1);
                }
            }

            GeometrySpaceDocument gd;
            t0 = Clock::now();
            if (!GeometryDecoder::ExtractDocument(payload, gd, err)) { std::cerr << err << "\n"; return 1; }
            t1 = Clock::now();
            extractMs += Ms(t0, t1);

            totalPyrTris += gd.ClusterHierarchy.Triangles.size();
            auto d0 = Clock::now();
            uint64_t pk = AutoSpace::WorldAccelerationArchive::DigestPyramidOutput(gd.ClusterHierarchy);
            auto d1 = Clock::now();
            pyrDigestMs += Ms(d0, d1);
            pyrKeys.push_back(pk);

            std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle> st;
            auto e0 = Clock::now();
            AutoSpace::BuildLocalSmoothTrianglesFromPyramid(gd.ClusterHierarchy, st);
            auto e1 = Clock::now();
            smoothExtractMs += Ms(e0, e1);
            totalSmoothTris += st.size();
            totalSmoothBytes += st.size() * sizeof(Frontier::GeometricRaster::CachedLocalSmoothTriangle);

            pyramids.push_back(std::move(gd.ClusterHierarchy));
        }

        // Smooth triangle archive retrieval (serial, exactly as held under DerivedArchiveMutex!)
        auto o0 = Clock::now();
        auto arc = AutoSpace::WorldAccelerationArchive::Open(arcPath);
        auto o1 = Clock::now();
        smoothArcOpenMs = Ms(o0, o1);
        std::size_t hits = 0;
        for (uint64_t pk : pyrKeys)
        {
            std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle> st;
            auto r0 = Clock::now();
            bool ok = arc && arc->TryRetrieveSmoothTriangles(pk, st);
            auto r1 = Clock::now();
            if (ok) { ++hits; smoothArcReadMs += Ms(r0, r1); }
        }

        // Measure WideBoundingNetwork build + serialize + deserialize on flattened lobby smooth tris
        std::vector<Frontier::SpatialAcceleration::RayTrianglePrimitive> worldPrims;
        std::vector<Frontier::SpatialAcceleration::TriangleSmoothNormals> worldNorms;
        worldPrims.reserve(totalSmoothTris);
        worldNorms.reserve(totalSmoothTris);
        for (const auto& pyr : pyramids)
        {
            std::vector<Frontier::GeometricRaster::CachedLocalSmoothTriangle> st;
            AutoSpace::BuildLocalSmoothTrianglesFromPyramid(pyr, st);
            for (const auto& t : st)
            {
                Frontier::SpatialAcceleration::RayTrianglePrimitive p {};
                p.Corner0 = t.Corner0; p.Edge01 = t.Corner1 - t.Corner0; p.Edge02 = t.Corner2 - t.Corner0;
                p.PrimitiveOrdinal = static_cast<uint32_t>(worldPrims.size()); p.OpaqueMask = 1u;
                worldPrims.push_back(p);
                worldNorms.push_back({ t.Normal0, t.Normal1, t.Normal2 });
            }
        }
        Frontier::SpatialAcceleration::WideBoundingNetwork bvh4;
        auto b0 = Clock::now();
        (void)bvh4.BuildFromTrianglePrimitivesWithNormals(worldPrims, worldNorms);
        auto b1 = Clock::now();
        double bvhBuildMs = Ms(b0, b1);

        auto bs0 = Clock::now();
        auto bvhBytes = bvh4.SerializeToBinaryBytes();
        auto bs1 = Clock::now();
        double bvhSerMs = Ms(bs0, bs1);

        Frontier::SpatialAcceleration::WideBoundingNetwork bvh4Copy;
        auto bd0 = Clock::now();
        (void)bvh4Copy.DeserializeFromBinaryBytes(bvhBytes);
        auto bd1 = Clock::now();
        double bvhDeserMs = Ms(bd0, bd1);

        std::cout << std::fixed << std::setprecision(2)
                  << "STAGE|" << stem
                  << "|geoFiles=" << geoPaths.size()
                  << "|geoMB=" << (totalGeoBytes / 1048576.0)
                  << "|polyMB=" << (totalPolyBytes / 1048576.0)
                  << "|pyrMB=" << (totalPyrBytes / 1048576.0)
                  << "|smoothMB=" << (totalSmoothBytes / 1048576.0)
                  << "|smoothTris=" << totalSmoothTris
                  << "|wsMs=" << wsMs
                  << "|matMs=" << matMs
                  << "|photoMs=" << photoMs
                  << "|containerMs=" << containerMs
                  << "|extractMs=" << extractMs
                  << "|pyrDeserMs=" << pyrDeserOnlyMs
                  << "|pyrSerMs=" << pyrSerOnlyMs
                  << "|pyrDigestMs=" << pyrDigestMs
                  << "|smoothExtractMs=" << smoothExtractMs
                  << "|smoothArcOpenMs=" << smoothArcOpenMs
                  << "|smoothArcReadMs=" << smoothArcReadMs
                  << "|smoothHits=" << hits << "/" << pyrKeys.size()
                  << "|bvhBuildMs=" << bvhBuildMs
                  << "|bvhNodes=" << bvh4.WideEntries.size()
                  << "|bvhMB=" << (bvhBytes.size() / 1048576.0)
                  << "|bvhSerMs=" << bvhSerMs
                  << "|bvhDeserMs=" << bvhDeserMs
                  << "\n";
    }
    return 0;
}
