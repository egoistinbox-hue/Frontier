/*============================================================================================================================================
                                                               PLANFIGURE.CPP
============================================================================================================================================*/
// 🧩 Outline generation, mitred offsets and the working planes seated on sides and corners

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/EastAsian/PlanFigure.h"

namespace Frontier::GeometrySpace::EastAsian
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       FORMULATION
//------------------------------------------------------------------------------------------------------------------------

PlanFigure PlanFigure::FormulatePolygon(uint32_t CornerCount, float Circumradius, float φ)
{
    PlanFigure Figure {};
    for (uint32_t Index = 0u; Index < CornerCount; ++Index)
    {
        const float θ = φ + τ * static_cast<float>(Index) / static_cast<float>(CornerCount);
        Figure.Corners.push_back({ Circumradius * std::cos(θ), Circumradius * std::sin(θ) });
        Figure.Creases.push_back(1u);
    }
    return Figure;
}

PlanFigure PlanFigure::FormulateRectangle(float Width, float Depth)
{
    PlanFigure Figure {};
    Figure.Corners = { { -Width * 0.5f, -Depth * 0.5f }, { Width * 0.5f, -Depth * 0.5f }, { Width * 0.5f, Depth * 0.5f }, { -Width * 0.5f, Depth * 0.5f } };
    Figure.Creases = { 1u, 1u, 1u, 1u };
    return Figure;
}

PlanFigure PlanFigure::FormulateCircle(float Radius, uint32_t Divisions)
{
    PlanFigure Figure = FormulatePolygon(Divisions, Radius);
    std::fill(Figure.Creases.begin(), Figure.Creases.end(), static_cast<uint8_t>(0u));
    return Figure;
}

PlanFigure PlanFigure::FormulateLobed(uint32_t LobeCount, float Radius, float CuspDepth, float φ, uint32_t DivisionsPerLobe)
{
    PlanFigure Figure {};
    for (uint32_t Lobe = 0u; Lobe < LobeCount; ++Lobe)
    {
        for (uint32_t Step = 0u; Step < DivisionsPerLobe; ++Step)
        {
            // 📝 Lobes start and end in a cusp, where the posts stand
            const float Fraction = static_cast<float>(Step) / static_cast<float>(DivisionsPerLobe);
            const float θ        = φ + τ * (static_cast<float>(Lobe) + Fraction) / static_cast<float>(LobeCount);
            const float Swell    = std::sin(π * Fraction);
            const float Reach    = Radius * (1.0f - CuspDepth * std::pow(1.0f - Swell, 1.6f));
            Figure.Corners.push_back({ Reach * std::cos(θ), Reach * std::sin(θ) });
            Figure.Creases.push_back(Step == 0u ? 1u : 0u);
        }
    }
    return Figure;
}

PlanFigure PlanFigure::FormulateOutline(std::vector<Axis2D> CornerLoop)
{
    PlanFigure Figure {};
    Figure.Creases.assign(CornerLoop.size(), 1u);
    Figure.Corners = std::move(CornerLoop);
    return Figure;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                        QUERIES
//------------------------------------------------------------------------------------------------------------------------

Axis2D PlanFigure::EvaluateMitre(uint32_t Corner) const noexcept
{
    const uint32_t Count  = CountCorners();
    const Axis2D   Here   = Corners[Corner];
    const Axis2D   Before = Corners[(Corner + Count - 1u) % Count];
    const Axis2D   After  = Corners[(Corner + 1u) % Count];
    const auto     Normal = [](Axis2D From, Axis2D To)
    {
        const float Length = std::max(1.0e-9f, std::hypot(To.X - From.X, To.Y - From.Y));
        return Axis2D { (To.Y - From.Y) / Length, (From.X - To.X) / Length };
    };
    const Axis2D First = Normal(Before, Here), Second = Normal(Here, After);
    const float  Scale = 1.0f / std::max(0.25f, 1.0f + EvaluateDot(First, Second));
    return (First + Second) * Scale;
}

Axis2D PlanFigure::LocateCorner(uint32_t Corner, float Offset) const noexcept
{
    const uint32_t Index = Corner % CountCorners();
    return Offset == 0.0f ? Corners[Index] : Corners[Index] + EvaluateMitre(Index) * Offset;
}

Axis3D PlanFigure::LocateCorner(uint32_t Corner, float Offset, float Height) const noexcept
{
    const Axis2D Point = LocateCorner(Corner, Offset);
    return { Point.X, Point.Y, Height };
}

float PlanFigure::MeasureSide(uint32_t Side, float Offset) const noexcept
{
    const Axis2D Start = LocateCorner(Side, Offset), Finish = LocateCorner(Side + 1u, Offset);
    return std::hypot(Finish.X - Start.X, Finish.Y - Start.Y);
}

float PlanFigure::MeasureApothem() const noexcept
{
    float Nearest = 1.0e9f;
    for (uint32_t Side = 0u; Side < CountCorners(); ++Side)
    {
        const PlaneSeat Seat = SeatSide(Side, 0.0f, 0.0f);
        Nearest              = std::min(Nearest, std::fabs(EvaluateDot(Seat.Origin, Seat.Outward)));
    }
    return Nearest;
}

float PlanFigure::MeasureReach() const noexcept
{
    float Farthest = 0.0f;
    for (const Axis2D& Corner : Corners) Farthest = std::max(Farthest, std::hypot(Corner.X, Corner.Y));
    return Farthest;
}

PlaneSeat PlanFigure::SeatSide(uint32_t Side, float Offset, float Height) const noexcept
{
    const Axis3D Start  = LocateCorner(Side, Offset, Height), Finish = LocateCorner(Side + 1u, Offset, Height);
    const Axis3D Right  = NormalizeAxis(Finish - Start, { 1.0f, 0.0f, 0.0f });
    return { (Start + Finish) * 0.5f, Right, { 0.0f, 0.0f, 1.0f }, { Right.Y, -Right.X, 0.0f } };
}

PlaneSeat PlanFigure::SeatCorner(uint32_t Corner, float Offset, float Height) const noexcept
{
    const Axis2D Mitre   = EvaluateMitre(Corner % CountCorners());
    const Axis3D Outward = NormalizeAxis({ Mitre.X, Mitre.Y, 0.0f }, { 1.0f, 0.0f, 0.0f });
    return { LocateCorner(Corner, Offset, Height), { -Outward.Y, Outward.X, 0.0f }, { 0.0f, 0.0f, 1.0f }, Outward };
}

PlanFigure PlanFigure::Enlarge(float Offset) const
{
    PlanFigure Figure = *this;
    for (uint32_t Corner = 0u; Corner < CountCorners(); ++Corner) Figure.Corners[Corner] = LocateCorner(Corner, Offset);
    return Figure;
}

std::vector<uint32_t> PlanFigure::ListPostCorners() const
{
    std::vector<uint32_t> Posts {};
    for (uint32_t Corner = 0u; Corner < CountCorners(); ++Corner) if (Creases[Corner] != 0u) Posts.push_back(Corner);
    return Posts;
}

} // namespace Frontier::GeometrySpace::EastAsian
