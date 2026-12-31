/*============================================================================================================================================
                                                       MARINEPORTRAITRASTERIZER.CPP
============================================================================================================================================*/
// 🧩 Depth-buffered visibility, timber shading from finish and grain marks, a soft sun with self-shadowing, sea and ground

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Exhibits/ShipwrightYard/Code/MarinePortraitRasterizer.h"

#define STB_IMAGE_WRITE_IMPLEMENTATION
#include "stb_image_write.h"

#include <algorithm>
#include <cmath>
#include <limits>

namespace Frontier::Exhibits::Marine
{

using GeometrySpace::Nautical::Axis3;
using GeometrySpace::Nautical::Duty;
using GeometrySpace::Nautical::Finish;
using GeometrySpace::Nautical::TimberSurface;

namespace
{

[[nodiscard]] double Saturate(double x) noexcept { return x < 0.0 ? 0.0 : x > 1.0 ? 1.0 : x; }

[[nodiscard]] std::array<double, 3u> ShadeTimber(const TimberSurface& Surface, std::size_t Vertex)
{
    const std::size_t k = Vertex * 4u;
    const double r = static_cast<double>(Surface.Tint[k]) / 255.0, g = static_cast<double>(Surface.Tint[k + 1u]) / 255.0, b = static_cast<double>(Surface.Tint[k + 2u]) / 255.0, Tone = 0.4 + 1.2 * Surface.Tint[k + 3u] / 255.0;
    const Finish SurfaceFinish = static_cast<Finish>(Surface.Mark[k]);
    const double Gloss = SurfaceFinish == Finish::Gilding || SurfaceFinish == Finish::Copper || SurfaceFinish == Finish::Bronze ? 0.45 : SurfaceFinish == Finish::Tarred || SurfaceFinish == Finish::Spar ? 0.2 : 0.08;
    // Square-root pigment is stored in the lane. Lift the deep ship pigments so oak, tar and gold read apart at the key light
    std::array<double, 3u> Out { r * r * Tone * 3.4 + 0.012, g * g * Tone * 3.1 + 0.011, b * b * Tone * 2.7 + 0.011 };
    for (double& Lane : Out) Lane *= 0.75 + 0.25 * Gloss;
    return Out;
}

struct Projected { float X = 0.0f, Y = 0.0f, Z = 0.0f; };

} // namespace

void PortraitScene::Append(const TimberSurface& Surface)
{
    const uint32_t First = static_cast<uint32_t>(Vertices.size());
    for (std::size_t i = 0u; i < Surface.CountVertices(); ++i)
    {
        const std::size_t k = i * 4u;
        // The tint lane stores the square root of the pigment; a little average is added across each face by the shading pass
        const std::array<double, 3u> Pigment = ShadeTimber(Surface, i);
        const Finish Coat = static_cast<Finish>(Surface.Mark[k]);
        const double Glow = Coat == Finish::Lamp || Coat == Finish::Lit ? (Coat == Finish::Lamp ? 3.4 : 0.9) * (0.25 + 0.75 * Surface.Tint[k + 2u] / 255.0) : 0.0;
        const float Scale = 1.0f / 32767.0f;
        Vertices.push_back({ Surface.Position[i * 3u], Surface.Position[i * 3u + 1u], Surface.Position[i * 3u + 2u], Surface.Normal[k] * Scale, Surface.Normal[k + 1u] * Scale, Surface.Normal[k + 2u] * Scale, static_cast<float>(Pigment[0]), static_cast<float>(Pigment[1]), static_cast<float>(Pigment[2]), static_cast<float>(Glow) });
    }
    for (std::size_t t = 0u; t + 2u < Surface.Index.size(); t += 3u)
    {
        if (Surface.Index[t] == Surface.Index[t + 1u] || Surface.Index[t] == Surface.Index[t + 2u]) continue;
        Triangles.push_back({ First + Surface.Index[t], First + Surface.Index[t + 1u], First + Surface.Index[t + 2u] });
    }
}

void PortraitScene::AppendSheets(const SimulationSpace::Deformable::RiggingDynamics& Rigging, const GeometrySpace::Nautical::VesselPackage& Vessel)
{
    using GeometrySpace::Nautical::Axis3;
    constexpr uint32_t Side = SimulationSpace::Deformable::RiggingDynamics::SheetSize, Total = Side * Side;
    for (std::size_t s = 0u; s < Vessel.Sails.size(); ++s)
    {
        const GeometrySpace::Nautical::SailEntry& Sail = Vessel.Sails[s];
        const auto At = [&](uint32_t i, uint32_t j) -> Axis3 { const float* P = &Rigging.Points[(s * Total + j * Side + i) * 4u]; return { P[0], P[1], P[2] }; };
        const uint32_t First = static_cast<uint32_t>(Vertices.size());
        for (uint32_t j = 0u; j < Side; ++j)
        {
            for (uint32_t i = 0u; i < Side; ++i)
            {
                const Axis3 P = At(i, j), U = At(i + 1u < Side ? i + 1u : i, j) - At(i > 0u ? i - 1u : i, j), V = At(i, j + 1u < Side ? j + 1u : j) - At(i, j > 0u ? j - 1u : j);
                const Axis3 Facing = GeometrySpace::Nautical::Unit(GeometrySpace::Nautical::Cross(U, V));
                // Sun-bleached flax, darkened toward worn canvas; age tints already come from the wrapper
                const double Tone = 0.82 + 0.1 * (static_cast<double>(j) / Side), R = 0.58 + 300.0 * Sail.Tint.X, G = 0.52 + 300.0 * Sail.Tint.Y, B = 0.4 + 300.0 * Sail.Tint.Z;
                Vertices.push_back({ static_cast<float>(P.X), static_cast<float>(P.Y), static_cast<float>(P.Z), static_cast<float>(Facing.X), static_cast<float>(Facing.Y), static_cast<float>(Facing.Z), static_cast<float>(std::min(0.82, R * Tone)), static_cast<float>(std::min(0.76, G * Tone)), static_cast<float>(std::min(0.62, B * Tone)), 0.02f, 1u });
            }
        }
        for (uint32_t j = 0u; j + 1u < Side; ++j)
        {
            for (uint32_t i = 0u; i + 1u < Side; ++i)
            {
                const uint32_t a = First + j * Side + i, b = a + Side;
                Triangles.push_back({ a, b, b + 1u });
                Triangles.push_back({ a, b + 1u, a + 1u });
            }
        }
    }
}

void PortraitScene::AppendWater(double Level, double Extent)
{
    const uint32_t First = static_cast<uint32_t>(Vertices.size());
    constexpr int N = 48;
    for (int j = 0; j <= N; ++j)
    {
        for (int i = 0; i <= N; ++i)
        {
            const float x = static_cast<float>(-Extent + 2.0 * Extent * i / N), y = static_cast<float>(-Extent + 2.0 * Extent * j / N);
            // Long swell and ripples: the plane is shaded as a sea, so its normal carries the wave slope
            const double u = x * 0.21, v = y * 0.17, Dx = 0.11 * std::cos(u + v * 0.6) + 0.055 * std::cos(x * 0.62 - y * 0.4 + 1.3), Dy = 0.085 * std::cos(v * 1.3 - u * 0.4 + 0.7) + 0.05 * std::cos(y * 0.7 + x * 0.3), L = std::sqrt(Dx * Dx + Dy * Dy + 1.0);
            Vertices.push_back({ x, y, static_cast<float>(Level + 0.12 * std::sin(u + v * 0.6) + 0.08 * std::sin(v * 1.3 - u * 0.4 + 0.7)), static_cast<float>(-Dx / L), static_cast<float>(-Dy / L), static_cast<float>(1.0 / L), 0.02f, 0.06f, 0.085f, 0.0f, 2u });
        }
    }
    for (uint32_t j = 0u; j < N; ++j)
    {
        for (uint32_t i = 0u; i < N; ++i)
        {
            const uint32_t a = First + j * (N + 1u) + i, b = a + N + 1u;
            Triangles.push_back({ a, b, b + 1u });
            Triangles.push_back({ a, b + 1u, a + 1u });
        }
    }
}

void PortraitScene::AppendGround(const std::function<double(double, double)>& Height, double x0, double x1, double y0, double y1, int CellsX, int CellsY, const std::array<double, 3u>& Pigment)
{
    const uint32_t First = static_cast<uint32_t>(Vertices.size());
    for (int j = 0u; j <= CellsY; ++j)
    {
        for (int i = 0u; i <= CellsX; ++i)
        {
            const double x = x0 + (x1 - x0) * i / CellsX, y = y0 + (y1 - y0) * j / CellsY, h = Height(x, y), e = 0.25;
            const Axis3 N2 = GeometrySpace::Nautical::Unit({ Height(x - e, y) - Height(x + e, y), Height(x, y - e) - Height(x, y + e), 2.0 * e });
            Vertices.push_back({ static_cast<float>(x), static_cast<float>(y), static_cast<float>(h), static_cast<float>(N2.X), static_cast<float>(N2.Y), static_cast<float>(N2.Z), static_cast<float>(Pigment[0]), static_cast<float>(Pigment[1]), static_cast<float>(Pigment[2]), 0.0f, 3u });
        }
    }
    for (uint32_t j = 0u; j < static_cast<uint32_t>(CellsY); ++j)
    {
        for (uint32_t i = 0u; i < static_cast<uint32_t>(CellsX); ++i)
        {
            const uint32_t a = First + j * (CellsX + 1u) + i, b = a + CellsX + 1u;
            Triangles.push_back({ a, b, b + 1u });
            Triangles.push_back({ a, b + 1u, a + 1u });
        }
    }
}

std::vector<uint8_t> Rasterize(const PortraitScene& Scene, const PortraitCamera& Camera, const PortraitLook& Look)
{
    const uint32_t SS = std::max(1u, Look.Supersampling), Width = Look.Width * SS, Height = Look.Height * SS;
    const Axis3 Offset { std::cos(Camera.Yaw) * std::cos(Camera.Pitch), std::sin(Camera.Yaw) * std::cos(Camera.Pitch), std::sin(Camera.Pitch) };
    const Axis3 Eye = { Camera.Focus[0] + Offset.X * Camera.Distance, Camera.Focus[1] + Offset.Y * Camera.Distance, Camera.Focus[2] + Offset.Z * Camera.Distance }, Forward = Offset * -1.0;
    const Axis3 Right = GeometrySpace::Nautical::Unit(GeometrySpace::Nautical::Cross(Forward, { 0.0, 0.0, 1.0 })), Upward = GeometrySpace::Nautical::Cross(Right, Forward);
    const double Focal = 0.5 * Height / std::tan(0.5 * Camera.FieldOfView);
    const Axis3 Sun = GeometrySpace::Nautical::Unit({ Look.SunDirection[0], Look.SunDirection[1], Look.SunDirection[2] });

    std::vector<Projected> Points(Scene.Vertices.size());
    for (std::size_t i = 0u; i < Scene.Vertices.size(); ++i)
    {
        const PortraitVertex& V = Scene.Vertices[i];
        const Axis3 Relative = { V.X - Eye.X, V.Y - Eye.Y, V.Z - Eye.Z };
        const double Depth = GeometrySpace::Nautical::Dot(Relative, Forward), Scale = Focal / std::max(0.05, Depth);
        Points[i] = { static_cast<float>(0.5 * Width + GeometrySpace::Nautical::Dot(Relative, Right) * Scale), static_cast<float>(0.5 * Height - GeometrySpace::Nautical::Dot(Relative, Upward) * Scale), static_cast<float>(Depth) };
    }

    std::vector<float>       Depth(static_cast<std::size_t>(Width) * Height, std::numeric_limits<float>::max());
    std::vector<uint32_t>    Face(static_cast<std::size_t>(Width) * Height, ~0u);
    std::vector<std::array<float, 3u>> Bary(static_cast<std::size_t>(Width) * Height);
    for (uint32_t t = 0u; t < static_cast<uint32_t>(Scene.Triangles.size()); ++t)
    {
        const auto& [Ia, Ib, Ic] = Scene.Triangles[t];
        const Projected &A = Points[Ia], &B = Points[Ib], &C = Points[Ic];
        if (A.Z < 0.1f || B.Z < 0.1f || C.Z < 0.1f) continue;
        const float Area = (B.X - A.X) * (C.Y - A.Y) - (B.Y - A.Y) * (C.X - A.X);
        if (std::abs(Area) < 1.0e-9f) continue;
        const int32_t MinX = std::max(0, static_cast<int32_t>(std::floor(std::min({ A.X, B.X, C.X })))), MaxX = std::min(static_cast<int32_t>(Width) - 1, static_cast<int32_t>(std::ceil(std::max({ A.X, B.X, C.X }))));
        const int32_t MinY = std::max(0, static_cast<int32_t>(std::floor(std::min({ A.Y, B.Y, C.Y })))), MaxY = std::min(static_cast<int32_t>(Height) - 1, static_cast<int32_t>(std::ceil(std::max({ A.Y, B.Y, C.Y }))));
        const float Inverse = 1.0f / Area, InverseA = 1.0f / A.Z, InverseB = 1.0f / B.Z, InverseC = 1.0f / C.Z;
        for (int32_t y = MinY; y <= MaxY; ++y)
        {
            for (int32_t x = MinX; x <= MaxX; ++x)
            {
                const float Px = static_cast<float>(x) + 0.5f, Py = static_cast<float>(y) + 0.5f;
                const float Wb = ((Px - A.X) * (C.Y - A.Y) - (Py - A.Y) * (C.X - A.X)) * Inverse, Wc = ((B.X - A.X) * (Py - A.Y) - (B.Y - A.Y) * (Px - A.X)) * Inverse, Wa = 1.0f - Wb - Wc;
                if (Wa < 0.0f || Wb < 0.0f || Wc < 0.0f) continue;
                const float InverseDepth = Wa * InverseA + Wb * InverseB + Wc * InverseC, Distance = 1.0f / InverseDepth;
                const std::size_t Cell = static_cast<std::size_t>(y) * Width + static_cast<std::size_t>(x);
                if (Distance >= Depth[Cell]) continue;
                Depth[Cell] = Distance;
                Face[Cell]  = t;
                // Perspective-correct weights
                Bary[Cell]  = { Wa * InverseA * Distance, Wb * InverseB * Distance, Wc * InverseC * Distance };
            }
        }
    }

    // A low-resolution sun depth map from the same triangles gives self-shadowing at a fraction of the cost
    constexpr uint32_t SunMap = 1400u;
    const Axis3 SunRight = GeometrySpace::Nautical::Unit(GeometrySpace::Nautical::Cross(Sun, { 0.0, 0.0, 1.0 })), SunUp = GeometrySpace::Nautical::Cross(SunRight, Sun);
    double Reach = 1.0, CentreZ = 0.0, CentreX = 0.0, CentreY = 0.0;
    for (const PortraitVertex& V : Scene.Vertices) { Reach = std::max(Reach, std::max(std::abs(static_cast<double>(V.X)), std::abs(static_cast<double>(V.Y)))); CentreZ += V.Z; CentreX += V.X; CentreY += V.Y; }
    Reach = std::max(Reach, std::abs(CentreZ / static_cast<double>(Scene.Vertices.size()))) * 1.4;
    std::vector<float> SunDepth(static_cast<std::size_t>(SunMap) * SunMap, std::numeric_limits<float>::max());
    std::vector<Projected> SunPoints(Scene.Vertices.size());
    for (std::size_t i = 0u; i < Scene.Vertices.size(); ++i)
    {
        const PortraitVertex& V = Scene.Vertices[i];
        const double S = SunMap / (2.0 * Reach);
        SunPoints[i] = { static_cast<float>(SunMap * 0.5 + (V.X * SunRight.X + V.Y * SunRight.Y + V.Z * SunRight.Z) * S), static_cast<float>(SunMap * 0.5 - (V.X * SunUp.X + V.Y * SunUp.Y + V.Z * SunUp.Z) * S), static_cast<float>(V.X * Sun.X + V.Y * Sun.Y + V.Z * Sun.Z) };
    }
    for (const auto& [Ia, Ib, Ic] : Scene.Triangles)
    {
        const Projected &A = SunPoints[Ia], &B = SunPoints[Ib], &C = SunPoints[Ic];
        const float Area = (B.X - A.X) * (C.Y - A.Y) - (B.Y - A.Y) * (C.X - A.X);
        if (std::abs(Area) < 1.0e-6f) continue;
        const int32_t MinX = std::max(0, static_cast<int32_t>(std::floor(std::min({ A.X, B.X, C.X })))), MaxX = std::min(static_cast<int32_t>(SunMap) - 1, static_cast<int32_t>(std::ceil(std::max({ A.X, B.X, C.X }))));
        const int32_t MinY = std::max(0, static_cast<int32_t>(std::floor(std::min({ A.Y, B.Y, C.Y })))), MaxY = std::min(static_cast<int32_t>(SunMap) - 1, static_cast<int32_t>(std::ceil(std::max({ A.Y, B.Y, C.Y }))));
        if (MinX > MaxX || MinY > MaxY) continue;
        const float Inverse = 1.0f / Area;
        for (int32_t y = MinY; y <= MaxY; ++y)
        {
            for (int32_t x = MinX; x <= MaxX; ++x)
            {
                const float Px = static_cast<float>(x) + 0.5f, Py = static_cast<float>(y) + 0.5f;
                const float Wb = ((Px - A.X) * (C.Y - A.Y) - (Py - A.Y) * (C.X - A.X)) * Inverse, Wc = ((B.X - A.X) * (Py - A.Y) - (B.Y - A.Y) * (Px - A.X)) * Inverse, Wa = 1.0f - Wb - Wc;
                if (Wa < 0.0f || Wb < 0.0f || Wc < 0.0f) continue;
                float& Slot = SunDepth[static_cast<std::size_t>(y) * SunMap + static_cast<std::size_t>(x)];
                Slot = std::min(Slot, Wa * A.Z + Wb * B.Z + Wc * C.Z);
            }
        }
    }

    std::vector<float> Rgb(static_cast<std::size_t>(Width) * Height * 3u, 0.0f);
    const auto Compress = [](double Radiance) { const double Mapped = Saturate(Radiance * (2.51 * Radiance + 0.03) / (Radiance * (2.43 * Radiance + 0.59) + 0.14)); return Mapped <= 0.0031308 ? 12.92 * Mapped : 1.055 * std::pow(Mapped, 1.0 / 2.4) - 0.055; };
    for (uint32_t y = 0u; y < Height; ++y)
    {
        for (uint32_t x = 0u; x < Width; ++x)
        {
            const std::size_t Cell = static_cast<std::size_t>(y) * Width + x;
            if (Face[Cell] == ~0u)
            {
                const double Elevation = 1.0 - 2.0 * (static_cast<double>(y) + 0.5) / Height, Mix = Saturate(0.5 + 0.35 * Elevation);
                // Sky: darker zenith, a broad warm band low down, a pale line at the horizon
                const double Glow = std::exp(-std::max(0.0, Elevation + 0.05) * 6.5);
                const std::array<double, 3u> Zenith { 0.035, 0.055, 0.09 };
                for (std::size_t c = 0u; c < 3u; ++c) Rgb[Cell * 3u + c] = static_cast<float>(Zenith[c] * (0.3 + 0.8 * Mix) + Look.FogColor[c] * 0.55 * (0.35 + 0.65 * Glow) + Look.LowRadiance[c] * 0.55 * Glow * Glow);
                continue;
            }
            const auto& [Ia, Ib, Ic] = Scene.Triangles[Face[Cell]];
            const PortraitVertex &A = Scene.Vertices[Ia], &B = Scene.Vertices[Ib], &C = Scene.Vertices[Ic];
            const std::array<float, 3u>& W = Bary[Cell];
            const double Nx = A.NX * W[0] + B.NX * W[1] + C.NX * W[2], Ny = A.NY * W[0] + B.NY * W[1] + C.NY * W[2], Nz = A.NZ * W[0] + B.NZ * W[1] + C.NZ * W[2];
            const double Length = std::sqrt(Nx * Nx + Ny * Ny + Nz * Nz);
            double N[3u] = { Nx / Length, Ny / Length, Nz / Length };
            const double FacingEye = N[0] * (Eye.X - (A.X * W[0] + B.X * W[1] + C.X * W[2])) + N[1] * (Eye.Y - (A.Y * W[0] + B.Y * W[1] + C.Y * W[2])) + N[2] * (Eye.Z - (A.Z * W[0] + B.Z * W[1] + C.Z * W[2]));
            if (FacingEye < 0.0) // Everything is drawn double-sided; the shading normal always faces the viewer
            {
                N[0] = -N[0];
                N[1] = -N[1];
                N[2] = -N[2];
            }
            const double R = A.R * W[0] + B.R * W[1] + C.R * W[2], G = A.G * W[0] + B.G * W[1] + C.G * W[2], Bl = A.B * W[0] + B.B * W[1] + C.B * W[2], Glow = A.Glow * W[0] + B.Glow * W[1] + C.Glow * W[2];
            const double Px = A.X * W[0] + B.X * W[1] + C.X * W[2], Py = A.Y * W[0] + B.Y * W[1] + C.Y * W[2], Pz = A.Z * W[0] + B.Z * W[1] + C.Z * W[2];
            const double Facing = GeometrySpace::Nautical::Dot({ N[0], N[1], N[2] }, Sun);
            // Soft sun shadow: the sun map is looked up along the surface normal so slopes do not shadow themselves
            const double SampleX = SunMap * 0.5 + ((Px + N[0] * 0.12) * SunRight.X + (Py + N[1] * 0.12) * SunRight.Y + (Pz + N[2] * 0.12) * SunRight.Z) * (SunMap / (2.0 * Reach));
            const double SampleY = SunMap * 0.5 - ((Px + N[0] * 0.12) * SunUp.X + (Py + N[1] * 0.12) * SunUp.Y + (Pz + N[2] * 0.12) * SunUp.Z) * (SunMap / (2.0 * Reach));
            double Lit = 1.0;
            if (Facing > 0.0 && SampleX > 1.0 && SampleY > 1.0 && SampleX < SunMap - 1.0 && SampleY < SunMap - 1.0)
            {
                const std::size_t Slot = static_cast<std::size_t>(SampleY) * SunMap + static_cast<std::size_t>(SampleX);
                const double Mine = Px * Sun.X + Py * Sun.Y + Pz * Sun.Z;
                Lit = Mine + 0.07 >= static_cast<double>(SunDepth[Slot]) ? 0.0 : 1.0;
            }
            const Axis3 View = GeometrySpace::Nautical::Unit({ Eye.X - Px, Eye.Y - Py, Eye.Z - Pz });
            const Axis3 Half = GeometrySpace::Nautical::Unit(View + Sun);
            const double Specular = std::pow(std::max(0.0, GeometrySpace::Nautical::Dot({ N[0], N[1], N[2] }, Half)), 24.0) * 0.35 * Lit;
            const double SkyMix = Saturate(0.5 + 0.5 * N[2]), Day = std::max(0.0, Facing) * Lit;
            const uint8_t Surface = A.Surface;
            const bool IsSea = Surface == 2u;
            double Radiance[3u];
            for (std::size_t c = 0u; c < 3u; ++c)
            {
                    const double Ambient = (Look.FogColor[c] * (0.5 + 0.8 * SkyMix) + Look.LowRadiance[c] * 0.4 * (1.0 - SkyMix) + Look.SkyRadiance[c] * 0.75 + 0.10);
                const double Direct = Look.SunRadiance[c] * Day * 2.6;
                const std::size_t Lane = c;
                if (IsSea)
                {
                    // Sea: dark body colour, the sky above the horizon reflected at grazing angles, and tight sun glints on the wave slopes
                    const double Graze = 1.0 - std::max(0.0, std::min(1.0, GeometrySpace::Nautical::Dot({ N[0], N[1], N[2] }, View))), Fresnel = 0.03 + 0.5 * std::pow(Graze, 5.0);
                    const double Glint = std::pow(std::max(0.0, GeometrySpace::Nautical::Dot({ N[0], N[1], N[2] }, Half)), 220.0) * 3.6 + std::pow(std::max(0.0, Facing), 3.0) * 0.035;
                    const double Body = Lane == 0u ? 0.010 : Lane == 1u ? 0.030 : 0.045;
                    const double Reflect = (Lane == 0u ? 0.045 : Lane == 1u ? 0.065 : 0.105) + Look.FogColor[Lane] * 0.35 + Look.LowRadiance[Lane] * 0.28 * std::exp(-std::max(0.0, static_cast<double>(Facing)) * 2.4);
                    Radiance[c] = Body * (0.8 + 0.35 * std::sin(Px * 0.11 + Pz * 0.07 + Lane * 1.7)) + Fresnel * Reflect + Glint * Look.SunRadiance[Lane];
                    continue;
                }
                const double Lift = Surface == 1u ? 1.0 : (Surface == 3u ? 2.1 : 1.4);
                Radiance[c] = (Lane == 0u ? R : Lane == 1u ? G : Bl) * (Ambient + Direct) * Lift + Specular * Look.SunRadiance[c] * (Surface == 1u ? 0.4 : 1.8) + Glow * (Look.LowRadiance[c] + 0.5) * 2.6;
            }
            const double Fog = 1.0 - std::exp(-Look.FogDensity * Depth[Cell]);
            for (std::size_t c = 0u; c < 3u; ++c) Rgb[Cell * 3u + c] = static_cast<float>(Radiance[c] * (1.0 - Fog) + Look.FogColor[c] * (0.5 + 0.6 * Fog) * Fog);
        }
    }

    std::vector<uint8_t> Out(static_cast<std::size_t>(Look.Width) * Look.Height * 4u, 255u);
    for (uint32_t y = 0u; y < Look.Height; ++y)
    {
        for (uint32_t x = 0u; x < Look.Width; ++x)
        {
            double Total[3u] {};
            for (uint32_t sy = 0u; sy < SS; ++sy)
            {
                for (uint32_t sx = 0u; sx < SS; ++sx)
                {
                    const std::size_t Cell = (static_cast<std::size_t>(y) * SS + sy) * Width + static_cast<std::size_t>(x) * SS + sx;
                    for (std::size_t c = 0u; c < 3u; ++c) Total[c] += Rgb[Cell * 3u + c];
                }
            }
            const std::size_t o = (static_cast<std::size_t>(y) * Look.Width + x) * 4u;
            for (std::size_t c = 0u; c < 3u; ++c)
            {
                const double Encoded = Compress(Total[c] / (SS * SS));
                Out[o + c] = static_cast<uint8_t>(std::lround(std::clamp(Encoded, 0.0, 1.0) * 255.0));
            }
        }
    }
    return Out;
}

bool WritePng(const std::string& Path, uint32_t Width, uint32_t Height, const std::vector<uint8_t>& Rgba, uint32_t Supersampling)
{
    if (Supersampling <= 1u) return stbi_write_png(Path.c_str(), static_cast<int>(Width), static_cast<int>(Height), 4, Rgba.data(), static_cast<int>(Width * 4u)) != 0;
    // Box-filter the supersampled image in place
    const uint32_t OutW = Width / Supersampling, OutH = Height / Supersampling, W = Width;
    std::vector<uint8_t> Small(static_cast<std::size_t>(OutW) * OutH * 4u);
    for (uint32_t y = 0u; y < OutH; ++y)
    {
        for (uint32_t x = 0u; x < OutW; ++x)
        {
            uint32_t Total[4u] {};
            for (uint32_t sy = 0u; sy < Supersampling; ++sy) for (uint32_t sx = 0u; sx < Supersampling; ++sx)
            {
                const std::size_t o = (static_cast<std::size_t>(y) * Supersampling + sy) * W * 4u + (static_cast<std::size_t>(x) * Supersampling + sx) * 4u;
                for (std::size_t c = 0u; c < 4u; ++c) Total[c] += Rgba[o + c];
            }
            for (std::size_t c = 0u; c < 4u; ++c) Small[(static_cast<std::size_t>(y) * OutW + x) * 4u + c] = static_cast<uint8_t>(Total[c] / (Supersampling * Supersampling));
        }
    }
    return stbi_write_png(Path.c_str(), static_cast<int>(OutW), static_cast<int>(OutH), 4, Small.data(), static_cast<int>(OutW * 4u)) != 0;
}

} // namespace Frontier::Exhibits::Marine
