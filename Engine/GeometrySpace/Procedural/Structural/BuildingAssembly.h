/*============================================================================================================================================
                                                            BUILDINGASSEMBLY.H
============================================================================================================================================*/
// 🧩 Register of physical components, their joints and loose sheets; every building generator writes into this one structure

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/StockSurface.h"

#include <concepts>
#include <string>
#include <vector>

namespace Frontier::GeometrySpace::Structural
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class StockCategory : uint8_t
{
    SawnTimber = 0u, Plank = 1u, Pole = 2u, PalletBoard = 3u, Plywood = 4u, CorrugatedSheet = 5u, FlatSheet = 6u, Brick = 7u,
    ConcreteBlock = 8u, Slab = 9u, Tyre = 10u, Stone = 11u, Glazing = 12u, DoorLeaf = 13u, SignBoard = 14u, Drum = 15u,
    Dish = 16u, Cord = 17u, PlasticSheet = 18u, Rod = 19u,

    // 📝 Shaped stock: the author supplies the surface, the register measures envelope and volume from it. Append only
    CarvedTimber = 20u, TurnedTimber = 21u, LatticePanel = 22u, StretchedSkin = 23u, CastMetal = 24u, CarvedStone = 25u, RoofTile = 26u,
    BambooStrip = 27u, CeramicPiece = 28u, WaxCandle = 29u, SilkTassel = 30u,
};

// 📝 Duty decides how a component is loaded and which strength rule applies to it
enum class LoadDuty : uint8_t { Upright = 0u, Span = 1u, Cladding = 2u, Fitting = 3u, Ballast = 4u, Masonry = 5u, Sheet = 6u };

enum class JointCategory : uint8_t { MortarBed = 0u, DryBearing = 1u, Nailed = 2u, Lashed = 3u, RoofingNail = 4u, SideLap = 5u, GravityRest = 6u, SheetFixing = 7u, MortiseTenon = 8u, Suspended = 9u };

enum class SheetCategory : uint8_t { WovenTarpaulin = 0u, ClearPolythene = 1u, BlackPolythene = 2u, PrintedVinyl = 3u, WovenSack = 4u };

enum class SheetDuty : uint8_t { RoofCover = 0u, WallCover = 1u, DoorCurtain = 2u, WindowCover = 3u, Awning = 4u, Skirt = 5u };

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct ComponentEntry
{
    std::string    Label          {};                          // [-]   - Readable trade name
    StockCategory  Category       = StockCategory::SawnTimber;
    LoadDuty       Duty           = LoadDuty::Fitting;
    OrientedBlock  Envelope       {};                          // [m]   - Straight-built envelope before any bending field
    int            RoundAxis      = -1;                        // [idx] - Envelope axis a round component revolves about, −1 for square stock
    uint32_t       Group          = 0u;                        // [idx] - Wall, roof or deck the component was laid into
    uint32_t       Volume         = 0u;                        // [idx] - Pitch field that bends it
    float          MassKg         = 0.0f;                      // [kg]  - Self weight
    float          ImposedKg      = 0.0f;                      // [kg]  - Occupancy or roof live load
    uint32_t       FirstPoint     = 0u;
    uint32_t       PointCount     = 0u;
    uint32_t       FirstTriangle  = 0u;                        // [idx] - Into BuildingSurface::Triangles
    uint32_t       TriangleCount  = 0u;                        // [cnt] - Three indices each

    // Written by AssemblyAudit
    bool           GroundCondition    = false;                 // [-]   - Bears directly on the ground
    bool           SupportedCondition = false;                 // [-]   - A verified contact path reaches the ground
    float          CarriedKg          = 0.0f;                  // [kg]  - Load passing through the component
    float          Utilisation        = 0.0f;                  // [-]   - Demand over allowable capacity
    int32_t        SupportComponent   = -1;                    // [idx] - Next component on the path to the ground
    uint32_t       PathDepth          = 0u;                    // [cnt] - Joints between this component and the ground
};

struct JointEntry
{
    uint32_t      First      = 0u;                       // [idx] - Component
    uint32_t      Second     = 0u;                       // [idx] - Component
    JointCategory Category   = JointCategory::Nailed;
    Axis3D        Location   {};                         // [m]   - Straight-built contact centre
    float         Gap        = 0.0f;                     // [m]   - Measured separation between the envelopes
    float         CarriedKg  = 0.0f;                     // [kg]  - Load crossing the joint
};

// 📝 Anchors secure loose plastic. Batten and ballast anchors hold everything under their footprint; eyelets hold one point.
enum class AnchorCategory : uint8_t { Batten = 0u, Ballast = 1u, Eyelet = 2u, NailWasher = 3u };

struct SheetAnchor
{
    AnchorCategory Category  = AnchorCategory::NailWasher;
    int32_t        Component = -1;   // [idx] - Component doing the holding
    OrientedBlock  Footprint {};     // [m]   - Straight-built volume whose plan outline is pressed onto the sheet
};

struct SheetTear
{
    float CentreA  = 0.5f;  // [0-1] - Sheet coordinate along
    float CentreB  = 0.5f;  // [0-1] - Sheet coordinate across
    float Heading  = 0.0f;  // [rad] - Direction of the rip
    float Length   = 0.4f;  // [m]   - Rip length
    float Opening  = 0.0f;  // [m]   - Missing width at the middle; zero leaves a slit whose lips can part
};

struct GuyCord
{
    float   SheetA    = 0.0f; // [0-1] - Tied sheet corner
    float   SheetB    = 0.0f; // [0-1]
    Axis3D  Anchor    {};     // [m]   - Straight-built tie point
    int32_t Component = -1;   // [idx] - Component the cord is tied to
};

struct LooseSheetEntry
{
    SheetCategory            Category  = SheetCategory::WovenTarpaulin;
    SheetDuty                Duty      = SheetDuty::RoofCover;
    uint32_t                 Component = 0u;   // [idx] - PlasticSheet component describing it
    uint32_t                 Volume    = 0u;
    Axis3D                   Corner    {};     // [m]   - Straight-built corner
    Axis3D                   AlongA    {};     // [m]   - Full first edge
    Axis3D                   AlongB    {};     // [m]   - Full second edge
    float                    Slack     = 0.03f;// [-]   - Extra material between anchors
    float                    CellSize  = 0.075f;// [m]  - Particle spacing
    uint32_t                 Layer     = 0u;   // [idx] - Lies over every overlapping sheet of a lower layer
    Axis3D                   Pigment   { 0.1f, 0.2f, 0.6f };
    float                    Weathering = 0.4f;
    std::vector<SheetAnchor> Anchors   {};
    std::vector<SheetTear>   Tears     {};
    std::vector<GuyCord>     Cords     {};
};

struct InspectionPoint
{
    std::string Label    {}; // [-] - Short caption
    std::string Note     {}; // [-] - What to look for
    Axis3D      Target   {}; // [m] - Straight-built until FinalizeGeometry
    Axis3D      Approach {}; // [-] - Direction from the target towards the eye
    float       Distance = 2.0f; // [m]
};

struct AssemblyVolume
{
    VolumePlacement Placement {};
    PitchField      Pitch     {};
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    BUILDING ASSEMBLY
//------------------------------------------------------------------------------------------------------------------------

class BuildingAssembly
{
public:
    explicit BuildingAssembly(uint64_t Seed) : Random(Seed), ShapeRandom(ConstructionRandom(Seed).Derive(0x5A17u)) {}

    // 📝 Blocks handed to the assembly are local to the open volume; everything stored is in straight-built building space
    uint32_t OpenVolume(const VolumePlacement& Placement, const PitchField& Pitch);
    void     ReopenVolume(uint32_t Volume) noexcept; // Continue adding to an earlier volume
    uint32_t IssueGroup() noexcept { return ++LatestGroup; }

    // Register a component and author its shape. Returns the component index.
    uint32_t Admit(std::string_view Label, StockCategory Category, LoadDuty Duty, const OrientedBlock& Local, uint32_t Group, const StockAppearance& Appearance, float EndWear = 0.004f);

    // Slide a block along its own axis 2 until it bears on the highest component of the groups beneath it. False when nothing lies below.
    // 📝 Contact is constructed rather than corrected: resting a block can neither leave a gap nor create a penetration.
    [[nodiscard]] bool RestUpon(OrientedBlock& Local, std::initializer_list<uint32_t> Groups, float PlasticAllowance = 0.0f) const;

    // Report whether a local block would cut into anything already admitted.
    [[nodiscard]] bool ObstructedCondition(const OrientedBlock& Local, float Tolerance = 0.002f) const;

    // Register a component whose surface is supplied by the caller in volume coordinates. Envelope and self weight are measured from that surface.
    // 📝 Joined work passes through its neighbours on purpose, so shaped components are proven by AuditSurfaceContact rather than by box separation.
    template <typename ShapeAuthor>
        requires std::invocable<ShapeAuthor&, BuildingSurface&>
    uint32_t AdmitShaped(std::string_view Label, StockCategory Category, LoadDuty Duty, const std::array<Axis3D, 3>& LocalAxes, uint32_t Group, const StockAppearance& Appearance, ShapeAuthor&& Author)
    {
        const uint32_t FirstPoint = static_cast<uint32_t>(Surface.Points.size());
        const uint32_t Component  = OpenShaped(Label, Category, Duty, Group, Appearance);
        Author(Surface);
        CloseShaped(Component, FirstPoint, LocalAxes);
        return Component;
    }

    // Add carving, brushwork or fittings of another finish to a shaped component. The envelope grows to include them.
    template <typename ShapeAuthor>
        requires std::invocable<ShapeAuthor&, BuildingSurface&>
    void DecorateShaped(uint32_t Component, const StockAppearance& Appearance, ShapeAuthor&& Author)
    {
        const uint32_t FirstPoint = static_cast<uint32_t>(Surface.Points.size());
        BeginShape(Component, Appearance);
        Author(Surface);
        SeatDecoration(Component, FirstPoint);
    }

    uint32_t AdmitSheet(std::string_view Label, LooseSheetEntry Local);
    void     AppendInspection(std::string_view Label, std::string_view Note, Axis3D LocalTarget, Axis3D LocalApproach, float Distance);
    void     AppendDecoration(uint32_t Component, const StockAppearance& Appearance, const auto& Author)
    {
        // Lettering and handles join the component they are painted on or screwed to
        BeginShape(Component, Appearance);
        Author(Surface);
        FinishShape(Component);
    }

    void DeriveJoints();      // Measure every touching pair and classify how it is fastened
    void AuthorFastenings();  // Nail heads, bottle-cap washers and lashings at the measured joints
    void FinalizeGeometry();  // Apply pitch and settlement fields, then evaluate normals

    [[nodiscard]] Axis3D        BendPoint(Axis3D Built, uint32_t Volume) const noexcept;       // Pitch then settlement
    [[nodiscard]] OrientedBlock BendBlock(const OrientedBlock& Built, uint32_t Volume, bool SettlementCondition) const noexcept;
    [[nodiscard]] float         EvaluateSmallestJacobian() const noexcept;                     // [-] - Positive when bending is one-to-one
    [[nodiscard]] const AssemblyVolume& ActiveVolume() const noexcept { return Volumes[ActiveVolumeIndex]; }
    [[nodiscard]] uint32_t      QueryActiveVolume() const noexcept { return ActiveVolumeIndex; }

    std::string                  Title          {};
    std::string                  Programme      {};  // [-] - One-line account of the structural idea
    std::vector<std::string>     Traits         {};  // [-] - Architectural choices this seed made
    std::vector<ComponentEntry>  Components     {};
    std::vector<JointEntry>      Joints         {};
    std::vector<LooseSheetEntry> Sheets         {};
    std::vector<InspectionPoint> Inspections    {};
    std::vector<AssemblyVolume>  Volumes        {};
    SettlementField              Settlement     {};
    BuildingSurface              Surface        {};
    ConstructionRandom           Random;             // [-] - Layout decisions

private:
    uint32_t OpenShaped(std::string_view Label, StockCategory Category, LoadDuty Duty, uint32_t Group, const StockAppearance& Appearance);
    void     SeatDecoration(uint32_t Component, uint32_t FirstPoint);
    void     CloseShaped(uint32_t Component, uint32_t FirstPoint, const std::array<Axis3D, 3>& LocalAxes);
    void BeginShape(uint32_t Component, const StockAppearance& Appearance);
    void FinishShape(uint32_t Component);

    struct ShapeRegion { uint32_t Component = 0u; uint32_t FirstTriangle = 0u; uint32_t FinalTriangle = 0u; };

    ConstructionRandom       ShapeRandom;            // [-] - Surface wear, independent from layout
    std::vector<ShapeRegion> LateRegions {};         // [-] - Triangles appended after the component's first region
    uint32_t                 ActiveVolumeIndex = 0u;
    uint32_t                 LatestGroup       = 0u;
    uint32_t                 OpenTriangle      = 0u;
    bool                     FinalizedCondition = false;
};

[[nodiscard]] const char* DescribeStock(StockCategory Category) noexcept;
[[nodiscard]] const char* DescribeJoint(JointCategory Category) noexcept;
[[nodiscard]] const char* DescribeSheet(SheetCategory Category) noexcept;

inline constexpr float ContactTolerance   = 0.0025f; // [m] - Two envelopes closer than this are touching
inline constexpr float PlasticThickness   = 0.014f;  // [m] - Room left beneath battens and ballast for bunched plastic
inline constexpr float InterferenceLimit  = 0.0020f; // [m] - Overlap accepted as rounding between straight-built parts
inline constexpr float CrossVolumeLimit   = 0.0150f; // [m] - Overlap accepted where a bevel is cut between differently pitched volumes

} // namespace Frontier::GeometrySpace::Structural
