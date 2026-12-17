"""Convert SketchUp COLLADA (.dae) exports into GLB so Blender can load them.

bpy 5.0 dropped the Collada importer, so this standalone parser reads the
COLLADA mesh data (triangles + float arrays + p indices + node transforms +
material colours) and writes a .glb that `bpy.ops.import_scene.gltf` ingests.
"""
import sys, os, re, json, struct
import xml.etree.ElementTree as ET

NS = {'c': 'http://www.collada.org/2005/11/COLLADASchema'}
def q(t): return '{http://www.collada.org/2005/11/COLLADASchema}' + t

IDENT = (1.0,0,0,0, 0,1.0,0,0, 0,0,1.0,0, 0,0,0,1.0)
LOCAL = True   # set False via --world to bake SketchUp instance placement matrices

def mul(a, b):
    # column-major 4x4: a*b
    out = [0.0]*16
    for c in range(4):
        for r in range(4):
            out[c*4+r] = sum(a[k*4+r]*b[c*4+k] for k in range(4))
    return out

def xform_point(m, p):
    x, y, z = p
    return (m[0]*x + m[4]*y + m[8]*z + m[12],
            m[1]*x + m[5]*y + m[9]*z + m[13],
            m[2]*x + m[6]*y + m[10]*z + m[14])

def parse_matrix(text):
    v = [float(x) for x in text.split()]
    if len(v) != 16: return IDENT
    return v

def parse(path, out_path, strip_lines=True, scale=0.0254, split_dir=None):
    tree = ET.parse(path)
    root = tree.getroot()
    # ---- materials ----
    mat_color = {}
    mat_name = {}
    for mat in root.iter(q('material')):
        mid = mat.get('id')
        mat_name[mid] = mat.get('name') or mid
        eff = mat.find(q('instance_effect'))
        color = (0.7, 0.7, 0.7, 1.0)
        if eff is not None:
            eid = eff.get('url', '').lstrip('#')
            for e in root.iter(q('effect')):
                if e.get('id') == eid:
                    d = e.find('.//' + q('diffuse'))
                    if d is not None:
                        c = d.find(q('color'))
                        if c is not None:
                            v = [float(x) for x in c.text.split()]
                            color = (v[0], v[1], v[2], v[3] if len(v) > 3 else 1.0)
        mat_color[mid] = color
        if not color[3] or color[3] == 1.0:
            # keep SketchUp's material colour; PNG textures (if ever present) are ignored
            pass
    # ---- geometries: id -> list of (positions, indices, material_ids) ----
    geom = {}
    for g in root.iter(q('geometry')):
        gid = g.get('id')
        mesh = g.find(q('mesh'))
        if mesh is None: continue
        sources = {}
        for s in mesh.findall(q('source')):
            fa = s.find(q('float_array'))
            stride = 3
            acc = s.find(q('technique_common'))
            if acc is not None:
                a = acc.find(q('accessor'))
                if a is not None: stride = int(a.get('stride', '3'))
            vals = [float(x) for x in fa.text.split()] if fa is not None and fa.text else []
            sources[s.get('id')] = (vals, stride)
        # map <vertices id> -> position source id
        verts_src = {}
        for v in mesh.findall(q('vertices')):
            for inp in v.findall(q('input')):
                if inp.get('semantic') == 'POSITION':
                    verts_src[v.get('id')] = inp.get('source', '').lstrip('#')
        tris = []
        for t in mesh.findall(q('triangles')):
            inputs = t.findall(q('input'))
            pos_off, vtx_off, vert_off, stride = None, None, None, 0
            ninputs = 0
            for inp in inputs:
                off = int(inp.get('offset', '0'))
                stride = max(stride, off + 1)
                ninputs += 1
                if inp.get('semantic') == 'VERTEX':
                    vert_off = off
                    vref = inp.get('source', '').lstrip('#')
                    verts_id = verts_src.get(vref, vref)
            if vert_off is None: continue
            vals, s_stride = sources.get(verts_id, ([], 3))
            p_el = t.find(q('p'))
            if p_el is None or not p_el.text: continue
            p = [int(x) for x in p_el.text.split()]
            mat = t.get('material')
            count = int(t.get('count', '0'))
            idx = []
            for i in range(count):
                base = i * 3 * stride
                for j in range(3):
                    vi = p[base + j*stride + vert_off]
                    idx.append(vi)
            tris.append((vals, s_stride, idx, mat))
        geom[gid] = tris
    # ---- nodes ----
    nodes_by_id = {n.get('id'): n for n in root.iter(q('node')) if n.get('id')}
    meshes_out = []   # (name, positions, indices, color)
    root_label = ['']
    def visit(node, parent_m, skip_self=False):
        m = list(parent_m)
        for child in ([] if skip_self else node):
            tag = child.tag
            if tag == q('matrix'):
                m = mul(m, parse_matrix(child.text))
            elif tag == q('translate'):
                v = [float(x) for x in child.text.split()]
                t = list(IDENT); t[12], t[13], t[14] = v
                m = mul(m, t)
            elif tag == q('scale'):
                v = [float(x) for x in child.text.split()]
                s = list(IDENT); s[0], s[5], s[10] = v
                m = mul(m, s)
            elif tag == q('lookat') or tag == q('rotate'):
                pass
        name = (root_label[0] + '/' if root_label[0] else '') + (node.get('name') or node.get('id') or 'node')
        for ig in node.findall(q('instance_geometry')):
            gid = ig.get('url', '').lstrip('#')
            if gid not in geom: continue
            # material binding map symbol -> material id
            bind = {}
            bm = ig.find(q('bind_material'))
            if bm is not None:
                for im in bm.iter(q('instance_material')):
                    bind[im.get('symbol')] = im.get('target', '').lstrip('#')
            for (vals, s_stride, idx, mat_sym) in geom[gid]:
                mid = bind.get(mat_sym)
                color = mat_color.get(mid, (0.75, 0.75, 0.75, 1.0))
                mname = mat_name.get(mid, 'unknown')
                pos = []
                for vi in idx:
                    p = vals[vi*s_stride: vi*s_stride + 3]
                    pos.append(xform_point(m, p))
                # positions were compacted per-corner, so indices are sequential
                meshes_out.append((name + '_' + gid + '_' + (mat_sym or ''), pos,
                                   list(range(len(pos))), color + (mname,)))
        for inst in node.findall(q('instance_node')):
            ref = nodes_by_id.get(inst.get('url', '').lstrip('#'))
            if ref is not None:
                visit(ref, m)
        for ch in node.findall(q('node')):
            visit(ch, m)
    # find visual scene top node(s)
    vs = None
    for v in root.iter(q('visual_scene')):
        vs = v; break
    if vs is not None:
        for ch in vs.findall(q('node')):
            for top in ch.findall(q('node')):
                # Split mode wants each aircraft in its own modelling frame, so the
                # top-level placement matrix (SketchUp instance transform) is skipped
                # and only the internal hierarchy is baked. Without --local the
                # full world transform is applied (matches what SketchUp shows).
                root_label[0] = top.get('name') or ''
                if LOCAL:
                    visit(top, IDENT, skip_self=True)
                else:
                    visit(top, IDENT)
            root_label[0] = ''
    return meshes_out


def write_glb(meshes, out_path, scale=0.0254, group_by='name'):
    """Write collected (name, positions, indices, color) parts to a single GLB."""
    buffers = bytearray()
    buffer_views = []
    accessors = []
    gl_materials = []
    gl_meshes = []
    gl_nodes = []

    def add_view(data, target=None):
        off = len(buffers)
        buffers.extend(data)
        while len(buffers) % 4:
            buffers.append(0)
        bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target:
            bv['target'] = target
        buffer_views.append(bv)
        return len(buffer_views) - 1

    mat_index = {}

    def get_mat(color):
        key = tuple(round(c, 3) for c in color[:3])
        if key in mat_index:
            return mat_index[key]
        gl_materials.append({'name': (color[4] if len(color) > 4 else 'm%d' % len(gl_materials)),
                             'pbrMetallicRoughness': {
                                 'baseColorFactor': [color[0], color[1], color[2], 1.0],
                                 'metallicFactor': 0.1, 'roughnessFactor': 0.7},
                             'doubleSided': True})
        mat_index[key] = len(gl_materials) - 1
        return mat_index[key]

    from collections import defaultdict
    grouped = defaultdict(list)
    for name, pos, idx, color in meshes:
        grouped[name].append((name, pos, idx, color))
    for gname, parts in grouped.items():
        prims = []
        for (name, pos, idx, color) in parts:
            # keep the raw SketchUp frame (x lateral, y down, z length); Blender
            # re-aligns, edits and re-exports in standard glTF Y-up.
            flat = [c * scale for p in pos for c in p]
            arr = struct.pack('<%df' % len(flat), *flat)
            pos_acc = len(accessors)
            accessors.append({'bufferView': add_view(arr, 34962), 'componentType': 5126,
                              'count': len(pos), 'type': 'VEC3',
                              'min': [min(flat[i::3]) for i in range(3)],
                              'max': [max(flat[i::3]) for i in range(3)]})
            iarr = struct.pack('<%dI' % len(idx), *idx)
            idx_acc = len(accessors)
            accessors.append({'bufferView': add_view(iarr, 34963), 'componentType': 5125,
                              'count': len(idx), 'type': 'SCALAR'})
            prims.append({'attributes': {'POSITION': pos_acc}, 'indices': idx_acc,
                          'material': get_mat(color), 'mode': 4})
        gl_meshes.append({'name': gname, 'primitives': prims})
        gl_nodes.append({'name': gname, 'mesh': len(gl_meshes) - 1})
    scene = {'nodes': list(range(len(gl_nodes)))}
    gltf = {'asset': {'version': '2.0', 'generator': 'dae_to_glb.py'},
            'scene': 0, 'scenes': [scene], 'nodes': gl_nodes, 'meshes': gl_meshes,
            'materials': gl_materials, 'accessors': accessors, 'bufferViews': buffer_views,
            'buffers': [{'byteLength': len(buffers)}]}
    js = json.dumps(gltf, separators=(',', ':')).encode('utf8')
    while len(js) % 4:
        js += b' '
    while len(buffers) % 4:
        buffers.append(0)
    total = 12 + 8 + len(js) + 8 + len(buffers)
    with open(out_path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, total))
        f.write(struct.pack('<I4s', len(js), b'JSON'))
        f.write(js)
        f.write(struct.pack('<I4s', len(buffers), b'BIN\x00'))
        f.write(buffers)
    print('wrote', out_path, 'groups', len(gl_nodes), 'parts', len(meshes),
          'tris', sum(len(m[2]) // 3 for m in meshes), 'bytes', total)


if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('dst', nargs='?')
    ap.add_argument('--split-dir')
    ap.add_argument('--world', action='store_true')
    a = ap.parse_args()
    if a.world:
        globals()['LOCAL'] = False
    meshes = parse(a.src, a.dst or '')
    if a.split_dir:
        os.makedirs(a.split_dir, exist_ok=True)
        buckets = {}
        for m in meshes:
            key = m[0].split('/')[0] or 'root'
            buckets.setdefault(key, []).append(m)
        for key, parts in buckets.items():
            fn = os.path.join(a.split_dir, re.sub(r'[^A-Za-z0-9_.-]', '_', key) + '.glb')
            write_glb(parts, fn)
    else:
        write_glb(meshes, a.dst)
