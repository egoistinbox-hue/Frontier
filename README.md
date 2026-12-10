# SolidArc Recorder for Blender

A Blender add-on intended for Blender 5.3 (minimum declared version 4.2). It captures distinct evaluated geometry changes directly from Blender's `depsgraph_update_post` handler and keeps those checkpoints in memory. Saving the `.blend` dumps the accumulated checkpoints beside it; **there is no 0.8-second timer and no per-update disk writing**. It does not use Blender's undo/redo history.

## Files created beside `MyPart.blend` when saved

- `MyPart.solidarc` — the latest captured scene bodies as embedded STEP imports.
- `MyPart.blendercad.jsonl` — append-only journal of the RAM checkpoints, with timestamps, geometry hashes, object names, and modifier settings.
- `MyPart_solidarc_history/` — deduplicated `.step` geometry snapshot files referenced by the journal.

Checkpoints are held in RAM until the `.blend` is saved or **Export SolidArc now** is pressed. Save the `.blend` once first so Blender has a destination folder. If Blender exits or crashes before a save/export, unsaved RAM checkpoints are lost.

## Install

1. In Blender, choose **Edit → Preferences → Add-ons → Install from Disk** and select `SolidArcRecorder-0.2.0.zip`.
2. Enable **SolidArc Recorder** in Preferences.
3. Save your `.blend` file. Find the **SolidArc** tab in the 3D Viewport sidebar (`N` key).

## Capture semantics and limitations

Blender's public Python API does not expose a reliable global callback saying “this modeling operator has completed” for every built-in and third-party operator. This version captures each distinct evaluated-geometry state reported by the dependency graph immediately into RAM. That catches the resulting state without polling; a modal drag can yield multiple evaluated states for one user action, while some add-ons may perform changes the dependency graph does not report in a useful way. It is therefore not a guaranteed one-record-per-operator log.

The add-on does **not** infer a perfect editable CAD feature tree from Blender actions. A Boolean, bevel, or extrusion is represented in SolidArc as the resulting shape, not as a guessed SolidArc Boolean/Blend/Extrude feature. The current output is a faceted planar STEP B-rep: curved surfaces can become faceted. Closed, consistently wound, manifold mesh components export; open/non-manifold meshes are skipped. The modifier stack metadata is preserved in the journal, but Blender remains the authoritative source for original operation history and modifier controls.

## Development checks

```sh
python -m unittest discover -s tests -v
python -m py_compile blender_solidarc_recorder/*.py
```
