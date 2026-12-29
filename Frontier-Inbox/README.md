# Frontier — Project Task List

Status legend: `[x]` Done/confirmed · `[/]` Patch in Drive / in progress / needs review · `[ ]` Open

## Rendering & Performance

- `[/]` Optimize level loading — `--level-loading.zip` (\~7.5 MB, authoritative patch) and `--level-loading (1).zip` in Drive; apply first, then check remaining patches for missed code.  
- `[x]` Fix surfel GI flicker — confirmed fixed visually in `--optiimization.zip`; apply after level-loading patch.  
- `[/]` Check and measure surfel GI improvements — compare `--optiimization.zip` (Opus 5.6 XHigh) vs `-optimize-c-rendering-performance.zip` (Opus 5.6 Max) to verify which patch is more honest and fixes the bugs.  
- `[ ]` Investigate batch loading to the GPU.  
- `[ ]` Add motion blur.  
- `[ ]` Geometry streaming, and how textures, materials, and objects load to GPU/CPU.  
- `[ ]` Set loading limits and features from detected hardware.

## Networking

- `[/]` Add state-based networking — `-implement-state-based-networking.zip` (\~587 KB) is in the `Networking` Drive folder; needs review/application.

## Vegetation (`Plant Generators`)

- `[/]` Audit sea plants against real photos — 84 marine species audited in `--- Without images expand-procedural-plant-assets.zip`, but 64 failed photo comparison (83/114 total failed) and none hit the cinematic bar. Missing C++ patch (`frontier-flora-5487870.patch.gz` missing from `public/downloads/`).  
- `[/]` Y-shaped forks, one merged mesh — mesh crossing check passes at detail 1, but verify all roots/stems/branches are a single unified `Y` mesh (not `V + |`).  
- `[/]` Add vegetables, fruits, and seed plants (wheat, maize, sorghum, etc.) — 30 added in web/WASM bundle, but seeds/fruits/vegetables look low-poly/faceted with topology issues; need cinematic quality (ignore triangle count), no borrowed textures, procedural cinematic leaves/materials, and a C++ patch.

## Vehicles

- `[ ]` Fix the dump truck.  
- `[/]` Consolidate WW2 planes and WW2 demo, convert to C++ — `planes.zip` and `wwii-propeller-transport-aircraft (1).zip` in Drive with `Planes.md`: replace `HT-44 Stratohauler`, fix rear cargo door/tail overlaps, fix open gaps/intersections, upgrade windows, keep proportional large tricycle wheels, and add C++ patch.  
- `[/]` Convert the train generator to C++ — in progress; verify whether a C++ patch is bundled inside `-trains-and-busses.zip` (\~14.9 MB).  
- `[/]` Trains, trams, procedural buses, and stops — geometry largely done in `-trains-and-busses.zip`; materials and modular era-matched lighting fixes still needed (see `TrainsAndBuses.md` and 4 reference images in `Vehicles`). Must run with Frontier.

## City (`CityGenrators`)

- `[/]` City generator with paving and facades — `--c-city-generator-development.zip` (authoritative) \+ `--c-procedural-city-generator.zip` (buildings only) in Drive. Still needs: cinematic-quality paving, parks, plazas, and fountains (replace lazy/primitive filler), the 10 reference facades uploaded in Drive, and nighttime building lights.  
- `[ ]` City destruction.

## Creatures

- `[ ]` Improve creature animations.

## Wallet

- `[/]` Finish the wallet app — spec and app exist (`Frontier Wallet - Design & Economy Spec`), still needs work.  
- `[ ]` Integrate Xsolla.

## Levels (`Levels`)

- `[ ]` Create per-level subfolders (concept images \+ agent instructions) for \~20 levels inside the new `Levels` Drive folder.

## Build & Test

- `[ ]` Compiling the full engine is slow — clone and compile only the files needed.