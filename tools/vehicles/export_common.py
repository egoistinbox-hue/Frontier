"""Shared exporter for Frontier vehicle meshes -> compact FRV1 binary wrapped in a JS file.

FRV1 layout (little endian, sections 4-byte aligned)
  0  char[4]  'FRV1'
  4  u16      version (1)
  6  u16      flags (bit0: indices are u16)
  8  u32      vertexCount
 12  u32      triCount
 16  u32      lineCount
 20  f32[3]   bbox min
 32  f32[3]   bbox max
 44  u32      reserved
 48  u16[3]*vertexCount   positions, quantised to bbox
     i8[4]*vertexCount    normals (xyz, pad)
     u32|u16[3]*triCount  indices
     u8[2*triCount]       per triangle: group | wheel << 4, part
     u16[6]*lineCount     feature line segments (p0, p1), quantised like positions
"""
import base64
import json
import struct
import zlib

import numpy as np

GROUP = dict(paint=0, glass=1, rubber=2, rim=3, trim=4, interior=5, light_front=6, light_rear=7,
             accent=8, chrome=9, plastic=10, brake=11, canopy=12, caliper=13)


def to_three(P):
    """Frontier coords (+X forward, +Y left, +Z up) -> three.js coords (+X left, +Y up, +Z forward)."""
    P = np.asarray(P, dtype=np.float64)
    return np.stack([P[..., 1], P[..., 2], P[..., 0]], -1)


def _pad(b):
    return b + b'\0' * ((4 - len(b) % 4) % 4)


def sharp_edges(P, G, angle_deg=32.0):
    """Feature edges of a triangle soup: boundary edges, group borders and creases above angle_deg."""
    T = len(P)
    q = np.round(P.reshape(-1, 3) * 20000.0).astype(np.int64)          # 0.5 mm weld grid
    _, inv = np.unique(q, axis=0, return_inverse=True)
    inv = inv.reshape(T, 3)
    fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    e = np.concatenate([inv[:, [0, 1]], inv[:, [1, 2]], inv[:, [2, 0]]])
    t = np.concatenate([np.arange(T), np.arange(T), np.arange(T)])
    key = np.minimum(e[:, 0], e[:, 1]) * (1 << 32) + np.maximum(e[:, 0], e[:, 1])
    order = np.argsort(key, kind='stable')
    key, t, e = key[order], t[order], e[order]
    brk = np.flatnonzero(np.diff(key)) + 1
    starts = np.concatenate([[0], brk])
    ends = np.concatenate([brk, [len(key)]])
    cnt = ends - starts
    lines = []
    cosang = np.cos(np.radians(angle_deg))
    two = np.where(cnt == 2)[0]
    if len(two):
        s = starts[two]
        ta, tb = t[s], t[s + 1]
        dot = (fn[ta] * fn[tb]).sum(1)
        sel = (dot < cosang) | (G[ta] != G[tb])
        s = s[sel]
        a, b = e[s, 0], e[s, 1]
    else:
        s = np.zeros(0, dtype=np.int64)
        a, b = np.zeros(0, dtype=np.int64), np.zeros(0, dtype=np.int64)
    one = np.where(cnt == 1)[0]
    if len(one):
        s1 = starts[one]
        a = np.concatenate([a, e[s1, 0]])
        b = np.concatenate([b, e[s1, 1]])
    pos = P.reshape(-1, 3)
    return np.stack([pos[a], pos[b]], 1)


def write_vehicle(path_js, key, meta, P, N, G, W, lines=None, part=None):
    """P (T,3,3), N (T,3,3) unit normals, G (T,) group ids, W (T,) wheel ids, lines (L,2,3), all in Frontier
    coordinates; the writer converts positions, normals and lines to three.js axes."""
    T = len(P)
    P = to_three(P)                       # callers pass Frontier coordinates (+X fwd, +Y left, +Z up)
    N = to_three(N)
    if lines is not None and len(lines):
        lines = to_three(lines)
    pc = P.reshape(-1, 3).astype(np.float64)
    nc = N.reshape(-1, 3).astype(np.float64)
    nc /= np.maximum(np.linalg.norm(nc, axis=1, keepdims=True), 1e-9)
    lo, hi = pc.min(0), pc.max(0)
    span = np.maximum(hi - lo, 1e-9)
    qp = np.round((pc - lo) / span * 65535.0).astype(np.uint16)
    qn = np.clip(np.round(nc * 127.0), -127, 127).astype(np.int8)
    partc = np.zeros(T, dtype=np.uint8) if part is None else np.asarray(part, dtype=np.uint8)
    dt = np.dtype([('p', '<u2', 3), ('n', 'i1', 3), ('k', 'u1')])
    rec = np.empty(len(qp), dtype=dt)
    rec['p'] = qp
    rec['n'] = qn
    rec['k'] = np.repeat(partc, 3)
    uniq, first, inv = np.unique(rec, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    vc = len(uniq)
    small = vc <= 65535
    idx = inv.astype(np.uint16 if small else np.uint32)
    grp = np.empty((T, 2), dtype=np.uint8)
    grp[:, 0] = np.asarray(G, dtype=np.uint8) | (np.asarray(W, dtype=np.uint8) << 4)
    grp[:, 1] = partc
    nrm = np.zeros((vc, 4), dtype=np.int8)
    nrm[:, :3] = uniq['n']
    out = bytearray()
    out += struct.pack('<4sHHIII3f3fI', b'FRV1', 1, 1 if small else 0, vc, T, 0 if lines is None else len(lines),
                       lo[0], lo[1], lo[2], hi[0], hi[1], hi[2], 0)
    assert len(out) == 48
    out += _pad(uniq['p'].astype('<u2').tobytes())
    out += _pad(nrm.tobytes())
    out += _pad(idx.astype('<u2' if small else '<u4').tobytes())
    out += _pad(grp.tobytes())
    if lines is not None and len(lines):
        ql = np.round((lines.reshape(-1, 3) - lo) / span * 65535.0).astype('<u2')
        out += _pad(ql.tobytes())
    comp = zlib.compress(bytes(out), 9)
    meta = dict(meta)
    meta.update({'vertices': int(vc), 'triangles': int(T), 'lines': 0 if lines is None else int(len(lines)),
                 'bytes': len(out), 'compressed': len(comp)})
    with open(path_js, 'w') as f:
        f.write('/* Frontier vehicle asset "%s" - generated by tools/vehicles, do not edit.\n' % key)
        f.write('   FRV1 mesh, zlib-compressed, base64. %d triangles, %d vertices, %d feature lines. */\n' % (T, vc, meta['lines']))
        f.write('(function () {\n  var V = (window.FRONTIER_VEHICLES = window.FRONTIER_VEHICLES || {});\n')
        f.write('  V[%s] = {\n    meta: %s,\n    data: "%s"\n  };\n})();\n' % (json.dumps(key), json.dumps(meta), base64.b64encode(comp).decode('ascii')))
    print('%s: %d tris, %d verts, %d lines, raw %.2f MB, zlib %.2f MB, js %.2f MB' % (
        key, T, vc, meta['lines'], len(out) / 1e6, len(comp) / 1e6, (len(out) + 0) / 1e6))
    return meta
