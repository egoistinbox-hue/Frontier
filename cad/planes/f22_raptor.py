"""SolidArc parametric CAD design: Lockheed Martin F-22A Raptor Stealth Fighter (18.8 m long, 13.6 m span)."""

from __future__ import annotations

import math
import aero_cad as C
from aero_cad import G, Air, Assembly, TaggedPart, from_frontier, lerp

STATIONS = [
    {'u': 0.00, 'z': -9.4,  'cy': 1.15, 'rx': 1.25, 'ryTop': 0.56, 'ryBot': 0.42, 'chine': 0.85, 'chineV': 0.44, 'flatBot': 0.80},
    {'u': 0.20, 'z': -5.6,  'cy': 1.18, 'rx': 1.56, 'ryTop': 0.72, 'ryBot': 0.50, 'chine': 0.90, 'chineV': 0.44, 'flatBot': 0.75},
    {'u': 0.46, 'z': -0.7,  'cy': 1.18, 'rx': 1.66, 'ryTop': 0.78, 'ryBot': 0.52, 'chine': 0.92, 'chineV': 0.44, 'flatBot': 0.70},
    {'u': 0.64, 'z': 2.7,   'cy': 1.16, 'rx': 1.48, 'ryTop': 0.76, 'ryBot': 0.52, 'chine': 0.94, 'chineV': 0.45, 'flatBot': 0.50},
    {'u': 0.78, 'z': 5.3,   'cy': 1.12, 'rx': 1.08, 'ryTop': 0.62, 'ryBot': 0.50, 'chine': 0.96, 'chineV': 0.46},
    {'u': 0.90, 'z': 7.55,  'cy': 1.06, 'rx': 0.60, 'ryTop': 0.36, 'ryBot': 0.36, 'chine': 0.98, 'chineV': 0.47},
    {'u': 0.97, 'z': 8.85,  'cy': 1.02, 'rx': 0.20, 'ryTop': 0.14, 'ryBot': 0.14, 'chine': 0.98, 'chineV': 0.47},
    {'u': 1.00, 'z': 9.4,   'cy': 1.00, 'rx': 0.02, 'ryTop': 0.02, 'ryBot': 0.02, 'chine': 1.00, 'chineV': 0.47},
]


def _add_caret_intake(part: TaggedPart, side: int):
    """True swept outward-canted F-22A caret intake with bevelled RAM lip collar, hollow dark
    S-duct throat, tucked boundary-layer diverter, and sleek upper LEX strake fillet."""
    def ring(y_in, y_out, z_bot, z_top, cant):
        pts = [
            (side * y_in, z_bot),
            (side * y_out, z_bot + 0.14),
            (side * (y_out + cant), z_top),
            (side * (y_in + cant * 0.22), z_top + 0.04),
        ]
        return G.EnsureCounterClockwise(G.PolygonLoop(pts))

    frame = G.FrameAt((-4.8, 0.0, 0.0), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    secs = [
        (ring(0.56, 1.14, 0.84, 1.40, 0.08), 0.0),
        (ring(0.60, 1.52, 0.72, 1.48, 0.22), 4.2),
        (ring(0.64, 1.62, 0.68, 1.48, 0.28), 6.4),
        (ring(0.72, 1.48, 0.66, 1.44, 0.34), 7.8),
    ]
    part.Loft(f'Intake.Duct{side:+d}', 'skinA', frame, secs, MatchVertices=False)

    # Forward-swept multi-tier bevelled 40° caret RAM inlet lip + recessed dark S-duct opening!
    lf = G.FrameAt((3.0, 0.0, 0.0), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    outer_l = ring(0.68, 1.54, 0.63, 1.47, 0.38)
    mid_l = ring(0.75, 1.46, 0.69, 1.41, 0.35)
    inner_l = ring(0.82, 1.38, 0.75, 1.35, 0.31)
    part.Profile(f'Intake.LipOut{side:+d}', 'ram', lf, outer_l, 0.38, Inner=mid_l)
    part.Profile(f'Intake.LipCham{side:+d}', 'stealthDark', lf, mid_l, 0.28, Inner=inner_l)
    part.Profile(f'Intake.Throat{side:+d}', 'void', lf, inner_l, 0.12)
    # Recessed inner curved S-duct compressor baffle & horizontal sensor vane
    part.Block(f'Intake.Baffle{side:+d}', 'interior',
               G.FrameAt((3.06, side * 1.16, 1.05), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)),
               0.54, 0.06, 0.16, Round=0.015)
    # Sleek tapered upper caret cowl overhang lip matching diamond chine plane
    ov_f = G.FrameAt((3.34, 0.0, 0.0), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    ov_secs = [
        (G.EnsureCounterClockwise(G.PolygonLoop([
            (side * 0.72, 1.41), (side * 1.90, 1.42), (side * 1.90, 1.47), (side * 0.72, 1.48),
        ])), 0.0),
        (G.EnsureCounterClockwise(G.PolygonLoop([
            (side * 0.96, 1.44), (side * 1.46, 1.44), (side * 1.46, 1.46), (side * 0.96, 1.46),
        ])), 0.44),
    ]
    part.Loft(f'Intake.Overhang{side:+d}', 'ram', ov_f, ov_secs, MatchVertices=True)
    # Tucked boundary-layer diverter splitter vane strictly inside the flank gap
    sf = G.FrameAt((2.82, side * 0.68, 1.06), (0.0, float(side), 0.0), (1.0, 0.0, 0.0))
    part.Profile(f'Intake.Splitter{side:+d}', 'stealthDark', sf,
                 G.EnsureCounterClockwise(Assembly.RoundedRectangle(0.54, 0.66, 0.04)), 0.05, ArcSegments=4)


def _add_2d_nozzle(part: TaggedPart, side: int):
    """Sculpted F-22A 2D pitch-vectoring titanium exhaust nozzle with tapered diamond-sawtooth
    shroud, hollow recessed dark afterburner liner, bevelled upper/lower movable paddles, and side cheeks."""
    cy = side * 0.68
    cz = 1.16
    x0 = -8.75
    nf = G.FrameAt((x0, cy, cz), (-1.0, 0.0, 0.0), (0.0, 1.0, 0.0))

    # Tapered outer titanium fairing shroud (rounded octagonal stealth cross-section)
    s_secs = [
        (G.EnsureCounterClockwise(Assembly.RoundedRectangle(1.18, 0.76, 0.14)), 0.0),
        (G.EnsureCounterClockwise(Assembly.RoundedRectangle(1.12, 0.68, 0.10)), 0.48),
        (G.EnsureCounterClockwise(Assembly.RoundedRectangle(1.06, 0.56, 0.07)), 0.88),
    ]
    part.Loft(f'Nozzle.Shroud{side:+d}', 'titanium', nf, s_secs, ArcSegments=5)

    # Recessed hollow dark burner collar at exit plane
    ef = G.FrameAt((x0 - 0.86, cy, cz), (-1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
    o_l = G.EnsureCounterClockwise(Assembly.RoundedRectangle(1.04, 0.54, 0.06))
    i_l = G.EnsureCounterClockwise(Assembly.RoundedRectangle(0.88, 0.36, 0.04))
    part.Profile(f'Nozzle.Collar{side:+d}', 'exhaust', ef, o_l, 0.18, Inner=i_l)
    part.Profile(f'Nozzle.Burner{side:+d}', 'void', ef, i_l, 0.06)

    # Upper & lower bevelled movable pitch-vectoring wedge paddles (slightly canted for realistic stealth stance!)
    for pz in (-1, 1):
        pitch = pz * 0.14
        pf = G.FrameAt((x0 - 1.02, cy, cz + pz * 0.25), G.Normalize((-math.cos(pitch), 0.0, -math.sin(pitch))), (0.0, 1.0, 0.0))
        p_secs = [
            (G.EnsureCounterClockwise(Assembly.RoundedRectangle(0.92, 0.085, 0.02)), 0.0),
            (G.EnsureCounterClockwise(Assembly.RoundedRectangle(0.88, 0.055, 0.015)), 0.42),
            (G.EnsureCounterClockwise(Assembly.RoundedRectangle(0.76, 0.022, 0.008)), 0.68),
        ]
        part.Loft(f'Nozzle.Paddle{side:+d}_{pz:+d}', 'exhaust', pf, p_secs, ArcSegments=4)

    # Angled side wedge cheeks framing the 2D nozzle
    for py in (-1, 1):
        cf = G.FrameAt((x0 - 0.82, cy + py * 0.50, cz), (-1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
        c_secs = [
            (G.EnsureCounterClockwise(Assembly.RoundedRectangle(0.14, 0.56, 0.03)), 0.0),
            (G.EnsureCounterClockwise(Assembly.RoundedRectangle(0.08, 0.34, 0.02)), 0.72),
            (G.EnsureCounterClockwise(Assembly.RoundedRectangle(0.03, 0.12, 0.01)), 0.96),
        ]
        part.Loft(f'Nozzle.Cheek{side:+d}_{py:+d}', 'titanium', cf, c_secs, ArcSegments=4)


def build(include_detached: bool = False) -> TaggedPart:
    part = TaggedPart(
        'F22A_Raptor',
        'Lockheed Martin F-22A Raptor — Stealth Air-Superiority Fighter',
        'Twin-engine 5th-generation stealth fighter · 18.8 m long, 13.6 m span · crisp chined '
        'blended lifting body, lighter RAM nose radome & chine edge tape, outward-canted caret intakes '
        'with hollow S-duct throats, frameless gold-tinted blown teardrop canopy, 42° clipped-diamond '
        'cleaved wings with flaperons & ailerons, 28° canted twin vertical tails with cleaved rudders, '
        'all-moving stabilators, and sculpted 2D pitch-vectoring titanium thrust nozzles.',
    )
    part.Parameter('Flaperon.Deflect', 8.0, -25.0, 35.0, 'Flaperon deflection in degrees')
    part.Parameter('Rudder.Deflect', 5.0, -30.0, 30.0, 'Toe-in rudder deflection in degrees')

    ev = C.FuselageEval(STATIONS)

    # 1. Crisp chined blended fuselage (32° crease preserves razor stealth chine while smoothing upper/lower curve!)
    with part.group('Body', crease=32.0):
        bands = [
            (0.00, 0.82, 'skinA', 30),
            (0.82, 0.9985, 'ram', 22),
        ]
        ev.add_segmented_hull(part, 'Hull', bands, half_steps=26, extra_vs=(0.45,), crease=32.0)

        # Machined RAM radome bulkhead collar + 4 flush metallic lightning diverter strips along F-22 nose!
        st_rad = ev.sample(0.82)
        _, ro_rad = ev.ring_2d(0.82, half_steps=26, scale=1.012)
        _, ri_rad = ev.ring_2d(0.82, half_steps=26, scale=0.985)
        part.Profile('Hull.RadomeCollar', 'stealthDark',
                     G.FrameAt((st_rad['z'] - 0.025, 0.0, 0.0), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0)),
                     G.EnsureCounterClockwise(G.PolygonLoop(ro_rad)), 0.050,
                     Inner=G.EnsureCounterClockwise(G.PolygonLoop(ri_rad)))
        for li, (ls, lv) in enumerate(((1, 0.72), (-1, 0.72), (1, 0.24), (-1, 0.24))):
            l_pts = []
            for k in range(10):
                lu = lerp(0.83, 0.982, k / 9.0)
                lp = ev.pt_sa(lu, lv, ls)
                ln = ev.normal_sa(lu, lv, ls)
                st_l = ev.sample(lu)
                if ln[1] * lp[1] + ln[2] * (lp[2] - st_l['cy']) < 0.0:
                    ln = (-ln[0], -ln[1], -ln[2])
                l_pts.append((lp[0] + ln[0] * 0.008, lp[1] + ln[1] * 0.008, lp[2] + ln[2] * 0.008))
            part.Pipe(f'Hull.Lightning{li}', 'polished', l_pts, 0.008, Segments=6)
        # Forward nose air-data pitot-static / AOA blades
        for side in (-1, 1):
            for pi, (pu, pv) in enumerate(((0.80, 0.56), (0.76, 0.36))):
                C.add_pitot(part, f'Hull.Probe{side:+d}_{pi}', ev.pt_sa(pu, pv, side), side, 0.62)

        # Twin blended dorsal F119 engine nacelle fairings + flush dorsal AAR slipway hatch
        for side in (-1, 1):
            C.add_teardrop_fairing(part, f'Hull.EngineHump{side:+d}', 'skinA',
                                   from_frontier(side * 0.68, 1.54, -4.6), 9.0, 0.72, 0.54, segs=32, n_stations=16, power=2.2)
            # Subtle RAM chine tape along forward nose-to-intake chine only
            ev.add_surface_patch(part, f'Hull.ChineTape{side:+d}', 'ram', 0.66, 0.82, 0.43, 0.48, nu=12, nv=4, thickness=0.012, side=side)
            _add_caret_intake(part, side)
            _add_2d_nozzle(part, side)

        ref_p = ev.pt_sa(0.49, 1.0, 1)
        rf = G.FrameAt((ref_p[0], 0.0, ref_p[2] - 0.005), (0.0, 0.0, 1.0), (1.0, 0.0, 0.0))
        part.Profile('Hull.RefuelHatch', 'ram', rf, G.EnsureCounterClockwise(Assembly.RoundedRectangle(1.18, 0.34, 0.06)), 0.014, ArcSegments=4)
        part.Profile('Hull.RefuelCore', 'stealthDark', G.FrameAt((ref_p[0], 0.0, ref_p[2] + 0.008), (0.0, 0.0, 1.0), (1.0, 0.0, 0.0)),
                     G.EnsureCounterClockwise(Assembly.RoundedRectangle(1.02, 0.22, 0.04)), 0.006, ArcSegments=4)

        # Scalloped metallic forward canopy bow fairing strictly flush on spine ahead of gold bubble canopy
        bow_f = G.FrameAt((5.58, 0.0, 1.50), G.Normalize((0.36, 0.0, 0.93)), (0.0, 1.0, 0.0))
        part.Block('Canopy.FwdFairing', 'ram', bow_f, 0.34, 0.44, 0.018, Start=-0.02, Round=0.05)
        # Subtle cockpit tub backing, glareshield, HUD combiner & ACES-II headrest kept cleanly inside gold bubble
        part.Block('Canopy.Glareshield', 'dash',
                   G.FrameAt((4.86, 0.0, 1.54), (0.0, 0.0, 1.0), (1.0, 0.0, 0.0)), 0.48, 0.46, 0.14, Round=0.03)
        part.Block('Canopy.HUD', 'mfdCyan',
                   G.FrameAt((4.68, 0.0, 1.72), G.Normalize((-0.78, 0.0, 0.62)), (0.0, 1.0, 0.0)), 0.18, 0.16, 0.014, Round=0.02)
        part.Block('Canopy.Headrest', 'gunmetal',
                   G.FrameAt((3.52, 0.0, 1.82), G.Normalize((0.92, 0.0, 0.39)), (0.0, 1.0, 0.0)), 0.24, 0.28, 0.10, Round=0.03)

        # Frameless glossy gold-tinted blown teardrop canopy + flush dark sill collar
        can_x0, can_x1 = 2.02, 5.58
        can_z = 1.62
        with part.group('Body', crease=52.0):
            cf = G.FrameAt((can_x0, 0.0, can_z), (1.0, 0.0, 0.0), (0.0, 1.0, 0.0))
            c_secs = []
            for i in range(20):
                t = i / 19.0
                rx = max(0.016, 0.50 * (math.sin(t * math.pi) ** 0.50) * lerp(0.90, 1.0, t))
                rz = max(0.016, 0.72 * (math.sin((t ** 0.78) * math.pi) ** 0.58))
                pts = Air.Oval(rx, rz, 0.0, 36, Power=2.1, Crown=1.0, Keel=0.14)
                c_secs.append((G.EnsureCounterClockwise(G.PolygonLoop(pts)), t * (can_x1 - can_x0)))
            part.Loft('Canopy.Gold', 'glass_gold', cf, c_secs, MatchVertices=True)
            def f22_hull_z(x: float, y_abs: float) -> float:
                u = ev.u_at_x(x)
                lo, hi = 0.48, 1.00
                for _ in range(12):
                    mid = 0.5 * (lo + hi)
                    if abs(ev.pt_sa(u, mid, 1)[1]) > y_abs:
                        lo = mid
                    else:
                        hi = mid
                return ev.pt_sa(u, 0.5 * (lo + hi), 1)[2]

            # Flush dark RAM canopy sill collar traced along the exact gold-canopy / spine intersection seam!
            n_s = 28
            for side in (-1, 1):
                s_pts = []
                for i in range(1, n_s - 1):
                    t = i / (n_s - 1)
                    x = lerp(can_x0, can_x1, t)
                    rx = max(0.016, 0.50 * (math.sin(t * math.pi) ** 0.50) * lerp(0.90, 1.0, t))
                    rz = max(0.016, 0.72 * (math.sin((t ** 0.78) * math.pi) ** 0.58))
                    if can_z + rz <= f22_hull_z(x, 0.0) - 0.01:
                        continue
                    lo, hi = 0.0, math.pi * 0.49
                    for _ in range(12):
                        mid = 0.5 * (lo + hi)
                        cy = rx * Air.Fair(math.cos(mid), 2.1)
                        cz = can_z + rz * Air.Fair(math.sin(mid), 2.1)
                        if cz < f22_hull_z(x, abs(cy)):
                            lo = mid
                        else:
                            hi = mid
                    a = 0.5 * (lo + hi)
                    cy = (rx + 0.010) * Air.Fair(math.cos(a), 2.1)
                    cz = can_z + (rz + 0.010) * Air.Fair(math.sin(a), 2.1)
                    s_pts.append((x, side * abs(cy), cz + 0.005))
                if len(s_pts) >= 2:
                    x_rear = s_pts[0][0] - 0.14
                    x_fwd = s_pts[-1][0] + 0.18
                    s_full = [
                        (x_rear, 0.0, f22_hull_z(x_rear, 0.0) - 0.006),
                        *s_pts,
                        (x_fwd, 0.0, f22_hull_z(x_fwd, 0.0) - 0.006),
                    ]
                    part.Pipe(f'Canopy.Sill{side:+d}', 'stealthDark', s_full, 0.026, Segments=10)

        # 42° swept clipped-diamond main wings with cleaved LE RAM boot, flaperons & ailerons
        for side in (-1, 1):
            snap = 1.0 if (not include_detached or side == 1) else 0.80
            C.add_cleaved_wing(
                part, f'Wing.{side:+d}', from_frontier(side * 1.38, 1.24, 0.35),
                side, 5.42, 6.25, 1.18, -2.95, -0.22, 0.052, 'skinA',
                camber=0.008, steps=18, rounded_tip=False,
                le_mat='ram', le_frac=0.11, le_span=(0.02, 0.98),
                flaps=[{'in': 0.04, 'out': 0.50, 'hinge': 0.76, 'deflect': 8.0}],
                aileron={'in': 0.54, 'out': 0.94, 'hinge': 0.76, 'deflect': -4.0 if side == 1 else 4.0},
                twist_root=0.0, twist_tip=-0.8, snap_frac=snap, root_bury=0.35,
            )
            # 28° outward-canted twin vertical fins (clean intact tips!) with cleaved rudders
            C.add_cleaved_tailfin(
                part, f'Tail.VStab{side:+d}', from_frontier(side * 1.16, 1.48, -5.65),
                3.18, 3.35, 1.02, -1.92, 'skinA',
                thick_ratio=0.055, cant_rad=side * 0.49, dorsal_fillet=True, rounded_tip=False,
                beacon=(side == -1), le_mat='ram', le_frac=0.11,
                rudder_frac=0.28, rudder_angle_deg=side * 5.0, actuators=2, root_bury=0.36,
            )
            # All-moving clipped-diamond stabilators
            C.add_cleaved_wing(
                part, f'Tail.Stab{side:+d}', from_frontier(side * 1.18, 1.08, -7.25),
                side, 2.95, 2.35, 0.56, -1.45, -0.06, 0.048, 'skinA',
                camber=0.0, steps=14, rounded_tip=False,
                le_mat='ram', le_frac=0.12, twist_root=0.0, twist_tip=0.0, root_bury=0.25,
            )

        # Collapsed single-tire nose landing gear with taxi lamps & beveled door
        C.add_cad_landing_gear(
            part, 'NoseGear', from_frontier(0.0, 0.72, 5.15),
            0.78, 0.30, 0.18, 1, 'white', 'tire', 'aluBare',
            (0.58 if include_detached else 0.0, 0.0, 0.14 if include_detached else 0.0),
            taxi_lights=True, door_side=-1, door_mat='skinA',
        )
        if not include_detached:
            for side in (-1, 1):
                C.add_cad_landing_gear(
                    part, f'MainGear{side:+d}', from_frontier(side * 1.55, 0.74, -2.15),
                    0.82, 0.34, 0.20, 1, 'white', 'tire', 'aluBare',
                    (0.0, 0.0, 0.0), door_side=side, door_mat='skinA',
                )

    return part
