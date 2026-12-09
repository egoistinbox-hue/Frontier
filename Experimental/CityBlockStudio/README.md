# City Block Studio — war-damaged architecture generator + blast fracture lab

`Experimental/CityBlockStudio/` is the Frontier workspace for producing **post-war city buildings**.

It is deliberately split into the two stages the environment needs:

| Stage | What it produces | Where it lives |
| --- | --- | --- |
| **1 · Buildings** | A batch of distinct, fully detailed, already-damaged buildings (facade systems, storey tables, punched masonry with real openings, shopfront programmes, cornices, roof plant, interiors) | `Engine/BuildingGenerator.js`, `Engine/FacadeKit.js` |
| **2 · Fracture** | Per-building fragmentation into measured chunks and shards with per-piece mass, velocity, spin, flight arc and landing point, physical blast models, and export tables | `Engine/FractureEngine.js` |

Open `Experimental/CityBlockStudio/index.html` (or the `Experimental/index.html` launcher) through any
static server — the app is dependency-free apart from a locally vendored three.js build.

```
python3 -m http.server 8080     # from the repository root
# → http://localhost:8080/Experimental/CityBlockStudio/
```

---

## Why this is not "a cube with windows"

The procedural city generators that produce unconvincing buildings almost always fail at the same
three points. This studio fixes each one explicitly:

1. **The facade has no thickness.** Here the elevation is produced by `EmitMasonryBody`, which dices
   the wall into coursed rows and clips each row against every window, shopfront, louvre and blast
   crater. The surviving segments are extruded through the real wall thickness (`0.24–0.42 m`)
   between an outer skin and an inner skin, so a window is a *hole* you can look through and a blast
   is a *breach* with torn edges — not a decal. This is also what makes the fracture stage able to
   cut believable wall panels.
2. **One window archetype for every building.** There are eight facade systems, each with its own
   bay rhythm, window archetype, ornament family and ground-floor programme:
   `prewarMasonry`, `sashVictorian`, `decoSetback`, `midcenturyCurtain`, `brutalistConcrete`,
   `modernTower`, `warehouse`, `cornerShops` (see `FacadeStyleProfiles` in `Engine/FacadeKit.js`).
   Window units are built from reveals, frames, mullions, transoms, sills, lintels, arches,
   segmental soldier courses, chevron heads, spandrels and light shelves — per archetype.
3. **No ground-floor programme.** Ground floors here are a separate programme: stall risers,
   mullioned shop glazing, fascia signage with modelled letter blocks, recessed entrances, canvas
   awnings with valances and support arms, loading bays with slatted roller shutters, shutter boxes,
   guide rails, dock bumpers, personnel doors, Victorian panelled doors with fanlights and stoops,
   glazed office lobbies with bracketed entrance canopies, plus meters, condensers, standpipes and
   bollards.

Massing is also a vocabulary, not a box: `slab`, `chamfer`, `stepped` (Art-Deco setbacks),
`towerPodium` (with optional mechanical crown), `heritage` (mansard attic) and `warehouseZero` —
each generated per style so a Victorian terrace never becomes a podium tower.

## Building anatomy produced per building

```
shell      outer masonry skin, window openings (real holes), reveals, trims,
           quoins, pilasters, cornices, parapets, copings, balconies, fire escapes,
           downpipes, shopfronts, awnings, loading bays, floor bands
interior   inner wall skin, floor plates, core shaft + stair runs, column grid,
           severed columns, ceiling
roof       membrane deck, broken skylight craters, AC condensers with fan grilles,
           duct runs with flanges, stair bulkhead, lift overrun, water tank, mast
ground     sidewalk apron, joints, kerb, gutter, storm drain
```

Damage is authored, not random noise: `PlanDamage()` decides blast epicentres per elevation,
roof craters and a pancake-collapse band, then window states are drawn per floor
(`Intact / Shattered / Missing / Boarded / BlownOut`) with the probability weighted by height and
the damage profile. Blast craters use a ragged multi-harmonic edge so they never read as ellipses.

## Stage 2 — fracture

`FractureEngine.Fracture(builder, { PresetName, BlastPoints, ... })` returns fragments plus the
subdivided mesh they index into:

* **island decomposition** — welded union-find finds each authored element;
* **adaptive subdivision** — longest-edge + area bisection down to a 1.6 m edge limit;
* **surface Voronoi** — area-weighted seeds, biased toward blast epicentres, 3 relaxation passes in
  a spatial hash;
* **brittle shattering** — glass/metal islands inside the shatter radius break into shards;
* **measurement** — volume (per-material shell thickness), area, mass, density, material mix, zone;
* **blast response** — per-fragment velocity with overpressure falloff, size-dependent response,
  lift, spin, ballistic landing point and a sampled flight arc.

Presets: `artillery` · `aerialBomb` · `demolition` · `shear` · `shatter`.

## Export

* Building `.OBJ` with one `g`/`usemtl` group per material bucket (+ interior and roof companions)
* Building binary `.STL`
* Building `.GLB` (three.js materials, named nodes)
* Fracture `_fracture.json` (full fragment table) and `_fragments.csv` (rigid-body import table)
* Whole batch `.json` (enough to regenerate the batch elsewhere)

## Validation and proofs

```bash
node Experimental/CityBlockStudio/CityBlockValidation.mjs     # 14 checks
node Experimental/CityBlockStudio/RenderCityBlockProofs.mjs   # PNG proofs in ./Proofs
```

`CityBlockValidation.mjs` checks primitive winding, all eight facade styles, that masonry openings
are real glass-backed holes, batch diversity, architectural completeness, damage-state coverage,
determinism, island decomposition, fracture coverage (every triangle exactly once), per-fragment
physics sanity, preset divergence, subdivision integrity and export structure.

`RenderCityBlockProofs.mjs` renders the proofs in `Proofs/` through the **real** generator and
fracturer using the dependency-free CPU rasterizer (`Engine/SoftwareRenderer.mjs`), so the images
cannot drift from what the studio builds:

| File | Contents |
| --- | --- |
| `00_batch_overview.png` | the whole 8-building batch as a plaza lineup |
| `batch_sheet.png` | labelled contact sheet of the batch |
| `01…08_<style>_<archetype>.png` | one elevation study per building |
| `fracture_1…3_<style>_<preset>.png` | blast studies with real fragment transforms |
| `fracture_sheet.png` | labelled contact sheet of the blast studies |

## Files

```
index.html                     studio shell (import map, header, outliner, stage, inspector, dock)
CityBlockStudio.css            studio styling (inherits SdfSculptEditor.css design system)
CityBlockStudio.js             UI state, panels, timeline, export wiring
StudioControls.js              shared glyphs / SliderPill / property cards (copied from Terrain Studio)
Engine/GeometryMath.js         vectors, matrices, quaternions, triangulators, seeded RNG
Engine/MeshBuilder.js          triangle accumulator, material (part) tagging, outward-wound primitives
Engine/FacadeKit.js            facade style profiles, FacadePage, masonry-with-holes, window units,
                               ground-floor programmes, cornices, fire escapes
Engine/BuildingGenerator.js    massing vocabularies, damage plan, interiors, roofs, batch generation
Engine/FractureEngine.js       subdivision, islands, Voronoi fracture, shards, blast physics
Engine/StageRenderer.js        three.js stage: procedural PBR buckets, GPU fragment animation, sky,
                               shadows, ground, arcs and landing marks
Engine/CityExporter.js         OBJ / STL / JSON / CSV writers
Engine/SoftwareRenderer.mjs    headless CPU rasterizer used by the proof renders and the harness
RenderCityBlockProofs.mjs      visual proof generator
CityBlockValidation.mjs        headless validation suite
Vendor/                        three.js r169 (MIT), OrbitControls, GLTFExporter, TextureUtils
```

## Licences

`Vendor/` contains three.js r169 and selected `examples/jsm` modules, MIT licensed — see
`Vendor/LICENSE-three.txt`. All other code in this folder is original Frontier code.
