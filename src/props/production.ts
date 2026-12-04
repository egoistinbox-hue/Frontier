/*============================================================================================================================================
                                                            PRODUCTION.TS
============================================================================================================================================*/
// 🎬 Procedural production equipment — the same prop families as the engine's ProductionEquipment .solidarc library.

import { channelsOf, e, f, i, b, c, when } from './specs';
import type { ComponentDefinition } from '../core/types';

const CATEGORY = 'Production';

//------------------------------------------------------------------------------------------------------------------------
//                                                     CINEMA CAMERA
//------------------------------------------------------------------------------------------------------------------------

const cinemaCamera: ComponentDefinition = {
    id: 'cinema-camera',
    name: 'Cinema Camera',
    category: CATEGORY,
    description: 'Large-format cinema body with lens, matte box, top handle, viewfinder and 15 mm studio rods.',
    tags: ['camera', 'cinema', 'production', 'camera-body'],
    signature: 'body + 50 mm lens',
    params: [
        f('bodyLength', 'Body length', 'Dimensions', 0.24, 0.12, 0.4, 0.005, { unit: 'm' }),
        f('bodyWidth', 'Body width', 'Dimensions', 0.14, 0.08, 0.24, 0.005, { unit: 'm' }),
        f('bodyHeight', 'Body height', 'Dimensions', 0.16, 0.08, 0.3, 0.005, { unit: 'm' }),
        f('lensLength', 'Lens length', 'Dimensions', 0.18, 0.06, 0.5, 0.005, { unit: 'm' }),
        f('lensDiameter', 'Lens diameter', 'Dimensions', 0.09, 0.04, 0.2, 0.005, { unit: 'm' }),
        b('matteBox', 'Matte box', 'Lens', true),
        b('followFocus', 'Follow focus', 'Lens', true),
        b('topHandle', 'Top handle', 'Body', true),
        b('viewfinder', 'Viewfinder', 'Body', true),
        b('rods', 'Studio rods', 'Body', true),
        f('rodsLength', 'Rod length', 'Body', 0.34, 0.15, 0.6, 0.01, { unit: 'm', visibleWhen: when('rods', 'truthy') }),
        c('bodyColor', 'Body', 'Colour', '#2c3138', 'metal'),
        c('accentColor', 'Accents', 'Colour', '#b98a33', 'polished'),
        c('lensColor', 'Lens barrel', 'Colour', '#1b1e22', 'satin'),
        c('glassColor', 'Glass', 'Colour', '#7fa8c4', 'glass'),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const length = ctx.num('bodyLength');
        const width = ctx.num('bodyWidth');
        const height = ctx.num('bodyHeight');
        const lensLength = ctx.num('lensLength');
        const lensRadius = ctx.num('lensDiameter') / 2;
        const bodyY = height / 2 + 0.06;

        kit.box([length, height, width], [0, bodyY, 0], { slot: 'bodyColor' });
        kit.box([length * 0.28, height * 0.65, width + 0.012], [-length * 0.3, bodyY, 0], { slot: 'accentColor' });
        kit.box([length * 0.3, height * 0.5, width * 0.9], [length * 0.18, bodyY + height * 0.2, 0], { slot: 'bodyColor' });

        // lens stack
        const lensX = length / 2;
        kit.cylinder({ radius: lensRadius, height: lensLength, position: [lensX + lensLength / 2, bodyY, 0], axis: 'x', segments: 24, slot: 'lensColor' });
        kit.cylinder({ radius: lensRadius * 1.12, height: 0.02, position: [lensX + lensLength * 0.35, bodyY, 0], axis: 'x', segments: 24, slot: 'accentColor' });
        kit.cylinder({ radius: lensRadius * 1.06, height: 0.015, position: [lensX + lensLength * 0.7, bodyY, 0], axis: 'x', segments: 24, slot: 'accentColor' });
        kit.cylinder({ radius: lensRadius * 0.92, height: 0.008, position: [lensX + lensLength + 0.004, bodyY, 0], axis: 'x', segments: 24, slot: 'glassColor' });

        if (ctx.bool('matteBox')) {
            const boxX = lensX + lensLength + 0.03;
            kit.box([0.09, lensRadius * 2.9, lensRadius * 3.2], [boxX, bodyY, 0], { slot: 'bodyColor' });
            kit.box([0.012, lensRadius * 3.4, lensRadius * 3.7], [boxX - 0.045, bodyY, 0], { slot: 'accentColor' });
            for (const side of [-1, 1]) {
                kit.box([0.01, lensRadius * 1.5, lensRadius * 1.7], [boxX + 0.05, bodyY + side * lensRadius * 1.1, 0], { slot: 'bodyColor' });
            }
        }

        if (ctx.bool('followFocus')) {
            kit.cylinder({ radius: 0.035, height: 0.02, position: [lensX + lensLength * 0.5, bodyY - lensRadius - 0.045, width * 0.32], axis: 'z', segments: 18, slot: 'accentColor' });
            kit.box([0.02, 0.06, 0.02], [lensX + lensLength * 0.5, bodyY - lensRadius - 0.02, width * 0.3], { slot: 'bodyColor' });
        }

        if (ctx.bool('topHandle')) {
            kit.box([length * 0.8, 0.018, 0.05], [0, bodyY + height / 2 + 0.09, 0], { slot: 'bodyColor' });
            for (const side of [-1, 1]) {
                kit.box([0.03, 0.09, 0.05], [side * length * 0.32, bodyY + height / 2 + 0.045, 0], { slot: 'bodyColor' });
            }
            kit.box([0.1, 0.024, 0.045], [0, bodyY + height / 2 + 0.1, 0], { slot: 'accentColor' });
        }

        if (ctx.bool('viewfinder')) {
            kit.box([0.06, 0.05, 0.05], [-length * 0.28, bodyY + height / 2 + 0.03, 0], { slot: 'bodyColor' });
            kit.cylinder({ radius: 0.035, height: 0.09, position: [-length * 0.28 + 0.02, bodyY + height / 2 + 0.1, 0.06], axis: 'z', segments: 16, slot: 'bodyColor' });
            kit.cylinder({ radius: 0.03, height: 0.01, position: [-length * 0.28 + 0.02, bodyY + height / 2 + 0.1, 0.108], axis: 'z', segments: 16, slot: 'glassColor' });
        }

        if (ctx.bool('rods')) {
            const rodLength = ctx.num('rodsLength');
            for (const side of [-1, 1]) {
                kit.cylinder({
                    radius: 0.0075,
                    height: rodLength,
                    position: [length / 2 - rodLength / 2 + 0.02, bodyY - height / 2 - 0.035, side * 0.045],
                    axis: 'x',
                    segments: 12,
                    slot: 'accentColor',
                });
            }
            kit.box([0.03, 0.05, width * 1.05], [0, bodyY - height / 2 - 0.02, 0], { slot: 'bodyColor' });
        }

        // base plate with dovetail
        kit.box([length * 0.55, 0.03, width * 0.8], [0, 0.015, 0], { slot: 'accentColor' });
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    FLUID HEAD TRIPOD
//------------------------------------------------------------------------------------------------------------------------

const fluidHeadTripod: ComponentDefinition = {
    id: 'fluid-head-tripod',
    name: 'Fluid Head Tripod',
    category: CATEGORY,
    description: 'Three-stage tripod with spreader, levelling bowl and fluid head with pan bar.',
    tags: ['tripod', 'support', 'grip', 'production'],
    signature: '1.7 m · 75 mm bowl',
    params: [
        f('height', 'Working height', 'Dimensions', 1.7, 0.6, 2.4, 0.05, { unit: 'm' }),
        f('spread', 'Leg spread', 'Dimensions', 0.62, 0.3, 1.4, 0.02, { unit: 'm' }),
        f('legSize', 'Leg diameter', 'Dimensions', 0.038, 0.02, 0.07, 0.002, { unit: 'm' }),
        b('spreader', 'Ground spreader', 'Design', true),
        b('panBar', 'Pan bar', 'Design', true),
        b('quickRelease', 'Quick release plate', 'Design', true),
        f('bowlSize', 'Bowl diameter', 'Design', 0.1, 0.06, 0.16, 0.005, { unit: 'm' }),
        c('legColor', 'Legs', 'Colour', '#2b3036', 'metal'),
        c('headColor', 'Head', 'Colour', '#3c434b', 'metal'),
        c('accentColor', 'Clamps', 'Colour', '#c0742c', 'satin'),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const height = ctx.num('height');
        const spread = ctx.num('spread');
        const legSize = ctx.num('legSize');
        const bowl = ctx.num('bowlSize');
        const headHeight = 0.16;
        const apexY = height - headHeight;
        const apex: [number, number, number] = [0, apexY, 0];

        for (let index = 0; index < 3; index += 1) {
            const angle = (index / 3) * Math.PI * 2 + Math.PI / 6;
            const foot: [number, number, number] = [Math.cos(angle) * spread, 0.012, Math.sin(angle) * spread];
            kit.beam(apex, foot, legSize, legSize, 'legColor');
            kit.cylinder({ radius: legSize * 0.9, height: 0.16, position: [0, apexY - 0.1, 0], segments: 14, slot: 'headColor' });
            // upper casting where the leg enters the crown
            const upper: [number, number, number] = [foot[0] * 0.16, apexY * 0.84, foot[2] * 0.16];
            kit.box([legSize * 2.1, 0.1, legSize * 1.6], upper, { rotation: [0, Math.atan2(foot[0], foot[2]), 0], slot: 'accentColor' });
            // rubber foot
            kit.sphere({ radius: legSize * 0.8, position: foot, segments: 10, slot: 'accentColor' });
            // mid clamp
            const t = 0.55;
            kit.cylinder({
                radius: legSize * 0.75,
                height: 0.05,
                position: [foot[0] * t, apexY * (1 - t), foot[2] * t],
                segments: 12,
                slot: 'accentColor',
            });
        }

        if (ctx.bool('spreader')) {
            const t = 0.12;
            const points = [0, 1, 2].map((index) => {
                const angle = (index / 3) * Math.PI * 2 + Math.PI / 6;
                return [Math.cos(angle) * spread * (1 - t), apexY * t * 0.9, Math.sin(angle) * spread * (1 - t)] as [number, number, number];
            });
            for (let index = 0; index < 3; index += 1) {
                kit.beam(points[index], points[(index + 1) % 3], 0.012, 0.012, 'accentColor');
            }
        }

        kit.cylinder({ radius: bowl * 0.62, radiusTop: bowl * 0.5, height: 0.09, position: [0, apexY + 0.045, 0], segments: 22, slot: 'headColor' });
        kit.cylinder({ radius: bowl * 0.55, height: headHeight * 0.55, position: [0, apexY + 0.09 + headHeight * 0.28, 0], segments: 20, slot: 'headColor' });
        kit.box([0.14, 0.03, 0.1], [0, apexY + headHeight - 0.015, 0], { slot: 'headColor' });

        if (ctx.bool('panBar')) {
            kit.cylinder({ radius: 0.011, height: 0.42, position: [0.2, apexY + headHeight * 0.55, 0.05], axis: 'x', segments: 12, slot: 'headColor', rotation: [0, -0.5, 0] });
            kit.sphere({ radius: 0.022, position: [0.4, apexY + headHeight * 0.55, 0.13], segments: 12, slot: 'accentColor' });
        }

        if (ctx.bool('quickRelease')) {
            kit.box([0.15, 0.012, 0.09], [0, apexY + headHeight + 0.006, 0], { slot: 'headColor' });
            kit.box([0.03, 0.02, 0.03], [0.08, apexY + headHeight + 0.02, 0], { slot: 'accentColor' });
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                     WHEELED LIGHT STAND
//------------------------------------------------------------------------------------------------------------------------

const lightStand: ComponentDefinition = {
    id: 'wheeled-light-stand',
    name: 'Wheeled Light Stand',
    category: CATEGORY,
    description: 'Rolling combo stand with braked casters, riser column, baby pin and counterweight hook.',
    tags: ['stand', 'grip', 'lighting', 'production'],
    signature: '2.4 m · casters',
    params: [
        f('height', 'Height', 'Dimensions', 2.4, 0.8, 4, 0.05, { unit: 'm' }),
        f('spread', 'Base radius', 'Dimensions', 0.38, 0.2, 0.8, 0.02, { unit: 'm' }),
        f('columnDiameter', 'Column diameter', 'Dimensions', 0.045, 0.025, 0.08, 0.002, { unit: 'm' }),
        b('casters', 'Braked casters', 'Design', true),
        b('counterweight', 'Counterweight hook', 'Design', false),
        b('secondRiser', 'Second riser', 'Design', true),
        c('frameColor', 'Frame', 'Colour', '#23282e', 'metal'),
        c('accentColor', 'Casters & pin', 'Colour', '#c9762f', 'satin'),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const height = ctx.num('height');
        const spread = ctx.num('spread');
        const column = ctx.num('columnDiameter');
        const baseY = ctx.bool('casters') ? 0.09 : 0.02;

        for (let index = 0; index < 3; index += 1) {
            const angle = (index / 3) * Math.PI * 2;
            const foot: [number, number, number] = [Math.cos(angle) * spread, baseY, Math.sin(angle) * spread];
            kit.beam([0, baseY + 0.02, 0], foot, column * 0.55, column * 0.55, 'frameColor');
            if (ctx.bool('casters')) {
                kit.box([0.05, 0.02, 0.03], [foot[0], baseY - 0.03, foot[2]], { slot: 'accentColor' });
                kit.cylinder({ radius: 0.028, height: 0.022, position: [foot[0], baseY - 0.055, foot[2]], axis: 'z', segments: 14, slot: 'accentColor', rotation: [0, angle, 0] });
            } else {
                kit.cylinder({ radius: 0.024, height: 0.025, position: [foot[0], 0.0125, foot[2]], segments: 12, slot: 'accentColor' });
            }
        }

        kit.cylinder({ radius: column * 0.7, height: 0.16, position: [0, baseY + 0.08, 0], segments: 18, slot: 'frameColor' });
        kit.cylinder({ radius: column / 2, height: height * 0.55, position: [0, baseY + height * 0.28, 0], segments: 18, slot: 'frameColor' });
        kit.cylinder({ radius: column * 0.44, height: 0.06, position: [0, baseY + height * 0.56, 0], segments: 16, slot: 'accentColor' });

        if (ctx.bool('secondRiser')) {
            kit.cylinder({ radius: column * 0.36, height: height * 0.42, position: [0, baseY + height * 0.79, 0], segments: 16, slot: 'frameColor' });
            kit.cylinder({ radius: column * 0.42, height: 0.05, position: [0, baseY + height * 0.58, 0], segments: 16, slot: 'accentColor' });
        }

        const topY = baseY + height;
        kit.cylinder({ radius: 0.008, height: 0.06, position: [0, topY - 0.02, 0], segments: 10, slot: 'accentColor' });
        kit.cylinder({ radius: column * 0.55, height: 0.035, position: [0, topY - 0.05, 0], segments: 16, slot: 'frameColor' });

        if (ctx.bool('counterweight')) {
            kit.box([0.1, 0.012, 0.012], [0.06, baseY + 0.2, 0], { slot: 'accentColor' });
            kit.cylinder({ radius: 0.045, height: 0.1, position: [0.12, baseY + 0.14, 0], segments: 16, slot: 'frameColor' });
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                   PARABOLIC UMBRELLA
//------------------------------------------------------------------------------------------------------------------------

const umbrella: ComponentDefinition = {
    id: 'parabolic-umbrella',
    name: 'Parabolic Umbrella',
    category: CATEGORY,
    description: 'Deep parabolic modifier with ribs, centre shaft, tilt bracket and optional diffusion cover.',
    tags: ['umbrella', 'modifier', 'lighting', 'production'],
    signature: '1.5 m · silver',
    params: [
        f('diameter', 'Diameter', 'Dimensions', 1.5, 0.6, 3, 0.05, { unit: 'm' }),
        f('depth', 'Depth', 'Dimensions', 0.62, 0.2, 1.4, 0.02, { unit: 'm' }),
        i('ribs', 'Ribs', 'Design', 16, 6, 32),
        b('diffusion', 'Diffusion cover', 'Design', false),
        b('shaftBracket', 'Shaft bracket', 'Design', true),
        c('canopyColor', 'Canopy', 'Colour', '#cfd4d8', 'satin'),
        c('frameColor', 'Ribs & shaft', 'Colour', '#2c3238', 'metal'),
        c('diffusionColor', 'Diffusion', 'Colour', '#f2efe6', 'matte', { visibleWhen: when('diffusion', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const radius = ctx.num('diameter') / 2;
        const depth = ctx.num('depth');
        const ribs = Math.max(6, Math.round(ctx.num('ribs')));

        // canopy: half-ellipsoid dome sitting on its rim
        kit.dome({ radius, height: depth, position: [0, 0.02, 0], segments: 34, slot: 'canopyColor' });
        kit.torus({ radius: radius * 0.995, tube: 0.012, position: [0, 0.02, 0], rotation: [Math.PI / 2, 0, 0], slot: 'frameColor' });
        for (let index = 0; index < ribs; index += 1) {
            const angle = (index / ribs) * Math.PI * 2;
            const rim: [number, number, number] = [Math.cos(angle) * radius * 0.97, 0.02, Math.sin(angle) * radius * 0.97];
            const crown: [number, number, number] = [Math.cos(angle) * 0.04, depth * 0.98 + 0.02, Math.sin(angle) * 0.04];
            kit.beam(rim, crown, 0.008, 0.008, 'frameColor');
        }

        kit.cylinder({ radius: 0.012, height: depth + 0.5, position: [0, depth - 0.2, 0], segments: 12, slot: 'frameColor' });
        kit.cylinder({ radius: 0.02, height: 0.06, position: [0, depth - 0.5, 0], segments: 12, slot: 'frameColor' });

        if (ctx.bool('shaftBracket')) {
            kit.box([0.06, 0.05, 0.05], [0, depth - 0.42, 0.03], { slot: 'frameColor' });
            kit.cylinder({ radius: 0.014, height: 0.08, position: [0, depth - 0.42, 0.07], axis: 'z', segments: 12, slot: 'frameColor' });
        }

        if (ctx.bool('diffusion')) {
            kit.dome({ radius: radius * 1.03, height: depth * 1.03, position: [0, 0.015, 0], segments: 30, slot: 'diffusionColor' });
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       SOFTBOX
//------------------------------------------------------------------------------------------------------------------------

const softbox: ComponentDefinition = {
    id: 'softbox',
    name: 'Overhead Softbox',
    category: CATEGORY,
    description: 'Rectangular softbox with diffuser, four-batten frame, speed ring and rear strobe head.',
    tags: ['softbox', 'modifier', 'lighting', 'production'],
    signature: '1.8 × 1.2 m',
    params: [
        f('width', 'Width', 'Dimensions', 1.8, 0.4, 3.2, 0.05, { unit: 'm' }),
        f('height', 'Height', 'Dimensions', 1.2, 0.3, 2.4, 0.05, { unit: 'm' }),
        f('depth', 'Depth', 'Dimensions', 0.55, 0.15, 1.2, 0.02, { unit: 'm' }),
        i('battens', 'Frame battens', 'Design', 4, 3, 8),
        b('grid', 'Fabric grid', 'Design', false),
        b('strobeHead', 'Strobe head', 'Design', true),
        c('diffuserColor', 'Diffuser', 'Colour', '#f4f1e8', 'matte'),
        c('frameColor', 'Frame', 'Colour', '#23282d', 'metal'),
        c('headColor', 'Head', 'Colour', '#3b4249', 'metal'),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const width = ctx.num('width');
        const height = ctx.num('height');
        const depth = ctx.num('depth');
        const ringRadius = Math.min(width, height) * 0.16;

        kit.box([width * 0.965, height * 0.965, 0.008], [0, 0, -0.06], { slot: 'diffuserColor' });
        for (const side of [-1, 1]) {
            kit.box([width + 0.04, 0.045, 0.09], [0, side * (height / 2 + 0.01), -0.02], { slot: 'frameColor' });
            kit.box([0.045, height + 0.04, 0.09], [side * (width / 2 + 0.01), 0, -0.02], { slot: 'frameColor' });
        }

        // frame battens run from the diffuser corners back to the speed ring
        const corners: Array<[number, number, number]> = [
            [-width / 2, height / 2, 0],
            [width / 2, height / 2, 0],
            [width / 2, -height / 2, 0],
            [-width / 2, -height / 2, 0],
        ];
        for (const corner of corners) {
            kit.beam(corner, [0, 0, -depth], 0.014, 0.014, 'frameColor');
        }
        for (let index = 0; index < 4; index += 1) {
            const a = corners[index];
            const b = corners[(index + 1) % 4];
            kit.beam(a, b, 0.012, 0.012, 'frameColor');
        }

        kit.torus({ radius: ringRadius, tube: 0.016, position: [0, 0, -depth], slot: 'frameColor' });
        kit.cylinder({ radius: ringRadius * 0.85, height: 0.03, position: [0, 0, -depth], axis: 'z', segments: 20, slot: 'frameColor' });

        if (ctx.bool('strobeHead')) {
            kit.box([0.14, 0.14, 0.18], [0, 0, -depth - 0.1], { slot: 'headColor' });
            kit.cylinder({ radius: 0.05, height: 0.06, position: [0, 0, -depth - 0.02], axis: 'z', segments: 18, slot: 'headColor' });
            kit.box([0.05, 0.05, 0.12], [0, 0.09, -depth - 0.12], { slot: 'frameColor' });
            kit.cylinder({ radius: 0.012, height: 0.12, position: [0, -0.15, -depth - 0.06], segments: 12, slot: 'frameColor' });
            kit.cylinder({ radius: 0.03, height: 0.03, position: [0, -0.21, -depth - 0.06], segments: 14, slot: 'frameColor' });
        }

        if (ctx.bool('grid')) {
            kit.box([width * 0.98, height * 0.98, 0.02], [0, 0, 0.02], { slot: 'frameColor' });
        }

        void ctx.num('battens');
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                        LED PANEL
//------------------------------------------------------------------------------------------------------------------------

const ledPanel: ComponentDefinition = {
    id: 'led-panel',
    name: 'LED Panel',
    category: CATEGORY,
    description: 'Bi-colour LED soft light with yoke, barn doors, diffuser and stand receiver.',
    tags: ['led', 'panel', 'lighting', 'production'],
    signature: '0.6 × 0.4 m · yoke',
    params: [
        f('width', 'Width', 'Dimensions', 0.6, 0.2, 1.4, 0.02, { unit: 'm' }),
        f('height', 'Height', 'Dimensions', 0.4, 0.15, 1, 0.02, { unit: 'm' }),
        f('thickness', 'Thickness', 'Dimensions', 0.09, 0.03, 0.2, 0.005, { unit: 'm' }),
        f('yokeHeight', 'Yoke height', 'Design', 0.2, 0.06, 0.4, 0.01, { unit: 'm' }),
        b('barnDoors', 'Barn doors', 'Design', true),
        b('diffuser', 'Diffuser', 'Design', true),
        i('bars', 'LED bars', 'Design', 5, 2, 12),
        c('bodyColor', 'Body', 'Colour', '#24292f', 'metal'),
        c('emitterColor', 'Emitter', 'Colour', '#f3e7c9', 'emissive'),
        c('frameColor', 'Yoke', 'Colour', '#363d45', 'metal'),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const width = ctx.num('width');
        const height = ctx.num('height');
        const thickness = ctx.num('thickness');
        const yokeHeight = ctx.num('yokeHeight');

        kit.box([width, height, thickness], [0, 0, 0], { slot: 'bodyColor' });

        const bars = Math.max(2, Math.round(ctx.num('bars')));
        for (let index = 0; index < bars; index += 1) {
            const x = -width / 2 + 0.03 + ((width - 0.06) * (index + 0.5)) / bars;
            kit.box([(width - 0.06) / bars * 0.82, height - 0.05, 0.006], [x, 0, thickness / 2 + 0.003], { slot: 'emitterColor' });
        }

        if (ctx.bool('diffuser')) {
            kit.box([width * 0.98, height * 0.98, 0.006], [0, 0, thickness / 2 + 0.018], { slot: 'emitterColor' });
        }

        if (ctx.bool('barnDoors')) {
            const flap = Math.max(width, height) * 0.36;
            const angle = 0.95;
            const forward = (flap / 2) * Math.sin(angle);
            const reach = (flap / 2) * Math.cos(angle);
            const z = thickness / 2 + forward;

            kit.box([width * 1.02, flap, 0.007], [0, height / 2 + reach, z], { rotation: [angle, 0, 0], slot: 'bodyColor' });
            kit.box([width * 1.02, flap, 0.007], [0, -(height / 2 + reach), z], { rotation: [-angle, 0, 0], slot: 'bodyColor' });
            kit.box([flap, height * 1.02, 0.007], [-(width / 2 + reach), 0, z], { rotation: [0, angle, 0], slot: 'bodyColor' });
            kit.box([flap, height * 1.02, 0.007], [width / 2 + reach, 0, z], { rotation: [0, -angle, 0], slot: 'bodyColor' });
        }

        // yoke + receiver
        for (const side of [-1, 1]) {
            kit.beam([side * width * 0.52, 0, 0], [side * width * 0.42, -height / 2 - yokeHeight, 0], 0.018, 0.018, 'frameColor');
        }
        kit.beam([-width * 0.42, -height / 2 - yokeHeight, 0], [width * 0.42, -height / 2 - yokeHeight, 0], 0.026, 0.026, 'frameColor');
        kit.cylinder({ radius: 0.028, height: 0.03, position: [0, -height / 2 - yokeHeight - 0.01, 0], segments: 16, slot: 'frameColor' });
        kit.cylinder({ radius: 0.009, height: 0.05, position: [0, -height / 2 - yokeHeight - 0.04, 0], segments: 10, slot: 'frameColor' });
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                   BARN DOOR FRESNEL
//------------------------------------------------------------------------------------------------------------------------

const fresnel: ComponentDefinition = {
    id: 'barn-door-fresnel',
    name: 'Barn Door Fresnel',
    category: CATEGORY,
    description: 'Fresnel fixture with hinged barn doors, yoke, focus knob and cable tie-off.',
    tags: ['fresnel', 'fixture', 'lighting', 'production'],
    signature: '300 mm fresnel',
    params: [
        f('lensDiameter', 'Lens diameter', 'Dimensions', 0.3, 0.1, 0.6, 0.01, { unit: 'm' }),
        f('bodyLength', 'Body length', 'Dimensions', 0.42, 0.15, 0.8, 0.01, { unit: 'm' }),
        b('barnDoors', 'Barn doors', 'Design', true),
        b('yoke', 'Yoke', 'Design', true),
        b('cable', 'Cable tie-off', 'Design', false),
        c('bodyColor', 'Body', 'Colour', '#23272c', 'metal'),
        c('lensColor', 'Fresnel lens', 'Colour', '#dfe7ea', 'glass'),
        c('doorColor', 'Barn doors', 'Colour', '#2d3238', 'metal', { visibleWhen: when('barnDoors', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const radius = ctx.num('lensDiameter') / 2;
        const length = ctx.num('bodyLength');

        kit.cylinder({ radius, height: length * 0.6, position: [0, 0, -length * 0.2], axis: 'z', segments: 24, slot: 'bodyColor' });
        kit.cylinder({ radius: radius * 0.82, height: length * 0.45, position: [0, 0, -length * 0.62], axis: 'z', segments: 20, slot: 'bodyColor' });
        kit.torus({ radius: radius * 0.98, tube: 0.012, position: [0, 0, length * 0.1], slot: 'bodyColor' });
        kit.cylinder({ radius: radius * 0.95, height: 0.12, position: [0, 0, length * 0.16], axis: 'z', segments: 24, slot: 'bodyColor' });
        kit.torus({ radius: radius * 0.92, tube: 0.014, position: [0, 0, length * 0.225], slot: 'doorColor' });
        kit.cylinder({ radius: radius * 0.86, height: 0.012, position: [0, 0, length * 0.224], axis: 'z', segments: 26, slot: 'lensColor' });
        kit.cylinder({ radius: 0.03, height: 0.06, position: [radius * 0.75, 0, -length * 0.1], axis: 'x', segments: 14, slot: 'doorColor' });

        if (ctx.bool('barnDoors')) {
            const doorLength = radius * 1.15;
            for (let index = 0; index < 4; index += 1) {
                const angle = (index / 4) * Math.PI * 2 + Math.PI / 4;
                kit.box([doorLength, 0.008, radius * 1.7], [Math.cos(angle) * radius * 0.75, Math.sin(angle) * radius * 0.75, length * 0.27], {
                    rotation: [0, 0, angle - Math.PI / 2],
                    slot: 'doorColor',
                });
            }
        }

        if (ctx.bool('yoke')) {
            for (const side of [-1, 1]) {
                kit.beam([side * radius * 1.25, 0, -length * 0.2], [side * radius * 1.25, -radius * 1.9, -length * 0.2], 0.018, 0.018, 'bodyColor');
            }
            kit.beam([-radius * 1.25, -radius * 1.9, -length * 0.2], [radius * 1.25, -radius * 1.9, -length * 0.2], 0.028, 0.028, 'bodyColor');
            kit.cylinder({ radius: 0.026, height: 0.03, position: [0, -radius * 1.9 - 0.012, -length * 0.2], segments: 14, slot: 'bodyColor' });
        }

        if (ctx.bool('cable')) {
            kit.torus({ radius: 0.06, tube: 0.012, position: [0, radius * 0.9, -length * 0.55], rotation: [Math.PI / 2, 0, 0], slot: 'bodyColor' });
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      DOLLY TRACK
//------------------------------------------------------------------------------------------------------------------------

const dollyTrack: ComponentDefinition = {
    id: 'dolly-track',
    name: 'Dolly Track',
    category: CATEGORY,
    description: 'Straight or curved dolly track with steel rails, cross sleepers and levelling feet.',
    tags: ['track', 'dolly', 'grip', 'production'],
    signature: '6 m · straight',
    params: [
        e('layout', 'Layout', 'Dimensions', 'straight', ['straight', 'curved']),
        f('length', 'Length', 'Dimensions', 6, 1, 24, 0.25, {
            unit: 'm',
            visibleWhen: when('layout', 'eq', 'straight'),
        }),
        f('radius', 'Radius', 'Dimensions', 6, 1.5, 30, 0.25, {
            unit: 'm',
            visibleWhen: when('layout', 'eq', 'curved'),
        }),
        f('sweep', 'Sweep', 'Dimensions', 90, 15, 180, 5, {
            unit: '°',
            visibleWhen: when('layout', 'eq', 'curved'),
        }),
        f('gauge', 'Gauge', 'Dimensions', 0.62, 0.4, 0.9, 0.01, { unit: 'm' }),
        f('railDiameter', 'Rail diameter', 'Dimensions', 0.05, 0.02, 0.1, 0.002, { unit: 'm' }),
        f('sleeperSpacing', 'Sleeper spacing', 'Design', 0.9, 0.3, 2, 0.05, { unit: 'm' }),
        c('railColor', 'Rails', 'Colour', '#b3b9bf', 'polished'),
        c('sleeperColor', 'Sleepers', 'Colour', '#4a525a', 'metal'),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const gauge = ctx.num('gauge');
        const railDiameter = ctx.num('railDiameter');
        const spacing = Math.max(0.3, ctx.num('sleeperSpacing'));
        const curved = ctx.str('layout', 'straight') === 'curved';

        const railPoints = (offset: number): Array<[number, number, number]> => {
            if (!curved) {
                const length = ctx.num('length');
                const segments = Math.max(2, Math.round(length / 0.5));
                return Array.from({ length: segments + 1 }, (_, index) => [
                    -length / 2 + (length * index) / segments,
                    0.07,
                    offset,
                ] as [number, number, number]);
            }
            const radius = ctx.num('radius');
            const sweep = (ctx.num('sweep') * Math.PI) / 180;
            const segments = Math.max(4, Math.round((radius * sweep) / 0.4));
            return Array.from({ length: segments + 1 }, (_, index) => {
                const angle = (index / segments) * sweep;
                return [Math.sin(angle) * (radius + offset), 0.07, Math.cos(angle) * (radius + offset) - radius] as [number, number, number];
            });
        };

        for (const side of [-0.5, 0.5]) {
            const points = railPoints(side * gauge);
            for (let index = 0; index < points.length - 1; index += 1) {
                // rails are extruded as many short beams so straight and curved layouts share one builder
                kit.beam(points[index], points[index + 1], railDiameter, railDiameter, 'railColor');
            }
        }

        const sleeperPoints = railPoints(0);
        const step = Math.max(1, Math.round(spacing / Math.max(0.02, Math.hypot(
            sleeperPoints[1][0] - sleeperPoints[0][0],
            sleeperPoints[1][2] - sleeperPoints[0][2],
        ))));
        for (let index = 0; index < sleeperPoints.length; index += step) {
            const point = sleeperPoints[index];
            const next = sleeperPoints[Math.min(sleeperPoints.length - 1, index + 1)];
            const angle = Math.atan2(next[0] - point[0], next[2] - point[2]);
            kit.box([gauge + 0.26, 0.055, 0.11], [point[0], 0.028, point[2]], { rotation: [0, angle, 0], slot: 'sleeperColor' });
            kit.box([0.12, 0.014, 0.13], [point[0], 0.007, point[2]], { rotation: [0, angle, 0], slot: 'railColor' });
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    DOLLY CARRIAGE
//------------------------------------------------------------------------------------------------------------------------

const dollyCarriage: ComponentDefinition = {
    id: 'dolly-carriage',
    name: 'Dolly Carriage',
    category: CATEGORY,
    description: 'Four-wheel dolly carriage with outrigger deck, seat column, camera riser and push bar.',
    tags: ['dolly', 'carriage', 'grip', 'production'],
    signature: '4-wheel · 0.62 m gauge',
    params: [
        f('gauge', 'Track gauge', 'Dimensions', 0.62, 0.4, 0.9, 0.01, { unit: 'm' }),
        f('deckLength', 'Deck length', 'Dimensions', 1.1, 0.5, 2, 0.05, { unit: 'm' }),
        f('deckWidth', 'Deck width', 'Dimensions', 0.7, 0.4, 1.2, 0.05, { unit: 'm' }),
        f('deckHeight', 'Deck height', 'Dimensions', 0.28, 0.12, 0.6, 0.02, { unit: 'm' }),
        b('seat', 'Seat column', 'Design', true),
        f('seatHeight', 'Seat height', 'Design', 0.45, 0.2, 0.8, 0.02, {
            unit: 'm',
            visibleWhen: when('seat', 'truthy'),
        }),
        b('riser', 'Camera riser post', 'Design', true),
        b('pushBar', 'Push bar', 'Design', true),
        c('frameColor', 'Frame', 'Colour', '#2b3138', 'metal'),
        c('deckColor', 'Deck', 'Colour', '#8a6a45', 'matte'),
        c('wheelColor', 'Wheels', 'Colour', '#171a1e', 'rubber'),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const gauge = ctx.num('gauge');
        const deckLength = ctx.num('deckLength');
        const deckWidth = ctx.num('deckWidth');
        const deckHeight = ctx.num('deckHeight');

        kit.box([deckLength, 0.05, deckWidth], [0, deckHeight, 0], { slot: 'deckColor' });
        kit.box([deckLength, 0.06, 0.05], [0, deckHeight - 0.055, deckWidth / 2 - 0.025], { slot: 'frameColor' });
        kit.box([deckLength, 0.06, 0.05], [0, deckHeight - 0.055, -(deckWidth / 2 - 0.025)], { slot: 'frameColor' });
        kit.box([0.06, 0.06, deckWidth], [-(deckLength / 2 - 0.03), deckHeight - 0.055, 0], { slot: 'frameColor' });
        kit.box([0.06, 0.06, deckWidth], [deckLength / 2 - 0.03, deckHeight - 0.055, 0], { slot: 'frameColor' });

        const wheelY = 0.1;
        for (const sideX of [-1, 1]) {
            for (const sideZ of [-1, 1]) {
                kit.box([0.06, deckHeight - 0.08, 0.06], [sideX * (deckLength / 2 - 0.12), wheelY + (deckHeight - 0.08) / 2, sideZ * (gauge / 2)], {
                    slot: 'frameColor',
                });
                kit.cylinder({
                    radius: 0.1,
                    height: 0.05,
                    position: [sideX * (deckLength / 2 - 0.12), wheelY, sideZ * (gauge / 2)],
                    axis: 'x',
                    segments: 22,
                    slot: 'wheelColor',
                });
                kit.cylinder({
                    radius: 0.028,
                    height: 0.06,
                    position: [sideX * (deckLength / 2 - 0.12), wheelY, sideZ * (gauge / 2)],
                    axis: 'x',
                    segments: 14,
                    slot: 'frameColor',
                });
            }
        }

        if (ctx.bool('seat')) {
            const seatHeight = ctx.num('seatHeight');
            kit.cylinder({ radius: 0.04, height: seatHeight, position: [-deckLength * 0.22, deckHeight + seatHeight / 2, 0], segments: 16, slot: 'frameColor' });
            kit.box([0.34, 0.06, 0.3], [-deckLength * 0.22, deckHeight + seatHeight, 0], { slot: 'deckColor' });
            kit.box([0.32, 0.24, 0.05], [-deckLength * 0.22, deckHeight + seatHeight + 0.16, -0.14], { slot: 'deckColor' });
        }

        if (ctx.bool('riser')) {
            kit.cylinder({ radius: 0.035, height: 0.3, position: [deckLength * 0.24, deckHeight + 0.15, 0], segments: 16, slot: 'frameColor' });
            kit.box([0.16, 0.02, 0.14], [deckLength * 0.24, deckHeight + 0.31, 0], { slot: 'frameColor' });
        }

        if (ctx.bool('pushBar')) {
            for (const side of [-1, 1]) {
                kit.beam([deckLength / 2 - 0.1, deckHeight, side * deckWidth * 0.36], [deckLength / 2 + 0.12, deckHeight + 0.5, side * deckWidth * 0.3], 0.022, 0.022, 'frameColor');
            }
            kit.beam([deckLength / 2 + 0.12, deckHeight + 0.5, -deckWidth * 0.3], [deckLength / 2 + 0.12, deckHeight + 0.5, deckWidth * 0.3], 0.03, 0.03, 'frameColor');
        }
    },
};

export const productionComponents: ComponentDefinition[] = [
    cinemaCamera,
    fluidHeadTripod,
    lightStand,
    umbrella,
    softbox,
    ledPanel,
    fresnel,
    dollyTrack,
    dollyCarriage,
];

for (const component of productionComponents) {
    component.channels = channelsOf(component.params);
}
