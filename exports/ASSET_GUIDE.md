# Frontier Shipwreck & Crashed Aircraft Assets — AAA Import Guide

All scenes, hero vessels, and crashed aircraft (WW1, WW2, Commercial, Current Military) are exported in **binary glTF 2.0 (`.glb`)** using **1 unit = 1 meter**, **right-handed Y-up**, clean node hierarchies, **seed-driven procedural damage** (exported with `--damage-seed 42 --severity 0.62`), and **100% pure flat solid-color PBR materials** (zero bitmap textures, zero AI-generated images).

## Exported Files (28 GLBs · 115.83 MB)

| File | Size | Triangles | Flat Materials |
| :--- | ---: | ---: | ---: |
| `desert_shipwreck_scene.glb` | 19.52 MB | 646,507 | 69 |
| `ocean_shipwreck_scene.glb` | 23.97 MB | 864,917 | 62 |
| `modern_freighter_desert.glb` | 2.41 MB | 78,045 | 29 |
| `modern_freighter_ocean.glb` | 2.62 MB | 90,938 | 37 |
| `modern_tanker_desert.glb` | 0.81 MB | 26,442 | 26 |
| `modern_corvette_desert.glb` | 0.74 MB | 24,102 | 23 |
| `modern_submarine_desert.glb` | 0.36 MB | 12,712 | 19 |
| `modern_icebreaker_desert.glb` | 0.89 MB | 27,994 | 25 |
| `modern_liner_desert.glb` | 1.15 MB | 37,156 | 24 |
| `old_galleon_desert.glb` | 4.36 MB | 125,372 | 21 |
| `old_galleon_ocean.glb` | 5.09 MB | 157,448 | 22 |
| `old_caravel_desert.glb` | 1.48 MB | 47,887 | 20 |
| `old_brigantine_desert.glb` | 1.85 MB | 64,634 | 23 |
| `old_longship_desert.glb` | 0.86 MB | 21,809 | 21 |
| `old_junk_desert.glb` | 1.27 MB | 37,887 | 22 |
| `old_trireme_desert.glb` | 0.77 MB | 20,588 | 19 |
| `plane_desert_scene.glb` | 10.37 MB | 463,397 | 53 |
| `plane_jungle_scene.glb` | 7.53 MB | 331,913 | 54 |
| `plane_arctic_scene.glb` | 8.49 MB | 383,372 | 51 |
| `plane_city_scene.glb` | 7.85 MB | 295,081 | 52 |
| `aircraft_ww1_biplane_desert.glb` | 0.76 MB | 35,784 | 20 |
| `aircraft_ww1_bomber_jungle.glb` | 0.99 MB | 48,438 | 23 |
| `aircraft_ww2_fighter_desert.glb` | 1.04 MB | 51,277 | 27 |
| `aircraft_ww2_c47_desert.glb` | 1.87 MB | 81,620 | 28 |
| `aircraft_airliner_jet_desert.glb` | 2.64 MB | 104,392 | 30 |
| `aircraft_turboprop_desert.glb` | 2.23 MB | 95,520 | 32 |
| `aircraft_stealth_jet_city.glb` | 0.92 MB | 45,980 | 24 |
| `aircraft_military_cargo_arctic.glb` | 2.98 MB | 133,436 | 29 |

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

## Flat PBR Material Slots (182)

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
| `M_Air_AirlineWhite` | `#dcd9d0` | 0.48 | 0.14 | aircraft |
| `M_Air_AirlineCreamDirty` | `#bfb7a4` | 0.72 | 0.10 | aircraft |
| `M_Air_AirlineSoot` | `#6b6a67` | 0.88 | 0.12 | aircraft |
| `M_Air_AluminumBare` | `#b4bcc2` | 0.36 | 0.76 | aircraft |
| `M_Air_AluminumOxidized` | `#848b90` | 0.62 | 0.56 | aircraft |
| `M_Air_ZincChromateRib` | `#7d8a52` | 0.68 | 0.32 | aircraft |
| `M_Air_InteriorFrameDark` | `#3b4044` | 0.78 | 0.42 | aircraft |
| `M_Air_CamoOlive` | `#6e7242` | 0.76 | 0.14 | aircraft |
| `M_Air_CamoOliveDark` | `#474c2c` | 0.82 | 0.12 | aircraft |
| `M_Air_CamoOchre` | `#b27b43` | 0.78 | 0.10 | aircraft |
| `M_Air_WW1Linen` | `#cbb990` | 0.90 | 0.00 | aircraft |
| `M_Air_WW1LinenAged` | `#8f7b54` | 0.94 | 0.00 | aircraft |
| `M_Air_LiveryCrimson` | `#9e2e2b` | 0.52 | 0.16 | aircraft |
| `M_Air_LiveryNavy` | `#243c5a` | 0.52 | 0.18 | aircraft |
| `M_Air_LiveryTeal` | `#2c686e` | 0.54 | 0.16 | aircraft |
| `M_Air_RoundelRed` | `#a82a26` | 0.68 | 0.06 | aircraft |
| `M_Air_RoundelBlue` | `#233b6b` | 0.68 | 0.06 | aircraft |
| `M_Air_StealthGrey` | `#565d64` | 0.58 | 0.34 | aircraft |
| `M_Air_StealthCharcoal` | `#393f46` | 0.64 | 0.38 | aircraft |
| `M_Air_TacticalCargoGrey` | `#6b757e` | 0.66 | 0.24 | aircraft |
| `M_Air_RadomeFiberglass` | `#9c8b68` | 0.78 | 0.06 | aircraft |
| `M_Air_CanopyGoldTint` | `#6e5a28` | 0.16 | 0.62 | aircraft |
| `M_Air_PropellerBlack` | `#222426` | 0.46 | 0.34 | aircraft |
| `M_Air_PropTipYellow` | `#d9b126` | 0.48 | 0.12 | aircraft |
| `M_Air_ExhaustTitanium` | `#4c433e` | 0.42 | 0.72 | aircraft |
| `M_Air_CabinSeatBlue` | `#2f455e` | 0.88 | 0.00 | aircraft |
| `M_Air_ScorchBlack` | `#1c1a19` | 0.96 | 0.04 | aircraft |
| `M_Air_SpruceSpar` | `#8f6236` | 0.78 | 0.00 | aircraft |
| `M_Air_AluminumPolished` | `#d0d7dc` | 0.18 | 0.90 | aircraft |
| `M_Air_SkinPanelAlt` | `#ccc8bc` | 0.56 | 0.18 | aircraft |
| `M_Air_PanelSeam` | `#585c60` | 0.80 | 0.34 | aircraft |
| `M_Air_WoodMahogany` | `#6e391b` | 0.34 | 0.04 | aircraft |
| `M_Air_CockpitLeather` | `#4a2b18` | 0.74 | 0.00 | aircraft |
| `M_Air_CopperRadiator` | `#9e6b3b` | 0.36 | 0.82 | aircraft |
| `M_Air_Gunmetal` | `#26292d` | 0.40 | 0.78 | aircraft |
| `M_Air_CockpitGlass` | `#0b141c` | 0.22 | 0.22 | aircraft |
| `M_Air_CockpitDash` | `#181a1d` | 0.90 | 0.14 | aircraft |
| `M_Air_RubberGasket` | `#1b1d20` | 0.88 | 0.04 | aircraft |
| `M_Air_CabinWindowShade` | `#c4bfb3` | 0.84 | 0.02 | aircraft |
| `M_Air_TireTreadGroove` | `#101214` | 0.98 | 0.02 | aircraft |
| `M_Air_CabinInsulation` | `#a8935c` | 0.92 | 0.00 | aircraft |
| `M_Air_TitaniumNozzle` | `#696763` | 0.34 | 0.82 | aircraft |
| `M_Air_StealthRAMEdge` | `#7e868d` | 0.50 | 0.28 | aircraft |
| `M_Air_DeIceBoot` | `#232528` | 0.74 | 0.06 | aircraft |
| `M_Air_BeaconRed` | `#cc241f` | 0.18 | 0.12 | aircraft |
| `M_Air_LandingLight` | `#f2eee2` | 0.14 | 0.45 | aircraft |
| `M_Jungle_MudBank` | `#4f4331` | 0.86 | 0.02 | foliage |
| `M_Jungle_MossGround` | `#3f592c` | 0.94 | 0.00 | foliage |
| `M_Jungle_CanopyDark` | `#25421f` | 0.84 | 0.00 | foliage |
| `M_Jungle_CanopyMid` | `#3d6b29` | 0.78 | 0.00 | foliage |
| `M_Jungle_FernBright` | `#5c8c32` | 0.74 | 0.00 | foliage |
| `M_Jungle_TreeBark` | `#4a3a2b` | 0.94 | 0.00 | foliage |
| `M_Jungle_Vine` | `#365224` | 0.90 | 0.00 | foliage |
| `M_Jungle_RiverWater` | `#2a3d31` | 0.14 | 0.22 | foliage |
| `M_Jungle_Limestone` | `#616358` | 0.88 | 0.02 | foliage |
| `M_Desert_DryGrass` | `#7a7838` | 0.90 | 0.00 | foliage |
| `M_Arctic_Snow` | `#c8d6e3` | 0.86 | 0.02 | arctic |
| `M_Arctic_SnowPack` | `#9ab0c7` | 0.82 | 0.04 | arctic |
| `M_Arctic_GlacierIce` | `#6b92ad` | 0.24 | 0.12 | arctic |
| `M_Arctic_Basalt` | `#3f4954` | 0.88 | 0.04 | arctic |
| `M_Arctic_RunwayAsphalt` | `#464e56` | 0.90 | 0.02 | arctic |
| `M_Arctic_HangarSteel` | `#68737d` | 0.68 | 0.36 | arctic |
| `M_FX_EmberGlow` | `#ff8a2b` | 0.35 | 0.00 | misc |
| `M_Safety_ConeOrange` | `#d9531e` | 0.56 | 0.04 | urban |
| `M_City_Asphalt` | `#33373c` | 0.92 | 0.02 | urban |
| `M_City_Concrete` | `#787b7e` | 0.88 | 0.02 | urban |
| `M_City_ConcreteWeathered` | `#53575b` | 0.92 | 0.02 | urban |
| `M_City_LimestoneFacade` | `#9c9688` | 0.84 | 0.02 | urban |
| `M_City_BrickDark` | `#6c493e` | 0.90 | 0.02 | urban |
| `M_City_TowerGlass` | `#2b3a44` | 0.22 | 0.38 | urban |
| `M_City_CrosswalkWhite` | `#c4c2ba` | 0.88 | 0.00 | urban |
| `M_City_LaneYellow` | `#b59436` | 0.88 | 0.00 | urban |
| `M_City_SignNavy` | `#1f2e3d` | 0.62 | 0.22 | urban |
| `M_City_CarBurnt` | `#3b322d` | 0.86 | 0.28 | urban |
