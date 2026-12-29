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
 * The mark of a test design: equivalence classes and boundary values, decision tables and cause-effect graphs, pairs of
 * values, and tests that kill mutants (docs/SEMANTICS.md, section 8). The PHP twin is
 * qtype_testlab\local\engine\design.
 *
 * @module     filter_testlab/engine/design
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import {parse, run} from './tl';
import {analyse as mutate} from './mutate';
import {analyse as cover, CRITERIA, mcdcHits} from './coverage';
import {parseBool, evalBool} from './bool';

/** Most test cases, rules or rows of a response that are read. */
export const MAX_ROWS = 200;

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const list = (value) => (Array.isArray(value) ? value.slice(0, MAX_ROWS) : []);
const isInt = (value, min = -2147483648, max = 2147483647) => Number.isInteger(value) && value >= min && value <= max;

/**
 * Whether an expected value written by the student is the outcome of the program.
 *
 * @param {*} expect an integer, a list of integers or 'error'
 * @param {string} outcome of run()
 * @returns {boolean}
 */
const isExpected = (expect, outcome) => {
    if (outcome.startsWith('error:')) {
        return expect === 'error';
    }
    const valid = isInt(expect) || (Array.isArray(expect) && expect.every((item) => isInt(item)));
    return valid && JSON.stringify(expect) === outcome;
};

/**
 * Check every test case of a response.
 *
 * @param {Object} config
 * @param {Array<Object>|null} program
 * @param {*} tests list of {in, expect}
 * @param {number} max tests that count
 * @returns {Array<{args: number[], status: string, actual: string|null}>} status ok, wrong, invalid or extra
 */
export const checkTests = (config, program, tests, max) => {
    let counted = 0;
    return list(tests).map((test) => {
        const args = isObject(test) && Array.isArray(test.in) ? test.in : [];
        const valid = args.length === config.inputs.length
            && args.every((value, i) => isInt(value, config.inputs[i].min, config.inputs[i].max));
        if (!valid) {
            return {args, status: 'invalid', actual: null};
        }
        if (counted >= max) {
            return {args, status: 'extra', actual: null};
        }
        counted++;
        const actual = program ? run(program, args) : null;
        // For coverage only the inputs matter.
        const status = actual === null || config.module === 'coverage' || isExpected(test.expect, actual) ? 'ok' : 'wrong';
        return {args, status, actual};
    });
};

/**
 * Tests that must kill mutants of the program.
 *
 * @param {Object} config
 * @param {Object} response
 * @returns {Object}
 */
const gradeMutation = (config, response) => {
    const {program} = parse(config.program);
    const task = config.task || {};
    const tests = checkTests(config, program, response.tests, task.maxTests || MAX_ROWS);
    const good = tests.filter((test) => test.status === 'ok');
    const {mutants: made, equivalent} = mutate(program, config.inputs, task.mutants || 10,
        (config.meta && config.meta.seed) || 0);
    const describe = ({line, kind, from, to}) => ({line, kind, from, to});
    const killedlist = made.map((mutant) => good.some((test) => run(mutant.program, test.args) !== test.actual));
    const killed = killedlist.filter(Boolean).length;
    const needed = Math.min(task.killAtLeast || made.length, made.length);
    return {
        fraction: needed ? Math.min(killed, needed) / needed : 0,
        tests,
        killed,
        needed,
        killedlist,
        mutants: made.map(describe),
        equivalent: equivalent.map(describe),
    };
};

/**
 * Test cases that must cover the program.
 *
 * @param {Object} config
 * @param {Object} response
 * @returns {Object} with the share of every criterion in summary and what the task still misses
 */
const gradeCoverage = (config, response) => {
    const {criterion, target = 100, maxTests} = config.task;
    const {program, items} = cover(parse(config.program).program);
    const tests = checkTests(config, null, response.tests, maxTests || MAX_ROWS);
    const hits = new Set();
    const evals = new Map();
    tests.filter((test) => test.status === 'ok').forEach((test) => {
        test.actual = run(program, test.args, hits, evals);
    });
    mcdcHits(items.mcdc, [...evals.values()]).forEach((key) => hits.add(key));
    const count = (name) => items[name].filter((item) => hits.has(item.key)).length;
    const total = items[criterion].length;
    const covered = count(criterion);
    const needed = Math.floor((total * target + 99) / 100);
    return {
        fraction: needed ? Math.min(covered, needed) / needed : 0,
        tests,
        criterion,
        covered,
        total,
        needed,
        summary: CRITERIA.filter((name) => items[name] && items[name].length)
            .map((name) => ({criterion: name, covered: count(name), total: items[name].length})),
        missing: items[criterion].filter((item) => !hits.has(item.key)),
        hits: [...hits].sort(),
    };
};

/**
 * The boundary values of an input: the first and the last number of every class.
 *
 * @param {{min: number, max: number}} input
 * @param {number[]} starts the first numbers of the classes after the first one
 * @returns {number[]}
 */
export const boundaries = (input, starts) => {
    const points = [input.min];
    starts.forEach((start) => points.push(start - 1, start));
    points.push(input.max);
    return [...new Set(points)];
};

/**
 * Equivalence classes the student found and the boundary values the tests use.
 *
 * @param {Object} config
 * @param {Object} response
 * @returns {Object}
 */
const gradeBva = (config, response) => {
    const program = config.program ? parse(config.program).program : null;
    const tests = checkTests(config, program, response.tests, config.task.maxTests || MAX_ROWS);
    const starts = isObject(response.starts) ? response.starts : {};
    let got = 0;
    let all = 0;
    const inputs = [];
    config.inputs.forEach((input, i) => {
        if (!Object.prototype.hasOwnProperty.call(config.task.partitions, input.name)) {
            return;
        }
        const expected = config.task.partitions[input.name];
        const given = [...new Set(list(starts[input.name]).filter((v) => isInt(v)))];
        const found = expected.filter((start) => given.includes(start)).length;
        const points = boundaries(input, expected);
        const used = points.filter((point) => tests.some((test) => test.status === 'ok' && test.args[i] === point)).length;
        got += found + used;
        // A class start that is not one counts against the mark.
        all += Math.max(expected.length, given.length) + points.length;
        inputs.push({name: input.name, found, classes: expected.length, extra: given.length - found, used,
            points: points.length});
    });
    return {fraction: all ? got / all : 0, tests, inputs};
};

/**
 * Every combination of the conditions that can happen, the first one all true.
 *
 * @param {number} count
 * @param {Array|null} impossible expression
 * @returns {boolean[][]}
 */
export const combinations = (count, impossible) => {
    const rows = [];
    for (let n = 0; n < 2 ** count; n++) {
        const row = Array.from({length: count}, (unused, i) => Math.floor(n / 2 ** (count - 1 - i)) % 2 === 0);
        if (!impossible || !evalBool(impossible, row)) {
            rows.push(row);
        }
    }
    return rows;
};

/**
 * A decision table (rules) or a cause-effect graph (an expression for every effect).
 *
 * @param {Object} config
 * @param {Object} response
 * @returns {Object}
 */
const gradeTable = (config, response) => {
    const {conditions, actions, impossible, form = 'table', maxRules} = config.task;
    const count = conditions.length;
    const rows = combinations(count, impossible ? parseBool(impossible, count) : null);
    const expected = actions.map((action) => parseBool(action.when, count));
    if (form === 'graph') {
        const effects = list(response.effects);
        const right = expected.map((tree, i) => {
            const own = parseBool(effects[i], count);
            return !!own && rows.every((row) => evalBool(own, row) === evalBool(tree, row));
        });
        return {fraction: right.filter(Boolean).length / actions.length, effects: right};
    }
    const rules = list(response.rules).slice(0, maxRules || 2 ** count).filter((rule) => isObject(rule)
        && typeof rule.when === 'string' && rule.when.length === count && /^[YN-]*$/.test(rule.when)
        && Array.isArray(rule.then));
    let right = 0;
    const wrong = [];
    rows.forEach((row) => {
        const matching = rules.filter((rule) => row.every((value, i) => rule.when[i] === '-'
            || (rule.when[i] === 'Y') === value));
        const correct = matching.length > 0 && matching.every((rule) => expected.every((tree, i) => (
            evalBool(tree, row) === rule.then.includes(i))));
        if (correct) {
            right++;
        } else {
            wrong.push({row: row.map((value) => (value ? 'Y' : 'N')).join(''), missing: !matching.length});
        }
    });
    return {fraction: rows.length ? right / rows.length : 0, right, total: rows.length, wrong};
};

/**
 * Rows that together use every pair of values of every two parameters.
 *
 * @param {Object} config
 * @param {Object} response
 * @returns {Object}
 */
const gradePairwise = (config, response) => {
    const {parameters, maxCases} = config.task;
    const valid = list(response.rows).filter((row) => Array.isArray(row) && row.length === parameters.length
        && row.every((value, i) => isInt(value, 0, parameters[i].values.length - 1)));
    const rows = valid.slice(0, maxCases);
    const pairs = parameters.flatMap((first, a) => parameters.slice(a + 1).flatMap((second, i) => (
        first.values.flatMap((unused, x) => second.values.map((other, y) => [a, x, a + 1 + i, y])))));
    const missing = pairs.filter(([a, x, b, y]) => !rows.some((row) => row[a] === x && row[b] === y));
    const total = pairs.length;
    const covered = total - missing.length;
    return {fraction: total ? covered / total : 0, covered, total, missing, extra: valid.length - rows.length};
};

const GRADERS = {
    'mutation_kill': gradeMutation, bva: gradeBva, table: gradeTable, pairwise: gradePairwise, coverage: gradeCoverage,
};

/**
 * The kind of a scenario of the modules design and coverage.
 *
 * @param {Object} config
 * @returns {string} mutation_kill, bva, table, pairwise or coverage
 */
export const kindOf = (config) => (config.module === 'coverage' ? 'coverage'
    : (config.task && config.task.kind) || 'mutation_kill');

/**
 * Grade a response to a valid scenario of the module design or coverage.
 *
 * @param {Object} config
 * @param {*} response
 * @returns {Object} with fraction from 0 to 1, the kind and what the report needs
 */
export const grade = (config, response) => {
    const kind = kindOf(config);
    return {kind, ...GRADERS[kind](config, isObject(response) ? response : {})};
};
