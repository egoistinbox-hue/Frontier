/*============================================================================================================================================
                                                         ROLLINGSTOCKGENERATOR.H
============================================================================================================================================*/
// 🧩 Seeded trams and trains from 1905 to today, intact or wrecked; one request decides formation, livery, running gear and baked damage

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/RollingStock/ScriptValue.h"

#include <array>
#include <map>
#include <span>
#include <string>
#include <vector>

#if __has_include("Engine/GeometrySpace/Procedural/Structural/StockSurface.h")
#include "Engine/GeometrySpace/Procedural/Structural/StockSurface.h"
#define FRONTIER_ROLLINGSTOCK_STRUCTURAL_BRIDGE 1
#endif

namespace Frontier::GeometrySpace::RollingStock
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct TrainRequest
{
    uint32_t    Seed     = 0u;            // [-]   - Every choice below that is left to the seed follows from this number
    std::string Consist  = "Seeded";      // [-]   - Key from ListConsists(), or "Seeded"
    int32_t     CarCount = -1;            // [-]   - 1 to 14; negative lets the formation decide
    std::string Damage   = "Pristine";    // [-]   - Key from ListDamageStates()
    double      Severity = 0.8;           // [0-1] - Load step of the baked crash fields
    std::string Stance   = "ByDamage";    // [-]   - OnTrack, Derailed, Tilted, Overturned, Jackknifed, Collided, or ByDamage
    std::string Ground   = "Embankment";  // [-]   - Embankment or Street
};

struct SurfaceBuffers
{
    std::vector<float>    Position  {}; // [m]   - Three per vertex, car-local: +X toward the front, +Y up from the rail head
    std::vector<int16_t>  Normal    {}; // [-]   - Four per vertex, signed-normalised XYZ and padding
    std::vector<float>    Rest      {}; // [m]   - Three per vertex, undeformed position (or atlas coordinate for lettering)
    std::vector<uint8_t>  Tint      {}; // [0-255] - Pigment RGB and luminance
    std::vector<uint8_t>  Finishing {}; // [0-255] - Roughness, metalness, livery share, occlusion
    std::vector<uint8_t>  Damage    {}; // [0-255] - Strain, soot, rust, exposed edge
    std::vector<uint32_t> Index     {}; // [idx] - Three per triangle, counter-clockwise from outside

    [[nodiscard]] size_t VertexCount() const noexcept { return Position.size() / 3u; }
    [[nodiscard]] size_t TriangleCount() const noexcept { return Index.size() / 3u; }
};

struct RunningGearPlacement
{
    double                X     = 0.0; // [m]   - Along the car
    std::string           Key   {};    // [-]   - Into GeneratedTrain::Bogies
    std::array<double, 3> Shift {};    // [m]   - Offset after damage
    double                Yaw   = 0.0; // [rad] - Turn after damage
};

struct GeneratedCar
{
    std::string Type {}, Label {}, Surface {}, Glazing {}, Gangway {}, Damage {}, Bogie {}, Coupling {}, FrontCoupling {}, RearCoupling {};
    double Length = 0.0, HalfWidth = 0.0, SillY = 0.0, RoofY = 0.0, GangwayReach = 0.0; // [m]
    std::array<double, 2> AnchorX {}; // [m] - Bogie pivots used for placement on a spline
    std::array<double, 2> Band    {}; // [m] - Height range of the window band for the livery
    bool           WireContact = false;
    SurfaceBuffers Lettering {};
    std::vector<RunningGearPlacement> RunningGear {};
};

struct GeneratedBogie
{
    bool                HasChassis = false; // [-] - False for rigid wheelsets carried by the body
    SurfaceBuffers      Chassis {};
    SurfaceBuffers      WheelSet {};        // [-] - One wheelset, centred on its axle; instance it at each AxlePositions entry
    std::vector<double> AxlePositions {};   // [m]
    double              WheelRadius = 0.0;  // [m]
};

struct GeneratedCoupling
{
    SurfaceBuffers Surface {};
    double Reach = 0.0, Height = 0.0, Setback = 0.0; // [m]
};

struct GeneratedTrain
{
    std::string Consist {}, Label {}, Period {}, VehicleNumber {}, Fingerprint {};
    double   Speed = 0.0;        // [m/s]
    double   TotalLength = 0.0;  // [m]
    uint64_t TriangleCount = 0u;
    std::array<float, 3> LiveryBody {}, LiverySecond {}; // [0-1] - Scene-linear
    std::vector<GeneratedCar> Cars {};
    std::vector<double>       Spacing {};                 // [m] - Centre-to-centre distance to the car in front
    std::map<std::string, SurfaceBuffers>    Surfaces {};  // [-] - Car bodies, glazing and gangways, shared between alike cars
    std::map<std::string, GeneratedBogie>    Bogies {};
    std::map<std::string, GeneratedCoupling> Couplings {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

class RollingStockGenerator
{
public:
    // CrashFieldBytes is the unpacked EngineContent/RollingStock/CrashFields.bin; pass an empty span to build without damage fields.
    explicit RollingStockGenerator(std::span<const uint8_t> CrashFieldBytes);

    // Identical requests return identical buffers, and the same buffers as the web demo at the same seed.
    [[nodiscard]] GeneratedTrain ConstructTrain(const TrainRequest& Request) const;

    // The complete record the web demo receives (livery, lettering atlas, stance, driver gear); read it with Script::Get.
    [[nodiscard]] Script::Value ConstructUntyped(const TrainRequest& Request) const;
    [[nodiscard]] GeneratedTrain Describe(const Script::Value& Train) const;
    [[nodiscard]] std::string    Fingerprint(const Script::Value& Train) const;

    [[nodiscard]] std::vector<std::string> ListConsists() const;
    [[nodiscard]] std::vector<std::string> ListCarTypes() const;
    [[nodiscard]] std::vector<std::string> ListDamageStates() const;
    [[nodiscard]] std::string ResolveConsist(uint32_t Seed) const;

private:
    Script::Value Exports {};
    Script::Value Fields {};
};

// Flat list of placed surfaces on straight track, for offline preview renders.
void WritePreviewDump(const GeneratedTrain& Train, const std::string& Path);

#if defined(FRONTIER_ROLLINGSTOCK_STRUCTURAL_BRIDGE)
// Appends one surface to the Structural foundation's surface type, the same one ShantyGenerator and the East Asian work fill.
void AppendToBuildingSurface(const SurfaceBuffers& Buffers, uint32_t Component, Structural::BuildingSurface& Target);
#endif

} // namespace Frontier::GeometrySpace::RollingStock
