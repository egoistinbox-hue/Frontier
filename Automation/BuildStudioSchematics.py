#!/usr/bin/env python3
#============================================================================================================================================
#                                                       BUILDSTUDIOSCHEMATICS.PY
#============================================================================================================================================
# 📐 Generates dimensioned 2D engineering schematics for the 4 SolidArc Studio.* B-rep generators + the assembled
#    Z=0 soundstage lighting/grip plot from Automation/StudioEquipmentSpecs.json into two synchronized CAD formats:
#      • Exhibits/Schematics/StudioSet/<Number>_<Slug>.svg  — A2 (594 x 420 mm) drafting sheet w/ metric view scales
#      • Exhibits/Schematics/StudioSet/<Number>_<Slug>.dxf  — AutoCAD R12 DXF in TRUE 1:1 millimetres on CAD layers
#    Reuses BuildFactorySchematics' View / RenderSvg / RenderDxf primitives so line weights, dimension arrows,
#    title blocks & DXF layer tables stay identical across Factory.* and Studio.* deliverables.
#    Usage:
#      python3 Automation/BuildStudioSchematics.py            # regenerate all 5 SVG + 5 DXF drawings
#      python3 Automation/BuildStudioSchematics.py --check    # verify checked-in drawings match specs (CI gate)

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
import re

from BuildFactorySchematics import RenderDxf, RenderSvg, View

RepositoryRoot = Path(__file__).resolve().parents[1]
SpecsPath = Path(__file__).resolve().with_name("StudioEquipmentSpecs.json")
OutputRoot = RepositoryRoot / "Exhibits" / "Schematics" / "StudioSet"


def DrawCobSpotlight(p: dict) -> list[View]:
    piv = float(p["PivotZ"])
    arm_x, arm_w = float(p["ArmX"]), float(p["ArmWidth"])
    r_rear, r_throat, r_dish = float(p["BarrelRearR"]), float(p["ThroatR"]), float(p["DishR"])
    s_front = float(p["DishFrontS"])

    # Side elevation: model X = world Y (optical axis -Y points LEFT), model Y = world Z (mount face Z=0).
    side = View("SIDE ELEVATION (OPTICAL AXIS -Y → LEFT)", (26, 32, 268, 165))
    # Barrel meridian in (Y_world, Z_world): rear S=-130 → Y=+130; step at S=+44 → Y=-44; throat front S=+75 → Y=-75.
    prof = [
        (130.0, piv - 68.0), (122.0, piv - 78.0), (94.0, piv - 78.0), (94.0, piv - 86.0),
        (-44.0, piv - 86.0), (-44.0, piv - 86.0), (-48.0, piv - 56.0), (-75.0, piv - 56.0),
        (-75.0, piv + 56.0), (-48.0, piv + 56.0), (-44.0, piv + 86.0), (94.0, piv + 86.0),
        (94.0, piv + 78.0), (122.0, piv + 78.0), (130.0, piv + 68.0),
    ]
    # Fix meridian order cleanly (rear +Z -> rear -Z -> step -Z -> throat -Z -> throat +Z -> step +Z)
    prof = [
        (130.0, piv + 68.0), (122.0, piv + 78.0), (94.0, piv + 78.0), (94.0, piv + 86.0),
        (-44.0, piv + 86.0), (-48.0, piv + 56.0), (-75.0, piv + 56.0),
        (-75.0, piv - 56.0), (-48.0, piv - 56.0), (-44.0, piv - 86.0),
        (94.0, piv - 86.0), (94.0, piv - 78.0), (122.0, piv - 78.0), (130.0, piv - 68.0),
    ]
    side.Poly(prof, "OUTLINE", True)
    # COB shelf, chip & cup inside housing
    side.Line((-22.0, piv - 48.0), (-22.0, piv + 48.0), "HIDDEN")
    side.Rect(-24.0, piv - 19.0, -22.0, piv + 19.0, "SAFETY")
    # Bowens speedring + 7" reflector dish
    side.Rect(-83.0, piv - 63.5, -75.2, piv + 63.5, "MACHINED")
    dish = [(-86.8, piv + 47.8), (-92.8, piv + 66.0), (-s_front, piv + r_dish),
            (-s_front, piv - r_dish), (-92.8, piv - 66.0), (-86.8, piv - 47.8)]
    side.Poly(dish, "OUTLINE", True)
    side.Line((-s_front, piv + r_dish - 3.5), (-92.8, piv + 64.5), "MACHINED")
    # Carry handle arch on crown pads (H = +90..+128 rel pivot)
    side.Rect(-93.0, piv + 86.0, -67.0, piv + 90.0, "MACHINED")
    side.Rect(-23.0, piv + 86.0, 3.0, piv + 90.0, "MACHINED")
    side.Poly([(-80.0, piv + 90.0), (-80.0, piv + 126.0), (10.0, piv + 126.0), (10.0, piv + 90.0)], "STEEL", False)
    # Stirrup yoke arm (at X=+118, depth 32 in Y) + crossbar + socket block
    side.Rect(-16.0, 10.0, 16.0, 45.0, "STEEL")
    side.Rect(-16.0, 45.0, 16.0, 67.0, "STEEL")
    side.Rect(-14.8, 67.0, 14.8, piv, "STEEL")
    # Junior spigot pin below mount face Z=0
    side.Rect(-10.0, 10.0, 10.0, 28.0, "MACHINED")
    side.Rect(-23.0, 0.0, 23.0, 10.0, "MACHINED")
    side.Rect(-14.2, -50.0, 14.2, 0.0, "MACHINED")
    # Rear DMX controller pack on crossbar tabs (Y in [22.0, 70.2], Z in [12, 82])
    side.Rect(16.0, 26.0, 22.0, 66.0, "STEEL")
    side.Rect(22.0, 12.0, 70.2, 82.0, "STEEL")
    side.CenterLine((-s_front - 20.0, piv), (145.0, piv))
    side.Line((-120.0, 0.0), (100.0, 0.0), "CENTER")
    side.DimV(0.0, piv, 16.0, 118.0, "220 PIVOT")
    side.DimV(-50.0, 0.0, -14.2, 108.0, "50")
    side.DimH(-s_front, 130.0, piv - r_dish, -38.0, f"{s_front + 130.0:.0f} OAL (DISH)")
    side.DimV(piv - r_dish, piv + r_dish, -s_front, -242.0, "Ø196")
    side.Leader((70.2, 60.0), (105.0, 105.0), "DMX / powerCON pack")
    side.Leader((-79.0, piv + 63.5), (-125.0, piv + 128.0), "Bowens S-ring")

    # Front elevation (X_world horizontal, Z vertical)
    front = View("FRONT ELEVATION (LOOKING INTO DISH)", (304, 32, 132, 165))
    front.Circle((0.0, piv), r_dish, "OUTLINE")
    front.Circle((0.0, piv), r_rear, "HIDDEN")
    front.Circle((0.0, piv), 63.5, "MACHINED")
    for k in range(3):
        a = math.radians(90.0 + 120.0 * k)
        front.Circle((69.5 * math.cos(a), piv + 69.5 * math.sin(a)), 6.0, "MACHINED")
    for sgn in (-1.0, 1.0):
        ax = sgn * arm_x
        front.Rect(ax - 0.5 * arm_w, 67.0, ax + 0.5 * arm_w, piv, "STEEL")
        front.Circle((ax, piv), 20.0, "MACHINED")
        kx = sgn * 142.0
        front.Circle((kx, piv), 28.0, "SAFETY")
    front.Rect(-125.8, 45.0, 125.8, 67.0, "STEEL")
    front.Rect(-42.0, 10.0, 42.0, 45.0, "STEEL")
    front.Rect(-23.0, 0.0, 23.0, 10.0, "MACHINED")
    front.Rect(-66.0, 12.0, 66.0, 82.0, "HIDDEN")
    front.CenterLine((0.0, -20.0), (0.0, piv + 120.0))
    front.DimH(-130.0, 130.0, piv, 12.0, "260 TRUNNION LOCK SPAN")
    front.DimH(-arm_x, arm_x, 67.0, 96.0, "236 ARM C/C")

    # Plan (X_world horizontal, Y_world vertical up = rear)
    plan = View("PLAN VIEW (TOP CARRY HANDLE & DMX PACK)", (446, 32, 136, 165))
    plan.Rect(-86.0, -44.0, 86.0, 94.0, "OUTLINE")
    plan.Rect(-r_dish, -s_front, r_dish, -86.8, "OUTLINE")
    for sgn in (-1.0, 1.0):
        ax = sgn * arm_x
        plan.Rect(ax - 0.5 * arm_w, -14.8, ax + 0.5 * arm_w, 14.8, "STEEL")
    plan.Rect(-125.8, -16.0, 125.8, 16.0, "STEEL")
    plan.Rect(-66.0, 22.0, 66.0, 70.2, "STEEL")
    plan.Rect(-6.0, -88.0, 6.0, 18.0, "MACHINED")
    plan.CenterLine((0.0, -s_front - 15.0), (0.0, 110.0))
    plan.DimH(-66.0, 66.0, 70.2, 100.0, "132 DMX")
    plan.DimV(-s_front, 70.2, 130.0, 150.0, "")

    # Detail: Bowens bayonet section (1:2)
    det = View("DETAIL A — BOWENS LUG & COUNTERBORED M4 FIXING", (26, 212, 270, 122))
    det.Rect(-75.2, -56.0, -48.0, 56.0, "STEEL")
    det.Rect(-83.0, -63.5, -75.2, 63.5, "MACHINED")
    det.Rect(-83.4, 60.0, -80.2, 69.5, "MACHINED")
    det.Rect(-86.8, 47.8, -83.6, 68.8, "OUTLINE")
    det.Rect(-86.8, -68.8, -83.6, -47.8, "OUTLINE")
    det.Circle((-77.7, 28.0), 3.8, "HARDWARE" if False else "SAFETY")
    det.Line((-90.0, 0.0), (-40.0, 0.0), "CENTER")
    det.DimH(-86.8, -83.4, 68.8, 86.0, "0.2 AXIAL CLEAR")
    det.Leader((-82.0, 65.0), (-30.0, 92.0), "3 x 18 mm lugs @ 120°")
    det.Leader((-79.0, -55.0), (-25.0, -88.0), "M4 SHCS recessed < S=83.0")

    return [side, front, plan, det]


def DrawCStandGripKit(p: dict) -> list[View]:
    top_z = float(p["StandHeight"])
    spread = float(p["LegSpreadRadius"])
    yaw0 = math.radians(float(p["TurtleYawDeg"]))
    arm_len = float(p["GripArmLength"])
    arm_yaw = math.radians(float(p["GripArmYawDeg"]))
    arm_pitch = math.radians(float(p["GripArmPitchDeg"]))
    fw, fh = float(p["FlagWidth"]), float(p["FlagHeight"])
    clamp1 = float(p["Clamp1Z"])
    mid_top = max(1480.0, top_z - 420.0)

    arm_o = (26.0 * -math.sin(arm_yaw), 26.0 * math.cos(arm_yaw), top_z + 25.2)
    ad = (math.cos(arm_yaw) * math.cos(arm_pitch), math.sin(arm_yaw) * math.cos(arm_pitch), math.sin(arm_pitch))
    end_c = tuple(arm_o[i] + ad[i] * (arm_len - 160.0 - 30.0) for i in range(3))
    at = (-math.sin(arm_yaw), math.cos(arm_yaw), 0.0)
    flag_ax = (end_c[0] + 28.0 * at[0], end_c[1] + 28.0 * at[1], end_c[2])
    zf_bot = flag_ax[2] + 120.0

    elev = View("ELEVATION (GRIP ARM & 24x36 FLAG PROJECTED)", (26, 32, 272, 300))
    # Riser stack
    elev.Rect(-16.0, 114.0, 16.0, clamp1, "MACHINED")
    elev.Rect(-12.8, clamp1 - 110.0, 12.8, mid_top, "MACHINED")
    elev.Rect(-10.0, mid_top - 100.0, 10.0, top_z, "MACHINED")
    elev.Rect(-7.9, top_z, 7.9, top_z + 16.5, "MACHINED")
    for cz, ro, h in ((clamp1, 17.5, 34.0), (mid_top, 14.3, 30.0)):
        elev.Rect(-ro, cz, ro, cz + h, "STEEL")
        elev.Line((ro, cz + 0.5 * h), (ro + 46.0, cz + 0.5 * h), "SAFETY")
    # Turtle hub + legs (projected)
    elev.Rect(-30.0, 78.0, 30.0, 150.0, "STEEL")
    for k in range(3):
        zp = 92.0 + 18.0 * k
        elev.Line((0.0, zp), (spread * (0.85 if k == 1 else 1.0), 24.0), "STEEL")
        elev.Rect(spread - 22.0, 0.0, spread + 22.0, 10.0, "OUTLINE")
        elev.Rect(-spread - 22.0, 0.0, -spread + 22.0, 10.0, "OUTLINE")
    # Gobo head + projected arm + flag
    elev.Rect(-40.0, top_z + 2.0, 40.0, top_z + 15.0, "MACHINED")
    elev.Rect(-42.0, top_z + 18.5, 42.0, top_z + 32.0, "MACHINED")
    px0 = arm_o[0] * math.cos(arm_yaw) + arm_o[1] * math.sin(arm_yaw)
    px1 = end_c[0] * math.cos(arm_yaw) + end_c[1] * math.sin(arm_yaw)
    fx = flag_ax[0] * math.cos(arm_yaw) + flag_ax[1] * math.sin(arm_yaw)
    elev.Line((px0 - 140.0, arm_o[2] - 30.0), (px1, end_c[2]), "OUTLINE")
    elev.Line((fx, flag_ax[2]), (fx, zf_bot), "MACHINED")
    elev.Rect(fx - 0.5 * fw, zf_bot, fx + 0.5 * fw, zf_bot + fh, "OUTLINE")
    elev.GroundLine(-spread - 60.0, spread + 60.0, 0.0)
    elev.CenterLine((0.0, -30.0), (0.0, top_z + 70.0))
    elev.DimV(0.0, top_z, -16.0, -spread - 70.0, "2500 STAND")
    elev.DimV(0.0, clamp1, -16.0, -spread - 30.0, "1220")
    elev.DimV(zf_bot, zf_bot + fh, fx + 0.5 * fw, fx + 0.5 * fw + 60.0, "900 (24x36)")
    elev.DimH(fx - 0.5 * fw, fx + 0.5 * fw, zf_bot + fh, zf_bot + fh + 50.0, "600")

    plan = View("PLAN — 3 STAGGERED NESTING TURTLE LEGS", (308, 32, 274, 190))
    for k in range(3):
        a = yaw0 + 2.0 * math.pi * k / 3.0
        cx, cy = spread * math.cos(a), spread * math.sin(a)
        ux, uy = math.cos(a), math.sin(a)
        tx, ty = -uy, ux
        plan.Poly([(46 * ux + 11 * tx, 46 * uy + 11 * ty), (cx + 11 * tx, cy + 11 * ty),
                   (cx - 11 * tx, cy - 11 * ty), (46 * ux - 11 * tx, 46 * uy - 11 * ty)], "STEEL", True)
        plan.Circle((cx, cy), 22.0, "OUTLINE")
        plan.Text((cx * 1.22, cy * 1.22), f"LEG {k + 1}  Zp={92 + 18 * k}")
    plan.Circle((0.0, 0.0), 36.0, "STEEL")
    plan.Circle((0.0, 0.0), 16.0, "MACHINED")
    plan.Line((arm_o[0] - 160 * ad[0], arm_o[1] - 160 * ad[1]),
              (arm_o[0] + (arm_len - 160) * ad[0], arm_o[1] + (arm_len - 160) * ad[1]), "OUTLINE")
    plan.Line((flag_ax[0] - 0.5 * fw * at[0], flag_ax[1] - 0.5 * fw * at[1]),
              (flag_ax[0] + 0.5 * fw * at[0], flag_ax[1] + 0.5 * fw * at[1]), "OUTLINE")
    plan.CenterLine((-spread - 40.0, 0.0), (spread + 40.0, 0.0))
    plan.CenterLine((0.0, -spread - 40.0), (0.0, spread + 40.0))
    plan.DimH(-spread, spread, 0.0, -spread - 55.0, "880 FOOT C/C")

    det = View("DETAIL B — 2.5 in DOUBLE GOBO HEAD (OFFSET ARM JAW)", (308, 232, 274, 102))
    det.Rect(-40.0, 2.0, 40.0, 15.0, "MACHINED")
    det.Rect(-26.0, 15.0, 26.0, 18.5, "RUBBER" if False else "OUTLINE")
    det.Rect(-42.0, 18.5, 42.0, 32.0, "MACHINED")
    det.Rect(-10.0, -14.0, 10.0, 2.0, "MACHINED")
    det.Rect(-8.1, 2.0, 8.1, 15.0, "HIDDEN")
    det.Line((0.0, 12.0), (0.0, 36.6), "SAFETY")
    det.Circle((26.0, 25.2), 11.5, "STEEL")
    det.Circle((26.0, 25.2), 8.2, "HIDDEN")
    det.DimH(0.0, 26.0, 25.2, 58.0, "26 OFFSET")
    det.DimV(2.0, 15.0, -40.0, -58.0, "13")
    det.DimV(15.0, 18.5, -26.0, -58.0, "3.5")
    det.Leader((26.0, 36.7), (62.0, 58.0), "Arm jaw clear of M6 swivel stud")
    return [elev, plan, det]


def DrawSandbag(p: dict) -> list[View]:
    h = float(p["WingHeight"])
    lift = float(p["SaddleLift"])
    half_w, depth = float(p["HalfWidth"]), float(p["Depth"])
    z_sad = 0.62 * h + lift

    front = View("FRONT ELEVATION — SADDLE DRAPE & HARDWARE", (26, 32, 272, 150))
    for s in (-1.0, 1.0):
        xi, xo = 66.0, 268.0
        prof = [(s * (xi + 12), 0.0), (s * (xo - 14), 0.0), (s * (xo + 2), 18.0), (s * (xo + 6), 0.55 * h),
                (s * (xo - 14), 0.86 * h), (s * (xo - 60), h), (s * (xi + 40), 0.94 * h + lift),
                (s * (xi + 6), 0.78 * h + lift), (s * (xi - 8), 0.45 * h + 0.5 * lift), (s * (xi + 2), 16.0)]
        front.Poly(prof, "OUTLINE", True)
    front.Rect(-84.0, z_sad - 4.0, 84.0, z_sad + 4.0, "STEEL")
    front.Poly([(-56.0, z_sad + 4.0), (-40.0, z_sad + 48.0), (40.0, z_sad + 48.0), (56.0, z_sad + 4.0)], "STEEL", False)
    zd = z_sad + 48.0
    front.Poly([(-12.0, zd), (12.0, zd)] + [(12.0 * math.cos(math.pi * k / 12.0), zd + 12.0 * math.sin(math.pi * k / 12.0)) for k in range(1, 12)],
               "MACHINED", True)
    z_car = zd + 12.2 + 3.2 + 13.5
    front.Line((0.0, zd + 12.2), (0.0, z_car + 16.7), "MACHINED")
    front.GroundLine(-half_w - 20.0, half_w + 20.0, 0.0)
    front.DimH(-half_w, half_w, 0.0, -32.0, f"{2 * half_w:.0f} OAW")
    front.DimV(0.0, h, half_w, half_w + 36.0, f"{h:.0f} ({int(p['FillMassKg'])} kg)")
    front.DimV(0.0, z_sad + 4.0, 0.0, -120.0, f"{z_sad + 4.0:.1f} SADDLE TOP")
    front.Leader((0.0, z_car), (70.0, z_car + 32.0), "Ø32 D-ring + carabiner")

    plan = View("PLAN — FILLER FLAPS, GROMMETS & PIPING", (26, 192, 272, 142))
    plan.Rect(-half_w, -0.5 * depth, half_w, 0.5 * depth, "OUTLINE")
    plan.Rect(-84.0, -0.5 * depth + 1.0, 84.0, 0.5 * depth - 1.0, "HIDDEN")
    for s in (-1.0, 1.0):
        xf = s * 170.0
        plan.Rect(xf - 53.0, -16.0, xf + 53.0, 16.0, "SAFETY")
        plan.Circle((s * 204.0, 0.0), 8.0, "MACHINED")
        plan.Circle((s * 204.0, 0.0), 4.5, "MACHINED")
        plan.Line((s * 58.0, -0.5 * depth), (s * 58.0, 0.5 * depth), "CENTER")
    plan.Rect(-40.0, -15.0, 40.0, 15.0, "STEEL")
    plan.DimV(-0.5 * depth, 0.5 * depth, half_w, half_w + 30.0, "200")
    plan.DimH(117.0, 223.0, 16.0, 48.0, "106 FLAP")

    side = View("SIDE ELEVATION & C-STAND LEG DRAPE DETAIL", (312, 32, 270, 302))
    side.Rect(-0.5 * depth, 0.0, 0.5 * depth, h, "OUTLINE")
    side.Line((-0.5 * depth, z_sad - 4.0), (0.5 * depth, z_sad - 4.0), "HIDDEN")
    # Drape over 20 kg (H=122, lift=12) C-stand leg at r=170 mm
    side.Offset = (0.0, 0.0)
    oy = 260.0
    hd, ld = 122.0, 12.0
    zd2 = 0.62 * hd + ld
    side.Rect(-0.5 * depth, oy, 0.5 * depth, oy + hd, "OUTLINE")
    side.Rect(-0.5 * depth + 1.0, oy + zd2 - 4.0, 0.5 * depth - 1.0, oy + zd2 + 4.0, "STEEL")
    side.Rect(-0.5 * depth, oy + 66.95, 0.5 * depth, oy + 75.45, "MACHINED")
    side.GroundLine(-0.5 * depth - 20.0, 0.5 * depth + 20.0, oy)
    side.Text((0.0, oy + hd + 26.0), "20 kg DRAPE OVER C-STAND LEG @ r=250", 2.6)
    side.DimV(oy + 75.45, oy + zd2 - 4.0, 0.5 * depth, 0.5 * depth + 40.0, "8.2 CLEAR")
    side.GroundLine(-0.5 * depth - 20.0, 0.5 * depth + 20.0, 0.0)
    return [front, plan, side]


def DrawCycloramaCove(p: dict) -> list[View]:
    w, hw, r, t = float(p["Width"]), float(p["WallHeight"]), float(p["CoveRadius"]), float(p["Thickness"])
    ret = float(p["ReturnDepth"])
    nbays = max(1, round(w / float(p["BaySpacing"])))
    y_back = -r - t
    y_col = y_back - 48.0
    y_foot = y_col - 390.0

    sec = View("TYPICAL CROSS-SECTION (YZ) — CONSTANT 45 mm SHELL & REAR SHS FRAME", (26, 32, 270, 302))
    prof = [(y_back, 0.0), (y_back, hw), (-r, hw)]
    for k in range(25):
        th = math.pi + 0.5 * math.pi * (k / 24.0)
        prof.append((r * math.cos(th), t + r + r * math.sin(th)))
    prof += [(330.0, t), (600.0, 0.0)]
    sec.Poly(prof, "OUTLINE", True)
    # Column + walers + backing pads + knee brace + anchor plate
    sec.Rect(y_col - 30.0, 0.0, y_col + 30.0, hw - 10.0, "STEEL")
    for zw in (0.52 * hw, hw - 80.0):
        sec.Rect(y_back - 6.0, zw - 30.0, y_back, zw + 30.0, "STEEL")
        sec.Rect(y_back - 6.0, zw - 9.0, y_col, zw + 9.0, "STEEL")
    for zw in (90.0, 0.52 * hw, hw - 80.0):
        sec.Rect(y_col - 15.0, zw - 25.0, y_col + 15.0, zw + 25.0, "STEEL")
    sec.Line((y_col - 28.0, 0.58 * hw), (y_foot, 28.0), "STEEL")
    sec.Rect(y_foot - 35.0, 10.0, y_foot + 35.0, 30.0, "STEEL")
    sec.Rect(y_foot - 70.0, 0.0, y_foot + 70.0, 10.0, "OUTLINE")
    for sy in (-1.0, 1.0):
        sec.Circle((y_foot + sy * 50.0, 14.0), 6.0, "MACHINED")
    z_pipe = hw + 6.0 + 24.4 + 24.15
    y_pipe = y_back + 0.5 * t
    sec.Circle((y_pipe, z_pipe), 24.15, "MACHINED")
    sec.Rect(y_pipe - 22.0, hw, y_pipe + 22.0, hw + 6.0, "STEEL")
    sec.Poly([(y_pipe - 42.0, z_pipe), (y_pipe - 24.4, z_pipe - 24.4), (y_pipe + 24.4, z_pipe - 24.4), (y_pipe + 42.0, z_pipe)],
             "STEEL", False)
    sec.GroundLine(y_foot - 110.0, 680.0, 0.0)
    sec.DimV(0.0, hw, y_back, y_foot - 120.0, f"{hw:.0f}")
    sec.DimV(t, t + r, 0.0, 460.0, f"R{r:.0f}")
    sec.DimH(y_back, 600.0, 0.0, -120.0, f"{600.0 - y_back:.0f} (R+T+600 TOE)")
    sec.Leader((330.0, 0.5 * t), (420.0, 320.0), "1:6 ramp / 45 deck")

    elev = View("REAR ELEVATION — SHS BAYS & TOP PIPE BATTEN", (308, 32, 274, 145))
    elev.Rect(-0.5 * w, 0.0, 0.5 * w, hw, "OUTLINE")
    for i in range(nbays + 1):
        xc = -0.5 * w + w * i / nbays
        elev.Line((xc, 0.0), (xc, hw - 10.0), "STEEL")
        elev.Line((xc, 0.58 * hw), (xc, 28.0), "HIDDEN")
    for zw in (90.0, 0.52 * hw, hw - 80.0):
        elev.Line((-0.5 * w - 20.0, zw), (0.5 * w + 20.0, zw), "STEEL")
    elev.Line((-0.5 * w - 60.0, z_pipe), (0.5 * w + 60.0, z_pipe), "MACHINED")
    elev.DimH(-0.5 * w, 0.5 * w, hw, hw + 160.0, f"{w:.0f} OAW")
    elev.DimH(-0.5 * w, -0.5 * w + w / nbays, 0.0, -120.0, f"{w / nbays:.0f} BAY")

    plan = View("PLAN — MAIN COVE + +X L-RETURN FOOTPRINT", (308, 190, 274, 144))
    plan.Rect(-0.5 * w, y_back, 0.5 * w, -r, "OUTLINE")
    plan.Line((-0.5 * w, 0.0), (0.5 * w, 0.0), "CENTER")
    plan.Rect(-0.5 * w, 0.0, 0.5 * w, 600.0, "HIDDEN")
    plan.Rect(-0.5 * w, y_foot - 90.0, 0.5 * w, y_col + 30.0, "STEEL")
    if ret > 0.0:
        plan.Rect(0.5 * w - t, y_back, 0.5 * w, y_back + ret, "OUTLINE")
        plan.Line((0.5 * w - t - r, -r), (0.5 * w - t - r, y_back + ret), "CENTER")
        plan.Line((0.5 * w - t - r - 600.0, -r), (0.5 * w - t - r - 600.0, y_back + ret), "HIDDEN")
        plan.DimV(y_back, y_back + ret, 0.5 * w, 0.5 * w + 160.0, f"{ret:.0f} RETURN")
    plan.DimH(-0.5 * w, 0.5 * w, y_foot - 90.0, y_foot - 220.0, f"{w:.0f}")
    return [sec, elev, plan]


def DrawAssembledSet(p: dict) -> list[View]:
    sx, sy = float(p["SubjectX"]), float(p["SubjectY"])
    mount_h, oh_z = float(p["MountHeight"]), float(p["OverheadZ"])

    plan = View("LIGHTING & GRIP PLOT — PLAN ON Z=0 SLAB", (26, 32, 360, 302))
    # Cyclorama W=9000, R=1200, T=45, Ret=2400
    w, r, t, ret = 9000.0, 1200.0, 45.0, 2400.0
    yb = -r - t
    plan.Rect(-0.5 * w, yb, 0.5 * w, -r, "OUTLINE")
    plan.Rect(0.5 * w - t, yb, 0.5 * w, yb + ret, "OUTLINE")
    plan.Line((-0.5 * w, 0.0), (0.5 * w, 0.0), "HIDDEN")
    plan.Line((0.5 * w - t - r, -r), (0.5 * w - t - r, yb + ret), "HIDDEN")
    plan.Line((0.5 * w - t - r - 600.0, -r), (0.5 * w - t - r - 600.0, yb + ret), "HIDDEN")
    plan.Rect(-0.5 * w, yb - 528.0, 0.5 * w, yb - 18.0, "STEEL")
    plan.Text((0.0, -620.0), "9.0 m SEAMLESS CYCLORAMA + 2.4 m L-RETURN", 2.8)
    # Overhead bank 6400 x 3600 @ (200, 1150) shown hidden (suspended Z=3250)
    plan.Rect(200.0 - 3200.0, 1150.0 - 1800.0, 200.0 + 3200.0, 1150.0 + 1800.0, "HIDDEN")
    plan.Text((200.0, 1150.0 + 1500.0), "OVERHEAD BANK 6.4 x 3.6 m @ Z=3250 (ABOVE)", 2.4)
    # Dolly track X=1350, Y=2750..5950, camera @ DollyY=-320
    plan.Line((1350.0 - 310.0, 2750.0), (1350.0 - 310.0, 5950.0), "MACHINED")
    plan.Line((1350.0 + 310.0, 2750.0), (1350.0 + 310.0, 5950.0), "MACHINED")
    for k in range(5):
        yy = 2750.0 + 3200.0 * k / 4.0
        plan.Line((1350.0 - 380.0, yy), (1350.0 + 380.0, yy), "STEEL")
    plan.Rect(1350.0 - 380.0, 4030.0 - 330.0, 1350.0 + 380.0, 4030.0 + 330.0, "OUTLINE")
    plan.Line((1350.0, 4030.0), (sx, sy), "CENTER")
    plan.Text((1950.0, 4350.0), "DOLLY + FLUID HEAD + CINE CAM", 2.4, align="start")

    stands = [
        ("KEY: COB + 7in DISH", -2350.0, 1850.0, 440.0),
        ("KICKER: HMI FRESNEL", 2750.0, 1650.0, 440.0),
        ("FILL: OCTABANK", -2450.0, 3550.0, 440.0),
    ]
    for label, x, y, rad in stands:
        plan.Circle((x, y), rad, "CENTER")
        plan.Circle((x, y), 60.0, "STEEL")
        yaw = math.atan2(sx - x, -(sy - y))
        fx, fy = math.sin(yaw), -math.cos(yaw)
        plan.Poly([(x + 180 * fx - 240 * fy, y + 180 * fy + 240 * fx),
                   (x + 460 * fx - 380 * fy, y + 460 * fy + 380 * fx),
                   (x + 460 * fx + 380 * fy, y + 460 * fy - 380 * fx),
                   (x + 180 * fx + 240 * fy, y + 180 * fy - 240 * fx)], "OUTLINE", True)
        plan.Line((x + 460 * fx, y + 460 * fy), (sx, sy), "CENTER")
        plan.Text((x, y - rad - 110.0), label, 2.4)

    for label, x, y, yaw_deg in (("CUTTER C-STAND 18x24", -1150.0, 2550.0, 35.0),
                                 ("SILK C-STAND 24x36", 1850.0, 2350.0, -110.0)):
        plan.Circle((x, y), 400.0, "CENTER")
        plan.Circle((x, y), 36.0, "STEEL")
        a = math.radians(yaw_deg)
        ex, ey = x + 650.0 * math.cos(a), y + 650.0 * math.sin(a)
        plan.Line((x, y), (ex, ey), "OUTLINE")
        tx, ty = -math.sin(a), math.cos(a)
        fx0, fy0 = ex + 28.0 * tx, ey + 28.0 * ty
        plan.Line((fx0 - 300.0 * tx, fy0 - 300.0 * ty), (fx0 + 300.0 * tx, fy0 + 300.0 * ty), "SAFETY")
        plan.Text((x, y - 520.0), label, 2.4)

    for x, y, a in ((-0.9085, 2.6147, 105.0), (2.0268, 2.5268, 135.0), (550.0, 5650.0, 0.0), (-3050.0, 1050.0, 30.0)):
        rad = math.radians(a)
        ux, uy = math.cos(rad), math.sin(rad)
        vx, vy = -uy, ux
        xm, ym = x * 1000.0 if abs(x) < 10.0 else x, y * 1000.0 if abs(y) < 10.0 else y
        plan.Poly([(xm + 274 * ux + 100 * vx, ym + 274 * uy + 100 * vy),
                   (xm - 274 * ux + 100 * vx, ym - 274 * uy + 100 * vy),
                   (xm - 274 * ux - 100 * vx, ym - 274 * uy - 100 * vy),
                   (xm + 274 * ux - 100 * vx, ym + 274 * uy - 100 * vy)], "STEEL", True)

    plan.Circle((sx, sy), 90.0, "SAFETY")
    plan.Line((sx - 140.0, sy), (sx + 140.0, sy), "SAFETY")
    plan.Line((sx, sy - 140.0), (sx, sy + 140.0), "SAFETY")
    plan.Text((sx + 160.0, sy + 60.0), "SUBJECT MARK", 2.4, align="start")
    plan.DimH(-4500.0, 4500.0, yb - 528.0, yb - 780.0, "9000")

    sec = View("STAGE ELEVATION — WORKING HEIGHTS ABOVE Z=0", (396, 32, 186, 302))
    sec.Rect(-4500.0, 0.0, 4500.0, 4200.0, "HIDDEN")
    sec.GroundLine(-4500.0, 4500.0, 0.0)
    sec.Rect(-3000.0, oh_z, 3400.0, oh_z + 520.0, "OUTLINE")
    for x, piv in ((-2350.0, mount_h + 220.0), (2750.0, mount_h + 340.0), (1350.0, 1355.0)):
        sec.Line((x, 0.0), (x, piv), "STEEL")
        sec.Circle((x, piv), 110.0, "SAFETY")
        sec.Line((x, piv), (sx, 1250.0), "CENTER")
    for x, ztop in ((-1150.0, 2100.0 + 1200.0), (1850.0, 2300.0 + 1200.0)):
        sec.Line((x, 0.0), (x, ztop), "MACHINED")
    sec.Circle((sx, 1250.0), 120.0, "SAFETY")
    sec.DimV(0.0, mount_h, -2350.0, -2900.0, "1860 MOUNT")
    sec.DimV(0.0, oh_z, 3400.0, 3900.0, "3250 BANK")
    sec.DimV(0.0, 4200.0, 4500.0, 5000.0, "4200 CYC")
    return [plan, sec]


Builders = {
    "Studio.CobSpotlight": (
        DrawCobSpotlight,
        "CobSpotlight_Monolight",
        [
            "1. All dimensions in millimetres. Local Z=0 is the stand junior-receiver top face; Ø28.4 mm junior pin descends to Z=-50.",
            "2. Optical axis along -Y at zero tilt; positive HeadTiltDeg rotates non-stationary bodies about +X through (0, 0, 220).",
            "3. AutoSpace stationary captions: CobStirrupYoke*, CobTiltMount*, CobRatchetLock*, CobDmxController*, CobYokeHeadCableConnector.",
            "4. Interchangeable front optics: Bare COB / 7 in spun dish / stepped spot Fresnel (20–55°) / honeycomb snoot.",
            "5. Exact BSDF sign audit 100.0%; zero unexplained separate-body mesh penetrations (SolidArcStudioSetExhibit).",
        ],
    ),
    "Studio.CStandGripKit": (
        DrawCStandGripKit,
        "CStand_GripArm_Flag",
        [
            "1. Z=0 under all three Ø44 mm vulcanized rubber feet; spring-steel legs pivot at Zp = 92 / 110 / 128 mm (staggered nesting).",
            "2. Telescoping chrome column Ø32 / Ø25.6 / Ø20.0 mm with shouldered slit pinch collars & 3-wing T-handle knobs at Z=1220 & MidTop.",
            "3. 2.5 in double gobo head: central M6 swivel stud + 3.5 mm friction washer; grip-arm jaw offset 26 mm (never crosses stud).",
            "4. Flag frame Ø7.0 mm horizontal / Ø6.0 mm vertical rails (strict Boolean hierarchy) w/ Ø21.2 mm stud receiver sleeve.",
            "5. Dual-gated FlagVariant control requires GripArmEnabled && FlagEnabled; 18x24 cutter / 24x36 flag / 24x36 BacklitSilk.",
        ],
    ),
    "Studio.Sandbag": (
        DrawSandbag,
        "Saddle_Sandbag_15kg",
        [
            "1. Both plump 1000D Cordura wings rest flat on Z=0; wing crown H = 68 / 86 / 104 / 122 mm for 5 / 10 / 15 / 20 kg shot fill.",
            "2. SaddleLift (0–45 mm) drapes centre web over stand legs while wing soles remain grounded on Z=0.",
            "3. Flat-bottom forged stainless D-ring seats flush on the webbing handle crown; perpendicular YZ spring-gate carabiner interlocks with 0.2 mm clearance.",
            "4. Orange hook-and-loop filler flaps seat on machined-flat pouch pockets; Ø16 mm eyelet grommets open into Ø9 mm filler throats.",
            "5. 20 kg bag with 12 mm lift clears C-stand leg at r=170 mm by 8.2 mm (verified in assembled set exact narrow phase).",
        ],
    ),
    "Studio.CycloramaCove": (
        DrawCycloramaCove,
        "Seamless_Cyclorama_Cove",
        [
            "1. Single closed YZ contour (24-facet concave quarter cove) extruded along X; zero open sheets, constant 45 mm wall & deck.",
            "2. Walking deck at Z=+45 mm; 600 mm front apron terminates in a 270 mm 1:6 entrance ramp flush on studio slab Z=0.",
            "3. Rear 60x40 SHS columns grounded on Z=0; backing pads seat flush on wall back plane (zero shell penetration).",
            "4. 34x20 knee braces land on heel shoes flush on 140x180x10 drilled anchor plates w/ M12 bolts stopping at Z=+0.2 mm.",
            "5. Ø48.3 mm schedule-40 border batten cradled in bored U-saddles; flanking M8 cap bolts enter pre-drilled blind dowel bores.",
        ],
    ),
    "StudioSet.AssembledSoundstage": (
        DrawAssembledSet,
        "Assembled_StudioSet_Plot",
        [
            "1. Every component placed exclusively via STEP AP214 export → read → import → rigid Z-yaw + translation on shared Z=0 slab.",
            "2. Luminaires mate onto roller-stand junior receivers at Z=1860 mm (Ø28.4 mm pin in Ø28.875 mm blind receiver bore).",
            "3. Sandbags draped across C-stand turtle legs at r=170 mm with valley perpendicular to leg axis (zero mesh penetration).",
            "4. Camera dolly straight track 3.2 m along Y at X=1350 mm; optical axis -Y toward subject mark (300, 900, 1250).",
            "5. Verified by SolidArcStudioSetExhibit: body conservation, full-set exact clash audit, >=12 set close-ups, 1920x1200 hero & plan.",
        ],
    ),
}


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
            raise SystemExit("Out-of-date Studio schematics: " + ", ".join(stale) +
                             ". Run python3 Automation/BuildStudioSchematics.py.")
        print(f"All {len(outputs)} Studio schematic files (5 SVG + 5 DXF) match StudioEquipmentSpecs.json.")
        return 0

    OutputRoot.mkdir(parents=True, exist_ok=True)
    for path, content in outputs.items():
        path.write_text(content, encoding="utf-8")
    total_kb = sum(len(c.encode("utf-8")) for c in outputs.values()) / 1024.0
    print(f"Generated {len(outputs)} schematics (5 A2 SVG + 5 1:1 mm DXF R12) in {OutputRoot.relative_to(RepositoryRoot)} ({total_kb:.1f} KB).")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate dimensioned SVG + 1:1 DXF R12 schematics for SolidArc Studio.* generators & set.")
    parser.add_argument("--check", action="store_true", help="Verify generated drawings match specs without writing.")
    raise SystemExit(BuildAll(parser.parse_args().check))
