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
 * Writes design-vectors.json: TL programs with their outcomes, mutants and graded responses, which the JavaScript and
 * the PHP engine must both give.
 *
 * Run: node --import ./tests/register.mjs tests/fixtures/make-design-vectors.mjs
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {writeFileSync} from 'node:fs';
import {parse, run} from '../../amd/src/engine/tl.js';
import {mutants} from '../../amd/src/engine/mutate.js';
import {grade} from '../../amd/src/engine/design.js';
import {parseBool} from '../../amd/src/engine/bool.js';
import {analyse} from '../../amd/src/engine/coverage.js';
import {PRESETS} from '../../amd/src/presets.js';

const programs = [];
const add = (name, source, ...args) => {
    const {program, error} = parse(source);
    programs.push({name, source, error, runs: program ? args.map((a) => ({args: a, outcome: run(program, a)})) : []});
};
const fn = (body, params = 'x') => `fn f(${params}) { ${body} }`;

add('precedence', fn('return 2 + 3 * x - 10 / 3 % 2;'), [4], [-4]);
add('wrap around', fn('return x * x + 2147483647;'), [65536], [46341]);
add('division', fn('return -7 / x + -7 % x;'), [2], [-2], [0]);
add('smallest by -1', fn('let m = -2147483647 - 1; return m / x + m % x + -m;'), [-1]);
add('logic is short', fn('if (x != 0 && 10 / x > 1 || x == -1) { return 1; } return !x;'), [0], [3], [20], [-1]);
add('else if', fn('if (x < 0) { return -1; } else if (x == 0) { return 0; } else { return 1; }'), [-5], [0], [5]);
add('loop and arrays', fn('let a = [3, 1, x]; let b = a; a[0] = 9; let s = 0; let i = 0;'
    + ' while (i < len(a)) { s = s + a[i] * 10 + b[i]; i = i + 1; } return s;'), [7]);
add('a returned array', fn('return [x, x + 1];'), [5]);
add('an empty array', fn('return [];'), [0]);
add('recursion', 'fn fact(n) { if (n <= 1) { return 1; } return n * fact(n - 1); }', [5], [13], [60]);
add('endless loop', fn('while (1) { x = x + 1; } return x;'), [0]);
add('index', fn('let a = [1]; return a[x];'), [-1], [1], [0]);
add('write outside', fn('let a = [1]; a[x] = 2; return a[0];'), [3]);
add('type', fn('let a = [1]; return a + x;'), [1]);
add('type of len', fn('return len(x);'), [1]);
add('unknown name', fn('return y;'), [1]);
add('set before let', fn('y = 1; return y;'), [1]);
add('no return', fn('if (x > 0) { return 1; }'), [0], [1]);
add('comment', '// doubles\nfn f(x) { return x * 2; } // done', [21]);
add('too few arguments of a run', fn('return x;', 'x, y'), [1]);
add('syntax', 'fn f(x) {\n return x\n}');
add('character', 'fn f(x) { return x @ 1; }');
add('non-ascii', 'fn f(x) { return š; }');
add('large number', fn('return 2147483648;'));
add('keyword as name', fn('let len = 1; return len;'));
add('unknown function', fn('return g(x);'));
add('wrong number of arguments', 'fn f(x) { return g(); } fn g(y) { return y; }');
add('duplicate function', 'fn f(x) { return 1; } fn f(y) { return y; }');
add('duplicate parameter', fn('return x;', 'x, x'));
add('empty', '  ');
add('deep nesting', fn(`return ${'('.repeat(200)}x${')'.repeat(200)};`));
add('long chain', fn(`return x${' + 1'.repeat(150)};`));

// What every criterion asks to cover, and what some runs cover.
const coverage = programs.filter((one) => !one.error).concat([
    {name: 'decisions', source: 'fn f(x, y) {\n if (x > 0 && !(y == 1) || x == -5) {\n  return g(y);\n }\n'
        + ' while (y > 0) {\n  y = y - 1;\n  if (y == 2) { return y; }\n }\n return -x;\n}\n'
        + 'fn g(z) { let a = [z, len([1])]; a[0] = a[1] + (z - (z - 1)) * 2; return a[0]; }',
    runs: [[1, 0], [1, 1], [-5, 0], [0, 1], [0, 3], [0, 4], [2, 1]].map((args) => ({args}))},
    {name: 'too many paths', source: `fn f(x) { ${'if (x > 1) { x = x - 1; } '.repeat(7)}return x; }`,
        runs: [{args: [9]}]},
]).map(({name, source, runs}) => {
    const {program, items} = analyse(parse(source).program);
    return {
        name,
        source,
        items,
        runs: runs.map(({args}) => {
            const hits = new Set();
            const outcome = run(program, args, hits);
            return {args, outcome, hits: [...hits].sort()};
        }),
    };
});

const bools = ['c1', 'c1 and c2 or not c3', 'NOT (C1 || c2) && !c3', 'not not c2', '', 'c4', 'c1 c2', '(c1', 'c1)',
    'c1 and', 'yes', 'c1 + c2'].map((text) => ({text, count: 3, tree: parseBool(text, 3)}));

PRESETS.filter((preset) => preset.module === 'coverage').forEach((preset) => {
    const {program, items} = analyse(parse(preset.program).program);
    coverage.push({name: preset.preset, source: preset.program, items, runs: [[1, 1, 0], [0, 0, 0]].map((row) => {
        const args = row.slice(0, preset.inputs.length);
        const hits = new Set();
        const outcome = run(program, args, hits);
        return {args, outcome, hits: [...hits].sort()};
    })});
});

const mutations = PRESETS.filter((preset) => preset.module === 'design' && preset.program).map((preset) => {
    const {program} = parse(preset.program);
    const made = mutants(program, preset.inputs, preset.task.mutants || 12, preset.meta.seed);
    return {
        name: preset.preset,
        source: preset.program,
        inputs: preset.inputs,
        count: preset.task.mutants || 12,
        seed: preset.meta.seed,
        mutants: made.map(({line, kind, from, to}) => ({line, kind, from, to})),
    };
});

const grades = [];
const graded = (name, preset, response) => {
    const config = PRESETS.find((one) => one.preset === preset);
    grades.push({name, config, response, result: grade(config, response)});
};
const test = (expect, ...args) => ({in: args, expect});

graded('nothing', 'design-discount', {});
graded('boundaries of the discount', 'design-discount', {tests: [test(850, 1000, 30), test(999, 999, 30),
    test(900, 1000, 17), test(1000, 1000.0, 18), test(0, 0, 0)]});
graded('wrong, invalid and extra tests', 'design-discount', {tests: [test(1, 1000, 30), test(850, 1000, 200),
    test('850', 1000, 30), test('error', 1000, 30), {in: [1]}, 5, null, test(0, 0, 0), test(0, 0, 1), test(0, 0, 2),
    test(0, 0, 3), test(0, 0, 4), test(0, 0, 5), test(0, 0, 6), test(0, 0, 7), test(850, 1000, 30)]});
graded('all classes and boundaries', 'design-bva', {starts: {age: [7, 19, 65]}, tests: [test(0, 0), test(0, 6),
    test(150, 7), test(150, 18), test(300, 19), test(300, 64), test(200, 65), test(200, 120)]});
graded('some classes, a wrong one', 'design-bva', {starts: {age: [7, 18, 18, 65, 100, 'x']},
    tests: [test(0, 6), test(150, 7), test(1, 18), test(200, 65)]});
graded('hidden program', 'design-find', {tests: [test(0, 3000, 10), test(200, 2999, 5), test(230, 100, 6),
    test(230, 3000, 11)]});
graded('full table', 'design-table', {rules: [{when: 'YY-', then: [0, 1, 2]}, {when: 'YN-', then: [0]},
    {when: 'NYY', then: [0, 1]}, {when: 'NYN', then: [1]}, {when: 'NNY', then: [0]}, {when: 'NNN', then: []}]});
graded('contradiction, gaps and too many rules', 'design-table', {rules: [{when: 'Y--', then: [0]},
    {when: 'YY-', then: [1]}, {when: 'N-Y', then: [0]}, {when: 'bad', then: []}, {when: 'NNN'},
    {when: 'NYN', then: [1]}, {when: 'NNN', then: []}]});
graded('graph', 'design-graph', {effects: ['c2 and c1 and not c3', 'not c1 or not c2', 'C3']});
graded('graph with errors', 'design-graph', {effects: ['c1', '(c1', null]});
graded('pairs', 'design-pairwise', {rows: [[0, 0, 0, 0], [0, 1, 1, 1], [0, 2, 0, 1], [1, 0, 1, 1], [1, 1, 0, 0],
    [1, 2, 1, 0], [2, 0, 0, 1], [2, 1, 1, 0], [2, 2, 0, 0]]});
graded('few rows, invalid and extra', 'design-pairwise', {rows: [[0, 0, 0, 0], [3, 0, 0, 0], [0, 0], 'x',
    ...Array(11).fill([1, 1, 1, 1])]});

const covering = (...rows) => ({tests: rows.map((args) => ({'in': args}))});
graded('nothing covered', 'coverage-branches', {});
graded('all branches, an invalid and an extra test', 'coverage-branches', {tests: [{'in': [90, 0]}, {'in': [101, 0]}, {'in': [0, 21]},
    {'in': [75, 0]}, {'in': [10, 0]}, {'in': [1, 1]}]});
graded('some conditions', 'coverage-conditions', covering([17, 0, 0], [18, 600, 0]));
graded('some paths', 'coverage-paths', covering([1000, 1], [5000, 0]));
graded('some pairs', 'coverage-defuse', covering([0, 0], [100, 100]));
graded('all pairs', 'coverage-defuse', covering([0, 0], [100, 100], [200, 100], [100, 0]));

writeFileSync(new URL('./design-vectors.json', import.meta.url),
    JSON.stringify({programs, coverage, bools, mutations, grades}, null, 1) + '\n');
process.stdout.write(`${programs.length} programs, ${mutations.length} mutations, ${grades.length} grades\n`);
grades.forEach((g) => process.stdout.write(`${g.name}: ${g.result.fraction}\n`));
