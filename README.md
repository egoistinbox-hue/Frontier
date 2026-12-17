# Frontier — AAA Procedural Shipwreck & Crashed Aircraft Engine (v4)

Interactive **Three.js + React + TypeScript + Vite** 3D viewer and deterministic **Node CLI glTF 2.0 (`.glb`) exporter** featuring **26-vessel shipwreck graveyards** (Desert & Ocean) and **8 multi-era crashed aircraft** across **4 biome crash scenes** — built strictly with **100% pure flat solid-color PBR materials** (zero bitmap textures, zero `CanvasTexture`/`DataTexture`, zero AI-generated images).

## Highlights

- **Zero Textures, Pure Flat PBR**: 165 named `MeshStandardMaterial` slots (`M_*`) with tuned roughness, metalness, and `RoomEnvironment` PMREM IBL — verified `0` image textures in every exported `.glb`.
- **Seed-Driven Procedural Damage (`src/scene/damage.ts`)**: Deterministic SDF breaches (`--damage-seed`, `--severity`), ray-marched outward-curled 3D torn-steel petals, fracture splinters, exposed curved ring-frames/stringers, skeletal NACA airfoil wing ribs & twin spars, and pre-fractured `Breakable_DeckGap_*` shatterable groups.
- **Raceable Wreck Loops (`src/scene/raceTrack.ts`)**: Drive straight through unobstructed hull/fuselage breach tunnels (`userData.tunnelPortal`) or smash through `Breakable_DeckGap_*` hatches/floors — exported to `exports/race_paths.json` with spline waypoints, portals, and trigger AABBs.
- **12 Hero Ship Classes (26 vessels across Desert & Ocean)**:
  - **Old Fleet (6)**: Spanish Galleon, Caravel, Brigantine, Viking Longship, Chinese Junk, Roman Trireme — complete with exact catenary-solved rope sag, knots, and belaying-pin/ratline tying (`src/scene/rigging.ts`).
  - **Modern Fleet (6)**: Bulk Freighter, Oil Tanker, Naval Corvette, Attack Submarine, Polar Icebreaker, Ocean Liner (plus auxiliary trawler/tug).
- **8 Crashed Aircraft Classes (4 Eras × 2) × 5 Biome Skins**:
  - **WW1**: `biplane` (6 m twin-wing fighter scout), `ww1-bomber` (12.2 m twin-engine heavy biplane bomber).
  - **WW2**: `ww2-fighter` (9.8 m P-51/Spitfire inline fighter), `ww2-transport` (19.6 m C-47 Skytrain / DC-3 twin-radial transport).
  - **Commercial**: `airliner-jet` (36.4 m narrowbody 737/A320 with split-fuselage, exposed geodesic radome, detached turbofan/wing/gear), `turboprop` (25.8 m ATR-72/Dash-8 T-tail).
  - **Current Military**: `fighter-jet` (18.4 m chined stealth twin-tail fighter), `military-cargo` (38 m C-17/A400M 4-engine T-tail with lowered rear ramp).
  - **Cross-Environment Palette Swaps**: Every aircraft accepts `desert | jungle | arctic | city | ocean` flat-PBR biome variants in the `Aircraft (8)` studio turntable.
- **6 Playable Environments + 3 Studio Turntables**:
  - `Desert (13)` · `Ocean (13)` · `Boneyard` (6 planes across golden dunes & dry playa) · `Jungle` (4 planes, split crimson airliner over misty river, palms, faceted canopy trees, ferns, vines, sun shafts, birds) · `Arctic` (4 planes, tactical T-tail on frozen twilight airfield, Quonset hangar, ATC tower, embers, snow) · `City` (3 planes, split jetliner across ruined skyscraper avenue, crosswalk, buckled asphalt rubble, streetlamps, burnt cars, ash & smoke).

## Controls & Shortcuts

- **Orbit / Pan / Zoom**: Left-drag / Right-drag / Scroll
- **`1`–`9`**: Fly to camera presets · **`R`**: Reset camera
- **`P`**: Toggle race path ribbon · **`F`**: Toggle `Drive Test` follow-cam · **`B`**: Shatter / restore `Breakable_DeckGap_*` · **`H`**: Hide HUD

## Commands

```bash
npm install
npm run dev          # Live viewer on http://0.0.0.0:5173
npm run typecheck    # Strict TypeScript check
npm run build        # Production bundle -> dist/
npm run export       # Export all 28 .glb files + race_paths.json + ASSET_GUIDE.md
npx tsx scripts/export-glb.ts --damage-seed 1337 --severity 0.75
```

## Exports (`exports/`)

See [`exports/ASSET_GUIDE.md`](exports/ASSET_GUIDE.md) for the full manifest of all **28 binary glTF 2.0 (`.glb`)** files (`1 unit = 1 meter`, Y-up right-handed), `exports/race_paths.json` schema, UE5 / Unity / Godot / Blender import notes, and the complete flat PBR material table.
