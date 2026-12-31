# `Exhibits/VegetationPortraits/`

> **TL;DR**: A CPU rasterizer that lights any registered tree or plant and writes a `.png`. It needs no GPU, so every platform can produce the
> visual proofs that `CLAUDE.md` asks for.

| File | Purpose |
| :--- | :--- |
| `Code/PortraitRasterizer.{h,cpp}` | Visibility rasterizer: soft sun, occluded sky dome from many directions, light through thin leaves, water film |
| `Code/VegetationPortraitValidation.cpp` | Renders 8 trees and every plant into `Exhibits/Images/Vegetation/` and checks that each specimen stands out |
| `Code/VegetationPortraitLaunch.cpp` | Command line tool for single pictures |

## Usage

```bash
./VegetationPortrait arboreal.coast_redwood redwood.png detail=1 staff=1.8
./VegetationPortrait arboreal.giant_sequoia cone.png study=2 yaw=-60 pitch=28
./VegetationPortrait herbaceous.western_sword_fern pinna.png detail=3 isolate=14 along=0.55 side=0.03 distance=0.26
./VegetationPortrait herbaceous.hanging_lobster_claw bracts.png organ=3 yaw=30
./VegetationPortrait herbaceous.dessert_banana roots.png organ=7 soil=0 pitch=2
```

| Key | Meaning |
| :--- | :--- |
| `seed`, `detail` | Individual; 0 distant, 1 standard, 2 hero, 3 cinematic |
| `yaw`, `pitch`, `fov`, `distance`, `fx`, `fy`, `fz` | Camera in degrees and metres; the whole specimen is framed when they are absent |
| `organ`, `pick`, `zoom` | Aim at the largest organ of one `OrganCategory` (2 leaf, 3 petal, 5 fruit, 7 root), or at the next smaller one with `pick=1` |
| `soil` | 0 removes the soil disc, so root systems become visible |
| `isolate`, `along`, `side`, `under` | One frond, the position along its stalk, the offset beside it, and a view from below |
| `study` | 1 = foliage spray, 2 = fruit cluster at natural density (trees) |
| `staff` | Height of a measuring staff with decimetre bands |
| Any growth parameter | For example `senescence=0.4` or `autumn_tint=0.8` |

## Scope

The pictures show the generated geometry, pigment and light. They are not output of the engine's Vulkan renderer.
