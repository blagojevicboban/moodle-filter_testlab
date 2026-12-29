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
 * Coverage of TL programs: the items of every criterion, what runs cover, the graph and the grade.
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {parse, run} from '../../amd/src/engine/tl.js';
import {analyse, unparse, MAX_PATHS} from '../../amd/src/engine/coverage.js';
import {graphs} from '../../amd/src/engine/cfg.js';
import {grade} from '../../amd/src/engine/design.js';
import {PRESETS} from '../../amd/src/presets.js';

const of = (source) => analyse(parse(source).program);
const covered = (found, criterion, ...inputs) => {
    const hits = new Set();
    inputs.forEach((args) => run(found.program, args, hits));
    return found.items[criterion].filter((item) => hits.has(item.key)).length;
};

test('statements, branches and conditions', () => {
    const found = of('fn f(x, y) { if (x > 0 && !(y == 1)) { return 1; } return 0; }');
    assert.deepEqual(found.items.conditions.map((item) => `${item.text} ${item.value}`),
        ['x > 0 true', 'x > 0 false', 'y == 1 true', 'y == 1 false']);
    assert.equal(found.items.statements.length, 3);
    assert.equal(covered(found, 'statements', [1, 0]), 2);
    assert.equal(covered(found, 'branches', [1, 0]), 1);
    assert.equal(covered(found, 'branches', [1, 0], [0, 0]), 2);
    // The second condition is not evaluated when the first one is false.
    assert.equal(covered(found, 'conditions', [0, 1]), 1);
    assert.equal(covered(found, 'conditions', [1, 0], [0, 0], [1, 1]), 4);
});

test('paths run a loop at most once', () => {
    const found = of('fn f(n) { let i = 0; while (i < n) { i = i + 1; } if (n > 5) { return 1; } return i; }');
    assert.equal(found.items.paths.length, 4);
    assert.equal(covered(found, 'paths', [0]), 1);
    assert.equal(covered(found, 'paths', [1]), 1);
    assert.equal(covered(found, 'paths', [3]), 0);
    // A run that stops with an error follows no path.
    assert.equal(covered(of('fn f(x) { return 1 / x; }'), 'paths', [0]), 0);
});

test('paths of the function under test only', () => {
    const found = of('fn f(x) { return g(x); } fn g(y) { if (y > 0) { return y; } return 0; }');
    assert.equal(found.items.paths.length, 1);
    assert.equal(covered(found, 'paths', [1]), 1);
});

test('too many paths are not measured', () => {
    const ifs = 'if (x > 1) { x = x - 1; } '.repeat(Math.log2(MAX_PATHS) + 1);
    assert.equal(of(`fn f(x) { ${ifs}return x; }`).items.paths, null);
});

test('definition-use pairs', () => {
    const found = of('fn f(x) {\n let s = 0;\n while (x > 0) {\n  s = s + x;\n  x = x - 1;\n }\n return s;\n}');
    assert.deepEqual(found.items.defuse.map((item) => `${item.name} ${item.def}-${item.use}`), [
        'x 1-3', 'x 1-4', 'x 1-5', 's 2-4', 's 2-7', 's 4-4', 's 4-7', 'x 5-3', 'x 5-4', 'x 5-5',
    ]);
    assert.equal(covered(found, 'defuse', [0]), 2);
    assert.equal(covered(found, 'defuse', [0], [2]), 10);
});

test('conditions are printed as written', () => {
    const text = (expression) => unparse(parse(`fn f(a, b) { return ${expression}; }`).program[0].body[0].value);
    ['a - (b - 1)', '(a + b) * 2', '-a + !(b < 1)', 'len([a, b]) == f(a, b)', 'a[b + 1]'].forEach((expression) => {
        assert.equal(text(expression), expression);
    });
});

test('the graph of a loop with a branch', () => {
    const [graph] = graphs(of('fn f(n) { while (n > 0) { if (n > 5) { return n; } n = n - 1; } return 0; }').program);
    assert.deepEqual(graph.nodes.map((node) => node.type), ['start', 'decision', 'decision', 'plain', 'plain', 'plain', 'end']);
    assert.deepEqual(graph.nodes.slice(1, -1).map((node) => node.text),
        ['while (n > 0)', 'if (n > 5)', 'return n', 'n = n - 1', 'return 0']);
    assert.deepEqual(graph.edges.map(({from, to, value}) => [from, to, value]), [
        [0, 1, null], [1, 2, true], [2, 3, true], [2, 4, false], [4, 1, null], [1, 5, false], [3, 6, null], [5, 6, null],
    ]);
});

test('every coverage exercise that comes with the plugin can be solved', () => {
    const solutions = {
        'coverage-branches': [[0, 21], [90, 0], [75, 0], [10, 0]],
        'coverage-conditions': [[17, 0, 0], [18, 600, 0], [18, 0, 0], [18, 0, 5]],
        'coverage-paths': [[1000, 1], [1000, 0], [5000, 1], [5000, 0]],
        'coverage-defuse': [[0, 0], [100, 100], [200, 100], [100, 0]],
        'coverage-mcdc': [[25, 4000, 500], [17, 4000, 500], [25, 2000, 500], [25, 4000, 2000]],
    };
    const presets = PRESETS.filter((preset) => preset.module === 'coverage');
    assert.deepEqual(presets.map((preset) => preset.preset), Object.keys(solutions));
    for (const preset of presets) {
        const result = grade(preset, {tests: solutions[preset.preset].map((args) => ({'in': args}))});
        assert.deepEqual(result.missing, [], preset.preset);
        assert.equal(result.fraction, 1, preset.preset);
    }
    // Two tests that flip all three conditions at once do NOT satisfy MC/DC for all conditions.
    const mcdc = PRESETS.find((preset) => preset.preset === 'coverage-mcdc');
    const weak = grade(mcdc, {tests: [{'in': [25, 4000, 500]}, {'in': [17, 2000, 2000]}]});
    assert.ok(weak.fraction < 1);
});

test('the mark is the share of what is needed', () => {
    const preset = PRESETS.find((one) => one.preset === 'coverage-branches');
    const config = {...preset, task: {criterion: 'branches', target: 50, maxTests: 1}};
    const result = grade(config, {tests: [{'in': [90, 0]}, {'in': [0, 21]}]});
    assert.deepEqual([result.covered, result.total, result.needed, result.fraction], [2, 6, 3, 2 / 3]);
    // Test cases over the limit and invalid ones cover nothing.
    assert.deepEqual(result.tests.map((one) => one.status), ['ok', 'extra']);
});

test('repeated evaluations of a decision are kept once, so a long loop is graded quickly', () => {
    const config = {module: 'coverage', inputs: [{name: 'n', type: 'int', min: 0, max: 5000}],
        program: 'fn f(n) {\n    let i = 0;\n    while (i < n) {\n        i = i + 1;\n        if (i < 0) {\n'
            + '            return 1;\n        }\n    }\n    return i;\n}', task: {criterion: 'mcdc'}};
    const evals = new Map();
    run(analyse(parse(config.program).program).program, [1000], new Set(), evals);
    assert.equal(evals.size, 3);
    const result = grade(config, {tests: Array.from({length: 50}, (unused, i) => ({'in': [900 + i]}))});
    assert.equal(result.covered, 1);
});
