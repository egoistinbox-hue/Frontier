/*============================================================================================================================================
                                                               BLOSSOMFORMS.H
============================================================================================================================================*/
// 🧩 Flower profiles shared by the libraries: heads of daisies, open bowls, tubes, pea flowers and the spikelets of grasses

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/GeometrySpace/Procedural/DrylandFlora/Grafted/OrganGrowth.h"

namespace Frontier::GeometrySpace::Grafted
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    PUBLIC FUNCTIONS
//------------------------------------------------------------------------------------------------------------------------

// Living tissue under overcast light: reference photographs are lit from both sides and look more saturated than the pigment.
[[nodiscard]] Axis3D DecodeLeaf(uint32_t Triplet) noexcept;

// Capitulum with ray florets around a domed disc of tubular florets.
[[nodiscard]] FlowerProfile FormulateDaisy(float Diameter, uint32_t RayCount, float RayWidth, uint32_t RayFoot, uint32_t Ray, uint32_t Disc, uint32_t DiscCentre, uint32_t Involucre);

// Radial flower with Count free petals.
[[nodiscard]] FlowerProfile FormulateBowl(float Diameter, uint32_t Count, float PetalWidth, float Opening, float Notch, uint32_t Foot, uint32_t Petal, uint32_t Tip, uint32_t Sepal, uint32_t StamenCount, uint32_t Anther);

// Tubular flower with spreading lobes.
[[nodiscard]] FlowerProfile FormulateTube(float Length, float Radius, uint32_t LobeCount, float LobeLength, float LobeOpening, uint32_t TubeFoot, uint32_t Tube, uint32_t Lobe, uint32_t StamenCount, float StamenReach, uint32_t Anther);

// Pea flower: raised standard, two wings and a keel.
[[nodiscard]] FlowerProfile FormulatePea(float Length, uint32_t StandardFoot, uint32_t Standard, uint32_t Wing, uint32_t Keel, uint32_t Calyx, float KeelLength);

// Spikelet of a grass: closed glumes on a thin stalk, optionally with awns.
[[nodiscard]] FlowerProfile FormulateSpikelet(float Length, float Width, float Stalk, uint32_t Glume, uint32_t Tip, uint32_t GlumeCount, float Awn, float Opening);

} // namespace Frontier::GeometrySpace::Grafted
