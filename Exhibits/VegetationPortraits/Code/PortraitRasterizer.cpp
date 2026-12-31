/*============================================================================================================================================
                                                          PORTRAITRASTERIZER.CPP
============================================================================================================================================*/
// 🧩 Visibility rasterization, solar shadow depth, multi-directional sky occlusion and foliage shading on the CPU

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Exhibits/VegetationPortraits/Code/PortraitRasterizer.h"

#include <algorithm>
#include <cmath>
#include <functional>
#include <limits>
#include <thread>

namespace Frontier::Exhibits
{

using namespace GeometrySpace::Arboreal;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr uint32_t VacantTriangle = 0xFFFFFFFFu; // [idx] - Pixel without geometry

struct ProjectedPoint
{
    float X = 0.0f; // [px] - Column
    float Y = 0.0f; // [px] - Row
    float Z = 0.0f; // [m]  - Distance along the view axis; negative = behind the lens
};

struct DepthLattice
{
    uint32_t              Width  = 0u; // [px]  - Columns
    uint32_t              Height = 0u; // [px]  - Rows
    std::vector<float>    Depth  {};   // [m]   - Nearest distance
    std::vector<uint32_t> Faces  {};   // [idx] - Triangle behind each sample; empty for shadow depth
};

// Split rows between the available processors.
void ExecuteRows(uint32_t RowCount, const std::function<void(uint32_t, uint32_t)>& Execute)
{
    const uint32_t           LaneCount = std::max(1u, std::thread::hardware_concurrency());
    std::vector<std::thread> Lanes;
    for (uint32_t LaneIndex = 0u; LaneIndex < LaneCount; ++LaneIndex)
    {
        Lanes.emplace_back(Execute, RowCount * LaneIndex / LaneCount, RowCount * (LaneIndex + 1u) / LaneCount);
    }
    for (std::thread& Lane : Lanes) Lane.join();
}

// Rasterize triangles into a depth lattice. Perspective views interpolate reciprocal distance, orthographic ones distance itself.
void RasterizeDepth(
    const std::vector<ProjectedPoint>&   Points,
    const std::vector<PortraitTriangle>& Triangles,
    bool                                 PerspectiveEnabled,
    bool                                 FacesEnabled,
    DepthLattice&                        Lattice)
{
    Lattice.Depth.assign(static_cast<std::size_t>(Lattice.Width) * Lattice.Height, std::numeric_limits<float>::max());
    if (FacesEnabled) Lattice.Faces.assign(Lattice.Depth.size(), VacantTriangle);
    ExecuteRows(Lattice.Height, [&](uint32_t FirstRow, uint32_t LastRow)
    {
        for (uint32_t TriangleIndex = 0u; TriangleIndex < Triangles.size(); ++TriangleIndex)
        {
            const ProjectedPoint& A = Points[Triangles[TriangleIndex].Corners[0]];
            const ProjectedPoint& B = Points[Triangles[TriangleIndex].Corners[1]];
            const ProjectedPoint& C = Points[Triangles[TriangleIndex].Corners[2]];
            if (PerspectiveEnabled && (A.Z < 0.01f || B.Z < 0.01f || C.Z < 0.01f)) continue;
            const float LowerY = std::min({ A.Y, B.Y, C.Y });
            const float UpperY = std::max({ A.Y, B.Y, C.Y });
            if (UpperY < static_cast<float>(FirstRow) || LowerY >= static_cast<float>(LastRow)) continue;
            const float LowerX = std::min({ A.X, B.X, C.X });
            const float UpperX = std::max({ A.X, B.X, C.X });
            if (UpperX < 0.0f || LowerX >= static_cast<float>(Lattice.Width)) continue;
            const float Area = (B.X - A.X) * (C.Y - A.Y) - (B.Y - A.Y) * (C.X - A.X);
            if (std::abs(Area) < 1.0e-9f) continue;

            const float Reciprocal = 1.0f / Area;
            const int32_t StartX   = std::max(0, static_cast<int32_t>(std::ceil(LowerX - 0.5f)));
            const int32_t FinishX  = std::min(static_cast<int32_t>(Lattice.Width) - 1, static_cast<int32_t>(std::floor(UpperX - 0.5f)));
            const int32_t StartY   = std::max(static_cast<int32_t>(FirstRow), static_cast<int32_t>(std::ceil(LowerY - 0.5f)));
            const int32_t FinishY  = std::min(static_cast<int32_t>(LastRow) - 1, static_cast<int32_t>(std::floor(UpperY - 0.5f)));
            const float DepthA = PerspectiveEnabled ? 1.0f / A.Z : A.Z;
            const float DepthB = PerspectiveEnabled ? 1.0f / B.Z : B.Z;
            const float DepthC = PerspectiveEnabled ? 1.0f / C.Z : C.Z;
            for (int32_t Row = StartY; Row <= FinishY; ++Row)
            {
                const float Y = static_cast<float>(Row) + 0.5f;
                for (int32_t Column = StartX; Column <= FinishX; ++Column)
                {
                    const float X       = static_cast<float>(Column) + 0.5f;
                    const float WeightB = ((X - A.X) * (C.Y - A.Y) - (Y - A.Y) * (C.X - A.X)) * Reciprocal;
                    const float WeightC = ((B.X - A.X) * (Y - A.Y) - (B.Y - A.Y) * (X - A.X)) * Reciprocal;
                    const float WeightA = 1.0f - WeightB - WeightC;
                    if (WeightA < 0.0f || WeightB < 0.0f || WeightC < 0.0f) continue;
                    const float Blended  = WeightA * DepthA + WeightB * DepthB + WeightC * DepthC;
                    const float Distance = PerspectiveEnabled ? 1.0f / Blended : Blended;
                    const std::size_t Cell = static_cast<std::size_t>(Row) * Lattice.Width + static_cast<std::size_t>(Column);
                    if (Distance >= Lattice.Depth[Cell]) continue;
                    Lattice.Depth[Cell] = Distance;
                    if (FacesEnabled) Lattice.Faces[Cell] = TriangleIndex;
                }
            }
        }
    });
}

struct LightLattice
{
    Axis3D       Direction {}; // [-] - Toward the light
    Axis3D       Right     {}; // [-] - Column axis
    Axis3D       Upward    {}; // [-] - Row axis
    Axis3D       Centre    {}; // [m] - Middle of the lattice
    float        Extent    = 1.0f; // [m] - Half edge
    DepthLattice Lattice   {};

    [[nodiscard]] ProjectedPoint Project(Axis3D Position) const noexcept
    {
        const Axis3D Offset = Position - Centre;
        const float  Scale  = 0.5f * static_cast<float>(Lattice.Width) / Extent;
        return { 0.5f * static_cast<float>(Lattice.Width) + EvaluateDot(Offset, Right) * Scale, 0.5f * static_cast<float>(Lattice.Height) + EvaluateDot(Offset, Upward) * Scale, -EvaluateDot(Offset, Direction) };
    }

    [[nodiscard]] float MeasureCell() const noexcept { return 2.0f * Extent / static_cast<float>(Lattice.Width); }
};

[[nodiscard]] LightLattice ConstructLight(
    Axis3D                               Direction,
    Axis3D                               Centre,
    float                                Extent,
    uint32_t                             Resolution,
    const std::vector<PortraitVertex>&   Vertices,
    const std::vector<PortraitTriangle>& Triangles,
    std::vector<ProjectedPoint>&         Scratch)
{
    LightLattice Light {};
    Light.Direction = Direction;
    Light.Right     = SelectPerpendicular(Direction);
    Light.Upward    = EvaluateCross(Direction, Light.Right);
    Light.Centre    = Centre;
    Light.Extent    = Extent;
    Light.Lattice.Width = Light.Lattice.Height = Resolution;
    Scratch.resize(Vertices.size());
    for (std::size_t VertexIndex = 0u; VertexIndex < Vertices.size(); ++VertexIndex) Scratch[VertexIndex] = Light.Project(Vertices[VertexIndex].Position);
    RasterizeDepth(Scratch, Triangles, false, false, Light.Lattice);
    return Light;
}

[[nodiscard]] float EvaluateVisibility(
    const LightLattice& Light,
    Axis3D              Position,
    float               Bias,
    int32_t             Reach,
    float               Spread) noexcept
{
    const ProjectedPoint Point = Light.Project(Position);
    float Visible = 0.0f;
    float Weight  = 0.0f;
    for (int32_t Row = -Reach; Row <= Reach; ++Row)
    {
        for (int32_t Column = -Reach; Column <= Reach; ++Column)
        {
            const int32_t X = static_cast<int32_t>(Point.X + static_cast<float>(Column) * Spread);
            const int32_t Y = static_cast<int32_t>(Point.Y + static_cast<float>(Row) * Spread);
            Weight += 1.0f;
            if (X < 0 || Y < 0 || X >= static_cast<int32_t>(Light.Lattice.Width) || Y >= static_cast<int32_t>(Light.Lattice.Height)) { Visible += 1.0f; continue; }
            if (Point.Z - Bias <= Light.Lattice.Depth[static_cast<std::size_t>(Y) * Light.Lattice.Width + static_cast<std::size_t>(X)]) Visible += 1.0f;
        }
    }
    return Visible / Weight;
}

[[nodiscard]] float CompressTone(float Radiance) noexcept
{
    // 📝 Filmic shoulder: keeps leaf highlights coloured instead of clipping them to white
    const float Mapped = Radiance * (2.51f * Radiance + 0.03f) / (Radiance * (2.43f * Radiance + 0.59f) + 0.14f);
    const float Linear = Saturate(Mapped);
    return Linear <= 0.0031308f ? 12.92f * Linear : 1.055f * std::pow(Linear, 1.0f / 2.4f) - 0.055f;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                     PORTRAIT SCENE
//------------------------------------------------------------------------------------------------------------------------

std::vector<uint8_t> PortraitScene::Rasterize(const PortraitCamera& Camera, const PortraitSettings& Settings) const
{
    const uint32_t Width  = Settings.Width * Settings.Supersampling;
    const uint32_t Height = Settings.Height * Settings.Supersampling;
    const Axis3D   Offset { std::cos(Camera.Yaw) * std::cos(Camera.Pitch), std::sin(Camera.Yaw) * std::cos(Camera.Pitch), std::sin(Camera.Pitch) };
    const Axis3D   Lens    = Camera.Focus + Offset * Camera.Distance;
    const Axis3D   Forward = Offset * -1.0f;
    const Axis3D   Right   = NormalizeAxis(EvaluateCross(Forward, SkywardAxis), { 1.0f, 0.0f, 0.0f });
    const Axis3D   Upward  = EvaluateCross(Right, Forward);
    const float    Focal   = 0.5f * static_cast<float>(Height) / std::tan(0.5f * Camera.FieldOfView);

    // ① Primary visibility
    std::vector<ProjectedPoint> Points(Vertices.size());
    for (std::size_t VertexIndex = 0u; VertexIndex < Vertices.size(); ++VertexIndex)
    {
        const Axis3D Relative = Vertices[VertexIndex].Position - Lens;
        const float  Distance = EvaluateDot(Relative, Forward);
        const float  Scale    = Focal / std::max(0.01f, Distance);
        Points[VertexIndex]   = { 0.5f * static_cast<float>(Width) + EvaluateDot(Relative, Right) * Scale, 0.5f * static_cast<float>(Height) - EvaluateDot(Relative, Upward) * Scale, Distance };
    }
    DepthLattice Primary {};
    Primary.Width  = Width;
    Primary.Height = Height;
    RasterizeDepth(Points, Triangles, true, true, Primary);

    // ② Shaded samples keep position, normal and pigment until every light has been accumulated
    struct Sample
    {
        Axis3D         Position  {};
        Axis3D         Normal    {};
        Axis3D         Albedo    {};
        Axis3D         Radiance  {};
        float          Submerged = 0.0f; // [m] - Path through the water film
        TissueCategory Tissue    = TissueCategory::Opaque;
        bool           Occupied  = false;
    };
    std::vector<Sample> Samples(static_cast<std::size_t>(Width) * Height);
    const float  Diagonal = EvaluateLength(Maximum - Minimum);
    const float  Reach    = 0.5f * Diagonal;
    const Axis3D Centre   = (Minimum + Maximum) * 0.5f;
    ExecuteRows(Height, [&](uint32_t FirstRow, uint32_t LastRow)
    {
        for (uint32_t Row = FirstRow; Row < LastRow; ++Row)
        {
            for (uint32_t Column = 0u; Column < Width; ++Column)
            {
                const std::size_t Cell      = static_cast<std::size_t>(Row) * Width + Column;
                const Axis3D      Direction = Forward + Right * ((static_cast<float>(Column) + 0.5f - 0.5f * static_cast<float>(Width)) / Focal) - Upward * ((static_cast<float>(Row) + 0.5f - 0.5f * static_cast<float>(Height)) / Focal);
                Sample&           Entry     = Samples[Cell];
                float             Distance  = Primary.Depth[Cell];
                if (Settings.GroundEnabled && Direction.Z < -1.0e-5f)
                {
                    const float  Travel = (Settings.GroundElevation - Lens.Z) / Direction.Z;
                    const Axis3D Landing = Lens + Direction * Travel;
                    if (Travel > 0.0f && Travel < Distance)
                    {
                        Distance        = Travel;
                        Entry.Occupied  = true;
                        Entry.Position  = Landing;
                        Entry.Normal    = SkywardAxis;
                        const float Grain = 0.10f * EvaluateFractalNoise(Landing * (9.0f / std::max(0.4f, Diagonal * 0.25f)), 5u, 77u);
                        Entry.Albedo    = Settings.GroundPigment * (1.0f + 2.0f * Grain);
                    }
                }
                const uint32_t Face = Primary.Faces[Cell];
                if (Face != VacantTriangle && Primary.Depth[Cell] <= Distance)
                {
                    const PortraitTriangle& Triangle = Triangles[Face];
                    const PortraitVertex&   A        = Vertices[Triangle.Corners[0]];
                    const PortraitVertex&   B        = Vertices[Triangle.Corners[1]];
                    const PortraitVertex&   C        = Vertices[Triangle.Corners[2]];
                    const Axis3D Landing = Lens + Direction * Primary.Depth[Cell];
                    const Axis3D EdgeB   = B.Position - A.Position;
                    const Axis3D EdgeC   = C.Position - A.Position;
                    const Axis3D Across  = EvaluateCross(EdgeB, EdgeC);
                    const float  Square  = std::max(1.0e-20f, EvaluateDot(Across, Across));
                    const float  WeightB = Saturate(EvaluateDot(EvaluateCross(Landing - A.Position, EdgeC), Across) / Square);
                    const float  WeightC = Saturate(EvaluateDot(EvaluateCross(EdgeB, Landing - A.Position), Across) / Square);
                    const float  WeightA = std::max(0.0f, 1.0f - WeightB - WeightC);
                    Entry.Occupied = true;
                    Entry.Tissue   = Triangle.Tissue;
                    Entry.Position = Landing;
                    Entry.Normal   = NormalizeAxis(A.Normal * WeightA + B.Normal * WeightB + C.Normal * WeightC, SkywardAxis);
                    Entry.Albedo   = A.Albedo * WeightA + B.Albedo * WeightB + C.Albedo * WeightC;
                    if (Triangle.Tissue != TissueCategory::Opaque && EvaluateDot(Across, Direction) > 0.0f) Entry.Albedo = A.Underside * WeightA + B.Underside * WeightB + C.Underside * WeightC;
                    if (Triangle.Tissue != TissueCategory::Opaque && EvaluateDot(Entry.Normal, Direction) > 0.0f) Entry.Normal = Entry.Normal * -1.0f;
                }
                if (Settings.WaterEnabled && Entry.Occupied && Entry.Position.Z < Settings.WaterElevation && Lens.Z > Settings.WaterElevation)
                {
                    const float Travel = (Settings.WaterElevation - Lens.Z) / std::min(-1.0e-4f, Direction.Z);
                    Entry.Submerged = std::max(0.0f, EvaluateLength(Entry.Position - (Lens + Direction * Travel)));
                }
            }
        }
    });

    // ③ Lights: one soft sun and a dome of occluded sky directions
    const Axis3D SunDirection { std::cos(Settings.SunAzimuth) * std::cos(Settings.SunElevation), std::sin(Settings.SunAzimuth) * std::cos(Settings.SunElevation), std::sin(Settings.SunElevation) };
    const auto   Accumulate = [&](const LightLattice& Light, Axis3D Radiance, int32_t FilterReach, float Spread, bool SheenEnabled)
    {
        const float Cell = Light.MeasureCell();
        ExecuteRows(Height, [&](uint32_t FirstRow, uint32_t LastRow)
        {
            for (std::size_t Cursor = static_cast<std::size_t>(FirstRow) * Width; Cursor < static_cast<std::size_t>(LastRow) * Width; ++Cursor)
            {
                Sample& Entry = Samples[Cursor];
                if (!Entry.Occupied) continue;
                const float Incidence = EvaluateDot(Entry.Normal, Light.Direction);
                const bool  Thin      = Entry.Tissue != TissueCategory::Opaque;
                if (Incidence <= 0.0f && !Thin) continue;
                const Axis3D Lifted  = Entry.Position + Entry.Normal * ((Incidence > 0.0f ? 1.0f : -1.0f) * 1.4f * Cell);
                const float  Visible = EvaluateVisibility(Light, Lifted, 1.8f * Cell, FilterReach, Spread);
                if (Visible <= 0.0f) continue;
                Axis3D Response {};
                if (Incidence > 0.0f) Response = Entry.Albedo * Incidence;
                else
                {
                    // 📝 Transmitted light has crossed the pigment twice as long, so it is purer and shifted toward yellow
                    const Axis3D Tint = Entry.Tissue == TissueCategory::Lamina ? Axis3D { 1.15f, 1.05f, 0.35f } : Axis3D { 0.95f, 0.90f, 0.88f };
                    Response = HadamardMultiply(Entry.Albedo, Tint) * (0.50f * -Incidence);
                }
                if (SheenEnabled && Incidence > 0.0f)
                {
                    const Axis3D Toward    = NormalizeAxis(Lens - Entry.Position, SkywardAxis);
                    const Axis3D Bisector  = NormalizeAxis(Toward + Light.Direction, Entry.Normal);
                    const float  Roughness = Entry.Tissue == TissueCategory::Lamina ? 0.42f : 0.66f;
                    const float  Alpha     = Roughness * Roughness;
                    const float  Facing    = Saturate(EvaluateDot(Entry.Normal, Bisector));
                    const float  Divisor   = Facing * Facing * (Alpha * Alpha - 1.0f) + 1.0f;
                    const float  Lobe      = Alpha * Alpha / (π * Divisor * Divisor);
                    const float  Fresnel   = 0.04f + 0.96f * std::pow(1.0f - Saturate(EvaluateDot(Toward, Bisector)), 5.0f);
                    const float  Sheen     = 0.25f * Lobe * Fresnel * Incidence * (Entry.Tissue == TissueCategory::Lamina ? 1.0f : 0.5f);
                    Response = Response + Axis3D { Sheen, Sheen, Sheen } * π;
                }
                Entry.Radiance = Entry.Radiance + HadamardMultiply(Response, Radiance) * Visible;
            }
        });
    };
    std::vector<ProjectedPoint> Scratch;
    Accumulate(ConstructLight(SunDirection, Centre, 1.02f * Reach, 4096u, Vertices, Triangles, Scratch), Settings.SunRadiance, 2, 1.1f, true);
    const uint32_t DirectionCount = std::max(4u, Settings.SkyDirections);
    for (uint32_t DirectionIndex = 0u; DirectionIndex < DirectionCount; ++DirectionIndex)
    {
        const float  Height01  = (static_cast<float>(DirectionIndex) + 0.5f) / static_cast<float>(DirectionCount);
        const float  Azimuth   = DivergenceAngle * static_cast<float>(DirectionIndex);
        const float  Planar    = std::sqrt(std::max(0.0f, 1.0f - Height01 * Height01));
        const Axis3D Direction { std::cos(Azimuth) * Planar, std::sin(Azimuth) * Planar, Height01 };
        const Axis3D Radiance  = Blend(Settings.HazeRadiance, Settings.SkyRadiance, std::sqrt(Height01)) * (2.0f / static_cast<float>(DirectionCount));
        Accumulate(ConstructLight(Direction, Centre, 1.02f * Reach, 1400u, Vertices, Triangles, Scratch), Radiance, 0, 1.0f, false);
    }

    // ④ Soil bounce, water absorption, backdrop, tone curve and box filter
    std::vector<uint8_t> Pixels(static_cast<std::size_t>(Settings.Width) * Settings.Height * 4u, 255u);
    ExecuteRows(Settings.Height, [&](uint32_t FirstRow, uint32_t LastRow)
    {
        for (uint32_t Row = FirstRow; Row < LastRow; ++Row)
        {
            for (uint32_t Column = 0u; Column < Settings.Width; ++Column)
            {
                Axis3D Mean {};
                for (uint32_t Inner = 0u; Inner < Settings.Supersampling * Settings.Supersampling; ++Inner)
                {
                    const uint32_t X     = Column * Settings.Supersampling + Inner % Settings.Supersampling;
                    const uint32_t Y     = Row * Settings.Supersampling + Inner / Settings.Supersampling;
                    const Sample&  Entry = Samples[static_cast<std::size_t>(Y) * Width + X];
                    const float    Rise  = static_cast<float>(Y) / static_cast<float>(Height);
                    const Axis3D   Backdrop = Blend({ 0.46f, 0.50f, 0.53f }, { 0.66f, 0.68f, 0.67f }, Rise);
                    Axis3D Colour = Backdrop;
                    if (Entry.Occupied)
                    {
                        const float Underside = 0.5f - 0.5f * Entry.Normal.Z;
                        Colour = Entry.Radiance + HadamardMultiply(Entry.Albedo, { 0.17f, 0.15f, 0.12f }) * (0.5f + Underside);
                        if (Settings.WaterEnabled && Entry.Submerged > 0.0f)
                        {
                            const Axis3D Extinct { std::exp(-3.4f * Entry.Submerged), std::exp(-2.4f * Entry.Submerged), std::exp(-3.0f * Entry.Submerged) };
                            const Axis3D Toward  = NormalizeAxis(Lens - Entry.Position, SkywardAxis);
                            const float  Fresnel = 0.02f + 0.98f * std::pow(1.0f - Saturate(Toward.Z), 5.0f);
                            Colour = Blend(HadamardMultiply(Colour, Extinct) + HadamardMultiply({ 0.030f, 0.042f, 0.036f }, Axis3D { 1.0f, 1.0f, 1.0f } - Extinct), Settings.SkyRadiance * 0.62f, Saturate(Fresnel + 0.05f));
                        }
                        const Axis3D Planar { Entry.Position.X - Centre.X, Entry.Position.Y - Centre.Y, 0.0f };
                        const float  Distance = EvaluateLength(Planar) / std::max(0.2f, Diagonal);
                        if (Entry.Position.Z <= Settings.GroundElevation + 1.0e-4f) Colour = Blend(Colour, Backdrop, EvaluateRamp(0.7f, 2.4f, Distance));
                    }
                    Mean = Mean + Axis3D { CompressTone(Colour.X * Settings.Exposure * 0.62f), CompressTone(Colour.Y * Settings.Exposure * 0.62f), CompressTone(Colour.Z * Settings.Exposure * 0.62f) };
                }
                Mean = Mean * (1.0f / static_cast<float>(Settings.Supersampling * Settings.Supersampling));
                uint8_t* Pixel = &Pixels[(static_cast<std::size_t>(Row) * Settings.Width + Column) * 4u];
                Pixel[0] = static_cast<uint8_t>(Saturate(Mean.X) * 255.0f + 0.5f);
                Pixel[1] = static_cast<uint8_t>(Saturate(Mean.Y) * 255.0f + 0.5f);
                Pixel[2] = static_cast<uint8_t>(Saturate(Mean.Z) * 255.0f + 0.5f);
            }
        }
    });
    return Pixels;
}

} // namespace Frontier::Exhibits
