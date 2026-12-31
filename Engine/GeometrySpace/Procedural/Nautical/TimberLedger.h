/*============================================================================================================================================
                                                              TIMBERLEDGER.H
============================================================================================================================================*/
// 🧩 Surface lanes of one vessel: lofted timbers that remember their convex cells, bevelled blocks, lathe work, sweeps, strands and canvas

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/VesselSpecification.h"

#include <array>
#include <functional>
#include <initializer_list>
#include <optional>
#include <string>
#include <unordered_map>
#include <vector>

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class Finish : uint8_t { Bare, Painted, Tarred, Deck, Dark, Spar, Iron, Gilding, Glass, Lamp, Cordage, Canvas, Bronze, Brick, Carved, Copper, Rotten, Bone, Growth, Stone, Lit };
enum class Duty : uint8_t { Strake, Rib, Keel, Deck, Beam, Spar, Fitting, Gun, Stern, Rail, Prow, Figure, Interior, Rig, Ground };
enum class StrandCategory : uint8_t { Shroud, Ratline, Stay, Running, Slack, Lashing };
enum class SailCategory : uint8_t { Square, Lateen, Gaff, Stay, Ensign };

enum class FittingCategory : uint8_t
{
    Ironwork, Pillar, Joinery, Stair, Balustrade, Lantern, SternWindows, NameBoard, Balcony, QuarterGallery, SternPlatform, Crest, LanternCrane,
    CheekScrolls, HeadTimbers, HeadGrating, SpurCap, Cathead, Hawse, RamIron, Teeth, MawEyes, Brows, Anchor, Figurehead, MastBand, MastCollar,
    FightingTop, CrowsNest, MastCap, Crosstrees, Truck, BowspritBand, BowspritIron, YardIron, EnsignStaff, Deadeyes, Gun, PortFraming, PortLid,
    Swivel, Boat, Hatch, FifeRail, Helm, Binnacle, Capstan, Belfry, Provisions, Hammock, Cabin, Scatter,
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

// Interleaved lanes of the visible surface. Every vertex knows its structural cell, so any cell can leave on its own body.
struct TimberSurface
{
    std::vector<float>    Position {}; // [m]   - 3 per vertex
    std::vector<int16_t>  Normal   {}; // [-]   - 4 per vertex, scaled by 32767
    std::vector<uint8_t>  Tint     {}; // [-]   - 4 per vertex: square-root pigment, tone
    std::vector<float>    Grain    {}; // [m]   - 2 per vertex: along, across the fibres
    std::vector<uint8_t>  Edge     {}; // [-]   - 4 per vertex: distances to the timber's edges at 128 per metre
    std::vector<uint8_t>  Mark     {}; // [-]   - 4 per vertex: finish, duty, enclosure, construction order
    std::vector<uint16_t> Cell     {}; // [idx] - Structural cell
    std::vector<uint32_t> Index    {}; // [idx] - 3 per triangle

    [[nodiscard]] uint32_t CountVertices() const noexcept { return static_cast<uint32_t>(Cell.size()); }
    [[nodiscard]] Axis3    ReadPosition(std::size_t Vertex) const noexcept { return { Position[Vertex * 3u], Position[Vertex * 3u + 1u], Position[Vertex * 3u + 2u] }; }
};

// Convex timber cells: one entry between two neighbouring rings of a run. Fracture cuts these exactly.
struct TimberSpans
{
    std::vector<uint16_t> Cell        {}; // [idx]   - Structural cell carrying the span
    std::vector<uint32_t> Run         {}; // [idx]   - Timber the span belongs to
    std::vector<uint8_t>  Duty        {}; // [enum]  - Nautical::Duty
    std::vector<uint32_t> Vertex      {}; // [idx]   - First surface vertex
    std::vector<uint16_t> VertexCount {}; // [count]
    std::vector<uint32_t> Index       {}; // [idx]   - First surface index
    std::vector<uint16_t> IndexCount  {}; // [count]
    std::vector<uint32_t> Ring        {}; // [idx]   - First corner of the near ring; the far ring follows it
    std::vector<uint8_t>  Sides       {}; // [count] - Corners per ring
    std::vector<float>    Area        {}; // [m^2]   - Section of the near ring
    std::vector<float>    RingCorner  {}; // [m]     - 3 per corner

    [[nodiscard]] uint32_t CountSpans() const noexcept { return static_cast<uint32_t>(Cell.size()); }
    [[nodiscard]] Axis3    ReadCorner(std::size_t Corner) const noexcept { return { RingCorner[Corner * 3u], RingCorner[Corner * 3u + 1u], RingCorner[Corner * 3u + 2u] }; }
};

struct FittingEntry
{
    FittingCategory Category = FittingCategory::Ironwork;
    uint32_t Cell = 0u, VertexFirst = 0u, VertexCount = 0u, IndexFirst = 0u, IndexCount = 0u;
    Axis3    Centre {};       // [m]
    double   Radius = 0.0;    // [m]  - Half diagonal of the bounds
    double   Mass   = 0.0;    // [kg]
    bool     Loose  = false;  // [-]  - Breaks free instead of staying with its cell
};

struct StrandEntry
{
    StrandCategory Category = StrandCategory::Stay;
    Axis3    A {}, B {};                                // [m]   - Ends in rest space
    uint32_t CellA = 0u, CellB = 0u;                    // [idx] - Cells the ends are made fast to
    double   Slack = 0.0, Radius = 0.01, Order = 0.0;   // [-], [m], [0-1]
    int32_t  LinkA = -1, LinkB = -1;                    // [idx] - Shrouds a ratline spans
    double   LinkShare = 0.0;                           // [0-1] - Height along those shrouds
};

struct SailEntry
{
    SailCategory            Category = SailCategory::Square;
    std::array<Axis3, 4u>   Corners  {};                // [m]   - Head port, head starboard, foot starboard, foot port
    std::array<uint32_t, 4u> Cells   {};                // [idx] - Cells the corners are made fast to
    std::vector<uint32_t>   HeadCells {};               // [idx] - Cells along the head
    int      Mast = 0;                                  // [idx]
    double   Depth = 0.0;                               // [m]   - Belly
    Axis3    Tint {}, Accent {};                        // [linear]
    SailSign Sign = SailSign::Plain;
    double   Tatter = 0.0;                              // [0-1]
    int64_t  Seed = 0;
    double   Order = 0.0, Furl = 0.0;                   // [0-1]
};

struct LampEntry { Axis3 Place {}; uint32_t Cell = 0u; double Power = 1.0; };
struct ViewEntry { std::string Label {}; Axis3 Eye {}, Target {}; };
struct GunEntry { Axis3 Muzzle {}, Direction {}; uint32_t Cell = 0u, Fitting = 0u; double Side = 1.0; };
struct FasteningEntry { uint32_t A = 0u, B = 0u; double Area = 0.0; Axis3 Place {}; const char* Label = ""; };

// Fixed-capacity convex section, so lofting never allocates per ring.
struct SectionRing
{
    static constexpr std::size_t Capacity = 28u;

    std::array<Axis3, Capacity> Points {};
    std::size_t                 Count = 0u;

    SectionRing() = default;
    SectionRing(std::initializer_list<Axis3> List) { for (const Axis3& P : List) Append(P); }
    void Append(const Axis3& P) noexcept { if (Count < Capacity) Points[Count++] = P; }
    [[nodiscard]] const Axis3& operator[](std::size_t i) const noexcept { return Points[i]; }
    [[nodiscard]] Axis3        Centre() const noexcept { return Centroid(Points.data(), Count); }
    template <typename MapType> [[nodiscard]] SectionRing Transform(const MapType& Apply) const { SectionRing Out; for (std::size_t i = 0u; i < Count; ++i) Out.Append(Apply(Points[i])); return Out; }
};

using RingList = std::vector<SectionRing>;
using PathList = std::vector<Axis3>;

struct LoftOptions
{
    bool               RoundEnabled    = false; // [-] - Radial normals for spars
    double             Along           = 0.0;   // [m] - Grain coordinate of the first ring
    bool               CellsRegistered = false; // [-] - Cells take part in the bonded network
    bool               CapsEnabled     = true;  // [-]
    std::optional<int> Tone            {};      // [-] - Fixed tone instead of a drawn one
};

// Constant or varying section dimension along a member.
class SectionTaper
{
public:
    SectionTaper(double Constant) : Fixed(Constant) {}
    template <typename FunctionType> requires std::is_invocable_r_v<double, FunctionType, double>
    SectionTaper(FunctionType Function) : Varying(std::move(Function)) {}
    [[nodiscard]] double operator()(double s) const { return Varying ? Varying(s) : Fixed; }

private:
    double                        Fixed   = 0.0;
    std::function<double(double)> Varying {};
};

// Build a path or ring list from an index range.
template <typename FunctionType>
[[nodiscard]] PathList TracePath(int Count, const FunctionType& Resolve) { PathList Out; Out.reserve(static_cast<std::size_t>(Count)); for (int i = 0; i < Count; ++i) Out.push_back(Resolve(i)); return Out; }
template <typename FunctionType>
[[nodiscard]] RingList TraceRings(int Count, const FunctionType& Resolve) { RingList Out; Out.reserve(static_cast<std::size_t>(Count)); for (int i = 0; i < Count; ++i) Out.push_back(Resolve(i)); return Out; }

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

class TimberLedger
{
public:
    explicit TimberLedger(SeededStream Stream);

    // Appearance
    void  Appear(Finish Surface, const Axis3& Tint, Duty Purpose, double Order);
    Axis3 Vary(const Axis3& Tint, double Amount);

    // Cells and raw geometry
    uint32_t AcquireCell(const std::string& Key);
    uint32_t AppendVertex(const Axis3& P, const Axis3& N, double Along, double Across, int E0 = 255, int E1 = 255, int E2 = 255, int E3 = 255, uint32_t Cell = 0u);
    void     AppendTriangle(uint32_t A, uint32_t B, uint32_t C);

    // Lofted timber: every ring gap becomes one convex cell that fracture can cut exactly
    uint32_t Loft(const RingList& Rings, const LoftOptions& Options = {});
    uint32_t Timber(const RingList& Rings, double Along = 0.0);
    uint32_t Member(const PathList& Path, const Axis3& Up, const SectionTaper& Width, const SectionTaper& Depth, double Bevel = 0.012, bool Registered = false);
    uint32_t Spar(const Axis3& A, const Axis3& B, double Ra, double Rb, int Cells = 1, int Sides = 18, bool Registered = false, double Swell = 0.0);

    [[nodiscard]] static SectionRing Section(const Axis3& C, const Axis3& U, const Axis3& V, double A, double B, double Bevel);
    [[nodiscard]] static PathList    CirclePath(const Axis3& C, const Axis3& Axis, double Radius, int Sides);
    [[nodiscard]] static SectionRing Circle(const Axis3& C, const Axis3& Axis, double Radius, int Sides);

    // Fittings
    void     Begin(FittingCategory Category);
    uint32_t Finalize(double Mass, bool Loose = false, std::optional<Axis3> Seat = {});
    void     Block(const Axis3& C, const Axis3& X, const Axis3& Y, const Axis3& Z, const Axis3& Half, double Bevel = 0.008);
    void     Box(const Axis3& Low, const Axis3& High, double Bevel = 0.008);
    void     Strut(const Axis3& A, const Axis3& B, const Axis3& Up, double Width, double Depth, double Bevel = 0.008);
    void     Rod(const Axis3& A, const Axis3& B, double Radius, int Sides = 8);
    void     Lathe(const Axis3& Foot, const Axis3& Axis, const std::vector<std::array<double, 2u>>& Profile, int Sides = 20);
    void     Ball(const Axis3& C, const Axis3& Radii, int Sides = 16, int Rows = 10);
    void     Ball(const Axis3& C, double Radius, int Sides = 16, int Rows = 10) { Ball(C, Axis3 { Radius, Radius, Radius }, Sides, Rows); }
    void     Sweep(const PathList& Path, const SectionTaper& Radius, int Sides = 8, double Flat = 1.0, const Axis3& Guide = { 0.0, 0.0, 1.0 });
    void     Ring(const Axis3& C, const Axis3& Axis, double Radius, double Thick, int Sides = 24, int Tube = 8);
    void     Scroll(const Axis3& C, const Axis3& U, const Axis3& V, double Radius, double Turns, double Thick, double Start = 0.0);
    void     Blade(const Axis3& A, const Axis3& Bend, const Axis3& B, const Axis3& Out, double Wide, double Thick, int Count = 7);
    void     Surface(const PathList& Points, const PathList& Normals, const std::vector<uint32_t>& Triangles, const Axis3& GrainAxis);

    // Rigging and joints
    uint32_t Strand(StrandCategory Category, Axis3 A, uint32_t CellA, Axis3 B, uint32_t CellB, double Slack, double Radius, double Order, int32_t LinkA = -1, int32_t LinkB = -1, double LinkShare = 0.0);
    void     Fasten(uint32_t A, uint32_t B, double Area, const Axis3& Place, const char* Label);

    TimberSurface                             Lanes      {};
    TimberSpans                               Spans      {};
    uint32_t                                  RunCount   = 0u;
    std::vector<FittingEntry>                 Fittings   {};
    std::vector<StrandEntry>                  Strands    {};
    std::vector<SailEntry>                    Sails      {};
    std::vector<LampEntry>                    Lamps      {};
    std::vector<ViewEntry>                    Views      {};
    std::vector<GunEntry>                     Guns       {};
    std::vector<FasteningEntry>               Fastenings {};
    std::vector<std::string>                  CellNames  {};
    std::function<std::string(const Axis3&)>  Locate     {}; // Names the structural cell a position belongs to
    std::function<Axis3(const Axis3&)>        Warp       {}; // Deforms every timber as it is laid; empty for a sound ship
    SeededStream                              Random;

private:
    struct OpenFitting { FittingCategory Category = FittingCategory::Ironwork; uint32_t Vertex = 0u, Index = 0u; };

    std::unordered_map<std::string, uint32_t> CellKeys {};
    std::optional<OpenFitting>                Open     {};
    std::array<uint8_t, 3u>                   Encoded  {};
    Finish                                    ActiveFinish = Finish::Bare;
    Duty                                      ActiveDuty   = Duty::Fitting;
    double                                    ActiveOrder  = 0.0;
    int                                       ActiveTone   = 128;
    std::vector<Axis3>                        SideNormals  {}; // Scratch reused between lofts
};

[[nodiscard]] double      MeasureRingArea(const SectionRing& Ring) noexcept;
[[nodiscard]] const char* DescribeFitting(FittingCategory Category) noexcept;

} // namespace Frontier::GeometrySpace::Nautical
