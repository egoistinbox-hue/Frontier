# Authoritative Specification — Unified Greybox Demo

> **Status: AUTHORITATIVE.** Read this document and each prototype folder's `README.md` before building the unified demo from [`Experimental/Greybox/`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox). Do **not** repeat known errors documented in the source folders.
>
> - **Branch**: [`https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier)
> - **Greybox folder**: [`https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox)

---

## 1. Unified Demo & Level Structure

- Combine all **6 prototypes** in [`Experimental/Greybox/`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox) into **one unified playable demo**.
- Levels are **discrete, distinct locations reached through portals** — **not laps**.
- Architecture should be extensible toward infinite procedural levels later, using **discrete handcrafted/selectable locations** now so each mechanism can be tested reliably.
- Each location showcases its own unique biome, mechanics, and species/creatures.
- Vehicles and environments may be reused or recreated, **except where an authoritative source is designated below**.

## 2. Authoritative Prototype Sources & Mandatory Fixes

| Folder | Authoritative Role | Mandatory Fixes / Constraints |
| :--- | :--- | :--- |
| [`01_BisonStampede/`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox/01_BisonStampede) | **Authoritative vehicle physics** ([`vehicle.ts`](https://github.com/SultanAladin/Frontier/blob/arena%2F3b48aa68-frontier/Experimental/Greybox/01_BisonStampede/src/game/vehicle/vehicle.ts): four-strut ray-cast rigid body, friction-budget tyres, spin-out response) + Bison Stampede gameplay (flank/with/against, breakaway charges, destruction, dust, ground vibrations). | Keep these vehicle physics authoritative for prototyping. |
| [`02_LeviathanRun/`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox/02_LeviathanRun) | Utility AI, occupancy maps, Thompson-sampling bandit, and hard non-intersecting spine clearance ([`leviathan.ts`](https://github.com/SultanAladin/Frontier/blob/arena%2F3b48aa68-frontier/Experimental/Greybox/02_LeviathanRun/src/sim/leviathan.ts)). | Preserve hard body clearance so segments do not overlap. |
| [`03_LeviathanSpecimens/`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox/03_LeviathanSpecimens) | **Best creature specimens** (8 species in [`species.ts`](https://github.com/SultanAladin/Frontier/blob/arena%2F3b48aa68-frontier/Experimental/Greybox/03_LeviathanSpecimens/src/game/creatures/species.ts)). | **Fix the creature/leviathan necks.** **Remove/replace all old textures** from this demo — do not carry them forward. **Bloom Stalker (`bloom`)**: disguise as **realistic, cinematic-grade giant flowers** (roses, layered petals, varied blooms) blended into matching giant flora so unsuspecting players barely notice before it strikes. |
| [`04_LeviathanCentipedeSnakes/`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox/04_LeviathanCentipedeSnakes) | **Best centipede movement** (`scolopendra`) and **more natural snake behaviour**. | **Centipedes must NOT fly in the air** (jumping is allowed, sustained flight is not). Place snakes in a **forest location**; **make snakes longer and much more realistic** (anatomy, proportions, locomotion, behaviour). |
| [`05_LeviathanBodiesMechanisms/`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox/05_LeviathanBodiesMechanisms) | **Best centipede body & overall bodies** (7 species) + sophisticated mechanisms (`encircle`, `vacuum`, `breach`, `coil`, `constrict`, `roar`, `echo`, `sprint`, `shroud`). | Reuse designs such as **`tricone`**, **`centipede`**, and **`lotus`** across different seeds. |
| [`06_BisonStampedeV2/`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox/06_BisonStampedeV2) | **Best bison animations** ([`src/bison/`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox/06_BisonStampedeV2/src/bison)) and **stampede audio** ([`audio.ts`](https://github.com/SultanAladin/Frontier/blob/arena%2F3b48aa68-frontier/Experimental/Greybox/06_BisonStampedeV2/src/game/audio.ts)). | Use alongside [`01_BisonStampede/`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox/01_BisonStampede)'s authoritative vehicle physics. |

## 3. Rendering Constraints

- **NO BLOOM in renders.** Do **not** add a bloom post-processing pass, emissive glow wash, or bloom shaders anywhere in the demo.
- Keep lighting, materials, and atmosphere clean, grounded, and readable without bloom.

## 4. UI & Editor Layout (Authoritative — Project Zero Editor)

- **Use [`ProjectZeroEditor/`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox/ProjectZeroEditor)** (copied from [`https://github.com/eosclient0001-rgb/Frontier/tree/arena%2Fd929ef36-frontier/Experimental/ProjectZeroEditor`](https://github.com/eosclient0001-rgb/Frontier/tree/arena%2Fd929ef36-frontier/Experimental/ProjectZeroEditor)) as the **authoritative UI shell, layout, and styling reference**.
  - Stylesheet: [`Editor.css`](https://github.com/SultanAladin/Frontier/blob/arena%2F3b48aa68-frontier/Experimental/Greybox/ProjectZeroEditor/Editor.css)
  - Visual reference render: [`ProjectZeroEditorOverview.png`](https://github.com/SultanAladin/Frontier/blob/arena%2F3b48aa68-frontier/Experimental/Greybox/ProjectZeroEditor/Images/ProjectZeroEditorOverview.png)
- **Theme: black / dark minimal charcoal** (verbatim tokens from `Editor.css`):
  - Shell / canvas background: **`#090909`**
  - Card surfaces: **`#161616`–`#181818`**, `16px` radius, hairline border **`1px solid #ffffff0d`**
  - Inputs / numeric pills: **`#000000`**
  - Buttons / slider tracks: **`#222222`** (hover `#2e2e2e`, active `#383838`), slider filled `#454545`, unfilled `#242424`, thumb `#e0e0e0`
  - Text: **`#f0f0f0`**, muted **`#8a8f98` / `#919191`**, font **`DM Sans`** (`13px`, weight `300`)
- **Do NOT clutter the UI.** Keep the viewport clean, minimal, and focused on testing the scene and mechanics.
- **Three-region layout**:
  - **Left panel — Outliner** (scene/demo hierarchy):
    - **Levels** — list of all discrete portal locations; selecting a level exposes its controls and properties in the Inspector plus a **switch to load/jump directly to that level**.
    - **Players** — player vehicle(s)/character(s).
    - **Creatures** — species instances and groups (bison, centipedes, forest snakes, Bloom Stalkers, leviathans, etc.).
    - **Other Elements** — portals, props, destructibles, environment, audio, and FX systems.
  - **Center — Live Viewport** (uncluttered, no bloom).
  - **Right panel — Inspector** (properties for the currently selected Outliner item):
    - **Level selected**: location-specific controls, parameters, mechanics toggles, seed/environment settings, and a **Switch to Level** action.
    - **Player selected**: authoritative vehicle physics parameters, controls, and state.
    - **Creature selected**: creature-specific properties including **difficulty**, **size**, count/density (where applicable), behaviour/aggression, and seed/variant.
    - **Other element selected**: only the properties relevant to that element.

## 5. Debug Views

- Include **toggleable debug views** (off by default so the live viewport stays uncluttered) so developers can inspect what is happening under the hood:
  - **AI & Navigation**: utility scores, target/state labels, occupancy probability grids, and steering arcs.
  - **Clearance & Physics**: hard non-intersecting spine clearance radii, collision shapes/bounds, contact points, and authoritative four-strut suspension/tyre forces & spin-out budget.
  - **Grounding / Movement**: contact state for centipedes (verifying jumping only, no flight) and hooves/serpent ground contact.
  - **Animation & Rigging**: skeleton/bone overlay, joint angles, and footfall/contact state.
  - **Disguise & Ambush**: Bloom Stalker reveal/trigger radii and disguised-vs-revealed state.
  - **Performance & Rendering**: frame time, draw calls, triangle counts, LOD tiers, and active level/entity stats.
- Expose debug-view toggles cleanly (e.g. inside the Inspector or a compact collapsible debug section) without cluttering the dark-theme viewport.

## 6. Future Mechanisms Backlog (Not Yet Added)

- **Upstream demo link**: [`https://github.com/egoistm1inbox/Frontier/tree/arena%2F9e11a5e4-frontier`](https://github.com/egoistm1inbox/Frontier/tree/arena%2F9e11a5e4-frontier)
- **Copied creature object & mechanism files**: [`https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox/07_MotionLabBacklog`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Experimental/Greybox/07_MotionLabBacklog) (Crab Bot, T-Rex, Eagle, Hippo, Snake/Viper, Mosquito Swarm, Shark Pack, and baseline Bison/Leviathan assets).
- **Full local mirror**: [`https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Exhibits/MotionLab`](https://github.com/SultanAladin/Frontier/tree/arena%2F3b48aa68-frontier/Exhibits/MotionLab)
- Do **not** assume these are required in the initial unified demo pass — they are queued for future locations/mechanisms.
