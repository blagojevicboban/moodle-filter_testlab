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
 * Writes schema-vectors.json: serialized scenarios and the error codes both validators must report.
 *
 * Run: node tests/fixtures/make-schema-vectors.mjs
 *
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {writeFileSync} from 'node:fs';

const input = {name: 'x', type: 'int', min: 0, max: 10};
const design = {schema: 'testlab-v1', module: 'design', program: 'fn f(x) { return x; }', inputs: [input]};
const task = {kind: 'mutation_kill', mutants: 6, maxTests: 8, killAtLeast: 5};
const files = {'src/cart.js': 'x', 'tests/cart.test.js': ''};
const jest = {schema: 'testlab-v1', module: 'jest', files};
const doc = {schema: 'testlab-v1', module: 'document'};
const cases = [];
const raw = (name, text, errors) => cases.push({name, raw: text, errors});
const add = (name, config, errors) => raw(name, JSON.stringify(config), errors);
const nest = (levels) => '['.repeat(levels) + ']'.repeat(levels);
const head = '{"schema":"testlab-v1","module":"document","task":{"kind":"pyramid","fields":[{"id":"n","label":"N","type":"number","answer":3}]}';
const num = {id: 'n', label: 'N', type: 'number', answer: 3};
const pick = {id: 'p', label: 'P', type: 'select', options: ['a', 'b'], answer: 1};
// The plain scenario the cases about the whole format start from: a document with a task that is right.
const load = {...doc, task: {kind: 'pyramid', fields: [num]}};
const plan = (fields, extra = {}) => ({...doc, task: {kind: 'test_plan', fields, ...extra}});

add('minimal design', design, []);
add('every field of design', {...design, preset: 'design-discount', meta: {title: 'Popust na račun', seed: 11}, task}, []);
add('minimal jest', jest, []);
add('jest with constraints', {...jest, task: {mutants: []}, constraints: {editable: ['tests/cart.test.js'], timeoutMs: 2000}}, []);
const mutant = {file: 'src/cart.js', find: 'x', replace: 'y'};
const whole = {file: 'src/cart.js', content: 'z'};
add('every field of jest', {...jest, task: {mutants: [mutant, whole], equivalent: [whole], killAtLeast: 2,
    forbid: ['only', 'skip'], hidden: ['tests/cart.test.js']}}, []);
add('a spec file', {...jest, files: {'src/a.js': '', 'tests/a.spec.js': ''}}, []);
add('no file that is run as a test', {...jest, files: {'src/a.js': '', 'tests/helper.js': ''}}, ['files']);
const badTask = (name, task) => add(name, {...jest, task}, ['task']);
badTask('unknown key of the jest task', {mutants: [mutant], grade: 1});
badTask('mutants is an object', {mutants: {0: mutant}});
badTask('too many mutants', {mutants: Array(21).fill(mutant)});
badTask('mutant of a test file', {mutants: [{...mutant, file: 'tests/cart.test.js'}]});
badTask('mutant of a missing file', {mutants: [{...mutant, file: 'src/none.js'}]});
badTask('mutant with an empty find', {mutants: [{...mutant, find: ''}]});
badTask('mutant without replace', {mutants: [{file: 'src/cart.js', find: 'x'}]});
badTask('mutant with content and find', {mutants: [{...whole, find: 'x'}]});
badTask('equivalent that is text', {equivalent: ['x']});
badTask('kills without mutants', {killAtLeast: 1});
badTask('more kills than jest mutants', {mutants: [mutant], killAtLeast: 2});
badTask('unknown forbidden word', {forbid: ['todo']});
badTask('hidden source file', {hidden: ['src/cart.js']});
badTask('hidden missing file', {hidden: ['tests/none.test.js']});
// The module document: a task with fields.
add('minimal document', {...doc, task: {kind: 'pyramid', fields: [num]}}, []);
add('every field of document', {...doc, preset: 'doc-testcase', meta: {title: 'x'}, task: {kind: 'test_plan', spec: 'Write it.', fields: [
    {id: 't', label: 'T', type: 'text', hint: 'h', min: 5, any: [['a', 'b'], ['c']], forbid: ['x']},
    {id: 's', label: 'S', type: 'steps', min: 3, max: 5, any: [['a']], forbid: ['x'], vague: ['ok']}, num, pick]}}, []);
add('document without a task', doc, ['task']);
add('document with a task that is a list', {...doc, task: []}, ['task']);
add('document with a free key', {...doc, task: {kind: 'pyramid', fields: [num], grade: 1}}, ['task']);
add('document of an unknown kind', {...doc, task: {kind: 'poster', fields: [num]}}, ['task']);
add('document without fields', {...doc, task: {kind: 'pyramid', fields: []}}, ['task']);
add('document with 17 fields', {...doc, task: {kind: 'pyramid', fields: Array.from({length: 17}, (v, i) => ({...num, id: `n${i}`}))}}, ['task']);
add('document with 16 fields', {...doc, task: {kind: 'pyramid', fields: Array.from({length: 16}, (v, i) => ({...num, id: `n${i}`}))}}, []);
add('document with the same id twice', {...doc, task: {kind: 'pyramid', fields: [num, num]}}, ['task']);
add('document with a bad id', {...doc, task: {kind: 'pyramid', fields: [{...num, id: 'N'}]}}, ['task']);
add('document with an unknown type', {...doc, task: {kind: 'pyramid', fields: [{...num, type: 'date'}]}}, ['task']);
add('number without an answer', {...doc, task: {kind: 'pyramid', fields: [{id: 'n', label: 'N', type: 'number'}]}}, ['task']);
add('number with the options of a choice', {...doc, task: {kind: 'pyramid', fields: [{...num, options: ['a', 'b']}]}}, ['task']);
add('number with a negative tolerance', {...doc, task: {kind: 'pyramid', fields: [{...num, tolerance: -1}]}}, ['task']);
add('select with one option', {...doc, task: {kind: 'cards', fields: [pick, {...pick, id: 'q', options: ['a']}]}}, ['task']);
add('select with an answer outside', {...doc, task: {kind: 'cards', fields: [pick, {...pick, id: 'q', answer: 2}]}}, ['task']);
add('cards of one choice', {...doc, task: {kind: 'cards', fields: [pick]}}, ['task']);
add('cards with a number', {...doc, task: {kind: 'cards', fields: [pick, num]}}, ['task']);
add('two cards', {...doc, task: {kind: 'cards', fields: [pick, {...pick, id: 'q'}]}}, []);
add('a plan without steps', plan([num]), ['task']);
add('steps with the maximum below the minimum', plan([{id: 's', label: 'S', type: 'steps', min: 5, max: 4}]), ['task']);
add('steps with a default minimum above the maximum', plan([{id: 's', label: 'S', type: 'steps', max: 1}]), ['task']);
add('steps with more than 30 as a maximum', plan([{id: 's', label: 'S', type: 'steps', max: 31}]), ['task']);
add('steps with an empty group of keywords', plan([{id: 's', label: 'S', type: 'steps', any: [[]]}]), ['task']);
add('text with an empty word', {...doc, task: {kind: 'bug_report', fields: [{id: 't', label: 'T', type: 'text', forbid: ['']}]}}, ['task']);
add('text with a minimum of zero', {...doc, task: {kind: 'bug_report', fields: [{id: 't', label: 'T', type: 'text', min: 0}]}}, ['task']);
add('a bug report without a text', {...doc, task: {kind: 'bug_report', fields: [num]}}, ['task']);
add('a document with a label that is too long', plan([{id: 's', label: 'S'.repeat(201), type: 'steps'}]), ['task']);
add('a document with a spec that is too long', plan([{id: 's', label: 'S', type: 'steps'}], {spec: 'x'.repeat(2001)}), ['task']);
add('a document with a program', {...doc, program: 'x', task: {kind: 'pyramid', fields: [num]}}, []);
add('a document with a bad constraint', {...doc, task: {kind: 'pyramid', fields: [num]}, constraints: 5}, ['constraints']);
raw('not JSON', '{', ['json']);
raw('empty text', '', ['json']);
raw('a list', '[]', ['not_object']);
raw('a number', '5', ['not_object']);
raw('null', 'null', ['not_object']);
add('wrong schema', {...load, schema: 'testlab-v2'}, ['schema']);
add('unknown module', {...load, module: 'network'}, ['module']);
add('empty object', {}, ['schema', 'module']);
add('unknown key', {...load, grading: {}}, ['unknown_key']);
add('bad preset', {...load, preset: 'Design Discount'}, ['preset']);
add('preset with a final newline', {...load, preset: 'design-discount\n'}, ['preset']);
add('meta is a list', {...load, meta: []}, ['meta']);
add('meta with an unknown key', {...load, meta: {author: 'x'}}, ['meta']);
add('title of 200 characters outside the BMP', {...load, meta: {title: '\u{1F600}'.repeat(200)}}, []);
add('title too long', {...load, meta: {title: 'č'.repeat(201)}}, ['title']);
add('title is a number', {...load, meta: {title: 1}}, ['title']);
add('largest seed', {...load, meta: {seed: 4294967295}}, []);
raw('seed written with a decimal point', `${head},"meta":{"seed":7.0}}`, []);
raw('seed with a fraction', `${head},"meta":{"seed":7.5}}`, ['seed']);
raw('infinite seed', `${head},"meta":{"seed":1e400}}`, ['seed']);
add('seed too large', {...load, meta: {seed: 4294967296}}, ['seed']);
add('seed is text', {...load, meta: {seed: '7'}}, ['seed']);
add('design without program and inputs', {schema: 'testlab-v1', module: 'design'}, ['program', 'inputs']);
add('empty program', {...design, program: ''}, ['program']);
add('program is a list', {...design, program: []}, ['program']);
add('program too long', {...design, program: 'x'.repeat(20001)}, ['program']);
add('no inputs', {...design, inputs: []}, ['inputs']);
add('too many inputs', {...design, inputs: [...Array(9).keys()].map((i) => ({...input, name: `x${i}`}))}, ['inputs']);
add('inputs is an object', {...design, inputs: {0: input}}, ['inputs']);
add('two inputs of one name', {...design, inputs: [input, input]}, ['inputs']);
add('bad input name', {...design, inputs: [{...input, name: 'X'}]}, ['inputs']);
add('input that is not an integer', {...design, inputs: [{...input, type: 'float'}]}, ['inputs']);
add('input range upside down', {...design, inputs: [{...input, min: 11}]}, ['inputs']);
add('input beyond 32 bits', {...design, inputs: [{...input, max: 2147483648}]}, ['inputs']);
add('unknown key of an input', {...design, inputs: [{...input, step: 1}]}, ['inputs']);
add('task of another kind', {...design, task: {...task, kind: 'coverage'}}, ['task']);
add('more kills than mutants', {...design, task: {...task, killAtLeast: 7}}, ['task']);
add('no kill needed', {...design, task: {...task, killAtLeast: 0}}, ['task']);
add('empty task', {...design, task: {}}, ['task']);
add('jest without files', {schema: 'testlab-v1', module: 'jest'}, ['files']);
add('files is a list', {...jest, files: []}, ['files']);
add('no files', {...jest, files: {}}, ['files']);
add('no test file', {...jest, files: {'src/a.js': ''}}, ['files']);
add('no source file', {...jest, files: {'tests/a.js': ''}}, ['files']);
add('path outside the folders', {...jest, files: {...files, 'src/../a.js': ''}}, ['files']);
add('path with a final newline', {...jest, files: {...files, 'src/a.js\n': ''}}, ['files']);
add('hidden file', {...jest, files: {...files, 'src/.a.js': ''}}, ['files']);
add('file that is not text', {...jest, files: {...files, 'src/a.js': 1}}, ['files']);
add('editable file that is not there', {...jest, constraints: {editable: ['tests/x.js']}}, ['constraints']);
add('time limit too long', {...jest, constraints: {timeoutMs: 10001}}, ['constraints']);
add('unknown constraint', {...jest, constraints: {network: true}}, ['constraints']);
add('wrong types of fields of other modules', {...load, program: 1, inputs: 'x', files: 1, task: [], constraints: 'x'},
    ['program', 'inputs', 'files', 'task', 'constraints']);
raw('nesting at the limit', `${head},"constraints":{"a":${nest(30)}}}`, []);
raw('nesting over the limit', `${head},"constraints":{"a":${nest(31)}}}`, ['too_deep']);
raw('nesting far over the limit', `${head},"constraints":{"a":${nest(600)}}}`, ['too_deep']);
raw('too large', `${head}}${' '.repeat(256 * 1024)}`, ['too_large']);

// Design: the kinds of task.
add('a program that does not parse', {...design, program: 'fn f(x) { return x }'}, ['program']);
add('parameters that are not the inputs', {...design, program: 'fn f(y) { return y; }'}, ['program']);
add('hidden mutants', {...design, task: {...task, hidden: true, spec: 'Returns its input.'}}, []);
add('hidden is not a boolean', {...design, task: {...task, hidden: 1}}, ['task']);
add('a long spec', {...design, task: {...task, spec: 'x'.repeat(2001)}}, ['task']);
add('an unknown kind', {...design, task: {kind: 'toString'}}, ['task']);
const bva = {kind: 'bva', partitions: {x: [3, 7]}, maxTests: 8};
const noProgram = {schema: 'testlab-v1', module: 'design', inputs: [input]};
add('boundary values without a program', {...noProgram, task: bva}, []);
add('boundary values without inputs', {schema: 'testlab-v1', module: 'design', task: bva}, ['inputs', 'task']);
const badBva = (name, partitions) => add(name, {...design, task: {...bva, partitions}}, ['task']);
badBva('no partitions', {});
badBva('partitions of an unknown input', {y: [3]});
badBva('a class that starts at the smallest value', {x: [0]});
badBva('a class that starts above the largest value', {x: [11]});
badBva('class starts out of order', {x: [7, 3]});
badBva('no class start', {x: []});
const table = {kind: 'table', conditions: ['a', 'b'], actions: [{name: 'go', when: 'c1 and not c2'}]};
const bare = {schema: 'testlab-v1', module: 'design'};
add('a decision table', {...bare, task: {...table, impossible: 'c1 and c2', form: 'graph', maxRules: 4}}, []);
const badTable = (name, change) => add(name, {...bare, task: {...table, ...change}}, ['task']);
badTable('a condition that is not there', {actions: [{name: 'go', when: 'c3'}]});
badTable('an expression that does not parse', {actions: [{name: 'go', when: 'c1 and'}]});
badTable('an action without a name', {actions: [{when: 'c1'}]});
badTable('too many conditions', {conditions: Array(7).fill('a')});
badTable('no actions', {actions: []});
badTable('an unknown form', {form: 'tree'});
const pairs = {kind: 'pairwise', parameters: [{name: 'a', values: ['1', '2']}, {name: 'b', values: ['1', '2']}], maxCases: 4};
add('pairs', {...bare, task: pairs}, []);
add('one parameter', {...bare, task: {...pairs, parameters: [pairs.parameters[0]]}}, ['task']);
add('one value', {...bare, task: {...pairs, parameters: [pairs.parameters[0], {name: 'b', values: ['1']}]}}, ['task']);
add('pairs without maxCases', {...bare, task: {kind: 'pairwise', parameters: pairs.parameters}}, ['task']);

// Coverage, and the branch coverage a test suite needs.
const covered = {...design, module: 'coverage', task: {criterion: 'statements', maxTests: 3}};
add('coverage', covered, []);
add('coverage with every field', {...covered, preset: 'coverage-branches', meta: {title: 'x'},
    task: {criterion: 'defuse', target: 80, maxTests: 3, spec: 'Returns its input.'}}, []);
add('coverage without anything', {schema: 'testlab-v1', module: 'coverage'}, ['program', 'inputs', 'task']);
add('coverage of a program that does not parse', {...covered, program: 'fn f(x) { return x }'}, ['program']);
const badCoverage = (name, change) => add(name, {...covered, task: {...covered.task, ...change}}, ['task']);
badCoverage('an unknown criterion', {criterion: 'lines'});
badCoverage('no branches to cover', {criterion: 'branches'});
badCoverage('a target of nothing', {target: 0});
badCoverage('a target over 100', {target: 101});
badCoverage('too many test cases', {maxTests: 201});
badCoverage('an unknown key of coverage', {mutants: 1});
add('too many paths', {...covered, program: `fn f(x) { ${'if (x > 1) { x = 1; } '.repeat(7)}return x; }`,
    task: {criterion: 'paths', maxTests: 3}}, ['task']);
add('branch coverage of a suite', {...jest, task: {minBranchCoverage: 80}}, []);
badTask('branch coverage over 100', {minBranchCoverage: 101});
badTask('branch coverage of nothing', {minBranchCoverage: 0});

// The module api: files like jest, and the model of the service is src/service.js.
const api = {schema: 'testlab-v1', module: 'api', files: {'src/service.js': 'module.exports = {};', 'tests/api.test.js': ''}};
add('minimal api', api, []);
add('every field of api', {...api, preset: 'api-books', meta: {title: 'x', seed: 2}, task: {mutants: [{file: 'src/service.js', find: 'module', replace: 'x'}],
    killAtLeast: 1, forbid: ['only']}, constraints: {editable: ['tests/api.test.js'], timeoutMs: 3000}}, []);
add('api without files', {schema: 'testlab-v1', module: 'api'}, ['files']);
add('api without the model of the service', {...api, files: {'src/other.js': '', 'tests/api.test.js': ''}}, ['files']);
add('api with a bad task', {...api, task: {killAtLeast: 1}}, ['task']);
add('api without a test file', {...api, files: {'src/service.js': ''}}, ['files']);
// The module web: the model of the application is src/app.js.
const web = {schema: 'testlab-v1', module: 'web', files: {'src/app.js': 'module.exports = {routes: {}};', 'tests/web.test.js': ''}};
add('minimal web', web, []);
add('every field of web', {...web, preset: 'web-login', meta: {title: 'x', seed: 8}, task: {mutants: [{file: 'src/app.js', find: 'routes', replace: 'x'}],
    killAtLeast: 1}, constraints: {editable: ['tests/web.test.js'], timeoutMs: 3000}}, []);
add('web without files', {schema: 'testlab-v1', module: 'web'}, ['files']);
add('web without the model of the application', {...web, files: {'src/service.js': '', 'tests/web.test.js': ''}}, ['files']);
add('web with a bad task', {...web, task: {killAtLeast: 1}}, ['task']);
// The module load: the model of the server is src/system.js.
const load2 = {schema: 'testlab-v1', module: 'load', files: {'src/system.js': 'module.exports = {};', 'tests/load.test.js': ''}};
add('minimal load', load2, []);
add('every field of load', {...load2, preset: 'load-shop', meta: {title: 'x', seed: 14}, task: {mutants: [{file: 'src/system.js', find: 'module', replace: 'x'}],
    killAtLeast: 1}, constraints: {editable: ['tests/load.test.js'], timeoutMs: 8000}}, []);
add('load without files', {schema: 'testlab-v1', module: 'load'}, ['files']);
add('load without the model of the server', {...load2, files: {'src/service.js': '', 'tests/load.test.js': ''}}, ['files']);
add('load with a bad task', {...load2, task: {killAtLeast: 1}}, ['task']);

writeFileSync(new URL('schema-vectors.json', import.meta.url), `[\n${cases.map((c) => JSON.stringify(c)).join(',\n')}\n]\n`);
process.stdout.write(`${cases.length} cases\n`);
