/*============================================================================================================================================
                                                       SOLIDARCSTUDIOPALETTE.H
============================================================================================================================================*/
// 🎬 Shared colour-channel palette for the redone SolidArc Studio set (cameras, grip, luminaires, modifiers & cyc).

#pragma once

#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcArchitecturalProps.h"
#include "Engine/Workspaces/ParametricSketcher/Document/SolidArcControlDescriptors.h"

#include <algorithm>
#include <vector>

namespace Frontier::Workspaces::Sketcher::StudioPalette
{

[[nodiscard]] inline std::vector<SketcherColourChannel> Channels()
{
    return {
        ConstructSrgbColourChannel("BodyAnodized",    "Matte Black Hard Anodize",     0.250f, 0.262f, 0.285f, 0.45f, 0.42f),
        ConstructSrgbColourChannel("BracketSteel",    "Powder-Coat Cast Magnesium",   0.340f, 0.360f, 0.395f, 0.35f, 0.46f),
        ConstructSrgbColourChannel("MachinedAlu",     "Bead-Blasted CNC Aluminium",   0.640f, 0.670f, 0.710f, 0.80f, 0.28f),
        ConstructSrgbColourChannel("Hardware",        "Stainless Fasteners & Rails",  0.600f, 0.630f, 0.670f, 0.88f, 0.24f),
        ConstructSrgbColourChannel("CarbonWeave",     "3K Twill Carbon Fibre",        0.180f, 0.190f, 0.210f, 0.25f, 0.30f),
        ConstructSrgbColourChannel("RubberGrip",      "Vulcanized Rubber & Poly Tire",0.055f, 0.055f, 0.060f, 0.00f, 0.82f),
        ConstructSrgbColourChannel("ControlAccent",   "Safety Red Lock Levers",       0.800f, 0.075f, 0.055f, 0.30f, 0.34f),
        ConstructSrgbColourChannel("OpticGlass",      "Multi-Coated Cine Optic",      0.040f, 0.105f, 0.145f, 0.30f, 0.06f),
        ConstructSrgbColourChannel("MonitorGlass",    "Tether Monitor LCD",           0.055f, 0.135f, 0.200f, 0.15f, 0.10f, 0.18f),
        ConstructSrgbColourChannel("ReflectorSilver", "Spun Specular Reflector",      0.840f, 0.860f, 0.890f, 0.95f, 0.16f),
        ConstructSrgbColourChannel("DiffuserSilk",    "Front Diffusion Silk",         0.940f, 0.930f, 0.900f, 0.00f, 0.72f),
        ConstructSrgbColourChannel("BacklitSilk",     "Backlit Diffusion Silk",       0.940f, 0.930f, 0.900f, 0.00f, 0.72f, 0.55f),
        ConstructSrgbColourChannel("SoftboxFabric",   "Black Ripstop Softbox Shell",  0.045f, 0.045f, 0.052f, 0.00f, 0.80f),
        ConstructSrgbColourChannel("DuvetyneBlack",   "Matte Duvetyne Flag Cloth",    0.075f, 0.075f, 0.080f, 0.00f, 0.94f),
        ConstructSrgbColourChannel("FlagCloth",       "Duvetyne Black Flag Cloth",    0.025f, 0.025f, 0.028f, 0.00f, 0.90f),
        ConstructSrgbColourChannel("SandbagCanvas",   "Ballistic Nylon Saddle Bag",   0.120f, 0.115f, 0.095f, 0.00f, 0.88f),
        ConstructSrgbColourChannel("CycWhite",        "Seamless Cyclorama Plaster",   0.840f, 0.850f, 0.870f, 0.00f, 0.82f),
        ConstructSrgbColourChannel("CableBlack",      "Neoprene Power / SDI Cable",   0.035f, 0.035f, 0.038f, 0.00f, 0.70f),
        ConstructSrgbColourChannel("LampEmissive",    "HMI Plasma / RGBWW Phosphor",  1.000f, 0.960f, 0.890f, 0.00f, 0.25f, 3.50f),
    };
}

// Installs missing Studio channels without clobbering user-edited channels of the same name.
inline void EnsureInstalled(SketcherAppearance& Appearance)
{
    for (const SketcherColourChannel& Channel : Channels())
    {
        const bool Present = std::any_of(
            Appearance.ColourChannels.begin(), Appearance.ColourChannels.end(),
            [&](const SketcherColourChannel& Existing) { return Existing.Name == Channel.Name; });
        if (!Present) Appearance.ColourChannels.push_back(Channel);
    }
}

} // namespace Frontier::Workspaces::Sketcher::StudioPalette
