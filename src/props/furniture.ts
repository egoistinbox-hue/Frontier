/*============================================================================================================================================
                                                           FURNITURE.TS
============================================================================================================================================*/
// 🪑 Parametric furniture: tables, chairs, shelving, crates, benches, reception counters.

import { channelsOf, e, f, i, b, c, when } from './specs';
import type { ComponentDefinition } from '../core/types';

const CATEGORY = 'Furniture';

const table: ComponentDefinition = {
    id: 'table',
    name: 'Table',
    category: CATEGORY,
    description: 'Dining / work table with four-leg, trestle or pedestal base and optional under-shelf.',
    tags: ['table', 'desk', 'furniture'],
    signature: '1.8 × 0.9 m',
    params: [
        f('length', 'Length', 'Dimensions', 1.8, 0.5, 6, 0.05, { unit: 'm' }),
        f('width', 'Width', 'Dimensions', 0.9, 0.4, 2.4, 0.05, { unit: 'm' }),
        f('height', 'Height', 'Dimensions', 0.75, 0.4, 1.2, 0.01, { unit: 'm' }),
        f('topThickness', 'Top thickness', 'Dimensions', 0.04, 0.015, 0.12, 0.005, { unit: 'm' }),
        e('base', 'Base', 'Design', 'four-leg', ['four-leg', 'trestle', 'pedestal']),
        f('legSize', 'Leg size', 'Design', 0.07, 0.025, 0.16, 0.005, { unit: 'm' }),
        f('overhang', 'Top overhang', 'Design', 0.04, 0, 0.25, 0.005, { unit: 'm' }),
        b('underShelf', 'Under shelf', 'Design', false),
        c('topColor', 'Top', 'Colour', '#a97b4f', 'matte'),
        c('legColor', 'Legs', 'Colour', '#2e3238', 'metal'),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const length = ctx.num('length');
        const width = ctx.num('width');
        const height = ctx.num('height');
        const top = ctx.num('topThickness');
        const leg = ctx.num('legSize');
        const overhang = ctx.num('overhang');
        const baseStyle = ctx.str('base', 'four-leg');
        const topWidth = width + overhang * 2;
        const topLength = length + overhang * 2;

        kit.box([topLength, top, topWidth], [0, height - top / 2, 0], { slot: 'topColor' });

        if (baseStyle === 'four-leg') {
            const inset = leg / 2 + 0.03;
            for (const sx of [-1, 1]) {
                for (const sz of [-1, 1]) {
                    kit.box([leg, height - top, leg], [sx * (length / 2 - inset), (height - top) / 2, sz * (width / 2 - inset)], {
                        slot: 'legColor',
                    });
                }
            }
            kit.box([length - leg * 2, leg * 0.5, leg * 0.5], [0, height - top - leg * 0.4, 0], { slot: 'legColor' });
        } else if (baseStyle === 'trestle') {
            for (const sx of [-1, 1]) {
                const x = sx * (length / 2 - 0.24);
                kit.box([leg * 1.2, height - top, width * 0.8], [x, (height - top) / 2, 0], { slot: 'legColor' });
                kit.box([leg * 2.2, 0.06, width * 0.85], [x, 0.03, 0], { slot: 'legColor' });
            }
            kit.box([length - 0.5, 0.08, 0.08], [0, height - top - 0.14, 0], { slot: 'legColor' });
        } else {
            kit.box([leg * 1.6, height - top, leg * 1.6], [0, (height - top) / 2, 0], { slot: 'legColor' });
            kit.box([length * 0.55, 0.05, width * 0.55], [0, 0.025, 0], { slot: 'legColor' });
            kit.box([length * 0.4, 0.05, width * 0.3], [0, height - top - 0.03, 0], { slot: 'legColor' });
        }

        if (ctx.bool('underShelf')) {
            kit.box([length * 0.82, 0.025, width * 0.75], [0, height * 0.32, 0], { slot: 'topColor' });
        }
    },
};

const chair: ComponentDefinition = {
    id: 'chair',
    name: 'Chair',
    category: CATEGORY,
    description: 'Stackable chair with four-leg, sled or pedestal frame, optional armrests.',
    tags: ['chair', 'seat', 'furniture'],
    signature: '0.46 m seat · four-leg',
    params: [
        f('seatWidth', 'Seat width', 'Dimensions', 0.46, 0.3, 0.8, 0.01, { unit: 'm' }),
        f('seatDepth', 'Seat depth', 'Dimensions', 0.44, 0.3, 0.8, 0.01, { unit: 'm' }),
        f('seatHeight', 'Seat height', 'Dimensions', 0.45, 0.3, 0.6, 0.01, { unit: 'm' }),
        f('seatThickness', 'Seat thickness', 'Dimensions', 0.045, 0.01, 0.12, 0.005, { unit: 'm' }),
        b('backrest', 'Backrest', 'Design', true),
        f('backHeight', 'Back height', 'Design', 0.42, 0.15, 0.8, 0.01, {
            unit: 'm',
            visibleWhen: when('backrest', 'truthy'),
        }),
        f('backLean', 'Back lean', 'Design', 8, 0, 25, 1, { unit: '°', visibleWhen: when('backrest', 'truthy') }),
        b('armrests', 'Armrests', 'Design', false),
        e('frame', 'Frame', 'Design', 'four-leg', ['four-leg', 'sled', 'pedestal']),
        f('tubeSize', 'Frame section', 'Design', 0.028, 0.012, 0.06, 0.002, { unit: 'm' }),
        c('seatColor', 'Seat', 'Colour', '#b8573c', 'satin'),
        c('frameColor', 'Frame', 'Colour', '#2b3036', 'metal'),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const width = ctx.num('seatWidth');
        const depth = ctx.num('seatDepth');
        const height = ctx.num('seatHeight');
        const thickness = ctx.num('seatThickness');
        const tube = ctx.num('tubeSize');
        const frame = ctx.str('frame', 'four-leg');

        kit.box([width, thickness, depth], [0, height - thickness / 2, 0], { slot: 'seatColor' });

        if (frame === 'pedestal') {
            kit.cylinder({ radius: tube * 1.4, height: height - thickness, position: [0, (height - thickness) / 2, 0], segments: 16, slot: 'frameColor' });
            kit.cylinder({ radius: width * 0.34, height: 0.03, position: [0, 0.015, 0], segments: 24, slot: 'frameColor' });
        } else if (frame === 'sled') {
            for (const side of [-1, 1]) {
                const x = side * (width / 2 - tube);
                kit.beam([x, 0.02, -depth / 2 + 0.04], [x, height - thickness, -depth / 2 + 0.06], tube, tube, 'frameColor');
                kit.beam([x, 0.02, depth / 2 - 0.04], [x, height - thickness, depth / 2 - 0.06], tube, tube, 'frameColor');
                kit.beam([x, 0.03, -depth / 2 + 0.02], [x, 0.03, depth / 2 - 0.02], tube, tube * 0.8, 'frameColor');
            }
        } else {
            for (const sx of [-1, 1]) {
                for (const sz of [-1, 1]) {
                    kit.box([tube, height - thickness, tube], [sx * (width / 2 - tube), (height - thickness) / 2, sz * (depth / 2 - tube)], {
                        slot: 'frameColor',
                    });
                }
            }
            kit.box([width - tube * 2, tube * 0.7, tube * 0.7], [0, height * 0.32, 0], { slot: 'frameColor' });
        }

        if (ctx.bool('backrest')) {
            const backHeight = ctx.num('backHeight');
            const lean = (ctx.num('backLean') * Math.PI) / 180;
            const backZ = depth / 2 - tube;
            const topZ = backZ - Math.sin(lean) * backHeight;

            for (const side of [-1, 1]) {
                const x = side * (width / 2 - tube);
                kit.beam([x, height - thickness, backZ], [x, height - thickness + Math.cos(lean) * backHeight, topZ], tube, tube, 'frameColor');
            }

            const panelHeight = backHeight * 0.66;
            kit.box([width, panelHeight, thickness * 0.85], [0, height + backHeight * 0.58, backZ - Math.sin(lean) * backHeight * 0.58], {
                rotation: [lean, 0, 0],
                slot: 'seatColor',
            });
            kit.box([width - tube * 2, tube * 0.9, tube * 0.9], [0, height + backHeight * 0.94, topZ + 0.012], {
                rotation: [lean, 0, 0],
                slot: 'frameColor',
            });
            kit.box([width - tube * 2, tube * 0.9, tube * 0.9], [0, height + backHeight * 0.18, backZ - Math.sin(lean) * backHeight * 0.18], {
                rotation: [lean, 0, 0],
                slot: 'frameColor',
            });
        }

        if (ctx.bool('armrests')) {
            for (const side of [-1, 1]) {
                const x = side * (width / 2 + tube * 0.4);
                kit.box([tube * 0.8, tube * 0.8, depth * 0.72], [x, height + 0.2, 0], { slot: 'frameColor' });
                kit.box([tube * 0.8, 0.2, tube * 0.8], [x, height + 0.1, -depth * 0.32], { slot: 'frameColor' });
            }
        }
    },
};

const shelving: ComponentDefinition = {
    id: 'shelving',
    name: 'Shelving Unit',
    category: CATEGORY,
    description: 'Bay shelving with adjustable shelf count, back panel and plinth — scales to any storage wall.',
    tags: ['shelf', 'storage', 'bookcase', 'rack'],
    signature: '1.2 m · 5 shelves',
    params: [
        f('width', 'Width', 'Dimensions', 1.2, 0.4, 4, 0.05, { unit: 'm' }),
        f('height', 'Height', 'Dimensions', 2.0, 0.5, 4, 0.05, { unit: 'm' }),
        f('depth', 'Depth', 'Dimensions', 0.35, 0.15, 0.8, 0.01, { unit: 'm' }),
        i('bays', 'Bays', 'Dimensions', 1, 1, 5),
        i('shelves', 'Shelf levels', 'Dimensions', 5, 2, 12),
        f('boardThickness', 'Board thickness', 'Dimensions', 0.03, 0.012, 0.06, 0.002, { unit: 'm' }),
        b('backPanel', 'Back panel', 'Design', true),
        b('plinths', 'Plinth', 'Design', true),
        c('boardColor', 'Boards', 'Colour', '#d7cdbb', 'matte'),
        c('frameColor', 'Frame', 'Colour', '#3d4247', 'metal'),
        c('backColor', 'Back panel', 'Colour', '#b8ad99', 'matte', { visibleWhen: when('backPanel', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const width = ctx.num('width');
        const height = ctx.num('height');
        const depth = ctx.num('depth');
        const bays = Math.max(1, Math.round(ctx.num('bays')));
        const levels = Math.max(2, Math.round(ctx.num('shelves')));
        const board = ctx.num('boardThickness');
        const bayWidth = width / bays;

        for (let bay = 0; bay <= bays; bay += 1) {
            const x = -width / 2 + bayWidth * bay;
            kit.box([board, height, depth], [x, height / 2, 0], { slot: 'frameColor' });
        }

        for (let level = 0; level < levels; level += 1) {
            const y = level === 0 ? board / 2 : (height - board) * (level / (levels - 1)) + board / 2;
            for (let bay = 0; bay < bays; bay += 1) {
                const x = -width / 2 + bayWidth * (bay + 0.5);
                kit.box([bayWidth - board, board, depth - 0.01], [x, y, 0], { slot: 'boardColor' });
            }
        }

        if (ctx.bool('backPanel')) {
            kit.box([width, height, 0.012], [0, height / 2, -depth / 2 + 0.006], { slot: 'backColor' });
        }

        if (ctx.bool('plinths')) {
            kit.box([width, 0.08, depth], [0, height - 0.04, 0], { slot: 'frameColor' });
            kit.box([width - 0.04, 0.06, depth - 0.04], [0, 0.03, 0], { slot: 'frameColor' });
        }
    },
};

const crate: ComponentDefinition = {
    id: 'crate',
    name: 'Shipping Crate',
    category: CATEGORY,
    description: 'Slatted or solid shipping crate with frame battens, feet and optional stencil band.',
    tags: ['crate', 'box', 'shipping', 'prop'],
    signature: '0.8 × 0.6 m',
    params: [
        f('width', 'Width', 'Dimensions', 0.8, 0.2, 2.4, 0.05, { unit: 'm' }),
        f('height', 'Height', 'Dimensions', 0.6, 0.2, 2, 0.05, { unit: 'm' }),
        f('depth', 'Depth', 'Dimensions', 0.6, 0.2, 2, 0.05, { unit: 'm' }),
        e('style', 'Panels', 'Design', 'slatted', ['slatted', 'solid']),
        i('slats', 'Slats per side', 'Design', 5, 2, 14, { visibleWhen: when('style', 'eq', 'slatted') }),
        f('batten', 'Batten size', 'Design', 0.055, 0.02, 0.12, 0.005, { unit: 'm' }),
        b('feet', 'Feet', 'Design', true),
        b('band', 'Stencil band', 'Design', false),
        c('woodColor', 'Slats', 'Colour', '#a97c4d', 'matte'),
        c('battenColor', 'Battens', 'Colour', '#8a6440', 'matte'),
        c('bandColor', 'Band', 'Colour', '#d5482f', 'matte', { visibleWhen: when('band', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const width = ctx.num('width');
        const height = ctx.num('height');
        const depth = ctx.num('depth');
        const batten = ctx.num('batten');
        const slatted = ctx.str('style', 'slatted') === 'slatted';
        const slats = Math.max(2, Math.round(ctx.num('slats')));
        const bottom = ctx.bool('feet') ? 0.06 : 0;

        if (slatted) {
            const gap = 0.55;
            for (let index = 0; index < slats; index += 1) {
                const y = bottom + batten + ((height - batten * 2 - bottom) * (index + 0.5)) / slats;
                const slatHeight = ((height - batten * 2 - bottom) / slats) * gap;
                kit.box([width - batten * 1.4, slatHeight, 0.018], [0, y, depth / 2 - 0.009], { slot: 'woodColor' });
                kit.box([width - batten * 1.4, slatHeight, 0.018], [0, y, -depth / 2 + 0.009], { slot: 'woodColor' });
                kit.box([0.018, slatHeight, depth - batten * 1.4], [width / 2 - 0.009, y, 0], { slot: 'woodColor' });
                kit.box([0.018, slatHeight, depth - batten * 1.4], [-width / 2 + 0.009, y, 0], { slot: 'woodColor' });
            }
            // lid slats
            const lidSlats = Math.max(2, Math.round(slats * (depth / height)));
            for (let index = 0; index < lidSlats; index += 1) {
                const z = -depth / 2 + (depth / lidSlats) * (index + 0.5);
                kit.box([width - batten * 1.4, 0.02, (depth / lidSlats) * 0.72], [0, bottom + height - 0.01, z], { slot: 'woodColor' });
            }
        } else {
            kit.box([width, height - bottom, depth], [0, bottom + (height - bottom) / 2, 0], { slot: 'woodColor' });
        }

        // corner battens
        for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
                kit.box([batten, height - bottom, batten], [sx * (width / 2 - batten / 2), bottom + (height - bottom) / 2, sz * (depth / 2 - batten / 2)], {
                    slot: 'battenColor',
                });
            }
        }
        for (const y of [bottom + batten / 2, bottom + height - batten / 2]) {
            kit.box([width, batten, batten], [0, y, depth / 2 - batten / 2], { slot: 'battenColor' });
            kit.box([width, batten, batten], [0, y, -depth / 2 + batten / 2], { slot: 'battenColor' });
            kit.box([batten, batten, depth], [width / 2 - batten / 2, y, 0], { slot: 'battenColor' });
            kit.box([batten, batten, depth], [-width / 2 + batten / 2, y, 0], { slot: 'battenColor' });
        }

        if (ctx.bool('feet')) {
            for (const sx of [-1, 1]) {
                for (const sz of [-1, 1]) {
                    kit.box([batten * 1.4, 0.06, batten * 1.4], [sx * (width / 2 - batten), 0.03, sz * (depth / 2 - batten)], { slot: 'battenColor' });
                }
            }
        }

        if (ctx.bool('band')) {
            kit.box([width * 0.55, height * 0.16, 0.006], [0, bottom + height * 0.62, depth / 2 + 0.004], { slot: 'bandColor' });
        }
    },
};

const bench: ComponentDefinition = {
    id: 'bench',
    name: 'Bench',
    category: CATEGORY,
    description: 'Public seating bench with slatted seat, optional backrest and steel or timber legs.',
    tags: ['bench', 'seating', 'public', 'furniture'],
    signature: '1.8 m · backrest',
    params: [
        f('length', 'Length', 'Dimensions', 1.8, 0.6, 4, 0.05, { unit: 'm' }),
        f('depth', 'Depth', 'Dimensions', 0.45, 0.3, 0.9, 0.01, { unit: 'm' }),
        f('seatHeight', 'Seat height', 'Dimensions', 0.45, 0.3, 0.6, 0.01, { unit: 'm' }),
        i('slats', 'Seat slats', 'Dimensions', 5, 2, 10),
        b('backrest', 'Backrest', 'Design', true),
        f('backHeight', 'Back height', 'Design', 0.4, 0.2, 0.8, 0.02, {
            unit: 'm',
            visibleWhen: when('backrest', 'truthy'),
        }),
        e('legs', 'Legs', 'Design', 'steel-loop', ['steel-loop', 'timber']),
        c('slatColor', 'Slats', 'Colour', '#9c7042', 'matte'),
        c('legColor', 'Legs', 'Colour', '#33383e', 'metal'),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const length = ctx.num('length');
        const depth = ctx.num('depth');
        const height = ctx.num('seatHeight');
        const slats = Math.max(2, Math.round(ctx.num('slats')));
        const slatGap = depth / slats;
        const steel = ctx.str('legs', 'steel-loop') === 'steel-loop';

        for (let index = 0; index < slats; index += 1) {
            const z = -depth / 2 + slatGap * (index + 0.5);
            kit.box([length, 0.03, slatGap * 0.78], [0, height - 0.015, z], { slot: 'slatColor' });
        }

        if (ctx.bool('backrest')) {
            const backHeight = ctx.num('backHeight');
            const lean = (12 * Math.PI) / 180;
            const backSlats = 3;
            const uprights = Math.max(2, Math.round(length / 1.4) + 1);

            for (let index = 0; index < uprights; index += 1) {
                const x = uprights === 1 ? 0 : -length / 2 + 0.14 + ((length - 0.28) * index) / (uprights - 1);
                kit.beam(
                    [x, height - 0.04, -depth / 2 + 0.06],
                    [x, height + backHeight, -depth / 2 + 0.02 - Math.sin(lean) * backHeight],
                    0.045,
                    0.055,
                    'legColor',
                );
            }

            for (let index = 0; index < backSlats; index += 1) {
                const t = (index + 0.5) / backSlats;
                const y = height + backHeight * (0.12 + t * 0.78);
                const z = -depth / 2 + 0.05 - Math.sin(lean) * backHeight * (0.12 + t * 0.78);
                kit.box([length - 0.06, 0.035, 0.1], [0, y, z], { rotation: [lean, 0, 0], slot: 'slatColor' });
            }
        }

        const legCount = Math.max(2, Math.round(length / 1.6) + 1);
        for (let index = 0; index < legCount; index += 1) {
            const x = legCount === 1 ? 0 : -length / 2 + 0.16 + ((length - 0.32) * index) / (legCount - 1);
            if (steel) {
                kit.box([0.05, height - 0.03, 0.05], [x, (height - 0.03) / 2, -depth / 2 + 0.1], { slot: 'legColor' });
                kit.box([0.05, height - 0.03, 0.05], [x, (height - 0.03) / 2, depth / 2 - 0.1], { slot: 'legColor' });
                kit.box([0.05, 0.05, depth - 0.14], [x, 0.06, 0], { slot: 'legColor' });
            } else {
                for (const sz of [-1, 1]) {
                    kit.box([0.09, height - 0.03, 0.09], [x, (height - 0.03) / 2, sz * (depth / 2 - 0.08)], { slot: 'legColor' });
                }
            }
        }
    },
};

const counter: ComponentDefinition = {
    id: 'counter',
    name: 'Reception Counter',
    category: CATEGORY,
    description: 'Service counter with stone top, modesty panel, drawer bank and optional open shelf.',
    tags: ['counter', 'desk', 'reception', 'furniture'],
    signature: '2.2 m · 3 drawers',
    params: [
        f('length', 'Length', 'Dimensions', 2.2, 0.8, 6, 0.1, { unit: 'm' }),
        f('depth', 'Depth', 'Dimensions', 0.65, 0.4, 1.2, 0.05, { unit: 'm' }),
        f('height', 'Height', 'Dimensions', 1.05, 0.7, 1.25, 0.01, { unit: 'm' }),
        f('topThickness', 'Top thickness', 'Dimensions', 0.04, 0.02, 0.1, 0.005, { unit: 'm' }),
        i('drawers', 'Drawers', 'Design', 3, 0, 6),
        b('modestyPanel', 'Modesty panel', 'Design', true),
        b('openShelf', 'Open shelf', 'Design', false),
        c('topColor', 'Top', 'Colour', '#2f3439', 'polished'),
        c('bodyColor', 'Body', 'Colour', '#d9d3c7', 'matte'),
        c('accentColor', 'Drawer fronts', 'Colour', '#8d6c4a', 'matte', { visibleWhen: when('drawers', 'gt', 0) }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const length = ctx.num('length');
        const depth = ctx.num('depth');
        const height = ctx.num('height');
        const top = ctx.num('topThickness');
        const drawers = Math.max(0, Math.round(ctx.num('drawers')));

        kit.box([length, top, depth + 0.06], [0, height - top / 2, 0.03], { slot: 'topColor' });
        kit.box([length - 0.06, height - top - 0.14, depth - 0.08], [0, (height - top - 0.14) / 2 + 0.12, -0.03], { slot: 'bodyColor' });
        kit.box([length - 0.18, 0.12, depth - 0.22], [0, 0.06, -0.06], { slot: 'topColor' });
        for (const side of [-1, 1]) {
            kit.box([0.035, height - top - 0.02, depth - 0.02], [side * (length / 2 - 0.02), (height - top) / 2, 0], { slot: 'bodyColor' });
        }

        if (ctx.bool('modestyPanel')) {
            kit.box([length - 0.1, height * 0.62, 0.03], [0, height * 0.36, -depth / 2 + 0.02], { slot: 'bodyColor' });
        }

        if (drawers > 0) {
            const drawerWidth = Math.min(0.55, length * 0.3);
            const bankX = length / 2 - drawerWidth / 2 - 0.06;
            const drawerHeight = Math.min(0.17, (height - 0.2) / drawers - 0.02);
            const frontZ = depth / 2 - 0.05;
            for (let index = 0; index < drawers; index += 1) {
                const y = height - top - 0.12 - drawerHeight * (index + 0.5) - 0.015 * index;
                kit.box([drawerWidth, drawerHeight, 0.025], [bankX, y, frontZ], { slot: 'accentColor' });
                kit.box([drawerWidth * 0.34, 0.016, 0.016], [bankX, y, frontZ + 0.02], { slot: 'topColor' });
            }
        }

        if (ctx.bool('openShelf')) {
            kit.box([length * 0.5, 0.03, depth * 0.75], [0, height * 0.38, 0.02], { slot: 'bodyColor' });
        }

        for (const sx of [-1, 1]) {
            kit.box([0.05, 0.1, depth - 0.08], [sx * (length / 2 - 0.04), 0.05, 0], { slot: 'topColor' });
        }
    },
};

export const furnitureComponents: ComponentDefinition[] = [table, chair, shelving, crate, bench, counter];

for (const component of furnitureComponents) {
    component.channels = channelsOf(component.params);
}
