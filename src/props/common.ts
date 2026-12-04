/*============================================================================================================================================
                                                              COMMON.TS
============================================================================================================================================*/
// 🔧 Shared procedural sub-builders: colour channel helpers, railings, ladders, lattice braces, pallets.

import type { ChannelFinish, ChannelSpec, Condition, MeshKit, Vec3 } from '../core/types';

export function deg(degrees: number): number {
    return (degrees * Math.PI) / 180;
}

export function channel(
    key: string,
    label: string,
    defaultColor: string,
    finish: ChannelFinish = 'satin',
    visibleWhen?: Condition,
): ChannelSpec {
    return { key, label, default: defaultColor, finish, visibleWhen };
}

export type RailStyle = 'round-tube' | 'square' | 'glass' | 'cable' | 'mesh';

export interface RailingOptions {
    start: Vec3;
    end: Vec3;
    height: number;
    style: RailStyle;
    postSpacing: number;
    postSize: number;
    railSize: number;
    /** material slot for posts and rails */
    slot?: string;
    /** material slot for glass / mesh infill */
    infillSlot?: string;
    /** Adds a horizontal mid-rail for cable / mesh styles */
    midRail?: boolean;
}

/** Builds a full guard railing between two points — posts, top rail, infill and base rail. */
export function buildRailing(kit: MeshKit, options: RailingOptions): void {
    const { start, end, height, style, postSpacing, postSize, railSize } = options;
    const slot = options.slot ?? 'structure';
    const infillSlot = options.infillSlot ?? 'glass';

    const from = start;
    const to = end;
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const dz = to[2] - from[2];
    const horizontal = Math.hypot(dx, dz) || 0.0001;
    const count = Math.max(1, Math.round(horizontal / Math.max(postSpacing, 0.15)));
    const top: Vec3 = [to[0], to[1] + height, to[2]];
    const topFrom: Vec3 = [from[0], from[1] + height, from[2]];

    // posts
    for (let index = 0; index <= count; index += 1) {
        const t = index / count;
        const x = from[0] + dx * t;
        const y = from[1] + dy * t;
        const z = from[2] + dz * t;
        kit.box([postSize, height, postSize], [x, y + height / 2, z], { slot });
        kit.box([postSize * 2.4, postSize * 0.5, postSize * 2.4], [x, y + 0.02, z], { slot: 'detail' });
    }

    // top rail (single continuous run) + a mid rail only where the infill needs one
    kit.beam(topFrom, top, railSize, railSize * 1.15, slot);
    if (style === 'cable') {
        kit.beam([from[0], from[1] + height * 0.5, from[2]], [to[0], to[1] + height * 0.5, to[2]], railSize * 0.7, railSize * 0.7, slot);
    }

    const horizontalRun = Math.hypot(dx, dz) || 0.0001;
    const planAngle = Math.atan2(dx, dz);

    // Infill follows the rail line bay by bay. Glass and mesh are true trapezoidal prisms standing on the
    // local walking surface, so stair flights and ramps get a correctly sloped balustrade.
    for (let index = 0; index < count; index += 1) {
        const t0 = index / count;
        const t1 = (index + 1) / count;
        const bayLength = horizontalRun / count;
        const baseY = 0.08;
        const panelHeight = Math.max(0.05, height - baseY - railSize * 1.8);

        const bayStart: Vec3 = [from[0] + dx * t0, from[1] + dy * t0 + baseY, from[2] + dz * t0];
        const bayEnd: Vec3 = [from[0] + dx * t1, from[1] + dy * t1 + baseY, from[2] + dz * t1];

        if (style === 'glass') {
            kit.panel(bayStart, bayEnd, panelHeight, Math.max(0.012, railSize * 0.32), infillSlot);
        } else if (style === 'mesh') {
            kit.panel(bayStart, bayEnd, panelHeight, 0.008, infillSlot);
            const bars = Math.max(3, Math.round(bayLength / 0.11));
            for (let bar = 1; bar < bars; bar += 1) {
                const t = t0 + ((t1 - t0) * bar) / bars;
                kit.box([railSize * 0.3, panelHeight, 0.008], [from[0] + dx * t, from[1] + dy * t + baseY + panelHeight / 2, from[2] + dz * t], {
                    rotation: [0, planAngle, 0],
                    slot,
                });
            }
        } else if (style === 'cable') {
            const cables = 5;
            for (let cable = 1; cable <= cables; cable += 1) {
                const offset = 0.12 + ((height - 0.24) * cable) / (cables + 1);
                kit.beam(
                    [from[0] + dx * t0, from[1] + dy * t0 + offset, from[2] + dz * t0],
                    [from[0] + dx * t1, from[1] + dy * t1 + offset, from[2] + dz * t1],
                    0.006,
                    0.006,
                    'detail',
                );
            }
        } else {
            const balusters = Math.max(1, Math.floor(bayLength / 0.115));
            for (let baluster = 1; baluster < balusters; baluster += 1) {
                const t = t0 + ((t1 - t0) * baluster) / balusters;
                kit.box([postSize * 0.35, panelHeight, postSize * 0.35], [from[0] + dx * t, from[1] + dy * t + baseY + panelHeight / 2, from[2] + dz * t], {
                    slot,
                });
            }
        }
    }

    // base rail keeps long installations legible and ties the posts together
    if (options.midRail !== false) {
        kit.beam(
            [from[0], from[1] + 0.08, from[2]],
            [to[0], to[1] + 0.08, to[2]],
            railSize * 0.8,
            railSize * 0.8,
            slot,
        );
    }
}

export interface LadderOptions {
    base: Vec3;
    height: number;
    width: number;
    rungCount: number;
    style: 'straight' | 'caged' | 'leaning';
    stringerSize: number;
    slot?: string;
    rungSlot?: string;
}

/** Vertical or leaning ladder with optional safety cage. */
export function buildLadder(kit: MeshKit, options: LadderOptions): void {
    const { base, height, width, rungCount, style } = options;
    const slot = options.slot ?? 'structure';
    const rungSlot = options.rungSlot ?? 'detail';
    const stringer = options.stringerSize;
    const lean = style === 'leaning' ? Math.tan(deg(12)) : 0;
    const offsetZ = height * lean;

    const bottomLeft: Vec3 = [base[0] - width / 2, base[1], base[2]];
    const bottomRight: Vec3 = [base[0] + width / 2, base[1], base[2]];
    const topLeft: Vec3 = [base[0] - width / 2, base[1] + height, base[2] + offsetZ];
    const topRight: Vec3 = [base[0] + width / 2, base[1] + height, base[2] + offsetZ];

    kit.beam(bottomLeft, topLeft, stringer, stringer, slot);
    kit.beam(bottomRight, topRight, stringer, stringer, slot);

    for (let index = 1; index <= rungCount; index += 1) {
        const t = index / (rungCount + 1);
        const y = base[1] + height * t;
        const z = base[2] + offsetZ * t;
        kit.cylinder({
            radius: stringer * 0.32,
            height: width,
            position: [base[0], y, z],
            axis: 'x',
            segments: 10,
            slot: rungSlot,
        });
    }

    if (style === 'caged') {
        const cageRadius = width * 0.62;
        const cageStart = height * 0.45;
        const cageBars = 7;
        for (let index = 0; index < cageBars; index += 1) {
            const angle = (index / cageBars) * Math.PI * 1.1 + Math.PI * 0.95;
            const x = base[0] + Math.cos(angle) * cageRadius;
            const z = base[2] + Math.sin(angle) * cageRadius + offsetZ * (cageStart / height);
            kit.beam([x, base[1] + cageStart, z], [x, base[1] + height, z + offsetZ * (1 - cageStart / height)], 0.018, 0.018, slot);
        }
        const hoopCount = 5;
        for (let index = 0; index <= hoopCount; index += 1) {
            const t = index / hoopCount;
            const y = base[1] + cageStart + (height - cageStart) * t;
            const z = base[2] + offsetZ * (y - base[1]) / height;
            kit.torus({
                radius: cageRadius,
                tube: 0.012,
                position: [base[0], y, z],
                rotation: [Math.PI / 2, 0, 0],
                slot,
                arc: Math.PI * 1.1,
            });
        }
    }
}

/** Lattice of diagonal braces inside a rectangular frame (trusses, gates, racks). */
export function buildLattice(
    kit: MeshKit,
    options: { from: Vec3; to: Vec3; depth: number; bays: number; thickness: number; slot?: string; diagonal: boolean },
): void {
    const { from, to, depth, bays, thickness, diagonal } = options;
    const slot = options.slot ?? 'structure';
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const dz = to[2] - from[2];

    for (let index = 0; index <= bays; index += 1) {
        const t = index / bays;
        const x = from[0] + dx * t;
        const y = from[1] + dy * t;
        const z = from[2] + dz * t;
        kit.box([thickness, Math.hypot(dy, 0.0001) || thickness, depth], [x, y, z], { slot });
    }
    kit.beam(from, to, thickness, depth, slot);
    kit.beam([from[0], from[1] + 0.0, from[2]], [to[0], to[1] + 0.0, to[2]], thickness, depth, slot);

    if (diagonal) {
        for (let index = 0; index < bays; index += 1) {
            const t0 = index / bays;
            const t1 = (index + 1) / bays;
            kit.beam(
                [from[0] + dx * t0, from[1] + dy * t0, from[2] + dz * t0],
                [from[0] + dx * t1, from[1] + dy * t1, from[2] + dz * t1],
                thickness * 0.6,
                depth * 0.5,
                slot,
            );
        }
    }
}

/** Forklift pallet — used by racks and stacking props. */
export function buildPallet(kit: MeshKit, position: Vec3, width: number, depth: number, slot = 'surface'): void {
    const deckY = position[1] + 0.14;
    const boards = 5;
    for (let index = 0; index < boards; index += 1) {
        const z = position[2] - depth / 2 + (depth / boards) * (index + 0.5);
        kit.box([width, 0.022, depth / boards * 0.82], [position[0], deckY, z], { slot });
    }
    for (const x of [-width / 2 + 0.06, 0, width / 2 - 0.06]) {
        kit.box([0.09, 0.09, depth], [position[0] + x, deckY - 0.06, position[2]], { slot });
    }
    for (const z of [-depth / 2 + 0.07, depth / 2 - 0.07]) {
        kit.box([width, 0.02, 0.09], [position[0], position[1] + 0.01, position[2] + z], { slot });
    }
}
