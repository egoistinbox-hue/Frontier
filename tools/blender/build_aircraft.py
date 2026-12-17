"""Aircraft preprocessing pipeline (Blender / bpy).

Takes the raw SketchUp COLLADA exports in models_src/, and for each aircraft:
  1. converts the COLLADA XML to a GLB Blender can load (dae_to_glb.py),
  2. aligns it to the editing frame: +X nose, +Y port, +Z up,
  3. measures the fuselage (axis + radius profile) from the point cloud,
  4. edits the airframe in Blender:
       - cuts ragged openings in the fuselage skin (opened-up interior),
       - deletes skin panels (exposed structure),
       - builds a tapered cabin interior (floor, seat rows, frames/ribs,
         inner liner, stringers, ceiling runs) so the openings read as a
         hollow, torn fuselage,
  5. exports a web GLB + meta JSON to public/models/.

Run with any Python that has bpy (Blender's own, or the pip `bpy` wheel):
    <python> tools/blender/build_aircraft.py [--only <key>]
"""
import sys, os, json, math, tempfile, shutil
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy, bmesh
import numpy as np
from mathutils import Matrix
import dae_to_glb

ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
SRC = os.path.join(ROOT, 'models_src')
OUT = os.path.join(ROOT, 'public', 'models')

# ---------------------------------------------------------------------------
# Aircraft selection: source file, SketchUp node, output key, edit recipe.
# Positions are fractions of overall length measured from the aircraft centre;
# angles are radians from the top of the fuselage (+Z), positive toward +Y.
# ---------------------------------------------------------------------------
AIRCRAFT = [
    {
        'src': 'fedex_aircraft.dae', 'node': 'SketchUp_Instance_2', 'key': 'cargo_widebody',
        'title': 'Widebody airliner',
        'tears': [
            # (x0, x1, angle_centre, angle_half_width, radial_depth)
            (-0.14, 0.10, -1.45, 0.62, 0.95),   # huge starboard flank gash
            (0.12, 0.26,  1.40, 0.55, 0.90),    # port fwd flank
            (-0.36, -0.24, -1.15, 0.45, 0.80),  # aft starboard flank
            (-0.04, 0.08,  0.15, 0.55, 0.85),   # dorsal rent
        ],
        'panels': [
            (0.02, 1.85, 0.09, 0.42),           # belly panel, port side
            (-0.24, -1.9, 0.08, 0.36),
        ],
        'cabin': (-0.44, 0.36),
    },
    {
        'src': 'aircraft_model.dae', 'node': 'SketchUp_Instance_15', 'key': 'trijet',
        'title': 'Trijet airliner',
        'tears': [
            (-0.10, 0.20,  1.42, 0.60, 0.95),
            (-0.34, -0.16, -1.35, 0.55, 0.90),
            (0.20, 0.32, -1.25, 0.45, 0.80),
            (0.02, 0.12,  0.10, 0.50, 0.85),
        ],
        'panels': [
            (0.04, -1.85, 0.09, 0.40),
            (-0.28, 1.9, 0.08, 0.36),
        ],
        'cabin': (-0.44, 0.38),
    },
    {
        'src': 'fedex_aircraft.dae', 'node': 'SketchUp_Instance_28', 'key': 'propliner',
        'title': 'Twin-engine propliner',
        'tears': [
            (-0.14, 0.14, -1.45, 0.55, 0.95),
            (0.16, 0.28,  1.35, 0.50, 0.90),
            (-0.34, -0.22, 1.20, 0.50, 0.85),
            (0.0, 0.08, 0.05, 0.50, 0.85),
        ],
        'panels': [
            (0.0, 1.85, 0.08, 0.46),
            (-0.26, -1.85, 0.08, 0.40),
        ],
        'cabin': (-0.40, 0.34),
    },
]

# ---------------------------------------------------------------------------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before and o.type == 'MESH']

def obj_verts(ob):
    me = ob.data
    co = np.empty(len(me.vertices) * 3, dtype=np.float64)
    me.vertices.foreach_get('co', co)
    M = np.array(ob.matrix_world)
    return co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]

def join(objs, name):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = name
    return ob

# ---------------------------------------------------------------------------
def orient_to_edit_frame(ob):
    """Raw SketchUp GLB -> +X nose, +Y port, +Z up (not yet recentred)."""
    v = obj_verts(ob)
    A = np.array([[0, 0, 1], [-1, 0, 0], [0, -1, 0]], dtype=float)   # det +1
    Q = v @ A.T
    span = np.ptp(Q[:, 1])
    ymid = 0.5 * (Q[:, 1].min() + Q[:, 1].max())
    centre = np.abs(Q[:, 1] - ymid) < 0.16 * span
    xlo, xhi = Q[:, 0].min(), Q[:, 0].max()
    L = xhi - xlo
    zmed = np.median(Q[centre, 2])
    eA = Q[centre & (Q[:, 0] < xlo + 0.10 * L)]
    eB = Q[centre & (Q[:, 0] > xhi - 0.10 * L)]
    finA = (eA[:, 2].max() - zmed) if len(eA) else -1e9
    finB = (eB[:, 2].max() - zmed) if len(eB) else -1e9
    if finA > finB:                    # fin at -X: tail there -> flip nose to +X
        A[0] = -A[0]; A[1] = -A[1]
    T = np.eye(4); T[:3, :3] = A
    ob.data.transform(Matrix(T.tolist()) @ ob.matrix_world)
    ob.matrix_world = Matrix.Identity(4)
    ob.data.update()

def fuselage_profile(ob):
    """Measure the fuselage (axis + radius profile, nose -> tail) and recentre
    the mesh so the fuselage axis sits on Y=Z=0 at mid-body, X centred.
    Works on the vertex cloud: the skin ring dominates the vertex density in
    every slab, so the 55th percentile of radial distance is the skin radius."""
    v = obj_verts(ob)
    xlo, xhi = v[:, 0].min(), v[:, 0].max()
    L = xhi - xlo
    # seed axis from the forward fuselage (pure tube, ahead of wings)
    seed = v[(v[:, 0] > xhi - 0.40 * L) & (v[:, 0] < xhi - 0.16 * L)]
    if len(seed) < 20:
        seed = v[v[:, 0] > xhi - 0.4 * L]
    yc = float(0.5 * (np.percentile(seed[:, 1], 1) + np.percentile(seed[:, 1], 99)))
    zc = float(0.5 * (np.percentile(seed[:, 2], 1) + np.percentile(seed[:, 2], 99)))
    r = 0.25 * ((np.percentile(seed[:, 1], 99) - np.percentile(seed[:, 1], 1))
                + (np.percentile(seed[:, 2], 99) - np.percentile(seed[:, 2], 1)))
    r = max(r, 0.5)
    nb = 40
    xs, ycs, zcs, rs = [], [], [], []
    for k in range(nb - 1, -1, -1):         # nose (high x) -> tail (low x)
        a = xlo + L * k / nb; b = xlo + L * (k + 1) / nb
        q = v[(v[:, 0] >= a) & (v[:, 0] < b)]
        if len(q) < 6:
            continue
        for _ in range(3):
            rad = np.hypot(q[:, 1] - yc, q[:, 2] - zc)
            r_s = max(float(np.percentile(rad, 55)), 0.3)
            shell = q[rad < r_s * 1.35]
            if len(shell) < 6:
                shell = q
            yc_n = float(0.5 * (np.percentile(shell[:, 1], 1) + np.percentile(shell[:, 1], 99)))
            zc_n = float(0.5 * (np.percentile(shell[:, 2], 1) + np.percentile(shell[:, 2], 99)))
            yc = 0.5 * yc + 0.5 * yc_n
            zc = 0.5 * zc + 0.5 * zc_n
        rad = np.hypot(q[:, 1] - yc, q[:, 2] - zc)
        r = float(np.percentile(rad, 55))
        xs.append(0.5 * (a + b)); ycs.append(yc); zcs.append(zc); rs.append(r)
    xs = np.array(xs)[::-1]; ycs = np.array(ycs)[::-1]; zcs = np.array(zcs)[::-1]; rs = np.array(rs)[::-1]
    # light smoothing of the radius profile
    rs_s = rs.copy()
    for i in range(1, len(rs) - 1):
        rs_s[i] = 0.25 * rs[i - 1] + 0.5 * rs[i] + 0.25 * rs[i + 1]
    rs = np.clip(rs_s, 0.2, None)
    xc = 0.5 * (xlo + xhi)
    y0 = float(np.interp(xc, xs, ycs)); z0 = float(np.interp(xc, xs, zcs))
    M = Matrix.Identity(4)
    M[0][3] = -xc; M[1][3] = -y0; M[2][3] = -z0
    ob.data.transform(M)
    ob.data.update()
    prof = {'xs': (xs - xc).tolist(), 'rs': rs.tolist()}
    return {'length': float(L), 'r_mid': float(np.interp(xc, xs, rs)), 'profile': prof}

def r_at(dims, x):
    p = dims['profile']
    return float(np.interp(x, p['xs'], p['rs']))

# ---------------------------------------------------------------------------
def _new_mat(name, rgba, rough=0.8, metal=0.1):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = m.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = rgba
        bsdf.inputs['Roughness'].default_value = rough
        bsdf.inputs['Metallic'].default_value = metal
    return m

def add_box(bm, x0, x1, y0, y1, z0, z1, mi):
    co = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
          (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    vs = [bm.verts.new(c) for c in co]
    for f in [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]:
        bm.faces.new([vs[i] for i in f]).material_index = mi

def add_quad(bm, pts, mi):
    vs = [bm.verts.new(p) for p in pts]
    f = bm.faces.new(vs)
    f.material_index = mi
    return f

def ring_pt(x, rad, ang, yc=0.0, zc=0.0):
    return (x, yc + math.sin(ang) * rad, zc + math.cos(ang) * rad)

def build_interior(ob, recipe, dims, rng):
    me = ob.data
    L = dims['length']
    xa = recipe['cabin'][0] * L
    xb = recipe['cabin'][1] * L
    mats = {
        'floor': _new_mat('int_floor', (0.075, 0.075, 0.08, 1.0), 0.85, 0.2),
        'seat':  _new_mat('int_seat',  (0.46, 0.14, 0.05, 1.0), 0.7, 0.0),
        'seat2': _new_mat('int_seat_b', (0.12, 0.13, 0.15, 1.0), 0.75, 0.1),
        'rib':   _new_mat('int_rib',   (0.30, 0.31, 0.33, 1.0), 0.55, 0.55),
        'liner': _new_mat('int_liner', (0.44, 0.43, 0.40, 1.0), 0.9, 0.0),
        'cable': _new_mat('int_cable', (0.04, 0.04, 0.045, 1.0), 0.9, 0.0),
        'strut': _new_mat('int_strut', (0.16, 0.17, 0.19, 1.0), 0.5, 0.6),
    }
    mi = {}
    for k, m in mats.items():
        me.materials.append(m); mi[k] = len(me.materials) - 1

    bm = bmesh.new()
    bm.from_mesh(me)

    # ---- lower sidewall bins (below the window line); flanks stay open so
    #      the torn skin reveals seats, floor and frames -----------------------
    nseg = max(8, int((xb - xa) / 1.5))
    for i in range(nseg):
        x0 = xa + (xb - xa) * i / nseg
        x1 = xa + (xb - xa) * (i + 1) / nseg
        r0 = r_at(dims, x0) * 0.80; r1 = r_at(dims, x1) * 0.80
        for side in (-1.0, 1.0):
            for j in range(4):
                a0 = side * (1.42 + 0.28 * j)
                a1 = side * (1.42 + 0.28 * (j + 1))
                add_quad(bm, [ring_pt(x0, r0, a0), ring_pt(x0, r0, a1),
                              ring_pt(x1, r1, a1), ring_pt(x1, r1, a0)], mi['liner'])

    # ---- cabin floor ---------------------------------------------------------
    nfx = max(4, int((xb - xa) / 2.4))
    for i in range(nfx):
        x0 = xa + (xb - xa) * i / nfx
        x1 = xa + (xb - xa) * (i + 1) / nfx
        rm = r_at(dims, 0.5 * (x0 + x1))
        zf = -rm * 0.32; wf = rm * 0.72
        add_box(bm, x0, x1, -wf, wf, zf - 0.06, zf, mi['floor'])

    # ---- frames / ribs: thin hollow rings following the taper -----------------
    nrib = max(4, int((xb - xa) / 3.0))
    for i in range(nrib + 1):
        x = xa + (xb - xa) * i / nrib
        rr = r_at(dims, x)
        ro, ri = rr * 0.82, rr * 0.74
        seg = 22
        hw = max(0.05, rr * 0.022)
        for j in range(seg):
            a0 = -math.pi * 0.9 + (math.pi * 1.8) * j / seg
            a1 = -math.pi * 0.9 + (math.pi * 1.8) * (j + 1) / seg
            if math.cos(a0) < -0.55 and math.cos(a1) < -0.55:
                continue
            add_quad(bm, [ring_pt(x - hw, ro, a0), ring_pt(x - hw, ro, a1),
                          ring_pt(x + hw, ro, a1), ring_pt(x + hw, ro, a0)], mi['rib'])
            add_quad(bm, [ring_pt(x - hw, ri, a1), ring_pt(x - hw, ri, a0),
                          ring_pt(x + hw, ri, a0), ring_pt(x + hw, ri, a1)], mi['rib'])
            for a in (a0, a1):
                for rad in (ri, ro):
                    add_quad(bm, [ring_pt(x - hw, rad, a), ring_pt(x + hw, rad, a),
                                  ring_pt(x + hw, rad, a + (a1 - a0) * 0.12), ring_pt(x - hw, rad, a + (a1 - a0) * 0.12)], mi['rib'])
            # side rims (thickness)
            add_quad(bm, [ring_pt(x - hw, ri, a0), ring_pt(x - hw, ro, a0),
                          ring_pt(x - hw, ro, a1), ring_pt(x - hw, ri, a1)], mi['rib'])
            add_quad(bm, [ring_pt(x + hw, ri, a1), ring_pt(x + hw, ro, a1),
                          ring_pt(x + hw, ro, a0), ring_pt(x + hw, ri, a0)], mi['rib'])

    # ---- stringers: longitudinal stiffeners along the inner skin --------------
    nsx = 14
    for a in (-1.35, -0.95, -0.45, 0.45, 0.95, 1.35):
        for i in range(nsx):
            x0 = xa + (xb - xa) * i / nsx
            x1 = xa + (xb - xa) * (i + 1) / nsx
            r0 = r_at(dims, x0) * 0.815; r1 = r_at(dims, x1) * 0.815
            w = 0.10
            add_quad(bm, [ring_pt(x0, r0 * 0.985, a - w * 0.1), ring_pt(x1, r1 * 0.985, a - w * 0.1),
                          ring_pt(x1, r1, a), ring_pt(x0, r0, a)], mi['strut'])
            add_quad(bm, [ring_pt(x0, r0, a), ring_pt(x1, r1, a),
                          ring_pt(x1, r1 * 0.985, a + w * 0.1), ring_pt(x0, r0 * 0.985, a + w * 0.1)], mi['strut'])

    # ---- seat rows -------------------------------------------------------------
    r_mid = dims['r_mid']
    row_pitch = max(0.9, r_mid * 0.30)
    seat_w = max(0.40, r_mid * 0.15)
    rows = int((xb - xa - 2.6) / row_pitch)
    x = xa + 1.2
    for k in range(max(0, rows)):
        cx = x + k * row_pitch
        rm = r_at(dims, cx)
        zf = -rm * 0.32
        banks = [(-0.30, 2), (0.30, 2)] if rm < 3.2 else [(-0.36, 2), (0.36, 3)]
        for side, count in banks:
            for s in range(count):
                off = (s - (count - 1) / 2.0) * (seat_w * 1.06)
                cy = (side + off) * rm
                if cy + seat_w * 0.5 > rm * 0.74:
                    continue
                if rng.random() < 0.16:
                    continue
                tilt = float(rng.normal(0, 0.10))
                sx0 = cx + tilt
                mseat = mi['seat'] if rng.random() < 0.62 else mi['seat2']
                add_box(bm, sx0, sx0 + seat_w * 0.9, cy - seat_w * 0.45, cy + seat_w * 0.45,
                        zf, zf + seat_w * 0.42, mseat)
                add_box(bm, sx0 - 0.10, sx0 - 0.01, cy - seat_w * 0.45, cy + seat_w * 0.45,
                        zf + seat_w * 0.42, zf + seat_w * 1.55, mseat)

    # ---- ceiling cable / duct runs ---------------------------------------------
    for i in range(5):
        ang = -1.1 + i * 0.55
        for k in range(10):
            x0 = xa + (xb - xa) * k / 10.0
            x1 = xa + (xb - xa) * (k + 1) / 10.0
            rr0 = r_at(dims, x0) * 0.74; rr1 = r_at(dims, x1) * 0.74
            w = 0.03
            a = ang + 0.05 * math.sin(k * 1.7 + i)
            add_quad(bm, [ring_pt(x0, rr0 + w, a), ring_pt(x1, rr1 + w, a + 0.02),
                          ring_pt(x1, rr1 - w, a + 0.02), ring_pt(x0, rr0 - w, a)], mi['cable'])

    bm.to_mesh(me)
    bm.free()
    me.update()

# ---------------------------------------------------------------------------
def edit_aircraft(ob, recipe, dims, rng):
    """Delete skin triangles inside tear/panel regions, then build the interior."""
    me = ob.data
    L = dims['length']

    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()

    def boundary_noise(cx, ang):
        return (0.24 * math.sin(cx * 0.55 + ang * 3.0)
                + 0.17 * math.sin(cx * 1.35 - ang * 5.0 + 1.7)
                + 0.10 * math.sin(cx * 2.9 + ang * 9.0))

    cuts = []
    for (x0, x1, ac, aw, depth) in recipe['tears']:
        cuts.append(('tear', x0 * L, x1 * L, ac, aw, depth))
    for (xc, ac, al, aw) in recipe['panels']:
        cuts.append(('panel', (xc - al) * L, (xc + al) * L, ac, aw, 1.0))

    dead = []
    for f in bm.faces:
        c = f.calc_center_median()
        rr = r_at(dims, c.x)
        rad = math.hypot(c.y, c.z)
        if rad > rr * 1.22 or rad < rr * 0.80:
            continue                     # not on the outer skin / not fuselage skin
        ang = math.atan2(c.y, c.z)
        if c.x > 0.46 * L:
            continue                     # keep the cockpit / radome intact
        for kind, xa, xb, ac, aw, depth in cuts:
            if c.x < xa - 0.05 * L or c.x > xb + 0.05 * L:
                continue
            da = ang - ac
            while da > math.pi: da -= 2 * math.pi
            while da < -math.pi: da += 2 * math.pi
            nx = (c.x - 0.5 * (xa + xb)) / (0.5 * (xb - xa) + 1e-6)
            na = da / (aw + 1e-6)
            thr = 1.0 + boundary_noise(c.x * 0.5, ang)
            if kind == 'panel':
                if abs(na) < thr * 0.95 and abs(nx) < 1.0 - 0.15 * abs(na):
                    dead.append(f)
            else:
                if nx * nx + na * na < thr * thr and rad > rr * (1.0 - depth * 0.9) * 0.72:
                    dead.append(f)
            break
    if dead:
        bmesh.ops.delete(bm, geom=list(set(dead)), context='FACES')
    bm.to_mesh(me)
    bm.free()
    me.update()

    build_interior(ob, recipe, dims, rng)

    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = False
    me.update()

# ---------------------------------------------------------------------------
def process(spec, tmp):
    src = os.path.join(SRC, spec['src'])
    local_glb = os.path.join(tmp, spec['node'] + '.glb')
    parts = dae_to_glb.parse(src, '')
    mine = [m for m in parts if m[0].split('/')[0] == spec['node']]
    assert mine, f"no geometry for {spec['node']}"
    dae_to_glb.write_glb(mine, local_glb)

    reset()
    objs = import_glb(local_glb)
    ob = join(objs, spec['key'])
    orient_to_edit_frame(ob)
    dims = fuselage_profile(ob)
    rng = np.random.default_rng(abs(hash(spec['key'])) % 100000)
    edit_aircraft(ob, spec, dims, rng)

    os.makedirs(OUT, exist_ok=True)
    dst = os.path.join(OUT, spec['key'] + '.glb')
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_materials='EXPORT',
                              export_apply=True, use_selection=True)
    v = obj_verts(ob)
    meta = {
        'key': spec['key'], 'title': spec['title'],
        'length': round(float(np.ptp(v[:, 0])), 2),
        'span': round(float(np.ptp(v[:, 1])), 2),
        'height': round(float(np.ptp(v[:, 2])), 2),
        'radius': round(dims['r_mid'], 2),
        'min': [round(float(x), 2) for x in v.min(0)],
        'max': [round(float(x), 2) for x in v.max(0)],
        'tris': int(len(ob.data.polygons)),
        'profile': {'xs': [round(x, 2) for x in dims['profile']['xs']],
                    'rs': [round(x, 2) for x in dims['profile']['rs']]},
    }
    json.dump(meta, open(os.path.join(OUT, spec['key'] + '.json'), 'w'), indent=1)
    print('BUILT', spec['key'], {k: meta[k] for k in ('length', 'span', 'height', 'radius', 'tris')},
          'bytes', os.path.getsize(dst))
    return meta

def main():
    only = None
    if '--only' in sys.argv:
        only = sys.argv[sys.argv.index('--only') + 1]
    tmp = tempfile.mkdtemp(prefix='aircraft_build_')
    try:
        for spec in AIRCRAFT:
            if only and spec['key'] != only:
                continue
            process(spec, tmp)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

if __name__ == '__main__':
    main()
