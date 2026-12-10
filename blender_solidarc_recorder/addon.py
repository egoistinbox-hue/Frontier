"""Blender UI and in-memory checkpoint capture for SolidArc Recorder."""
from __future__ import annotations

import hashlib
import json
import os
import re
import time
from pathlib import Path

import bpy
from bpy.app.handlers import persistent

from .step_export import StepExportError, mesh_to_step

ADDON_VERSION = "0.2.0"
_LAST_PARTS = {}       # object name -> current list of (part name, STEP, modifier metadata)
_LAST_SIGNATURES = {}  # object name -> last successfully captured state hash
_ERROR_SIGNATURES = {}
_RAM_EVENTS = []        # distinct evaluated geometry states, retained until saved/exported
_RAM_ARCHIVE = {}       # history filename -> STEP text, deduplicated in memory
_FLUSHED_EVENTS = 0
_BUSY = False


def _paths():
    blend_path = bpy.data.filepath
    if not blend_path:
        return None
    blend = Path(bpy.path.abspath(blend_path))
    base = blend.with_suffix("")
    return {
        "blend": blend,
        "solidarc": base.with_suffix(".solidarc"),
        "journal": base.with_name(base.name + ".blendercad.jsonl"),
        "history": base.with_name(base.name + "_solidarc_history"),
    }


def _safe_name(value):
    return re.sub(r"[^A-Za-z0-9_.-]+", "_", value).strip("_.") or "Object"


def _modifier_data(obj):
    result = []
    for mod in obj.modifiers:
        props = {}
        for prop in mod.bl_rna.properties:
            key = prop.identifier
            if key in {"rna_type", "name", "type"} or prop.is_readonly or prop.type in {"POINTER", "COLLECTION"}:
                continue
            try:
                value = getattr(mod, key)
                if prop.type == "ENUM":
                    value = str(value)
                elif prop.type == "ARRAY":
                    value = list(value)
                elif isinstance(value, (str, int, float, bool)):
                    pass
                else:
                    continue
                json.dumps(value)
                props[key] = value
            except (AttributeError, TypeError, ValueError, OverflowError):
                continue
        result.append({"name": mod.name, "type": mod.type, "show_viewport": mod.show_viewport,
                       "show_render": mod.show_render, "properties": props})
    return result


def _object_step_parts(obj, depsgraph, scene):
    evaluated = obj.evaluated_get(depsgraph)
    mesh = None
    try:
        mesh = evaluated.to_mesh(preserve_all_data_layers=False, depsgraph=depsgraph)
        if mesh is None or not mesh.vertices or not mesh.polygons:
            return []
        mesh.calc_loop_triangles()
        factor = float(scene.unit_settings.scale_length or 1.0)
        matrix = evaluated.matrix_world
        vertices = []
        for vertex in mesh.vertices:
            p = matrix @ vertex.co
            vertices.append((p.x * factor, p.y * factor, p.z * factor))
        triangles = [tuple(t.vertices) for t in mesh.loop_triangles]
        if matrix.to_3x3().determinant() < 0.0:
            triangles = [(a, c, b) for a, b, c in triangles]
        # Split disconnected solid islands into independently importable STEP bodies.
        vertex_faces = {}
        for ti, tri in enumerate(triangles):
            for vi in tri:
                vertex_faces.setdefault(vi, []).append(ti)
        unseen = set(range(len(triangles)))
        groups = []
        while unseen:
            stack = [unseen.pop()]
            group = []
            while stack:
                ti = stack.pop()
                group.append(ti)
                for vi in triangles[ti]:
                    for adjacent in vertex_faces[vi]:
                        if adjacent in unseen:
                            unseen.remove(adjacent)
                            stack.append(adjacent)
            groups.append(group)
        parts = []
        base = _safe_name(obj.name)
        for number, group in enumerate(groups, 1):
            used = sorted({v for ti in group for v in triangles[ti]})
            remap = {old: new for new, old in enumerate(used)}
            subtris = [tuple(remap[v] for v in triangles[ti]) for ti in group]
            part_name = f"{base}_{number:03d}" if len(groups) > 1 else base
            parts.append((part_name, mesh_to_step(part_name, [vertices[i] for i in used], subtris)))
        return parts
    finally:
        if mesh is not None:
            evaluated.to_mesh_clear()


def _history_filename(object_name, step_text):
    digest = hashlib.sha256(step_text.encode("utf-8")).hexdigest()
    return f"{_safe_name(object_name)}_{digest[:16]}.step", digest


def _capture_to_ram(scene=None, depsgraph=None, updated_pointers=None):
    """Capture each distinct evaluated state directly from depsgraph_update_post.

    No timer or disk I/O is involved here. Mesh/STEP payloads and event records
    stay in RAM until the user saves the .blend or presses Export.
    """
    global _BUSY
    if _BUSY:
        return
    scene = scene or bpy.context.scene
    depsgraph = depsgraph or bpy.context.evaluated_depsgraph_get()
    _BUSY = True
    try:
        changed_objects = []
        live_names = set()
        for obj in sorted(scene.objects, key=lambda item: item.name_full):
            if obj.type not in {"MESH", "CURVE", "SURFACE", "FONT", "META"}:
                continue
            name = obj.name_full
            live_names.add(name)
            if updated_pointers is not None:
                object_pointer = obj.as_pointer()
                data_pointer = obj.data.as_pointer() if obj.data else None
                if object_pointer not in updated_pointers and data_pointer not in updated_pointers:
                    continue
            try:
                parts = _object_step_parts(obj, depsgraph, scene)
                if not parts:
                    if name in _LAST_PARTS:
                        changed_objects.append({"name": name, "removed_from_export": True,
                                               "reason": "evaluated object has no mesh faces"})
                        _LAST_PARTS.pop(name, None)
                        _LAST_SIGNATURES.pop(name, None)
                    continue
                modifiers = _modifier_data(obj)
                step_digests = [hashlib.sha256(text.encode("utf-8")).hexdigest() for _, text in parts]
                signature = hashlib.sha256(json.dumps({"steps": step_digests, "modifiers": modifiers},
                                                      sort_keys=True, separators=(",", ":")).encode()).hexdigest()
                if _LAST_SIGNATURES.get(name) != signature:
                    snapshot_names = []
                    for part_name, step_text in parts:
                        filename, digest = _history_filename(name, step_text)
                        _RAM_ARCHIVE.setdefault(filename, step_text)
                        snapshot_names.append({"file": filename, "sha256": digest, "part": part_name})
                    changed_objects.append({"name": name, "type": obj.type,
                                            "parts": [label for label, _ in parts],
                                            "modifier_stack": modifiers,
                                            "geometry_sha256": step_digests,
                                            "snapshots": snapshot_names})
                    _LAST_SIGNATURES[name] = signature
                _LAST_PARTS[name] = [(label, text, modifiers) for label, text in parts]
                _ERROR_SIGNATURES.pop(name, None)
            except (StepExportError, RuntimeError, ValueError) as exc:
                error_text = str(exc)
                if _ERROR_SIGNATURES.get(name) != error_text:
                    changed_objects.append({"name": name, "type": obj.type, "capture_error": error_text})
                    _ERROR_SIGNATURES[name] = error_text
                # Do not leave an earlier valid shape as the apparent latest state.
                _LAST_PARTS.pop(name, None)
                _LAST_SIGNATURES.pop(name, None)
        for old_name in list(_LAST_SIGNATURES):
            if old_name not in live_names:
                changed_objects.append({"name": old_name, "removed": True})
                _LAST_SIGNATURES.pop(old_name, None)
                _LAST_PARTS.pop(old_name, None)
                _ERROR_SIGNATURES.pop(old_name, None)
        if changed_objects:
            _RAM_EVENTS.append({"schema": "solidarc-blender-recorder/1",
                                "time_unix": time.time(),
                                "blend_file": bpy.data.filepath or None,
                                "event": "evaluated_scene_checkpoint",
                                "objects": changed_objects,
                                "note": "Distinct evaluated geometry checkpoint; not an inferred operator or undo record."})
    finally:
        _BUSY = False


def _append_records(path, entries):
    if not entries:
        return
    with path.open("a", encoding="utf-8") as stream:
        for entry in entries:
            stream.write(json.dumps(entry, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n")
        stream.flush()


def _write_solidarc(path, parts):
    lines = ["# Current evaluated Blender geometry; the in-memory checkpoint journal is the .blendercad.jsonl sidecar.",
             "Format = 'Sketcher'", "FormatVersion = 1", "Title = \"Blender scene snapshot\"",
             "Description = \"Imported planar B-rep snapshots; modifier settings and checkpoint history are in the sidecar.\"", ""]
    for index, (label, step_text, _meta) in enumerate(parts, 1):
        lines.extend(["[[Steps]]", "Kind = 18", "KindLabel = 'Import'",
                      f"Label = {json.dumps('Import#' + str(index))}", f"Caption = {json.dumps(label)}",
                      "ExchangeUnit = 1.0", f"Exchange = {json.dumps(step_text)}", ""])
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text("\n".join(lines), encoding="utf-8")
    os.replace(temp, path)


def _flush_to_disk():
    """Dump accumulated RAM checkpoints and the latest model beside the blend file."""
    global _FLUSHED_EVENTS
    paths = _paths()
    if paths is None:
        raise RuntimeError("Save the .blend file first so the recorder has a destination folder.")
    paths["history"].mkdir(parents=True, exist_ok=True)
    for filename, step_text in _RAM_ARCHIVE.items():
        target = paths["history"] / filename
        if not target.exists():
            target.write_text(step_text, encoding="ascii")
    _append_records(paths["journal"], _RAM_EVENTS[_FLUSHED_EVENTS:])
    _FLUSHED_EVENTS = len(_RAM_EVENTS)
    current_parts = []
    for object_name in sorted(_LAST_PARTS):
        current_parts.extend(_LAST_PARTS[object_name])
    if not current_parts:
        raise RuntimeError("No closed mesh bodies were captured. Open/non-manifold meshes are listed in the RAM journal when a valid shape is later saved.")
    _write_solidarc(paths["solidarc"], current_parts)
    return paths


def _on_depsgraph_update(scene, depsgraph):
    try:
        updated_pointers = set()
        for update in depsgraph.updates:
            datablock = update.id
            original = getattr(datablock, "original", None) or datablock
            try:
                updated_pointers.add(original.as_pointer())
            except AttributeError:
                continue
        if updated_pointers:
            _capture_to_ram(scene, depsgraph, updated_pointers)
    except Exception as exc:
        # Never let a recorder failure break Blender's UI/operator execution.
        print(f"SolidArc Recorder: in-memory capture failed: {exc}")


@persistent
def _on_save_post(_unused):
    try:
        # Include a final state in case the last dependency-graph event hasn't run yet.
        _capture_to_ram()
        paths = _flush_to_disk()
        print(f"SolidArc Recorder: dumped RAM checkpoints to {paths['solidarc']}")
    except Exception as exc:
        print(f"SolidArc Recorder: save export failed: {exc}")


@persistent
def _on_load_post(_unused):
    global _FLUSHED_EVENTS
    _LAST_PARTS.clear()
    _LAST_SIGNATURES.clear()
    _ERROR_SIGNATURES.clear()
    _RAM_EVENTS.clear()
    _RAM_ARCHIVE.clear()
    _FLUSHED_EVENTS = 0
    try:
        _capture_to_ram()
    except Exception as exc:
        print(f"SolidArc Recorder: initial RAM capture failed: {exc}")


class SOLIDARC_OT_export(bpy.types.Operator):
    bl_idname = "solidarc_recorder.export_now"
    bl_label = "Export SolidArc now"
    bl_description = "Dump in-memory checkpoints and the current evaluated scene beside the saved .blend file"
    bl_options = {"REGISTER"}

    def execute(self, context):
        try:
            _capture_to_ram(context.scene, context.evaluated_depsgraph_get())
            paths = _flush_to_disk()
        except Exception as exc:
            self.report({"ERROR"}, str(exc))
            return {"CANCELLED"}
        self.report({"INFO"}, f"Dumped RAM checkpoints beside {paths['blend'].name}")
        return {"FINISHED"}


class SOLIDARC_OT_show_files(bpy.types.Operator):
    bl_idname = "solidarc_recorder.show_files"
    bl_label = "Show output paths"

    def execute(self, context):
        paths = _paths()
        if paths is None:
            self.report({"WARNING"}, "Save the .blend file first; checkpoints are currently only in RAM")
        else:
            self.report({"INFO"}, f"CAD: {paths['solidarc']} · journal: {paths['journal']}")
        return {"FINISHED"}


class SOLIDARC_PT_panel(bpy.types.Panel):
    bl_label = "SolidArc Recorder"
    bl_idname = "SOLIDARC_PT_recorder"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "SolidArc"

    def draw(self, context):
        layout = self.layout
        layout.label(text="Capture each evaluated geometry update to RAM")
        layout.label(text="Saving the .blend dumps the RAM journal.")
        layout.operator("solidarc_recorder.export_now", icon="EXPORT")
        layout.operator("solidarc_recorder.show_files", icon="FILE_FOLDER")
        layout.separator()
        layout.label(text="Closed mesh bodies export as planar STEP B-reps.")
        layout.label(text="Open / non-manifold meshes are skipped.")


_CLASSES = (SOLIDARC_OT_export, SOLIDARC_OT_show_files, SOLIDARC_PT_panel)


def register():
    for cls in _CLASSES:
        bpy.utils.register_class(cls)
    if _on_depsgraph_update not in bpy.app.handlers.depsgraph_update_post:
        bpy.app.handlers.depsgraph_update_post.append(_on_depsgraph_update)
    if _on_save_post not in bpy.app.handlers.save_post:
        bpy.app.handlers.save_post.append(_on_save_post)
    if _on_load_post not in bpy.app.handlers.load_post:
        bpy.app.handlers.load_post.append(_on_load_post)
    try:
        _capture_to_ram()
    except Exception as exc:
        print(f"SolidArc Recorder: initial RAM capture failed: {exc}")


def unregister():
    for handlers, callback in ((bpy.app.handlers.depsgraph_update_post, _on_depsgraph_update),
                               (bpy.app.handlers.save_post, _on_save_post),
                               (bpy.app.handlers.load_post, _on_load_post)):
        if callback in handlers:
            handlers.remove(callback)
    for cls in reversed(_CLASSES):
        bpy.utils.unregister_class(cls)
