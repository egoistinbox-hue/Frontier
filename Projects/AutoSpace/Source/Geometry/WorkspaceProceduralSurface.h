/*============================================================================================================================================
                                                        WORKSPACEPROCEDURALSURFACE.H
============================================================================================================================================*/
// 🧩 C++ port of ProjectZeroEditor's WorkspaceProceduralSurface.js (HTML Y-up procedural builders mapped cleanly to FrontierWorldZUp)

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Codecs/ControlVehicleSurfaceDecoder.h"
#include "Engine/GeometrySpace/Network/PolygonNetwork.h"
#include "Engine/MaterialSpace/CompactMaterialRegister.h"
#include "Engine/MaterialSpace/SurfaceMaterial.h"
#include "Engine/Mathematics/AxisCoordinates.h"
#include "Engine/SpatialAcceleration/ClusterPyramid.h"

#include <array>
#include <cstdint>
#include <string>
#include <string_view>
#include <vector>

namespace AutoSpace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class StudioMaterialCode : uint16_t
{
    DefaultClay = 0u, // Reserve slot 0 as neutral fallback so all authored faces carry MaterialSlot >= 1
    Cyclorama,
    TiledFloor,
    TiledFloorAlt,
    CeilingRib,
    DarkMetal,
    ChromeMetal,
    RubberMat,
    EmissiveDiffuser,
    UmbrellaSilver,
    TetherScreen,
    PelicanCase,
    ForestBackdrop,
    BlackFlag,
    FanHousing,
    FanBlade,
    CherryRedTool,
    SafetyYellow,
    ConcreteGarage,
    TrackAsphalt,
    TrackPaintWhite,
    TrackGrass,
    StadiumSkyBlue,
    StadiumSkyDome,
    TimberBench,

    // Shared vehicle parts (per-vehicle body paint slot gets registered dynamically per paint finish)
    VehicleRimAlloy,
    VehicleGlossCanopy,
    VehicleGlass,
    VehicleIntakePolymer,
    VehicleTireRubber,
    VehicleTrimMetal,
    VehicleHeadlightOptic,
    VehicleTaillightOptic,
    VehicleBrakeCaliper,
    CockpitCarbonTrim,
    CockpitHmiDisplay,
    CockpitClusterDisplay,
    DynamicEmissiveOrb,

    // Lobby 8 · Underwater Reef environment (seabed sand, reef rock, coral colonies, sponges, water surface underside)
    ReefSand,
    ReefRockDark,
    ReefRockPale,
    CoralStaghorn,
    CoralBrain,
    SeaFanViolet,
    SpongeOchre,
    WaterSurfaceUnderside,

    Count
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct StudioMaterialPalette
{
    std::array<uint16_t, static_cast<std::size_t>(StudioMaterialCode::Count)> Slots {}; // [slot] - CompactMaterialRegister slot IDs

    [[nodiscard]] uint16_t Resolve(StudioMaterialCode Code) const noexcept
    {
        const std::size_t Idx = static_cast<std::size_t>(Code);
        return (Idx < Slots.size() && Slots[Idx] != 0u) ? Slots[Idx] : 1u;
    }
};

struct StudioMeshBakeTransform
{
    float UniformScale = 1.0f; // [-]   - Uniform object scale
    float YawDegrees   = 0.0f; // [deg] - HTML studio Y-up yaw around vertical axis
    float PitchDegrees = 0.0f; // [deg] - HTML local X pitch / incline
    float RollDegrees  = 0.0f; // [deg] - HTML local Z roll / bank
};

struct StudioBuiltMesh
{
    Frontier::GeometrySpace::PolygonNetwork                                  Network               {}; // [-] - Triangulated PolygonNetwork in FrontierWorldZUp
    std::vector<float>                                                       AuthoredCornerNormals {}; // [-] - 9 floats per face (Nx0,Ny0,Nz0, Nx1,Ny1,Nz1, Nx2,Ny2,Nz2)
    std::vector<Frontier::SpatialAcceleration::AnalyticalCapsuleRecord>      LocalAnalyticalCapsules {}; // [-] - Exact tapered capsules for sub-voxel thin tubes (tripods/stands/cables)
};

struct CycloramaParams
{
    float    CoveWidth      = 18.0f;
    float    FloorDepth     = 13.5f;
    float    WallHeight     = 7.0f;
    float    CoveRadius     = 2.2f;
    bool     SideWings      = true;
    bool     EntranceLip    = false;
    uint16_t CustomCoveSlot = 0xFFFFu;
};

struct TiledFloorParams
{
    float FloorWidth   = 48.0f;
    float FloorDepth   = 40.0f;
    float TilePitch    = 1.2f;
    bool  CheckerTiles = false;
};

struct CeilingTrussParams
{
    float    SpanWidth         = 34.0f;
    float    SpanDepth         = 28.0f;
    float    CeilingHeight     = 7.25f;
    uint32_t RibCount          = 16u;
    bool     TrussGrid         = true;
    uint16_t CustomCeilingSlot = 0xFFFFu;
};

struct BurnishedConcreteFloorParams
{
    float    FloorWidth       = 44.0f;
    float    FloorDepth       = 38.0f;
    bool     ExpansionJoints  = true;
    float    JointPitch       = 4.8f;
    float    JointStartZ      = 3.85f;
    bool     FrontCableSnake  = false;
    float    CableSnakeZ      = 4.28f;
    float    CableSnakeSpan   = 10.6f;
    uint16_t CustomFloorSlot  = 0xFFFFu;
};

struct StagePadCycloramaParams
{
    float    WallWidth      = 20.5f;
    float    WallHeight     = 6.45f;
    float    BackZ          = -5.6f;
    float    CoveRadius     = 1.75f;
    float    PadWidth       = 11.6f;
    float    PadDepth       = 7.0f;
    float    PadCenterZ     = -0.25f;
    bool     EdgeTrim       = false;
    uint16_t CustomWallSlot = 0xFFFFu;
    uint16_t CustomPadSlot  = 0xFFFFu;
};

struct ArchitecturalSilkLightboxParams
{
    float    Width              = 8.8f;
    float    Depth              = 4.2f;
    float    FrameHeight        = 0.095f;
    float    RimThickness       = 0.062f;
    float    SuspensionDrop     = 2.95f;
    bool     CenterMast         = false;
    uint16_t CustomDiffuserSlot = 0xFFFFu;
};

struct CornerCycloramaParams
{
    float    LeftX          = -6.4f;
    float    RightX         = 8.8f;
    float    BackZ          = -4.9f;
    float    FrontZ         = 3.95f;
    float    WallHeight     = 4.35f;
    float    CornerRadius   = 3.05f;
    float    CoveRadius     = 1.65f;
    float    WallThickness  = 0.18f;
    bool     EdgeTrim       = false;
    uint16_t CustomCoveSlot = 0xFFFFu;
    uint16_t CustomPadSlot  = 0xFFFFu;
};

struct IndustrialHvacCeilingParams
{
    float    SpanWidth        = 32.0f;
    float    SpanDepth        = 26.0f;
    float    CeilingHeight    = 6.75f;
    uint16_t CustomDuctSlot   = 0xFFFFu;
    uint16_t CustomTimberSlot = 0xFFFFu;
};

struct EditorialHairpinDeskParams
{
    float TableWidth  = 1.16f;
    float TableDepth  = 0.60f;
    float TableHeight = 0.76f;
};

struct TripodParams
{
    float    StandHeight  = 1.55f;
    float    ColumnLift   = 0.28f;
    float    LegSpreadDeg = 26.0f;
    float    TubeRadius   = 0.018f;
    uint32_t LegSegments  = 3u;
    float    HeadTiltDeg  = 0.0f;
    bool     Spreader     = true;
    bool     Casters      = false;
    bool     FloorMat     = false;
    bool     PowerCable   = true;
};

struct CinemaCameraParams
{
    std::string CameraStyle = "Cinema Matte Box";
    float       LensLength  = 0.32f;
    float       ReelRadius  = 0.13f;
    bool        MatteBox    = true;
    bool        TopHandle   = true;
    float       PitchDeg    = 0.0f;
};

struct LightFixtureParams
{
    std::string FixtureStyle   = "Overhead Softbox";
    float       ApertureWidth  = 6.2f;
    float       ApertureHeight = 3.6f;
    float       HousingDepth   = 0.28f;
    float       YokeTiltDeg    = 0.0f;
    float       BarnDoorFlare  = 34.0f;
    uint32_t    UmbrellaRibs   = 16u;
    float       SuspensionDrop = 2.88f;
};

struct WorkstationParams
{
    float DeskWidth    = 1.48f;
    float DeskDepth    = 0.72f;
    float DeskHeight   = 0.78f;
    bool  HasDesk      = true;
    bool  FlightCases  = true;
    bool  CoiledCables = true;
};

struct ForestBackdropParams
{
    float ScreenWidth     = 12.4f;
    float ScreenHeight    = 6.2f;
    float ProsceniumWidth = 20.5f;
    float WallHeight      = 7.25f;
    bool  StudioFlags     = true;
};

struct StudioFanParams
{
    float StandHeight = 1.28f;
    float FanRadius   = 0.52f;
    float TiltDeg     = -4.0f;
};

struct GarageShellParams
{
    float GarageWidth    = 22.0f;
    float GarageDepth    = 18.0f;
    float GarageHeight   = 7.15f;
    bool  ShowMezzanine  = true;
    bool  ShowLinearLeds = true;
};

struct CarLiftParams
{
    float LiftHeight = 2.12f;
    float PostHeight = 3.85f;
};

struct GaragePropParams
{
    std::string PropVariant = "tool-cart";
};

struct GarageCablesParams
{
    float CableSpan = 11.5f;
};

struct RaceTrackParams
{
    float    TrackLength     = 150.0f;
    uint32_t TrackLanes      = 3u;
    bool     ShowGrandstands = true;
    bool     ShowGantry      = true;
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Coordinate mapping: HTML StudioYUp (X, Y, Z) -> FrontierWorldZUp via Engine CoordinateSpace (det = +1)
[[nodiscard]] Frontier::Mathematics::Axis3D ConvertHtmlPositionToWorldZUp(
    float Hx,
    float Hy,
    float Hz) noexcept;

[[nodiscard]] Frontier::Mathematics::Axis3D ConvertHtmlYUpToWorldZUp(
    Frontier::Mathematics::Axis3D HtmlPt,
    const StudioMeshBakeTransform& Transform = {}) noexcept;

[[nodiscard]] Frontier::Mathematics::Axis3D ConvertHtmlYUpNormalToWorldZUp(
    Frontier::Mathematics::Axis3D HtmlNormal,
    const StudioMeshBakeTransform& Transform = {}) noexcept;

[[nodiscard]] Frontier::Mathematics::Axis3D ConvertHtmlBakeRotationToWorldEulerDegrees(
    const StudioMeshBakeTransform& Transform) noexcept;

[[nodiscard]] Frontier::Mathematics::LinearRGB SrgbHexToLinearRgb(uint32_t HexRgb) noexcept;
[[nodiscard]] float                            ComputeTripodMountHeight(const TripodParams& Params) noexcept;

// Register all studio materials + vehicle shared materials into CompactMaterialRegister (slots >= 1)
void RegisterStudioBaseMaterials(
    Frontier::MaterialSpace::CompactMaterialRegister& MaterialRegister,
    StudioMaterialPalette&                            OutPalette);

[[nodiscard]] uint16_t RegisterVehicleBodyPaintMaterial(
    Frontier::MaterialSpace::CompactMaterialRegister& MaterialRegister,
    std::string_view                                  MaterialTitle,
    Frontier::Mathematics::LinearRGB                  BodyColorLinear,
    float                                             Metallic = 0.25f,
    float                                             Roughness = 0.16f,
    float                                             ClearcoatWeight = 0.92f);

[[nodiscard]] uint16_t RegisterCustomStudioMaterial(
    Frontier::MaterialSpace::CompactMaterialRegister& MaterialRegister,
    std::string_view                                  MaterialTitle,
    Frontier::Mathematics::LinearRGB                  AlbedoLinear,
    float                                             Roughness,
    float                                             Metalness = 0.0f,
    float                                             CoatWeight = 0.0f,
    float                                             CoatRoughness = 0.25f,
    Frontier::Mathematics::LinearRGB                  EmissionTint = { 0.0f, 0.0f, 0.0f },
    float                                             EmissionLuminanceNits = 0.0f);

void OverrideMeshMaterialSlot(
    StudioBuiltMesh& Mesh,
    uint16_t         TargetSlot,
    uint16_t         FilterFromSlot = 0xFFFFu) noexcept;

[[nodiscard]] Frontier::Mathematics::LinearRGB BlackbodyKelvinToLinearRgb(float Kelvin) noexcept;

// Procedural surface constructors (exact geometry from WorkspaceProceduralSurface.js in FrontierWorldZUp)
[[nodiscard]] StudioBuiltMesh BuildCycloramaSurface(
    const CycloramaParams&       Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildTiledFloorSurface(
    const TiledFloorParams&      Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildCeilingTrussSurface(
    const CeilingTrussParams&    Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildTripodSurface(
    const TripodParams&          Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildCinemaCameraSurface(
    const CinemaCameraParams&    Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildLightFixtureSurface(
    const LightFixtureParams&    Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildWorkstationSurface(
    const WorkstationParams&     Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildForestBackdropSurface(
    const ForestBackdropParams&  Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildStudioFanSurface(
    const StudioFanParams&       Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildGarageShellSurface(
    const GarageShellParams&     Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildCarLiftSurface(
    const CarLiftParams&         Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildGaragePropsSurface(
    const GaragePropParams&      Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildGarageCablesSurface(
    const GarageCablesParams&    Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildRaceTrackSurface(
    const RaceTrackParams&       Params,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildBurnishedConcreteFloorSurface(
    const BurnishedConcreteFloorParams& Params,
    const StudioMaterialPalette&        Palette,
    const StudioMeshBakeTransform&      Transform = {});

[[nodiscard]] StudioBuiltMesh BuildStagePadCycloramaSurface(
    const StagePadCycloramaParams& Params,
    const StudioMaterialPalette&   Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildArchitecturalSilkLightboxSurface(
    const ArchitecturalSilkLightboxParams& Params,
    const StudioMaterialPalette&           Palette,
    const StudioMeshBakeTransform&         Transform = {});

[[nodiscard]] StudioBuiltMesh BuildCornerCycloramaSurface(
    const CornerCycloramaParams&   Params,
    const StudioMaterialPalette&   Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildIndustrialHvacCeilingSurface(
    const IndustrialHvacCeilingParams& Params,
    const StudioMaterialPalette&       Palette,
    const StudioMeshBakeTransform&     Transform = {});

[[nodiscard]] StudioBuiltMesh BuildEditorialHairpinDeskSurface(
    const EditorialHairpinDeskParams& Params,
    const StudioMaterialPalette&      Palette,
    const StudioMeshBakeTransform&    Transform = {});

// Level 4 Training Ground: flat proving-ground asphalt plane with subtle painted distance grid & skidpad markings
[[nodiscard]] StudioBuiltMesh BuildTrainingFlatPlaneSurface(
    float                        SpanMeters,
    float                        TilePitchMeters,
    const StudioMaterialPalette& Palette,
    const StudioMeshBakeTransform& Transform = {});

// Vehicle-local cockpit anchor geometry (RH Z-up, +X forward, +Y left, +Z up, tyres on Z = 0)
struct VehicleCockpitAnchorLayout
{
    Frontier::Mathematics::Axis3D DriverEyeLocal         { -0.18f,  0.34f, 1.40f };
    Frontier::Mathematics::Axis3D DriverLookLocal        {  1.80f,  0.14f, 1.24f };
    Frontier::Mathematics::Axis3D HmiFocusEyeLocal       {  0.22f,  0.09f, 1.18f };
    Frontier::Mathematics::Axis3D HmiFocusLookLocal      {  0.65f, -0.07f, 1.115f };

    // Display 0: Center-Console In-Car HMI Touchscreen (angled 20 deg toward driver)
    Frontier::Mathematics::Axis3D HmiOriginLocal         {};
    Frontier::Mathematics::Axis3D HmiRightLocal          { -0.34202f, -0.93969f, 0.0f };
    Frontier::Mathematics::Axis3D HmiUpLocal             {  0.13156f, -0.04788f, 0.99015f };
    float                         HmiWidthMeters         = 0.37f;
    float                         HmiHeightMeters        = 0.21f;

    // Display 1: Recessed Dashboard Instrument Cluster behind steering wheel
    Frontier::Mathematics::Axis3D ClusterOriginLocal     {};
    Frontier::Mathematics::Axis3D ClusterRightLocal      {  0.0f,    -1.0f,     0.0f };
    Frontier::Mathematics::Axis3D ClusterUpLocal         {  0.20791f, 0.0f,     0.97815f };
    float                         ClusterWidthMeters     = 0.36f;
    float                         ClusterHeightMeters    = 0.135f;

    // Display 2: Analytical Windshield Glass Head-Up Display (parallel to measured windshield rake)
    Frontier::Mathematics::Axis3D WindshieldOriginLocal  {};
    Frontier::Mathematics::Axis3D WindshieldRightLocal   {  0.0f,    -1.0f,     0.0f };
    Frontier::Mathematics::Axis3D WindshieldUpLocal      { -0.55470f, 0.0f,     0.83205f };
    float                         WindshieldWidthMeters  = 0.38f;
    float                         WindshieldHeightMeters = 0.16f;
};

[[nodiscard]] VehicleCockpitAnchorLayout QueryControlVehicleCockpitLayout() noexcept;

// Convert decoded FCT1 25,068-tri vehicle into a scaled/rotated multi-material StudioBuiltMesh resting flush at Z >= 0
// Lens slot overrides (0xFFFF = shared palette optic) let one car (the hero) own private headlight/taillight
// materials whose emission the lighting state machine drives per-frame without lighting up parked cars.
[[nodiscard]] StudioBuiltMesh BuildAssembledControlVehicleSurface(
    const Frontier::Codecs::AssembledControlVehicle& Vehicle,
    const StudioMaterialPalette&                     Palette,
    uint16_t                                         BodyPaintMaterialSlot,
    uint16_t                                         BrakeCaliperMaterialSlot,
    const StudioMeshBakeTransform&                   Transform = {},
    std::string_view                                 MeshTitle = "StudioVehicle",
    bool                                             IncludeCockpitInterior = false,
    uint16_t                                         HeadlightLensMaterialSlotOverride = 0xFFFFu,
    uint16_t                                         TaillightLensMaterialSlotOverride = 0xFFFFu);

// Sprung chassis + glass + lights + optional GT cockpit WITHOUT the 4 wheel/tyre subassemblies (for articulated driving!)
[[nodiscard]] StudioBuiltMesh BuildControlVehicleChassisSurface(
    const Frontier::Codecs::AssembledControlVehicle& Vehicle,
    const StudioMaterialPalette&                     Palette,
    uint16_t                                         BodyPaintMaterialSlot,
    uint16_t                                         BrakeCaliperMaterialSlot,
    const StudioMeshBakeTransform&                   Transform = {},
    std::string_view                                 MeshTitle = "StudioVehicleChassis",
    bool                                             IncludeCockpitInterior = false,
    uint16_t                                         HeadlightLensMaterialSlotOverride = 0xFFFFu,
    uint16_t                                         TaillightLensMaterialSlotOverride = 0xFFFFu);

// Single wheel/tyre corner (0=FL, 1=FR, 2=RL, 3=RR) centered around its exact axle hub (0,0,0) with OutLocalHubZUp returned
[[nodiscard]] StudioBuiltMesh BuildControlVehicleWheelCornerSurface(
    const Frontier::Codecs::AssembledControlVehicle& Vehicle,
    const StudioMaterialPalette&                     Palette,
    uint16_t                                         BodyPaintMaterialSlot,
    uint16_t                                         BrakeCaliperMaterialSlot,
    uint32_t                                         CornerIndex,
    Frontier::Mathematics::Axis3D&                   OutLocalHubZUp,
    const StudioMeshBakeTransform&                   Transform = {},
    std::string_view                                 MeshTitle = "StudioVehicleWheel");

// Smooth UV sphere centered at origin for the moving, color-cycling dynamic emissive GI orb
[[nodiscard]] StudioBuiltMesh BuildDynamicEmissiveOrbSurface(
    const StudioMaterialPalette& Palette,
    float                        RadiusMeters = 0.24f);

// Evaluate orbital trajectory (RH Z-up meters) and cycling HSV emissive color (linear RGB + luminance nits)
void EvaluateDynamicEmissiveOrbState(
    uint32_t                        LobbyVariantIndex,
    double                          ElapsedSeconds,
    Frontier::Mathematics::Axis3D&  OutWorldPosition,
    Frontier::Mathematics::LinearRGB& OutLinearRgb,
    float&                          OutLuminanceNits) noexcept;

// Decodes an authored SolidArc B-rep container from Content/SolidArc/ProductionEquipment/ or Content/SolidArc/StudioKit/ into a multi-material StudioBuiltMesh
[[nodiscard]] StudioBuiltMesh ConstructSolidArcEquipmentSurface(
    std::string_view               ContainerFilename,
    const StudioMaterialPalette&   Palette,
    float                          HeadPitchDegrees = 0.0f,
    float                          PitchPivotZ      = 0.0f,
    const StudioMeshBakeTransform& Transform        = {});

// Decodes a multi-material glTF 2.0 binary (.glb) prop from Content/Geometry/StudioKit/ into a StudioBuiltMesh in FrontierWorldZUp
[[nodiscard]] StudioBuiltMesh ConstructStudioKitSurface(
    std::string_view               GlbFilename,
    const StudioMaterialPalette&   Palette,
    const StudioMeshBakeTransform& Transform        = {},
    std::string_view               MeshTitle        = {});

// Combines multiple StudioBuiltMesh parts (each in FrontierWorldZUp) with optional local FrontierWorldZUp offsets into one StudioBuiltMesh
struct StudioBuiltMeshPart
{
    StudioBuiltMesh               Mesh               {};
    Frontier::Mathematics::Axis3D LocalOffsetWorldZUp { 0.0f, 0.0f, 0.0f };
};

[[nodiscard]] StudioBuiltMesh MergeStudioBuiltMeshParts(
    std::vector<StudioBuiltMeshPart> Parts,
    std::string_view                 MeshTitle = "StudioComposite");

//------------------------------------------------------------------------------------------------------------------------
//                                     LOBBY 8 · UNDERWATER REEF ENVIRONMENT PARAMETERS
//------------------------------------------------------------------------------------------------------------------------
// 💡 All reef builders emit HTML Y-up local geometry through HtmlStudioMeshBuilder; the seabed reference plane is
//    local Y = 0 and each entity is placed by the level at World Z = -SeabedDepthMeters. Terrain heights, colony
//    seating, boulder sinking & camera waypoints all share EvaluateReefSeabedHeightMeters for one coherent seabed.

struct ReefSeabedParams
{
    float    ExtentMeters           = 130.0f;    // [m]     - Square seabed patch edge length centred on the local origin
    uint32_t GridResolution         = 104u;      // [count] - Heightfield quads per side (>= 16, <= 160)
    float    DuneAmplitudeMeters    = 2.8f;      // [m]     - Sand dune & ripple relief amplitude inside the channel
    float    RidgeAmplitudeMeters   = 10.5f;     // [m]     - Reef rim ridge relief rising around the patch perimeter
    float    ChannelHalfWidthMeters = 6.5f;      // [m]     - Half width of the flat sandy wreck channel along local X
    uint32_t Seed                   = 0x9e3f21u; // [idx]   - Deterministic value-noise seed
};

struct ReefRidgeOutcropParams
{
    float    ExtentMeters = 130.0f;    // [m]     - Matches the seabed patch extent
    uint32_t SpireCount   = 22u;       // [count] - Noise-displaced rock spires along the reef rim
    uint32_t Seed         = 0x51de07u; // [idx]   - Deterministic displacement & placement seed
};

struct ReefStaghornCoralParams
{
    float    ColonyHeightMeters = 1.70f;     // [m]     - Trunk length scale of the branching colony
    uint32_t BranchDepth        = 3u;        // [count] - Recursive branching depth (<= 4)
    uint32_t Seed               = 0x37a9c1u; // [idx]   - Deterministic branch RNG seed
};

struct ReefBrainCoralParams
{
    float    DomeRadiusMeters = 1.15f;     // [m]   - Hemisphere radius of the brain-coral dome
    uint32_t Seed             = 0x62b41du; // [idx] - Groove labyrinth noise seed
};

struct ReefSeaFanParams
{
    float    PlumeHeightMeters = 1.45f;     // [m]   - Vertical fan plume height
    uint32_t Seed              = 0x19f3abu; // [idx] - Lobe silhouette noise seed
};

struct ReefTubeSpongeParams
{
    uint32_t TubeCount = 7u;        // [count] - Open truncated-cone tubes in the cluster
    uint32_t Seed      = 0x74c2e9u; // [idx]   - Cluster placement & tilt seed
};

struct ReefBoulderScatterParams
{
    float    ExtentMeters = 130.0f;    // [m]     - Scatter region matches the seabed patch
    uint32_t BoulderCount = 18u;       // [count] - Half-sunken noise-displaced boulders
    uint32_t Seed         = 0x2d81f3u; // [idx]   - Deterministic scatter seed
};

struct ReefWaterSurfaceParams
{
    float    ExtentMeters   = 420.0f;    // [m]   - Square water surface patch at sea level (World Z = 0)
    uint32_t GridResolution = 110u;      // [count] - Gerstner displacement grid quads per side
    float    SwellSteepness = 0.16f;     // [-]   - Global Gerstner steepness scale [0.04..0.30]
    uint32_t Seed           = 0x7a1e5bu; // [idx] - Wave direction jitter seed
};

// Analytic seabed relief (HTML Y-up local metres) shared by every reef builder, prop seating & camera waypoints
[[nodiscard]] float EvaluateReefSeabedHeightMeters(
    float                   HtmlX,
    float                   HtmlZ,
    const ReefSeabedParams& Params) noexcept;

[[nodiscard]] StudioBuiltMesh BuildReefSeabedSurface(
    const ReefSeabedParams&        Params,
    const StudioMaterialPalette&   Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildReefRidgeOutcropSurface(
    const ReefRidgeOutcropParams&  Params,
    const StudioMaterialPalette&   Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildReefStaghornCoralSurface(
    const ReefStaghornCoralParams& Params,
    const StudioMaterialPalette&   Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildReefBrainCoralSurface(
    const ReefBrainCoralParams&    Params,
    const StudioMaterialPalette&   Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildReefSeaFanSurface(
    const ReefSeaFanParams&        Params,
    const StudioMaterialPalette&   Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildReefTubeSpongeSurface(
    const ReefTubeSpongeParams&    Params,
    const StudioMaterialPalette&   Palette,
    const StudioMeshBakeTransform& Transform = {});

[[nodiscard]] StudioBuiltMesh BuildReefBoulderScatterSurface(
    const ReefBoulderScatterParams& Params,
    const StudioMaterialPalette&    Palette,
    const StudioMeshBakeTransform&  Transform = {});

[[nodiscard]] StudioBuiltMesh BuildReefWaterSurfaceUndersideSurface(
    const ReefWaterSurfaceParams&  Params,
    const StudioMaterialPalette&   Palette,
    const StudioMeshBakeTransform& Transform = {});

} // namespace AutoSpace
