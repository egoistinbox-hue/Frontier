"""Extract the compiled Egoist vehicle (Frontier .solidarc FREF blob) with materials.

Pipeline
  1. decode the FREF blob  -> per-corner position / normal / part index (240,068 triangles)
  2. read the authoring .blend -> base meshes, materials (Principled BSDF values), mirror modifiers
  3. transfer materials to the compiled triangles with a nearest base-triangle lookup
  4. emit a compact binary (FRV1) + preview renders
"""
import base64
import json
import re
import struct
import os
import sys
import zlib

import numpy as np
import zstandard
from scipy.spatial import cKDTree

import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blend import Blend, ME, OB, MA  # noqa: E402

SRC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'source')
BLEND = os.path.join(SRC_DIR, 'Egoist.blend')
SOLIDARC = os.path.join(SRC_DIR, 'Egoist.solidarc')
HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, 'build')


# ----------------------------------------------------------------------------- FREF
def decode_fref(path):
    d = open(path, 'rb').read()
    m = re.search(rb"GeometryBlob = '([^']*)'", d)
    raw = zstandard.ZstdDecompressor().decompress(base64.b64decode(m.group(1)), max_output_size=1 << 30)
    magic, ver, nu, nc, ns = struct.unpack_from('<4sIIII', raw, 0)
    assert magic == b'FREF' and ver == 1
    dt = np.dtype([('p', '<f4', 3), ('n', '<i2', 3), ('crease', '<u2'), ('part', '<u4')])
    V = np.frombuffer(raw, dtype=dt, count=nu, offset=20)
    D = np.frombuffer(raw, dtype='<u4', count=nc, offset=20 + nu * 24).astype(np.int64)
    idx = np.cumsum((D >> 1) ^ -(D & 1).astype(np.int64))
    assert idx.min() >= 0 and idx.max() < nu
    S = np.frombuffer(raw, dtype=np.dtype([('p0', '<f4', 3), ('p1', '<f4', 3), ('part', '<u4')]), count=ns,
                      offset=20 + nu * 24 + nc * 4)
    return V, idx, S


# ----------------------------------------------------------------------------- blend helpers
def make_resolver(b):
    pos_of = {blk[5]: i for i, blk in enumerate(b.blocks)}
    old_index = {}
    for i, blk in enumerate(b.blocks):
        if blk[2]:
            old_index.setdefault(blk[2], []).append(i)

    def resolve(ptr, after):
        lst = old_index.get(ptr)
        if not lst:
            return None
        if len(lst) == 1:
            return lst[0]
        for i in lst:
            if i > after:
                return i
        return lst[-1]
    return pos_of, resolve


def id_block(b, ptr, code):
    for x in b.blocks:
        if x[0] == code and x[2] == ptr:
            return x
    return None


def quat_to_mat(q):
    w, x, y, z = q
    return np.array([
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


def local_matrix(o):
    m = np.eye(4)
    m[:3, :3] = quat_to_mat(o['quat']) @ np.diag(o['size'])
    m[:3, 3] = o['loc']
    return m


def attr_array(b, name, arr, dtype, itemsize, R):
    if arr is None:
        return None
    rawp, ai = arr
    ri = R[1](rawp, ai)
    if ri is None:
        return None
    p, ln = b.blocks[ri][5], b.blocks[ri][1]
    return np.frombuffer(b.data, dtype=dtype, count=ln // itemsize, offset=p).copy()


def material_props(b, ptr):
    blk = [x for x in b.blocks if x[2] == ptr and x[0] == MA]
    if not blk:
        return {'name': 'None'}
    m = b.parse_block(blk[0])
    out = {'name': m['id']['name'].decode('latin1').rstrip('\0')[2:]}
    nt = m.get('*nodetree')
    if nt and nt in b.by_old:
        tree = b.parse('bNodeTree', b.by_old[nt][0])
        node = tree['nodes']['*first']
        while node and node in b.by_old:
            n = b.parse('bNode', b.by_old[node][0])
            idname = n['idname'].decode('latin1').rstrip('\0')
            if idname == 'ShaderNodeBsdfPrincipled':
                sock = n['inputs']['*first']
                while sock and sock in b.by_old:
                    s = b.parse('bNodeSocket', b.by_old[sock][0])
                    nm = s['name'].decode('latin1').rstrip('\0')
                    dv = s.get('*default_value')
                    if dv and dv in b.by_old:
                        p = b.by_old[dv][0]
                        st = b.structs[b.by_old[dv][3]]['type']
                        if st == 'bNodeSocketValueRGBA':
                            out[nm] = list(struct.unpack_from('<4f', b.data, p))
                        elif st == 'bNodeSocketValueFloat':
                            out[nm] = struct.unpack_from('<f', b.data, p + 4)[0]
                    sock = s['*next']
            node = n['*next']
    return out


def mesh_geometry(b, blk, R):
    """World-space triangles + per-triangle material slot index for one mesh datablock."""
    bi = R[0][blk[5]]
    m = b.parse_block(blk)
    st = m['attribute_storage']
    attrs = {}
    if st and st.get('*dna_attributes'):
        ai = R[1](st['*dna_attributes'], bi)
        if ai is not None:
            p = b.blocks[ai][5]
            A = b.struct_by_name['Attribute']
            for i in range(st['dna_attributes_num']):
                o = p + i * A['size']
                namep = struct.unpack_from('<Q', b.data, o)[0]
                dt, dom, stt = struct.unpack_from('<hbb', b.data, o + 8)
                datap = struct.unpack_from('<Q', b.data, o + 16)[0]
                arr = None
                if datap:
                    di = R[1](datap, ai)
                    if di is not None and b.structs[b.blocks[di][3]]['type'] == 'AttributeArray':
                        rawp = struct.unpack_from('<Q', b.data, b.blocks[di][5])[0]
                        arr = (rawp, di)
                attrs[b.cstr(namep)] = (dt, dom, stt, arr)
    pos = attr_array(b, 'position', attrs.get('position', (0, 0, 0, None))[3], '<f4', 4, R)
    if pos is None or len(pos) == 0:
        return np.zeros((0, 3)), np.zeros((0, 3), dtype=np.int64), np.zeros(0, dtype=np.int32), []
    pos = pos.reshape(-1, 3)
    cv = attr_array(b, '.corner_vert', attrs.get('.corner_vert', (0, 0, 0, None))[3], '<i4', 4, R)
    offs = attr_array(b, '.face_offset_indices', attrs.get('.face_offset_indices', (0, 0, 0, None))[3], '<i4', 4, R)
    if offs is None:
        po = m.get('*poly_offset_indices')
        if po:
            pi = R[1](po, bi)
            if pi is not None:
                p, ln = b.blocks[pi][5], b.blocks[pi][1]
                offs = np.frombuffer(b.data, dtype='<i4', count=ln // 4, offset=p).copy()
    mi = attr_array(b, 'material_index', attrs.get('material_index', (0, 0, 0, None))[3], '<i4', 4, R)
    if offs is None or cv is None or len(offs) < 2:
        return pos, np.zeros((0, 3), dtype=np.int64), np.zeros(0, dtype=np.int32), []
    if mi is None:
        mi = np.zeros(len(offs) - 1, dtype=np.int32)
    mats = []
    matp = m.get('*mat')
    if matp:
        mi_blk = R[1](matp, bi)
        if mi_blk is not None:
            p = b.blocks[mi_blk][5]
            for i in range(m['totcol']):
                mats.append(struct.unpack_from('<Q', b.data, p + i * 8)[0])
    counts = np.diff(offs)
    tri = []
    tri_mat = []
    for f in range(len(counts)):
        c0 = int(offs[f])
        n = int(counts[f])
        for k in range(1, n - 1):
            tri.append((cv[c0], cv[c0 + k], cv[c0 + k + 1]))
            tri_mat.append(mi[f])
    return pos, np.array(tri, dtype=np.int64).reshape(-1, 3), np.array(tri_mat, dtype=np.int32), mats


def apply_mirrors(b, obj, pos, tri, tri_mat):
    """Apply the Mirror modifiers of an object (local space, plane through local origin)."""
    for mptr, typ, sname, mname in obj['mods']:
        if sname != 'MirrorModifierData':
            continue
        p = b.by_old[mptr][0]
        md = b.parse('MirrorModifierData', p)
        flag = md['flag']
        axes = [i for i in range(3) if flag & (1 << i)]
        mob = md.get('*mirror_ob')
        n_local = {}
        if mob and mob in b.by_old:
            ob2 = id_block(b, mob, OB)
            o2 = b.parse_block(ob2)
            w2 = world_matrix(b, o2)
            for i in axes:
                nw = w2[:3, i]
                nl = np.linalg.inv(obj['_world'])[:3, :3] @ nw
                n_local[i] = nl / np.linalg.norm(nl)
        else:
            for i in axes:
                e = np.zeros(3)
                e[i] = 1.0
                n_local[i] = e
        for i in axes:
            n = n_local[i]
            newp = pos - 2.0 * (pos @ n)[:, None] * n
            pos = np.concatenate([pos, newp])
            tri = np.concatenate([tri, tri[:, ::-1] + len(pos) - len(newp)])
            tri_mat = np.concatenate([tri_mat, tri_mat])
    return pos, tri, tri_mat


def world_matrix(b, o):
    if '_world' in o:
        return o['_world']
    local = local_matrix(o)
    par = o.get('*parent')
    if par and par in b.by_old:
        pb = [x for x in b.blocks if x[2] == par and x[0] == OB][0]
        po = b.object(pb)
        pw = world_matrix(b, po)
        pinv = np.array(o['parentinv'], dtype=np.float64).reshape(4, 4).T
        w = pw @ pinv @ local
    else:
        w = local
    o['_world'] = w
    return w


def iou(a0, a1, b0, b1):
    lo = np.maximum(a0, b0)
    hi = np.minimum(a1, b1)
    inter = np.prod(np.maximum(hi - lo, 0))
    va = np.prod(a1 - a0)
    vb = np.prod(b1 - b0)
    return inter / max(va + vb - inter, 1e-9)


def main():
    V, idx, S = decode_fref(SOLIDARC)
    P = V['p'][idx].astype(np.float64)
    N = V['n'][idx].astype(np.float64) / 32767.0
    part = V['part'][idx].reshape(-1, 3)[:, 0]
    T = P.reshape(-1, 3, 3)
    print('triangles', len(T), 'bbox', P.min(0), P.max(0))
    np.save(OUT_DIR + '/egoist_part.npy', part)

    b = Blend(BLEND)
    R = make_resolver(b)
    meshes = {x[2]: x for x in b.blocks if x[0] == ME}
    objs = []
    for x in b.blocks:
        if x[0] != OB:
            continue
        o = b.object(x)
        if o['type'] != 1 or o['data'] not in meshes:
            continue
        pos, tri, tri_mat, mats = mesh_geometry(b, meshes[o['data']], R)
        w = world_matrix(b, o)
        o['_world'] = w
        pos, tri, tri_mat = apply_mirrors(b, o, pos.astype(np.float64), tri, tri_mat)
        wp = pos @ w[:3, :3].T + w[:3, 3]
        if len(tri) == 0:
            continue
        cen = wp[tri].mean(1)
        objs.append({'name': o['name'], 'tri': tri, 'wp': wp, 'cen': cen, 'mat': tri_mat, 'mats': mats,
                     'b0': wp.min(0), 'b1': wp.max(0), 'mods': [m[2] for m in o['mods']]})
    print('mesh objects', len(objs))
    for j, o in enumerate(objs):
        print('  obj %2d %-22s tris %6d mats %s' % (j, o['name'], len(o['tri']), [material_props(b, int(p))['name'] for p in o['mats']]))

    # ---- part -> object assignment by bounding-box IoU
    nparts = int(part.max()) + 1
    pb = [(P.reshape(-1, 3, 3)[part == k].reshape(-1, 3).min(0), P.reshape(-1, 3, 3)[part == k].reshape(-1, 3).max(0))
          for k in range(nparts)]
    score = np.zeros((nparts, len(objs)))
    for k in range(nparts):
        for j, o in enumerate(objs):
            score[k, j] = iou(pb[k][0], pb[k][1], o['b0'], o['b1'])
    used = set()
    mapping = {}
    order = np.dstack(np.unravel_index(np.argsort(-score, axis=None), score.shape))[0]
    for k, j in order:
        k, j = int(k), int(j)
        if k in mapping or j in used or score[k, j] < 0.02:
            continue
        mapping[k] = j
        used.add(j)
    for k in range(nparts):
        if k in mapping:
            o = objs[mapping[k]]
            print('part %2d -> %-22s iou %.2f tris %6d  bbox %s %s' % (k, o['name'], score[k, mapping[k]], (part == k).sum(), pb[k][0].round(0).tolist(), pb[k][1].round(0).tolist()))
        else:
            print('part %2d -> ??? best %s %.3f' % (k, objs[int(np.argmax(score[k]))]['name'], score[k].max()))
    print('unmatched objects', [o['name'] for j, o in enumerate(objs) if j not in used])

    # ---- exact material transfer: compiled parts are subdivision surfaces of the base meshes, so
    #      compiled triangle t belongs to base triangle t // 4**level (validated per chunk)
    def chunk_test(o, Pk, f, offset):
        base = o['wp'][o['tri']]
        n0, n1, n2 = base[:, 0], base[:, 1], base[:, 2]
        fn = np.cross(n1 - n0, n2 - n0)
        area = np.linalg.norm(fn, axis=1)
        fn = fn / np.maximum(area, 1e-12)[:, None]
        n = min(len(base), (len(Pk) - offset) // f)
        if n < 8:
            return 0.0, None
        cc = Pk[offset:offset + n * f].reshape(n, f, 3, 3).mean((1, 2))
        d = np.abs(((cc - n0[:n]) * fn[:n]).sum(1))
        v0, v1, v2 = n1[:n] - n0[:n], n2[:n] - n0[:n], cc - n0[:n]
        d00, d01, d11 = (v0 * v0).sum(1), (v0 * v1).sum(1), (v1 * v1).sum(1)
        d20, d21 = (v2 * v0).sum(1), (v2 * v1).sum(1)
        den = d00 * d11 - d01 * d01
        den = np.where(np.abs(den) < 1e-12, 1e-12, den)
        bv, bw = (d11 * d20 - d01 * d21) / den, (d00 * d21 - d01 * d20) / den
        bu = 1 - bv - bw
        inside = (bu > -0.3) & (bv > -0.3) & (bw > -0.3)
        tol = 0.02 + 0.16 * np.sqrt(np.maximum(area[:n], 0))
        ok = (d < tol) & inside
        return float(ok.mean()), ok

    chunk_ptr = np.full(len(T), -1, dtype=np.int64)
    for k in range(nparts):
        sel = np.where(part == k)[0]
        best = None
        for j, o in enumerate(objs):
            for f in (1, 4, 16, 64):
                if len(sel) < len(o['tri']) * f * 0.9 or len(sel) > len(o['tri']) * f * 1.15 + 64:
                    continue
                for off in (0, len(sel) % f, f, 2 * f):
                    if off >= len(sel):
                        continue
                    frac, ok = chunk_test(o, T[sel], f, off)
                    if best is None or frac > best[0]:
                        best = (frac, j, f, off, ok)
        if best and best[0] > 0.9:
            frac, j, f, off, ok = best
            o = objs[j]
            n = len(ok)
            idx = np.repeat(np.arange(n), f)
            ptrs = np.array(o['mats'] + [0], dtype=np.int64)[o['mat'][idx]]
            sl = sel[off:off + n * f]
            chunk_ptr[sl[ok[idx]]] = ptrs[ok[idx]]
            print('part %2d chunk-mapped to %-22s f=%-2d off=%-3d valid %.3f' % (k, o['name'], f, off, frac))
        else:
            print('part %2d no chunk map (best %s)' % (k, None if best is None else '%.2f %s' % (best[0], objs[best[1]]['name'])))
    np.save(OUT_DIR + '/egoist_chunkptr.npy', chunk_ptr)

    # ---- material transfer: nearest base triangle (all objects), prefer the matched object
    all_cen = np.concatenate([o['cen'] for o in objs])
    all_obj = np.concatenate([np.full(len(o['cen']), j) for j, o in enumerate(objs)])
    all_mat = np.concatenate([o['mat'] for o in objs])
    all_ptr = np.concatenate([np.array(o['mats'] + [0], dtype=np.int64)[o['mat']] for o in objs])
    tree = cKDTree(all_cen)
    tc = T.mean(1)
    dist, nn = tree.query(tc, workers=-1)
    print('nearest dist: median %.2f p95 %.2f max %.2f' % (np.median(dist), np.percentile(dist, 95), dist.max()))
    src_obj = all_obj[nn]
    # second pass restricted to the matched object when the part is mapped
    mat_ptr = np.zeros(len(T), dtype=np.int64)
    for k in range(nparts):
        sel = np.where(part == k)[0]
        if k in mapping:
            j = mapping[k]
            o = objs[j]
            t2 = cKDTree(o['cen'])
            d2, n2 = t2.query(tc[sel], workers=-1)
            close = d2 < max(6.0, np.percentile(d2, 90))
            ptr = np.where(close, np.array(o['mats'] + [0], dtype=np.int64)[o['mat'][n2]], all_ptr[nn[sel]])
        else:
            ptr = all_ptr[nn[sel]]
        mat_ptr[sel] = np.where(chunk_ptr[sel] >= 0, chunk_ptr[sel], ptr)
    props = {}
    for p in np.unique(mat_ptr):
        props[int(p)] = material_props(b, int(p))
    json.dump({str(k): v for k, v in props.items()}, open(OUT_DIR + '/egoist_materials.json', 'w'), indent=1)
    for k, v in props.items():
        bc = v.get('Base Color')
        print('%-18s tris %6d base %s metal %s rough %s trans %s alpha %s emis %s' % (
            v['name'], int((mat_ptr == k).sum()),
            None if bc is None else [round(x, 2) for x in bc[:3]], v.get('Metallic'), v.get('Roughness'),
            v.get('Transmission Weight'), v.get('Alpha'), v.get('Emission Strength')))
    # ---- label smoothing over the compiled mesh (removes nearest-neighbour speckle)
    from scipy.sparse import coo_matrix
    nt = len(T)
    inc = coo_matrix((np.ones(len(idx), dtype=np.float32), (idx, np.repeat(np.arange(nt), 3))), shape=(len(V), nt)).tocsr()
    adj = (inc.T @ inc).tocsr()
    adj.setdiag(0)
    adj.eliminate_zeros()
    adj.data[:] = 1.0
    labels = np.unique(mat_ptr, return_inverse=True)
    lab = labels[1].copy()
    for it in range(40):
        votes = np.zeros((nt, len(labels[0])), dtype=np.float32)
        for k in range(len(labels[0])):
            votes[:, k] = adj @ (lab == k).astype(np.float32)
        new = votes.argmax(1)
        lab = np.where(votes.max(1) > 0, new, lab)
    mat_ptr = labels[0][lab]
    print('after smoothing:')
    for k, v in props.items():
        print('   %-18s tris %6d' % (v['name'], int((mat_ptr == k).sum())))
    np.save(OUT_DIR + '/egoist_matptr.npy', mat_ptr)


if __name__ == '__main__':
    import os
    os.makedirs(OUT_DIR, exist_ok=True)
    main()
