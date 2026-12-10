# SolidArc Recorder for Blender

A Blender add-on that automatically checkpoints the **evaluated shape** of mesh-like objects as you model, without using Blender's undo/redo stack. On saving a `.blend`, it writes a SolidArc `.solidarc` document in the **same directory**. Blender 5.3 is supported (the add-on declares a Blender 4.2 minimum and uses public Python APIs).

## Files created beside `MyPart.blend`

- `MyPart.solidarc` — current scene bodies as embedded STEP imports, loadable by SolidArc's Sketcher. Evaluated geometry includes Blender modifiers and object transforms.
- `MyPart.blendercad.jsonl` — append-only checkpoint journal with timestamps, geometry hashes, object names, and captured modifier settings.
- `MyPart_solidarc_history/` — deduplicated `.step` snapshot for every changed closed component. These are independent snapshots, not a replayable parametric feature history.

The `.solidarc` is regenerated on every `.blend` save. The sidebar's **Export SolidArc now** button forces an export. Save the `.blend` once first; unsaved projects have no destination folder.

## Install

1. Copy the `blender_solidarc_recorder` directory into Blender's scripts/addons directory (or zip that directory and use **Edit → Preferences → Add-ons → Install from Disk**).
2. Enable **SolidArc Recorder** in Preferences.
3. Save your `.blend` file. Find the **SolidArc** tab in the 3D Viewport sidebar (`N` key).

## What is and is not recorded

Blender does not expose a reliable global callback that identifies every destructive modeling operator and its parameters across Blender versions and third-party add-ons. This add-on therefore does **not** pretend to reconstruct a perfect editable CAD feature tree from actions it cannot observe. It samples evaluated geometry after scene changes, saves snapshots, and preserves the live modifier-stack settings in the journal. A Boolean, bevel, or extrusion is represented in SolidArc as the resulting shape, not as a guessed SolidArc Boolean/Blend/Extrude feature. Keep the `.blend` as the authoritative source for the original modeling history and modifier controls.

The STEP writer represents each mesh as planar triangular B-rep faces. This is accurate to the evaluated Blender mesh, but curved surfaces become faceted; it is not an analytic-cylinder or NURBS reconstruction. Closed, consistently wound, manifold components export. Open/non-manifold meshes and unsupported results are reported in Blender's console and omitted from the CAD export. Apply or keep modifiers enabled as needed before saving.

## Development checks

```sh
python -m unittest discover -s tests -v
python -m py_compile blender_solidarc_recorder/*.py
```
