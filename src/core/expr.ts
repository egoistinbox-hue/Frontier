/*============================================================================================================================================
                                                               EXPR.TS
============================================================================================================================================*/
// 🧮 Tiny sandboxed arithmetic evaluator used by derived defaults and recipe parts (no eval, no property access).

export type ExprScope = Record<string, number>;

const FUNCTIONS: Record<string, { arity: number | 'variadic'; fn: (...args: number[]) => number }> = {
    min: { arity: 'variadic', fn: (...values) => Math.min(...values) },
    max: { arity: 'variadic', fn: (...values) => Math.max(...values) },
    abs: { arity: 1, fn: Math.abs },
    round: { arity: 1, fn: Math.round },
    floor: { arity: 1, fn: Math.floor },
    ceil: { arity: 1, fn: Math.ceil },
    sqrt: { arity: 1, fn: Math.sqrt },
    sin: { arity: 1, fn: Math.sin },
    cos: { arity: 1, fn: Math.cos },
    tan: { arity: 1, fn: Math.tan },
    clamp: { arity: 3, fn: (value, low, high) => Math.min(Math.max(value, low), high) },
};

const CONSTANTS: Record<string, number> = { pi: Math.PI, tau: Math.PI * 2, e: Math.E };

type Token =
    | { kind: 'number'; value: number }
    | { kind: 'ident'; value: string }
    | { kind: 'op'; value: string }
    | { kind: 'paren'; value: '(' | ')' }
    | { kind: 'comma'; value: ',' };

function tokenize(source: string): Token[] {
    const tokens: Token[] = [];
    let index = 0;

    while (index < source.length) {
        const char = source[index];
        if (/\s/.test(char)) {
            index += 1;
            continue;
        }
        if (/[0-9.]/.test(char)) {
            let end = index;
            while (end < source.length && /[0-9.]/.test(source[end])) end += 1;
            const text = source.slice(index, end);
            const value = Number(text);
            if (!Number.isFinite(value)) throw new Error(`Invalid number "${text}"`);
            tokens.push({ kind: 'number', value });
            index = end;
            continue;
        }
        if (/[A-Za-z_]/.test(char)) {
            let end = index;
            while (end < source.length && /[A-Za-z0-9_]/.test(source[end])) end += 1;
            tokens.push({ kind: 'ident', value: source.slice(index, end) });
            index = end;
            continue;
        }
        if ('+-*/%^'.includes(char)) {
            tokens.push({ kind: 'op', value: char });
            index += 1;
            continue;
        }
        if (char === '(' || char === ')') {
            tokens.push({ kind: 'paren', value: char });
            index += 1;
            continue;
        }
        if (char === ',') {
            tokens.push({ kind: 'comma', value: ',' });
            index += 1;
            continue;
        }
        throw new Error(`Unexpected character "${char}" in expression`);
    }

    return tokens;
}

/** Evaluate an arithmetic expression. Unknown identifiers evaluate to `fallback` (0 by default). */
export function evaluateExpression(source: string | number, scope: ExprScope = {}, fallback = 0): number {
    if (typeof source === 'number') return source;
    const text = source.trim();
    if (!text) return fallback;

    let tokens: Token[];
    try {
        tokens = tokenize(text);
    } catch {
        return fallback;
    }
    let cursor = 0;

    const peek = (): Token | undefined => tokens[cursor];
    const next = (): Token | undefined => tokens[cursor++];

    const parseExpression = (): number => {
        let value = parseTerm();
        for (;;) {
            const token = peek();
            if (token?.kind === 'op' && (token.value === '+' || token.value === '-')) {
                cursor += 1;
                const rhs = parseTerm();
                value = token.value === '+' ? value + rhs : value - rhs;
                continue;
            }
            return value;
        }
    };

    const parseTerm = (): number => {
        let value = parseUnary();
        for (;;) {
            const token = peek();
            if (token?.kind === 'op' && (token.value === '*' || token.value === '/' || token.value === '%')) {
                cursor += 1;
                const rhs = parseUnary();
                if ((token.value === '/' || token.value === '%') && rhs === 0) return fallback;
                if (token.value === '*') value *= rhs;
                else if (token.value === '/') value /= rhs;
                else value %= rhs;
                continue;
            }
            return value;
        }
    };

    const parseUnary = (): number => {
        const token = peek();
        if (token?.kind === 'op' && (token.value === '-' || token.value === '+')) {
            cursor += 1;
            const value = parseUnary();
            return token.value === '-' ? -value : value;
        }
        return parsePower();
    };

    const parsePower = (): number => {
        const base = parseAtom();
        const token = peek();
        if (token?.kind === 'op' && token.value === '^') {
            cursor += 1;
            const exponent = parseUnary();
            return base ** exponent;
        }
        return base;
    };

    const parseAtom = (): number => {
        const token = next();
        if (!token) return fallback;

        if (token.kind === 'number') return token.value;
        if (token.kind === 'paren' && token.value === '(') {
            const value = parseExpression();
            const closing = next();
            if (!dollarSafe(closing)) return fallback;
            return value;
        }
        if (token.kind === 'ident') {
            const name = token.value;
            if (peek()?.kind === 'paren' && (peek() as { value: string }).value === '(') {
                cursor += 1;
                const args: number[] = [];
                if (!(peek()?.kind === 'paren' && (peek() as { value: string }).value === ')')) {
                    for (;;) {
                        args.push(parseExpression());
                        const separator = peek();
                        if (separator?.kind === 'comma') {
                            cursor += 1;
                            continue;
                        }
                        break;
                    }
                }
                if (!dollarSafe(next())) return fallback;
                const fn = FUNCTIONS[name];
                if (!fn) return fallback;
                if (fn.arity !== 'variadic' && args.length !== fn.arity) return fallback;
                return fn.fn(...args);
            }
            if (name in scope) return scope[name];
            if (name in CONSTANTS) return CONSTANTS[name];
            return fallback;
        }
        return fallback;
    };

    const dollarSafe = (token: Token | undefined): boolean => token?.kind === 'paren' && token.value === ')';

    try {
        const value = parseExpression();
        if (cursor !== tokens.length) return fallback;
        return Number.isFinite(value) ? value : fallback;
    } catch {
        return fallback;
    }
}

/** Numeric scope from a parameter bag; booleans become 0/1 so they can gate recipe parts arithmetically. */
export function scopeFromParams(params: Record<string, unknown>): ExprScope {
    const scope: ExprScope = {};
    for (const [key, value] of Object.entries(params)) {
        if (typeof value === 'number') scope[key] = value;
        else if (typeof value === 'boolean') scope[key] = value ? 1 : 0;
    }
    return scope;
}
