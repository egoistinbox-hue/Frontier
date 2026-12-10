"""Small, dependency-free writer for closed triangle meshes as planar STEP B-reps.

Coordinates are supplied in metres and emitted in millimetres. The generated
faces are planar triangles (a faceted B-rep, not a STEP FACETED_BREP), which
SolidArc's analytic B-rep reader can import as ordinary plane faces.
"""
from __future__ import annotations

import math
import re
from typing import Iterable, Sequence


class StepExportError(ValueError):
    pass


def _fmt(value: float) -> str:
    value = float(value)
    if not math.isfinite(value):
        raise StepExportError("mesh contains a non-finite coordinate")
    if abs(value) < 5e-13:
        value = 0.0
    return format(value, ".12g")


def _step_string(value: str) -> str:
    # STEP strings escape apostrophes by doubling them. Keep names ASCII-safe.
    text = str(value).encode("ascii", "replace").decode("ascii").replace("'", "''")
    return "'" + text + "'"


def _unit(v: Sequence[float]) -> tuple[float, float, float]:
    n = math.sqrt(sum(float(c) * float(c) for c in v))
    if n < 1e-14:
        raise StepExportError("degenerate triangle in mesh")
    return tuple(float(c) / n for c in v)


def _cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def _dot(a, b):
    return sum(x * y for x, y in zip(a, b))


class _Entities:
    def __init__(self):
        self.lines: list[str] = []

    def add(self, expression: str) -> int:
        number = len(self.lines) + 1
        self.lines.append(f"#{number}={expression};")
        return number

    @staticmethod
    def ref(number: int) -> str:
        return f"#{number}"

    def output(self) -> str:
        return "\n".join(self.lines) + "\n"


def mesh_to_step(name: str, vertices: Iterable[Sequence[float]], triangles: Iterable[Sequence[int]]) -> str:
    """Convert one closed, consistently oriented triangle shell to STEP AP214.

    ``vertices`` use SolidArc metres. ``triangles`` are triples of vertex
    indices. Non-manifold/open/inconsistently wound meshes are refused rather
    than silently exported as invalid solids.
    """
    verts = [tuple(float(c) * 1000.0 for c in v[:3]) for v in vertices]
    tris = [tuple(int(i) for i in tri[:3]) for tri in triangles]
    if not verts or not tris:
        raise StepExportError("mesh has no triangles")

    edge_uses: dict[tuple[int, int], list[tuple[int, int]]] = {}
    for tri in tris:
        if len(tri) != 3 or any(i < 0 or i >= len(verts) for i in tri) or len(set(tri)) != 3:
            raise StepExportError("invalid triangle indices")
        a, b, c = (verts[i] for i in tri)
        ab = tuple(b[j] - a[j] for j in range(3))
        ac = tuple(c[j] - a[j] for j in range(3))
        cross = _cross(ab, ac)
        if math.sqrt(_dot(cross, cross)) < 1e-10:
            raise StepExportError("degenerate triangle in mesh")
        for u, v in ((tri[0], tri[1]), (tri[1], tri[2]), (tri[2], tri[0])):
            edge_uses.setdefault((min(u, v), max(u, v)), []).append((u, v))
    if any(len(uses) != 2 for uses in edge_uses.values()):
        raise StepExportError("mesh is open or non-manifold (every edge must have two faces)")
    if any(uses[0] != (uses[1][1], uses[1][0]) for uses in edge_uses.values()):
        raise StepExportError("mesh face winding is inconsistent; recalculate outside normals in Blender")

    # A solid STEP shell must have outward winding. Blender may contain a globally
    # inverted but otherwise consistent shell; fix that case using signed volume.
    volume6 = 0.0
    for i, j, k in tris:
        volume6 += _dot(verts[i], _cross(verts[j], verts[k]))
    if abs(volume6) < 1e-9:
        raise StepExportError("mesh has zero enclosed volume")
    if volume6 < 0:
        tris = [(a, c, b) for a, b, c in tris]

    e = _Entities()
    # A standard AP214 product / context header.
    app_context = e.add("APPLICATION_CONTEXT('automotive_design')")
    e.add(f"APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,{e.ref(app_context)})")
    product_context = e.add(f"PRODUCT_CONTEXT('',{e.ref(app_context)},'mechanical')")
    product = e.add(f"PRODUCT({_step_string(name)},'','',({e.ref(product_context)}))")
    formation = e.add(f"PRODUCT_DEFINITION_FORMATION_WITH_SPECIFIED_SOURCE('','',{e.ref(product)},.NOT_KNOWN.)")
    definition_context = e.add(f"PRODUCT_DEFINITION_CONTEXT('part definition',{e.ref(app_context)},'design')")
    product_definition = e.add(f"PRODUCT_DEFINITION('design','',{e.ref(formation)},{e.ref(definition_context)})")
    shape = e.add(f"PRODUCT_DEFINITION_SHAPE('','',{e.ref(product_definition)})")

    origin_pt = e.add("CARTESIAN_POINT('',(0.,0.,0.))")
    z_dir = e.add("DIRECTION('',(0.,0.,1.))")
    x_dir = e.add("DIRECTION('',(1.,0.,0.))")
    origin_axis = e.add(f"AXIS2_PLACEMENT_3D('',{e.ref(origin_pt)},{e.ref(z_dir)},{e.ref(x_dir)})")
    length_unit = e.add("(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))")
    angle_unit = e.add("(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))")
    solid_unit = e.add("(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())")
    uncertainty = e.add("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-6)," + e.ref(length_unit) + ",'distance_accuracy_value','')")
    context = e.add("(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((" + e.ref(uncertainty)
                   + ")) GLOBAL_UNIT_ASSIGNED_CONTEXT((" + e.ref(length_unit) + "," + e.ref(angle_unit) + "," + e.ref(solid_unit)
                   + ")) REPRESENTATION_CONTEXT('',''))")

    vertex_entities: dict[int, int] = {}
    for index, point in enumerate(verts):
        cp = e.add("CARTESIAN_POINT('',(" + ",".join(_fmt(c) for c in point) + "))")
        vertex_entities[index] = e.add(f"VERTEX_POINT('',{e.ref(cp)})")

    edge_entities: dict[tuple[int, int], int] = {}
    for low, high in edge_uses:
        a, b = verts[low], verts[high]
        delta = tuple(b[i] - a[i] for i in range(3))
        direction = _unit(delta)
        p = e.add("CARTESIAN_POINT('',(" + ",".join(_fmt(c) for c in a) + "))")
        d = e.add("DIRECTION('',(" + ",".join(_fmt(c) for c in direction) + "))")
        vector = e.add(f"VECTOR('',{e.ref(d)},{_fmt(math.sqrt(_dot(delta, delta)))})")
        line = e.add(f"LINE('',{e.ref(p)},{e.ref(vector)})")
        edge_entities[(low, high)] = e.add(f"EDGE_CURVE('',{e.ref(vertex_entities[low])},{e.ref(vertex_entities[high])},{e.ref(line)},.T.)")

    face_entities = []
    for tri in tris:
        a, b, c = (verts[i] for i in tri)
        normal = _unit(_cross(tuple(b[j]-a[j] for j in range(3)), tuple(c[j]-a[j] for j in range(3))))
        xaxis = _unit(tuple(b[j]-a[j] for j in range(3)))
        p = e.add("CARTESIAN_POINT('',(" + ",".join(_fmt(q) for q in a) + "))")
        nd = e.add("DIRECTION('',(" + ",".join(_fmt(q) for q in normal) + "))")
        xd = e.add("DIRECTION('',(" + ",".join(_fmt(q) for q in xaxis) + "))")
        placement = e.add(f"AXIS2_PLACEMENT_3D('',{e.ref(p)},{e.ref(nd)},{e.ref(xd)})")
        plane = e.add(f"PLANE('',{e.ref(placement)})")
        oriented = []
        for u, v in ((tri[0], tri[1]), (tri[1], tri[2]), (tri[2], tri[0])):
            key = (min(u, v), max(u, v))
            same = (u, v) == key
            oriented.append(e.add(f"ORIENTED_EDGE('',*,*,{e.ref(edge_entities[key])},{'.T.' if same else '.F.'})"))
        loop = e.add("EDGE_LOOP('',(" + ",".join(e.ref(x) for x in oriented) + "))")
        bound = e.add(f"FACE_OUTER_BOUND('',{e.ref(loop)},.T.)")
        face_entities.append(e.add(f"ADVANCED_FACE('',({e.ref(bound)}),{e.ref(plane)},.T.)"))

    shell = e.add("CLOSED_SHELL('',(" + ",".join(e.ref(f) for f in face_entities) + "))")
    brep = e.add(f"MANIFOLD_SOLID_BREP({_step_string(name)},{e.ref(shell)})")
    rep = e.add(f"ADVANCED_BREP_SHAPE_REPRESENTATION({_step_string(name)},({e.ref(origin_axis)},{e.ref(brep)}),{e.ref(context)})")
    e.add(f"SHAPE_DEFINITION_REPRESENTATION({e.ref(shape)},{e.ref(rep)})")
    safe_name = re.sub(r"[^A-Za-z0-9_.-]+", "_", str(name)) or "BlenderMesh"
    return ("ISO-10303-21;\nHEADER;\n"
            "FILE_DESCRIPTION(('SolidArc Recorder planar boundary representation'),'2;1');\n"
            f"FILE_NAME({_step_string(safe_name + '.step')},'1970-01-01T00:00:00',(''),(''),'SolidArc Recorder','SolidArc Recorder','');\n"
            "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n"
            + e.output() + "ENDSEC;\nEND-ISO-10303-21;\n")
