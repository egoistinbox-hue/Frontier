"""Export the compiled Egoist (Content/SolidArc/Vehicles/Egoist.solidarc) as an FRV1 web asset.

Geometry comes from the FREF reference surface (240,068 triangles, 44 parts); materials are transferred
from Egoist.blend by tools/vehicles/extract_egoist.py and folded into a small set of render groups.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import extract_egoist as ex  # noqa: E402
from export_common import GROUP, sharp_edges, to_three, write_vehicle  # noqa: E402

os.path.dirname(os.path.abspath(__file__))
SRC_DIR = os.path.join(HERE, 'source')
OUT = os.path.join(HERE, '..', '..', 'assets', 'vehicles')
BUILD = os.path.join(HERE, 'build')
DROP_PARTS = (37, 38)            # SpectatorCam helpers
WHEEL_PARTS = {41: 'front', 42: 'rear', 40: 'spare'}


def main():
    V, idx, S = ex.decode_fref(ex.SOLIDARC)
    P = V['p'][idx].reshape(-1, 3, 3).astype(np.float64)
    N = (V['n'][idx].reshape(-1, 3, 3).astype(np.float64)) / 32767.0
    part = V['part'][idx].reshape(-1, 3)[:, 0].astype(np.int64)
    matptr = np.load(BUILD + '/egoist_matptr.npy')
    props = {int(k): v for k, v in json.load(open(BUILD + '/egoist_materials.json')).items()}
    names = np.array([props[int(p)]['name'] for p in matptr])
    keep = ~np.isin(part, DROP_PARTS)
    P, N, part, names = P[keep], N[keep], part[keep], names[keep]
    P *= 0.01                                   # cm -> m
    P[..., 2] -= P[..., 2].min()
    cen = P.mean(1)
    T = len(P)

    G = np.full(T, GROUP['trim'], dtype=np.int64)
    W = np.zeros(T, dtype=np.int64)
    G[names == 'Material.088'] = GROUP['paint']
    G[names == 'Secondary'] = GROUP['paint']
    G[names == 'Material.090'] = GROUP['glass']
    G[names == 'StandardGlass.005'] = GROUP['glass']
    G[names == 'Material.172'] = GROUP['interior']
    G[names == 'Material.073'] = GROUP['plastic']
    G[names == 'Material.001'] = GROUP['plastic']
    G[names == 'Material.003'] = GROUP['accent']
    G[names == 'Material.132'] = GROUP['interior']
    G[names == 'Material.160'] = GROUP['interior']
    G[np.isin(names, ('Material.089', 'Material.019')) & (cen[:, 0] > 1.50)] = GROUP['light_front']
    G[np.isin(names, ('Material.089', 'Material.019')) & (cen[:, 0] < -1.50)] = GROUP['light_rear']

    wheels = []
    for pid, axle in WHEEL_PARTS.items():
        m = part == pid
        if not m.any():
            continue
        pts = P[m].reshape(-1, 3)
        lo, hi = pts.min(0), pts.max(0)
        c = (lo + hi) / 2
        if axle == 'spare':
            r = np.hypot(cen[:, 0] - c[0], cen[:, 1] - c[1])
            R = (hi[0] - lo[0]) / 2
        else:
            r = np.hypot(cen[:, 0] - c[0], cen[:, 2] - c[2])
            R = (hi[0] - lo[0]) / 2
        tyre = m & (r > 0.76 * R)
        inner = m & ~tyre
        G[tyre] = GROUP['rubber']
        G[inner & (names == 'Material.132')] = GROUP['caliper']
        G[inner & (names != 'Material.132')] = GROUP['rim']
        if axle == 'spare':
            continue
        for side, sgn in (('L', 1.0), ('R', -1.0)):
            wid = len(wheels) + 1
            sel = m & ((cen[:, 1] > 0) == (sgn > 0))
            W[sel] = wid
            ty = cen[sel & tyre, 1]
            cy = float((ty.min() + ty.max()) / 2)
            wheels.append({'id': wid, 'axle': axle, 'side': side, 'x': float(c[0]), 'y': cy, 'z': float(c[2]),
                           'radius': float(R), 'halfWidth': float((ty.max() - ty.min()) / 2)})

    # axle / hub assemblies (parts 11 and 12) carry the wheel face: let it turn with the wheel
    for pid in (11, 12):
        m = part == pid
        for w in wheels:
            rr = np.hypot(cen[:, 0] - w['x'], cen[:, 2] - w['z'])
            sel = m & (np.abs(cen[:, 1] - w['y']) < 0.24) & (rr < w['radius'] * 0.80)
            G[sel] = np.where(names[sel] == 'Material.132', GROUP['caliper'], GROUP['rim'])
            W[sel] = w['id']

    remap = {p: i for i, p in enumerate(sorted(set(part.tolist())))}
    partc = np.array([remap[p] for p in part], dtype=np.uint8)
    lines = sharp_edges(P, G, angle_deg=38.0)
    if len(lines) > 60000:
        sel = np.random.default_rng(7).choice(len(lines), 60000, replace=False)
        lines = lines[np.sort(sel)]
    meta = {'name': 'Egoist', 'source': 'Content/SolidArc/Vehicles/Egoist.solidarc (FREF)', 'wheels': wheels,
            'parts': len(remap), 'groups': {v: k for k, v in GROUP.items()},
            'defaults': {'paint': '#b3121d', 'accent': '#e8b923', 'caliper': '#1c4dff', 'rim': '#c3c8d0'},
            'size': [float(P[..., 0].max() - P[..., 0].min()), float(P[..., 1].max() - P[..., 1].min()),
                     float(P[..., 2].max())]}
    write_vehicle(OUT + '/vehicle-egoist.js', 'egoist', meta, P, N, G, W, lines, partc)
    print('groups', dict(zip(*[x.tolist() for x in np.unique(G, return_counts=True)])))
    print('wheels', wheels)
    json.dump(meta, open(OUT + '/vehicle-egoist.meta.json', 'w'), indent=1)


if __name__ == '__main__':
    main()
