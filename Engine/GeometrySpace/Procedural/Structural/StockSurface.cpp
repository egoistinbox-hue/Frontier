/*============================================================================================================================================
                                                             STOCKSURFACE.CPP
============================================================================================================================================*/
// 🧩 Material shapes: chamfered and worn timber, tapered poles, rolled sheet profiles, bricks with raked joints, treaded tyres

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Structural/StockSurface.h"

namespace Frontier::GeometrySpace::Structural
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

struct LathePoint
{
    float Radius = 0.0f; // [m]
    float Height = 0.0f; // [m]
};

// Revolve a profile about an axis; the outward side faces away from the axis when Height increases along the profile.
void AuthorLathe(
    BuildingSurface&               Surface,
    Axis3D                         Centre,
    Axis3D                         Spindle,
    Axis3D                         Reference,
    const std::vector<LathePoint>& Profile,
    uint32_t                       SectorCount)
{
    const Axis3D Side = EvaluateCross(Spindle, Reference);
    Surface.AppendPatch(SectorCount, static_cast<uint32_t>(Profile.size() - 1u), τ * Profile[Profile.size() / 2u].Radius, 1.0f,
        [&](float s, float t)
        {
            const uint32_t   Row    = static_cast<uint32_t>(t * static_cast<float>(Profile.size() - 1u) + 0.5f);
            const uint32_t   Sector = static_cast<uint32_t>(s * static_cast<float>(SectorCount) + 0.5f) % SectorCount;
            const LathePoint Entry  = Profile[Row];
            const float      θ      = τ * static_cast<float>(Sector) / static_cast<float>(SectorCount);
            return Centre + (Reference * std::cos(θ) + Side * std::sin(θ)) * Entry.Radius + Spindle * Entry.Height;
        });
}

// Append six flat faces of an exact block without wear; used for hidden or very small pieces.
void AppendPlainBlock(BuildingSurface& Surface, const OrientedBlock& Block)
{
    for (int Axis = 0; Axis < 3; ++Axis)
    {
        const int First  = (Axis + 1) % 3;
        const int Second = (Axis + 2) % 3;
        for (const float Side : { -1.0f, 1.0f })
        {
            const auto Corner = [&](float A, float B)
            {
                std::array<float, 3> Factor {};
                Factor[Axis]   = Side;
                Factor[First]  = A * Side;
                Factor[Second] = B;
                return Surface.AppendPoint(Block.Locate(Factor[0], Factor[1], Factor[2]), A * Block.Half[First], B * Block.Half[Second]);
            };
            const uint32_t P = Corner(-1, -1), Q = Corner(1, -1), R = Corner(1, 1), S = Corner(-1, 1);
            Surface.AppendQuad(P, Q, R, S);
        }
    }
}

} // namespace

void BuildingSurface::EvaluateNormals() noexcept
{
    for (SurfacePoint& Entry : Points) Entry.Normal = {};
    for (size_t Index = 0u; Index + 2u < Triangles.size(); Index += 3u)
    {
        SurfacePoint& A       = Points[Triangles[Index]];
        SurfacePoint& B       = Points[Triangles[Index + 1u]];
        SurfacePoint& C       = Points[Triangles[Index + 2u]];
        const Axis3D  Crossed = EvaluateCross(B.Position - A.Position, C.Position - A.Position);
        A.Normal = A.Normal + Crossed;
        B.Normal = B.Normal + Crossed;
        C.Normal = C.Normal + Crossed;
    }
    for (SurfacePoint& Entry : Points) Entry.Normal = NormalizeAxis(Entry.Normal, { 0.0f, 0.0f, 1.0f });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     TIMBER AND POLES
//------------------------------------------------------------------------------------------------------------------------

void AuthorTimber(BuildingSurface& Surface, const OrientedBlock& Block, float EndWear, ConstructionRandom Random)
{
    const float    Length   = Block.Half[0] * 2.0f;
    const uint32_t Stations = std::clamp(static_cast<uint32_t>(Length / 0.4f) + 1u, 2u, 9u);
    const float    B        = Block.Half[1];
    const float    C        = Block.Half[2];
    const float    Chamfer  = std::min(0.004f, std::min(B, C) * 0.25f);
    const uint32_t Seed     = Random.NextBits();
    const std::array<std::array<float, 2>, 8> Profile {{
        { -B + Chamfer, -C }, { B - Chamfer, -C }, { B, -C + Chamfer }, { B, C - Chamfer },
        { B - Chamfer, C },   { -B + Chamfer, C }, { -B, C - Chamfer }, { -B, -C + Chamfer }
    }};
    const float SkewStart = Random.NextSigned() * EndWear;
    const float SkewEnd   = Random.NextSigned() * EndWear;

    // 📝 Wear only ever moves a profile corner inward, so the surface stays inside the audited envelope
    const auto Locate = [&](uint32_t Station, uint32_t Corner)
    {
        const float s      = static_cast<float>(Station) / static_cast<float>(Stations);
        const float Noise  = EvaluateLatticeNoise({ s * Length * 2.3f, static_cast<float>(Corner / 2u) * 3.7f, 0.5f }, Seed);
        const float Wear   = 1.0f - std::min(0.12f, 0.0035f / std::max(0.01f, B)) * std::fabs(Noise) * 2.0f;
        const float Ratio  = Profile[Corner][0] / std::max(1.0e-4f, B);
        const float Jagged = EndWear * 0.45f * (0.5f + 0.5f * EvaluateLatticeNoise({ static_cast<float>(Corner) * 1.9f, s * 9.0f, 2.5f }, Seed));
        float       A      = Block.Half[0] * (2.0f * s - 1.0f);
        if (Station == 0u)       A += std::fabs(SkewStart) + SkewStart * Ratio + Jagged;
        if (Station == Stations) A -= std::fabs(SkewEnd) + SkewEnd * Ratio + Jagged;
        return Block.Centre + Block.Axes[0] * A + Block.Axes[1] * (Profile[Corner][0] * Wear) + Block.Axes[2] * Profile[Corner][1];
    };

    float Girth = Random.NextUnit() * 3.0f;
    for (uint32_t Corner = 0u; Corner < 8u; ++Corner)
    {
        const uint32_t Next  = (Corner + 1u) % 8u;
        const float    Width = std::hypot(Profile[Next][0] - Profile[Corner][0], Profile[Next][1] - Profile[Corner][1]);
        const uint32_t First = static_cast<uint32_t>(Surface.Points.size());
        const float    Shade = Corner % 2u == 1u ? 1.12f : 1.0f;
        for (uint32_t Station = 0u; Station <= Stations; ++Station)
        {
            const float Along = static_cast<float>(Station) / static_cast<float>(Stations) * Length;
            Surface.AppendPoint(Locate(Station, Corner), Along, Girth, Shade);
            Surface.AppendPoint(Locate(Station, Next), Along, Girth + Width, Shade);
        }
        for (uint32_t Station = 0u; Station < Stations; ++Station)
        {
            const uint32_t P = First + Station * 2u;
            Surface.AppendQuad(P, P + 1u, P + 3u, P + 2u);
        }
        Girth += Width;
    }
    for (const uint32_t Station : { 0u, Stations })
    {
        const uint32_t First = static_cast<uint32_t>(Surface.Points.size());
        for (uint32_t Corner = 0u; Corner < 8u; ++Corner)
        {
            Surface.AppendPoint(Locate(Station, Corner), Profile[Corner][0] * 0.15f, Profile[Corner][1], 0.82f);
        }
        for (uint32_t Corner = 1u; Corner + 1u < 8u; ++Corner)
        {
            if (Station == 0u) Surface.AppendTriangle(First, First + Corner + 1u, First + Corner);
            else               Surface.AppendTriangle(First, First + Corner, First + Corner + 1u);
        }
    }
}

void AuthorPole(BuildingSurface& Surface, const OrientedBlock& Block, ConstructionRandom Random)
{
    const float    Length   = Block.Half[0] * 2.0f;
    const float    Radius   = std::min(Block.Half[1], Block.Half[2]);
    const uint32_t Stations = std::clamp(static_cast<uint32_t>(Length / 0.22f) + 1u, 3u, 22u);
    const uint32_t Sectors  = Radius < 0.012f ? 6u : 11u;
    const uint32_t Seed     = Random.NextBits();
    const auto     Locate   = [&](float s, float t)
    {
        const float θ      = -t * τ;
        const float Knot   = EvaluateLatticeNoise({ s * Length * 2.1f, std::cos(θ) * 1.3f, std::sin(θ) * 1.3f }, Seed);
        const float Reach  = Radius * (0.985f - 0.05f * s - 0.05f * std::fabs(Knot));
        return Block.Centre + Block.Axes[0] * (Block.Half[0] * (2.0f * s - 1.0f))
             + Block.Axes[1] * (Reach * std::cos(θ)) + Block.Axes[2] * (Reach * std::sin(θ));
    };
    Surface.AppendPatch(Stations, Sectors, Length, τ * Radius, Locate);
    for (const float End : { 0.0f, 1.0f })
    {
        const uint32_t Middle = Surface.AppendPoint(Locate(End, 0.0f) * 0.5f + Locate(End, 0.5f) * 0.5f, 0.0f, 0.0f, 1.25f);
        for (uint32_t Sector = 0u; Sector <= Sectors; ++Sector)
        {
            Surface.AppendPoint(Locate(End, static_cast<float>(Sector) / static_cast<float>(Sectors)), 0.02f, Radius, 1.1f);
        }
        for (uint32_t Sector = 0u; Sector < Sectors; ++Sector)
        {
            if (End > 0.5f) Surface.AppendTriangle(Middle, Middle + Sector + 2u, Middle + Sector + 1u);
            else            Surface.AppendTriangle(Middle, Middle + Sector + 1u, Middle + Sector + 2u);
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       METAL SHEET
//------------------------------------------------------------------------------------------------------------------------

void AuthorMetalSheet(BuildingSurface& Surface, const OrientedBlock& Block, SheetProfile Profile, float EdgeWear, ConstructionRandom Random)
{
    const float    Length     = Block.Half[0] * 2.0f;
    const float    Breadth    = Block.Half[1] * 2.0f;
    const uint32_t Seed       = Random.NextBits();
    const float    Pitch      = Profile == SheetProfile::Corrugated ? 0.076f : (Profile == SheetProfile::BoxRib ? 0.19f : 0.12f);
    const uint32_t PerRib     = Profile == SheetProfile::Corrugated ? 6u : (Profile == SheetProfile::BoxRib ? 8u : 1u);
    const uint32_t CountT     = std::max(2u, static_cast<uint32_t>(Breadth / Pitch * static_cast<float>(PerRib)));
    const uint32_t CountS     = std::clamp(static_cast<uint32_t>(Length / 0.22f), 2u, 16u);
    const float    φ          = Random.NextUnit() * τ;
    const float    DentLimit  = Block.Half[2] * (Profile == SheetProfile::Flat ? 0.9f : 0.24f);
    const float    WaveLimit  = Block.Half[2] - DentLimit;

    // 📝 Light-gauge steel (0.4–0.6 mm) is a single two-sided surface; its rolled ribs, dents and torn ends are displaced geometry
    Surface.AppendPatch(CountS, CountT, Length, Breadth,
        [&](float s, float t)
        {
            const float Across = (t - 0.5f) * Breadth;
            float       Wave   = 0.0f;
            if (Profile == SheetProfile::Corrugated) Wave = std::sin(τ * Across / Pitch + φ);
            if (Profile == SheetProfile::BoxRib)
            {
                const float Cycle = Across / Pitch + φ - std::floor(Across / Pitch + φ);
                Wave              = std::clamp((std::fabs(Cycle - 0.5f) - 0.33f) * 14.0f, -1.0f, 1.0f);
            }
            const Axis3D Probe { s * Length * 1.7f, Across * 2.1f, 0.3f };
            const float  Dent  = std::clamp(EvaluateLatticeNoise(Probe, Seed) * 1.7f, -1.0f, 1.0f);
            const float  Tear  = EdgeWear * std::max(0.0f, EvaluateLatticeNoise({ Across * 7.0f, s > 0.5f ? 4.0f : 1.0f, 0.7f }, Seed) + 0.25f);
            const float  Flank = EdgeWear * 0.35f * std::max(0.0f, EvaluateLatticeNoise({ s * Length * 4.0f, t > 0.5f ? 9.0f : 6.0f, 0.2f }, Seed) + 0.2f);
            float        A     = (s - 0.5f) * Length;
            float        B     = Across;
            if (s < 0.001f) A += Tear;
            if (s > 0.999f) A -= Tear;
            if (t < 0.001f) B += Flank;
            if (t > 0.999f) B -= Flank;
            return Block.Centre + Block.Axes[0] * A + Block.Axes[1] * B + Block.Axes[2] * (Wave * WaveLimit + Dent * DentLimit);
        });
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         MASONRY
//------------------------------------------------------------------------------------------------------------------------

void AuthorBlock(BuildingSurface& Surface, const OrientedBlock& Block, float CornerWear, ConstructionRandom Random)
{
    std::array<Axis3D, 8> Corners {};
    for (uint32_t Index = 0u; Index < 8u; ++Index)
    {
        const float A  = (Index & 1u) != 0u ? 1.0f : -1.0f;
        const float B  = (Index & 2u) != 0u ? 1.0f : -1.0f;
        const float C  = (Index & 4u) != 0u ? 1.0f : -1.0f;
        const float DA = CornerWear * Random.NextUnit() / std::max(0.002f, Block.Half[0]);
        const float DB = CornerWear * Random.NextUnit() / std::max(0.002f, Block.Half[1]);
        Corners[Index] = Block.Locate(A * (1.0f - DA), B * (1.0f - DB), C);
    }
    const float U = Block.Half[0] * 2.0f;
    const float V = Block.Half[1] * 2.0f;
    const float W = Block.Half[2] * 2.0f;
    const auto  Face = [&](int P, int Q, int R, int S, float Along, float Across)
    {
        const uint32_t First = Surface.AppendPoint(Corners[P], 0.0f, 0.0f);
        Surface.AppendPoint(Corners[Q], Along, 0.0f);
        Surface.AppendPoint(Corners[R], Along, Across);
        Surface.AppendPoint(Corners[S], 0.0f, Across);
        Surface.AppendQuad(First, First + 1u, First + 2u, First + 3u);
    };
    Face(4, 5, 7, 6, U, V);
    Face(2, 3, 1, 0, U, V);
    Face(0, 1, 5, 4, U, W);
    Face(3, 2, 6, 7, U, W);
    Face(1, 3, 7, 5, V, W);
    Face(2, 0, 4, 6, V, W);
}

void AuthorBrick(BuildingSurface& Surface, const OrientedBlock& Cell, Axis3D MortarPigment, bool MortarCondition, ConstructionRandom Random)
{
    const float   Joint = MortarCondition ? 0.010f : 0.0f;
    OrientedBlock Unit  = Cell;
    if (MortarCondition)
    {
        Unit.Half[0] -= Joint * 0.5f;
        Unit.Half[2] -= Joint * 0.5f;
        Unit.Centre   = Unit.Centre + Cell.Axes[2] * (Joint * 0.5f) + Cell.Axes[0] * (Joint * 0.5f);
    }
    AuthorBlock(Surface, Unit, 0.0035f, Random);
    if (!MortarCondition) return;

    // 📝 The cell owns its bed joint and one perpend; both are raked back 5 mm so courses read as separate units
    const StockAppearance Held = Surface.ActiveAppearance;
    Surface.ActiveAppearance   = { MortarPigment, FinishCategory::Mortar, Held.Weathering };
    OrientedBlock Bed          = Cell;
    Bed.Half                   = { Cell.Half[0], Cell.Half[1] - 0.005f, Joint * 0.5f };
    Bed.Centre                 = Cell.Centre - Cell.Axes[2] * (Cell.Half[2] - Joint * 0.5f);
    AppendPlainBlock(Surface, Bed);
    OrientedBlock Perpend      = Cell;
    Perpend.Half               = { Joint * 0.5f, Cell.Half[1] - 0.005f, Cell.Half[2] };
    Perpend.Centre             = Cell.Centre - Cell.Axes[0] * (Cell.Half[0] - Joint * 0.5f);
    AppendPlainBlock(Surface, Perpend);
    Surface.ActiveAppearance   = Held;
}

void AuthorHollowBlock(BuildingSurface& Surface, const OrientedBlock& Block, ConstructionRandom Random)
{
    const float WebA = 0.032f / Block.Half[0];
    const float WebB = 0.030f / Block.Half[1];
    const std::array<float, 6> StopsA { -1.0f, -1.0f + WebA, -WebA * 0.5f, WebA * 0.5f, 1.0f - WebA, 1.0f };
    const std::array<float, 4> StopsB { -1.0f, -1.0f + WebB, 1.0f - WebB, 1.0f };
    const float Chip = 0.004f * Random.NextUnit() / Block.Half[0];
    const auto  Quad = [&](std::array<float, 3> P, std::array<float, 3> Q, std::array<float, 3> R, std::array<float, 3> S)
    {
        const auto Place = [&](const std::array<float, 3>& F)
        {
            const float A = F[0] >= 1.0f && F[2] > 0.0f ? F[0] - Chip : F[0];
            return Surface.AppendPoint(Block.Locate(A, F[1], F[2]), F[0] * Block.Half[0] + F[1] * Block.Half[1], F[2] * Block.Half[2] + F[1] * 0.05f);
        };
        const uint32_t First = Place(P);
        Place(Q);
        Place(R);
        Place(S);
        Surface.AppendQuad(First, First + 1u, First + 2u, First + 3u);
    };
    Quad({ -1, -1, -1 }, { 1, -1, -1 }, { 1, -1, 1 }, { -1, -1, 1 });
    Quad({ 1, 1, -1 }, { -1, 1, -1 }, { -1, 1, 1 }, { 1, 1, 1 });
    Quad({ 1, -1, -1 }, { 1, 1, -1 }, { 1, 1, 1 }, { 1, -1, 1 });
    Quad({ -1, 1, -1 }, { -1, -1, -1 }, { -1, -1, 1 }, { -1, 1, 1 });
    for (int I = 0; I < 5; ++I)
    {
        for (int J = 0; J < 3; ++J)
        {
            const float A0 = StopsA[I], A1 = StopsA[I + 1], B0 = StopsB[J], B1 = StopsB[J + 1];
            if ((I == 1 || I == 3) && J == 1)
            {
                Quad({ A0, B0, 1 }, { A1, B0, 1 }, { A1, B0, -1 }, { A0, B0, -1 });
                Quad({ A1, B1, 1 }, { A0, B1, 1 }, { A0, B1, -1 }, { A1, B1, -1 });
                Quad({ A0, B1, 1 }, { A0, B0, 1 }, { A0, B0, -1 }, { A0, B1, -1 });
                Quad({ A1, B0, 1 }, { A1, B1, 1 }, { A1, B1, -1 }, { A1, B0, -1 });
                continue;
            }
            Quad({ A0, B0, 1 }, { A1, B0, 1 }, { A1, B1, 1 }, { A0, B1, 1 });
            Quad({ A0, B1, -1 }, { A1, B1, -1 }, { A1, B0, -1 }, { A0, B0, -1 });
        }
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                     ROUND FITTINGS
//------------------------------------------------------------------------------------------------------------------------

void AuthorTyre(BuildingSurface& Surface, const OrientedBlock& Block, ConstructionRandom Random)
{
    const float R = Block.Half[0];
    const float W = Block.Half[2];
    const float B = R * 0.60f; // [m] - Bead radius of a 15-inch passenger tyre
    std::vector<LathePoint> Profile {
        { B, -W * 0.62f },         { B * 1.04f, -W * 0.80f }, { R * 0.76f, -W * 0.97f }, { R * 0.88f, -W },
        { R * 0.955f, -W * 0.90f }, { R * 0.985f, -W * 0.74f }, { R, -W * 0.5f },         { R, -W * 0.2f },
        { R, W * 0.2f },           { R, W * 0.5f },           { R * 0.985f, W * 0.74f }, { R * 0.955f, W * 0.90f },
        { R * 0.88f, W },          { R * 0.76f, W * 0.97f },  { B * 1.04f, W * 0.80f },  { B, W * 0.62f },
        { B * 1.05f, W * 0.50f },  { R * 0.90f, W * 0.55f },  { R * 0.93f, 0.0f },       { R * 0.90f, -W * 0.55f },
        { B * 1.05f, -W * 0.50f }, { B, -W * 0.62f }
    };
    const float  θ         = Random.NextUnit() * τ;
    const Axis3D Reference = Block.Axes[0] * std::cos(θ) + Block.Axes[1] * std::sin(θ);

    // 📝 The tread is worn: every third tooth is notched on the crown rows only
    const uint32_t First = static_cast<uint32_t>(Surface.Points.size());
    AuthorLathe(Surface, Block.Centre, Block.Axes[2], Reference, Profile, 48u);
    for (uint32_t Row = 6u; Row <= 9u; ++Row)
    {
        for (uint32_t Sector = 0u; Sector <= 48u; ++Sector)
        {
            if ((Sector % 48u + Row) % 3u != 0u) continue;
            SurfacePoint& Entry = Surface.Points[First + Row * 49u + Sector];
            const Axis3D  Arm   = Entry.Position - Block.Centre;
            const Axis3D  Out   = NormalizeAxis(Arm - Block.Axes[2] * EvaluateDot(Arm, Block.Axes[2]));
            Entry.Position      = Entry.Position - Out * 0.007f;
            Entry.Pigment       = Entry.Pigment * 0.55f;
        }
    }
}

void AuthorDrum(BuildingSurface& Surface, const OrientedBlock& Block)
{
    const float R = Block.Half[0];
    const float H = Block.Half[2];
    std::vector<LathePoint> Profile { { 0.0f, -H }, { R * 0.94f, -H }, { R * 0.96f, -H * 0.97f } };
    for (int Step = -14; Step <= 14; ++Step)
    {
        const float t    = static_cast<float>(Step) / 14.0f;
        const float Ring = std::exp(-std::pow((std::fabs(t) - 0.36f) * 14.0f, 2.0f));
        Profile.push_back({ R * (0.96f + 0.04f * Ring), H * 0.95f * t });
    }
    Profile.insert(Profile.end(), { { R * 0.98f, H * 0.97f }, { R * 0.98f, H }, { R * 0.93f, H }, { R * 0.92f, H * 0.95f }, { 0.0f, H * 0.95f } });
    AuthorLathe(Surface, Block.Centre, Block.Axes[2], Block.Axes[0], Profile, 28u);
}

void AuthorStone(BuildingSurface& Surface, const OrientedBlock& Block, ConstructionRandom Random)
{
    const uint32_t Seed = Random.NextBits();
    Surface.AppendPatch(12u, 8u, 0.6f, 0.3f,
        [&](float s, float t)
        {
            const float  θ     = std::fmod(s, 1.0f) * τ;
            const float  φ     = (t - 0.5f) * π;
            const Axis3D Ray   { std::cos(φ) * std::cos(θ), std::cos(φ) * std::sin(θ), std::sin(φ) };
            const float  Lump  = 0.86f + 0.14f * std::clamp(EvaluateLatticeNoise(Ray * 1.6f, Seed) * 1.5f, -1.0f, 1.0f);
            const float  C     = std::clamp(Ray.Z * 1.35f, -1.0f, 1.0f); // Flattened underside gives a true bearing face
            return Block.Locate(Ray.X * Lump, Ray.Y * Lump, C * (C < 0.0f ? 1.0f : Lump));
        });
}

void AuthorDish(BuildingSurface& Surface, Axis3D Centre, Axis3D Facing, float Radius)
{
    std::vector<LathePoint> Profile {};
    for (int Ring = 0; Ring <= 7; ++Ring)
    {
        const float r = Radius * static_cast<float>(Ring) / 7.0f;
        Profile.push_back({ r, r * r / (4.0f * 0.62f * Radius) });
    }
    const Axis3D Side = NormalizeAxis(EvaluateCross(Facing, { 0.0f, 0.0f, 1.0f }), { 1.0f, 0.0f, 0.0f });
    AuthorLathe(Surface, Centre, Facing, Side, Profile, 24u);
}

void AuthorCord(BuildingSurface& Surface, const std::vector<Axis3D>& Route, float Radius)
{
    if (Route.size() < 2u) return;
    const uint32_t First  = static_cast<uint32_t>(Surface.Points.size());
    float          Length = 0.0f;
    for (size_t Index = 0u; Index < Route.size(); ++Index)
    {
        const Axis3D Ahead   = Route[std::min(Index + 1u, Route.size() - 1u)];
        const Axis3D Behind  = Route[Index > 0u ? Index - 1u : 0u];
        const Axis3D Along   = NormalizeAxis(Ahead - Behind);
        const Axis3D Auxiliary = std::fabs(Along.Z) > 0.9f ? Axis3D{ 1, 0, 0 } : Axis3D{ 0, 0, 1 };
        const Axis3D Side    = NormalizeAxis(EvaluateCross(Along, Auxiliary));
        const Axis3D Lift    = EvaluateCross(Side, Along);
        if (Index > 0u) Length += EvaluateLength(Route[Index] - Route[Index - 1u]);
        for (uint32_t Sector = 0u; Sector < 6u; ++Sector)
        {
            const float θ = τ * static_cast<float>(Sector) / 6.0f;
            Surface.AppendPoint(Route[Index] + (Side * std::cos(θ) + Lift * std::sin(θ)) * Radius, Length, static_cast<float>(Sector) * 0.003f);
        }
    }
    for (uint32_t Index = 0u; Index + 1u < Route.size(); ++Index)
    {
        for (uint32_t Sector = 0u; Sector < 6u; ++Sector)
        {
            const uint32_t P = First + Index * 6u + Sector;
            const uint32_t Q = First + Index * 6u + (Sector + 1u) % 6u;
            Surface.AppendQuad(P, P + 6u, Q + 6u, Q);
        }
    }
}

void AuthorCoil(BuildingSurface& Surface, Axis3D Centre, Axis3D Spindle, float Radius, float CordRadius, uint32_t TurnCount)
{
    const Axis3D Side = NormalizeAxis(EvaluateCross(Spindle, std::fabs(Spindle.Z) > 0.9f ? Axis3D{ 1, 0, 0 } : Axis3D{ 0, 0, 1 }));
    const Axis3D Lift = EvaluateCross(Spindle, Side);
    std::vector<Axis3D> Route {};
    const uint32_t Count = TurnCount * 10u;
    for (uint32_t Index = 0u; Index <= Count; ++Index)
    {
        const float t = static_cast<float>(Index) / static_cast<float>(Count);
        const float θ = t * τ * static_cast<float>(TurnCount);
        Route.push_back(Centre + (Side * std::cos(θ) + Lift * std::sin(θ)) * (Radius + CordRadius)
                      + Spindle * ((t - 0.5f) * CordRadius * 2.1f * static_cast<float>(TurnCount)));
    }
    AuthorCord(Surface, Route, CordRadius);
}

void AuthorNailHead(BuildingSurface& Surface, Axis3D Position, Axis3D Outward, float Radius)
{
    const Axis3D   Side   = NormalizeAxis(EvaluateCross(Outward, std::fabs(Outward.Z) > 0.9f ? Axis3D{ 1, 0, 0 } : Axis3D{ 0, 0, 1 }));
    const Axis3D   Lift   = EvaluateCross(Outward, Side);
    const uint32_t Middle = Surface.AppendPoint(Position + Outward * 0.004f, 0.0f, 0.0f);
    for (uint32_t Sector = 0u; Sector < 7u; ++Sector)
    {
        const float θ = τ * static_cast<float>(Sector) / 7.0f;
        Surface.AppendPoint(Position + (Side * std::cos(θ) + Lift * std::sin(θ)) * Radius + Outward * 0.001f, Radius, 0.0f, 0.8f);
    }
    for (uint32_t Sector = 0u; Sector < 7u; ++Sector)
    {
        Surface.AppendTriangle(Middle, Middle + 1u + Sector, Middle + 1u + (Sector + 1u) % 7u);
    }
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    DOORS AND LETTERING
//------------------------------------------------------------------------------------------------------------------------

void AuthorPanelDoor(BuildingSurface& Surface, const OrientedBlock& Block, ConstructionRandom Random)
{
    // 📝 Salvaged stile-and-rail door. Axis 0 = height, axis 1 = width. Recessed panels are separate, thinner blocks.
    const uint32_t Rows    = 2u + Random.NextBits() % 2u;
    const uint32_t Columns = 2u;
    const float    Stile   = 0.10f;
    const float    Height  = Block.Half[0] * 2.0f;
    const float    Width   = Block.Half[1] * 2.0f;
    const auto     Piece   = [&](float A0, float A1, float B0, float B1, float Thin)
    {
        OrientedBlock Part = Block;
        Part.Centre        = Block.Centre + Block.Axes[0] * ((A0 + A1) * 0.5f - Block.Half[0]) + Block.Axes[1] * ((B0 + B1) * 0.5f - Block.Half[1]);
        Part.Half          = { (A1 - A0) * 0.5f, (B1 - B0) * 0.5f, Block.Half[2] * Thin };
        AppendPlainBlock(Surface, Part);
    };
    const float CellB = (Width - Stile * static_cast<float>(Columns + 1u)) / static_cast<float>(Columns);
    const float CellA = (Height - Stile * static_cast<float>(Rows + 1u)) / static_cast<float>(Rows);
    for (uint32_t Column = 0u; Column <= Columns; ++Column)
    {
        const float B0 = static_cast<float>(Column) * (CellB + Stile);
        Piece(0.0f, Height, B0, B0 + Stile, 1.0f);
        if (Column == Columns) break;
        for (uint32_t Row = 0u; Row <= Rows; ++Row)
        {
            const float A0 = static_cast<float>(Row) * (CellA + Stile);
            Piece(A0, A0 + Stile, B0 + Stile, B0 + Stile + CellB, 1.0f);
            if (Row < Rows) Piece(A0 + Stile, A0 + Stile + CellA, B0 + Stile, B0 + Stile + CellB, 0.45f);
        }
    }
}

namespace
{

// 📝 Strokes on a 4 × 6 lattice: digit pairs are x, y; a space lifts the brush
[[nodiscard]] std::string_view ResolveStrokes(char Letter) noexcept
{
    switch (Letter)
    {
        case 'A': return "002640 1333";
        case 'B': return "00063645443303 3342413000";
        case 'C': return "4536160501103041";
        case 'D': return "000626441242413000";
        case 'E': return "46060040 0333";
        case 'F': return "460600 0333";
        case 'G': return "453616050110304143 2343";
        case 'H': return "0006 4046 0343";
        case 'I': return "2026";
        case 'J': return "4641301001";
        case 'K': return "0006 460340";
        case 'L': return "060040";
        case 'M': return "0006234640";
        case 'N': return "00064046";
        case 'O': return "1030414536160501 0110";
        case 'P': return "00063645443303";
        case 'Q': return "1030414536160501 0110 2240";
        case 'R': return "00063645443303 2340";
        case 'S': return "4536160504334241301001";
        case 'T': return "0646 2620";
        case 'U': return "060110304146";
        case 'V': return "062046";
        case 'W': return "0610233046";
        case 'X': return "0046 0640";
        case 'Y': return "062346 2320";
        case 'Z': return "06460040";
        case '0': return "1030414536160501 0110";
        case '1': return "152620 1030";
        case '2': return "05163645440040";
        case '3': return "0516364544334241301001 1333";
        case '4': return "360242 3530";
        case '5': return "46060333424130100100";
        case '6': return "46160301103041423303";
        case '7': return "064620";
        case '8': return "1333444536160504130201103041423323";
        case '9': return "433304051636454430";
        case '&': return "400515250110203042";
        case '.': return "2021";
        case '-': return "1333";
        case '!': return "2622 2021";
        default:  return "";
    }
}

} // namespace

void AuthorLettering(BuildingSurface& Surface, const OrientedBlock& Board, std::string_view Text, float CentreB, float Height, ConstructionRandom Random)
{
    const float Advance = Height * 0.92f;
    const float Total   = Advance * static_cast<float>(Text.size()) - Height * 0.25f;
    const float Fit     = std::min(1.0f, Board.Half[0] * 1.84f / std::max(0.01f, Total));
    const float Unit    = Height / 6.0f;
    float       Pen     = -0.5f * Total * Fit;
    float       Lift    = Board.Half[2] + 0.0016f;
    for (const char Letter : Text)
    {
        const std::string_view Strokes = ResolveStrokes(Letter);
        const float            Drift   = Random.NextSigned() * Height * 0.03f;
        const float            Lean    = Random.NextSigned() * 0.06f;
        std::vector<std::array<float, 2>> Route {};
        const auto Brush = [&]()
        {
            const float Width = Height * 0.075f * Random.NextBetween(0.85f, 1.2f);
            for (size_t Index = 0u; Index + 1u < Route.size(); ++Index)
            {
                const float DA  = Route[Index + 1u][0] - Route[Index][0];
                const float DB  = Route[Index + 1u][1] - Route[Index][1];
                const float Len = std::max(1.0e-4f, std::hypot(DA, DB));
                const float UA  = DA / Len * Width * 0.7f;
                const float UB  = DB / Len * Width * 0.7f;
                const float NA  = -DB / Len * Width;
                const float NB  = DA / Len * Width;
                const float W1  = Random.NextBetween(0.85f, 1.1f);
                const auto  Dab = [&](float A, float B)
                {
                    return Surface.AppendPoint(Board.Centre + Board.Axes[0] * A + Board.Axes[1] * B + Board.Axes[2] * Lift, A, B, Random.NextBetween(0.88f, 1.05f));
                };
                const uint32_t P = Dab(Route[Index][0] - UA - NA, Route[Index][1] - UB - NB);
                const uint32_t Q = Dab(Route[Index + 1u][0] + UA - NA * W1, Route[Index + 1u][1] + UB - NB * W1);
                const uint32_t R = Dab(Route[Index + 1u][0] + UA + NA * W1, Route[Index + 1u][1] + UB + NB * W1);
                const uint32_t S = Dab(Route[Index][0] - UA + NA, Route[Index][1] - UB + NB);
                Surface.AppendQuad(P, Q, R, S);
            }
            Route.clear();
        };
        for (size_t Index = 0u; Index < Strokes.size();)
        {
            if (Strokes[Index] == ' ')
            {
                Brush();
                ++Index;
                continue;
            }
            const float X = static_cast<float>(Strokes[Index] - '0');
            const float Y = static_cast<float>(Strokes[Index + 1u] - '0');
            Route.push_back({ Pen + (X + Y * Lean) * Unit * Fit, CentreB + Drift + (Y - 3.0f) * Unit });
            Index += 2u;
        }
        Brush();
        Pen += Advance * Fit;
    }
}

} // namespace Frontier::GeometrySpace::Structural
