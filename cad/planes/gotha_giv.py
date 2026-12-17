"""SolidArc parametric CAD design: Gotha G.IV / O/400 WW1 Heavy Biplane Bomber (12.2 m long, 23.4 m span)."""

from __future__ import annotations

import math
import aero_cad as C
from aero_cad import G, Air, Assembly, TaggedPart, clamp, from_frontier, lerp

STATIONS = [
    {'u': 0.00, 'z': -6.10, 'cy': 1.56, 'rx': 0.24, 'ryTop': 0.34, 'ryBot': 0.26, 'boxy': 0.85},
    {'u': 0.30, 'z': -2.44, 'cy': 1.54, 'rx': 0.62, 'ryTop': 0.64, 'ryBot': 0.56, 'boxy': 0.78},
    {'u': 0.62, 'z': 1.46,  'cy': 1.56, 'rx': 0.86, 'ryTop': 0.86, 'ryBot': 0.76, 'boxy': 0.72},
    {'u': 0.88, 'z': 4.64,  'cy': 1.58, 'rx': 0.82, 'ryTop': 0.82, 'ryBot': 0.74, 'boxy': 0.68},
    {'u': 0.96, 'z': 5.62,  'cy': 1.58, 'rx': 0.56, 'ryTop': 0.54, 'ryBot': 0.54, 'boxy': 0.38},
    {'u': 1.00, 'z': 6.10,  'cy': 1.58, 'rx': 0.14, 'ryTop': 0.14, 'ryBot': 0.14, 'boxy': 0.10},
]


def _add_mercedes_nacelle(part: TaggedPart, side: int):
    """Streamlined tapered Mercedes D.IVa inline engine nacelle (replaces boxy slabs!)."""
    ey = side * 2.95
    ez = 2.18
    ex_aft = 0.50
    length = 3.32
    nf = G.FrameAt((ex_aft, ey, ez), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    prof = [
        (0.00, 0.10, 0.12),
        (0.20, 0.34, 0.44),
        (0.45, 0.44, 0.56),
        (0.72, 0.44, 0.56),
        (0.92, 0.40, 0.50),
        (1.00, 0.36, 0.45),
    ]
    secs = []
    for t, ry, rz in prof:
        pts = Air.Oval(ry, rz, 0.0, 32, Power=2.35, Crown=0.95, Keel=1.05)
        secs.append((G.EnsureCounterClockwise(G.PolygonLoop(pts)), t * length))
    part.Loft(f'Engine.Body{side:+d}', 'dull', nf, secs, MatchVertices=True)

    # Recessed framed copper honeycomb front radiator fitted strictly INSIDE the exact nose contour!
    rf = G.FrameAt((ex_aft + length - 0.02, ey, ez), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    o_l = G.EnsureCounterClockwise(G.PolygonLoop(Air.Oval(0.36, 0.45, 0.0, 28, Power=2.5, Crown=0.95, Keel=1.05)))
    i_l = G.EnsureCounterClockwise(G.PolygonLoop(Air.Oval(0.30, 0.38, 0.0, 28, Power=2.5, Crown=0.95, Keel=1.05)))
    part.Profile(f'Engine.RadBezel{side:+d}', 'seam', rf, o_l, 0.08, Inner=i_l)
    part.Profile(f'Engine.RadCore{side:+d}', 'copper', rf, i_l, 0.05)

    # Sleek tapered streamlined inline-6 valve-cover fairing blending cleanly into the upper cowling!
    C.add_teardrop_fairing(part, f'Engine.ValveFairing{side:+d}', 'gunmetal',
                           (ex_aft + length * 0.62, ey, ez + 0.52), 1.85, 0.13, 0.14, segs=20, n_stations=10, keel=0.45)

    # Graceful swept cylindrical exhaust manifold pipe staying cleanly alongside nacelle flank!
    part.Pipe(f'Engine.Exhaust{side:+d}', 'exhaust',
              [(ex_aft + length * 0.80, ey + side * 0.14, ez + 0.48),
               (ex_aft + length * 0.42, ey + side * 0.38, ez + 0.44),
               (ex_aft + length * 0.04, ey + side * 0.44, ez + 0.38)],
              0.048, Segments=12)

    # 2-blade laminated mahogany WW1 propeller with brass hub & copper tip sheathing
    C.add_cad_propeller(
        part, f'Prop.{side:+d}', (ex_aft + length + 0.06, ey, ez + 0.06),
        1.68, 2, 'mahogany', 'polished', 'copper',
        style='ww1', spinner_r=0.18, chord_mul=0.182, yaw_offset=0.38 if side == 1 else 1.12,
    )


def build(include_detached: bool = False) -> TaggedPart:
    part = TaggedPart(
        'GothaGIV',
        'Gotha G.IV — WW1 Heavy Biplane Bomber',
        'Twin-engine WW1 double-bay biplane bomber · 12.2 m long, 23.4 m span · plywood & doped-linen '
        'fuselage with nose gunner pulpit, pilot cockpit, and dorsal turret fitted with flat brass Scarff '
        'rings and Lewis pan-mag machine guns, twin streamlined Mercedes D.IVa inline engine nacelles '
        'with recessed copper radiators & swept exhaust pipes, double-bay cleaved biplane wings, '
        'streamlined spruce struts & bracing wires, biplane tailplane with cleaved elevators, twin '
        'vertical fins with cleaved rudders, and quad conical-disc main undercarriage.',
    )
    part.Parameter('Rudder.Deflect', 6.0, -28.0, 28.0, 'Twin rudder deflection in degrees')

    ev = C.FuselageEval(STATIONS)

    with part.group('Body', crease=38.0):
        ev.add_loft(part, 'Hull.Main', 'linen', [lerp(0.0, 0.998, i / 30) for i in range(31)], half_steps=20)
        for side in (-1, 1):
            ev.add_surface_patch(part, f'Hull.Belly{side:+d}', 'linenDark', 0.02, 0.785, 0.02, 0.42, nu=24, nv=14, thickness=0.014, side=side)
            ev.add_surface_patch(part, f'Hull.MahoganyNose{side:+d}', 'mahogany', 0.78, 0.96, 0.14, 0.80, nu=16, nv=16, thickness=0.020, side=side)

        # Open nose gunner, pilot, & dorsal gunner cockpits seated flush on upper fuselage decking
        for ci, (gx, gz) in enumerate(((4.75, 2.28), (1.95, 2.32), (-0.45, 2.24))):
            cf = G.FrameAt((gx, 0.0, gz), (0.0, 0.0, 1.0), (1.0, 0.0, 0.0))
            part.Cylinder(f'Cockpit.Well{ci}', 'void', cf, 0.46, 0.14, Segments=28)
            mat_r = 'leather' if ci == 1 else 'brass'
            part.Revolve(f'Cockpit.Ring{ci}', mat_r,
                         G.FrameAt((gx, 0.0, gz + 0.09), (0.0, 0.0, 1.0), (1.0, 0.0, 0.0)),
                         C.ccw_lathe(Assembly.TorusProfile(0.46, 0.048, 0.0, 14)), Segments=32)
            if ci != 1:
                fwd = 1.0 if ci == 0 else -1.0
                part.Pipe(f'Cockpit.Gun{ci}', 'gunmetal',
                          [(gx - fwd * 0.18, 0.08, gz + 0.28), (gx + fwd * 0.72, 0.14, gz + 0.30)], 0.042, Segments=10)
                part.Cylinder(f'Cockpit.Mag{ci}', 'gunmetal',
                              G.FrameAt((gx + fwd * 0.12, 0.10, gz + 0.34), (0.0, 0.0, 1.0), (1.0, 0.0, 0.0)),
                              0.15, 0.075, Segments=18)

        # Massive 23.4 m double-bay biplane wings + Mercedes nacelles + struts + rigging + twin-wheel gear
        for side in (-1, 1):
            droop = 0.0 if not include_detached else (-0.42 if side == -1 else -0.16)
            snap_u = 1.0 if not include_detached else (0.78 if side == -1 else 0.92)
            snap_l = 1.0 if not include_detached else (0.74 if side == -1 else 0.90)
            _ru, ust, ufr, _eu = C.add_cleaved_wing(
                part, f'WingUp.{side:+d}', from_frontier(0.0, 3.56, 2.05),
                side, 11.6, 2.38, 2.08, -0.35, 0.05, 0.092, 'olive',
                camber=0.045, droop_z=droop, steps=18, rounded_tip=True,
                aileron={'in': 0.66, 'out': 0.94, 'hinge': 0.72, 'deflect': -5.0 if side == 1 else 5.0},
                twist_root=0.0, twist_tip=0.0, snap_frac=snap_u, rib_mat='wood', root_bury=0.10,
            )
            _rl, lst, lfr, _el = C.add_cleaved_wing(
                part, f'WingLo.{side:+d}', from_frontier(side * 0.78, 1.06, 1.85),
                side, 10.6, 2.38, 2.08, -0.35, 0.22, 0.092, 'linen',
                camber=0.045, droop_z=droop, steps=18, rounded_tip=True,
                twist_root=0.0, twist_tip=0.0, snap_frac=snap_l, rib_mat='wood', root_bury=0.22,
            )
            if side == 1:
                C.add_wing_roundel(part, 'Roundel.WingPort', ufr, ust, side, 7.2, 0.44, 0.98, camber=0.045, steps=18)

            _add_mercedes_nacelle(part, side)

            def wing_xz(y_abs: float, upper: bool):
                f = clamp((y_abs - (0.0 if upper else 0.78)) / (11.6 if upper else 10.6), 0.0, 1.0)
                return (2.05 if upper else 1.85) - 0.35 * f, (3.56 if upper else 1.06) + (0.05 if upper else 0.22) * f + droop * f * f

            # Nacelle cradle struts strictly seated between lower & upper wings
            ey = side * 2.95
            for si, (dy, dx) in enumerate(((-0.36, -0.65), (-0.36, 0.65), (0.36, -0.65), (0.36, 0.65))):
                xl, zl = wing_xz(abs(ey + dy), False)
                xh, zh = wing_xz(abs(ey + dy), True)
                part.Pipe(f'NacStrut.{side:+d}_{si}', 'mahogany', [(xl + dx, ey + dy, zl), (xh + dx, ey + dy, zh)], 0.040, Segments=10)

            # Outer double-bay spruce struts & crossed rigging anchored to exact drooped wing elevations
            for sx in (5.85, 8.65):
                if sx > (10.6 * snap_l + 0.55):
                    continue
                ly = side * sx
                xl, zl = wing_xz(sx, False)
                xh, zh = wing_xz(sx, True)
                for di, dx in enumerate((0.35, -0.45)):
                    part.Pipe(f'Strut.{side:+d}_{int(sx*100)}_{di}', 'mahogany', [(xl + dx, ly, zl), (xh + dx, ly, zh)], 0.040, Segments=10)
                ix, iz = wing_xz(sx - 2.6, False)
                part.Pipe(f'Wire.{side:+d}_{int(sx*100)}', 'gunmetal', [(xh, ly, zh - 0.04), (ix, side * (sx - 2.6), iz + 0.04)], 0.010, Segments=6)

            # Twin-wheel undercarriage directly beneath each nacelle
            part.Pipe(f'Gear.Axle{side:+d}', 'gunmetal', [(2.15, ey - 0.56, 0.08), (2.15, ey + 0.56, 0.08)], 0.034, Segments=10)
            for wi, dy in enumerate((-0.46, 0.46)):
                xl, zl = wing_xz(abs(ey + dy * 0.6), False)
                part.Pipe(f'Gear.StrutF{side:+d}_{wi}', 'mahogany', [(xl + 0.72, ey + dy * 0.6, zl), (2.15, ey + dy, 0.08)], 0.034, Segments=10)
                part.Pipe(f'Gear.StrutA{side:+d}_{wi}', 'mahogany', [(xl - 0.35, ey + dy * 0.6, zl), (2.15, ey + dy, 0.08)], 0.034, Segments=10)
                C.add_cad_wheel(part, f'Gear.Wheel{side:+d}_{wi}', (2.15, ey + dy, 0.08),
                                (0.0, 1.0, 0.0), 0.45, 0.17, 'tire', 'polished', ww1_disc_mat='olive', segs=32)

            # Box-kite biplane tailplane + cleaved elevators + twin vertical fins + cleaved rudders
            for ti, tz in enumerate((1.56, 3.02)):
                C.add_cleaved_wing(
                    part, f'Tail.HStab{side:+d}_{ti}', from_frontier(0.0, tz, -5.65),
                    side, 2.55, 1.28, 1.12, -0.10, 0.0, 0.065, 'olive' if tz > 2.0 else 'linen',
                    camber=0.0, steps=14, rounded_tip=True,
                    elevator={'in': 0.08, 'out': 0.92, 'hinge': 0.62, 'deflect': 6.0},
                    twist_root=0.0, twist_tip=0.0, root_bury=0.08,
                )
            C.add_cleaved_tailfin(
                part, f'Tail.VStab{side:+d}', from_frontier(side * 1.72, 1.48, -5.58),
                2.08, 1.42, 1.12, -0.18, 'linen',
                thick_ratio=0.065, dorsal_fillet=True, rounded_tip=True, beacon=False,
                rudder_frac=0.42, rudder_angle_deg=6.0, actuators=1, root_bury=0.08,
            )

    return part
