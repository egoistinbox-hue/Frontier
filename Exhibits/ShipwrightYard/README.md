# `Exhibits/ShipwrightYard/` — C++ proof and validation of the consolidated ship port

Port of the `final-ship.zip` WebGL demo into engine units. The implementation lives in the engine, not here:

| Where | What |
| --- | --- |
| `Engine/GeometrySpace/Procedural/Nautical/` | construction, registry, wrecks, ground |
| `Engine/GeometrySpace/Fracture/FibrousSplintering.*` | grain-aligned splitting and tearing on the existing flat clipper |
| `Engine/SimulationSpace/StructuralSpace/` | bonded structure, offline solver, playback, live Jolt destruction, damage writer, prebaked wrecks |
| `Engine/SimulationSpace/Deformable/RiggingDynamics.*`, `Fluid/OceanSpectrum.*` | sails and cordage as engine XPBD bodies, sea field |

## Files here

| File | Purpose |
| --- | --- |
| `CMakeLists.txt` | stand-alone build; also declares the Jolt-free Emscripten target |
| `ShipwrightSources.cmake` | the one source list shared by the root build, this build and the browser build |
| `Code/ShipwrightValidation.cpp` | CTest suite: Jolt extensions, splintering, all vessels, gunnery and canvas, engineering solver, prebaked sites |
| `Code/ReferenceParityTool.cpp` | lane-by-lane comparison with buffers dumped from the TypeScript reference |
| `Code/MarinePortraitRasterizer.{h,cpp}` | CPU proof rasterizer (depth buffer, soft sun, timber shading, sea, terrain) |
| `Code/ShipwrightPortraitLaunch.cpp` | command line tool writing the PNG proofs from C++ geometry |
| `Web/ShipwrightWebExchange.cpp` | Emscripten exports: build, solve, sheet playback |
| `Images/` | proof pictures written by the tool above |

## Reproduction

```bash
cmake -S Exhibits/ShipwrightYard -B Build/Yard -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build Build/Yard --target ShipwrightValidation ShipwrightPortrait ReferenceParityTool
./Build/Yard/ShipwrightValidation            # 296 checks when the live Jolt solver is built
./Build/Yard/ShipwrightPortrait vessel midnight-reckoning Images/01-fleet-midnight-reckoning.png width=1500 height=860 yaw=-64 pitch=11 fov=30
```

## Reading of the pictures

`Images/01`–`07` are written by `ShipwrightPortrait`. The geometry is the C++ output; the light model is the plain proof rasterizer described above. `Images/08`–`10` are browser captures of the web demo app that embeds this record. They are not captures of the original demo's film renderer, which is untouched and not claimed here. The `?raw` README import in the app resolves to `Documentation/ShipwrightPort/README.md`, which carries the full record, measured tables and known deviations.

## Scope

This tool proves geometry, damage, solver behaviour and the wreck pipeline. It does not prove renderer parity with the demo, and does not try to.
