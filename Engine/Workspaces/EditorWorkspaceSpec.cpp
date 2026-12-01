/*============================================================================================================================================
                                                        EDITORWORKSPACESPEC.CPP
============================================================================================================================================*/
// 🧩 Data-driven Frontier Editor workspace tool-strip schemas (Object / Mesh / UV / Paint / Terrain) with per-workspace toolbar memory

#include "Engine/Workspaces/EditorWorkspaceSpec.h"

#include <algorithm>

namespace Frontier::EditorWorkspaces
{

namespace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   WORKSPACE DATA TABLES
//------------------------------------------------------------------------------------------------------------------------

constexpr EditorWorkspaceToolEntry ObjectTools[] = {
    { "Select",    EditorToolIconId::Select,    "V", false },
    { "Move",      EditorToolIconId::Move,      "W", false },
    { "Rotate",    EditorToolIconId::Rotate,    "E", false },
    { "Scale",     EditorToolIconId::Scale,     "R", false },
    { "Snap",      EditorToolIconId::Snap,      "S", true  },
    { "Pivot",     EditorToolIconId::Pivot,     "P", false },
    { "Align",     EditorToolIconId::Align,     "A", false },
    { "Duplicate", EditorToolIconId::Duplicate, "D", true  },
    { "Isolate",   EditorToolIconId::Isolate,   "I", false },
    { "Pan",       EditorToolIconId::Pan,       "H", false },
};

constexpr EditorWorkspaceOptionEntry ObjectOptions[] = {
    { "World",  "space:world"  },
    { "Local",  "space:local"  },
    { "Screen", "space:screen" },
    { "Cursor", "space:cursor" },
};

constexpr EditorWorkspaceDebugEntry ObjectDebug[] = {
    { "Lit PBR",      "object:lit-pbr",      true  },
    { "Grid Overlay", "object:grid-overlay", false },
    { "Wireframe",    "object:wireframe",    false },
    { "Normals",      "object:normals",      false },
    { "Bounds",       "object:bounds",       false },
    { "Mip Density",  "object:mip-density",  false },
};

constexpr EditorWorkspaceToolEntry MeshTools[] = {
    { "Select",   EditorToolIconId::Select,  "V", false },
    { "Vertex",   EditorToolIconId::Vertex,  "1", false },
    { "Edge",     EditorToolIconId::Edge,    "2", false },
    { "Face",     EditorToolIconId::Face,    "3", false },
    { "Extrude",  EditorToolIconId::Extrude, "E", true  },
    { "Inset",    EditorToolIconId::Inset,   "I", false },
    { "Bevel",    EditorToolIconId::Bevel,   "B", false },
    { "Loop Cut", EditorToolIconId::LoopCut, "L", false },
    { "Knife",    EditorToolIconId::Knife,   "K", false },
    { "Bridge",   EditorToolIconId::Bridge,  "G", true  },
    { "Merge",    EditorToolIconId::Merge,   "M", false },
    { "Smooth",   EditorToolIconId::Smooth,  "S", false },
};

constexpr EditorWorkspaceOptionEntry MeshOptions[] = {
    { "Median",     "pivot:median"     },
    { "Active",     "pivot:active"     },
    { "Individual", "pivot:individual" },
    { "Mirror X",   "pivot:mirror-x"   },
    { "Mirror Y",   "pivot:mirror-y"   },
};

constexpr EditorWorkspaceDebugEntry MeshDebug[] = {
    { "Shaded",       "mesh:shaded",        true  },
    { "Wireframe",    "mesh:wireframe",     false },
    { "X-Ray",        "mesh:x-ray",         false },
    { "Orientation",  "mesh:orientation",   false },
    { "Normals",      "mesh:normals",       false },
    { "Non-Manifold", "mesh:non-manifold",  false },
    { "N-Gons",       "mesh:n-gons",        false },
    { "Creases",      "mesh:creases",       false },
};

constexpr EditorWorkspaceToolEntry UVTools[] = {
    { "Select",   EditorToolIconId::Select,   "V", false },
    { "UV Vtx",   EditorToolIconId::UVVertex, "1", false },
    { "UV Edge",  EditorToolIconId::UVEdge,   "2", false },
    { "UV Face",  EditorToolIconId::UVFace,   "3", false },
    { "Island",   EditorToolIconId::Island,   "I", false },
    { "Seam",     EditorToolIconId::Seam,     "S", true  },
    { "Unwrap",   EditorToolIconId::Unwrap,   "U", false },
    { "Pack",     EditorToolIconId::Pack,     "P", false },
    { "Stitch",   EditorToolIconId::Stitch,   "T", false },
    { "Relax",    EditorToolIconId::Relax,    "X", true  },
    { "Pin",      EditorToolIconId::Pin,      "N", false },
    { "Cut",      EditorToolIconId::Cut,      "C", false },
};

constexpr EditorWorkspaceOptionEntry UVOptions[] = {
    { "Smart",       "projection:smart"       },
    { "Box",         "projection:box"         },
    { "Planar",      "projection:planar"      },
    { "Cylindrical", "projection:cylindrical" },
    { "Spherical",   "projection:spherical"   },
};

constexpr EditorWorkspaceDebugEntry UVDebug[] = {
    { "Lit",              "uv:lit",              true  },
    { "Checker",          "uv:checker",          false },
    { "Color Grid",       "uv:color-grid",       false },
    { "Area/Angle Stretch","uv:stretch",         false },
    { "Texel Density",    "uv:texel-density",    false },
    { "Overlap",          "uv:overlap",          false },
    { "UV Split",         "uv:split",            false },
};

constexpr EditorWorkspaceToolEntry PaintTools[] = {
    { "Brush",     EditorToolIconId::Brush,     "B", false },
    { "Stamp",     EditorToolIconId::Stamp,     "T", false },
    { "Airbrush",  EditorToolIconId::Airbrush,  "A", false },
    { "Fill",      EditorToolIconId::Fill,      "F", false },
    { "Gradient",  EditorToolIconId::Gradient,  "G", false },
    { "Smudge",    EditorToolIconId::Smudge,    "M", true  },
    { "Clone",     EditorToolIconId::Clone,     "C", false },
    { "Text",      EditorToolIconId::Text,      "X", false },
    { "Eraser",    EditorToolIconId::Eraser,    "E", false },
    { "Eyedropper",EditorToolIconId::Eyedropper,"I", true  },
    { "Mask",      EditorToolIconId::Mask,      "K", false },
};

constexpr EditorWorkspaceOptionEntry PaintOptions[] = {
    { "Base Colour", "channel:base-colour" },
    { "Roughness",   "channel:roughness"   },
    { "Metallic",    "channel:metallic"    },
    { "Normal",      "channel:normal"      },
    { "Height",      "channel:height"      },
    { "Opacity",     "channel:opacity"     },
    { "Mask",        "channel:mask"        },
};

constexpr EditorWorkspaceDebugEntry PaintDebug[] = {
    { "Composite", "paint:composite", true  },
    { "Albedo",    "paint:albedo",    false },
    { "Roughness", "paint:roughness", false },
    { "Metallic",  "paint:metallic",  false },
    { "Mask",      "paint:mask",      false },
    { "Mirror X",  "paint:mirror-x",  false },
    { "Seams",     "paint:seams",     false },
    { "Overdraw",  "paint:overdraw",  false },
};

constexpr EditorWorkspaceToolEntry TerrainTools[] = {
    { "Raise",    EditorToolIconId::Raise,    "R", false },
    { "Lower",    EditorToolIconId::Lower,    "L", false },
    { "Smooth",   EditorToolIconId::Smooth,   "S", false },
    { "Flatten",  EditorToolIconId::Flatten,  "F", false },
    { "Ramp",     EditorToolIconId::Ramp,     "M", true  },
    { "Terrace",  EditorToolIconId::Terrace,  "T", false },
    { "Noise",    EditorToolIconId::Noise,    "N", false },
    { "Erode",    EditorToolIconId::Erode,    "E", false },
    { "Pinch",    EditorToolIconId::Pinch,    "P", false },
    { "Splat",    EditorToolIconId::Splat,    "X", true  },
    { "Foliage",  EditorToolIconId::Foliage,  "G", false },
    { "Water",    EditorToolIconId::Water,    "W", false },
};

constexpr EditorWorkspaceOptionEntry TerrainOptions[] = {
    { "Smooth",   "falloff:smooth"   },
    { "Gaussian", "falloff:gaussian" },
    { "Linear",   "falloff:linear"   },
    { "Plateau",  "falloff:plateau"  },
    { "Sharp",    "falloff:sharp"    },
};

constexpr EditorWorkspaceDebugEntry TerrainDebug[] = {
    { "Lit",       "terrain:lit",       true  },
    { "Contours",  "terrain:contours",  false },
    { "LOD Grid",  "terrain:lod-grid",  false },
    { "Elevation", "terrain:elevation", false },
    { "Slope",     "terrain:slope",     false },
    { "Flow",      "terrain:flow",      false },
    { "Erosion",   "terrain:erosion",   false },
    { "Splat",     "terrain:splat",     false },
    { "Foliage",   "terrain:foliage",   false },
};

constexpr EditorWorkspaceSpec WorkspaceSpecs[static_cast<std::size_t>(EditorWorkspaceId::Count)] = {
    { EditorWorkspaceId::Object,  "Object",  "Alt+1",
      std::span<const EditorWorkspaceToolEntry>(ObjectTools),
      std::span<const EditorWorkspaceOptionEntry>(ObjectOptions),
      std::span<const EditorWorkspaceDebugEntry>(ObjectDebug),  false },
    { EditorWorkspaceId::Mesh,    "Mesh",    "Alt+2",
      std::span<const EditorWorkspaceToolEntry>(MeshTools),
      std::span<const EditorWorkspaceOptionEntry>(MeshOptions),
      std::span<const EditorWorkspaceDebugEntry>(MeshDebug),    false },
    { EditorWorkspaceId::UV,      "UV",      "Alt+3",
      std::span<const EditorWorkspaceToolEntry>(UVTools),
      std::span<const EditorWorkspaceOptionEntry>(UVOptions),
      std::span<const EditorWorkspaceDebugEntry>(UVDebug),      false },
    { EditorWorkspaceId::Paint,   "Paint",   "Alt+4",
      std::span<const EditorWorkspaceToolEntry>(PaintTools),
      std::span<const EditorWorkspaceOptionEntry>(PaintOptions),
      std::span<const EditorWorkspaceDebugEntry>(PaintDebug),   true  },
    { EditorWorkspaceId::Terrain, "Terrain", "Alt+5",
      std::span<const EditorWorkspaceToolEntry>(TerrainTools),
      std::span<const EditorWorkspaceOptionEntry>(TerrainOptions),
      std::span<const EditorWorkspaceDebugEntry>(TerrainDebug), false },
};

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                  REGISTRY IMPLEMENTATION
//------------------------------------------------------------------------------------------------------------------------

const EditorWorkspaceSpec& EditorWorkspaceRegistry::Query(EditorWorkspaceId Id) noexcept
{
    const std::size_t Index = static_cast<std::size_t>(Id);
    return Index < (sizeof(WorkspaceSpecs) / sizeof(WorkspaceSpecs[0])) ? WorkspaceSpecs[Index] : WorkspaceSpecs[0];
}

std::span<const EditorWorkspaceSpec> EditorWorkspaceRegistry::QueryAll() noexcept
{
    return std::span<const EditorWorkspaceSpec>(WorkspaceSpecs);
}

EditorWorkspaceId EditorWorkspaceRegistry::QueryIdFromString(std::string_view Title) noexcept
{
    for (const EditorWorkspaceSpec& Spec : WorkspaceSpecs)
    {
        if (Spec.Title == Title)
        {
            return Spec.Id;
        }
    }
    return EditorWorkspaceId::Object;
}

const char* EditorWorkspaceRegistry::QueryTitle(EditorWorkspaceId Id) noexcept
{
    return Query(Id).Title.data();
}

} // namespace Frontier::EditorWorkspaces
