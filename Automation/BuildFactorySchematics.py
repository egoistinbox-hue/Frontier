#!/usr/bin/env python3
#============================================================================================================================================
#                                                       BUILDFACTORYSCHEMATICS.PY
#============================================================================================================================================
# 📐 Generates dimensioned 2D engineering schematics for all 10 SolidArc Factory.* B-rep generators from
#    Automation/FactoryEquipmentSpecs.json into two synchronized CAD formats:
#      • Exhibits/Schematics/MegaFactory/<Number>_<Slug>.svg  — A2 (594 x 420 mm) drafting sheet w/ standard metric view scales
#      • Exhibits/Schematics/MegaFactory/<Number>_<Slug>.dxf  — AutoCAD R12 DXF in TRUE 1:1 millimetres on named CAD layers
#    Usage:
#      python3 Automation/BuildFactorySchematics.py            # regenerate all 10 SVG + DXF drawings
#      python3 Automation/BuildFactorySchematics.py --check    # verify checked-in drawings match specs (CI gate)

from __future__ import annotations

import argparse
from dataclasses import dataclass, field
import html
import json
import math
from pathlib import Path
import re

RepositoryRoot = Path(__file__).resolve().parents[1]
SpecsPath = Path(__file__).resolve().with_name("FactoryEquipmentSpecs.json")
OutputRoot = RepositoryRoot / "Exhibits" / "Schematics" / "MegaFactory"

PaperW, PaperH = 594.0, 420.0  # A2 landscape [mm]
StandardScales = [1, 2, 2.5, 4, 5, 8, 10, 12.5, 15, 20, 25, 30, 40, 50, 75, 100, 125, 150, 200]

LayerTable = {
    # name: (ACI colour, linetype, SVG stroke, SVG stroke-width mm)
    "STEEL":    (7, "CONTINUOUS", "#1f2937", 0.45),
    "OUTLINE":  (7, "CONTINUOUS", "#111827", 0.55),
    "SAFETY":   (2, "CONTINUOUS", "#b45309", 0.40),
    "MACHINED": (5, "CONTINUOUS", "#1d4ed8", 0.35),
    "CONCRETE": (8, "CONTINUOUS", "#6b7280", 0.35),
    "HATCH":    (8, "CONTINUOUS", "#9ca3af", 0.16),
    "CENTER":   (4, "CENTER",     "#0e7490", 0.18),
    "HIDDEN":   (8, "DASHED",     "#9ca3af", 0.18),
    "DIM":      (1, "CONTINUOUS", "#b91c1c", 0.20),
    "TEXT":     (7, "CONTINUOUS", "#111827", 0.20),
    "FRAME":    (7, "CONTINUOUS", "#111827", 0.50),
}


# -------------------------------------------------------------------------------------------------------------
#                                          SHARED ENGINEERING SOLVERS (MATCH C++)
# -------------------------------------------------------------------------------------------------------------

def SolveStairFlight(rise_total: float, incline_deg: float) -> dict:
    """Mirror of FactoryDetail::SolveStairFlight (EN ISO 14122-2 riser/going & 2h+g rule)."""
    tan_a = math.tan(math.radians(min(45.0, max(30.0, incline_deg))))
    best_n = min(40, max(2, round(rise_total / 185.0)))
    best_err, chosen = 1.0e9, best_n
    for n in range(max(2, best_n - 3), min(40, best_n + 3) + 1):
        h = rise_total / n
        g = h / tan_a
        err = 0.0
        if h < 150.0: err += (150.0 - h) * 0.020
        if h > 210.0: err += (h - 210.0) * 0.020
        if g < 200.0: err += (200.0 - g) * 0.020
        if g > 320.0: err += (g - 320.0) * 0.020
        rule = 2.0 * h + g
        if rule < 600.0: err += (600.0 - rule) * 0.004
        if rule > 660.0: err += (rule - 660.0) * 0.004
        err += abs(h - 180.0) * 0.0005
        if err < best_err:
            best_err, chosen = err, n
    h = rise_total / chosen
    g = min(320.0, max(195.0, h / tan_a))
    return {"Risers": chosen, "Rise": h, "Going": g, "Run": chosen * g, "Rule": 2.0 * h + g}


# -------------------------------------------------------------------------------------------------------------
#                                                2D CAD PRIMITIVE VIEW
# -------------------------------------------------------------------------------------------------------------

@dataclass
class Entity:
    Kind: str
    Layer: str
    Data: tuple


@dataclass
class View:
    Name: str
    Box: tuple[float, float, float, float]  # paper (x, y, w, h) top-left based
    Entities: list[Entity] = field(default_factory=list)
    Offset: tuple[float, float] = (0.0, 0.0)

    def Add(self, kind: str, layer: str, *data) -> None:
        self.Entities.append(Entity(kind, layer, data))

    def Line(self, p0, p1, layer="STEEL"):
        if math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 1.0e-6:
            self.Add("LINE", layer, p0, p1)

    def Poly(self, pts, layer="STEEL", closed=True):
        pts = list(pts)
        for i in range(len(pts) - 1):
            self.Line(pts[i], pts[i + 1], layer)
        if closed and len(pts) > 2:
            self.Line(pts[-1], pts[0], layer)

    def Rect(self, x0, y0, x1, y1, layer="STEEL"):
        self.Poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], layer, True)

    def Circle(self, c, r, layer="MACHINED"):
        self.Add("CIRCLE", layer, c, r)

    def Arc(self, c, r, a0_deg, a1_deg, layer="MACHINED"):
        self.Add("ARC", layer, c, r, a0_deg, a1_deg)

    def Text(self, p, s, h_paper=2.6, layer="TEXT", align="middle", rot=0.0):
        self.Add("TEXT", layer, p, s, h_paper, align, rot)

    def CenterLine(self, p0, p1):
        ext = 0.06 * math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + 80.0
        dx, dy = p1[0] - p0[0], p1[1] - p0[1]
        ln = math.hypot(dx, dy) or 1.0
        ux, uy = dx / ln, dy / ln
        self.Line((p0[0] - ux * ext, p0[1] - uy * ext), (p1[0] + ux * ext, p1[1] + uy * ext), "CENTER")

    def HatchBox(self, x0, y0, x1, y1, pitch=90.0):
        self.Rect(x0, y0, x1, y1, "CONCRETE")
        # 45-deg concrete section hatch clipped to rectangle
        span = (x1 - x0) + (y1 - y0)
        k = -int((y1 - y0) / pitch)
        while k * pitch < span:
            c = x0 - (y1 - y0) + k * pitch
            # line x - y = c  intersect rect
            pts = []
            for x in (x0, x1):
                y = x - c
                if y0 - 1e-6 <= y <= y1 + 1e-6:
                    pts.append((x, y))
            for y in (y0, y1):
                x = y + c
                if x0 - 1e-6 <= x <= x1 + 1e-6:
                    pts.append((x, y))
            if len(pts) >= 2:
                self.Line(pts[0], pts[1], "HATCH")
            k += 1

    def IBeam(self, cx, cy, h, b, wt, ft, vertical=False, layer="STEEL"):
        hh, hb, hw = 0.5 * h, 0.5 * b, 0.5 * wt
        pts = [(-hb, -hh), (hb, -hh), (hb, -hh + ft), (hw, -hh + ft), (hw, hh - ft), (hb, hh - ft),
               (hb, hh), (-hb, hh), (-hb, hh - ft), (-hw, hh - ft), (-hw, -hh + ft), (-hb, -hh + ft)]
        if vertical:
            pts = [(cx + y, cy + x) for x, y in pts]
        else:
            pts = [(cx + x, cy + y) for x, y in pts]
        self.Poly(pts, layer, True)

    def DimH(self, x0, x1, y_ref, y_dim, label=None):
        self.Add("DIM_H", "DIM", x0, x1, y_ref, y_dim, label or f"{abs(x1 - x0):.0f}")

    def DimV(self, y0, y1, x_ref, x_dim, label=None):
        self.Add("DIM_V", "DIM", y0, y1, x_ref, x_dim, label or f"{abs(y1 - y0):.0f}")

    def Leader(self, target, elbow, label, align="start"):
        self.Add("LEADER", "DIM", target, elbow, label, align)

    def AngleDim(self, center, r, a0, a1, label):
        self.Add("ANGLE", "DIM", center, r, a0, a1, label)

    def GroundLine(self, x0, x1, y=0.0):
        self.Line((x0, y), (x1, y), "OUTLINE")
        step = 220.0
        x = x0
        while x < x1:
            self.Line((x, y), (x - 90.0, y - 110.0), "HATCH")
            x += step

    def ModelBounds(self, scale_denom: float) -> tuple[float, float, float, float]:
        pad = 3.0 * scale_denom
        xs, ys = [], []
        for e in self.Entities:
            d = e.Data
            if e.Kind == "LINE":
                xs += [d[0][0], d[1][0]]; ys += [d[0][1], d[1][1]]
            elif e.Kind in ("CIRCLE",):
                c, r = d; xs += [c[0] - r, c[0] + r]; ys += [c[1] - r, c[1] + r]
            elif e.Kind == "ARC":
                c, r, a0, a1 = d
                pts = [(c[0] + r * math.cos(math.radians(a)), c[1] + r * math.sin(math.radians(a)))
                       for a in _arc_angles(a0, a1, 16)]
                xs += [p[0] for p in pts]; ys += [p[1] for p in pts]
            elif e.Kind == "TEXT":
                p, s, hp, align = d[0], d[1], d[2], d[4]
                w = 0.62 * len(s) * hp * scale_denom
                xs += [p[0] - w * 0.5, p[0] + w * 0.5]; ys += [p[1] - pad, p[1] + pad]
            elif e.Kind == "DIM_H":
                x0, x1, yref, yd = d[:4]
                xs += [x0 - pad, x1 + pad]; ys += [min(yref, yd) - 2 * pad, max(yref, yd) + 2 * pad]
            elif e.Kind == "DIM_V":
                y0, y1, xref, xd = d[:4]
                ys += [y0 - pad, y1 + pad]; xs += [min(xref, xd) - 3 * pad, max(xref, xd) + 3 * pad]
            elif e.Kind == "LEADER":
                t, el, s, align = d
                w = 0.62 * len(s) * 2.5 * scale_denom
                xs += [t[0], el[0], el[0] + (w if align == "start" else -w)]
                ys += [t[1], el[1] + pad]
            elif e.Kind == "ANGLE":
                c, r = d[0], d[1]
                xs += [c[0] - r - 3 * pad, c[0] + r + 3 * pad]; ys += [c[1] - pad, c[1] + r + 3 * pad]
        if not xs:
            return (0.0, 0.0, 1000.0, 1000.0)
        return (min(xs), min(ys), max(xs), max(ys))


def _arc_angles(a0: float, a1: float, segs: int) -> list[float]:
    while a1 <= a0:
        a1 += 360.0
    return [a0 + (a1 - a0) * i / segs for i in range(segs + 1)]


def _fmt_scale(denom: float) -> str:
    if denom == 1.0:
        return "1:1"
    return f"1:{denom:g}"


def _choose_layout(view: View) -> dict:
    px, py, pw, ph = view.Box
    for denom in StandardScales:
        x0, y0, x1, y1 = view.ModelBounds(denom)
        w = (x1 - x0) / denom
        h = (y1 - y0) / denom
        if w <= pw and h <= ph:
            ox = px + 0.5 * (pw - w) - x0 / denom
            oy = py + 0.5 * (ph + h) + y0 / denom
            return {"denom": denom, "ox": ox, "oy": oy, "bbox": (x0, y0, x1, y1)}
    denom = StandardScales[-1]
    x0, y0, x1, y1 = view.ModelBounds(denom)
    return {"denom": denom, "ox": px - x0 / denom, "oy": py + ph + y0 / denom, "bbox": (x0, y0, x1, y1)}


# -------------------------------------------------------------------------------------------------------------
#                                           TEN ENGINEERING DRAWING BUILDERS
# -------------------------------------------------------------------------------------------------------------

def DrawEotBridgeCrane(p: dict) -> list[View]:
    S, Hr, Gh = p["Span"], p["RunwayHeight"], p["GirderDepth"]
    K, Wr, Wb = p["TrolleyGauge"], p["WheelRadius"], p["Wheelbase"]
    half = 0.5 * S
    beam_top = Hr - p["RailHeight"]
    truck_z = Hr + 2 * Wr + 250
    gb, gt = truck_z + 260, truck_z + 260 + Gh
    eave = max(Hr + 2700, gt + 1350)

    v = View("BRIDGE ELEVATION (ACROSS RUNWAY)", (24, 34, 270, 318))
    v.GroundLine(-half - 1500, half + 1500)
    for sx in (-1, 1):
        rx, cx = sx * half, sx * (half + 360)
        v.HatchBox(cx - 390, 0, cx + 390, 180)
        v.Rect(cx - 310, 200, cx + 310, 220, "MACHINED")
        col_b = p["ColumnB"]
        v.Rect(cx - 0.5 * col_b, 220, cx + 0.5 * col_b, eave, "OUTLINE")
        v.Line((cx - 7, 220), (cx - 7, eave), "HIDDEN")
        v.Line((cx + 7, 220), (cx + 7, eave), "HIDDEN")
        # Corbel + runway girder + A45 rail
        v.Poly([(cx - sx * 170, beam_top - 660), (rx + sx * 180, beam_top - 660), (cx - sx * 170, beam_top)], "STEEL")
        v.IBeam(rx, beam_top - 330, 660, 340, 14, 24)
        v.Rect(rx - 62.5, beam_top, rx + 62.5, Hr - 95, "MACHINED")
        v.Rect(rx - 27.5, Hr - 95, rx + 27.5, Hr, "MACHINED")
        # End truck + double-flange wheel
        v.Rect(rx - 230, truck_z - 260, rx + 230, truck_z + 260, "SAFETY")
        v.Circle((rx, Hr + Wr), Wr, "MACHINED")
        v.CenterLine((rx, Hr - 150), (rx, Hr + 2 * Wr + 150))
    # Eave strut + haunches
    v.IBeam(0, eave - 160, 320, 240, 10, 16)
    # Twin hollow box girders + trolley rails + walkway
    for sy in (-1, 1):
        gy = sy * 0.5 * K
        v.Rect(gy - 250, gb, gy + 250, gt, "SAFETY")
        v.Rect(gy - 250 + 10, gb + 18, gy + 250 - 10, gt - 18, "HIDDEN")
        v.Rect(gy - 30, gt, gy + 30, gt + 70, "MACHINED")
    wy0, wy1 = -0.5 * K - 250 - p["WalkwayWidth"], -0.5 * K - 250
    v.Rect(wy0, gt - 30, wy1, gt, "STEEL")
    v.Line((wy0 + 20, gt), (wy0 + 20, gt + 1100), "SAFETY")
    v.Line((wy0, gt + 1100), (wy1 + 200, gt + 1100), "SAFETY")
    v.Line((wy0, gt + 550), (wy1 + 200, gt + 550), "SAFETY")
    # Crab + hook
    tx = 0.0
    deck_z = gt + 70 + 280
    v.Rect(-0.5 * K - 300, deck_z, 0.5 * K + 300, deck_z + 180, "MACHINED")
    for sy in (-1, 1):
        v.Circle((sy * 0.5 * K, gt + 70 + 140), 140, "MACHINED")
    drum_z = deck_z + 180 + 260
    v.Rect(tx - 250, drum_z - 220, tx + 250, drum_z + 220, "MACHINED")
    v.CenterLine((tx - 320, drum_z), (tx + 320, drum_z))
    block_top = max(900.0, drum_z - 220 - p["HookDrop"])
    for dy in (-160, -60, 60, 160):
        v.Line((tx + dy, drum_z - 220), (tx + dy, block_top), "MACHINED")
    for dy in (-120, 120):
        v.Circle((tx + dy, block_top - 140), 120, "MACHINED")
    v.Rect(tx - 270, block_top - 300, tx + 270, block_top + 10, "SAFETY")
    hook_z = block_top - 300
    v.Arc((tx + 55, hook_z - 180), 125, 115, 400, "OUTLINE")
    v.CenterLine((0, -100), (0, eave + 400))

    v.DimH(-half, half, gt, gt + 1550, f"SPAN S = {S:.0f} (rail CL)")
    v.DimV(0, Hr, half + 360, half + 1500, f"Rail top {Hr:.0f}")
    v.DimV(Hr, gt, -half, -half - 1050, f"H = {gt - Hr:.0f}")
    v.DimH(-0.5 * K, 0.5 * K, gt, gt + 950, f"K = {K:.0f}")
    v.Leader((wy0 + 300, gt + 1100), (wy0 - 1200, gt + 380), "1100 ISO rail + 100 toe")
    v.Leader((tx + 270, hook_z - 150), (tx + 1500, hook_z - 750), "DIN 15401 No.4 block, 4-fall")

    # Plan view of bridge + runway bay spacing
    L = p["RunwayLength"]
    pl = View("RUNWAY & BRIDGE PLAN (6.0 m MAX COLUMN BAYS)", (306, 34, 264, 150))
    for sx in (-1, 1):
        rx = sx * half
        pl.Line((rx, -0.5 * L), (rx, 0.5 * L), "CENTER")
        pl.Rect(rx - 170, -0.5 * L, rx + 170, 0.5 * L, "STEEL")
        pl.Rect(rx - 230, -0.5 * Wb - 380, rx + 230, 0.5 * Wb + 380, "SAFETY")
        for wy in (-0.5 * Wb, 0.5 * Wb):
            pl.Rect(rx - 65, wy - 250, rx + 65, wy + 250, "MACHINED")
        for cy in (-0.5 * L + 320, 0.0, 0.5 * L - 320):
            pl.IBeam(sx * (half + 360), cy, 360, 420, 14, 22)
    for sy in (-1, 1):
        pl.Rect(-half, sy * 0.5 * K - 250, half, sy * 0.5 * K + 250, "SAFETY")
    pl.DimV(-0.5 * Wb, 0.5 * Wb, half + 230, half + 1100, f"W = {Wb:.0f}")
    pl.DimV(-0.5 * L, 0.5 * L, -half - 360, -half - 1400, f"Runway L = {L:.0f}")

    # Box girder & hook detail
    d = View("TYP. WELDED BOX GIRDER SECTION", (306, 204, 264, 148))
    bw, bh, wt, ft = p["GirderWidth"], p["GirderDepth"], p["GirderWebT"], p["GirderFlangeT"]
    d.Rect(-0.5 * bw, -0.5 * bh, 0.5 * bw, 0.5 * bh, "SAFETY")
    d.Rect(-0.5 * bw + wt, -0.5 * bh + ft, 0.5 * bw - wt, 0.5 * bh - ft, "OUTLINE")
    d.Rect(-30, 0.5 * bh, 30, 0.5 * bh + 70, "MACHINED")
    d.CenterLine((0, -0.5 * bh - 120), (0, 0.5 * bh + 200))
    d.DimH(-0.5 * bw, 0.5 * bw, -0.5 * bh, -0.5 * bh - 160, f"B = {bw:.0f}")
    d.DimV(-0.5 * bh, 0.5 * bh, 0.5 * bw, 0.5 * bw + 180, f"H = {bh:.0f}")
    d.Leader((0.5 * bw - 0.5 * wt, 150), (0.5 * bw + 220, 380), f"t_w={wt}, t_f={ft} plate", "start")
    d.Leader((0, 0), (0.5 * bw + 220, -280), "16 mm end diaphragms", "start")
    return [v, pl, d]


def DrawPillarJib(p: dict) -> list[View]:
    hub, span, md = p["HeightUnderBoom"], p["BoomSpan"], p["MastDiameter"]
    bh, br = p["BoomDepth"], p["BaseRadius"]
    z0 = p["FoundationHeight"] + p["GroutT"] + p["BasePlateT"]
    top = hub + bh + 480

    v = View("JIB ELEVATION (TIE-ROD STYLE)", (24, 34, 270, 318))
    fw = br + 120
    v.HatchBox(-fw, 0, fw, p["FoundationHeight"])
    v.Rect(-br - 20, 240, br + 20, 260, "CONCRETE")
    v.Poly([(0, 260), (br, 260), (0.866 * br, 260 + 45), (-0.866 * br, 260 + 45), (-br, 260)], "SAFETY")
    v.Rect(-0.5 * md, z0, 0.5 * md, top, "SAFETY")
    for g in (-1, 1):
        v.Poly([(g * 0.5 * md, z0), (g * 0.76 * br, z0), (g * 0.5 * md, z0 + p["GussetHeight"])], "SAFETY")
    v.Rect(-200, hub + bh - 18, span, hub + bh, "SAFETY")
    v.Line((-200, hub + 18), (span, hub + 18), "HIDDEN")
    v.Line((-200, hub + bh - 18), (span, hub + bh - 18), "HIDDEN")
    v.Rect(-200, hub, span, hub + 18, "SAFETY")
    v.Rect(-0.5 * md - 55, hub - 120, 0.5 * md + 55, hub, "MACHINED")
    v.Line((0, top + 40), (0.72 * span, hub + bh + 100), "SAFETY")
    ts = 0.32 + 0.80 * (span - 680)
    v.Rect(ts - 170, hub - 130, ts + 170, hub + 150, "MACHINED")
    v.Circle((ts, hub - 180), 150, "MACHINED")
    hz = hub - 330 - p["ChainDrop"]
    for dx in (-18, 18):
        v.Line((ts + dx, hub - 330), (ts + dx, hz), "MACHINED")
    v.Rect(ts - 120, hz - 210, ts + 120, hz, "SAFETY")
    v.Arc((ts + 30, hz - 300), 80, 120, 390, "OUTLINE")
    v.CenterLine((0, -100), (0, top + 450))
    v.DimH(0, span, hub, hub - 900, f"Boom span = {span:.0f}")
    v.DimV(0, hub, span, span + 700, f"HUB = {hub:.0f}")
    v.DimV(hub, top, -0.5 * md, -br - 600, f"Mast H = {top - z0:.0f}")
    txr = 0.42 * 0.72 * span
    tzr = (top + 40) + ((hub + bh + 100) - (top + 40)) * (txr / (0.72 * span))
    v.Leader((txr, tzr), (0.55 * span, top + 520), "Tie rod Ø64 w/ turnbuckle")
    v.Leader((0.5 * md, z0 + 400), (br + 400, z0 + 1100), "6 x triangular gussets t=16")

    pl = View("HEX BASE PLATE & ANCHOR PLAN", (306, 34, 264, 150))
    pts = [(br * math.cos(math.radians(30 + 60 * k)), br * math.sin(math.radians(30 + 60 * k))) for k in range(6)]
    pl.Poly(pts, "SAFETY")
    pl.Circle((0, 0), 0.5 * md, "OUTLINE")
    pl.Circle((0, 0), 0.84 * br, "CENTER")
    for k in range(p["AnchorCount"]):
        a = 2 * math.pi * k / p["AnchorCount"]
        c = (0.84 * br * math.cos(a), 0.84 * br * math.sin(a))
        pl.Circle(c, 28.5, "MACHINED")
    pl.CenterLine((-br - 150, 0), (br + 150, 0))
    pl.CenterLine((0, -br - 150), (0, br + 150))
    pl.DimH(-0.84 * br, 0.84 * br, 0, -br - 220, f"12 x M30 on Ø{2 * 0.84 * br:.0f} PCD")
    pl.DimH(-0.5 * md, 0.5 * md, 0, br + 220, f"Mast Ø{md:.0f} x 18 wall")

    d = View("DIN 15401-1 No.4 FORGED HOOK", (306, 204, 264, 148))
    # True DIN 15401 No. 4 envelope (mm): a1=71, b1=63, d1=48, h1=80, h2=67, l1=285, r4=150, M42 shank
    d.Rect(-21, 205, 21, 285, "OUTLINE")
    d.Circle((0, 205), 36, "MACHINED")
    d.Poly([(-24, 195), (24, 195), (31.5, 90), (65, 30), (71, -10), (50, -55), (15, -70), (-25, -60),
            (-45, -30), (-36, 5), (-10, 25), (-10, 60), (-24, 120)], "OUTLINE")
    d.CenterLine((0, -110), (0, 320))
    d.DimV(-70, 285, 71, 330, "l1 = 285")
    d.DimH(0, 71, 80, 150, "a1 = 71")
    d.Leader((31.5, 60), (120, 125), "b1 = 63, d1 = 48")
    d.Leader((0, 255), (-120, 360), "M42 shank + thrust nut", "end")
    d.Text((0, -130), "Safety latch across throat (closed)", 2.4)
    return [v, pl, d]


def DrawGantryCrane(p: dict) -> list[View]:
    S, H, oh, wb = p["ClearSpan"], p["ClearHeight"], p["GirderOverhang"], p["BogieWheelbase"]
    gh, wr, bat = p["GirderDepth"], p["WheelRadius"], p["LegBatter"]
    half = 0.5 * S
    xf = half + bat
    rz = p["RailTopZ"]
    sill_t = rz + 2 * wr + 420

    v = View("PORTAL ELEVATION", (24, 34, 270, 318))
    v.GroundLine(-xf - 1400, xf + 1400)
    for sx in (-1, 1):
        x = sx * xf
        v.HatchBox(x - 350, 0, x + 350, 180)
        v.Rect(x - 62.5, 180, x + 62.5, rz - 50, "MACHINED")
        v.Rect(x - 27.5, rz - 50, x + 27.5, rz, "MACHINED")
        v.Circle((x, rz + wr), wr, "MACHINED")
        v.Rect(x - 210, rz + 2 * wr + 20, x + 210, sill_t, "SAFETY")
        # Battered box leg
        v.Poly([(x - 180, sill_t + 14), (x + 180, sill_t + 14), (sx * half + 180, H), (sx * half - 180, H)], "SAFETY")
        v.Line((sx * (half + 230), 0.80 * H), (sx * (half - 1050), H - 50), "SAFETY")
    # Twin box girders run along X across the full span + cantilevers (far girder shown dashed)
    v.Rect(-half - oh, H, half + oh, H + gh, "HIDDEN")
    v.Rect(-half - oh, H + 18, half + oh, H + gh - 18, "SAFETY")
    v.Line((-half - oh, H), (half + oh, H), "OUTLINE")
    v.Line((-half - oh, H + gh), (half + oh, H + gh), "OUTLINE")
    v.Rect(-750, H + gh, 750, H + gh + 200, "MACHINED")
    for sx in (-1, 1):
        v.Circle((sx * 700, H + gh - 160), 140, "MACHINED")
    for dx in (-60, 60):
        v.Line((dx, H + gh + 60), (dx, H - p["HookDrop"] + 300), "MACHINED")
    v.Rect(-240, H - p["HookDrop"], 240, H - p["HookDrop"] + 300, "SAFETY")
    v.Arc((50, H - p["HookDrop"] - 160), 120, 115, 400, "OUTLINE")
    v.Line((-half - oh, H + gh + 320), (half + oh, H + gh + 320), "CENTER")
    v.DimH(-half, half, H, H - p["HookDrop"] - 850, f"Clear span = {S:.0f}")
    v.DimH(-half - oh, -half, H + gh, H + gh + 750, f"{oh:.0f}")
    v.DimV(0, H, half + bat, xf + 1100, f"Clear H = {H:.0f}")

    side = View("SIDE ELEVATION (BOGIE, X-LATTICE & LEG LADDER)", (306, 34, 264, 318))
    side.GroundLine(-0.5 * wb - 1800, 0.5 * wb + 1800)
    hwb = 0.5 * wb
    side.HatchBox(-hwb - 1600, 0, hwb + 1600, 180)
    side.Rect(-hwb - 1550, 180, hwb + 1550, rz, "MACHINED")
    for sy in (-1, 1):
        wy = sy * hwb
        side.Circle((wy, rz + wr), wr, "MACHINED")
    side.Rect(-hwb - 340, rz + 2 * wr + 20, hwb + 340, sill_t, "SAFETY")
    yf, yt = -0.90 * hwb, -700.0
    side.Poly([(yf - 200, sill_t + 14), (yf + 200, sill_t + 14), (yt + 200, H), (yt - 200, H)], "SAFETY")
    side.Poly([(-yf - 200, sill_t + 14), (-yf + 200, sill_t + 14), (-yt + 200, H), (-yt - 200, H)], "SAFETY")
    zl, zh = sill_t + 300, 0.50 * H
    side.Line((-0.9 * hwb + 100, zl), (0.9 * hwb - 100, zh), "STEEL")
    side.Line((0.9 * hwb - 100, zl), (-0.9 * hwb + 100, zh), "STEEL")
    side.Line((-0.9 * hwb, zh), (0.9 * hwb, zh), "STEEL")
    side.Rect(-half - oh if False else -1600, H, 1600, H + gh, "SAFETY")
    # Ladder on outboard side w/ standoffs
    lx = -0.90 * hwb - 650
    for dx in (-250, 250):
        side.Line((lx + dx, 200), (lx + dx, H + gh + 1100), "STEEL")
    z = 280.0
    while z < H + gh:
        side.Line((lx - 250, z), (lx + 250, z), "STEEL")
        z += 280.0
    hz = 2400.0
    while hz < H + gh + 550:
        side.Line((lx - 375, hz), (lx + 375, hz), "SAFETY")
        hz += 1000.0
    for k in range(1, 4):
        za = (H + gh) * k / 4.0
        t = (za - sill_t) / max(500.0, H - sill_t)
        side.Line((yf + (-700 - yf) * t - 120, za), (lx + 250, za), "MACHINED")
    side.DimH(-hwb, hwb, rz, rz - 650, f"Wheelbase W = {wb:.0f}")
    side.Leader((lx, 2400), (lx - 1500, 3100), "Caged ladder tied to leg", "start")
    return [v, side]


def DrawIndustrialStair(p: dict) -> list[View]:
    fl = SolveStairFlight(p["TotalRise"], p["InclineDeg"])
    R, h, g, run = fl["Risers"], fl["Rise"], fl["Going"], fl["Run"]
    gh, ld = p["GuardrailHeight"], p["LandingDepth"]

    v = View("STAIR & LANDING ELEVATION", (24, 34, 335, 318))
    v.GroundLine(-700, run + ld + 900)
    # Coped stringer profile (top line 85 mm below pitch, clipped at seat Z=100)
    slope = p["TotalRise"] / run
    def top_z(x): return x * slope - 85.0
    raw = [(-60, 80), (-60, max(150, top_z(-60))), (run + 20, top_z(run + 20)), (run + 20, top_z(run + 20) - 232)]
    clipped = []
    for i in range(len(raw)):
        a, b = raw[i], raw[(i + 1) % len(raw)]
        ina, inb = a[1] >= 100, b[1] >= 100
        if ina: clipped.append(a)
        if ina != inb:
            t = (100 - a[1]) / (b[1] - a[1])
            clipped.append((a[0] + (b[0] - a[0]) * t, 100.0))
    v.Poly(clipped, "STEEL")
    v.HatchBox(-60, 0, 180, 60)
    v.Rect(-70, 80, 150, 100, "MACHINED")
    for k in range(1, R):
        x, z = k * g, k * h
        td = min(300.0, g + 35.0)
        v.Rect(x - td, z - 30, x, z, "OUTLINE")
        v.Line((x - 45, z), (x, z), "SAFETY")
        v.Line((x, z), (x, z - 30), "SAFETY")
        bx = x - 55
        v.Line((bx, z - 30), (bx, top_z(bx)), "STEEL")
    # Landing C200 + grating + SHS120 column on pier
    v.Rect(run, p["TotalRise"] - 200, run + ld, p["TotalRise"] - 30, "STEEL")
    v.Rect(run, p["TotalRise"] - 30, run + ld, p["TotalRise"], "OUTLINE")
    px = run + ld - 120
    v.HatchBox(px - 210, 0, px + 210, 120)
    v.Rect(px - 130, 140, px + 130, 160, "MACHINED")
    v.Rect(px - 60, 160, px + 60, p["TotalRise"] - 100, "STEEL")
    # Vertical stanchions + inclined handrail/knee rail + horizontal landing rail
    posts = max(1, math.ceil(math.hypot(run, p["TotalRise"]) / p["MaxPostPitch"]))
    pts_top, pts_mid = [], []
    for i in range(posts + 1):
        t = i / posts
        bx, bz = run * t, p["TotalRise"] * t
        v.Line((bx, bz - 10), (bx, bz + gh + 10), "SAFETY")
        pts_top.append((bx, bz + gh)); pts_mid.append((bx, bz + 0.5 * gh))
    v.Poly(pts_top + [(run + ld - 20, p["TotalRise"] + gh)], "SAFETY", False)
    v.Poly(pts_mid + [(run + ld - 20, p["TotalRise"] + 0.5 * gh)], "SAFETY", False)
    v.Line((run + ld - 20, p["TotalRise"]), (run + ld - 20, p["TotalRise"] + gh), "SAFETY")
    v.Rect(run, p["TotalRise"] + 6, run + ld, p["TotalRise"] + 106, "SAFETY")

    v.DimV(0, p["TotalRise"], run + ld, run + ld + 700, f"Rise = {p['TotalRise']:.0f}")
    v.DimH(0, run, 0, -320, f"Run = {run:.0f} ({R} x {g:.1f})")
    v.DimH(run, run + ld, p["TotalRise"], p["TotalRise"] + 1550, f"Landing {ld:.0f}")
    v.AngleDim((0, 0), 620, 0, p["InclineDeg"], f"{p['InclineDeg']:.0f}°")
    v.Line((0, 0), (0.55 * run, 0.55 * p["TotalRise"]), "CENTER")
    v.DimV(p["TotalRise"], p["TotalRise"] + gh, run + ld - 20, run + ld + 320, "1100")
    v.Text((0.45 * run, -720.0),
           f"{R} risers @ {h:.1f} | going {g:.1f} | 2h+g = {fl['Rule']:.0f} mm", 2.8)

    pl = View("STAIR PLAN & TREAD / STRINGER DETAIL", (371, 34, 199, 318))
    cw = p["ClearWidth"]
    # Draw rotated 90-deg plan: X = stair run, Y = width
    sc = 0.35  # schematic inset uses its own auto-fit anyway
    _ = sc
    x_end = 1800.0
    pl.Rect(0, -0.5 * cw - 63, x_end, -0.5 * cw - 13, "STEEL")
    pl.Rect(0, 0.5 * cw + 13, x_end, 0.5 * cw + 63, "STEEL")
    for k in range(6):
        tx = 120 + k * 280
        pl.Rect(tx, -0.5 * cw, tx + 265, 0.5 * cw, "OUTLINE")
        # open grating bearing bars along Y
        bx = tx + 8
        while bx < tx + 258:
            pl.Line((bx, -0.5 * cw + 5), (bx, 0.5 * cw - 5), "MACHINED")
            bx += 31.0
        pl.Line((tx + 260, -0.5 * cw), (tx + 260, 0.5 * cw), "SAFETY")
    pl.DimV(-0.5 * cw, 0.5 * cw, x_end, x_end + 260, f"Clear W = {cw:.0f} (>=600)")
    pl.Leader((400, 0), (100, 1150), "30x3 bearing bars @ 31 c/c", "start")
    pl.Leader((400, -0.5 * cw - 38), (100, -1250), "Coped C232 x 76 stringer", "start")
    pl.Text((900, 1500), "Nosing overlap >= 10 mm; serrated L40 nosing", 2.5)
    return [v, pl]


def DrawCrossover(p: dict) -> list[View]:
    ch, span, incl = p["ClearanceHeight"], p["BridgeSpan"], p["InclineDeg"]
    deck_z = ch + p["EdgeChannelH"]
    fl = SolveStairFlight(deck_z, incl)
    run = fl["Run"]
    hb = 0.5 * span

    v = View("CROSSOVER ELEVATION WITH UNDERPASS CONVEYOR", (24, 34, 335, 318))
    v.GroundLine(-hb - run - 800, hb + run + 800)
    for sx in (-1, 1):
        x0 = sx * (hb + run)
        x1 = sx * hb
        v.Line((x0, 0), (x1, deck_z), "CENTER")
        for k in range(1, fl["Risers"]):
            t = k / fl["Risers"]
            x = x0 + (x1 - x0) * t
            z = deck_z * t
            v.Line((x - sx * 120, z), (x + sx * 120, z), "OUTLINE")
        v.Line((x0, deck_z + 1100 * 0), (x0, 1100), "SAFETY")
        v.Line((x0, 1100), (x1, deck_z + 1100), "SAFETY")
        v.Line((x0, 550), (x1, deck_z + 550), "SAFETY")
    v.Rect(-hb, ch, hb, deck_z, "STEEL")
    v.Line((-hb, deck_z + 1100), (hb, deck_z + 1100), "SAFETY")
    v.Line((-hb, deck_z + 550), (hb, deck_z + 550), "SAFETY")
    cx = hb - 120
    for sx in (-1, 1):
        px = sx * cx
        v.HatchBox(px - 220, 0, px + 220, 120)
        v.Rect(px - 70, 160, px + 70, deck_z - 80, "STEEL")
    # Portal knee braces at both ends (longitudinal sway), clear of central conveyor tunnel |X| < 530
    for sx in (-1, 1):
        v.Line((sx * cx, ch - 480), (sx * (cx - 500), ch - 10), "STEEL")
    # Dashed transverse bent X-brace indication at x = -cx behind tunnel + explicit bent section in plan view
    v.Line((-cx, -0.0 + 320), (-cx, ch - 120), "HIDDEN")
    # Underpass conveyor along Y (end view)
    bw = p["ConveyorBeltWidth"]
    ct = p["ConveyorTop"]
    v.Rect(-0.5 * bw, ct - 12, 0.5 * bw, ct, "OUTLINE")
    for sx in (-1, 1):
        v.Rect(sx * (0.5 * bw + 80) - 40, 12, sx * (0.5 * bw + 80) + 40, ct - 160, "MACHINED")
    v.DimV(0, ch, hb, hb + 500, f"Clear under soffit = {ch:.0f}")
    v.DimH(-hb, hb, deck_z, deck_z + 1600, f"Bridge span = {span:.0f}")

    pl = View("BRIDGE & BENT PLAN", (371, 34, 199, 318))
    dw = p["DeckWidth"]
    pl.Rect(-hb, -0.5 * dw, hb, 0.5 * dw, "STEEL")
    y = -0.5 * dw + 20
    while y < 0.5 * dw - 20:
        pl.Line((-hb + 10, y), (hb - 10, y), "MACHINED")
        y += 31.0
    for sx in (-1, 1):
        for sy in (-1, 1):
            pl.Rect(sx * cx - 70, sy * (0.5 * dw - 40) - 70, sx * cx + 70, sy * (0.5 * dw - 40) + 70, "OUTLINE")
    pl.DimV(-0.5 * dw, 0.5 * dw, hb, hb + 300, f"Deck W = {dw:.0f}")
    # Transverse support bent section (YZ at x = ±(hb-120)) placed above the plan
    by0 = 2900.0
    pl.Text((0, by0 + ch + 620), "TRANSVERSE BENT X-BRACING (YZ @ x = ±1380) — TUNNEL CLEAR", 2.5)
    for sy in (-1, 1):
        cy_ = sy * (0.5 * dw - 40)
        pl.Rect(cy_ - 70, by0 + 160, cy_ + 70, by0 + ch - 80, "STEEL")
    yin = 0.5 * dw - 110
    pl.Line((-yin, by0 + 350), (yin, by0 + ch - 120), "STEEL")
    pl.Line((yin, by0 + 350), (-yin, by0 + ch - 120), "STEEL")
    pl.Line((-yin, by0 + 320), (yin, by0 + 320), "STEEL")
    pl.DimH(-0.5 * dw + 40, 0.5 * dw - 40, by0, by0 - 220, f"{dw - 80:.0f} c/c")
    return [v, pl]


def DrawCagedLadder(p: dict) -> list[View]:
    H, cw = p["ClimbHeight"], p["ClearWidth"]
    sx = 0.5 * cw + 32

    v = View("LADDER & HOST FRAME ELEVATION", (24, 34, 270, 318))
    v.GroundLine(-1100, 1100)
    for s in (-1, 1):
        hx = s * 500
        v.HatchBox(hx - 230, 0, hx + 230, 120)
        v.Rect(hx - 80, 157, hx + 80, H - 50, "STEEL")
        v.Line((s * sx, 6), (s * sx, H + 1100), "STEEL")
    z = p["RungPitch"]
    while z < H:
        v.Line((-0.5 * cw - 26, z), (0.5 * cw + 26, z), "MACHINED")
        z += p["RungPitch"]
    zc = p["CageStartHeight"]
    hz = zc
    while hz <= H + 550:
        v.Line((-0.5 * p["CageDiameter"] - 20, hz), (0.5 * p["CageDiameter"] + 20, hz), "SAFETY")
        hz += p["HoopSpacing"]
    v.Line((-sx, zc), (-sx, H + 550), "SAFETY")
    v.Line((sx, zc), (sx, H + 550), "SAFETY")
    for k in range(1, 4):
        za = H * k / 3.0
        v.Line((-500, za), (500, za), "STEEL")
        v.Line((-sx, za), (-420, za), "MACHINED")
        v.Line((sx, za), (420, za), "MACHINED")
    v.Rect(-600, H - 200, 600, H, "STEEL")
    v.DimH(-0.5 * cw, 0.5 * cw, 1400, 950, f"{cw:.0f} clear")
    v.DimV(0, H, 600, 1000, f"Climb = {H:.0f}")
    v.DimV(0, zc, -sx, -900, f"Cage start {zc:.0f}")
    v.DimV(H, H + 1100, sx, 850, "1100 grab")

    sec = View("CAGE PLAN SECTION (RUNG-TO-BACK = 700 mm)", (306, 34, 264, 160))
    rin = 0.5 * p["CageDiameter"]
    cy = -p["RungToCageBack"] + rin
    ang = math.degrees(math.asin(min(0.94, (0.5 * cw + 55) / (rin + 5))))
    sec.Arc((0, cy), rin, -90 - ang, -90 + ang, "SAFETY")
    sec.Arc((0, cy), rin + 5, -90 - ang, -90 + ang, "SAFETY")
    for k in range(p["StrapCount"]):
        a = math.radians(-90 - ang + 2 * ang * k / (p["StrapCount"] - 1))
        sec.Circle(((rin + 2.5) * math.cos(a), cy + (rin + 2.5) * math.sin(a)), 9, "SAFETY")
    sec.Rect(-sx - 6, -6, -sx + 59, 6, "STEEL")
    sec.Rect(sx - 59, -6, sx + 6, 6, "STEEL")
    sec.Rect(-0.5 * cw - 26, -15, 0.5 * cw + 26, 15, "MACHINED")
    sec.Line((-520, 260), (520, 260), "STEEL")
    sec.DimH(-rin, rin, cy - rin, cy - rin - 180, f"Hoop ID = {2 * rin:.0f}")
    sec.DimV(-p["RungToCageBack"], 15, 0, rin + 260, "700")
    sec.Leader((0, cy + rin), (rin + 220, 320), "6 x FB40x5 straps")

    det = View("STILE, RUNG & STANDOFF DETAIL", (306, 214, 264, 138))
    det.Rect(-32.5, -6, 32.5, 6, "STEEL")
    det.Rect(-15, -15, 15, 15, "MACHINED")
    det.Line((0, -6), (0, -15), "SAFETY")
    det.Rect(-25, 6, 25, p["HostStandoff"], "MACHINED")
    det.Rect(-50, p["HostStandoff"] - 6, 50, p["HostStandoff"] + 4, "MACHINED")
    det.DimH(-32.5, 32.5, 6, 90, "65 x 12 FB stile")
    det.Leader((15, 15), (120, -60), "30x30 SHS flat-up rung")
    det.DimV(0, p["HostStandoff"], -25, -150, f"{p['HostStandoff']:.0f}")
    return [v, sec, det]


def DrawBeltConveyor(p: dict) -> list[View]:
    L, bw, H = p["Length"], p["BeltWidth"], p["BeltHeight"]
    dr, rr, bt = p["DrumRadius"], p["RollerRadius"], p["BeltT"]
    half = 0.5 * L

    v = View("CONVEYOR SIDE ELEVATION", (24, 34, 335, 160))
    v.GroundLine(-half - 600, half + 600)
    for sx in (-1, 1):
        dx = sx * (half - 60)
        dz = H - dr - 0.5 * bt
        v.Circle((dx, dz), dr, "MACHINED")
        v.Arc((dx, dz), dr + bt, -90 if sx < 0 else 90, 90 if sx < 0 else 270, "OUTLINE")
    v.Line((-half + 60, H), (half - 60, H), "OUTLINE")
    v.Line((-half + 60, H - bt), (half - 60, H - bt), "OUTLINE")
    v.Line((-half + 60, H - 2 * dr - bt), (half - 60, H - 2 * dr - bt), "OUTLINE")
    for sy_off in (-180, -500):
        v.Line((-half, H + sy_off), (half, H + sy_off), "MACHINED")
    x = -half + 150
    flip = False
    while x + 1100 < half:
        v.Line((x, H - (120 if flip else 480)), (x + 1100, H - (480 if flip else 120)), "MACHINED")
        flip = not flip
        x += 1100
    for b in range(p["SupportBays"]):
        bx = -half + 750 + (L - 1500) * b / (p["SupportBays"] - 1)
        v.HatchBox(bx - 200, 0, bx + 200, 100)
        v.Rect(bx - 50, 140, bx + 50, H - 540, "STEEL")
    v.DimH(-half, half, H, H + 600, f"L = {L:.0f}")
    v.DimV(0, H, half, half + 500, f"Belt H = {H:.0f}")
    v.DimV(H - 500, H - 180, half - 260, half + 220, "320 truss")

    sec = View(f"CEMA {p['TroughAngleDeg']:.0f}-DEG 3-ROLL TROUGHING SECTION (TANGENT ENVELOPE)", (24, 214, 335, 138))
    th = math.radians(p["TroughAngleDeg"])
    ctw = 0.38 * bw
    wl = (bw - ctw) / (2.0 * math.cos(th))
    z_in = -bt
    # Belt polyline
    sec.Poly([(-0.5 * ctw - wl * math.cos(th), z_in + wl * math.sin(th) + bt), (-0.5 * ctw, 0.0),
              (0.5 * ctw, 0.0), (0.5 * ctw + wl * math.cos(th), z_in + wl * math.sin(th) + bt)], "OUTLINE", False)
    sec.Poly([(-0.5 * ctw - wl * math.cos(th), z_in + wl * math.sin(th)), (-0.5 * ctw, z_in),
              (0.5 * ctw, z_in), (0.5 * ctw + wl * math.cos(th), z_in + wl * math.sin(th))], "OUTLINE", False)
    sec.Circle((0, z_in - rr), rr, "MACHINED")
    sec.Rect(-0.5 * ctw, z_in - 2 * rr, 0.5 * ctw, z_in, "MACHINED")
    for sy in (-1, 1):
        c0 = (sy * (0.5 * ctw + rr * math.sin(th)), z_in - rr * math.cos(th))
        c1 = (c0[0] + sy * wl * math.cos(th), c0[1] + wl * math.sin(th))
        # Draw wing roller as thick capsule (two circles + tangent lines)
        sec.Circle(c0, rr, "MACHINED"); sec.Circle(c1, rr, "MACHINED")
        nx, ny = -sy * math.sin(th), math.cos(th)
        sec.Poly([(c0[0] + nx * rr, c0[1] + ny * rr), (c1[0] + nx * rr, c1[1] + ny * rr),
                  (c1[0] - nx * rr, c1[1] - ny * rr), (c0[0] - nx * rr, c0[1] - ny * rr)], "MACHINED")
        sec.CenterLine(c0, c1)
    sec.Line((0, 0), (0.5 * ctw + 0.6 * wl, 0), "CENTER")
    sec.Line((0.5 * ctw, 0), (0.5 * ctw + 0.6 * wl * math.cos(th), 0.6 * wl * math.sin(th)), "CENTER")
    sec.AngleDim((0.5 * ctw, 0), 220, 0, p["TroughAngleDeg"], f"{p['TroughAngleDeg']:.0f}°")
    sec.DimH(-0.5 * bw, 0.5 * bw, 0, -280, f"Belt width B = {bw:.0f}")
    sec.Leader((0, z_in - 2 * rr), (-300, -380), "Ø96 rollers", "start")

    drv = View("HEAD PULLEY, PLUMMER BLOCK & DRIVE STOOL", (371, 34, 199, 318))
    drv.Circle((0, 1000), dr, "MACHINED")
    drv.Rect(-35, 965, 800, 1035, "MACHINED")
    drv.Rect(430, 820, 560, 980, "OUTLINE")
    drv.Circle((495, 1000), 36, "OUTLINE")
    drv.Circle((950, 1000), 140, "MACHINED")
    drv.Rect(780, 820, 1120, 844, "OUTLINE")
    drv.Line((495, 760), (950, 820), "STEEL")
    drv.DimV(800, 1000, 495, 720, "200 R")
    drv.Leader((950, 1140), (700, 1350), "Finned gearmotor on torque stool", "start")
    drv.Leader((495, 900), (-250, 600), "Pillow block w/ Ø70 shaft", "start")
    return [v, sec, drv]


def DrawStorageSilo(p: dict) -> list[View]:
    R = 0.5 * p["Diameter"]
    ch, cyl = p["GroundClearance"], p["CylinderHeight"]
    hop = math.radians(p["HopperAngleDeg"])
    rout = 180.0
    z0 = ch + 300
    z1 = z0 + (R - rout) * math.tan(hop)
    zt = z1 + cyl
    rh = R * math.tan(math.radians(p["RoofAngleDeg"]))
    wout = R + p["EaveWalkwayWidth"] + 20

    v = View("SILO ELEVATION WITH EAVE WALKWAY RING", (24, 34, 335, 318))
    v.GroundLine(-wout - 700, wout + 700)
    v.Rect(-rout, ch, rout, z0, "MACHINED")
    v.Poly([(-rout, z0), (rout, z0), (R, z1), (-R, z1)], "OUTLINE")
    v.Rect(-R, z1, R, zt, "OUTLINE")
    c = 1
    while c < 4:
        zc = z1 + cyl * c / 4.0
        v.Rect(-R - 8, zc - 35, R + 8, zc + 35, "MACHINED")
        c += 1
    v.Poly([(-R - 20, zt), (0, zt + rh), (R + 20, zt)], "OUTLINE")
    v.Rect(-130, zt + rh - 40, 130, zt + rh + 400, "MACHINED")
    # Ring girder + 4 legs (2 visible in elevation) + X-brace
    lr = R + 40
    v.Rect(-R - 100, z1 - 300, R + 100, z1 + 20, "MACHINED")
    for sx in (-1, 1):
        lx = sx * lr * 0.7071
        v.HatchBox(lx - 250, 0, lx + 250, 150)
        v.Rect(lx - 80, 190, lx + 80, z1 - 260, "MACHINED")
    v.Line((-lr * 0.7071, 450), (lr * 0.7071, z1 - 350), "MACHINED")
    v.Line((lr * 0.7071, 450), (-lr * 0.7071, z1 - 350), "MACHINED")
    # Eave walkway + ring rail
    for sx in (-1, 1):
        v.Rect(min(sx * R, sx * wout), zt - 30, max(sx * R, sx * wout), zt, "STEEL")
        v.Line((sx * (wout - 25), zt), (sx * (wout - 25), zt + 1100), "SAFETY")
        v.Line((sx * R, zt + 1100), (sx * (wout - 25), zt + 1100), "SAFETY")
        v.Line((sx * R, zt - 480), (sx * (wout - 60), zt - 30), "STEEL")
    # Front shell caged ladder: stiles at ±250 around 0.55R, standoffs into shell & eave walkway
    lx = 0.62 * R
    for dx in (-282, 282):
        v.Line((lx + dx, 190), (lx + dx, zt + 1100), "STEEL")
    rz_ = 280.0
    while rz_ < zt:
        v.Line((lx - 282, rz_), (lx + 282, rz_), "MACHINED")
        rz_ += 280.0
    hz_ = 2400.0
    while hz_ < zt + 550:
        v.Line((lx - 380, hz_), (lx + 380, hz_), "SAFETY")
        hz_ += 1000.0
    for zs in (z1 + 200, z1 + 0.5 * cyl, zt - 30):
        v.Line((lx - 400, zs), (lx + 400, zs), "MACHINED")
    v.DimH(-R, R, zt, zt + rh + 900, f"Ø{2 * R:.0f} shell (t=10)")
    v.DimV(0, zt, wout, wout + 700, f"Eave Z = {zt:.0f}")
    v.DimV(0, ch, -lr, -wout - 900, f"Clear {ch:.0f}")
    v.AngleDim((rout, z0), 650, 0, p["HopperAngleDeg"], f"{p['HopperAngleDeg']:.0f}°")
    v.Line((rout, z0), (R, z0), "CENTER")

    pl = View("RING GIRDER, LEG & EAVE WALKWAY PLAN", (371, 34, 199, 318))
    for r, lay in ((R, "OUTLINE"), (R + 100, "MACHINED"), (wout, "STEEL"), (wout - 25, "SAFETY")):
        pl.Circle((0, 0), r, lay)
    for k in range(p["SupportLegs"]):
        a = 2 * math.pi * k / p["SupportLegs"] + math.pi / 4.0
        cx, cy = lr * math.cos(a), lr * math.sin(a)
        pl.Rect(cx - 80, cy - 80, cx + 80, cy + 80, "MACHINED")
    for k in range(24):
        a = 2 * math.pi * k / 24.0
        pl.Line((R * math.cos(a), R * math.sin(a)), (wout * math.cos(a), wout * math.sin(a)), "STEEL")
    pl.DimH(R, wout, 0, -wout - 250, f"Walkway {wout - R:.0f}")
    return [v, pl]


def DrawSwitchgear(p: dict) -> list[View]:
    bays, bw, H, D = p["BayCount"], p["BayWidth"], p["Height"], p["Depth"]
    plinth, bus, gland, ww = p["PlinthHeight"], p["BusbarZoneH"], p["GlandZoneH"], p["WirewayWidth"]
    tw = bays * bw

    v = View("MCC FRONT ELEVATION (FORM 4b SEGREGATION)", (24, 34, 345, 318))
    v.GroundLine(-300, tw + 300)
    v.Rect(-10, 0, tw + 10, plinth, "STEEL")
    for b in range(bays):
        xl = b * bw
        v.Rect(xl, plinth, xl + bw - 2, plinth + H, "OUTLINE")
        v.Rect(xl + 6, plinth + H - bus, xl + bw - 6, plinth + H - 6, "STEEL")
        for l in range(4):
            z = plinth + H - bus + 50 + 40 * l
            v.Line((xl + bw - 160, z), (xl + bw - 60, z), "MACHINED")
        v.Rect(xl + 6, plinth + 4, xl + bw - 6, plinth + gland, "STEEL")
        v.Rect(xl + bw - ww - 4, plinth + gland + 10, xl + bw - 6, plinth + H - bus - 10, "STEEL")
        dw = bw - ww - 20
        mid0, mid1 = plinth + gland + 12, plinth + H - bus - 12
        if b == 0:
            v.Rect(xl + 6, mid0, xl + 6 + dw, mid1, "STEEL")
            cx = xl + 6 + 0.5 * dw
            v.Rect(cx - 110, mid1 - 340, cx + 110, mid1 - 190, "MACHINED")
            for m in (-1, 0, 1):
                v.Rect(cx + m * 95 - 37, mid1 - 480, cx + m * 95 + 37, mid1 - 405, "OUTLINE")
            v.Circle((cx, mid0 + 340), 32, "SAFETY")
            v.Circle((cx, mid0 + 340), 22, "OUTLINE")
        else:
            uh = (mid1 - mid0) / p["DrawerCount"]
            for u in range(p["DrawerCount"]):
                uz0 = mid0 + u * uh
                v.Rect(xl + 6, uz0 + 2.5, xl + 6 + dw, uz0 + uh - 2.5, "STEEL")
                hx = xl + 6 + dw - 85
                uz = uz0 + 0.5 * uh
                v.Rect(hx - 34, uz - 34, hx + 34, uz + 34, "SAFETY")
                for l in range(3):
                    v.Circle((xl + 6 + 65 + l * 52, uz + 30), 11, "MACHINED")
        for s in (-1, 1):
            ex = xl + 0.5 * bw + s * (0.5 * bw - 90)
            v.Rect(ex - 4, plinth + H, ex + 4, plinth + H + 75, "STEEL")
            v.Circle((ex, plinth + H + 42), 16, "OUTLINE")
    v.DimH(0, tw, plinth + H, plinth + H + 420, f"Lineup W = {tw:.0f} ({bays} x {bw:.0f})")
    v.DimV(0, plinth + H, tw, tw + 400, f"H = {H:.0f} + {plinth:.0f} plinth")
    v.DimV(plinth + H - bus, plinth + H, tw - 0.5 * ww, tw + 160, "260 bus")

    side = View("BAY SECTION & SHEET FOLD DETAIL", (381, 34, 189, 318))
    side.GroundLine(-300, D + 300)
    side.Rect(-25, 0, D - 25, plinth, "STEEL")
    side.Poly([(0, plinth + H), (D, plinth + H), (D, plinth), (2, plinth), (2, plinth + H - 2)], "OUTLINE", False)
    side.Rect(15, plinth + 20, 18, plinth + H - 20, "MACHINED")
    side.Rect(-15, plinth + 200, 0, plinth + H - 260, "STEEL")
    side.DimH(0, D, plinth + H, plinth + H + 260, f"D = {D:.0f}")
    side.Leader((D - 1, plinth + 1100), (D + 120, plinth + 1350), "2.0 mm folded carcass")
    side.Leader((16, plinth + 900), (D + 120, plinth + 700), "Galv. mounting plate")
    return [v, side]


def DrawPalletRack(p: dict) -> list[View]:
    bays, bw, D, lv, pitch = p["BayCount"], p["BayWidth"], p["RackDepth"], p["LevelCount"], p["LevelPitch"]
    tw = bays * bw

    v = View("RACK FRONT ELEVATION (EUR PALLETS + 200 L DRUMS)", (24, 34, 345, 318))
    v.GroundLine(-400, tw + 400)
    for f in range(bays + 1):
        fx = f * bw
        v.Rect(fx - 45, 10, fx + 45, lv * pitch + 450, "MACHINED")
        v.Rect(fx - 75, 0, fx + 75, 10, "OUTLINE")
    for l in range(1, lv + 1):
        zb = l * pitch
        v.Rect(35, zb - 120, tw - 35, zb, "SAFETY")
    # Draw drums on top level (2 per EUR pallet -> 4 per bay)
    ztop = lv * pitch + 144 - 10
    for b in range(bays):
        for slot in range(2):
            px = b * bw + 50 + (slot + 0.5) * 0.5 * (bw - 100)
            v.Rect(px - 400, lv * pitch - 10, px + 400, lv * pitch + 134, "OUTLINE")
            for dx in (-180, 180):
                v.Rect(px + dx - 292.5, ztop, px + dx + 292.5, ztop + p["DrumHeight"], "MACHINED")
    v.DimH(0, bw, lv * pitch, lv * pitch + 1350, f"Bay W = {bw:.0f}")
    v.DimV(0, pitch, tw, tw + 380, f"Pitch = {pitch:.0f}")

    side = View("UPRIGHT FRAME, EUR PALLET & DRUM FIT PLAN", (381, 34, 189, 318))
    hd = 0.5 * D
    side.GroundLine(-hd - 400, hd + 600)
    for sy in (-1, 1):
        fy = sy * (hd - 35)
        side.Rect(fy - 35, 10, fy + 35, lv * pitch + 450, "MACHINED")
    panels = 9
    for k in range(panels):
        z0 = 140 + (lv * pitch + 170) * k / panels
        z1 = 140 + (lv * pitch + 170) * (k + 1) / panels
        side.Line((-hd + 35, z0), (hd - 35, z0), "MACHINED")
        side.Line((-hd + 35 if k % 2 == 0 else hd - 35, z0), (hd - 35 if k % 2 == 0 else -hd + 35, z1), "MACHINED")
    side.DimH(-hd, hd, lv * pitch + 450, lv * pitch + 750, f"Depth = {D:.0f}")
    # Pallet fit plan below at y = -2500 offset (separate cluster in same view)
    py0 = -1800.0
    side.Rect(-400, py0 - 600, 400, py0 + 600, "OUTLINE")
    for sy in (-298, 298):
        side.Circle((0, py0 + sy), 292.5, "MACHINED")
    side.Text((0, py0 - 820), "2 x Ø585 drums on 1200x800 EUR pallet (4 would overhang 800 mm)", 2.3)
    return [v, side]


Builders = {
    "Factory.BridgeCrane":       (DrawEotBridgeCrane, "EOT_BridgeCrane",
                                  ["Hollow welded box girders: 10 mm webs, 18 mm flanges, 16 mm end diaphragms; bolted M24 end splices.",
                                   "Runway H-columns on RC piers w/ M24 anchors, corbel seats + knee braces, A45 rail clips @ 850 c/c.",
                                   "4-pole enclosed DSL conductor bar + current collector; floor-to-walkway caged ladder."]),
    "Factory.JibCrane":          (DrawPillarJib, "PillarJibCrane",
                                  ["RC foundation block + 20 mm grout + 45 mm drilled hex baseplate + 12 x M30 anchors.",
                                   "W16 rolled boom; wheels roll on lower-flange top face (HUB + t_f); load & hand chains modelled.",
                                   "BraceStyle 0 tie-rod w/ turnbuckle & clevis pins; 1 underbrace SHS120; 2 cantilever haunch."]),
    "Factory.GantryCrane":       (DrawGantryCrane, "PortalGantryCrane",
                                  ["Portal legs seated directly on bolted sill shoes over rail CL (zero outboard eccentricity).",
                                   "Continuous RC rail sleeper strips 700 wide + A45 rail + clips + end stops (toggleable).",
                                   "Caged ladder standoffs interpolated onto exact battered leg axis; top open-grating walkway."]),
    "Factory.IndustrialStair":   (DrawIndustrialStair, "ISO14122_Stair",
                                  ["C-channel stringers clipped flat at base seat and plumb-cut at landing; pocket-milled inner face.",
                                   "Open 30x3 grating treads @ 31 c/c + serrated L40 nosings on welded web tabs & seat angles.",
                                   "Strictly vertical Ø42.4 stanchions; G1 swept handrail w/ closed returns; 100x6 toeboard on tabs."]),
    "Factory.CrossoverPlatform": (DrawCrossover, "CrossoverPlatform",
                                  ["C200 edge bearer soffit == ClearanceHeight (guaranteed clear headroom over conveyor).",
                                   "Opposed flights solved by EN ISO 14122-2 riser/going rule; framed C200 + C100 joists.",
                                   "Optional reference belt conveyor beneath bridge for layout clearance verification."]),
    "Factory.CagedLadder":       (DrawCagedLadder, "ISO14122_4_CagedLadder",
                                  ["Rolled FB50x5 C-hoops (exact partial revolve) + 6 FB40x5 straps welded to hoop outer face.",
                                   "Anchored SHS160 host mast frame receives all standoff brackets and top arrival landing.",
                                   "Optional cantilever rest platform w/ knee brackets and 2-bar self-closing spring gate."]),
    "Factory.BeltConveyor":      (DrawBeltConveyor, "CEMA_BeltConveyor",
                                  ["Wing roller centres offset by R*(sin θ, -cos θ): belt underside exactly tangent to all 3 rolls.",
                                   "180-deg belt wraps revolved about pulley shafts on correct outer halves (head +X, tail -X).",
                                   "Pillow blocks on end stools, M24 tail screw take-up, head drive stool + torque reaction arm."]),
    "Factory.StorageSilo":       (DrawStorageSilo, "BulkSilo_Hopper",
                                  ["Hopper inner plate offset dr = t / sin(θ) (true normal wall thickness); hollow annular roof.",
                                   "I-section ring girder revolved 360°; SHS160 legs on RC piers w/ full X-bracing + node struts.",
                                   "Radial open-bar eave walkway carries 1100 mm ring rail (no posts through sloped roof)."]),
    "Factory.SwitchgearLineup":  (DrawSwitchgear, "MCC_SwitchgearLineup",
                                  ["2.0 mm hollow folded carcasses (Boolean cavity) on anchored C100 channel plinth.",
                                   "Louvred Form 4b busbar & gland doors, barrel hinges, quarter-turn latches, circuit tags.",
                                   "Drilled lifting eyes, incomer HMI + 3 meters + ACB grip + E-stop; Ø22 lamps on chrome bezels."]),
    "Factory.PalletRack":        (DrawPalletRack, "SelectivePalletRack",
                                  ["Hollow 120x50 stepped box beams on 3-hook end connectors + red safety lock pins; open mesh decks.",
                                   "90x70 uprights w/ punched connector slots at beam levels; M16 slab anchors + wrap-around guards.",
                                   "True 144 mm slatted EUR pallets (9 blocks, stringers, 5 top boards); 2 x Ø585x880 drums/pallet."]),
}


# -------------------------------------------------------------------------------------------------------------
#                                                   SVG & DXF R12 EMITTERS
# -------------------------------------------------------------------------------------------------------------

def _expand_arrows_h(x0, x1, y, size):
    if x1 < x0:
        x0, x1 = x1, x0
    return [
        ("SOLID", [(x0, y), (x0 + size, y + 0.32 * size), (x0 + size, y - 0.32 * size)]),
        ("SOLID", [(x1, y), (x1 - size, y + 0.32 * size), (x1 - size, y - 0.32 * size)]),
    ]


def _expand_arrows_v(y0, y1, x, size):
    if y1 < y0:
        y0, y1 = y1, y0
    return [
        ("SOLID", [(x, y0), (x + 0.32 * size, y0 + size), (x - 0.32 * size, y0 + size)]),
        ("SOLID", [(x, y1), (x + 0.32 * size, y1 - size), (x - 0.32 * size, y1 - size)]),
    ]


def RenderSvg(spec: dict, views: list[View], notes: list[str]) -> str:
    out = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{PaperW}mm" height="{PaperH}mm" viewBox="0 0 {PaperW} {PaperH}">',
        '<rect width="594" height="420" fill="#ffffff"/>',
        '<style>text{font-family:"DejaVu Sans",Arial,sans-serif;fill:#111827;} '
        '.dimtext{fill:#b91c1c;font-weight:600;} .title{font-weight:700;}</style>',
    ]
    # Sheet border & zone ticks
    out.append('<rect x="20" y="10" width="564" height="400" fill="none" stroke="#111827" stroke-width="0.8"/>')
    out.append('<rect x="23" y="13" width="558" height="394" fill="none" stroke="#111827" stroke-width="0.3"/>')
    for i in range(1, 8):
        x = 20 + 564.0 * i / 8.0
        out.append(f'<line x1="{x:.2f}" y1="10" x2="{x:.2f}" y2="13" stroke="#111827" stroke-width="0.3"/>')
        out.append(f'<text x="{x - 564.0 / 16.0:.2f}" y="9" font-size="2.4" text-anchor="middle">{8 - i + 1}</text>')
    for i, letter in enumerate("DCBA"):
        y = 10 + 400.0 * (i + 0.5) / 4.0
        out.append(f'<text x="16.5" y="{y + 0.8:.2f}" font-size="2.6" text-anchor="middle">{letter}</text>')

    # Views
    for v in views:
        lay = _choose_layout(v)
        denom, ox, oy = lay["denom"], lay["ox"], lay["oy"]
        def X(x): return ox + x / denom
        def Y(y): return oy - y / denom
        arr = 2.8 * denom
        ext = 1.6 * denom
        th = 2.5  # paper mm text height

        # View caption bar
        vx, vy, vw, _vh = v.Box
        out.append(f'<text x="{vx + 2:.2f}" y="{vy - 1.5:.2f}" font-size="3.1" class="title">{html.escape(v.Name)}'
                   f'   [SCALE {_fmt_scale(denom)}]</text>')
        out.append(f'<line x1="{vx:.2f}" y1="{vy - 0.6:.2f}" x2="{vx + vw:.2f}" y2="{vy - 0.6:.2f}" stroke="#6b7280" stroke-width="0.2"/>')

        for layer_name in LayerTable:
            ents = [e for e in v.Entities if e.Layer == layer_name]
            if not ents:
                continue
            _, ltype, stroke, sw = LayerTable[layer_name]
            dash = ' stroke-dasharray="3,1,0.6,1"' if ltype == "CENTER" else (' stroke-dasharray="2,1"' if ltype == "DASHED" else "")
            gid = re.sub(r"[^A-Za-z0-9]+", "_", v.Name)[:24]
            out.append(f'<g id="{gid}_{layer_name}" stroke="{stroke}" stroke-width="{sw}" fill="none"{dash}>')
            for e in ents:
                d = e.Data
                if e.Kind == "LINE":
                    out.append(f'<line x1="{X(d[0][0]):.3f}" y1="{Y(d[0][1]):.3f}" x2="{X(d[1][0]):.3f}" y2="{Y(d[1][1]):.3f}"/>')
                elif e.Kind == "CIRCLE":
                    out.append(f'<circle cx="{X(d[0][0]):.3f}" cy="{Y(d[0][1]):.3f}" r="{d[1] / denom:.3f}"/>')
                elif e.Kind == "ARC":
                    c, r, a0, a1 = d
                    angs = _arc_angles(a0, a1, 32)
                    pts = " ".join(f"{X(c[0] + r * math.cos(math.radians(a))):.3f},{Y(c[1] + r * math.sin(math.radians(a))):.3f}" for a in angs)
                    out.append(f'<polyline points="{pts}"/>')
                elif e.Kind == "TEXT":
                    p, s, hp, align, rot = d
                    anchor = {"start": "start", "middle": "middle", "end": "end"}[align]
                    tr = f' transform="rotate({-rot:.2f} {X(p[0]):.3f} {Y(p[1]):.3f})"' if abs(rot) > 0.01 else ""
                    out.append(f'<text x="{X(p[0]):.3f}" y="{Y(p[1]):.3f}" font-size="{hp:.2f}" text-anchor="{anchor}" stroke="none"{tr}>{html.escape(s)}</text>')
                elif e.Kind == "DIM_H":
                    x0, x1, yref, yd, label = d
                    sgn = 1.0 if yd > yref else -1.0
                    out.append(f'<line x1="{X(x0):.3f}" y1="{Y(yref + sgn * 0.4 * ext):.3f}" x2="{X(x0):.3f}" y2="{Y(yd + sgn * ext):.3f}"/>')
                    out.append(f'<line x1="{X(x1):.3f}" y1="{Y(yref + sgn * 0.4 * ext):.3f}" x2="{X(x1):.3f}" y2="{Y(yd + sgn * ext):.3f}"/>')
                    out.append(f'<line x1="{X(x0):.3f}" y1="{Y(yd):.3f}" x2="{X(x1):.3f}" y2="{Y(yd):.3f}"/>')
                    for _, tri in _expand_arrows_h(x0, x1, yd, arr):
                        pts = " ".join(f"{X(px_):.3f},{Y(py_):.3f}" for px_, py_ in tri)
                        out.append(f'<polygon points="{pts}" fill="#b91c1c" stroke="none"/>')
                    out.append(f'<text x="{X(0.5 * (x0 + x1)):.3f}" y="{Y(yd + 1.1 * denom):.3f}" font-size="{th:.2f}" text-anchor="middle" class="dimtext" stroke="none">{html.escape(label)}</text>')
                elif e.Kind == "DIM_V":
                    y0, y1, xref, xd, label = d
                    sgn = 1.0 if xd > xref else -1.0
                    out.append(f'<line x1="{X(xref + sgn * 0.4 * ext):.3f}" y1="{Y(y0):.3f}" x2="{X(xd + sgn * ext):.3f}" y2="{Y(y0):.3f}"/>')
                    out.append(f'<line x1="{X(xref + sgn * 0.4 * ext):.3f}" y1="{Y(y1):.3f}" x2="{X(xd + sgn * ext):.3f}" y2="{Y(y1):.3f}"/>')
                    out.append(f'<line x1="{X(xd):.3f}" y1="{Y(y0):.3f}" x2="{X(xd):.3f}" y2="{Y(y1):.3f}"/>')
                    for _, tri in _expand_arrows_v(y0, y1, xd, arr):
                        pts = " ".join(f"{X(px_):.3f},{Y(py_):.3f}" for px_, py_ in tri)
                        out.append(f'<polygon points="{pts}" fill="#b91c1c" stroke="none"/>')
                    tx, ty = X(xd - 0.9 * denom), Y(0.5 * (y0 + y1))
                    out.append(f'<text x="{tx:.3f}" y="{ty:.3f}" font-size="{th:.2f}" text-anchor="middle" class="dimtext" stroke="none" transform="rotate(-90 {tx:.3f} {ty:.3f})">{html.escape(label)}</text>')
                elif e.Kind == "LEADER":
                    t, el, label, align = d
                    tail_x = el[0] + (4.0 * denom if align == "start" else -4.0 * denom)
                    out.append(f'<polyline points="{X(t[0]):.3f},{Y(t[1]):.3f} {X(el[0]):.3f},{Y(el[1]):.3f} {X(tail_x):.3f},{Y(el[1]):.3f}"/>')
                    out.append(f'<circle cx="{X(t[0]):.3f}" cy="{Y(t[1]):.3f}" r="{0.55:.2f}" fill="#b91c1c" stroke="none"/>')
                    anchor = "start" if align == "start" else "end"
                    out.append(f'<text x="{X(el[0]):.3f}" y="{Y(el[1] + 0.9 * denom):.3f}" font-size="2.4" text-anchor="{anchor}" class="dimtext" stroke="none">{html.escape(label)}</text>')
                elif e.Kind == "ANGLE":
                    c, r, a0, a1, label = d
                    angs = _arc_angles(a0, a1, 24)
                    pts = " ".join(f"{X(c[0] + r * math.cos(math.radians(a))):.3f},{Y(c[1] + r * math.sin(math.radians(a))):.3f}" for a in angs)
                    out.append(f'<polyline points="{pts}"/>')
                    am = math.radians(0.5 * (a0 + a1))
                    out.append(f'<text x="{X(c[0] + (r + 4 * denom) * math.cos(am)):.3f}" y="{Y(c[1] + (r + 4 * denom) * math.sin(am)):.3f}" font-size="2.6" text-anchor="middle" class="dimtext" stroke="none">{html.escape(label)}</text>')
            out.append("</g>")

    # Engineering notes block (bottom left) + title block (bottom right)
    out.append('<rect x="23" y="363" width="369" height="44" fill="#f9fafb" stroke="#111827" stroke-width="0.35"/>')
    out.append('<text x="26" y="368.5" font-size="2.9" class="title">DESIGN &amp; FABRICATION NOTES (ALL DIMENSIONS IN MILLIMETRES)</text>')
    y = 373.6
    for idx, note in enumerate(notes, 1):
        out.append(f'<text x="26" y="{y:.2f}" font-size="2.45">{idx}. {html.escape(note)}</text>')
        y += 5.2
    out.append(f'<text x="26" y="{y + 0.6:.2f}" font-size="2.35" fill="#374151">4. Live parametric B-rep generator: <tspan font-weight="700">{html.escape(spec["GeneratorId"])}</tspan>'
               f' — SolidArc Modular Inspector → Factory chip. Nominal design-study geometry, not a certified fabrication release.</text>')

    tx0, ty0, tw, thb = 392.0, 363.0, 189.0, 44.0
    out.append(f'<rect x="{tx0}" y="{ty0}" width="{tw}" height="{thb}" fill="#ffffff" stroke="#111827" stroke-width="0.5"/>')
    for dy in (10, 25, 34):
        out.append(f'<line x1="{tx0}" y1="{ty0 + dy}" x2="{tx0 + tw}" y2="{ty0 + dy}" stroke="#111827" stroke-width="0.3"/>')
    out.append(f'<text x="{tx0 + 3}" y="{ty0 + 6.8}" font-size="4.0" class="title">FRONTIER · SolidArc MEGA-FACTORY</text>')
    out.append(f'<text x="{tx0 + 3}" y="{ty0 + 15.8}" font-size="3.0" class="title">{html.escape(spec["Title"])}</text>')
    out.append(f'<text x="{tx0 + 3}" y="{ty0 + 21.5}" font-size="2.45">{html.escape(spec["Standard"])}</text>')
    out.append(f'<line x1="{tx0 + 118}" y1="{ty0 + 25}" x2="{tx0 + 118}" y2="{ty0 + 44}" stroke="#111827" stroke-width="0.3"/>')
    out.append(f'<text x="{tx0 + 3}" y="{ty0 + 31.5}" font-size="2.4">UNITS: mm   ·   SCALE: AS NOTED   ·   SHEET: A2</text>')
    out.append(f'<text x="{tx0 + 3}" y="{ty0 + 40.5}" font-size="2.4">SOURCE: Automation/FactoryEquipmentSpecs.json  ·  REV C</text>')
    out.append(f'<text x="{tx0 + 121}" y="{ty0 + 31.5}" font-size="2.3">DWG NO.</text>')
    out.append(f'<text x="{tx0 + 121}" y="{ty0 + 40.2}" font-size="5.2" class="title">{html.escape(spec["Number"])}</text>')
    out.append("</svg>")
    return "\n".join(out) + "\n"


def _dxf_pair(code, value) -> str:
    return f"{code}\n{value}\n"


def RenderDxf(spec: dict, views: list[View]) -> str:
    """AutoCAD R12 DXF in TRUE 1:1 model millimetres. Views are laid out left-to-right without overlap."""
    s = []
    s.append(_dxf_pair(0, "SECTION")); s.append(_dxf_pair(2, "HEADER"))
    s.append(_dxf_pair(9, "$ACADVER")); s.append(_dxf_pair(1, "AC1009"))
    s.append(_dxf_pair(9, "$INSUNITS")); s.append(_dxf_pair(70, 4))  # millimetres
    s.append(_dxf_pair(9, "$MEASUREMENT")); s.append(_dxf_pair(70, 1))
    s.append(_dxf_pair(0, "ENDSEC"))

    s.append(_dxf_pair(0, "SECTION")); s.append(_dxf_pair(2, "TABLES"))
    # Linetypes
    s.append(_dxf_pair(0, "TABLE")); s.append(_dxf_pair(2, "LTYPE")); s.append(_dxf_pair(70, 3))
    for name, desc, pattern in (("CONTINUOUS", "Solid", []),
                                ("CENTER", "Center ____ _ ____", [200.0, -50.0, 25.0, -50.0]),
                                ("DASHED", "Dashed __ __ __", [80.0, -40.0])):
        s.append(_dxf_pair(0, "LTYPE")); s.append(_dxf_pair(2, name)); s.append(_dxf_pair(70, 0))
        s.append(_dxf_pair(3, desc)); s.append(_dxf_pair(72, 65))
        s.append(_dxf_pair(73, len(pattern))); s.append(_dxf_pair(40, sum(abs(x) for x in pattern)))
        for val in pattern:
            s.append(_dxf_pair(49, val))
    s.append(_dxf_pair(0, "ENDTAB"))
    # Layers
    s.append(_dxf_pair(0, "TABLE")); s.append(_dxf_pair(2, "LAYER")); s.append(_dxf_pair(70, len(LayerTable)))
    for name, (aci, ltype, _, _) in LayerTable.items():
        s.append(_dxf_pair(0, "LAYER")); s.append(_dxf_pair(2, name)); s.append(_dxf_pair(70, 0))
        s.append(_dxf_pair(62, aci)); s.append(_dxf_pair(6, ltype))
    s.append(_dxf_pair(0, "ENDTAB"))
    s.append(_dxf_pair(0, "ENDSEC"))

    s.append(_dxf_pair(0, "SECTION")); s.append(_dxf_pair(2, "ENTITIES"))

    def emit_line(layer, p0, p1):
        if math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 1.0e-6:
            return
        s.append(_dxf_pair(0, "LINE")); s.append(_dxf_pair(8, layer))
        s.append(_dxf_pair(10, f"{p0[0]:.4f}")); s.append(_dxf_pair(20, f"{p0[1]:.4f}")); s.append(_dxf_pair(30, "0.0"))
        s.append(_dxf_pair(11, f"{p1[0]:.4f}")); s.append(_dxf_pair(21, f"{p1[1]:.4f}")); s.append(_dxf_pair(31, "0.0"))

    def emit_solid(layer, pts):
        s.append(_dxf_pair(0, "SOLID")); s.append(_dxf_pair(8, layer))
        q = [pts[0], pts[1], pts[2], pts[2]]
        for i, (x, y) in enumerate(q):
            s.append(_dxf_pair(10 + i, f"{x:.4f}")); s.append(_dxf_pair(20 + i, f"{y:.4f}")); s.append(_dxf_pair(30 + i, "0.0"))

    def emit_text(layer, p, h, txt, rot=0.0, align="start"):
        s.append(_dxf_pair(0, "TEXT")); s.append(_dxf_pair(8, layer))
        s.append(_dxf_pair(10, f"{p[0]:.4f}")); s.append(_dxf_pair(20, f"{p[1]:.4f}")); s.append(_dxf_pair(30, "0.0"))
        s.append(_dxf_pair(40, f"{h:.4f}")); s.append(_dxf_pair(1, txt)); s.append(_dxf_pair(50, f"{rot:.4f}"))
        if align != "start":
            s.append(_dxf_pair(72, 1 if align == "middle" else 2))
            s.append(_dxf_pair(11, f"{p[0]:.4f}")); s.append(_dxf_pair(21, f"{p[1]:.4f}")); s.append(_dxf_pair(31, "0.0"))

    cursor_x = 0.0
    for v in views:
        lay = _choose_layout(v)
        denom = lay["denom"]
        x0, _y0, x1, y1 = lay["bbox"]
        shift = (cursor_x - x0, 0.0)
        arr, ext, th = 2.8 * denom, 1.6 * denom, 2.5 * denom
        emit_text("TEXT", (shift[0] + 0.5 * (x1 - x0), y1 + 4.0 * denom), 3.4 * denom,
                  f"{v.Name}  [DWG {spec['Number']} | SCALE NOTE {_fmt_scale(denom)} | MODEL UNITS 1:1 mm]", 0.0, "middle")
        for e in v.Entities:
            d = e.Data
            ox, oy = shift
            def P(pt): return (pt[0] + ox, pt[1] + oy)
            if e.Kind == "LINE":
                emit_line(e.Layer, P(d[0]), P(d[1]))
            elif e.Kind == "CIRCLE":
                c = P(d[0])
                s.append(_dxf_pair(0, "CIRCLE")); s.append(_dxf_pair(8, e.Layer))
                s.append(_dxf_pair(10, f"{c[0]:.4f}")); s.append(_dxf_pair(20, f"{c[1]:.4f}")); s.append(_dxf_pair(30, "0.0"))
                s.append(_dxf_pair(40, f"{d[1]:.4f}"))
            elif e.Kind == "ARC":
                c, r, a0, a1 = P(d[0]), d[1], d[2], d[3]
                while a1 <= a0:
                    a1 += 360.0
                s.append(_dxf_pair(0, "ARC")); s.append(_dxf_pair(8, e.Layer))
                s.append(_dxf_pair(10, f"{c[0]:.4f}")); s.append(_dxf_pair(20, f"{c[1]:.4f}")); s.append(_dxf_pair(30, "0.0"))
                s.append(_dxf_pair(40, f"{r:.4f}")); s.append(_dxf_pair(50, f"{a0 % 360.0:.4f}")); s.append(_dxf_pair(51, f"{a1 % 360.0:.4f}"))
            elif e.Kind == "TEXT":
                p, txt, hp, align, rot = P(d[0]), d[1], d[2] * denom, d[3], d[4]
                emit_text(e.Layer, (p[0], p[1] - 0.35 * hp), hp, txt, rot, align)
            elif e.Kind == "DIM_H":
                ax0, ax1, yref, yd, label = d
                sgn = 1.0 if yd > yref else -1.0
                emit_line("DIM", P((ax0, yref + sgn * 0.4 * ext)), P((ax0, yd + sgn * ext)))
                emit_line("DIM", P((ax1, yref + sgn * 0.4 * ext)), P((ax1, yd + sgn * ext)))
                emit_line("DIM", P((ax0, yd)), P((ax1, yd)))
                for _, tri in _expand_arrows_h(ax0, ax1, yd, arr):
                    emit_solid("DIM", [P(pt) for pt in tri])
                emit_text("DIM", P((0.5 * (ax0 + ax1), yd + 1.0 * denom)), th, label, 0.0, "middle")
            elif e.Kind == "DIM_V":
                ay0, ay1, xref, xd, label = d
                sgn = 1.0 if xd > xref else -1.0
                emit_line("DIM", P((xref + sgn * 0.4 * ext, ay0)), P((xd + sgn * ext, ay0)))
                emit_line("DIM", P((xref + sgn * 0.4 * ext, ay1)), P((xd + sgn * ext, ay1)))
                emit_line("DIM", P((xd, ay0)), P((xd, ay1)))
                for _, tri in _expand_arrows_v(ay0, ay1, xd, arr):
                    emit_solid("DIM", [P(pt) for pt in tri])
                emit_text("DIM", P((xd - 1.0 * denom, 0.5 * (ay0 + ay1))), th, label, 90.0, "middle")
            elif e.Kind == "LEADER":
                t, el, label, align = d
                tail = (el[0] + (4.0 * denom if align == "start" else -4.0 * denom), el[1])
                emit_line("DIM", P(t), P(el)); emit_line("DIM", P(el), P(tail))
                emit_text("DIM", P((el[0], el[1] + 0.8 * denom)), 2.4 * denom, label, 0.0, align)
            elif e.Kind == "ANGLE":
                c, r, a0, a1, label = P(d[0]), d[1], d[2], d[3], d[4]
                while a1 <= a0:
                    a1 += 360.0
                s.append(_dxf_pair(0, "ARC")); s.append(_dxf_pair(8, "DIM"))
                s.append(_dxf_pair(10, f"{c[0]:.4f}")); s.append(_dxf_pair(20, f"{c[1]:.4f}")); s.append(_dxf_pair(30, "0.0"))
                s.append(_dxf_pair(40, f"{r:.4f}")); s.append(_dxf_pair(50, f"{a0 % 360.0:.4f}")); s.append(_dxf_pair(51, f"{a1 % 360.0:.4f}"))
                am = math.radians(0.5 * (a0 + a1))
                emit_text("DIM", (c[0] + (r + 4 * denom) * math.cos(am), c[1] + (r + 4 * denom) * math.sin(am)),
                          2.6 * denom, label, 0.0, "middle")
        cursor_x += (x1 - x0) + 1500.0

    s.append(_dxf_pair(0, "ENDSEC")); s.append(_dxf_pair(0, "EOF"))
    return "".join(s)


def BuildAll(check: bool) -> int:
    specs = json.loads(SpecsPath.read_text(encoding="utf-8"))
    outputs: dict[Path, str] = {}
    for entry in specs["Drawings"]:
        builder, slug, notes = Builders[entry["GeneratorId"]]
        views = builder(entry["Params"])
        stem = f"{entry['Number']}_{slug}"
        outputs[OutputRoot / f"{stem}.svg"] = RenderSvg(entry, views, notes)
        outputs[OutputRoot / f"{stem}.dxf"] = RenderDxf(entry, views)

    if check:
        stale = [p.name for p, content in outputs.items() if not p.exists() or p.read_text(encoding="utf-8") != content]
        if stale:
            raise SystemExit("Out-of-date Mega-Factory schematics: " + ", ".join(stale) +
                             ". Run python3 Automation/BuildFactorySchematics.py.")
        print(f"All {len(outputs)} Mega-Factory schematic files (10 SVG + 10 DXF) match FactoryEquipmentSpecs.json.")
        return 0

    OutputRoot.mkdir(parents=True, exist_ok=True)
    for path, content in outputs.items():
        path.write_text(content, encoding="utf-8")
    total_kb = sum(len(c.encode("utf-8")) for c in outputs.values()) / 1024.0
    print(f"Generated {len(outputs)} schematics (10 A2 SVG + 10 1:1 mm DXF R12) in {OutputRoot.relative_to(RepositoryRoot)} ({total_kb:.1f} KB).")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate dimensioned SVG + 1:1 DXF R12 schematics for SolidArc Factory.* generators.")
    parser.add_argument("--check", action="store_true", help="Verify generated drawings match specs without writing.")
    raise SystemExit(BuildAll(parser.parse_args().check))
