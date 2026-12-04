# SolidArc Prop Studio

A standalone procedural prop studio for the Frontier engine's `.solidarc` format.

Design a prop, tune it with parameters, colour it with channels, frame it in the viewport, and save it as a
self-describing `.solidarc` container that opens anywhere with its full control panel intact. Nothing is
imported geometry — every prop in the library is generated at runtime from primitives.

```bash
npm install
npm run dev        # http://localhost:5173
```

## What it does

- **36 procedural props** across Architecture, Furniture, Industrial and Production — see
  [`Content/SolidArc/Props/index.md`](Content/SolidArc/Props/index.md).
- **Parameter controls** — floats, integers, switches, enum popups, with units, ranges and steps.
- **Conditional controls** — a switch (e.g. *Guard railing*) unlocks a whole group of dependent controls
  (height, infill style, post spacing, glass colour) only when it is on.
- **Colour channels** — every prop declares named channels, each with a default hex and a material finish
  (`matte`, `metal`, `polished`, `glass`, `satin`, `emissive`, `rubber`). Channels drive per-slot materials
  in the viewer.
- **Modular composition** — add another `.solidarc` component *inside* the current prop, position/rotate it,
  and the assembly saves as one document. Nested components keep their own schema, so opening the file
  restores every child's controls too.
- **Save / Open** — downloads or reads `.solidarc` files, embedding the component schema (and optionally the
  baked meshes and a viewport thumbnail) so the file is portable to another machine.
- **My Library** — save tuned variants into browser storage and reload them; the built-in library stays
  pristine.
- **Session restore** — the current document, camera and palette survive a page reload.

## Layout

| Path | Purpose |
| --- | --- |
| `src/core/types.ts` | Component, parameter and kit type contracts |
| `src/core/kit.ts` | Mesh kit — box, cylinder, tube, sphere, dome, cone, torus, beam, panel, extrude |
| `src/core/runtime.ts` | Parameter resolution, clamping, palette resolution, `visibleWhen` gates |
| `src/core/expr.ts` | Safe expression evaluator used by recipe `size` / `position` bindings |
| `src/core/container.ts` | `.solidarc` encode/decode (TOML header, section directory, CRC-32, geometry) |
| `src/core/document.ts` | Document model, nested-component composition, normalisation, snapshotting |
| `src/core/registry.ts` | Component registry with replace/clear semantics |
| `src/props/*` | The prop library: generators and pure-data recipes |
| `src/viewer/viewer.ts` | three.js viewport, orbit/pan/zoom, wireframe, grid, framing |
| `src/ui/*` | Studio shell: library panel, inspector, components panel, HUD, help |
| `scripts/render.ts` | Dependency-free software rasteriser + PNG encoder (thumbnails, QA) |
| `scripts/build-library.ts` | Bakes every component to `Content/SolidArc/Props/*.solidarc` + catalogue |
| `tests/*` | Codec, expression, component-contract and UI (jsdom) suites |

## Authoring a prop

**Procedural component** — a `ComponentDefinition` with parameter specs, channels and a `build(ctx)` that
emits geometry through the kit:

```ts
kit.box([treadDepth, treadThickness, stairWidth], [x, y, 0], { slot: 'treadColor' });
```

**Data-only recipe** — a declarative `parts` list with expression-bound dimensions and conditional parts.
No code runs per prop; this is also the shape used by imported custom components:

```ts
parts: [
  { kind: 'box', size: ['length', '0.06', 'depth'], position: ['0', 'deckTop', '0'],
    slot: 'shelfColor', visibleWhen: when('underShelf', 'truthy') },
]
```

`src/props/recipes.ts` is the reference implementation (workbench, planter).

**Booleans that reveal controls** — attach `visibleWhen` to any parameter or colour channel:

```ts
f('railHeight', 'Railing height', 'Railing', 1.0, 0.8, 1.3, 0.02,
  { unit: 'm', visibleWhen: when('railing', 'truthy') })
```

Gates are evaluated at render time; hidden controls are inert, and dependents of an off switch fall back to
their defaults.

## `.solidarc` containers

See [`Documentation/SolidArcFormat.md`](Documentation/SolidArcFormat.md) for the byte-level layout. In short:

```
TOML header (Format, FormatVersion, .DocumentHeader, Appearance, Parameters, SectionDirectory)
# === FRONTIER_BINARY_BOUNDARY ===
SOLIDARCBIN1 + 64-byte aligned sections (UTF-8 JSON) with CRC-32 checksums:
  AuthoringDocument · ComponentSchema · EmbeddedGeometry · PreviewImage
```

Hit `?` in the studio for the same reference in-app.

## Scripts

| Command | Result |
| --- | --- |
| `npm run dev` | Studio on `0.0.0.0:5173` |
| `npm run build` | Typecheck + production bundle in `dist/` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | vitest (40 tests) |
| `npm run library:build` | Regenerates `Content/SolidArc/Props/` seed library + catalogue |
| `npm run thumbs` | Re-renders `public/thumbnails/*.png` with the software rasteriser |

## Keyboard

`S` / `Ctrl-S` save · `O` open · `F` frame · `W` wireframe · `G` grid · `R` reset · `?` help
