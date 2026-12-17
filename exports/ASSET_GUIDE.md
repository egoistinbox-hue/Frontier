# Frontier Shipwreck Assets — AAA Import Guide

All scenes and hero vessels are exported in **binary glTF 2.0 (`.glb`)** using **1 unit = 1 meter**, **right-handed Y-up**, clean node hierarchies, **seed-driven procedural damage** (exported with `--damage-seed 42 --severity 0.62`), and **100% pure flat solid-color PBR materials** (zero bitmap textures, zero AI-generated images).

## Exported Files (16 GLBs · 68.30 MB)

| File | Size | Triangles | Flat Materials |
| :--- | ---: | ---: | ---: |
| `desert_shipwreck_scene.glb` | 19.56 MB | 646,535 | 69 |
| `ocean_shipwreck_scene.glb` | 24.01 MB | 864,945 | 62 |
| `modern_freighter_desert.glb` | 2.42 MB | 78,047 | 29 |
| `modern_freighter_ocean.glb` | 2.63 MB | 90,940 | 37 |
| `modern_tanker_desert.glb` | 0.82 MB | 26,446 | 26 |
| `modern_corvette_desert.glb` | 0.75 MB | 24,106 | 23 |
| `modern_submarine_desert.glb` | 0.37 MB | 12,712 | 19 |
| `modern_icebreaker_desert.glb` | 0.90 MB | 27,998 | 25 |
| `modern_liner_desert.glb` | 1.16 MB | 37,166 | 24 |
| `old_galleon_desert.glb` | 4.36 MB | 125,372 | 21 |
| `old_galleon_ocean.glb` | 5.09 MB | 157,448 | 22 |
| `old_caravel_desert.glb` | 1.48 MB | 47,887 | 20 |
| `old_brigantine_desert.glb` | 1.85 MB | 64,634 | 23 |
| `old_longship_desert.glb` | 0.86 MB | 21,809 | 21 |
| `old_junk_desert.glb` | 1.27 MB | 37,887 | 22 |
| `old_trireme_desert.glb` | 0.77 MB | 20,588 | 19 |

## Race Paths, Drive-Through Tunnels & Breakable Deck Gaps

- **`exports/race_paths.json`**: Closed spline waypoints, port-to-starboard hull-tunnel portals (`entry`, `center`, `exit`, `width`, `height`), and breakable deck-gap trigger bounding boxes for both **Skeleton Dune (Desert)** and **Abyssal Shelf (Ocean)**.
- **`Breakable_DeckGap_*` glTF Nodes**: Every hero vessel includes a named group spanning a deck gap (cargo hold hatch, helideck grate, promenade glass atrium skylight, waist plank bridge, or catwalk). Each group contains independent pre-fractured shard child meshes (`Shard_0..N`) plus an intact rim frame — swap in a Chaos/PhysX/Jolt trigger volume matching `race_paths.json` so players can smash straight through on contact.
- **Unobstructed Hull Tunnels**: Internal transverse ribs, stringers, bulkheads, boilers, and submarine ring frames are procedurally carved clear inside each tunnel's corridor (`side: 0`), paired with outward-curled 3D torn-steel petals and salvaged drive-up ramps (`Desert_RaceRamps` / `Ocean_RaceRamps`).
- **Non-Exported Overlays**: Sky domes, volumetric god rays, dust/marine snow, and the glowing `FX_RacePathOverlay` ribbon stay strictly out of `.glb` exports.
- **Regenerate with a Custom Damage Seed**:
  ```bash
  npx tsx scripts/export-glb.ts --damage-seed 1337 --severity 0.75
  ```

## Engine Import Notes

- **Unreal Engine 5**: Drag & drop `.glb` into the Content Browser (Interchange glTF importer; meters convert to centimeters automatically). Bind `Breakable_DeckGap_*` groups to Geometry Collections or simulate physics on `Shard_*` children on trigger overlap.
- **Unity (URP / HDRP)**: Import via `com.unity.cloud.gltfast` (native 1 unit = 1 m). Attach a trigger collider to each `Breakable_DeckGap_*` node and add `Rigidbody` impulses to its child shards.
- **Godot 4**: Drop directly into `res://`. Native glTF 2.0 Y-up meter import with named flat `StandardMaterial3D` slots.
- **Blender 4+**: `File -> Import -> glTF 2.0 (.glb/.gltf)`. Bake Material IDs directly from the distinct `M_*` flat PBR slots.

## Flat PBR Material Slots (108)

| Material Name | Base Color (sRGB) | Roughness | Metalness | Category |
| :--- | :---: | ---: | ---: | :--- |
| `M_Steel_Hull_Slate` | `#3c4c5c` | 0.78 | 0.32 | steel |
| `M_Steel_Hull_SlateFaded` | `#4c5d6d` | 0.84 | 0.22 | steel |
| `M_Steel_Hull_OceanTeal` | `#3b656b` | 0.60 | 0.28 | steel |
| `M_Steel_Hull_OceanTealDark` | `#2e5156` | 0.64 | 0.28 | steel |
| `M_Steel_BootTop_Dark` | `#1e2429` | 0.78 | 0.30 | steel |
| `M_Steel_Antifouling_Red` | `#6b2f26` | 0.88 | 0.14 | steel |
| `M_Steel_Antifouling_Ocean` | `#522c27` | 0.70 | 0.18 | steel |
| `M_Steel_Rust_Deep` | `#4b2619` | 0.93 | 0.12 | steel |
| `M_Steel_Rust_Mid` | `#733820` | 0.92 | 0.08 | steel |
| `M_Steel_Rust_Orange` | `#954c28` | 0.91 | 0.06 | steel |
| `M_Steel_Rust_Ocean` | `#473026` | 0.74 | 0.16 | steel |
| `M_Steel_Frame_Interior` | `#32221c` | 0.90 | 0.25 | steel |
| `M_Steel_Superstructure_Cream` | `#bfb39e` | 0.85 | 0.10 | steel |
| `M_Steel_Superstructure_Grey` | `#8f928d` | 0.86 | 0.14 | steel |
| `M_Steel_Superstructure_Ocean` | `#677a78` | 0.68 | 0.16 | steel |
| `M_Steel_Deck_OxideGreen` | `#3f5146` | 0.87 | 0.18 | steel |
| `M_Steel_Deck_Dark` | `#2e3133` | 0.85 | 0.28 | steel |
| `M_Steel_Deck_OceanSilt` | `#384b44` | 0.72 | 0.18 | steel |
| `M_Funnel_Crimson` | `#7c2b26` | 0.82 | 0.16 | steel |
| `M_Funnel_Ochre` | `#9e7430` | 0.76 | 0.18 | steel |
| `M_Funnel_Cap_Black` | `#1b1d1f` | 0.86 | 0.28 | steel |
| `M_Container_TealFaded` | `#3a6266` | 0.84 | 0.22 | steel |
| `M_Container_OchreFaded` | `#966b38` | 0.85 | 0.20 | steel |
| `M_Container_MaroonFaded` | `#63302f` | 0.86 | 0.22 | steel |
| `M_Trawler_FadedBlue` | `#3b586e` | 0.86 | 0.22 | steel |
| `M_Lifeboat_SafetyOrange` | `#a84c2b` | 0.80 | 0.08 | steel |
| `M_Oak_Weathered` | `#6a523c` | 0.92 | 0.00 | wood |
| `M_Oak_SunBleached` | `#8f7d67` | 0.94 | 0.00 | wood |
| `M_Oak_DarkTarred` | `#3e2f23` | 0.90 | 0.00 | wood |
| `M_Oak_RibFrame` | `#574230` | 0.92 | 0.00 | wood |
| `M_Oak_SplinterEdge` | `#a38765` | 0.95 | 0.00 | wood |
| `M_Oak_Deck_Mid` | `#7f6c56` | 0.93 | 0.00 | wood |
| `M_Oak_Trim_Ochre` | `#9c783f` | 0.86 | 0.08 | wood |
| `M_Oak_Waterlogged_Dark` | `#473d32` | 0.58 | 0.02 | wood |
| `M_Oak_Waterlogged_Mid` | `#5f5141` | 0.62 | 0.02 | wood |
| `M_Oak_Waterlogged_Moss` | `#4e5f47` | 0.68 | 0.00 | wood |
| `M_Oak_Waterlogged_Rib` | `#524436` | 0.60 | 0.02 | wood |
| `M_Oak_Waterlogged_Trim` | `#7d6e4c` | 0.64 | 0.06 | wood |
| `M_Timber_MastPine` | `#7a644b` | 0.90 | 0.00 | wood |
| `M_Timber_MastPine_Wet` | `#3a342c` | 0.62 | 0.02 | wood |
| `M_Wood_Barrel` | `#624833` | 0.90 | 0.00 | wood |
| `M_Wood_CarriageRed` | `#5c2c24` | 0.90 | 0.00 | wood |
| `M_Iron_CastDark` | `#26282a` | 0.72 | 0.68 | metal |
| `M_Iron_ForgedRusted` | `#462c22` | 0.86 | 0.36 | metal |
| `M_Steel_WireCable` | `#2d3033` | 0.68 | 0.58 | metal |
| `M_Bronze_Propeller` | `#7d683f` | 0.44 | 0.82 | metal |
| `M_Brass_Tarnished` | `#8f7744` | 0.48 | 0.78 | metal |
| `M_Bronze_Verdigris` | `#497367` | 0.64 | 0.48 | metal |
| `M_Glass_WindowDark` | `#11191e` | 0.14 | 0.18 | misc |
| `M_Interior_DarkVoid` | `#141110` | 0.98 | 0.00 | misc |
| `M_Rubber_Fender` | `#1f2022` | 0.90 | 0.04 | misc |
| `M_Rope_Hemp` | `#8c7858` | 0.96 | 0.00 | fabric |
| `M_Rope_TarredStanding` | `#3f3428` | 0.94 | 0.00 | fabric |
| `M_Rope_BleachedRunning` | `#ab9875` | 0.96 | 0.00 | fabric |
| `M_Rope_Hemp_Wet` | `#4e4739` | 0.76 | 0.00 | fabric |
| `M_Rope_Tarred_Wet` | `#28241e` | 0.74 | 0.00 | fabric |
| `M_Fabric_SailCanvas` | `#c2b398` | 0.95 | 0.00 | fabric |
| `M_Fabric_SailCrimson` | `#7c382c` | 0.94 | 0.00 | fabric |
| `M_Fabric_SailCanvas_Wet` | `#5c665f` | 0.78 | 0.00 | fabric |
| `M_Wood_CaravelOchreRed` | `#6e3929` | 0.90 | 0.00 | wood |
| `M_Wood_LongshipTarred` | `#31271f` | 0.88 | 0.02 | wood |
| `M_Wood_NorseShieldBlue` | `#395264` | 0.88 | 0.02 | wood |
| `M_Wood_NorseShieldOchre` | `#916e34` | 0.88 | 0.02 | wood |
| `M_Steel_NavyGrey` | `#58626b` | 0.78 | 0.28 | steel |
| `M_Steel_NavyDark` | `#3e464d` | 0.80 | 0.30 | steel |
| `M_Steel_NavyOcean` | `#41585e` | 0.62 | 0.28 | steel |
| `M_Steel_TankerMaroon` | `#5c2e2b` | 0.80 | 0.26 | steel |
| `M_Steel_TankerCharcoal` | `#2c2f33` | 0.82 | 0.28 | steel |
| `M_Steel_SubmarineHull` | `#2c3338` | 0.72 | 0.38 | steel |
| `M_Steel_SubmarineOcean` | `#2d4348` | 0.58 | 0.34 | steel |
| `M_Steel_SubmarineDeck` | `#3e464d` | 0.80 | 0.30 | steel |
| `M_Steel_IcebreakerOrange` | `#b84a27` | 0.72 | 0.24 | steel |
| `M_Steel_IcebreakerOcean` | `#6b3e33` | 0.62 | 0.22 | steel |
| `M_Steel_LinerNavy` | `#232c38` | 0.72 | 0.28 | steel |
| `M_Steel_HelideckGreen` | `#3e5447` | 0.86 | 0.14 | steel |
| `M_Paint_HelideckYellow` | `#cfa43a` | 0.82 | 0.04 | steel |
| `M_Wood_JunkVermilion` | `#8c3124` | 0.86 | 0.02 | wood |
| `M_Paint_JunkGold` | `#b89242` | 0.68 | 0.28 | wood |
| `M_Metal_TriremeBronze` | `#91703b` | 0.42 | 0.78 | metal |
| `M_Glass_NavGreen` | `#2f8252` | 0.30 | 0.10 | misc |
| `M_Paint_LifebuoyOrange` | `#c94c24` | 0.68 | 0.02 | misc |
| `M_Composite_RadomeWhite` | `#d4cfc4` | 0.56 | 0.04 | misc |
| `M_Breakable_RustedGrate` | `#7a5233` | 0.88 | 0.32 | steel |
| `M_Breakable_CrackedPlanks` | `#9e7c54` | 0.94 | 0.00 | wood |
| `M_Desert_SandDune` | `#c8a374` | 0.95 | 0.00 | desert |
| `M_Desert_SandDrift` | `#c8a374` | 0.95 | 0.00 | desert |
| `M_Desert_SaltCrust` | `#b8a287` | 0.92 | 0.00 | desert |
| `M_Desert_Sandstone_Warm` | `#8f6948` | 0.94 | 0.00 | desert |
| `M_Desert_Sandstone_Dark` | `#634733` | 0.95 | 0.00 | desert |
| `M_Desert_DeadScrub` | `#5f5140` | 0.96 | 0.00 | desert |
| `M_Ocean_SeabedSilt` | `#6e7f7c` | 0.94 | 0.00 | ocean |
| `M_Ocean_SiltDrift` | `#6e7f7c` | 0.94 | 0.00 | ocean |
| `M_Ocean_Rock_Basalt` | `#2e3c42` | 0.88 | 0.04 | ocean |
| `M_Ocean_Rock_Limestone` | `#4c5f5c` | 0.90 | 0.00 | ocean |
| `M_Ocean_Rock_AlgaeCap` | `#3c5244` | 0.92 | 0.00 | ocean |
| `M_Coral_Staghorn` | `#b86e54` | 0.84 | 0.00 | coral |
| `M_Coral_StaghornPale` | `#cfa284` | 0.86 | 0.00 | coral |
| `M_Coral_TableSage` | `#7c9468` | 0.85 | 0.00 | coral |
| `M_Coral_BrainOchre` | `#ad9456` | 0.88 | 0.00 | coral |
| `M_Coral_SeaFan` | `#9e5960` | 0.84 | 0.00 | coral |
| `M_Marine_TubeSponge` | `#bf8e42` | 0.82 | 0.00 | coral |
| `M_Marine_Kelp` | `#344f38` | 0.66 | 0.00 | coral |
| `M_Marine_Barnacle` | `#8a8e84` | 0.90 | 0.00 | coral |
| `M_Marine_AlgaeEncrust` | `#364d3c` | 0.86 | 0.00 | coral |
| `M_Marine_FishSilver` | `#8ea8b0` | 0.36 | 0.42 | coral |
| `M_Marine_FishAmber` | `#b08b4f` | 0.42 | 0.25 | coral |
| `M_Studio_Floor` | `#252a30` | 0.88 | 0.08 | misc |
| `M_Studio_Ring` | `#3d454e` | 0.65 | 0.35 | misc |
