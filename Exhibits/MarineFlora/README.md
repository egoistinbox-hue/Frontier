# `Exhibits/MarineFlora/`

> **TL;DR**: Audits, renders and exports `Engine/GeometrySpace/Procedural/MarineFlora/`, the library of 84 marine plants and algae.

| File | Purpose |
| :--- | :--- |
| `Code/MarineFloraValidation.cpp` | Closed skin, sound edges, handles, finite numbers, determinism, still anchorage in the surge, registry output as `PolygonNetwork` |
| `Code/WaterPortraitTracer.{h,cpp}` | CPU ray tracer: caustics, light through thin blades, coloured extinction, light shafts |
| `Code/MarinePortraitLaunch.cpp` | Command line tool for single species and four habitats |
| `Code/MarineFloraWebExchange.cpp` | Plain C exports for the browser |
| `Web/BuildMarineModule.sh` | Compiles the module with WASI SDK 25 |
| `Web/BuildPreview.sh` | Builds the module and the whole web preview into one HTML file |
| `Web/Preview/` | Source of the preview: React, three.js, GLSL |
| `Results/MarineFloraValidation.txt` | Output of the full validation run |
| `../Images/MarineFlora/` | Proof renders |

```bash
cmake --build Build/Editor --target MarineFloraValidation MarinePortrait
MarineFloraValidation                     # all species, five settings each
MarineFloraValidation 40 20 swift         # species 40 to 59 without the two dense tiers
MarinePortrait giant_kelp kelp.png        # whole plant
MarinePortrait sea_beech leaf.png vantage=2 detail=1.4 samples=5
MarinePortrait kelp_cathedral forest.png  # also coral_lagoon, seagrass_meadow, wrack_shore
WASI_SDK_PATH=/opt/wasi-sdk Exhibits/MarineFlora/Web/BuildPreview.sh Docs/MarineFlora.html
```

| Key | Meaning |
| :--- | :--- |
| `seed`, `detail`, `maturity`, `fertility`, `current`, `wear` | Growth settings |
| `vantage` | 0 whole plant, 1 anchorage, 2 close up; drifting plants have no anchorage, so their close up is 1 |
| `width`, `height`, `samples`, `exposure` | Picture; `samples` counts per pixel edge |
| `ground=0` | Leaves out the seabed, so rhizomes and roots become visible |

## Scope

The pictures and the web preview show the generated geometry, pigment and light. They are not output of the engine's Vulkan renderer.
