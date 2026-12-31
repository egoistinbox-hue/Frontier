# Experimental

Requested prototypes, experimental HTML, scripts, styles, assets, and launchers belong together here.
Do not place reusable production code or permanent validation reports here.
Review launcher and asset references before relocating anything.

## Current contents

- `AncientChineseTown/`, `ProceduralSwampTerrain/`: extracted standalone demos (`ba2774d`).
- `Research/LevelLoading/`: level-loading research HTML & analysis (`ba2774d`).
- `Research/LoadingPerfBench/`: C++20 loading performance micro-benchmarks & JSON outputs backing `Docs/LobbyLoadingWorldSwitchingPerfReport.md`.
- `Research/ModularWorldEnvMicroTest/`: modular world environment micro-test notes.
- Existing staged prototypes: `Breakpoint/`, `CaveForge/`, `Levels/` (legacy `AshfallII/`, `Planes/`, `Remastered20/`), `Plants/`, `SurfelGiStudio/`, `Vehicles/`. *(Older `PixelReserve/` and `Customizable3DCoinInterface/` wallets were removed; selected wallet archives + `PixelCoinVaultCardReference/` live in `Wallet/`.)*
- **Terrain Studio editors:**
  - `TerrainStudio/` (https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/TerrainStudio) — **Terrain Studio v1** from `eosclient0001-rgb/Frontier` @ `5079e13374` (`2026-11-25`, https://github.com/eosclient0001-rgb/Frontier/commit/5079e133744eef7bb3a8bd22cab148d1fc4e3325): procedural 3D rock, cliff, arch, seasonal climate, and sparse SDF dual-contouring studio (Vite + Three.js).
  - `TerrainWorldEditor/` (https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/TerrainWorldEditor) — **Terrain Studio v2** (*SDF Terrain Studio — Frontier Experimental Remastered*) from `unassignedinbox/Frontier` @ `arena/651fefb1-frontier` (`e3256c5`, `2026-12-08`, https://github.com/unassignedinbox/Frontier/tree/arena%2F651fefb1-frontier/Experimental/TerrainWorldEditor): infinite 2D sparse-tile mask, multi-terrain 3D ocean, directional wind erosion, and 3D spline gizmo studio.
  - `SdfSculptEditor/` (https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/SdfSculptEditor) — companion sibling app from `unassignedinbox/Frontier` @ `arena/651fefb1-frontier` (`e3256c5`, https://github.com/unassignedinbox/Frontier/tree/arena%2F651fefb1-frontier/Experimental/SdfSculptEditor); provides the shared `SdfSculptEditor.css`, DM Sans / Font Awesome fonts, and `3D Clay Studio` link imported by `TerrainWorldEditor/`.
- **`Greybox/`** — standalone higher-quality greybox / level-design prototypes added 2026-12-24 (kept separate from `Levels/`):
  - `01_BisonStampede/` (`develop-bison-stampede-level (1).zip`, `c4f551e`) — **authoritative vehicle physics prototype** & Bison Stampede playable level.
  - `02_LeviathanRun/` (`upgrade-procedural-leviathan-mechanics.zip`, `e5286fd`) — Leviathan Run prototype (6 species).
  - `03_LeviathanSpecimens/` (`upgrade-procedural-leviathan-mechanics (1).zip`, `1d0819d`) — **best Leviathan specimens** (8 species); neck fix, texture removal, Bloom Stalker giant-flower ambush concept.
  - `04_LeviathanCentipedeSnakes/` (`upgrade-procedural-leviathan-system (1).zip`, `8821c78`) — **best centipede movement** (no flying) & more natural **forest snakes** (longer/more realistic).
  - `05_LeviathanBodiesMechanisms/` (`upgrade-procedural-leviathan-mechanics (2).zip`, `4503cba`) — **best centipede body & overall bodies** (`tricone`, `centipede`, `lotus` reusable across seeds) + sophisticated mechanisms.
  - `06_BisonStampedeV2/` (`redesign-bison-stampede-level.zip`, `d38bcb7`) — **better bison animations & stampede audio** (`01_BisonStampede/` remains authoritative for vehicle physics).
  - `ProjectZeroEditor/` (`eosclient0001-rgb/Frontier@5da60bb2`) — **authoritative black / dark minimal charcoal UI** (Outliner + Viewport + Inspector, with `Images/ProjectZeroEditorOverview.png`).
  - `07_MotionLabBacklog/` (`egoistm1inbox/Frontier@068a70bb`) — **backlog (not yet added)**: relative creature object/asset & mechanism files (Crab Bot, T-Rex, Eagle, Hippo, Snake/Viper, Mosquito Swarm, Shark Pack, baseline Bison/Leviathan).
