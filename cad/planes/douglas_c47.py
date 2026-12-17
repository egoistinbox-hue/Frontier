"""SolidArc parametric CAD design: Douglas C-47 Skytrain / DC-3 (19.66 m long, 29.11 m span)."""

from __future__ import annotations

import aero_cad as C
from aero_cad import G, TaggedPart, from_frontier, lerp

STATIONS = [
    {'u': 0.00,  'z': -9.83, 'cy': 1.62, 'rx': 0.14, 'ryTop': 0.42, 'ryBot': 0.30},
    {'u': 0.16,  'z': -6.68, 'cy': 1.60, 'rx': 0.68, 'ryTop': 0.96, 'ryBot': 0.72},
    {'u': 0.36,  'z': -2.75, 'cy': 1.62, 'rx': 1.16, 'ryTop': 1.44, 'ryBot': 1.22},
    {'u': 0.72,  'z': 4.32,  'cy': 1.62, 'rx': 1.26, 'ryTop': 1.52, 'ryBot': 1.28, 'shoulder': 0.04},
    {'u': 0.80,  'z': 5.90,  'cy': 1.58, 'rx': 1.22, 'ryTop': 1.46, 'ryBot': 1.24},
    {'u': 0.855, 'z': 6.98,  'cy': 1.50, 'rx': 1.10, 'ryTop': 1.18, 'ryBot': 1.16},
    {'u': 0.905, 'z': 7.96,  'cy': 1.38, 'rx': 0.94, 'ryTop': 0.78, 'ryBot': 0.98},
    {'u': 0.948, 'z': 8.80,  'cy': 1.33, 'rx': 0.78, 'ryTop': 0.70, 'ryBot': 0.78},
    {'u': 0.978, 'z': 9.40,  'cy': 1.31, 'rx': 0.52, 'ryTop': 0.48, 'ryBot': 0.52},
    {'u': 0.994, 'z': 9.71,  'cy': 1.30, 'rx': 0.26, 'ryTop': 0.24, 'ryBot': 0.26},
    {'u': 1.00,  'z': 9.83,  'cy': 1.30, 'rx': 0.02, 'ryTop': 0.02, 'ryBot': 0.02},
]


def build(include_detached: bool = False) -> TaggedPart:
    part = TaggedPart(
        'DouglasC47',
        'Douglas C-47 Skytrain — WW2 Transport',
        'Twin-radial WW2 military transport · 19.66 m long, 29.11 m span · strongly-swept '
        'cleaved wings with pneumatic de-icer boots, twin 14-cylinder Pratt & Whitney R-1830 Twin Wasp '
        'radials in NACA cowls with scalloped cowl flaps, 3-blade Hamilton Standard Hydromatic props, '
        'dual-oleo twin-fork main gear, dorsal astrodome, and rounded vertical fin with cleaved rudder.',
    )
    part.Parameter('Flap.Deflect', 22.0, 0.0, 45.0, 'Split flap deflection in degrees')
    part.Parameter('Rudder.Deflect', 7.0, -25.0, 25.0, 'Rudder deflection in degrees')

    ev = C.FuselageEval(STATIONS)

    with part.group('Hull', crease=44.0):
        ev.add_loft(part, 'Hull.Barrel', 'skinA', [lerp(0.0, 0.998, i / 44) for i in range(45)], half_steps=20)
        ev.add_surface_patch(part, 'Hull.AntiGlare', 'interior', 0.895, 0.958, 0.72, 1.0, nu=18, nv=14, thickness=0.024, side=0)

    with part.group('Airframe', crease=44.0):
        # Smooth dorsal glass astrodome + turned aluminum collar
        ad_f = G.FrameAt(from_frontier(0.0, 3.04, 5.15), (0.0, 0.0, 1.0), (1.0, 0.0, 0.0))
        part.Cylinder('Airframe.AstrodomeCollar', 'polished', ad_f, 0.40, 0.09, Segments=32)
        dome = [(0.0, 0.07)] + [(max(0.0, 0.32 * math.cos(a)), 0.07 + 0.24 * math.sin(a)) for a in [i * math.pi * 0.5 / 10 for i in range(11)]]
        part.Revolve('Airframe.AstrodomeGlass', 'glass', ad_f, C.ccw_lathe(dome), Segments=32)

        # Chin ADF/pitot mast + pitots + VHF + beacon
        part.Pipe('Airframe.ChinADF', 'polished',
                  [from_frontier(0.28, 0.58, 8.15), from_frontier(0.28, 0.02, 8.05), from_frontier(0.28, 0.02, 7.70)],
                  0.026, Segments=10)
        for side in (-1, 1):
            C.add_pitot(part, f'Airframe.Pitot{side:+d}', ev.pt_sa(0.90, 0.44, side), side, 0.88)
        for u in (0.76, 0.30):
            C.add_vhf_antenna(part, f'Airframe.VHF_{int(u * 100)}', ev.pt_sa(u, 1.0, 1), height=0.30, chord=0.26, mat='skinA')
        C.add_beacon(part, 'Airframe.BeaconTop', ev.pt_sa(0.70, 1.0, 1), radius=0.068)

        # Smooth polished Karman belly wing-root fairing (strictly below cabin floor & clear of tunnel!)
        C.add_teardrop_fairing(part, 'Airframe.Karman', 'belly',
                               from_frontier(0.0, 0.42, 1.45), 5.0, 1.48, 0.36, segs=36, n_stations=16, power=2.2)

        # Strongly-swept low DC-3 wings + 14-cyl R-1830 Twin Wasp radials + 3-blade Hydromatic props + twin-fork main gear
        for side in (-1, 1):
            snap = 1.0 if (not include_detached or side == -1) else 0.76
            droop = 0.0 if not include_detached else (-0.35 if side == 1 else -0.10)
            wmat = 'skinA' if side == 1 else 'skinB'
            C.add_cleaved_wing(
                part, f'Wing.{side:+d}', from_frontier(side * 1.12, 0.96, 1.55),
                side, 13.4, 4.35, 1.58, -2.45, 1.48, 0.145, wmat,
                camber=0.028, droop_z=droop, steps=18, rounded_tip=True,
                le_mat='deice', le_frac=0.12, le_span=(0.24, 0.95),
                flaps=[{'in': 0.04, 'out': 0.50, 'hinge': 0.75, 'deflect': 22.0}],
                aileron={'in': 0.54, 'out': 0.94, 'hinge': 0.74, 'deflect': -5.0 if side == 1 else 5.0},
                snap_frac=snap, root_bury=0.35,
            )
            ex = side * 3.05
            C.add_radial_engine(
                part, f'Engine.{side:+d}', from_frontier(ex, 1.12, 5.95),
                0.76, 3.65, 14, 'skinA', 'belly',
                cowl_flaps=True, scoops=True, belly_mat='belly', segs=44,
            )
            C.add_cad_propeller(
                part, f'Prop.{side:+d}', from_frontier(ex, 1.12, 6.20),
                2.00, 3, 'prop', 'polished', 'propTip',
                style='hydromatic', spinner_r=0.28, spinner_len=0.56, chord_mul=0.184,
                yaw_offset=0.32 if side == 1 else 0.88,
            )
            C.add_cad_landing_gear(
                part, f'MainGear.{side:+d}', from_frontier(ex, 0.68, 2.75),
                1.06, 0.56, 0.32, 1, 'belly', 'tire', 'aluBare',
                (0.35 if include_detached else 0.0, 0.0, side * (0.10 if include_detached else 0.0)),
                twin_fork=True,
            )

        # Tailwheel
        C.add_cad_landing_gear(
            part, 'TailGear', from_frontier(0.0, 1.26, -8.35),
            0.48, 0.20, 0.12, 1, 'dull', 'tire', 'aluBare', (-0.14, 0.0, 0.0),
        )

        # Rounded DC-3 vertical fin (clean intact tip — NO protruding stubs!) + cleaved rudder + horizontal stabs
        C.add_cleaved_tailfin(
            part, 'Tail.VStab', from_frontier(0.0, 2.02, -7.45),
            3.35, 3.35, 1.28, -0.88, 'skinA',
            thick_ratio=0.095, dorsal_fillet=True, rounded_tip=True, beacon=True,
            le_mat='deice', le_frac=0.12, rudder_frac=0.30, rudder_angle_deg=7.0,
            actuators=2, root_bury=0.20,
        )
        for side in (-1, 1):
            C.add_cleaved_wing(
                part, f'Tail.HStab{side:+d}', from_frontier(side * 0.28, 1.85, -8.15),
                side, 4.55, 1.88, 0.84, -0.78, 0.0, 0.090, 'skinA',
                camber=0.0, steps=14, rounded_tip=True,
                le_mat='deice', le_frac=0.12,
                elevator={'in': 0.06, 'out': 0.92, 'hinge': 0.66, 'deflect': 5.0},
                twist_root=0.0, twist_tip=0.0, root_bury=0.18,
            )

    return part


import math  # noqa: E402
