"""SolidArc parametric CAD design: ATR 72-600 Regional Turboprop (25.8 m long, 27.1 m span)."""

from __future__ import annotations

import aero_cad as C
from aero_cad import G, TaggedPart, from_frontier, lerp

STATIONS = [
    {'u': 0.00,  'z': -12.9,  'cy': 2.38, 'rx': 0.16, 'ryTop': 0.22, 'ryBot': 0.16},
    {'u': 0.12,  'z': -9.8,   'cy': 2.02, 'rx': 0.92, 'ryTop': 1.06, 'ryBot': 0.88},
    {'u': 0.22,  'z': -7.2,   'cy': 1.66, 'rx': 1.44, 'ryTop': 1.56, 'ryBot': 1.42},
    {'u': 0.78,  'z': 7.2,    'cy': 1.66, 'rx': 1.48, 'ryTop': 1.60, 'ryBot': 1.46},
    {'u': 0.85,  'z': 9.0,    'cy': 1.62, 'rx': 1.38, 'ryTop': 1.46, 'ryBot': 1.38},
    {'u': 0.895, 'z': 10.2,   'cy': 1.52, 'rx': 1.22, 'ryTop': 1.18, 'ryBot': 1.26},
    {'u': 0.935, 'z': 11.2,   'cy': 1.38, 'rx': 0.98, 'ryTop': 0.84, 'ryBot': 1.02},
    {'u': 0.962, 'z': 11.92,  'cy': 1.32, 'rx': 0.84, 'ryTop': 0.74, 'ryBot': 0.84},
    {'u': 0.984, 'z': 12.48,  'cy': 1.30, 'rx': 0.56, 'ryTop': 0.50, 'ryBot': 0.56},
    {'u': 0.996, 'z': 12.79,  'cy': 1.29, 'rx': 0.28, 'ryTop': 0.26, 'ryBot': 0.28},
    {'u': 1.00,  'z': 12.9,   'cy': 1.29, 'rx': 0.02, 'ryTop': 0.02, 'ryBot': 0.02},
]


def build(include_detached: bool = False) -> TaggedPart:
    part = TaggedPart(
        'ATR72_600',
        'ATR 72-600 — Regional Turboprop',
        'High-wing twin-turboprop regional airliner · 25.8 m long, 27.1 m span · straight-tapered '
        'cleaved wings with pneumatic black de-icer boots, recessed flaps, ailerons, PW127M nacelles '
        'with 4-blade Hamilton Standard clipped paddle propellers, cheek main-gear sponsons, and T-tail.',
    )
    part.Parameter('Flap.Deflect', 18.0, 0.0, 30.0, 'Flap deflection in degrees')
    part.Parameter('Rudder.Deflect', 6.0, -25.0, 25.0, 'Rudder deflection in degrees')

    ev = C.FuselageEval(STATIONS)

    with part.group('Hull', crease=44.0):
        ev.add_loft(part, 'Hull.Barrel', 'skinA', [lerp(0.0, 0.935, i / 40) for i in range(41)], half_steps=20)
        ev.add_loft(part, 'Hull.Radome', 'skinB', [lerp(0.935, 0.998, i / 10) for i in range(11)], half_steps=20)
        for side in (-1, 1):
            ev.add_surface_patch(part, f'Hull.Stripe{side:+d}', 'stripe', 0.16, 0.82, 0.46, 0.51, nu=24, nv=6, thickness=0.018, side=side)

    with part.group('Airframe', crease=44.0):
        # Smooth dorsal wing-box saddle fairing (semi-axes!)
        C.add_teardrop_fairing(part, 'Airframe.DorsalFairing', 'skinA',
                               from_frontier(0.0, 3.06, 0.45), 6.2, 1.40, 0.42, segs=36, n_stations=16, power=2.25)
        # Avionics, pitots, beacon, APU
        for side in (-1, 1):
            for pi, (pu, pv) in enumerate(((0.90, 0.44), (0.892, 0.37))):
                C.add_pitot(part, f'Airframe.Pitot{side:+d}_{pi}', ev.pt_sa(pu, pv, side), side, 0.92)
            # Smooth lower main-gear cheek blister sponsons (tucked outside hull flank, clear of tunnel!)
            C.add_teardrop_fairing(part, f'Airframe.Sponson{side:+d}', 'skinB',
                                   from_frontier(side * 1.42, 0.68, 0.25), 4.6, 0.46, 0.48, segs=32, n_stations=14, power=2.35)
            C.add_cad_landing_gear(
                part, f'Airframe.MainGear{side:+d}', from_frontier(side * 1.55, 0.78, -0.15),
                0.72, 0.38, 0.20, 2, 'white', 'tire', 'aluBare',
                (0.55 if include_detached else 0.0, 0.0, -side * (0.32 if include_detached else 0.0)),
            )
            # Beveled nose-gear bay doors
            C.add_beveled_bay_door(
                part, f'Airframe.NoseDoor{side:+d}', from_frontier(side * 0.46, 0.36, 9.82),
                1.18, 0.44, 0.042, side, 0.34, 'skinB', 'rib',
            )
        for u in (0.70, 0.28):
            C.add_vhf_antenna(part, f'Airframe.VHF_{int(u * 100)}', ev.pt_sa(u, 1.0, 1), height=0.32, chord=0.28, mat='white')
        C.add_beacon(part, 'Airframe.BeaconTop', ev.pt_sa(0.77, 1.0, 1), radius=0.072)
        apu_f = G.FrameAt(from_frontier(0.0, 2.38, -12.82), (-1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
        part.Cylinder('Airframe.APU', 'titanium', apu_f, 0.16, 0.34, Inner=0.10, Segments=20)
        C.add_cad_landing_gear(
            part, 'Airframe.NoseGear', from_frontier(0.0, 0.56, 9.85),
            0.68, 0.26, 0.14, 2, 'white', 'tire', 'aluBare',
            (0.72 if include_detached else 0.0, -0.10 if include_detached else 0.0, 0.08 if include_detached else 0.0),
            taxi_lights=True,
        )

        # High-mounted straight-tapered ATR-72 wings + PW127M nacelles + 4-blade paddle props
        for side in (-1, 1):
            snap = 1.0 if (not include_detached or side == -1) else 0.80
            droop = 0.0 if not include_detached else (-0.32 if side == 1 else -0.10)
            _rle, _st, _wf, eval_w = C.add_cleaved_wing(
                part, f'Wing.{side:+d}', from_frontier(side * 0.98, 2.98, 0.55),
                side, 12.6, 2.75, 1.28, -0.75, 0.18, 0.145, 'skinA',
                camber=0.020, droop_z=droop, steps=18, rounded_tip=True,
                le_mat='deice', le_frac=0.13, le_span=(0.06, 0.96),
                flaps=[
                    {'in': 0.05, 'out': 0.22, 'hinge': 0.72, 'deflect': 18.0, 'drop': 0.05, 'aft': 0.08},
                    {'in': 0.31, 'out': 0.64, 'hinge': 0.72, 'deflect': 16.0, 'drop': 0.05, 'aft': 0.08},
                ],
                aileron={'in': 0.68, 'out': 0.95, 'hinge': 0.74, 'deflect': -4.0 if side == 1 else 4.0},
                flap_tracks=[0.14, 0.38, 0.56],
                snap_frac=snap, root_bury=0.35,
            )
            out_e = 4.35 - 0.98
            ce, _the, _sw, _rz, _tw, le_x, wy, wz = eval_w(out_e)
            hub_x = C.add_turboprop_nacelle(
                part, f'Engine.{side:+d}', (le_x + 0.28, wy, wz - 0.50),
                0.76, 4.75, wz, le_x - 0.25 * ce, ce, side, 'skinA', 'skinB', segs=40,
            )
            C.add_cad_propeller(
                part, f'Prop.{side:+d}', (hub_x, wy, wz - 0.46),
                2.06, 4, 'prop', 'polished', 'propTip',
                style='paddle', spinner_r=0.36, spinner_len=0.74, chord_mul=0.198,
                yaw_offset=0.42 if side == 1 else 0.78, stripe_mat='white',
            )

        # Swept T-tail vertical fin with bullet fairing & cleaved rudder + horizontal stabilizers
        C.add_cleaved_tailfin(
            part, 'Tail.VStab', from_frontier(0.0, 2.46, -9.95),
            4.65, 3.85, 1.55, -2.35, 'stripe',
            thick_ratio=0.095, dorsal_fillet=True, rounded_tip=False, bullet_fairing=True, beacon=True,
            le_mat='deice', le_frac=0.12, rudder_frac=0.28, rudder_angle_deg=6.0,
            actuators=3, root_bury=0.24,
        )
        for side in (-1, 1):
            C.add_cleaved_wing(
                part, f'Tail.HStab{side:+d}', from_frontier(side * 0.12, 7.02, -12.35),
                side, 4.15, 1.58, 0.86, -0.68, 0.0, 0.090, 'skinA',
                camber=0.0, steps=14, rounded_tip=True,
                le_mat='deice', le_frac=0.12,
                elevator={'in': 0.06, 'out': 0.92, 'hinge': 0.68, 'deflect': 4.0},
                twist_root=0.0, twist_tip=0.0, root_bury=0.16,
            )

    return part
