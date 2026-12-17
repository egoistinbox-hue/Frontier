"""SolidArc parametric CAD design: Airbus A400M Atlas Tactical Airlifter (39.5 m long, 42.4 m span)."""

from __future__ import annotations

import aero_cad as C
from aero_cad import G, Assembly, TaggedPart, from_frontier, lerp

STATIONS = [
    {'u': 0.00,  'z': -19.75, 'cy': 4.95, 'rx': 0.24, 'ryTop': 0.44, 'ryBot': 0.26},
    {'u': 0.14,  'z': -14.2,  'cy': 4.10, 'rx': 1.58, 'ryTop': 1.48, 'ryBot': 1.02, 'flatBot': 0.65},
    {'u': 0.28,  'z': -8.7,   'cy': 3.15, 'rx': 2.52, 'ryTop': 2.48, 'ryBot': 2.15, 'flatBot': 0.55, 'boxy': 0.26},
    {'u': 0.38,  'z': -4.75,  'cy': 2.86, 'rx': 2.78, 'ryTop': 2.82, 'ryBot': 2.58, 'flatBot': 0.48, 'boxy': 0.24},
    {'u': 0.78,  'z': 11.05,  'cy': 2.86, 'rx': 2.78, 'ryTop': 2.82, 'ryBot': 2.58, 'flatBot': 0.48, 'boxy': 0.24},
    {'u': 0.855, 'z': 14.0,   'cy': 2.76, 'rx': 2.52, 'ryTop': 2.54, 'ryBot': 2.40, 'boxy': 0.16},
    {'u': 0.898, 'z': 15.7,   'cy': 2.52, 'rx': 2.12, 'ryTop': 1.98, 'ryBot': 2.14},
    {'u': 0.938, 'z': 17.3,   'cy': 2.12, 'rx': 1.58, 'ryTop': 1.28, 'ryBot': 1.66},
    {'u': 0.964, 'z': 18.33,  'cy': 1.98, 'rx': 1.28, 'ryTop': 1.12, 'ryBot': 1.28},
    {'u': 0.985, 'z': 19.16,  'cy': 1.92, 'rx': 0.86, 'ryTop': 0.78, 'ryBot': 0.86},
    {'u': 0.996, 'z': 19.59,  'cy': 1.90, 'rx': 0.44, 'ryTop': 0.40, 'ryBot': 0.44},
    {'u': 1.00,  'z': 19.75,  'cy': 1.89, 'rx': 0.02, 'ryTop': 0.02, 'ryBot': 0.02},
]


def build(include_detached: bool = False) -> TaggedPart:
    part = TaggedPart(
        'AirbusA400M',
        'Airbus A400M Atlas — Tactical Cargo Transport',
        'Four-engine heavy tactical turboprop airlifter · 39.5 m long, 42.4 m span · high anhedral '
        'cleaved wings with recessed 5-panel spoiler bays, 3-segment slotted Fowler flaps, outboard '
        'ailerons, 4× TP400-D6 nacelles with counter-rotating 8-blade FH386 scimitar propellers, '
        'tandem 12-wheel cheek sponsons, aerial refueling probe, and towering T-tail.',
    )
    part.Parameter('Flap.Deflect', 20.0, 0.0, 40.0, 'Fowler flap deflection in degrees')
    part.Parameter('Spoiler.Deploy', 20.0, 0.0, 55.0, 'Spoiler deployment in degrees')
    part.Parameter('Rudder.Deflect', 6.0, -28.0, 28.0, 'Rudder deflection in degrees')

    ev = C.FuselageEval(STATIONS)

    with part.group('Hull', crease=44.0):
        ev.add_loft(part, 'Hull.Barrel', 'skinA', [lerp(0.0, 0.942, i / 44) for i in range(45)], half_steps=20)
        ev.add_loft(part, 'Hull.Radome', 'stealthDark', [lerp(0.942, 0.998, i / 10) for i in range(11)], half_steps=20)

    with part.group('Airframe', crease=44.0):
        # Smooth dorsal refueling probe fairing pod + boom + machined probe-and-drogue nozzle
        p_pr = ev.pt_sa(0.862, 0.955, 1)
        C.add_teardrop_fairing(part, 'Airframe.ProbePod', 'skinA',
                               (p_pr[0] + 0.15, p_pr[1] + 0.02, p_pr[2] + 0.05), 1.65, 0.16, 0.14, segs=24, n_stations=12)
        p_a = (p_pr[0] + 0.55, p_pr[1] + 0.02, p_pr[2] + 0.08)
        p_b = from_frontier(0.56, 5.26, 17.80)
        p_c = from_frontier(0.60, 5.32, 19.25)
        part.Pipe('Airframe.ProbeBoom', 'gunmetal', [p_a, p_b, p_c], 0.064, Segments=14)
        nf = G.FrameAt(from_frontier(0.60, 5.32, 19.24), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
        noz_prof = [(0.0, 0.0), (0.085, 0.0), (0.125, 0.10), (0.105, 0.22), (0.055, 0.28), (0.0, 0.28)]
        part.Revolve('Airframe.ProbeNozzle', 'polished', nf, C.ccw_lathe(noz_prof), Segments=20)

        # Bulging dorsal wing-box blister fairing (semi-axes!)
        C.add_teardrop_fairing(part, 'Airframe.DorsalFairing', 'skinA',
                               from_frontier(0.0, 5.58, 1.80), 13.8, 2.48, 0.68, segs=44, n_stations=18, power=2.35, crown=0.95, keel=0.75)

        # Huge tandem-wheel cheek main-gear sponsons (tucked outside cargo bay flank, clear of tunnel!)
        for side in (-1, 1):
            C.add_teardrop_fairing(part, f'Airframe.Sponson{side:+d}', 'skinB',
                                   from_frontier(side * 2.74, 1.18, 0.40), 12.2, 0.84, 0.78, segs=36, n_stations=18, power=2.45)
            for bi, gz in enumerate((-1.85, 0.15, 2.15)):
                C.add_cad_landing_gear(
                    part, f'Airframe.MainGear{side:+d}_{bi}', from_frontier(side * 2.62, 1.12, gz),
                    0.96, 0.56, 0.34, 2, 'dull', 'tire', 'aluBare',
                    (0.18 if include_detached else 0.0, 0.0, -side * (0.06 if include_detached else 0.0)),
                )
            # APU recessed grille bezel on outer sponson cheek
            gf = G.FrameAt(from_frontier(side * 3.46, 1.36, -2.80), (0.0, float(side), 0.0), (1.0, 0.0, 0.0))
            part.Profile(f'Airframe.APUGrille{side:+d}', 'scorch', gf,
                         G.EnsureCounterClockwise(Assembly.RoundedRectangle(0.72, 0.44, 0.08)), 0.03, ArcSegments=5)
            for pi, (pu, pv) in enumerate(((0.908, 0.44), (0.900, 0.38))):
                C.add_pitot(part, f'Airframe.Pitot{side:+d}_{pi}', ev.pt_sa(pu, pv, side), side, 1.15)

        for u in (0.76, 0.32):
            C.add_vhf_antenna(part, f'Airframe.VHF_{int(u * 100)}', ev.pt_sa(u, 1.0, 1), height=0.40, chord=0.36, mat='skinA')
        C.add_beacon(part, 'Airframe.BeaconTop', ev.pt_sa(0.82, 1.0, 1), radius=0.09)

        # Twin-wheel nose landing gear
        C.add_cad_landing_gear(
            part, 'Airframe.NoseGear', from_frontier(0.0, 1.18, 13.90),
            1.08, 0.48, 0.26, 2, 'dull', 'tire', 'aluBare',
            (0.42 if include_detached else 0.0, 0.08 if include_detached else 0.0, 0.05 if include_detached else 0.0),
            taxi_lights=True, door_side=1, door_mat='skinB',
        )

        # Broad high-mounted anhedral wings + 4× TP400-D6 nacelles + 8-blade counter-rotating scimitar props
        w_rx, w_ry, w_rz = 1.95, 5.45, 2.35
        w_span, w_rc, w_tc, w_sw, w_dih = 19.6, 6.15, 2.15, -5.25, -1.18
        for side in (-1, 1):
            snap = 1.0 if (not include_detached or side == -1) else 0.84
            droop = 0.0 if not include_detached else (-0.45 if side == 1 else -0.18)
            _rle, _st, _wf, eval_w = C.add_cleaved_wing(
                part, f'Wing.{side:+d}', from_frontier(side * w_rx, w_ry, w_rz),
                side, w_span, w_rc, w_tc, w_sw, w_dih, 0.135, 'skinA',
                camber=0.020, droop_z=droop, steps=18, rounded_tip=True,
                le_mat='deice', le_frac=0.12, le_span=(0.04, 0.96),
                flaps=[
                    {'in': 0.04, 'out': 0.19, 'hinge': 0.72, 'deflect': 20.0, 'drop': 0.10, 'aft': 0.16},
                    {'in': 0.24, 'out': 0.49, 'hinge': 0.72, 'deflect': 18.0, 'drop': 0.09, 'aft': 0.14},
                    {'in': 0.53, 'out': 0.68, 'hinge': 0.72, 'deflect': 16.0, 'drop': 0.08, 'aft': 0.12},
                ],
                aileron={'in': 0.72, 'out': 0.95, 'hinge': 0.74, 'deflect': -4.0 if side == 1 else 4.0},
                spoilers={'in': 0.24, 'out': 0.66, 'c0': 0.54, 'c1': 0.695, 'count': 5,
                          'angles': [0.0, 22.0, 0.0, 18.0, 0.0], 'depth': 0.088, 'panel_thick': 0.042},
                flap_tracks=[0.12, 0.28, 0.42, 0.56, 0.65],
                snap_frac=snap, root_bury=0.45,
            )
            for idx, ex_abs in enumerate((6.25, 11.95)):
                out_e = ex_abs - w_rx
                ce, _the, _sw, _rz, _tw, le_x, wy, wz = eval_w(out_e)
                hub_x = C.add_turboprop_nacelle(
                    part, f'Engine.{side:+d}_{idx}', (le_x + 0.20, wy, wz - 0.68),
                    0.94, 5.55, wz, le_x - 0.25 * ce, ce, side, 'skinA', 'skinB', segs=36,
                )
                # Down-between-engines (DBE) counter-rotating handings per A400M wing!
                hand = (1 if idx == 0 else -1) * side
                C.add_cad_propeller(
                    part, f'Prop.{side:+d}_{idx}', (hub_x, wy, wz - 0.62),
                    2.48, 8, 'prop', 'stealthDark', 'propTip',
                    style='scimitar', spinner_r=0.48, spinner_len=1.04, chord_mul=0.215,
                    yaw_offset=0.22 + idx * 0.40 + (0.18 if side == -1 else 0.0), hand=hand,
                )

        # Towering swept T-tail with torpedo bullet fairing & cleaved rudder + horizontal stabilizers
        C.add_cleaved_tailfin(
            part, 'Tail.VStab', from_frontier(0.0, 4.95, -14.8),
            8.25, 6.65, 3.05, -4.15, 'skinA',
            thick_ratio=0.098, dorsal_fillet=True, rounded_tip=False, bullet_fairing=True, beacon=True,
            le_mat='deice', le_frac=0.11, rudder_frac=0.28, rudder_angle_deg=6.0,
            actuators=4, root_bury=0.65,
        )
        for side in (-1, 1):
            C.add_cleaved_wing(
                part, f'Tail.HStab{side:+d}', from_frontier(side * 0.22, 13.15, -19.0),
                side, 9.8, 3.15, 1.55, -2.45, 0.0, 0.095, 'skinA',
                camber=0.0, steps=14, le_mat='deice', le_frac=0.11,
                elevator={'in': 0.06, 'out': 0.92, 'hinge': 0.68, 'deflect': 5.0},
                rounded_tip=True, twist_root=0.0, twist_tip=0.0,
                snap_frac=1.0 if (not include_detached or side == -1) else 0.88,
                root_bury=0.25,
            )

    return part
