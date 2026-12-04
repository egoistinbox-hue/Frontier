/*============================================================================================================================================
                                                             CONTROLS.TS
============================================================================================================================================*/
// 🎚️ Parameter + colour-channel controls. Live drags rebuild geometry without stealing focus.

import { el } from './dom';
import type { ChannelFinish, ChannelSpec, EnumParamSpec, ParamSpec, ParamValue, Params, Palette } from '../core/types';

export interface ControlContext {
    params: Params;
    palette: Palette;
    /** commit = true means the schema/visibility may have changed and the inspector should re-render. */
    onParam: (key: string, value: ParamValue, commit: boolean) => void;
    onPalette: (channel: string, hex: string, commit: boolean) => void;
    /** Number of controls a boolean would unlock, shown as a hint. */
    revealCount: (key: string) => number;
}

function formatValue(value: number, step: number): string {
    if (step >= 1) return String(Math.round(value));
    const decimals = Math.min(4, Math.max(1, Math.ceil(-Math.log10(step)) + 1));
    return value.toFixed(decimals);
}

function numericControl(spec: Extract<ParamSpec, { kind: 'float' | 'int' }>, value: number, ctx: ControlContext): HTMLElement {
    const isInteger = spec.kind === 'int';
    const readout = el('input', {
        class: 'param-number',
        type: 'number',
        value: formatValue(value, isInteger ? 1 : spec.step),
        min: String(spec.min),
        max: String(spec.max),
        step: String(isInteger ? 1 : spec.step),
        'aria-label': spec.label,
    }) as HTMLInputElement;

    const slider = el('input', {
        class: 'param-slider',
        type: 'range',
        min: String(spec.min),
        max: String(spec.max),
        step: String(isInteger ? 1 : spec.step),
        value: String(value),
        'aria-label': spec.label,
    }) as HTMLInputElement;

    const commit = (raw: number, shouldCommit: boolean): void => {
        const clamped = Math.min(Math.max(raw, spec.min), spec.max);
        const rounded = isInteger ? Math.round(clamped) : Number(clamped.toFixed(4));
        slider.value = String(rounded);
        readout.value = formatValue(rounded, isInteger ? 1 : spec.step);
        ctx.onParam(spec.key, rounded, shouldCommit);
    };

    slider.addEventListener('input', () => commit(Number(slider.value), false));
    slider.addEventListener('change', () => commit(Number(slider.value), false));
    readout.addEventListener('change', () => commit(Number(readout.value), true));
    readout.addEventListener('keydown', (event) => {
        if ((event as KeyboardEvent).key === 'Enter') (event.target as HTMLInputElement).blur();
    });

    const wrap = el('div', { class: 'param-controls' }, [slider]);
    if (spec.unit) wrap.append(el('span', { class: 'param-unit', text: spec.unit }));
    wrap.append(readout);
    return wrap;
}

function switchControl(spec: Extract<ParamSpec, { kind: 'bool' }>, value: boolean, ctx: ControlContext): HTMLElement {
    const unlocked = ctx.revealCount(spec.key);
    const node = el('button', {
        class: `switch ${value ? 'is-on' : ''}`,
        type: 'button',
        role: 'switch',
        'aria-checked': String(value),
        'aria-label': spec.label,
    }, [el('span', { class: 'switch__knob' })]);
    node.addEventListener('click', () => ctx.onParam(spec.key, !value, true));

    const wrap = el('div', { class: 'param-toggle' }, [node]);
    if (unlocked > 0) {
        wrap.append(
            el('span', {
                class: `param-hint ${value ? 'is-active' : ''}`,
                text: value ? `${unlocked} extra controls` : `unlocks ${unlocked}`,
                title: `${unlocked} dependent controls`,
            }),
        );
    }
    return wrap;
}

function enumControl(spec: EnumParamSpec, value: string, ctx: ControlContext): HTMLElement {
    if (spec.options.length <= 4) {
        const group = el('div', { class: 'segmented', role: 'radiogroup', 'aria-label': spec.label });
        for (const option of spec.options) {
            const active = option.value === value;
            const node = el('button', {
                class: `segmented__option ${active ? 'is-active' : ''}`,
                type: 'button',
                role: 'radio',
                'aria-checked': String(active),
                text: option.label,
            });
            node.addEventListener('click', () => {
                if (!active) ctx.onParam(spec.key, option.value, true);
            });
            group.append(node);
        }
        return group;
    }

    const select = el('select', { class: 'param-select', 'aria-label': spec.label }) as HTMLSelectElement;
    for (const option of spec.options) {
        const node = el('option', { value: option.value, text: option.label }) as HTMLOptionElement;
        if (option.value === value) node.selected = true;
        select.append(node);
    }
    select.addEventListener('change', () => ctx.onParam(spec.key, select.value, true));
    return select;
}

export function renderParamRow(spec: ParamSpec, ctx: ControlContext): HTMLElement | null {
    if (spec.kind === 'color') return null;
    const value = ctx.params[spec.key];

    const control =
        spec.kind === 'bool'
            ? switchControl(spec, Boolean(value), ctx)
            : spec.kind === 'enum'
                ? enumControl(spec, String(value ?? spec.default), ctx)
                : numericControl(spec, Number(value ?? spec.default), ctx);

    const row = el('div', { class: `param-row param-row--${spec.kind}`, 'data-param': spec.key }, [
        el('div', { class: 'param-label' }, [
            el('span', { class: 'param-label__text', text: spec.label }),
            spec.description ? el('span', { class: 'param-label__help', text: spec.description }) : null,
        ]),
        control,
    ]);
    if (spec.advanced) row.classList.add('is-advanced');
    return row;
}

const FINISH_LABEL: Record<ChannelFinish, string> = {
    matte: 'Matte',
    satin: 'Satin',
    metal: 'Metal',
    polished: 'Polished',
    glass: 'Glass',
    emissive: 'Emissive',
    rubber: 'Rubber',
};

export function renderChannelCard(channel: ChannelSpec, palette: Palette, ctx: ControlContext): HTMLElement {
    const color = palette[channel.key] ?? channel.default;
    const swatch = el('input', {
        class: 'channel-swatch',
        type: 'color',
        value: color,
        'aria-label': `${channel.label} colour`,
    }) as HTMLInputElement;

    const hex = el('input', {
        class: 'channel-hex',
        type: 'text',
        value: color.toUpperCase(),
        spellcheck: 'false',
        'aria-label': `${channel.label} hex value`,
    }) as HTMLInputElement;

    const apply = (next: string, commit: boolean): void => {
        const normalised = next.startsWith('#') ? next : `#${next}`;
        if (!/^#[0-9a-f]{6}$/i.test(normalised)) {
            hex.classList.add('is-invalid');
            return;
        }
        hex.classList.remove('is-invalid');
        hex.value = normalised.toUpperCase();
        swatch.value = normalised.toLowerCase();
        ctx.onPalette(channel.key, normalised.toLowerCase(), commit);
    };

    swatch.addEventListener('input', () => apply(swatch.value, false));
    swatch.addEventListener('change', () => apply(swatch.value, false));
    hex.addEventListener('change', () => apply(hex.value.trim(), true));

    return el('div', { class: 'channel' }, [
        el('div', { class: 'channel__top' }, [swatch, el('div', { class: 'channel__meta' }, [
            el('span', { class: 'channel__label', text: channel.label }),
            el('span', { class: 'channel__finish', text: FINISH_LABEL[channel.finish] }),
        ])]),
        hex,
    ]);
}

/** Small colour dots used on library cards to hint the prop's palette. */
export function paletteSwatches(palette: Palette, channels: ChannelSpec[], limit = 4): HTMLElement {
    const strip = el('div', { class: 'swatch-strip' });
    for (const channel of channels.slice(0, limit)) {
        strip.append(el('span', { class: 'swatch-dot', style: `background:${palette[channel.key] ?? channel.default}` }));
    }
    return strip;
}
