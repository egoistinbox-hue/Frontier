"""SolidArc parametric CAD design: Sopwith Camel F.1 WW1 Biplane Scout (5.7 m long, 8.5 m span)."""

from __future__ import annotations

import math
import aero_cad as C
from aero_cad import G, Assembly, TaggedPart, from_frontier, lerp

STATIONS = [
    {'u': 0.00, 'z': -2.86, 'cy': 0.88, 'rx': 0.04, 'ryTop': 0.24, 'ryBot': 0.16, 'boxy': 0.85},
    {'u': 0.24, 'z': -1.48, 'cy': 0.84, 'rx': 0.26, 'ryTop': 0.32, 'ryBot': 0.28, 'boxy': 0.72},
    {'u': 0.56, 'z': 0.34,  'cy': 0.82, 'rx': 0.42, 'ryTop': 0.46, 'ryBot': 0.38, 'boxy': 0.58},
    {'u': 0.74, 'z': 1.38,  'cy': 0.84, 'rx': 0.46, 'ryTop': 0.52, 'ryBot': 0.42, 'boxy': 0.35},
    {'u': 0.86, 'z': 2.06,  'cy': 0.84, 'rx': 0.50, 'ryTop': 0.50, 'ryBot': 0.48, 'boxy': 0.06},
]


def build(include_detached: bool = False) -> TaggedPart:
    part = TaggedPart(
        'SopwithCamel',
        'Sopwith Camel F.1 — WW1 Fighter Biplane',
        'Single-seat WW1 rotary-engine scout · 5.7 m long, 8.5 m span · box-to-round doped-linen '
        'fuselage with varnished mahogany cheeks, spun aluminum Clerget 9B 9-cylinder rotary cowling, '
        '2-blade laminated mahogany propeller with brass hub & copper tip sheathing, twin synchronized '
        'Vickers .303 guns, flat padded leather cockpit coaming, flat upper wing & 5° dihedral lower wing '
        'with cleaved ailerons, streamlined spruce struts with steel ferrules, crossed rigging wires, '
        'rounded Sopwith tail with cleaved rudder/elevators, and V-strut conical-disc undercarriage.',
    )
    part.Parameter('Rudder.Deflect', 8.0, -30.0, 30.0, 'Rudder deflection in degrees')

    ev = C.FuselageEval(STATIONS)

    with part.group('Body', crease=38.0):
        ev.add_loft(part, 'Hull.Main', 'olive', [lerp(0.0, 0.86, i / 28) for i in range(29)], half_steps=20)
        for side in (-1, 1):
            ev.add_surface_patch(part, f'Hull.LinenBelly{side:+d}', 'linen', 0.02, 0.625, 0.02, 0.42, nu=20, nv=14, thickness=0.012, side=side)
            ev.add_surface_patch(part, f'Hull.MahoganyCheek{side:+d}', 'mahogany', 0.62, 0.855, 0.14, 0.80, nu=14, nv=16, thickness=0.018, side=side)
            ev.add_surface_patch(part, f'Hull.AluCowlTop{side:+d}', 'polished', 0.74, 0.855, 0.78, 1.0, nu=10, nv=8, thickness=0.022, side=side)
            C.add_fuselage_roundel(part, f'Roundel.Hull{side:+d}', ev, -0.78, 0.84, side, 0.25)

        # Clerget 9B 9-cylinder rotary engine + spun aluminum cowling + brass retaining strap + mahogany prop
        with part.group('Body', crease=48.0):
            C.add_radial_engine(
                part, 'Engine.Clerget', from_frontier(0.0, 0.84, 2.86),
                0.52, 0.84, 9, 'polished', 'polished', cowl_flaps=False, scoops=False, segs=52,
            )
            part.Cylinder('Engine.CowlStrap', 'brass',
                          G.FrameAt(from_frontier(0.0, 0.84, 2.06), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)),
                          0.506, 0.048, Inner=0.494, Segments=52)
            C.add_cad_propeller(
                part, 'Prop', from_frontier(0.0, 0.84, 2.94),
                1.32, 2, 'mahogany', 'polished', 'copper',
                style='ww1', spinner_r=0.15, chord_mul=0.188, yaw_offset=0.55,
            )

        # Twin synchronized Vickers .303 machine guns with corrugated cooling-jacket rings,
        # conical flash-hiders, breeches & central brass Aldis tubular optical gunsight!
        for side in (-1, 1):
            gx, gy, gz = 1.92, side * 0.135, 1.38
            gf = G.FrameAt((gx - 0.48, gy, gz), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
            part.Cylinder(f'Gun.Jacket{side:+d}', 'gunmetal', gf, 0.050, 0.96, Segments=18)
            for ri in range(6):
                part.Cylinder(f'Gun.Flute{side:+d}_{ri}', 'dull', gf, 0.057, 0.14 + ri * 0.14,
                              Start=0.10 + ri * 0.14, Inner=0.048, Segments=18)
            part.Cylinder(f'Gun.Muzzle{side:+d}', 'polished', gf, 0.026, 1.08, Start=0.96, Inner=0.015, Segments=14)
            part.Cylinder(f'Gun.Booster{side:+d}', 'brass', gf, 0.036, 1.02, Start=0.97, Inner=0.026, Segments=14)
            part.Block(f'Gun.Breech{side:+d}', 'gunmetal',
                       G.FrameAt((gx - 0.56, gy, gz - 0.01), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)),
                       0.12, 0.14, 0.18, Round=0.018)
        # Brass Aldis telescopic gunsight tube mounted on twin stanchions between the Vickers guns
        part.Pipe('Gun.AldisSight', 'brass', [(1.30, 0.0, 1.44), (2.18, 0.0, 1.44)], 0.020, Segments=12)
        for sx_a in (1.52, 1.94):
            part.Pipe(f'Gun.AldisPost{int(sx_a*100)}', 'brass', [(sx_a, 0.0, 1.32), (sx_a, 0.0, 1.44)], 0.008, Segments=8)

        # Open cockpit: flat dark recess + plump horizontal padded leather torus coaming + framed Triplex windscreen
        cock_f = G.FrameAt(from_frontier(0.0, 1.24, 0.56), (0.0, 0.0, 1.0), (1.0, 0.0, 0.0))
        part.Cylinder('Cockpit.Well', 'void', cock_f, 0.34, 0.12, Segments=28)
        part.Revolve('Cockpit.Coaming', 'leather',
                     G.FrameAt(from_frontier(0.0, 1.33, 0.56), (0.0, 0.0, 1.0), (1.0, 0.0, 0.0)),
                     C.ccw_lathe(Assembly.TorusProfile(0.34, 0.052, 0.0, 14)), Segments=32)
        # Leather-padded cockpit headrest bump fairing
        C.add_teardrop_fairing(part, 'Cockpit.Headrest', 'leather',
                               from_frontier(0.0, 1.35, 0.18), 0.36, 0.11, 0.09, segs=18, n_stations=10)
        wf = G.FrameAt(from_frontier(0.0, 1.46, 0.88), G.Normalize((0.86, 0.0, 0.50)), (0.0, 1.0, 0.0))
        part.Profile('Cockpit.WindFrame', 'brass', wf,
                     G.EnsureCounterClockwise(Assembly.RoundedRectangle(0.34, 0.20, 0.04)), 0.022,
                     Inner=G.EnsureCounterClockwise(Assembly.RoundedRectangle(0.28, 0.14, 0.025)), ArcSegments=4)
        part.Profile('Cockpit.Windscreen', 'cockpitTint', wf,
                     G.EnsureCounterClockwise(Assembly.RoundedRectangle(0.28, 0.14, 0.025)), 0.012, Start=0.004, ArcSegments=4)

        # Flat upper wing + 5° dihedral lower wing with cleaved ailerons
        for side in (-1, 1):
            snap_u = 1.0 if (not include_detached or side == 1) else 0.72
            snap_l = 1.0 if (not include_detached or side == 1) else 0.68
            droop_u = 0.0 if (not include_detached or side == 1) else -0.26
            _ru, ust, ufr, _eu = C.add_cleaved_wing(
                part, f'WingUp.{side:+d}', from_frontier(0.0, 2.04, 1.48),
                side, 4.26, 1.38, 1.34, 0.0, 0.0, 0.082, 'olive',
                camber=0.048, droop_z=droop_u, steps=18, rounded_tip=True,
                aileron={'in': 0.62, 'out': 0.94, 'hinge': 0.72, 'deflect': -6.0 if side == 1 else 6.0},
                twist_root=0.0, twist_tip=0.0, snap_frac=snap_u, rib_mat='wood', root_bury=0.06,
            )
            _rl, lst, lfr, _el = C.add_cleaved_wing(
                part, f'WingLo.{side:+d}', from_frontier(side * 0.42, 0.56, 1.12),
                side, 3.84, 1.36, 1.32, 0.0, 0.36, 0.082, 'linen',
                camber=0.048, droop_z=0.0, steps=18, rounded_tip=True,
                aileron={'in': 0.58, 'out': 0.94, 'hinge': 0.72, 'deflect': -6.0 if side == 1 else 6.0},
                twist_root=0.0, twist_tip=0.0, snap_frac=snap_l, rib_mat='wood', root_bury=0.14,
            )
            if side == 1:
                C.add_wing_roundel(part, 'Roundel.WingPort', ufr, ust, side, 3.12, 0.46, 0.56, camber=0.048, steps=18)

            # Interplane spruce struts + steel socket ferrules + crossed rigging wires
            for sx in ([1.92, 3.42] if snap_l > 0.9 else [1.92]):
                ly = side * sx
                fl = (sx - 0.42) / 3.84
                fu = sx / 4.26
                zl = 0.56 + 0.36 * fl
                zu = 2.04 + droop_u * fu * fu
                for di, dx in enumerate((0.24, -0.34)):
                    p_lo = (1.12 + dx, ly, zl)
                    p_hi = (1.48 + dx, ly, zu)
                    part.Pipe(f'Strut.{side:+d}_{int(sx*100)}_{di}', 'mahogany', [p_lo, p_hi], 0.025, Segments=10)
                    part.Pipe(f'CuffLo.{side:+d}_{int(sx*100)}_{di}', 'gunmetal', [p_lo, (p_lo[0] + 0.015, ly, zl + 0.08)], 0.034, Segments=10)
                    part.Pipe(f'CuffHi.{side:+d}_{int(sx*100)}_{di}', 'gunmetal', [p_hi, (p_hi[0] - 0.015, ly, zu - 0.08)], 0.034, Segments=10)
                in_y = side * (sx - 1.45)
                part.Pipe(f'WireA.{side:+d}_{int(sx*100)}', 'gunmetal', [(1.54, ly, zu - 0.03), (1.18, in_y, 0.62)], 0.007, Segments=6)
                part.Pipe(f'WireB.{side:+d}_{int(sx*100)}', 'gunmetal', [(1.18, ly, zl + 0.04), (1.54, in_y, 2.00)], 0.007, Segments=6)
            # Cabane struts + steel socket ferrules + crossed forward cabane bracing wires
            for ci, (p_b, p_t) in enumerate((
                (from_frontier(side * 0.36, 1.24, 1.82), from_frontier(side * 0.46, 2.02, 1.86)),
                (from_frontier(side * 0.36, 1.24, 1.06), from_frontier(side * 0.46, 2.02, 1.18)),
            )):
                part.Pipe(f'Cabane.{side:+d}_{ci}', 'mahogany', [p_b, p_t], 0.022, Segments=8)
                part.Pipe(f'CabCuffHi.{side:+d}_{ci}', 'gunmetal', [p_t, (p_t[0], p_t[1], p_t[2] - 0.07)], 0.030, Segments=8)

        # Rounded Sopwith tailplane + cleaved elevators + vertical fin + cleaved rudder + ash tail skid
        for side in (-1, 1):
            C.add_cleaved_wing(
                part, f'Tail.HStab{side:+d}', from_frontier(side * 0.04, 0.94, -2.55),
                side, 1.28, 0.92, 0.72, -0.18, 0.0, 0.055, 'olive',
                camber=0.0, steps=14, rounded_tip=True,
                elevator={'in': 0.08, 'out': 0.92, 'hinge': 0.56, 'deflect': 8.0},
                twist_root=0.0, twist_tip=0.0, root_bury=0.06,
            )
        C.add_cleaved_tailfin(
            part, 'Tail.VStab', from_frontier(0.0, 1.00, -2.52),
            1.00, 0.96, 0.56, -0.22, 'linen',
            thick_ratio=0.06, dorsal_fillet=True, rounded_tip=True, beacon=False,
            rudder_frac=0.52, rudder_angle_deg=8.0, actuators=1, root_bury=0.06,
        )
        part.Pipe('Tail.Skid', 'mahogany', [from_frontier(0.0, 0.74, -2.55), from_frontier(0.0, 0.16, -2.88)], 0.022, Segments=8)

        # V-strut cross-axle undercarriage with conical doped-linen wheel discs & bungee drums
        wz_l = 0.02 if include_detached else 0.14
        part.Pipe('Gear.Axle', 'gunmetal', [from_frontier(-0.78, 0.14, 1.78), from_frontier(0.76, wz_l, 1.74)], 0.022, Segments=10)
        part.Pipe('Gear.Spreader', 'dull', [from_frontier(-0.70, 0.16, 1.84), from_frontier(0.68, wz_l + 0.02, 1.80)], 0.013, Segments=8)
        part.Pipe('Gear.WireA', 'gunmetal', [from_frontier(0.44, 0.56, 2.08), from_frontier(-0.66, 0.14, 1.78)], 0.007, Segments=6)
        part.Pipe('Gear.WireB', 'gunmetal', [from_frontier(-0.44, 0.56, 2.08), from_frontier(0.66, wz_l, 1.74)], 0.007, Segments=6)
        for side in (-1, 1):
            wy = wz_l if side == 1 else 0.14
            part.Pipe(f'Gear.StrutF{side:+d}', 'mahogany', [from_frontier(side * 0.44, 0.56, 2.08), from_frontier(side * 0.66, wy, 1.76)], 0.022, Segments=10)
            part.Pipe(f'Gear.StrutA{side:+d}', 'mahogany', [from_frontier(side * 0.44, 0.56, 1.28), from_frontier(side * 0.66, wy, 1.76)], 0.022, Segments=10)
            C.add_cad_wheel(part, f'Gear.Wheel{side:+d}', from_frontier(side * 0.74, wy, 1.76),
                            (0.0, 1.0, 0.0), 0.33, 0.125, 'tire', 'polished', ww1_disc_mat='olive', segs=32)

    return part
