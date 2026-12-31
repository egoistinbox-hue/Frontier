/*============================================================================================================================================
                                                            SCULPTEDORNAMENT.CPP
============================================================================================================================================*/
// 🧩 Dragon head distance field and its surface-net extraction

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/SculptedOrnament.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   INTERNAL FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

namespace
{

// Smooth union with a fillet of width K.
[[nodiscard]] float Unite(float A, float B, float K) noexcept
{
    const float H = std::max(K - std::fabs(A - B), 0.0f) / K;
    return std::min(A, B) - H * H * K * 0.25f;
}

[[nodiscard]] float EvaluateCone(Axis3D P, Axis3D A, Axis3D B, float StartRadius, float FinishRadius) noexcept
{
    const Axis3D Along = B - A;
    const float  T     = Saturate(EvaluateDot(P - A, Along) / EvaluateDot(Along, Along));
    return EvaluateLength(P - A - Along * T) - Blend(StartRadius, FinishRadius, T);
}

[[nodiscard]] float EvaluateBall(Axis3D P, Axis3D C, Axis3D R) noexcept
{
    const Axis3D Q { (P.X - C.X) / R.X, (P.Y - C.Y) / R.Y, (P.Z - C.Z) / R.Z };
    return (EvaluateLength(Q) - 1.0f) * std::min({ R.X, R.Y, R.Z });
}

template <size_t Size>
[[nodiscard]] float EvaluateStrand(Axis3D P, const std::array<Axis3D, Size>& Points, float StartRadius, float FinishRadius) noexcept
{
    float       Nearest = 9.0f;
    const float Steps   = static_cast<float>(Size - 1u);
    for (size_t Index = 0u; Index + 1u < Size; ++Index)
    {
        Nearest = std::min(Nearest, EvaluateCone(P, Points[Index], Points[Index + 1u], Blend(StartRadius, FinishRadius, static_cast<float>(Index) / Steps), Blend(StartRadius, FinishRadius, static_cast<float>(Index + 1u) / Steps)));
    }
    return Nearest;
}

// Distance to the carved head. Everything is mirrored across Z = 0.
[[nodiscard]] float EvaluateDragonHead(Axis3D P) noexcept
{
    P.Z = std::fabs(P.Z);

    // Neck with scale rows, skull, muzzle and nostril
    float D = EvaluateCone(P, { -0.22f, -0.02f, 0.0f }, { 0.22f, 0.08f, 0.0f }, 0.115f, 0.17f);
    if (D < 0.05f && P.X < 0.16f)
    {
        const float Row    = P.X * 17.0f;
        const float Offset = static_cast<int>(std::floor(Row)) % 2 == 0 ? 0.0f : 0.5f;
        const float Turn   = std::atan2(P.Z, P.Y) * 2.2f + Offset + 10.0f;
        const float Cusp   = std::fabs(Turn - std::floor(Turn) - 0.5f) * 2.0f;
        D -= 0.018f * (Row - std::floor(Row)) * (1.0f - Cusp * Cusp * 0.8f);
    }
    D = Unite(D, EvaluateBall(P, { 0.32f, 0.17f, 0.0f }, { 0.21f, 0.16f, 0.16f }), 0.08f);
    D = Unite(D, EvaluateCone(P, { 0.42f, 0.13f, 0.0f }, { 0.80f, 0.09f, 0.0f }, 0.13f, 0.085f), 0.07f);
    D = Unite(D, EvaluateCone(P, { 0.45f, 0.06f, 0.07f }, { 0.82f, 0.04f, 0.055f }, 0.06f, 0.05f), 0.04f);
    D = Unite(D, EvaluateBall(P, { 0.86f, 0.14f, 0.048f }, { 0.07f, 0.055f, 0.052f }), 0.035f);
    D = std::max(D, -EvaluateBall(P, { 0.92f, 0.15f, 0.062f }, { 0.032f, 0.022f, 0.022f }));
    for (int Fold = 0; Fold < 3; ++Fold)
    {
        const float Step = static_cast<float>(Fold);
        D = Unite(D, EvaluateCone(P, { 0.55f + Step * 0.075f, 0.20f - Step * 0.017f, 0.0f }, { 0.55f + Step * 0.075f, 0.18f - Step * 0.017f, 0.07f }, 0.02f, 0.014f), 0.02f);
    }

    // Lower jaw, tongue and teeth
    D = Unite(D, EvaluateCone(P, { 0.30f, -0.05f, 0.05f }, { 0.72f, -0.15f, 0.03f }, 0.075f, 0.042f), 0.04f);
    D = Unite(D, EvaluateCone(P, { 0.72f, -0.15f, 0.0f }, { 0.77f, -0.10f, 0.0f }, 0.045f, 0.028f), 0.03f);
    D = std::min(D, EvaluateStrand(P, std::array<Axis3D, 4> { Axis3D { 0.36f, -0.02f, 0.0f }, { 0.55f, -0.07f, 0.0f }, { 0.68f, -0.05f, 0.0f }, { 0.75f, -0.02f, 0.0f } }, 0.035f, 0.014f));
    D = Unite(D, EvaluateCone(P, { 0.80f, 0.03f, 0.066f }, { 0.79f, -0.065f, 0.066f }, 0.02f, 0.005f), 0.008f);
    for (int Tooth = 0; Tooth < 4; ++Tooth)
    {
        const float X = 0.52f + static_cast<float>(Tooth) * 0.06f;
        D = std::min(D, EvaluateCone(P, { X, 0.02f, 0.088f }, { X, -0.022f, 0.088f }, 0.015f, 0.005f));
    }

    // Brow, eye, horns, ears, mane, whiskers and beard
    D = Unite(D, EvaluateCone(P, { 0.33f, 0.29f, 0.13f }, { 0.52f, 0.235f, 0.105f }, 0.042f, 0.032f), 0.035f);
    D = std::min(D, EvaluateBall(P, { 0.465f, 0.185f, 0.115f }, { 0.045f, 0.042f, 0.04f }));
    D = Unite(D, EvaluateStrand(P, std::array<Axis3D, 5> { Axis3D { 0.27f, 0.30f, 0.10f }, { 0.12f, 0.42f, 0.15f }, { -0.05f, 0.50f, 0.19f }, { -0.20f, 0.50f, 0.21f }, { -0.32f, 0.57f, 0.21f } }, 0.044f, 0.014f), 0.03f);
    D = Unite(D, EvaluateStrand(P, std::array<Axis3D, 3> { Axis3D { 0.02f, 0.47f, 0.17f }, { -0.03f, 0.58f, 0.22f }, { -0.10f, 0.63f, 0.23f } }, 0.022f, 0.009f), 0.015f);
    D = Unite(D, EvaluateStrand(P, std::array<Axis3D, 3> { Axis3D { 0.22f, 0.20f, 0.18f }, { 0.10f, 0.24f, 0.28f }, { -0.02f, 0.30f, 0.33f } }, 0.042f, 0.012f), 0.025f);
    for (int Lock = 0; Lock < 4; ++Lock)
    {
        const float Y = 0.2f - static_cast<float>(Lock) * 0.1f;
        D = Unite(D, EvaluateStrand(P, std::array<Axis3D, 4> { Axis3D { 0.18f, Y, 0.15f }, { 0.03f, Y - 0.02f, 0.2f + static_cast<float>(Lock) * 0.005f }, { -0.10f, Y + 0.03f, 0.22f }, { -0.20f, Y + 0.11f, 0.2f } }, 0.05f, 0.012f), 0.022f);
    }
    D = Unite(D, EvaluateStrand(P, std::array<Axis3D, 4> { Axis3D { 0.20f, 0.34f, 0.0f }, { 0.05f, 0.40f, 0.0f }, { -0.10f, 0.36f, 0.0f }, { -0.24f, 0.41f, 0.0f } }, 0.05f, 0.014f), 0.03f);
    D = Unite(D, EvaluateStrand(P, std::array<Axis3D, 4> { Axis3D { 0.86f, 0.06f, 0.10f }, { 0.92f, 0.03f, 0.17f }, { 0.88f, 0.09f, 0.24f }, { 0.79f, 0.12f, 0.26f } }, 0.02f, 0.009f), 0.015f);
    D = Unite(D, EvaluateStrand(P, std::array<Axis3D, 4> { Axis3D { 0.60f, -0.20f, 0.0f }, { 0.55f, -0.31f, 0.0f }, { 0.45f, -0.36f, 0.0f }, { 0.38f, -0.33f, 0.0f } }, 0.032f, 0.010f), 0.02f);
    return Unite(D, EvaluateStrand(P, std::array<Axis3D, 4> { Axis3D { 0.33f, -0.05f, 0.14f }, { 0.22f, -0.14f, 0.20f }, { 0.10f, -0.13f, 0.23f }, { 0.05f, -0.05f, 0.22f } }, 0.045f, 0.012f), 0.02f);
}

// Naive surface nets: one point per crossed cell, one quad per crossed edge, wound by the field gradient.
template <typename DistanceField>
[[nodiscard]] SculptedForm ExtractSurface(const DistanceField& Evaluate, Axis3D Low, Axis3D High, float Spacing)
{
    const int CountX = static_cast<int>(std::ceil((High.X - Low.X) / Spacing)) + 1, CountY = static_cast<int>(std::ceil((High.Y - Low.Y) / Spacing)) + 1, CountZ = static_cast<int>(std::ceil((High.Z - Low.Z) / Spacing)) + 1;
    const auto Address = [&](int X, int Y, int Z) { return static_cast<size_t>(X + CountX * (Y + CountY * Z)); };
    const auto Locate  = [&](float X, float Y, float Z) { return Low + Axis3D { X, Y, Z } * Spacing; };
    std::vector<float> Field(static_cast<size_t>(CountX) * static_cast<size_t>(CountY) * static_cast<size_t>(CountZ));
    for (int Z = 0; Z < CountZ; ++Z) for (int Y = 0; Y < CountY; ++Y) for (int X = 0; X < CountX; ++X)
        Field[Address(X, Y, Z)] = Evaluate(Locate(static_cast<float>(X), static_cast<float>(Y), static_cast<float>(Z)));

    SculptedForm         Form {};
    std::vector<int32_t> Placed(Field.size(), -1);
    for (int Z = 0; Z + 1 < CountZ; ++Z) for (int Y = 0; Y + 1 < CountY; ++Y) for (int X = 0; X + 1 < CountX; ++X)
    {
        std::array<float, 8> Corner {};
        int                  Inside = 0;
        for (int Index = 0; Index < 8; ++Index)
        {
            Corner[static_cast<size_t>(Index)] = Field[Address(X + (Index & 1), Y + ((Index >> 1) & 1), Z + (Index >> 2))];
            Inside                            += Corner[static_cast<size_t>(Index)] < 0.0f ? 1 : 0;
        }
        if (Inside == 0 || Inside == 8) continue;
        Axis3D Sum {};
        float  Crossings = 0.0f;
        for (int A = 0; A < 8; ++A) for (int Axis = 0; Axis < 3; ++Axis)
        {
            const int B = A | (1 << Axis);
            const float First = Corner[static_cast<size_t>(A)], Second = Corner[static_cast<size_t>(B)];
            if (B == A || (First < 0.0f) == (Second < 0.0f)) continue;
            const float T = First / (First - Second);
            Sum = Sum + Axis3D { static_cast<float>(A & 1) + (Axis == 0 ? T : 0.0f), static_cast<float>((A >> 1) & 1) + (Axis == 1 ? T : 0.0f), static_cast<float>(A >> 2) + (Axis == 2 ? T : 0.0f) };
            Crossings += 1.0f;
        }
        Placed[Address(X, Y, Z)] = static_cast<int32_t>(Form.Points.size());
        Form.Points.push_back(Locate(static_cast<float>(X) + Sum.X / Crossings, static_cast<float>(Y) + Sum.Y / Crossings, static_cast<float>(Z) + Sum.Z / Crossings));
    }
    // 📝 The solid side decides the winding, so the surface always faces out
    const auto Join = [&](int32_t A, int32_t B, int32_t C, int32_t D, bool SolidFirst)
    {
        if (A < 0 || B < 0 || C < 0 || D < 0) return;
        const std::array<uint32_t, 4> Loop { static_cast<uint32_t>(A), static_cast<uint32_t>(SolidFirst ? B : D), static_cast<uint32_t>(C), static_cast<uint32_t>(SolidFirst ? D : B) };
        Form.Triangles.insert(Form.Triangles.end(), { Loop[0], Loop[1], Loop[2], Loop[0], Loop[2], Loop[3] });
    };
    for (int Z = 1; Z + 1 < CountZ; ++Z) for (int Y = 1; Y + 1 < CountY; ++Y) for (int X = 1; X + 1 < CountX; ++X)
    {
        const bool Solid = Field[Address(X, Y, Z)] < 0.0f;
        if (Solid != (Field[Address(X + 1, Y, Z)] < 0.0f)) Join(Placed[Address(X, Y - 1, Z - 1)], Placed[Address(X, Y, Z - 1)], Placed[Address(X, Y, Z)], Placed[Address(X, Y - 1, Z)], Solid);
        if (Solid != (Field[Address(X, Y + 1, Z)] < 0.0f)) Join(Placed[Address(X - 1, Y, Z - 1)], Placed[Address(X - 1, Y, Z)], Placed[Address(X, Y, Z)], Placed[Address(X, Y, Z - 1)], Solid);
        if (Solid != (Field[Address(X, Y, Z + 1)] < 0.0f)) Join(Placed[Address(X - 1, Y - 1, Z)], Placed[Address(X, Y - 1, Z)], Placed[Address(X, Y, Z)], Placed[Address(X - 1, Y, Z)], Solid);
    }
    return Form;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

const SculptedForm& RetrieveDragonHead()
{
    static const SculptedForm Form = ExtractSurface(EvaluateDragonHead, { -0.38f, -0.42f, -0.42f }, { 1.0f, 0.72f, 0.42f }, 0.021f);
    return Form;
}

Axis3D AuthorSculpture(BuildingSurface& Surface, const SculptedForm& Form, Axis3D Origin, Axis3D Forward, Axis3D Upright, float Scale, Axis3D Queried)
{
    const Axis3D X      = NormalizeAxis(Forward);
    const Axis3D Z      = NormalizeAxis(EvaluateCross(X, Upright), { 0.0f, 1.0f, 0.0f });
    const Axis3D Y      = EvaluateCross(Z, X);
    const auto   Locate = [&](Axis3D Unit) { return Origin + (X * Unit.X + Y * Unit.Y + Z * Unit.Z) * Scale; };
    const uint32_t First = static_cast<uint32_t>(Surface.Points.size());
    for (const Axis3D& Point : Form.Points) Surface.AppendPoint(Locate(Point), Point.X * Scale, Point.Y * Scale);
    for (size_t Index = 0u; Index + 2u < Form.Triangles.size(); Index += 3u) Surface.AppendTriangle(First + Form.Triangles[Index], First + Form.Triangles[Index + 1u], First + Form.Triangles[Index + 2u]);
    return Locate(Queried);
}

} // namespace Frontier::GeometrySpace::EastAsian
