/*============================================================================================================================================
                                                              SPECS.TS
============================================================================================================================================*/
// 📐 Compact builders for parameter + colour-channel declarations (keeps every prop's schema readable).

import type {
    BoolParamSpec,
    ChannelFinish,
    ChannelSpec,
    Condition,
    EnumOption,
    EnumParamSpec,
    FloatParamSpec,
    ParamSpec,
} from '../core/types';

type Extra = Partial<Omit<FloatParamSpec, 'kind' | 'key' | 'label' | 'group' | 'default' | 'min' | 'max' | 'step'>>;

export function f(
    key: string,
    label: string,
    group: string,
    value: number,
    min: number,
    max: number,
    step: number,
    extra: Extra = {},
): FloatParamSpec {
    return { kind: 'float', key, label, group, default: value, min, max, step, ...extra };
}

export function i(
    key: string,
    label: string,
    group: string,
    value: number,
    min: number,
    max: number,
    extra: Extra = {},
): FloatParamSpec {
    return { kind: 'int', key, label, group, default: value, min, max, step: 1, ...extra };
}

export function b(
    key: string,
    label: string,
    group: string,
    value: boolean,
    extra: Partial<BoolParamSpec> = {},
): BoolParamSpec {
    return { kind: 'bool', key, label, group, default: value, ...extra };
}

export function e(
    key: string,
    label: string,
    group: string,
    value: string,
    options: Array<EnumOption | string>,
    extra: Partial<EnumParamSpec> = {},
): EnumParamSpec {
    return {
        kind: 'enum',
        key,
        label,
        group,
        default: value,
        options: options.map((option) => (typeof option === 'string' ? { value: option, label: humanize(option) } : option)),
        ...extra,
    };
}

export function c(
    key: string,
    label: string,
    group: string,
    value: string,
    finish: ChannelFinish = 'satin',
    extra: Partial<ParamSpec> = {},
): ParamSpec {
    return { kind: 'color', key, label, group, default: value, channel: key, finish, ...extra } as ParamSpec;
}

/** Colour channels are derived from colour parameters so the two can never drift apart. */
export function channelsOf(params: ParamSpec[]): ChannelSpec[] {
    return params
        .filter((spec): spec is Extract<ParamSpec, { kind: 'color' }> => spec.kind === 'color')
        .map((spec) => ({
            key: spec.channel,
            label: spec.label,
            default: spec.default,
            finish: spec.finish ?? 'satin',
            visibleWhen: spec.visibleWhen,
        }));
}

export function when(param: string, op: Condition['op'], value?: string | number | boolean): Condition {
    return { param, op, value };
}

export function humanize(value: string): string {
    return value
        .replace(/[-_]/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
}
