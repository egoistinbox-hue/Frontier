"""Export the three generic control vehicles (FCT1 .face files) as FRV1 assets.

Assembly follows Engine/Codecs/ControlVehicleSurfaceDecoder.cpp:
  body at origin, wheels at the mount points, right side mirrored in Y with flipped winding,
  rim scaled by 0.34460 / 0.344818, Z shifted by -0.11285 + 0.530 and the whole vehicle
  moved so that min Z = 0.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from export_common import GROUP, sharp_edges, to_three, write_vehicle  # noqa: E402

os.path.dirname(os.path.abspath(__file__))
SRC_DIR = os.path.join(HERE, 'source')
SRC = SRC_DIR
OUT = os.path.join(HERE, '..', '..', 'assets', 'vehicles')

SLOTS = ['BodyCoat', 'CanopyGloss', 'VehicleGlass', 'VehiclePlastic', 'TyreRubber', 'RimAlloy', 'WheelCapAccent',
         'BrakeDisc', 'VehicleTrim', 'HeadlightLens', 'TaillightLens']
BODY_SLOT = {6: 'BodyCoat', 7: 'VehicleGlass', 8: 'VehiclePlastic', 9: 'CanopyGloss', 10: 'WheelCapAccent',
             11: 'BrakeDisc', 12: 'VehicleTrim', 13: 'HeadlightLens', 14: 'TaillightLens'}
BODY_GROUP = {'BodyCoat': 'paint', 'CanopyGloss': 'canopy', 'VehicleGlass': 'glass', 'VehiclePlastic': 'plastic',
              'WheelCapAccent': 'accent', 'BrakeDisc': 'brake', 'VehicleTrim': 'trim',
              'HeadlightLens': 'light_front', 'TaillightLens': 'light_rear'}
RIM_SCALE = {'front': 0.34460, 'rear': 0.344818}
MOUNTS = {'front': (1.7274, 1.0475, 0.0914), 'rear': (-1.6686, 1.0475, 0.0914)}


def read_face(path):
    d = open(path, 'rb').read()
    magic, v, f, mask = struct_unpack(d)
    assert magic == b'FCT1'
    o = 48
    P = np.frombuffer(d, dtype='<f4', count=v * 3, offset=o).reshape(-1, 3).astype(np.float64)
    o += v * 12
    I = np.frombuffer(d, dtype='<u4', count=f * 3, offset=o).reshape(-1, 3).astype(np.int64)
    o += f * 12
    G = np.frombuffer(d, dtype='<u4', count=f, offset=o).copy()
    o += f * 4
    N = None
    if mask & 1:
        N = np.frombuffer(d, dtype='<f4', count=f * 9, offset=o).reshape(-1, 3, 3).astype(np.float64)
    assert o + (f * 36 if mask & 1 else 0) == len(d)
    return P, I, G, N


def struct_unpack(d):
    import struct
    return struct.unpack_from('<4sIII', d, 0)


def creased_normals(P, I, crease_deg=38.0):
    """Area-weighted vertex normals with a 38 degree crease split (matches the engine decoder)."""
    T = P[I]
    fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    vn = np.zeros_like(P)
    for k in range(3):
        np.add.at(vn, I[:, k], fn)
    vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)
    cosang = np.cos(np.radians(crease_deg))
    out = np.empty((len(I), 3, 3))
    for k in range(3):
        dots = (vn[I] * vn[I[:, k]][:, None, :]).sum(-1)
        w = (dots >= cosang).astype(np.float64)
        acc = (vn[I] * w[..., None]).sum(1)
        out[:, k] = acc / np.maximum(np.linalg.norm(acc, axis=1, keepdims=True), 1e-12)
    return out


def slot_from_group(g, kind):
    if kind == 'tyre':
        return 'TyreRubber'
    if kind == 'rim':
        return 'WheelCapAccent' if g == 10 else 'RimAlloy'
    return BODY_SLOT.get(int(g), 'VehicleTrim')


def main():
    os.makedirs(OUT, exist_ok=True)
    bodyP, bodyI, bodyG, bodyN = read_face(SRC + '/ControlVehicleBody.face')
    if bodyN is None:
        bodyN = creased_normals(bodyP, bodyI)
    rimP, rimI, rimG, rimN = read_face(SRC + '/ControlVehicleRim.face')
    tyrP, tyrI, tyrG, tyrN = read_face(SRC + '/ControlVehicleTyre.face')
    if rimN is None:
        rimN = creased_normals(rimP, rimI)
    if tyrN is None:
        tyrN = creased_normals(tyrP, tyrI)

    P = [bodyP[bodyI]]
    N = [bodyN]
    G = [np.array([GROUP[BODY_GROUP[slot_from_group(g, 'body')]] for g in bodyG], dtype=np.uint8)]
    W = [np.zeros(len(bodyG), dtype=np.uint8)]

    wheels = []
    for axle, (mx, my, mz) in MOUNTS.items():
        for side, sgn in (('L', 1.0), ('R', -1.0)):
            wid = 1 + len(wheels)
            wheels.append({'id': wid, 'axle': axle, 'side': side, 'x': mx, 'y': sgn * my, 'z': mz,
                           'radius': 0.5086, 'halfWidth': 0.1979})
            for kind, (p, i, g, n), scale in (('tyre', (tyrP, tyrI, tyrG, tyrN), 1.0),
                                              ('rim', (rimP, rimI, rimG, rimN), RIM_SCALE[axle])):
                pos = p.copy() * scale
                tri = i.copy()
                nor = n.copy()
                # authored wheel: axis along Y, outer face towards +Y.  left wheel = as authored.
                pos = pos + np.array([mx, sgn * my, mz])
                if sgn < 0:
                    pos = pos * np.array([1.0, -1.0, 1.0])
                    nor = nor * np.array([1.0, -1.0, 1.0])
                    tri = tri[:, ::-1]
                    nor = nor[:, ::-1]
                slot = [slot_from_group(x, kind) for x in g]
                grp = [GROUP['rubber'] if s == 'TyreRubber' else GROUP['accent'] if s == 'WheelCapAccent' else GROUP['rim'] for s in slot]
                P.append(pos[tri])
                N.append(nor)
                G.append(np.array(grp, dtype=np.uint8))
                W.append(np.full(len(tri), wid, dtype=np.uint8))

    P = np.concatenate(P)
    N = np.concatenate(N)
    G = np.concatenate(G)
    W = np.concatenate(W)
    zmin = P[..., 2].min()
    shift = -0.11285 + 0.530
    P[..., 2] += shift
    P[..., 2] -= P[..., 2].min()
    lines = sharp_edges(P, G)
    meta = {'name': 'Frontier control vehicle', 'source': 'ControlVehicleBody/Rim/Tyre.face', 'slots': SLOTS,
            'wheels': wheels, 'zShift': shift, 'minZ': float(P[..., 2].min()),
            'groups': {v: k for k, v in GROUP.items()}}
    write_vehicle(OUT + '/vehicle-control.js', 'control', meta, P, N, G, W, lines)
    print('total triangles', len(P), 'groups', dict(zip(*[x.tolist() for x in np.unique(G, return_counts=True)])))
    print('bbox', P.reshape(-1, 3).min(0).round(3), P.reshape(-1, 3).max(0).round(3))
    json.dump(meta, open(OUT + '/vehicle-control.meta.json', 'w'), indent=1)


if __name__ == '__main__':
    main()
