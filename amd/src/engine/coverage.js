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
 * What of a TL program a set of test cases covers: statements, branches, conditions, paths and definition-use pairs
 * (docs/SEMANTICS.md, section 9). The PHP twin is qtype_testlab\local\engine\coverage; both are tested with
 * tests/fixtures/design-vectors.json.
 *
 * @module     filter_testlab/engine/coverage
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/** The criteria, from the weakest. */
export const CRITERIA = ['statements', 'branches', 'conditions', 'mcdc', 'paths', 'defuse'];

/** Most paths of a program for which path coverage can be measured. */
export const MAX_PATHS = 64;

/** How strongly each operator binds. */
const LEVEL = {'||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6};
const UNARY = 7;

/**
 * An expression as source text.
 *
 * @param {Object} node
 * @param {number} [outer] binding of what surrounds it
 * @returns {string}
 */
export const unparse = (node, outer = 0) => {
    const items = (list) => list.map((item) => unparse(item)).join(', ');
    switch (node.t) {
        case 'num':
            return String(node.value);
        case 'var':
            return node.name;
        case 'call':
            return `${node.name}(${items(node.args)})`;
        case 'len':
            return `len(${unparse(node.of)})`;
        case 'arr':
            return `[${items(node.items)}]`;
        case 'idx':
            return `${unparse(node.of, UNARY)}[${unparse(node.at)}]`;
        case 'neg':
            return `-${unparse(node.of, UNARY)}`;
        case 'not':
            return `!${unparse(node.of, UNARY)}`;
        default: {
            const level = LEVEL[node.op];
            const text = `${unparse(node.left, level)} ${node.op} ${unparse(node.right, level + 1)}`;
            return level < outer ? `(${text})` : text;
        }
    }
};

/**
 * A copy of a program with numbers on its statements (s) and on the conditions of its decisions (c), and the lists of
 * what can be covered.
 *
 * @param {Array<Object>} program from tl.parse()
 * @returns {{program: Array<Object>, statements: Object[], decisions: Object[], conditions: Object[]}}
 */
export const instrument = (program) => {
    const statements = [];
    const decisions = [];
    const conditions = [];

    // The operands of and, or and not are conditions of their own; a number can never be both true and false.
    const mark = (node, s) => {
        if (node.t === 'bin' && (node.op === '&&' || node.op === '||')) {
            return {...node, left: mark(node.left, s), right: mark(node.right, s)};
        }
        if (node.t === 'not') {
            return {...node, of: mark(node.of, s)};
        }
        if (node.t === 'num') {
            return node;
        }
        const c = conditions.length;
        conditions.push({c, s, line: node.line, text: unparse(node)});
        return {...node, c};
    };

    const block = (list, fn) => list.map((node) => {
        const s = statements.length;
        statements.push({s, line: node.line, fn});
        if (node.t !== 'if' && node.t !== 'while') {
            return {...node, s};
        }
        decisions.push({s, line: node.line});
        const cond = mark(node.cond, s);
        if (node.t === 'while') {
            return {...node, s, cond, body: block(node.body, fn)};
        }
        const then = block(node.then, fn);
        return {...node, s, cond, then, other: node.other ? block(node.other, fn) : null};
    });

    const copy = program.map((f) => ({...f, body: block(f.body, f.name)}));
    return {program: copy, statements, decisions, conditions};
};

/**
 * The paths of the function under test: the outcomes of its decisions up to a return, with every loop run at most once.
 *
 * @param {Array<Object>} program from instrument()
 * @returns {Array<{key: string, steps: Array<{line: number, value: boolean}>}>|null} null when there are too many
 */
const pathsOf = (program) => {
    const done = [];
    let many = false;
    const step = (path, node, value) => [...path, {s: node.s, line: node.line, value}];
    // Returns the paths that run past the statements.
    const walk = (statements, open) => {
        for (const node of statements) {
            if (many || !open.length) {
                return [];
            }
            if (node.t === 'ret') {
                done.push(...open);
                open = [];
            } else if (node.t === 'if') {
                const yes = walk(node.then, open.map((path) => step(path, node, true)));
                const no = open.map((path) => step(path, node, false));
                open = yes.concat(node.other ? walk(node.other, no) : no);
            } else if (node.t === 'while') {
                const none = open.map((path) => step(path, node, false));
                open = none.concat(walk(node.body, open.map((path) => step(path, node, true))));
            }
            many = many || done.length + open.length > MAX_PATHS;
        }
        return open;
    };
    walk(program[0].body, [[]]);
    return many ? null : done.map((path) => ({
        key: pathKey(path),
        steps: path.map(({line, value}) => ({line, value})),
    }));
};

/**
 * The name of a path.
 *
 * @param {Array<{s: number, value: boolean}>} path
 * @returns {string}
 */
export const pathKey = (path) => path.map(({s, value}) => `${s}${value ? 'T' : 'F'}`).join('');

/**
 * The variables an expression reads.
 *
 * @param {*} node any part of the tree
 * @param {Array<{name: string, line: number}>} found
 * @returns {Array<{name: string, line: number}>}
 */
const reads = (node, found = []) => {
    if (node && typeof node === 'object') {
        if (node.t === 'var') {
            found.push(node);
        }
        Object.values(node).forEach((value) => reads(value, found));
    }
    return found;
};

/**
 * The definition-use pairs of every function: a value set on one line that can reach a use on another one.
 *
 * @param {Array<Object>} program
 * @returns {Array<{name: string, def: number, use: number}>} ordered by definition, use and name
 */
const pairsOf = (program) => {
    const pairs = new Map();
    const pair = (name, defs, use) => {
        (defs.get(name) || []).forEach((def) => pairs.set(`${name}:${def}:${use}`, {name, def, use}));
    };
    const use = (expression, defs) => reads(expression).forEach((node) => pair(node.name, defs, node.line));
    // The definitions that reach the point after either way; null when no way gets there.
    const join = (a, b) => {
        if (!a || !b) {
            return a || b;
        }
        const result = new Map(a);
        b.forEach((lines, name) => result.set(name, new Set([...(result.get(name) || []), ...lines])));
        return result;
    };
    const size = (defs) => [...defs.values()].reduce((sum, lines) => sum + lines.size, 0);

    const block = (statements, defs) => {
        for (const node of statements) {
            if (!defs) {
                break;
            }
            defs = statement(node, defs);
        }
        return defs;
    };

    const statement = (node, defs) => {
        if (node.t === 'ret') {
            use(node.value, defs);
            return null;
        }
        if (node.t === 'if') {
            use(node.cond, defs);
            return join(block(node.then, defs), node.other ? block(node.other, defs) : defs);
        }
        if (node.t === 'while') {
            let head = defs;
            for (;;) {
                use(node.cond, head);
                const next = join(head, block(node.body, head));
                if (size(next) === size(head)) {
                    return head;
                }
                head = next;
            }
        }
        if (node.t === 'seti') {
            pair(node.name, defs, node.line);
            use(node.at, defs);
        }
        use(node.value, defs);
        return new Map(defs).set(node.name, new Set([node.line]));
    };

    program.forEach((f) => block(f.body, new Map(f.params.map((param) => [param, new Set([f.line])]))));
    return [...pairs.values()].sort((a, b) => a.def - b.def || a.use - b.use || (a.name < b.name ? -1 : 1));
};

/**
 * Whether two evaluations of the same decision form a short-circuit MC/DC independence pair for condition c.
 *
 * @param {Object} a
 * @param {Object} b
 * @param {number} c
 * @returns {boolean}
 */
const isMcdcPair = (a, b, c) => {
    if (a.out === b.out || !(c in a.conds) || !(c in b.conds) || a.conds[c] === b.conds[c]) {
        return false;
    }
    return Object.keys(a.conds).every((k) => Number(k) === c || !(k in b.conds) || a.conds[k] === b.conds[k]);
};

/**
 * Keys of MC/DC items satisfied by the recorded decision evaluations.
 *
 * @param {Array<Object>} items from analyse().items.mcdc
 * @param {Array<Object>} evals recorded by tl.run()
 * @returns {string[]}
 */
export const mcdcHits = (items, evals) => {
    const byDecision = new Map();
    (evals || []).forEach((ev) => {
        const list = byDecision.get(ev.s) || [];
        list.push(ev);
        byDecision.set(ev.s, list);
    });
    const covered = [];
    items.forEach(({key, c, s}) => {
        const list = byDecision.get(s) || [];
        for (let i = 0; i < list.length; i++) {
            for (let j = i + 1; j < list.length; j++) {
                if (isMcdcPair(list[i], list[j], c)) {
                    covered.push(key);
                    return;
                }
            }
        }
    });
    return covered;
};

/**
 * Everything of a program that each criterion asks to cover.
 *
 * @param {Array<Object>} program from tl.parse()
 * @returns {{program: Array<Object>, items: Object<string, Array<Object>|null>}} the program to run, and for every
 *     criterion its items, each with the key that a run records; null for paths when there are too many
 */
export const analyse = (program) => {
    const marked = instrument(program);
    const both = (list, id, letter) => list.flatMap((item) => [true, false].map((value) => ({
        key: `${letter}${item[id]}${value ? 'T' : 'F'}`, line: item.line, text: item.text, value,
    })));
    const paths = pathsOf(marked.program);
    return {
        program: marked.program,
        items: {
            statements: marked.statements.map(({s, line}) => ({key: `s${s}`, line})),
            branches: both(marked.decisions, 's', 'b'),
            conditions: both(marked.conditions, 'c', 'k'),
            mcdc: marked.conditions.map(({c, s, line, text}) => ({key: `m${c}`, c, s, line, text})),
            paths: paths && paths.map(({key, steps}) => ({key: `p${key}`, steps})),
            defuse: pairsOf(program).map(({name, def, use}) => ({key: `d${name}:${def}:${use}`, name, def, use})),
        },
    };
};
