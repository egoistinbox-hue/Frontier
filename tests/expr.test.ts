import { describe, expect, it } from 'vitest';
import { evaluateExpression, scopeFromParams } from '../src/core/expr';

describe('expression evaluator', () => {
    it('evaluates arithmetic with precedence and parentheses', () => {
        expect(evaluateExpression('2 + 3 * 4')).toBe(14);
        expect(evaluateExpression('(2 + 3) * 4')).toBe(20);
        expect(evaluateExpression('10 / 4')).toBe(2.5);
        expect(evaluateExpression('2 ^ 3 ^ 2')).toBe(512);
        expect(evaluateExpression('-4 + 1')).toBe(-3);
    });

    it('resolves parameters and functions', () => {
        const scope = scopeFromParams({ stepCount: 12, treadDepth: 0.29, railing: true });
        expect(evaluateExpression('stepCount * treadDepth', scope)).toBeCloseTo(3.48);
        expect(evaluateExpression('max(stepCount, 8) + railing', scope)).toBe(13);
        expect(evaluateExpression('round(2.6)', scope)).toBe(3);
        expect(evaluateExpression('clamp(9, 0, 4)', scope)).toBe(4);
    });

    it('never throws on hostile input', () => {
        expect(evaluateExpression('process.exit(1)', {}, 7)).toBe(7);
        expect(evaluateExpression('window.location', {}, 3)).toBe(3);
        expect(evaluateExpression('1 / 0', {}, 5)).toBe(5);
        expect(evaluateExpression('(1 +', {}, 2)).toBe(2);
        expect(evaluateExpression('', {}, 4)).toBe(4);
    });
});
