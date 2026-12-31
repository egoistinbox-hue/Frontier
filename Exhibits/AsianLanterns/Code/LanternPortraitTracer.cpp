/*============================================================================================================================================
                                                         LANTERNPORTRAITTRACER.CPP
============================================================================================================================================*/
// 🧩 Bounds partition, ray queries, finish responses, setting surfaces and the film step

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Exhibits/AsianLanterns/Code/LanternPortraitTracer.h"

#include <atomic>
#include <thread>

namespace Frontier::Exhibits
{

using namespace GeometrySpace;
using GeometrySpace::EastAsian::Blend;
using GeometrySpace::EastAsian::EvaluateCross;
using GeometrySpace::EastAsian::EvaluateDot;
using GeometrySpace::EastAsian::EvaluateLength;
using GeometrySpace::EastAsian::NormalizeAxis;
using GeometrySpace::EastAsian::Saturate;
using GeometrySpace::EastAsian::π;
using GeometrySpace::EastAsian::τ;
using Mathematics::HadamardMultiply;
using Structural::FinishCategory;

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

constexpr Axis3D FlameTint   { 1.0f, 0.50f, 0.17f };
constexpr Axis3D MoonTint    { 0.30f, 0.40f, 0.62f };
constexpr Axis3D MoonHeading { -0.4838f, -0.5806f, 0.6549f }; // [-] - Towards the moon

[[nodiscard]] float NextFraction(uint32_t& Stream) noexcept
{
    Stream = Stream * 747796405u + 2891336453u;
    const uint32_t Word = ((Stream >> ((Stream >> 28u) + 4u)) ^ Stream) * 277803737u;
    return static_cast<float>(((Word >> 22u) ^ Word) >> 8u) * (1.0f / 16777216.0f);
}

[[nodiscard]] Axis3D Exponentiate(Axis3D Colour, float Exponent) noexcept { return { std::pow(std::max(0.0f, Colour.X), Exponent), std::pow(std::max(0.0f, Colour.Y), Exponent), std::pow(std::max(0.0f, Colour.Z), Exponent) }; }

[[nodiscard]] bool SkinCondition(FinishCategory Finish) noexcept { return Finish == FinishCategory::SilkCloth || Finish == FinishCategory::HandmadePaper || Finish == FinishCategory::HornPane || Finish == FinishCategory::InkStroke; }

struct FinishResponse
{
    float Diffuse  = 1.0f;  // [-]
    float Specular = 0.03f; // [-] - Mirror strength facing the viewer
    float Gloss    = 24.0f; // [-] - Highlight exponent
    bool  Metallic = false; // [-] - Highlights take the pigment
};

[[nodiscard]] FinishResponse ResolveResponse(FinishCategory Finish) noexcept
{
    switch (Finish)
    {
        case FinishCategory::Lacquer:       return { 0.95f, 0.055f, 160.0f, false };
        case FinishCategory::Gilding:       return { 0.45f, 0.80f, 70.0f, true };
        case FinishCategory::CastBronze:    return { 0.50f, 0.65f, 46.0f, true };
        case FinishCategory::WroughtIron:   return { 0.60f, 0.45f, 22.0f, true };
        case FinishCategory::GlazedCeramic: return { 0.95f, 0.065f, 260.0f, false };
        case FinishCategory::ClayTile:      return { 1.0f, 0.030f, 30.0f, false };
        case FinishCategory::BambooStrip:   return { 1.0f, 0.040f, 50.0f, false };
        case FinishCategory::SilkThread:    return { 1.0f, 0.060f, 18.0f, false };
        default:                            return { 1.0f, 0.020f, 14.0f, false };
    }
}

[[nodiscard]] Axis3D EvaluateSky(Axis3D Heading, bool MoonCondition = true) noexcept
{
    const float  Rise  = Saturate(Heading.Z * 0.5f + 0.5f);
    const Axis3D Night = Blend(Axis3D { 0.0060f, 0.0085f, 0.0160f }, Axis3D { 0.0080f, 0.0140f, 0.0310f }, std::pow(Rise, 1.4f)) + Axis3D { 0.030f, 0.017f, 0.009f } * std::exp(-std::fabs(Heading.Z) * 9.0f); // 📝 Town lights along the skyline
    const float  Moon  = std::pow(std::max(0.0f, EvaluateDot(Heading, MoonHeading)), 180.0f);
    return MoonCondition ? Night + MoonTint * (Moon * 2.4f) : Night;
}

// Slab test; returns the entry distance or a negative number.
[[nodiscard]] float EnterBounds(Axis3D Low, Axis3D High, Axis3D Origin, Axis3D Inverse, float Limit) noexcept
{
    const float X0 = (Low.X - Origin.X) * Inverse.X, X1 = (High.X - Origin.X) * Inverse.X;
    const float Y0 = (Low.Y - Origin.Y) * Inverse.Y, Y1 = (High.Y - Origin.Y) * Inverse.Y;
    const float Z0 = (Low.Z - Origin.Z) * Inverse.Z, Z1 = (High.Z - Origin.Z) * Inverse.Z;
    const float Near = std::max({ std::min(X0, X1), std::min(Y0, Y1), std::min(Z0, Z1), 0.0f }), Far = std::min({ std::max(X0, X1), std::max(Y0, Y1), std::max(Z0, Z1), Limit });
    return Near <= Far * 1.0000004f ? Near : -1.0f;
}

[[nodiscard]] Axis3D InvertHeading(Axis3D Heading) noexcept
{
    const auto Invert = [](float Component) { return 1.0f / (std::fabs(Component) < 1.0e-9f ? (Component < 0.0f ? -1.0e-9f : 1.0e-9f) : Component); };
    return { Invert(Heading.X), Invert(Heading.Y), Invert(Heading.Z) };
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                          SCENE
//------------------------------------------------------------------------------------------------------------------------

void LanternPortraitTracer::AppendSurface(const Structural::BuildingSurface& Surface, Axis3D Offset)
{
    Faces.reserve(Faces.size() + Surface.Triangles.size() / 3u);
    for (size_t Index = 0u; Index + 2u < Surface.Triangles.size(); Index += 3u)
    {
        const Structural::SurfacePoint& A = Surface.Points[Surface.Triangles[Index]];
        const Structural::SurfacePoint& B = Surface.Points[Surface.Triangles[Index + 1u]];
        const Structural::SurfacePoint& C = Surface.Points[Surface.Triangles[Index + 2u]];
        FaceEntry Face {};
        Face.A       = A.Position + Offset;
        Face.AB      = B.Position - A.Position;
        Face.AC      = C.Position - A.Position;
        if (Mathematics::EvaluateLengthSquared(EvaluateCross(Face.AB, Face.AC)) < 1.0e-24f) continue;
        Face.Normals = { A.Normal, B.Normal, C.Normal };
        Face.Pigment = A.Pigment;
        Face.Finish  = A.Finish;
        for (const Axis3D& Corner : { Face.A, Face.A + Face.AB, Face.A + Face.AC })
        {
            Minimum = { std::min(Minimum.X, Corner.X), std::min(Minimum.Y, Corner.Y), std::min(Minimum.Z, Corner.Z) };
            Maximum = { std::max(Maximum.X, Corner.X), std::max(Maximum.Y, Corner.Y), std::max(Maximum.Z, Corner.Z) };
        }
        Faces.push_back(Face);
    }
}

void LanternPortraitTracer::AppendLight(LightStation Station, Axis3D Offset)
{
    Station.Position = Station.Position + Offset;
    Lights.push_back(Station);
}

void LanternPortraitTracer::FinalizeOrder()
{
    Bounds.clear();
    Bounds.reserve(Faces.size());
    Bounds.push_back({});
    PartitionBounds(0u, 0u, static_cast<uint32_t>(Faces.size()));
}

void LanternPortraitTracer::PartitionBounds(uint32_t Entry, uint32_t First, uint32_t Count)
{
    Axis3D Low { 1.0e9f, 1.0e9f, 1.0e9f }, High { -1.0e9f, -1.0e9f, -1.0e9f }, MiddleLow = Low, MiddleHigh = High;
    const auto Grow   = [](Axis3D& A, Axis3D& B, Axis3D P) { A = { std::min(A.X, P.X), std::min(A.Y, P.Y), std::min(A.Z, P.Z) }; B = { std::max(B.X, P.X), std::max(B.Y, P.Y), std::max(B.Z, P.Z) }; };
    const auto Middle = [](const FaceEntry& Face) { return Face.A + (Face.AB + Face.AC) * (1.0f / 3.0f); };
    for (uint32_t Index = First; Index < First + Count; ++Index)
    {
        const FaceEntry& Face = Faces[Index];
        for (const Axis3D& Corner : { Face.A, Face.A + Face.AB, Face.A + Face.AC }) Grow(Low, High, Corner);
        Grow(MiddleLow, MiddleHigh, Middle(Face));
    }
    Bounds[Entry].Low  = Low;
    Bounds[Entry].High = High;
    const Axis3D Span = MiddleHigh - MiddleLow;
    if (Count <= 4u || std::max({ Span.X, Span.Y, Span.Z }) < 1.0e-7f)
    {
        Bounds[Entry].First = First;
        Bounds[Entry].Count = Count;
        return;
    }
    // 📝 Binned surface-area split along the widest direction
    const int   Axis = Span.X >= Span.Y && Span.X >= Span.Z ? 0 : (Span.Y >= Span.Z ? 1 : 2);
    const auto  Read = [Axis](Axis3D P) { return Axis == 0 ? P.X : (Axis == 1 ? P.Y : P.Z); };
    constexpr int BinCount = 14;
    struct Bin { Axis3D Low { 1.0e9f, 1.0e9f, 1.0e9f }, High { -1.0e9f, -1.0e9f, -1.0e9f }; uint32_t Count = 0u; };
    std::array<Bin, BinCount> Bins {};
    const float Origin = Read(MiddleLow), Scale = static_cast<float>(BinCount) / Read(Span);
    const auto  Place  = [&](const FaceEntry& Face) { return std::clamp(static_cast<int>((Read(Middle(Face)) - Origin) * Scale), 0, BinCount - 1); };
    for (uint32_t Index = First; Index < First + Count; ++Index)
    {
        Bin& Chosen = Bins[static_cast<size_t>(Place(Faces[Index]))];
        for (const Axis3D& Corner : { Faces[Index].A, Faces[Index].A + Faces[Index].AB, Faces[Index].A + Faces[Index].AC }) Grow(Chosen.Low, Chosen.High, Corner);
        ++Chosen.Count;
    }
    const auto Area = [](const Bin& Entry) { const Axis3D D = Entry.High - Entry.Low; return Entry.Count == 0u ? 0.0f : D.X * D.Y + D.Y * D.Z + D.Z * D.X; };
    std::array<float, BinCount> Rising {}, Falling {};
    Bin Left {}, Right {};
    for (int Index = 0; Index < BinCount; ++Index)
    {
        const size_t A = static_cast<size_t>(Index), B = static_cast<size_t>(BinCount - 1 - Index);
        if (Bins[A].Count > 0u) { Grow(Left.Low, Left.High, Bins[A].Low); Grow(Left.Low, Left.High, Bins[A].High); Left.Count += Bins[A].Count; }
        if (Bins[B].Count > 0u) { Grow(Right.Low, Right.High, Bins[B].Low); Grow(Right.Low, Right.High, Bins[B].High); Right.Count += Bins[B].Count; }
        Rising[A]  = Area(Left) * static_cast<float>(Left.Count);
        Falling[B] = Area(Right) * static_cast<float>(Right.Count);
    }
    int   Best = 0;
    float Cost = 1.0e30f;
    for (int Index = 0; Index + 1 < BinCount; ++Index)
    {
        const float Total = Rising[static_cast<size_t>(Index)] + Falling[static_cast<size_t>(Index + 1)];
        if (Total < Cost) { Cost = Total; Best = Index; }
    }
    const auto Border = std::partition(Faces.begin() + First, Faces.begin() + First + Count, [&](const FaceEntry& Face) { return Place(Face) <= Best; });
    uint32_t   Half   = static_cast<uint32_t>(Border - (Faces.begin() + First));
    if (Half == 0u || Half == Count) Half = Count / 2u;
    const uint32_t Nested = static_cast<uint32_t>(Bounds.size());
    Bounds.push_back({});
    Bounds.push_back({});
    Bounds[Entry].First = Nested;
    Bounds[Entry].Count = 0u;
    PartitionBounds(Nested, First, Half);
    PartitionBounds(Nested + 1u, First + Half, Count - Half);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       RAY QUERIES
//------------------------------------------------------------------------------------------------------------------------

bool LanternPortraitTracer::FindNearest(Axis3D Origin, Axis3D Heading, RayContact& Contact) const
{
    const Axis3D Inverse = InvertHeading(Heading);
    std::array<uint32_t, 96> Pending {};
    size_t                   Depth = 0u;
    Pending[Depth++] = 0u;
    while (Depth > 0u)
    {
        const BoundsEntry& Entry = Bounds[Pending[--Depth]];
        if (EnterBounds(Entry.Low, Entry.High, Origin, Inverse, Contact.Distance) < 0.0f) continue;
        if (Entry.Count == 0u)
        {
            const float A = EnterBounds(Bounds[Entry.First].Low, Bounds[Entry.First].High, Origin, Inverse, Contact.Distance), B = EnterBounds(Bounds[Entry.First + 1u].Low, Bounds[Entry.First + 1u].High, Origin, Inverse, Contact.Distance);
            const bool  FirstNearer = A >= 0.0f && (B < 0.0f || A <= B);
            if (FirstNearer) { if (B >= 0.0f) Pending[Depth++] = Entry.First + 1u; Pending[Depth++] = Entry.First; }
            else             { if (A >= 0.0f) Pending[Depth++] = Entry.First; if (B >= 0.0f) Pending[Depth++] = Entry.First + 1u; }
            continue;
        }
        for (uint32_t Index = Entry.First; Index < Entry.First + Entry.Count; ++Index)
        {
            const FaceEntry& Face = Faces[Index];
            const Axis3D     H    = EvaluateCross(Heading, Face.AC);
            const float      D    = EvaluateDot(Face.AB, H);
            if (std::fabs(D) < 1.0e-14f) continue;
            const float  F = 1.0f / D;
            const Axis3D S = Origin - Face.A;
            const float  U = F * EvaluateDot(S, H);
            if (U < 0.0f || U > 1.0f) continue;
            const Axis3D Q = EvaluateCross(S, Face.AB);
            const float  V = F * EvaluateDot(Heading, Q);
            if (V < 0.0f || U + V > 1.0f) continue;
            const float T = F * EvaluateDot(Face.AC, Q);
            if (T > 1.0e-5f && T < Contact.Distance) Contact = { T, Index, U, V };
        }
    }
    return Contact.Face != 0xFFFFFFFFu;
}

Axis3D LanternPortraitTracer::EvaluatePassage(Axis3D Origin, Axis3D Heading, float Limit) const
{
    const Axis3D Inverse = InvertHeading(Heading);
    Axis3D       Surviving { 1.0f, 1.0f, 1.0f };
    std::array<uint32_t, 96> Pending {};
    size_t                   Depth = 0u;
    Pending[Depth++] = 0u;
    while (Depth > 0u)
    {
        const BoundsEntry& Entry = Bounds[Pending[--Depth]];
        if (EnterBounds(Entry.Low, Entry.High, Origin, Inverse, Limit) < 0.0f) continue;
        if (Entry.Count == 0u) { Pending[Depth++] = Entry.First; Pending[Depth++] = Entry.First + 1u; continue; }
        for (uint32_t Index = Entry.First; Index < Entry.First + Entry.Count; ++Index)
        {
            const FaceEntry& Face = Faces[Index];
            if (Face.Finish == FinishCategory::FlameBody || Face.Finish == FinishCategory::CandleWax) continue;
            const Axis3D H = EvaluateCross(Heading, Face.AC);
            const float  D = EvaluateDot(Face.AB, H);
            if (std::fabs(D) < 1.0e-14f) continue;
            const float  F = 1.0f / D;
            const Axis3D S = Origin - Face.A;
            const float  U = F * EvaluateDot(S, H);
            if (U < 0.0f || U > 1.0f) continue;
            const Axis3D Q = EvaluateCross(S, Face.AB);
            const float  V = F * EvaluateDot(Heading, Q);
            if (V < 0.0f || U + V > 1.0f) continue;
            const float T = F * EvaluateDot(Face.AC, Q);
            if (T <= 1.0e-5f || T >= Limit) continue;
            if (!SkinCondition(Face.Finish)) return {};
            // 📝 A sheet has two faces, so each crossing takes the square root of its loss
            Surviving = HadamardMultiply(Surviving, Exponentiate(Face.Pigment * (Face.Finish == FinishCategory::InkStroke ? 0.35f : 0.62f), 0.5f));
            if (Surviving.X < 0.01f) return {};
        }
    }
    return Surviving;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                         SHADING
//------------------------------------------------------------------------------------------------------------------------

Axis3D LanternPortraitTracer::EvaluateRadiance(Axis3D Origin, Axis3D Heading, const PortraitPlan& Plan, uint32_t& Stream, uint32_t Depth) const
{
    RayContact Contact {};
    (void)FindNearest(Origin, Heading, Contact);

    // ① The setting: paving, rear or entrance wall, tie beam. Plain planes keep the proof about the lantern
    Axis3D         Normal {}, Pigment {};
    FinishCategory Finish      = FinishCategory::Concrete;
    float          Distance    = Contact.Distance;
    bool           SettingHit  = false;
    float          Wetness     = 0.0f;
    const auto     Offer       = [&](float T, Axis3D FaceNormal, Axis3D FacePigment, FinishCategory FaceFinish) { if (T > 1.0e-4f && T < Distance) { Distance = T; Normal = FaceNormal; Pigment = FacePigment; Finish = FaceFinish; SettingHit = true; } };
    if (Plan.Setting == SettingCategory::Courtyard && Heading.Z < -1.0e-5f)
    {
        const float  T = -Origin.Z / Heading.Z;
        const Axis3D P = Origin + Heading * T;
        if (T > 0.0f && std::hypot(P.X, P.Y) < 16.0f)
        {
            const float Row = std::floor(P.Y / 0.46f), Column = std::floor(P.X / 0.82f + (static_cast<int>(Row) % 2 == 0 ? 0.0f : 0.5f)), FX = P.X / 0.82f + (static_cast<int>(Row) % 2 == 0 ? 0.0f : 0.5f) - Column, FY = P.Y / 0.46f - Row;
            const float Joint = std::min({ FX * 0.82f, (1.0f - FX) * 0.82f, FY * 0.46f, (1.0f - FY) * 0.46f }) < 0.005f ? 0.3f : 1.0f;
            const float Tone  = 0.78f + 0.22f * Structural::EvaluateLatticeNoise({ Row * 3.1f, Column * 5.7f, 0.5f }, 7u) + 0.12f * Structural::EvaluateLatticeNoise({ P.X * 14.0f, P.Y * 14.0f, 0.2f }, 9u);
            const float Fade  = std::exp(-std::hypot(P.X, P.Y) * 0.20f);
            Offer(T, { 0, 0, 1 }, Axis3D { 0.115f, 0.118f, 0.125f } * (Tone * Joint * Fade), FinishCategory::DressedStone);
            if (SettingHit) Wetness = Joint * Saturate(0.55f + 0.9f * Structural::EvaluateLatticeNoise({ P.X * 1.7f, P.Y * 1.7f, 3.0f }, 21u));
        }
    }
    const float WallY = Plan.Setting == SettingCategory::EntranceWall ? 0.0005f : Plan.WallDistance;
    if (Plan.Setting != SettingCategory::Courtyard && Heading.Y > 1.0e-5f)
    {
        const float  T = (WallY - Origin.Y) / Heading.Y;
        const Axis3D P = Origin + Heading * T;
        const float  Mottle = 0.86f + 0.10f * Structural::EvaluateLatticeNoise({ P.X * 3.0f, P.Z * 3.0f, 1.0f }, 31u) + 0.06f * Structural::EvaluateLatticeNoise({ P.X * 17.0f, P.Z * 17.0f, 2.0f }, 32u);
        Offer(T, { 0, -1, 0 }, (Plan.Setting == SettingCategory::EntranceWall ? Axis3D { 0.30f, 0.235f, 0.175f } : Axis3D { 0.165f, 0.120f, 0.092f }) * Mottle, FinishCategory::Concrete);
    }
    if (Plan.Setting == SettingCategory::Gallery)
    {
        // Lacquered tie beam overhead, 12 cm deep
        const Axis3D Low { -6.0f, -0.060f, Plan.BeamHeight }, High { 6.0f, 0.060f, Plan.BeamHeight + 0.15f };
        const float  T = EnterBounds(Low, High, Origin, InvertHeading(Heading), Distance);
        if (T > 1.0e-4f)
        {
            const Axis3D P = Origin + Heading * T;
            const Axis3D N = std::fabs(P.Z - Low.Z) < 1.0e-3f ? Axis3D { 0, 0, -1 } : (std::fabs(P.Y - Low.Y) < 1.0e-3f ? Axis3D { 0, -1, 0 } : (P.Z > High.Z - 1.0e-3f ? Axis3D { 0, 0, 1 } : Axis3D { 0, 1, 0 }));
            const float Edge = std::min(P.Z - Low.Z, High.Z - P.Z);
            Offer(T, N, N.Y < -0.5f && Edge < 0.012f ? Axis3D { 0.70f, 0.40f, 0.10f } : Axis3D { 0.016f, 0.085f, 0.062f }, N.Y < -0.5f && Edge < 0.012f ? FinishCategory::Gilding : FinishCategory::Lacquer);
        }
    }
    if (!SettingHit && Contact.Face == 0xFFFFFFFFu) return EvaluateSky(Heading);

    const Axis3D Point = Origin + Heading * Distance;
    Axis3D       Flat  = Normal;
    if (!SettingHit)
    {
        const FaceEntry& Face = Faces[Contact.Face];
        Normal  = NormalizeAxis(Face.Normals[0] * (1.0f - Contact.U - Contact.V) + Face.Normals[1] * Contact.U + Face.Normals[2] * Contact.V);
        Flat    = NormalizeAxis(EvaluateCross(Face.AB, Face.AC));
        Pigment = Face.Pigment;
        Finish  = Face.Finish;
        if (Finish == FinishCategory::FlameBody) return Axis3D { 15.0f, 8.4f, 3.0f } * (0.35f + 0.65f * std::fabs(EvaluateDot(Normal, Heading)));
    }
    if (EvaluateDot(Flat, Heading) > 0.0f) { Flat = -Flat; Normal = -Normal; }
    if (EvaluateDot(Normal, Heading) > -0.02f) Normal = NormalizeAxis(Normal - Heading * (EvaluateDot(Normal, Heading) + 0.02f));

    const FinishResponse Response = ResolveResponse(Finish);
    const bool           Skin     = !SettingHit && SkinCondition(Finish);
    const Axis3D         Lifted   = Point + Flat * 2.0e-4f, Sunk = Point - Flat * 9.0e-4f;
    Axis3D               Radiance {}, Glint {};

    // ② Flames. Skins glow with the light that arrives from behind them
    for (const LightStation& Light : Lights)
    {
        const float  Power  = 7.4f * Light.EnvelopeRadius * Light.EnvelopeRadius * Light.Intensity + 0.018f * Light.Intensity;
        const Axis3D Jitter = Axis3D { NextFraction(Stream) - 0.5f, NextFraction(Stream) - 0.5f, (NextFraction(Stream) - 0.5f) * 2.4f } * 0.010f;
        const Axis3D Target = Light.Position + Jitter;
        const bool   Behind = Skin && EvaluateDot(Target - Point, Flat) < 0.0f;
        const Axis3D Start  = Behind ? Sunk : Lifted, Along = Target - Start;
        const float  Reach  = EvaluateLength(Along);
        const Axis3D L      = Along * (1.0f / std::max(1.0e-5f, Reach));
        const float  Facing = EvaluateDot(L, Normal);
        const float  Soft   = Light.EnvelopeRadius * 0.10f;
        const float  Falloff = Power / (Reach * Reach + Soft * Soft);
        if (Falloff < 3.0e-4f) continue;
        if (Skin)
        {
            const Axis3D Dye  = Exponentiate(Pigment, 1.45f);
            const float  Near = std::exp(-std::pow(std::max(0.0f, Reach / Light.EnvelopeRadius - 1.25f), 2.0f) * 3.0f);
            Radiance = Radiance + HadamardMultiply(Dye, FlameTint) * (Near * 0.055f * Power / (Light.EnvelopeRadius * Light.EnvelopeRadius)); // 📝 Light already scattered inside the envelope
            const Axis3D Open = EvaluatePassage(Start, L, Reach - 0.004f);
            const float  Bright = std::pow(Saturate(EvaluateDot(L, Heading)), Finish == FinishCategory::HornPane ? 26.0f : 9.0f) * (Finish == FinishCategory::HornPane ? 1.6f : 0.55f);
            const float  Gain = Behind ? std::max(0.0f, -Facing) * 0.55f + 0.12f + Bright : std::max(0.0f, Facing) * 0.30f;
            Radiance = Radiance + HadamardMultiply(HadamardMultiply(Dye, FlameTint), Open) * (Falloff * Gain / π * 0.46f);
            continue;
        }
        // Soft wrap light from the glowing skin itself reaches timber the flame cannot see
        const float Wrap = Saturate((Facing + 0.35f) / 1.35f);
        Radiance = Radiance + HadamardMultiply(Pigment, FlameTint) * (Falloff * Wrap * Wrap * 0.055f * Response.Diffuse);
        if (Facing <= 0.0f) continue;
        const Axis3D Open = EvaluatePassage(Lifted, L, Reach - 0.004f);
        if (Open.X <= 0.0f) continue;
        const Axis3D Arriving = HadamardMultiply(FlameTint, Open) * (Falloff * (SettingHit ? 3.2f : 1.15f)); // 📝 The whole glowing body lights the room, not the flame alone
        Radiance = Radiance + HadamardMultiply(Pigment, Arriving) * (Facing * Response.Diffuse / π);
        const Axis3D H     = NormalizeAxis(L - Heading);
        const float  Shine = std::pow(std::max(0.0f, EvaluateDot(H, Normal)), Response.Gloss) * (Response.Gloss + 8.0f) / (8.0f * π) * Response.Specular * Facing;
        Glint = Glint + HadamardMultiply(Response.Metallic ? Pigment : Axis3D { 1, 1, 1 }, Arriving) * std::min(6.0f, Shine);
    }

    // ③ Moonlight, then the open sky
    const Axis3D Diffuse = Pigment * (Response.Diffuse * (Skin ? 0.55f : 1.0f));
    const Axis3D MoonRay = NormalizeAxis(MoonHeading + Axis3D { NextFraction(Stream) - 0.5f, NextFraction(Stream) - 0.5f, NextFraction(Stream) - 0.5f } * 0.05f);
    const float  Lit     = EvaluateDot(MoonRay, Normal);
    if (Lit > 0.0f)
    {
        const Axis3D Open  = EvaluatePassage(Lifted, MoonRay, 30.0f);
        const Axis3D H     = NormalizeAxis(MoonRay - Heading);
        const float  Shine = std::pow(std::max(0.0f, EvaluateDot(H, Normal)), Response.Gloss) * (Response.Gloss + 8.0f) / (8.0f * π) * Response.Specular;
        const Axis3D Arriving = HadamardMultiply(MoonTint, Open) * (0.20f * Plan.MoonStrength * Lit);
        Radiance = Radiance + HadamardMultiply(Diffuse, Arriving);
        Glint    = Glint + HadamardMultiply(Response.Metallic ? Pigment : Axis3D { 1, 1, 1 }, Arriving) * std::min(4.0f, Shine);
    }
    const float  θ = τ * NextFraction(Stream), ρ = std::sqrt(NextFraction(Stream));
    const Axis3D S = Arboreal::SelectPerpendicular(Normal), T = EvaluateCross(Normal, S), Ambient = NormalizeAxis(Normal * std::sqrt(std::max(0.0f, 1.0f - ρ * ρ)) + S * (ρ * std::cos(θ)) + T * (ρ * std::sin(θ)));
    RayContact   Cover {};
    Cover.Distance = 1.2f;
    const bool   Covered = FindNearest(Lifted, Ambient, Cover);
    Radiance = Radiance + HadamardMultiply(Diffuse, EvaluateSky(Ambient, false) * (Covered ? 0.45f : 2.6f) + Axis3D { 0.018f, 0.011f, 0.006f } * (Covered ? 0.5f : 1.0f));

    // ④ One mirror bounce for metal, lacquer and wet stone
    const float  Grazing = std::pow(1.0f - Saturate(-EvaluateDot(Heading, Normal)), 5.0f);
    const float  Mirror  = SettingHit && Plan.Setting == SettingCategory::Courtyard ? Wetness * (0.05f + 0.75f * Grazing) : Response.Specular * (Response.Gloss > 40.0f ? 0.85f : 0.25f) + (1.0f - Response.Specular) * Grazing * (Response.Gloss > 40.0f ? 0.6f : 0.0f);
    if (Depth == 0u && Mirror > 0.02f)
    {
        const Axis3D Rough  = Axis3D { NextFraction(Stream) - 0.5f, NextFraction(Stream) - 0.5f, NextFraction(Stream) - 0.5f } * (SettingHit ? 0.045f : 2.2f / std::sqrt(Response.Gloss) * 0.5f);
        const Axis3D Bounce = NormalizeAxis(Heading - Normal * (2.0f * EvaluateDot(Heading, Normal)) + Rough);
        const Axis3D Seen   = EvaluateRadiance(Lifted, Bounce, Plan, Stream, 1u);
        Radiance = Radiance + HadamardMultiply(Response.Metallic ? Pigment : Axis3D { 1, 1, 1 }, Axis3D { std::min(Seen.X, 6.0f), std::min(Seen.Y, 6.0f), std::min(Seen.Z, 6.0f) }) * Mirror;
    }
    return Radiance + Glint;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                           FILM
//------------------------------------------------------------------------------------------------------------------------

std::vector<uint8_t> LanternPortraitTracer::Trace(const PortraitView& View, const PortraitPlan& Plan) const
{
    const size_t        Width = Plan.Width, Height = Plan.Height;
    std::vector<Axis3D> Picture(Width * Height);
    const Axis3D Heading { std::sin(View.Yaw) * std::cos(View.Pitch), std::cos(View.Yaw) * std::cos(View.Pitch), -std::sin(View.Pitch) };
    const Axis3D Lens  = View.Focus - Heading * View.Distance, Right = NormalizeAxis(EvaluateCross(Heading, { 0, 0, 1 })), Up = EvaluateCross(Right, Heading);
    const float  Reach = std::tan(View.FieldOfView * 0.5f), Aspect = static_cast<float>(Width) / static_cast<float>(Height);
    std::atomic<size_t> NextRow { 0u };
    const auto TraceRows = [&]()
    {
        for (size_t Row = NextRow++; Row < Height; Row = NextRow++)
        {
            for (size_t Column = 0u; Column < Width; ++Column)
            {
                Axis3D Sum {};
                for (uint32_t Sample = 0u; Sample < Plan.SampleEdge * Plan.SampleEdge; ++Sample)
                {
                    uint32_t    Stream = static_cast<uint32_t>(Row * 73856093u ^ Column * 19349663u ^ Sample * 83492791u) + 1u; // 📝 Seeded per sample, so the picture does not depend on the thread count
                    const float X = (static_cast<float>(Column) + (static_cast<float>(Sample % Plan.SampleEdge) + NextFraction(Stream)) / static_cast<float>(Plan.SampleEdge)) / static_cast<float>(Width) * 2.0f - 1.0f;
                    const float Y = 1.0f - (static_cast<float>(Row) + (static_cast<float>(Sample / Plan.SampleEdge) + NextFraction(Stream)) / static_cast<float>(Plan.SampleEdge)) / static_cast<float>(Height) * 2.0f;
                    const Axis3D Colour = EvaluateRadiance(Lens, NormalizeAxis(Heading + Right * (X * Reach * Aspect) + Up * (Y * Reach)), Plan, Stream, 0u);
                    Sum = Sum + Colour * (1.0f / (1.0f + std::max({ Colour.X, Colour.Y, Colour.Z }) * 0.25f)); // 📝 Weighted so single bright samples cannot sparkle
                }
                Sum = Sum * (1.0f / static_cast<float>(Plan.SampleEdge * Plan.SampleEdge));
                Picture[Row * Width + Column] = Sum * (1.0f / std::max(0.02f, 1.0f - std::max({ Sum.X, Sum.Y, Sum.Z }) * 0.25f));
            }
        }
    };
    std::vector<std::thread> Crew {};
    for (uint32_t Index = 1u; Index < std::max(1u, std::thread::hardware_concurrency()); ++Index) Crew.emplace_back(TraceRows);
    TraceRows();
    for (std::thread& Hand : Crew) Hand.join();

    // Lens glare: three widening box-blurred copies of the picture
    std::vector<Axis3D> Glare(Picture.size()), Spread(Picture);
    for (const float Radius : { 0.006f, 0.020f, 0.055f })
    {
        const int Half = std::max(1, static_cast<int>(Radius * static_cast<float>(Height)));
        for (int Round = 0; Round < 2; ++Round)
        {
            for (const bool AcrossCondition : { true, false })
            {
                std::vector<Axis3D> Result(Spread.size());
                const size_t Lines = AcrossCondition ? Height : Width, Length = AcrossCondition ? Width : Height;
                const auto   Address = [&](size_t Line, size_t Step) { return AcrossCondition ? Line * Width + Step : Step * Width + Line; };
                for (size_t Line = 0u; Line < Lines; ++Line)
                {
                    Axis3D Sum {};
                    const auto Read = [&](int Step) { return Spread[Address(Line, static_cast<size_t>(std::clamp(Step, 0, static_cast<int>(Length) - 1)))]; };
                    for (int Step = -Half; Step <= Half; ++Step) Sum = Sum + Read(Step);
                    for (size_t Step = 0u; Step < Length; ++Step)
                    {
                        Result[Address(Line, Step)] = Sum * (1.0f / static_cast<float>(2 * Half + 1));
                        Sum = Sum + Read(static_cast<int>(Step) + Half + 1) - Read(static_cast<int>(Step) - Half);
                    }
                }
                Spread = std::move(Result);
            }
        }
        for (size_t Index = 0u; Index < Glare.size(); ++Index) Glare[Index] = Glare[Index] + Spread[Index] * 0.060f;
    }

    std::vector<uint8_t> Pixels(Width * Height * 4u);
    for (size_t Row = 0u; Row < Height; ++Row)
    {
        for (size_t Column = 0u; Column < Width; ++Column)
        {
            const float  X = static_cast<float>(Column) / static_cast<float>(Width) - 0.5f, Y = static_cast<float>(Row) / static_cast<float>(Height) - 0.5f;
            const Axis3D Colour = (Picture[Row * Width + Column] * 0.86f + Glare[Row * Width + Column]) * (Plan.Exposure * 1.45f * (1.0f - 0.85f * (X * X + Y * Y)));
            const auto   Curve  = [](float Input) { const float Toned = Input * (2.51f * Input + 0.03f) / (Input * (2.43f * Input + 0.59f) + 0.14f); return static_cast<uint8_t>(std::pow(Saturate(Toned), 1.0f / 2.2f) * 255.0f + 0.5f); };
            const size_t Index  = (Row * Width + Column) * 4u;
            Pixels[Index] = Curve(Colour.X); Pixels[Index + 1u] = Curve(Colour.Y); Pixels[Index + 2u] = Curve(Colour.Z); Pixels[Index + 3u] = 255u;
        }
    }
    return Pixels;
}

} // namespace Frontier::Exhibits
