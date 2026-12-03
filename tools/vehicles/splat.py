"""Point-splat preview helper (dev tool): renders triangle soups from four angles into one sheet."""
import numpy as np
from PIL import Image

BARY = np.array([[1 / 3, 1 / 3, 1 / 3], [.6, .2, .2], [.2, .6, .2], [.2, .2, .6], [.45, .45, .1], [.45, .1, .45],
                 [.1, .45, .45], [.8, .1, .1], [.1, .8, .1], [.1, .1, .8], [.5, .25, .25], [.25, .5, .25],
                 [.25, .25, .5], [.7, .3, 0], [0, .7, .3], [.3, 0, .7], [.9, .05, .05], [.05, .9, .05],
                 [.05, .05, .9], [.65, .35, 0], [0, .65, .35], [.35, 0, .65], [.4, .3, .3], [.3, .4, .3],
                 [.3, .3, .4]], dtype=np.float32)
VIEWS = ((35, 14), (90, 3), (215, 16), (0, 89))


def splat(T, N, col, path, W=700, H=420, span=7.6, centre=None, views=VIEWS):
    T = np.asarray(T, dtype=np.float64)
    N = np.asarray(N, dtype=np.float64)
    s = W / span
    pts = np.einsum('sk,tkc->tsc', BARY, T).reshape(-1, 3)
    nrm = np.einsum('sk,tkc->tsc', BARY, N).reshape(-1, 3)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
    cols = np.repeat(np.asarray(col, dtype=np.float32), len(BARY), 0)
    c = (T.reshape(-1, 3).min(0) + T.reshape(-1, 3).max(0)) / 2 if centre is None else np.asarray(centre, dtype=np.float64)
    sheet = Image.new('RGB', (W * 2, H * 2))
    L = np.array([.3, .5, .8])
    L /= np.linalg.norm(L)
    for i, (yaw, pitch) in enumerate(views):
        cy, sy = np.cos(np.radians(yaw)), np.sin(np.radians(yaw))
        cp, sp = np.cos(np.radians(pitch)), np.sin(np.radians(pitch))
        fwd = np.array([-cy * cp, -sy * cp, -sp])
        right = np.cross(fwd, [0, 0, 1.0])
        right /= np.linalg.norm(right)
        up = np.cross(right, fwd)
        q = np.stack([(pts - c) @ right, (pts - c) @ up, -(pts - c) @ fwd], 1)
        qn = np.stack([nrm @ right, nrm @ up, -(nrm @ fwd)], 1)
        x = (q[:, 0] * s + W / 2).astype(int)
        y = (H / 2 - q[:, 1] * s).astype(int)
        ok = (x >= 0) & (x < W) & (y >= 0) & (y < H)
        x, y, z = x[ok], y[ok], q[ok, 2]
        sh = np.clip((qn[ok] * L).sum(1), 0, 1) * .75 + .25
        cc = cols[ok] * sh[:, None]
        o = np.argsort(z)
        img = np.full((H, W, 3), .16, np.float32)
        img[y[o], x[o]] = cc[o]
        sheet.paste(Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)), ((i % 2) * W, (i // 2) * H))
    sheet.save(path)
    return path
