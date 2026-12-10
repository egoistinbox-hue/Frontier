"""Blender UI and automatic checkpoint capture for SolidArc Recorder."""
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

ADDON_VERSION = "0.1.0"
_LAST_PARTS = {}  # object name -> list of (part name, STEP text, modifier metadata)
_LAST_SIGNATURES = {}
_TIMER_QUEUED = False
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
            step = mesh_to_step(part_name, [vertices[i] for i in used], subtris)
            parts.append((part_name, step))
        return parts
    finally:
        if mesh is not None:
            evaluated.to_mesh_clear()


def _append_record(path, entry):
    with path.open("a", encoding="utf-8") as stream:
        stream.write(json.dumps(entry, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n")
        stream.flush()


def _write_solidarc(path, parts):
    lines = ["# Blender evaluated-mesh snapshot; source operation history is in the .blendercad.jsonl sidecar.",
             "Format = 'Sketcher'", "FormatVersion = 1", "Title = \"Blender scene snapshot\"",
             "Description = \"Imported planar B-rep snapshots; Blender modifier metadata is preserved in the sidecar.\"", ""]
    for index, (label, step_text, _meta) in enumerate(parts, 1):
        lines.extend(["[[Steps]]", "Kind = 18", "KindLabel = 'Import'",
                      f"Label = {json.dumps('Import#' + str(index))}", f"Caption = {json.dumps(label)}",
                      "ExchangeUnit = 1.0", f"Exchange = {json.dumps(step_text)}", ""])
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text("\n".join(lines), encoding="utf-8")
    os.replace(temp, path)


def _capture(force=False, write_current=False):
    global _BUSY
    if _BUSY:
        return
    paths = _paths()
    if paths is None:
        return
    _BUSY = True
    try:
        paths["history"].mkdir(parents=True, exist_ok=True)
        depsgraph = bpy.context.evaluated_depsgraph_get()
        scene = bpy.context.scene
        current_parts = []
        changed_objects = []
        for obj in sorted(scene.objects, key=lambda item: item.name_full):
            if obj.type not in {"MESH", "CURVE", "SURFACE", "FONT", "META"}:
                continue
            try:
                parts = _object_step_parts(obj, depsgraph, scene)
                if not parts:
                    continue
                modifiers = _modifier_data(obj)
                step_digests = [hashlib.sha256(text.encode("utf-8")).hexdigest() for _, text in parts]
                signature = hashlib.sha256(json.dumps({"steps": step_digests, "modifiers": modifiers},
                                                      sort_keys=True, separators=(",", ":")).encode()).hexdigest()
                if force or _LAST_SIGNATURES.get(obj.name_full) != signature:
                    changed_objects.append({"name": obj.name_full, "type": obj.type,
                                            "parts": [label for label, _ in parts],
                                            "modifier_stack": modifiers,
                                            "geometry_sha256": step_digests})
                    for label, step_text in parts:
                        digest = hashlib.sha256(step_text.encode("utf-8")).hexdigest()
                        filename = f"{_safe_name(obj.name_full)}_{digest[:16]}.step"
                        snapshot_path = paths["history"] / filename
                        if not snapshot_path.exists():
                            snapshot_path.write_text(step_text, encoding="ascii")
                    _LAST_SIGNATURES[obj.name_full] = signature
                current_parts.extend((label, text, modifiers) for label, text in parts)
            except (StepExportError, RuntimeError, ValueError) as exc:
                changed_objects.append({"name": obj.name_full, "type": obj.type, "capture_error": str(exc)})
        # Removed objects are recorded as a scene change, not replayed from Blender undo history.
        live_names = {obj.name_full for obj in scene.objects}
        for old_name in list(_LAST_SIGNATURES):
            if old_name not in live_names:
                changed_objects.append({"name": old_name, "removed": True})
                del _LAST_SIGNATURES[old_name]
        if changed_objects:
            entry = {"schema": "solidarc-blender-recorder/1", "time_unix": time.time(),
                     "blend_file": str(paths["blend"]), "event": "evaluated_scene_checkpoint",
                     "objects": changed_objects,
                     "note": "A geometric checkpoint, not an inferred Blender operator or undo record."}
            _append_record(paths["journal"], entry)
        _LAST_PARTS.clear()
        _LAST_PARTS.update({"parts": current_parts, "paths": paths})
        if write_current:
            if current_parts:
                _write_solidarc(paths["solidarc"], current_parts)
            else:
                raise RuntimeError("No closed mesh bodies were available to export. Check the recorder report for open/non-manifold meshes.")
    finally:
        _BUSY = False


def _timer_capture():
    global _TIMER_QUEUED
    _TIMER_QUEUED = False
    try:
        _capture()
    except Exception as exc:  # keep Blender alive and report to console
        print(f"SolidArc Recorder: checkpoint failed: {exc}")
    return None


def _queue_capture(_scene=None, _depsgraph=None):
    global _TIMER_QUEUED
    if not _TIMER_QUEUED:
        _TIMER_QUEUED = True
        bpy.app.timers.register(_timer_capture, first_interval=0.8)


@persistent
def _on_save_post(_unused):
    try:
        _capture(force=True, write_current=True)
        print("SolidArc Recorder: wrote .solidarc and history sidecar beside the saved .blend")
    except Exception as exc:
        print(f"SolidArc Recorder: save export failed: {exc}")


@persistent
def _on_load_post(_unused):
    _LAST_PARTS.clear()
    _LAST_SIGNATURES.clear()
    _queue_capture()


class SOLIDARC_OT_export(bpy.types.Operator):
    bl_idname = "solidarc_recorder.export_now"
    bl_label = "Export SolidArc now"
    bl_description = "Write the current evaluated scene beside the saved .blend file"
    bl_options = {"REGISTER"}

    def execute(self, context):
        try:
            _capture(force=True, write_current=True)
        except Exception as exc:
            self.report({"ERROR"}, str(exc))
            return {"CANCELLED"}
        self.report({"INFO"}, "SolidArc and STEP history saved beside the .blend file")
        return {"FINISHED"}


class SOLIDARC_OT_show_files(bpy.types.Operator):
    bl_idname = "solidarc_recorder.show_files"
    bl_label = "Show output paths"

    def execute(self, context):
        paths = _paths()
        if paths is None:
            self.report({"WARNING"}, "Save the .blend file first; outputs are written beside it")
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
        layout.label(text="Auto-checkpoints evaluated geometry")
        layout.label(text="Save the .blend to write beside it.")
        layout.operator("solidarc_recorder.export_now", icon="EXPORT")
        layout.operator("solidarc_recorder.show_files", icon="FILE_FOLDER")
        layout.separator()
        layout.label(text="Closed mesh bodies export as planar STEP B-reps.")
        layout.label(text="Open / non-manifold meshes are skipped.")


_CLASSES = (SOLIDARC_OT_export, SOLIDARC_OT_show_files, SOLIDARC_PT_panel)


def register():
    for cls in _CLASSES:
        bpy.utils.register_class(cls)
    if _queue_capture not in bpy.app.handlers.depsgraph_update_post:
        bpy.app.handlers.depsgraph_update_post.append(_queue_capture)
    if _on_save_post not in bpy.app.handlers.save_post:
        bpy.app.handlers.save_post.append(_on_save_post)
    if _on_load_post not in bpy.app.handlers.load_post:
        bpy.app.handlers.load_post.append(_on_load_post)
    _queue_capture()


def unregister():
    for handlers, callback in ((bpy.app.handlers.depsgraph_update_post, _queue_capture),
                               (bpy.app.handlers.save_post, _on_save_post),
                               (bpy.app.handlers.load_post, _on_load_post)):
        if callback in handlers:
            handlers.remove(callback)
    for cls in reversed(_CLASSES):
        bpy.utils.unregister_class(cls)
