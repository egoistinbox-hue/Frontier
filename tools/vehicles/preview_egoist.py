"""Quick point-splat preview of the compiled Egoist with transferred materials."""
import json
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import extract_egoist as ex  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build')


def main():
    V, idx, S = ex.decode_fref(ex.SOLIDARC)
    P = V['p'][idx].astype(np.float32)
    N = V['n'][idx].astype(np.float32) / 32767.0
    part = V['part'][idx].reshape(-1, 3)[:, 0]
    matptr = np.load(OUT + '/egoist_matptr.npy')
    props = {int(k): v for k, v in json.load(open(OUT + '/egoist_materials.json')).items()}
    names = np.array([props[int(p)]['name'] for p in matptr])
    n = names.astype(str)

    def classify(name):
        if name in ('Material.088', 'Secondary'):
            return 'paint'
        if name in ('Material.090', 'StandardGlass.005'):
            return 'glass'
        if name == 'Material.172':
            return 'rubber'
        if name in ('Material.132', 'Material.160'):
            return 'caliper'
        if name == 'Material.003':
            return 'yellow'
        if name.startswith('LED'):
            return 'led'
        if name == 'None':
            return 'none'
        return 'dark'

    cls = np.array([classify(x) for x in n])
    for c in np.unique(cls):
        print(c, int((cls == c).sum()))
    palette = {'paint': (0.75, 0.05, 0.08), 'glass': (0.10, 0.16, 0.24), 'rubber': (0.03, 0.03, 0.03),
               'caliper': (0.05, 0.25, 0.9), 'yellow': (0.95, 0.8, 0.05), 'led': (1.0, 1.0, 0.9),
               'none': (1.0, 0.0, 1.0), 'dark': (0.09, 0.09, 0.10)}
    col = np.array([palette[c] for c in cls], dtype=np.float32)

    # densify: 10 barycentric samples per triangle
    bary = np.array([[1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6],
                     [0.45, 0.45, 0.1], [0.45, 0.1, 0.45], [0.1, 0.45, 0.45], [0.8, 0.1, 0.1],
                     [0.1, 0.8, 0.1], [0.1, 0.1, 0.8], [0.5, 0.25, 0.25], [0.25, 0.5, 0.25],
                     [0.25, 0.25, 0.5], [0.7, 0.3, 0.0], [0.0, 0.7, 0.3], [0.3, 0.0, 0.7]], dtype=np.float32)
    T = P.reshape(-1, 3, 3)
    TN = N.reshape(-1, 3, 3)
    pts = np.einsum('sk,tkc->tsc', bary, T).reshape(-1, 3)
    nrm = np.einsum('sk,tkc->tsc', bary, TN).reshape(-1, 3)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-6)
    cols = np.repeat(col, len(bary), axis=0)
    centre = (P.min(0) + P.max(0)) / 2

    def render(yaw, pitch, path, W=900, H=520):
        # world: +X forward, +Y left, +Z up.  camera looks at the car from yaw (around Z) / pitch.
        cy, sy = np.cos(yaw), np.sin(yaw)
        cp, sp = np.cos(pitch), np.sin(pitch)
        fwd = np.array([-cy * cp, -sy * cp, -sp], dtype=np.float32)      # direction camera looks
        right = np.cross(fwd, np.array([0, 0, 1], dtype=np.float32))
        right /= np.linalg.norm(right)
        up = np.cross(right, fwd)
        q = np.stack([(pts - centre) @ right, (pts - centre) @ up, -(pts - centre) @ fwd], 1)
        qn = np.stack([nrm @ right, nrm @ up, -(nrm @ fwd)], 1)
        scale = W / 520.0
        x = (q[:, 0] * scale + W / 2).astype(np.int32)
        y = (H / 2 - q[:, 1] * scale).astype(np.int32)
        ok = (x >= 0) & (x < W) & (y >= 0) & (y < H)
        x, y, z = x[ok], y[ok], q[ok, 2]
        light = np.array([0.3, 0.5, 0.8], dtype=np.float32)
        light /= np.linalg.norm(light)
        shade = np.clip((qn[ok] * light).sum(1), 0, 1) * 0.75 + 0.25
        c = cols[ok] * shade[:, None]
        order = np.argsort(z)  # far (small z) to near (large z)
        img = np.full((H, W, 3), 0.16, dtype=np.float32)
        img[y[order], x[order]] = c[order]
        Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(path)

    render(np.radians(35), np.radians(14), OUT + '/egoist_a.png')
    render(np.radians(90), np.radians(4), OUT + '/egoist_b.png')
    render(np.radians(215), np.radians(16), OUT + '/egoist_c.png')
    render(np.radians(0), np.radians(89), OUT + '/egoist_d.png')


if __name__ == '__main__':
    main()
