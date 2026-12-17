# Frontier — Procedural Shipwrecks

AAA-ready shipwreck scenes built **entirely in code** — no image textures, no AI-generated images, no blocky placeholder hulls.

**Hulls:** lofted from naval sections · **Materials:** flat PBR vertex-colour · **Textures:** none

## The four wrecks

| Variant | Ship | Setting |
|---|---|---|
| Desert — Old | Wooden brig, snapped amidships, splintered frames, fallen mainmast | Dunes, sand drifts banked inside the hull, bleached timbers |
| Desert — Modern | Steel container ship, bow torn off and rolled on its side | Spilled containers, rust-streaked plating, sand-scoured oxide bottom |
| Ocean — Old | Wooden brig on the seabed, bow section listed hard over | Algae, barnacles, coral on the frames, kelp, fish, marine snow |
| Ocean — Modern | Freighter broken in two, bridge/funnel/propeller intact on the stern half | Coral growth, god rays, bubbles, spilled containers |

## How the hulls avoid looking blocky

Every hull is **lofted** the way a real hull is built:

1. **Cross-sections** are generated parametrically (old ships get deeper V-sections with a keel point, modern ships get full U-sections with a flat keel and rounded bilge).
2. **Stations** along the length scale beam/depth/sheer with smooth curves — fine bow, rising prow, transom stern.
3. The fracture is created by **tearing the last stations** of the loft (jagged per-vertex offsets), then exposing rib/frame tubes, a dark bulkhead and a torn rim tube.
4. Weathering is **vertex colour** on the loft: plank seams and strake tone (wood), plate seams, boot-top stripe, rust streaks, algae below the waterline, sun bleach in the desert. All materials are flat `MeshStandardMaterial` — roughness/metalness carry the realism, no textures anywhere.

Superstructures use rounded forms (rounded-box tiers, elliptical funnel, capsule lifeboat, lathe-turned barrels/cannon) so nothing reads as a raw cube.

## Run it

```bash
npm install
npm run dev      # interactive viewer at http://localhost:5173
npm run build    # production build into dist/
```

Pick a variant in the top-left panel. Drag to orbit, scroll to zoom, right-drag to pan.

## Use it in a game engine

Click **⬇ Export ship GLB** — this downloads the current wreck (hull sections, fittings and debris) as a binary glTF (`.glb`), ready to import into:

- **Unreal Engine** — *Import Asset* → set `.glb` type; enable *Import Mesh LODs* off, materials come across as flat PBR with vertex colours.
- **Unity (HDRP/URP)** — drag into the scene; vertex colours multiply the base colour, keep the material's *Vertex Color* / base-map tint path enabled.
- **Blender / Godot / three.js** — opens directly; split or instance the two hull sections for composition.

The GLB origin is at the keel line amidships-length centre; sections are already posed apart (bow segment slewed/rolled) exactly as shown in the viewer.

## Notes

- The scene is fully procedural: regenerate with a new seed in `src/main.js` (`VARIANTS`) for a fresh wreck layout.
- Ground, dunes/seabed, coral, kelp, fish and particles are rebuilt per variant; the exported GLB contains the ship only.
