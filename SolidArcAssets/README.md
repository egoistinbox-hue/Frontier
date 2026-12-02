# SolidArc asset pipeline

Game-ready product assets authored with the SolidArc parametric kernel that ships in this
repository's Frontier engine checkout. Nothing here is imported from another modeller: every
asset is a feature tree (sketch → extrude / revolve → Boolean → blend) that the kernel
regenerates from scratch, and every command is asserted to succeed.

## Layout

| Path | Purpose |
| :--- | :--- |
| `kernel/` | Vendored SolidArc kernel sources (`Engine/GeometrySpace`, sketcher document layer, codecs). Freeze of the engine sources the assets are modelled against. |
| `dependencies/` | Header dependencies of the kernel: `toml++` 3.4.0, `stb_image` (decode only), `zstd` headers plus the system `libzstd` at link time. |
| `authoring/SolidArcAuthor.h` | Shared authoring helpers: sketch planes, face bosses and pockets, knurled profiles, geometric edge picking, body placement, solid audits. |
| `authoring/*.cpp` | One executable per asset family. Each writes a parametric `.solidarc` document and interchange exports. |
| `build_kernel.sh` | Compiles the kernel into `build/libSolidArcKernel.a`. |

## Build

```bash
./build_kernel.sh                                   # kernel archive in build/
g++ -std=c++20 -O2 -c authoring/CameraModel.cpp \
    -Ikernel -Idependencies/tomlplusplus -o build/CameraModel.o
g++ build/CameraModel.o build/libSolidArcKernel.a -lzstd -lpthread -o build/CameraModel
./build/CameraModel
```

## Modelling rules the assets follow

- Every form is a sketch and a sweep, never a frozen primitive: construct tiles and drawing tools both
  author an editable sketch + extrude / revolve pair in the tree.
- Separate parts are separate bodies, joined only by an explicit Boolean after an overlap check.
- Features on a body face are sketches drawn on that face's frame and swept out of it, so they belong
  to the same solid rather than sitting on top of it.
- Blends are real Blend steps on named edges, picked geometrically (position and curve type), never by
  list index.
- A body is only written out when the kernel's own audit reports it closed and sound, and the volume matches
  the expected value within tolerance.
