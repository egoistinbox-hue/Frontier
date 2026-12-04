/*============================================================================================================================================
                                                          ARCHITECTURAL.TS
============================================================================================================================================*/
// 🏛️ Parametric architectural components: stairs, railings, doors, windows, arches, columns, platforms, catwalks, ramps, trusses.

import { buildLadder, buildRailing, deg } from './common';
import { channelsOf, e, f, i, b, c, when } from './specs';
import type { ComponentDefinition } from '../core/types';


const CATEGORY = 'Architecture';

//------------------------------------------------------------------------------------------------------------------------
//                                                       STAIR
//------------------------------------------------------------------------------------------------------------------------

const stair: ComponentDefinition = {
    id: 'stair',
    name: 'Straight Stair',
    category: CATEGORY,
    description: 'Straight run stair with open or closed risers, stringer / closed-side / floating support, optional landing and guard railing.',
    tags: ['stair', 'steps', 'access', 'circulation'],
    signature: '12 steps · 1.1 m wide',
    params: [
        f('totalRise', 'Total rise', 'Dimensions', 2.6, 0.6, 8, 0.05, { unit: 'm' }),
        i('stepCount', 'Number of steps', 'Dimensions', 12, 3, 40),
        f('treadDepth', 'Tread depth', 'Dimensions', 0.29, 0.2, 0.6, 0.005, { unit: 'm' }),
        f('stairWidth', 'Width', 'Dimensions', 1.1, 0.5, 3.5, 0.05, { unit: 'm' }),
        f('treadThickness', 'Tread thickness', 'Dimensions', 0.05, 0.015, 0.14, 0.005, { unit: 'm' }),
        e('support', 'Support', 'Structure', 'stringers', ['stringers', 'closed', 'floating']),
        f('stringerDepth', 'Stringer depth', 'Structure', 0.32, 0.14, 0.7, 0.01, {
            unit: 'm',
            visibleWhen: when('support', 'eq', 'stringers'),
        }),
        f('stringerThickness', 'Stringer thickness', 'Structure', 0.02, 0.008, 0.08, 0.002, {
            unit: 'm',
            visibleWhen: when('support', 'eq', 'stringers'),
        }),
        e('riserStyle', 'Risers', 'Structure', 'closed', ['closed', 'open']),
        b('landing', 'Top landing', 'Landing', false),
        f('landingDepth', 'Landing depth', 'Landing', 1.1, 0.6, 3, 0.05, {
            unit: 'm',
            visibleWhen: when('landing', 'truthy'),
        }),
        b('railing', 'Guard railing', 'Railing', true),
        f('railHeight', 'Railing height', 'Railing', 1.0, 0.8, 1.3, 0.02, {
            unit: 'm',
            visibleWhen: when('railing', 'truthy'),
        }),
        e('railStyle', 'Railing infill', 'Railing', 'square', ['square', 'round-tube', 'glass', 'cable', 'mesh'], {
            visibleWhen: when('railing', 'truthy'),
        }),
        f('postSpacing', 'Post spacing', 'Railing', 1.4, 0.6, 2.6, 0.05, {
            unit: 'm',
            visibleWhen: when('railing', 'truthy'),
        }),
        f('railThickness', 'Rail thickness', 'Railing', 0.045, 0.02, 0.09, 0.005, {
            unit: 'm',
            visibleWhen: when('railing', 'truthy'),
        }),
        c('treadColor', 'Tread', 'Colour', '#c9b28b', 'matte'),
        c('riserColor', 'Riser', 'Colour', '#43505c', 'matte', { visibleWhen: when('riserStyle', 'eq', 'closed') }),
        c('structureColor', 'Structure', 'Colour', '#2c3238', 'metal'),
        c('railingColor', 'Railing', 'Colour', '#1d2227', 'metal', { visibleWhen: when('railing', 'truthy') }),
        c('glassColor', 'Glass', 'Colour', '#9fc6d6', 'glass', { visibleWhen: when('railStyle', 'eq', 'glass') }),
        c('landingColor', 'Landing', 'Colour', '#b9a17f', 'matte', { visibleWhen: when('landing', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const rise = ctx.num('totalRise');
        const count = Math.max(1, Math.round(ctx.num('stepCount')));
        const depth = ctx.num('treadDepth');
        const width = ctx.num('stairWidth');
        const tread = ctx.num('treadThickness');
        const support = ctx.str('support', 'stringers');
        const riserStyle = ctx.str('riserStyle', 'closed');
        const hasLanding = ctx.bool('landing');
        const landingDepth = hasLanding ? ctx.num('landingDepth') : 0;

        const riser = rise / count;
        const run = count * depth;
        const treadSlot = 'treadColor';
        const structureSlot = 'structureColor';

        for (let step = 0; step < count; step += 1) {
            const topY = (step + 1) * riser;
            const z = step * depth + depth / 2;
            kit.box([width, tread, depth + 0.02], [0, topY - tread / 2, z], { slot: treadSlot });

            if (riserStyle === 'closed') {
                kit.box([width - 0.01, riser - tread * 0.5, 0.018], [0, topY - tread - (riser - tread) / 2, step * depth + 0.009], {
                    slot: 'riserColor',
                });
            }
        }

        if (support === 'stringers') {
            const stringerThickness = ctx.num('stringerThickness');
            const stringerDepth = ctx.num('stringerDepth');
            const inset = Math.min(stringerThickness / 2 + 0.005, width / 2 - 0.02);
            for (const side of [-1, 1]) {
                kit.beam(
                    [side * (width / 2 - inset), 0.02, -depth * 0.15],
                    [side * (width / 2 - inset), rise + 0.02, run + depth * 0.15],
                    stringerThickness,
                    stringerDepth,
                    structureSlot,
                );
            }
            // Floor plate + head plate keep the run grounded in the viewport.
            kit.box([width + 0.12, 0.03, 0.22], [0, 0.015, -0.02], { slot: structureSlot });
            if (hasLanding) {
                kit.box([width + 0.12, 0.03, 0.16], [0, rise + 0.015, run + landingDepth - 0.04], { slot: structureSlot });
            }
        } else if (support === 'closed') {
            const thickness = Math.min(0.12, Math.max(0.03, ctx.num('treadThickness') * 1.6));
            const profile: Array<[number, number]> = [
                [0, 0],
                [run, 0],
                [run, rise],
            ];
            for (const side of [-1, 1]) {
                kit.extrude(profile, thickness, [side * (width / 2 - thickness / 2), 0, 0], [0, -Math.PI / 2, 0], structureSlot);
            }
            kit.box([width, 0.12, 0.12], [0, 0.06, run - 0.06], { slot: structureSlot });
        } else {
            // Floating: single central spine with cantilevered treads.
            kit.beam([0, 0.05, -depth * 0.1], [0, rise, run + depth * 0.1], 0.16, 0.24, structureSlot);
            kit.box([0.42, 0.04, 0.42], [0, 0.02, 0.1], { slot: structureSlot });
        }

        if (hasLanding && landingDepth > 0) {
            const landingY = rise;
            kit.box([width, tread, landingDepth], [0, landingY - tread / 2, run + landingDepth / 2], { slot: 'landingColor' });
            kit.box([width, 0.09, 0.03], [0, landingY - tread - 0.045, run + landingDepth], { slot: 'landingColor' });
            if (support !== 'closed') {
                for (const side of [-1, 1]) {
                    kit.box([0.07, landingY - tread, 0.07], [side * (width / 2 - 0.08), (landingY - tread) / 2, run + landingDepth - 0.12], {
                        slot: structureSlot,
                    });
                }
            }
        }

        if (ctx.bool('railing')) {
            const railHeight = ctx.num('railHeight');
            const style = ctx.str('railStyle', 'square') as Parameters<typeof buildRailing>[1]['style'];
            const postSpacing = ctx.num('postSpacing');
            const railThickness = ctx.num('railThickness');

            for (const side of [-1, 1]) {
                buildRailing(kit, {
                    start: [side * (width / 2 - 0.04), 0.02, 0.02],
                    end: [side * (width / 2 - 0.04), rise, run],
                    height: railHeight,
                    style,
                    postSpacing,
                    postSize: railThickness,
                    railSize: railThickness,
                    slot: 'railingColor',
                    infillSlot: 'glassColor',
                });

                if (hasLanding) {
                    buildRailing(kit, {
                        start: [side * (width / 2 - 0.04), rise, run],
                        end: [side * (width / 2 - 0.04), rise, run + landingDepth],
                        height: railHeight,
                        style,
                        postSpacing,
                        postSize: railThickness,
                        railSize: railThickness,
                        slot: 'railingColor',
                        infillSlot: 'glassColor',
                        midRail: false,
                    });
                }
            }

            if (hasLanding) {
                buildRailing(kit, {
                    start: [-width / 2, rise, run + landingDepth],
                    end: [width / 2, rise, run + landingDepth],
                    height: railHeight,
                    style,
                    postSpacing,
                    postSize: railThickness,
                    railSize: railThickness,
                    slot: 'railingColor',
                    infillSlot: 'glassColor',
                    midRail: false,
                });
            }
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    SPIRAL STAIR
//------------------------------------------------------------------------------------------------------------------------

const spiralStair: ComponentDefinition = {
    id: 'spiral-stair',
    name: 'Spiral Stair',
    category: CATEGORY,
    description: 'Helical stair around a central column with radial treads, continuous handrail and configurable sweep.',
    tags: ['stair', 'spiral', 'helical', 'compact'],
    signature: '1.8 m radius · 2.8 m rise',
    params: [
        f('totalRise', 'Total rise', 'Dimensions', 2.8, 0.8, 8, 0.05, { unit: 'm' }),
        i('stepCount', 'Number of steps', 'Dimensions', 14, 6, 40),
        f('outerRadius', 'Outer radius', 'Dimensions', 0.9, 0.5, 2.5, 0.05, { unit: 'm' }),
        f('innerRadius', 'Column radius', 'Dimensions', 0.11, 0.05, 0.5, 0.01, { unit: 'm' }),
        f('turns', 'Sweep (turns)', 'Dimensions', 1, 0.5, 3, 0.05),
        f('treadThickness', 'Tread thickness', 'Structure', 0.06, 0.02, 0.16, 0.005, { unit: 'm' }),
        b('column', 'Central column', 'Structure', true),
        b('railing', 'Handrail', 'Railing', true),
        f('railHeight', 'Handrail height', 'Railing', 0.95, 0.8, 1.2, 0.02, {
            unit: 'm',
            visibleWhen: when('railing', 'truthy'),
        }),
        e('railStyle', 'Handrail profile', 'Railing', 'round-tube', ['round-tube', 'square'], {
            visibleWhen: when('railing', 'truthy'),
        }),
        c('treadColor', 'Tread', 'Colour', '#8f6a45', 'matte'),
        c('structureColor', 'Column', 'Colour', '#2b3036', 'metal'),
        c('railingColor', 'Handrail', 'Colour', '#1b1f23', 'metal', { visibleWhen: when('railing', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const rise = ctx.num('totalRise');
        const count = Math.max(3, Math.round(ctx.num('stepCount')));
        const outer = Math.max(ctx.num('innerRadius') + 0.2, ctx.num('outerRadius'));
        const inner = ctx.num('innerRadius');
        const turns = ctx.num('turns');
        const thickness = ctx.num('treadThickness');
        const angleStep = (turns * Math.PI * 2) / count;
        const riser = rise / count;

        if (ctx.bool('column')) {
            kit.cylinder({
                radius: inner,
                height: rise + 0.9,
                position: [0, (rise + 0.9) / 2, 0],
                segments: 24,
                slot: 'structureColor',
            });
            kit.cylinder({ radius: inner * 2.2, height: 0.04, position: [0, 0.02, 0], segments: 28, slot: 'structureColor' });
        }

        for (let step = 0; step < count; step += 1) {
            const angle = step * angleStep;
            const midRadius = inner + (outer - inner) / 2;
            const length = outer - inner;
            const chord = Math.max(0.1, midRadius * angleStep * 0.9);
            const y = (step + 1) * riser;
            kit.box([length, thickness, chord], [Math.cos(angle) * midRadius, y - thickness / 2, Math.sin(angle) * midRadius], {
                rotation: [0, -angle, 0],
                slot: 'treadColor',
            });
            // tread bracket under the inner edge
            kit.box([0.09, 0.05, Math.max(0.09, chord * 0.7)], [Math.cos(angle) * (inner + 0.07), y - thickness - 0.035, Math.sin(angle) * (inner + 0.07)], {
                rotation: [0, -angle, 0],
                slot: 'structureColor',
            });
        }

        if (ctx.bool('railing')) {
            const railHeight = ctx.num('railHeight');
            const railRadius = outer - 0.05;
            const style = ctx.str('railStyle', 'round-tube');
            const railSize = style === 'square' ? 0.05 : 0.04;
            const railSegments = Math.max(count * 3, 36);
            const totalAngle = turns * Math.PI * 2;

            // Posts rise from every second tread to the handrail.
            for (let step = 1; step <= count; step += 2) {
                const angle = step * angleStep;
                const y = Math.min(rise, (step + 1) * riser);
                kit.cylinder({
                    radius: 0.017,
                    height: railHeight,
                    position: [Math.cos(angle) * railRadius, y + railHeight / 2, Math.sin(angle) * railRadius],
                    segments: 8,
                    slot: 'railingColor',
                });
            }

            // Continuous helix: each segment rises exactly as much as the treads do.
            for (let index = 0; index < railSegments; index += 1) {
                const a0 = (index / railSegments) * totalAngle;
                const a1 = ((index + 1) / railSegments) * totalAngle;
                const top0 = Math.min(rise + railHeight, ((index / railSegments) * count + 1) * riser + railHeight);
                const top1 = Math.min(rise + railHeight, (((index + 1) / railSegments) * count + 1) * riser + railHeight);
                kit.beam(
                    [Math.cos(a0) * railRadius, top0, Math.sin(a0) * railRadius],
                    [Math.cos(a1) * railRadius, top1, Math.sin(a1) * railRadius],
                    railSize,
                    railSize,
                    'railingColor',
                );
            }
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       RAILING
//------------------------------------------------------------------------------------------------------------------------

const railing: ComponentDefinition = {
    id: 'railing',
    name: 'Guard Railing',
    category: CATEGORY,
    description: 'Free-standing guard railing module — square, tube, glass, cable or mesh infill with adjustable bay spacing.',
    tags: ['railing', 'guardrail', 'handrail', 'safety'],
    signature: '2.4 m · glass infill',
    params: [
        f('length', 'Length', 'Dimensions', 2.4, 0.4, 12, 0.1, { unit: 'm' }),
        f('height', 'Height', 'Dimensions', 1.05, 0.6, 1.4, 0.05, { unit: 'm' }),
        e('style', 'Infill style', 'Design', 'glass', ['square', 'round-tube', 'glass', 'cable', 'mesh']),
        f('postSpacing', 'Post spacing', 'Design', 1.2, 0.5, 3, 0.05, { unit: 'm' }),
        f('postSize', 'Post size', 'Design', 0.05, 0.02, 0.12, 0.005, { unit: 'm' }),
        f('railSize', 'Rail size', 'Design', 0.05, 0.02, 0.1, 0.005, { unit: 'm' }),
        b('baseRail', 'Base rail', 'Design', true),
        b('anchorPlates', 'Anchor plates', 'Design', true),
        c('frameColor', 'Frame', 'Colour', '#22282e', 'metal'),
        c('infillColor', 'Infill', 'Colour', '#a8cbd9', 'glass', { visibleWhen: when('style', 'eq', 'glass') }),
        c('meshColor', 'Mesh', 'Colour', '#5c6773', 'metal', { visibleWhen: when('style', 'eq', 'mesh') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const length = ctx.num('length');
        const height = ctx.num('height');
        const style = ctx.str('style', 'glass') as Parameters<typeof buildRailing>[1]['style'];
        const postSize = ctx.num('postSize');
        const railSize = ctx.num('railSize');

        buildRailing(kit, {
            start: [-length / 2, 0, 0],
            end: [length / 2, 0, 0],
            height,
            style,
            postSpacing: ctx.num('postSpacing'),
            postSize,
            railSize,
            slot: 'frameColor',
            infillSlot: ctx.str('style') === 'mesh' ? 'meshColor' : 'infillColor',
            midRail: ctx.bool('baseRail'),
        });

        if (ctx.bool('anchorPlates')) {
            const posts = Math.max(1, Math.round(length / Math.max(ctx.num('postSpacing'), 0.2)));
            for (let index = 0; index <= posts; index += 1) {
                const t = index / posts;
                kit.box([postSize * 3.2, 0.012, postSize * 3.2], [-length / 2 + length * t, 0.006, 0], { slot: 'frameColor' });
            }
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       DOOR
//------------------------------------------------------------------------------------------------------------------------

const door: ComponentDefinition = {
    id: 'door',
    name: 'Swing Door',
    category: CATEGORY,
    description: 'Framed single or double leaf door with glazing, lever handle and adjustable open angle.',
    tags: ['door', 'opening', 'interior', 'glazed'],
    signature: '0.9 × 2.1 m · glazed',
    params: [
        f('width', 'Width', 'Dimensions', 0.95, 0.5, 2.4, 0.05, { unit: 'm' }),
        f('height', 'Height', 'Dimensions', 2.1, 1.6, 3, 0.05, { unit: 'm' }),
        f('leafThickness', 'Leaf thickness', 'Dimensions', 0.045, 0.02, 0.12, 0.005, { unit: 'm' }),
        f('frameDepth', 'Frame depth', 'Dimensions', 0.14, 0.08, 0.35, 0.01, { unit: 'm' }),
        f('openAngle', 'Open angle', 'Design', 20, 0, 110, 5, { unit: '°' }),
        e('hinge', 'Hinge side', 'Design', 'left', ['left', 'right']),
        b('doubleLeaf', 'Double leaf', 'Design', false),
        b('glazed', 'Glazed panel', 'Design', true),
        f('glazingWidth', 'Glazing inset', 'Design', 0.12, 0.05, 0.35, 0.01, {
            unit: 'm',
            visibleWhen: when('glazed', 'truthy'),
        }),
        b('handle', 'Lever handle', 'Design', true),
        b('frame', 'Frame + architrave', 'Design', true),
        c('leafColor', 'Leaf', 'Colour', '#7c5a3d', 'matte'),
        c('frameColor', 'Frame', 'Colour', '#e6e2da', 'satin', { visibleWhen: when('frame', 'truthy') }),
        c('glassColor', 'Glazing', 'Colour', '#a9c7d4', 'glass', { visibleWhen: when('glazed', 'truthy') }),
        c('hardwareColor', 'Hardware', 'Colour', '#b9bdc2', 'polished', { visibleWhen: when('handle', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const width = ctx.num('width');
        const height = ctx.num('height');
        const leaf = ctx.num('leafThickness');
        const frameDepth = ctx.num('frameDepth');
        const angle = -deg(ctx.num('openAngle'));
        const mirror = ctx.str('hinge', 'left') === 'right' ? -1 : 1;
        const doubleLeaf = ctx.bool('doubleLeaf');
        const leafWidth = doubleLeaf ? width / 2 : width;

        if (ctx.bool('frame')) {
            const jamb = 0.055;
            kit.box([jamb, height + jamb, frameDepth], [-width / 2 - jamb / 2, (height + jamb) / 2, 0], { slot: 'frameColor' });
            kit.box([jamb, height + jamb, frameDepth], [width / 2 + jamb / 2, (height + jamb) / 2, 0], { slot: 'frameColor' });
            kit.box([width + jamb * 2, jamb, frameDepth], [0, height + jamb / 2, 0], { slot: 'frameColor' });
            kit.box([width + jamb * 4, 0.02, frameDepth + 0.03], [0, 0.01, 0], { slot: 'frameColor' });
        }

        const glazed = ctx.bool('glazed');
        const inset = glazed ? Math.min(ctx.num('glazingWidth'), leafWidth * 0.3) : 0;
        const stile = glazed ? Math.max(0.06, inset * 0.7) : 0;
        const bottomRail = glazed ? Math.min(0.24, height * 0.14) : 0;
        const topRail = glazed ? Math.min(0.14, height * 0.08) : 0;

        const addLeaf = (hingeX: number, direction: 1 | -1): void => {
            const theta = angle * direction;
            const cos = Math.cos(theta);
            const sin = Math.sin(theta);

            const place = (localX: number, localY: number, localZ: number, size: [number, number, number], slot: string): void => {
                const worldX = hingeX + direction * localX * cos + localZ * sin;
                const worldZ = -direction * localX * sin + localZ * cos;
                kit.box(size, [worldX, localY, worldZ], { rotation: [0, theta, 0], slot });
            };

            if (!glazed) {
                place(leafWidth / 2, height / 2, 0, [leafWidth, height - 0.01, leaf], 'leafColor');
            } else {
                const openingHeight = height - bottomRail - topRail;
                place(stile / 2, height / 2, 0, [stile, height - 0.01, leaf], 'leafColor');
                place(leafWidth - stile / 2, height / 2, 0, [stile, height - 0.01, leaf], 'leafColor');
                place(leafWidth / 2, height - topRail / 2, 0, [leafWidth - stile * 2, topRail, leaf], 'leafColor');
                place(leafWidth / 2, bottomRail / 2, 0, [leafWidth - stile * 2, bottomRail, leaf], 'leafColor');
                place(leafWidth / 2, bottomRail + openingHeight / 2, 0, [leafWidth - stile * 2, openingHeight, leaf * 0.24], 'glassColor');
                // slim glazing beads read as a proper rebate on both faces
                place(leafWidth / 2, bottomRail + openingHeight / 2, leaf * 0.36, [leafWidth - stile * 2, openingHeight, 0.012], 'glassColor');
            }

            if (ctx.bool('handle')) {
                const handleX = leafWidth - 0.09;
                for (const side of [-1, 1]) {
                    const localZ = side * (leaf / 2 + 0.055);
                    place(handleX, 1.02, localZ, [0.02, 0.13, 0.02], 'hardwareColor');
                    place(handleX - 0.06, 1.02, localZ + side * 0.03, [0.11, 0.022, 0.022], 'hardwareColor');
                }
            }
        };

        addLeaf(mirror === 1 ? -width / 2 : width / 2, mirror as 1 | -1);
        if (doubleLeaf) {
            addLeaf(mirror === 1 ? width / 2 : -width / 2, (-mirror) as 1 | -1);
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       WINDOW
//------------------------------------------------------------------------------------------------------------------------

const windowProp: ComponentDefinition = {
    id: 'window',
    name: 'Window',
    category: CATEGORY,
    description: 'Mullioned window with frame, transom, sill and glazing — procedural mullion count and reveal depth.',
    tags: ['window', 'glazing', 'opening', 'facade'],
    signature: '1.6 × 1.4 m · 2 mullions',
    params: [
        f('width', 'Width', 'Dimensions', 1.6, 0.4, 4, 0.05, { unit: 'm' }),
        f('height', 'Height', 'Dimensions', 1.4, 0.4, 3.2, 0.05, { unit: 'm' }),
        f('frameWidth', 'Frame width', 'Dimensions', 0.07, 0.03, 0.16, 0.005, { unit: 'm' }),
        f('depth', 'Reveal depth', 'Dimensions', 0.16, 0.06, 0.4, 0.01, { unit: 'm' }),
        i('mullions', 'Vertical mullions', 'Design', 2, 0, 8),
        b('transom', 'Transom bar', 'Design', false),
        f('transomHeight', 'Transom position', 'Design', 0.55, 0.2, 0.85, 0.05, {
            visibleWhen: when('transom', 'truthy'),
        }),
        b('sill', 'Sill', 'Design', true),
        c('frameColor', 'Frame', 'Colour', '#33373b', 'metal'),
        c('glassColor', 'Glazing', 'Colour', '#9fc4d8', 'glass'),
        c('sillColor', 'Sill', 'Colour', '#cfcabd', 'matte', { visibleWhen: when('sill', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const width = ctx.num('width');
        const height = ctx.num('height');
        const frame = ctx.num('frameWidth');
        const depth = ctx.num('depth');
        const mullions = Math.round(ctx.num('mullions'));

        kit.box([width, frame, depth], [0, frame / 2, 0], { slot: 'frameColor' });
        kit.box([width, frame, depth], [0, height - frame / 2, 0], { slot: 'frameColor' });
        kit.box([frame, height, depth], [-width / 2 + frame / 2, height / 2, 0], { slot: 'frameColor' });
        kit.box([frame, height, depth], [width / 2 - frame / 2, height / 2, 0], { slot: 'frameColor' });

        for (let index = 1; index <= mullions; index += 1) {
            const x = -width / 2 + (width / (mullions + 1)) * index;
            kit.box([frame * 0.65, height - frame * 2, depth * 0.9], [x, height / 2, 0], { slot: 'frameColor' });
        }

        if (ctx.bool('transom')) {
            const y = height * ctx.num('transomHeight');
            kit.box([width - frame * 2, frame * 0.7, depth * 0.9], [0, y, 0], { slot: 'frameColor' });
        }

        kit.box([width - frame * 2, height - frame * 2, 0.01], [0, height / 2, 0], { slot: 'glassColor' });

        if (ctx.bool('sill')) {
            kit.box([width + 0.14, 0.035, depth + 0.08], [0, -0.018, depth * 0.12], { slot: 'sillColor' });
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                        ARCH
//------------------------------------------------------------------------------------------------------------------------

const arch: ComponentDefinition = {
    id: 'arch',
    name: 'Round Arch',
    category: CATEGORY,
    description: 'Semicircular masonry arch: piers, voussoir ring, optional keystone and imposts.',
    tags: ['arch', 'masonry', 'opening', 'portal'],
    signature: '3 m span · 500 mm ring',
    params: [
        f('span', 'Span', 'Dimensions', 2.6, 0.6, 8, 0.05, { unit: 'm' }),
        f('springHeight', 'Pier height', 'Dimensions', 1.8, 0, 5, 0.05, { unit: 'm' }),
        f('ringThickness', 'Ring thickness', 'Dimensions', 0.36, 0.12, 1, 0.02, { unit: 'm' }),
        f('depth', 'Depth', 'Dimensions', 0.4, 0.12, 1.5, 0.02, { unit: 'm' }),
        f('pierWidth', 'Pier width', 'Dimensions', 0.45, 0.15, 1.4, 0.02, { unit: 'm' }),
        i('sedimentation', 'Voussoir count', 'Design', 15, 5, 41),
        b('keystone', 'Keystone', 'Design', true),
        b('imposts', 'Impost bands', 'Design', true),
        c('stoneColor', 'Masonry', 'Colour', '#cdbfa6', 'matte'),
        c('detailColor', 'Keystone', 'Colour', '#b9a98c', 'matte', { visibleWhen: when('keystone', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const span = ctx.num('span');
        const spring = ctx.num('springHeight');
        const ring = ctx.num('ringThickness');
        const depth = ctx.num('depth');
        const pierWidth = ctx.num('pierWidth');
        const radius = span / 2;

        for (const side of [-1, 1]) {
            kit.box([pierWidth, spring, depth], [side * (radius + pierWidth / 2 - 0.02), spring / 2, 0], { slot: 'stoneColor' });
            if (ctx.bool('imposts')) {
                kit.box([pierWidth + 0.08, 0.07, depth + 0.05], [side * (radius + pierWidth / 2 - 0.02), spring - 0.05, 0], {
                    slot: 'detailColor',
                });
            }
        }

        const segments = Math.max(12, Math.min(64, Math.round(ctx.num('sedimentation')) * 3));
        const outer = radius + ring;
        const points: Array<[number, number]> = [];
        for (let index = 0; index <= segments; index += 1) {
            const angle = (index / segments) * Math.PI;
            points.push([Math.cos(angle) * outer, Math.sin(angle) * outer + spring]);
        }
        for (let index = segments; index >= 0; index -= 1) {
            const angle = (index / segments) * Math.PI;
            points.push([Math.cos(angle) * radius, Math.sin(angle) * radius + spring]);
        }
        kit.extrude(points, depth, [0, 0, 0], [0, 0, 0], 'stoneColor');

        // voussoir joints: shallow recessed lines across the extrados
        const joints = Math.max(0, Math.round(ctx.num('sedimentation')) - 1);
        for (let index = 1; index <= joints; index += 1) {
            const angle = (index / (joints + 1)) * Math.PI;
            const midRadius = radius + ring / 2;
            kit.box([0.018, ring * 0.98, depth * 1.02], [Math.cos(angle) * midRadius, Math.sin(angle) * midRadius + spring, 0], {
                rotation: [0, 0, angle - Math.PI / 2],
                slot: 'detailColor',
            });
        }

        if (ctx.bool('keystone')) {
            kit.box([ring * 0.55, ring * 1.15, depth * 1.06], [0, spring + radius + ring * 0.55, 0], { slot: 'detailColor' });
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       COLUMN
//------------------------------------------------------------------------------------------------------------------------

const column: ComponentDefinition = {
    id: 'column',
    name: 'Column',
    category: CATEGORY,
    description: 'Classical or modern column — round, square or fluted shaft with plinth, base mouldings and capital.',
    tags: ['column', 'pillar', 'structure', 'classical'],
    signature: '3.2 m · round shaft',
    params: [
        f('height', 'Height', 'Dimensions', 3.2, 1, 10, 0.1, { unit: 'm' }),
        f('diameter', 'Diameter', 'Dimensions', 0.42, 0.12, 1.4, 0.02, { unit: 'm' }),
        e('style', 'Shaft style', 'Design', 'round', ['round', 'square', 'fluted']),
        b('base', 'Base + plinth', 'Design', true),
        b('capital', 'Capital', 'Design', true),
        f('plinthHeight', 'Plinth height', 'Design', 0.22, 0.05, 0.6, 0.01, {
            unit: 'm',
            visibleWhen: when('base', 'truthy'),
        }),
        c('shaftColor', 'Shaft', 'Colour', '#d8d2c4', 'matte'),
        c('trimColor', 'Base & capital', 'Colour', '#c4bcab', 'matte', { visibleWhen: when('base', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const height = ctx.num('height');
        const diameter = ctx.num('diameter');
        const radius = diameter / 2;
        const style = ctx.str('style', 'round');
        const plinthHeight = ctx.bool('base') ? ctx.num('plinthHeight') : 0;
        const shaftBottom = plinthHeight;
        const capitalHeight = ctx.bool('capital') ? Math.min(0.38, height * 0.13) : 0;
        const shaftTop = height - capitalHeight;
        const shaftHeight = Math.max(0.1, shaftTop - shaftBottom);

        if (ctx.bool('base')) {
            kit.box([diameter * 1.5, plinthHeight * 0.55, diameter * 1.5], [0, plinthHeight * 0.275, 0], { slot: 'trimColor' });
            kit.cylinder({
                radius: radius * 1.22,
                radiusTop: radius * 1.02,
                height: plinthHeight * 0.45,
                position: [0, plinthHeight * 0.775, 0],
                segments: 28,
                slot: 'trimColor',
            });
        }

        if (style === 'square') {
            kit.box([diameter, shaftHeight, diameter], [0, shaftBottom + shaftHeight / 2, 0], { slot: 'shaftColor' });
        } else if (style === 'fluted') {
            kit.cylinder({ radius, height: shaftHeight, position: [0, shaftBottom + shaftHeight / 2, 0], segments: 40, slot: 'shaftColor' });
            const flutes = 18;
            for (let index = 0; index < flutes; index += 1) {
                const angle = (index / flutes) * Math.PI * 2;
                kit.cylinder({
                    radius: radius * 0.06,
                    height: shaftHeight * 0.96,
                    position: [Math.cos(angle) * radius * 0.99, shaftBottom + shaftHeight / 2, Math.sin(angle) * radius * 0.99],
                    segments: 6,
                    slot: 'shaftColor',
                });
            }
        } else {
            kit.cylinder({
                radius,
                radiusTop: radius * 0.86,
                height: shaftHeight,
                position: [0, shaftBottom + shaftHeight / 2, 0],
                segments: 28,
                slot: 'shaftColor',
            });
        }

        if (ctx.bool('capital')) {
            const neck = capitalHeight * 0.12;
            const echinus = capitalHeight * 0.5;
            const abacus = capitalHeight - neck - echinus;
            kit.cylinder({ radius: radius * 1.04, height: neck, position: [0, shaftTop + neck / 2, 0], segments: 28, slot: 'trimColor' });
            kit.cylinder({
                radius: radius * 1.04,
                radiusTop: radius * 1.34,
                height: echinus,
                position: [0, shaftTop + neck + echinus / 2, 0],
                segments: 28,
                slot: 'trimColor',
            });
            kit.box([diameter * 1.62, abacus, diameter * 1.62], [0, shaftTop + neck + echinus + abacus / 2, 0], { slot: 'trimColor' });
            kit.box([diameter * 1.52, abacus * 0.18, diameter * 1.52], [0, shaftTop + neck + echinus + abacus * 0.09, 0], { slot: 'trimColor' });
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                        LADDER
//------------------------------------------------------------------------------------------------------------------------

const ladder: ComponentDefinition = {
    id: 'ladder',
    name: 'Ladder',
    category: CATEGORY,
    description: 'Fixed or leaning ladder with round rungs and an optional safety cage.',
    tags: ['ladder', 'access', 'maintenance', 'safety'],
    signature: '4 m · caged',
    params: [
        f('height', 'Height', 'Dimensions', 4, 0.8, 12, 0.1, { unit: 'm' }),
        f('width', 'Width', 'Dimensions', 0.45, 0.25, 0.9, 0.05, { unit: 'm' }),
        i('rungCount', 'Rungs', 'Dimensions', 12, 2, 40),
        f('stringerSize', 'Stringer size', 'Dimensions', 0.06, 0.03, 0.12, 0.005, { unit: 'm' }),
        e('style', 'Style', 'Design', 'caged', ['straight', 'caged', 'leaning']),
        c('frameColor', 'Frame', 'Colour', '#c49a2e', 'metal'),
        c('rungColor', 'Rungs', 'Colour', '#3a3f45', 'metal'),
    ],
    channels: [],
    build: (ctx) => {
        buildLadder(ctx.kit, {
            base: [0, 0, 0],
            height: ctx.num('height'),
            width: ctx.num('width'),
            rungCount: Math.max(1, Math.round(ctx.num('rungCount'))),
            style: ctx.str('style', 'straight') as 'straight' | 'caged' | 'leaning',
            stringerSize: ctx.num('stringerSize'),
            slot: 'frameColor',
            rungSlot: 'rungColor',
        });
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                      PLATFORM
//------------------------------------------------------------------------------------------------------------------------

const platform: ComponentDefinition = {
    id: 'platform',
    name: 'Elevated Platform',
    category: CATEGORY,
    description: 'Raised deck on braced legs with configurable guard railing on any number of sides.',
    tags: ['platform', 'deck', 'mezzanine', 'access'],
    signature: '4 × 2.4 m · 1.2 m high',
    params: [
        f('width', 'Width', 'Dimensions', 4, 0.8, 12, 0.1, { unit: 'm' }),
        f('depth', 'Depth', 'Dimensions', 2.4, 0.8, 10, 0.1, { unit: 'm' }),
        f('deckHeight', 'Deck height', 'Dimensions', 1.2, 0.2, 6, 0.05, { unit: 'm' }),
        f('deckThickness', 'Deck thickness', 'Dimensions', 0.12, 0.04, 0.4, 0.01, { unit: 'm' }),
        i('legRows', 'Leg rows', 'Structure', 2, 2, 6),
        b('bracing', 'Diagonal bracing', 'Structure', true),
        b('railing', 'Guard railing', 'Railing', true),
        f('railHeight', 'Railing height', 'Railing', 1.05, 0.8, 1.3, 0.02, {
            unit: 'm',
            visibleWhen: when('railing', 'truthy'),
        }),
        e('railStyle', 'Railing infill', 'Railing', 'mesh', ['square', 'round-tube', 'glass', 'cable', 'mesh'], {
            visibleWhen: when('railing', 'truthy'),
        }),
        b('rearRail', 'Rail on rear edge', 'Railing', true, { visibleWhen: when('railing', 'truthy') }),
        c('deckColor', 'Deck', 'Colour', '#8b8f95', 'metal'),
        c('structureColor', 'Legs', 'Colour', '#2f363d', 'metal'),
        c('railingColor', 'Railing', 'Colour', '#e0a92b', 'metal', { visibleWhen: when('railing', 'truthy') }),
        c('glassColor', 'Infill', 'Colour', '#9dc4d6', 'glass', { visibleWhen: when('railStyle', 'eq', 'glass') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const width = ctx.num('width');
        const depth = ctx.num('depth');
        const height = ctx.num('deckHeight');
        const thickness = ctx.num('deckThickness');
        const rows = Math.max(2, Math.round(ctx.num('legRows')));
        const inset = 0.16;

        kit.box([width, thickness, depth], [0, height - thickness / 2, 0], { slot: 'deckColor' });
        kit.box([width + 0.02, 0.045, depth + 0.02], [0, height - thickness - 0.022, 0], { slot: 'structureColor' });

        for (let row = 0; row < rows; row += 1) {
            const x = -width / 2 + inset + ((width - inset * 2) * row) / (rows - 1);
            for (const side of [-1, 1]) {
                kit.box([0.09, height - thickness, 0.09], [x, (height - thickness) / 2, side * (depth / 2 - inset)], {
                    slot: 'structureColor',
                });
                kit.box([0.16, 0.02, 0.16], [x, 0.01, side * (depth / 2 - inset)], { slot: 'structureColor' });
            }
            if (ctx.bool('bracing')) {
                kit.beam(
                    [x, 0.12, -(depth / 2 - inset)],
                    [x, height - thickness - 0.1, depth / 2 - inset],
                    0.05,
                    0.05,
                    'structureColor',
                );
                kit.beam(
                    [x, 0.12, depth / 2 - inset],
                    [x, height - thickness - 0.1, -(depth / 2 - inset)],
                    0.05,
                    0.05,
                    'structureColor',
                );
            }
        }

        if (ctx.bool('railing')) {
            const railHeight = ctx.num('railHeight');
            const style = ctx.str('railStyle', 'mesh') as Parameters<typeof buildRailing>[1]['style'];
            const postSize = 0.05;
            const railSize = 0.05;
            const y = height;

            buildRailing(kit, {
                start: [-width / 2 + 0.04, y, -depth / 2 + 0.04],
                end: [width / 2 - 0.04, y, -depth / 2 + 0.04],
                height: railHeight,
                style,
                postSpacing: 1.5,
                postSize,
                railSize,
                slot: 'railingColor',
                infillSlot: 'glassColor',
                midRail: false,
            });
            buildRailing(kit, {
                start: [width / 2 - 0.04, y, -depth / 2 + 0.04],
                end: [width / 2 - 0.04, y, depth / 2 - 0.04],
                height: railHeight,
                style,
                postSpacing: 1.5,
                postSize,
                railSize,
                slot: 'railingColor',
                infillSlot: 'glassColor',
                midRail: false,
            });
            if (ctx.bool('rearRail')) {
                buildRailing(kit, {
                    start: [-width / 2 + 0.04, y, depth / 2 - 0.04],
                    end: [width / 2 - 0.04, y, depth / 2 - 0.04],
                    height: railHeight,
                    style,
                    postSpacing: 1.5,
                    postSize,
                    railSize,
                    slot: 'railingColor',
                    infillSlot: 'glassColor',
                    midRail: false,
                });
            }
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       CATWALK
//------------------------------------------------------------------------------------------------------------------------

const catwalk: ComponentDefinition = {
    id: 'catwalk',
    name: 'Catwalk',
    category: CATEGORY,
    description: 'Long service walkway with grating, toe boards, hangers and continuous handrails.',
    tags: ['catwalk', 'walkway', 'industrial', 'access'],
    signature: '8 m · grating',
    params: [
        f('length', 'Length', 'Dimensions', 8, 1, 30, 0.5, { unit: 'm' }),
        f('width', 'Width', 'Dimensions', 0.9, 0.5, 2, 0.05, { unit: 'm' }),
        f('height', 'Deck height', 'Dimensions', 3, 0.3, 12, 0.1, { unit: 'm' }),
        i('supports', 'Support columns', 'Structure', 3, 0, 8),
        e('deckStyle', 'Deck', 'Design', 'grating', ['grating', 'solid']),
        b('handrails', 'Handrails', 'Railing', true),
        f('railHeight', 'Rail height', 'Railing', 1.1, 0.8, 1.3, 0.05, {
            unit: 'm',
            visibleWhen: when('handrails', 'truthy'),
        }),
        b('toeBoards', 'Toe boards', 'Railing', true, { visibleWhen: when('handrails', 'truthy') }),
        c('deckColor', 'Deck', 'Colour', '#6f767e', 'metal'),
        c('structureColor', 'Structure', 'Colour', '#3b424a', 'metal'),
        c('railColor', 'Handrail', 'Colour', '#d9a520', 'metal', { visibleWhen: when('handrails', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const length = ctx.num('length');
        const width = ctx.num('width');
        const height = ctx.num('height');
        const supports = Math.max(0, Math.round(ctx.num('supports')));
        const grating = ctx.str('deckStyle', 'grating') === 'grating';

        if (grating) {
            kit.box([length, 0.05, width * 0.06], [0, height - 0.03, -width / 2 + width * 0.03], { slot: 'deckColor' });
            kit.box([length, 0.05, width * 0.06], [0, height - 0.03, width / 2 - width * 0.03], { slot: 'deckColor' });
            kit.box([length, 0.04, width], [0, height - 0.075, 0], { slot: 'structureColor' });
            const bars = Math.max(10, Math.round(length / 0.06));
            for (let index = 0; index <= bars; index += 1) {
                const x = -length / 2 + (length / bars) * index;
                kit.box([0.012, 0.045, width - 0.04], [x, height - 0.025, 0], { slot: 'deckColor' });
            }
            for (const side of [-1, 1]) {
                kit.box([length, 0.16, 0.035], [0, height + 0.02, side * (width / 2 - 0.02)], { slot: 'structureColor' });
            }
        } else {
            kit.box([length, 0.06, width], [0, height - 0.04, 0], { slot: 'deckColor' });
            for (const side of [-1, 1]) {
                kit.box([length, 0.15, 0.04], [0, height - 0.12, side * (width / 2 - 0.02)], { slot: 'structureColor' });
            }
        }

        for (let index = 0; index < supports; index += 1) {
            const x = supports === 1 ? 0 : -length / 2 + (length * index) / (supports - 1);
            for (const side of [-1, 1]) {
                kit.box([0.1, height - 0.09, 0.1], [x, (height - 0.09) / 2, side * (width / 2 - 0.08)], { slot: 'structureColor' });
            }
            kit.box([0.08, 0.08, width - 0.1], [x, height - 0.35, 0], { slot: 'structureColor' });
        }

        if (ctx.bool('handrails')) {
            const railHeight = ctx.num('railHeight');
            for (const side of [-1, 1]) {
                buildRailing(kit, {
                    start: [-length / 2, height, side * (width / 2 - 0.04)],
                    end: [length / 2, height, side * (width / 2 - 0.04)],
                    height: railHeight,
                    style: 'cable',
                    postSpacing: Math.max(1.2, length / 6),
                    postSize: 0.05,
                    railSize: 0.05,
                    slot: 'railColor',
                    midRail: false,
                });
                if (ctx.bool('toeBoards')) {
                    kit.box([length, 0.11, 0.012], [0, height + 0.055, side * (width / 2 - 0.02)], { slot: 'railColor' });
                }
            }
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                        RAMP
//------------------------------------------------------------------------------------------------------------------------

const ramp: ComponentDefinition = {
    id: 'ramp',
    name: 'Access Ramp',
    category: CATEGORY,
    description: 'Straight access ramp with kerbs, cross battens and optional handrails.',
    tags: ['ramp', 'accessibility', 'slope', 'circulation'],
    signature: '4 m · 1:12',
    params: [
        f('length', 'Length', 'Dimensions', 4, 0.8, 20, 0.1, { unit: 'm' }),
        f('width', 'Width', 'Dimensions', 1.2, 0.6, 3, 0.05, { unit: 'm' }),
        f('rise', 'Rise', 'Dimensions', 0.33, 0, 3, 0.01, { unit: 'm' }),
        f('thickness', 'Deck thickness', 'Dimensions', 0.09, 0.03, 0.3, 0.01, { unit: 'm' }),
        b('kerbs', 'Kerbs', 'Design', true),
        b('battens', 'Anti-slip battens', 'Design', true),
        b('rails', 'Handrails', 'Railing', true),
        c('deckColor', 'Deck', 'Colour', '#6d747b', 'metal'),
        c('kerbColor', 'Kerbs', 'Colour', '#d8a227', 'matte', { visibleWhen: when('kerbs', 'truthy') }),
        c('railColor', 'Handrails', 'Colour', '#2b3138', 'metal', { visibleWhen: when('rails', 'truthy') }),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const length = ctx.num('length');
        const width = ctx.num('width');
        const rise = ctx.num('rise');
        const thickness = ctx.num('thickness');
        const angle = Math.atan2(rise, length);
        const slopeLength = Math.hypot(length, rise);

        kit.box([width, thickness, slopeLength], [0, rise / 2 - thickness / 2 * Math.cos(angle), 0], {
            rotation: [angle, 0, 0],
            slot: 'deckColor',
        });

        if (ctx.bool('kerbs')) {
            for (const side of [-1, 1]) {
                kit.box([0.06, 0.12, slopeLength], [side * (width / 2 - 0.03), rise / 2 + 0.06 - thickness / 2, 0], {
                    rotation: [angle, 0, 0],
                    slot: 'kerbColor',
                });
            }
        }

        if (ctx.bool('battens')) {
            const count = Math.max(3, Math.floor(length / 0.42));
            for (let index = 1; index < count; index += 1) {
                const t = index / count;
                kit.box([width - 0.06, 0.018, 0.04], [0, rise * t + 0.012, -length / 2 + length * t], {
                    rotation: [angle, 0, 0],
                    slot: 'kerbColor',
                });
            }
        }

        if (ctx.bool('rails')) {
            for (const side of [-1, 1]) {
                buildRailing(kit, {
                    start: [side * (width / 2 - 0.03), 0, -length / 2],
                    end: [side * (width / 2 - 0.03), rise, length / 2],
                    height: 0.95,
                    style: 'round-tube',
                    postSpacing: 1.5,
                    postSize: 0.045,
                    railSize: 0.045,
                    slot: 'railColor',
                    midRail: false,
                });
            }
        }
    },
};

//------------------------------------------------------------------------------------------------------------------------
//                                                        TRUSS
//------------------------------------------------------------------------------------------------------------------------

const truss: ComponentDefinition = {
    id: 'truss',
    name: 'Steel Truss',
    category: CATEGORY,
    description: 'Parallel-chord truss beam with welded verticals and diagonals — useful for spans and gantries.',
    tags: ['truss', 'structure', 'span', 'steel'],
    signature: '6 m span · 0.8 m deep',
    params: [
        f('span', 'Span', 'Dimensions', 6, 1, 24, 0.25, { unit: 'm' }),
        f('depth', 'Depth', 'Dimensions', 0.8, 0.3, 2.5, 0.05, { unit: 'm' }),
        i('bays', 'Bays', 'Dimensions', 6, 2, 20),
        f('chordDiameter', 'Chord diameter', 'Dimensions', 0.09, 0.03, 0.25, 0.005, { unit: 'm' }),
        f('braceDiameter', 'Brace diameter', 'Dimensions', 0.045, 0.015, 0.15, 0.005, { unit: 'm' }),
        b('endPlates', 'End plates', 'Design', true),
        c('chordColor', 'Chords', 'Colour', '#8c949c', 'metal'),
        c('braceColor', 'Braces', 'Colour', '#5b636b', 'metal'),
    ],
    channels: [],
    build: (ctx) => {
        const { kit } = ctx;
        const span = ctx.num('span');
        const depth = ctx.num('depth');
        const bays = Math.max(2, Math.round(ctx.num('bays')));
        const chord = ctx.num('chordDiameter');
        const brace = ctx.num('braceDiameter');

        for (const side of [-1, 1]) {
            kit.cylinder({
                radius: chord / 2,
                height: span,
                position: [0, side * depth / 2, 0],
                axis: 'x',
                segments: 16,
                slot: 'chordColor',
            });
        }

        for (let index = 0; index <= bays; index += 1) {
            const x = -span / 2 + (span * index) / bays;
            kit.cylinder({
                radius: brace / 2,
                height: depth,
                position: [x, 0, 0],
                segments: 10,
                slot: 'braceColor',
            });
            if (index < bays) {
                const nextX = -span / 2 + (span * (index + 1)) / bays;
                const flip = index % 2 === 0 ? 1 : -1;
                kit.beam([x, -depth / 2 * flip, 0], [nextX, depth / 2 * flip, 0], brace, brace, 'braceColor');
            }
        }

        if (ctx.bool('endPlates')) {
            for (const side of [-1, 1]) {
                kit.box([0.03, depth + 0.2, 0.26], [side * span / 2, 0, 0], { slot: 'chordColor' });
            }
        }
    },
};

export const architecturalComponents: ComponentDefinition[] = [
    stair,
    spiralStair,
    railing,
    door,
    windowProp,
    arch,
    column,
    ladder,
    platform,
    catwalk,
    ramp,
    truss,
];

for (const component of architecturalComponents) {
    component.channels = channelsOf(component.params);
}
