"""Parametric generic car bodies for the three OS designs.

A body is a loft: stations along X, each with a rounded cross-section built from three Bezier pieces
(floor, side, top/greenhouse).  Wheel arches are cut out of the grid, wheels reuse the Frontier control
vehicle rim/tyre meshes, and a small interior tub, seats and wheel wells are added.

Coordinates: +X forward, +Y left, +Z up, metres, ground at z = 0.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
import sys

import numpy as np
from scipy.interpolate import PchipInterpolator

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import export_control as ec  # noqa: E402
from export_common import GROUP, sharp_edges, to_three, write_vehicle  # noqa: E402

os.path.dirname(os.path.abspath(__file__))
SRC_DIR = os.path.join(HERE, 'source')
OUT = os.path.join(HERE, '..', '..', 'assets', 'vehicles')

SPECS = {
    'saloon': dict(
        label='Frontier Saloon', L=4.86, wheelbase=2.92, frontOverhang=0.93, R=0.345, tyreW=0.235, sidewall=0.105,
        top=[(-2.43, 0.97), (-2.05, 1.03), (-1.55, 1.09), (-0.78, 1.40), (0.02, 1.44), (0.52, 1.385), (1.20, 1.02),
             (1.85, 0.91), (2.30, 0.78), (2.43, 0.64)],
        belt=[(-2.43, 0.93), (-1.55, 1.03), (0.0, 0.985), (1.20, 0.965), (1.90, 0.87), (2.30, 0.74), (2.43, 0.62)],
        bot=[(-2.43, 0.37), (-1.90, 0.27), (-1.20, 0.17), (1.20, 0.17), (1.90, 0.22), (2.43, 0.31)],
        half=[(-2.43, 0.80), (-2.00, 0.92), (-1.45, 0.96), (0.0, 0.96), (1.45, 0.96), (2.00, 0.93), (2.43, 0.80)],
        capF=0.36, capR=0.30, roofF=0.50, roofR=-0.80, rearBase=-1.56, bp=-0.08, tailGlass=False, glassRoof=False,
        lean=0.17, cladding=0.0, rails=False, spoiler=0.0),
    'suv': dict(
        label='Frontier Utility', L=4.72, wheelbase=2.82, frontOverhang=0.90, R=0.392, tyreW=0.265, sidewall=0.128,
        top=[(-2.36, 1.60), (-1.70, 1.70), (-0.30, 1.72), (0.42, 1.665), (1.05, 1.19), (1.75, 1.11), (2.24, 1.01),
             (2.36, 0.87)],
        belt=[(-2.36, 1.13), (-1.20, 1.105), (0.0, 1.085), (1.05, 1.11), (1.75, 1.05), (2.24, 0.96), (2.36, 0.85)],
        bot=[(-2.36, 0.44), (-1.90, 0.34), (-1.20, 0.275), (1.20, 0.275), (1.90, 0.31), (2.36, 0.40)],
        half=[(-2.36, 0.88), (-1.95, 0.97), (-1.40, 0.99), (0.0, 0.99), (1.40, 0.99), (1.95, 0.96), (2.36, 0.86)],
        capF=0.30, capR=0.16, roofF=0.40, roofR=-2.10, rearBase=-2.36, bp=-0.10, tailGlass=True, glassRoof=False,
        lean=0.13, cladding=0.17, rails=True, spoiler=0.0),
    'hatch': dict(
        label='Frontier Compact', L=4.06, wheelbase=2.62, frontOverhang=0.80, R=0.318, tyreW=0.215, sidewall=0.098,
        top=[(-2.03, 1.37), (-1.30, 1.47), (-0.20, 1.50), (0.42, 1.445), (1.00, 1.02), (1.55, 0.935), (1.92, 0.80),
             (2.03, 0.64)],
        belt=[(-2.03, 0.985), (-1.20, 0.965), (0.0, 0.95), (1.00, 0.96), (1.55, 0.88), (1.92, 0.76), (2.03, 0.62)],
        bot=[(-2.03, 0.36), (-1.60, 0.25), (-1.00, 0.165), (1.00, 0.165), (1.60, 0.21), (2.03, 0.28)],
        half=[(-2.03, 0.80), (-1.70, 0.88), (-1.30, 0.90), (0.0, 0.90), (1.30, 0.90), (1.70, 0.87), (2.03, 0.76)],
        capF=0.34, capR=0.20, roofF=0.40, roofR=-1.72, rearBase=-2.03, bp=-0.12, tailGlass=True, glassRoof=True,
        lean=0.15, cladding=0.0, rails=False, spoiler=0.05),
}

TC = np.array([0.03, 0.08, 0.14, 0.20, 0.26, 0.31, 0.36, 0.40, 0.44, 0.48, 0.52, 0.57, 0.63, 0.70, 0.78, 0.86, 0.94, 1.0])
NB = 16


def bez(p0, p1, p2, p3, t):
    t = np.asarray(t)[:, None]
    return ((1 - t) ** 3) * p0 + 3 * ((1 - t) ** 2) * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3


class Body:
    def __init__(self, name):
        s = SPECS[name]
        self.name, self.s = name, s
        self.top = PchipInterpolator(*zip(*s['top']))
        self.belt = PchipInterpolator(*zip(*s['belt']))
        self.bot = PchipInterpolator(*zip(*s['bot']))
        self.half = PchipInterpolator(*zip(*s['half']))
        self.L = s['L']
        self.xf = self.L / 2 - s['frontOverhang']
        self.xr = self.xf - s['wheelbase']
        self.R = s['R']
        self.wmax = max(h for _, h in s['half'])
        self.track = self.wmax - s['tyreW'] / 2 - 0.025
        self.yi = self.track - s['tyreW'] / 2 - 0.075
        self.Ra = self.R + 0.075
        self.wheels = [('F', self.xf), ('R', self.xr)]

    def section(self, x):
        """Half section (y >= 0) at station x.  Returns y, z, zone (0 floor, 1 side, 2 top) and tc (top param)."""
        s = self.s
        zb, zt, zbelt, w = float(self.bot(x)), float(self.top(x)), float(self.belt(x)), float(self.half(x))
        wb, wsh = w - 0.075, w - 0.035
        g = max(zt - zbelt, 0.0)
        h = max(zbelt - zb, 0.05)
        lean = s['lean'] * min(g / 0.4, 1.0)
        ya = np.array([0.0, self.yi * 0.5, self.yi, (self.yi + wb) * 0.5])
        za = np.full(4, zb)
        tb = np.linspace(0.0, 1.0, NB)
        side = bez(np.array([wb, zb]), np.array([w + 0.012, zb + 0.22 * h]), np.array([w + 0.012, zb + 0.62 * h]),
                   np.array([wsh, zbelt]), tb)
        top = bez(np.array([wsh, zbelt]), np.array([wsh - 0.5 * lean, zbelt + 0.88 * g]),
                  np.array([wsh * 0.80, zt]), np.array([0.0, zt + 0.012]), TC)
        y = np.concatenate([ya, side[:, 0], top[:-1, 0]])
        z = np.concatenate([za, side[:, 1], top[:-1, 1]])
        zone = np.concatenate([np.zeros(4, int), np.ones(NB, int), np.full(len(TC) - 1, 2)])
        tc = np.concatenate([np.zeros(4 + NB), TC[:-1]])
        y[-1] = 0.0
        return y, z, zone, tc

    def side_y(self, x, z):
        y, zz, zone, _ = self.section(np.clip(x, -self.L / 2 + 0.05, self.L / 2 - 0.05))
        m = zone == 1
        return float(np.interp(z, zz[m], y[m]))

    def stations(self):
        s = self.s
        xe = self.L / 2
        x0, x1 = -xe + s['capR'], xe - s['capF']
        n = int(round((x1 - x0) / 0.031))
        core = np.linspace(x0, x1, n + 1)
        th = np.linspace(0.0, np.pi / 2, 11)[1:]
        d = np.clip(np.sin(th), 0.0, 0.9992)
        rear = x0 - s['capR'] * d
        front = x1 + s['capF'] * d
        return core, rear[::-1], front

    def cap_scale(self, d, front):
        s = self.s
        p = 3.2 if front else 3.6
        q = 4.2 if front else 5.5
        sy = (1 - d ** p) ** (1 / p)
        sz = (1 - d ** q) ** (1 / q)
        return max(float(sy), 1e-4), max(float(sz), 1e-4)

    def build_shell(self):
        core, rear, front = self.stations()
        xs = np.concatenate([rear, core, front])
        M = 4 + NB + len(TC) - 1
        R = 2 * M - 2
        V = np.zeros((len(xs), R, 3))
        zone = np.zeros((len(xs), R), int)
        tc = np.zeros((len(xs), R))
        capd = np.zeros(len(xs))
        capf = np.zeros(len(xs), bool)
        for i, x in enumerate(xs):
            y, z, zn, t = self.section(np.clip(x, -self.L / 2, self.L / 2))
            yy = np.concatenate([y, -y[-2:0:-1]])
            zz = np.concatenate([z, z[-2:0:-1]])
            zzone = np.concatenate([zn, zn[-2:0:-1]])
            ztc = np.concatenate([t, t[-2:0:-1]])
            d = 0.0
            if x < core[0]:
                d = (core[0] - x) / self.s['capR']
            elif x > core[-1]:
                d = (x - core[-1]) / self.s['capF']
            if d > 0:
                sy, sz = self.cap_scale(d, x > 0)
                zc = (zz[0] + zz[M - 1]) / 2
                yy = yy * sy
                zz = zc + (zz - zc) * sz
            V[i, :, 0] = x
            V[i, :, 1] = yy
            V[i, :, 2] = zz
            zone[i] = zzone
            tc[i] = ztc
            capd[i] = d
            capf[i] = x > 0
        return xs, V, zone, tc, capd, capf, M

    def classify(self, x, z, zone, tc, d, front, y):
        s = self.s
        g = float(self.top(np.clip(x, -self.L / 2, self.L / 2)) - self.belt(np.clip(x, -self.L / 2, self.L / 2)))
        belt = float(self.belt(np.clip(x, -self.L / 2, self.L / 2)))
        bot = float(self.bot(np.clip(x, -self.L / 2, self.L / 2)))
        w = float(self.half(np.clip(x, -self.L / 2, self.L / 2)))
        if zone == 0:
            return GROUP['plastic']
        if zone == 1:
            if s['cladding'] and z < bot + s['cladding']:
                return GROUP['plastic']
            if z < bot + 0.055:
                return GROUP['trim']
            if front and d > 0.02:
                if z < bot + 0.19 and abs(y) < w * 0.86:
                    return GROUP['plastic']          # lower intake
                if belt - 0.26 < z < belt - 0.035 and abs(y) > w * 0.36:
                    return GROUP['light_front']
                if belt - 0.26 < z < belt - 0.035:
                    return GROUP['trim']              # grille band
            if (not front) and d > 0.02:
                if (belt - 0.125 < z < belt - 0.04 and abs(y) > w * 0.42) or (belt - 0.095 < z < belt - 0.065):
                    return GROUP['light_rear']
                if z < bot + 0.16:
                    return GROUP['plastic']
            return GROUP['paint']
        # top / greenhouse
        if g < 0.13:
            return GROUP['paint']
        if d > 0.0 and not front:
            return GROUP['glass'] if (tc > 0.30 and z > belt + 0.045) else GROUP['paint']
        if x >= s['roofF']:
            if tc > 0.44:
                return GROUP['glass']
            if tc >= 0.30:
                return GROUP['paint']
            return GROUP['glass'] if x < self._cowl() - 0.10 else GROUP['paint']
        if x <= s['roofR']:
            if tc > 0.50:
                return GROUP['glass']
            if tc >= 0.26:
                return GROUP['paint']
            return GROUP['glass']
        if abs(x - s['bp']) < 0.045:
            return GROUP['trim'] if tc < 0.36 else GROUP['paint']
        if tc < 0.36:
            return GROUP['glass']
        if tc < 0.46:
            return GROUP['paint']
        return GROUP['glass'] if (s['glassRoof'] and tc > 0.60) else GROUP['paint']

    def _cowl(self):
        s = self.s
        for (x0, z0), (x1, z1) in zip(s['top'][:-1], s['top'][1:]):
            if x0 <= s['roofF'] <= x1:
                return x1
        return s['roofF'] + 0.6

    def build(self):
        s = self.s
        xs, V, zone, tc, capd, capf, M = self.build_shell()
        ns, R = V.shape[:2]
        # ---- wheel arch cut
        inside = np.zeros((ns, R), bool)
        for _, xw in self.wheels:
            dx = V[..., 0] - xw
            dz = V[..., 2] - self.R
            r = np.sqrt(dx * dx + dz * dz)
            onside = (zone == 1) | ((zone == 0) & (np.abs(V[..., 1]) > self.yi - 1e-6))
            inside |= onside & (r < self.Ra)
        keepq = ~(inside[:-1] & inside[1:] & np.roll(inside, -1, 1)[:-1] & np.roll(inside, -1, 1)[1:])
        # snap inside vertices that survive
        used = np.zeros((ns, R), bool)
        used[:-1] |= keepq
        used[1:] |= keepq
        used |= np.roll(used, 1, 1)
        snap = inside & used
        for _, xw in self.wheels:
            dx = V[..., 0] - xw
            dz = V[..., 2] - self.R
            r = np.sqrt(dx * dx + dz * dz)
            m = snap & (np.abs(dx) < self.Ra) & (np.abs(V[..., 0] - xw) < 2.0) & (zone >= 0)
            m &= np.sqrt((V[..., 0] - xw) ** 2 + (V[..., 2] - self.R) ** 2) < self.Ra
            floorish = V[..., 2] < self.bot(np.clip(V[..., 0], -self.L / 2, self.L / 2)) + 0.02
            a = np.sqrt(np.maximum(self.Ra ** 2 - dz ** 2, 1e-6))
            x_new = xw + np.sign(dx) * a
            rad = np.maximum(r, 1e-6)
            x_rad = xw + dx / rad * self.Ra
            z_rad = self.R + dz / rad * self.Ra
            V[..., 0] = np.where(m & floorish, x_new, V[..., 0])
            V[..., 2] = np.where(m & floorish, V[..., 2], V[..., 2])
            V[..., 0] = np.where(m & ~floorish, x_rad, V[..., 0])
            V[..., 2] = np.where(m & ~floorish, z_rad, V[..., 2])
        # ---- faces
        idx = -np.ones((ns, R), np.int64)
        verts = []
        tris, grp = [], []
        ncap = len(xs) - (len(self.stations()[0]) + 2 * 10)

        def vid(i, j):
            j %= R
            if idx[i, j] < 0:
                idx[i, j] = len(verts)
                verts.append(V[i, j])
            return idx[i, j]

        for i in range(ns - 1):
            for j in range(R):
                if not keepq[i, j]:
                    continue
                a, b, c, d = vid(i, j), vid(i + 1, j), vid(i + 1, j + 1), vid(i, j + 1)
                j1 = (j + 1) % R
                cx = (V[i, j, 0] + V[i + 1, j1, 0]) / 2
                cz = (V[i, j, 2] + V[i + 1, j1, 2]) / 2
                cy = (V[i, j, 1] + V[i + 1, j1, 1]) / 2
                z = zone[i, j]
                t = (tc[i, j] + tc[i, j1]) / 2
                g = self.classify(cx, cz, z, t, max(capd[i], capd[i + 1]), bool(capf[i]), cy)
                tris += [(a, b, c), (a, c, d)]
                grp += [g, g]
        # ---- end poles
        for i_end, front in ((0, False), (ns - 1, True)):
            c = V[i_end].mean(0)
            c[1] = 0.0
            pc = len(verts)
            verts.append(c)
            for j in range(R):
                a, b = vid(i_end, j), vid(i_end, j + 1)
                if front:
                    tris.append((a, b, pc))
                else:
                    tris.append((b, a, pc))
                g = self.classify(c[0], c[2], 1, 0.0, 1.0, front, c[1])
                grp.append(g)
        P = np.array(verts)
        T = np.array(tris, np.int64)
        G = np.array(grp, np.int64)
        return P, T, G


def box(center, size, tilt_x=0.0):
    c = np.array(center, float)
    h = np.array(size, float) / 2
    pts = np.array([[sx, sy, sz] for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)], float) * h
    if tilt_x:
        a = np.radians(tilt_x)
        rot = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
        pts = pts @ rot.T
    pts += c
    quads = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    tris = []
    for q in quads:
        tris += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
    return pts, np.array(tris, np.int64)


def ellipsoid(center, radii, nu=12, nv=8):
    c = np.array(center, float)
    r = np.array(radii, float)
    pts, tris = [], []
    for i in range(nu + 1):
        th = np.pi * i / nu
        for j in range(nv):
            ph = 2 * np.pi * j / nv
            pts.append(c + r * np.array([np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)]))
    for i in range(nu):
        for j in range(nv):
            a = i * nv + j
            b = i * nv + (j + 1) % nv
            cc = (i + 1) * nv + j
            d = (i + 1) * nv + (j + 1) % nv
            if i > 0:
                tris.append((a, b, d))
            if i < nu - 1:
                tris.append((a, d, cc))
    return np.array(pts), np.array(tris, np.int64)


def torus(center, R0, r0, tilt_deg=0.0, nu=20, nv=8):
    a = np.radians(tilt_deg)
    rot = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    pts, tris = [], []
    for i in range(nu):
        th = 2 * np.pi * i / nu
        for j in range(nv):
            ph = 2 * np.pi * j / nv
            p = np.array([(R0 + r0 * np.cos(ph)) * np.cos(th), (R0 + r0 * np.cos(ph)) * np.sin(th), r0 * np.sin(ph)])
            pts.append(np.array(center, float) + rot @ p)
    for i in range(nu):
        for j in range(nv):
            a0 = i * nv + j
            b0 = i * nv + (j + 1) % nv
            c0 = ((i + 1) % nu) * nv + j
            d0 = ((i + 1) % nu) * nv + (j + 1) % nv
            tris += [(a0, b0, d0), (a0, d0, c0)]
    return np.array(pts), np.array(tris, np.int64)


class Soup:
    def __init__(self):
        self.P, self.N, self.G, self.W = [], [], [], []

    def add(self, P, T, G, N=None, W=0):
        tri = P[T]
        if N is None:
            n = ec.creased_normals(P, T)
        else:
            n = N
        self.P.append(tri)
        self.N.append(n)
        self.G.append(np.full(len(T), G, np.int64))
        self.W.append(np.full(len(T), W, np.int64))

    def add_raw(self, tri, n, g, w=0):
        tri = np.asarray(tri, float)
        self.P.append(tri)
        n = np.asarray(n, float)
        self.N.append(n if n.ndim == 3 else np.repeat(n[:, None, :], 3, axis=1))
        self.G.append(np.full(len(tri), g, np.int64))
        self.W.append(np.full(len(tri), w, np.int64))

    def arrays(self):
        for a, b, c, d in zip(self.P, self.N, self.G, self.W):
            assert a.shape[0] == b.shape[0] == c.shape[0] == d.shape[0], (a.shape, b.shape, c.shape, d.shape)
        P = np.concatenate(self.P)
        N = np.concatenate([np.asarray(n, float).reshape(-1, 3, 3) for n in self.N])
        return P, N, np.concatenate(self.G), np.concatenate(self.W)


def build_car(name):
    b = Body(name)
    s = b.s
    soup = Soup()
    P, T, G = b.build()
    # fix winding: outward = away from the section centre
    tri = P[T]
    fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    cen = tri.mean(1)
    ax = np.clip(cen[:, 0], -b.L / 2 + 0.3, b.L / 2 - 0.3)
    ref = np.stack([cen[:, 0] - ax, cen[:, 1], cen[:, 2] - (b.bot(ax) + b.top(ax)) / 2], 1)
    flip = (fn * ref).sum(1) < 0
    T[flip] = T[flip][:, ::-1]
    soup.add(P, T, 0)                      # normals below, after re-grouping
    soup.G[-1] = G
    nrm = ec.creased_normals(P, T)
    soup.N[-1] = nrm

    # ---- wheel wells
    Rw = b.Ra + 0.016
    for k, (_, xw) in enumerate(b.wheels):
        for sgn in (1.0, -1.0):
            zb = float(b.bot(xw))
            th0 = np.arcsin(np.clip((zb - b.R) / Rw, -1, 1))
            th = np.linspace(th0, np.pi - th0, 40)
            ring = []
            for t in th:
                x = xw + Rw * np.cos(t)
                z = b.R + Rw * np.sin(t)
                yo = b.side_y(x, z) - 0.006
                ring.append(((x, sgn * yo, z), (x, sgn * (b.yi - 0.012), z)))
            tri, nn = [], []
            for i in range(len(ring) - 1):
                (o0, i0), (o1, i1) = ring[i], ring[i + 1]
                q = [(o0, i0, i1), (o0, i1, o1)] if sgn > 0 else [(o0, i1, i0), (o0, o1, i1)]
                for t3 in q:
                    tri.append(t3)
                    p = np.array(t3)
                    f = np.cross(p[1] - p[0], p[2] - p[0])
                    f /= np.linalg.norm(f)
                    c = p.mean(0)
                    radial = np.array([c[0] - xw, 0.0, c[2] - b.R])
                    nn.append(-f if (f * radial).sum() > 0 else f)   # concave side faces the wheel
            # inner disc
            c0 = np.array([xw, sgn * (b.yi - 0.012), b.R])
            for i in range(len(ring) - 1):
                p0 = np.array(ring[i][1])
                p1 = np.array(ring[i + 1][1])
                tri.append((c0, p0, p1))
                nn.append(np.array([0.0, sgn, 0.0]))
            soup.add_raw(tri, nn, GROUP['plastic'])

    # ---- interior tub, dashboard, seats, steering wheel
    cowl = b._cowl()
    x0 = s['rearBase'] + (0.25 if not s['tailGlass'] else 0.42)
    x1 = cowl + 0.05
    zf = float(b.bot((x0 + x1) / 2)) + 0.07
    zt = float(b.belt((x0 + x1) / 2)) - 0.05
    wi = float(b.half((x0 + x1) / 2)) - 0.11
    tub = np.array([[x0, -wi, zf], [x1, -wi, zf], [x1, wi, zf], [x0, wi, zf],
                    [x0, -wi, zt], [x1, -wi, zt], [x1, wi, zt], [x0, wi, zt]], float)
    tt = [(0, 1, 2), (0, 2, 3), (0, 4, 5), (0, 5, 1), (1, 5, 6), (1, 6, 2), (2, 6, 7), (2, 7, 3), (3, 7, 4), (3, 4, 0)]
    soup.add(tub, np.array(tt, np.int64), GROUP['interior'])
    dash = box((cowl - 0.20, 0.0, (zf + zt) / 2 + 0.02), (0.50, wi * 2 - 0.06, zt - zf - 0.04))
    soup.add(*dash, GROUP['interior'])
    seat_z = zf + 0.20
    rows = [(cowl - 0.98, 0.37), (cowl - 0.98 - 0.86, 0.0)]
    for xr, yoff in rows:
        ys = (yoff,) if yoff == 0.0 else (yoff, -yoff)
        for yc in ys:
            wd = 1.36 if yoff == 0.0 else 0.50
            soup.add(*box((xr, yc, seat_z), (0.50, wd, 0.14)), GROUP['interior'])
            soup.add(*box((xr - 0.30, yc, seat_z + 0.36), (0.13, wd - 0.02, 0.62), tilt_x=-16), GROUP['interior'])
            for hy in ((-0.2, 0.2) if yoff == 0.0 else (0.0,)):
                soup.add(*box((xr - 0.385, yc + hy, seat_z + 0.76), (0.10, 0.24, 0.17), tilt_x=-16), GROUP['interior'])
    soup.add(*torus((cowl - 0.52, 0.37, zt - 0.10), 0.175, 0.017, tilt_deg=68), GROUP['interior'])
    soup.add(*box((cowl - 0.50, 0.37, zt - 0.22), (0.30, 0.07, 0.07), tilt_x=-22), GROUP['interior'])

    # ---- mirrors, rails, spoiler
    xm = cowl - 0.16
    zm = float(b.belt(xm)) + 0.07
    for sgn in (1.0, -1.0):
        ym = b.side_y(xm, zm - 0.06) + 0.02
        soup.add(*ellipsoid((xm, sgn * (ym + 0.10), zm + 0.02), (0.085, 0.075, 0.055)), GROUP['paint'])
        soup.add(*box((xm, sgn * (ym + 0.02), zm - 0.01), (0.06, 0.14, 0.03)), GROUP['trim'])
    if s['rails']:
        xr0, xr1 = s['roofR'] + 0.30, s['roofF'] - 0.25
        for sgn in (1.0, -1.0):
            xs = np.linspace(xr0, xr1, 14)
            for a, c in zip(xs[:-1], xs[1:]):
                xm_ = (a + c) / 2
                y, z, zn, _ = b.section(xm_)
                m = zn == 2
                yr = y[m][np.argmin(np.abs(TC[:m.sum()] - 0.40))]
                zr = z[m][np.argmin(np.abs(TC[:m.sum()] - 0.40))]
                soup.add(*box((xm_, sgn * yr, zr + 0.035), (c - a + 0.01, 0.035, 0.03)), GROUP['trim'])
    if s['spoiler']:
        xs_ = -b.L / 2 + s['capR'] * 0.55
        zr = float(b.top(xs_)) + 0.03
        soup.add(*box((xs_, 0.0, zr), (0.20, b.wmax * 1.62, 0.035), tilt_x=8), GROUP['paint'])

    # ---- wheels (Frontier control-vehicle rim + tyre meshes)
    rimP, rimI, rimG, rimN = ec.read_face(ec.SRC + '/ControlVehicleRim.face')
    tyrP, tyrI, tyrG, tyrN = ec.read_face(ec.SRC + '/ControlVehicleTyre.face')
    if rimN is None:
        rimN = ec.creased_normals(rimP, rimI)
    if tyrN is None:
        tyrN = ec.creased_normals(tyrP, tyrI)
    wheels = []
    for axle, xw in b.wheels:
        for side, sgn in (('L', 1.0), ('R', -1.0)):
            wid = len(wheels) + 1
            wheels.append({'id': wid, 'axle': 'front' if axle == 'F' else 'rear', 'side': side, 'x': float(xw),
                           'y': float(sgn * b.track), 'z': float(b.R), 'radius': float(b.R), 'halfWidth': s['tyreW'] / 2})
            for kind, (p, i, g, n) in (('tyre', (tyrP, tyrI, tyrG, tyrN)), ('rim', (rimP, rimI, rimG, rimN))):
                pos = p.copy()
                if kind == 'tyre':
                    pos[:, 0] *= b.R / 0.5086
                    pos[:, 2] *= b.R / 0.5086
                    pos[:, 1] *= (s['tyreW'] / 2) / 0.1979
                    grp = GROUP['rubber']
                else:
                    rr = b.R - s['sidewall']
                    pos *= rr / 0.345
                    pos[:, 1] *= min(1.0, (s['tyreW'] / 2) / 0.1979 * 0.92)
                    grp = None
                tri = i.copy()
                nor = n.copy()
                if sgn < 0:
                    pos = pos * np.array([1.0, -1.0, 1.0])
                    nor = nor * np.array([1.0, -1.0, 1.0])
                    tri = tri[:, ::-1]
                    nor = nor[:, ::-1]
                pos = pos + np.array([xw, sgn * b.track, b.R])
                if grp is None:
                    gg = np.where(g == 10, GROUP['accent'], GROUP['rim'])
                    soup.add_raw(pos[tri], nor, 0, wid)
                    soup.G[-1] = gg
                else:
                    soup.add_raw(pos[tri], nor, grp, wid)

    P, N, G, W = soup.arrays()
    fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])
    bad = (fn[:, None, :] * N).sum((1, 2)) < 0
    N[bad] *= -1
    lines = sharp_edges(P, G)
    meta = {'name': s['label'], 'source': 'tools/vehicles/make_generic.py', 'style': name, 'length': s['L'],
            'wheels': wheels, 'groups': {v: k for k, v in GROUP.items()},
            'size': [s['L'], b.wmax * 2, float(P[..., 2].max())]}
    return meta, P, N, G, W, lines


def main():
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1:] or list(SPECS)
    for name in only:
        meta, P, N, G, W, lines = build_car(name)
        part = np.array([{0: 1, 1: 2, 4: 4, 5: 3, 6: 6, 7: 7, 8: 8, 9: 9, 10: 5, 11: 9, 12: 2}.get(int(g), 0) for g in G], dtype=np.uint8)
        part[W > 0] = 0
        write_vehicle(os.path.join(OUT, 'vehicle-%s.js' % name), name, meta, P, N, G, W, lines, part)
        print('  %s: %d tris, bbox %s %s' % (name, len(P), P.reshape(-1, 3).min(0).round(2), P.reshape(-1, 3).max(0).round(2)))
        print('  groups', dict(zip(*[x.tolist() for x in np.unique(G, return_counts=True)])))
        json.dump(meta, open(os.path.join(OUT, 'vehicle-%s.meta.json' % name), 'w'), indent=1)


if __name__ == '__main__':
    main()
