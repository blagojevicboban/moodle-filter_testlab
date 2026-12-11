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
 * Coverage of JavaScript files in the mini test framework.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {grade} from './harness.mjs';

// The coverage of a run of the tests over one source file.
const measure = (source, tests) => {
    const files = {'src/a.js': source, 'tests/a.test.js': tests};
    const result = grade('jest_suite', {schema: 'testlab-v1', module: 'jest', files, task: {forbid: []}});
    assert.deepEqual(result.report.errors, []);
    assert.equal(result.report.failed, 0, JSON.stringify(result.report.tests));
    return result.report.coverage[0];
};

test('statements, branches and the lines that were missed', () => {
    const source = [
        'export function size(x) {',
        '    if (x > 10)',
        "        return 'big';",
        '    else if (x < 0) {',
        "        return 'negative';",
        '    }',
        "    return x === 0 ? 'zero' : 'small';",
        '}',
    ].join('\n');
    const found = measure(source, "import {size} from '../src/a';\ntest('t', () => expect(size(20)).toBe('big'));");
    assert.deepEqual(found, {file: 'src/a.js', statements: [2, 5], branches: [1, 6], lines: [2, 4, 5, 7]});
});

test('operands, cases, loops and arrow bodies', () => {
    const source = [
        'export const pick = (a, b) => a || b || 0',
        'export const word = (n) => {',
        '    let text = ""',
        '    for (let i = 0; i < n; i++) text += "x"',
        '    switch (n) {',
        '        case 0:',
        "        case 1: return 'one'",
        '        default: return text',
        '    }',
        '}',
        'export const obj = () => ({a: 1})',
    ].join('\n');
    const found = measure(source, "import {pick, word, obj} from '../src/a';\n"
        + "test('t', () => { expect(pick(1, 2)).toBe(1); expect(word(0)).toBe('one'); expect(obj()).toEqual({a: 1}); });");
    // Of pick only a ran, of the cases the first two.
    assert.deepEqual(found.branches, [3, 6]);
    assert.deepEqual(found.lines, [1, 4, 8]);
});

test('counting does not change what the code does', () => {
    const source = [
        "'use strict'",
        'class Base { constructor(v) { this.v = v } }',
        'export class Child extends Base {',
        '    #count = 0',
        '    constructor(v) { super(v || 1) }',
        '    get twice() { return this.v * 2 }',
        '    async later() { return await (this.v && this.twice) }',
        '}',
        'export function name() { const f = null || function () {}; return typeof f }',
        'export default function (list) {',
        '    let total = 0',
        '    outer: for (const x of list)',
        '        if (x) total += x; else continue outer',
        '    do total++; while (total < 3)',
        '    return total',
        '    ;[1].forEach(() => total)',
        '}',
    ].join('\n');
    measure(source, "import sum, {Child, name} from '../src/a';\n"
        + "test('t', async () => { expect(new Child(0).v).toBe(1); expect(await new Child(2).later()).toBe(4);\n"
        + "    expect(name()).toBe('function'); expect(sum([0, 5])).toBe(6); });");
});

test('a test file cannot count for the code', () => {
    const files = {'src/a.js': 'export const f = (x) => (x ? 1 : 2);', 'tests/a.test.js':
        "test('t', () => expect(typeof __testlab_c).toBe('undefined'));"};
    const result = grade('jest_suite', {schema: 'testlab-v1', module: 'jest', files});
    assert.equal(result.report.failed, 0);
    assert.deepEqual(result.report.coverage[0].statements, [0, 2]);
});

test('a suite below the branch coverage of the task gets no mark', () => {
    const config = {
        schema: 'testlab-v1',
        module: 'jest',
        files: {'src/a.js': 'export const sign = (x) => (x < 0 ? -1 : x > 0 ? 1 : 0);', 'tests/a.test.js': ''},
        task: {mutants: [{file: 'src/a.js', find: 'x < 0', replace: 'x <= 0'}], minBranchCoverage: 75},
        constraints: {editable: ['tests/a.test.js']},
    };
    const suite = (...values) => grade('jest_suite', config, {'tests/a.test.js': "import {sign} from '../src/a';\n"
        + values.map((v) => `test('${v}', () => expect(sign(${v})).toBe(${Math.sign(v)}));`).join('\n')});
    const low = suite(0);
    assert.deepEqual([low.reason, low.fraction], ['coverage', 0]);
    const full = suite(0, 5);
    assert.deepEqual([full.reason, full.fraction], ['', 1]);
});
