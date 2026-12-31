/*============================================================================================================================================
                                                         FIGUREHEADSCULPTURE.H
============================================================================================================================================*/
// 🧩 Figureheads as smooth-blended implicit solids, extracted by surface nets with carved relief

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/Nautical/TimberLedger.h"

namespace Frontier::GeometrySpace::Nautical
{

//------------------------------------------------------------------------------------------------------------------------
//                                                     IMPLICIT SOLIDS
//------------------------------------------------------------------------------------------------------------------------

struct TaperedLimb
{
    Axis3  A {}, B {};              // [m] - Axis ends
    double Ra = 0.1, Rb = 0.1;      // [m] - Radii at the ends
    double Soften = 0.08;           // [m] - Blend distance against what was laid down before
    Axis3  Squash { 1, 1, 1 };      // [-] - Per-axis compression
    bool   Carving = false;         // [-] - Removes instead of adding
    Axis3  Low {}, High {};         // [m] - Influence bounds
};

class SculptField
{
public:
    void AddLimb(const Axis3& A, const Axis3& B, double Ra, double Rb, double Soften = 0.08, const Axis3& Squash = { 1, 1, 1 });
    void AddBall(const Axis3& C, const Axis3& Radii, double Soften = 0.08);
    void AddChain(const std::vector<Axis3>& Points, double Ra, double Rb, double Soften = 0.06, int Refine = 4);
    void Carve(const Axis3& A, const Axis3& B, double Ra, double Rb, double Soften = 0.03);

    // Signed distance restricted to a pre-selected list of limbs.
    [[nodiscard]] double Evaluate(const Axis3& P, const std::vector<const TaperedLimb*>& Near) const;

    std::vector<TaperedLimb>              Limbs  {};
    std::function<double(const Axis3&)>   Relief {}; // [m] - Carved surface detail

private:
    void Append(const Axis3& A, const Axis3& B, double Ra, double Rb, double Soften, const Axis3& Squash, bool Carving);
};

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// One averaged vertex per crossed lattice cell. Limbs are culled per block, so fine lattices stay affordable.
void PolygoniseSculpture(TimberLedger& Ledger, const SculptField& Field, const Axis3& Seat, const Axis3& Forward, const Axis3& Upward, double Scale, int Resolution);
void ConstructFigurehead(TimberLedger& Ledger, FigureheadCategory Category, SeededStream Random, const Axis3& Seat, const Axis3& Forward, double Scale, const Axis3& Tint);

} // namespace Frontier::GeometrySpace::Nautical
