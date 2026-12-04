/*============================================================================================================================================
                                                           INDUSTRIAL.TS
============================================================================================================================================*/
// 🏭 Parametric industrial props: pipe runs, ducts, bollards, light poles, barriers, pallet racks, sign gantries.

import { buildPallet } from './common';
import { channelsOf, e, f, i, b, c, when } from './specs';
import type { ComponentDefinition } from '../core/types';

const CATEGORY = 'Industrial';

const pipeRun: ComponentDefinition = {
    id: 'pipe-run',
    name: 'Pipe Run',
    category: CATEGORY,
    description: 'Straight process pipe with flanges, supports, optional insulation and an isolation valve.',
    tags: ['pipe', 'process', 'mep', 'industrial'],
    signature: '6 m · DN150',
    params: [
        f('length', 'Length', 'Dimensions', 6, 0.5, 30, 0.25, { unit: 'm' }),
        f('diameter', 'Outside diameter', 'Dimensions', 0.168, 0.03, 0.8, 0.005, { unit: 'm' }),
        f('elevation', 'Centreline height', 'Dimensions', 1.2, 0.3, 6, 0.05, { unit: 'm' }),
        i('flanges', 'Flange pairs', 'Design', 3, 0, 12),
        b('supports', 'Supports', 'Design', true),
        i('supportCount', 'Support count', 'Design', 3, 1, 12, { visibleWhen: when('supports', 'truthy') }),
        b('insulation', 'Insulation', 'Design', false),
        f('insulationThickness', 'Insulation thickness', 'Design', 0.05, 0.01, 0.2, 0.005, {
            unit: 'm',
            visibleWhen: when('insulation', 'truthy'),
        }),
        b('valve', 'Isolation valve', 'Design', false),
        c('pipeColor', 'Pipe', 'Colour', '#8f969d', 'metal'),
        c('flangeColor', 'Flanges', 'Colour', '#5c646c', 'metal'),
        c('insulationColor', 'Insulation', 'Colour', '#d8d4c8', 'matte', { visibleWhen: when('insulation', 'truthy') }),
        c('valveColor', 'Valve', 'Colour', '#c0392b', 'satin', { visibleWhen: when('valve', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const length = ctx.num('length');
        const diameter = ctx.num('diameter');
        const elevation = ctx.num('elevation');
        const radius = diameter / 2;

        kit.cylinder({ radius, height: length, position: [0, elevation, 0], axis: 'x', segments: 24, slot: 'pipeColor' });

        if (ctx.bool('insulation')) {
            const extra = ctx.num('insulationThickness');
            kit.cylinder({ radius: radius + extra, height: length * 0.96, position: [0, elevation, 0], axis: 'x', segments: 24, slot: 'insulationColor' });
            kit.cylinder({ radius: radius + extra * 1.15, height: 0.03, position: [-length * 0.48, elevation, 0], axis: 'x', segments: 24, slot: 'flangeColor' });
            kit.cylinder({ radius: radius + extra * 1.15, height: 0.03, position: [length * 0.48, elevation, 0], axis: 'x', segments: 24, slot: 'flangeColor' });
        }

        const flanges = Math.max(0, Math.round(ctx.num('flanges')));
        for (let index = 0; index < flanges; index += 1) {
            const x = flanges === 1 ? 0 : -length / 2 + (length * (index + 1)) / (flanges + 1);
            kit.cylinder({ radius: radius * 1.35, height: 0.035, position: [x, elevation, 0], axis: 'x', segments: 24, slot: 'flangeColor' });
            kit.cylinder({ radius: radius * 1.05, height: 0.06, position: [x + 0.015, elevation, 0], axis: 'x', segments: 20, slot: 'flangeColor' });
        }

        if (ctx.bool('supports')) {
            const supports = Math.max(1, Math.round(ctx.num('supportCount')));
            for (let index = 0; index < supports; index += 1) {
                const x = supports === 1 ? 0 : -length / 2 + (length * index) / Math.max(1, supports - 1);
                kit.box([0.06, elevation - radius, 0.06], [x, (elevation - radius) / 2, 0], { slot: 'flangeColor' });
                kit.box([0.16, 0.02, 0.16], [x, 0.01, 0], { slot: 'flangeColor' });
                kit.torus({ radius: radius + 0.02, tube: 0.012, position: [x, elevation, 0], rotation: [0, Math.PI / 2, 0], slot: 'flangeColor' });
            }
        }

        if (ctx.bool('valve')) {
            const x = length * 0.18;
            kit.cylinder({ radius: radius * 1.8, height: 0.11, position: [x, elevation, 0], axis: 'x', segments: 24, slot: 'valveColor' });
            kit.box([0.1, 0.32, 0.1], [x, elevation + radius + 0.16, 0], { slot: 'valveColor' });
            kit.cylinder({ radius: 0.018, height: 0.14, position: [x, elevation + radius + 0.3, 0], segments: 12, slot: 'valveColor' });
            kit.torus({ radius: 0.1, tube: 0.014, position: [x, elevation + radius + 0.37, 0], rotation: [Math.PI / 2, 0, 0], slot: 'valveColor' });
        }
    },
};

const duct: ComponentDefinition = {
    id: 'duct',
    name: 'Rectangular Duct',
    category: CATEGORY,
    description: 'HVAC duct run with slip joints, hanger brackets and optional external lagging.',
    tags: ['duct', 'hvac', 'mep', 'industrial'],
    signature: '4 m · 600 × 400',
    params: [
        f('length', 'Length', 'Dimensions', 4, 0.5, 20, 0.25, { unit: 'm' }),
        f('width', 'Width', 'Dimensions', 0.6, 0.15, 2, 0.05, { unit: 'm' }),
        f('height', 'Height', 'Dimensions', 0.4, 0.15, 1.5, 0.05, { unit: 'm' }),
        f('elevation', 'Soffit height', 'Dimensions', 3.2, 1.5, 8, 0.1, { unit: 'm' }),
        i('joints', 'Joints', 'Design', 3, 0, 12),
        b('hangers', 'Hangers', 'Design', true),
        i('hangerCount', 'Hanger count', 'Design', 4, 1, 12, { visibleWhen: when('hangers', 'truthy') }),
        b('lagging', 'External lagging', 'Design', false),
        f('laggingThickness', 'Lagging thickness', 'Design', 0.04, 0.01, 0.12, 0.005, {
            unit: 'm',
            visibleWhen: when('lagging', 'truthy'),
        }),
        c('ductColor', 'Duct', 'Colour', '#9aa2a9', 'metal'),
        c('jointColor', 'Joints', 'Colour', '#5d656d', 'metal'),
        c('laggingColor', 'Lagging', 'Colour', '#cfcbc0', 'matte', { visibleWhen: when('lagging', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const length = ctx.num('length');
        const width = ctx.num('width');
        const height = ctx.num('height');
        const elevation = ctx.num('elevation');

        kit.box([length, height, width], [0, elevation, 0], { slot: 'ductColor' });
        for (const side of [-1, 1]) {
            kit.box([length, 0.02, 0.02], [0, elevation + side * height / 2, width / 2], { slot: 'jointColor' });
        }

        if (ctx.bool('lagging')) {
            const extra = ctx.num('laggingThickness');
            kit.box([length * 0.97, height + extra * 2, width + extra * 2], [0, elevation, 0], { slot: 'laggingColor' });
        }

        const joints = Math.max(0, Math.round(ctx.num('joints')));
        for (let index = 0; index < joints; index += 1) {
            const x = joints === 1 ? 0 : -length / 2 + (length * (index + 1)) / (joints + 1);
            kit.box([0.035, height + 0.03, width + 0.03], [x, elevation, 0], { slot: 'jointColor' });
        }

        if (ctx.bool('hangers')) {
            const count = Math.max(1, Math.round(ctx.num('hangerCount')));
            for (let index = 0; index < count; index += 1) {
                const x = count === 1 ? 0 : -length / 2 + (length * index) / (count - 1);
                kit.box([0.05, 0.05, width + 0.14], [x, elevation - height / 2 - 0.025, 0], { slot: 'jointColor' });
                const drop = 3.6 - (elevation + height / 2);
                if (drop > 0.05) {
                    kit.box([0.012, drop, 0.012], [x, elevation + height / 2 + drop / 2, width / 2 + 0.05], { slot: 'jointColor' });
                    kit.box([0.012, drop, 0.012], [x, elevation + height / 2 + drop / 2, -width / 2 - 0.05], { slot: 'jointColor' });
                }
            }
        }
    },
};

const bollard: ComponentDefinition = {
    id: 'bollard',
    name: 'Bollard',
    category: CATEGORY,
    description: 'Impact bollard with domed or flat cap, base flange and reflective hazard bands.',
    tags: ['bollard', 'street', 'safety', 'prop'],
    signature: '1.0 m · dome cap',
    params: [
        f('height', 'Height', 'Dimensions', 1.0, 0.4, 1.6, 0.05, { unit: 'm' }),
        f('diameter', 'Diameter', 'Dimensions', 0.14, 0.06, 0.4, 0.01, { unit: 'm' }),
        e('cap', 'Cap', 'Design', 'dome', ['dome', 'flat', 'ring']),
        b('basePlate', 'Base plate', 'Design', true),
        i('bands', 'Reflective bands', 'Design', 2, 0, 5),
        c('bodyColor', 'Body', 'Colour', '#c7cbd0', 'metal'),
        c('bandColor', 'Bands', 'Colour', '#e8b800', 'satin', { visibleWhen: when('bands', 'gt', 0) }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const height = ctx.num('height');
        const radius = ctx.num('diameter') / 2;
        const cap = ctx.str('cap', 'dome');

        kit.cylinder({ radius, height, position: [0, height / 2, 0], segments: 22, slot: 'bodyColor' });
        if (cap === 'dome') {
            kit.sphere({ radius, position: [0, height, 0], segments: 20, slot: 'bodyColor' });
        } else if (cap === 'ring') {
            kit.torus({ radius: radius * 0.9, tube: radius * 0.22, position: [0, height, 0], rotation: [Math.PI / 2, 0, 0], slot: 'bodyColor' });
        } else {
            kit.cylinder({ radius: radius * 1.05, height: 0.025, position: [0, height + 0.012, 0], segments: 22, slot: 'bodyColor' });
        }

        if (ctx.bool('basePlate')) {
            kit.cylinder({ radius: radius * 2.1, height: 0.022, position: [0, 0.011, 0], segments: 26, slot: 'bodyColor' });
        }

        const bands = Math.max(0, Math.round(ctx.num('bands')));
        for (let index = 0; index < bands; index += 1) {
            const y = height * 0.55 + index * 0.09;
            kit.cylinder({ radius: radius * 1.03, height: 0.055, position: [0, y, 0], segments: 22, slot: 'bandColor' });
        }
    },
};

const lightPole: ComponentDefinition = {
    id: 'light-pole',
    name: 'Light Pole',
    category: CATEGORY,
    description: 'Tapered street light column with outreach arm, luminaire, base flange and optional banner brackets.',
    tags: ['light', 'street', 'pole', 'urban'],
    signature: '8 m · 1.5 m arm',
    params: [
        f('height', 'Height', 'Dimensions', 8, 3, 16, 0.5, { unit: 'm' }),
        f('baseDiameter', 'Base diameter', 'Dimensions', 0.22, 0.08, 0.5, 0.01, { unit: 'm' }),
        f('topDiameter', 'Top diameter', 'Dimensions', 0.11, 0.04, 0.3, 0.01, { unit: 'm' }),
        f('armLength', 'Arm length', 'Design', 1.5, 0, 4, 0.1, { unit: 'm' }),
        f('armRise', 'Arm rise', 'Design', 0.5, 0, 2, 0.05, { unit: 'm' }),
        e('luminaire', 'Luminaire', 'Design', 'led-head', ['led-head', 'flood', 'lantern']),
        b('baseFlange', 'Base flange', 'Design', true),
        b('banner', 'Banner brackets', 'Design', false),
        c('poleColor', 'Pole', 'Colour', '#8a9199', 'metal'),
        c('lensColor', 'Lens', 'Colour', '#f4e6c8', 'emissive'),
        c('accentColor', 'Banner', 'Colour', '#2f6f8f', 'matte', { visibleWhen: when('banner', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const height = ctx.num('height');
        const base = ctx.num('baseDiameter') / 2;
        const top = ctx.num('topDiameter') / 2;
        const arm = ctx.num('armLength');

        kit.cylinder({ radius: base, radiusTop: top, height, position: [0, height / 2, 0], segments: 24, slot: 'poleColor' });
        if (ctx.bool('baseFlange')) {
            kit.cylinder({ radius: base * 2.3, height: 0.05, position: [0, 0.025, 0], segments: 28, slot: 'poleColor' });
            kit.cylinder({ radius: base * 1.25, height: 0.18, position: [0, 0.14, 0], segments: 24, slot: 'poleColor' });
        }

        const armStart: [number, number, number] = [0, height - 0.25, 0];
        const armEnd: [number, number, number] = [arm, height - 0.25 + ctx.num('armRise'), 0];
        if (arm > 0.01) {
            kit.beam(armStart, armEnd, 0.075, 0.075, 'poleColor');
            kit.cylinder({ radius: 0.05, height: 0.22, position: [arm * 0.55, height - 0.2 + ctx.num('armRise') / 2 + 0.05, 0], segments: 12, slot: 'poleColor' });
        }

        const luminaire = ctx.str('luminaire', 'led-head');
        const headX = arm > 0.01 ? arm : 0.16;
        const headY = height - 0.25 + ctx.num('armRise');
        if (luminaire === 'flood') {
            kit.box([0.34, 0.12, 0.24], [headX, headY, 0], { rotation: [0, 0, -0.18], slot: 'poleColor' });
            kit.box([0.26, 0.02, 0.18], [headX + 0.02, headY - 0.07, 0], { rotation: [0, 0, -0.18], slot: 'lensColor' });
        } else if (luminaire === 'lantern') {
            kit.cylinder({ radiusTop: 0.02, radius: 0.16, height: 0.22, position: [headX, headY + 0.11, 0], segments: 4, slot: 'lensColor' });
            kit.cone({ radius: 0.2, height: 0.12, position: [headX, headY + 0.28, 0], segments: 4, slot: 'poleColor' });
            kit.cylinder({ radius: 0.03, height: 0.08, position: [headX, headY - 0.04, 0], segments: 8, slot: 'poleColor' });
        } else {
            kit.box([0.42, 0.1, 0.18], [headX, headY, 0], { slot: 'poleColor' });
            kit.box([0.36, 0.015, 0.13], [headX, headY - 0.055, 0], { slot: 'lensColor' });
            kit.box([0.08, 0.06, 0.1], [headX - 0.2, headY + 0.03, 0], { slot: 'poleColor' });
        }

        if (ctx.bool('banner')) {
            for (const side of [-1, 1]) {
                kit.box([0.03, 0.03, 0.5], [0, height * 0.62, side * 0.28], { slot: 'poleColor' });
                kit.box([0.02, 0.7, 0.36], [0, height * 0.55, side * 0.32], { slot: 'accentColor' });
            }
        }
    },
};

const barrier: ComponentDefinition = {
    id: 'barrier',
    name: 'Jersey Barrier',
    category: CATEGORY,
    description: 'Precast traffic barrier with sloped profile, lifting eyes and reflective strips.',
    tags: ['barrier', 'traffic', 'concrete', 'safety'],
    signature: '2 m · jersey profile',
    params: [
        f('length', 'Length', 'Dimensions', 2, 0.6, 4, 0.1, { unit: 'm' }),
        f('height', 'Height', 'Dimensions', 0.81, 0.4, 1.2, 0.01, { unit: 'm' }),
        f('baseWidth', 'Base width', 'Dimensions', 0.6, 0.25, 1, 0.05, { unit: 'm' }),
        f('topWidth', 'Top width', 'Dimensions', 0.22, 0.1, 0.5, 0.01, { unit: 'm' }),
        b('stripes', 'Reflective strips', 'Design', true),
        b('liftingEyes', 'Lifting eyes', 'Design', true),
        c('concreteColor', 'Concrete', 'Colour', '#b9b4a8', 'matte'),
        c('stripeColor', 'Stripes', 'Colour', '#e6e2d8', 'satin', { visibleWhen: when('stripes', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const length = ctx.num('length');
        const height = ctx.num('height');
        const baseWidth = ctx.num('baseWidth');
        const topWidth = ctx.num('topWidth');
        const profile: Array<[number, number]> = [
            [-baseWidth / 2, 0],
            [baseWidth / 2, 0],
            [topWidth / 2 + 0.06, height * 0.34],
            [topWidth / 2, height * 0.55],
            [topWidth / 2, height],
            [-topWidth / 2, height],
            [-topWidth / 2, height * 0.55],
            [-topWidth / 2 - 0.06, height * 0.34],
        ];

        kit.extrude(profile, length, [0, 0, 0], [0, -Math.PI / 2, 0], 'concreteColor');

        if (ctx.bool('stripes')) {
            for (const z of [-length / 4, length / 4]) {
                kit.box([0.012, height * 0.16, topWidth * 0.86], [0, height - height * 0.2, z], { slot: 'stripeColor' });
            }
        }

        if (ctx.bool('liftingEyes')) {
            for (const z of [-length * 0.3, length * 0.3]) {
                kit.torus({ radius: 0.035, tube: 0.01, position: [0, height + 0.01, z], rotation: [Math.PI / 2, 0, 0], slot: 'concreteColor' });
            }
        }
    },
};

const palletRack: ComponentDefinition = {
    id: 'pallet-rack',
    name: 'Pallet Rack',
    category: CATEGORY,
    description: 'Selective pallet racking with upright frames, load beams, decking and optional pallet loads.',
    tags: ['rack', 'storage', 'warehouse', 'industrial'],
    signature: '3 bays · 3 levels',
    params: [
        i('bays', 'Bays', 'Dimensions', 3, 1, 6),
        f('bayWidth', 'Bay width', 'Dimensions', 2.7, 1, 3.6, 0.1, { unit: 'm' }),
        f('depth', 'Depth', 'Dimensions', 1.1, 0.5, 2, 0.05, { unit: 'm' }),
        f('height', 'Height', 'Dimensions', 5, 1.5, 12, 0.1, { unit: 'm' }),
        i('levels', 'Levels', 'Dimensions', 3, 1, 8),
        f('beamHeight', 'Beam depth', 'Design', 0.14, 0.08, 0.3, 0.01, { unit: 'm' }),
        b('decking', 'Decking panels', 'Design', true),
        b('pallets', 'Pallet loads', 'Design', false),
        c('uprightColor', 'Uprights', 'Colour', '#c0642f', 'metal'),
        c('beamColor', 'Beams', 'Colour', '#2f5c8a', 'metal'),
        c('deckColor', 'Decking', 'Colour', '#8a8f94', 'metal', { visibleWhen: when('decking', 'truthy') }),
        c('palletColor', 'Pallets', 'Colour', '#b28a55', 'matte', { visibleWhen: when('pallets', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const bays = Math.max(1, Math.round(ctx.num('bays')));
        const bayWidth = ctx.num('bayWidth');
        const depth = ctx.num('depth');
        const height = ctx.num('height');
        const levels = Math.max(1, Math.round(ctx.num('levels')));
        const beamHeight = ctx.num('beamHeight');
        const totalWidth = bays * bayWidth;

        for (let bay = 0; bay <= bays; bay += 1) {
            const x = -totalWidth / 2 + bayWidth * bay;
            for (const side of [-1, 1]) {
                const z = side * (depth / 2 - 0.05);
                kit.box([0.08, height, 0.08], [x, height / 2, z], { slot: 'uprightColor' });
                kit.box([0.08, 0.02, depth], [x, 0.01, 0], { slot: 'uprightColor' });
                // bracing between uprights of the frame
                for (let brace = 0; brace < Math.floor(height / 1.2); brace += 1) {
                    const y0 = brace * 1.2 + 0.1;
                    const y1 = Math.min(height, y0 + 1.2);
                    kit.beam([x, y0, z], [x, y1, -z], 0.025, 0.025, 'uprightColor');
                }
            }
        }

        for (let level = 1; level <= levels; level += 1) {
            const y = (height / (levels + 1)) * level + 0.12;
            for (let bay = 0; bay < bays; bay += 1) {
                const x = -totalWidth / 2 + bayWidth * (bay + 0.5);
                for (const side of [-1, 1]) {
                    kit.box([bayWidth - 0.08, beamHeight, 0.06], [x, y, side * (depth / 2 - 0.06)], { slot: 'beamColor' });
                }
                kit.box([0.1, beamHeight * 0.9, depth - 0.12], [-totalWidth / 2 + bayWidth * bay + 0.04, y, 0], { slot: 'beamColor' });
                kit.box([0.1, beamHeight * 0.9, depth - 0.12], [-totalWidth / 2 + bayWidth * (bay + 1) - 0.04, y, 0], { slot: 'beamColor' });

                if (ctx.bool('decking')) {
                    const panels = Math.max(1, Math.round(bayWidth / 0.4));
                    for (let panel = 0; panel < panels; panel += 1) {
                        kit.box([bayWidth / panels - 0.01, 0.02, depth - 0.1], [x - bayWidth / 2 + (bayWidth / panels) * (panel + 0.5), y + beamHeight / 2 + 0.01, 0], {
                            slot: 'deckColor',
                        });
                    }
                }

                if (ctx.bool('pallets')) {
                    const palletCount = bayWidth > 2 ? 2 : 1;
                    for (let pallet = 0; pallet < palletCount; pallet += 1) {
                        const px = x - bayWidth / 2 + (bayWidth / palletCount) * (pallet + 0.5);
                        const baseY = y + beamHeight / 2 + 0.02;
                        buildPallet(kit, [px, baseY, 0], Math.min(1.1, bayWidth / palletCount - 0.08), depth - 0.16, 'palletColor');
                        kit.box([Math.min(1, bayWidth / palletCount - 0.12), 0.55, depth - 0.24], [px, baseY + 0.42, 0], { slot: 'palletColor' });
                    }
                }
            }
        }
    },
};

const signGantry: ComponentDefinition = {
    id: 'sign-gantry',
    name: 'Sign Gantry',
    category: CATEGORY,
    description: 'Overhead sign gantry with truss beam, posts, sign panel and service walkway.',
    tags: ['gantry', 'sign', 'road', 'structure'],
    signature: '9 m span · sign panel',
    params: [
        f('span', 'Span', 'Dimensions', 9, 3, 24, 0.5, { unit: 'm' }),
        f('height', 'Clearance height', 'Dimensions', 5.5, 2.5, 10, 0.1, { unit: 'm' }),
        f('postDiameter', 'Post diameter', 'Dimensions', 0.35, 0.15, 0.7, 0.01, { unit: 'm' }),
        f('trussDepth', 'Truss depth', 'Design', 0.9, 0.4, 2, 0.05, { unit: 'm' }),
        i('bays', 'Truss bays', 'Design', 8, 2, 20),
        f('signWidth', 'Sign width', 'Design', 3.6, 1, 8, 0.1, { unit: 'm' }),
        f('signHeight', 'Sign height', 'Design', 1.8, 0.8, 4, 0.1, { unit: 'm' }),
        f('signOffset', 'Sign offset', 'Design', 0, -3, 3, 0.1, { unit: 'm' }),
        b('walkway', 'Service walkway', 'Design', false),
        c('structureColor', 'Structure', 'Colour', '#7f878f', 'metal'),
        c('signColor', 'Sign face', 'Colour', '#1f6b3c', 'satin'),
        c('signTextColor', 'Legend', 'Colour', '#f2f4f1', 'matte'),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const span = ctx.num('span');
        const height = ctx.num('height');
        const postRadius = ctx.num('postDiameter') / 2;
        const depth = ctx.num('trussDepth');
        const bays = Math.max(2, Math.round(ctx.num('bays')));

        for (const side of [-1, 1]) {
            const x = side * (span / 2 - postRadius);
            kit.cylinder({ radius: postRadius, height: height + depth, position: [x, (height + depth) / 2, 0], segments: 22, slot: 'structureColor' });
            kit.cylinder({ radius: postRadius * 1.9, height: 0.06, position: [x, 0.03, 0], segments: 24, slot: 'structureColor' });
            kit.box([0.05, 0.05, 0.9], [x, height + depth / 2, 0], { slot: 'structureColor' });
        }

        for (const y of [height, height + depth]) {
            kit.cylinder({ radius: 0.06, height: span, position: [0, y, 0], axis: 'x', segments: 14, slot: 'structureColor' });
        }
        for (let bay = 0; bay <= bays; bay += 1) {
            const x = -span / 2 + (span * bay) / bays;
            kit.cylinder({ radius: 0.03, height: depth, position: [x, height + depth / 2, 0], segments: 8, slot: 'structureColor' });
            if (bay < bays) {
                const nextX = -span / 2 + (span * (bay + 1)) / bays;
                const flip = bay % 2 === 0 ? 1 : -1;
                kit.beam([x, height + (flip > 0 ? 0 : depth), 0], [nextX, height + (flip > 0 ? depth : 0), 0], 0.035, 0.035, 'structureColor');
            }
        }

        const signX = ctx.num('signOffset');
        const signWidth = Math.min(ctx.num('signWidth'), span - 0.6);
        const signHeight = ctx.num('signHeight');
        const signY = height + depth + signHeight / 2 + 0.06;

        kit.box([signWidth, signHeight, 0.09], [signX, height + signHeight / 2 + 0.1, 0.06], { slot: 'signColor' });
        for (let line = 0; line < 3; line += 1) {
            const lineWidth = signWidth * (0.62 - line * 0.12);
            kit.box([lineWidth, signHeight * 0.09, 0.012], [signX - signWidth * 0.08, height + signHeight * (0.68 - line * 0.24), 0.112], {
                slot: 'signTextColor',
            });
        }
        kit.box([0.06, signHeight * 0.5, 0.06], [signX - signWidth * 0.32, height + signHeight * 0.4, -0.02], { slot: 'structureColor' });
        kit.box([0.06, signHeight * 0.5, 0.06], [signX + signWidth * 0.32, Math.min(signY, height + signHeight) - signHeight * 0.4, -0.02], {
            slot: 'structureColor',
        });

        if (ctx.bool('walkway')) {
            kit.box([span - 0.4, 0.05, 0.7], [0, height - 0.03, -0.45], { slot: 'structureColor' });
            for (const side of [-1, 1]) {
                kit.beam([-span / 2 + 0.2, height, side * 0.1 - 0.45], [span / 2 - 0.2, height, side * 0.1 - 0.45], 0.04, 0.04, 'structureColor');
                kit.beam([-span / 2 + 0.2, height + 1.0, side * 0.1 - 0.45], [span / 2 - 0.2, height + 1.0, side * 0.1 - 0.45], 0.04, 0.04, 'structureColor');
                for (let index = 0; index <= 6; index += 1) {
                    const x = -span / 2 + 0.2 + ((span - 0.4) * index) / 6;
                    kit.box([0.04, 1.0, 0.04], [x, height + 0.5, side * 0.1 - 0.45], { slot: 'structureColor' });
                }
            }
        }
    },
};

export const industrialComponents: ComponentDefinition[] = [pipeRun, duct, bollard, lightPole, barrier, palletRack, signGantry];

for (const component of industrialComponents) {
    component.channels = channelsOf(component.params);
}
