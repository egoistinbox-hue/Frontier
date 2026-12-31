// Stub: three floats and an identity rotation, enough for the untransformed floor in SurfelResidencyValidation.
#pragma once

namespace Frontier::Mathematics
{

struct Axis3D
{
    float X = 0.0f, Y = 0.0f, Z = 0.0f; // [m]
};

inline void EvaluateEulerZyxBasisDegrees(const Axis3D&, Axis3D& OutX, Axis3D& OutY, Axis3D& OutZ) noexcept
{
    OutX = { 1.0f, 0.0f, 0.0f };
    OutY = { 0.0f, 1.0f, 0.0f };
    OutZ = { 0.0f, 0.0f, 1.0f };
}

} // namespace Frontier::Mathematics
