# Frontier — Procedural 3D Shipwreck Graveyards (v3)

High-detail, **100% procedural** 3D shipwreck environments and standalone hero vessels built with **Three.js, React, TypeScript, and Vite**, sharing one deterministic geometry engine with a Node CLI binary **glTF 2.0 (`.glb`)** exporter for **Unreal Engine 5, Unity, Godot, and Blender**.

- **Zero textures / zero AI images** — every surface uses flat solid-color `MeshStandardMaterial` PBR presets (verified with a 0-texture export assertion).
- **13 ships per graveyard** (6 old wooden sailing/oared vessels + 6 modern steel vessels + 1 auxiliary trawler/tug, plus scattered small boats, debris, terrain, and biome flora/fauna).
- **Seed-driven procedural hull damage** (`src/scene/damage.ts`) — multi-octave warped SDF breaches, contour-anchored 3D outward-curled torn-steel petals, and tunable seed & breach severity (`0.25–1.0`).
- **Raceable through-hull tunnels & breakable deck gaps** (`src/scene/raceTrack.ts`) — every hero ship has a guaranteed unobstructed port-to-starboard drive-through breach tunnel (internal ribs/bulkheads/ring-frames carved clear, flush interior floor slab) plus a named `Breakable_DeckGap_<id>` node filled with pre-fractured smashable planks, grates, or skylight glass.
- **Exact inextensible catenary rigging & 3D knotwork** (`src/scene/rigging.ts`) — bisection-solved tilted-gravity catenary lines with floor-contact projection, clove hitches, bowlines, coils, belaying-pin figure-eights, ratlines, and live wind/current sway.

---

## Fleet (12 Hero Classes + 1 Auxiliary)

### Old Vessels (6)
| Class | Length | Highlights |
| --- | ---: | --- |
| **Galleon / Frigate** | 34 m | 3-masted, ornate stern gallery & lanterns, cannon broadside, intact & split-hull variants, catenary rigging |
| **Caravel** | 23 m | Lateen-rigged striped sails, stepped poop deck, belaying-pin rails |
| **Brigantine** | 28 m | Square-fore / gaff-main rig, bowsprit netting, deck capstan & cargo grating |
| **Viking Longship** | 22 m | Clinker-styled dragon/serpent prow, striped square sail, shield row |
| **Chinese Junk** *(v3)* | 29 m | High upturned stern gallery & golden lanterns, twin bow eyes, 3 curved bamboo-battened lug sails with euphroe sheetlets, breakable cargo hatch |
| **Roman Trireme** *(v3)* | 27 m | Triple-bladed bronze battering ram, recurved multi-plume aphlaston stern, bow ophthalmos eye, oared flanks & fighting catwalk |

### Modern Vessels (6 Hero + 1 Aux)
| Class | Length | Highlights |
| --- | ---: | --- |
| **Cargo Freighter** | 56 m | Kingpost derricks, stepped bridge wings, SATCOM radomes, windlass, lifebuoys, Hold #2 tunnel & breakable hatch (split & intact) |
| **Oil Tanker** | 46 m | Bulbous bow, twin white deck tanks, pipe manifold & breakable catwalk grate, fire monitors, cowl vents, davit lifeboats |
| **Naval Corvette** | 44 m | Twin main turrets, twin wing-tub AA autocannons, dual raked louvered funnels, torpedo tubes, breakable deck grate |
| **Submarine** | 36 m | Teardrop pressure hull with cleared internal ring-frames, conning tower & masts, breakable casing hatch |
| **Polar Icebreaker** *(v3)* | 48 m | Spoon bow, knuckle-boom crane, high-visibility orange/cream superstructure, twin funnels & radomes, aft helideck with breakable center grate |
| **Ocean Liner** *(v3)* | 54 m | Navy/gold/white hull, 3 cascading promenade decks, 6 gravity-davit lifeboats, twin red-and-black funnels, grand aft staircases & breakable glass atrium skylight |
| **Trawler / Tug** *(aux)* | 15.2 m | Supporting harbor wreck & scattered small skiffs |

---

## Controls & Viewer Shortcuts

| Input | Action |
| --- | --- |
| Left-drag / Right-drag / Scroll | Orbit / Pan / Zoom |
| `W A S D` + `Q E` | Fly / Elevate camera (`Shift` to sprint) |
| `1` – `9` | Jump to camera preset |
| `P` | Toggle **Race Path** spline ribbon & portal archway overlay (off by default, never exported) |
| `F` | Toggle **Drive Test** follow-camera riding smoothly through all 12 tunnels |
| `B` | **Break / Restore Gaps** — blast & tumble every `Breakable_DeckGap_*` shard |
| `R` | Reset camera to active preset |
| `H` | Toggle HUD overlay |

The **Procedural Damage** panel lets you pick or reroll the damage `seed` and adjust **Breach Severity** (`0.25–1.0`, default `0.62`) live, regenerating every breach contour, curled-steel petal ring, and tunnel opening.

---

## Scripts

```bash
npm install        # install dependencies
npm run dev        # start live viewer on http://0.0.0.0:5173
npm run typecheck  # strict TypeScript check (src/)
npm run build      # production Vite bundle -> dist/
npm run export     # export all 16 GLBs + race_paths.json + ASSET_GUIDE.md -> exports/
```

CLI exporter flags (`scripts/export-glb.ts`):
- `--damage-seed=<n>` (default `42`)
- `--severity=<0.25..1.0>` (default `0.62`)
- `--dump-preview` (writes binary meshes + camera metadata for offline software inspection)
- `--no-glb` (skip writing `.glb` files when testing stats/previews)

---

## Exported Assets (`exports/`)

- `desert_shipwreck_scene.glb` & `ocean_shipwreck_scene.glb` — full 13-ship environments (`1 unit = 1 meter`, Y-up right-handed glTF 2.0, zero textures, atmospheric FX & race overlay excluded).
- **14 standalone ship `.glb`s** — desert & ocean / intact & split variants of the fleet, including `modern_icebreaker`, `modern_liner`, `old_junk`, and `old_trireme`.
- `exports/race_paths.json` — world-space spline waypoints, 12 drive-through tunnel portal transforms (`entry`, `center`, `exit`, `width`, `height`), and `Breakable_DeckGap_*` trigger AABBs for both scenes (plus standalone turntables).
- `exports/ASSET_GUIDE.md` — exact per-file triangle/vertex/material counts, bounding boxes, and engine import notes for UE5, Unity, Godot, and Blender.
