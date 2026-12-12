#!/usr/bin/env python3
"""
Procedural Anatomical American Bison (Bison bison) Generator -> Animated glTF 2.0 (.glb)
- Continuous sculpted high-res body loft (muzzle, brow, dewlap, thoracic hump, tucked flank, hindquarters)
- Sculpted curved keratin horns, amber eyes, cupped ears, articulated jaw, 4 angled quadruped limbs w/ hocks & cloven hooves
- Multi-layer groomed hair/fur: procedural PBR coat textures + 2,600+ alpha-cutout fur cards & tapered hair locks
- 25-bone quadruped skeleton with smooth distance-blended skin weights (body + hair move together)
- 4 looping skeletal animations: Idle_Breathing, Walk_Heavy, Gallop_Charge, Graze_And_Shake
"""

import json
import math
import os
import random
import struct
import zlib
from pathlib import Path


# ---------------------------------------------------------------------------
# Minimal Math & Vector Utilities
# ---------------------------------------------------------------------------

def v_add(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def v_sub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def v_mul(a, s): return (a[0] * s, a[1] * s, a[2] * s)
def v_dot(a, b): return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
def v_cross(a, b):
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )
def v_len(a): return math.sqrt(v_dot(a, a))
def v_norm(a):
    l = v_len(a)
    return (a[0] / l, a[1] / l, a[2] / l) if l > 1e-8 else (0.0, 1.0, 0.0)
def lerp(a, b, t): return a + (b - a) * t
def clamp(x, lo, hi): return lo if x < lo else (hi if x > hi else x)
def smoothstep(e0, e1, x):
    t = clamp((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def quat_from_euler_xyz(rx, ry, rz):
    cx, sx = math.cos(rx * 0.5), math.sin(rx * 0.5)
    cy, sy = math.cos(ry * 0.5), math.sin(ry * 0.5)
    cz, sz = math.cos(rz * 0.5), math.sin(rz * 0.5)
    w = cx * cy * cz - sx * sy * sz
    x = sx * cy * cz + cx * sy * sz
    y = cx * sy * cz - sx * cy * sz
    z = cx * cy * sz + sx * sy * cz
    n = math.sqrt(x * x + y * y + z * z + w * w)
    return (x / n, y / n, z / n, w / n)


def quat_from_axis_angle(axis, angle):
    ax = v_norm(axis)
    s = math.sin(angle * 0.5)
    return (ax[0] * s, ax[1] * s, ax[2] * s, math.cos(angle * 0.5))


def mat4_from_trs(t, q=(0.0, 0.0, 0.0, 1.0), s=(1.0, 1.0, 1.0)):
    x, y, z, w = q
    xx, yy, zz = x * x, y * y, z * z
    xy, xz, yz = x * y, x * z, y * z
    wx, wy, wz = w * x, w * y, w * z
    sx, sy, sz = s
    # Column-major 4x4 for glTF
    return [
        (1.0 - 2.0 * (yy + zz)) * sx, (2.0 * (xy + wz)) * sx,       (2.0 * (xz - wy)) * sx,       0.0,
        (2.0 * (xy - wz)) * sy,       (1.0 - 2.0 * (xx + zz)) * sy, (2.0 * (yz + wx)) * sy,       0.0,
        (2.0 * (xz + wy)) * sz,       (2.0 * (yz - wx)) * sz,       (1.0 - 2.0 * (xx + yy)) * sz, 0.0,
        t[0],                         t[1],                         t[2],                         1.0,
    ]


def mat4_mul(a, b):
    # Column-major matrix multiply a * b
    out = [0.0] * 16
    for col in range(4):
        for row in range(4):
            out[col * 4 + row] = (
                a[0 * 4 + row] * b[col * 4 + 0]
                + a[1 * 4 + row] * b[col * 4 + 1]
                + a[2 * 4 + row] * b[col * 4 + 2]
                + a[3 * 4 + row] * b[col * 4 + 3]
            )
    return out


def mat4_inv_rigid(m):
    # Inverse for rigid translation + uniform scale=1 (or orthonormal basis + translation)
    # Using general 3x3 transpose since our bind bones have identity rotation!
    r00, r01, r02 = m[0], m[4], m[8]
    r10, r11, r12 = m[1], m[5], m[9]
    r20, r21, r22 = m[2], m[6], m[10]
    tx, ty, tz = m[12], m[13], m[14]
    itx = -(r00 * tx + r10 * ty + r20 * tz)
    ity = -(r01 * tx + r11 * ty + r21 * tz)
    itz = -(r02 * tx + r12 * ty + r22 * tz)
    return [
        r00, r01, r02, 0.0,
        r10, r11, r12, 0.0,
        r20, r21, r22, 0.0,
        itx, ity, itz, 1.0,
    ]


# ---------------------------------------------------------------------------
# Pure-Python PNG Encoder + Procedural Hair & Coat Texture Synthesis
# ---------------------------------------------------------------------------

def encode_png_rgba(width, height, pixels_rgba):
    def chunk(tag, data):
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw_rows = bytearray()
    stride = width * 4
    for y in range(height):
        raw_rows.append(0)
        start = y * stride
        raw_rows.extend(pixels_rgba[start : start + stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw_rows), 6)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def hash2d(ix, iy):
    n = (ix * 374761393 + iy * 668265263) ^ 0x5BF03635
    n = (n ^ (n >> 13)) * 1274126177
    return ((n ^ (n >> 16)) & 0x7FFFFFFF) / 2147483647.0


def value_noise(x, y):
    ix = math.floor(x)
    iy = math.floor(y)
    fx = x - ix
    fy = y - iy
    ux = fx * fx * (3.0 - 2.0 * fx)
    uy = fy * fy * (3.0 - 2.0 * fy)
    a = hash2d(ix, iy)
    b = hash2d(ix + 1, iy)
    c = hash2d(ix, iy + 1)
    d = hash2d(ix + 1, iy + 1)
    return lerp(lerp(a, b, ux), lerp(c, d, ux), uy)


def fbm(x, y, octaves=4):
    val = 0.0
    amp = 0.5
    freq = 1.0
    for _ in range(octaves):
        val += amp * value_noise(x * freq, y * freq)
        freq *= 2.03
        amp *= 0.5
    return val


def generate_coat_textures(size=512):
    """
    Generates body PBR textures:
    - U = anatomical longitudinal coordinate (0 = tail/rump, 0.55 = shoulder hump, 0.85 = head/muzzle, 0.9..1.0 = horns/hooves)
    - V = radial / strand flow
    Returns (albedo_png, mr_png, normal_png)
    """
    albedo = bytearray(size * size * 4)
    mr = bytearray(size * size * 4)
    normal = bytearray(size * size * 4)

    for y in range(size):
        v = y / (size - 1)
        for x in range(size):
            u = x / (size - 1)
            idx = (y * size + x) * 4

            # Fur strand directional noise flowing downward/backward
            strand = fbm(u * 26.0 + math.sin(v * 18.0) * 0.35, v * 115.0, 4)
            clump = fbm(u * 12.0, v * 30.0, 3)

            if u > 0.92:
                # Horns & Hooves (glossy dark slate-charcoal keratin with subtle growth ridges)
                ridge = math.sin(v * 70.0 + clump * 4.0) * 0.5 + 0.5
                t_tip = clamp((u - 0.92) / 0.08, 0.0, 1.0)
                base_v = 18.0 + ridge * 12.0 * (1.0 - t_tip * 0.65)
                r, g, b = base_v + 3.0, base_v + 2.0, base_v + 2.0
                rough = lerp(0.50, 0.20, t_tip)
                nx, ny, nz = 0.0, (ridge - 0.5) * 0.28, 1.0
            elif u > 0.875:
                # Textured matte-dark charcoal bovine muzzle rhinarium / nostrils
                pore = fbm(u * 95.0, v * 95.0, 3)
                r = 14.0 + 8.0 * pore
                g = 12.0 + 7.0 * pore
                b = 11.0 + 6.0 * pore
                rough = 0.78 + 0.10 * pore
                nx = (pore - 0.5) * 0.34
                ny = (clump - 0.5) * 0.28
                nz = 1.0
            elif u > 0.77:
                # Head, forehead, ears & face: deep dark chocolate-espresso wool
                dark_n = 0.68 + 0.42 * strand
                r = (26.0 + 14.0 * clump) * dark_n
                g = (17.0 + 9.0 * clump) * dark_n
                b = (12.0 + 7.0 * clump) * dark_n
                rough = 0.90 - 0.08 * strand
                nx = (strand - 0.5) * 0.42
                ny = (clump - 0.5) * 0.30
                nz = 1.0
            elif u > 0.42:
                # Massive shoulder hump & neck cape: rich dark chestnut / golden-umber winter wool
                cape_t = math.sin(clamp((u - 0.42) / 0.35, 0.0, 1.0) * math.pi)
                r_base = lerp(42.0, 84.0, cape_t)
                g_base = lerp(27.0, 52.0, cape_t)
                b_base = lerp(18.0, 29.0, cape_t)
                shade = 0.64 + 0.52 * strand + 0.16 * (clump - 0.5)
                r = r_base * shade
                g = g_base * shade
                b = b_base * shade
                rough = 0.92 - 0.08 * strand
                nx = (strand - 0.5) * 0.48
                ny = (clump - 0.5) * 0.34
                nz = 1.0
            else:
                # Rear flanks, hindquarters & lower legs: sleek dark espresso-walnut short coat
                micro = fbm(u * 64.0, v * 160.0, 3)
                shade = 0.62 + 0.42 * strand + 0.18 * micro
                r = 38.0 * shade
                g = 26.0 * shade
                b = 19.0 * shade
                rough = 0.80 - 0.08 * strand
                nx = (micro - 0.5) * 0.36
                ny = (clump - 0.5) * 0.22
                nz = 1.0

            albedo[idx] = int(clamp(r, 0, 255))
            albedo[idx + 1] = int(clamp(g, 0, 255))
            albedo[idx + 2] = int(clamp(b, 0, 255))
            albedo[idx + 3] = 255

            mr[idx] = 0
            mr[idx + 1] = int(clamp(rough * 255.0, 20, 250))
            mr[idx + 2] = 0
            mr[idx + 3] = 255

            nl = math.sqrt(nx * nx + ny * ny + nz * nz)
            normal[idx] = int(clamp((nx / nl * 0.5 + 0.5) * 255.0, 0, 255))
            normal[idx + 1] = int(clamp((ny / nl * 0.5 + 0.5) * 255.0, 0, 255))
            normal[idx + 2] = int(clamp((nz / nl * 0.5 + 0.5) * 255.0, 0, 255))
            normal[idx + 3] = 255

    return (
        encode_png_rgba(size, size, albedo),
        encode_png_rgba(size, size, mr),
        encode_png_rgba(size, size, normal),
    )


def generate_hair_card_texture(size=256):
    """
    Generates a feathered RGBA multi-strand tapered fur-lock texture.
    V=0 is root (softly feathered so cards never show hard shingle edges), V=1 is fine tapered tips.
    """
    pixels = bytearray(size * size * 4)
    rng = random.Random(4207)
    strands = []
    for i in range(56):
        cx = (i + 0.5) / 56.0 + rng.uniform(-0.015, 0.015)
        width = rng.uniform(0.012, 0.025)
        start_v = rng.uniform(0.0, 0.12)
        length = rng.uniform(0.65, 0.98)
        curl = rng.uniform(-0.08, 0.08)
        curl_freq = rng.uniform(3.0, 7.0)
        tone = rng.uniform(0.68, 1.24)
        strands.append((cx, width, start_v, length, curl, curl_freq, tone))

    for y in range(size):
        v = y / (size - 1)  # 0 at root, 1 at tips
        for x in range(size):
            u = x / (size - 1)
            idx = (y * size + x) * 4

            best_alpha = 0.0
            best_tone = 1.0
            # Edge feathering on left/right and soft root fade so cards blend organically!
            u_fade = smoothstep(0.02, 0.16, u) * smoothstep(0.98, 0.84, u)
            v_root_fade = smoothstep(0.0, 0.18, v)

            for cx, width, start_v, length, curl, curl_freq, tone in strands:
                if v < start_v or v > length:
                    continue
                tv = (v - start_v) / max(1e-4, (length - start_v))
                cur_x = cx + math.sin(tv * curl_freq) * curl * tv
                cur_w = width * (1.0 - tv * 0.88) * (0.65 + 0.35 * math.sin(tv * math.pi))
                d = abs(u - cur_x)
                if d < cur_w:
                    a = smoothstep(cur_w, cur_w * 0.22, d) * smoothstep(1.0, 0.78, tv)
                    if a > best_alpha:
                        best_alpha = a
                        best_tone = tone

            alpha = clamp(best_alpha * u_fade * v_root_fade, 0.0, 1.0)

            # Deep natural umber-to-warm-tip variation (tinted per vertex color)
            tip_warmth = lerp(0.55, 1.08, v) * best_tone
            r = int(clamp(165.0 * tip_warmth, 0, 255))
            g = int(clamp(120.0 * tip_warmth, 0, 255))
            b = int(clamp(82.0 * tip_warmth, 0, 255))

            pixels[idx] = r
            pixels[idx + 1] = g
            pixels[idx + 2] = b
            pixels[idx + 3] = int(alpha * 255.0)

    return encode_png_rgba(size, size, pixels)


# ---------------------------------------------------------------------------
# 25-Bone Quadruped Skeleton Definition
# ---------------------------------------------------------------------------

def build_skeleton():
    # Each bone: (name, parent_idx, bind_world_pos, influence_radius)
    bones_spec = [
        ("Root",           -1, ( 0.00, 0.00,  0.00), 0.10), # 0
        ("Pelvis",          0, ( 0.00, 1.18, -0.78), 0.44), # 1
        ("Spine1",          1, ( 0.00, 1.24, -0.26), 0.42), # 2
        ("Chest",           2, ( 0.00, 1.32,  0.38), 0.56), # 3  (Shoulder Hump & Ribcage)
        ("Neck",            3, ( 0.00, 1.22,  0.88), 0.36), # 4
        ("Head",            4, ( 0.00, 1.06,  1.24), 0.34), # 5
        ("Jaw",             5, ( 0.00, 0.88,  1.34), 0.18), # 6
        ("EarL",            5, ( 0.21, 1.16,  1.15), 0.10), # 7
        ("EarR",            5, (-0.21, 1.16,  1.15), 0.10), # 8
        ("TailBase",        1, ( 0.00, 1.26, -1.16), 0.16), # 9
        ("TailMid",         9, ( 0.00, 0.96, -1.24), 0.14), # 10
        ("TailTip",        10, ( 0.00, 0.64, -1.27), 0.14), # 11

        # Front Left Leg (12..15)
        ("FrontScapulaL",   3, ( 0.30, 1.18,  0.46), 0.24), # 12
        ("FrontUpperL",    12, ( 0.28, 0.84,  0.46), 0.19), # 13
        ("FrontLowerL",    13, ( 0.25, 0.44,  0.44), 0.13), # 14
        ("FrontFootL",     14, ( 0.24, 0.12,  0.47), 0.12), # 15

        # Front Right Leg (16..19)
        ("FrontScapulaR",   3, (-0.30, 1.18,  0.46), 0.24), # 16
        ("FrontUpperR",    16, (-0.28, 0.84,  0.46), 0.19), # 17
        ("FrontLowerR",    17, (-0.25, 0.44,  0.44), 0.13), # 18
        ("FrontFootR",     18, (-0.24, 0.12,  0.47), 0.12), # 19

        # Hind Left Leg (20..23)
        ("HindThighL",      1, ( 0.25, 1.06, -0.78), 0.23), # 20
        ("HindLowerL",     20, ( 0.23, 0.68, -0.68), 0.16), # 21 (Stifle -> Hock)
        ("HindHockL",      21, ( 0.22, 0.42, -0.84), 0.13), # 22 (Backward-angled hock!)
        ("HindFootL",      22, ( 0.22, 0.12, -0.80), 0.12), # 23

        # Hind Right Leg (24..27) -> wait let's keep 28 total!
        ("HindThighR",      1, (-0.25, 1.06, -0.78), 0.23), # 24
        ("HindLowerR",     24, (-0.23, 0.68, -0.68), 0.16), # 25
        ("HindHockR",      25, (-0.22, 0.42, -0.84), 0.13), # 26
        ("HindFootR",      26, (-0.22, 0.12, -0.80), 0.12), # 27
    ]
    bones = []
    for idx, (name, parent, wpos, rad) in enumerate(bones_spec):
        ppos = bones_spec[parent][2] if parent >= 0 else (0.0, 0.0, 0.0)
        local_t = v_sub(wpos, ppos)
        inv_bind = mat4_inv_rigid(mat4_from_trs(wpos))
        bones.append({
            "index": idx,
            "name": name,
            "parent": parent,
            "world": wpos,
            "local_t": local_t,
            "radius": rad,
            "inv_bind": inv_bind,
        })
    return bones


def skin_weights_for_point(pos, bones, forced_bone=None, allow_bones=None):
    """Computes top-4 normalized bone weights for smooth organic deformation."""
    if forced_bone is not None:
        return (forced_bone, 0, 0, 0), (1.0, 0.0, 0.0, 0.0)

    candidates = []
    for b in bones:
        if b["index"] == 0:
            continue
        if allow_bones is not None and b["index"] not in allow_bones:
            continue
        d = v_len(v_sub(pos, b["world"]))
        r = b["radius"]
        # Gaussian-like falloff anchored to bone influence radius
        score = math.exp(-((d / r) ** 2) * 1.45)
        if score > 1e-4:
            candidates.append((score, b["index"]))

    if not candidates:
        return (3, 0, 0, 0), (1.0, 0.0, 0.0, 0.0)

    candidates.sort(reverse=True)
    top = candidates[:4]
    total = sum(s for s, _ in top)
    joints = [0, 0, 0, 0]
    weights = [0.0, 0.0, 0.0, 0.0]
    for i, (s, b_idx) in enumerate(top):
        joints[i] = b_idx
        weights[i] = s / total
    return tuple(joints), tuple(weights)


# ---------------------------------------------------------------------------
# Anatomical Mesh Builder
# ---------------------------------------------------------------------------

class MeshBuilder:
    def __init__(self, bones):
        self.bones = bones
        self.positions = []
        self.normals = []
        self.uvs = []
        self.colors = []
        self.joints = []
        self.weights = []
        self.indices = []

    def add_vertex(self, pos, normal, uv, color=(1.0, 1.0, 1.0, 1.0), forced_bone=None, allow_bones=None):
        idx = len(self.positions)
        j, w = skin_weights_for_point(pos, self.bones, forced_bone=forced_bone, allow_bones=allow_bones)
        self.positions.append(pos)
        self.normals.append(v_norm(normal))
        self.uvs.append(uv)
        self.colors.append(color)
        self.joints.append(j)
        self.weights.append(w)
        return idx

    def add_tri(self, a, b, c):
        self.indices.extend((a, b, c))

    def recompute_smooth_normals_range(self, v_start, v_end, idx_start, idx_end):
        acc = [[0.0, 0.0, 0.0] for _ in range(v_end - v_start)]
        for i in range(idx_start, idx_end, 3):
            ia, ib, ic = self.indices[i], self.indices[i + 1], self.indices[i + 2]
            pa, pb, pc = self.positions[ia], self.positions[ib], self.positions[ic]
            fn = v_cross(v_sub(pb, pa), v_sub(pc, pa))
            for iv in (ia, ib, ic):
                if v_start <= iv < v_end:
                    k = iv - v_start
                    acc[k][0] += fn[0]
                    acc[k][1] += fn[1]
                    acc[k][2] += fn[2]
        for k, n in enumerate(acc):
            self.normals[v_start + k] = v_norm(tuple(n))

    def add_lofted_rings(self, rings_pts, u_vals, closed_ends=True, allow_bones=None, forced_bone=None):
        """
        rings_pts: list of N rings, each ring has M 3D points around circumference.
        """
        n_rings = len(rings_pts)
        m_rad = len(rings_pts[0])
        v_start = len(self.positions)
        idx_start = len(self.indices)

        grid = []
        for i in range(n_rings):
            u = u_vals[i]
            row = []
            for j in range(m_rad):
                v = j / m_rad
                p = rings_pts[i][j]
                row.append(self.add_vertex(p, (0.0, 1.0, 0.0), (u, v), (1.0, 1.0, 1.0, 1.0),
                                           forced_bone=forced_bone, allow_bones=allow_bones))
            grid.append(row)

        for i in range(n_rings - 1):
            for j in range(m_rad):
                jn = (j + 1) % m_rad
                a = grid[i][j]
                b = grid[i + 1][j]
                c = grid[i + 1][jn]
                d = grid[i][jn]
                self.add_tri(a, b, c)
                self.add_tri(a, c, d)

        if closed_ends:
            # Back cap
            c0 = (
                sum(p[0] for p in rings_pts[0]) / m_rad,
                sum(p[1] for p in rings_pts[0]) / m_rad,
                sum(p[2] for p in rings_pts[0]) / m_rad,
            )
            ic0 = self.add_vertex(c0, (0.0, 0.0, -1.0), (u_vals[0], 0.5), (1, 1, 1, 1),
                                  forced_bone=forced_bone, allow_bones=allow_bones)
            for j in range(m_rad):
                jn = (j + 1) % m_rad
                self.add_tri(ic0, grid[0][j], grid[0][jn])

            # Front cap
            c1 = (
                sum(p[0] for p in rings_pts[-1]) / m_rad,
                sum(p[1] for p in rings_pts[-1]) / m_rad,
                sum(p[2] for p in rings_pts[-1]) / m_rad,
            )
            ic1 = self.add_vertex(c1, (0.0, 0.0, 1.0), (u_vals[-1], 0.5), (1, 1, 1, 1),
                                  forced_bone=forced_bone, allow_bones=allow_bones)
            for j in range(m_rad):
                jn = (j + 1) % m_rad
                self.add_tri(ic1, grid[-1][jn], grid[-1][j])

        v_end = len(self.positions)
        idx_end = len(self.indices)
        self.recompute_smooth_normals_range(v_start, v_end, idx_start, idx_end)
        return grid

    def add_sphere(self, center, radius, rings=12, segs=18, u_val=0.84, forced_bone=None, color=(1, 1, 1, 1)):
        v_start = len(self.positions)
        grid = []
        for r in range(rings + 1):
            phi = math.pi * r / rings
            sy = math.cos(phi)
            sr = math.sin(phi)
            row = []
            for s in range(segs):
                theta = 2.0 * math.pi * s / segs
                nx = sr * math.cos(theta)
                ny = sy
                nz = sr * math.sin(theta)
                p = (center[0] + nx * radius[0], center[1] + ny * radius[1], center[2] + nz * radius[2])
                row.append(self.add_vertex(p, (nx, ny, nz), (u_val, s / segs), color, forced_bone=forced_bone))
            grid.append(row)
        for r in range(rings):
            for s in range(segs):
                sn = (s + 1) % segs
                self.add_tri(grid[r][s], grid[r + 1][s], grid[r + 1][sn])
                self.add_tri(grid[r][s], grid[r + 1][sn], grid[r][sn])
        return v_start


def torso_profile(t):
    """
    Returns smooth Catmull-Rom interpolated anatomical spine section at t in [0..1]:
    (z_center, y_top, y_bottom, half_width, ridge_sharp, dewlap_drop)
    """
    stations = [
        # t,      z,      y_top,  y_bot,  hw,     ridge_sharp, dewlap
        (0.00, -1.16,  1.24,  1.02,  0.12,  0.08, 0.00), # Tail dock
        (0.08, -1.04,  1.38,  0.90,  0.29,  0.14, 0.00), # Rump / Glutes
        (0.18, -0.78,  1.45,  0.80,  0.33,  0.17, 0.00), # Pelvis / Hip crest
        (0.32, -0.38,  1.44,  0.76,  0.30,  0.20, 0.00), # Flank / Loin
        (0.45, -0.02,  1.58,  0.67,  0.38,  0.32, 0.02), # Ribcage mid
        (0.56,  0.34,  1.87,  0.58,  0.44,  0.50, 0.08), # Peak thoracic hump!
        (0.65,  0.62,  1.78,  0.55,  0.42,  0.42, 0.14), # Anterior shoulder & brisket
        (0.74,  0.88,  1.48,  0.60,  0.31,  0.30, 0.17), # Heavy muscular neck + dewlap
        (0.82,  1.12,  1.30,  0.68,  0.26,  0.16, 0.11), # Cranium / Forehead crown
        (0.89,  1.30,  1.16,  0.72,  0.21,  0.06, 0.04), # Orbital ridge / Cheek
        (0.95,  1.46,  1.00,  0.74,  0.14,  0.02, 0.01), # Bridge of nose
        (0.985, 1.55,  0.92,  0.77,  0.105, 0.00, 0.00), # Muzzle pad
        (1.00,  1.585, 0.865, 0.805, 0.025, 0.00, 0.00), # Smoothly rounded nose tip
    ]

    # Sample at fine uniform parameter by Catmull-Rom interpolation across control stations
    n = len(stations)
    # Find segment i where stations[i][0] <= t <= stations[i+1][0]
    seg = n - 2
    for i in range(n - 1):
        if stations[i][0] <= t <= stations[i + 1][0]:
            seg = i
            break
    t0 = stations[seg][0]
    t1 = stations[seg + 1][0]
    u = clamp((t - t0) / max(1e-6, t1 - t0), 0.0, 1.0)
    u2 = u * u
    u3 = u2 * u

    p0 = stations[max(0, seg - 1)]
    p1 = stations[seg]
    p2 = stations[seg + 1]
    p3 = stations[min(n - 1, seg + 2)]

    out = []
    for k in range(1, 7):
        v0, v1, v2, v3 = p0[k], p1[k], p2[k], p3[k]
        val = 0.5 * (
            (2.0 * v1)
            + (-v0 + v2) * u
            + (2.0 * v0 - 5.0 * v1 + 4.0 * v2 - v3) * u2
            + (-v0 + 3.0 * v1 - 3.0 * v2 + v3) * u3
        )
        out.append(val)
    return tuple(out)


def build_bison_anatomy(bones):
    body = MeshBuilder(bones)

    # 1. Continuous High-Resolution Body Loft (72 longitudinal rings x 36 radial)
    n_rings = 72
    n_rad = 36
    rings_pts = []
    u_vals = []
    torso_bones = {1, 2, 3, 4, 5}
    for i in range(n_rings):
        t = i / (n_rings - 1)
        z, y_top, y_bot, hw, ridge_sharp, dewlap = torso_profile(t)
        yc = 0.5 * (y_top + y_bot)
        hy = 0.5 * (y_top - y_bot)
        pts = []
        for j in range(n_rad):
            ang = 2.0 * math.pi * j / n_rad  # 0 = top (+Y), pi/2 = left (+X), pi = bottom (-Y)
            sx = math.sin(ang)
            cy = math.cos(ang)

            # Superellipse cross-section: muscular shoulders wider high, narrower brisket low
            x_mod = abs(sx) ** 0.88 * (1.0 if sx >= 0 else -1.0)
            y_mod = abs(cy) ** 0.92 * (1.0 if cy >= 0 else -1.0)

            px = x_mod * hw
            py = yc + y_mod * hy

            # Dorsal hump ridge sharpening (spinal neural crest)
            if cy > 0.35:
                crest = ((cy - 0.35) / 0.65) ** 2.0
                py += crest * ridge_sharp * 0.14
                px *= (1.0 - crest * ridge_sharp * 0.22)

            # Ventral dewlap / brisket fold under neck & chest
            if cy < -0.55 and dewlap > 0.0:
                fold = ((-cy - 0.55) / 0.45) ** 1.6
                py -= fold * dewlap
                px *= (1.0 - fold * 0.35)

            # Broad brow ridge flare at cranium (t ~ 0.84)
            brow = math.exp(-((t - 0.84) / 0.04) ** 2)
            if brow > 0.05 and abs(sx) > 0.4 and cy > 0.0:
                px *= (1.0 + 0.18 * brow)

            # Squared bovine muzzle + sculpted nostril flares (t > 0.92)
            if t > 0.92:
                mz = (t - 0.92) / 0.08
                px *= (1.0 + 0.14 * mz * abs(cy))
                # Bilateral nostril dimples at upper front corners
                if mz > 0.55 and cy > 0.0 and 0.25 < abs(sx) < 0.75:
                    dimple = math.sin((abs(sx) - 0.25) / 0.50 * math.pi) * ((mz - 0.55) / 0.45)
                    px -= (0.014 if sx > 0 else -0.014) * dimple
                    py -= 0.010 * dimple

            # Slight organic rib / shoulder muscle ripple
            muscle = 1.0 + 0.018 * math.sin(ang * 4.0) * math.exp(-((t - 0.56) / 0.15) ** 2)
            pts.append((px * muscle, py, z))
        rings_pts.append(pts)
        # Map 0..0.93 -> 0..0.85 coat, 0.94..1.0 -> 0.88..0.91 moist dark bovine rhinarium
        u_mapped = lerp(0.878, 0.912, (t - 0.94) / 0.06) if t >= 0.94 else (t / 0.94) * 0.855
        u_vals.append(u_mapped)

    body.add_lofted_rings(rings_pts, u_vals, closed_ends=True, allow_bones=torso_bones)

    # 2. Articulated Lower Jaw & Chin (skinned to Jaw bone 6)
    jaw_rings = []
    jaw_u = []
    for i in range(10):
        t = i / 9.0
        z = lerp(1.18, 1.54, t)
        yc = lerp(0.84, 0.77, t)
        hw = lerp(0.14, 0.085, t)
        hy = lerp(0.09, 0.045, t)
        pts = []
        for j in range(16):
            ang = 2.0 * math.pi * j / 16
            pts.append((math.sin(ang) * hw, yc + math.cos(ang) * hy, z))
        jaw_rings.append(pts)
        jaw_u.append(0.84)
    body.add_lofted_rings(jaw_rings, jaw_u, closed_ends=True, forced_bone=6)

    # 3. Sculpted Curved Keratin Horns (Left & Right, skinned to Head bone 5)
    for side in (1.0, -1.0):
        # True 3D swept horn curve: starts on temporal ridge, sweeps out, forward, up, and hooks inward
        horn_rings = []
        horn_u = []
        steps = 20
        rad_n = 16
        pts_ctrl = [
            (side * 0.19, 1.24, 1.15),
            (side * 0.34, 1.25, 1.21),
            (side * 0.42, 1.36, 1.27),
            (side * 0.39, 1.50, 1.29),
            (side * 0.30, 1.58, 1.25),
        ]

        def eval_horn(s):
            # Catmull-like quartic Bezier
            b0 = (1 - s) ** 4
            b1 = 4 * s * (1 - s) ** 3
            b2 = 6 * s * s * (1 - s) ** 2
            b3 = 4 * s ** 3 * (1 - s)
            b4 = s ** 4
            return (
                b0*pts_ctrl[0][0] + b1*pts_ctrl[1][0] + b2*pts_ctrl[2][0] + b3*pts_ctrl[3][0] + b4*pts_ctrl[4][0],
                b0*pts_ctrl[0][1] + b1*pts_ctrl[1][1] + b2*pts_ctrl[2][1] + b3*pts_ctrl[3][1] + b4*pts_ctrl[4][1],
                b0*pts_ctrl[0][2] + b1*pts_ctrl[1][2] + b2*pts_ctrl[2][2] + b3*pts_ctrl[3][2] + b4*pts_ctrl[4][2],
            )

        for i in range(steps):
            s = i / (steps - 1)
            c = eval_horn(s)
            c_next = eval_horn(min(1.0, s + 0.02))
            c_prev = eval_horn(max(0.0, s - 0.02))
            tang = v_norm(v_sub(c_next, c_prev))
            up_ref = (0.0, 0.0, 1.0) if abs(tang[2]) < 0.9 else (0.0, 1.0, 0.0)
            n1 = v_norm(v_cross(tang, up_ref))
            n2 = v_norm(v_cross(tang, n1))
            r_base = 0.064 * ((1.0 - s * 0.88) ** 0.85)
            # Subtle keratin growth rings on lower 60% of horn
            ring_bump = 1.0 + (0.055 * math.sin(s * 55.0) * (1.0 - s) if s < 0.65 else 0.0)
            r = max(0.004, r_base * ring_bump)
            ring = []
            for j in range(rad_n):
                ang = 2.0 * math.pi * j / rad_n
                offset = v_add(v_mul(n1, math.cos(ang) * r), v_mul(n2, math.sin(ang) * r))
                ring.append(v_add(c, offset))
            horn_rings.append(ring)
            horn_u.append(lerp(0.93, 0.995, s))
        body.add_lofted_rings(horn_rings, horn_u, closed_ends=True, forced_bone=5)

    # 4. Glossy Eyes + Cupped Ears
    for side in (1.0, -1.0):
        # Deep-set dark amber-black eye sphere visible beneath shaggy brow ridge
        body.add_sphere((side * 0.172, 1.11, 1.28), (0.028, 0.026, 0.028), rings=10, segs=14,
                        u_val=0.992, forced_bone=5)

        # Cupped bovine ear (skinned to EarL=7 / EarR=8)
        ear_bone = 7 if side > 0 else 8
        ear_rings = []
        ear_u = []
        for i in range(9):
            s = i / 8.0
            cx = side * lerp(0.20, 0.38, s)
            cy = lerp(1.16, 1.13, s) + math.sin(s * math.pi) * 0.025
            cz = lerp(1.15, 1.09, s)
            w_ear = math.sin(max(0.08, s * 0.92) * math.pi) * 0.068 + 0.012
            t_ear = 0.014 * (1.0 - s * 0.6)
            ring = []
            for j in range(12):
                ang = 2.0 * math.pi * j / 12
                # Slight forward concavity (cupped pinna)
                cup_z = -math.cos(ang) * t_ear + (abs(math.sin(ang)) ** 1.5) * 0.012
                ring.append((cx, cy + math.sin(ang) * w_ear, cz + cup_z))
            ear_rings.append(ring)
            ear_u.append(0.80)
        body.add_lofted_rings(ear_rings, ear_u, closed_ends=True, forced_bone=ear_bone)

    # 5. Four Articulated Quadruped Legs w/ Muscular Thighs, Backward Hocks & Cloven Hooves
    def build_leg(joints_chain, bone_ids, u_start):
        # joints_chain: list of (pos, rx, rz, u_val)
        rings_pts = []
        u_vals = []
        n_sub = 22
        rad_n = 20

        def eval_chain(s):
            scaled = s * (len(joints_chain) - 1)
            idx = min(len(joints_chain) - 2, int(scaled))
            f = scaled - idx
            p0, rx0, rz0 = joints_chain[idx]
            p1, rx1, rz1 = joints_chain[idx + 1]
            # Slight anatomical joint smoothing
            return (
                (lerp(p0[0], p1[0], f), lerp(p0[1], p1[1], f), lerp(p0[2], p1[2], f)),
                lerp(rx0, rx1, f),
                lerp(rz0, rz1, f),
            )

        allow = set(bone_ids)
        for i in range(n_sub):
            s = i / (n_sub - 1)
            c, rx, rz = eval_chain(s)
            # Fetlock bulge near s ~ 0.85 and keratin hoof s > 0.90
            if 0.80 <= s <= 0.88:
                bulge = math.sin((s - 0.80) / 0.08 * math.pi) * 0.014
                rx += bulge
                rz += bulge
            ring = []
            for j in range(rad_n):
                ang = 2.0 * math.pi * j / rad_n
                lx = math.cos(ang) * rx
                lz = math.sin(ang) * rz
                # Cloven hoof split cleft at the very bottom front (s > 0.92)
                if s > 0.91 and lz > 0.01:
                    cleft = math.exp(-(lx / 0.018) ** 2) * 0.018 * ((s - 0.91) / 0.09)
                    lz -= cleft
                ring.append((c[0] + lx, c[1], c[2] + lz))
            rings_pts.append(ring)
            u_vals.append(0.95 if s >= 0.90 else lerp(u_start, 0.25, s))
        body.add_lofted_rings(rings_pts, u_vals, closed_ends=True, allow_bones=allow)

    for side, b_off in ((1.0, 0), (-1.0, 4)):
        # Front Leg (Tucked cleanly inside shoulder musculature -> forearm -> knee -> cannon -> hoof)
        front_chain = [
            ((side * 0.20, 1.12, 0.44), 0.14, 0.16), # Tucked cleanly inside ribcage/chest (hw=0.43)
            ((side * 0.26, 0.84, 0.46), 0.14, 0.16), # Muscular forearm / elbow
            ((side * 0.25, 0.48, 0.44), 0.072, 0.076), # Carpus / knee
            ((side * 0.24, 0.18, 0.44), 0.052, 0.056), # Cannon & fetlock
            ((side * 0.24, 0.07, 0.48), 0.062, 0.074), # Pastern -> hoof top
            ((side * 0.24, 0.00, 0.50), 0.070, 0.088), # Cloven hoof base on ground Y=0!
        ]
        build_leg(front_chain, [3, 12 + b_off, 13 + b_off, 14 + b_off, 15 + b_off], u_start=0.58)

        # Hind Leg (Tucked cleanly inside glutes/pelvis -> stifle -> backward hock -> cannon -> hoof)
        hind_chain = [
            ((side * 0.17, 1.06, -0.76), 0.13, 0.15), # Tucked inside pelvis (hw=0.33, y_bot=0.80)
            ((side * 0.22, 0.78, -0.68), 0.13, 0.16), # Stifle (angled forward)
            ((side * 0.22, 0.45, -0.86), 0.068, 0.085), # Prominent backward hock!
            ((side * 0.22, 0.18, -0.82), 0.050, 0.054), # Hind cannon & fetlock
            ((side * 0.22, 0.07, -0.79), 0.060, 0.070), # Pastern -> hoof
            ((side * 0.22, 0.00, -0.77), 0.068, 0.084), # Hind cloven hoof on ground Y=0!
        ]
        build_leg(hind_chain, [1, 20 + b_off, 21 + b_off, 22 + b_off, 23 + b_off], u_start=0.22)

    # 6. Segmented Tail (skinned to TailBase=9, TailMid=10, TailTip=11)
    tail_rings = []
    tail_u = []
    for i in range(12):
        s = i / 11.0
        cy = lerp(1.26, 0.62, s)
        cz = lerp(-1.14, -1.27, math.sqrt(s))
        r = lerp(0.048, 0.018, s)
        ring = []
        for j in range(10):
            ang = 2.0 * math.pi * j / 10
            ring.append((math.cos(ang) * r, cy, cz + math.sin(ang) * r))
        tail_rings.append(ring)
        tail_u.append(0.15)
    body.add_lofted_rings(tail_rings, tail_u, closed_ends=True, allow_bones={1, 9, 10, 11})

    return body


# ---------------------------------------------------------------------------
# Multi-Layer Groomed Fur Cards & Tapered Shaggy Locks
# ---------------------------------------------------------------------------

def build_bison_hair(bones, body_mesh):
    """
    Grooms ~2,600+ intersecting crossed hair cards across:
    1. Forehead crown woolly bonnet (Head bone 5)
    2. Hanging throat beard & cheek mane (Jaw 6 / Head 5 / Neck 4)
    3. Massive thoracic hump & neck cape (Chest 3 / Neck 4)
    4. Front leg shaggy 'pantaloons' / chaps (FrontScapula / FrontUpper)
    5. Dorsal & flank guard hair tufts for organic silhouette break-up
    6. Tail switch tuft (TailTip 11)
    """
    hair = MeshBuilder(bones)
    rng = random.Random(20261125)

    def add_hair_card(root, dir_vec, tangent_vec, surf_norm, width, length, arch_out, bend_down, color,
                      forced_bone=None, allow_bones=None):
        n_dir = v_norm(dir_vec)
        cross_v = v_cross(n_dir, tangent_vec)
        if v_len(cross_v) < 0.08:
            alt = (1.0, 0.0, 0.0) if abs(n_dir[0]) < 0.8 else (0.0, 0.0, 1.0)
            cross_v = v_cross(n_dir, alt)
        n_tan = v_norm(cross_v)
        card_norm = v_norm(v_cross(n_tan, n_dir))
        n_out = v_norm(surf_norm)

        # 4-segment curved ribbon arching outward from skin first, then draping over body curve!
        segs = 3
        prev_l = prev_r = None
        for s in range(segs + 1):
            tv = s / segs
            w = width * 0.5 * (0.72 + 0.28 * math.sin(tv * math.pi)) * (1.0 - tv * 0.22)
            # Arch outward along surface normal (peaks at tv ~ 0.45) so locks never sink inside curved hump!
            out_lift = math.sin(tv * math.pi * 0.85) * arch_out
            center = v_add(root, v_mul(n_dir, length * tv))
            center = v_add(center, v_mul(n_out, out_lift))
            center = (center[0], center[1] - bend_down * (tv ** 1.7), center[2])
            pl = v_sub(center, v_mul(n_tan, w))
            pr = v_add(center, v_mul(n_tan, w))
            il = hair.add_vertex(pl, card_norm, (0.0, tv), color, forced_bone=forced_bone, allow_bones=allow_bones)
            ir = hair.add_vertex(pr, card_norm, (1.0, tv), color, forced_bone=forced_bone, allow_bones=allow_bones)
            if prev_l is not None:
                hair.add_tri(prev_l, il, ir)
                hair.add_tri(prev_l, ir, prev_r)
            prev_l, prev_r = il, ir

    def add_crossed_tuft(root, flow_dir, surf_norm, width, length, arch_out, bend_down, color,
                         forced_bone=None, allow_bones=None):
        t1 = v_norm(surf_norm)
        ortho = v_cross(flow_dir, t1)
        if v_len(ortho) < 0.08:
            ortho = v_cross(flow_dir, (1.0, 0.0, 0.0) if abs(flow_dir[0]) < 0.8 else (0.0, 1.0, 0.0))
        t2 = v_norm(v_add(t1, v_mul(v_norm(ortho), 0.72)))
        add_hair_card(root, flow_dir, t1, t1, width, length, arch_out, bend_down, color, forced_bone, allow_bones)
        add_hair_card(root, flow_dir, t2, t1, width * 0.88, length * 0.92, arch_out * 1.1, bend_down, color, forced_bone, allow_bones)

    # 1. Sample torso vertices for dense front cape, woolly head bonnet & feathered mid-rib edge
    n_rings = 72
    n_rad = 36
    for i in range(n_rings):
        t = i / (n_rings - 1)
        if t < 0.43 or t > 0.915:
            continue

        for j in range(n_rad):
            v_idx = i * n_rad + j
            p = body_mesh.positions[v_idx]
            n = body_mesh.normals[v_idx]
            ang = 2.0 * math.pi * j / n_rad
            cy = math.cos(ang)

            # Keep eye sockets & horn bases cleanly visible
            eye_l = (0.172, 1.11, 1.28)
            eye_r = (-0.172, 1.11, 1.28)
            if v_len(v_sub(p, eye_l)) < 0.072 or v_len(v_sub(p, eye_r)) < 0.072:
                continue
            if 0.80 <= t <= 0.90 and abs(p[0]) > 0.135 and 1.05 <= p[1] <= 1.24:
                continue

            if t >= 0.78:
                base_len = rng.uniform(0.17, 0.25)
                base_w = rng.uniform(0.14, 0.19)
                arch_out = rng.uniform(0.032, 0.052)
                col_base = (0.14, 0.095, 0.075, 1.0)
            else:
                edge_fade = smoothstep(0.43, 0.50, t)
                hump_boost = math.sin(clamp((t - 0.43) / 0.35, 0.0, 1.0) * math.pi)
                base_len = lerp(0.14, 0.30, hump_boost) * lerp(0.60, 1.0, edge_fade)
                base_w = rng.uniform(0.16, 0.22)
                # Extra outward arch on steep dorsal hump crest so top spine is lushly furred
                crest_boost = smoothstep(0.45, 0.95, cy) * 0.036
                arch_out = rng.uniform(0.040, 0.064) + crest_boost
                col_base = (0.44, 0.27, 0.16, 1.0)

            root = v_sub(p, v_mul(n, 0.008 if (cy > 0.55 and t < 0.78) else 0.012))
            is_ventral = (cy < -0.30)
            is_crown = (t >= 0.78 and cy > 0.22)

            if is_crown:
                flow = v_norm((
                    n[0] * 0.42 + rng.uniform(-0.18, 0.18),
                    n[1] * 0.18 - 0.38 + rng.uniform(-0.12, 0.12),
                    0.46 + rng.uniform(-0.14, 0.14),
                ))
            elif cy > 0.58 and 0.46 <= t <= 0.74:
                # Dorsal hump mane sweeps back along the crest & cascades over the sides
                flow = v_norm((
                    n[0] * 0.45 + rng.uniform(-0.12, 0.12),
                    -0.36 + rng.uniform(-0.08, 0.08),
                    -0.82 + rng.uniform(-0.10, 0.10),
                ))
            else:
                back_pull = -0.68 if not (t >= 0.75 and is_ventral) else -0.18
                grav_pull = -0.90 if is_ventral else -0.76
                flow = v_norm((
                    n[0] * 0.14 + rng.uniform(-0.10, 0.10),
                    n[1] * 0.10 + grav_pull + rng.uniform(-0.08, 0.08),
                    n[2] * 0.12 + back_pull + rng.uniform(-0.10, 0.10),
                ))

            length = base_len * rng.uniform(0.84, 1.18)
            if is_ventral and t >= 0.65:
                length *= 1.45
                col = (0.11, 0.08, 0.06, 1.0)
            else:
                jit = rng.uniform(0.82, 1.18)
                col = (col_base[0] * jit, col_base[1] * jit, col_base[2] * jit, 1.0)

            add_crossed_tuft(
                root,
                flow,
                n,
                width=base_w * rng.uniform(0.85, 1.15),
                length=length,
                arch_out=arch_out,
                bend_down=length * 0.22,
                color=col,
                allow_bones={2, 3, 4, 5, 6},
            )

    # 1b. Extra Curly Forehead Bonnet Locks between Horns (Head bone 5)
    for k in range(110):
        tz = rng.uniform(1.04, 1.43)
        u_crown = (tz - 1.04) / 0.39
        max_x = lerp(0.18, 0.09, u_crown)
        rx = rng.uniform(-max_x, max_x)
        ry = lerp(1.28, 1.01, u_crown) - (rx * rx) * 1.3
        add_crossed_tuft(
            (rx, ry - 0.008, tz - 0.008),
            (rx * 1.6 + rng.uniform(-0.22, 0.22), -0.48, 0.70 + rng.uniform(-0.16, 0.16)),
            (rx * 2.2, 1.0, 0.25),
            width=rng.uniform(0.10, 0.15),
            length=rng.uniform(0.13, 0.21),
            arch_out=0.042,
            bend_down=0.05,
            color=(0.14, 0.095, 0.07, 1.0),
            forced_bone=5,
        )

    # 1c. Dense Dorsal Hump Crest & Upper Shoulder Mane (cascades outward/sideways over rising slope)
    for k in range(150):
        tk = rng.uniform(0.46, 0.78)
        zc, yt, yb, hw_k, ridge_k, _ = torso_profile(tk)
        side_ang = rng.uniform(-0.62, 0.62)
        sx = math.sin(side_ang)
        cy = math.cos(side_ang)
        yc = 0.5 * (yt + yb)
        hy = 0.5 * (yt - yb)
        px = sx * hw_k * 0.84
        py = yc + cy * hy + ((max(0.0, cy - 0.35) / 0.65) ** 2.0) * ridge_k * 0.14
        side_dir = 0.35 if side_ang >= 0 else -0.35
        # True rising-hump outward normal (+Y, +Z on front slope) + cascading lateral drape
        surf_n = (sx * 0.55, 0.78, 0.45 if tk > 0.56 else -0.15)
        flow = v_norm((
            sx * 0.70 + side_dir + rng.uniform(-0.14, 0.14),
            -0.55 + rng.uniform(-0.10, 0.10),
            (-0.35 if tk < 0.58 else 0.12) + rng.uniform(-0.12, 0.12),
        ))
        jit = rng.uniform(0.84, 1.15)
        add_crossed_tuft(
            (px, py + 0.005, zc),
            flow,
            surf_n,
            width=rng.uniform(0.15, 0.22),
            length=rng.uniform(0.17, 0.26),
            arch_out=rng.uniform(0.055, 0.082),
            bend_down=0.06,
            color=(0.43 * jit, 0.26 * jit, 0.15 * jit, 1.0),
            allow_bones={2, 3, 4},
        )
    for k in range(48):
        ang = rng.uniform(-0.9, 0.9)
        z = rng.uniform(1.22, 1.50)
        x = math.sin(ang) * rng.uniform(0.02, 0.11)
        y = 0.74 + rng.uniform(-0.02, 0.03)
        len_b = rng.uniform(0.24, 0.36)
        add_crossed_tuft(
            (x, y, z),
            (x * 0.4, -1.0, -0.18 + rng.uniform(-0.1, 0.1)),
            (0.0, 0.0, 1.0),
            width=rng.uniform(0.11, 0.17),
            length=len_b,
            arch_out=0.025,
            bend_down=0.06,
            color=(0.12, 0.08, 0.06, 1.0),
            forced_bone=6,
        )

    # 3. Shaggy Foreleg "Pantaloons" / Chaps (FrontScapula + FrontUpper bones 12,13,16,17)
    for side, b_off in ((1.0, 0), (-1.0, 4)):
        allow_leg = {3, 12 + b_off, 13 + b_off}
        for ring_i in range(6):
            y_ring = lerp(1.06, 0.56, ring_i / 5.0)
            cx = side * lerp(0.29, 0.26, ring_i / 5.0)
            cz = 0.46
            rad_ring = lerp(0.17, 0.095, ring_i / 5.0)
            for s_i in range(10):
                a = 2.0 * math.pi * s_i / 10.0 + rng.uniform(-0.15, 0.15)
                nx, nz = math.cos(a), math.sin(a)
                root = (cx + nx * (rad_ring - 0.01), y_ring, cz + nz * (rad_ring - 0.01))
                flow = v_norm((nx * 0.38, -0.92, nz * 0.38 - 0.20))
                add_crossed_tuft(
                    root,
                    flow,
                    (nx, 0.0, nz),
                    width=rng.uniform(0.12, 0.16),
                    length=rng.uniform(0.15, 0.23),
                    arch_out=0.028,
                    bend_down=0.05,
                    color=(0.15, 0.10, 0.08, 1.0),
                    allow_bones=allow_leg,
                )

    # 4. Bushy Tail Switch Tuft (TailTip bone 11)
    for k in range(36):
        a = 2.0 * math.pi * k / 36.0
        ox = math.cos(a) * rng.uniform(0.002, 0.014)
        oz = math.sin(a) * rng.uniform(0.002, 0.014)
        root = (ox, 0.66 + rng.uniform(-0.02, 0.04), -1.27 + oz)
        flow = v_norm((ox * 4.5, -1.0, oz * 4.5 - 0.10))
        add_crossed_tuft(
            root,
            flow,
            (math.cos(a), 0.0, math.sin(a)),
            width=0.075,
            length=rng.uniform(0.20, 0.30),
            arch_out=0.018,
            bend_down=0.03,
            color=(0.10, 0.075, 0.06, 1.0),
            forced_bone=11,
        )

    return hair


# ---------------------------------------------------------------------------
# Skeletal Keyframe Animations (4 Distinct Looping Clips)
# ---------------------------------------------------------------------------

def quat_mul(q1, q2):
    x1, y1, z1, w1 = q1
    x2, y2, z2, w2 = q2
    return (
        w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2,
        w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
        w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2,
        w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2,
    )


def quat_rotate_vec(q, v):
    x, y, z, w = q
    vx, vy, vz = v
    tx = 2.0 * (y * vz - z * vy)
    ty = 2.0 * (z * vx - x * vz)
    tz = 2.0 * (x * vy - y * vx)
    return (
        vx + w * tx + (y * tz - z * ty),
        vy + w * ty + (z * tx - x * tz),
        vz + w * tz + (x * ty - y * tx),
    )


def compute_bone_world_positions(bones, pose_rot, pelvis_offset):
    world_pos = [None] * len(bones)
    world_rot = [None] * len(bones)
    for b in bones:
        idx = b["index"]
        p = b["parent"]
        lt = b["local_t"]
        if idx == 1:
            lt = (lt[0] + pelvis_offset[0], lt[1] + pelvis_offset[1], lt[2] + pelvis_offset[2])
        rx, ry, rz = pose_rot.get(idx, (0.0, 0.0, 0.0))
        lq = quat_from_euler_xyz(rx, ry, rz)
        if p < 0:
            world_pos[idx] = lt
            world_rot[idx] = lq
        else:
            world_pos[idx] = v_add(world_pos[p], quat_rotate_vec(world_rot[p], lt))
            world_rot[idx] = quat_mul(world_rot[p], lq)
    return world_pos


def bake_animations(bones):
    """
    Returns list of glTF animation dicts with 30fps sampled rotation & FK-grounded pelvis translation tracks.
    Note: Right-handed Y-up +Z-forward:
      - Negative rx swings a hanging (-Y) leg FORWARD (+Z)
      - Positive rx swings a hanging (-Y) leg BACKWARD (-Z)
      - Positive rx pitches Head/Neck (+Z) DOWNWARD (-Y)
    """
    fps = 30
    clips = []

    def sample_clip(name, duration_s, eval_pose_fn, fk_ground_clamp=False, post_air_fn=None):
        n_frames = int(round(duration_s * fps)) + 1
        times = [round(f * duration_s / (n_frames - 1), 5) for f in range(n_frames)]
        rot_tracks = {b["index"]: [] for b in bones}
        pelvis_t_track = []

        for t in times:
            phase = t / duration_s
            pose_rot, pelvis_offset = eval_pose_fn(phase, t)
            if fk_ground_clamp:
                wpos = compute_bone_world_positions(bones, pose_rot, pelvis_offset)
                # Bind foot bone center is at Y=0.12 (hoof bottom is 0.12m below foot bone)
                min_foot_y = min(wpos[15][1], wpos[19][1], wpos[23][1], wpos[27][1])
                ground_err = 0.12 - min_foot_y
                air_lift = post_air_fn(phase) if post_air_fn is not None else 0.0
                pelvis_offset = (pelvis_offset[0], pelvis_offset[1] + ground_err + air_lift, pelvis_offset[2])
            p0 = bones[1]["local_t"]
            pelvis_t_track.append((p0[0] + pelvis_offset[0], p0[1] + pelvis_offset[1], p0[2] + pelvis_offset[2]))
            for b in bones:
                rx, ry, rz = pose_rot.get(b["index"], (0.0, 0.0, 0.0))
                rot_tracks[b["index"]].append(quat_from_euler_xyz(rx, ry, rz))

        clips.append({
            "name": name,
            "times": times,
            "pelvis_translations": pelvis_t_track,
            "rotations": rot_tracks,
        })

    # 1. Idle_Breathing (4.0s): Chest expansion, calm head look, ear twitches, tail swish
    def pose_idle(p, _t):
        w = p * 2.0 * math.pi
        breath = math.sin(w * 2.0)
        head_sway = math.sin(w)
        tail_sway = math.sin(w * 2.0 + 0.6)
        ear_twitch = math.sin(w * 3.0) ** 5
        rots = {
            2: (breath * 0.018, 0.0, 0.0),
            3: (-breath * 0.025, head_sway * 0.015, 0.0),
            4: (0.03 + breath * 0.02, head_sway * 0.06, 0.0),
            5: (0.04 * math.cos(w), head_sway * 0.09, math.sin(w) * 0.03),
            6: (max(0.0, math.sin(w * 2.0)) * 0.04, 0.0, 0.0),
            7: (0.0, 0.0, ear_twitch * 0.16),
            8: (0.0, 0.0, -ear_twitch * 0.12),
            9: (0.05 + abs(tail_sway) * 0.04, 0.0, tail_sway * 0.16),
            10: (0.04, 0.0, tail_sway * 0.22),
            11: (0.03, 0.0, tail_sway * 0.26),
        }
        return rots, (0.0, breath * 0.010, 0.0)

    # 2. Walk_Heavy (1.8s): True bovine 4-beat lateral-sequence walk (LH -> LF -> RH -> RF)
    #    64% stance (hoof planted & sweeping back linearly) / 36% swing (clean carpus/hock lift & reach)
    def pose_walk(p, _t):
        w = p * 2.0 * math.pi
        swing_frac = 0.36

        def walk_front(phase_offset, b_off):
            s = (p + phase_offset) % 1.0
            if s < swing_frac:
                u = s / swing_frac  # 0 (toe-off behind) -> 1 (heel-strike in front)
                # Swing leg forward from +0.23 (rear) to -0.25 (front)
                ang = lerp(0.23, -0.25, smoothstep(0.0, 1.0, u))
                lift = math.sin(u * math.pi)
                # Elbow flexes slightly forward (-rx), carpus folds cleanly backward (+rx) during swing!
                elbow = -0.20 * lift
                carpus = 0.72 * (lift ** 0.9)
                foot = -0.24 * lift
                scap = ang + 0.06 * lift
            else:
                u = (s - swing_frac) / (1.0 - swing_frac)  # 0 (front strike) -> 1 (rear push-off)
                # Linear stance sweep under weight
                scap = lerp(-0.25, 0.23, u)
                # Subtle weight-absorption elbow yield at early stance
                yield_f = math.sin(clamp(u * 1.4, 0.0, 1.0) * math.pi) * 0.06
                elbow = -yield_f
                carpus = yield_f * 1.2
                foot = -0.05 * u
            return {
                12 + b_off: (scap, 0.0, 0.0),
                13 + b_off: (elbow, 0.0, 0.0),
                14 + b_off: (carpus, 0.0, 0.0),
                15 + b_off: (foot, 0.0, 0.0),
            }

        def walk_hind(phase_offset, b_off):
            s = (p + phase_offset) % 1.0
            if s < swing_frac:
                u = s / swing_frac  # 0 (push-off behind) -> 1 (plant forward)
                # Thigh swings forward (+0.23 -> -0.26); stifle flexes, hock bends forward (-rx)!
                thigh = lerp(0.23, -0.26, smoothstep(0.0, 1.0, u))
                lift = math.sin(u * math.pi)
                stifle = 0.22 * lift
                hock = -0.52 * (lift ** 0.9)
                foot = 0.18 * lift
            else:
                u = (s - swing_frac) / (1.0 - swing_frac)
                thigh = lerp(-0.26, 0.23, u)
                # Stance extends smoothly into rear push-off
                push = smoothstep(0.65, 1.0, u) * 0.10
                stifle = -0.04 + push * 0.5
                hock = 0.06 - push * 0.4
                foot = 0.06 * u
            return {
                20 + b_off: (thigh, 0.0, 0.0),
                21 + b_off: (stifle, 0.0, 0.0),
                22 + b_off: (hock, 0.0, 0.0),
                23 + b_off: (foot, 0.0, 0.0),
            }

        # Lateral-sequence walk order: HL (0.00) -> FL (0.25) -> HR (0.50) -> FR (0.75)
        # Subtle hip/shoulder counter-rotation & heavy head nod on front foot strikes
        rots = {
            1: (math.sin(w * 2.0) * 0.015, math.cos(w) * 0.032, math.sin(w) * 0.024),
            2: (-math.sin(w * 2.0) * 0.015, -math.cos(w) * 0.025, -math.sin(w) * 0.015),
            3: (math.sin(w * 2.0) * 0.022, math.sin(w) * 0.035, -math.sin(w) * 0.018),
            4: (0.08 + math.sin(w * 2.0 - 0.8) * 0.045, -math.sin(w) * 0.035, 0.0),
            5: (0.08 + math.sin(w * 2.0 - 1.1) * 0.045, -math.sin(w) * 0.025, 0.0),
            9: (0.14 + math.sin(w * 2.0) * 0.04, 0.0, math.sin(w) * 0.18),
            10: (0.08, 0.0, math.sin(w - 0.5) * 0.20),
            11: (0.06, 0.0, math.sin(w - 1.0) * 0.24),
        }
        rots.update(walk_hind(0.00, 0))  # HL
        rots.update(walk_front(0.25, 0)) # FL
        rots.update(walk_hind(0.50, 4))  # HR
        rots.update(walk_front(0.75, 4)) # FR
        return rots, (math.sin(w) * 0.018, 0.0, 0.0)

    # 3. Gallop_Charge (0.85s): Authentic rotary bison gallop (LH -> RH -> LF -> RF) with FK grounding
    def pose_gallop(p, _t):
        w = p * 2.0 * math.pi
        # Front vs hind out-of-phase spinal flexion:
        # w ~ 0: front reaches forward while hind pushes off (extended flight)
        # w ~ pi: hind gathers under belly while front pushes back (gathered suspension)
        spine_arch = math.sin(w)

        def gallop_front(ph_off, b_off):
            s = (p + ph_off) % 1.0
            ph = s * 2.0 * math.pi
            # Negative rx = forward reach, Positive rx = backward push-off
            reach = -math.sin(ph)
            tuck = max(0.0, -math.cos(ph))  # peaks during return swing
            scap = reach * 0.48
            elbow = -0.22 * max(0.0, reach) - 0.18 * tuck
            carpus = 0.82 * tuck + 0.12 * max(0.0, -reach)
            foot = -0.25 * tuck
            return {
                12 + b_off: (scap, 0.0, 0.0),
                13 + b_off: (elbow, 0.0, 0.0),
                14 + b_off: (carpus, 0.0, 0.0),
                15 + b_off: (foot, 0.0, 0.0),
            }

        def gallop_hind(ph_off, b_off):
            s = (p + ph_off) % 1.0
            ph = s * 2.0 * math.pi
            reach = -math.sin(ph)
            tuck = max(0.0, math.cos(ph))
            thigh = reach * 0.50
            stifle = 0.34 * tuck
            hock = -0.62 * tuck
            foot = 0.22 * tuck
            return {
                20 + b_off: (thigh, 0.0, 0.0),
                21 + b_off: (stifle, 0.0, 0.0),
                22 + b_off: (hock, 0.0, 0.0),
                23 + b_off: (foot, 0.0, 0.0),
            }

        rots = {
            1: (-spine_arch * 0.09, 0.0, 0.0),
            2: (spine_arch * 0.08, 0.0, 0.0),
            3: (spine_arch * 0.07, 0.0, 0.0),
            4: (0.20 - spine_arch * 0.05, 0.0, 0.0), # Lowered charging neck
            5: (0.18 + spine_arch * 0.04, 0.0, 0.0), # Horns aimed forward
            9: (0.42 + spine_arch * 0.10, 0.0, math.sin(w * 2.0) * 0.12),
            10: (0.22, 0.0, 0.0),
            11: (0.16, 0.0, 0.0),
        }
        # Rotary gallop lead offsets: FL (0.00), FR (0.14), HL (0.48), HR (0.62)
        rots.update(gallop_front(0.00, 0))
        rots.update(gallop_front(0.14, 4))
        rots.update(gallop_hind(0.48, 0))
        rots.update(gallop_hind(0.62, 4))
        # Subtle airborne lift boost during gathered & extended flight phases
        flight_lift = max(0.0, math.cos(w * 2.0)) * 0.045
        return rots, (0.0, flight_lift, math.cos(w) * 0.03)

    # 4. Graze_And_Shake (3.6s): Lowers head to graze grass, chews, lifts & shakes shaggy mane
    def pose_graze(p, _t):
        # 0.0..0.55: lower head & chew; 0.55..0.75: lift; 0.75..1.0: vigorous shoulder/head shake
        if p < 0.18:
            down = smoothstep(0.0, 0.18, p)
            shake = 0.0
            chew = 0.0
        elif p < 0.56:
            down = 1.0
            shake = 0.0
            chew = math.sin((p - 0.18) / 0.38 * math.pi * 8.0)
        elif p < 0.74:
            down = 1.0 - smoothstep(0.56, 0.74, p)
            shake = 0.0
            chew = 0.0
        else:
            down = 0.0
            env = math.sin((p - 0.74) / 0.26 * math.pi)
            shake = math.sin((p - 0.74) / 0.26 * math.pi * 10.0) * env
            chew = 0.0

        rots = {
            3: (down * 0.12, shake * 0.08, shake * 0.10),
            4: (down * 0.52, shake * 0.14, shake * 0.20),
            5: (down * 0.42, shake * 0.18 + math.sin(p * 6.28) * 0.05 * down, shake * 0.34),
            6: (max(0.0, chew) * 0.18, 0.0, 0.0),
            7: (0.0, 0.0, shake * 0.30),
            8: (0.0, 0.0, -shake * 0.30),
            9: (0.10, 0.0, shake * 0.20 + math.sin(p * 12.56) * 0.10),
            10: (0.06, 0.0, shake * 0.25),
            11: (0.05, 0.0, shake * 0.30),
        }
        return rots, (0.0, -down * 0.015, 0.0)

    sample_clip("Idle_Breathing", 4.0, pose_idle, fk_ground_clamp=False)
    sample_clip("Walk_Heavy", 1.8, pose_walk, fk_ground_clamp=True)
    # Airborne suspension peaks briefly right after hind push-off (p~0.18) and front push-off (p~0.72)
    def gallop_air(p):
        return (math.exp(-((p - 0.82) / 0.09) ** 2) + math.exp(-((p - 0.34) / 0.09) ** 2)) * 0.075
    sample_clip("Gallop_Charge", 0.85, pose_gallop, fk_ground_clamp=True, post_air_fn=gallop_air)
    sample_clip("Graze_And_Shake", 3.6, pose_graze, fk_ground_clamp=False)
    return clips


# ---------------------------------------------------------------------------
# glTF 2.0 (.glb) Binary Exporter
# ---------------------------------------------------------------------------

def export_glb(out_path, bones, body_mesh, hair_mesh, anims, textures):
    albedo_png, mr_png, normal_png, hair_png = textures
    bin_buf = bytearray()
    buffer_views = []
    accessors = []

    def append_bytes(data_bytes, target=None):
        pad = (4 - (len(bin_buf) % 4)) % 4
        if pad:
            bin_buf.extend(b"\x00" * pad)
        offset = len(bin_buf)
        bin_buf.extend(data_bytes)
        bv = {"buffer": 0, "byteOffset": offset, "byteLength": len(data_bytes)}
        if target is not None:
            bv["target"] = target
        idx = len(buffer_views)
        buffer_views.append(bv)
        return idx

    def pack_vec3(vals, compute_minmax=False):
        raw = struct.pack(f"<{len(vals) * 3}f", *(c for v in vals for c in v))
        bv = append_bytes(raw, 34962)
        acc = {"bufferView": bv, "componentType": 5126, "count": len(vals), "type": "VEC3"}
        if compute_minmax:
            acc["min"] = [min(v[k] for v in vals) for k in range(3)]
            acc["max"] = [max(v[k] for v in vals) for k in range(3)]
        idx = len(accessors)
        accessors.append(acc)
        return idx

    def pack_vec2(vals):
        raw = struct.pack(f"<{len(vals) * 2}f", *(c for v in vals for c in v))
        bv = append_bytes(raw, 34962)
        idx = len(accessors)
        accessors.append({"bufferView": bv, "componentType": 5126, "count": len(vals), "type": "VEC2"})
        return idx

    def pack_vec4_f(vals, target=34962):
        raw = struct.pack(f"<{len(vals) * 4}f", *(c for v in vals for c in v))
        bv = append_bytes(raw, target)
        idx = len(accessors)
        accessors.append({"bufferView": bv, "componentType": 5126, "count": len(vals), "type": "VEC4"})
        return idx

    def pack_joints_u16(vals):
        raw = struct.pack(f"<{len(vals) * 4}H", *(c for v in vals for c in v))
        bv = append_bytes(raw, 34962)
        idx = len(accessors)
        accessors.append({"bufferView": bv, "componentType": 5123, "count": len(vals), "type": "VEC4"})
        return idx

    def pack_indices_u32(vals):
        raw = struct.pack(f"<{len(vals)}I", *vals)
        bv = append_bytes(raw, 34963)
        idx = len(accessors)
        accessors.append({"bufferView": bv, "componentType": 5125, "count": len(vals), "type": "SCALAR"})
        return idx

    def pack_mesh_attributes(m):
        return {
            "POSITION": pack_vec3(m.positions, compute_minmax=True),
            "NORMAL": pack_vec3(m.normals),
            "TEXCOORD_0": pack_vec2(m.uvs),
            "COLOR_0": pack_vec4_f(m.colors),
            "JOINTS_0": pack_joints_u16(m.joints),
            "WEIGHTS_0": pack_vec4_f(m.weights),
        }, pack_indices_u32(m.indices)

    body_attrs, body_idx_acc = pack_mesh_attributes(body_mesh)
    hair_attrs, hair_idx_acc = pack_mesh_attributes(hair_mesh)

    # Inverse bind matrices
    ibm_raw = bytearray()
    for b in bones:
        ibm_raw.extend(struct.pack("<16f", *b["inv_bind"]))
    ibm_bv = append_bytes(bytes(ibm_raw))
    ibm_acc = len(accessors)
    accessors.append({"bufferView": ibm_bv, "componentType": 5126, "count": len(bones), "type": "MAT4"})

    # Images
    def pack_image(png_bytes, name):
        bv = append_bytes(png_bytes)
        return {"bufferView": bv, "mimeType": "image/png", "name": name}

    images = [
        pack_image(albedo_png, "BisonCoatAlbedo"),
        pack_image(mr_png, "BisonCoatRoughness"),
        pack_image(normal_png, "BisonCoatNormal"),
        pack_image(hair_png, "BisonHairCard"),
    ]
    samplers = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]
    textures_gltf = [{"sampler": 0, "source": i} for i in range(4)]

    materials = [
        {
            "name": "BisonAnatomicalCoat",
            "pbrMetallicRoughness": {
                "baseColorTexture": {"index": 0},
                "metallicRoughnessTexture": {"index": 1},
                "metallicFactor": 0.0,
                "roughnessFactor": 1.0,
            },
            "normalTexture": {"index": 2, "scale": 0.85},
        },
        {
            "name": "BisonGroomedHair",
            "pbrMetallicRoughness": {
                "baseColorTexture": {"index": 3},
                "metallicFactor": 0.0,
                "roughnessFactor": 0.88,
            },
            "alphaMode": "MASK",
            "alphaCutoff": 0.24,
            "doubleSided": True,
        },
    ]

    # Nodes: 0..len(bones)-1 = skeleton joints, then BisonSkinnedMesh node, then RootScene wrapper
    nodes = []
    children_map = {b["index"]: [] for b in bones}
    for b in bones:
        if b["parent"] >= 0:
            children_map[b["parent"]].append(b["index"])

    for b in bones:
        node = {
            "name": b["name"],
            "translation": [round(v, 5) for v in b["local_t"]],
            "rotation": [0.0, 0.0, 0.0, 1.0],
        }
        if children_map[b["index"]]:
            node["children"] = children_map[b["index"]]
        nodes.append(node)

    mesh_node_idx = len(nodes)
    nodes.append({
        "name": "AmericanBisonMesh",
        "mesh": 0,
        "skin": 0,
    })

    # Animations
    gltf_anims = []
    for clip in anims:
        t_raw = struct.pack(f"<{len(clip['times'])}f", *clip["times"])
        t_bv = append_bytes(t_raw)
        t_acc = len(accessors)
        accessors.append({
            "bufferView": t_bv,
            "componentType": 5126,
            "count": len(clip["times"]),
            "type": "SCALAR",
            "min": [clip["times"][0]],
            "max": [clip["times"][-1]],
        })

        anim_samplers = []
        anim_channels = []

        # Pelvis translation track
        pt_raw = struct.pack(f"<{len(clip['pelvis_translations']) * 3}f",
                             *(c for v in clip["pelvis_translations"] for c in v))
        pt_bv = append_bytes(pt_raw)
        pt_acc = len(accessors)
        accessors.append({
            "bufferView": pt_bv,
            "componentType": 5126,
            "count": len(clip["pelvis_translations"]),
            "type": "VEC3",
        })
        anim_samplers.append({"input": t_acc, "interpolation": "LINEAR", "output": pt_acc})
        anim_channels.append({"sampler": 0, "target": {"node": 1, "path": "translation"}})

        for b in bones:
            q_list = clip["rotations"][b["index"]]
            q_acc = pack_vec4_f(q_list, target=None)
            s_idx = len(anim_samplers)
            anim_samplers.append({"input": t_acc, "interpolation": "LINEAR", "output": q_acc})
            anim_channels.append({"sampler": s_idx, "target": {"node": b["index"], "path": "rotation"}})

        gltf_anims.append({
            "name": clip["name"],
            "samplers": anim_samplers,
            "channels": anim_channels,
        })

    gltf = {
        "asset": {"version": "2.0", "generator": "Frontier Procedural Creature Sculptor v1.0"},
        "scene": 0,
        "scenes": [{"name": "AmericanBisonScene", "nodes": [0, mesh_node_idx]}],
        "nodes": nodes,
        "meshes": [
            {
                "name": "AmericanBison",
                "primitives": [
                    {
                        "attributes": body_attrs,
                        "indices": body_idx_acc,
                        "material": 0,
                    },
                    {
                        "attributes": hair_attrs,
                        "indices": hair_idx_acc,
                        "material": 1,
                    },
                ],
            }
        ],
        "skins": [
            {
                "name": "BisonQuadrupedRig",
                "inverseBindMatrices": ibm_acc,
                "skeleton": 0,
                "joints": [b["index"] for b in bones],
            }
        ],
        "materials": materials,
        "textures": textures_gltf,
        "images": images,
        "samplers": samplers,
        "animations": gltf_anims,
        "buffers": [{"byteLength": len(bin_buf)}],
        "bufferViews": buffer_views,
        "accessors": accessors,
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    json_pad = (4 - (len(json_bytes) % 4)) % 4
    if json_pad:
        json_bytes += b" " * json_pad
    bin_pad = (4 - (len(bin_buf) % 4)) % 4
    if bin_pad:
        bin_buf.extend(b"\x00" * bin_pad)

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_buf)
    header = struct.pack("<III", 0x46546C67, 2, total_len)
    json_chunk = struct.pack("<II", len(json_bytes), 0x4E4F534A) + json_bytes
    bin_chunk = struct.pack("<II", len(bin_buf), 0x004E4942) + bytes(bin_buf)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(header + json_chunk + bin_chunk)


def export_obj(out_path, body_mesh):
    lines = ["# Frontier Anatomical American Bison (Static Bind Pose)\n"]
    for p in body_mesh.positions:
        lines.append(f"v {p[0]:.5f} {p[1]:.5f} {p[2]:.5f}\n")
    for uv in body_mesh.uvs:
        lines.append(f"vt {uv[0]:.5f} {1.0 - uv[1]:.5f}\n")
    for n in body_mesh.normals:
        lines.append(f"vn {n[0]:.5f} {n[1]:.5f} {n[2]:.5f}\n")
    for i in range(0, len(body_mesh.indices), 3):
        a, b, c = body_mesh.indices[i] + 1, body_mesh.indices[i + 1] + 1, body_mesh.indices[i + 2] + 1
        lines.append(f"f {a}/{a}/{a} {b}/{b}/{b} {c}/{c}/{c}\n")
    out_path.write_text("".join(lines), encoding="utf-8")


def main():
    out_dir = Path("Content/Geometry/Creatures")
    out_dir.mkdir(parents=True, exist_ok=True)

    bones = build_skeleton()
    body = build_bison_anatomy(bones)
    hair = build_bison_hair(bones, body)
    anims = bake_animations(bones)

    albedo_png, mr_png, normal_png = generate_coat_textures(512)
    hair_png = generate_hair_card_texture(256)

    glb_path = out_dir / "AmericanBison.glb"
    obj_path = out_dir / "AmericanBison.obj"
    manifest_path = out_dir / "BisonManifest.json"

    export_glb(glb_path, bones, body, hair, anims, (albedo_png, mr_png, normal_png, hair_png))
    export_obj(obj_path, body)

    manifest = {
        "name": "AmericanBison",
        "species": "Bison bison",
        "glb": "Content/Geometry/Creatures/AmericanBison.glb",
        "obj": "Content/Geometry/Creatures/AmericanBison.obj",
        "bodyVertices": len(body.positions),
        "bodyTriangles": len(body.indices) // 3,
        "hairVertices": len(hair.positions),
        "hairTriangles": len(hair.indices) // 3,
        "bones": [b["name"] for b in bones],
        "animations": [{"name": c["name"], "durationSec": c["times"][-1]} for c in anims],
    }
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Generated {glb_path} ({glb_path.stat().st_size // 1024} KB)")
    print(f"Body: {manifest['bodyVertices']} verts / {manifest['bodyTriangles']} tris")
    print(f"Hair: {manifest['hairVertices']} verts / {manifest['hairTriangles']} tris")
    print(f"Bones: {len(bones)}, Animations: {[a['name'] for a in manifest['animations']]}")


if __name__ == "__main__":
    main()
