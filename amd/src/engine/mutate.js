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
 * Mutants of a TL program: small changes of the kind a programmer gets wrong (docs/SEMANTICS.md, section 7). The PHP
 * twin is qtype_testlab\local\engine\mutate; both give the same mutants in the same order for the same seed.
 *
 * @module     filter_testlab/engine/mutate
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import * as fixed from './fixed';
import {createPrng} from './prng';
import {run} from './tl';

/** Most mutants made of one program, before the equivalent ones are dropped. */
export const MAX_VARIANTS = 200;
const MAX_PRODUCT = 500;
const RANDOM_PROBES = 200;

/** What an operator is replaced with. */
const OPERATORS = {
    '<': ['<=', '>='], '<=': ['<', '>'], '>': ['>=', '<='], '>=': ['>', '<'], '==': ['!='], '!=': ['=='],
    '+': ['-'], '-': ['+'], '*': ['/'], '/': ['*'], '%': ['*'], '&&': ['||'], '||': ['&&'],
};

/** The parts of a node that hold expressions or statements, in the order they are mutated. */
const CHILDREN = {
    arr: ['items'], idx: ['of', 'at'], len: ['of'], neg: ['of'], not: ['of'], call: ['args'], bin: ['left', 'right'],
    ret: ['value'], let: ['value'], set: ['value'], seti: ['at', 'value'], 'if': ['cond', 'then', 'other'],
    'while': ['cond', 'body'],
};

const DELETABLE = ['set', 'seti', 'if', 'while'];

const change = (node, line, kind, from = '', to = '') => ({node, line, kind, from, to});

/**
 * All the ways to change one node.
 *
 * @param {Object} node
 * @returns {Array<{node: Object, line: number, kind: string, from: string, to: string}>}
 */
const nodeVariants = (node) => {
    const list = [];
    if (node.t === 'bin') {
        OPERATORS[node.op].forEach((op) => list.push(change({...node, op}, node.line, 'operator', node.op, op)));
    }
    if (node.t === 'num') {
        [node.value + 1, node.value - 1].filter((value) => value >= 0 && value <= fixed.MAX).forEach((value) => {
            list.push(change({...node, value}, node.line, 'constant', String(node.value), String(value)));
        });
    }
    if (node.t === 'if' || node.t === 'while') {
        list.push(change({...node, cond: {t: 'not', of: node.cond, line: node.line}}, node.line, 'negate'));
    }
    (CHILDREN[node.t] || []).forEach((key) => {
        const child = node[key];
        if (!child) {
            return;
        }
        const found = Array.isArray(child) ? listVariants(child) : nodeVariants(child);
        found.forEach((variant) => list.push({...variant, node: {...node, [key]: variant.node}}));
    });
    return list;
};

/**
 * All the ways to change one node of a list, among them removing a statement.
 *
 * @param {Array<Object>} nodes
 * @returns {Array<Object>} as nodeVariants(), where node is the changed list
 */
const listVariants = (nodes) => {
    const list = [];
    nodes.forEach((node, i) => {
        const replaced = (...items) => [...nodes.slice(0, i), ...items, ...nodes.slice(i + 1)];
        if (DELETABLE.includes(node.t)) {
            list.push(change(replaced(), node.line, 'delete'));
        }
        nodeVariants(node).forEach((variant) => list.push({...variant, node: replaced(variant.node)}));
    });
    return list;
};

/**
 * Every mutant of a program, equivalent ones included.
 *
 * @param {Array<Object>} program
 * @returns {Array<{program: Array<Object>, line: number, kind: string, from: string, to: string}>}
 */
export const variants = (program) => {
    const list = [];
    program.forEach((f, i) => {
        listVariants(f.body).forEach(({node, line, kind, from, to}) => {
            const copy = program.slice();
            copy[i] = {...f, body: node};
            list.push({program: copy, line, kind, from, to});
        });
    });
    return list.slice(0, MAX_VARIANTS);
};

/**
 * The numbers written in a program.
 *
 * @param {*} node any part of the tree
 * @param {Set<number>} found
 * @returns {Set<number>}
 */
const constants = (node, found = new Set()) => {
    if (node && typeof node === 'object') {
        if (node.t === 'num') {
            found.add(node.value);
        }
        Object.values(node).forEach((value) => constants(value, found));
    }
    return found;
};

/**
 * The inputs on which a mutant is compared with the program: the edges of the ranges and the neighbours of the numbers
 * in the program, and random values.
 *
 * @param {Array<Object>} program
 * @param {Array<{min: number, max: number}>} inputs
 * @param {number} seed
 * @returns {number[][]}
 */
export const probes = (program, inputs, seed) => {
    const known = [...constants(program)];
    const values = inputs.map(({min, max}) => {
        const near = [min, min + 1, max - 1, max, 0];
        known.forEach((c) => near.push(c - 1, c, c + 1));
        return [...new Set(near.filter((v) => v >= min && v <= max))].sort((a, b) => a - b);
    });
    const prng = createPrng(seed);
    let list = [];
    if (values.reduce((product, v) => product * v.length, 1) <= MAX_PRODUCT) {
        list = values.reduce((rows, v) => rows.flatMap((row) => v.map((value) => [...row, value])), [[]]);
    } else {
        for (let i = 0; i < MAX_PRODUCT; i++) {
            list.push(values.map((v) => v[prng.between(0, v.length - 1)]));
        }
    }
    for (let i = 0; i < RANDOM_PROBES; i++) {
        list.push(inputs.map(({min, max}) => prng.between(min, max)));
    }
    return list;
};

/**
 * The mutants of an exercise: those that differ from the program on some probe, at most so many, chosen with the seed
 * and kept in the order of the source. The variants that differ on none are given as equivalent.
 *
 * @param {Array<Object>} program
 * @param {Array<{min: number, max: number}>} inputs
 * @param {number} count
 * @param {number} seed
 * @returns {{mutants: Array<Object>, equivalent: Array<Object>}} items as variants()
 */
export const analyse = (program, inputs, count, seed) => {
    const tries = probes(program, inputs, seed);
    const expected = tries.map((args) => run(program, args));
    const alive = [];
    const equivalent = [];
    variants(program).forEach((mutant) => {
        const differs = tries.some((args, i) => run(mutant.program, args) !== expected[i]);
        (differs ? alive : equivalent).push(mutant);
    });
    const order = alive.map((mutant, i) => i);
    const prng = createPrng(seed);
    for (let i = order.length - 1; i > 0; i--) {
        const j = prng.between(0, i);
        [order[i], order[j]] = [order[j], order[i]];
    }
    return {mutants: order.slice(0, count).sort((a, b) => a - b).map((i) => alive[i]), equivalent};
};

/**
 * The mutants of analyse().
 *
 * @param {Array<Object>} program
 * @param {Array<{min: number, max: number}>} inputs
 * @param {number} count
 * @param {number} seed
 * @returns {Array<Object>} as variants()
 */
export const mutants = (program, inputs, count, seed) => analyse(program, inputs, count, seed).mutants;
