// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * TL, the small language of the programs under test: parser and interpreter (docs/SEMANTICS.md, section 6). The PHP twin
 * is qtype_testlab\local\engine\tl; both are tested with tests/fixtures/design-vectors.json.
 *
 * @module     filter_testlab/engine/tl
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import * as fixed from './fixed';

/** Limits of one run and of the parser. */
export const MAX_STEPS = 20000;
export const MAX_CALLS = 50;
export const MAX_ITEMS = 1000;
const MAX_NESTING = 100;

const KEYWORDS = ['fn', 'let', 'if', 'else', 'while', 'return', 'len'];
const TOKEN = /([ \t\r\n]+|\/\/[^\n]*)|([0-9]+)|([A-Za-z_][A-Za-z0-9_]*)|(==|!=|<=|>=|&&|\|\||[-+*/%<>!=(){}[\],;])/y;

/** Binary operators from the weakest level to the strongest. */
const LEVELS = [['||'], ['&&'], ['==', '!='], ['<', '<=', '>', '>='], ['+', '-'], ['*', '/', '%']];

/** An error of the program, with a code of docs/SEMANTICS.md. */
class TlError extends Error {
    /**
     * @param {string} code
     * @param {number} [line]
     */
    constructor(code, line = 0) {
        super(code);
        this.code = code;
        this.line = line;
    }
}

/**
 * Stop with an error.
 *
 * @param {string} code
 * @throws {TlError}
 */
const fail = (code) => {
    throw new TlError(code);
};

/**
 * Split the source into tokens.
 *
 * @param {string} source
 * @returns {Array<{type: string, text: string, line: number}>}
 */
const tokenize = (source) => {
    const tokens = [];
    let line = 1;
    let position = 0;
    while (position < source.length) {
        TOKEN.lastIndex = position;
        const match = TOKEN.exec(source);
        if (!match) {
            throw new TlError('syntax', line);
        }
        const [text, space, number, name] = match;
        position += text.length;
        if (space !== undefined) {
            line += text.split('\n').length - 1;
            continue;
        }
        let type = 'symbol';
        if (number !== undefined) {
            type = 'number';
        } else if (name !== undefined) {
            type = KEYWORDS.includes(name) ? 'keyword' : 'name';
        }
        tokens.push({type, text, line});
    }
    tokens.push({type: 'end', text: '', line});
    return tokens;
};

/**
 * Parse tokens into the functions of a program.
 *
 * @param {Array<Object>} tokens
 * @returns {Array<Object>}
 */
const parseTokens = (tokens) => {
    let position = 0;
    let depth = 0;
    const peek = () => tokens[Math.min(position, tokens.length - 1)];
    const stop = (code = 'syntax') => {
        throw new TlError(code, peek().line);
    };
    const is = (text) => peek().type !== 'number' && peek().type !== 'name' && peek().text === text;
    const accept = (text) => {
        if (!is(text)) {
            return false;
        }
        position++;
        return true;
    };
    const expect = (text) => accept(text) || stop();
    const name = () => (peek().type === 'name' ? tokens[position++].text : stop());
    const nested = (parse) => {
        if (++depth > MAX_NESTING) {
            stop();
        }
        const node = parse();
        depth--;
        return node;
    };

    const list = (close) => {
        const items = [];
        if (!accept(close)) {
            do {
                items.push(expression());
            } while (accept(','));
            expect(close);
        }
        return items;
    };

    const primary = () => {
        const token = peek();
        const line = token.line;
        if (token.type === 'number') {
            const value = Number(token.text);
            if (value > fixed.MAX) {
                stop();
            }
            position++;
            return {t: 'num', value, line};
        }
        if (token.type === 'name') {
            position++;
            return accept('(') ? {t: 'call', name: token.text, args: list(')'), line} : {t: 'var', name: token.text, line};
        }
        if (accept('len')) {
            expect('(');
            const of = expression();
            expect(')');
            return {t: 'len', of, line};
        }
        if (accept('[')) {
            return {t: 'arr', items: list(']'), line};
        }
        expect('(');
        const inner = expression();
        expect(')');
        return inner;
    };

    const unary = () => nested(() => {
        const line = peek().line;
        if (accept('-')) {
            return {t: 'neg', of: unary(), line};
        }
        if (accept('!')) {
            return {t: 'not', of: unary(), line};
        }
        let node = primary();
        let indexes = 0;
        while (is('[')) {
            if (++indexes > MAX_NESTING) {
                stop();
            }
            position++;
            const at = expression();
            expect(']');
            node = {t: 'idx', of: node, at, line};
        }
        return node;
    });

    const binary = (level) => {
        if (level === LEVELS.length) {
            return unary();
        }
        let node = binary(level + 1);
        let count = 0;
        while (LEVELS[level].some(is)) {
            // A long chain makes a deep tree.
            if (++count > MAX_NESTING) {
                stop();
            }
            const token = tokens[position++];
            node = {t: 'bin', op: token.text, left: node, right: binary(level + 1), line: token.line};
        }
        return node;
    };

    const expression = () => nested(() => binary(0));

    const condition = () => {
        expect('(');
        const node = expression();
        expect(')');
        return node;
    };

    const block = () => nested(() => {
        expect('{');
        const statements = [];
        while (!accept('}')) {
            statements.push(statement());
        }
        return statements;
    });

    const ifStatement = (line) => nested(() => {
        const cond = condition();
        const then = block();
        let other = null;
        if (accept('else')) {
            const at = peek().line;
            other = accept('if') ? [ifStatement(at)] : block();
        }
        return {t: 'if', cond, then, other, line};
    });

    const statement = () => {
        const line = peek().line;
        if (accept('if')) {
            return ifStatement(line);
        }
        if (accept('while')) {
            const cond = condition();
            return {t: 'while', cond, body: block(), line};
        }
        let node;
        if (accept('return')) {
            node = {t: 'ret', value: expression(), line};
        } else if (accept('let')) {
            const target = name();
            expect('=');
            node = {t: 'let', name: target, value: expression(), line};
        } else {
            const target = name();
            if (accept('[')) {
                const at = expression();
                expect(']');
                expect('=');
                node = {t: 'seti', name: target, at, value: expression(), line};
            } else {
                expect('=');
                node = {t: 'set', name: target, value: expression(), line};
            }
        }
        expect(';');
        return node;
    };

    const functions = [];
    do {
        const line = peek().line;
        expect('fn');
        const own = name();
        expect('(');
        const params = [];
        if (!accept(')')) {
            do {
                params.push(name());
            } while (accept(','));
            expect(')');
        }
        if (functions.some((other) => other.name === own) || new Set(params).size !== params.length) {
            throw new TlError('duplicate', line);
        }
        functions.push({name: own, params, body: block(), line});
    } while (peek().type !== 'end');
    return functions;
};

/**
 * Check that every call names a function of the program with the right number of arguments.
 *
 * @param {*} node any part of the tree
 * @param {Map<string, Object>} byName
 */
const checkCalls = (node, byName) => {
    if (!node || typeof node !== 'object') {
        return;
    }
    if (node.t === 'call') {
        const called = byName.get(node.name);
        if (!called) {
            throw new TlError('unknown_function', node.line);
        }
        if (called.params.length !== node.args.length) {
            throw new TlError('arguments', node.line);
        }
    }
    Object.values(node).forEach((value) => checkCalls(value, byName));
};

/**
 * Parse a program. The first function is the one under test.
 *
 * @param {string} source
 * @returns {{program: Array<Object>|null, error: {code: string, line: number}|null}}
 */
export const parse = (source) => {
    try {
        const program = parseTokens(tokenize(source));
        const byName = new Map(program.map((f) => [f.name, f]));
        program.forEach((f) => checkCalls(f.body, byName));
        return {program, error: null};
    } catch (e) {
        if (!(e instanceof TlError)) {
            throw e;
        }
        return {program: null, error: {code: e.code, line: e.line}};
    }
};

const toBool = (value) => (value ? 1 : 0);
const int = (value) => (typeof value === 'number' ? value : fail('type'));
const array = (value) => (Array.isArray(value) ? value : fail('type'));
const lookup = (scope, name) => (scope.has(name) ? scope.get(name) : fail('unknown_name'));
const index = (items, at) => (at >= 0 && at < items.length ? at : fail('index'));

const ARITHMETIC = {'+': fixed.add, '-': fixed.sub, '*': fixed.mul, '/': fixed.div, '%': fixed.rem};
const COMPARE = {
    '==': (a, b) => a === b, '!=': (a, b) => a !== b, '<': (a, b) => a < b, '<=': (a, b) => a <= b,
    '>': (a, b) => a > b, '>=': (a, b) => a >= b,
};

/**
 * Run the first function of a program.
 *
 * @param {Array<Object>} program from parse()
 * @param {number[]} args one signed 32-bit integer for every parameter
 * @param {Set<string>} [hits] receives the keys of what the run covers; the program must come from coverage.instrument()
 * @param {Map<string, Object>} [evals] receives the different evaluations of each decision for MC/DC, each one once
 * @returns {string} the outcome: the value in JSON, or error:code
 */
export const run = (program, args, hits, evals) => {
    const byName = new Map(program.map((f) => [f.name, f]));
    let steps = 0;
    let calls = 0;
    // The line that last set each variable of the running call.
    let defs = new Map();
    // The decisions of the function under test, null once a loop ran twice.
    let path = [];
    const condStack = [];
    const outcome = (kind, id, value) => {
        if (hits) {
            hits.add(`${kind}${id}${value ? 'T' : 'F'}`);
        }
    };
    const used = (name, line) => {
        if (hits) {
            hits.add(`d${name}:${defs.get(name)}:${line}`);
        }
    };
    const decide = (node, value) => {
        outcome('b', node.s, value);
        if (path && calls === 1) {
            path.push({s: node.s, value: !!value});
        }
    };
    const tick = () => {
        if (++steps > MAX_STEPS) {
            fail('step_limit');
        }
    };

    const evaluate = (node, scope) => {
        const value = compute(node, scope);
        if (node.c !== undefined && typeof value === 'number') {
            outcome('k', node.c, value);
            if (condStack.length) {
                condStack[condStack.length - 1][node.c] = Boolean(value);
            }
        }
        return value;
    };

    const evalDecision = (node, scope) => {
        if (!evals) {
            return int(evaluate(node.cond, scope));
        }
        const conds = {};
        condStack.push(conds);
        try {
            const yes = int(evaluate(node.cond, scope));
            const key = `${node.s}:${Number(Boolean(yes))}:${JSON.stringify(conds)}`;
            if (!evals.has(key)) {
                evals.set(key, {s: node.s, out: Boolean(yes), conds});
            }
            return yes;
        } finally {
            condStack.pop();
        }
    };

    const compute = (node, scope) => {
        tick();
        switch (node.t) {
            case 'num':
                return node.value;
            case 'var': {
                const found = lookup(scope, node.name);
                used(node.name, node.line);
                return found;
            }
            case 'arr':
                if (node.items.length > MAX_ITEMS) {
                    fail('array_limit');
                }
                return node.items.map((item) => int(evaluate(item, scope)));
            case 'idx': {
                const items = array(evaluate(node.of, scope));
                return items[index(items, int(evaluate(node.at, scope)))];
            }
            case 'len':
                return array(evaluate(node.of, scope)).length;
            case 'neg':
                return fixed.neg(int(evaluate(node.of, scope)));
            case 'not':
                return toBool(!int(evaluate(node.of, scope)));
            case 'call':
                return call(byName.get(node.name), node.args.map((arg) => evaluate(arg, scope)));
            default:
                return binary(node, scope);
        }
    };

    const binary = (node, scope) => {
        const left = int(evaluate(node.left, scope));
        if (node.op === '&&') {
            return left ? toBool(int(evaluate(node.right, scope))) : 0;
        }
        if (node.op === '||') {
            return left ? 1 : toBool(int(evaluate(node.right, scope)));
        }
        const right = int(evaluate(node.right, scope));
        if (COMPARE[node.op]) {
            return toBool(COMPARE[node.op](left, right));
        }
        if (!right && (node.op === '/' || node.op === '%')) {
            fail('division_by_zero');
        }
        return ARITHMETIC[node.op](left, right);
    };

    // Returns the value of a return statement, or undefined when the block ran to its end.
    const block = (statements, scope) => {
        for (const node of statements) {
            const result = execute(node, scope);
            if (result !== undefined) {
                return result;
            }
        }
        return undefined;
    };

    const assign = (node, scope, value) => {
        scope.set(node.name, value);
        defs.set(node.name, node.line);
    };

    const execute = (node, scope) => {
        tick();
        if (hits) {
            hits.add(`s${node.s}`);
        }
        switch (node.t) {
            case 'ret':
                return evaluate(node.value, scope);
            case 'let':
                assign(node, scope, evaluate(node.value, scope));
                break;
            case 'set':
                lookup(scope, node.name);
                assign(node, scope, evaluate(node.value, scope));
                break;
            case 'seti': {
                // Arrays are values: changing one never changes another variable.
                const items = array(lookup(scope, node.name)).slice();
                used(node.name, node.line);
                const at = index(items, int(evaluate(node.at, scope)));
                items[at] = int(evaluate(node.value, scope));
                assign(node, scope, items);
                break;
            }
            case 'if': {
                const yes = evalDecision(node, scope);
                decide(node, yes);
                if (yes) {
                    return block(node.then, scope);
                }
                return node.other ? block(node.other, scope) : undefined;
            }
            default: {
                let yes = evalDecision(node, scope);
                decide(node, yes);
                let rounds = 0;
                while (yes) {
                    const result = block(node.body, scope);
                    if (result !== undefined) {
                        return result;
                    }
                    tick();
                    yes = evalDecision(node, scope);
                    outcome('b', node.s, yes);
                    if (yes && ++rounds && calls === 1) {
                        path = null;
                    }
                }
            }
        }
        return undefined;
    };

    const call = (f, values) => {
        if (++calls > MAX_CALLS) {
            fail('depth_limit');
        }
        const outer = defs;
        defs = new Map(f.params.map((param) => [param, f.line]));
        const result = block(f.body, new Map(f.params.map((param, i) => [param, values[i]])));
        defs = outer;
        calls--;
        return result === undefined ? fail('no_return') : result;
    };

    try {
        if (args.length !== program[0].params.length) {
            fail('arguments');
        }
        const result = JSON.stringify(call(program[0], args));
        if (hits && path) {
            hits.add(`p${path.map(({s, value}) => `${s}${value ? 'T' : 'F'}`).join('')}`);
        }
        return result;
    } catch (e) {
        if (!(e instanceof TlError)) {
            throw e;
        }
        return `error:${e.code}`;
    }
};
